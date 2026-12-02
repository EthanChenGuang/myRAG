---
status: resolved
trigger: "08.1-06 medical bulk import: large documents fail at the unified ingest chunk WRITE stage (IngestWriterError after ~10 s twice, PGRST002 during ~2-minute writes; batch classes lease_expired, callback_transient, profile_write_failed)"
created: 2026-12-02
updated: 2026-12-02
branch: debug/ingest-large-doc-write
---

# Debug: large documents fail at the chunk write

## Symptoms
- Expected: a large document finishes embed/write and publishes like small and medium ones (191 of 228 ready).
- Actual: large documents fail after up to 4 attempts: `profile_write_failed`, `lease_expired`, `callback_transient`.
- Errors: `IngestWriterError` after ~10 s (twice in a row); PostgREST `PGRST002` (schema cache unreachable) during ~2-minute writes.
- Repro (offline): embed stage under `RAG_PIPELINE=v2` with a ~400-child chunking profile and a fake RPC that cancels any call above a statement-size limit with 57014.

## Evidence
- Legacy chunks (`rag_write_chunks`) were already written in ~1 MB byte-bounded batches, resumable through `state.embedProgress`.
- The chunking-profile dual write (`dualWriteProfiles`, `src/lib/rag/ingest/stages/embed-write.ts`) ran after the last legacy batch and sent EVERY parent, child and vector of a profile in ONE `rag_write_profile_chunks` call (`p_final: true`, `p_total: children.length`). At 1536 dims (~30 KB JSON per vector) a 400-child profile is ~12 MB in one statement.
- `rag_write_profile_chunks` (newest body 0801) has no `SET statement_timeout`; on Supabase the service role runs under the authenticator's 8 s statement timeout, so the huge call is cancelled with 57014 → the ~10 s `IngestWriterError` → `profile_write_failed`.
- The profile phase had no deadline check and no resume point: it embedded every child of every profile (groups of 100) and wrote them inside the final slice, overrunning `ADVANCE_SLICE_MS` (40 s) and the advance route's `maxDuration` (60 s) → `callback_transient` / `lease_expired`; each retry redid all embeddings and the same oversized write.
- Long-running multi-MB transactions from parallel Ray workers hold the pool, so PostgREST cannot refresh its schema cache → `PGRST002`.
- The writer never retried transient PostgREST/database codes.
- `rag:rechunk` (`rechunk/run.ts`) used the same one-call `writeProfileChunks` helper.

## Root cause
The chunking-profile dual write sent a whole profile in one RPC/transaction and ran without a deadline or resume point, so long documents exceeded the statement timeout and the slice/route budgets; transient database errors were not retried.

## Resolution
- `planProfileWrites` (`profile-chunks.ts`): splits a profile into ~1 MB calls (vectors counted). Parents go first (parent-only calls when they do not fit beside the first children), children contiguous, only the last call `p_final` with `p_total` = whole child count. A profile that fits is still exactly one call (byte-identical for small documents). Uses the existing SQL contract for split writes; no migration.
- Embed stage: embeds and writes each planned call in turn, checks the time left before every call after the first, and on deadline yields with `embedProgress.profiles = { done, current: { id, callsDone } }`; a resumed slice skips the legacy batches and the finished calls (deterministic plan). The version stays unpublished until the final call. Same for the deferred (Batch API) embed stage.
- `rag:rechunk` gets the bounded split through `writeProfileChunks`.
- Writer: `rag_write_chunks` and `rag_write_profile_chunks` (idempotent: deterministic row ids) retry `PGRST000-003`, `57014`, `40001`, `40P01`, `08000/08003/08006`, `53300` and code-less transport failures up to 3 times (0.5 s, 1.5 s, 3 s backoff, abort-aware).
- `ingestStateFromRecord` validates the new progress field.

## Verification
- New `tests/rag/ingest/profile-write-batches.test.ts` (9): plan shape; size-limited fake DB (fails with `profile_write_failed` when the split is disabled, passes with it); PGRST002 retried; deadline yield + resume continues without rewriting earlier calls or legacy chunks; writer retry/no-retry codes.
- New PGlite case in `tests/rag-db/profile-chunk-writer.test.mts` (both modes): split calls (with a retried call) leave exactly the rows of one call; a smaller split rewrite removes the tail.
- `vitest tests/rag/ingest` 1609 passed; rag-db `profile-chunk-writer`, `rechunk`, `ingest-dual-write`, `phase32-columns-checks`, `defaults-equal-phase3` pass; `tsc` clean (pre-existing TS5101 only); `check-rag-boundary` ok.

## Files changed
- src/lib/rag/ingest/profile-chunks.ts
- src/lib/rag/ingest/stages/embed-write.ts
- src/lib/rag/ingest/writer.ts
- src/lib/rag/ingest/types.ts
- src/lib/rag/ingest/status.ts
- tests/rag/ingest/profile-write-batches.test.ts
- tests/rag-db/profile-chunk-writer.test.mts
