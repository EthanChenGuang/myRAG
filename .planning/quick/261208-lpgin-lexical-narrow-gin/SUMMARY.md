---
quick: 261208-lpgin-lexical-narrow-gin
subsystem: database
tags: [postgres, gin, btree_gin, lexical, performance]
provides:
  - "Migration 1045: idx_document_chunks_lexical_tenant_profile, GIN (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL (btree_gin)"
key-files:
  created:
    - supabase/migrations/1045_lexical_narrow_gin.sql
    - tests/rag-db/lexical-narrow-gin.test.mts
    - .planning/quick/261208-lpgin-lexical-narrow-gin/OWNER-APPLY.md
  modified:
    - eval/harness/pglite-supabase.mts
    - tests/rag-db/schema-equality.test.mts
    - scripts/rag/bench-lexical-bm25.mts
    - scripts/rag/capacity-test.mts
key-decisions:
  - "Option (a) btree_gin composite index, not (b) partial GIN WHERE chunking_profile_id = 'legacy': medical is all-legacy, so (b) would equal the 0401 index and narrow nothing; (a) narrows by tenant and by profile"
  - "No function redefined: chunking_profile_id = ANY(array) is taken as a bitmap index condition on GIN (bitmap scans expand array keys), and lexical_tsv IS NOT NULL is implied by the strict @@, so both legs use the index as written; results are byte-identical by construction (and tested)"
  - "Old index idx_document_chunks_lexical_tsv kept; dropping it is an optional owner step"
  - "btree_gin created WITH SCHEMA extensions when that schema exists (Supabase), else current schema; default opclass lookup does not depend on search_path"
requirements-completed: []
---

# Quick 261208-lpgin: narrower lexical GIN index (medical performance list item 4)

## What changed
- `supabase/migrations/1045_lexical_narrow_gin.sql` (common file, idempotent, not folded, no re-run rule, redefines nothing):
  precheck (55000 without document_chunks / lexical_tsv / chunking_profile_id), `CREATE EXTENSION IF NOT EXISTS btree_gin`
  (schema `extensions` where present), drops an INVALID index of the new name, then
  `CREATE INDEX IF NOT EXISTS idx_document_chunks_lexical_tenant_profile ON public.document_chunks USING gin (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL`.
  Names neither `is_current` nor `status` (1033 rule holds; publish-hot-flip test passes).
- PGlite harnesses register `@electric-sql/pglite/contrib/btree_gin` (already in the lockfile's pglite 0.5.17; no new package).
- No new SQL function, no store, no switch, no env variable: no purge hook / inventory entry needed.

## Why (a)
Both lexical legs (1043 bodies) filter `c.tenant_key = $2`, `c.chunking_profile_id = ANY('<live profiles>'::text[])`,
`c.lexical_tsv @@ <term or OR tsquery>`. With the 0401 index only `@@` is an index condition, so a common term returns
every tenant's matching rows and the heap filter drops the others. The composite GIN index takes all three as bitmap
index conditions. A legacy-only partial index would be the same as the 0401 index on medical (every row is legacy).

## EXPLAIN / index-use evidence (PGlite, tests/rag-db/lexical-narrow-gin.test.mts)
Seed: caller tenant 1,500 legacy chunks + the same text under an unused profile; multi-tenant adds two other tenants
(1,500 each). Terms in 4% and 2.5% of rows. With `enable_seqscan = off`, `pg_stat_user_indexes.idx_scan` deltas per call:
new index > 0 and 0401 index = 0, for all six query shapes in both modes: hybrid capped (1035), hybrid uncapped
(`rag.lexical_candidate_limit=0`, 1026 text), hybrid gather bounded (1043), BM25 default first pass (1026 text), BM25
first pass bounded (1036), BM25 gather bounded (1043). Rows, ranks and scores equal those of the same database with the
new index dropped (all six shapes, both modes). Re-applying 1045 keeps the same index object; an index flagged INVALID
is rebuilt; results unchanged after the rebuild. Prototype note: with seqscan on and a term in 100% of rows, BM25's
default pass chose the tenant_key btree — expected for non-selective terms.

## TDD
- RED `e2f4e7a69`: 16 assertion failures per run (index missing, index-use asserts) with 1045 as a placeholder.
- GREEN `8ea30fa62`: 30/30.

## Gates run (all with the env -u prefix)
- `node --import tsx --test` tests/rag-db/*grants*.test.mts + *search-path*.test.mts: 97 pass, 0 fail (both modes inside the files).
- `node --import tsx --test` lexical-narrow-gin, lexical-gather-bounded, lexical-leg-bounded-rank, bm25-first-pass-bounded,
  bm25-search, bm25-filter-parity, live-profile-filter, publish-hot-flip, lexical-index, bench-lexical-bm25: 177 pass, 0 fail.
- `node --import tsx --test tests/rag-db/schema-equality.test.mts`: 45 pass, 0 fail.
- `npx vitest run tests/rag/search-rpc-grants.test.ts tests/rag/security-definer-search-path.test.ts`: 44 pass.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: ok.
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: ok.
- `npm ci --ignore-scripts --onnxruntime-node-install-cuda=skip`: ok. Not run: uv syncs, test-rag (no retrieval/ingest TS code changed).

## Operator actions
- `OWNER-APPLY.md` (Chinese): medical read-only precheck (extension, index sizes, per-tenant counts, static EXPLAIN),
  `CREATE INDEX CONCURRENTLY` in the SQL editor (Management API ~2 min limit), INVALID check and cleanup, then the 1045
  file (no-op), timing comparison, rollback, optional drop of the 0401 index. Nothing was run against a real database.

## Deviations
- None from the brief. Setup files still create the 0401 index (unchanged; 1045 adds, never drops).
