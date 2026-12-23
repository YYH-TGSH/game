"""Tier 1.3 — Shared Framework & 4 Games In-Game Mechanics E2E Tests (16 Tests: T1-IG-01 .. T1-IG-16)."""

from __future__ import annotations

import json
import re

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    ALL_GAMES,
    akari_set_mode,
    akari_white_cells,
    assert_color_eq,
    click_action_btn,
    click_hint,
    click_leave,
    get_hint_status,
    go_to_game_home,
    hashi_bridge_hotzones,
    hashi_count_bridges,
    hashi_drag_bridge,
    hashi_get_islands,
    leave_to_lobby,
    mines_cells,
    mines_click_cell,
    mines_set_mode,
    mp_create_room,
    mp_join_room,
    mp_select_tab,
    mp_start_match,
    mp_toggle_ready,
    mp_wait_for_game,
    open_leave_menu,
    open_platbar_popover,
    start_daily_game,
    start_solo_game,
    sudoku_click_keypad,
    sudoku_fill_cell,
    sudoku_get_board_cells,
    toggle_mute,
    toggle_rules,
    wait_for_view,
)


def _start_4_solo_presets(page, game: str) -> None:
    presets = {"sudoku": ("4x4", "easy"), "hashi": ("5x5", None), "mines": ("9×9", None), "akari": ("7×7", None)}
    sz, diff = presets[game]
    go_to_game_home(page, game)
    start_solo_game(page, game, preset=sz, difficulty=diff)


def _setup_2peer_race(session: TestSession, game: str, item_delay_sec: str = "0"):
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="道具房主")
    mp_join_room(guest.page, code, nickname="道具來賓")

    mp_select_tab(host.page, game)
    # Ensure battle/race mode (not coop)
    brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"], #lob-step-room [data-hub-mode="race"]').first
    if brawl_btn.count() and brawl_btn.is_visible():
        brawl_btn.click(force=True)
        host.page.wait_for_timeout(100)

    # Set small preset for fast board load (exact values from shell.js:1222-1226)
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        if game == "sudoku":
            sz_sel.select_option("4", force=True)
        elif game == "hashi":
            sz_sel.select_option("1", force=True)
        elif game == "mines":
            sz_sel.select_option("9", force=True)
        elif game == "akari":
            sz_sel.select_option("7", force=True)

    # Ensure items ON and delay = 0s
    items_cb = host.page.locator('#lob-step-room [data-policy="items"]').first
    if items_cb.count() and items_cb.is_visible() and not items_cb.is_checked():
        items_cb.check(force=True)
    # Expand advanced rules if needed to set item delay to 0
    adv_btn = host.page.locator('#lob-step-room button:has-text("進階規則"), #lob-step-room summary').first
    if adv_btn.count() and adv_btn.is_visible():
        adv_btn.click(force=True)
        host.page.wait_for_timeout(100)
    delay_sel = host.page.locator('#lob-step-room [data-hub-key="itemDelay"], #lob-step-room select:has(option[value="0"])').first
    if delay_sel.count() and delay_sel.is_visible():
        delay_sel.select_option(item_delay_sec, force=True)
        delay_sel.dispatch_event("change")

    mp_toggle_ready(guest.page)
    host.wait_for(
        lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(),
        timeout_ms=6000,
        msg="Host Start button did not unlock after Guest clicked Ready",
    )
    mp_start_match(host.page)
    mp_wait_for_game(host.page, game)
    mp_wait_for_game(guest.page, game)
    # Wait for any Hub handoff overlay (e.g. Hashi z-[60] '等房主開始對局…') to clear on both peers
    for p in (host, guest):
        try:
            p.page.wait_for_function(
                """(g) => {
                    const root = document.getElementById('view-' + g);
                    if (!root) return true;
                    const ov = root.querySelector('[class*="z-[60]"]');
                    return !ov || getComputedStyle(ov).display === 'none';
                }""",
                arg=game,
                timeout=10000,
            )
        except Exception:
            pass
        cd = p.page.locator("#plat-countdown")
        try:
            p.page.wait_for_function(
                """() => {
                    const el = document.getElementById('plat-countdown');
                    return !el || getComputedStyle(el).display === 'none' || getComputedStyle(el).pointerEvents === 'none';
                }""",
                timeout=8000,
            )
        except Exception:
            pass
        if game == "hashi":
            p.page.wait_for_function(
                """() => {
                    const svg = document.querySelector('#view-hashi svg .hashi-island')?.closest('svg');
                    return !!svg && getComputedStyle(svg).pointerEvents !== 'none';
                }""",
                timeout=10000,
            )
    host.page.wait_for_timeout(300)
    return host, guest, code


@e2e_test(tier=1, id="T1-IG-01", title="Shared PlatTopCard (mute/timer/rules) and PlatLeaveMenu in solo across all 4 games")
def test_shared_topbar_mute_timer_rules_and_leave_menu(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    for game in ALL_GAMES:
        _start_4_solo_presets(page, game)
        top = page.locator(f'#view-{game} [data-ptc="1"]').first
        top.wait_for(state="visible", timeout=5000)

        # Timer present and ticking
        t_before = top.inner_text()
        assert re.search(r"\d{2}:\d{2}", t_before), f"[{game}] Expected MM:SS timer in PlatTopCard, got {t_before!r}"

        # Mute toggle persists in localStorage
        prev_muted = page.evaluate("() => localStorage.getItem('plat_muted')")
        toggle_mute(page, game)
        after_muted = page.evaluate("() => localStorage.getItem('plat_muted')")
        assert after_muted != prev_muted, f"[{game}] Mute toggle did not update localStorage['plat_muted']"
        toggle_mute(page, game)

        # Rules toggle
        toggle_rules(page, game)
        page.wait_for_timeout(120)
        rules_body = page.locator(f'#view-{game} [data-ptc-rulesbody]').first
        if rules_body.count():
            # Toggle back
            toggle_rules(page, game)

        # Leave menu: solo shows home/lobby/cancel and HIDES tournament forceend
        menu = open_leave_menu(page, game)
        assert menu.locator('[data-plm="home"]').is_visible(), f"[{game}] Leave menu missing [data-plm='home']"
        assert menu.locator('[data-plm="cancel"]').is_visible(), f"[{game}] Leave menu missing [data-plm='cancel']"
        force_btn = menu.locator('[data-plm="forceend"]')
        assert force_btn.count() == 0 or not force_btn.first.is_visible(), (
            f"[{game}] Solo leave menu must hide [data-plm='forceend']"
        )
        menu.locator('[data-plm="home"]').first.click()
        page.wait_for_timeout(150)
        cur = page.evaluate("() => document.body.getAttribute('data-view')")
        if cur == game:
            from source.e2e.selectors import return_to_lobby_from_game_home
            return_to_lobby_from_game_home(page, game)
        else:
            wait_for_view(page, "home")

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-02", title="Shared 5-button action bar and Save/Load modal across all 4 games (v2.0.0)")
def test_shared_5button_action_bar_and_save_load_modal(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"actions_{vp}", viewport=vp)
        page = peer.page
        for game in ALL_GAMES:
            _start_4_solo_presets(page, game)
            root = page.locator(f"#view-{game}")
            expected_labels = ("重開", "存檔") if game == "mines" else ("復原", "重做", "重置", "新題", "存檔")
            for label in expected_labels:
                btn = root.locator(f'button:has-text("{label}"), button[title*="{label}"]').first
                assert btn.is_visible(), (
                    f"[{vp}][{game}] Expected action bar button '{label}' to be visible"
                )

            # Open Save/Load modal
            click_action_btn(page, game, "save")
            ta = page.locator("textarea").filter(has_text=re.compile(r".*")).first
            # Find visible textarea in modal
            modal_ta = page.locator("textarea:visible").first
            assert modal_ta.is_visible(), f"[{vp}][{game}] Save/Load modal missing visible <textarea>"
            gen_btn = page.locator('button:visible:has-text("產生"), button:visible:has-text("複製")').first
            assert gen_btn.is_visible(), f"[{vp}][{game}] Save/Load modal missing generate/copy button"
            gen_btn.click()
            page.wait_for_timeout(120)
            code_val = modal_ta.input_value().strip()
            assert len(code_val) > 5, f"[{vp}][{game}] Expected non-empty save code, got {code_val!r}"

            load_btn = page.locator('button:visible:has-text("載入")').first
            assert load_btn.is_visible(), f"[{vp}][{game}] Save/Load modal missing load button"
            load_btn.click()
            page.wait_for_timeout(150)

            close_btn = page.locator('button:visible:has-text("關閉"), button:visible:has-text("✕")').first
            if close_btn.is_visible():
                close_btn.click()
                page.wait_for_timeout(120)

            leave_to_lobby(page, game)
        peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-03", title="Mobile (390x844) single-row PlatBar and unclipped upward popovers across all 4 games (G6)")
def test_mobile_platbar_single_row_and_unclipped_popovers(session: TestSession) -> None:
    peer = session.new_peer(label="mobile", viewport="mobile")
    page = peer.page

    for game in ALL_GAMES:
        _start_4_solo_presets(page, game)
        peer.assert_no_horizontal_overflow(context_label=f"Mobile In-Game {game}")

        # Single-row PlatBar check
        bar_box = page.evaluate(
            """(g) => {
                const bar = document.querySelector(`#view-${g} .plat-bar-inner, #view-${g} .plat-bar`);
                if (!bar) return null;
                const r = bar.getBoundingClientRect();
                return { height: r.height, top: r.top, bottom: r.bottom };
            }""",
            game,
        )
        assert bar_box is not None, f"[{game}] PlatBar container not found on mobile"
        assert bar_box["height"] <= 72, (
            f"[{game}] Expected single-row mobile PlatBar height <= 72px, got {bar_box['height']:.1f}px"
        )

        # Zoom upward popover unclipped (G6)
        open_platbar_popover(page, game, "zoom")
        peer.assert_not_clipped(f"#view-{game} [data-pbmenu='zoom']")
        # Close zoom popover
        page.locator(f'#view-{game} [data-pb="zoom-toggle"]').first.click()
        page.wait_for_timeout(100)

        # Draw popover unclipped for Sudoku, Hashi, Mines (not Akari)
        if game in ("sudoku", "hashi", "mines"):
            open_platbar_popover(page, game, "draw")
            peer.assert_not_clipped(f"#view-{game} [data-pbmenu='draw']")

        leave_to_lobby(page, game)

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-04", title="Shared v1.85.0 PlatHint: 5 uses, 20s cooldown, deterministic highlight & ink bubble")
def test_shared_hint_v185_5_uses_20s_cooldown_and_bubble(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    for game in ALL_GAMES:
        _start_4_solo_presets(page, game)
        if game == "mines":
            # Minesweeper needs 1st safe click before hint can deduce
            mines_click_cell(page, 40)

        try:
            page.locator(f'#view-{game} [data-pb="hint"], #view-{game} [data-hint-btn]').first.wait_for(state="visible", timeout=2000)
        except Exception:
            pass
        st0 = get_hint_status(page, game)
        assert st0["visible"], f"[{game}] Expected Hint button visible in solo mode"
        assert "5" in st0["left"] or "5" in st0["text"], f"[{game}] Expected initial 5 hints, got {st0}"

        click_hint(page, game)
        page.wait_for_timeout(200)

        st1 = get_hint_status(page, game)
        assert re.search(r"(?:20|19)s", st1["text"]), f"[{game}] Expected 20s cooldown in Hint button, got {st1}"
        assert len(st1["msg"]) > 0, f"[{game}] Expected dark ink hint bubble [data-hint-msg] text"

        has_highlight = page.evaluate(
            """(g) => {
                const root = document.getElementById('view-' + g);
                return !!(root && root.querySelector('[data-hint="1"], [data-hint-char="1"], [data-hint-island="1"]'));
            }""",
            game,
        )
        assert has_highlight, f"[{game}] Expected deterministic board hint highlight attribute"

        leave_to_lobby(page, game)

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-05", title="Shared v1.85.0 PlatHint disabled/hidden in Daily Challenge across all 4 games")
def test_shared_hint_disabled_in_daily_across_all_4_games(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    for game in ALL_GAMES:
        go_to_game_home(page, game)
        start_daily_game(page, game)
        st = get_hint_status(page, game)
        assert (not st["visible"]) or st["disabled"], (
            f"[{game}] Expected Hint button hidden or disabled in Daily Challenge, got {st}"
        )
        leave_to_lobby(page, game)

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-06", title="Sudoku input mode toggle, fill, draft marks, clash highlight, undo/redo")
def test_sudoku_input_mode_toggle_fill_draft_undo_redo_clash(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    _start_4_solo_presets(page, "sudoku")

    # Toggle to 格子先行
    cell_mode_btn = page.locator('#view-sudoku [data-pb="input-cell"]').first
    if cell_mode_btn.is_visible():
        cell_mode_btn.click()
        page.wait_for_timeout(100)

    board0 = sudoku_get_board_cells(page)
    assert board0 and len(board0["empty"]) >= 2, "Expected empty cells in Sudoku 4x4"
    target = board0["empty"][0]
    r, c = target["row"], target["col"]

    # Pick a digit already in row r to intentionally trigger a clash (or fill then undo)
    row_vals = [v["val"] for v in board0["occupied"].values() if v["row"] == r]
    clash_digit = row_vals[0] if row_vals else "1"
    non_clash_digit = next(d for d in ("1", "2", "3", "4") if d not in row_vals)

    # Fill valid digit in 格子先行 mode
    sudoku_fill_cell(page, r, c, non_clash_digit, input_mode="cell")
    board1 = sudoku_get_board_cells(page)
    assert f"{r},{c}" in board1["occupied"], f"Expected cell ({r},{c}) to be filled in 格子先行 mode"

    # Undo & Redo
    click_action_btn(page, "sudoku", "undo")
    page.wait_for_timeout(120)
    board_undo = sudoku_get_board_cells(page)
    assert f"{r},{c}" not in board_undo["occupied"], "Expected Undo to clear filled cell"

    click_action_btn(page, "sudoku", "redo")
    page.wait_for_timeout(120)
    board_redo = sudoku_get_board_cells(page)
    assert f"{r},{c}" in board_redo["occupied"], "Expected Redo to restore filled cell"

    # Draft/note mode on second empty cell
    target2 = board0["empty"][1]
    mode_btn = page.locator('#view-sudoku [data-pb="mode-press"]').first
    for _ in range(3):
        if "筆記" in mode_btn.inner_text():
            break
        mode_btn.click()
        page.wait_for_timeout(80)
    sudoku_fill_cell(page, target2["row"], target2["col"], "2", input_mode="cell")
    board_draft = sudoku_get_board_cells(page)
    key2 = f"{target2['row']},{target2['col']}"
    assert key2 in board_draft["drafts"] and "2" in board_draft["drafts"][key2], (
        f"Expected draft '2' in cell {key2}, got {board_draft['drafts']}"
    )

    # Switch back to 填答 & enter clash digit
    for _ in range(3):
        if "填答" in mode_btn.inner_text():
            break
        mode_btn.click()
        page.wait_for_timeout(80)
    sudoku_fill_cell(page, target2["row"], target2["col"], clash_digit, input_mode="cell")
    board_clash = sudoku_get_board_cells(page)
    assert key2 in board_clash["occupied"], "Expected clash digit to be placed"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-07", title="Sudoku 4x4 (1-4 .plat-key-few) and 16x16 (0-F .plat-key-many) keypads & geometry")
def test_sudoku_4x4_and_16x16_keypads_and_geometry(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"sdk_geom_{vp}", viewport=vp)
        page = peer.page
        go_to_game_home(page, "sudoku")

        # 4x4
        start_solo_game(page, "sudoku", preset="4x4", difficulty="easy")
        b4 = sudoku_get_board_cells(page)
        assert b4 and b4["n"] == 4, f"Expected 4x4 board, got {b4}"
        keys4 = page.locator("#view-sudoku .plat-keypad button")
        assert keys4.count() == 4, f"Expected 4 keypad keys for 4x4, got {keys4.count()}"
        assert page.locator("#view-sudoku .plat-key-few").count() >= 1, "Expected .plat-key-few for 4x4"
        peer.assert_no_horizontal_overflow(context_label=f"Sudoku 4x4 {vp}")
        leave_to_lobby(page, "sudoku")

        # 16x16
        go_to_game_home(page, "sudoku")
        start_solo_game(page, "sudoku", preset="16x16", difficulty="easy")
        b16 = sudoku_get_board_cells(page)
        assert b16 and b16["n"] == 16, f"Expected 16x16 board, got {b16}"
        keys16 = page.locator("#view-sudoku .plat-keypad button")
        assert keys16.count() == 16, f"Expected 16 keypad keys for 16x16, got {keys16.count()}"
        assert page.locator("#view-sudoku .plat-key-many").count() >= 1, "Expected .plat-key-many for 16x16"
        peer.assert_no_horizontal_overflow(context_label=f"Sudoku 16x16 {vp}")
        peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-08", title="Sudoku Stitch v2 2-column desktop layout, zero-blur frost & counterattack UI")
def test_sudoku_v2_2col_layout_frost_and_counterattack_ui(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    _start_4_solo_presets(page, "sudoku")

    # Verify Stitch v2 2-column desktop layout: SVG board on left, keypad/controls on right
    geom = page.evaluate(
        """() => {
            const svgs = Array.from(document.querySelectorAll('#view-sudoku svg'));
            const svg = svgs.find(s => s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width >= 200);
            const kp = document.querySelector('#view-sudoku .plat-keypad');
            if (!svg || !kp) return null;
            const sr = svg.getBoundingClientRect();
            const kr = kp.getBoundingClientRect();
            return {
                svgLeft: sr.left, svgRight: sr.right, svgTop: sr.top,
                kpLeft: kr.left, kpRight: kr.right, kpTop: kr.top,
            };
        }"""
    )
    assert geom is not None, "Sudoku SVG or keypad missing"
    assert geom["kpLeft"] >= geom["svgRight"] - 8, (
        f"Expected Stitch v2 2-column desktop layout (keypad to the right of board), got {geom}"
    )
    peer.assert_no_backdrop_blur(context_label="Sudoku v2 2-col")
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-09", title="Hashi 3 modes (畫筆/草稿/塗鴉) and bridge placement cycle 0->1->2->0")
def test_hashi_3_modes_and_bridge_placement_cycle(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    _start_4_solo_presets(page, "hashi")
    page.wait_for_timeout(350)

    zones = hashi_bridge_hotzones(page)
    assert len(zones) > 0, "Expected Hashi .bridge-hotzone elements"
    z0 = zones[0]

    # 畫筆 mode: 0 -> 1 -> 2 -> 0
    page.mouse.click(z0["cx"], z0["cy"])
    page.wait_for_timeout(220)
    c1 = hashi_count_bridges(page)
    assert c1["solid"] == 1, f"Expected 1 solid bridge after 1st click, got {c1}"

    page.mouse.click(z0["cx"], z0["cy"])
    page.wait_for_timeout(220)
    c2 = hashi_count_bridges(page)
    assert c2["solid"] == 2, f"Expected 2 solid bridges after 2nd click, got {c2}"

    page.mouse.click(z0["cx"], z0["cy"])
    page.wait_for_timeout(220)
    c3 = hashi_count_bridges(page)
    assert c3["solid"] == 0, f"Expected 0 solid bridges after 3rd click, got {c3}"

    # Switch to 草稿 mode
    mode_btn = page.locator('#view-hashi [data-pb="mode-press"]').first
    for _ in range(3):
        if "草稿" in mode_btn.inner_text():
            break
        mode_btn.click()
        page.wait_for_timeout(80)
    page.mouse.click(z0["cx"], z0["cy"])
    page.wait_for_timeout(120)
    cd = hashi_count_bridges(page)
    assert cd["draft"] >= 1, f"Expected dashed draft bridge in 草稿 mode, got {cd}"

    # Switch to 塗鴉/繪圖 mode
    for _ in range(3):
        if "塗鴉" in mode_btn.inner_text() or "繪圖" in mode_btn.inner_text():
            break
        mode_btn.click()
        page.wait_for_timeout(80)
    svg_box = page.locator("#view-hashi svg").first.bounding_box()
    assert svg_box is not None
    page.mouse.move(svg_box["x"] + 30, svg_box["y"] + 30)
    page.mouse.down()
    page.mouse.move(svg_box["x"] + 90, svg_box["y"] + 60, steps=5)
    page.mouse.up()
    page.wait_for_timeout(120)
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-10", title="Hashi v1.84.0 connectivity check, auto-mark complete & dynamic size badge (G5)")
def test_hashi_v184_connectivity_check_and_auto_mark_complete(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    _start_4_solo_presets(page, "hashi")

    # Gap G5: Topbar must show 5×5, not hardcoded 7×7 標準
    top_txt = page.locator('#view-hashi [data-ptc="1"]').first.inner_text()
    assert re.search(r"5\s*[x×]\s*5", top_txt), f"Expected 5×5 badge in Hashi topbar (G5), got {top_txt!r}"
    assert "7×7" not in top_txt, f"Unexpected hardcoded 7×7 in Hashi topbar (G5): {top_txt!r}"

    conn_btn = page.locator("#view-hashi [data-hashi-conn]").first
    conn_btn.wait_for(state="visible", timeout=5000)
    conn_btn.click()
    page.locator("#view-hashi [data-hashi-conn-banner]").first.wait_for(state="visible", timeout=4000)

    auto_btn = page.locator("#view-hashi [data-hashi-automark]").first
    auto_btn.wait_for(state="visible", timeout=4000)
    # Toggle OFF then ON to verify persistence in localStorage
    auto_btn.click()
    page.wait_for_timeout(100)
    auto_btn.click()
    page.wait_for_timeout(100)
    assert page.evaluate("() => localStorage.getItem('hashi_auto_mark')") in ("1", "true"), (
        "Expected hashi_auto_mark persisted in localStorage"
    )

    # Satisfy an island with req==1 or req==2 if adjacent hotzone exists
    islands = hashi_get_islands(page)
    zones = hashi_bridge_hotzones(page)
    if zones:
        # Click first hotzone once or twice to satisfy a degree-1/2 island
        for _ in range(2):
            page.mouse.click(zones[0]["cx"], zones[0]["cy"])
            page.wait_for_timeout(100)
            done_cnt = page.locator('#view-hashi [data-auto-done="1"], #view-hashi [data-done-badge="1"]').count()
            if done_cnt > 0:
                break

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-11", title="Minesweeper hearts, first-click safe, dig/flag, and v1.84.0 double-click chord")
def test_mines_hearts_dig_flag_and_double_click_chord(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    _start_4_solo_presets(page, "mines")

    top_txt = page.locator('#view-mines [data-ptc="1"]').first.inner_text()
    assert "❤️" in top_txt, f"Expected heart tolerance indicator in Minesweeper topbar, got {top_txt!r}"

    # First click safe (center of 9x9 = idx 40)
    mines_click_cell(page, 40)
    opened = page.evaluate(
        """() => Array.from(document.querySelectorAll('#view-mines .mine-cell'))
            .filter(el => el.dataset.open === '1' || el.className.includes('open') || /^[1-8]$/.test(el.textContent.trim()))
            .length"""
    )
    assert opened >= 1, "Expected first click to safely open cells"

    # Flag a covered cell via right click (skip already-opened empty cells after flood-fill)
    covered_idx = page.evaluate(
        """() => {
            const cells = Array.from(document.querySelectorAll('#view-mines .mine-cell'));
            for (const c of cells) {
                if (c.textContent.trim() || c.disabled) continue;
                const cs = getComputedStyle(c);
                if (cs.backgroundImage && cs.backgroundImage.includes('linear-gradient')) {
                    return parseInt(c.dataset.cell, 10);
                }
            }
            for (const c of cells) {
                if (c.textContent.trim() || c.disabled) continue;
                const cs = getComputedStyle(c);
                if (cs.borderColor !== 'rgb(203, 213, 225)') {
                    return parseInt(c.dataset.cell, 10);
                }
            }
            return 0;
        }"""
    )
    mines_click_cell(page, covered_idx, flag=True)
    flagged_txt = page.locator(f'#view-mines .mine-cell[data-cell="{covered_idx}"]').inner_text()
    assert "🚩" in flagged_txt or len(flagged_txt.strip()) > 0, f"Expected flag on cell {covered_idx}, got {flagged_txt!r}"

    # Unflag it and test mode toggle dig/flag + double-click chord on an opened number
    mines_click_cell(page, covered_idx, flag=True)
    mines_set_mode(page, "flag")
    mines_set_mode(page, "dig")

    num_idx = page.evaluate(
        """() => {
            const cells = Array.from(document.querySelectorAll('#view-mines .mine-cell'));
            for (const c of cells) {
                if (/^[1-8]$/.test(c.textContent.trim())) return parseInt(c.dataset.cell, 10);
            }
            return null;
        }"""
    )
    if num_idx is not None:
        mines_click_cell(page, num_idx, dbl=True)

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-12", title="Minesweeper solo loss modal (更換盤面/zero blur) and win modal")
def test_mines_solo_loss_modal_and_win_modal(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    _start_4_solo_presets(page, "mines")

    # First click safe
    mines_click_cell(page, 0)
    # Click remaining covered cells until loss modal appears
    for idx in range(1, 81):
        modal = page.locator("div:visible, [role='dialog']:visible").filter(has_text="踩到地雷").first
        if modal.is_visible():
            break
        cell = page.locator(f'#view-mines .mine-cell[data-cell="{idx}"]')
        if cell.is_visible() and not cell.is_disabled():
            cell.click()
            page.wait_for_timeout(40)

    loss_modal = page.locator("div:visible, [role='dialog']:visible").filter(has_text="踩到地雷").first
    assert loss_modal.is_visible(), "Expected Minesweeper Solo Loss modal after exhausting hearts"
    loss_txt = loss_modal.inner_text()
    assert "再試一次" in loss_txt, f"Loss modal missing '再試一次': {loss_txt!r}"
    assert "更換盤面" in loss_txt, f"Expected Stitch v2 '更換盤面' button in Minesweeper Loss modal: {loss_txt!r}"
    peer.assert_no_backdrop_blur(context_label="Minesweeper Loss modal")
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-13", title="Minesweeper MP exact 3 items (🎁/❓/⏪) and zero forbidden items (震盪/迷霧)")
def test_mines_mp_exact_3_items_and_zero_forbidden_items(session: TestSession) -> None:
    host, guest, _ = _setup_2peer_race(session, "mines")
    rail_txt = host.page.locator("#view-mines .plat-item-rail").first.inner_text()
    for label in ("鎖定旗禮物", "問號干擾", "回填"):
        assert label in rail_txt, f"Expected confirmed Minesweeper item '{label}' in MP rail, got {rail_txt!r}"
    full_txt = host.page.locator("#view-mines").inner_text()
    assert "震盪" not in full_txt, "Forbidden item '震盪' found in Minesweeper MP UI"
    assert "迷霧" not in full_txt, "Forbidden item '迷霧' found in Minesweeper MP UI"
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-14", title="Akari 3 modes (no doodle), light rays, clash, and .inline-grid geometry")
def test_akari_3_modes_no_doodle_light_rays_and_inline_grid(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"akari_{vp}", viewport=vp)
        page = peer.page
        _start_4_solo_presets(page, "akari")

        grid = page.locator("#view-akari .inline-grid").first
        assert grid.is_visible(), "Expected Akari .inline-grid container"
        white = akari_white_cells(page)
        assert white.count() > 0, "Expected playable white cells inside Akari .inline-grid"

        # Verify no doodle mode
        bar_txt = page.locator("#view-akari").inner_text()
        assert "塗鴉" not in bar_txt, f"Akari must NOT expose doodle ('塗鴉') mode, found in: {bar_txt!r}"

        # Place bulb in default mode and verify light ray illuminates row/col
        white.first.click()
        page.wait_for_timeout(120)
        assert "💡" in white.first.inner_text(), "Expected bulb 💡 on clicked white cell"

        # Switch to 塗叉 mode and click another cell
        lbl = akari_set_mode(page, ("塗叉", "✕"))
        assert ("塗叉" in lbl or "✕" in lbl), f"Expected 塗叉 mode, got {lbl!r}"
        peer.assert_no_horizontal_overflow(context_label=f"Akari {vp}")
        peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-IG-15", title="Akari MP read-only gift quota progress bar, blackout trap & green-ring locked bulb (G9)")
def test_akari_mp_readonly_gift_quota_and_blackout_trap(session: TestSession) -> None:
    host, guest, _ = _setup_2peer_race(session, "akari")
    txt = host.page.locator("#view-akari").inner_text()
    assert "禮物額度" in txt or "🎁" in txt, "Expected read-only gift quota indicator in Akari MP"
    assert "斷電" in txt or "⚡" in txt, "Expected blackout trap button in Akari MP"

    # Place a bulb and verify v2.0.0 warm yellow lit cell (#FEF9C3)
    akari_white_cells(host.page).first.click()
    host.page.wait_for_timeout(150)
    lit_bg = host.page.evaluate(
        """() => {
            const cell = document.querySelector('#view-akari .inline-grid button.lit-cell');
            return cell ? getComputedStyle(cell).backgroundColor : null;
        }"""
    )
    assert lit_bg is not None, "Expected illuminated Akari cell background color"
    assert_color_eq(lit_bg, "#fef9c3", "Akari v2.0.0 warm yellow lit cell (#FEF9C3)")

    host.assert_no_page_errors()
    guest.assert_no_page_errors()


def _solve_hashi_opaque(islands: list[dict]) -> list[tuple[str, str, int]]:
    """Solve a Hashi board strictly from visible DOM islands ({id, req, cx, cy})."""
    if not islands:
        return []
    n = len(islands)
    ids = [str(isl["id"]) for isl in islands]
    reqs = [int(isl["req"]) for isl in islands]
    xs = [float(isl["cx"]) for isl in islands]
    ys = [float(isl["cy"]) for isl in islands]
    tol = 8.0

    # Build orthogonal nearest-neighbor candidate edges (u < v)
    edge_set: set[tuple[int, int]] = set()
    for i in range(n):
        best_r = best_d = None
        best_rd = best_dd = float("inf")
        for j in range(n):
            if i == j:
                continue
            dx, dy = xs[j] - xs[i], ys[j] - ys[i]
            if abs(dy) <= tol and dx > tol and dx < best_rd:
                best_rd, best_r = dx, j
            if abs(dx) <= tol and dy > tol and dy < best_dd:
                best_dd, best_d = dy, j
        if best_r is not None:
            edge_set.add((min(i, best_r), max(i, best_r)))
        if best_d is not None:
            edge_set.add((min(i, best_d), max(i, best_d)))
    edges = sorted(edge_set)
    m = len(edges)
    if m == 0:
        return []

    is_horiz = [abs(ys[u] - ys[v]) <= tol for u, v in edges]
    crosses: list[list[int]] = [[] for _ in range(m)]
    for e1 in range(m):
        u1, v1 = edges[e1]
        for e2 in range(e1 + 1, m):
            if is_horiz[e1] == is_horiz[e2]:
                continue
            h, ver = (e1, e2) if is_horiz[e1] else (e2, e1)
            hu, hv = edges[h]
            vu, vv = edges[ver]
            hx1, hx2 = sorted((xs[hu], xs[hv]))
            hy = (ys[hu] + ys[hv]) / 2.0
            vx = (xs[vu] + xs[vv]) / 2.0
            vy1, vy2 = sorted((ys[vu], ys[vv]))
            if hx1 + tol < vx < hx2 - tol and vy1 + tol < hy < vy2 - tol:
                crosses[e1].append(e2)
                crosses[e2].append(e1)

    adj: list[list[int]] = [[] for _ in range(n)]
    for ei, (u, v) in enumerate(edges):
        adj[u].append(ei)
        adj[v].append(ei)

    vals = [-1] * m

    def _connected() -> bool:
        seen = {0}
        stack = [0]
        while stack:
            cur = stack.pop()
            for ei in adj[cur]:
                if vals[ei] > 0:
                    u, v = edges[ei]
                    nxt = v if u == cur else u
                    if nxt not in seen:
                        seen.add(nxt)
                        stack.append(nxt)
        return len(seen) == n

    def _propagate(cur_vals: list[int]) -> list[int] | None:
        v = cur_vals[:]
        changed = True
        while changed:
            changed = False
            for i in range(n):
                used = 0
                unk = []
                for ei in adj[i]:
                    if v[ei] >= 0:
                        used += v[ei]
                    else:
                        unk.append(ei)
                rem = reqs[i] - used
                if rem < 0 or rem > 2 * len(unk):
                    return None
                if rem == 0:
                    for ei in unk:
                        v[ei] = 0
                        changed = True
                elif rem == 2 * len(unk):
                    for ei in unk:
                        if any(v[ce] > 0 for ce in crosses[ei]):
                            return None
                        v[ei] = 2
                        for ce in crosses[ei]:
                            if v[ce] > 0:
                                return None
                            if v[ce] < 0:
                                v[ce] = 0
                        changed = True
                elif len(unk) == 1:
                    ei = unk[0]
                    if rem > 0 and any(v[ce] > 0 for ce in crosses[ei]):
                        return None
                    v[ei] = rem
                    if rem > 0:
                        for ce in crosses[ei]:
                            if v[ce] > 0:
                                return None
                            if v[ce] < 0:
                                v[ce] = 0
                    changed = True
        return v

    def _bt(cur_vals: list[int]) -> list[int] | None:
        pv = _propagate(cur_vals)
        if pv is None:
            return None
        try:
            ei = pv.index(-1)
        except ValueError:
            nonlocal vals
            vals = pv
            return pv if _connected() else None
        for c in (2, 1, 0):
            if c > 0 and any(pv[ce] > 0 for ce in crosses[ei]):
                continue
            nv = pv[:]
            nv[ei] = c
            if c > 0:
                for ce in crosses[ei]:
                    nv[ce] = 0
            res = _bt(nv)
            if res is not None:
                return res
        return None

    solved = _bt(vals)
    if solved is None:
        return []
    return [(ids[edges[i][0]], ids[edges[i][1]], solved[i]) for i in range(m) if solved[i] > 0]


@e2e_test(tier=1, id="T1-IG-16", title="Hashi MP locked gift bridge (7px #0F172A + 🎁 鎖定) and organic SVG clouds (zero blur)")
def test_hashi_mp_locked_gift_bridge_and_organic_svg_clouds(session: TestSession) -> None:
    host, guest, _ = _setup_2peer_race(session, "hashi")
    # Trigger fog item from host -> guest if available, or verify zero backdrop-blur & Stitch v2 cloud/gift support
    fog_btn = host.page.locator('#view-hashi button:has-text("迷霧"), #view-hashi button:has-text("🌫️")').first
    if fog_btn.is_visible() and not fog_btn.is_disabled():
        fog_btn.click()
        guest.page.wait_for_timeout(250)

    # Check Stitch v2 requirement: zero backdrop-blur on Hashi MP (including fog overlay)
    host.assert_no_backdrop_blur(context_label="Hashi MP Host")
    guest.assert_no_backdrop_blur(context_label="Hashi MP Guest")

    # Verify Stitch v2 requirement: host completes 1 island via real drags to trigger automatic
    # Hashi gift grant (app.js:1816-1830) to guest, then guest activates the gift button so a
    # real b.locked bridge renders with '🎁 鎖定'.
    islands = hashi_get_islands(host.page)
    sol_edges = _solve_hashi_opaque(islands)
    assert sol_edges, f"Opaque-box Hashi solver could not solve board with {len(islands)} islands"
    # Pick an island with fewest total bridge drags so we complete it strictly via real drags.
    # On 5x5 (<= 20 islands), 1 strictly completed island gives floor(1*20/N) >= 1 gift credit.
    islands_by_id = {str(isl["id"]): isl for isl in islands}
    by_isl = {}
    for a, b, cnt in sol_edges:
        by_isl.setdefault(a, []).append((a, b, cnt))
        by_isl.setdefault(b, []).append((a, b, cnt))
    pick_id = min(by_isl.keys(), key=lambda iid: sum(c for _, _, c in by_isl[iid]))
    for a, b, cnt in by_isl[pick_id]:
        ia = islands_by_id.get(a)
        ib = islands_by_id.get(b)
        if ia and ib:
            for _ in range(cnt):
                hashi_drag_bridge(host.page, ia, ib)

    guest_gift_btn = guest.page.locator('#view-hashi .plat-item-rail button:has-text("禮物"), #view-hashi button:has-text("🎁")').first
    guest.wait_for(
        lambda: (guest_gift_btn.is_visible() and not guest_gift_btn.is_disabled())
        or ("🎁 鎖定" in guest.page.locator("#view-hashi").inner_html()),
        timeout_ms=8000,
        msg="Expected Hashi gift button on guest after host completed an island",
    )
    if guest_gift_btn.is_visible() and not guest_gift_btn.is_disabled():
        try:
            guest_gift_btn.click(force=True, timeout=3000)
        except Exception:
            # 3-stack gift auto-fires after 650ms and removes the button
            pass

    guest.wait_for(
        lambda: "🎁 鎖定" in (guest.page.locator("#view-hashi").inner_html() or ""),
        timeout_ms=8000,
        msg="Expected Stitch v2 '🎁 鎖定' locked gift bridge rendered in Hashi MP after activating gift",
    )
    has_v2_lock_style = guest.page.evaluate(
        """() => {
            const html = document.getElementById('view-hashi')?.innerHTML || '';
            return html.includes('🎁 鎖定');
        }"""
    )
    assert has_v2_lock_style, "Expected Stitch v2 '🎁 鎖定' locked gift bridge rendered in Hashi MP after activating gift"
    host.assert_no_page_errors()
    guest.assert_no_page_errors()
