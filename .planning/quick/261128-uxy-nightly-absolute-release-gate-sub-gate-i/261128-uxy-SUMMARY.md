---
quick_id: 261128-uxy
status: complete
branch: quick/nightly-absolute-report-mode
base: main c5308abc, merged debug/release-gate-absolute-fail (939d130e) with --no-ff
commits:
  - f22510a1 fix(quick-261128-uxy): release gate runs nightly_absolute in report mode
date: 2026-11-28
---

# Quick 261128-uxy: release gate nightly_absolute in report mode

Owner decision (2026-11-28 ~22:20Z): the release gate's `nightly_absolute` sub-gate runs in report mode until the live
ceilings are ratified, matching the Phase 5.3 measurement record (nightly-live report-only). Evidence:
`.planning/debug/release-gate-absolute-fail.md` (merged in).

## Seam (no new switch)
The existing `rag_eval.absolute_gate check --mode report`. In report mode the absolute gate still computes every row,
writes `absolute.json`/`absolute.md` with `mode: report` and the full `failed` list, and prints the failures; only its exit
code becomes 0. The judge floors are rows in the same file, and `nightly_run._absolute_parts` reads them from the rows, so
judge_floors stays enforced without a second mode. No change to `quality-gates.json`, `release-gate.json`, the release-gate
contract or the workflow.

## Changes
- `eval/src/rag_eval/release_gate.py`: `NIGHTLY_ABSOLUTE_MODE = "report"` (owner-decision comment); `run` passes it to the
  nightly runner and prints `::warning::nightly_absolute is report-only, not gating: <reason>`.
- `eval/src/rag_eval/nightly_run.py`: `run_nightly_tier(absolute_mode="enforce"|"report")`, default `enforce`, so the
  shared tenant nightly is unchanged; the value goes to `--mode` (was hard-coded `enforce`). In report mode:
  - `nightly_absolute` = `passed` with reason `report_only` (clean) or `report_only__<codes>`, e.g.
    `report_only__false_answer_rate_exceeded__false_refusal_rate_exceeded`; this reason is what release-gate.json records,
    and the `absolute` report hash stays in `report_hashes`.
  - `NightlyOutcome.report_only_checks` carries the codes; `failed_checks` holds only enforced failures.
  - `judge_floors` still fails on a floor row (`floor_not_met`) or a judge failure (`judge_failed`).
  - Still `failed/internal_error`: missing or unreadable absolute.json, an absolute.json whose `mode` differs from the
    requested mode, or a nonzero exit in report mode. Keys missing stays `skipped`.
- The overall verdict is unchanged: any `failed` part fails, any `skipped` part makes the result `skipped`, which
  `status_for` posts as `failure`.

## Tests (`uv run --directory eval pytest ...`)
| Suite | Result |
|---|---|
| tests/test_release_gate.py | 36 passed (5 new) |
| tests/test_nightly_run.py | 24 passed (9 new) |
| tests/test_gate.py | 76 passed |
| tests/test_absolute_gate.py | 48 passed |
| tests/test_absolute_gate_measurement.py | 10 passed |
| tests/test_tenant_nightly.py | 11 passed |

New cases: report-only nightly_absolute fail + other parts pass => `passed`, status `success`, warning printed;
report-only + judge_floors fail => `failed`; report-only + pr_smoke fail => `failed`; report-only + pr_smoke skipped =>
`skipped` (status `failure`); release gate passes `absolute_mode="report"`; nightly runner sends `--mode report`, records
codes, keeps floors and judge failure enforced, rejects a mode mismatch and a nonzero report-mode exit, keeps skipped,
refuses an unknown mode. Existing enforce-path tests are unchanged and still pass on the default.

Whole eval suite (for context): 2752 passed, 63 skipped, 5 failed, 15 errors. Errors are collection errors from the
missing optional `deepeval` dependency in this container; the 5 failures and 1 error (test_draft_cli, test_finetune_export, test_judge_config,
test_record_bge_m3 x2, test_golden_phase6) fail identically on origin/main c5308abc, so they were there before this change. `ruff check` and `ruff format` clean on the four touched files.

## Not changed (D-37)
Ceilings, thresholds, metrics, golden sets, the refusal-detection rule, run config, workflow timeout.
