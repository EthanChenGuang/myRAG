---
status: resolved
trigger: "Medical re-import (quick 261202-rlr): catch-up batch 73c513af was left pending and empty (orphan). Find why the CLI leaves orphan batches and stop it; write the owner cleanup steps for the existing batch, no database writes."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms

- expected: a batch the CLI stops before it runs is either resumable or closed.
- actual: 73c513af-b2df-40bb-b825-fd57f8084d56 stays `pending` with two failed dry runs and nothing queued; the operator started a new batch (6f0a214c) for the same files. The older dry-run batch 9d3052e3 is pending the same way.
- error: none.
- timeline: 2026-12-02 (and every earlier report-only run).
- repro: any `rag:backfill` that stops before enqueue (no `--budget`, `--dry-run`, embedding floor, over budget, unknown projection).

## Current Focus
- hypothesis: resolved.
- next_action: none.

## Evidence

- timestamp: 2026-12-04 — `runBackfill` (`src/lib/rag/ingest/backfill/orchestrate.ts`): every stop before enqueue (`stop()` and the D-32 embedding-floor refusal) set the batch back to `pending`.
- timestamp: 2026-12-04 — `cli.ts` refuses `--budget`/`--concurrency` with `--resume` ("continues the batch with the budget and concurrency it was created with"), so a no-budget or over-budget batch can never get the budget it needs.
- timestamp: 2026-12-04 — `runSample` on resume reads the batch's existing dry runs, marks failed ones as already sampled, and draws the same selection (seed = batch id): no fresh file is sampled, so a batch whose sample failed refuses again on every `--resume`. A pending batch stopped by the gate is therefore a dead end, and the CLI never closed it.
- timestamp: 2026-12-04 — new test "a report-only run closes its batch" fails on the old code (`'pending'`, expected `'cancelled'`); the unknown-projection test also asserts the batch is closed and that `--resume` of it exits 1.

## Eliminated

- hypothesis: the batch was left by the interrupted runner or a crashed CLI. Eliminated: the CLI ran to its refusal (exit 3) and wrote `pending` itself.
- hypothesis: make a pending batch resumable by re-sampling failed dry runs. Rejected for this fix: resume still cannot change the budget, so report-only and over-budget batches would stay dead ends; closing every gate stop is the one rule that leaves no orphan.

## Resolution

- root_cause: the CLI parked every batch it stopped before enqueue as `pending`, although no later command can run such a batch (the budget is fixed at creation and resume reuses the failed sample). Each report-only or refused run left an orphan.
- fix: every stop before enqueue sets the batch to `cancelled` (an existing status of `ingestion_batches`), keeps the dry-run report on the row, releases staged originals as before, and prints "batch <id> is closed (cancelled) and keeps its report; it cannot be resumed". The report-only message now says to start a new batch with `--budget`. Interrupted runs (`sampling`, `running`) are unchanged and still resume.
- verification: `tests/rag-e2e/backfill-dry-run.test.mts` 26/26; backfill-cli (kill and resume) and backfill-batch-api node tests pass.
- files_changed: src/lib/rag/ingest/backfill/orchestrate.ts, tests/rag-e2e/backfill-dry-run.test.mts
- commits: c36c46ab (RED), f74537ec (fix)

## Owner actions (not executed: no database access in this session)

The existing batch was written by the old code. To close it on the medical project (service role, SQL editor or management API; a write):

1. Check it holds nothing open (expect only `failed` dry runs, no `queued`, `preflight`, `parsing`, `chunking` or `embedding` row, and no lease):
   `SELECT kind, status, count(*) FROM public.ingestion_jobs WHERE batch_id = '73c513af-b2df-40bb-b825-fd57f8084d56' GROUP BY 1, 2;`
   `SELECT status, spent_usd FROM public.ingestion_batches WHERE id = '73c513af-b2df-40bb-b825-fd57f8084d56';`
2. Close it, keeping its report and jobs as the record:
   `SELECT public.rag_update_ingestion_batch('73c513af-b2df-40bb-b825-fd57f8084d56'::uuid, 'cancelled', NULL, NULL);`
3. Optional, same steps for the older report-only batch 9d3052e3 (full id: `SELECT id FROM public.ingestion_batches WHERE id::text LIKE '9d3052e3%' AND status = 'pending';`).
Nothing else needs a change: staged originals were released at the refusal, and the failed dry runs' reservations were released by the claim function when they were dead-lettered.
