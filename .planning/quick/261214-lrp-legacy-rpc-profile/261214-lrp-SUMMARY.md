---
quick_id: 261214-lrp
slug: legacy-rpc-profile
status: complete
branch: exec/quick-legacy-rpc-profile
base: be955c5e3353cde7a8768cd6dcc98c6d560ca57c
migration: 1053
date: 2026-12-14
---

# Quick 261214-lrp: legacy dense RPCs under the dense profile scope (migration 1053)

Follow-up B of 261213-oy6, step 1. Nothing is dropped. Migration number 1053: 1052 is left to the parallel quick
`exec/quick-halfvec-isolation`, which had not pushed when this one started.

## Finding that shaped the design

The legacy dense RPCs return `status = 'ready'` rows only. The trigger `rag_chunks_profile_status` (supabase/migrations/0404_document_parents.sql:65,
body in 0425_search_path_empty.sql:806) runs `BEFORE INSERT OR UPDATE OF status, chunking_profile_id` and turns every `ready` row of a
non-legacy chunking profile into `variant`. So every row these RPCs can return has `chunking_profile_id = 'legacy'`: adding the literal
test `dc.chunking_profile_id = 'legacy'` changes no row set, and the planner can then read the 1051 legacy partial index
(`rag_dense_profile_index_name('legacy')`). No per-profile UNION was needed (a first draft with one; dropped). The new test asserts the
invariant, including that an UPDATE to `ready` is turned back into `variant`.

Second finding: the single-tenant `match_document_chunks` float4 query (1049_halfvec_legacy_rpcs.single-tenant.sql:107-118) orders by its
`similarity` alias (`1 - (embedding <=> q) DESC`), which no HNSW index can serve (EXPLAIN: Sort over a scan). It never reads
`idx_document_chunks_embedding` today; it is an exact scan of every ready row. With the switch on it becomes an ANN read of the legacy
partial index (iterative scan, ef_search = least(greatest(2 * match_count, 100), 1000)), so recall can change there; off stays exact.

## Inventory: readers of document_chunks.embedding through the full HNSW index

SQL (only `ORDER BY embedding <=> q LIMIT` queries on `document_chunks` can walk the index):

| Function | Where | Full index today | After 1053 with the switch on |
| --- | --- | --- | --- |
| `hybrid_search_chunks` dense leg, legacy-column storage, float4 | 1048_halfvec_search.sql:405-436 (v_vec, ANN settings); 1051 `rag_dense_hits_sql` | yes: switch off, exact mode excluded (no ORDER BY), halfvec copy excluded | per-profile partial indexes (1051) |
| `match_documents_by_workspace` no-keys float4 | 1049 multi-tenant:162-183; 1053 multi-tenant:152 | yes | legacy partial index |
| `match_documents_by_workspace` keys, > 1000 visible rows, float4 | 1049 multi-tenant:222-242; 1053 multi-tenant:246 | yes | legacy partial index |
| `match_documents_by_workspace` keys, <= 1000 visible rows | 1049 multi-tenant:197-215 | no (exact, no ORDER BY in the CTE) | unchanged |
| `match_document_chunks` (single-tenant) float4 | 1049 single-tenant:107-118; 1053 single-tenant:81 | no (Sort; see above) | legacy partial index (ANN) |
| halfvec copy paths of all three | 1048, 1049 | no (rag_chunk_halfvec_hnsw) | unchanged |
| `match_documents`, `match_document_chunks_optimized` (single); `match_document_chunks` 3-arg, `match_document_chunks_by_org`, `match_documents_by_organization` (multi) | 0930_access_retrieval_functions.single-tenant.sql:85,118; .multi-tenant.sql:155,251,289 | yes (ORDER BY embedding <=> q) but no caller in src, scripts or eval (halfvec-reach UNUSED_LEGACY) | unchanged |
| `rag_bm25_search_chunks` lexical-hit similarity, `rag_dup_candidates` (0857:238,244) | 1048:534,658,1159 | no (per-row distance, no ordering) | unchanged |

TypeScript callers (all through `vectorSearch` -> `legacyVectorRows`, src/lib/rag/backend/supabase-rpc.ts:149-207, the RPC calls at :165
`match_document_chunks` and :187 `match_documents_by_workspace`; `searchByEmbedding` :323-334 routes non-halfvec profiles there):

- legacy chat (RAG_PIPELINE=legacy): src/lib/rag/legacy/enhanced-retrieval.ts:289 (via `legacySearch`, src/lib/rag/pipeline.ts:1184)
- voice legacy pipeline: src/lib/rag/pipeline.ts:1453 (`runVoicePipeline`)
- media retrieval (every pipeline): src/lib/rag/pipeline.ts:572 (`runMediaPipeline`)
- general overview (every pipeline): src/lib/rag/pipeline.ts:769 (`runOverviewPipeline`)
- v2: src/lib/rag/backend/pgvector.ts:353 `hybrid_search_chunks` (covered by 1051)

No TypeScript changed: signatures and arguments are unchanged, the switch is database-side.

## Changes

- `supabase/migrations/1053_legacy_dense_profile_scope.sql` (common): `rag_dense_scope_ann_settings(integer)` (transaction-local
  hnsw.iterative_scan relaxed_order on pgvector >= 0.8, hnsw.ef_search), service_role only. Precheck: 1051 applied.
- `1053_legacy_dense_profile_scope.single-tenant.sql` / `.multi-tenant.sql`: the 1049 bodies plus one block under
  `rag_dense_profile_scope_on()` (marker `dense-profile-scope`) with the literal legacy test, ordered by distance. CREATE OR REPLACE, same
  signatures, security modes, empty search_path, `SET statement_timeout = '15s'`, grants (service_role only). Off runs the 1049 queries.
  Re-run rule: after re-running 1049, re-run 1053 (common, then mode file). Rollback: delete the `dense_profile_scope` row.
- `tests/rag-db/legacy-dense-profile-scope.test.mts` (new, both modes): pins today's rows against a brute-force reference of the 1049
  predicates (thresholds, counts, access callers, personal and org workspaces, the >1000-row keys branch); same rows with the switch on,
  without and with the 1051 partial indexes, and with the `off` row; with the switch on the legacy partial index is scanned and the full
  index is not; non-current, pending_review, restricted and other-workspace rows stay out; grants; re-run idempotent.
- Re-run lists: `ingestion-schema.test.mts`, `phase32-migrations-apply.test.mts`, `phase32-columns-checks.test.mts` now include 1053.
- No AGENTS.md / README change (docs only on request).

## Gates

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0.
- eslint on touched files: new test clean; 2 errors and 2 warnings pre-existing on untouched lines of ingestion-schema (:8),
  phase32-columns-checks (:90), phase32-migrations-apply (:139).
- tests/rag-db, 27 files (every file naming the legacy RPCs, plus ingestion-schema, dense-profile-scope, halfvec-reach, the new test), two
  shards: 459/459 pass; 279 pass, 3 skipped, 0 fail. Total 738 pass, 0 fail.
- vitest: not run (no TypeScript touched).

## What still blocks dropping idx_document_chunks_embedding

1. The switch is off everywhere: with `dense_profile_scope` off, the v2 dense leg and the multi-tenant legacy RPC still walk the full index.
   Each site needs the partial indexes built from psql (`rag_dense_profile_indexes()` create_sql, CONCURRENTLY) and the row set to `on`.
2. Exact-mode and non-scopable v2 dense reads (`p_exact_scan_cutoff`, the halfvec copy) do not read the full index, but `hybrid_search_chunks`
   in ANN mode without `pg_temp._hybrid_eff_profile` falls back to the unscoped query (1051 `rag_dense_hits_sql`): check that no caller
   reaches that path before the drop.
3. The five unused legacy functions still order by `embedding <=> q` without a profile test: dropping the index only makes them slow (no
   caller), but they should be dropped or listed as accepted before the index goes.
4. Recall: the single-tenant legacy RPC moves from exact to ANN under the switch; needs a live reading (owner step) before a site flips it.
5. No live-site evidence yet that the planner picks the partial index at production scale (fixture proof only, with seqscan/btrees taken
   away); an EXPLAIN on each site after building the indexes is the owner's step.
6. Rows written outside the writers with a non-legacy profile and status `ready` cannot exist while the 0404 trigger exists; a future
   change of that trigger would invalidate the literal-legacy argument (the new test fails if it does).
