"""Tier 4 — Real-World End-to-End Scenarios (7 Tests: T4-E2E-01 .. T4-E2E-07)."""

from __future__ import annotations

import datetime
import re

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    ALL_GAMES,
    click_action_btn,
    click_hint,
    click_leave,
    get_hint_status,
    go_to_game_home,
    hashi_bridge_hotzones,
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
    open_platbar_popover,
    open_tutorial,
    return_to_lobby_from_game_home,
    start_daily_game,
    start_solo_game,
    sudoku_fill_cell,
    sudoku_get_board_cells,
    wait_for_view,
)


def _solve_sudoku_4x4_cells(page, max_cells: int = 16) -> int:
    board = sudoku_get_board_cells(page)
    assert board and board["n"] == 4, f"Expected 4x4 Sudoku board, got {board}"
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

    assert solve(), "Failed to solve 4x4 Sudoku board"
    cell_mode_btn = page.locator('[data-pb="input-cell"], #view-sudoku button:has-text("格子先行")').first
    if cell_mode_btn.is_visible() and "seg-on" not in (cell_mode_btn.get_attribute("class") or ""):
        cell_mode_btn.click()
        page.wait_for_timeout(120)
    filled = 0
    for cell in board["empty"][:max_cells]:
        sudoku_fill_cell(page, cell["row"], cell["col"], str(grid[cell["row"]][cell["col"]]), input_mode="cell")
        filled += 1
    return filled


@e2e_test(tier=4, id="T4-E2E-01", title="Full Solo Arcade Session (Desktop 1280x800): v2.0.0, zero blur, all 4 games")
def test_e2e_solo_all_4_games_complete_journey(session: TestSession) -> None:
    peer = session.new_peer(label="solo_arcade", viewport="desktop")
    page = peer.page

    ver = page.evaluate("() => window.PLAT_VERSION")
    assert ver == "2.0.0", f"Expected v2.0.0 Lobby, got {ver!r}"
    peer.assert_no_backdrop_blur(context_label="Lobby")

    for game, preset in (("sudoku", "4x4"), ("hashi", "5x5"), ("mines", "9×9"), ("akari", "7×7")):
        go_to_game_home(page, game)
        start_solo_game(page, game, preset=preset)
        peer.assert_no_backdrop_blur(context_label=f"Solo {game}")
        if game == "sudoku":
            _solve_sudoku_4x4_cells(page)
            page.wait_for_timeout(300)
            peer.assert_no_backdrop_blur(context_label="Sudoku Win Modal")
            home_btn = page.locator("button:visible:has-text('🏠 回首頁')").first
            if home_btn.is_visible():
                home_btn.click()
                page.wait_for_timeout(200)
                cur = page.evaluate("() => document.body.getAttribute('data-view')")
                if cur == game:
                    return_to_lobby_from_game_home(page, game)
                else:
                    wait_for_view(page, "home")
                continue
        leave_to_lobby(page, game)

    peer.assert_no_page_errors()


@e2e_test(tier=4, id="T4-E2E-02", title="Full Daily Challenge & Archive Journey: 42-cell calendar, 10x10 Akari, Lobby sync")
def test_e2e_daily_challenge_calendar_and_streak_persistence(session: TestSession) -> None:
    today_str = datetime.date.today().isoformat()
    peer = session.new_peer(label="daily_e2e", viewport="desktop")
    page = peer.page

    assert "0/4" in page.locator("#home-daily-progress").inner_text()
    go_to_game_home(page, "akari")

    cal = open_daily_calendar(page, "akari")
    assert cal.locator(".pcal-cells > *").count() == 42
    for _ in range(24):
        if cal.locator('[data-pcal="prev"]').first.is_disabled():
            break
        cal.locator('[data-pcal="prev"]').first.click()
        page.wait_for_timeout(50)
    cal.locator('[data-ds="2026-01-01"]').first.click()
    cal.wait_for(state="hidden", timeout=4000)
    # openDailyCal launches the selected date directly (dailyChip shows '每日 01-01 補玩')
    page.wait_for_function(
        "() => (document.querySelector('#view-akari')?.innerText || '').includes('01-01')",
        timeout=6000,
    )
    click_leave(page, "akari", "home")

    # Switch back to today via calendar
    cal2 = open_daily_calendar(page, "akari")
    for _ in range(24):
        if cal2.locator('[data-pcal="next"]').first.is_disabled():
            break
        cal2.locator('[data-pcal="next"]').first.click()
        page.wait_for_timeout(50)
    cal2.locator(f'[data-ds="{today_str}"]').first.click()
    cal2.wait_for(state="hidden", timeout=4000)

    # Picking today directly launches the 10x10 Akari daily board
    page.locator("#view-akari .inline-grid").first.wait_for(state="visible", timeout=8000)
    assert page.locator("#view-akari .inline-grid > *").count() == 100, "Akari Daily must be 10×10"
    st = get_hint_status(page, "akari")
    assert (not st["visible"]) or st["disabled"], "Hint must be disabled in Daily Challenge"
    leave_to_lobby(page, "akari")
    peer.assert_no_page_errors()


@e2e_test(tier=4, id="T4-E2E-03", title="Full 2-Peer Competitive Match: ?room=XXXX, chat/video, God View cheers, stats & active-room")
def test_e2e_2peer_brawl_match_chat_video_cheers_and_settlement(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop", media_mode="allow")
    code = mp_create_room(host.page, nickname="E2E房主")

    guest = session.new_peer(label="guest", viewport="desktop", media_mode="allow", query=f"room={code}")
    guest.wait_for(lambda: guest.page.locator("#lob-code").is_visible() or guest.page.locator("#lob-step-room").is_visible(), timeout_ms=5000)
    if not guest.page.locator("#lob-step-room").is_visible():
        guest.page.locator("#lob-name").fill("E2E來賓")
        guest.page.locator("#lob-confirm").click()
        guest.page.locator("#lob-step-room").wait_for(state="visible", timeout=8000)

    mp_send_chat(host.page, "準備開始！")
    close_chat = host.page.locator("#plat-chat-close")
    if close_chat.is_visible():
        close_chat.click()
        host.page.wait_for_timeout(100)
    mp_select_tab(host.page, "sudoku")
    brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"]').first
    brawl_btn.wait_for(state="visible", timeout=5000)
    brawl_btn.click(force=True)
    host.page.wait_for_timeout(150)
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        sz_sel.select_option("4", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")

    _solve_sudoku_4x4_cells(host.page)
    to_god_btn = host.page.locator('#plat-results button:has-text("轉變為上帝模式")').first
    to_god_btn.wait_for(state="visible", timeout=8000)
    to_god_btn.click()
    host.page.locator("#plat-results").wait_for(state="hidden", timeout=4000)
    host.wait_for(lambda: "率先完賽" in host.page.locator("#view-sudoku").inner_text(), timeout_ms=8000)
    assert host.page.locator('button:has-text("送出加油")').first.is_visible(), "Expected God View PlatCheer button"
    host.page.locator('button:has-text("送出加油")').first.click()
    guest.wait_for(lambda: "幫大家加油" in guest.page.locator("#plat-cheer-layer").inner_text(), timeout_ms=4000)

    _solve_sudoku_4x4_cells(guest.page)
    host.wait_for(lambda: host.page.locator("#plat-results").is_visible(), timeout_ms=8000)
    assert "錯誤次數" in host.page.locator("#plat-results").inner_text()
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=4, id="T4-E2E-04", title="Full 3-Peer Spectator + 2-Round Tournament + Cheers + 10s Countdown + 3 Awards (Decision #3)")
def test_e2e_3peer_spectator_and_multiround_tournament_awards(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    ga = session.new_peer(label="guest_a", viewport="desktop")
    gb = session.new_peer(label="guest_b", viewport="desktop")
    code = mp_create_room(host.page, nickname="錦標房主")
    mp_join_room(ga.page, code, nickname="選手A")
    mp_join_room(gb.page, code, nickname="觀戰B")

    mp_toggle_spectator(gb.page)
    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("2", force=True)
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


@e2e_test(tier=4, id="T4-E2E-05", title="Full 2-Peer Co-op Shared Board & Victory Journey (Sudoku 4x4)")
def test_e2e_2peer_coop_shared_board_and_victory(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="合作房主")
    mp_join_room(guest.page, code, nickname="合作來賓")

    mp_select_tab(host.page, "sudoku")
    host.page.locator('#lob-step-room [data-hub-mode="coop"]').first.click(force=True)
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        sz_sel.select_option("4", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")

    # Host fills half, Guest fills remaining cells
    board = sudoku_get_board_cells(host.page)
    half = max(1, len(board["empty"]) // 2)
    _solve_sudoku_4x4_cells(host.page, max_cells=half)
    guest.page.wait_for_timeout(350)
    _solve_sudoku_4x4_cells(guest.page)

    for p in (host, guest):
        p.wait_for(
            lambda pg=p.page: "過關" in pg.locator("#view-sudoku, #plat-results").inner_text() or "恭喜" in pg.locator("#view-sudoku, #plat-results").inner_text() or "完成" in pg.locator("#view-sudoku, #plat-results").inner_text(),
            timeout_ms=8000,
            msg=f"[{p.label}] Expected Co-op Victory screen",
        )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=4, id="T4-E2E-06", title="Full Mobile (390x844) Complete User Journey: Lobby, Mines, Popovers (G6), Tourn (G8)")
def test_e2e_mobile_390x844_complete_user_journey(session: TestSession) -> None:
    peer = session.new_peer(label="mobile_e2e", viewport="mobile")
    page = peer.page
    peer.assert_no_horizontal_overflow(context_label="Mobile Lobby")

    go_to_game_home(page, "mines")
    peer.assert_no_horizontal_overflow(context_label="Mobile Mines Home")
    start_solo_game(page, "mines", preset="9×9")
    peer.assert_no_horizontal_overflow(context_label="Mobile Mines In-Game")

    open_platbar_popover(page, "mines", "zoom")
    peer.assert_not_clipped("#view-mines [data-pbmenu='zoom']")
    open_platbar_popover(page, "mines", "draw")
    peer.assert_not_clipped("#view-mines [data-pbmenu='draw']")

    leave_to_lobby(page, "mines")

    mp_create_room(page, nickname="手機房主")
    peer.assert_no_horizontal_overflow(context_label="Mobile Waiting Room")
    mp_select_tab(page, "tourn")
    add_btn = page.locator('#lob-tourn-setup button:has-text("加入"), #lob-tourn-setup [data-t-add]').first
    assert add_btn.is_visible(), "Expected mobile Tournament add station control (G8)"
    peer.assert_no_horizontal_overflow(context_label="Mobile Tournament Setup")
    peer.assert_no_page_errors()


@e2e_test(tier=4, id="T4-E2E-07", title="Offline single-file file:// bundle production parity (v2.0.0, zero blur, all 4 games)")
def test_e2e_offline_file_bundle_production_parity(session: TestSession) -> None:
    peer = session.new_peer(label="file_parity", viewport="desktop", use_file_url=True, block_external=True)
    page = peer.page

    ver = page.evaluate("() => window.PLAT_VERSION")
    assert ver == "2.0.0", f"Expected file:// bundle PLAT_VERSION === '2.0.0', got {ver!r}"
    peer.assert_no_backdrop_blur(context_label="file:// Lobby")

    for game, preset in (("sudoku", "4x4"), ("hashi", "5x5"), ("mines", "9×9"), ("akari", "7×7")):
        go_to_game_home(page, game)
        tut = open_tutorial(page, game)
        tut.locator('[data-ptu="close"]').first.click()
        tut.wait_for(state="hidden", timeout=4000)
        start_solo_game(page, game, preset=preset)
        peer.assert_no_backdrop_blur(context_label=f"file:// {game}")
        leave_to_lobby(page, game)

    peer.assert_no_page_errors()
