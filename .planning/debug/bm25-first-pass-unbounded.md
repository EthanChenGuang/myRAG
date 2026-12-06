---
status: resolved
trigger: "Follow-up of lexical-leg-unbounded-rank (1035, deferred item). rag_bm25_search_chunks (RAG_LEXICAL_SCORING=bm25) still scores every OR-match in its first pass (sum(idf * ts_rank) over all matches, then the min(2000, max(500, 5 x limit)) candidate cap), so it grows linearly with the matches. Capacity report (exec/quick-retrieval-capacity, 261206-rcap): BM25 1.5-1.9x the ts_rank_cd leg, 400 ms budget crossed near 10k live chunks. On the legal project a worst-case broad question still takes 3.71 s with 1035."
created: 2026-12-06
updated: 2026-12-06
---

## Symptoms

- expected: the BM25 lexical leg reads a bounded number of lexical_tsv values per call, whatever the match count.
- actual: pass 1 (`cand`) detoasts and `ts_rank`s every row matching the OR tsquery before `LIMIT p_candidate_limit`; cost grows with the matches.
- repro (no hosted DB): PGlite, synthetic one-profile tenant with out-of-line lexical_tsv (`tests/rag-db/bm25-first-pass-bounded.test.mts`).

## Current Focus

- hypothesis: resolved.
- next_action: owner desk applies 1036 on the hosted databases (order below); the setting stays unset until an eval gate on the real set decides a value.

## Evidence

- Body: the newest `rag_bm25_search_chunks` is 1026 (0938 plus the live-profile test). Its first pass is
  `cand AS MATERIALIZED (SELECT c.id, (SELECT sum(q.idf * ts_rank(c.lexical_tsv, q.tsq, 0)) FROM q) AS s1 FROM document_chunks c JOIN documents d ... WHERE <filter> AND c.lexical_tsv @@ $1 ORDER BY s1 DESC, c.id LIMIT NULLIF($27, 0))`:
  every row passing the filter and the OR tsquery is detoasted and scored before the cap; the second pass (exact BM25 over `unnest(lexical_tsv)`) reads the candidates again. The cost is linear in the matches, as in the 1035 leg.
- RED (PGlite, `tests/rag-db/bm25-first-pass-bounded.test.mts`, 3,000 chunks of 600 generated tokens, lexical_tsv out of line, one live profile, statistics built with `rag_lexstats_enable`/`rag_lexstats_rebuild`): a 3-term question matching 2,350 rows touched 20,699 TOAST blocks on the 1026 body, bound 4,540 (`(TOAST x cap / (matches + cap)) x 1.25`); failed on that assertion in both modes. The reference (the 1026 two-pass query written out) equals the function unset.
- Bounded (`rag.bm25_first_pass_limit = '1'`, bound = candidate cap 500), PGlite in memory:
  - 3,000 chunks: 2,350 matches, TOAST 20,699 -> 982 blocks, 258 -> 197 ms, top 75 identical; 400 matches (within the cap): 2,361 -> 787 blocks (pass 1 skipped, every pre-selected row is a candidate), identical rows.
  - 12,000 chunks: 9,400 matches, TOAST 79,930 -> 978 blocks, 521 -> 209 ms, top 75 identical; unset grows linearly, bounded stays flat.
  - `M = '2000'`: 12,764-12,782 blocks (the first pass over 2,000 rows), 240-259 ms.
  - No sequential scan of `document_chunks` in bounded mode (GIN per term).
- Mitigation 1 of the capacity report (drop a high-df token before the call), measured only: dropping the token in 67% of chunks at 12,000 chunks: 511 -> 227 ms but top-75 overlap 57/75 with the full question, and a question of mid-df terms stays unbounded. Not proposed as a default; the bounded first pass covers the growth without discarding terms. If wanted later it belongs in the app's token selection with its own eval gate.
- Paired eval: `npm run test-rag` prechunked and ingest, default settings: PASS, "All paired differences zero: yes" on both tiers. `eval/config/runs/v2-lexical-bm25-on.json` (BM25 served all 571 items), unset vs a session `SET rag.bm25_first_pass_limit = '1'` in the PGlite boot SQL (temporary, not committed): 571 traces identical (timing fields aside); the fixture questions match fewer rows than the cap. (That config's gate FAIL against the default baseline is the same in both runs and pre-existing.)

## Eliminated

- hypothesis: reuse `rag.lexical_candidate_limit` (1035). Rejected: its unset state caps; the brief requires the BM25 default to reproduce today exactly, so a separate setting whose unset state is the 1026 text.
- hypothesis: a new app switch passing the bound as an argument. Rejected for now: a signature change touches the D-14 parity, the app and the overlay tests; the session-setting pattern (1032, 1035) needs neither and gives the same rollback (RESET).
- hypothesis: pre-select by a per-request count of matches per term (as 1035). Not needed: BM25 already holds the stored idf per token (`v_idfs`), so the pre-selection orders by the sum of the stored idf over matched terms, with no extra counting.

## Resolution

- root_cause: the first pass of `rag_bm25_search_chunks` detoasts and `ts_rank`-scores every row matching the OR tsquery before its candidate cap, so its cost grows with the matches (the deferred item of 1035).
- fix: migration `1036_bm25_first_pass_bounded.sql` rebuilds `rag_bm25_search_chunks` on the 1026 body. Session setting `rag.bm25_first_pass_limit`: unset, `0` or not a positive integer runs the 1026 query text unchanged (default = today). A positive M: matches found term by term from the GIN index, ids only, under the unchanged filter text and language test; at most `min(100000, max(M, p_candidate_limit))` of them, largest sum of stored idf first (ties by id), go through the 1026 first pass (skipped when the bound is not above the candidate cap); exact BM25 on the candidates as before. Same signature, grants, security mode, search_path; one new bind position ($32). `hybrid_search_chunks` (1035) untouched.
- verification: `tests/rag-db/bm25-first-pass-bounded.test.mts` 14/14 both modes (RED on 1026); `bm25-filter-parity` extended with the bounded path for every filter case and the access cases (10/10); rag-db batches: bm25-*, lexical-leg-*, identifier-document-filter, lexical-cluster-df-search, live-profile-filter, lexical-dictionary-e2e, access-selective-recall (128 tests, 1 skipped), hybrid-*, ingestion-schema, phase32-columns-checks, schema-equality, *grants*, *search-path* (365 tests, 1 skipped), access-canary-matrix (144); tsc with typegen 0 errors, typecheck:new, check-rag-boundary, check-config, check-language-literals, check-settings-classification; test-rag prechunked and ingest PASS, paired differences zero.
- files_changed: supabase/migrations/1036_bm25_first_pass_bounded.sql, tests/rag-db/bm25-first-pass-bounded.test.mts, tests/rag-db/bm25-filter-parity.test.mts, tests/rag-db/identifier-document-filter.test.mts, tests/rag-db/ingestion-schema.test.mts, tests/rag-db/lexical-cluster-df-search.test.mts, tests/rag-db/phase32-columns-checks.test.mts, AGENTS.md.

## Owner actions (not executed: no hosted database is touched by this session)

Apply on every hosted database that runs lexical search (legal and medical projects), in this order:

1. Precondition: 1026 applied (and 1035, per its own owner actions). 1036 stops with 55000 without the 1026 `rag_bm25_search_chunks`.
2. Apply `supabase/migrations/1035_lexical_leg_bounded_rank.sql` if not yet applied, then `supabase/migrations/1036_bm25_first_pass_bounded.sql` (one transaction; drops and recreates `rag_bm25_search_chunks` with the same signature and grants; no table or index change). With the setting unset nothing changes in results or plans.
3. Optional measurement, inside `BEGIN; SET LOCAL rag.bm25_first_pass_limit = '1'; EXPLAIN (ANALYZE, BUFFERS) SELECT ... FROM rag_bm25_search_chunks(... the worst-case broad question ..., p_lexical_limit => 75, p_candidate_limit => 500); ROLLBACK;` compared with the same call unset (legal: 3.71 s with 1035 for the ts_rank_cd leg's worst case).
4. Turning it on is not part of this fix: it needs an eval gate on the real set (ship check) first. When decided: `ALTER ROLE authenticator SET rag.bm25_first_pass_limit = '<M>'` (or `ALTER DATABASE postgres SET ...`), effective for new PostgREST connections; roll back with `ALTER ROLE authenticator RESET rag.bm25_first_pass_limit`. Check on the hosted project that the role setting of a custom `rag.*` parameter is accepted (the 1032/1035 settings follow the same pattern).

Rollback of the migration: re-run 1026, then 1035 (puts back the 1026 BM25 body and the 1035 hybrid body). Operator rule: after re-running 1026 (or 0932, 0936, 0938, whose rules re-run 1026), re-run 1035 and then 1036.

## Deferred

- Default value of `rag.bm25_first_pass_limit`: needs an eval gate on the real (live) population; fixture questions never exceed the cap, so the fixture gate cannot tell.
- The eval harness has no hook for session settings; a run-config field for `rag.*` settings would let the bounded path be gated in CI.
- AGENTS.md older Phase 4.2/4.3/4.4 lines still name 0936/0938 as the newest search bodies (stale since 1026; noted in 1035's record too).
