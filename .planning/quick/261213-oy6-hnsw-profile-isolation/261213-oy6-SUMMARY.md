---
quick_id: 261213-oy6
slug: hnsw-profile-isolation
status: complete
branch: exec/quick-hnsw-profile-isolation
base: a27b69d9cd3db938ed79533d3a6313ac4f425215
date: 2026-12-13
---

# Quick 261213-oy6: profile-scoped dense search (migration 1051)

## Read path today (step 1)

| Path | Query | Profile test | Partial index usable? |
| --- | --- | --- | --- |
| v2 `hybrid_search_chunks` (1048 body), float4, legacy-column profile | `RETURN QUERY EXECUTE` of `WITH hits AS MATERIALIZED (SELECT c.id, c.embedding <=> $1 ... WHERE <v_filter> AND c.embedding IS NOT NULL ORDER BY c.embedding <=> $1 LIMIT $13)` | inside `EXISTS (SELECT 1 FROM pg_temp._hybrid_eff_profile ep WHERE ep.doc_type = c.doc_type AND (c.chunking_profile_id = ep.profile_id OR <legacy fallback>))` | No: the profile is a correlated test against a temp table, so the planner can only use the one full HNSW index and filters profile, tenant, is_current and status after the candidate list |
| v2 halfvec (`RAG_DENSE_STORAGE=halfvec`) | same, over `rag_chunk_halfvec` (1047) | same EXISTS | No: the copy has no profile column; its index stays shared |
| non-legacy embedding profiles | `chunk_embeddings` (0308) | per-profile partial HNSW indexes already | n/a |
| legacy `match_document_chunks` / `match_documents_by_workspace` (1049) | SQL `ORDER BY dc.embedding <=> q LIMIT match_count` | none at all | n/a (finding below) |

The EXECUTE plans are one-shot plans: parameters are folded as constants, so a literal profile predicate in the query text is enough for
`predicate_implied_by` to match a partial index (confirmed in EXPLAIN below). No index may name `is_current` or `status` (1033, HOT
publish flips), so the partial predicate is `chunking_profile_id = '<id>' AND embedding IS NOT NULL`.

## Design (step 2)

- Switch: `rag_runtime_settings` key `dense_profile_scope` (`on | off`), session setting `rag.dense_profile_scope` first, no row = off. It is
  database-side on purpose: the change only works once the owner has built the partial index in that database, hosted Supabase cannot
  `ALTER ROLE ... SET rag.*` (1044), and each site has its own database. No env variable, so no config-sync or settings-classification
  entry.
- `rag_dense_hits_sql(vec, from, filter, mode, scopable)`: off, or exact mode, or not the legacy-column float4 path, returns the 1048 hits
  text byte for byte. On: one `(SELECT ... WHERE <filter> AND c.chunking_profile_id = '<p>' ORDER BY <vec> LIMIT $13)` per serving profile
  (each doc type's effective profile, plus `legacy` when one is not legacy: exactly the set the 1048 EXISTS admits), `UNION ALL`. The
  branches partition the admitted rows (same filter as 1048); ANN recall changes, since each branch walks its own index; the rest of the query (top, join, ranks, similarity) is unchanged.
- Migration 1051 rewrites `hybrid_search_chunks` in place from `pg_get_functiondef` (the 1044 pattern; marker `dense-profile-scope`,
  precheck 55000 when the expression is not found exactly once). Statement timeout, SECURITY INVOKER, empty search_path and grants survive.
- `rag_dense_profile_index_name(profile)` and `rag_dense_profile_indexes()`: per registered profile and legacy, whether the partial index is
  present and valid, the switch state, and the `CREATE/DROP INDEX CONCURRENTLY` statements (owner, psql; never in a transaction).
- CLI: `rag:chunking dense-index`; `activate` refuses `dense_profile_index_missing` (exit 3) while the switch is on and the profile's index is
  not valid; `purge --profile` prints the DROP.
- Not changed: the halfvec copy path, `chunk_embeddings` profiles, exact mode, the lexical leg, `rag_bm25_search_chunks` (no ANN),
  `RAG_HNSW_ITERATIVE_SCAN` default (`off`), ef_search (`least(greatest(limit*2, 100), 1000)`, 150 at limit 75).

## EXPLAIN evidence (local Postgres 16, pgvector 0.6.0, 225k rows, limit 75, ef 150, same query text as the function)

Switch off (the 1048 text) on the table with both profiles:

```
CTE hits -> Limit (actual rows=23)
  -> Index Scan using a_full on document_chunks c_1 (actual rows=116)
       Order By: (embedding <=> '[...]'::vector(1536))
       Filter: (is_current AND (embedding IS NOT NULL) AND (status = ANY ('{ready,variant}')) AND (tenant_key = 'u:a'))
       Rows Removed by Filter: 34
  -> Index Scan using _hybrid_eff_profile_pkey on _hybrid_eff_profile ep (actual rows=0 loops=116)   -- profile test after HNSW
```

Switch on:

```
CTE hits -> Limit (actual rows=75)
  -> Index Scan using a_p_legacy on document_chunks c_1 (actual rows=75)
       Order By: (embedding <=> '[...]'::vector(1536))
       Filter: (is_current AND (status = ANY ('{ready,variant}')) AND (tenant_key = 'u:a'))
       Rows Removed by Filter: 21
  -> Index Scan using _hybrid_eff_profile_pkey on _hybrid_eff_profile ep (actual rows=1 loops=75)
```

In PGlite (the tests/rag-db harness), `tests/rag-db/dense-profile-scope.test.mts` asserts through `pg_stat_get_xact_numscans` that the
real `hybrid_search_chunks` call scans the legacy partial index and not `idx_document_chunks_embedding` when on.

## Benchmark (step 3)

Local Postgres 16.15 with pgvector 0.6.0 (apt), 4 CPUs, shared_buffers 3 GB, everything cached. Synthetic 1536-dim vectors in 300 topic
clusters; documents carry 6 legacy chunks and 24 second-profile chunks of the same topic (the second profile's rows sit next to the
legacy rows, as in a rechunk). Two tenants: u:a 36,000 legacy + 144,000 second profile, u:b 9,000 + 36,000. 20 queries for u:a, limit 75,
legacy serving (the second profile `ready`, not active). Recall is against the exact top 75 of u:a's legacy rows. "before" is a table with
the 45,000 legacy rows only and its full index; "after" has all 225,000 rows with the full index plus the two partial indexes.

| state | ef_search | p50 ms | p95 ms | median rows | min rows | queries short (of 20) | recall@75 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| before | 40 | 2.0 | 2.5 | 32 | 28 | 20 | 0.427 |
| after, switch off | 40 | 2.4 | 2.8 | 6.5 | 2 | 20 | 0.087 |
| after, switch on | 40 | 2.1 | 2.3 | 32 | 28 | 20 | 0.427 |
| before | 100 | 3.3 | 3.8 | 75 | 74 | 1 | 0.999 |
| after, switch off | 100 | 3.4 | 3.7 | 16 | 13 | 20 | 0.218 |
| after, switch on | 100 | 3.6 | 4.0 | 75 | 74 | 1 | 0.999 |
| before | 150 (function default) | 4.4 | 4.8 | 75 | 75 | 0 | 1.000 |
| after, switch off | 150 (function default) | 4.8 | 5.4 | 24 | 19 | 20 | 0.321 |
| after, switch on | 150 (function default) | 4.6 | 4.9 | 75 | 75 | 0 | 1.000 |
| before | 200 | 5.6 | 7.1 | 75 | 75 | 0 | 1.000 |
| after, switch off | 200 | 5.2 | 5.4 | 32 | 25 | 20 | 0.433 |
| after, switch on | 200 | 6.6 | 8.4 | 75 | 75 | 0 | 1.000 |

Index sizes: before full 352 MB; after full 1,758 MB; legacy partial 352 MB; second-profile partial 1,406 MB. Builds (m 64, ef_construction
200, 3 parallel workers): legacy partial 61 s, full 225k 234 s. Pages touched per query are similar in all three states (about 1,500 to
1,800 shared buffers at ef 150), so the latency in this all-in-memory run does not move; on medical the full index (1.12 GB) no longer fits
the cache and each query reads from disk, which is where p50 419 -> 1004 ms came from. With the switch on the legacy search reads an index
the size of the one it had before (352 MB here, 307 MB on medical), so its working set, and with it latency, goes back to the earlier
state. Off reproduces the production symptom: every query short, a median of 24 of 75 at the function's ef 150.

ef_search below the limit (40) caps every state at about ef rows (pgvector 0.6 returns at most ef_search candidates without iterative
scan); the function never uses less than 100.

Iterative scan (`hnsw.iterative_scan`): not measured. The apt pgvector is 0.6.0 (no iterative scan); building 0.8 from source in the
session was refused by the session's permission policy; a PGlite arm (pgvector 0.8.7) at one tenth of the scale never chose an HNSW plan
(it scanned the primary key and sorted, so every arm returned the exact rows) and is not reported. Reading from the plans: with the switch
off, `relaxed_order` would return 75 rows by scanning deeper into the shared index (more pages of a 5x larger index, so slower, not
faster); with the switch on, the only remaining post-filters are tenant, is_current and status, so short results would come only from a
large other tenant or many non-current rows in the same profile. Recommendation: keep `RAG_HNSW_ITERATIVE_SCAN=off` as default; consider
`relaxed_order` as a safety net for multi-tenant sites after a live reading with the switch on. Not flipped.

halfvec: the scoped path applies only to the float4 legacy column. With `RAG_DENSE_STORAGE=halfvec` the copy `rag_chunk_halfvec` has no
profile column, so its single index stays shared; isolating it needs a `chunking_profile_id` column on the copy (kept by the 1047 trigger)
and partial indexes there: a follow-up, not done here.

## Addendum (dispatcher items 1 to 3): tenant isolation, readers of the full index, follow-ups

### 1. Two tenants in one profile (the plan 11-21 case)

Same machine and method as above. Tenants R and L, 43,002 legacy rows each, one chunking profile, tenant-filtered search for R, 20 queries,
limit 75, recall against R's exact top 75. Three datasets: shared topics (R and L hold different documents on the same 300 topics); L a
near-duplicate of R (every L vector = R's + noise of 0.002 per coordinate, which is what a re-ingest of R's corpus gives, since embedding
calls are not bit-exact); L an exact duplicate of R.

Shared topics:

| setup | ef | p50 ms | p95 ms | median rows | min | short of 20 | recall@75 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1 no change (full index) | 100 | 3.7 | 4.4 | 49.5 | 46 | 20 | 0.669 |
| T1 no change (full index) | 150 (function default) | 4.5 | 4.7 | 74 | 70 | 11 | 0.979 |
| T1 no change (full index) | 200 | 5.0 | 5.4 | 75 | 75 | 0 | 1.000 |
| T2 switch on (profile partial = full index here) | 150 | 3.7 | 3.9 | 74 | 70 | 11 | 0.979 |
| T3 per-tenant partial, switch off (no code change) | 100 | 3.9 | 4.1 | 75 | 75 | 0 | 1.000 |
| T3 per-tenant partial, switch off | 150 | 5.3 | 6.2 | 75 | 75 | 0 | 1.000 |
| T3b per-tenant partial, switch on | 150 | 4.5 | 5.1 | 75 | 75 | 0 | 1.000 |
| T4 LIST partition by tenant_key, per-partition HNSW | 100 | 8.7 | 9.7 | 75 | 75 | 0 | 1.000 |
| T4 LIST partition by tenant_key | 150 | 11.7 | 13.2 | 75 | 75 | 0 | 1.000 |
| T5 RAG_EXACT_SCAN_CUTOFF (100000: exact over R's 43k rows) | n/a | 229.1 | 246.1 | 75 | 75 | 0 | 1.000 |

(ef 40 caps every HNSW setup at 40 rows or fewer; full table in the scratch results.)

Near-duplicate L (the realistic 11-21 case):

| setup | ef | p50 ms | p95 ms | median rows | min | short of 20 | recall@75 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D2 full index | 100 | 3.3 | 3.8 | 50 | 49 | 20 | 0.667 |
| D2 full index | 150 (function default) | 4.1 | 4.7 | 75 | 74 | 2 | 0.999 |
| D2 full index | 200 | 4.5 | 4.9 | 75 | 75 | 0 | 1.000 |
| D4 per-tenant partial | 100 | 3.2 | 3.6 | 75 | 75 | 0 | 1.000 |
| D4 per-tenant partial | 150 | 4.1 | 4.3 | 75 | 75 | 0 | 1.000 |

Exact-duplicate L: full index and per-tenant partial both read 75 rows, recall 1.000 at ef ≥ 100: pgvector stores identical vectors as one
graph element with several row pointers, so R's rows come with L's. Not what a re-ingest produces (above).

Disjoint topics (a first run where R and L had no topic in common, by a fixture slip; kept because it is the worst shape): full index at
ef 150 returned 0 rows for 10 of the 20 queries (median 37.5, recall 0.500); per-tenant partial 75 rows for all.

Reading: with two tenants of equal size the function's ef_search (2 × limit = 150) only just covers the half of the candidate list a
tenant filter removes; with a third tenant, a bigger tenant beside a small one, or topics a tenant lacks, the dense leg comes back short. The
per-tenant partial index keeps 75 rows and full recall at ef ≥ 100 in every dataset, at the latency of a one-tenant index.

- Per-tenant partial index: no query change. The dense query compares `c.tenant_key` with a constant in its one-shot plan, so the planner
  reads `WHERE tenant_key = '<key>' AND embedding IS NOT NULL` with the switch off (EXPLAIN: `Index Scan using t_ten_r`, 75 rows). Added
  `rag_dense_tenant_index(tenant_key)` to 1051: index name, present/valid, and the CREATE/DROP CONCURRENTLY statements (it creates nothing;
  `rag_assert_tenant_key` checks the key). Test: `tests/rag-db/dense-profile-scope.test.mts` (the real `hybrid_search_chunks` call scans
  the tenant index with the switch off; rows equal).
- Cost per new tenant: 352 MB per 43,002 rows (8.19 KB a row at m 64, 1536 float4), 62 to 98 s to build locally with 3 workers and 3 GB
  maintenance_work_mem; a hosted Micro will be slower (one CPU, small maintenance_work_mem; not measured). An index created while the tenant
  is still empty costs nothing to build: rows are added as they are written, at the same insert cost the full index already has.
- LIST partitioning: full rows and recall, but slower here (8 to 14 ms) and a schema change of `document_chunks` (primary key with the
  partition key, every foreign key and writer, and the outer id join reads every partition: `Append (actual rows=86004)`). Not justified.
- RAG_EXACT_SCAN_CUTOFF: exact, but about 50 times slower (229 ms p50 at 43k rows, growing with the tenant). Not justified.
- Iterative scan (PGlite 0.5.17, pgvector 0.8.7, the same 2 x 43,002 shared-topic rows, full index at m 16 / ef_construction 64 to keep the
  WASM build short, sequential scans and sorts disabled so the HNSW plan is the one measured; latencies are WASM and only relative):

  | ef | iterative scan | p50 ms | p95 ms | median rows | min | short of 20 | recall@75 |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | 40 | off | 3.0 | 4.1 | 21 | 15 | 20 | 0.262 |
  | 40 | relaxed_order | 4.0 | 5.1 | 75 | 75 | 0 | 0.953 |
  | 100 | off | 4.0 | 4.1 | 52.5 | 43 | 20 | 0.653 |
  | 100 | relaxed_order | 4.0 | 5.1 | 75 | 75 | 0 | 0.961 |
  | 150 | off | 4.0 | 5.1 | 75 | 63 | 9 | 0.968 |
  | 150 | relaxed_order | 4.0 | 6.0 | 75 | 75 | 0 | 0.990 |
  | 150 | strict_order | 4.0 | 5.1 | 75 | 75 | 0 | 0.990 |
  | 200 | off | 4.0 | 5.1 | 75 | 75 | 0 | 0.990 |
  | 200 | relaxed_order | 4.0 | 6.1 | 75 | 75 | 0 | 0.990 |

  relaxed_order fixes the row count on the shared index at a small p95 cost; recall stays that of the graph (0.99 here at m 16). It needs
  pgvector 0.8 or later on the hosted database (`hybrid_search_chunks` refuses with `iterative_scan_unsupported` otherwise) and keeps
  scanning the shared index, whose size and cache footprint still grow with every tenant and profile; `hnsw.max_scan_tuples` (20,000 by
  default) bounds how deep it goes. Not measured on real Postgres (pgvector 0.6.0 here) nor for the profile case.

Memory per 100k vectors (1536 dims, m 64): about 820 MB of HNSW index for float4 (measured 8.19 KB a row, in every index above); halfvec
roughly halves the vector part (about 0.4 to 0.45 GB per 100k, estimate, not measured). The 3x and 10x row-count sweep and the halfvec
arm of addendum 1 were not run; this is a separate task.

#### What plan 11-21 would have to change (gates revision) before OS-21-1

1. Objective / Depends on: "No SQL migration" becomes "migration 1051 applied on finance before OS-21-1" (it changes no search while no
   index or row exists).
2. A new owner step before OS-21-1 (next free O number): from psql, run `create_sql` of `SELECT * FROM rag_dense_tenant_index('<R key>')`
   and of `rag_dense_tenant_index('<L key>')`; L's index is built while L is empty (no build time). Readings: `dense tenant index R:
   valid`, `dense tenant index L: valid`; OS-21-1 does not start without both.
3. Decision 30's storage projection adds the two partial indexes, about 0.36 GB each at 43k rows (8.2 KB a row), so about 0.72 GB more
   against rule G7-4's 4,096 MB; the full `idx_document_chunks_embedding` stays (item 2 below).
4. Group G10 gains a dense guard after OS-21-1, in the 08.1-32 form: a sample of 20 for R (and one for L), limit 75, `dense guard R:
   holds` exactly when the median is at least 68 and no request failed; on `fails`, G10-2 FAIL with that reason.
5. Threat register: one denial-of-service row (a second tenant in the shared HNSW index shortens R's dense leg), mitigated by items 2 and 4.

Not needed for 11-21: the `dense_profile_scope` switch (one profile on finance), partitioning, the exact cutoff. Alternative to item 2,
if the owner prefers no index work: `RAG_HNSW_ITERATIVE_SCAN=relaxed_order` on the finance deployment, after checking `SELECT extversion
FROM pg_extension WHERE extname = 'vector'` reads 0.8 or later; it restores the row count (PGlite reading above) but not the cache
footprint, so the per-tenant index is the recommendation.

### 2. With the switch on, who still reads `idx_document_chunks_embedding`

The full index is read by any ANN query on `document_chunks.embedding` without a literal profile (or tenant) test:

| path | reads the full index with the switch on? |
| --- | --- |
| v2 chat, embed, eval, voice (`hybrid_search_chunks`, float4, ANN) | no: scoped branches read the profile partial indexes |
| v2 exact mode (`p_exact_scan_cutoff` reached) | no index (exact distance over the filtered rows) |
| `RAG_DENSE_STORAGE=halfvec` | no: reads `rag_chunk_halfvec_hnsw` (the copy's own shared index) |
| media retrieval (`profile: 'media'`) and general overview (`options.generalOverview`), in every pipeline | yes: they always take `match_document_chunks` / `match_documents_by_workspace` (src/lib/rag/pipeline.ts `runPipeline`), which have no profile test |
| `RAG_PIPELINE=legacy` sites (chat, embed, voice) and a defaulted v2 that falls back to legacy | yes, same RPCs |
| switch off / rollback | yes |
| `rag_bm25_search_chunks` lexical-hit similarity, exact-ID lookup, relex, `rag_dup_candidates` | no (per-row distance or no vector) |

So the owner cannot drop the full index after turning the switch on while media or overview retrieval is used, or while any deployment
reading the database runs the legacy pipeline. It becomes droppable after follow-up B below (then: switch on everywhere, legacy RPCs
scoped, a `removal-report`-style check, `DROP INDEX CONCURRENTLY`).

### 3. Follow-ups (separate items)

- A. halfvec copy isolation: `rag_chunk_halfvec` has no `chunking_profile_id` (or tenant partial predicate in use); add the column (kept
  by the 1047 sync trigger), partial indexes on the copy, and the same literal branches in the halfvec branch of the dense leg.
- B. A profile test for the legacy match RPCs (`match_document_chunks`, `match_documents_by_workspace`, 1049 bodies): today they return rows
  of every chunking profile (media, overview, legacy pipeline); add `chunking_profile_id = 'legacy'` (or the effective profile) as a
  literal, behind the same switch, so they read the legacy partial index. A behaviour change (fewer duplicate rows), owner decision.
- C. The 3x/10x scaling sweep and halfvec arm of addendum 1, and the iterative-scan reading on real Postgres with pgvector 0.8.

## Finding outside the scope

The legacy match RPCs (`match_document_chunks`, `match_documents_by_workspace`, 1049) have no chunking profile test at all: with
`RAG_PIPELINE=legacy` and a second profile in `document_chunks` they return rows of every profile (duplicate content of the same documents)
and are crowded the same way. Medical runs v2, so this does not touch the 08.1-32 numbers; a legacy-pipeline site that builds a second
profile needs a `chunking_profile_id = 'legacy'` test there (a behaviour change, left for an owner decision).

## Files

- `supabase/migrations/1051_dense_profile_scope.sql` (new)
- `src/lib/rag/chunking/profile-ops.ts` (`listDenseProfileIndexes`), `src/lib/rag/chunking/cli.ts` (`dense-index`, activate gate, purge
  DROP line, `denseIndexLines`)
- `tests/rag-db/dense-profile-scope.test.mts` (new), `tests/rag-db/chunking-cli.test.mts`, `tests/rag/chunking/cli-args.test.ts`,
  `tests/rag-db/halfvec-reach.test.mts`, `tests/rag-db/access-catalog-sentinel.test.mts`, `tests/rag-db/identifier-document-filter.test.mts`
- `AGENTS.md` (section 6, "Profile-scoped dense search")
- `.planning/quick/261213-oy6-hnsw-profile-isolation/OWNER-HANDOFF.md`

## Gates

- `npm run typecheck:new`: no errors.
- vitest: `tests/rag/chunking/cli-args.test.ts` 49 passed; `tests/rag/agents-guide.test.ts` 417 passed.
- tests/rag-db, shard A (dense-profile-scope, chunking-cli, halfvec-reach, halfvec-search, halfvec-legacy-rpcs, halfvec-off-equals-today,
  lexical-gather-default, search-rpc-statement-timeout, publish-hot-flip, definer-search-path-pglite, base-invoker-grants, hybrid-grants,
  search-rpc-grants-pglite, access-retrieval-functions, bm25-filter-parity): all pass after listing `rag_dense_profile_indexes` in the
  halfvec reach inventory.
- tests/rag-db, shard B (lexical-gather-bounded, phase54-migrations, identifier-document-filter, live-profile-filter, search-path-empty,
  access-catalog-sentinel, as-of-legs, embedding-bindings-schema, bm25-search, q62-migrations-idempotent, source-recheck, dense-leg-run,
  lexical-cluster-df-search): all pass after classifying `rag_dense_profile_indexes` (catalog-only) and adding 1051 to the 0936 re-run
  order test.
- `check-rag-boundary`, `check-settings-classification`, `check-migration-numbers`, `check-language-literals`,
  `check-identifier-domain-words`: ok. eslint on the touched TS files: 0 errors (2 existing warnings in `cli.ts`).
- Not run: the full tests/rag-db suite (407 files) and `schema-migrations`.

## Deviations

- Ran inline as planner and executor (no subagents) to keep the benchmark machine free for timing.
- Switch is database-side, not an env variable (reasons above).
- Benchmark Postgres data directory under `/var/lib/postgresql/hnsw-bench` (the postgres user cannot reach the scratchpad); stopped and
  left there, not in the repository.
