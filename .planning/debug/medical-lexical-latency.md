---
status: resolved
trigger: "Medical site (rag-med preview, RAG_PIPELINE=v2, RAG_LEXICAL_SEARCH=true): search stage ~3.5 s on a short query; a 96-character question fails 3/3 with HTTP 500 search_timeout after ~16 s; dense leg returned 1 candidate vs 75 lexical. Owner: why is keyword search so slow on the medical site; find and fix."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms

- expected: the v2 search stage (dense + lexical legs of `hybrid_search_chunks`) answers in well under its timeout; the dense leg fills its pool.
- actual: ~3.5 s for a short query; a longer question times out (`search_timeout`, ~16 s, 3/3); dense leg 1 candidate vs 75 lexical.
- timeline: since lexical search was turned on for the rag-med preview (prod has lexical off).
- repro: medical DB (fsgaeysipkukqoocgzbx), tenant `o:83d6f698-…`, `hybrid_search_chunks` with the app's tokens of a 13-token Italian question.

## Current Focus

- hypothesis: resolved.
- next_action: owner desk applies `.planning/debug/medical-lexical-latency.live-fix.sql` (index, then migration 1026) and sets `RAG_HNSW_ITERATIVE_SCAN=relaxed_order` on the rag-med preview.

## Evidence

All on the medical DB through the Management API SQL route, read-only or inside rolled-back transactions, sequential, 2026-12-04.

- Table shape: `document_chunks` 461k live tuples, 9.8 GB with TOAST; per row type: 45,033 current `legacy` `ready` rows (the only live profile: every doc type's active chunking profile is `legacy`), 385k current `variant` rows of six non-active `med-*` profiles, ~100k `failed`/`processing`/`deleted` rows (not current). Three tenant keys; the larger medical tenant holds 321k rows, 34,436 of them live. HNSW index on `embedding` 2.2 GB, GIN on `lexical_tsv` 357 MB; `shared_buffers` 1 GB, `work_mem` 7 MB, `random_page_cost` 1.1, pgvector 0.8.2.
- The functions on the medical DB are the repository's: `hybrid_search_chunks` prosrc is byte-identical to the 0936 body; `rag_bm25_search_chunks` md5 `e376bd84…` equals the fixture's 0938 body.
- The chunking-profile test lives only inside a correlated `EXISTS (… pg_temp._hybrid_eff_profile ep …)`, so no index can narrow a search to the live profile; only `tenant_key`, `is_current`, `status IN ('ready','variant')` and `lexical_tsv @@` are sargable, and all variant rows pass the first three.
- Lexical leg, app tokens of "Quali sono gli effetti indesiderati più comuni e cosa devo fare se dimentico di prendere una dose del medicinale?" (13 tokens, OR tsquery): real function call 68,366 ms (lexical only) / 68,325 ms (both legs). EXPLAIN (ANALYZE, BUFFERS) of the generated lexical query: **Seq Scan on document_chunks** (planner estimate 168k matches), 181,148 rows pass `@@` after detoasting every row's `lexical_tsv`, 153,235 of them then dropped by the profile join filter, 27,913 ranked; 65,252 ms, shared hit 1,243,596 / read 158,985.
- Lexical leg, short question ("Qual è la dose massima giornaliera di paracetamolo per un bambino di 6 anni con febbre?", 9 tokens): BitmapAnd(GIN 250,737 matches, tenant index) → Bitmap Heap Scan 124,504 rows (63,769 heap blocks, 21,614 read), 104,203 dropped by the profile filter, 20,301 ranked; 2,363 ms. Whole function (dense + lexical) 3,225 ms: the reported ~3.5 s.
- Same long query with the live-profile test added as a plain column predicate and no new index: Parallel Seq Scan, but the cheap profile test now runs before `@@`, so only live rows are detoasted: 5,654-6,589 ms (10x). Forced index walk over the tenant's 321k entries (tenant_key index, profile test as filter): 3,044-4,239 ms, of which ~0.75 s is ranking 27,913 rows. A (tenant_key, chunking_profile_id) index on live rows reads only the 34k live entries (about a tenth of the walk); the planner's cost for the tenant walk is 146k vs 143k for the seq scan, so a path at about a tenth of the entries is chosen. The real after-number on the medical DB needs the index, which is an owner live step (live-fix.sql step 3 measures it).
- Dense leg (stored chunk vector, pool 75, ef_search 150): HNSW Index Scan returned 136 tuples, 13 dropped by tenant/status, 123 joined, 83 dropped by the profile test → 40-58 returned; 1,703 ms cold (2,630 index pages read from disk; the 2.2 GB HNSW index does not fit in 1 GB of shared buffers), 86 ms warm. `p_iterative_scan => 'relaxed_order'`: 75 of 75 at 83 ms warm / 2,823 ms cold.
- BM25 path (`RAG_LEXICAL_SCORING=bm25`, now serving on the preview; orchestrator relay from compare session 2v58y: 145 of 320 dev questions time out under BM25, timeouts also at concurrency 1). Real `rag_bm25_search_chunks` call, 9-token question, candidate limit 500: 37,646 ms. EXPLAIN of its first pass with the function's own `jsonb_each_text($24)` profile EXISTS: **Seq Scan on document_chunks**, 124,504 rows pass `@@`, 104,203 dropped at the profile test, 20,301 scored (9 `ts_rank` per row); 38,120 ms. The same first pass with the 1026 test added, no new index: BitmapAnd(GIN, tenant) then Bitmap Heap Scan; 1,984 ms (19x). 13-token question with the 1026 test, no new index: 6,830 ms, of which 5,288 ms is a Seq Scan whose cheap profile test now runs before `@@` (the index removes that read). The first pass scoring every live match costs ~1-1.5 s for 20-28k rows; a bounded first pass (2v58y's hypothesis) is therefore not needed for the timeout and would change the BM25 results, so it is not part of this fix.
- Local reproduction (PGlite, both modes, 60 documents: 3 live legacy rows, 3 × 10 variant rows and 40 stale rows each): the lexical legs of both functions start with a sequential scan of `document_chunks` (`pg_stat_user_tables.seq_scan` +1 hybrid, +2 BM25) on main; new test `tests/rag-db/live-profile-filter.test.mts` fails on main and passes with 1026.

## Eliminated

- hypothesis: the stage timeout is too low. Eliminated: one lexical call takes 68 s on the database; no timeout fixes that.
- hypothesis: BM25 scoring (`RAG_LEXICAL_SCORING=bm25`) is involved. Eliminated: the preview runs the default `ts_rank_cd` path; `rag_bm25_search_chunks` has the same filter shape and gets the same fix.
- hypothesis: the dense under-return is the same plan problem as the lexical slowness. Partly: same underlying cause (one table and one HNSW index shared by the live rows, six variant profiles, stale rows and other tenants), separate mechanism. HNSW returns `ef_search` nearest tuples and the filter discards most (variant copies of the same text sit next to the live chunk), with `RAG_HNSW_ITERATIVE_SCAN=off` and `RAG_EXACT_SCAN_CUTOFF=0`. The existing switch fixes it (measured 75/75 at unchanged latency); no code change.
- hypothesis: the partial index on `is_current AND status IN ('ready','variant')` alone. Rejected: the dense query states the same three predicates, so on small fixtures the planner used the new btree plus an exact sort instead of HNSW (selective-filter and access-selective-recall negative controls returned full recall); the index predicate also names `lexical_tsv IS NOT NULL` (implied by the strict `@@`, never stated by the dense query), and the dense plan is back to HNSW.
- hypothesis: add the live-profile test to the shared filter (dense too). Rejected: on the fixture it moved the dense query from HNSW to an exact scan (access-selective-recall negative control changed), a dense behaviour change; the test is on the lexical queries only and the dense SQL text is unchanged.

## Resolution

- root_cause: the lexical leg of `hybrid_search_chunks` (and `rag_bm25_search_chunks`) tests a row's chunking profile only inside a correlated EXISTS over the effective-profile map. Nothing sargable restricts the scan to the live profile, so on the medical table (90% variant chunks of six inactive profiles and stale rows) the OR tsquery of a question with common words matches ~half of the table; the planner then reads the whole 9.8 GB table, detoasts every `lexical_tsv` for `@@`, and discards ~85% of the matches at the profile test (65-68 s for a 13-token question; 2.4 s for a 9-token one, which uses the GIN index but still visits 124k heap rows for 20k live ones).
- fix: migration 1026 rebuilds both functions on their 0936/0938 bodies with one plain test on the lexical queries, `c.chunking_profile_id = ANY ('{<effective profiles>[, legacy]}')`, computed from the same effective-profile map and inlined as a literal (implied by the EXISTS: same rows, no new bind slot, same signatures), and adds the partial index `idx_document_chunks_live_profile (tenant_key, chunking_profile_id) WHERE is_current AND status IN ('ready','variant') AND lexical_tsv IS NOT NULL`. The dense query text is unchanged. Defaults are unchanged: with `RAG_LEXICAL_SEARCH` off the lexical query never runs.
- dense under-return: config, not code: `RAG_HNSW_ITERATIVE_SCAN=relaxed_order` on the rag-med preview (owner desk / orchestrator; not changed here because a compare run is using the preview).
- verification: `tests/rag-db/live-profile-filter.test.mts` 14/14 (both modes: index exists, both functions carry the test, no sequential scan and an index scan on the lexical legs, same rows as the profile test for no override and two overrides including the legacy fallback); re-apply chains updated (identifier-document-filter, ingestion-schema, lexical-cluster-df-search, phase32-columns-checks); the 52 rag-db files that touch the two functions, their migrations or the dense negative controls pass in both modes.
- files_changed: supabase/migrations/1026_medical_lexical_latency.sql, tests/rag-db/live-profile-filter.test.mts, tests/rag-db/identifier-document-filter.test.mts, tests/rag-db/ingestion-schema.test.mts, tests/rag-db/lexical-cluster-df-search.test.mts, tests/rag-db/phase32-columns-checks.test.mts, .planning/debug/medical-lexical-latency.live-fix.sql

## Owner actions (not executed: the medical DB is read-only for this session)

1. `.planning/debug/medical-lexical-latency.live-fix.sql` step 1: `CREATE INDEX CONCURRENTLY` (no write lock).
2. Step 2: apply migration 1026.
3. Step 3: the rolled-back timing check of the 13-token question (before: 68 s).
4. After the running compare session ends: `RAG_HNSW_ITERATIVE_SCAN=relaxed_order` on the rag-med preview.
5. Optional, separate decision: the ~100k non-current `failed`/`processing` rows and the variant rows of profiles that will not be activated make up most of the 9.8 GB table and the 2.2 GB HNSW index (1 GB shared buffers); removing them would cut the cold-cache cost of both legs. Not part of this fix.
