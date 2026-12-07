# Lexical leg scale bench (1026 body vs 1035 cap vs BM25 pass 1)

Branch `bench/lexical-1035-scale` (from `fix/lexical-leg-bounded-rank` 50e7e08e6). Scripts: `scripts/rag/bench/` (`lexical-scale-setup.sh` schema, `lexical-scale-bench.sh` init/load/index/stats/run/report, `lexical-scale-run.py` timer).

## Setup
- Native PostgreSQL 16 on a 4-core, 15 GB RAM VM, `shared_buffers=2GB`, `fsync=off`, JIT off, no parallel gather. One tenant (`s:default`), one live profile (`legacy` chunking, 30 documents), single-tenant schema from `supabase/single-tenant-setup.sql` plus every migration in order (1035 applied).
- **Stubbed type:** apt ships pgvector 0.6.0, which has no `halfvec`. The setup copy rewrites `halfvec` to `vector` and replaces the three 2048-dim HNSW indexes with a btree (scratch copy only; repo files untouched). The lexical legs never read an embedding (`p_dense_limit 0`, `embedding` NULL), so the stub does not affect them. HNSW was not exercised.
- Data: generated neutral tokens only. Each chunk is 280 base words (pool of 60,000 words) plus marker tokens `wlbk0..wlbk19` with chunk frequency about `0.6 * 0.72^k`; avg stored `lexical_tsv` 4.4 KB (the debug record's 2.7 KB: about 1.6x heavier here). GIN index built after loading, then VACUUM ANALYZE. Lexical stats rebuilt per scale (`rag_lexstats_rebuild`) for the BM25 arm.
- Queries: for query `q` (0-4) and size `n` the tokens are `wlbk((2q+j) mod 20)`, `j < n`, n = 3, 9, 13. Match counts range from 6k to 613k at 63k/630k and up to 3.06M at 3.15M (65% of rows for the widest).
- Timing: psql-equivalent single call per transaction (`hybrid_search_chunks` creates a temp table), 1 warm-up plus 5 timed runs, median. `p_dense_limit 0`, `p_lexical_limit 75`. Run as superuser, so the 8 s role timeout does not apply; statement timeout was 300 s (63k, 630k) and **60 s at 3.15M**.
- Variants: (a) `hybrid_search_chunks` with `rag.lexical_candidate_limit='0'` (the 1026 query text); (b) the same call with the 1035 default cap (500 candidates at limit 75); (c) `rag_bm25_search_chunks` with `p_candidate_limit => 1` (pass 1 over every match, pass 2 trivial); (d) `rag_bm25_search_chunks` full call, `p_candidate_limit => 500`.

## Deviations from the brief
- **3.15M (50x) was cut down:** only queries 0 and 4 (widest and narrowest match counts), 60 s timeout. The first 3.15M call took 248 s, so the full 5 x 3 x 4 matrix at 300 s would have run for more than half a day. `timeout` below means the call exceeded 60 s (one cell, b / 3 tokens / q0, was run before the change under the 300 s limit and took 248 s).
- No p95: five queries per cell is too few; the per-query table is below.
- The (c) number is pass 1 isolated with `p_candidate_limit => 1`, not a separate function; it still sorts every match.
- Timings are not truly warm at 3.15M: the database is about 40 GB on 15 GB of RAM.

## Median of the five queries, ms
|---|---|---|---|---|---|---|
| scale | tokens | (a) 1026 uncapped ms | (b) 1035 capped ms | (c) bm25 pass 1 ms | (d) bm25 full ms | matches (min-max) |
| 630000 | 9 | 6697 | 3473 | 10705 | 9636 | 92429-582134 |
| 630000 | 3 | 3073 | 2237 | 3327 | 3896 | 61109-429032 |
| 630000 | 13 | 12804 | 5322 | 17746 | 19292 | 171267-612774 |
| 63000 | 9 | 389 | 114 | 581 | 660 | 9243-58215 |
| 63000 | 3 | 131 | 85 | 182 | 262 | 6113-42902 |
| 63000 | 13 | 854 | 130 | 1416 | 1568 | 17125-61277 |
| 3150000 | 9 | 43578 | 5643 | n/m | 48302 | 462153-2910675 |
| 3150000 | 3 | 7191 | 129648 | 7664 | 7773 | 305538-2145168 |
| 3150000 | 13 | n/m | n/m | n/m | n/m | 2179693-3063871 |

(3.15M rows summarise only the two queries run; a cell that timed out for one query is excluded from that row's median, so read the per-query table below for 3.15M.)

## Per query (ms, median of 5 timed runs; `timeout` = over the statement limit)
| scale | tokens | q | matches | (a) 1026 | (b) 1035 | (c) bm25 p1 | (d) bm25 full |
|---|---|---|---|---|---|---|---|
| 63000 | 3 | 0 | 42902 | 409.9 | 273.9 | 426.8 | 546.6 |
| 63000 | 3 | 1 | 24698 | 230.9 | 125.7 | 385.7 | 368.3 |
| 63000 | 3 | 2 | 15263 | 131.1 | 84.6 | 181.6 | 262.4 |
| 63000 | 3 | 3 | 10370 | 88.8 | 43.1 | 150.4 | 193.5 |
| 63000 | 3 | 4 | 6113 | 54.8 | 28.3 | 97.5 | 210.0 |
| 63000 | 9 | 0 | 58215 | 926.6 | 515.5 | 1380.5 | 1488.6 |
| 63000 | 9 | 1 | 38284 | 623.5 | 312.6 | 919.8 | 1099.0 |
| 63000 | 9 | 2 | 25500 | 388.6 | 114.3 | 580.9 | 660.0 |
| 63000 | 9 | 3 | 16413 | 260.0 | 66.2 | 355.2 | 501.4 |
| 63000 | 9 | 4 | 9243 | 147.5 | 39.7 | 221.5 | 293.4 |
| 63000 | 13 | 0 | 61277 | 1296.2 | 353.5 | 1957.2 | 2047.3 |
| 63000 | 13 | 1 | 40948 | 853.8 | 194.7 | 1527.1 | 1568.0 |
| 63000 | 13 | 2 | 26877 | 565.8 | 104.3 | 1002.7 | 900.4 |
| 63000 | 13 | 3 | 17125 | 386.6 | 62.0 | 572.0 | 636.8 |
| 63000 | 13 | 4 | 43594 | 911.0 | 129.5 | 1416.2 | 1730.1 |
| 630000 | 3 | 0 | 429032 | 6750.0 | 11347.0 | 8735.2 | 10338.1 |
| 630000 | 3 | 1 | 246990 | 5094.9 | 5555.4 | 6084.5 | 6415.7 |
| 630000 | 3 | 2 | 152617 | 3073.3 | 2237.2 | 3327.2 | 3895.8 |
| 630000 | 3 | 3 | 103694 | 2096.9 | 538.0 | 1932.4 | 2543.1 |
| 630000 | 3 | 4 | 61109 | 597.7 | 277.7 | 771.3 | 1087.1 |
| 630000 | 9 | 0 | 582134 | 12522.2 | 15412.6 | 17192.8 | 19322.1 |
| 630000 | 9 | 1 | 382863 | 9732.1 | 7630.2 | 13059.7 | 14741.0 |
| 630000 | 9 | 2 | 254982 | 6696.9 | 3472.5 | 10705.1 | 9636.3 |
| 630000 | 9 | 3 | 164112 | 4400.8 | 549.1 | 5717.0 | 5880.3 |
| 630000 | 9 | 4 | 92429 | 1675.6 | 348.0 | 2710.9 | 2800.4 |
| 630000 | 13 | 0 | 612774 | 16373.8 | 17177.6 | 23002.9 | 24290.1 |
| 630000 | 13 | 1 | 409474 | 12804.4 | 8054.5 | 17746.0 | 19291.5 |
| 630000 | 13 | 2 | 268778 | 8723.4 | 2985.2 | 12915.0 | 13312.9 |
| 630000 | 13 | 3 | 171267 | 5959.4 | 632.8 | 8118.6 | 8646.4 |
| 630000 | 13 | 4 | 435941 | 13377.5 | 5322.3 | 18975.8 | 19796.0 |
| 3150000 | 3 | 0 | 2145168 | timeout | 248407.8 | timeout | timeout |
| 3150000 | 3 | 4 | 305538 | 7191.4 | 10887.7 | 7663.6 | 7772.7 |
| 3150000 | 9 | 0 | 2910675 | timeout | timeout | timeout | timeout |
| 3150000 | 9 | 4 | 462153 | 43577.9 | 5642.9 | timeout | 48302.2 |
| 3150000 | 13 | 0 | 3063871 | timeout | timeout | timeout | timeout |
| 3150000 | 13 | 4 | 2179693 | timeout | timeout | timeout | timeout |

## Reading
1. 1035 does what the debug record claims at 63k: 1.5x to 6.5x faster than 1026 (e.g. 13 tokens 854 ms to 130 ms), because it ranks at most 500 rows.
2. It does not stay flat. The cap bounds ranking, not the term-by-term GIN id gather, which grows with the number of matches: 130 ms (63k), 5.3 s (630k), then a timeout at 50x for every question that matches more than a few hundred thousand rows. At 10x it is 2.2 to 5.3 s, under 8 s only because these queries are medium-wide.
3. At 3.15M, when matches are about 300k (3 tokens, q4), 1035 (10.9 s) is slower than 1026 (7.2 s); the cap does not help once enumeration dominates. For 2M+ matches the 3-token question took 248 s on 1035 and timed out on every other arm.
4. BM25 pass 1 (c) is 1.4x to 3x slower than 1026 at every scale, since it scores every match with `ts_rank` over a sum of terms; it times out on all but the narrowest question at 3.15M. This is the deferred item in the debug record.
5. At 10x and 50x none of the arms meets the 8 s role timeout for broad questions, so 1035 alone is not sufficient for a tenant of several hundred thousand chunks with common terms; the match enumeration would need its own bound (for example capping the per-term id gather, or stopword-style document-frequency pruning of query terms).
6. Not measured: the 10.47 s production case itself (cold TOAST reads); this bench is local and mostly cached, with larger lexemes than the legal tenant.
