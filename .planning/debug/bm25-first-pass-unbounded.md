---
status: investigating
trigger: "Follow-up of lexical-leg-unbounded-rank (1035, deferred item). rag_bm25_search_chunks (RAG_LEXICAL_SCORING=bm25) still scores every OR-match in its first pass (sum(idf * ts_rank) over all matches, then the min(2000, max(500, 5 x limit)) candidate cap), so it grows linearly with the matches. Capacity report (exec/quick-retrieval-capacity, 261206-rcap): BM25 1.5-1.9x the ts_rank_cd leg, 400 ms budget crossed near 10k live chunks. On the legal project a worst-case broad question still takes 3.71 s with 1035."
created: 2026-12-06
updated: 2026-12-06
---

## Symptoms

- expected: the BM25 lexical leg reads a bounded number of lexical_tsv values per call, whatever the match count.
- actual: pass 1 (`cand`) detoasts and `ts_rank`s every row matching the OR tsquery before `LIMIT p_candidate_limit`; cost grows with the matches.
- repro (no hosted DB): PGlite, synthetic one-profile tenant with out-of-line lexical_tsv (`tests/rag-db/bm25-first-pass-bounded.test.mts`).

## Current Focus

- hypothesis: the pass-1 score over every match is the cost (same root cause as 1035); a term-by-term GIN pre-selection, ids only, ordered by the stored idf, bounds it.
- next_action: RED test, then migration 1036.

## Evidence

## Eliminated

## Resolution
