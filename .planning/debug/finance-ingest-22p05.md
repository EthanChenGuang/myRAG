---
status: resolved
trigger: finance 11-05 baseline backfill (exec/11-05 @ 9e731224), two jobs left failed after rag_retry_ingestion_job
created: 2026-12-05
branch: fix/finance-ingest-22p05 (base main @ cbe81ee7)
migration: none (no SQL changed; 1034 not claimed)
---

# Finance ingest: 22P05 at rag_write_chunks, 409 at parse-external after retry

## Symptoms

1. `md/zh/C-17/68c824927d067701.md` (document ea022b4d…, job 0d5b88d9…): `embed_failed`, `rag_write_chunks` refused with SQLSTATE 22P05.
2. `md/en/C-02/c659fa14ca74bee9.md` (document efc18765…, job 035222b5…): after `rag_retry_ingestion_job` the job ends `callback_transient`;
   its `parse-external` callback answers 409.

## Evidence (finance muqcvcufvtfwhmrhqdjc, read-only Management API and storage reads; counts only, no text)

- 1: the stored original and `parse.md` of ea022b4d… (32,222 bytes, valid UTF-8) hold one run of 1,719 U+0000 characters on one
  line, outside any table; no other C0 control, no U+FFFD. PostgreSQL text and jsonb cannot hold U+0000: the JSON argument of
  `rag_write_chunks` fails with 22P05 (untranslatable character), so the whole version stops. The class is not finance-specific:
  any parser output with U+0000 fails the same way at every writer that carries text.
- 2: the document efc18765… is `status = ready`, `is_current = true`, 1,509 chunks all `ready` with embeddings; the job is
  `failed / callback_transient` at `stage = write`, `stage_state.lastCompleted = write`, no `parse_cache_id` in `stage_state`.
  So a slice published the version, then the terminal advance was lost (the app was down during resume 1; 21 jobs got
  `callback_transient`). `rag_retry_ingestion_job` (1030 body) re-queues the job and, by design, leaves a ready version ready.
  The worker (`process_job`) restarts a queued job at parse (no saved parse cache id), the parse-external callback's
  `buildQueuedContext` refuses `document_not_processing` (409, not `writer_refused`), the sidecar maps it to
  `AppTransientError` and fails the job `callback_transient`. Not a writer refusal and not a SQL defect: the advance callback
  already closes such a job from its version (`settleFromVersion`, quick fix recorded in legal-chunk-explosion.md, B117), but
  parse-external did not.

## Root cause

1. Parser output entered the pipeline unsanitised: `applyParseResult` kept U+0000 in `parseText` and the parser chunks, and the
   resumed-run rehydration read `parse.md` / `chunks.json` as stored; no writer guarded its content arguments.
2. Parse-external had no settle path: a job re-run from parse (retried, or reclaimed after a lost terminal advance) whose version
   a previous slice had already published was refused into a transient failure instead of being closed from the version.

## Fix

- `src/lib/rag/ingest/nul-text.ts`: `stripNul`, `countNul`, `stripNulDeep` (strings and keys, identity when unchanged).
- `src/lib/rag/ingest/stages/parse.ts` `applyParseResult` (inline runs, queued post-parse, parse-cache reads and stored-parse
  reuse all pass through it): U+0000 removed from the markdown and the parser chunks; warning code `nul_removed`.
- `src/lib/rag/ingest/runner.ts` `rehydrateFromStore` / `loadParseChunks`: a `parse.md` or `chunks.json` stored before this fix
  (the failed finance version has one) is cleaned when a resumed run reads it.
- `src/lib/rag/ingest/writer.ts`: defence in depth on the content arguments of `rag_write_chunks`, `rag_write_profile_chunks`,
  `rag_set_document_fields`, `rag_write_table_rows`, `rag_write_chunk_identifiers` (ids and the tenant key are not touched).
- `src/lib/rag/ingest/callbacks/advance.ts`: `settleParseFromVersion` exports the existing `settleFromVersion` rule (ready,
  quarantined, pending_review close the job with that status, needs_review reason kept; failed, deleted or missing keep the 409).
- `src/lib/rag/ingest/callbacks/parse-external.ts`: chain/native and premium modes call it on `document_not_processing`; a
  settled job answers 409 `job_settled` and logs `[RAG Ingest] parse settled a job from its published version` (mode only).
  Sidecar unchanged: a non-`writer_refused` 409 is transient, its `_fail` then meets the released lease (`lease_lost`) and the
  worker ends silently with the job closed `ready`.

## Other writers sharing the gap (checked)

- Unified pipeline: every text-carrying writer derives from `parseText` / parser chunks, now clean at entry; the five chunk and
  field writers above are also guarded. Captions and translations come from model output, not parser bytes (not changed).
- Legacy writers (`RAG_INGEST_PIPELINE=legacy`: `src/lib/supabase.ts` chunk insert, `src/app/api/process-document/route.ts`,
  `src/app/api/ai-to-rag/route.ts`) have the same gap and are not changed here (finance runs unified); follow-up item.

## Verification

- Tests that fail on main and pass here (6): `tests/rag/ingest/writer-nul-guard.test.ts` (2, a fake client that answers 22P05 like
  PostgreSQL), `tests/rag/ingest/parse-nul-text.test.ts` (1 of 2), `tests/rag/ingest/parse-external-settle-from-version.test.ts`
  (3 of 4; the failed/deleted/missing regression passes on both). `tests/rag/ingest/nul-text.test.ts` covers the helper.
- Gates: `npx next typegen && npx tsc --noEmit -p tsconfig.json` 0 errors; `npm run typecheck:new` clean; `vitest run
  tests/rag/ingest tests/rag/eval-contracts` 102 files, 1747 passed, 1 skipped; `node scripts/check-config.mjs` and every `scripts/ci/check-*.mjs` exit 0.
- DB tests: none; no SQL function changed (no migration, nothing to apply on the owner desk).

## Owner desk (live)

No SQL. After this lands and the app is deployed to the finance stack: retry the two jobs with `rag_retry_ingestion_job`
(service role, operator actor). Expected: job 035222b5… closes `ready` at its first parse callback with no re-parse; job
0d5b88d9… re-parses (its version is `failed`, so retry resumes it), writes its chunks without the 1,719 U+0000 characters and
publishes. Read-only check: `select status, error_class from ingestion_jobs where id in ('0d5b88d9-f4ea-40d9-bfc7-903430f1979f',
'035222b5-1e2f-43f1-ba92-56c8b37f1c1d')` → both `ready`, `error_class` null.
