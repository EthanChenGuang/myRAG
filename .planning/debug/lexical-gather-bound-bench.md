# Lexical gather bound bench (plan 04-53, migration 1043)

Branch `exec/04-53`. Scripts: `scripts/rag/bench/` (`lexical-scale-setup.sh` schema, `lexical-scale-bench.sh` init/load/index/stats/run/report/overlap/gate, `lexical-scale-run.py` timer, `lexical-scale-gate.py` gate).

pre-registered: 04-53-PLAN.md @ aaee7262f6a244442ef1372b83f22169c8927e07
approach: A+R

Migrations: 1042 (lexstats timeouts, Task 1) and 1043 (bounded gather, both lexical legs). `git diff aaee7262f..HEAD -- 04-53-PLAN.md` was empty before the first gated cell (the gate re-checks it).

## Setup
- Native PostgreSQL 16 on a 4-core, 15 GB RAM VM (cluster on port 5544): `shared_buffers=2GB`, `fsync=off`, `synchronous_commit=off`, `full_page_writes=off`, JIT off, `max_parallel_workers_per_gather=0`, `random_page_cost=1.1`. The harness sets `work_mem` per run (4MB, 7MB, read back with SHOW and stored per cell) and `rag.lexical_candidate_limit`, `rag.bm25_first_pass_limit`, `rag.lexical_gather_limit` explicitly per variant.
- One tenant (`s:default`), one live profile (`legacy`, 30 documents), single-tenant schema from `supabase/single-tenant-setup.sql` plus every migration in order (1042 and 1043 included; `schema-ok`). Same stub as `lexical-leg-scale-bench.md`: apt pgvector has no `halfvec`, so the scratch copy rewrites it (the lexical legs never read an embedding).
- Data: the generator of `lexical-leg-scale-bench.md` (280 pool words plus markers `wlbk0..wlbk19`), 63,000 then 630,000 chunks; GIN built after loading, VACUUM ANALYZE, lexical statistics rebuilt per scale. Load times: 63k load 14 s, GIN 18 s, stats 30 s; 630k load 124 s, GIN 170 s, stats 284 s.
- Queries: tokens `wlbk((2q+j) mod 20)`, j < n, q = 0..4, n = 3, 9, 13. `p_lexical_limit 75`, `p_dense_limit 0`, BM25 `p_candidate_limit 500`, H = 50000.
- Variants: a = hybrid with `rag.lexical_candidate_limit='0'` (1026 text); b = hybrid default (1035); d = BM25 full call (1026 text); e = BM25 with `rag.bm25_first_pass_limit='1'` (1036 bounded); f = b + `rag.lexical_gather_limit='50000'`; g = e + the same.
- Runs, one process at a time, nothing else running during a gated cell: 63k at 4MB and 7MB: b, e, f, g (1 warm-up + 5 timed, median), a and d at 4MB; 630k at 4MB and 7MB: f and g (5 timed), b and e (1 timed, report-only). Ids and scores of the warm-up call and the Sigma hits (sum over the tokens of the chunks matching that token; every chunk passes the full filter here) are stored per cell.

## Deviations
- The gate logic lives in `scripts/rag/bench/lexical-scale-gate.py`, called by `lexical-scale-bench.sh gate` (a bash heredoc could not hold it cleanly); it computes G1-G6 exactly as registered.
- No VOID, no re-run. Statement timeout 300 s (never reached).

## Gate output (verbatim)
```
inputs: H=50000 work_mem=4MB,7MB reps per variant={'a': [5], 'b': [1, 5], 'd': [5], 'e': [1, 5], 'f': [5], 'g': [5]} plan@aaee7262f6a2 head@a05df0cd0a55 approach=A+R
G1: pass
G2: pass
G3: pass
G4: pass
G5: pass
G6: pass (40 cells with Sigma hits <= H compared)
04-53 gate: PASS
```

Verdict: PASS (the line inside the block above).

## Median of the five queries, ms
| scale | work_mem | tokens | (a) ms | (b) ms | (c) ms | (d) ms | (e) ms | (f) ms | (g) ms | matches (min-max) | Sigma hits (min-max) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 63000 | 4MB | 3 | 176 | 80 | n/m | 317 | 148 | 103 | 184 | 6113-42902 | 6113-84604 |
| 63000 | 4MB | 9 | 523 | 113 | n/m | 898 | 195 | 162 | 261 | 9243-58215 | 9243-127977 |
| 63000 | 4MB | 13 | 1100 | 153 | n/m | 1768 | 225 | 221 | 342 | 17125-61277 | 18545-133109 |
| 63000 | 7MB | 3 | n/m | 74 | n/m | n/m | 155 | 99 | 192 | 6113-42902 | 6113-84604 |
| 63000 | 7MB | 9 | n/m | 113 | n/m | n/m | 187 | 163 | 258 | 9243-58215 | 9243-127977 |
| 63000 | 7MB | 13 | n/m | 149 | n/m | n/m | 229 | 224 | 345 | 17125-61277 | 18545-133109 |
| 630000 | 4MB | 3 | n/m | 2328 | n/m | n/m | 2296 | 247 | 396 | 61109-429032 | 61109-846112 |
| 630000 | 4MB | 9 | n/m | 3042 | n/m | n/m | 2902 | 277 | 433 | 92429-582134 | 92429-1279799 |
| 630000 | 4MB | 13 | n/m | 5466 | n/m | n/m | 4879 | 309 | 471 | 171267-612774 | 185450-1331130 |
| 630000 | 7MB | 3 | n/m | 716 | n/m | n/m | 712 | 251 | 378 | 61109-429032 | 61109-846112 |
| 630000 | 7MB | 9 | n/m | 1143 | n/m | n/m | 993 | 283 | 433 | 92429-582134 | 92429-1279799 |
| 630000 | 7MB | 13 | n/m | 4732 | n/m | n/m | 4895 | 319 | 479 | 171267-612774 | 185450-1331130 |

## Per cell (ms; b and e at 630k are one timed run, report-only)
| scale | work_mem | tokens | q | matches | Sigma hits | (b) 1035 | (e) 1036 bounded | (f) 1043 hybrid | (g) 1043 BM25 |
|---|---|---|---|---|---|---|---|---|---|
| 63000 | 4MB | 3 | q0 | 42902 | 84604 | 269.8 | 294.7 | 248.0 | 366.2 |
| 63000 | 4MB | 3 | q1 | 24698 | 43858 | 140.7 | 206.5 | 202.8 | 272.6 |
| 63000 | 4MB | 3 | q2 | 15263 | 22743 | 80.1 | 148.0 | 102.9 | 184.1 |
| 63000 | 4MB | 3 | q3 | 10370 | 11790 | 44.9 | 134.7 | 62.5 | 146.1 |
| 63000 | 4MB | 3 | q4 | 6113 | 6113 | 25.9 | 122.1 | 38.8 | 128.2 |
| 63000 | 4MB | 9 | q0 | 58215 | 127977 | 371.1 | 399.0 | 288.7 | 402.5 |
| 63000 | 4MB | 9 | q1 | 38284 | 66344 | 215.5 | 250.8 | 294.3 | 420.8 |
| 63000 | 4MB | 9 | q2 | 25500 | 34400 | 112.7 | 195.1 | 162.1 | 260.5 |
| 63000 | 4MB | 9 | q3 | 16413 | 17833 | 66.3 | 149.4 | 93.5 | 180.4 |
| 63000 | 4MB | 9 | q4 | 9243 | 9243 | 39.0 | 124.4 | 67.6 | 154.2 |
| 63000 | 4MB | 13 | q0 | 61277 | 133109 | 414.0 | 433.5 | 317.5 | 482.3 |
| 63000 | 4MB | 13 | q1 | 40948 | 69008 | 230.6 | 284.1 | 321.7 | 494.1 |
| 63000 | 4MB | 13 | q2 | 26877 | 35777 | 119.9 | 205.2 | 173.2 | 291.0 |
| 63000 | 4MB | 13 | q3 | 17125 | 18545 | 76.0 | 169.9 | 112.4 | 217.2 |
| 63000 | 4MB | 13 | q4 | 43594 | 47362 | 153.0 | 225.1 | 221.1 | 341.8 |
| 63000 | 7MB | 3 | q0 | 42902 | 84604 | 236.5 | 274.7 | 234.1 | 389.6 |
| 63000 | 7MB | 3 | q1 | 24698 | 43858 | 135.1 | 215.0 | 189.5 | 278.3 |
| 63000 | 7MB | 3 | q2 | 15263 | 22743 | 73.9 | 154.8 | 98.7 | 191.5 |
| 63000 | 7MB | 3 | q3 | 10370 | 11790 | 42.3 | 128.7 | 65.5 | 150.5 |
| 63000 | 7MB | 3 | q4 | 6113 | 6113 | 25.6 | 124.2 | 37.6 | 128.4 |
| 63000 | 7MB | 9 | q0 | 58215 | 127977 | 371.5 | 396.4 | 272.2 | 429.1 |
| 63000 | 7MB | 9 | q1 | 38284 | 66344 | 195.2 | 268.6 | 285.3 | 427.1 |
| 63000 | 7MB | 9 | q2 | 25500 | 34400 | 113.1 | 186.6 | 162.5 | 257.7 |
| 63000 | 7MB | 9 | q3 | 16413 | 17833 | 70.0 | 148.6 | 96.5 | 181.5 |
| 63000 | 7MB | 9 | q4 | 9243 | 9243 | 46.2 | 130.5 | 64.2 | 151.6 |
| 63000 | 7MB | 13 | q0 | 61277 | 133109 | 395.3 | 405.6 | 313.3 | 535.6 |
| 63000 | 7MB | 13 | q1 | 40948 | 69008 | 206.4 | 279.9 | 317.7 | 513.3 |
| 63000 | 7MB | 13 | q2 | 26877 | 35777 | 114.1 | 202.7 | 184.3 | 304.4 |
| 63000 | 7MB | 13 | q3 | 17125 | 18545 | 71.2 | 174.2 | 108.3 | 252.6 |
| 63000 | 7MB | 13 | q4 | 43594 | 47362 | 148.8 | 228.7 | 223.9 | 344.7 |
| 630000 | 4MB | 3 | q0 | 429032 | 846112 | 11570.4 | 11791.0 | 708.4 | 838.6 |
| 630000 | 4MB | 3 | q1 | 246990 | 438625 | 6107.8 | 6143.2 | 669.9 | 792.8 |
| 630000 | 4MB | 3 | q2 | 152617 | 227384 | 2327.7 | 2296.2 | 235.1 | 366.7 |
| 630000 | 4MB | 3 | q3 | 103694 | 117877 | 411.5 | 443.5 | 236.4 | 396.3 |
| 630000 | 4MB | 3 | q4 | 61109 | 61109 | 226.9 | 277.2 | 247.2 | 375.2 |
| 630000 | 4MB | 9 | q0 | 582134 | 1279799 | 16122.3 | 15919.3 | 293.4 | 444.2 |
| 630000 | 4MB | 9 | q1 | 382863 | 663448 | 7425.5 | 7438.8 | 277.3 | 424.8 |
| 630000 | 4MB | 9 | q2 | 254982 | 343932 | 3042.4 | 2901.5 | 268.8 | 443.7 |
| 630000 | 4MB | 9 | q3 | 164112 | 178295 | 635.6 | 579.8 | 275.4 | 432.6 |
| 630000 | 4MB | 9 | q4 | 92429 | 92429 | 304.4 | 362.0 | 296.3 | 429.2 |
| 630000 | 4MB | 13 | q0 | 612774 | 1331130 | 16523.1 | 15998.4 | 304.3 | 471.8 |
| 630000 | 4MB | 13 | q1 | 409474 | 690059 | 7878.9 | 7375.5 | 330.3 | 470.5 |
| 630000 | 4MB | 13 | q2 | 268778 | 357728 | 3230.8 | 2989.1 | 308.4 | 470.0 |
| 630000 | 4MB | 13 | q3 | 171267 | 185450 | 634.4 | 624.3 | 309.2 | 470.2 |
| 630000 | 4MB | 13 | q4 | 435941 | 473611 | 5466.4 | 4879.2 | 333.4 | 492.0 |
| 630000 | 7MB | 3 | q0 | 429032 | 846112 | 10375.2 | 10043.2 | 641.8 | 774.6 |
| 630000 | 7MB | 3 | q1 | 246990 | 438625 | 4416.4 | 4415.1 | 251.4 | 372.2 |
| 630000 | 7MB | 3 | q2 | 152617 | 227384 | 716.2 | 712.2 | 233.8 | 365.9 |
| 630000 | 7MB | 3 | q3 | 103694 | 117877 | 438.3 | 435.1 | 256.5 | 387.5 |
| 630000 | 7MB | 3 | q4 | 61109 | 61109 | 191.5 | 261.1 | 251.0 | 378.3 |
| 630000 | 7MB | 9 | q0 | 582134 | 1279799 | 13196.4 | 12545.3 | 274.6 | 433.4 |
| 630000 | 7MB | 9 | q1 | 382863 | 663448 | 5445.0 | 5058.7 | 268.2 | 450.2 |
| 630000 | 7MB | 9 | q2 | 254982 | 343932 | 1142.5 | 992.8 | 282.6 | 420.5 |
| 630000 | 7MB | 9 | q3 | 164112 | 178295 | 591.0 | 616.2 | 290.1 | 427.9 |
| 630000 | 7MB | 9 | q4 | 92429 | 92429 | 306.2 | 335.4 | 296.4 | 441.4 |
| 630000 | 7MB | 13 | q0 | 612774 | 1331130 | 13509.8 | 13065.2 | 318.6 | 481.6 |
| 630000 | 7MB | 13 | q1 | 409474 | 690059 | 5667.3 | 5499.2 | 310.1 | 471.0 |
| 630000 | 7MB | 13 | q2 | 268778 | 357728 | 1129.4 | 1155.9 | 308.1 | 478.8 |
| 630000 | 7MB | 13 | q3 | 171267 | 185450 | 563.0 | 667.8 | 322.1 | 476.7 |
| 630000 | 7MB | 13 | q4 | 435941 | 473611 | 4731.5 | 4894.9 | 323.1 | 512.9 |

## Report-only
- Cells within the 400 ms v2 search stage budget: f 63k 15/15 (4MB) and 15/15 (7MB); f 630k 13/15 (4MB) and 14/15 (7MB); g 63k 11/15 and 11/15; g 630k 3/15 and 4/15.
- 630k overlap, top-75 ids (identical at 4MB and 7MB). f vs b: 3 tokens q0-q4 75, 75, 13, 75, 75; 9 tokens 0, 0, 0, 75, 75; 13 tokens 0, 0, 75, 75, 75. g vs e: 3 tokens 75, 75, 13, 75, 75; 9 tokens 0, 0, 0, 0, 75; 13 tokens 0, 0, 0, 75, 75. The broad questions diverge from 1035/1036 above the bound (Deferred Open Question 5 of the plan); a cell at 75 with Sigma hits above H is truncated yet keeps the same set.
- 63k overlap with the 1026 bodies (4MB). f vs a: 3 tokens 70, 62, 75, 75, 15; 9 tokens 0, 3, 75, 0, 0; 13 tokens 0, 3, 0, 0, 0 (the 1035 cap itself diverges from 1026 there: f equals b on all 15 cells). g vs d: 3 tokens 71, 62, 75, 75, 75; 9 and 13 tokens 75 on every cell.
- 63k overlap f vs b and g vs e: 75/75 on all 15 cells at 4MB and at 7MB (G4, G5).

## Raw overlap tables (`overlap <variant> <reference> [scale] [work_mem]`: scale, work_mem, tokens, q, intersect/75, Sigma hits)
```
== f b 630000
| 630000 | 4MB | 3 | q0 | 75/75 | 846112 |
| 630000 | 4MB | 3 | q1 | 75/75 | 438625 |
| 630000 | 4MB | 3 | q2 | 13/75 | 227384 |
| 630000 | 4MB | 3 | q3 | 75/75 | 117877 |
| 630000 | 4MB | 3 | q4 | 75/75 | 61109 |
| 630000 | 4MB | 9 | q0 | 0/75 | 1279799 |
| 630000 | 4MB | 9 | q1 | 0/75 | 663448 |
| 630000 | 4MB | 9 | q2 | 0/75 | 343932 |
| 630000 | 4MB | 9 | q3 | 75/75 | 178295 |
| 630000 | 4MB | 9 | q4 | 75/75 | 92429 |
| 630000 | 4MB | 13 | q0 | 0/75 | 1331130 |
| 630000 | 4MB | 13 | q1 | 0/75 | 690059 |
| 630000 | 4MB | 13 | q2 | 75/75 | 357728 |
| 630000 | 4MB | 13 | q3 | 75/75 | 185450 |
| 630000 | 4MB | 13 | q4 | 75/75 | 473611 |
| 630000 | 7MB | 3 | q0 | 75/75 | 846112 |
| 630000 | 7MB | 3 | q1 | 75/75 | 438625 |
| 630000 | 7MB | 3 | q2 | 13/75 | 227384 |
| 630000 | 7MB | 3 | q3 | 75/75 | 117877 |
| 630000 | 7MB | 3 | q4 | 75/75 | 61109 |
| 630000 | 7MB | 9 | q0 | 0/75 | 1279799 |
| 630000 | 7MB | 9 | q1 | 0/75 | 663448 |
| 630000 | 7MB | 9 | q2 | 0/75 | 343932 |
| 630000 | 7MB | 9 | q3 | 75/75 | 178295 |
| 630000 | 7MB | 9 | q4 | 75/75 | 92429 |
| 630000 | 7MB | 13 | q0 | 0/75 | 1331130 |
| 630000 | 7MB | 13 | q1 | 0/75 | 690059 |
| 630000 | 7MB | 13 | q2 | 75/75 | 357728 |
| 630000 | 7MB | 13 | q3 | 75/75 | 185450 |
| 630000 | 7MB | 13 | q4 | 75/75 | 473611 |
== g e 630000
| 630000 | 4MB | 3 | q0 | 75/75 | 846112 |
| 630000 | 4MB | 3 | q1 | 75/75 | 438625 |
| 630000 | 4MB | 3 | q2 | 13/75 | 227384 |
| 630000 | 4MB | 3 | q3 | 75/75 | 117877 |
| 630000 | 4MB | 3 | q4 | 75/75 | 61109 |
| 630000 | 4MB | 9 | q0 | 0/75 | 1279799 |
| 630000 | 4MB | 9 | q1 | 0/75 | 663448 |
| 630000 | 4MB | 9 | q2 | 0/75 | 343932 |
| 630000 | 4MB | 9 | q3 | 0/75 | 178295 |
| 630000 | 4MB | 9 | q4 | 75/75 | 92429 |
| 630000 | 4MB | 13 | q0 | 0/75 | 1331130 |
| 630000 | 4MB | 13 | q1 | 0/75 | 690059 |
| 630000 | 4MB | 13 | q2 | 0/75 | 357728 |
| 630000 | 4MB | 13 | q3 | 75/75 | 185450 |
| 630000 | 4MB | 13 | q4 | 75/75 | 473611 |
| 630000 | 7MB | 3 | q0 | 75/75 | 846112 |
| 630000 | 7MB | 3 | q1 | 75/75 | 438625 |
| 630000 | 7MB | 3 | q2 | 13/75 | 227384 |
| 630000 | 7MB | 3 | q3 | 75/75 | 117877 |
| 630000 | 7MB | 3 | q4 | 75/75 | 61109 |
| 630000 | 7MB | 9 | q0 | 0/75 | 1279799 |
| 630000 | 7MB | 9 | q1 | 0/75 | 663448 |
| 630000 | 7MB | 9 | q2 | 0/75 | 343932 |
| 630000 | 7MB | 9 | q3 | 0/75 | 178295 |
| 630000 | 7MB | 9 | q4 | 75/75 | 92429 |
| 630000 | 7MB | 13 | q0 | 0/75 | 1331130 |
| 630000 | 7MB | 13 | q1 | 0/75 | 690059 |
| 630000 | 7MB | 13 | q2 | 0/75 | 357728 |
| 630000 | 7MB | 13 | q3 | 75/75 | 185450 |
| 630000 | 7MB | 13 | q4 | 75/75 | 473611 |
== f a 63000 4MB
| 63000 | 4MB | 3 | q0 | 70/75 | 84604 |
| 63000 | 4MB | 3 | q1 | 62/75 | 43858 |
| 63000 | 4MB | 3 | q2 | 75/75 | 22743 |
| 63000 | 4MB | 3 | q3 | 75/75 | 11790 |
| 63000 | 4MB | 3 | q4 | 15/75 | 6113 |
| 63000 | 4MB | 9 | q0 | 0/75 | 127977 |
| 63000 | 4MB | 9 | q1 | 3/75 | 66344 |
| 63000 | 4MB | 9 | q2 | 75/75 | 34400 |
| 63000 | 4MB | 9 | q3 | 0/75 | 17833 |
| 63000 | 4MB | 9 | q4 | 0/75 | 9243 |
| 63000 | 4MB | 13 | q0 | 0/75 | 133109 |
| 63000 | 4MB | 13 | q1 | 3/75 | 69008 |
| 63000 | 4MB | 13 | q2 | 0/75 | 35777 |
| 63000 | 4MB | 13 | q3 | 0/75 | 18545 |
| 63000 | 4MB | 13 | q4 | 0/75 | 47362 |
== g d 63000 4MB
| 63000 | 4MB | 3 | q0 | 71/75 | 84604 |
| 63000 | 4MB | 3 | q1 | 62/75 | 43858 |
| 63000 | 4MB | 3 | q2 | 75/75 | 22743 |
| 63000 | 4MB | 3 | q3 | 75/75 | 11790 |
| 63000 | 4MB | 3 | q4 | 75/75 | 6113 |
| 63000 | 4MB | 9 | q0 | 75/75 | 127977 |
| 63000 | 4MB | 9 | q1 | 75/75 | 66344 |
| 63000 | 4MB | 9 | q2 | 75/75 | 34400 |
| 63000 | 4MB | 9 | q3 | 75/75 | 17833 |
| 63000 | 4MB | 9 | q4 | 75/75 | 9243 |
| 63000 | 4MB | 13 | q0 | 75/75 | 133109 |
| 63000 | 4MB | 13 | q1 | 75/75 | 69008 |
| 63000 | 4MB | 13 | q2 | 75/75 | 35777 |
| 63000 | 4MB | 13 | q3 | 75/75 | 18545 |
| 63000 | 4MB | 13 | q4 | 75/75 | 47362 |
```
