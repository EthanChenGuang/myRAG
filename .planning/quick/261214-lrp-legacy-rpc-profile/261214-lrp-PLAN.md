---
quick_id: 261214-lrp
slug: legacy-rpc-profile
branch: exec/quick-legacy-rpc-profile
base: be955c5e3353cde7a8768cd6dcc98c6d560ca57c
date: 2026-12-14
---

# Quick 261214-lrp: legacy dense RPCs under the dense profile scope (follow-up B of 261213-oy6, step 1)

Goal: prepare the removal of the full HNSW index `idx_document_chunks_embedding` without dropping it.

1. Inventory every SQL function and TS caller that still reads `document_chunks.embedding` through the full index (file:line).
2. Pin the current rows of the legacy dense RPCs on fixtures (tests/rag-db).
3. Behind the 1051 switch `dense_profile_scope` (default off, off unchanged), let those RPCs read the 1051 partial index. New idempotent
   migration 1053 (1052 left to the parallel quick halfvec-isolation), service-role grants unchanged.
4. Add 1053 to the re-run lists of `ingestion-schema`, `phase32-migrations-apply`, `phase32-columns-checks`.
5. State what still blocks dropping `idx_document_chunks_embedding`.

Offline only: no database writes, no deploys, no PR.
