# Project: 三磚益智 (`YYH-TGSH/game`) — v2.0.0 Neo-Brutalist Redesign & Feature Upgrade

## Architecture
- **Deployment Model**: Single-file offline-capable production bundle (`index.html`, ~2.5 MB, inlining vendored Tailwind/React/ReactDOM/Regenerator/PeerJS, CSS, classic engines, 4 Babel-compiled React apps, and `shell.js`) plus synchronized multi-file HTTP fallback assets (`css/*.css`, `js/platform/shell.js`, `js/*/app.compiled.js`, classic engines).
- **Build Pipeline**: `source/platform/compile.js` (vendored Babel 6 for Hashi, Babel 7 for Sudoku/Mines/Akari) + `source/platform/build.py` (CSS body-rule splitting, template assembly, vendor inlining, `--site` root deployment).
- **Platform Shell (`source/platform/`)**:
  - Owns view routing (`#view-home`, `#view-lobby`, `#view-{sudoku,hashi,mines,akari}`), shared Neo-Brutalist components (`PlatHome`, `PlatFrame`, `PlatTopCard`, `PlatBar`, `PlatSetup`, `PlatTutorial`, `PlatCalendar`, `PlatLeaveMenu`, `PlatCountdown`, `PlatGenerating`, `PlatResults`, `PlatPodium`, `PlatRoom`, `PlatHint`, `PlatCheer`, `PlatAudio`, `PlatSave`, `PlatIcon`), PeerJS star-topology multiplexer (`PlatPeer`/`VirtualPeer`), QR scanner (BarcodeDetector + vendored jsQR), 20-cabin Ferris wheel + 5-click rainbow easter egg, 1–20 round tournament state machine, and WebRTC video/voice/chat.
- **Four Game Modules (`source/{sudoku,hashi,mines,akari}-site/`)**:
  - Self-contained React apps mounting into `#<game>-root` via `window.__PLAT_HOOKS_<game> = { enter, exit, identity, migrate, debug }`.
  - Communicate over `VirtualPeer` (multiplexed by shell) and report round stats/cheers via shell hooks.
- **Design System**: Stitch v2 Neo-Brutalist Puzzle Arcade (`/home/antigravity/.cache/stitch_v2_unpacked/stitch_/design_system.md` + 34 HTML screens): warm paper `#FFFAF0`, crisp elevated `#FFFFFF`, dot-grid canvas `#F1F5F9` (`#CBD5E1` dots), ink `#1E293B`, 4 game accents (`#FFCC00` Sudoku, `#4ADE80` Hashi, `#FB923C` Mines, `#60A5FA` Akari), bold `2px`/`4px` borders, hard offset shadows (`2px`/`4px`/`8px 0 #1E293B`), `120ms ease-out` press feedback, zero `backdrop-blur`.

## Feature Inventory
Every Survey & Stitch v2 feature is assigned a milestone (100% assigned, zero unassigned):

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Build Pipeline & v1.85.0 Baseline Sync | Relative paths in `build.py`, `--only`/`--outdir` support in `compile.js`, lossless `v1.85.0` sync into `source/platform/` and `source/*-site/` (v1.80/v1.81 tokens, v1.82 QR, v1.83 1–20 tournament, v1.84 Hashi conn-check & Mines double-click chord, v1.85 PlatHint + item/hint policy, Akari v1.85 quirks) | M1 | platform & games surveys, Decision #4 |
| 2 | Neo-Brutalist Design System Tokens & Surface Hierarchy | Exact Stitch v2 palette, dot-grid canvas, Boogaloo/Truculenta/Courier Prime stacks, hard offset shadows, 120ms press, zero `backdrop-blur`, `prefers-reduced-motion` | M2 | `design_system.md`, 34 Stitch screens |
| 3 | Lobby Redesign (`_1`/`_2`) | 4 tilted logo bricks single-row mobile, daily `X/4` + streak pills, 2×2 desktop / 1-col mobile game cards (no fake best time when unplayed), conditional active-room banner (`目前仍在房間 #XXXX`), clean QR modal (zero fake scan button, red permission-denied fallback), MP party card, `v2.0.0` | M2 | Stitch `_1`, `_2` |
| 4 | Shared Modals & Overlays (`a`, `b`) | 42-cell daily history calendar (`PlatCalendar`), Save/Load code modal styles, Solo Win (3-star) & Mines Loss styles, Leave menu (`PlatLeaveMenu` w/ conditional tournament force-end), 3-2-1-GO & Generating overlays, 20-cabin Ferris wheel `#plat-pick`, top speak-etiquette `#plat-speak`, `plat-errbar` & `platToast` | M2 | Stitch `a`, `b`, gap G10–G11 |
| 5 | Shared In-Game Framework (`PlatFrame`/`PlatTopCard`/`PlatBar`) | Full-bleed accent topbar with mute/timer/rules/MP pills, responsive 2-col desktop / compact mobile layout, single-row mobile `PlatBar` with `overflow-visible` upward popovers (`🔍 縮放`, `🖌️ 塗鴉`, Sudoku input toggle, `💡 提示 ×5 / 18s` + dark ink bubble, right ink capsule `💬` + red unread + `🎥▴`) | M2 | Stitch `_3`, `_4`, `_9`–`_14`, gap G6 |
| 6 | Voice / Video / Chat Upgrade | Interactive `🎥`/`🎤`/`🔊` buttons enforcing `micMuted: true, speakerOn: false` etiquette default, chat header `🔽` minimize + `✕` close + red circular unread badge (`99+`), `😊` upward emoji picker, centered bold-bordered system bubbles, draggable circular video avatar bubbles | M2 | Stitch Batch 5, gap G7 |
| 7 | Multiplayer Setup Redesign (`_7`/`_8`) | Create/Join tabs, 4-state Rejoin button (`searching`/`active`/`reopen`/`expired`), 3-reel Slot Machine, 20-cabin Ferris Wheel (`?` slow-spin + auto-pick + 5-click rainbow), `#lob-msg` error line, shared clean QR modal | M2 | Stitch `_7`, `_8`, gap G3 |
| 8 | Waiting Room Redesign (`_5`/`_6`) &「切換觀戰」 | `hub-resume` green banner, aligned v1.85.0 game specs + custom inputs + co-op policy coupling, collapsible advanced rules (delay `0–180s`), host-only QR+`/game/?room=XXXX`, inline edit + online/offline dots, guest read-only, host 60s gate, AND full pre-game `切換觀戰` (`H.spec` excluded from `hubRacers`/`entrants`, passed in `doLaunch`) | M2 | Stitch `_5`, `_6`, Decision #3, gap G1–G2 |
| 9 | Tournament Setup & Live Management (`_21`/`_22`, `b`) | 1–20 stations, 3 scheduling modes, add/delete stations on desktop & mobile, per-station specs, time limits (`3/5/8/10m/無限`), 4-game global defaults (no co-op), guest read-only preview, host monitor (`重送邀請`/`結束本局`), lobby tracker (`叫他回大廳`/`強制開始`), Hashi tie-break playoff, 2-1-3 podium | M2 | Stitch `_21`, `_22`, `b`, gap G8 |
| 10 | God View Cheer Protocol (`PlatCheer`) & Floating Banner | Host-validated `__plat` `kind: 'cheer'` (`cheer`/`clap`/`wow`) with 2s cooldown, `window.PlatCheer` API, global floating stacked reaction banner (`🎉 幫大家加油！`/`👏 全場拍手！`/`😮 驚呼連連！`) | M2 | Stitch `_15`, `_16`, Decision #3 |
| 11 | Round Settlement (10s Countdown & Personal Stats) (`_17`/`_18`) | `__plat` `kind: 'round-stats'` + `__PLAT_REPORT_STATS` + `tournSniff` capture, 10s `nextAt` + `tourn-countdown` (host immediate/cancel/abort vs guest wait), personal stats (`錯誤次數`, `道具命中`), next-round preview, 3 row states (`完賽用時`/`未完賽`/`💥 踩雷出局`) | M2 | Stitch `_17`, `_18`, Decision #3 |
| 12 | Tournament Final Summary (3 Awards & Avg Time) (`_19`/`_20`) | Deterministic aggregation in `tournFinish()` of `avgTimeMs`, `totalErrors`, `totalItemHits`, 3 titles (`最速神手`/`干擾大師`/`零失誤王`), 3-step podium with avg time, round-by-round score matrix | M2 | Stitch `_19`, `_20`, Decision #3 |
| 13 | Sudoku Standalone Home & In-Game Redesign + New Hooks | `_23`/`_24` home (`4×4/9×9/16×16` × 3 diffs, daily `9×9`, 4-step interactive tutorial, dock), `_3`/`_4` 2-col desktop/mobile frame, 5-button action bar, `# 數字先行/👆 格子先行`, counterattack banner + `⇄` swapped keys, opaque `💧 水球凍結 10s` frost overlay, v1.85.0 hint, `errorCount`/`itemHits`/`sess.spectator`, God View (`_15`/`_16`) w/ hide-numbers + `看我的盤面` + cheers + unified exit | M3 | Stitch `_23`, `_24`, `_3`, `_4`, `4_4`, `16_16`, `_15`, `_16`, Decision #2–3 |
| 14 | Hashi Standalone Home & In-Game Redesign + New Hooks | `_25`/`_26` home (5 presets + custom **`5–100`**, daily **`10×10`**, 6-step tutorial, dock), `_9`/`_10` 2-col desktop/mobile frame, 3-mode toggle (`畫筆/草稿/塗鴉`), v1.84.0 `檢查連通`/`自動標記完成`, 5-button action bar, `7px` `#0F172A` `🎁 鎖定` bridge, organic white SVG clouds + `🌫️ 迷霧中`, v1.85.0 hint, `errorCount`/`itemHits`/`sess.spectator`, God View w/ `看我的盤面` + hide-numbers + cheers + unified exit | M3 | Stitch `_25`, `_26`, `_9`, `_10`, `_15`, `_16`, Decision #2–3, gap G5 |
| 15 | Minesweeper Standalone Home & In-Game Redesign + New Hooks | `_27`/`_28` home (`9×9(10)`/`16×16(40)`/custom **`W 8–30, H 8–24, M 5..(W×H−9)`**, daily `9×9`, 4-step interactive tutorial, dock, clean subtitle), `_11`/`_12` (`overflow-visible`), topbar `❤️×N` tolerance, exact 3 items (`🎁 鎖定旗禮物`/`❓ 問號干擾`/`⏪ 回填`), red/green-ring flag + purple `?` + red `✗`, v1.84.0 double-click/tap chord, v1.85.0 hint, Save/Win/Loss modals, `errorCount`/`itemHits`/`sess.spectator`, God View (3 badges, zero mine leak, `看我的盤面`, cheers, unified exit) | M4 | Stitch `_27`, `_28`, `_11`, `_12`, `_15`, `_16`, `a`, Decision #1 & #3, gap G4, G6 |
| 16 | Akari Standalone Home & In-Game Redesign + New Hooks | `_29`/`_30` home (**`7×7 小`/`10×10 中`/`12×12 大`**, daily `10×10`, 3-step tutorial, dock), `_13`/`_14` 2-col desktop/mobile frame, 3-mode toggle (`放燈/草稿燈/塗叉`, no doodle), read-only `🎁 禮物額度` bar + clickable `⚡ 斷電陷阱` + 5s blackout banner, green-ring locked gift bulb, `#FEF9C3` lit cell, `.inline-grid` geometry preserved, v1.85.0 hint & co-op no-item guard, `errorCount`/`itemHits`/`sess.spectator`, God View (auto-select first opponent, `看我的盤面`, cheers, unified exit) | M4 | Stitch `_29`, `_30`, `_13`, `_14`, `_15`, `_16`, Decision #2–3, gap G9 |
| 17 | Production Build Integration & Parity | Run `python3 source/platform/build.py --site /home/antigravity/YYH-TGSH/game` to produce unified `v2.0.0` `index.html`, `css/*.css`, `js/platform/shell.js`, `js/*/app.compiled.js` with verified parity & zero regressions | M5 | Platform survey, Decision #4 |
| 18 | Opaque-Box E2E Test Suite (Tiers 1–4) | Independent Playwright + Node E2E harness (`source/e2e/`) covering all 20 features across Tiers 1–4 (desktop `1280×800` & mobile `390×844`) publishing `TEST_INFRA.md` & `TEST_READY.md` | E2E_TRACK | Dual Track methodology |
| 19 | Final Milestone: E2E Pass (Tiers 1–4) & Tier 5 Adversarial Hardening | Pass 100% of Tiers 1–4 sequentially + white-box Tier 5 adversarial challenger hardening + clean git status verification (`.agents/` untracked) | M6 | Project Pattern Final Milestone |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | `m1_baseline_sync` | Fix `build.py`/`compile.js` paths & flags; sync `source/platform/` and all 4 `source/*-site/` to `v1.85.0` lossless baseline; verify round-trip build | none | DONE (`c47d1755ccfb2fa361c52bf451cf6001` — 5/5 verifiers passed) |
| M2 | `m2_platform_shell` | Full Stitch v2 Neo-Brutalist redesign of `source/platform/{shell.html,shell.css,shell.js}` + 4 confirmed new features (platform side) + bump to `v2.0.0` | M1 | DONE (`70163cb87ae0db2f9f050c30d72a0da4` — 5/5 verifiers passed) |
| M3 | `m3_sudoku_hashi` | Full Stitch v2 Neo-Brutalist redesign & new feature hooks for `source/sudoku-site/` and `source/hashi-site/` | M1 | DONE (`81cc6dbd0775b5361d6126eae4b8ce2d` — 5/5 verifiers passed) |
| M4 | `m4_mines_akari` | Full Stitch v2 Neo-Brutalist redesign & new feature hooks for `source/mines-site/` and `source/akari-site/` | M1 | DONE (`244344dadeac865ed125029854346c59` — 5/5 verifiers passed) |
| M5 | `m5_build_integration` | Canonical `--site` production build (`v2.0.0`), cross-module wiring verification, asset parity check across `source/`, root `css/`/`js/`, and root `index.html` | M2, M3, M4 | DONE (`85d6333ece6802e319d6bef05b5dda13` — build PASS, auditor CLEAN, reviewer APPROVE, challenger CONFIRMED) |
| E2E | `e2e_testing_track` | Opaque-box requirement-driven Playwright E2E test infrastructure & Tiers 1–4 test cases in `source/e2e/`; publishes `TEST_INFRA.md` & `TEST_READY.md` | none (parallel) | DONE (`687f83ee26f3ce19542c057c27ab5960` — 92 tests, reviewer APPROVE, challenger CONFIRMED, auditor CLEAN) |
| M6 | `m6_final_milestone` | Phase 1: Pass 100% E2E Tiers 1→2→3→4; Phase 2: Tier 5 white-box adversarial coverage hardening; verify clean git state | M5, E2E | IN_PROGRESS |

## Interface Contracts

### Build Pipeline (`source/platform/compile.js` ↔ `source/platform/build.py`)
- `node source/platform/compile.js [--only sudoku,hashi,...] [--outdir <path>]`
  - Default `--only`: all 4 games (`sudoku,hashi,mines,akari`).
  - Default `--outdir`: `source/platform/.build`.
  - Uses vendored `tools/babel6.min.js` (Hashi) and `tools/babel7.min.js` (Sudoku, Mines, Akari).
- `python3 source/platform/build.py [--site <outdir>] [--build-dir <dir>] [--skip-compile] [single_out.html]`
  - `WS = os.path.dirname(BASE)` (`source/`). Default `--site` outdir = `os.path.dirname(WS)` (repo root).
  - Never invokes `compile.js` twice in a single `--site` run.
  - During parallel milestones M2/M3/M4, workers & verifiers MUST compile/build into a dedicated temp directory (`--outdir`/`--build-dir` + temp `--site`) and NEVER overwrite repo-root `index.html`, `css/`, `js/`, or shared `source/platform/.build/`. Only M1 (baseline verify into temp, or clean sync) and M5/M6 write canonical root outputs.

### Platform Shell ↔ 4 Games (`window.__PLAT_HOOKS_<game>` & Shell APIs)
1. **Pre-Game Spectator (`sess.spectator`)**:
   - `shell.js` `doLaunch()` passes `{ ..., spectator: !!H.spec[Net.myUid], spectators: specUids }` in `launch` payload and `hk.enter(sess)`.
   - `tournCreate()` sets `entrants` strictly from `hubRacers()` (excluding spectators).
   - Every game's `enter(sess)` honors `!!sess.spectator`: joins as spectator (`spectator: true` in `JOIN`), skips racer gameplay & finish blocking, opens God View immediately when match starts.
2. **God View Cheers (`window.PlatCheer`)**:
   - `window.PlatCheer = { ACTIONS, send(action), getCooldownMs(), subscribe(fn) }`
   - `ACTIONS`:
     - `{ id: 'cheer', emoji: '📣', label: '送出加油', text: '幫大家加油！' }`
     - `{ id: 'clap', emoji: '👏', label: '全場拍手', text: '全場拍手！' }`
     - `{ id: 'wow', emoji: '😮', label: '驚呼連連', text: '驚呼連連！' }`
   - Wire protocol: `{ __plat: 1, kind: 'cheer', action }` (client→host); host validates whitelist enum & sender via `c.peer` & 2s per-peer cooldown, broadcasts `{ __plat: 1, kind: 'cheer', action, uid, name, color, at }`.
   - Shell renders `#plat-cheer-layer` floating stacked pills (max 3, 2.6s auto-fade) globally; each game's God View renders the 3 buttons invoking `window.PlatCheer && window.PlatCheer.send(id)`.
3. **Round Performance Stats (`window.__PLAT_REPORT_STATS` + Additive Payloads)**:
   - `window.__PLAT_REPORT_STATS({ game, timeMs, errors, itemHits, outcome })`: sends `{ __plat: 1, kind: 'round-stats', game, timeMs, errors, itemHits, outcome }` (or records locally if host). Host resolves `uid` via `c.peer`, saves in `t.stats[uid]`, persists in `tournSnapshot`, attaches `{ timeMs, errors, itemHits }` to `placements` in `tournSettle()`.
   - Each game ALSO attaches additive `{ timeMs, errorCount, itemHits }` to finish/boom/progress messages (`GHOST_I_WON`, `RACE_FINISH`/`RACE_PROGRESS`, `MINE_FINISH`/`MINE_BOOM`/`MINE_PROGRESS`, `AKARI_FINISH`/`AKARI_PROGRESS`) and adds `senderUid: myId` to Sudoku `GIFT_COUNTER_ATTACK`.
   - Per-game metric definitions:
     - Sudoku: `errorCount` = row/col/box `clash` on non-draft placement; `itemHits` = `WEAPON_HIT_FOG` + `WEAPON_HIT_ERASE` + `GIFT_COUNTER_ATTACK` sent.
     - Hashi: `errorCount` = crossing reject + locked-bridge reject + over-quota bridge increment; `itemHits` = `BRAWL_ITEM` (`bomb`/`fog`) sent.
     - Minesweeper: `errorCount` = `mistakesRef.current + (myOutcome === 'boom' ? 1 : 0)`; `itemHits` = `MINE_HIT` (`question`/`backfill`) sent.
     - Akari: `errorCount` = bulb-clash or wall `'over'` on bulb placement (`cycleCell` & `coopAct`); `itemHits` = `AKARI_HIT` (`outage`) sent.
4. **Settlement & Countdown (`PlatResults.show(spec)` & Tournament `standings`/`ended`)**:
   - `PlatResults.show(spec)` supports optional additive `myStats: { errors, itemHits, timeText }` and `countdown: { nextAt, canControl, onNow, onCancel }`.
   - Tournament `tourn-score` includes additive `nextAt` (10s after entering `standings`); `__plat` `kind: 'tourn-countdown'` (`{ nextAt }`, `0` = cancelled) synchronizes host pause/cancel.
   - Tournament `tourn-end` includes additive `summaryStats` (`{ [uid]: { avgTimeMs, totalErrors, totalItemHits, finishedCount } }`) and `awards`:
     - `fastest` (`最速神手`): min `avgTimeMs` among entrants with `finishedCount > 0`.
     - `disruptor` (`干擾大師`): max `totalItemHits` (> 0).
     - `flawless` (`零失誤王`): `totalErrors === 0` with `finishedCount > 0` (fallback lowest `totalErrors` labeled `最低失誤` if none zero).
5. **Version & Invariants**:
   - `PLAT_VERSION = '2.0.0'` across `source/platform/shell.js`, `source/platform/shell.html`, and built outputs.
   - All 4 confirmed user decisions (Minesweeper rules/sizes, 4 games sizes, 4 new interactive features, v1.85.0 parity) are strict invariants.
   - All geometry-coupled selectors (`.inline-grid` in Akari, SVG `CELL_SIZE=60`/`SCALE=60`, `data-fly-uid`/`data-fly-me`, `.mines-board-scroll`/`.mine-cell`) MUST be preserved.

## Code Layout
```text
/home/antigravity/YYH-TGSH/game/
├── index.html                          # Deployed single-file production bundle (v2.0.0) [M5/M6]
├── css/                                # Synchronized fallback CSS [M5/M6]
│   ├── platform.css
│   ├── sudoku.css / hashi.css / mines.css / akari.css
├── js/                                 # Synchronized fallback JS [M5/M6]
│   ├── platform/shell.js
│   ├── sudoku/{engine.js, app.compiled.js}
│   ├── hashi/{puzzle.js, solver.js, app.compiled.js}
│   ├── mines/app.compiled.js
│   └── akari/{engine.js, app.compiled.js}
├── source/
│   ├── platform/                       # Platform source & build pipeline [M1, M2]
│   │   ├── build.py / compile.js
│   │   ├── shell.html / shell.css / shell.js
│   │   ├── tools/{babel6.min.js, babel7.min.js}
│   │   └── vendor/{tailwind,react,react-dom,regenerator,peerjs}.js
│   ├── sudoku-site/{js/app.js, js/engine.js, css/style.css}   # [M1, M3]
│   ├── hashi-site/{js/app.js, js/puzzle.js, js/solver.js, css/style.css} # [M1, M3]
│   ├── mines-site/{js/app.js, css/style.css}                  # [M1, M4]
│   ├── akari-site/{js/app.js, js/engine.js, css/style.css}    # [M1, M4]
│   ├── boottest/                       # Legacy jsdom regression tests
│   └── e2e/                            # Opaque-box Playwright E2E test suite (Tiers 1–5) [E2E_TRACK, M6]
├── PROJECT.md                          # Living project scope & milestone index
├── TEST_INFRA.md                       # E2E test suite architecture [E2E_TRACK]
└── TEST_READY.md                       # E2E readiness signal & coverage summary [E2E_TRACK]
```
