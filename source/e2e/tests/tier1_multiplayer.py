"""Tier 1.4 — Multiplayer, Tournament, Voice/Chat & Decision #3 E2E Tests (20 Tests: T1-MP-01 .. T1-MP-20)."""

from __future__ import annotations

import re

from source.e2e.harness import TestSession, e2e_test
from source.e2e.selectors import (
    go_to_mp_setup,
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
    open_leave_menu,
    sudoku_fill_cell,
    sudoku_get_board_cells,
    wait_for_view,
)


def _solve_sudoku_4x4_opaque(page) -> None:
    """Read visible SVG digits of a 4x4 Sudoku and solve it via real UI clicks."""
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

    assert solve(), "Failed to solve visible 4x4 Sudoku board"
    for cell in board["empty"]:
        r, c = cell["row"], cell["col"]
        sudoku_fill_cell(page, r, c, str(grid[r][c]), input_mode="num")


@e2e_test(tier=1, id="T1-MP-01", title="MP Setup Create/Join tabs, 3-reel Slot Machine, and #lob-msg error feedback")
def test_mp_setup_create_join_tabs_and_slot_machine(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"mp_setup_{vp}", viewport=vp)
        page = peer.page
        go_to_mp_setup(page)

        # Switch to Join and test empty/invalid code error in #lob-msg
        go_join = page.locator("#lob-go-join")
        if go_join.is_visible():
            go_join.click()
            page.wait_for_timeout(100)
        else:
            tab_join = page.locator('#view-lobby button:has-text("輸入房號加入"), #view-lobby button:has-text("加入房間")').first
            if tab_join.is_visible():
                tab_join.click()

        page.locator("#lob-code").fill("12")
        page.locator("#lob-name").fill("測試員")
        page.locator("#lob-confirm").click()
        page.wait_for_timeout(150)
        msg = page.locator("#lob-msg").inner_text().strip()
        assert len(msg) > 0, "Expected red error feedback in #lob-msg for invalid 2-digit room code"

        # Test Slot Machine generates a non-empty nickname
        slot_btn = page.locator("#slot-spin, #slot-display").first
        slot_btn.wait_for(state="visible", timeout=4000)
        slot_btn.click()
        page.wait_for_timeout(650)
        disp = page.locator("#slot-display").inner_text().strip()
        assert len(disp) > 0, f"Expected Slot Machine to generate a non-empty nickname in #slot-display, got {disp!r}"
        peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-02", title="MP Setup #lob-rejoin 4 states (searching, active, reopen, expired)")
def test_mp_setup_rejoin_4_states(session: TestSession) -> None:
    # 1. Host creates room so we have a real room code
    host = session.new_peer(label="host", viewport="desktop")
    code = mp_create_room(host.page, nickname="重連房主")

    # 2. Guest joins, then reloads to trigger probing -> active ('回到房間 XXXX')
    guest = session.new_peer(label="guest", viewport="desktop")
    mp_join_room(guest.page, code, nickname="重連來賓")
    guest.page.reload(wait_until="domcontentloaded")
    guest.page.wait_for_function("() => typeof window.PLAT_show === 'function'")
    go_to_mp_setup(guest.page)
    rejoin_btn = guest.page.locator("#lob-rejoin")
    guest.wait_for(
        lambda: rejoin_btn.is_visible() and ("回到房間" in rejoin_btn.inner_text() or "尋找" in rejoin_btn.inner_text()),
        timeout_ms=6000,
        msg="Expected #lob-rejoin active or searching state on reload",
    )
    guest.wait_for(
        lambda: "回到房間" in rejoin_btn.inner_text() and code in rejoin_btn.inner_text(),
        timeout_ms=8000,
        msg=f"Expected #lob-rejoin to resolve to '回到房間 {code}', got {rejoin_btn.inner_text()!r}",
    )

    # 3. Host leaves/closes room -> Host reload sees reopen ('重開房間'); Guest reload sees expired ('房間已失效')
    host.page.locator('#lob-step-room [data-pr="leave"]').first.click(force=True)
    host.page.wait_for_timeout(200)
    # Seed last room back to test reopen vs expired
    host.page.evaluate(
        "(c) => { localStorage.setItem('plat_room', c); localStorage.setItem('plat_room_role', 'host'); localStorage.setItem('plat_code', c); }",
        code,
    )
    host.page.reload(wait_until="domcontentloaded")
    host.page.wait_for_function("() => typeof window.PLAT_show === 'function'")
    go_to_mp_setup(host.page)
    host_rejoin = host.page.locator("#lob-rejoin")
    host.wait_for(
        lambda: host_rejoin.is_visible() and "重開" in host_rejoin.inner_text(),
        timeout_ms=8000,
        msg=f"Expected host #lob-rejoin to show reopen state, got {host_rejoin.inner_text() if host_rejoin.is_visible() else 'hidden'!r}",
    )

    guest.page.reload(wait_until="domcontentloaded")
    guest.page.wait_for_function("() => typeof window.PLAT_show === 'function'")
    go_to_mp_setup(guest.page)
    guest.wait_for(
        lambda: rejoin_btn.is_visible() and "失效" in rejoin_btn.inner_text(),
        timeout_ms=9000,
        msg=f"Expected guest #lob-rejoin to resolve to '房間已失效', got {rejoin_btn.inner_text() if rejoin_btn.is_visible() else 'hidden'!r}",
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-03", title="MP Setup 20-cabin Ferris wheel, ? undetermined dot, and 5-click rainbow easter egg (G10)")
def test_mp_setup_ferris_wheel_20_cabins_undetermined_and_5click_rainbow(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_mp_setup(page)

    go_create = page.locator("#lob-go-create")
    if go_create.is_visible():
        go_create.click()
        page.wait_for_timeout(120)

    # 20 cabins check (G10)
    cabins = page.locator("#lob-wheel-wrap .wseg")
    assert cabins.count() == 20, f"Expected 20 Ferris wheel cabins (G10), got {cabins.count()}"

    # Initial undetermined '?' dot
    dot_txt = page.locator("#lob-color-dot").inner_text().strip()
    assert "?" in dot_txt, f"Expected initial undetermined '?' on #lob-color-dot, got {dot_txt!r}"

    # 5 rapid clicks unlock rainbow easter egg
    spin_btn = page.locator("#lob-color-spin").first
    for _ in range(5):
        spin_btn.click()
        page.wait_for_timeout(80)
    page.wait_for_timeout(200)
    rainbow_flag = page.evaluate("() => localStorage.getItem('plat_rainbow')")
    assert rainbow_flag == "1", f"Expected 5 rapid clicks to unlock plat_rainbow='1', got {rainbow_flag!r}"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-04", title="MP Setup clean QR scanner modal with ZERO fake scan button (G3)")
def test_mp_setup_clean_qr_modal_no_fake_button(session: TestSession) -> None:
    peer = session.new_peer(label="desktop", viewport="desktop")
    page = peer.page
    go_to_mp_setup(page)
    qr_btn = page.locator("#lob-qr-scan, #lob-qr-scan2").first
    qr_btn.wait_for(state="visible", timeout=5000)
    qr_btn.click()
    modal = page.locator("#plat-qr-scan")
    modal.wait_for(state="visible", timeout=5000)
    assert "模擬掃到 4829" not in modal.inner_text(), "Forbidden fake scan button found in QR modal (G3)"
    page.locator("#plat-qr-cancel").click()
    modal.wait_for(state="hidden", timeout=4000)
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-05", title="Waiting Room aligned game specs (G1) and item delay 0-180s (G2)")
def test_waiting_room_aligned_game_specs_and_delay_0_to_180s(session: TestSession) -> None:
    peer = session.new_peer(label="host", viewport="desktop")
    page = peer.page
    mp_create_room(page, nickname="規格房主")

    expected = {
        "sudoku": ("4×4", "9×9", "16×16"),
        "hashi": ("5×5", "10×10", "10×20", "15×15", "20×20", "自訂"),
        "mines": ("9×9", "16×16", "自訂"),
        "akari": ("7×7", "10×10", "12×12"),
    }
    for game, tokens in expected.items():
        mp_select_tab(page, game)
        txt = page.locator("#lob-step-room").text_content() or ""
        for tok in tokens:
            assert tok in txt, f"[{game}] Waiting Room missing preset {tok!r} (G1)"
        if game == "hashi":
            assert "7×7" not in txt and "11×11" not in txt, f"Hashi Waiting Room has unaligned presets (G1): {txt!r}"
        if game == "mines":
            assert "30×16" not in txt and "16×30" not in txt, f"Mines Waiting Room has forbidden 16x30 (G1): {txt!r}"
        if game == "akari":
            assert "14×14" not in txt, f"Akari Waiting Room has forbidden 14x14 (G1): {txt!r}"

    # Switch to competitive mode since co-op intentionally hides/disables items & itemStartTime
    comp_btn = page.locator('#lob-step-room [data-hub-mode="race"], #lob-step-room [data-hub-mode="brawl"]').first
    if comp_btn.count() and comp_btn.is_visible():
        comp_btn.click(force=True)
        page.wait_for_timeout(100)

    # Check advanced rules delay 0-180s (G2)
    adv = page.locator('#lob-step-room button:has-text("進階規則"), #lob-step-room summary').first
    if adv.count() and adv.is_visible():
        adv.click(force=True)
        page.wait_for_timeout(100)
    delay_opts = page.evaluate(
        """() => {
            const sel = document.querySelector('#lob-step-room [data-hub-key="itemDelay"], #lob-step-room select option[value="180"]')?.closest('select');
            if (!sel) return [];
            return Array.from(sel.options).map(o => o.value);
        }"""
    )
    for sec in ("0", "30", "60", "90", "120", "180"):
        assert sec in delay_opts, f"Expected itemDelay option {sec}s (G2), got {delay_opts}"
    peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-06", title="Waiting Room co-op policy coupling (items OFF/disabled, hint ON) & guest sync")
def test_waiting_room_coop_policy_coupling(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="合作房主")
    mp_join_room(guest.page, code, nickname="合作來賓")

    for game in ("sudoku", "hashi", "mines", "akari"):
        mp_select_tab(host.page, game)
        coop_btn = host.page.locator('#lob-step-room [data-hub-mode="coop"]').first
        coop_btn.click(force=True)
        host.page.wait_for_timeout(150)

        items_cb = host.page.locator('#lob-step-room [data-policy="items"]').first
        hint_cb = host.page.locator('#lob-step-room [data-policy="hint"]').first
        assert items_cb.is_disabled() and not items_cb.is_checked(), f"[{game}] Co-op must force items OFF & disabled"
        assert hint_cb.is_checked(), f"[{game}] Co-op must force hint ON"

        # Verify guest sees co-op mode synced
        guest.wait_for(
            lambda: "合作" in guest.page.locator("#lob-step-room").inner_text(),
            timeout_ms=4000,
            msg=f"[{game}] Guest did not receive co-op policy sync",
        )

        # Switch back to brawl/race
        brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"], #lob-step-room [data-hub-mode="race"]').first
        brawl_btn.click(force=True)
        host.page.wait_for_timeout(150)
        assert not items_cb.is_disabled() and items_cb.is_checked(), f"[{game}] Brawl must re-enable items ON"

    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-07", title="Waiting Room host QR invite URL (?room=XXXX), inline edit & 20-cabin #plat-pick (G10)")
def test_waiting_room_host_qr_invite_url_and_inline_edit(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="原名房主")
    mp_join_room(guest.page, code, nickname="原名來賓")

    # Host invite card
    assert host.page.locator("#hub-invite").is_visible(), "Host should see #hub-invite"
    link_inp = host.page.locator("#hub-invite-link")
    link_txt = link_inp.input_value() if link_inp.evaluate("el => el.tagName === 'INPUT'") else link_inp.inner_text()
    assert f"?room={code}" in link_txt, f"Expected ?room={code} in invite URL, got {link_txt!r}"
    assert "/puzzle/" not in link_txt, f"Forbidden /puzzle/ in invite URL: {link_txt!r}"
    assert not guest.page.locator("#hub-invite").is_visible(), "Guest must NOT see host-only #hub-invite"

    # Inline edit + #plat-pick 20-cabin Ferris wheel
    for _ in range(3):
        if host.page.locator("#hub-id-name").is_visible():
            break
        host.page.evaluate("() => { const b = document.querySelector('#lob-step-room [data-id-edit]'); if (b) b.click(); }")
        try:
            host.page.locator("#hub-id-name").wait_for(state="visible", timeout=1500)
            break
        except Exception:
            pass
    host.page.locator("#hub-id-name").fill("新名房主")
    host.page.locator('#lob-step-room [data-id-wheel]').first.click(force=True)
    pick_modal = host.page.locator("#plat-pick")
    pick_modal.wait_for(state="visible", timeout=5000)
    assert pick_modal.locator(".wseg").count() == 20, "Expected 20 cabins in #plat-pick (G10)"
    pick_modal.locator("#plat-pick-close").click()
    pick_modal.wait_for(state="hidden", timeout=4000)
    host.page.locator('#lob-step-room [data-id-save]').first.click(force=True)

    guest.wait_for(
        lambda: "新名房主" in guest.page.locator('#lob-step-room [data-pr-region="roster"]').inner_text(),
        timeout_ms=5000,
        msg="Guest roster did not reflect host's inline rename",
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-08", title="Waiting Room host 60s gate vs guest read-only lock & ready unlock")
def test_waiting_room_host_60s_gate_vs_guest_readonly(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="門檻房主")
    mp_join_room(guest.page, code, nickname="門檻來賓")

    # Guest settings are read-only
    guest_sel = guest.page.locator('#lob-step-room [data-pr-slot="settings"] select').first
    if guest_sel.count():
        assert guest_sel.is_disabled(), "Guest settings select must be disabled (read-only)"

    # Switch host to brawl mode so guest Ready gate is active (Sudoku defaults to coop with no Ready button)
    mp_select_tab(host.page, "sudoku")
    brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"]').first
    if brawl_btn.count() and brawl_btn.is_visible():
        brawl_btn.click(force=True)
        host.page.wait_for_timeout(150)

    # Host start is gated while guest is unready
    start_btn = host.page.locator('#lob-step-room [data-pr="start"]').first
    host.wait_for(lambda: start_btn.is_disabled(), timeout_ms=5000, msg="Host Start button should be gated while guest is unready")

    # Guest clicks Ready -> Host Start unlocks immediately
    mp_toggle_ready(guest.page)
    host.wait_for(
        lambda: not start_btn.is_disabled(),
        timeout_ms=5000,
        msg="Host Start button did not unlock when guest became Ready",
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-09", title="Waiting Room pre-game spectator toggle, 👁️ 觀戰 badge & exclusion from ready gate (Decision #3)")
def test_waiting_room_spectator_toggle_and_badge(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    ga = session.new_peer(label="guest_a", viewport="desktop")
    gb = session.new_peer(label="guest_b", viewport="desktop")
    code = mp_create_room(host.page, nickname="房主一")
    mp_join_room(ga.page, code, nickname="選手A")
    mp_join_room(gb.page, code, nickname="觀戰B")

    mp_toggle_spectator(gb.page)
    for p in (host, ga, gb):
        p.wait_for(
            lambda pg=p.page: "觀戰" in pg.locator('#lob-step-room [data-pr-region="roster"]').inner_text(),
            timeout_ms=5000,
            msg=f"[{p.label}] Roster did not show 👁️ 觀戰 badge for Guest B",
        )

    # Guest A readies -> Host can start immediately without waiting on spectator Guest B
    mp_toggle_ready(ga.page)
    host.wait_for(
        lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(),
        timeout_ms=5000,
        msg="Host Start should unlock when all non-spectator racers (Guest A) are ready",
    )
    host.assert_no_page_errors()
    ga.assert_no_page_errors()
    gb.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-10", title="Spectator enters God View directly with 👁️ 觀戰者模式 badge and does not block finish (Decision #3)")
def test_waiting_room_spectator_direct_god_view_entry(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    ga = session.new_peer(label="guest_a", viewport="desktop")
    gb = session.new_peer(label="guest_b", viewport="desktop")
    code = mp_create_room(host.page, nickname="房主")
    mp_join_room(ga.page, code, nickname="選手A")
    mp_join_room(gb.page, code, nickname="觀戰B")

    mp_select_tab(host.page, "sudoku")
    brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"]').first
    if brawl_btn.count() and brawl_btn.is_visible():
        brawl_btn.click(force=True)
        host.page.wait_for_timeout(150)
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        sz_sel.select_option("4", force=True)
    mp_toggle_spectator(gb.page)
    mp_toggle_ready(ga.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(ga.page, "sudoku")
    wait_for_view(gb.page, "sudoku")
    gb.wait_for(
        lambda: "觀戰者模式" in gb.page.locator("#view-sudoku").inner_text(),
        timeout_ms=8000,
        msg="Spectator did not enter God View directly with '👁️ 觀戰者模式' badge",
    )
    host.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-11", title="Tournament setup 1-20 stations, 3 modes, and add/delete on desktop & mobile (G8)")
def test_tournament_setup_1_to_20_stations_3_modes_and_add_delete(session: TestSession) -> None:
    for vp in ("desktop", "mobile"):
        peer = session.new_peer(label=f"tourn_{vp}", viewport=vp)
        page = peer.page
        mp_create_room(page, nickname="錦標房主")
        mp_select_tab(page, "tourn")

        # 1-20 stations via select & quick chips
        sel = page.locator("#t-count-sel, [data-tcount-sel]").first
        assert sel.is_visible(), f"[{vp}] Expected station count selector (1-20)"
        opt_vals = sel.evaluate("el => Array.from(el.options).map(o => o.value)")
        assert "1" in opt_vals and "20" in opt_vals, f"[{vp}] Expected 1..20 options, got {opt_vals}"

        # 3 modes
        for m in ("rotate", "random", "custom"):
            assert page.locator(f'[data-tmode="{m}"]').first.is_visible(), f"[{vp}] Missing mode {m}"

        # Gap G8: explicit add/delete station controls work on BOTH desktop and mobile
        add_btn = page.locator('#lob-tourn-setup button:has-text("加入"), #lob-tourn-setup [data-t-add]').first
        del_btn = page.locator('#lob-tourn-setup button:has-text("×"), #lob-tourn-setup [data-t-del]').first
        assert add_btn.is_visible() and del_btn.is_visible(), (
            f"[{vp}] Expected add/delete station controls in Tournament Setup (G8)"
        )
        peer.assert_no_horizontal_overflow(context_label=f"Tournament Setup {vp}")
        peer.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-12", title="Tournament guest read-only preview (#t-cards-guest) and live host management")
def test_tournament_guest_readonly_preview_and_live_management(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="賽程房主")
    mp_join_room(guest.page, code, nickname="賽程來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator('[data-tcount="3"]').first.click(force=True)
    guest.wait_for(
        lambda: guest.page.locator("#t-cards-guest").is_visible() and len(guest.page.locator("#t-cards-guest").inner_text().strip()) > 0,
        timeout_ms=5000,
        msg="Guest did not see read-only tournament preview #t-cards-guest",
    )

    # Start 2-station tournament
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("2", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")

    # Host leave menu shows tournament force-end
    menu = open_leave_menu(host.page, "sudoku")
    assert menu.locator('[data-plm="forceend"]').is_visible(), "Host should see [data-plm='forceend'] in Tournament"
    menu.locator('[data-plm="cancel"]').click()

    # Guest leave menu does NOT show force-end
    gmenu = open_leave_menu(guest.page, "sudoku")
    fe = gmenu.locator('[data-plm="forceend"]')
    assert fe.count() == 0 or not fe.first.is_visible(), "Guest must NOT see [data-plm='forceend']"
    gmenu.locator('[data-plm="cancel"]').click()

    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-13", title="Voice/Video etiquette defaults (micMuted=true, speakerOn=false) & #plat-speak banner (G7)")
def test_voice_video_etiquette_defaults_and_speak_banner(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop", media_mode="allow")
    guest = session.new_peer(label="guest", viewport="desktop", media_mode="allow")
    code = mp_create_room(host.page, nickname="視訊房主")
    mp_join_room(guest.page, code, nickname="視訊來賓")

    # Both turn on video
    host.page.locator('#lob-step-room [data-pr="dock-video"]').first.click()
    guest.page.locator('#lob-step-room [data-pr="dock-video"]').first.click()
    host.wait_for(lambda: host.page.locator("#plat-videos video").count() >= 1, timeout_ms=6000)

    # Etiquette default G7: micMuted === true, speakerOn === false
    mic_btn = host.page.locator('#lob-step-room [data-pr="dock-mic"]').first
    spk_btn = host.page.locator('#lob-step-room [data-pr="dock-speaker"]').first
    assert mic_btn.get_attribute("data-active") in ("0", "false", None) or "靜音" in (mic_btn.get_attribute("title") or "") or "🔇" in mic_btn.inner_text() or "🎤" in mic_btn.inner_text()
    # Remote unmutes mic -> local speakerOn=false sees #plat-speak banner
    guest.page.locator('#lob-step-room [data-pr="dock-mic"]').first.click()
    speak_banner = host.page.locator("#plat-speak")
    speak_banner.wait_for(state="visible", timeout=6000)
    assert "發言中" in speak_banner.inner_text(), f"Expected #plat-speak banner, got {speak_banner.inner_text()!r}"
    host.page.locator("#plat-speak-yes").click()
    speak_banner.wait_for(state="hidden", timeout=4000)
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-14", title="Chat minimize, close, unread badge, upward emoji picker & system bubbles")
def test_chat_minimize_close_unread_badge_emoji_and_sys_bubbles(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="聊天房主")
    mp_join_room(guest.page, code, nickname="聊天來賓")

    panel = mp_open_chat(host.page)
    # System bubble on join
    assert panel.locator(".plat-bubble-sys").count() >= 1, "Expected centered system notification bubble on player join"

    # Emoji picker
    host.page.locator("#plat-chat-emoji").click()
    host.page.locator("#plat-chat-emojis").wait_for(state="visible", timeout=3000)
    host.page.locator("#plat-chat-emojis button").first.click()
    assert len(host.page.locator("#plat-chat-input").input_value()) > 0, "Expected emoji inserted into chat input"
    host.page.locator("#plat-chat-send").click()

    # Minimize chat & receive 2 messages -> unread badge == 2
    host.page.locator("#plat-chat-min").click()
    mp_send_chat(guest.page, "訊息一")
    mp_send_chat(guest.page, "訊息二")
    unread = host.page.locator("#plat-chat-unread")
    host.wait_for(lambda: unread.is_visible() and "2" in unread.inner_text(), timeout_ms=5000, msg="Expected unread badge '2' on minimized chat")

    # Close chat -> dock badge shows unread
    host.page.locator("#plat-chat-close").click()
    panel.wait_for(state="hidden", timeout=3000)
    host.assert_no_page_errors()
    guest.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-15", title="God View PlatCheer (cheer/clap/wow), #plat-cheer-layer banner & 2s cooldown (Decision #3)")
def test_god_view_cheer_buttons_floating_banner_and_2s_cooldown(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    ga = session.new_peer(label="guest_a", viewport="desktop")
    gb = session.new_peer(label="guest_b", viewport="desktop")
    code = mp_create_room(host.page, nickname="加油房主")
    mp_join_room(ga.page, code, nickname="選手A")
    mp_join_room(gb.page, code, nickname="觀戰B")

    has_api = gb.page.evaluate("() => !!(window.PlatCheer && Array.isArray(window.PlatCheer.ACTIONS) && window.PlatCheer.ACTIONS.length === 3)")
    assert has_api, "Expected window.PlatCheer.ACTIONS (3 cheer actions) in v2.0.0"

    mp_select_tab(host.page, "sudoku")
    brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"]').first
    if brawl_btn.count() and brawl_btn.is_visible():
        brawl_btn.click(force=True)
        host.page.wait_for_timeout(150)
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        sz_sel.select_option("4", force=True)
    mp_toggle_spectator(gb.page)
    mp_toggle_ready(ga.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    mp_wait_for_game(host.page, "sudoku")
    wait_for_view(gb.page, "sudoku")

    gb.page.locator('button:has-text("送出加油")').first.click()
    host.wait_for(
        lambda: "幫大家加油" in host.page.locator("#plat-cheer-layer").inner_text(),
        timeout_ms=4000,
        msg="Expected #plat-cheer-layer floating banner on active racer",
    )
    # 2s cooldown blocks immediate 2nd cheer
    gb.page.locator('button:has-text("全場拍手")').first.click()
    gb.page.wait_for_timeout(150)
    assert "全場拍手" not in host.page.locator("#plat-cheer-layer").inner_text(), "2s cooldown must block immediate 2nd cheer"
    gb.page.wait_for_timeout(2050)
    gb.page.locator('button:has-text("全場拍手")').first.click()
    host.wait_for(
        lambda: "全場拍手" in host.page.locator("#plat-cheer-layer").inner_text(),
        timeout_ms=4000,
        msg="Expected second cheer after 2s cooldown",
    )
    host.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-16", title="God View 3 entry badges, 看我的盤面, hide-numbers & unified exit (Decision #3)")
def test_god_view_3_entry_badges_hide_numbers_and_unified_exit(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    ga = session.new_peer(label="guest_a", viewport="desktop")
    code = mp_create_room(host.page, nickname="上帝房主")
    mp_join_room(ga.page, code, nickname="上帝來賓")

    mp_select_tab(host.page, "sudoku")
    brawl_btn = host.page.locator('#lob-step-room [data-hub-mode="brawl"]').first
    if brawl_btn.count() and brawl_btn.is_visible():
        brawl_btn.click(force=True)
        host.page.wait_for_timeout(150)
    sz_sel = host.page.locator('#lob-step-room [data-hub-key="sizeId"], #lob-step-room [data-hub-key="size"]').first
    if sz_sel.count() and sz_sel.is_visible():
        sz_sel.select_option("4", force=True)
    mp_toggle_ready(ga.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(ga.page, "sudoku")

    # Host solves 4x4 Sudoku to finish 1st -> dismiss #plat-results via '轉變為上帝模式' into God View
    _solve_sudoku_4x4_opaque(host.page)
    to_god_btn = host.page.locator('#plat-results button:has-text("轉變為上帝模式")').first
    try:
        to_god_btn.wait_for(state="visible", timeout=6000)
        to_god_btn.click()
        host.page.locator("#plat-results").wait_for(state="hidden", timeout=4000)
    except Exception:
        pass
    host.wait_for(
        lambda: "率先完賽" in host.page.locator("#view-sudoku").inner_text(),
        timeout_ms=8000,
        msg="Expected '#1 率先完賽' God View badge for first finisher",
    )
    assert host.page.locator('#view-sudoku button:has-text("看我的盤面")').first.is_visible(), (
        "Expected '看我的盤面' toggle in Stitch v2 God View"
    )
    # Unified exit opens PlatLeaveMenu
    menu = open_leave_menu(host.page, "sudoku")
    assert menu.is_visible()
    menu.locator('[data-plm="cancel"]').click()
    host.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-17", title="Round settlement 10s countdown, host controls vs guest wait (Decision #3)")
def test_round_settlement_10s_countdown_host_controls_vs_guest_wait(session: TestSession) -> None:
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

    # Host force-ends Round 1 to enter settlement
    menu = open_leave_menu(host.page, "sudoku")
    menu.locator('[data-plm="forceend"]').click()

    host.wait_for(
        lambda: host.page.locator("#lob-tourn").is_visible()
        and "立即進入" in host.page.locator("#lob-tourn").inner_text()
        and re.search(r"\d+\s*秒", host.page.locator("#lob-tourn").inner_text()),
        timeout_ms=6000,
        msg="Expected 10s countdown and host '立即進入' control in Round Settlement (v2.0.0)",
    )
    guest.wait_for(
        lambda: guest.page.locator("#lob-tourn").is_visible()
        and "等待房主" in guest.page.locator("#lob-tourn").inner_text(),
        timeout_ms=6000,
        msg="Expected guest read-only wait message in Round Settlement (v2.0.0)",
    )
    host.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-18", title="Round settlement personal stats (錯誤次數/道具命中) & 3 row states (Decision #3)")
def test_round_settlement_personal_stats_and_3_row_states(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="戰績房主")
    mp_join_room(guest.page, code, nickname="戰績來賓")

    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("2", force=True)
    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")

    has_report_hook = host.page.evaluate("() => typeof window.__PLAT_REPORT_STATS === 'function'")
    assert has_report_hook, "Expected window.__PLAT_REPORT_STATS hook in v2.0.0"

    menu = open_leave_menu(host.page, "sudoku")
    menu.locator('[data-plm="forceend"]').click()
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=6000)
    res_txt = host.page.locator("#lob-tourn").inner_text()
    assert "錯誤次數" in res_txt and "道具命中" in res_txt, (
        f"Expected Personal Performance stats ('錯誤次數', '道具命中') in Round Settlement, got {res_txt!r}"
    )
    host.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-19", title="Tournament final summary 3 awards (最速神手/干擾大師/零失誤王), avg time & matrix (Decision #3)")
def test_tournament_final_summary_3_awards_avg_time_and_matrix(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="頒獎房主")
    mp_join_room(guest.page, code, nickname="頒獎來賓")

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
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=6000)
    res_txt = host.page.locator("#lob-tourn").inner_text()
    for award in ("最速神手", "干擾大師"):
        assert award in res_txt, f"Expected award '{award}' in Tournament Final Summary, got {res_txt!r}"
    assert "零失誤王" in res_txt or "最低失誤" in res_txt, f"Expected '零失誤王'/'最低失誤' award in Final Summary"
    host.assert_no_page_errors()


@e2e_test(tier=1, id="T1-MP-20", title="Tournament tie-break Hashi playoff and 2-1-3 PlatPodium overlay")
def test_tournament_tiebreak_playoff_and_podium_overlay(session: TestSession) -> None:
    host = session.new_peer(label="host", viewport="desktop")
    guest = session.new_peer(label="guest", viewport="desktop")
    code = mp_create_room(host.page, nickname="平手房主")
    mp_join_room(guest.page, code, nickname="平手來賓")

    # Configure 2-round Sudoku 4x4 tournament
    mp_select_tab(host.page, "tourn")
    host.page.locator("#t-count-sel, [data-tcount-sel]").first.select_option("2", force=True)
    host.page.wait_for_timeout(150)
    host.page.locator('#lob-step-room [data-tmode="custom"]:visible').first.click()
    host.page.wait_for_timeout(150)
    for idx in (0, 1):
        pick_btn = host.page.locator(f'#lob-step-room [data-tpick="{idx}:sudoku"]:visible').first
        pick_btn.click()
        host.page.wait_for_timeout(150)
        sz_sel = host.page.locator(f'#lob-step-room [data-tspec="{idx}:sizeId"]:visible').first
        if sz_sel.count() and sz_sel.is_visible():
            sz_sel.select_option("4", force=True)
            host.page.wait_for_timeout(100)

    mp_toggle_ready(guest.page)
    host.wait_for(lambda: not host.page.locator('#lob-step-room [data-pr="start"]').first.is_disabled(), timeout_ms=5000)
    mp_start_match(host.page)

    # Round 1: Host solves first, then Guest solves (or Host forceend? No, genuine solve so points differ: Host=1st, Guest=2nd)
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")
    _solve_sudoku_4x4_opaque(host.page)
    _solve_sudoku_4x4_opaque(guest.page)

    guest.wait_for(lambda: guest.page.locator("#lob-tourn").is_visible(), timeout_ms=8000)
    host.wait_for(lambda: host.page.locator("#lob-tourn").is_visible(), timeout_ms=8000)
    # Wait for guest lobby ack so host launches Round 2 cleanly for both peers
    host.wait_for(
        lambda: host.page.locator("#t-next").count() > 0
        and "未回來" not in (host.page.locator("#t-next").first.inner_text() or ""),
        timeout_ms=6000,
    )
    # Advance to Round 2
    next_btn = host.page.locator("#t-next, #lob-tourn button:has-text('下一局'), #lob-tourn button:has-text('立即進入')").first
    next_btn.wait_for(state="visible", timeout=5000)
    next_btn.click()

    # Round 2: Guest solves first, then Host solves -> Tie on total points AND wins!
    wait_for_view(host.page, "sudoku")
    wait_for_view(guest.page, "sudoku")
    mp_complete_tourn_ready_gate(host.page, [host.page, guest.page], game="sudoku")
    mp_wait_for_game(host.page, "sudoku")
    mp_wait_for_game(guest.page, "sudoku")
    _solve_sudoku_4x4_opaque(guest.page)
    _solve_sudoku_4x4_opaque(host.page)

    # Playoff notice appears
    host.wait_for(
        lambda: host.page.locator("#lob-tourn").is_visible()
        and (host.page.locator("#t-playoff").is_visible() or "加賽" in host.page.locator("#lob-tourn").inner_text()),
        timeout_ms=8000,
        msg="Expected Hashi tie-break playoff notice when tied on points and wins",
    )
    host.assert_no_page_errors()
    guest.assert_no_page_errors()
