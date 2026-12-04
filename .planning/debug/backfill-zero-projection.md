---
status: resolved
trigger: "Medical re-import (quick 261202-rlr): the backfill CLI refused a $0 projection (\"fits: no\" with 0 <= budget); $0 should count as within the budget."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms

- expected: a projection of $0 within a $1.00 budget runs.
- actual: catch-up batch 73c513af printed a $0 projection with `fits: no` and was refused with "the projection (0 USD …) exceeds the budget …; short by 0 USD", exit 3. No ingest job was enqueued.
- error: `[Backfill] refused: the projection … exceeds the budget of 1.00 USD; short by 0.000000 USD`.
- timeline: 2026-12-02, after both sample dry runs of 73c513af ended `lease_expired` (memory, see ray-mapworker-leak).
- repro: `rag:backfill --budget 1` with every sample job failed (test below).

## Current Focus
- hypothesis: resolved.
- next_action: none.

## Evidence

- timestamp: 2026-12-04 — `buildReport` (`src/lib/rag/ingest/backfill/report.ts`): `fits = budget !== null && projectionKnown && spent + total <= budget`, where `projectionKnown` needs at least one usable sample job when the inventory has files. With both sample jobs failed there is no usable job, every projected figure is 0 and `fits_budget` is false.
- timestamp: 2026-12-04 — a known projection of about $0 fits (probe: total 0.00002 USD fits budgets 1, 0.001 and 0.0001; nothing to ingest fits a budget of 0). The $0 in the log was not a $0 projection: it was an unknown one.
- timestamp: 2026-12-04 — `formatReport` printed the unknown projection as `total 0.000000 USD … fits: no`, and `runBackfill` sent it through the over-budget branch ("exceeds the budget … short by 0"), exit 3. The existing rule "no usable sample never fits" (D-33, asserted in `tests/rag-e2e/backfill-dry-run.test.mts`) is correct; the report and the refusal named the wrong cause.
- timestamp: 2026-12-04 — new tests fail on the old code: the CLI test "no usable sample: refused as an unknown projection" (exit 3, expected 1) and the report test "a known projection of (about) $0 fits any budget … an unknown one is printed as unknown" (no `projectionKnown`).

## Eliminated

- hypothesis: the budget comparison is off by rounding or compares strings. Eliminated: `numberOf` parses `budget_usd`/`spent_usd`, `usd()` rounds to 6 decimals, and `0 <= 1` holds; a known $0 projection fits.
- hypothesis: let an unknown projection run and rely on the dispatch budget guard (0428). Rejected: D-33 requires a usable sample before spending, and the guard only stops dispatch after money is spent.

## Resolution

- root_cause: an unknown projection (no usable sample job) was indistinguishable from a $0 one: the report printed $0 with `fits: no`, and the CLI refused it as over budget ("short by 0"), so it read as "$0 does not fit". A real $0 projection already fit.
- fix: `projectionKnown(report)` (report.ts) tells the two apart; the report line reads `fits: no (projection unknown: no usable sample job)`; `runBackfill` refuses an unknown projection with its own message ("no sample job finished usable (n sampled, m failed), so the projection is unknown; this is not a $0 projection …"), exit 1 (failed), before the budget checks. A known $0 projection, a $0 budget included, fits and runs (regression test).
- verification: `node --import tsx --test tests/rag-e2e/backfill-dry-run.test.mts` 26/26; backfill-batch-api, backfill-cli, backfill-ray-equality, defaults-equal-phase53 node tests pass; related vitest files 232/232; tsc and typecheck:new clean.
- files_changed: src/lib/rag/ingest/backfill/report.ts, src/lib/rag/ingest/backfill/orchestrate.ts, tests/rag-e2e/backfill-dry-run.test.mts
- commits: c36c46ab (RED), f74537ec (fix)
- behaviour change: exit code for "no usable sample" is 1 instead of 3; the CLI usage already lists 1 as failed.
