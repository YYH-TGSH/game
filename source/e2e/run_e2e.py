#!/usr/bin/env python3
"""Zero-dependency CLI E2E runner for 三磚益智 (YYH-TGSH/game).

Usage:
  python3 source/e2e/run_e2e.py [--tier 1|2|3|4|all] [--target <url_or_path>]
                                [--filter <substr>] [--list] [--json <path>]
                                [--timeout <sec>] [--fail-fast] [--headed]
"""

from __future__ import annotations

import argparse
import importlib
import json
import sys
import time
import traceback
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

# Ensure `source.e2e.*` imports work regardless of CWD or invocation style.
_THIS_FILE = Path(__file__).resolve()
_SCRIPT_DIR = str(_THIS_FILE.parent)
sys.path = [p for p in sys.path if p != _SCRIPT_DIR]
_REPO_ROOT = _THIS_FILE.parents[2]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from source.e2e.harness import (  # noqa: E402
    E2EHarness,
    TestCase,
    get_registered_tests,
    install_signal_handlers,
)


def parse_tiers(tier_arg: str) -> Optional[List[int]]:
    raw = (tier_arg or "all").strip().lower()
    if raw == "all":
        return None
    tiers: List[int] = []
    for part in raw.split(","):
        p = part.strip()
        if not p:
            continue
        if not p.isdigit():
            raise ValueError(f"Invalid tier value: {p!r} (expected 1, 2, 3, 4, 5, or all)")
        t = int(p)
        if t < 1 or t > 5:
            raise ValueError(f"Tier out of range [1..5]: {t}")
        if t not in tiers:
            tiers.append(t)
    if not tiers:
        raise ValueError("No valid tiers specified")
    return sorted(tiers)


def discover_test_modules(tiers: Optional[Sequence[int]]) -> List[str]:
    tests_dir = _THIS_FILE.parent / "tests"
    if not tests_dir.is_dir():
        return []
    tier_set = set(tiers) if tiers is not None else None
    imported: List[str] = []
    for py_file in sorted(tests_dir.glob("tier*.py")):
        stem = py_file.stem
        # Expected prefix: tier1_..., tier2_..., tier3_..., tier4_..., tier5_...
        prefix_digits = ""
        for ch in stem[4:]:
            if ch.isdigit():
                prefix_digits += ch
            else:
                break
        if not prefix_digits:
            continue
        mod_tier = int(prefix_digits)
        if tier_set is not None and mod_tier not in tier_set:
            continue
        mod_name = f"source.e2e.tests.{stem}"
        importlib.import_module(mod_name)
        imported.append(mod_name)
    return imported


def parse_timeout_ms(timeout_val: float) -> int:
    # Accept seconds (e.g. 15) or milliseconds (e.g. 15000) seamlessly
    if timeout_val <= 300:
        return max(1000, int(timeout_val * 1000))
    return max(1000, int(timeout_val))


def run_suite(args: argparse.Namespace) -> int:
    try:
        tiers = parse_tiers(args.tier)
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    discover_test_modules(tiers)
    tests: List[TestCase] = get_registered_tests(tiers=tiers, filter_substr=args.filter)

    if args.list:
        if not tests:
            print("No matching tests found.")
            return 2
        for tc in tests:
            print(f"[T{tc.tier}] {tc.id:<10} {tc.fn.__name__:<58} {tc.title}")
        print(f"\nTotal: {len(tests)} test(s)")
        return 0

    if not tests:
        print("ERROR: Zero tests matched the given --tier / --filter criteria.", file=sys.stderr)
        return 2

    timeout_ms = parse_timeout_ms(args.timeout)
    results: List[Dict[str, Any]] = []
    tier_counts: Dict[int, Dict[str, int]] = defaultdict(lambda: {"PASS": 0, "FAIL": 0, "ERROR": 0})

    harness = E2EHarness(
        target=args.target,
        headed=args.headed,
        default_timeout_ms=timeout_ms,
    )
    install_signal_handlers(harness)

    suite_t0 = time.monotonic()
    with harness:
        print(
            f"=== 三磚益智 E2E Runner | target={harness.get_url()} | "
            f"tests={len(tests)} | timeout={timeout_ms}ms ===",
            flush=True,
        )
        for idx, tc in enumerate(tests, start=1):
            t0 = time.monotonic()
            status = "PASS"
            message = ""
            tb_text = ""
            captured_page_errors: List[str] = []

            session = harness.new_test_session(tc.id)
            try:
                tc.fn(session)
                for pp in session.peers:
                    if pp.page_errors:
                        captured_page_errors.extend(f"[{pp.label}] {e}" for e in pp.page_errors)
            except AssertionError as exc:
                status = "FAIL"
                message = str(exc).strip() or "Assertion failed"
                for pp in session.peers:
                    if pp.page_errors:
                        captured_page_errors.extend(f"[{pp.label}] {e}" for e in pp.page_errors)
            except Exception as exc:
                status = "ERROR"
                message = f"{type(exc).__name__}: {exc}"
                tb_text = traceback.format_exc()
                for pp in session.peers:
                    if pp.page_errors:
                        captured_page_errors.extend(f"[{pp.label}] {e}" for e in pp.page_errors)
            finally:
                session.close()

            elapsed_ms = int((time.monotonic() - t0) * 1000)
            tier_counts[tc.tier][status] += 1
            results.append(
                {
                    "id": tc.id,
                    "tier": tc.tier,
                    "name": tc.fn.__name__,
                    "title": tc.title,
                    "status": status,
                    "elapsed_ms": elapsed_ms,
                    "message": message,
                    "page_errors": captured_page_errors,
                }
            )

            prefix = f"[{status:<5}] ({idx:>2}/{len(tests)}) {tc.id:<9} {tc.fn.__name__} ({elapsed_ms}ms)"
            if status == "PASS":
                print(prefix, flush=True)
            else:
                one_line = message.splitlines()[0] if message else ""
                print(f"{prefix}\n        -> {one_line}", flush=True)
                if captured_page_errors:
                    print(f"        -> page_errors: {captured_page_errors[:3]}", flush=True)
                if status == "ERROR" and tb_text:
                    for line in tb_text.strip().splitlines()[-6:]:
                        print(f"        | {line}", flush=True)

            if args.fail_fast and status != "PASS":
                print("Stopping early due to --fail-fast.", flush=True)
                break

    total_ms = int((time.monotonic() - suite_t0) * 1000)
    total_pass = sum(c["PASS"] for c in tier_counts.values())
    total_fail = sum(c["FAIL"] for c in tier_counts.values())
    total_error = sum(c["ERROR"] for c in tier_counts.values())

    print("\n=== Per-Tier Summary ===")
    for t in sorted(tier_counts.keys()):
        c = tier_counts[t]
        tot = c["PASS"] + c["FAIL"] + c["ERROR"]
        print(
            f"  Tier {t}: {tot:>2} total | {c['PASS']:>2} PASS | {c['FAIL']:>2} FAIL | {c['ERROR']:>2} ERROR"
        )
    print(
        f"  TOTAL : {len(results):>2} total | {total_pass:>2} PASS | "
        f"{total_fail:>2} FAIL | {total_error:>2} ERROR | {total_ms / 1000:.1f}s"
    )

    if total_fail > 0 or total_error > 0:
        print("\n=== Failure / Error Breakdown ===")
        for r in results:
            if r["status"] != "PASS":
                first_line = (r["message"] or "").splitlines()[0] if r["message"] else ""
                print(f"  [{r['status']}] {r['id']} ({r['name']}): {first_line}")

    if args.json:
        out_path = Path(args.json)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "summary": {
                "total": len(results),
                "pass": total_pass,
                "fail": total_fail,
                "error": total_error,
                "elapsed_ms": total_ms,
                "per_tier": {str(k): v for k, v in sorted(tier_counts.items())},
            },
            "results": results,
        }
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nWrote JSON report to {out_path}")

    return 0 if (total_fail == 0 and total_error == 0) else 1


def build_arg_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="三磚益智 Opaque-Box Playwright E2E Runner")
    p.add_argument(
        "--tier",
        default="all",
        help="Tier(s) to run: 1, 2, 3, 4, 5, comma-separated (e.g. 1,2), or all (default: all)",
    )
    p.add_argument(
        "--target",
        default=None,
        help="URL (http://..., file://...) or local file/directory path (default: repo root index.html)",
    )
    p.add_argument(
        "--filter",
        default=None,
        help="Case-insensitive substring filter on test ID, function name, title, or module",
    )
    p.add_argument(
        "--list",
        action="store_true",
        help="List matching tests and exit 0",
    )
    p.add_argument(
        "--json",
        default=None,
        help="Write machine-readable JSON results report to this path",
    )
    p.add_argument(
        "--timeout",
        type=float,
        default=15.0,
        help="Default Playwright action timeout in seconds (values >300 treated as ms; default: 15)",
    )
    p.add_argument(
        "--fail-fast",
        action="store_true",
        help="Stop immediately on first FAIL or ERROR",
    )
    p.add_argument(
        "--headed",
        action="store_true",
        help="Run Chromium in headed (visible) mode",
    )
    return p


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)
    return run_suite(args)


if __name__ == "__main__":
    raise SystemExit(main())
