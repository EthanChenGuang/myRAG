---
status: resolved
trigger: "Plan 10-05 (legal ingest, rank 1): the unified-ingest advance callback leaving stage `images` (into embed and write) answers HTTP 500 IngestWriterError on every attempt for 21 of 699 documents; rag_retry_ingestion_job re-queues them but parse-external answers 409 because the document version stays `failed`."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms

- expected: a queued job that resumes at cursor `images` embeds, writes and publishes; a retried job resumes its version.
- actual: 21 jobs (5 with written chunks, 16 without) got HTTP 500 `callback_failed` on all 4 attempts and dead-lettered as `callback_transient`; the application log line carries only `error: 'IngestWriterError'`. After `rag_retry_ingestion_job`, all 21 failed again within 7 minutes (146 parse-external 409 refusals, document rows `failed`).
- error: `[RAG Ingest] callback failed { action: 'advance', error: 'IngestWriterError' }`, 12 to 16 s after the call started.
- timeline: rank-1 batch of plan 10-05, 2026-12-04 ~18:00–18:58Z (checkpoint `10-05-CHECKPOINT.md`, branch exec/10-05 @ b13d25e4a).
- repro: tests/rag-db/ingest-retry-resume.test.mts (both modes) and tests/rag/ingest/advance-writer-error.test.ts fail on main and pass with this fix.

## Current Focus
- hypothesis: resolved.
- next_action: owner applies migration 1028 (`legal-ingest-advance-500/live-fix.sql`) after the merge train, then the decision-46 re-queue.

## Evidence

- timestamp: 2026-12-04 — `mapError` (`src/lib/rag/ingest/callbacks/common.ts`) had no `IngestWriterError` branch at all (only `IngestLedgerError` and `ParseCacheError`), so every writer error fell to the generic branch that logs the class name only. Not an `instanceof` failure under `next dev`.
- timestamp: 2026-12-04 — a call that starts at cursor `images` goes through `rehydrateFromStore` (`src/lib/rag/ingest/runner.ts`), which re-runs the chunk, enrich and extract stages directly, outside the runner's try/catch. Their writer calls are all `rag_set_document_fields` (enrich: language and doc type; extract: doc_date, scope suggestions; chunk with RAG_SECTION_RULES=on: section-rule metadata). An error there leaves the version `processing` and escapes to `mapError` as a 500, which matches "500 on every attempt, version still resumable until the dead letter". The other writer RPCs a slice makes (embed and write) run inside the runner's try and would have failed the job as `embed_failed` and logged `[Ingest] stage failed` with the rpc.
- timestamp: 2026-12-04 — legal project, read only: `authenticator` has `statement_timeout=8s` and `lock_timeout=8s`; `service_role` has no override. `pg_stat_statements`: `rag_set_document_fields` 4,820 completed calls, mean 102 ms, max 7,950 ms (completed calls only; cancelled ones are not recorded), next to `rag_write_chunks` max 6,434 ms.
- timestamp: 2026-12-04 — `rag_set_document_fields` (0801 body, identical live) mirrors doc_type, doc_date, language, parser_used and status onto every chunk of the version whenever any of those keys is sent, even when the values are unchanged. Each row update re-indexes the HNSW and lexical indexes and fires the chunk row triggers. A resumed slice sends the same fields again, so it rewrites every chunk already written.
- timestamp: 2026-12-04 — the 4 largest failed versions hold 1,440 to 1,837 written chunks (embedProgress 1,440/3,247 to 1,837/2,376, 47 to 70 batches over many slices); the largest ready document has 1,744 chunks in total. The failure point therefore tracks the number of chunks already written when the slice resumes, not the file size: once a resumed slice has to rewrite ~1,400+ chunks, the mirror statement runs past 8 s (57014), and so does every later attempt.
- timestamp: 2026-12-04 — `rag_set_document_fields` takes `SELECT … FOR UPDATE` on the document row, and the writer only re-sends `rag_write_chunks`/`rag_write_profile_chunks` on transient codes; `55P03` (lock_not_available) was not a transient code either.
- timestamp: 2026-12-04 — defect 2: `rag_retry_ingestion_job` (0422 body, identical live) resets only the ledger row. The version stays `failed` (status, processing_status, chunk status `failed` from `rag_mark_document_failed`), and `buildQueuedContext` refuses any version not in `processing` with `document_not_processing`, which parse-external and advance answer with 409.
- timestamp: 2026-12-04 — reproduction: with 1028 reduced to a placeholder, the new DB test fails in both modes on "same fields rewrite no chunk" (every chunk gets a new xmin) and on both retry cases (version stays `failed`); the unit test fails 6 of 7 (no rpc/code logged; setFields not re-sent after 57014/55P03).

## Eliminated

- hypothesis: an `instanceof` failure under `next dev` hides the IngestWriterError branch. Eliminated: there was no IngestWriterError branch; the logged class name proves the error was an IngestWriterError.
- hypothesis: file size. Eliminated by the checkpoint data (failed and ready byte ranges overlap) and by the chunk counts above.
- hypothesis: a validation refusal of `rag_set_document_fields` (invalid_field, tenant_mismatch, …). Eliminated for the 16 resumable rows: the same fields from the same job succeeded in the first slice; a validation refusal is deterministic on the first call.

## Resolution

- root_cause:
  1. A resumed advance slice (cursor `images`) re-runs chunk, enrich and extract outside the runner's error handling, and their `rag_set_document_fields` calls rewrite every chunk already written, because the SQL mirror updates the chunk rows without checking whether they changed. For versions with ~1,400+ written chunks that statement exceeds the API role's 8 s statement timeout on every attempt. The writer did not re-send the setter on a timeout, and the callback logged the error without its rpc or code. For the 16 versions without written chunks the same call on the same path failed within the same 8 s bound (statement or lock timeout on the document row). Their exact SQLSTATE was never logged, and the fix covers both codes; the new log line will name it if it recurs.
  2. `rag_retry_ingestion_job` re-queued the ledger row but left the document version `failed`, so the re-run was refused at parse-external and advance (409 `document_not_processing`).
- fix:
  - `supabase/migrations/1028_ingest_retry_resume.sql` (common, service role only, not folded): `rag_set_document_fields` mirrors onto only the chunks whose values differ (same outcome, no rewrite of equal rows). `rag_retry_ingestion_job` puts a failed, non-current version of the job's own tenant back into `processing` (document and chunks), with processing_status mirrored from the ledger status and the recorded failure reason dropped. The stage cursor is kept, so the job resumes where it stopped. Re-run 1028 after re-running 0422, 0425, 0801 or a setup file.
  - `src/lib/rag/ingest/callbacks/common.ts`: `mapError` logs `rpc`, `code` and the known reason word for an IngestWriterError (also a same-named copy from another module instance); the response stays 500 `callback_failed`, so the sidecar contract is unchanged.
  - `src/lib/rag/ingest/writer.ts`: `55P03` is a transient code, and `rag_set_document_fields` (idempotent: the same fields give the same row) is re-sent on transient codes like the chunk writers.
- verification: `npx tsc --noEmit` 0 errors; `npm run typecheck:new` clean; vitest on tests/rag/ingest plus every importer of the writer or callbacks module: 108 files, 1,919 passed, 1 skipped; DB tests (node --test, both modes where the file has both): ingest-retry-resume 16/16, ingestion-dead-letter, ingestion-ledger-transitions, phase32-columns-checks (re-run list extended with 1028, as for earlier trains), and the other DB tests that touch these two functions (see report).
- files_changed: supabase/migrations/1028_ingest_retry_resume.sql, src/lib/rag/ingest/callbacks/common.ts, src/lib/rag/ingest/writer.ts, tests/rag-db/ingest-retry-resume.test.mts, tests/rag/ingest/advance-writer-error.test.ts, tests/rag-db/phase32-columns-checks.test.mts.
- owner desk: `.planning/debug/legal-ingest-advance-500/live-fix.sql` (apply 1028 on the legal project, read-only checks). Not run here. Re-queue, backfill resume and the remaining ranks stay with the owner (decision 46).
- follow-ups (not fixed here): `rag_mark_document_failed` also updates every chunk unconditionally (it is called best-effort, so a timeout there is swallowed). Writer errors raised during `rehydrateFromStore` still answer 500 instead of failing or yielding the slice, which is a design choice for the ledger owner: the worker counts them as transient attempts.
