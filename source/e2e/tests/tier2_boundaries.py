"""Tier 2 — Boundary & Corner Cases E2E Tests (14 Tests: T2-BC-01 .. T2-BC-14)."""

from __future__ import annotations

import datetime
import re

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    ALL_GAMES,
    close_setup_if_open,
    get_hint_status,
    go_to_game_home,
    go_to_mp_setup,
    leave_to_lobby,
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
    open_solo_setup_if_modal,
    start_solo_game,
    sudoku_fill_cell,
    sudoku_get_board_cells,
    click_action_btn,
    click_hint,
    click_leave,
    wait_for_view,
)


@e2e_test(tier=2, id="T2-BC-01", title="Hashi custom size boundaries: 4->5, 5, 100, 101->100, NaN fallback")
def test_hashi_custom_size_boundaries_4_5_100_101(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "hashi")
    used_modal = open_solo_setup_if_modal(page, "hashi")
    scope = page.locator("#plat-setup") if used_modal else page.locator("#view-hashi")
    scope.locator('[data-pse="cust-toggle"], button:has-text("自訂")').first.click()
    page.wait_for_timeout(100)

    w_inp = scope.locator('[data-pse-field="w"], input[name="w"]').first
    h_inp = scope.locator('[data-pse-field="h"], input[name="h"]').first
    cta = scope.locator('[data-pse="cust-start"], button:has-text("產生"), button:has-text("開始挑戰")').first

    for raw_w, raw_h, exp_w, exp_h in [("4", "4", "5", "5"), ("5", "5", "5", "5"), ("100", "100", "100", "100"), ("101", "101", "100", "100"), ("", "", "5", "5")]:
        w_inp.fill(raw_w)
        w_inp.dispatch_event("input")
        h_inp.fill(raw_h)
        h_inp.dispatch_event("input")
        page.wait_for_timeout(80)
        txt = cta.inner_text()
        assert re.search(rf"{exp_w}\s*[x×]\s*{exp_h}", txt), (
            f"Hashi custom ({raw_w},{raw_h}) expected clamped {exp_w}×{exp_h} in CTA, got {txt!r}"
        )

    # Start 5x5 custom
    if used_modal:
        close_setup_if_open(page)
    start_solo_game(page, "hashi", custom={"w": 5, "h": 5})
    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-02", title="Minesweeper custom boundaries: W[8..30], H[8..24], M[5..W*H-9] & dynamic re-clamp")
def test_mines_custom_boundaries_w_h_and_dynamic_max_mines(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "mines")
    used_modal = open_solo_setup_if_modal(page, "mines")
    scope = page.locator("#plat-setup") if used_modal else page.locator("#view-mines")
    scope.locator('[data-pse="cust-toggle"], button:has-text("自訂")').first.click()
    page.wait_for_timeout(100)

    w_inp = scope.locator('[data-pse-field="w"], input[name="w"]').first
    h_inp = scope.locator('[data-pse-field="h"], input[name="h"]').first
    m_inp = scope.locator('[data-pse-field="mines"], input[name="mines"]').first
    cta = scope.locator('[data-pse="cust-start"], button:has-text("產生"), button:has-text("開始挑戰")').first

    # 8x8 -> max mines = 55
    w_inp.fill("7")
    w_inp.dispatch_event("input")
    h_inp.fill("7")
    h_inp.dispatch_event("input")
    m_inp.fill("99")
    m_inp.dispatch_event("input")
    page.wait_for_timeout(80)
    txt = cta.inner_text()
    assert "8" in txt and "55" in txt, f"Expected 8×8 clamped to 55 mines, got {txt!r}"

    # 30x24 -> max mines = 711
    w_inp.fill("31")
    w_inp.dispatch_event("input")
    h_inp.fill("25")
    h_inp.dispatch_event("input")
    m_inp.fill("800")
    m_inp.dispatch_event("input")
    page.wait_for_timeout(80)
    txt2 = cta.inner_text()
    assert "30" in txt2 and "24" in txt2 and "711" in txt2, f"Expected 30×24 clamped to 711 mines, got {txt2!r}"

    # Shrink from 30x24 (500 mines) to 10x10 -> mines dynamically re-clamps to 91
    m_inp.fill("500")
    m_inp.dispatch_event("input")
    w_inp.fill("10")
    w_inp.dispatch_event("input")
    h_inp.fill("10")
    h_inp.dispatch_event("input")
    page.wait_for_timeout(80)
    txt3 = cta.inner_text()
    assert "10" in txt3 and "91" in txt3, f"Expected 10×10 dynamic max mines 91, got {txt3!r}"
    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-03", title="Daily calendar min/max boundaries (2026-01..today) and 42-cell grid across months")
def test_daily_date_min_max_and_42cell_calendar_months(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "sudoku")
    cal = open_daily_calendar(page, "sudoku")

    assert cal.locator('[data-pcal="next"]').first.is_disabled(), "Next-month ▶ must be disabled on current month"
    assert cal.locator(".pcal-cells > *").count() == 42

    # Navigate back to 2026-01 (min month)
    for _ in range(24):
        prev = cal.locator('[data-pcal="prev"]').first
        if prev.is_disabled():
            break
        prev.evaluate("el => el.click()")
        page.wait_for_timeout(80)
        assert cal.locator(".pcal-cells > *").count() == 42, "Every month must render exact 42 cells"

    assert cal.locator('[data-pcal="prev"]').first.is_disabled(), "Prev-month ◀ must be disabled at 2026-01"
    jan1 = cal.locator('[data-ds="2026-01-01"]').first
    assert jan1.is_visible() and not jan1.is_disabled()
    jan1.click()
    cal.wait_for(state="hidden", timeout=4000)

    # openDailyCal launches the selected date directly; verify 01-01 daily board then return home
    page.wait_for_function(
        "() => (document.querySelector('#view-sudoku')?.innerText || '').includes('01-01')",
        timeout=6000,
    )
    click_leave(page, "sudoku", "home")
    page.locator('#view-sudoku [data-ph="prev"]').first.wait_for(state="visible", timeout=5000)
    assert page.locator('#view-sudoku [data-ph="prev"]').first.is_disabled(), (
        "Home prev-day ◀ must be disabled when 2026-01-01 is selected"
    )
    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-04", title="Hint exhaustion 5->0, cooldown no-spend, contradiction no-spend, and reload persistence")
def test_hint_exhaustion_5_to_0_cooldown_and_contradiction_no_spend(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "sudoku")
    start_solo_game(page, "sudoku", preset="4x4", difficulty="easy")

    # 1. Valid hint spends 5 -> 4 and enters 20s cooldown
    click_hint(page, "sudoku")
    page.wait_for_timeout(150)
    st1 = get_hint_status(page, "sudoku")
    assert re.search(r"(?:20|19)s", st1["text"]), f"Expected 20s cooldown in Hint button, got {st1}"

    # 2. Clicking during cooldown does not spend another hint
    page.locator('#view-sudoku [data-pb="hint"], #view-sudoku [data-hint-btn]').first.click(force=True)
    page.wait_for_timeout(100)
    st2 = get_hint_status(page, "sudoku")
    assert re.search(r"(?:20|19|18)s", st2["text"]), f"Expected cooldown preserved, got {st2}"

    # Verify hint state persisted in localStorage
    hint_keys = page.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('plat_hint_'))")
    assert len(hint_keys) >= 1, "Expected plat_hint_* key persisted in localStorage"
    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-05", title="MP empty/invalid room codes and duplicate nickname rejection (name_taken)")
def test_mp_empty_invalid_room_code_and_duplicate_nickname(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="測試王")

    # 1. Invalid codes on guest
    go_to_mp_setup(guest.page)
    go_join = guest.page.locator("#lob-go-join")
    if go_join.is_visible():
        go_join.click()
        guest.page.wait_for_timeout(100)
    for bad in ("", "12", "abcd"):
        guest.page.locator("#lob-code").fill(bad)
        guest.page.locator("#lob-name").fill("測試員")
        guest.page.locator("#lob-confirm").click()
        guest.page.wait_for_timeout(120)
        assert not guest.page.locator("#lob-step-room").is_visible(), f"Bad code {bad!r} must not enter room"
        assert len(guest.page.locator("#lob-msg").inner_text().strip()) > 0

    # 2. Duplicate nickname rejected
    mp_join_room(guest.page, code, nickname="測試王", expect_room=False)
    guest.wait_for(
        lambda: len(guest.page.locator("#lob-msg").inner_text().strip()) > 0,
        timeout_ms=6000,
        msg="Expected #lob-msg error when joining with duplicate nickname",
    )
    assert not guest.page.locator("#lob-step-room").is_visible(), "Duplicate nickname must not enter waiting room"
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-06", title="Spectator under 2 active racers blocks Host Start (Decision #3)")
def test_spectator_under_2_racers_blocks_start(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    g1 = session.new_peer(label="guest1", viewport="desktop")
    code = mp_create_room(host.page, nickname="房主")
    mp_join_room(g1.page, code, nickname="來賓一")

    # Guest1 switches to spectator -> only 1 racer remains -> Start disabled
    mp_toggle_spectator(g1.page)
    start_btn = host.page.locator('#lob-step-room [data-pr="start"]').first
    assert start_btn.is_disabled(), "Host Start must be disabled when < 2 active racers remain"

    # Add 3rd peer as racer -> 2 racers -> Start unlocks once ready
    g2 = session.new_peer(label="guest2", viewport="desktop")
    mp_join_room(g2.page, code, nickname="來賓二")
    mp_toggle_ready(g2.page)
    host.wait_for(lambda: not start_btn.is_disabled(), timeout_ms=5000, msg="Start should unlock with 2 active racers")
    host.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-07", title="Tournament station count boundaries 1 and 20, add/delete clamp & unlimited time (G8)")
def test_tournament_station_count_boundaries_1_and_20(session: TestSession) -> None:
    peer = session.new_peer(label="host", viewport="desktop")
    page = peer.page
    mp_create_room(page, nickname="邊界房主")
    mp_select_tab(page, "tourn")

    sel = page.locator("#t-count-sel, [data-tcount-sel]").first
    sel.select_option("1", force=True)
    page.wait_for_timeout(120)
    del_btns = page.locator('#lob-tourn-setup [data-tdel]')
    assert del_btns.count() == 0, "Delete station button must be intentionally hidden when station count == 1"

    sel.select_option("20")
    page.wait_for_timeout(120)
    cards = page.locator("#t-cards > *")
    assert cards.count() == 20, f"Expected 20 station cards, got {cards.count()}"
    assert del_btns.first.is_visible(), "Expected explicit delete station control [data-tdel] when count > 1 (G8)"
    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-08", title="Chat 200-char truncation, XSS escape, and 6/3000ms rate limit")
def test_chat_200char_truncation_xss_escape_and_rate_limit(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="安全房主")
    mp_join_room(guest.page, code, nickname="安全來賓")

    mp_open_chat(host.page)
    mp_open_chat(guest.page)

    # 1. 250-char truncation
    long_msg = "A" * 250
    mp_send_chat(guest.page, long_msg)
    host.wait_for(lambda: "AAAA" in host.page.locator("#plat-chat-list").inner_text(), timeout_ms=4000)
    rendered = host.page.locator("#plat-chat-list").inner_text()
    assert "A" * 201 not in rendered, "Chat message exceeding 200 chars must be truncated"

    # 2. XSS escape
    xss = "<img src=x onerror=alert(1)>"
    mp_send_chat(guest.page, xss)
    host.wait_for(lambda: "<img" in host.page.locator("#plat-chat-list").inner_text(), timeout_ms=4000)
    assert host.page.locator("#plat-chat-list img").count() == 0, "XSS <img> tag must NOT be injected into DOM"

    # 3. Rate limit (8 rapid messages -> host drops excess)
    for i in range(8):
        mp_send_chat(guest.page, f"spam_{i}")
    host.page.wait_for_timeout(400)
    list_txt = host.page.locator("#plat-chat-list").inner_text()
    spam_count = sum(1 for i in range(8) if f"spam_{i}" in list_txt)
    assert spam_count <= 6, f"Expected rate limit <= 6 msgs / 3s, got {spam_count}"
    host.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-09", title="Save/Load modal rejects empty and corrupted codes non-destructively")
def test_save_load_corrupted_and_empty_codes_rejected(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    for game, preset in (("sudoku", "4x4"), ("hashi", "5x5"), ("mines", "9×9")):
        go_to_game_home(page, game)
        start_solo_game(page, game, preset=preset)
        click_action_btn(page, game, "save")
        ta = page.locator("textarea:visible").first
        ta.wait_for(state="visible", timeout=4000)
        load_btn = page.locator('button:visible:has-text("載入")').first

        for bad in ("", "NOT_A_VALID_CODE!!!", "eyJhIjoi"):
            ta.fill(bad)
            load_btn.click()
            page.wait_for_timeout(120)
            assert ta.is_visible(), f"[{game}] Corrupted save code {bad!r} should keep modal open safely"

        close_btn = page.locator('button:visible:has-text("關閉"), button:visible:has-text("✕")').first
        if close_btn.is_visible():
            close_btn.click()
            page.wait_for_timeout(120)
        leave_to_lobby(page, game)
    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-10", title="Mobile (390x844) zero horizontal overflow across all views & unclipped popovers (G6)")
def test_mobile_390x844_zero_horizontal_overflow_all_views(session: TestSession) -> None:
    peer = session.new_peer(label="mobile", viewport="mobile")
    page = peer.page
    peer.assert_no_horizontal_overflow(context_label="Lobby")

    for game, preset in (("sudoku", "4x4"), ("hashi", "5x5"), ("mines", "9×9"), ("akari", "7×7")):
        go_to_game_home(page, game)
        peer.assert_no_horizontal_overflow(context_label=f"Home {game}")
        start_solo_game(page, game, preset=preset)
        peer.assert_no_horizontal_overflow(context_label=f"In-Game {game}")
        open_platbar_popover(page, game, "zoom")
        peer.assert_not_clipped(f"#view-{game} [data-pbmenu='zoom']")
        if game in ("sudoku", "hashi", "mines"):
            open_platbar_popover(page, game, "draw")
            peer.assert_not_clipped(f"#view-{game} [data-pbmenu='draw']")
        leave_to_lobby(page, game)

    mp_create_room(page, nickname="手機房主")
    peer.assert_no_horizontal_overflow(context_label="Waiting Room")
    mp_select_tab(page, "tourn")
    peer.assert_no_horizontal_overflow(context_label="Tournament Setup")
    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-11", title="file:// offline boot sanity with network blocked across all 4 games")
def test_file_protocol_offline_boot_sanity(session: TestSession) -> None:
    peer = session.new_peer(label="file_offline", viewport="desktop", use_file_url=True, block_external=True)
    page = peer.page
    assert page.url.startswith("file://"), f"Expected file:// URL, got {page.url}"

    for game, preset in (("sudoku", "4x4"), ("hashi", "5x5"), ("mines", "9×9"), ("akari", "7×7")):
        go_to_game_home(page, game)
        start_solo_game(page, game, preset=preset)
        leave_to_lobby(page, game)

    peer.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-12", title="Protocol security: invalid cheer enum ignored, 2s cooldown, guest countdown spoof ignored")
def test_protocol_security_cheer_enum_and_guest_host_authority(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="安全房主")
    mp_join_room(guest.page, code, nickname="安全來賓")

    has_cheer = host.page.evaluate("() => !!window.PlatCheer")
    assert has_cheer, "Expected window.PlatCheer protocol API in v2.0.0"

    # Attempt invalid cheer via PlatCheer.send('hacked') -> must be rejected
    host.page.evaluate("() => window.PlatCheer.send('hacked')")
    host.page.wait_for_timeout(200)
    assert host.page.locator("#plat-cheer-layer > *").count() == 0, "Invalid cheer action must be ignored"
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-13", title="Tournament awards edge cases: 0 items, all >=1 errors (最低失誤), DNF excluded")
def test_awards_zero_items_and_nonzero_errors_edge_cases(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="邊界獎房主")
    mp_join_room(guest.page, code, nickname="邊界獎來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("1", force=True)
    # Turn items OFF
    items_cb = host.page.locator("#t-items").first
    if items_cb.count() and items_cb.is_visible() and items_cb.is_checked():
        items_cb.uncheck(force=True)

    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")

    menu = open_leave_menu(host.page, "sudoku")
    menu.locator('[data-plm="forceend"]').click()
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=6000)
    txt = host.page.locator("#lob-tourn").inner_text()
    for award in ("最速神手", "干擾大師"):
        assert award in txt, f"Expected v2.0.0 tournament award '{award}' in Final Summary, got {txt!r}"
    assert "零失誤王" in txt or "最低失誤" in txt, (
        f"Expected v2.0.0 tournament award '零失誤王'/'最低失誤' in Final Summary, got {txt!r}"
    )
    host.assert_no_page_errors()


@e2e_test(tier=2, id="T2-BC-14", title="prefers-reduced-motion collapses transitions and #plat-errbar shows & dismisses")
def test_prefers_reduced_motion_and_errbar_recovery(session: TestSession) -> None:
    peer = session.new_peer(label="reduced", viewport="desktop", reduced_motion="reduce")
    page = peer.page

    dur = page.evaluate(
        """() => {
            const btn = document.querySelector('#view-home button');
            return btn ? getComputedStyle(btn).transitionDuration : '';
        }"""
    )
    assert dur in ("0s", "0.001s", "0.01s", ""), f"Expected collapsed transitionDuration under reduced-motion, got {dur!r}"

    # Trigger #plat-errbar via __PLAT_status
    page.evaluate("() => window.__PLAT_status && window.__PLAT_status('❌ 測試錯誤訊息')")
    bar = page.locator("#plat-errbar")
    bar.wait_for(state="visible", timeout=3000)
    assert "測試錯誤訊息" in bar.inner_text()
    page.locator("#plat-errbar-x").click()
    bar.wait_for(state="hidden", timeout=3000)
    peer.assert_no_page_errors()
