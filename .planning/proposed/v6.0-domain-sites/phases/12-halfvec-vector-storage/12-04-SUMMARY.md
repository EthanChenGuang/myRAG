---
phase: 12-halfvec-vector-storage
plan: 04
status: complete
branch: exec/12-04
migration: supabase/migrations/1048_halfvec_search.sql
requirements: [VEC-05, VEC-02]
---

# 12-04 SUMMARY: halfvec search (migration 1048, role M2)

## What was built

- `supabase/migrations/1048_halfvec_search.sql` (common file, idempotent, not folded; marker `halfvec-search`). It redefines `hybrid_search_chunks` and `rag_bm25_search_chunks`, dropping every overload by catalog lookup first. Each gets a trailing `p_dense_storage text DEFAULT 'float4'`.
  - **Whitelist:** any value other than `float4` or `halfvec` (NULL and `''` included) raises `invalid_dense_storage` (22023). It is checked before any use, and the value never enters the dynamic SQL.
  - **`v_halfvec`** is true only when all of these hold: `p_dense_storage = 'halfvec'`, the profile is `legacy_column` with 1536 dimensions, and a 1536-dimension query vector is given. With no query vector the copy is never read, so nothing is refused.
  - **Readiness (D-19):** when `v_halfvec` is true, the tenant's `rag_halfvec_state.status` must be `ready`, and `rag_chunk_halfvec_hnsw` must be `indisvalid AND indisready`. Otherwise the call raises `halfvec_not_ready` (55000) before any row is read.
  - **Dense leg (hybrid):** a new first branch reads `public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id AND h.tenant_key = $2 JOIN public.documents d`, ordered by `h.embedding <=> $1::public.halfvec(1536)`. It has no `c.embedding IS NOT NULL` (Pitfall 2). `v_filter`, the exact-scan count, `hnsw.ef_search`, the iterative scan, the RETURN QUERY text and `dense_mode` are shared with the float4 branch, unchanged.
  - **Lexical-hit similarity, Q2-A** (`owner decision Q2: Q2-A` in 12-MEASUREMENT.md): in all four places (two lexical branches in each function), under `v_halfvec` the similarity is `1 - ((SELECT h.embedding FROM rag_chunk_halfvec h WHERE h.chunk_id = c.id AND h.tenant_key = $2) <=> $15::halfvec(1536))`. Under float4 it is today's expression.
  - **`SET statement_timeout = '15s'`** is written in both definitions; 1046 is already on the base.
  - **Base bodies:** 1043, with the 1044 fallback lines inlined verbatim, markers `rs-fallback:gather` and `rs-fallback:first-pass` included, so a re-run of 1044 leaves 1048 alone. 1043 is the newest file defining these functions, and no origin branch holds a newer redefinition. 1045 and 1046 redefine nothing.
  - **Precheck (55000):** the 1043 and 1044 markers are in both functions, and `rag_chunk_halfvec`, `rag_halfvec_state` and `rag_runtime_settings` exist.
  - **Header:** re-run rules for 1026, 1035, 1036, 1043, 1044 and 1046, plus the rollback (switch to float4, then re-run 1043, 1044 and 1046).
- `tests/rag-db/halfvec-search.test.mts`: 14 tests per mode, 28 in all. 27 pass; 1 is skipped by design in single-tenant (the cross-tenant case).
- `tests/rag-db/halfvec-off-equals-today.test.mts`: 3 tests per mode, 6 in all, all passing. It compares a database with migrations up to 1047 against the full database: 26 calls, every column in order, with the argument absent and with `float4`.

## Number claim (D-11)

I fetched every origin branch. Numbers in use: 1046 (`ci/merge-train-100e`, also on the base), 1047 (exec/12-02), 1049 (exec/12-05), 1050 (exec/12-06). **1048** was free.

- Placeholder `1a1d34021`, pushed before the RED commit `097067489` and the body commit `6fab4a524`.
- `check-migration-numbers` passes.

## RED → GREEN

- **RED:** the halfvec-search suite against the placeholder gave 23 failures. The first test fails on the identity-arguments assertion.
- **GREEN:** 27 pass, 0 fail, 1 skipped.

## Off-equality mutation record (Task 3)

1. Temporary mutation: in 1048, the float4 dense `v_vec` became `(c.embedding <=> $1::vector(1536)) * 1.001`.
2. Result: `halfvec-off-equals-today` failed in both modes (test 2, "every call returns the base rows column for column").
3. Revert: the file was restored from the saved copy, and `git status` showed it clean before the commit.

## Deviations

1. **Copy tenant key in the join, not in `v_filter`.** `h.tenant_key = $2` sits in the join's ON clause rather than being appended to `v_filter`.
   - The meaning is the same.
   - The lexical leg builds `v_lex_filter` from `v_filter`, so appending there would have put an `h.` reference into the lexical queries, which have no copy table.
2. **The copy is read only when a query vector is given**, for both functions. The plan says this only for BM25.
   - Without a vector the copy is never read, so there is nothing to refuse.
   - A test covers it: a `converting` tenant, lexical-only, halfvec gives the same rows as float4.
3. **NULL `p_dense_storage` is refused** with 22023 (whitelist). It is not treated as float4.
4. **Existing tests that pin the old signatures or re-run orders were updated.** None of these files is owned by another plan of this wave; 12-05 owns `search-rpc-grants-pglite`, which I did not touch.
   - `hybrid-grants`: new signature; the 1043 signature joins the old ones.
   - `hybrid-filters` and `hybrid-include-undated`: drop the new signature.
   - `lexical-stats-grants`: BM25 signature.
   - `access-retrieval-functions`: 29 arguments.
   - `hybrid-42-params`: `p_dense_storage` follows the access parameters on hybrid.
   - `lexical-gather-bounded`: the text pins strip the halfvec CASE branch before comparing with the 1035/1036 statements.
   - `identifier-document-filter`: BM25 argument list, and the re-run order ends with 1048.
   - `lexical-cluster-df-search`: argument list. Also, 0938 run on top of 1048 now stops with 55000, as 0936 already does on top of 0938, so the re-run sequences start from 0932 and end with 1048. The 1048 header says so.
   - `bm25-filter-parity.test.mts` is **unchanged** and passes.

## Gates (foreground or background, in shards)

| Gate | Result |
|---|---|
| `npm ci --ignore-scripts` | ok |
| `node scripts/ci/check-migration-numbers.mjs` | ok |
| `halfvec-search` + `halfvec-off-equals-today` | 33 pass, 0 fail, 1 skip |
| `bm25-filter-parity`, `bm25-search`, `hybrid-search` | 49 pass |
| `schema-equality`, `search-path-empty`, `base-invoker-grants` | 77 pass |
| `lexstats-statement-timeout`, `search-rpc-statement-timeout`, `hybrid-grants` | pass after the signature update |
| `access-retrieval-functions`, `access-readiness`, `access-catalog-sentinel` | pass after the argument-count update |
| `lexical-gather-bounded`, `lexical-gather-default`, `lexical-leg-bounded-rank`, `bm25-first-pass-bounded` | pass after the text-pin update |
| `publish-hot-flip`, `hybrid-42-params`, `halfvec-store`, `purge-store-coverage` | pass after the hybrid-42 update |
| Sweep of the 52 rag-db files that call either function | 1588 pass, 19 fail. 11 of the failures were from 1048 and were fixed (see deviation 4); the other 8 fail the same way on the base (next table) |
| `tests/rag-e2e/phase32-all-off.test.mts` | 14 pass. Needed `fill-tiktoken-cache.py` and `uv sync --frozen` |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok |
| `npm run test-rag -- --fixture-mode prechunked` | gate PASS, absolute gate PASS, "All paired differences zero: yes" (571 items) |

These fail **on the base `fc2e4bef` as well**, checked in a worktree of the base. They are not caused by 1048:

| Test | Base result | Cause |
|---|---|---|
| `search-rpc-grants-pglite` "upgraded database ... locked by 0409 and 0410" | 2 fail | 1047's trigger functions `rag_chunk_halfvec_guard()` and `rag_halfvec_copy_sync()` are executable by PUBLIC, anon and authenticated in that scenario; 12-02 issue |
| `chunking-purge` "every purge_step and cascade relation of the store inventory has a stated handling" | 2 fail | the 1047 inventory row; 12-02 issue |
| `ingestion-schema` "applying 0351 twice ... leaves the catalog unchanged" | 2 fail | pre-existing |
| `phase32-columns-checks` "applying 0801 a second time" | 2 fail | pre-existing |
| `phase32-migrations-apply` "re-applying the block" | 2 fail | pre-existing |
