# Phase 11 (Finance): terminology build (plan 11-15)

Record of plan 11-15 (rules G8-1 to G8-9, G5-2, G5-13, V-1 to V-16). Counts, hashes, decisions, prices and readings only: no source, term, definition, draft, verdict or question text. Sources, anchors, drafts, verdicts and build files stay under `eval/golden/private/finance/terminology/` (git-ignored) and in the private bucket under `terminology/11-15/`. Branch `exec/11-15`, started from `main` at d18eb8fd, which already carries `exec/11-25` (fe7d3464), `exec/11-24` and `exec/11-10` (the helper commands of group G8).

gate commit: a2252a33cbf314c5fdaa9a88a89560df6cfe8582
registered before run

## Decisions (rule V-12)

No answer to decisions 23 to 26 had been relayed by the orchestrator when this run started (2026-12-12T15:13Z). The session does not choose; each open decision is its wait.

waiting for the owner: decision 23
waiting for the owner: decision 24
waiting for the owner: decision 25
waiting for the owner: decision 26

## Not done in this run

Task 1 step 2 ends the run on an open decision. Steps 1 (corpus restore and `md-tables`), 3 to 11 did not run: no call to the bucket, the Management API or the deployment; no source file opened; no script pushed; no price read; no request file. `sources recorded` is not written. The estimate of step OS-15-1 is the plan's planning upper bound until the request files exist: $18.40 with reader `claude-opus-5-5` (cap `terminology-build` $20.00), $30.80 with reader `claude-fable-5-2` (cap `terminology-build-fable` $35.00); not yet recomputed from request files.
