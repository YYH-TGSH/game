"""Opaque-box semantic locators, navigation helpers, board drivers, and layout auditors.

Bridges v1.85.0 and v2.0.0 navigation flows cleanly via contractual IDs,
data-* shell hooks, ARIA roles, and user-visible Traditional Chinese labels,
WITHOUT weakening any strict v2.0.0 requirement assertions.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Sequence, Tuple

from playwright.sync_api import Locator, Page


VIEW_SELECTORS: Dict[str, str] = {
    "home": "#view-home",
    "lobby": "#view-lobby",
    "sudoku": "#view-sudoku",
    "hashi": "#view-hashi",
    "mines": "#view-mines",
    "akari": "#view-akari",
}

GAME_TITLES: Dict[str, str] = {
    "sudoku": "數獨",
    "hashi": "數橋",
    "mines": "踩地雷",
    "akari": "美術燈",
}

ALL_GAMES: Tuple[str, ...] = ("sudoku", "hashi", "mines", "akari")


# =============================================================================
# 1. View Navigation & Auto-Tutorial Handling
# =============================================================================

def wait_for_view(page: Page, view_name: str, timeout: int = 10000) -> None:
    """Wait until body[data-view] matches view_name and view container is visible."""
    page.wait_for_function(
        "(v) => document.body.getAttribute('data-view') === v",
        arg=view_name,
        timeout=timeout,
    )
    sel = VIEW_SELECTORS.get(view_name)
    if sel:
        page.locator(sel).wait_for(state="visible", timeout=timeout)


def dismiss_tutorial_if_open(page: Page, wait_ms: int = 450) -> bool:
    """Safely dismiss auto-opened #plat-tutorial (e.g. Hashi first visit)."""
    tut = page.locator("#plat-tutorial")
    try:
        tut.wait_for(state="visible", timeout=wait_ms)
    except Exception:
        return False
    close_btn = tut.locator('[data-ptu="close"], button:has-text("跳過"), button:has-text("✕")').first
    if close_btn.is_visible():
        close_btn.click()
        try:
            tut.wait_for(state="hidden", timeout=3000)
        except Exception:
            pass
        return True
    return False


def go_to_game_home(page: Page, game: str, dismiss_tutorial: bool = True, timeout: int = 12000) -> None:
    """Navigate from Lobby (#view-home) into a standalone game's Home view."""
    cur_view = page.evaluate("() => document.body.getAttribute('data-view')")
    if cur_view != "home":
        # If in lobby or another game home, navigate cleanly via UI if possible
        if cur_view in ALL_GAMES:
            lobby_btn = page.locator(f"#view-{cur_view} [data-ph='lobby'], #view-{cur_view} button:has-text('回大廳')").first
            if lobby_btn.is_visible():
                lobby_btn.click()
                wait_for_view(page, "home", timeout=timeout)
            else:
                page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
                wait_for_view(page, "home", timeout=timeout)
        else:
            back_btn = page.locator('#view-lobby button:has-text("回大廳"), #view-lobby button:has-text("← 回首頁"), #view-lobby [data-lob-home]').first
            if back_btn.is_visible():
                back_btn.click()
                wait_for_view(page, "home", timeout=timeout)
            else:
                page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
                wait_for_view(page, "home", timeout=timeout)

    card = page.locator(f'#view-home [data-home-game="{game}"]').first
    if not card.is_visible():
        card = page.locator("#view-home").get_by_role("button", name=re.compile(GAME_TITLES[game])).first
    card.click()
    wait_for_view(page, game, timeout=timeout)

    # Wait for React mount inside #<game>-root
    page.wait_for_function(
        "(g) => { const r = document.getElementById(g + '-root'); return !!(r && r.children.length > 0); }",
        arg=game,
        timeout=timeout,
    )

    if dismiss_tutorial:
        dismiss_tutorial_if_open(page, wait_ms=650 if game == "hashi" else 250)


def return_to_lobby_from_game_home(page: Page, game: str, timeout: int = 10000) -> None:
    """Click '回大廳' on a standalone game home and wait for #view-home."""
    btn = page.locator(f'#view-{game} [data-ph="lobby"], #view-{game} button:has-text("回大廳")').first
    btn.wait_for(state="visible", timeout=timeout)
    btn.click()
    wait_for_view(page, "home", timeout=timeout)


# =============================================================================
# 2. Standalone Game Home & Setup Helpers (Bridges v1.85.0 Modal & v2.0.0 Inline)
# =============================================================================

def open_solo_setup_if_modal(page: Page, game: str) -> bool:
    """Return False when v2.0.0 Stitch inline PlatHome ([data-ph-opt]) is present;
    only click [data-ph='solo'] to open #plat-setup for legacy v1.85.0 modal homes.
    """
    inline_opts = page.locator(f"#view-{game} [data-ph-opt]").first
    if inline_opts.is_visible():
        return False
    solo_btn = page.locator(f'#view-{game} [data-ph="solo"]').first
    if solo_btn.is_visible():
        solo_btn.click()
        page.locator("#plat-setup").wait_for(state="visible", timeout=5000)
        return True
    return False


def close_setup_if_open(page: Page) -> None:
    setup = page.locator("#plat-setup")
    if setup.is_visible():
        cancel = setup.locator('[data-pse="cancel"], button:has-text("取消"), button:has-text("關閉")').first
        if cancel.is_visible():
            cancel.click()
            try:
                setup.wait_for(state="hidden", timeout=3000)
            except Exception:
                pass


def _wait_for_board_ready(page: Page, game: str, timeout: int = 15000) -> None:
    if game == "sudoku":
        page.locator("#view-sudoku .plat-keypad").first.wait_for(state="visible", timeout=timeout)
        page.wait_for_function(
            """() => {
                const svgs = Array.from(document.querySelectorAll('#view-sudoku svg'));
                const board = svgs.find(s => s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width >= 200);
                return !!(board && board.querySelectorAll('text').length > 0);
            }""",
            timeout=timeout,
        )
    elif game == "hashi":
        page.locator("#view-hashi svg .hashi-island").first.wait_for(state="visible", timeout=timeout)
    elif game == "mines":
        page.locator("#view-mines .mine-cell").first.wait_for(state="visible", timeout=timeout)
    elif game == "akari":
        page.locator("#view-akari .inline-grid").first.wait_for(state="visible", timeout=timeout)


def start_solo_game(
    page: Page,
    game: str,
    preset: Optional[str] = None,
    difficulty: Optional[str] = None,
    custom: Optional[Dict[str, Any]] = None,
    timeout: int = 15000,
) -> None:
    """Start a solo game from its standalone Home view (works on v1.85.0 & v2.0.0)."""
    used_modal = open_solo_setup_if_modal(page, game)
    scope = page.locator("#plat-setup") if used_modal else page.locator(f"#view-{game}")

    if custom is not None:
        if used_modal:
            cust_toggle = scope.locator('[data-pse="cust-toggle"]').first
            if cust_toggle.is_visible():
                cust_toggle.click()
            for key, val in custom.items():
                inp = scope.locator(f'[data-pse-field="{key}"]').first
                inp.fill(str(val))
                inp.dispatch_event("input")
                inp.dispatch_event("change")
            scope.locator('[data-pse="cust-start"]').first.click()
        else:
            # v2.0.0 inline home custom section
            cust_btn = scope.locator('[data-ph-opt$=":custom"], button:has-text("自訂")').first
            if cust_btn.is_visible():
                cust_btn.click()
            for key, val in custom.items():
                inp = scope.locator(
                    f'[data-ph-cust="{key}"], [data-pse-field="{key}"], input[name="{key}"], input[data-field="{key}"]'
                ).first
                if inp.is_visible():
                    inp.fill(str(val))
                    inp.dispatch_event("input")
                    inp.dispatch_event("change")
            start_btn = scope.locator('[data-ph="solo"], [data-pse="cust-start"], button:has-text("開始挑戰"), button:has-text("產生")').first
            start_btn.click()
        _wait_for_board_ready(page, game, timeout=timeout)
        return

    if game == "sudoku":
        if preset:
            pat = re.compile(preset.replace("x", "[x×]"), re.I)
            opt = scope.locator(f'[data-ph-opt="size:{preset}"], [data-pse-gopt="size"][data-pse-gid="{preset}"], [data-ph-opt^="size:"], [data-pse-gopt="size"]').filter(has_text=pat).first
            if not opt.is_visible():
                opt = scope.locator("button").filter(has_text=pat).first
            opt.click()
        if difficulty:
            diff_map = {"easy": "簡單", "medium": "普通|中等", "hard": "困難"}
            pat = re.compile(diff_map.get(difficulty, difficulty), re.I)
            opt = scope.locator(f'[data-ph-opt="diff:{difficulty}"], [data-pse-gopt="diff"][data-pse-gid="{difficulty}"], [data-ph-opt^="diff:"], [data-pse-gopt="diff"]').filter(has_text=pat).first
            if not opt.is_visible():
                opt = scope.locator("button").filter(has_text=pat).first
            opt.click()
        confirm = scope.locator('[data-ph="solo"], [data-pse="start"], button:has-text("開始挑戰")').first
        confirm.click()
    else:
        if preset:
            pat = re.compile(preset.replace("x", "[x×]"), re.I)
            opt = scope.locator('[data-ph-opt], [data-pse-opt]').filter(has_text=pat).first
            if not opt.is_visible():
                opt = scope.locator("button").filter(has_text=pat).first
            opt.click()
            # If inline home needs explicit start CTA after selecting a preset:
            if not used_modal:
                page.wait_for_timeout(150)
                if not page.locator(f"#view-{game} [data-ptc='1']").is_visible():
                    cta = scope.locator('[data-ph="solo"], button:has-text("開始挑戰"), button:has-text("開始遊戲"), [data-pse="start"]').first
                    if cta.is_visible():
                        cta.click()
        else:
            if not used_modal:
                cta = scope.locator('[data-ph="solo"], button:has-text("開始挑戰"), button:has-text("開始遊戲")').first
                cta.click()
            else:
                first_opt = scope.locator('[data-pse-opt]').first
                if first_opt.is_visible():
                    first_opt.click()
                else:
                    cta = scope.locator('button:has-text("開始挑戰"), button:has-text("開始遊戲")').first
                    cta.click()

    _wait_for_board_ready(page, game, timeout=timeout)


def start_daily_game(page: Page, game: str, timeout: int = 15000) -> None:
    """Start Daily Challenge from standalone game home."""
    btn = page.locator(
        f'#view-{game} [data-ph="daily"], #view-{game} button:has-text("開始今日挑戰"), #view-{game} button:has-text("挑戰每日一題"), #view-{game} button:has-text("每日一題")'
    ).first
    btn.wait_for(state="visible", timeout=8000)
    btn.click()
    _wait_for_board_ready(page, game, timeout=timeout)


def open_daily_calendar(page: Page, game: str) -> Locator:
    """Click the date picker button on a game home and return #plat-calendar locator."""
    btn = page.locator(f'#view-{game} [data-ph="cal"], #view-{game} button:has-text("202")').first
    btn.wait_for(state="visible", timeout=8000)
    btn.click()
    cal = page.locator("#plat-calendar")
    cal.wait_for(state="visible", timeout=5000)
    return cal


def open_tutorial(page: Page, game: str) -> Locator:
    """Open #plat-tutorial from a standalone game home."""
    btn = page.locator(f'#view-{game} [data-ph="tutorial"], #view-{game} button:has-text("玩法教學")').first
    btn.wait_for(state="visible", timeout=8000)
    btn.click()
    tut = page.locator("#plat-tutorial")
    tut.wait_for(state="visible", timeout=5000)
    return tut


# =============================================================================
# 3. Shared In-Game Chrome (PlatTopCard, PlatBar, PlatLeaveMenu, Save/Load)
# =============================================================================

def open_leave_menu(page: Page, game: str) -> Locator:
    btn = page.locator(f'#view-{game} [data-ptc="leave"], #view-{game} button:has-text("退出"), #view-{game} button:has-text("主選單")').first
    btn.wait_for(state="visible", timeout=8000)
    btn.click()
    menu = page.locator("#plat-leave-menu")
    menu.wait_for(state="visible", timeout=5000)
    return menu


def click_leave(page: Page, game: str, action: str = "home") -> None:
    """Open #plat-leave-menu and click [data-plm=action] ('home'|'lobby'|'leave'|'forceend'|'cancel')."""
    menu = open_leave_menu(page, game)
    menu.locator(f'[data-plm="{action}"]').first.click()
    try:
        menu.wait_for(state="hidden", timeout=4000)
    except Exception:
        pass


def leave_to_lobby(page: Page, game: str, timeout: int = 10000) -> None:
    """Leave an active solo game all the way back to Lobby (#view-home)."""
    click_leave(page, game, "home")
    page.wait_for_timeout(150)
    cur = page.evaluate("() => document.body.getAttribute('data-view')")
    if cur == game:
        return_to_lobby_from_game_home(page, game, timeout=timeout)
    else:
        wait_for_view(page, "home", timeout=timeout)


def toggle_rules(page: Page, game: str) -> None:
    btn = page.locator(f'#view-{game} [data-ptc="rules"]').first
    btn.wait_for(state="visible", timeout=8000)
    btn.click()


def toggle_mute(page: Page, game: str) -> None:
    btn = page.locator(f'#view-{game} [data-ptc="mute"]').first
    btn.wait_for(state="visible", timeout=8000)
    btn.click()


def get_hint_button(page: Page, game: str) -> Locator:
    return page.locator(f'#view-{game} [data-pb="hint"], #view-{game} [data-hint-btn]').first


def click_hint(page: Page, game: str) -> None:
    btn = get_hint_button(page, game)
    btn.wait_for(state="visible", timeout=5000)
    btn.click()


def get_hint_status(page: Page, game: str) -> Dict[str, Any]:
    return page.evaluate(
        """(g) => {
            const root = document.getElementById('view-' + g);
            if (!root) return { visible: false, disabled: true, text: '', left: '', msg: '' };
            const btn = root.querySelector('[data-pb="hint"], [data-hint-btn]');
            const msgEl = root.querySelector('[data-hint-msg]');
            if (!btn) return { visible: false, disabled: true, text: '', left: '', msg: msgEl ? msgEl.textContent.trim() : '' };
            const cs = getComputedStyle(btn);
            const r = btn.getBoundingClientRect();
            const vis = cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
            const leftEl = btn.querySelector('[data-hint-left]');
            return {
                visible: vis,
                disabled: !!btn.disabled || btn.getAttribute('aria-disabled') === 'true',
                text: (btn.textContent || '').trim(),
                left: leftEl ? (leftEl.textContent || '').trim() : '',
                msg: msgEl ? (msgEl.textContent || '').trim() : '',
            };
        }""",
        game,
    )


def open_platbar_popover(page: Page, game: str, kind: str) -> Locator:
    """Open an upward PlatBar popover: kind in ('zoom', 'draw', 'dock')."""
    root = page.locator(f"#view-{game}")
    if kind == "zoom":
        root.locator('[data-pb="zoom-toggle"]').first.click()
        pop = root.locator('[data-pbmenu="zoom"]').first
    elif kind == "draw":
        # Clicking mode-press cycles to doodle mode and/or opens [data-pbmenu="draw"]
        pop = root.locator('[data-pbmenu="draw"]').first
        if not pop.is_visible():
            for _ in range(4):
                btn = root.locator('[data-pb="mode-press"]').first
                if btn.is_visible():
                    btn.click()
                    page.wait_for_timeout(120)
                    if pop.is_visible():
                        break
    elif kind == "dock":
        root.locator('[data-pb="dock-video"]').first.click()
        pop = root.locator('[data-pbmenu="dock"]').first
    else:
        raise ValueError(f"Unknown popover kind: {kind}")
    if not pop.is_visible():
        raise AssertionError(f"[{game}] Expected PlatBar '{kind}' popover ([data-pbmenu='{kind}']) to be visible")
    return pop


def click_action_btn(page: Page, game: str, action: str) -> None:
    """Click one of the 5 board actions: 'undo' | 'redo' | 'reset' | 'new' | 'save'."""
    root = page.locator(f"#view-{game}")
    sel_map = {
        "undo": f'[data-{game}-undo], button[title*="復原"], button:has-text("復原")',
        "redo": f'[data-{game}-redo], button[title*="重做"], button:has-text("重做")',
        "reset": 'button[title*="重置"], button:has-text("重置")',
        "new": 'button[title*="新題"], button:has-text("新題")',
        "save": 'button[title*="存檔"], button[title*="載入"], button:has-text("存檔")',
    }
    btn = root.locator(sel_map[action]).first
    btn.wait_for(state="visible", timeout=5000)
    btn.click()


# =============================================================================
# 4. Game-Specific Opaque-Box Board Drivers
# =============================================================================

def sudoku_get_board_cells(page: Page) -> Dict[str, Any]:
    """Inspect Sudoku SVG board geometry and return size N, occupied cells, and empty cells with screen coords."""
    return page.evaluate(
        """() => {
            const svgs = Array.from(document.querySelectorAll('#view-sudoku svg'));
            const svg = svgs.find(s => s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width >= 200);
            if (!svg) return null;
            const vb = svg.viewBox.baseVal;
            const rect = svg.getBoundingClientRect();
            const CELL = 60, PAD = 20;
            const N = Math.round((vb.width - PAD * 2) / CELL);
            const occupied = {};
            const drafts = {};
            const texts = svg.querySelectorAll('text');
            for (const t of texts) {
                if (t.getAttribute('data-hint-char')) continue;
                const val = (t.textContent || '').trim();
                if (!val) continue;
                const x = parseFloat(t.getAttribute('x') || '0');
                const y = parseFloat(t.getAttribute('y') || '0');
                const col = Math.floor(x / CELL);
                const row = Math.floor(y / CELL);
                if (col < 0 || col >= N || row < 0 || row >= N) continue;
                const fs = parseFloat(getComputedStyle(t).fontSize || t.getAttribute('font-size') || '0');
                const key = row + ',' + col;
                if (fs >= 24) {
                    occupied[key] = { row, col, val, fill: t.getAttribute('fill') || '' };
                } else {
                    (drafts[key] = drafts[key] || []).push(val);
                }
            }
            const empty = [];
            for (let r = 0; r < N; r++) {
                for (let c = 0; c < N; c++) {
                    const key = r + ',' + c;
                    if (!occupied[key]) {
                        const sx = PAD + (c + 0.5) * CELL;
                        const sy = PAD + (r + 0.5) * CELL;
                        empty.push({
                            row: r,
                            col: c,
                            px: rect.left + (sx / vb.width) * rect.width,
                            py: rect.top + (sy / vb.height) * rect.height,
                        });
                    }
                }
            }
            return { n: N, occupied, drafts, empty };
        }"""
    )


def sudoku_cell_screen_pos(page: Page, row: int, col: int) -> Tuple[float, float]:
    pos = page.evaluate(
        """([r, c]) => {
            const svgs = Array.from(document.querySelectorAll('#view-sudoku svg'));
            const svg = svgs.find(s => s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width >= 200);
            const vb = svg.viewBox.baseVal;
            const rect = svg.getBoundingClientRect();
            const sx = 20 + (c + 0.5) * 60;
            const sy = 20 + (r + 0.5) * 60;
            return [
                rect.left + (sx / vb.width) * rect.width,
                rect.top + (sy / vb.height) * rect.height,
            ];
        }""",
        [row, col],
    )
    return float(pos[0]), float(pos[1])


def sudoku_click_keypad(page: Page, digit: str) -> None:
    """Click a Sudoku keypad button matching exact digit ('1'..'9', '0', 'A'..'F')."""
    btn = page.locator("#view-sudoku .plat-keypad button").filter(
        has_text=re.compile(rf"^{re.escape(str(digit))}(?:\s|$)")
    ).first
    btn.wait_for(state="visible", timeout=5000)
    btn.click()


def sudoku_fill_cell(
    page: Page,
    row: int,
    col: int,
    digit: str,
    input_mode: str = "num",
) -> None:
    """Fill a Sudoku cell via real pointer clicks in either 'num' or 'cell' input mode."""
    px, py = sudoku_cell_screen_pos(page, row, col)
    if input_mode == "num":
        sudoku_click_keypad(page, digit)
        page.mouse.click(px, py)
    else:
        page.mouse.click(px, py)
        sudoku_click_keypad(page, digit)
    page.wait_for_timeout(120)


def hashi_get_islands(page: Page) -> List[Dict[str, Any]]:
    return page.evaluate(
        """() => {
            const nodes = document.querySelectorAll('#view-hashi svg .hashi-island');
            const out = [];
            for (const g of nodes) {
                const r = g.getBoundingClientRect();
                const txt = g.querySelector('text');
                out.push({
                    id: g.getAttribute('data-island-id'),
                    req: txt ? parseInt(txt.textContent.trim(), 10) : 0,
                    cx: r.left + r.width / 2,
                    cy: r.top + r.height / 2,
                    autoDone: g.getAttribute('data-auto-done') || '',
                    connState: g.getAttribute('data-conn-state') || '',
                    connGroup: g.getAttribute('data-conn-group') || '',
                });
            }
            return out;
        }"""
    )


def hashi_bridge_hotzones(page: Page) -> List[Dict[str, Any]]:
    return page.evaluate(
        """() => {
            const nodes = document.querySelectorAll('#view-hashi svg .bridge-hotzone');
            const out = [];
            nodes.forEach((el, idx) => {
                const r = el.getBoundingClientRect();
                if (r.width > 0 && r.height > 0) {
                    out.push({ idx, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
                }
            });
            return out;
        }"""
    )


def hashi_count_bridges(page: Page) -> Dict[str, int]:
    """Count rendered solid vs dashed (draft) bridge <line> elements inside Hashi board SVG."""
    return page.evaluate(
        """() => {
            const island = document.querySelector('#view-hashi svg .hashi-island');
            const svg = island ? island.closest('svg') : null;
            if (!svg) return { solid: 0, draft: 0, total: 0 };
            const lines = svg.querySelectorAll('line');
            let solid = 0, draft = 0;
            for (const ln of lines) {
                if (ln.closest('defs') || ln.closest('.hashi-island') || ln.classList.contains('solution-line') || getComputedStyle(ln).display === 'none') continue;
                const sw = parseFloat(ln.getAttribute('stroke-width') || getComputedStyle(ln).strokeWidth || '0');
                if (sw < 2) continue;
                const dash = ln.getAttribute('stroke-dasharray') || '';
                if (dash && dash !== 'none') draft++;
                else solid++;
            }
            return { solid, draft, total: solid + draft };
        }"""
    )


def hashi_drag_bridge(page: Page, island_a: Dict[str, Any], island_b: Dict[str, Any]) -> None:
    """Perform a real pointer drag from island_a toward island_b."""
    page.mouse.move(island_a["cx"], island_a["cy"])
    page.mouse.down()
    page.mouse.move(island_b["cx"], island_b["cy"], steps=8)
    page.mouse.up()
    page.wait_for_timeout(140)


def mines_cells(page: Page) -> Locator:
    return page.locator("#view-mines .mine-cell")


def mines_set_mode(page: Page, mode: str) -> None:
    """Switch Minesweeper mode: 'dig' or 'flag'."""
    btn = page.locator(f'#view-mines [data-mode="{mode}"]').first
    if btn.is_visible():
        btn.click()
        page.wait_for_timeout(80)


def mines_click_cell(page: Page, idx: int, flag: bool = False, dbl: bool = False) -> None:
    cell = page.locator(f'#view-mines .mine-cell[data-cell="{idx}"]').first
    cell.wait_for(state="visible", timeout=5000)
    if flag:
        cell.click(button="right")
    elif dbl:
        cell.dblclick()
    else:
        cell.click()
    page.wait_for_timeout(100)


def akari_white_cells(page: Page) -> Locator:
    return page.locator("#view-akari .inline-grid button[data-cell]")


def akari_set_mode(page: Page, target_keywords: Sequence[str]) -> str:
    """Cycle Akari mode via PlatBar [data-pb='mode-press'] or direct mode button until label matches."""
    for kw in target_keywords:
        direct = page.locator(f'#view-akari button:has-text("{kw}")').first
        if direct.is_visible() and direct.get_attribute("data-pb") != "mode-press":
            direct.click()
            page.wait_for_timeout(80)
            return direct.inner_text().strip()

    btn = page.locator('#view-akari [data-pb="mode-press"]').first
    btn.wait_for(state="visible", timeout=5000)
    bar = page.locator('#view-akari .plat-bar-inner, #view-akari .plat-bar').first
    for _ in range(5):
        txt = (bar.inner_text() if bar.is_visible() else btn.inner_text()).strip()
        if any(kw in txt for kw in target_keywords):
            return txt
        btn.click()
        page.wait_for_timeout(100)
    return (bar.inner_text() if bar.is_visible() else btn.inner_text()).strip()


# =============================================================================
# 5. Multiplayer & Tournament Helpers
# =============================================================================

def go_to_mp_setup(page: Page, timeout: int = 10000) -> None:
    """Navigate from Lobby (#view-home) into Multiplayer Setup (#view-lobby)."""
    cur = page.evaluate("() => document.body.getAttribute('data-view')")
    if cur == "lobby":
        return
    if cur != "home":
        page.evaluate("() => window.PLAT_show && window.PLAT_show('home')")
        wait_for_view(page, "home", timeout=timeout)

    btn = page.locator(
        '#view-home [data-home-game="lobby"], #view-home button:has-text("開新房間"), #view-home button:has-text("多人連線大廳")'
    ).first
    btn.wait_for(state="visible", timeout=timeout)
    btn.click()
    wait_for_view(page, "lobby", timeout=timeout)
    # #home-create-btn jumps directly to #lob-step-nick (create mode with #lob-joinrow hidden);
    # navigate back to #lob-step-entry so callers always see #lob-go-create, #lob-go-join, and #lob-qr-scan.
    step_nick = page.locator("#lob-step-nick")
    step_entry = page.locator("#lob-step-entry")
    go_create = page.locator("#lob-go-create")
    if step_nick.is_visible() and not step_entry.is_visible() and not go_create.is_visible():
        page.locator("#lob-back").click()
        step_entry.wait_for(state="visible", timeout=timeout)


def mp_create_room(page: Page, nickname: str = "房主小美", timeout: int = 12000) -> str:
    """Create a multiplayer room from Lobby or MP Setup and return its 4-digit room code."""
    go_to_mp_setup(page, timeout=timeout)

    # v1.85.0 step 1 -> step 2 (or v2.0.0 Create tab)
    go_create = page.locator("#lob-go-create")
    if go_create.is_visible():
        go_create.click()
        page.wait_for_timeout(120)
    else:
        tab_create = page.locator('#view-lobby button:has-text("建立新房間"), #view-lobby button:has-text("開新房間")').first
        if tab_create.is_visible():
            tab_create.click()
            page.wait_for_timeout(120)

    name_inp = page.locator("#lob-name").first
    name_inp.wait_for(state="visible", timeout=timeout)
    name_inp.fill(nickname)
    name_inp.dispatch_event("input")

    confirm = page.locator("#lob-confirm").first
    confirm.click()

    page.locator("#lob-step-room").wait_for(state="visible", timeout=timeout)
    page.wait_for_function(
        """() => {
            const el = document.querySelector('#lob-step-room [data-pr-region="code"]');
            return !!(el && /\\d{4}/.test(el.textContent || ''));
        }""",
        timeout=timeout,
    )
    code_text = page.locator('#lob-step-room [data-pr-region="code"]').first.inner_text()
    m = re.search(r"\b(\d{4})\b", code_text)
    if not m:
        raise AssertionError(f"Could not parse 4-digit room code from Waiting Room: {code_text!r}")
    return m.group(1)


def mp_join_room(
    page: Page,
    code: str,
    nickname: str = "來賓阿哲",
    expect_room: bool = True,
    timeout: int = 12000,
) -> None:
    """Join an existing multiplayer room by 4-digit code."""
    go_to_mp_setup(page, timeout=timeout)

    go_join = page.locator("#lob-go-join")
    if go_join.is_visible():
        go_join.click()
        page.wait_for_timeout(120)
    else:
        tab_join = page.locator('#view-lobby button:has-text("輸入房號加入"), #view-lobby button:has-text("加入房間")').first
        if tab_join.is_visible():
            tab_join.click()
            page.wait_for_timeout(120)

    code_inp = page.locator("#lob-code").first
    if code_inp.is_visible():
        code_inp.fill(str(code))
        code_inp.dispatch_event("input")

    name_inp = page.locator("#lob-name").first
    name_inp.wait_for(state="visible", timeout=timeout)
    name_inp.fill(nickname)
    name_inp.dispatch_event("input")

    page.locator("#lob-confirm").first.click()

    if expect_room:
        page.locator("#lob-step-room").wait_for(state="visible", timeout=timeout)
        page.wait_for_function(
            """(expected) => {
                const el = document.querySelector('#lob-step-room [data-pr-region="code"]');
                return !!(el && (el.textContent || '').includes(expected));
            }""",
            arg=str(code),
            timeout=timeout,
        )


def mp_select_tab(page: Page, tab: str) -> None:
    dismiss_tutorial_if_open(page, wait_ms=100)
    btn = page.locator(f'#lob-step-room [data-rtab="{tab}"]').first
    btn.wait_for(state="visible", timeout=8000)
    btn.click(force=True)
    page.wait_for_timeout(150)
    dismiss_tutorial_if_open(page, wait_ms=250)


def mp_toggle_ready(page: Page) -> None:
    btn = page.locator('#lob-step-room [data-pr="ready"]').first
    try:
        btn.wait_for(state="visible", timeout=2000)
    except Exception:
        # In co-op mode (or when myReady is null), Ready button is intentionally absent.
        return
    btn.click(force=True)
    page.wait_for_timeout(150)


def mp_toggle_spectator(page: Page) -> None:
    btn = page.locator('#lob-step-room [data-pr="spectator"], #lob-step-room button:has-text("切換觀戰"), #lob-step-room button:has-text("取消觀戰")').first
    if not btn.is_visible():
        raise AssertionError(
            "Expected Waiting Room '切換觀戰' toggle button ([data-pr='spectator'], Decision #3) to be visible, but it is absent"
        )
    btn.click(force=True)
    page.wait_for_timeout(150)


def mp_start_match(page: Page) -> None:
    btn = page.locator('#lob-step-room [data-pr="start"]').first
    btn.wait_for(state="visible", timeout=8000)
    if btn.is_disabled():
        raise AssertionError(f"Host Start button is unexpectedly disabled: {btn.inner_text()!r}")
    btn.click(force=True)


def mp_wait_for_game(page: Page, game: str, timeout: int = 15000) -> None:
    """Wait for a multiplayer launch (including 3-2-1 countdown if shown) to enter the game view."""
    wait_for_view(page, game, timeout=timeout)
    cd = page.locator("#plat-countdown")
    try:
        if cd.is_visible():
            cd.wait_for(state="hidden", timeout=8000)
    except Exception:
        pass
    try:
        page.wait_for_function(
            """(g) => {
                const root = document.getElementById('view-' + g);
                if (!root) return true;
                const ov = root.querySelector('[class*="z-[65]"]');
                return !ov || getComputedStyle(ov).display === 'none';
            }""",
            arg=game,
            timeout=6000,
        )
    except Exception:
        pass
    _wait_for_board_ready(page, game, timeout=timeout)


def mp_complete_tourn_ready_gate(
    host_page: Page,
    player_pages: Sequence[Page],
    game: str = "sudoku",
    timeout: int = 10000,
) -> None:
    """Complete the Tournament per-round Ready Gate (z-[65] overlay).

    Matches source/sudoku-site/js/app.js:3628-3698:
    - Clicks visible '準備好了' inside #view-{game} on every racer page in player_pages.
    - Waits until host_page's visible '開始本局' button inside #view-{game} is enabled, then clicks it.
    - Waits until the z-[65] Tournament Ready Gate overlay is hidden/gone and any 3-2-1 countdown finishes.
    """
    for pg in player_pages:
        ready_btn = pg.locator(f'#view-{game} button:has-text("準備好了")').first
        try:
            if ready_btn.is_visible():
                ready_btn.click(force=True)
                pg.wait_for_timeout(120)
        except Exception:
            pass

    start_btn = host_page.locator(f'#view-{game} button:has-text("開始本局")').first
    try:
        if start_btn.is_visible():
            host_page.wait_for_function(
                """(g) => {
                    const root = document.getElementById('view-' + g);
                    if (!root) return true;
                    const btns = Array.from(root.querySelectorAll('button'));
                    const b = btns.find(el => (el.textContent || '').includes('開始本局'));
                    return !b || !b.disabled;
                }""",
                arg=game,
                timeout=timeout,
            )
            if start_btn.is_visible() and not start_btn.is_disabled():
                start_btn.click(force=True)
    except Exception:
        pass

    for pg in (host_page, *player_pages):
        try:
            pg.wait_for_function(
                """(g) => {
                    const root = document.getElementById('view-' + g);
                    if (!root) return true;
                    const ov = root.querySelector('[class*="z-[65]"]');
                    return !ov || getComputedStyle(ov).display === 'none';
                }""",
                arg=game,
                timeout=timeout,
            )
            cd = pg.locator("#plat-countdown")
            if cd.is_visible():
                cd.wait_for(state="hidden", timeout=8000)
        except Exception:
            pass
    _wait_for_board_ready(host_page, game, timeout=timeout)



def mp_open_chat(page: Page) -> Locator:
    panel = page.locator("#plat-chat-panel")
    if not panel.is_visible():
        btn = page.locator('[data-pr="dock-chat"], [data-pb="dock-chat"], [data-ph="dock-chat"]').first
        btn.wait_for(state="visible", timeout=8000)
        btn.click()
        panel.wait_for(state="visible", timeout=5000)
    return panel


def mp_send_chat(page: Page, text: str) -> None:
    mp_open_chat(page)
    inp = page.locator("#plat-chat-input")
    inp.fill(text)
    page.locator("#plat-chat-send").click()
    page.wait_for_timeout(120)


# =============================================================================
# 6. CSS Token, Color, & Shadow Audit Helpers
# =============================================================================

def hex_to_rgb(hex_str: str) -> Tuple[int, int, int]:
    h = hex_str.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def parse_css_color(color_str: str) -> Optional[Tuple[int, int, int]]:
    s = (color_str or "").strip().lower()
    if s.startswith("#"):
        return hex_to_rgb(s)
    m = re.match(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)", s)
    if m:
        return int(m.group(1)), int(m.group(2)), int(m.group(3))
    return None


def assert_color_eq(actual: str, expected_hex: str, label: str = "") -> None:
    got = parse_css_color(actual)
    exp = hex_to_rgb(expected_hex)
    if got != exp:
        prefix = f"{label}: " if label else ""
        raise AssertionError(f"{prefix}expected color {expected_hex} {exp}, got {actual!r} ({got})")


def check_hard_offset_shadow(page: Page, selector: str) -> Dict[str, Any]:
    """Verify computed boxShadow is a hard offset shadow with 0px blur radius."""
    shadow = page.evaluate(
        """(sel) => {
            const el = document.querySelector(sel);
            return el ? getComputedStyle(el).boxShadow : null;
        }""",
        selector,
    )
    if not shadow or shadow == "none":
        raise AssertionError(f"Expected hard offset box-shadow on '{selector}', got {shadow!r}")
    # Browser normalizes box-shadow to e.g. 'rgb(30, 41, 59) 8px 8px 0px 0px'
    m = re.search(r"(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px", shadow)
    if not m:
        raise AssertionError(f"Could not parse box-shadow on '{selector}': {shadow!r}")
    ox, oy, blur = float(m.group(1)), float(m.group(2)), float(m.group(3))
    if blur != 0.0:
        raise AssertionError(f"Expected 0px blur radius on '{selector}', got {blur}px in {shadow!r}")
    if ox == 0.0 and oy == 0.0:
        raise AssertionError(f"Expected non-zero hard offset on '{selector}', got {shadow!r}")
    return {"raw": shadow, "offsetX": ox, "offsetY": oy, "blur": blur}
