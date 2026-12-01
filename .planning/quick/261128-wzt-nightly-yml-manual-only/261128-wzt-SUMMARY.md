---
quick_id: 261128-wzt
status: complete
branch: quick/nightly-manual-only
code_commit: 3222bb08
---
# Quick 261128-wzt: nightly.yml manual-only

## What changed
- `.github/workflows/nightly.yml`: both crons (`0 3 * * *`, `23 4 * * 1`) removed. `workflow_dispatch` now has a `tier` choice input (`all` default, `daily`, `weekly`). The nine `github.event.schedule != '23 4 * * 1'` conditions became `inputs.tier != 'weekly'`; `weekly-sample` became `inputs.tier != 'daily'`, `weekly-report` `always() && inputs.tier != 'daily'`. No step, threshold, judge or golden set changed.
- `scripts/ci/check-workflows.py`: `check_nightly_triggers` now requires `workflow_dispatch`, forbids `schedule` (plus `pull_request`, `push` as before), requires the `tier` input (choice, options `[all, daily, weekly]`, default `all`) and fails any job whose `if` has no tier condition or still reads `github.event.schedule`. The daily-only, weekly-report and weekly-sample checks read `DAILY_IF` / `WEEKLY_IF` instead of the cron. `WEEKLY_CRON` removed.
- `scripts/tests/test_check_workflows.py`: fixtures moved to the tier input; the "weekly cron must be scheduled" test became "weekly report must not run on the daily tier"; new `NightlyManualOnlyTests` (5 tests: repo file valid, schedule rejected, dispatch required, tier input required, job without tier condition rejected).
- Docs, one line each: AGENTS.md §6 Phase 5.3 CI line; README_RAG_PIPELINE.md Evaluation workflow (`gh workflow run nightly.yml -f tier=daily|weekly|all`).

## Jobs per tier
| tier | jobs |
|---|---|
| `daily` | judge, injection-sec, answer-rules, calc-live, online-judge, tenant-nightly, monitor, real-docling, bge-m3-identity |
| `weekly` | weekly-sample, weekly-report |
| `all` (default) | all eleven (same as a manual run before this change) |

## Freshness that now depends on someone running it
No other workflow, script or config reads nightly's output automatically (no `workflow_run` or `download-artifact` consumer; judge `max_age_days` in `eval/config/quality-gates.json` is judge-calibration's, not nightly's). What goes stale without manual runs:
- Live eval artifacts `eval-nightly`, `eval-nightly-sec`, `eval-nightly-p52`, `eval-nightly-calc`, `real-docling-report`, `bge-m3-identity-report` (measured-only trend evidence).
- online-judge Langfuse scores and their mirror, which the weekly report trend reads.
- tenant-nightly drain of `rag_eval_run_requests` (config gate backfill/re-embed requests wait until a run).
- monitor daily aggregation and alert rules in `rag_monitor_alerts` (only where the Supabase secrets are set).
- weekly: representative sample and cluster refit (drift reads them), `rag_eval.drift`, golden set `stale-scan` and `re-review` (the gate's stale-share check reads the manifest), and the weekly report. These need private eval data and skip on hosted runners anyway.

## Verification
- `python3 scripts/ci/check-workflows.py` → `check-workflows: OK`
- `python3 -m pytest -q scripts/tests/test_check_workflows.py` → 260 passed (main: 255; +5 new, one test replaced)
- nightly.yml parses as YAML.

## Not touched
`judge-calibration.yml` (separate decision), job logic, thresholds, judges, golden sets (D-37).

## Note
Executed inline by the quick orchestrator (no planner/executor subagents) given the size of the change.
