"""Tier 1.1 — Neo-Brutalist Design System & Lobby E2E Tests (11 Tests: T1-DL-01 .. T1-DL-11)."""

from __future__ import annotations

import datetime
import json
import re

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    ALL_GAMES,
    GAME_TITLES,
    assert_color_eq,
    check_hard_offset_shadow,
    click_action_btn,
    go_to_game_home,
    mp_create_room,
    open_daily_calendar,
    open_leave_menu,
    open_tutorial,
    return_to_lobby_from_game_home,
    start_solo_game,
    wait_for_view,
)


@e2e_test(tier=1, id="T1-DL-01", title="Neo-Brutalist design tokens, shadows, borders, 120ms press, dot-grid")
def test_neobrutalist_design_tokens(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    tokens = peer.get_computed_style(
        ":root",
        [
            "--plat-paper",
            "--plat-paper-elevated",
            "--plat-surface",
            "--plat-ink",
            "--plat-sudoku",
            "--plat-hashi",
            "--plat-mines",
            "--plat-akari",
            "--plat-press-ms",
            "--plat-shadow-lg",
        ],
    )
    assert tokens is not None, "Failed to read :root computed CSS variables"
    assert_color_eq(tokens["--plat-paper"], "#fffaf0", "--plat-paper")
    assert_color_eq(tokens["--plat-paper-elevated"], "#ffffff", "--plat-paper-elevated")
    assert_color_eq(tokens["--plat-surface"], "#f1f5f9", "--plat-surface")
    assert_color_eq(tokens["--plat-ink"], "#1e293b", "--plat-ink")
    assert_color_eq(tokens["--plat-sudoku"], "#ffcc00", "--plat-sudoku")
    assert_color_eq(tokens["--plat-hashi"], "#4ade80", "--plat-hashi")
    assert_color_eq(tokens["--plat-mines"], "#fb923c", "--plat-mines")
    assert_color_eq(tokens["--plat-akari"], "#60a5fa", "--plat-akari")
    assert tokens["--plat-press-ms"] in ("120ms", "0.12s"), (
        f"Expected --plat-press-ms to be 120ms, got {tokens['--plat-press-ms']!r}"
    )

    # Dot-grid background on body
    body_style = peer.get_computed_style("body", ["backgroundImage", "backgroundColor"])
    assert "radial-gradient" in (body_style["backgroundImage"] or ""), (
        f"Expected dot-grid radial-gradient on body, got {body_style['backgroundImage']!r}"
    )

    # Primary sheet/card uses warm paper, bold 2px/4px ink border, and hard 0px-blur offset shadow
    sheet_sel = ".home-sheet, #view-home [data-home-sheet], #view-home main > div"
    sheet_style = peer.get_computed_style(sheet_sel, ["backgroundColor", "borderTopWidth", "borderTopColor"])
    assert sheet_style is not None, f"Primary lobby sheet not found via {sheet_sel}"
    assert_color_eq(sheet_style["backgroundColor"], "#fffaf0", "Lobby sheet paper background")
    assert_color_eq(sheet_style["borderTopColor"], "#1e293b", "Lobby sheet ink border color")
    bw = float(re.sub(r"[^0-9.]", "", sheet_style["borderTopWidth"] or "0") or 0)
    assert bw >= 2.0, f"Expected bold Neo-Brutalist border >= 2px, got {sheet_style['borderTopWidth']!r}"
    check_hard_offset_shadow(page, sheet_sel)
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-02", title="Zero backdrop-blur across Lobby, MP, all 4 Homes, In-Game views & modals")
def test_zero_backdrop_blur_lobby_and_all_games(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    # 1. Lobby
    peer.assert_no_backdrop_blur(context_label="Lobby")

    # 2. MP Setup & Waiting Room
    mp_create_room(page, nickname="無模糊測試")
    peer.assert_no_backdrop_blur(context_label="Waiting Room")
    # Leave room back to lobby
    leave_room = page.locator('#lob-step-room [data-pr="leave"]').first
    if leave_room.is_visible():
        leave_room.click()
        page.wait_for_timeout(200)
    page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
    wait_for_view(page, "home")

    # 3. All 4 Homes + Tutorial + Calendar + Active In-Game + Save/Leave modals
    presets = {"sudoku": "4x4", "hashi": "5x5", "mines": "9×9", "akari": "7×7"}
    for game in ALL_GAMES:
        go_to_game_home(page, game, dismiss_tutorial=True)
        peer.assert_no_backdrop_blur(context_label=f"{game} Home")

        # Open Tutorial modal & check
        tut = open_tutorial(page, game)
        peer.assert_no_backdrop_blur(context_label=f"{game} Tutorial modal")
        tut.locator('[data-ptu="close"], button:has-text("跳過"), button:has-text("✕")').first.click()
        tut.wait_for(state="hidden", timeout=4000)

        # Open Calendar modal & check (once on sudoku)
        if game == "sudoku":
            cal = open_daily_calendar(page, game)
            peer.assert_no_backdrop_blur(context_label="Daily Calendar modal")
            cal.locator('[data-pcal="close"], button:has-text("關閉")').first.click()
            cal.wait_for(state="hidden", timeout=4000)

        # Start Solo game & check active board + Save modal + Leave modal
        start_solo_game(page, game, preset=presets[game], difficulty="easy" if game == "sudoku" else None)
        peer.assert_no_backdrop_blur(context_label=f"{game} In-Game")

        # Check Save modal if button exists (catches v1.85.0 Sudoku/Hashi/Mines backdrop-blur overlays!)
        save_btn = page.locator(
            f'#view-{game} button[title*="存檔"], #view-{game} button[title*="載入"], #view-{game} button:has-text("存檔")'
        ).first
        if save_btn.is_visible():
            save_btn.click()
            page.wait_for_timeout(200)
            peer.assert_no_backdrop_blur(context_label=f"{game} Save/Load modal")
            # Close modal
            close_btn = page.locator(
                f'#view-{game} button:has-text("關閉"), #view-{game} button:has-text("取消"), #view-{game} button:has-text("✕")'
            ).last
            if close_btn.is_visible():
                close_btn.click()
                page.wait_for_timeout(150)

        menu = open_leave_menu(page, game)
        peer.assert_no_backdrop_blur(context_label=f"{game} Leave menu")
        menu.locator('[data-plm="home"]').first.click()
        wait_for_view(page, game)
        return_to_lobby_from_game_home(page, game)

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-03", title="Platform version badge is strictly v2.0.0 on Lobby and Game Home")
def test_version_badge_is_v2_0_0(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    plat_ver = page.evaluate("() => window.PLAT_VERSION || ''")
    assert plat_ver == "2.0.0", f"Expected window.PLAT_VERSION === '2.0.0', got {plat_ver!r}"

    lobby_text = page.locator("#view-home").inner_text()
    assert "v2.0.0" in lobby_text, f"Expected 'v2.0.0' in Lobby footer, got version text missing (PLAT_VERSION={plat_ver!r})"
    for old_ver in ("v1.75.0", "v1.80.0", "v1.85.0"):
        assert old_ver not in lobby_text, f"Found stale version string {old_ver!r} in Lobby"

    go_to_game_home(page, "sudoku")
    home_text = page.locator("#view-sudoku").inner_text()
    assert "v2.0.0" in home_text, "Expected 'v2.0.0' footer inside Sudoku standalone home"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-04", title="Lobby desktop 2x2 grid, 4 tilted logo bricks, level cards, view routing")
def test_lobby_desktop_layout_and_4_game_cards(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    # 1. Verify 4 tilted logo bricks (三, 磚, 益, 智) with 4 accent colors
    bricks = page.evaluate(
        """() => Array.from(document.querySelectorAll('#view-home .home-brick')).map(el => {
            const cs = getComputedStyle(el);
            return {
                text: el.textContent.trim(),
                bg: cs.backgroundColor,
                transform: cs.transform,
            };
        })"""
    )
    assert len(bricks) == 4, f"Expected 4 logo bricks (.home-brick), found {len(bricks)}"
    assert [b["text"] for b in bricks] == ["三", "磚", "益", "智"], (
        f"Expected logo bricks ['三', '磚', '益', '智'], got {[b['text'] for b in bricks]}"
    )
    expected_colors = ["#ffcc00", "#fb923c", "#4ade80", "#60a5fa"]
    for idx, (b, exp_hex) in enumerate(zip(bricks, expected_colors)):
        assert_color_eq(b["bg"], exp_hex, f"Logo brick {idx} ({b['text']})")
        assert b["transform"] not in ("none", ""), f"Expected logo brick {idx} to be tilted, got transform={b['transform']!r}"

    # 2. Verify 2x2 desktop grid of 4 level game cards
    cards = page.evaluate(
        """() => ['sudoku', 'hashi', 'mines', 'akari'].map(g => {
            const el = document.querySelector(`#view-home [data-home-game="${g}"]`);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return {
                game: g,
                text: el.textContent.trim(),
                top: Math.round(r.top),
                left: Math.round(r.left),
                width: Math.round(r.width),
                transform: cs.transform,
            };
        })"""
    )
    assert all(c is not None for c in cards), f"Missing one or more lobby game cards: {cards}"
    for c in cards:
        assert GAME_TITLES[c["game"]] in c["text"], f"Card {c['game']} missing title {GAME_TITLES[c['game']]}"
        assert c["transform"] == "none", (
            f"Outer game card '{c['game']}' must remain level (no rotation), got transform={c['transform']!r}"
        )

    # 2x2 check: 2 distinct rows (top) and 2 distinct columns (left)
    row_tops = sorted({round(c["top"] / 20) for c in cards})
    col_lefts = sorted({round(c["left"] / 20) for c in cards})
    assert len(row_tops) == 2 and len(col_lefts) == 2, (
        f"Expected 2x2 desktop game card grid, got positions: {[(c['game'], c['left'], c['top']) for c in cards]}"
    )

    # 3. Clicking each card routes to its view cleanly
    for g in ALL_GAMES:
        go_to_game_home(page, g, dismiss_tutorial=True)
        assert page.evaluate("() => document.body.getAttribute('data-view')") == g
        return_to_lobby_from_game_home(page, g)

    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-05", title="Lobby mobile (390x844): single-row logo bricks, 1-col cards, zero overflow")
def test_lobby_mobile_single_row_bricks_and_single_col_cards(session: TestSession) -> None:
    peer = session.new_peer(label="mobile", viewport="mobile")
    page = peer.page

    peer.assert_no_horizontal_overflow(context_label="Lobby mobile 390x844")

    brick_tops = page.evaluate(
        """() => Array.from(document.querySelectorAll('#view-home .home-brick')).map(el => el.getBoundingClientRect().top)"""
    )
    assert len(brick_tops) == 4, f"Expected 4 logo bricks on mobile, found {len(brick_tops)}"
    spread = max(brick_tops) - min(brick_tops)
    assert spread <= 12.0, (
        f"Expected all 4 mobile logo bricks on a single horizontal row (spread <= 12px), got tops={brick_tops} (spread={spread:.1f}px)"
    )

    card_rects = page.evaluate(
        """() => ['sudoku', 'hashi', 'mines', 'akari'].map(g => {
            const el = document.querySelector(`#view-home [data-home-game="${g}"]`);
            const r = el.getBoundingClientRect();
            return { game: g, left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width) };
        })"""
    )
    # 1-column stack: all left coords aligned within 8px and tops strictly increasing
    lefts = [r["left"] for r in card_rects]
    assert max(lefts) - min(lefts) <= 8, f"Expected 1-column mobile game card stack, got rects={card_rects}"
    tops = [r["top"] for r in card_rects]
    assert tops == sorted(tops) and len(set(tops)) == 4, f"Expected 4 stacked rows on mobile, got tops={tops}"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-06", title="Lobby daily progress X/4, streak, and no fake best times when unplayed")
def test_lobby_daily_progress_streak_and_no_fake_best(session: TestSession) -> None:
    # Part 1: Fresh localStorage -> 0/4, 0 streak, no fake best
    peer1 = session.new_peer(label="fresh", viewport="desktop")
    p1 = peer1.page
    prog = p1.locator("#home-daily-progress").inner_text().strip()
    streak = p1.locator("#home-daily-streak").inner_text().strip()
    assert "0/4" in prog, f"Expected '0/4' daily progress on fresh state, got {prog!r}"
    assert "0" in streak, f"Expected 0-day streak on fresh state, got {streak!r}"

    for g in ALL_GAMES:
        status_txt = p1.locator(f"#home-daily-{g}-status").inner_text().strip()
        assert "待挑戰" in status_txt, f"Expected {g} unplayed status '待挑戰', got {status_txt!r}"
        best_el = p1.locator(f"#home-daily-{g}-best")
        if best_el.count() > 0 and best_el.first.is_visible():
            best_txt = best_el.first.inner_text().strip()
            assert not re.search(r"\d{1,2}:\d{2}", best_txt), (
                f"Unplayed game {g} must NOT display a fake best time, got {best_txt!r}"
            )

    # Part 2: Seed today's completion for Sudoku (95s) & Hashi (142s) -> 2/4, streak 3
    today = datetime.date.today().isoformat()
    seeded = {
        "sudoku_daily_records": json.dumps({today: 95}),
        "sudoku_daily_streak": json.dumps({"count": 3, "lastDate": today}),
        "hashi_daily_map": json.dumps({"v": 1, "days": {today: {"time": 142}}}),
        "hashi_daily_streak": json.dumps({"count": 2, "lastDate": today}),
    }
    peer2 = session.new_peer(label="seeded", viewport="desktop", storage=seeded)
    p2 = peer2.page

    prog2 = p2.locator("#home-daily-progress").inner_text().strip()
    streak2 = p2.locator("#home-daily-streak").inner_text().strip()
    assert "2/4" in prog2, f"Expected '2/4' daily progress after seeding 2 games, got {prog2!r}"
    assert "3" in streak2, f"Expected streak 3 after seeding, got {streak2!r}"

    for g in ("sudoku", "hashi"):
        st = p2.locator(f"#home-daily-{g}-status").inner_text().strip()
        assert "已完成" in st or "✓" in st, f"Expected seeded {g} status completed, got {st!r}"
        best_vis = p2.locator(f"#home-daily-{g}-best").first
        assert best_vis.is_visible(), f"Expected real best time badge visible for seeded {g}"
        assert re.search(r"\d{2}:\d{2}", best_vis.inner_text()), (
            f"Expected formatted MM:SS best time for {g}, got {best_vis.inner_text()!r}"
        )

    for g in ("mines", "akari"):
        st = p2.locator(f"#home-daily-{g}-status").inner_text().strip()
        assert "待挑戰" in st, f"Expected unplayed {g} to stay '待挑戰', got {st!r}"
        best_el = p2.locator(f"#home-daily-{g}-best")
        if best_el.count() > 0 and best_el.first.is_visible():
            assert not re.search(r"\d{1,2}:\d{2}", best_el.first.inner_text()), (
                f"Unplayed {g} must not show fake best time"
            )

    peer1.assert_no_page_errors()
    peer2.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-07", title="Lobby conditional active-room banner ('目前仍在房間 #XXXX' + '回到房間')")
def test_lobby_active_room_return_banner(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"active_room_{vp}", viewport=vp)
        page = peer.page

        # Not in a room -> banner must NOT be visible
        lobby_text_idle = page.locator("#view-home").inner_text()
        assert "目前仍在房間" not in lobby_text_idle, (
            f"[{vp}] Active-room banner should be hidden when not in a room"
        )

        # Create room #XXXX, then navigate back to Lobby without leaving the room
        code = mp_create_room(page, nickname="房主回廳")
        page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
        wait_for_view(page, "home")
        page.wait_for_timeout(200)

        lobby_text_active = page.locator("#view-home").inner_text()
        assert f"目前仍在房間" in lobby_text_active and code in lobby_text_active, (
            f"[{vp}] Expected v2.0.0 Lobby active-room banner '目前仍在房間 #{code}' while connected, "
            f"but banner was not rendered on #view-home"
        )
        return_btn = page.locator('#view-home button:has-text("回到房間")').first
        assert return_btn.is_visible(), f"[{vp}] Expected '回到房間' button on Lobby active-room banner"
        return_btn.click()
        wait_for_view(page, "lobby")
        page.locator("#lob-step-room").wait_for(state="visible", timeout=5000)
        assert code in page.locator('#lob-step-room [data-pr-region="code"]').first.inner_text()
        peer.assert_no_page_errors()
        peer.close()


@e2e_test(tier=1, id="T1-DL-08", title="Lobby MP Party Card inline 4-digit join, QR scan, and create room")
def test_lobby_mp_party_card_inline_join_and_create(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"mp_card_{vp}", viewport=vp)
        page = peer.page

        home = page.locator("#view-home")
        code_input = home.locator('input[maxlength="4"], input[placeholder*="房號"], input[inputmode="numeric"]').first
        qr_btn = home.locator('button:has-text("掃 QR"), button:has-text("掃碼")').first
        join_btn = home.locator('button:has-text("加入")').first
        create_btn = home.locator('button:has-text("開新房間"), button:has-text("建立新房間")').first

        assert code_input.is_visible(), (
            f"[{vp}] Expected v2.0.0 Lobby MP Party Card to include inline 4-digit room code input"
        )
        assert qr_btn.is_visible(), f"[{vp}] Expected '掃 QR' button on Lobby MP Party Card"
        assert join_btn.is_visible(), f"[{vp}] Expected '加入' button on Lobby MP Party Card"
        assert create_btn.is_visible(), f"[{vp}] Expected '開新房間' button on Lobby MP Party Card"

        # Enter 4-digit code & click 加入 -> transitions to MP lobby with code pre-populated
        code_input.fill("4829")
        join_btn.click()
        wait_for_view(page, "lobby")
        lob_code = page.locator("#lob-code").first
        assert lob_code.is_visible() and lob_code.input_value().strip() == "4829", (
            f"[{vp}] Expected Lobby inline join code '4829' to pre-populate #lob-code"
        )

        # Return to Lobby & click 開新房間 -> enters MP create flow
        page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
        wait_for_view(page, "home")
        create_btn.click()
        wait_for_view(page, "lobby")
        assert page.locator("#lob-name").first.is_visible() or page.locator("#lob-go-create").is_visible()
        peer.assert_no_page_errors()
        peer.close()


@e2e_test(tier=1, id="T1-DL-09", title="Lobby QR scanner modal is clean and contains ZERO fake '模擬掃到 4829' button")
def test_lobby_qr_modal_clean_no_fake_scan_button(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop", media_mode="allow")
    page = peer.page

    # Ensure zero fake button anywhere in initial DOM
    full_text = page.evaluate("() => document.documentElement.innerText || ''")
    assert "模擬掃到 4829" not in full_text, "Forbidden Stitch mockup copy '模擬掃到 4829' found in DOM"

    # Trigger QR modal from Lobby MP Party Card (v2.0.0)
    qr_btn = page.locator('#view-home button:has-text("掃 QR"), #view-home button:has-text("掃碼")').first
    assert qr_btn.is_visible(), (
        "Expected v2.0.0 Lobby MP Party Card '掃 QR' button to open shared QR scanner modal directly from Lobby"
    )
    qr_btn.click()

    modal = page.locator("#plat-qr-scan")
    modal.wait_for(state="visible", timeout=5000)
    modal_text = modal.inner_text()
    assert "模擬掃到 4829" not in modal_text and "模擬掃到" not in modal_text, (
        f"Gap G3 violation: QR modal must not contain fake scan button, got: {modal_text!r}"
    )
    assert page.locator("#plat-qr-cancel").is_visible() or modal.locator('button:has-text("取消"), button:has-text("關閉")').first.is_visible()
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-10", title="QR modal camera NotAllowedError renders red permission-denied fallback")
def test_qr_modal_camera_permission_denied_fallback(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop", media_mode="deny")
    page = peer.page

    qr_btn = page.locator('#view-home button:has-text("掃 QR"), #view-home button:has-text("掃碼")').first
    assert qr_btn.is_visible(), (
        "Expected v2.0.0 Lobby '掃 QR' button to trigger shared QR scanner modal with permission-denied fallback"
    )
    qr_btn.click()

    modal = page.locator("#plat-qr-scan")
    modal.wait_for(state="visible", timeout=5000)
    page.wait_for_timeout(350)

    status_text = (page.locator("#plat-qr-status").inner_text() if page.locator("#plat-qr-status").is_visible() else modal.inner_text())
    assert "權限被拒絕" in status_text or "手動輸入" in status_text, (
        f"Expected red permission-denied fallback text in QR modal, got {status_text!r}"
    )
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-DL-11", title="Lobby contains zero forbidden legacy/Stitch-mockup copy and shows v2.0.0")
def test_no_forbidden_legacy_copy_in_lobby(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page

    lobby_text = page.locator("#view-home").inner_text()
    forbidden = ("v1.75", "/puzzle/", "模擬掃到 4829", "首步安全保證", "100% 準確率")
    for bad in forbidden:
        assert bad not in lobby_text, f"Forbidden legacy/mockup string {bad!r} found in Lobby"
    assert "v2.0.0" in lobby_text, (
        f"Expected Lobby version badge to display 'v2.0.0' (Decision #4), got text containing: "
        f"{page.locator('#plat-ver').inner_text().strip()!r}"
    )
    peer.assert_no_page_errors()
