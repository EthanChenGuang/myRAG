---
status: resolved
trigger: "Unified ingest, `npm run rag:backfill -- --budget 0.10`, Ray runner plus a local app, medical library on a Micro database: a retried embed slice pays the embeddings again, the batch ends at actual 0.256000 USD (projected 0.058577 USD) without stopping at the budget, and retries end in writer_reason=document_not_writable and \"could not mark the version failed: TimeoutError\"."
created: 2026-12-01
updated: 2026-12-01
---

## Symptoms
- expected: a slice retried after a slow chunk write reuses the embeddings it already paid for and finishes; `--budget 0.10` stops the batch once its spend reaches 0.10 USD.
- actual: the embed slice's `rag_write_chunks` outlasted the sidecar's 55 s read timeout (`ResponseAborted` in the app); the worker retried the slice, which embedded every batch again; the retry then failed with `document_not_writable`; the batch ran to the end and reported actual 0.256000 USD against a 0.10 USD budget.
- error: `[Ingest] stage failed … writer_reason=document_not_writable`; `[Ingest] could not mark the version failed { error: 'TimeoutError' }`.
- timeline: 2026-12-01, after `fix/advance-callback-read-timeout` set the 55 s read timeout.
- repro: fixtures below (no real project): a write that fails or is aborted after its batch was embedded; a running batch whose recorded job costs exceed its budget.

## Current Focus
- hypothesis: confirmed (see Resolution).
- next_action: none.

## Evidence
- `rag-sidecar/src/rag_sidecar/ingest/app_client.py` (base): `_call_with_retries` re-sends the same advance request after an `httpx.TimeoutException`; `_SLICE_READ_TIMEOUT = 55.0` is a constant.
- `src/lib/rag/ingest/stages/embed-write.ts` `runEmbed` (base): per batch it embeds, then calls `writeChunks`. Embed progress (`state.embedProgress`) is saved only when the stage yields on the deadline, so a batch whose write failed or was aborted is re-embedded from batch 0 on the retry. Nothing stores the vectors.
- `src/lib/rag/ingest/runner.ts` (base): any throw, an abort included, goes to `failRun` → `markFailed`. On an aborted signal it builds a fresh writer with `AbortSignal.timeout(5000)`; on the Micro database that call timed out (`TimeoutError` logged) while the statement still landed, so the version was `failed` when the retried slice wrote its chunks: `rag_write_chunks` refused it (`document_not_writable`).
- `src/app/api/internal/rag/ingest/jobs/[id]/advance/route.ts` passes `req.signal` to `handleAdvance`; the sidecar's read timeout aborts it mid-write (`ResponseAborted`).
- Budget: `rag_reserve_batch_budget` (0354) is the only check against `ingestion_batches.budget_usd`, and only `src/lib/rag/ingest/guard/cloud-budget.ts` calls it, for premium parse and VLM reservations. Every parse attempt adds its tier cost (`config/rag/parse-routing.json`, `usd_per_page`, also for local tiers) to `ingestion_jobs.est_cost_usd` (`rag_record_parse_attempt`, 0427); the end report's "actual" is their sum (`src/lib/rag/ingest/backfill/run.ts` `endReport`). Nothing compared that sum with the budget, and `rag_batch_has_room` (0425 body) checked only concurrency, so the claim functions kept dispatching, retries included.
- The monitor (`run.ts` `monitor`) waited until no job was open; it had no budget exit.

## Eliminated
- Parse cache misses on retry: the advance slice reads the cached parse result (`readParseResultForJob`); the repeated spend in the embed stage is the embedding call, not a re-parse.
- The 55 s value itself: it is below the 60 s route limit by design (`fix/advance-callback-read-timeout`); raising it only helps where the app's route limit allows, so it is now configurable, default unchanged.

## Resolution
- root_cause: (1) the embed stage kept no record of a batch it had embedded but not written, so a retried slice paid for every batch again; (2) an aborted slice marked its version failed, so the retry could not write; (3) the batch budget was enforced only on premium-parse reservations, never on the cost the jobs actually record, and nothing checked it before a job was dispatched.
- fix:
  - Migration `0428_batch_budget_hard_stop.sql`: `rag_batch_budget_state(uuid)` (actual = max(sum of job `est_cost_usd`, `spent_usd`)); `rag_batch_has_room` answers false for a **running** batch whose actual cost reached its budget, so neither claim function (worker or Ray) dispatches another job. Batches without a budget, and the sampling phase, are unchanged. Listed in 0410.
  - `rag:backfill`: the ingest monitor reads the budget state once nothing is leased and stops with `[Backfill] stopped: the batch's actual cost … reached the budget …`, the end report and exit 3 (`overBudget`); the batch stays running. Without 0428 it warns once and monitors as before.
  - `RAG_INGEST_EMBED_CHECKPOINT=false` (new, default off): on, a queued embed slice stores each batch's vectors as the version artifact `embed-<n>.json` before the chunk write and reuses them on the retry when the key (targets, models, dims, exact embedding texts) matches; they are removed once every chunk is written. An aborted queued slice no longer marks its version failed and ends `processing` (`aborted`), so the retry writes.
  - `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=55` (new, sidecar): the read timeout of advance, parse-external and translate; empty or invalid keeps 55 s with a warning.
- verification: see `ingest-retry-budget-SUMMARY.md` (tests that failed before the fix, gates run).
- files_changed: supabase/migrations/0428_batch_budget_hard_stop.sql, supabase/migrations/0410_security_definer_rpc_grants.sql, src/lib/rag/ingest/backfill/run.ts, src/lib/rag/ingest/backfill/orchestrate.ts, src/lib/rag/ingest/stages/embed-write.ts, src/lib/rag/ingest/runner.ts, src/lib/rag/ingest/config.ts, src/lib/rag/ingest/deps.ts, src/lib/env.ts, rag-sidecar/src/rag_sidecar/ingest/app_client.py, env sync files, tests.
