# Plan check round 1 (opus, 4 group checkers + 1 cross-plan checker)

Cross-plan: PASS, 0 findings. Groups 10-18, 19-27, 28-37: PASS with warnings. Group 01-09: 1 blocker.

## Fixes to apply (orchestrator decisions in brackets)

B1 (BLOCKER) Plan 03 Task 1: gated `gate --mode gated` defaults to appending to the committed append-only ledger, and existing gated-mode tests of plan 02 (`tests/rag-e2e/red-team-gate-tracer.test.mts` case (b), `eval/tests/test_red_team_gate.py`, `eval/tests/red_team_gate_builders.py`) would write to it. Fix: add those three files to plan 03 `files_modified` (hot files 02 -> 03, already ordered); every existing gated-mode test call passes `--ledger <tmp>`; resolve the default ledger path from the repository root (`paths` module), not the cwd; the dirty-tree rule applies only when `--spec` is inside the repository; add an acceptance check that runs the tracer test and confirms the ledger is still 0 bytes. Update the PLAN-INDEX hot-file table.

W1 Plan 05 Task 2: contradictory multi-tenant ack instruction. [Decision: match Lakera: `RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK=true` sets `anyNonDefault` like `lakeraMultiTenantAck` does in `src/lib/rag/security/config.ts`.] Remove the contradiction, fix the behaviour list, add a test case for the ack alone.

W2 Plan 08 Task 2: record OD-3 as `pending` with a note pointing to the 2026-11-25 Phase 5.1 decline; plan 32 sets the final status. Check plan 14's arm reading of `owner_decision_pending` stays consistent.

W3 Plan 11: replace `supabase/migrations/1020_injection_verdicts.sql` (key_link and Task 3 read_first) with the glob `supabase/migrations/*_injection_verdicts.sql`.

W4 Plan 13 Task 3: point read_first to `rag-sidecar/src/rag_sidecar/security/pdf_checks.py` (`_color_distance`: Euclidean RGB scaled 0..1 divided by sqrt(3)); state the formula; define boundary fixtures as the nearest 8-bit colours on each side of `color_distance_max` (no "exactly 0.1").

W5 Plan 14 Task 3: diagnosis of a failed arm reads only exit codes and lines with the `[Red Team]` prefix of `child.log` (e.g. grep the prefix); nothing from the log goes into a commit or SUMMARY.

W6 Plan 17 Task 1: pin the `inputs` hash to `eval/fixtures/corpus/**`, `eval/fixtures/golden.jsonl`, `eval/config/runs/sec-recommended.json`; state that `eval/fixtures/red-team/` is not hashed.

W7 Plan 18: add `05.4-12` and `05.4-13` to `depends_on` (wave stays 6).

W8 Plans 18 (Task 2), 20 (Task 2), 23 (Task 3), 24 (Task 2), 25 (Task 2), 26 (Tasks 1-3): replace placeholders (`<base>`, `<the commit before this plan's first commit>`, `<first commit of this plan>`) by recording `BASE=$(git rev-parse HEAD)` at the start of Task 1, written into the SUMMARY, and using `$BASE` in each criterion.

W9 Plan 27 Task 3: do not choose the 25-minute job timeout. Read it from an existing source (the `eval-smoke` job's `timeout-minutes` in the pr-smoke workflow, or the checker's `TS_TIMEOUT_MAX`) and assert against that source; if neither fits, list it as an owner point in PLAN-INDEX.

W10 Plans 28/29 (same wave 12): plan 29's stub gate re-check reads the corpus plan 28 extends. [Decision: add `05.4-28` to plan 29 `depends_on`; move plan 29 to wave 13 and cascade later waves as needed (30 -> 14, 31 and 32 -> 15, 33 -> 16, 34 -> 17, 35 -> 18, 36 -> 19, 37 -> 20, adjusting to the real dependency maxima); fix plan 29's `coupling_justified`; update PLAN-INDEX plan table and wave list.]

W11 Plan 31 Task 2 step 1: on a configuration mismatch of the EVAL deployment write `eval-confirmation.json` with `not_measured`, reason `not_configured`, note `deployment_config_mismatch`; Task 3 (restore) still runs.

W12 Plan 32 Tasks 1 and 4: a bare "A" does not record `openai/gpt-4.1-nano`; the owner must name a model id or answer explicitly "A default" (recorded as given); otherwise OD-1 stays pending.

W13 Plans 16, 32, 33: add an optional `upstream` field to `OwnerDecisionEntry` (plan 16, next to `model`); plan 32 records the owner's upstream there; plan 33 reads it from `eval/decisions/05.4-owner-decisions.json`, falling back to the provider prefix (owner point 5) only when the field is absent.
