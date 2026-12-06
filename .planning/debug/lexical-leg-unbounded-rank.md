---
status: resolved
trigger: "Plan 10-12, legal site (read-only EXPLAIN by another session): RAG_PIPELINE=v2, RAG_LEXICAL_SEARCH=true, RAG_LEXICAL_SCORING=ts_rank_cd. The lexical leg of hybrid_search_chunks ranks every chunk matching the OR tsquery with ts_rank_cd before its LIMIT; ~63k-chunk tenant, a typical question matched 27,526 rows through a sequential scan, 10.47 s, over the 8 s authenticator statement_timeout (57014). Every arm with lexical on fails. 1026 does not help when all chunks belong to one live profile."
created: 2026-12-06
updated: 2026-12-06
---

## Symptoms

- expected: the lexical leg of `hybrid_search_chunks` answers well under the 8 s role timeout on a tenant of ~63k chunks.
- actual: 10.47 s and 57014 for a typical question (27,526 matching rows, sequential scan); every lexical-on arm of plan 10-12 fails.
- repro (no hosted DB used here): PGlite with a synthetic one-profile tenant (`tests/rag-db/lexical-leg-bounded-rank.test.mts`) and a native PostgreSQL 16 scratch table of 63,000 chunks of 280 generated tokens.

## Current Focus

- hypothesis: resolved.
- next_action: owner desk applies migration 1035 on the legal database (order below) and re-runs the plan 10-12 lexical arms.

## Evidence

- Body: the newest `hybrid_search_chunks` is 1026 (0936 plus the live-profile test). Its lexical query is
  `WITH hits AS MATERIALIZED (SELECT c.id, ts_rank_cd(c.lexical_tsv, $1, 1) AS score FROM document_chunks c JOIN documents d ... WHERE <filter> AND c.lexical_tsv @@ $1 ORDER BY score DESC, c.id LIMIT $13)`: every row that passes the filter and matches the OR tsquery is detoasted and ranked before the sort. 1026's `chunking_profile_id = ANY(...)` test narrows the scan only when variant or stale profiles share the table; with one live profile it removes nothing.
- Native PostgreSQL 16, 63,000 chunks (avg stored `lexical_tsv` 2,680 bytes, out of line), 13-token OR question matching 34,883 rows, warm cache:
  - GIN bitmap scan, ids only: 24 ms (no recheck for a plain OR tsquery, so no `lexical_tsv` read);
  - the same rows with `ts_rank` (detoast + rank): 220 ms;
  - the 1026 shape with `ts_rank_cd`: 693-739 ms.
  Ranking every match (detoast plus `ts_rank_cd`, about 3x the cost of `ts_rank`) is the cost; finding the matches is not. With the planner's sequential scan (the legal plan) every row of the tenant is detoasted for `@@` as well, and on a cold hosted cache each detoast is a TOAST read: hence 10.47 s for 27.5k matches.
- Prototype of the bounded query on the same table: 110-198 ms (13 terms), 541 ms for a stopword-heavy question whose terms match every row (vs ~1.3 s ranking all 63k).
- OR tsquery with stopwords: contributes, but is not the root cause. A term matching most rows enlarges the match set the old body ranks; in the bounded query it costs only an id list (GIN) and gets almost no weight.
- Planner note: on a fixture whose GIN index was built on an empty table, the entries sit in the fast-update pending list and the planner avoids the index (tenant index plus `@@` filter, which detoasts). After VACUUM (what autovacuum does on a live database) the per-term scans use GIN without any hint. The test fixture runs `VACUUM ANALYZE`.
- PGlite, test fixture (1,500 chunks of 600 tokens, 1,174 matches): TOAST blocks touched by one lexical call 5,254 on 1026 (every match) vs within the cap share with 1035; 6,000 chunks / 4,760 matches: 137-150 ms uncapped vs 30-33 ms capped (in memory, no I/O).
- Paired eval, `eval/config/runs/v2-default-fallback-none.json` (v2, lexical on, prechunked smoke set): all 571 traces identical (timing fields aside) between the 1026 body and 1035; overall metrics equal. The fixture questions match fewer rows than the cap, so every match is ranked.

## Eliminated

- hypothesis: the GIN index on `lexical_tsv` is missing or unusable. Eliminated: it exists (`idx_document_chunks_lexical_tsv`); a single-lexeme tsquery uses it with no recheck.
- hypothesis: 1026's live-profile index fixes it. Eliminated: with one live profile every tenant row passes the profile test.
- hypothesis: force the GIN path with `enable_seqscan = off` around the statement. Rejected: with sequential scans off the planner took the tenant btree plus an `@@` filter (still a detoast per row); the per-term query with the term as a column of a CTE is estimated at the default 0.5% selectivity and takes GIN on its own.
- hypothesis: candidate pre-selection by a cheap score over every match (BM25 pass-one style). Rejected for this leg: any score over the matches reads every `lexical_tsv`, which is the cost.

## Resolution

- root_cause: the `ts_rank_cd` lexical leg of `hybrid_search_chunks` detoasts and ranks every row matching the OR tsquery before its LIMIT (and the planner's sequential scan detoasts every tenant row for `@@` too); its cost grows with the matches, 27.5k on the legal tenant, past the 8 s statement timeout.
- fix: migration `1035_lexical_leg_bounded_rank.sql` rebuilds `hybrid_search_chunks` on the 1026 body. The lexical query finds the matches term by term (one lexeme per term, joined laterally, under the unchanged filter text), ids only, from the GIN index; it keeps at most `min(2000, max(500, 5 × p_lexical_limit))` of them (the app's `bm25CandidateLimit`), ordered by the sum over matched terms of `ln(1 + (N - n + 0.5) / (n + 0.5))` (rarest terms first), then ranks those with `ts_rank_cd` as before. With N ≤ cap every match is ranked: same rows, ranks and scores. Session setting `rag.lexical_candidate_limit`: `0` runs the 1026 query text, a positive integer is the cap. No new switch, no signature change, dense query and `rag_bm25_search_chunks` unchanged, filter text unchanged (BM25 parity D-14 holds).
- verification: `tests/rag-db/lexical-leg-bounded-rank.test.mts` 12/12 both modes (fails on 1026: 5,254 TOAST blocks > bound 2,798); 26 rag-db files (hybrid-*, bm25-filter-parity, bm25-search, live-profile-filter, identifier-document-filter, lexical-leg-run, lexical-cluster-df-search, lexical-dictionary-e2e, access-canary-matrix, grants, search-path, schema-equality, ingestion-schema, phase32-columns-checks) in two batches: 629 tests, 0 failed, 1 skipped; tsc with typegen 0 errors, typecheck:new, check-rag-boundary, check-config, check-language-literals, check-settings-classification; `test-rag` prechunked and ingest PASS; paired v2 lexical run identical.
- files_changed: supabase/migrations/1035_lexical_leg_bounded_rank.sql, tests/rag-db/lexical-leg-bounded-rank.test.mts, tests/rag-db/identifier-document-filter.test.mts, tests/rag-db/ingestion-schema.test.mts, tests/rag-db/lexical-cluster-df-search.test.mts, tests/rag-db/phase32-columns-checks.test.mts, AGENTS.md.

## Owner actions (not executed: no hosted database is touched by this session)

Apply on the legal database (and on any database running lexical search), in this order:

1. Precondition: 0936, 0938 and `supabase/migrations/1026_medical_lexical_latency.sql` are applied (1035 stops with 55000 otherwise). If 1026 is not yet applied there, build `idx_document_chunks_live_profile` with `CREATE INDEX CONCURRENTLY` first (its header), then apply 1026.
2. Apply `supabase/migrations/1035_lexical_leg_bounded_rank.sql` (one transaction, drops and recreates `hybrid_search_chunks` with the same signature and grants; no table or index change).
3. Check, inside `BEGIN; ... ROLLBACK;`: `EXPLAIN (ANALYZE, BUFFERS)` of a `hybrid_search_chunks` call with the plan 10-12 question tokens, `p_dense_limit => 0, p_lexical_limit => 75` (before: 10.47 s).
4. Re-run the plan 10-12 lexical-on arms.

Rollback: re-apply 1026 (puts back the uncapped body). Operator rule: after re-running 1026 (or 0932, 0936, 0938, whose rules re-run 1026), re-run 1035.

## Deferred

- `rag_bm25_search_chunks` (RAG_LEXICAL_SCORING=bm25) still scores every match in its first pass (`sum(idf * ts_rank)` over all matches, then the candidate cap), so it has the same growth on a large one-profile tenant. The same term-by-term GIN pre-selection (idf is already known there) would bound it; not changed here because the brief covers the ts_rank_cd leg and it changes BM25 results above the cap.
- AGENTS.md still names 0936/0938 as the newest search bodies in older Phase 4.2/4.3 lines (stale since 1026); the new 1035 line states the current rule.
