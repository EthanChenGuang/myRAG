# Phase 10, revision 3: progress ledger

Planner run of 2026-11-29 on branch `plan/legal-phase10-v2`, starting from HEAD `495a5a30` (revision 2). One row per issue of `10-PLAN-CHECK-V2-ITER3-ISSUES.md`. Status words: `fixed`, `checker claim wrong: evidence`, `pending` (not reached yet). This file is updated as the work goes; a row that still reads `pending` was not reached.

## In progress

- Check helper (`checks/phase10_checks.py`): extended first, because most issues are closed by a check that can fail. New commands: `preflight`, `term-review`, `tiers`, `exp1-subset`, `miss-causes`, `attributes`, `chunking-status`, `profile-served`, `prompt-subset`, `review-route`. Changed: `pushed` (reads a starting commit from a run-head file, a preflight output or a `run.json`), `spend` (prices from the committed price file at the run's starting commit; usage kinds `response` and `provider_report`; vendor row must be allowed; application runs recomputed from traces), `owner-started` (`--preflight-dir`), `golden-review` and `golden-freeze` (`--draft`; reviewed types), `terms` (`--review-record`), `real-freeze` (the route check item), `scorecard-runs` (not-run arms), `verdict` (manifest; public kind runs as plan 10-21 committed them).
- Generic sweep applied to the 14 plans with owner-started steps (10-03, 10-04, 10-05, 10-06, 10-07, 10-11, 10-12, 10-14, 10-15, 10-16, 10-17, 10-18, 10-19, 10-21): preflight as the owner's first command of each step, `owner-started --preflight-dir` in each verify, a price file per paying plan in `files_modified`, and the "Revision 3" paragraph of each objective.

Rows per issue follow below once each slice is done.
