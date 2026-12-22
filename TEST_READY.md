# Test Ready — 三磚益智 (`YYH-TGSH/game`) v2.0.0

## Readiness Signal

**`ALL_TIERS_PASS`** — The Playwright E2E test suite (`source/e2e/`, Tiers 1–4 `92/92 PASS` + hardened Tier 5 `17/17 PASS` = **`109/109 PASS | 0 FAIL | 0 ERROR | 0 SKIP`**, 1440.7s total) has been verified against the canonical `v2.0.0` production build (`/home/antigravity/YYH-TGSH/game`). No assertions were weakened, skipped, or bypassed.

> **Accuracy note:** Tiers 1–4 (`92/92 PASS`, 1111.1s) were verified in M6 Phase 1 prior to the minimal `MINE_START` spectator `seed` redaction fix in `source/mines-site/js/app.js:1308`. Hardened Tier 5 (`17/17 PASS`, 329.6s, Reviewer `APPROVE`, Auditor `CLEAN`) ran directly against the rebuilt bundle containing that fix (`source/platform/build.py --site`).

- **Infrastructure doc**: [`TEST_INFRA.md`](file:///home/antigravity/YYH-TGSH/game/TEST_INFRA.md)
- **Runner command**:
  ```bash
  python3 source/e2e/run_e2e.py --tier all --target /home/antigravity/YYH-TGSH/game --json report.json
  ```
- **Per-tier execution command**:
  ```bash
  python3 source/e2e/run_e2e.py --tier 1 --timeout 15 --target /home/antigravity/YYH-TGSH/game
  python3 source/e2e/run_e2e.py --tier 2 --timeout 15 --target /home/antigravity/YYH-TGSH/game
  python3 source/e2e/run_e2e.py --tier 3 --timeout 15 --target /home/antigravity/YYH-TGSH/game
  python3 source/e2e/run_e2e.py --tier 4 --timeout 15 --target /home/antigravity/YYH-TGSH/game
  python3 source/e2e/run_e2e.py --tier 5 --timeout 20 --target /home/antigravity/YYH-TGSH/game
  ```

## Exact Test Counts

Verified verbatim from `source/e2e/tests/` and final JSON reports:

| Tier | File | Tests | PASS | FAIL | ERROR | SKIP |
|------|------|------:|-----:|-----:|------:|-----:|
| Tier 1 | `source/e2e/tests/tier1_design_lobby.py` | 11 | 11 | 0 | 0 | 0 |
| Tier 1 | `source/e2e/tests/tier1_game_homes.py` | 12 | 12 | 0 | 0 | 0 |
| Tier 1 | `source/e2e/tests/tier1_ingame_mechanics.py` | 16 | 16 | 0 | 0 | 0 |
| Tier 1 | `source/e2e/tests/tier1_multiplayer.py` | 20 | 20 | 0 | 0 | 0 |
| **Tier 1 Subtotal** | | **59** | **59** | **0** | **0** | **0** |
| Tier 2 | `source/e2e/tests/tier2_boundaries.py` | 14 | 14 | 0 | 0 | 0 |
| Tier 3 | `source/e2e/tests/tier3_combinations.py` | 12 | 12 | 0 | 0 | 0 |
| Tier 4 | `source/e2e/tests/tier4_e2e_scenarios.py` | 7 | 7 | 0 | 0 | 0 |
| Tier 5 | `source/e2e/tests/tier5_adversarial.py` | 17 | 17 | 0 | 0 | 0 |
| **TOTAL** | **8 test modules** | **109** | **109** | **0** | **0** | **0** |

## Feature Inventory Coverage Matrix (`PROJECT.md` #1–#19)

| # | Feature | Covered By E2E Tests | Status |
|---|---------|----------------------|--------|
| 1 | Build Pipeline & v1.85.0 Baseline Sync (Decision #4) | `T1-DL-03`, `T1-IG-04`, `T1-IG-05`, `T1-IG-10`, `T1-IG-11`, `T2-BC-11`, `T4-E2E-07` | PASS |
| 2 | Neo-Brutalist Design System Tokens & Zero `backdrop-blur` | `T1-DL-01`, `T1-DL-02`, `T2-BC-14`, `T4-E2E-01`, `T4-E2E-07` | PASS |
| 3 | Lobby Redesign (`_1`/`_2`) | `T1-DL-04`..`T1-DL-11`, `T2-BC-10`, `T3-CF-11`, `T4-E2E-01`, `T4-E2E-06` | PASS |
| 4 | Shared Modals & Overlays (`PlatCalendar`, Save/Load, Win/Loss, Leave, Countdown, Ferris, Speak, Errbar) | `T1-GH-10`, `T1-IG-01`, `T1-IG-02`, `T1-IG-12`, `T1-MP-03`, `T1-MP-13`, `T2-BC-03`, `T2-BC-09`, `T2-BC-14`, `T3-CF-06` | PASS |
| 5 | Shared In-Game Framework (`PlatFrame`/`PlatTopCard`/`PlatBar`, upward popovers, `PlatHint`) | `T1-IG-01`..`T1-IG-05`, `T2-BC-04`, `T2-BC-10`, `T3-CF-05`, `T4-E2E-06` | PASS |
| 6 | Voice / Video / Chat Upgrade | `T1-MP-13`, `T1-MP-14`, `T2-BC-08`, `T3-CF-05`, `T4-E2E-03` | PASS |
| 7 | Multiplayer Setup Redesign (`_7`/`_8`) | `T1-MP-01`..`T1-MP-04`, `T2-BC-05`, `T3-CF-04`, `T3-CF-11` | PASS |
| 8 | Waiting Room Redesign (`_5`/`_6`) &「切換觀戰」(Decision #3) | `T1-MP-05`..`T1-MP-10`, `T2-BC-06`, `T3-CF-03`, `T3-CF-04`, `T3-CF-11`, `T4-E2E-04` | PASS |
| 9 | Tournament Setup & Live Management (`_21`/`_22`, 1–20 stations, 3 modes, tie-break, podium) | `T1-MP-11`, `T1-MP-12`, `T1-MP-20`, `T2-BC-07`, `T3-CF-12`, `T4-E2E-04` | PASS |
| 10 | God View Cheer Protocol (`PlatCheer`, 2s cooldown, `#plat-cheer-layer`) (Decision #3) | `T1-MP-15`, `T1-MP-16`, `T2-BC-12`, `T3-CF-03`, `T4-E2E-03`, `T4-E2E-04` | PASS |
| 11 | Round Settlement (10s Countdown & Personal Stats) (Decision #3) | `T1-MP-17`, `T1-MP-18`, `T2-BC-12`, `T3-CF-03`, `T3-CF-08`, `T4-E2E-03`, `T4-E2E-04` | PASS |
| 12 | Tournament Final Summary (3 Awards & Avg Time) (Decision #3) | `T1-MP-19`, `T2-BC-13`, `T4-E2E-04` | PASS |
| 13 | Sudoku Standalone Home & In-Game Redesign + New Hooks (Decision #2–3) | `T1-GH-01`, `T1-GH-02`, `T1-IG-06`..`T1-IG-08`, `T3-CF-01`, `T3-CF-10`, `T4-E2E-05` | PASS |
| 14 | Hashi Standalone Home & In-Game Redesign + New Hooks (Decision #2–3) | `T1-GH-03`, `T1-GH-04`, `T1-IG-09`, `T1-IG-10`, `T1-IG-16`, `T2-BC-01`, `T3-CF-07` | PASS |
| 15 | Minesweeper Standalone Home & In-Game Redesign + New Hooks (Decision #1 & #3) | `T1-GH-05`, `T1-GH-06`, `T1-IG-11`..`T1-IG-13`, `T2-BC-02`, `T3-CF-05`, `T3-CF-08`, `T4-E2E-06` | PASS |
| 16 | Akari Standalone Home & In-Game Redesign + New Hooks (Decision #2–3) | `T1-GH-07`, `T1-GH-08`, `T1-IG-14`, `T1-IG-15`, `T3-CF-09`, `T4-E2E-02` | PASS |
| 17 | Production Build Integration & Parity (`--site`, `file://`, `v2.0.0`) (Decision #4) | `T1-DL-03`, `T2-BC-11`, `T4-E2E-01`, `T4-E2E-07` | PASS |
| 18 | Opaque-Box E2E Test Suite (Tiers 1–4) | All 92 tests in `source/e2e/tests/` | PASS |
| 19 | Final Milestone: Tiers 1–4 Pass & Tier 5 Hardening | Phase 1 (Tiers 1–4, 92/92) + Phase 2 (Tier 5 hardened, 17/17, `APPROVE` + `CLEAN`) | PASS |

### Confirmed User Decisions Verification
1. **Minesweeper rules & sizes (`9×9(10)` / `16×16(40)` / custom `W 8–30, H 8–24, M 5..W×H−9`, exact 3 items)**: `T1-GH-05` (**PASS**), `T1-IG-11` (**PASS**), `T1-IG-13` (**PASS**), `T2-BC-02` (**PASS**), `T3-CF-08` (**PASS**).
2. **4-game sizes (Hashi custom `5–100`, daily `10×10`; Akari `7×7 / 10×10 / 12×12`, no `14×14`)**: `T1-GH-03` (**PASS**), `T1-GH-07` (**PASS**), `T1-IG-14` (**PASS**), `T2-BC-01` (**PASS**).
3. **New interactive features (Waiting Room `切換觀戰`, God View cheers, 10s countdown + personal stats, 3 awards + avg time)**: `T1-MP-09` (**PASS**), `T1-MP-10` (**PASS**), `T1-MP-15`..`T1-MP-19` (**PASS**), `T2-BC-06` (**PASS**), `T2-BC-12` (**PASS**), `T2-BC-13` (**PASS**), `T3-CF-03` (**PASS**), `T4-E2E-03` (**PASS**), `T4-E2E-04` (**PASS**).
4. **Version sync (`v2.0.0` + `v1.85.0` parity)**: `T1-DL-03` (**PASS**), `T1-DL-11` (**PASS**), `T2-BC-11` (**PASS**), `T4-E2E-07` (**PASS**).

## Verified M6 Runs (Canonical `/home/antigravity/YYH-TGSH/game`)

Executed against the canonical `v2.0.0` production build (`/home/antigravity/YYH-TGSH/game`):

| Report | Suite | PASS | FAIL | ERROR | SKIP | Elapsed |
|--------|-------|-----:|-----:|------:|-----:|--------:|
| `final_t1_dl.json` | Tier 1 — Design & Lobby (`tier1_design_lobby.py`) | 11 | 0 | 0 | 0 | 44.0s |
| `final_t1_gh.json` | Tier 1 — Game Homes (`tier1_game_homes.py`) | 12 | 0 | 0 | 0 | 37.8s |
| `final_t1_ig.json` | Tier 1 — In-Game Mechanics (`tier1_ingame_mechanics.py`) | 16 | 0 | 0 | 0 | 162.6s |
| `final_t1_mp.json` | Tier 1 — Multiplayer (`tier1_multiplayer.py`) | 20 | 0 | 0 | 0 | 381.1s |
| `final_t2.json` | Tier 2 — Boundaries (`tier2_boundaries.py`) | 14 | 0 | 0 | 0 | 142.6s |
| `final_t3.json` | Tier 3 — Combinations (`tier3_combinations.py`) | 12 | 0 | 0 | 0 | 220.4s |
| `final_t4.json` | Tier 4 — E2E Scenarios (`tier4_e2e_scenarios.py`) | 7 | 0 | 0 | 0 | 122.6s |
| `tier5_it2.json` | Tier 5 It2 — Adversarial (`tier5_adversarial.py`, Reviewer `APPROVE`, Auditor `CLEAN`) | 17 | 0 | 0 | 0 | 329.6s |
| **Final Total** | **Tiers 1–5 (8 modules, 109 tests)** | **109** | **0** | **0** | **0** | **1440.7s** |

### History (Concise)
- **Pre-M6 Isolated Run** (`/tmp/e2e_r3_build/site`, subsequently deleted): `45 PASS | 39 FAIL | 8 ERROR | 0 SKIP` (one `.first` locator fix applied to `source/e2e/tests/tier4_e2e_scenarios.py:282` for `T4-E2E-07`).
- **M6 Phase 1 Baseline** (canonical `/home/antigravity/YYH-TGSH/game`): `46 PASS | 38 FAIL | 8 ERROR | 0 SKIP`.
- **M6 Phase 1 Final** (canonical `/home/antigravity/YYH-TGSH/game`): **`92 PASS | 0 FAIL | 0 ERROR | 0 SKIP`** (1111.1s).
- **M6 Phase 2 (Tier 5 Adversarial Hardening)**: Iteration 1 caught 6 vacuous/inert Tier 5 assertions (`T5-ADV-05`, `06`, `08`, `10`, `16`, `17`) and a real `MINE_START` spectator `seed` leak in `source/mines-site/js/app.js:1308`. After hardening the assertions, fixing the leak, and rebuilding via `source/platform/build.py --site`, Iteration 2 independently re-verified **`17 PASS | 0 FAIL | 0 ERROR | 0 SKIP`** (`329.6s`, Reviewer `APPROVE`, Auditor `CLEAN`). Note: Tiers 1–4 (`92/92`, 1111.1s) ran prior to the minimal `MINE_START` spectator `seed` redaction fix; Tier 5 (`17/17`, 329.6s) ran directly against the rebuilt bundle containing that fix.
