---
quick_id: 261205-lng
slug: legacy-nul-guard
date: 2026-12-05
branch: exec/quick-legacy-nul-guard
base: 496b390e
source: .planning/debug/finance-ingest-22p05.md (lines 31-32, deferred legacy writers)
---

# Quick 261205-lng: U+0000 guard for the legacy writers (22P05)

Goal: under `RAG_INGEST_PIPELINE=legacy` no document or chunk insert carries U+0000, so PostgreSQL never refuses it with 22P05.

1. RED: tests with a fake client that answers 22P05 on U+0000 (as `tests/rag/ingest/writer-nul-guard.test.ts`) for
   `storeDocument` in `src/lib/supabase.ts`; route tests in the existing harnesses for `process-document` (legacy) and `ai-to-rag`.
2. GREEN: route the writers' text and JSON metadata through `stripNul` / `countNul` / `stripNulDeep`
   (`src/lib/rag/ingest/nul-text.ts`, no new helper); `[Ingest] nul_removed` with counts only; rows without U+0000 unchanged.
3. Look for other legacy writers of `documents` / `document_chunks` text; cover them or list them under Deferred.
