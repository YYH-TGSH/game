"""Tier 5: White-Box Adversarial Coverage Hardening E2E tests (T5-ADV-01 .. T5-ADV-17).

Designed from white-box analysis of:
- source/platform/shell.js (PlatCheer, tournSettle, tournFinish, tournCancelCountdown,
  tournDecideChampion, PlatLeaveMenu, hubSpecUids/hubRacers)
- source/sudoku-site/js/app.js (swappedPair/swappedBy reset, counterattack, handlePlayAgain)
- source/hashi-site/js/app.js (custom size 5-100 clamping, NaN fallback)
- source/mines-site/js/app.js (clampCustomSpec, MINE_START/MINE_STATE/INIT spectator isolation)
- source/akari-site/js/app.js (itemsLive() co-op no-item guard)
"""

from __future__ import annotations

import re
import time
from typing import Any, Dict, List

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    ALL_GAMES,
    akari_white_cells,
    dismiss_tutorial_if_open,
    go_to_game_home,
    hashi_get_islands,
    leave_to_lobby,
    mines_cells,
    mp_complete_tourn_ready_gate,
    mp_create_room,
    mp_join_room,
    mp_select_tab,
    mp_send_chat,
    mp_start_match,
    mp_toggle_ready,
    mp_toggle_spectator,
    mp_wait_for_game,
    open_leave_menu,
    open_solo_setup_if_modal,
    start_solo_game,
    sudoku_fill_cell,
    sudoku_get_board_cells,
    wait_for_view,
)


def _solve_4x4_sudoku(board_info: Dict[str, Any]) -> Dict[tuple[int, int], str]:
    """Solve a 4x4 Sudoku board via backtracking; returns {(row, col): digit_str} for empty cells."""
    grid = [["" for _ in range(4)] for _ in range(4)]
    for occ in board_info.get("occupied", {}).values():
        r, c, v = occ["row"], occ["col"], str(occ["val"])
        if 0 <= r < 4 and 0 <= c < 4:
            grid[r][c] = v
    empties = [(r, c) for r in range(4) for c in range(4) if not grid[r][c]]
    digits = ("1", "2", "3", "4")

    def valid(r: int, c: int, d: str) -> bool:
        for i in range(4):
            if grid[r][i] == d or grid[i][c] == d:
                return False
        br, bc = (r // 2) * 2, (c // 2) * 2
        for dr in range(2):
            for dc in range(2):
                if grid[br + dr][bc + dc] == d:
                    return False
        return True

    def bt(idx: int) -> bool:
        if idx == len(empties):
            return True
        r, c = empties[idx]
        for d in digits:
            if valid(r, c, d):
                grid[r][c] = d
                if bt(idx + 1):
                    return True
                grid[r][c] = ""
        return False

    assert bt(0), f"Could not solve 4x4 Sudoku board: {grid}"
    return {(r, c): grid[r][c] for r, c in empties}


def _unwrap_game_payload(payload: Any) -> Dict[str, Any]:
    """Unwrap shell.js VirtualConn {__pg, __pd} envelope if present."""
    if not isinstance(payload, dict):
        return {}
    if payload.get("__pg") and isinstance(payload.get("__pd"), dict):
        return payload["__pd"]
    return payload


def _find_host_and_guest_uids(wire_log: List[Dict[str, Any]], guest_name: str = "") -> Dict[str, str]:
    """Extract host and guest game-layer UIDs from broker wire_log JOIN/INIT messages."""
    host_uid = ""
    guest_uid = ""
    for entry in wire_log:
        if entry.get("op") != "data" or not isinstance(entry.get("payload"), dict):
            continue
        p = _unwrap_game_payload(entry["payload"])
        if p.get("type") == "JOIN" and p.get("uid"):
            if not guest_name or p.get("pName") == guest_name or p.get("name") == guest_name:
                guest_uid = str(p["uid"])
        elif p.get("type") == "INIT" and isinstance(p.get("players"), list):
            for pl in p["players"]:
                if isinstance(pl, dict) and pl.get("isHost") and pl.get("id"):
                    host_uid = str(pl["id"])
                elif isinstance(pl, dict) and not pl.get("isHost") and pl.get("id") and (
                    not guest_name or pl.get("name") == guest_name
                ):
                    guest_uid = str(pl["id"])
    return {"host_uid": host_uid, "guest_uid": guest_uid}


def _hook_outgoing_data_conns(page) -> None:
    """Wrap WebSocket.prototype.send before connect to capture the active data conn envelope."""
    page.evaluate(
        """() => {
            if (window.__T5_WS_HOOKED__) return;
            window.__T5_WS_HOOKED__ = true;
            window.__T5_WS_LIST__ = [];
            window.__T5_LAST_PLAT_CONN__ = null;
            const origSend = WebSocket.prototype.send;
            WebSocket.prototype.send = function(data) {
                try {
                    if (window.__T5_WS_LIST__.indexOf(this) < 0) {
                        window.__T5_WS_LIST__.push(this);
                    }
                    if (typeof data === 'string') {
                        const parsed = JSON.parse(data);
                        if (parsed && parsed.op === 'data' && parsed.payload && parsed.payload.__plat) {
                            window.__T5_LAST_PLAT_CONN__ = {
                                ws: this,
                                connId: parsed.connId,
                                from: parsed.from,
                                to: parsed.to,
                            };
                        }
                    }
                } catch (e) {}
                return origSend.call(this, data);
            };
        }"""
    )


def _send_raw_plat_to_host(guest_page, payload: Dict[str, Any]) -> bool:
    """Send a raw {__plat: 1, ...} payload over the guest's live WebSocket data connection to host."""
    return bool(
        guest_page.page.evaluate(
            """(msg) => {
                const c = window.__T5_LAST_PLAT_CONN__;
                if (!c || !c.ws || c.ws.readyState !== 1) return false;
                const envelope = {
                    op: 'data',
                    connId: c.connId,
                    from: c.from,
                    to: c.to,
                    payload: Object.assign({ __plat: 1 }, msg),
                };
                c.ws.send(JSON.stringify(envelope));
                return true;
            }""",
            payload,
        )
    )


def _hook_outgoing_game_conns(page) -> None:
    """Capture the latest non-__plat game DataConnection envelope sent over WebSocket (supports __pg/__pd)."""
    page.evaluate(
        """() => {
            if (window.__T5_GWS_HOOKED__) return;
            window.__T5_GWS_HOOKED__ = true;
            window.__T5_LAST_GAME_CONN__ = null;
            window.__T5_GAME_CONNS__ = {};
            const origSend = WebSocket.prototype.send;
            WebSocket.prototype.send = function(data) {
                try {
                    if (typeof data === 'string') {
                        const parsed = JSON.parse(data);
                        if (parsed && parsed.op === 'data' && parsed.payload && !parsed.payload.__plat) {
                            const pg = parsed.payload.__pg || null;
                            const inner = pg ? parsed.payload.__pd : parsed.payload;
                            if (inner && inner.type) {
                                const rec = {
                                    ws: this,
                                    connId: parsed.connId,
                                    from: parsed.from,
                                    to: parsed.to,
                                    pg: pg,
                                };
                                window.__T5_LAST_GAME_CONN__ = rec;
                                if (pg) window.__T5_GAME_CONNS__[pg] = rec;
                            }
                        }
                    }
                } catch (e) {}
                return origSend.call(this, data);
            };
        }"""
    )


def _send_raw_game_msg(peer_page, payload: Dict[str, Any], game: str | None = None) -> bool:
    """Send a raw game-layer message over the captured WebSocket data connection, wrapping {__pg, __pd} if needed."""
    return bool(
        peer_page.page.evaluate(
            """([msg, game]) => {
                const c = (game && window.__T5_GAME_CONNS__ && window.__T5_GAME_CONNS__[game])
                    || window.__T5_LAST_GAME_CONN__;
                if (!c || !c.ws || c.ws.readyState !== 1) return false;
                const pg = game || c.pg;
                const wrapped = pg ? { __pg: pg, __pd: msg } : msg;
                const envelope = {
                    op: 'data',
                    connId: c.connId,
                    from: c.from,
                    to: c.to,
                    payload: wrapped,
                };
                c.ws.send(JSON.stringify(envelope));
                return true;
            }""",
            [payload, game],
        )
    )


# =============================================================================
# Group A: PlatCheer rapid-fire spam / cooldown bypass & invalid enum rejection
# =============================================================================

@e2e_test(tier=5, id="T5-ADV-01", title="PlatCheer rapid-fire UI, API & raw WS bypass cooldown throttling + bounded layer")
def test_platcheer_rapid_fire_and_cooldown_bypass(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    _hook_outgoing_data_conns(guest.page)

    code = mp_create_room(host.page, nickname="防刷房主")
    mp_join_room(guest.page, code, nickname="狂按來賓")

    # Subscribe on host to count actual delivered cheers
    host.page.evaluate(
        """() => {
            window.__t5_cheers = [];
            window.__t5_unsub = window.PlatCheer.subscribe((msg, act) => {
                window.__t5_cheers.push({ action: msg.action, name: msg.name, at: Date.now() });
            });
        }"""
    )

    # 1. Guest sends 1 valid cheer via API, then immediately spams 8 more across all valid enums
    api_results = guest.page.evaluate(
        """() => {
            const out = [];
            out.push(window.PlatCheer.send('cheer'));
            for (let i = 0; i < 8; i++) {
                const act = ['cheer', 'clap', 'wow'][i % 3];
                out.push(window.PlatCheer.send(act));
            }
            return { out, cd: window.PlatCheer.getCooldownMs() };
        }"""
    )
    assert api_results["out"][0] is True, "First valid PlatCheer.send should succeed"
    assert all(r is False for r in api_results["out"][1:]), (
        f"Expected all rapid-fire follow-up cheers within 2s to be throttled, got {api_results['out']}"
    )
    assert api_results["cd"] > 0, "Expected getCooldownMs() > 0 right after sending a cheer"

    # 2. Bypass client cooldown by injecting 10 raw __plat cheer packets directly over WebSocket
    sent_raw = 0
    for i in range(10):
        act = ["cheer", "clap", "wow"][i % 3]
        if _send_raw_plat_to_host(guest, {"kind": "cheer", "action": act}):
            sent_raw += 1
        guest.page.wait_for_timeout(40)
    assert sent_raw > 0, "Expected WebSocket hook to capture guest-to-host __plat connection"

    host.page.wait_for_timeout(400)
    delivered = host.page.evaluate("() => window.__t5_cheers")
    assert len(delivered) == 1, (
        f"Host must enforce 2s per-peer cheer cooldown (Net._cheerCd[pid]); "
        f"expected 1 delivered cheer, got {len(delivered)}: {delivered}"
    )

    # 3. Verify #plat-cheer-layer strictly bounds children to <= 3 pills even on bursts from different peers
    pill_count = host.page.locator("#plat-cheer-layer > *").count()
    assert pill_count <= 3, f"Expected #plat-cheer-layer to hold <= 3 pills, got {pill_count}"

    # 4. After cooldown elapses (>2.1s), a new cheer IS accepted
    guest.page.wait_for_timeout(2150)
    after_cd = guest.page.evaluate("() => window.PlatCheer.send('clap')")
    assert after_cd is True, "Expected PlatCheer.send to succeed again after 2s cooldown expires"
    host.wait_for(lambda: host.page.evaluate("() => window.__t5_cheers.length") == 2, timeout_ms=4000)

    # Cleanup
    host.page.evaluate("() => window.__t5_unsub && window.__t5_unsub()")
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-02", title="PlatCheer rejects invalid enums, prototype keys, non-strings & XSS over API and raw WS")
def test_platcheer_invalid_enum_and_xss_rejection(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    _hook_outgoing_data_conns(guest.page)

    code = mp_create_room(host.page, nickname="驗枚舉房主")
    mp_join_room(guest.page, code, nickname="惡意來賓")

    host.page.evaluate("() => { window.__t5_cheers = []; window.PlatCheer.subscribe(m => window.__t5_cheers.push(m)); }")
    # Ensure guest WebSocket envelope is captured using real lobby chat (not a valid cheer)
    mp_send_chat(guest.page, "hi")
    guest.wait_for(lambda: guest.page.evaluate("() => !!(window.__T5_LAST_PLAT_CONN__ && window.__T5_LAST_PLAT_CONN__.ws && window.__T5_LAST_PLAT_CONN__.ws.readyState === 1)"), timeout_ms=5000)

    bad_values = [
        "invalid",
        "",
        None,
        "__proto__",
        "constructor",
        "toString",
        "hasOwnProperty",
        ["cheer"],
        {"id": "cheer"},
        "<img src=x onerror=window.__t5_xss=1>",
        "cheer ",
        "CHEER",
        123,
    ]
    api_outcomes = guest.page.evaluate(
        "(vals) => vals.map(v => window.PlatCheer.send(v))",
        bad_values,
    )
    assert all(r is False for r in api_outcomes), (
        f"Expected all invalid PlatCheer.send inputs to return false, got {list(zip(bad_values, api_outcomes))}"
    )

    # Also inject every bad value directly over the raw WebSocket __plat wire
    sent_raw = 0
    for v in bad_values:
        ok = _send_raw_plat_to_host(guest, {"kind": "cheer", "action": v})
        assert ok is True, f"Raw WebSocket __plat injection failed for payload {v!r}"
        sent_raw += 1
    assert sent_raw == len(bad_values)
    host.page.wait_for_timeout(350)

    assert host.page.evaluate("() => window.__t5_cheers.length") == 0, (
        "Host accepted at least one invalid cheer action over wire"
    )
    assert host.page.locator("#plat-cheer-layer > *").count() == 0, (
        "Expected 0 pills in #plat-cheer-layer for invalid actions"
    )
    assert host.page.evaluate("() => window.__t5_xss") is None, "XSS executed via cheer payload!"
    assert guest.page.evaluate("() => window.__t5_xss") is None, "XSS executed on guest via cheer payload!"
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-03", title="PlatCheer offline guard & subscribe/unsubscribe lifecycle")
def test_platcheer_offline_guard_and_unsubscribe(session: TestSession) -> None:
    peer = session.new_peer(label="solo", viewport="desktop")
    res = peer.page.evaluate(
        """() => {
            if (!window.PlatCheer) return { missing: true };
            let count = 0;
            const unsub = window.PlatCheer.subscribe(() => { count++; });
            const r1 = window.PlatCheer.send('cheer');
            const r2 = window.PlatCheer.send('clap');
            const r3 = window.PlatCheer.send('wow');
            unsub();
            return { missing: false, r1, r2, r3, count, cd: window.PlatCheer.getCooldownMs() };
        }"""
    )
    assert not res["missing"], "window.PlatCheer must be defined"
    assert res["r1"] is False and res["r2"] is False and res["r3"] is False, (
        f"Expected PlatCheer.send to return false when offline (Net.active=false), got {res}"
    )
    assert res["count"] == 0, "No cheer should be delivered offline"
    assert peer.page.locator("#plat-cheer-layer > *").count() == 0
    peer.assert_no_page_errors()


# =============================================================================
# Group B: Spectator (切換觀戰) invariants & zero mine leak
# =============================================================================

@e2e_test(tier=5, id="T5-ADV-04", title="Spectator excluded from tournament entrants, totals, ready gate & awards")
def test_spectator_excluded_from_entrants_and_awards(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    racer = session.new_peer(label="racer", viewport="desktop")
    spec = session.new_peer(label="spec", viewport="desktop")

    code = mp_create_room(host.page, nickname="賽制房主")
    mp_join_room(racer.page, code, nickname="選手一號")
    mp_join_room(spec.page, code, nickname="觀眾小光")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("1", force=True)

    mp_toggle_spectator(spec.page)
    mp_toggle_ready(racer.page)

    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(racer.page, "sudoku")
    wait_for_view(spec.page, "sudoku", timeout=15000)

    # Ready gate must NOT wait for spectator
    mp_complete_tourn_ready_gate(host.page, [host.page, racer.page], game="sudoku")

    # Force-end round from host and verify spectator is absent from tournament results & awards
    menu = open_leave_menu(host.page, "sudoku")
    menu.locator('[data-plm="forceend"]').click()
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=8000)

    tourn_txt = host.page.locator("#lob-tourn").inner_text()
    assert "賽制房主" in tourn_txt and "選手一號" in tourn_txt, (
        f"Expected both active racers in tournament summary, got {tourn_txt!r}"
    )
    assert "觀眾小光" not in tourn_txt, (
        f"Spectator must be excluded from tournament entrants/standings/awards, but found in: {tourn_txt!r}"
    )
    host.assert_no_page_errors()
    racer.assert_no_page_errors()
    spec.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-05", title="Minesweeper God View zero mine leak to pre-game spectator (DOM, state & wire seed)")
def test_mines_god_view_zero_mine_leak_to_spectator(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    racer = session.new_peer(label="racer", viewport="desktop")
    spec = session.new_peer(label="spec", viewport="desktop")

    code = mp_create_room(host.page, nickname="雷主甲")
    mp_join_room(racer.page, code, nickname="雷客乙")
    mp_join_room(spec.page, code, nickname="雷觀丙")

    mp_select_tab(host.page, "mines")
    # Switch Minesweeper to competitive race mode so God View & seed isolation apply
    race_btn = host.page.locator(
        '#lob-step-room [data-hub-mode="race"], #lob-step-room [data-hub-mode="brawl"], #lob-step-room button:has-text("多人對戰"), #lob-step-room button:has-text("競速")'
    ).first
    if race_btn.is_visible():
        race_btn.click(force=True)
        host.page.wait_for_timeout(150)

    mp_toggle_spectator(spec.page)
    mp_toggle_ready(racer.page)

    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "mines")
    mp_wait_for_game(racer.page, "mines")
    wait_for_view(spec.page, "mines", timeout=15000)
    spec.page.wait_for_timeout(1200)

    # 1. DOM check: spectator has NO interactive .mine-cell board and NO unrevealed mine icons
    assert spec.page.locator("#view-mines .mine-cell").count() == 0, (
        "Spectator must not render interactive .mine-cell tiles"
    )
    spec_text = spec.page.locator("#view-mines").inner_text()
    assert "觀戰" in spec_text, f"Expected spectator mode indicator in Mines God View, got {spec_text!r}"

    # 2. Check debug state on spectator: layout, nums, cells MUST all be null
    dbg = spec.page.evaluate(
        "() => window.__PLAT_HOOKS_mines && window.__PLAT_HOOKS_mines.debug ? window.__PLAT_HOOKS_mines.debug() : null"
    )
    assert dbg is not None, "Expected window.__PLAT_HOOKS_mines.debug() to be available on spectator"
    assert dbg.get("layout") is None, f"Spectator debug().layout leaked: {dbg.get('layout')!r}"
    assert dbg.get("nums") is None, f"Spectator debug().nums leaked: {dbg.get('nums')!r}"
    assert dbg.get("cells") is None, f"Spectator debug().cells leaked: {dbg.get('cells')!r}"

    # 3. White-box wire-log check: inspect MINE_START sent to racers vs spectators (unwrapping __pg/__pd)
    wire_log = session.broker.get_wire_log(session.ns)
    all_mine_starts = [
        entry for entry in wire_log
        if entry.get("op") == "data"
        and _unwrap_game_payload(entry.get("payload")).get("type") == "MINE_START"
    ]
    mine_starts_with_seed = [
        entry for entry in all_mine_starts
        if _unwrap_game_payload(entry.get("payload")).get("seed") is not None
    ]
    # Determine spectator's peer ID(s) from the broker wire log where JOIN had spectator: true
    spec_peer_ids = {
        entry.get("from")
        for entry in wire_log
        if entry.get("op") == "data"
        and _unwrap_game_payload(entry.get("payload")).get("type") == "JOIN"
        and _unwrap_game_payload(entry.get("payload")).get("spectator") is True
    }
    assert len(spec_peer_ids) > 0, (
        f"Expected at least one pre-game spectator peer ID in broker wire log, got {spec_peer_ids!r}"
    )
    assert len(mine_starts_with_seed) > 0, (
        f"Expected active racer(s) to receive MINE_START with deterministic seed; all MINE_START={all_mine_starts!r}"
    )
    spec_mine_starts = [entry for entry in all_mine_starts if entry.get("to") in spec_peer_ids]
    assert len(spec_mine_starts) > 0, (
        f"Expected spectator peer(s) {spec_peer_ids} to receive redacted MINE_START"
    )
    leaked_to_spec = [
        entry for entry in mine_starts_with_seed
        if entry.get("to") in spec_peer_ids
    ]
    assert len(leaked_to_spec) == 0, (
        f"MINE_START broadcast leaked deterministic `seed` "
        f"to pre-game spectator peer(s) {spec_peer_ids}: {leaked_to_spec}"
    )

    host.assert_no_page_errors()
    racer.assert_no_page_errors()
    spec.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-06", title="Minesweeper spectator never blocks settlement when racers finish or boom")
def test_mines_spectator_never_blocks_settlement(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    racer = session.new_peer(label="racer", viewport="desktop")
    spec = session.new_peer(label="spec", viewport="desktop")

    code = mp_create_room(host.page, nickname="結算房主")
    mp_join_room(racer.page, code, nickname="結算選手")
    mp_join_room(spec.page, code, nickname="結算觀眾")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("1", force=True)
    host.page.wait_for_timeout(100)
    # Explicitly switch to custom schedule and select Minesweeper for station 1
    host.page.locator('#lob-tourn-setup [data-tmode="custom"]').first.click()
    host.page.wait_for_timeout(100)
    host.page.locator('#lob-tourn-setup [data-tpick="0:mines"]').first.click()
    host.page.wait_for_timeout(120)

    mp_toggle_spectator(spec.page)
    mp_toggle_ready(racer.page)

    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    wait_for_view(host.page, "mines", timeout=15000)
    wait_for_view(racer.page, "mines", timeout=15000)
    wait_for_view(spec.page, "mines", timeout=15000)
    cur_game = host.page.evaluate("() => document.body.getAttribute('data-view')")
    assert cur_game == "mines", f"Expected tournament station 1 to launch 'mines', got {cur_game!r}"

    # Wait for Minesweeper's per-round waiting gate buttons to mount before clicking
    for pp in (host, racer):
        pp.page.locator('#view-mines button:has-text("準備好了")').first.wait_for(state="visible", timeout=10000)
    mp_complete_tourn_ready_gate(host.page, [host.page, racer.page], game="mines")
    mp_wait_for_game(host.page, "mines")
    mp_wait_for_game(racer.page, "mines")
    # Wait until Minesweeper leaves countdown and enters playing phase on both racers
    for pp in (host, racer):
        pp.wait_for(
            lambda p=pp: p.page.evaluate(
                "() => { const d = window.__PLAT_HOOKS_mines && window.__PLAT_HOOKS_mines.debug && window.__PLAT_HOOKS_mines.debug(); return d && d.mp && d.mp.phase === 'playing' && Array.isArray(d.layout); }"
            ),
            timeout_ms=10000,
        )

    def _boom_racer(pp) -> None:
        info = pp.page.evaluate(
            """() => {
                const d = window.__PLAT_HOOKS_mines.debug();
                const safeIdx = d.layout.findIndex((isMine, i) => !isMine && d.cells[i] === 'h');
                const mineIdxs = [];
                for (let i = 0; i < d.layout.length; i++) {
                    if (d.layout[i] && d.cells[i] === 'h') mineIdxs.push(i);
                }
                return { safeIdx, mineIdxs };
            }"""
        )
        assert info["mineIdxs"], "Expected at least one unrevealed mine cell on racer board"
        # First click may be safe-protected; click one safe cell first if available
        if info["safeIdx"] >= 0:
            pp.page.locator(f'#view-mines .mine-cell[data-cell="{info["safeIdx"]}"]').first.click()
            pp.page.wait_for_timeout(120)
        # Click mine cells until heart tolerance is exhausted and genuine boom occurs
        for midx in info["mineIdxs"][:6]:
            st = pp.page.evaluate("() => window.__PLAT_HOOKS_mines.debug().status")
            if st == "lost":
                break
            cell_loc = pp.page.locator(f'#view-mines .mine-cell[data-cell="{midx}"]').first
            if cell_loc.is_visible():
                cell_loc.click()
                pp.page.wait_for_timeout(150)
        final_st = pp.page.evaluate("() => window.__PLAT_HOOKS_mines.debug().status")
        assert final_st == "lost", f"Expected racer to genuinely boom (status=='lost'), got {final_st!r}"

    _boom_racer(host)
    _boom_racer(racer)

    # Settlement MUST occur automatically without force-end and without waiting for spectator
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=10000)
    txt = host.page.locator("#lob-tourn").inner_text()
    assert "結算觀眾" not in txt, f"Spectator must not appear in settlement standings: {txt!r}"
    assert "結算房主" in txt and "結算選手" in txt, f"Expected both active racers in standings: {txt!r}"
    host.assert_no_page_errors()
    racer.assert_no_page_errors()
    spec.assert_no_page_errors()


# =============================================================================
# Group C: Tournament settlement & summary edge cases
# =============================================================================

@e2e_test(tier=5, id="T5-ADV-07", title="Tournament 0 finished entrants fallback: no NaN/Infinity/undefined, all 從缺")
def test_tournament_zero_finished_fallback_no_nan(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="全軍未完房主")
    mp_join_room(guest.page, code, nickname="全軍未完來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("1", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")

    menu = open_leave_menu(host.page, "sudoku")
    menu.locator('[data-plm="forceend"]').click()
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=8000)
    guest.wait_for(lambda: guest.page.locator("#lob-tourn").is_visible(), timeout_ms=8000)

    for label, pp in (("host", host), ("guest", guest)):
        txt = pp.page.locator("#lob-tourn").inner_text()
        for bad in ("NaN", "Infinity", "undefined", "null"):
            assert bad not in txt, f"[{label}] Found {bad!r} in 0-finished tournament summary: {txt!r}"
        assert txt.count("從缺") == 3, (
            f"[{label}] Expected all 3 awards to display '從缺' when 0 entrants finished, got {txt!r}"
        )
        assert "平均 –" in txt, f"[{label}] Expected '平均 –' when avgTimeMs is null, got {txt!r}"

    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-08", title="Tournament lowest-mistakes (最低失誤) fallback when all finishers have errors >= 1")
def test_tournament_lowest_mistakes_fallback_all_nonzero(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    _hook_outgoing_data_conns(guest.page)

    code = mp_create_room(host.page, nickname="高失誤房主")
    mp_join_room(guest.page, code, nickname="低失誤來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("1", force=True)
    host.page.wait_for_timeout(100)
    host.page.locator('#lob-tourn-setup [data-tmode="custom"]').first.click()
    host.page.wait_for_timeout(100)
    host.page.locator('#lob-tourn-setup [data-tpick="0:sudoku"]').first.click()
    host.page.wait_for_timeout(100)
    host.page.locator('#lob-tourn-setup [data-tspec="0:sizeId"]').first.select_option("4", force=True)
    host.page.locator('#lob-tourn-setup [data-tspec="0:diffId"]').first.select_option("easy", force=True)
    host.page.wait_for_timeout(100)

    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")

    # Wait for countdown to finish so board input is active
    for pp in (host, guest):
        pp.wait_for(lambda p=pp: not p.page.locator("#plat-countdown").is_visible(), timeout_ms=10000)
        cell_mode_btn = pp.page.locator('#view-sudoku [data-pb="input-cell"]').first
        if cell_mode_btn.is_visible():
            cell_mode_btn.click()
            pp.page.wait_for_timeout(80)

    board_info = sudoku_get_board_cells(host.page)
    assert board_info and board_info["n"] == 4, f"Expected 4x4 Sudoku board, got {board_info!r}"
    solution = _solve_4x4_sudoku(board_info)
    empty_coords = list(solution.keys())
    assert len(empty_coords) >= 1, "Expected empty cells to fill in 4x4 Sudoku"

    occupied_vals = board_info.get("occupied", {})

    def _pick_clash_digit(r: int, c: int, right_d: str) -> str:
        clashes = set()
        for occ in occupied_vals.values():
            if occ["row"] == r or occ["col"] == c or (occ["row"] // 2 == r // 2 and occ["col"] // 2 == c // 2):
                v = str(occ["val"])
                if v != right_d:
                    clashes.add(v)
        assert clashes, f"Expected at least one occupied peer to clash with at ({r},{c})"
        return next(iter(clashes))

    # Host makes 3 real clash errors (increments errorCountRef.current), guest makes 1 real clash error
    host_err_cells = []
    for (r, c) in empty_coords:
        if any(occ["row"] == r or occ["col"] == c or (occ["row"] // 2 == r // 2 and occ["col"] // 2 == c // 2) for occ in occupied_vals.values()):
            host_err_cells.append((r, c))
    assert host_err_cells, "Expected at least one empty cell sharing a row/col/box with an occupied cell"
    for idx in range(3):
        er, ec = host_err_cells[idx % len(host_err_cells)]
        sudoku_fill_cell(host.page, er, ec, _pick_clash_digit(er, ec, solution[(er, ec)]), input_mode="cell")
    guest_r, guest_c = host_err_cells[0]
    sudoku_fill_cell(guest.page, guest_r, guest_c, _pick_clash_digit(guest_r, guest_c, solution[(guest_r, guest_c)]), input_mode="cell")

    # Now both players genuinely complete the 4x4 Sudoku board
    for (r, c), digit in solution.items():
        sudoku_fill_cell(host.page, r, c, digit, input_mode="cell")
    for (r, c), digit in solution.items():
        sudoku_fill_cell(guest.page, r, c, digit, input_mode="cell")

    # Settlement MUST trigger automatically from real GHOST_I_WON packets (no force-end!)
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=12000)
    guest.wait_for(lambda: guest.page.locator("#lob-tourn").is_visible(), timeout_ms=12000)

    txt = host.page.locator("#lob-tourn").inner_text()
    for bad in ("NaN", "Infinity", "undefined"):
        assert bad not in txt, f"Found {bad!r} in tournament summary: {txt!r}"
    assert "最低失誤" in txt, f"Expected '最低失誤' fallback award when all finishers have errors >= 1, got: {txt!r}"
    assert "零失誤王" not in txt, f"Did not expect '零失誤王' when all finishers have errors >= 1, got: {txt!r}"
    assert "低失誤來賓" in txt and "1 次失誤" in txt, (
        f"Expected guest ('低失誤來賓') to win '最低失誤' with '1 次失誤', got: {txt!r}"
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-09", title="Tournament nextAt:0 countdown cancel stops timer on host & guest (no auto-advance)")
def test_tournament_nextat_zero_cancels_countdown(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="倒數房主")
    mp_join_room(guest.page, code, nickname="倒數來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("2", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")

    menu = open_leave_menu(host.page, "sudoku")
    menu.locator('[data-plm="forceend"]').click()
    host.wait_for(lambda: host.page.locator("#t-cd-banner").is_visible(), timeout_ms=8000)
    guest.wait_for(lambda: guest.page.locator("#t-cd-banner").is_visible(), timeout_ms=8000)

    t0 = int(host.page.locator("#t-cd-sec").inner_text().strip())
    host.page.wait_for_timeout(1200)
    t1 = int(host.page.locator("#t-cd-sec").inner_text().strip())
    assert t1 <= t0, f"Expected countdown to tick down, got {t0} -> {t1}"

    # Host clicks 取消倒數 -> broadcasts { kind: 'tourn-countdown', nextAt: 0 }
    host.page.locator("#t-cd-cancel").click()
    host.wait_for(lambda: not host.page.locator("#t-cd-banner").is_visible(), timeout_ms=3000)
    guest.wait_for(lambda: not guest.page.locator("#t-cd-banner").is_visible(), timeout_ms=3000)

    # Confirm it does NOT auto-advance even after waiting 10.5s
    host.page.wait_for_timeout(10500)
    assert host.page.evaluate("() => document.body.getAttribute('data-view')") == "lobby", (
        "Host auto-advanced out of lobby despite cancelling countdown (nextAt: 0)"
    )
    assert guest.page.evaluate("() => document.body.getAttribute('data-view')") == "lobby", (
        "Guest auto-advanced out of lobby despite cancelled countdown"
    )
    assert host.page.locator("#t-next").is_visible(), "Host should still see manual next-round button"

    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-10", title="Tournament tie-break equal score & equal wins triggers playoff-pending")
def test_tournament_tiebreak_equal_score_and_wins(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="平手房主")
    mp_join_room(guest.page, code, nickname="平手來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("2", force=True)
    host.page.wait_for_timeout(100)
    host.page.locator('#lob-tourn-setup [data-tmode="custom"]').first.click()
    host.page.wait_for_timeout(100)
    for idx in ("0", "1"):
        host.page.locator(f'#lob-tourn-setup [data-tpick="{idx}:sudoku"]').first.click()
        host.page.wait_for_timeout(80)
        host.page.locator(f'#lob-tourn-setup [data-tspec="{idx}:sizeId"]').first.select_option("4", force=True)
        host.page.locator(f'#lob-tourn-setup [data-tspec="{idx}:diffId"]').first.select_option("easy", force=True)
    host.page.wait_for_timeout(100)

    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    def _play_4x4_winner_then_loser(winner_pp, loser_pp) -> None:
        wait_for_view(host.page, "sudoku", timeout=15000)
        wait_for_view(guest.page, "sudoku", timeout=15000)
        dismiss_tutorial_if_open(host.page, wait_ms=600)
        dismiss_tutorial_if_open(guest.page, wait_ms=600)
        mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")
        mp_wait_for_game(host.page, "sudoku")
        mp_wait_for_game(guest.page, "sudoku")
        for pp in (winner_pp, loser_pp):
            pp.wait_for(lambda p=pp: not p.page.locator("#plat-countdown").is_visible(), timeout_ms=10000)
            cell_mode_btn = pp.page.locator('#view-sudoku [data-pb="input-cell"]').first
            if cell_mode_btn.is_visible():
                cell_mode_btn.click()
                pp.page.wait_for_timeout(80)
        board_info = sudoku_get_board_cells(winner_pp.page)
        assert board_info and board_info["n"] == 4, f"Expected 4x4 Sudoku board, got {board_info!r}"
        solution = _solve_4x4_sudoku(board_info)
        for (r, c), digit in solution.items():
            sudoku_fill_cell(winner_pp.page, r, c, digit, input_mode="cell")
        winner_pp.page.wait_for_timeout(350)
        for (r, c), digit in solution.items():
            sudoku_fill_cell(loser_pp.page, r, c, digit, input_mode="cell")

    # Round 1: host wins 1st (2 pts, 1 win), guest takes 2nd (1 pt, 0 wins)
    _play_4x4_winner_then_loser(host, guest)
    host.wait_for(lambda: host.page.locator("#t-next").is_visible(), timeout_ms=12000)
    host.page.locator("#t-cd-cancel").click()

    # Advance to Round 2
    host.page.locator("#t-next").click()
    # Round 2: guest wins 1st (2 pts, 1 win), host takes 2nd (1 pt, 0 wins) -> BOTH 3 pts & 1 win!
    _play_4x4_winner_then_loser(guest, host)
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=12000)
    guest.wait_for(lambda: guest.page.locator("#lob-tourn").is_visible(), timeout_ms=12000)

    txt = host.page.locator("#lob-tourn").inner_text()
    assert "同分" in txt and "加賽" in txt, (
        f"Expected equal-score & equal-wins tie to trigger playoff-pending ('同分'/'加賽'), got: {txt!r}"
    )
    assert "總冠軍" not in txt, f"Did not expect premature '總冠軍' on exact tie: {txt!r}"
    assert host.page.locator("#t-playoff").is_visible(), (
        f"Expected host to see #t-playoff button in playoff-pending phase, got: {txt!r}"
    )
    for bad in ("NaN", "Infinity", "undefined"):
        assert bad not in txt, f"Found {bad!r} in final standings: {txt!r}"
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


# =============================================================================
# Group D: Cross-game state resets & lifecycle
# =============================================================================

@e2e_test(tier=5, id="T5-ADV-11", title="Cross-game mid-match switching clears PlatBar, overlays & timers without bleed")
def test_cross_game_midmatch_switch_no_bleed(session: TestSession) -> None:
    peer = session.new_peer(label="switcher", viewport="desktop")

    sequence = [
        ("sudoku", {"preset": "4x4", "difficulty": "easy"}),
        ("mines", {"preset": "9x9"}),
        ("akari", {"preset": "7x7"}),
        ("hashi", {"preset": "5x5"}),
    ]
    for game, kwargs in sequence:
        go_to_game_home(peer.page, game)
        start_solo_game(peer.page, game, **kwargs)
        # Ensure only the active game view is visible
        active_views = peer.page.evaluate(
            """() => ['home', 'lobby', 'sudoku', 'hashi', 'mines', 'akari'].filter(v => {
                const el = document.getElementById('view-' + v);
                return el && getComputedStyle(el).display !== 'none';
            })"""
        )
        assert active_views == [game], f"Expected only view-{game} visible, got {active_views}"
        # Return to lobby
        leave_to_lobby(peer.page, game)
        assert not peer.page.locator("#plat-leave-menu").is_visible(), "Lingering #plat-leave-menu after exit"
        assert not peer.page.locator("#plat-setup").is_visible(), "Lingering #plat-setup after exit"
        assert not peer.page.locator("#plat-countdown").is_visible(), "Lingering #plat-countdown after exit"
        assert peer.page.locator("#plat-cheer-layer > *").count() == 0, "Lingering cheer pills in solo mode"

    peer.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-12", title="PlatLeaveMenu cancel preserves board; confirm + re-enter gives clean fresh state")
def test_platleave_menu_cancel_and_reenter_clean(session: TestSession) -> None:
    peer = session.new_peer(label="reenter", viewport="desktop")
    go_to_game_home(peer.page, "sudoku")
    start_solo_game(peer.page, "sudoku", preset="4x4", difficulty="easy")

    # Switch to 格子先行 mode so clicking cell then keypad fills cleanly
    cell_mode_btn = peer.page.locator('#view-sudoku [data-pb="input-cell"]').first
    if cell_mode_btn.is_visible():
        cell_mode_btn.click()
        peer.page.wait_for_timeout(100)

    before = sudoku_get_board_cells(peer.page)
    assert before["empty"], "Expected at least one empty cell in 4x4 Sudoku"
    target = before["empty"][0]
    tr, tc = target["row"], target["col"]
    key = f"{tr},{tc}"
    used_vals = set()
    for occ in before["occupied"].values():
        if occ["row"] == tr or occ["col"] == tc or (occ["row"] // 2 == tr // 2 and occ["col"] // 2 == tc // 2):
            used_vals.add(occ["val"])
    pick_digit = next((d for d in ("1", "2", "3", "4") if d not in used_vals), "1")
    sudoku_fill_cell(peer.page, tr, tc, pick_digit, input_mode="cell")
    after_fill = sudoku_get_board_cells(peer.page)
    assert key in after_fill["occupied"], (
        f"Expected cell {key} to be filled with {pick_digit!r} before opening PlatLeaveMenu; occupied={list(after_fill['occupied'].keys())}"
    )

    # Open leave menu and CANCEL -> board must remain untouched
    menu = open_leave_menu(peer.page, "sudoku")
    menu.locator('[data-plm="cancel"]').first.click()
    peer.wait_for(lambda: not peer.page.locator("#plat-leave-menu").is_visible(), timeout_ms=3000)

    after_cancel = sudoku_get_board_cells(peer.page)
    assert key in after_cancel["occupied"], "Cancelling PlatLeaveMenu must preserve player's filled cell"

    # Open leave menu again and CONFIRM exit to game home, then start a brand new game
    menu2 = open_leave_menu(peer.page, "sudoku")
    menu2.locator('[data-plm="home"]').first.click()
    peer.page.wait_for_timeout(300)
    assert not peer.page.locator("#plat-leave-menu").is_visible(), "Leave menu must close after confirm"

    start_solo_game(peer.page, "sudoku", preset="4x4", difficulty="easy")
    assert not peer.page.locator("#plat-setup").is_visible(), "#plat-setup must close when game starts"
    assert peer.page.evaluate("() => document.body.getAttribute('data-view')") == "sudoku"
    peer.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-13", title="file:// offline protocol navigation across all 4 games with zero fatal errors")
def test_file_protocol_offline_navigation_all_games(session: TestSession) -> None:
    peer = session.new_peer(label="offline", viewport="desktop", use_file_url=True, block_external=True)
    assert peer.page.url.startswith("file://"), f"Expected file:// URL, got {peer.page.url}"
    wait_for_view(peer.page, "home", timeout=10000)

    for game in ALL_GAMES:
        go_to_game_home(peer.page, game)
        assert peer.page.evaluate("() => document.body.getAttribute('data-view')") == game
        peer.page.locator(f"#view-{game} [data-ph='lobby'], #view-{game} button:has-text('回大廳')").first.click()
        wait_for_view(peer.page, "home", timeout=8000)

    peer.assert_no_page_errors()


# =============================================================================
# Group E: Game-specific edge boundaries
# =============================================================================

@e2e_test(tier=5, id="T5-ADV-14", title="Hashi custom size boundaries: 2->5, 999->100, empty/NaN->5, valid 5x5 launch")
def test_hashi_custom_boundaries_clamp_and_nan(session: TestSession) -> None:
    peer = session.new_peer(label="hashi_bc", viewport="desktop")
    go_to_game_home(peer.page, "hashi")

    used_modal = open_solo_setup_if_modal(peer.page, "hashi")
    scope = peer.page.locator("#plat-setup") if used_modal else peer.page.locator("#view-hashi")
    if used_modal:
        scope.locator('[data-pse="cust-toggle"]').first.click()
    elif not scope.locator('[data-pse-field="w"]').first.is_visible():
        scope.locator('[data-ph-opt$=":custom"], button:has-text("自訂")').first.click()

    w_inp = scope.locator('[data-pse-field="w"]').first
    h_inp = scope.locator('[data-pse-field="h"]').first
    start_btn = scope.locator('[data-pse="cust-start"]').first

    # Out-of-range: 2 and 999 -> must clamp to 5 and 100
    w_inp.fill("2")
    w_inp.dispatch_event("input")
    w_inp.dispatch_event("change")
    h_inp.fill("999")
    h_inp.dispatch_event("input")
    h_inp.dispatch_event("change")
    peer.page.wait_for_timeout(120)
    btn_txt = start_btn.inner_text()
    assert "5x100" in btn_txt or "5×100" in btn_txt, f"Expected clamped 5x100 in button text, got {btn_txt!r}"

    # Empty / NaN -> must fall back safely to 5x5
    w_inp.fill("")
    w_inp.dispatch_event("input")
    w_inp.dispatch_event("change")
    h_inp.evaluate(
        """(el) => {
            el.value = 'abc';
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
        }"""
    )
    peer.page.wait_for_timeout(120)
    btn_txt2 = start_btn.inner_text()
    assert "5x5" in btn_txt2 or "5×5" in btn_txt2, f"Expected NaN fallback 5x5 in button text, got {btn_txt2!r}"

    # Start valid 5x5 custom game
    start_btn.click()
    peer.page.locator("#view-hashi svg .hashi-island").first.wait_for(state="visible", timeout=15000)
    islands = hashi_get_islands(peer.page)
    assert len(islands) >= 2, f"Expected valid islands on 5x5 custom Hashi board, got {len(islands)}"
    peer.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-15", title="Minesweeper custom clamp when shrinking W/H (8x8 max mines 55) + safe first click")
def test_mines_custom_shrink_reclamp_and_safe_first_click(session: TestSession) -> None:
    peer = session.new_peer(label="mines_bc", viewport="desktop")
    go_to_game_home(peer.page, "mines")

    used_modal = open_solo_setup_if_modal(peer.page, "mines")
    scope = peer.page.locator("#plat-setup") if used_modal else peer.page.locator("#view-mines")
    if used_modal:
        scope.locator('[data-pse="cust-toggle"]').first.click()
    elif not scope.locator('[data-pse-field="w"]').first.is_visible():
        scope.locator('[data-ph-opt$=":custom"], button:has-text("自訂")').first.click()

    w_inp = scope.locator('[data-pse-field="w"]').first
    h_inp = scope.locator('[data-pse-field="h"]').first
    m_inp = scope.locator('[data-pse-field="mines"]').first
    start_btn = scope.locator('[data-pse="cust-start"]').first

    # Start with large valid custom: 30x24 with 700 mines (max = 711)
    for inp, val in ((w_inp, "30"), (h_inp, "24"), (m_inp, "700")):
        inp.fill(val)
        inp.dispatch_event("input")
        inp.dispatch_event("change")
    peer.page.wait_for_timeout(120)
    assert "30×24" in start_btn.inner_text() or "30x24" in start_btn.inner_text(), start_btn.inner_text()

    # Shrink to 8x8 -> mines 700 must re-clamp to 8*8-9 = 55!
    for inp, val in ((w_inp, "8"), (h_inp, "8")):
        inp.fill(val)
        inp.dispatch_event("input")
        inp.dispatch_event("change")
    peer.page.wait_for_timeout(120)
    reclamped_txt = start_btn.inner_text()
    assert "55" in reclamped_txt and ("8×8" in reclamped_txt or "8x8" in reclamped_txt), (
        f"Expected mines to re-clamp to 55 when shrinking to 8x8, got {reclamped_txt!r}"
    )

    # Start the extreme 8x8 / 55-mine board and verify first click is ALWAYS safe (no boom)
    start_btn.click()
    mines_cells(peer.page).first.wait_for(state="visible", timeout=15000)
    assert mines_cells(peer.page).count() == 64, f"Expected 64 cells on 8x8 board, got {mines_cells(peer.page).count()}"

    # Click center cell (row 3, col 3 -> index 27)
    peer.page.locator('#view-mines .mine-cell[data-cell="27"]').first.click()
    peer.page.wait_for_timeout(200)
    view_txt = peer.page.locator("#view-mines").inner_text()
    assert "踩到地雷" not in view_txt and "遊戲結束" not in view_txt, (
        "First click on extreme 8x8/55-mine custom board must be protected (no instant boom)"
    )
    peer.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-16", title="Akari co-op itemsLive() guard blocks competitive items & spoofed attack packets")
def test_akari_coop_items_live_guard(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    _hook_outgoing_game_conns(guest.page)

    code = mp_create_room(host.page, nickname="合作燈主")
    mp_join_room(guest.page, code, nickname="合作燈客")

    mp_select_tab(host.page, "akari")
    # Switch Akari to co-op mode
    coop_btn = host.page.locator('#lob-step-room button:has-text("合作")').first
    if coop_btn.is_visible():
        coop_btn.click(force=True)
        host.page.wait_for_timeout(150)

    mp_start_match(host.page)
    mp_wait_for_game(host.page, "akari")
    mp_wait_for_game(guest.page, "akari")
    assert akari_white_cells(host.page).count() > 0, "Expected Akari white cells to render"

    # In co-op mode, competitive item UI (干擾/斷電/送禮) must be absent or disabled
    akari_txt = host.page.locator("#view-akari").inner_text()
    for banned in ("全場斷電", "施放斷電", "干擾道具"):
        assert banned not in akari_txt, f"Unexpected competitive item UI {banned!r} in Akari co-op mode"

    # Wait until guest's live Akari game WebSocket envelope is captured and obtain real game UIDs
    guest.wait_for(
        lambda: guest.page.evaluate(
            "() => { const c = (window.__T5_GAME_CONNS__ && window.__T5_GAME_CONNS__.akari) || window.__T5_LAST_GAME_CONN__; return !!(c && c.ws && c.ws.readyState === 1); }"
        ),
        timeout_ms=5000,
    )
    uids = _find_host_and_guest_uids(session.broker.get_wire_log(session.ns), guest_name="合作燈客")
    host_uid = uids["host_uid"]
    guest_uid = uids["guest_uid"]
    assert host_uid and guest_uid, f"Expected real Akari host/guest UIDs from wire log, got {uids!r}"

    # Send real AKARI_HIT (kind: 'outage') and AKARI_GIFT packets with matching uid and host toUid
    # so they pass sender-uid validation at app.js:1017 and genuinely reach itemsLive() guards.
    ok_hit = _send_raw_game_msg(
        guest,
        {
            "type": "AKARI_HIT",
            "uid": guest_uid,
            "fromUid": guest_uid,
            "fromName": "惡意來賓",
            "toUid": host_uid,
            "kind": "outage",
        },
        game="akari",
    )
    ok_gift = _send_raw_game_msg(
        guest,
        {
            "type": "AKARI_GIFT",
            "uid": guest_uid,
            "fromUid": guest_uid,
            "fromName": "惡意來賓",
            "toUid": host_uid,
        },
        game="akari",
    )
    assert ok_hit is True, "Failed to transmit raw AKARI_HIT packet over guest game WebSocket"
    assert ok_gift is True, "Failed to transmit raw AKARI_GIFT packet over guest game WebSocket"
    host.page.wait_for_timeout(400)

    after_txt = host.page.locator("#view-akari").inner_text()
    assert "斷電" not in after_txt, f"AKARI_HIT outage bypassed itemsLive() in co-op mode: {after_txt!r}"
    assert "禮物" not in after_txt, f"AKARI_GIFT bypassed itemsLive() in co-op mode: {after_txt!r}"
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=5, id="T5-ADV-17", title="Sudoku counterattack swapped-key banner & keypad highlight reset on new game")
def test_sudoku_swapped_key_resets_on_new_game(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    _hook_outgoing_game_conns(guest.page)

    code = mp_create_room(host.page, nickname="數獨房主")
    mp_join_room(guest.page, code, nickname="數獨來賓")

    mp_select_tab(host.page, "sudoku")
    # Ensure brawl mode for competitive counterattack
    brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"], #lob-step-room button:has-text("多人對戰")').first
    if brawl_btn.is_visible():
        brawl_btn.click(force=True)
        host.page.wait_for_timeout(120)

    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    dismiss_tutorial_if_open(host.page, wait_ms=600)
    dismiss_tutorial_if_open(guest.page, wait_ms=600)
    host.wait_for(lambda: not host.page.locator("#plat-countdown").is_visible(), timeout_ms=10000)

    # Wait until guest's Sudoku game WebSocket envelope is captured
    guest.wait_for(
        lambda: guest.page.evaluate(
            "() => { const c = (window.__T5_GAME_CONNS__ && window.__T5_GAME_CONNS__.sudoku) || window.__T5_LAST_GAME_CONN__; return !!(c && c.ws && c.ws.readyState === 1); }"
        ),
        timeout_ms=5000,
    )
    # Obtain sudoku-site's actual playerIdRef (plat_uid_sudoku_alt || plat_uid_sudoku; NOT __PLAT_NET.myUid)
    host_uid = host.page.evaluate(
        "() => sessionStorage.getItem('plat_uid_sudoku_alt') || localStorage.getItem('plat_uid_sudoku') || ''"
    )
    guest_uid = guest.page.evaluate(
        "() => sessionStorage.getItem('plat_uid_sudoku_alt') || localStorage.getItem('plat_uid_sudoku') || ''"
    )
    assert host_uid and guest_uid, f"Expected real Sudoku host/guest UIDs, got host={host_uid!r} guest={guest_uid!r}"

    # Trigger a real GIFT_COUNTER_ATTACK from guest -> host so host activates swappedPair
    ok_ca = _send_raw_game_msg(
        guest,
        {
            "type": "GIFT_COUNTER_ATTACK",
            "targetUid": host_uid,
            "senderUid": guest_uid,
            "id": "t5-adv-17-ca",
            "timestamp": int(time.time() * 1000),
        },
        game="sudoku",
    )
    assert ok_ca is True, "Failed to transmit GIFT_COUNTER_ATTACK over guest game WebSocket"

    # Precondition: verify swapped-key banner AND 2 highlighted keypad buttons ARE active BEFORE clicking 新題
    host.wait_for(
        lambda: "按鍵已對調" in host.page.locator("#view-sudoku").inner_text(),
        timeout_ms=5000,
    )
    swapped_before = host.page.locator("#view-sudoku .plat-keypad button.bg-\\[\\#4ADE80\\]").count()
    assert swapped_before == 2, f"Expected 2 swapped green keypad buttons before new game, got {swapped_before}"

    # Unconditionally click 新題 on host to trigger generateAndSync -> resets swappedPair, swappedBy, keyMapping
    new_btn = host.page.locator('#view-sudoku button[title*="新題"], #view-sudoku button:has-text("新題")').first
    new_btn.wait_for(state="visible", timeout=5000)
    assert not new_btn.is_disabled(), "Expected 新題 button to be enabled on host"
    new_btn.click()

    # Postcondition: swapped-key banner cleared AND 0 swapped highlight buttons remain
    host.wait_for(
        lambda: "按鍵已對調" not in host.page.locator("#view-sudoku").inner_text(),
        timeout_ms=5000,
    )
    swapped_after = host.page.locator("#view-sudoku .plat-keypad button.bg-\\[\\#4ADE80\\]").count()
    assert swapped_after == 0, f"Expected 0 swapped green keypad buttons after new game, got {swapped_after}"

    host.assert_no_page_errors()
    guest.assert_no_page_errors()
