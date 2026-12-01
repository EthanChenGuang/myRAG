---
quick_id: 261128-uxy
type: quick
mode: quick
branch: quick/nightly-absolute-report-mode
base: main c5308abc + merge of debug/release-gate-absolute-fail (939d130e)
---

# Quick 261128-uxy: release gate nightly_absolute in report mode

Owner decision (2026-11-28 ~22:20Z): run the release gate's `nightly_absolute` sub-gate in report mode until the live
ceilings are ratified (Phase 5.3 measurement record: nightly-live report-only). Evidence:
`.planning/debug/release-gate-absolute-fail.md`.

## Seam
`rag_eval.absolute_gate check --mode report` (existing). In report mode the gate still computes and writes every row and the
`failed` list; only its exit code is 0. `nightly_run._absolute_parts` reads the floor rows from that file, so judge_floors
stays enforced without a second switch. No new env var, no contract change, no change to quality-gates.json.

## Tasks
1. `eval/src/rag_eval/nightly_run.py`: `NIGHTLY_ABSOLUTE_MODE = "report"`; pass it as `--mode`; `run_nightly_tier(absolute_mode=...)`
   for tests. In report mode the nightly_absolute part is `passed` with reason `report_only` or `report_only__<codes>`;
   floors keep failing judge_floors; an absolute.json whose `mode` differs from the requested mode, a missing file or an
   unexpected exit stays `internal_error`; skipped (keys missing) stays skipped. `NightlyOutcome.report_only_checks`
   carries the codes. `release_gate._cmd_run` prints a `::warning::` per report-only part.
2. Tests: `eval/tests/test_nightly_run.py` (report-mode default, codes recorded, floors still fail, enforce path unchanged,
   mode mismatch), `eval/tests/test_release_gate.py` (report-only fail + others pass => passed; enforced part fail =>
   failed; report-only + skipped part => skipped).
3. Run `uv run --directory eval pytest tests/test_release_gate.py tests/test_nightly_run.py tests/test_gate.py tests/test_absolute_gate.py`.

## Not changed (D-37)
Ceilings, thresholds, metrics, golden sets, refusal detection, run config, workflow timeout.
