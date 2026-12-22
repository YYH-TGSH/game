"""Tier 1.2 — 4 Standalone Game Homes E2E Tests (12 Tests: T1-GH-01 .. T1-GH-12)."""

from __future__ import annotations

import datetime
import json
import re

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    ALL_GAMES,
    close_setup_if_open,
    go_to_game_home,
    mp_create_room,
    open_daily_calendar,
    open_solo_setup_if_modal,
    open_tutorial,
    return_to_lobby_from_game_home,
    start_daily_game,
    sudoku_get_board_cells,
    wait_for_view,
)


def _step_through_tutorial(page, expected_steps: int) -> list[str]:
    """Walk through #plat-tutorial verifying step count, prev disabled on 0, next advances, final CTA."""
    tut = page.locator("#plat-tutorial")
    tut.wait_for(state="visible", timeout=5000)

    prev_btn = tut.locator('[data-ptu="prev"]').first
    if prev_btn.is_visible():
        assert prev_btn.is_disabled() or prev_btn.evaluate("el => getComputedStyle(el).visibility === 'hidden'"), (
            "Expected '上一步' button to be disabled/hidden on step 0"
        )

    captions: list[str] = []
    for step_idx in range(expected_steps):
        cap = tut.locator("[data-ptu-cap]").inner_text().strip() if tut.locator("[data-ptu-cap]").count() else tut.inner_text().strip()
        captions.append(cap)
        if step_idx < expected_steps - 1:
            nxt = tut.locator('[data-ptu="next"]').first
            assert nxt.is_visible(), f"Expected '下一步' visible on step {step_idx} of {expected_steps}"
            nxt.click()
            page.wait_for_timeout(120)
        else:
            done_btn = tut.locator('[data-ptu="done"], button:has-text("開始遊戲"), button:has-text("完成"), button:has-text("開始挑戰")').first
            assert done_btn.is_visible(), f"Expected final step CTA visible on step {step_idx + 1} of {expected_steps}"
            nxt_still = tut.locator('[data-ptu="next"]')
            assert nxt_still.count() == 0 or not nxt_still.first.is_visible(), (
                f"Expected tutorial to end at {expected_steps} steps, but '下一步' is still visible"
            )
    return captions


@e2e_test(tier=1, id="T1-GH-01", title="Sudoku home specs (4x4/9x9/16x16 x 3 diffs), daily 9x9, 4-step interactive tutorial")
def test_sudoku_home_specs_daily_and_4step_tutorial(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "sudoku")

    # 1. Verify 3 sizes & 3 diffs
    used_modal = open_solo_setup_if_modal(page, "sudoku")
    scope = page.locator("#plat-setup") if used_modal else page.locator("#view-sudoku")
    txt = scope.inner_text()
    for sz in ("4", "9", "16"):
        assert re.search(rf"{sz}\s*[x×]\s*{sz}", txt, re.I), f"Sudoku missing size preset {sz}×{sz} in: {txt!r}"
    assert "簡單" in txt, "Sudoku missing '簡單' difficulty"
    assert ("普通" in txt or "中等" in txt), "Sudoku missing '普通'/'中等' difficulty"
    assert "困難" in txt, "Sudoku missing '困難' difficulty"
    if used_modal:
        close_setup_if_open(page)

    # 2. 4-step interactive tutorial (Step 1 demo fills cell on digit click)
    tut = open_tutorial(page, "sudoku")
    # Interactive demo on step 0: click a digit button inside tutorial content
    demo_btns = tut.locator("[data-ptu-content] button")
    assert demo_btns.count() > 0, "Expected interactive digit buttons in Sudoku Tutorial Step 1 demo"
    demo_btns.first.click()
    page.wait_for_timeout(120)
    _step_through_tutorial(page, expected_steps=4)
    tut.locator('[data-ptu="close"], [data-ptu="done"]').first.click()
    tut.wait_for(state="hidden", timeout=4000)

    # 3. Daily challenge launches 9x9 board
    start_daily_game(page, "sudoku")
    board = sudoku_get_board_cells(page)
    assert board is not None and board["n"] == 9, f"Expected Sudoku Daily Challenge to be 9×9, got {board}"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-02", title="Sudoku standalone home Stitch v2 inline layout (Solo + Daily cards directly on home)")
def test_sudoku_home_stitch_v2_inline_layout(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"sudoku_home_{vp}", viewport=vp)
        page = peer.page
        go_to_game_home(page, "sudoku")

        # Stitch v2 (_23/_24): size & difficulty selectors live directly on home without clicking #plat-setup
        home_text = page.locator("#view-sudoku").inner_text()
        has_inline_sizes = all(
            re.search(rf"{n}\s*[x×]\s*{n}", home_text, re.I) for n in ("4", "9", "16")
        )
        has_inline_diffs = ("簡單" in home_text) and ("困難" in home_text)
        assert has_inline_sizes and has_inline_diffs, (
            f"[{vp}] Expected Stitch v2 Sudoku Home (_23/_24) to render inline 4×4/9×9/16×16 & difficulty selectors "
            f"directly on home without opening #plat-setup modal"
        )
        assert "待挑戰" in home_text or "尚無紀錄" in home_text or "每日" in home_text
        peer.assert_no_horizontal_overflow(context_label=f"Sudoku home {vp}")
        peer.assert_no_page_errors()
        peer.close()


@e2e_test(tier=1, id="T1-GH-03", title="Hashi 5 presets, custom 5-100 with dynamic WxH CTA, and daily 10x10 (Decision #2)")
def test_hashi_home_5_presets_custom_5_to_100_and_daily_10x10(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "hashi", dismiss_tutorial=True)

    used_modal = open_solo_setup_if_modal(page, "hashi")
    scope = page.locator("#plat-setup") if used_modal else page.locator("#view-hashi")
    txt = scope.inner_text()
    for p in ("5x5", "10x10", "10x20", "15x15", "20x20"):
        pat = p.replace("x", r"\s*[x×]\s*")
        assert re.search(pat, txt, re.I), f"Hashi missing confirmed preset {p} (Decision #2)"

    # Open custom & test 30x40 (must NOT be capped at 25!)
    cust_toggle = scope.locator('[data-pse="cust-toggle"], button:has-text("自訂")').first
    assert cust_toggle.is_visible(), "Hashi missing custom size toggle"
    cust_toggle.click()
    page.wait_for_timeout(100)

    w_inp = scope.locator('[data-pse-field="w"], input[name="w"]').first
    h_inp = scope.locator('[data-pse-field="h"], input[name="h"]').first
    assert w_inp.is_visible() and h_inp.is_visible(), "Hashi custom W/H inputs not visible"
    w_inp.fill("30")
    w_inp.dispatch_event("input")
    h_inp.fill("40")
    h_inp.dispatch_event("input")
    page.wait_for_timeout(100)

    cta = scope.locator('[data-pse="cust-start"], button:has-text("30")').first
    cta_txt = cta.inner_text()
    assert re.search(r"30\s*[x×]\s*40", cta_txt, re.I), (
        f"Expected Hashi custom CTA to show 30×40 (5–100 allowed, NOT capped at 25), got {cta_txt!r}"
    )

    if used_modal:
        close_setup_if_open(page)

    # Daily challenge launches 10x10 (NOT 9x9)
    start_daily_game(page, "hashi")
    # Inspect board viewBox width: SCALE=60 -> 10x10 grid has viewBox around 10*60..12*60
    vb_info = page.evaluate(
        """() => {
            const island = document.querySelector('#view-hashi svg .hashi-island');
            const svg = island ? island.closest('svg') : null;
            if (!svg) return null;
            const vb = svg.viewBox.baseVal;
            const islands = svg.querySelectorAll('.hashi-island').length;
            return { w: vb.width, h: vb.height, islands };
        }"""
    )
    assert vb_info is not None and vb_info["islands"] >= 10, f"Hashi daily board did not render islands: {vb_info}"
    # Verify 10x10 grid coordinate span (not 9x9 or 5x5): viewBox is (10+1)*60 = 660 or 10*60+padding
    assert vb_info["w"] == vb_info["h"] and vb_info["w"] >= 600, (
        f"Expected Hashi Daily to be 10×10 square board (viewBox >= 600), got {vb_info}"
    )
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-04", title="Hashi 6-step tutorial and Stitch v2 inline home layout")
def test_hashi_home_6step_tutorial_and_v2_layout(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "hashi", dismiss_tutorial=True)

    # 6-step tutorial
    tut = open_tutorial(page, "hashi")
    _step_through_tutorial(page, expected_steps=6)
    tut.locator('[data-ptu="close"], [data-ptu="done"]').first.click()
    tut.wait_for(state="hidden", timeout=4000)

    # Stitch v2 (_25) inline preset/custom card & daily copy directly on home
    home_text = page.locator("#view-hashi").inner_text()
    has_inline_presets = re.search(r"5\s*[x×]\s*5", home_text, re.I) and re.search(r"20\s*[x×]\s*20", home_text, re.I)
    assert has_inline_presets, (
        "Expected Stitch v2 Hashi Home (_25) to render inline 5-preset & custom 5–100 controls directly on home"
    )
    assert "5 ~ 100" in home_text or "5–100" in home_text or "100" in home_text, (
        "Expected Hashi inline custom 5~100 guidance on home"
    )
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-05", title="Minesweeper confirmed specs (9x9/16x16/custom) & forbidden removals (Decision #1, G4)")
def test_mines_home_confirmed_specs_and_forbidden_removals(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "mines")

    home_text = page.locator("#view-mines").inner_text()
    used_modal = open_solo_setup_if_modal(page, "mines")
    scope = page.locator("#plat-setup") if used_modal else page.locator("#view-mines")
    setup_text = scope.inner_text()
    combined = home_text + "\n" + setup_text

    # Confirmed presets
    assert re.search(r"9\s*[x×]\s*9", combined, re.I) and "10" in combined, "Mines missing 9×9 (10雷) preset"
    assert re.search(r"16\s*[x×]\s*16", combined, re.I) and "40" in combined, "Mines missing 16×16 (40雷) preset"
    assert "自訂" in combined, "Mines missing 自訂盤面 option"

    # Strict forbidden removals (Decision #1 & Gap G4)
    for forbidden in ("16×30", "16x30", "30×16", "30x16", "首步安全保證", "無猜謎", "100% 準確率"):
        assert forbidden not in combined, (
            f"Decision #1 / Gap G4 violation: forbidden copy/preset {forbidden!r} found on Minesweeper home/setup"
        )

    # Verify custom inputs exist with expected ranges
    cust_toggle = scope.locator('[data-pse="cust-toggle"], button:has-text("自訂")').first
    if cust_toggle.is_visible():
        cust_toggle.click()
        page.wait_for_timeout(100)
    assert scope.locator('[data-pse-field="w"], input[name="w"]').first.is_visible()
    assert scope.locator('[data-pse-field="h"], input[name="h"]').first.is_visible()
    assert scope.locator('[data-pse-field="mines"], input[name="mines"]').first.is_visible()

    if used_modal:
        close_setup_if_open(page)

    # Daily launches 9x9 (81 cells) with 10 mines
    start_daily_game(page, "mines")
    cell_count = page.locator("#view-mines .mine-cell").count()
    assert cell_count == 81, f"Expected Minesweeper Daily to launch 9×9 (81 cells), got {cell_count}"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-06", title="Minesweeper 4-step playable tutorial and Stitch v2 inline home layout")
def test_mines_home_4step_playable_tutorial_and_v2_layout(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "mines")

    tut = open_tutorial(page, "mines")
    # Step 1 interactive playable 3x3 Minesweeper demo
    demo_cells = tut.locator("[data-ptu-content] button")
    assert demo_cells.count() >= 9, f"Expected playable 3×3 demo (>=9 buttons) in Mines Tutorial Step 1, got {demo_cells.count()}"
    demo_cells.first.click()
    page.wait_for_timeout(150)

    captions = _step_through_tutorial(page, expected_steps=4)
    all_tut_text = " ".join(captions)
    assert "雙擊" in all_tut_text or "快開" in all_tut_text or "展開" in all_tut_text, (
        f"Expected Mines Tutorial Step 3 to mention double-click chord, got captions={captions}"
    )
    tut.locator('[data-ptu="close"], [data-ptu="done"]').first.click()
    tut.wait_for(state="hidden", timeout=4000)

    # Stitch v2 (_27) inline home layout with presets & empty-state record copy
    home_text = page.locator("#view-mines").inner_text()
    assert re.search(r"9\s*[x×]\s*9", home_text, re.I) and re.search(r"16\s*[x×]\s*16", home_text, re.I), (
        "Expected Stitch v2 Minesweeper Home (_27) to render inline 9×9 / 16×16 preset cards directly on home"
    )
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-07", title="Akari confirmed specs (7x7/10x10/12x12, NO 14x14) and daily 10x10 (Decision #2)")
def test_akari_home_confirmed_specs_no_14x14_daily_10x10(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "akari")

    home_text = page.locator("#view-akari").inner_text()
    used_modal = open_solo_setup_if_modal(page, "akari")
    scope = page.locator("#plat-setup") if used_modal else page.locator("#view-akari")
    combined = home_text + "\n" + scope.inner_text()

    for sz in ("7", "10", "12"):
        assert re.search(rf"{sz}\s*[x×]\s*{sz}", combined, re.I), f"Akari missing confirmed size {sz}×{sz} (Decision #2)"
    assert not re.search(r"14\s*[x×]\s*14", combined, re.I), (
        "Decision #2 violation: forbidden 14×14 Akari size found"
    )

    if used_modal:
        close_setup_if_open(page)

    # Daily launches 10x10 grid (100 cells inside .inline-grid)
    start_daily_game(page, "akari")
    total_cells = page.locator("#view-akari .inline-grid > *").count()
    assert total_cells == 100, f"Expected Akari Daily to launch 10×10 (100 grid cells), got {total_cells}"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-08", title="Akari 3-step tutorial and Stitch v2 inline home layout")
def test_akari_home_3step_tutorial_and_v2_layout(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_game_home(page, "akari")

    tut = open_tutorial(page, "akari")
    _step_through_tutorial(page, expected_steps=3)
    tut.locator('[data-ptu="close"], [data-ptu="done"]').first.click()
    tut.wait_for(state="hidden", timeout=4000)

    home_text = page.locator("#view-akari").inner_text()
    has_inline_sizes = all(re.search(rf"{n}\s*[x×]\s*{n}", home_text, re.I) for n in ("7", "10", "12"))
    assert has_inline_sizes, (
        "Expected Stitch v2 Akari Home (_29) to render inline 7×7 / 10×10 / 12×12 pills directly on home"
    )
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-09", title="Daily date switcher prev/next buttons and per-date status updates")
def test_daily_date_switcher_prev_next_and_status_update(session: TestSession) -> None:
    today = datetime.date.today()
    today_str = today.isoformat()
    yest_str = (today - datetime.timedelta(days=1)).isoformat()

    seeded = {
        "sudoku_daily_records": json.dumps({today_str: 88}),
        "sudoku_daily_streak": json.dumps({"count": 1, "lastDate": today_str}),
    }
    peer = session.new_peer(label="desktop", viewport="desktop", storage=seeded)
    page = peer.page

    go_to_game_home(page, "sudoku")
    root = page.locator("#view-sudoku")
    cal_btn = root.locator('[data-ph="cal"]').first
    prev_btn = root.locator('[data-ph="prev"]').first
    next_btn = root.locator('[data-ph="next"]').first

    assert today_str in cal_btn.inner_text(), f"Expected today {today_str} in date switcher, got {cal_btn.inner_text()!r}"
    assert next_btn.is_disabled(), "Expected '▶' next-day button to be disabled on today's date"
    home_today_text = root.inner_text()
    assert "已完成" in home_today_text or "✓" in home_today_text or "01:28" in home_today_text, (
        f"Expected seeded today completion indicator on Sudoku home, got: {home_today_text!r}"
    )

    # Click ◀ -> moves to yesterday, enables ▶, and status shifts to unplayed
    prev_btn.click()
    page.wait_for_timeout(150)
    assert yest_str in cal_btn.inner_text(), f"Expected yesterday {yest_str} after clicking ◀, got {cal_btn.inner_text()!r}"
    assert not next_btn.is_disabled(), "Expected '▶' next-day button to become enabled after moving to yesterday"
    assert "01:28" not in root.inner_text(), "Yesterday unplayed date must not display today's completion time"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-10", title="Daily 42-cell calendar modal navigation, today highlight, future disabled, past selection")
def test_daily_42_cell_calendar_modal_navigation_and_selection(session: TestSession) -> None:
    today = datetime.date.today()
    today_str = today.isoformat()
    yest_str = (today - datetime.timedelta(days=1)).isoformat()
    seeded = {
        "akari_daily_records": json.dumps({today_str: 75}),
        "akari_daily_streak": json.dumps({"count": 1, "last": today_str}),
    }
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"cal_{vp}", viewport=vp, storage=seeded)
        page = peer.page
        go_to_game_home(page, "akari")

        cal = open_daily_calendar(page, "akari")
        # 42 day cells (6x7 grid)
        cells = cal.locator(".pcal-cells > *")
        assert cells.count() == 42, f"[{vp}] Expected exact 42 calendar cells (6×7), got {cells.count()}"

        # Today cell present and shows completion mark ✓
        today_cell = cal.locator(f'[data-ds="{today_str}"]').first
        assert today_cell.is_visible(), f"[{vp}] Today cell {today_str} not visible in calendar"
        assert "✓" in today_cell.inner_text() or today_cell.evaluate("el => el.className.includes('done')"), (
            f"[{vp}] Expected completed today cell to show ✓/done styling"
        )

        # Future date (if in current month) must be disabled
        tomorrow = today + datetime.timedelta(days=1)
        if tomorrow.month == today.month:
            tom_cell = cal.locator(f'[data-ds="{tomorrow.isoformat()}"]').first
            if tom_cell.count() > 0:
                assert tom_cell.is_disabled(), f"[{vp}] Future date {tomorrow.isoformat()} must be disabled"

        # Next month button disabled on current month
        assert cal.locator('[data-pcal="next"]').first.is_disabled(), (
            f"[{vp}] Expected next-month ▶ disabled on current month"
        )

        # Select yesterday (if in current month, else navigate back 1 month)
        if (today - datetime.timedelta(days=1)).month != today.month:
            cal.locator('[data-pcal="prev"]').first.click()
            page.wait_for_timeout(120)
        yest_cell = cal.locator(f'[data-ds="{yest_str}"]').first
        assert yest_cell.is_visible() and not yest_cell.is_disabled(), (
            f"[{vp}] Expected yesterday {yest_str} to be selectable"
        )
        yest_cell.click()
        cal.wait_for(state="hidden", timeout=4000)

        yest_mmdd = yest_str[5:]
        assert yest_mmdd in page.locator("#view-akari").inner_text(), (
            f"[{vp}] Expected selected calendar date {yest_mmdd} reflected on daily board"
        )
        peer.assert_no_page_errors()
        peer.close()


@e2e_test(tier=1, id="T1-GH-11", title="Game homes show dark ink dock capsule ONLY when connected to an active room")
def test_game_homes_connected_dock_capsule_visibility(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    # 1. Solo (disconnected): dock capsule hidden on game home
    go_to_game_home(page, "sudoku")
    assert not page.locator('#view-sudoku [data-ph="dock-chat"]').is_visible(), (
        "Connected dock chat button must be hidden when not in a multiplayer room"
    )
    return_to_lobby_from_game_home(page, "sudoku")

    # 2. Create room -> visit standalone game home -> dock capsule appears and toggles chat
    mp_create_room(page, nickname="連廳測試")
    page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
    wait_for_view(page, "home")
    go_to_game_home(page, "sudoku")

    dock_chat = page.locator('#view-sudoku [data-ph="dock-chat"]').first
    assert dock_chat.is_visible(), "Expected connected dock capsule (💬) to appear on game home while in room"
    dock_chat.click()
    page.locator("#plat-chat-panel").wait_for(state="visible", timeout=5000)
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-GH-12", title="All 4 standalone homes mobile (390x844) layout, zero overflow, v2.0.0 footer, back to Lobby")
def test_all_4_homes_mobile_layout_and_back_to_lobby(session: TestSession) -> None:
    peer = session.new_peer(label="mobile", viewport="mobile")
    page = peer.page

    for g in ALL_GAMES:
        go_to_game_home(page, g, dismiss_tutorial=True)
        peer.assert_no_horizontal_overflow(context_label=f"{g} mobile home")
        # Ensure non-empty mount (guards PHREG regression where returning blanks home)
        root_text = page.locator(f"#view-{g}").inner_text().strip()
        assert len(root_text) > 10, f"Game home {g} rendered empty content on mobile"
        assert "v2.0.0" in root_text, (
            f"Expected 'v2.0.0' footer on {g} standalone mobile home (got version absent)"
        )
        return_to_lobby_from_game_home(page, g)

    # Re-enter first game to verify PHREG never blanks after cycling all 4 games
    go_to_game_home(page, "sudoku")
    assert len(page.locator("#view-sudoku").inner_text().strip()) > 10
    peer.assert_no_page_errors()
