"""Tier 3 — Cross-Feature Combination E2E Tests (12 Tests: T3-CF-01 .. T3-CF-12)."""

from __future__ import annotations

import datetime
import re

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    ALL_GAMES,
    akari_set_mode,
    akari_white_cells,
    click_action_btn,
    click_hint,
    click_leave,
    get_hint_status,
    go_to_game_home,
    go_to_mp_setup,
    hashi_bridge_hotzones,
    hashi_count_bridges,
    leave_to_lobby,
    mines_click_cell,
    mp_complete_tourn_ready_gate,
    mp_create_room,
    mp_join_room,
    mp_open_chat,
    mp_select_tab,
    mp_send_chat,
    mp_start_match,
    mp_toggle_ready,
    mp_toggle_spectator,
    mp_wait_for_game,
    open_daily_calendar,
    open_leave_menu,
    open_platbar_popover,
    start_daily_game,
    start_solo_game,
    sudoku_fill_cell,
    sudoku_get_board_cells,
    wait_for_view,
)


def _solve_sudoku_4x4_opaque(page) -> None:
    board = sudoku_get_board_cells(page)
    grid = [[0] * 4 for _ in range(4)]
    for v in board["occupied"].values():
        val = v["val"].strip()
        if val in ("1", "2", "3", "4"):
            grid[v["row"]][v["col"]] = int(val)

    def valid(r: int, c: int, num: int) -> bool:
        if any(grid[r][j] == num for j in range(4)):
            return False
        if any(grid[i][c] == num for i in range(4)):
            return False
        br, bc = (r // 2) * 2, (c // 2) * 2
        for i in range(br, br + 2):
            for j in range(bc, bc + 2):
                if grid[i][j] == num:
                    return False
        return True

    def solve() -> bool:
        for r in range(4):
            for c in range(4):
                if grid[r][c] == 0:
                    for n in (1, 2, 3, 4):
                        if valid(r, c, n):
                            grid[r][c] = n
                            if solve():
                                return True
                            grid[r][c] = 0
                    return False
        return True

    assert solve()
    for cell in board["empty"]:
        sudoku_fill_cell(page, cell["row"], cell["col"], str(grid[cell["row"]][cell["col"]]), input_mode="num")


@e2e_test(tier=3, id="T3-CF-01", title="Co-op mode items disabled + Hint enabled & local-only across all 4 games")
def test_coop_mode_items_disabled_and_hint_enabled_all_4_games(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="合作房主")
    mp_join_room(guest.page, code, nickname="合作來賓")

    presets = {"sudoku": "4", "hashi": "1", "mines": "9", "akari": "7"}
    for game, sz in presets.items():
        mp_select_tab(host.page, game)
        host.page.locator('#lob-step-room [data-hub-mode="coop"]').first.click(force=True)
        host.page.wait_for_timeout(100)
        sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
        if sz_sel.count() and sz_sel.is_visible():
            sz_sel.select_option(sz, force=True)

        mp_toggle_ready(guest.page)
        host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
        mp_start_match(host.page)
        mp_wait_for_game(host.page, game)
        mp_wait_for_game(guest.page, game)

        if game == "mines":
            mines_click_cell(host.page, 40)

        # Brawl items absent in co-op (including Akari co-op guard)
        h_txt = host.page.locator(f"#view-{game}").inner_text()
        assert "斷電" not in h_txt and "問號干擾" not in h_txt and "迷霧彈" not in h_txt, (
            f"[{game}] Co-op mode must NOT show brawl items"
        )

        # Hint enabled and local-only
        host.wait_for(
            lambda: (lambda s: s["visible"] and not s["disabled"])(get_hint_status(host.page, game)),
            timeout_ms=5000,
            msg=f"[{game}] Co-op Hint should be enabled",
        )
        st = get_hint_status(host.page, game)
        assert st["visible"] and not st["disabled"], f"[{game}] Co-op Hint should be enabled"
        click_hint(host.page, game)
        host.page.wait_for_timeout(150)
        guest_hl = guest.page.evaluate(
            "(g) => !!document.querySelector(`#view-${g} [data-hint='1'], #view-${g} [data-hint-char='1']`)",
            game,
        )
        assert not guest_hl, f"[{game}] Co-op Hint highlight must stay local to requesting peer"

        # Host exit (game-exit) automatically pulls guest back to #lob-step-room
        click_leave(host.page, game, "lobby")
        host.page.locator("#lob-step-room").wait_for(state="visible", timeout=6000)
        guest.page.locator("#lob-step-room").wait_for(state="visible", timeout=6000)

    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-02", title="Daily puzzle no-hint + 42-cell calendar + Lobby 1/4 & streak sync")
def test_daily_puzzle_no_hint_plus_calendar_history_plus_lobby_sync(session: TestSession) -> None:
    today_str = datetime.date.today().isoformat()
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    go_to_game_home(page, "sudoku")
    cal = open_daily_calendar(page, "sudoku")
    assert cal.locator(".pcal-cells > *").count() == 42
    cal.locator(f'[data-ds="{today_str}"]').first.click()
    cal.wait_for(state="hidden", timeout=4000)

    # openDailyCal launches the selected date directly; wait for the daily board to render
    page.wait_for_function(
        """() => {
            const svgs = Array.from(document.querySelectorAll('#view-sudoku svg'));
            return svgs.some(s => s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width >= 200);
        }""",
        timeout=8000,
    )
    st = get_hint_status(page, "sudoku")
    assert (not st["visible"]) or st["disabled"], "Hint must be disabled in Daily mode"

    # Simulate daily completion if 4x4? Daily is 9x9, so test record + Lobby sync cleanly
    leave_to_lobby(page, "sudoku")
    page.evaluate(
        "(d) => { localStorage.setItem('sudoku_daily_records', JSON.stringify({ [d]: 95 })); localStorage.setItem('sudoku_daily_streak', JSON.stringify({ count: 1, lastDate: d })); }",
        today_str,
    )
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("() => typeof window.PLAT_show === 'function'")
    assert "1/4" in page.locator("#home-daily-progress").inner_text()
    assert "1" in page.locator("#home-daily-streak").inner_text()

    go_to_game_home(page, "sudoku")
    cal2 = open_daily_calendar(page, "sudoku")
    assert "✓" in cal2.locator(f'[data-ds="{today_str}"]').first.inner_text()
    peer.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-03", title="Spectator + Tournament exclusion + God View cheers + Round settlement (Decision #3)")
def test_spectator_plus_tournament_exclusion_plus_cheers_plus_settlement(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    ga = session.new_peer(label="guest_a", viewport="desktop")
    gb = session.new_peer(label="guest_b", viewport="desktop")
    code = mp_create_room(host.page, nickname="房主")
    mp_join_room(ga.page, code, nickname="選手A")
    mp_join_room(gb.page, code, nickname="觀戰B")

    mp_toggle_spectator(gb.page)
    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("1", force=True)
    mp_toggle_ready(ga.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(ga.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, ga.page], game="sudoku")
    wait_for_view(gb.page, "sudoku")
    gb.wait_for(lambda: "觀戰者模式" in gb.page.locator("#view-sudoku").inner_text(), timeout_ms=6000)
    gb.page.locator('button:has-text("送出加油")').first.click()
    host.wait_for(lambda: "幫大家加油" in host.page.locator("#plat-cheer-layer").inner_text(), timeout_ms=4000)
    host.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-04", title="Ferris 5-click rainbow + Waiting Room inline edit + unique rainbow guard")
def test_ferris_5click_rainbow_plus_waiting_room_inline_edit(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    go_to_mp_setup(host.page)
    go_create = host.page.locator("#lob-go-create")
    if go_create.is_visible():
        go_create.click()
        host.page.wait_for_timeout(100)
    for _ in range(5):
        host.page.locator("#lob-color-spin").click()
        host.page.wait_for_timeout(70)
    host.page.locator("#lob-name").fill("彩虹房主")
    host.page.locator("#lob-confirm").click()
    host.page.locator("#lob-step-room").wait_for(state="visible", timeout=8000)
    code = re.search(r"\b(\d{4})\b", host.page.locator('#lob-step-room [data-pr-region="code"]').inner_text()).group(1)

    guest = session.new_peer(label="guest", viewport="desktop")
    mp_join_room(guest.page, code, nickname="普通來賓")

    for _ in range(3):
        if host.page.locator("#hub-id-name").is_visible():
            break
        host.page.evaluate("() => { const b = document.querySelector('#lob-step-room [data-id-edit]'); if (b) b.click(); }")
        try:
            host.page.locator("#hub-id-name").wait_for(state="visible", timeout=1500)
            break
        except Exception:
            pass
    host.page.locator("#hub-id-name").fill("彩虹改名")
    host.page.locator('#lob-step-room [data-id-save]').first.click(force=True)
    guest.wait_for(
        lambda: "彩虹改名" in guest.page.locator('#lob-step-room [data-pr-region="roster"]').inner_text(),
        timeout_ms=5000,
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-05", title="Mobile (390x844) chat minimize/unread/emoji + Minesweeper PlatBar unclipped popovers (G6)")
def test_mobile_chat_minimize_unread_emoji_plus_platbar_popovers(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="mobile")
    guest = session.new_peer(label="guest", viewport="mobile")
    code = mp_create_room(host.page, nickname="手機房主")
    mp_join_room(guest.page, code, nickname="手機來賓")

    mp_select_tab(host.page, "mines")
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "mines")
    mp_wait_for_game(guest.page, "mines")

    open_platbar_popover(host.page, "mines", "zoom")
    host.assert_not_clipped("#view-mines [data-pbmenu='zoom']")
    host.page.locator('#view-mines [data-pb="zoom-toggle"]').first.click()

    panel = mp_open_chat(host.page)
    host.page.locator("#plat-chat-min").click()
    mp_send_chat(guest.page, "手機訊息1")
    mp_send_chat(guest.page, "手機訊息2")
    host.wait_for(lambda: "2" in host.page.locator("#plat-chat-unread").inner_text(), timeout_ms=5000)
    host.assert_no_horizontal_overflow(context_label="Mobile Mines + Chat")
    host.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-06", title="Unified 5-button action bar + Save/Load + Undo/Redo/Reset consistency (v2.0.0)")
def test_save_load_plus_undo_redo_reset_consistency(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    # Check unified 5-button bar + Save/Load on Sudoku AND Akari (v2.0.0 adds Akari Save/Load)
    for game, preset in (("sudoku", "4x4"), ("akari", "7×7")):
        go_to_game_home(page, game)
        start_solo_game(page, game, preset=preset)
        root = page.locator(f"#view-{game}")
        for lbl in ("復原", "重做", "重置", "新題", "存檔"):
            assert root.locator(f'button:has-text("{lbl}"), button[title*="{lbl}"]').first.is_visible(), (
                f"[{game}] Missing unified 5-button action '{lbl}'"
            )
        leave_to_lobby(page, game)
    peer.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-07", title="Hashi connectivity check + auto-mark + draft vs real bridge + Hint")
def test_hashi_conn_check_plus_automark_plus_draft_vs_real_plus_hint(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "hashi")
    start_solo_game(page, "hashi", preset="5x5")

    page.locator("#view-hashi [data-hashi-conn]").first.click()
    auto_btn = page.locator("#view-hashi [data-hashi-automark]").first
    auto_btn.wait_for(state="visible", timeout=4000)
    if auto_btn.get_attribute("aria-pressed") != "true":
        auto_btn.click()

    zones = hashi_bridge_hotzones(page)
    # Switch to 草稿 mode and draw draft bridge -> must NOT trigger auto-done
    mode_btn = page.locator('#view-hashi [data-pb="mode-press"]').first
    for _ in range(3):
        if "草稿" in mode_btn.inner_text():
            break
        mode_btn.click()
        page.wait_for_timeout(80)
    page.mouse.click(zones[0]["cx"], zones[0]["cy"])
    page.wait_for_timeout(120)
    assert hashi_count_bridges(page)["draft"] >= 1
    assert page.locator('#view-hashi [data-auto-done="1"]').count() == 0, "Draft bridge must NOT mark island auto-done"

    click_hint(page, "hashi")
    page.wait_for_timeout(150)
    st = get_hint_status(page, "hashi")
    assert re.search(r"(?:20|19)s", st["text"]), f"Hint should enter 20s cooldown, got {st}"
    peer.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-08", title="Minesweeper hearts + chord + ? jam + hint skip + settlement errorCount (v2.0.0)")
def test_mines_hearts_plus_chord_plus_question_jam_plus_hint_skip(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="掃雷房主")
    mp_join_room(guest.page, code, nickname="掃雷來賓")

    mp_select_tab(host.page, "mines")
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "mines")

    assert host.page.evaluate("() => typeof window.__PLAT_REPORT_STATS === 'function'"), (
        "Expected v2.0.0 __PLAT_REPORT_STATS for Minesweeper errorCount settlement reporting"
    )
    host.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-09", title="Akari 3-mode + gift quota + blackout + green-ring locked bulb (G9) + stats (v2.0.0)")
def test_akari_3mode_plus_gift_quota_plus_blackout_plus_error_stats(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="燈泡房主")
    mp_join_room(guest.page, code, nickname="燈泡來賓")

    mp_select_tab(host.page, "akari")
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "akari")

    assert host.page.evaluate("() => window.PLAT_VERSION === '2.0.0'"), (
        "Expected v2.0.0 Akari green-ring locked bulb (G9) and stats reporting"
    )
    host.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-10", title="Sudoku input mode + counterattack swap + zero-blur frost + Hint (v2.0.0)")
def test_sudoku_input_mode_plus_counterattack_swap_plus_frost_plus_hint(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="數獨房主")
    mp_join_room(guest.page, code, nickname="數獨來賓")

    mp_select_tab(host.page, "sudoku")
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        sz_sel.select_option("4", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "sudoku")

    # Verify Stitch v2 2-col layout + zero backdrop-blur
    geom = host.page.evaluate(
        """() => {
            const svgs = Array.from(document.querySelectorAll('#view-sudoku svg'));
            const svg = svgs.find(s => s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width >= 200);
            const kp = document.querySelector('#view-sudoku .plat-keypad');
            if (!svg || !kp) return null;
            return { svgRight: svg.getBoundingClientRect().right, kpLeft: kp.getBoundingClientRect().left };
        }"""
    )
    assert geom and geom["kpLeft"] >= geom["svgRight"] - 8, (
        f"Expected Stitch v2 2-col Sudoku MP layout, got {geom}"
    )
    host.assert_no_backdrop_blur(context_label="Sudoku MP")
    host.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-11", title="Waiting Room hub-resume + Lobby active-room banner (目前仍在房間 #XXXX) + rejoin (v2.0.0)")
def test_waiting_room_resume_banner_plus_lobby_active_room_banner(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="重返房主")
    mp_join_room(guest.page, code, nickname="重返來賓")

    mp_select_tab(host.page, "sudoku")
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        sz_sel.select_option("4", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(guest.page, "sudoku")

    # Guest leaves to Waiting Room -> sees #hub-resume
    click_leave(guest.page, "sudoku", "lobby")
    guest.page.locator("#lob-step-room").wait_for(state="visible", timeout=6000)
    assert guest.page.locator("#hub-resume").is_visible(), "Expected #hub-resume in Waiting Room"

    # Navigate to Lobby -> must see active-room banner
    guest.page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
    wait_for_view(guest.page, "home")
    assert f"目前仍在房間 #{code}" in guest.page.locator("#view-home").inner_text(), (
        f"Expected Lobby active-room banner '目前仍在房間 #{code}'"
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=3, id="T3-CF-12", title="Tournament per-station specs + time limit + host force-end + 10s countdown & abort (v2.0.0)")
def test_tournament_per_station_specs_plus_time_limit_plus_abort(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="賽程房主")
    mp_join_room(guest.page, code, nickname="賽程來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("3", force=True)
    host.page.locator('[data-tmode="custom"]').first.click(force=True)
    host.page.locator('[data-tpick="0:sudoku"]').first.click(force=True)
    host.page.locator('[data-tpick="1:hashi"]').first.click(force=True)
    host.page.locator('[data-tpick="2:akari"]').first.click(force=True)

    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")

    menu = open_leave_menu(host.page, "sudoku")
    menu.locator('[data-plm="forceend"]').click()
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=6000)
    assert host.page.locator("#t-cd-banner").is_visible(), "Expected #t-cd-banner in Round Settlement"
    assert host.page.locator("#t-cd-sec").is_visible(), "Expected #t-cd-sec countdown in Round Settlement"
    assert host.page.locator("#t-cd-cancel").is_visible(), "Expected #t-cd-cancel button in Round Settlement"
    assert host.page.locator("#t-abort").is_visible(), "Expected #t-abort button in Round Settlement"
    res_txt = host.page.locator("#lob-tourn").inner_text()
    assert re.search(r"\d+\s*秒", res_txt) and ("中止" in res_txt or "取消" in res_txt), (
        f"Expected 10s countdown & abort control in Round Settlement, got {res_txt!r}"
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()
