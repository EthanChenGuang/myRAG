---
quick_id: 261129-h2b
status: complete
date: 2026-11-29
commit: 8d3e2559
---

# Quick 261129-h2b: judge-calibration workflow manual-only — summary

## Changes (commit 8d3e2559)
- `.github/workflows/judge-calibration.yml`: removed `schedule` (cron `41 5 1 * *`); `workflow_dispatch` kept (it had no inputs). Job logic unchanged.
- `scripts/ci/check-workflows.py` `check_judge_calibration`: no longer requires a monthly schedule; any trigger other than `workflow_dispatch` is an error ("only the manual workflow_dispatch trigger is allowed (each run spends judge calls)"), the same rule as rag-release-gate (#156).
- `scripts/tests/test_check_workflows.py`: fixture is `workflow_dispatch` only; `test_a_missing_schedule_is_reported` replaced by `test_automatic_triggers_are_reported` (schedule, push, pull_request, pull_request_target, workflow_run each reported).
- `README_RAG_PIPELINE.md`: one line after the nightly line on starting judge calibration by hand. The schedule was not documented anywhere before (AGENTS.md, README_RAG_PIPELINE.md, docs/ checked); the line was added next to the nightly note.

## Verification
- `python3 scripts/ci/check-workflows.py` → `check-workflows: OK`
- `python3 -m unittest scripts/tests/test_check_workflows.py` → 260 tests OK (JudgeCalibrationWorkflowTest: 13 OK)
- No paid call made, no workflow dispatched.

## Calibration-freshness effects (nothing changed)
- `eval/config/quality-gates.json` `judge.max_age_days: 35`. A cell older than that is read as uncalibrated by `rag_eval.judge_calibration.effective_status`, `rag_eval.absolute_gate._calibration_reason` (`calibration_expired`) and `rag_eval.judge.run` (`OUT_OF_DATE`/`expired`), counted in `rag_eval.gates_report`.
- Effect: without a hand-started run at least every 35 days, the judge floors are report-only, not gating; the release gate's `judge_floors` part (`eval/config/release-gate.json`) then sees report-only floors.
- Today `eval/config/judge-calibration.json` holds 0 cells, so every floor is already uncalibrated/report-only: removing the schedule changes no current gate result.
