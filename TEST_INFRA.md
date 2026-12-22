# Test Infrastructure — 三磚益智 (`YYH-TGSH/game`) v2.0.0

## 1. Architecture Overview

The E2E test suite (`source/e2e/`) is a **zero-dependency** (Python standard library + Playwright) opaque-box harness that exercises the built `v2.0.0` bundle over both local HTTP and `file://` without modifying application source code or production bundles.

```text
run_e2e.py (CLI runner)
  └── E2EHarness (harness.py)
        ├── StaticSiteServer       (ephemeral ThreadingHTTPServer on 127.0.0.1:0, Cache-Control: no-store)
        ├── PeerLoopbackBroker     (pure-stdlib RFC 6455 WebSocket relay with per-test namespace isolation)
        └── Shared Chromium        (headless by default; --no-sandbox, --disable-dev-shm-usage, autoplay enabled)
              └── TestSession (per test, isolated ws namespace + PeerPage lifecycle)
                    └── PeerPage (isolated BrowserContext + Page per peer/user)
                          ├── add_init_script: window.__E2E_CONFIG__ + peer_loopback.js
                          ├── optional one-shot localStorage seeding via sessionStorage guard
                          └── external request interception (blocks internet; stubs Google Fonts CSS)
```

### Multi-Peer Loopback (`peer_loopback.js` + `PeerLoopbackBroker`)
- Injected via `context.add_init_script` **before** any page `<script>`.
- Installs a configurable `window.Peer` and `window.peerjs` trap that silently ignores vendored PeerJS (`DEFAULT_KEY === 'peerjs'`) while allowing `shell.js`'s `window.Peer = PlatPeer` star-topology multiplexer override to take effect cleanly.
- Routes `register`, `connect`, `conn-ack`, `data`, `conn-close`, `call`, `call-answer`, `call-close`, `destroy`, and `list-peers` over an in-process WebSocket broker (`ws://127.0.0.1:<port>/?ns=<test_ns>`), isolating concurrent or sequential tests by namespace.
- Broker inspection & fault-injection helpers: `list_peers(ns)`, `set_latency(ns, latency_ms)`, `get_wire_log(ns)`, `drop_peer(ns, peer_id)`, and `reset(ns)`.
- Synthesizes deterministic Chromium `MediaStream` tracks (canvas video + `AudioContext` destination audio) and exposes `window.__E2E_MEDIA__` (`setMode`, `setQrPayload`, `getState`, `createFakeStream`) for camera permission-denied (`deny`, `not_found`, `fail`, `unsupported`), WebRTC voice/video, and `BarcodeDetector` QR scan testing.

## 2. File Layout

```text
source/e2e/
├── __init__.py                    # Package marker
├── harness.py                     # Test registry, StaticSiteServer, PeerLoopbackBroker, PeerPage, TestSession, E2EHarness
├── peer_loopback.js               # Browser-side PeerJS loopback & deterministic MediaStream/QR shim
├── selectors.py                   # Opaque-box semantic locators, view navigation, board drivers, MP/tournament helpers
├── run_e2e.py                     # CLI test runner (discovery, filtering, reporting, JSON export)
└── tests/
    ├── __init__.py                # Package marker
    ├── tier1_design_lobby.py      # 11 tests: Neo-Brutalist tokens, zero backdrop-blur, v2.0.0, Lobby & QR modal
    ├── tier1_game_homes.py        # 12 tests: 4 standalone game homes, specs, daily, tutorials, calendar, dock
    ├── tier1_ingame_mechanics.py  # 16 tests: PlatTopCard, PlatBar popovers, PlatHint, 4-game mechanics & MP items
    ├── tier1_multiplayer.py       # 20 tests: MP setup, Waiting Room, spectator, tournament, voice/chat, cheers, settlement, awards
    ├── tier2_boundaries.py        # 14 tests: Input/size clamps, hint exhaustion, XSS/rate limit, offline, security, reduced-motion
    ├── tier3_combinations.py      # 12 tests: Cross-feature interactions (co-op+hint, daily+calendar, spectator+tourn+cheers, mobile popovers)
    └── tier4_e2e_scenarios.py     #  7 tests: Full multi-step solo, daily, 2-peer brawl, 3-peer tournament, co-op, mobile, file:// journeys
```

*(Tier 5 white-box adversarial challenger tests are reserved for Milestone M6 per `PROJECT.md` and are not yet populated in `source/e2e/tests/`.)*

## 3. CLI Usage & Flags (`source/e2e/run_e2e.py`)

```bash
python3 source/e2e/run_e2e.py [OPTIONS]
```

| Flag | Default | Description |
|------|---------|-------------|
| `--tier` | `all` | Tier(s) to run: `1`, `2`, `3`, `4`, `5`, comma-separated (e.g. `1,2`), or `all`. |
| `--target` | repo root `index.html` | URL (`http://...`, `https://...`, `file://...`), local directory path (serves `<dir>/index.html`), or local file path. |
| `--filter` | `None` | Case-insensitive substring filter matched against test ID, function name, title, or module. |
| `--list` | `False` | List matching tests and exit `0` without launching Chromium. |
| `--json` | `None` | Write machine-readable JSON results report (`summary` + per-test `results`) to the specified path. |
| `--timeout` | `15.0` | Default Playwright action timeout in seconds (values `> 300` are treated as milliseconds). |
| `--fail-fast` | `False` | Stop immediately on the first `FAIL` or `ERROR`. |
| `--headed` | `False` | Launch Chromium in visible (headed) mode. |

### Isolated Temporary Build Verification
To avoid racing with canonical root builds (`index.html`, `css/`, `js/`):
```bash
node source/platform/compile.js --outdir /tmp/e2e_r3_build/compiled
python3 source/platform/build.py --skip-compile --build-dir /tmp/e2e_r3_build/compiled --site /tmp/e2e_r3_build/site
python3 source/e2e/run_e2e.py --tier all --target /tmp/e2e_r3_build/site --json /tmp/e2e_r3_build/report.json
rm -rf /tmp/e2e_r3_build
```

## 4. Viewport Matrix

Defined in `source/e2e/harness.py`:

| Preset | Dimensions | `is_mobile` | `has_touch` | Usage |
|--------|-----------|-------------|-------------|-------|
| `desktop` (`DESKTOP_VIEWPORT`) | `1280 × 800` | `False` | `False` | Default desktop layout, 2×2 Lobby, 2-col in-game views, Waiting Room, Tournament management |
| `mobile` (`MOBILE_VIEWPORT`) | `390 × 844` | `True` | `True` | Single-row logo bricks, 1-col Lobby, compact `PlatBar`, unclipped upward popovers, zero horizontal overflow |

Custom dict viewports are also supported (`is_mobile` and `has_touch` enabled automatically when `width <= 500`).

## 5. Tier Definitions

| Tier | Module(s) | Purpose | Tests |
|------|-----------|---------|-------|
| Tier 1 | `tier1_design_lobby.py`, `tier1_game_homes.py`, `tier1_ingame_mechanics.py`, `tier1_multiplayer.py` | Feature-level acceptance criteria across design tokens, Lobby, all 4 game homes, in-game mechanics, MP, tournament, spectator, cheers, settlement, and awards. | 59 |
| Tier 2 | `tier2_boundaries.py` | Boundary values, clamps, error/rejection paths, offline `file://` boot, protocol security, XSS/rate-limit, `prefers-reduced-motion`, and zero horizontal overflow. | 14 |
| Tier 3 | `tier3_combinations.py` | Pairwise and multi-feature combinations (e.g., co-op + hint, daily + calendar + Lobby sync, spectator + tournament + cheers + settlement, mobile chat + `PlatBar` popovers). | 12 |
| Tier 4 | `tier4_e2e_scenarios.py` | Full end-to-end user journeys spanning desktop solo, daily archive, 2-peer competitive brawl, 3-peer spectator tournament, 2-peer co-op, mobile journey, and offline `file://` bundle parity. | 7 |
| Tier 5 | *(Planned for M6)* | White-box adversarial challenger hardening and regression coverage. | 0 |

**Total registered tests (Tiers 1–4): 92**

## 6. Selector Contract (`source/e2e/selectors.py`)

Locators rely on stable contractual IDs, `data-*` shell hooks, ARIA roles, and user-visible Traditional Chinese labels:
- **Views**: `#view-home`, `#view-lobby`, `#view-sudoku`, `#view-hashi`, `#view-mines`, `#view-akari`, synced with `body[data-view]`.
- **Lobby & Game Home**: `[data-home-game="{game|lobby}"]`, `[data-ph="solo|daily|cal|tutorial|lobby|dock-chat"]`.
- **Shared Chrome & Modals**: `#plat-setup` (`[data-pse]`, `[data-pse-field]`, `[data-pse-gopt]`, `[data-pse-opt]`), `#plat-tutorial` (`[data-ptu="close"]`), `#plat-calendar`, `#plat-leave-menu` (`[data-plm]`), `#plat-countdown`, `#plat-chat-panel` (`#plat-chat-input`, `#plat-chat-send`).
- **In-Game Top Card & Action Bar**: `[data-ptc="1|leave|rules|mute"]`, `[data-pb="hint|zoom-toggle|mode-press|dock-video|dock-chat"]`, `[data-pbmenu="zoom|draw|dock"]`, `[data-hint-btn]`, `[data-hint-left]`, `[data-hint-msg]`.
- **Board Geometry Selectors**:
  - Sudoku: `#view-sudoku .plat-keypad button`, SVG board (`CELL=60`, `PAD=20`).
  - Hashi: `#view-hashi svg .hashi-island`, `.bridge-hotzone`, `data-island-id`, `data-auto-done`, `data-conn-state`, `data-conn-group`.
  - Minesweeper: `#view-mines .mine-cell[data-cell="N"]`, `[data-mode="dig|flag"]`.
  - Akari: `#view-akari .inline-grid button[data-cell]`.
- **Multiplayer & Waiting Room**: `#lob-go-create`, `#lob-go-join`, `#lob-name`, `#lob-code`, `#lob-confirm`, `#lob-step-room`, `[data-pr-region="code"]`, `[data-rtab]`, `[data-pr="ready|spectator|start|dock-chat"]`.
- **Layout & Invariant Audits** (`PeerPage` in `harness.py`): `assert_no_page_errors()`, `assert_no_horizontal_overflow()`, `assert_not_clipped()`, `assert_no_backdrop_blur()`.

## 7. Environment Prerequisites

Verified on this workspace:
- **Python**: `3.12.16`
- **Node.js**: `v22.23.5` (for compiling `source/platform/compile.js` and `node --check`)
- **Playwright**: `1.65.2` (with Chromium installed for `sync_playwright().chromium.launch`)
- **No external Python pip dependencies** beyond `playwright` (HTTP server, WebSocket broker, JSON reporting, and AST/discovery use Python stdlib).
- **Network**: None required during test execution (external requests are aborted; Google Fonts URLs are fulfilled with empty CSS).
