# 04-57 lexical floor bench (BM25 p95 floor, H sweep, pg_stats term order)

Plan `.planning/phases/04-hybrid-retrieval-reranking-calibrated-refusal/04-57-PLAN.md` (revision D-35: arm P only). Registration
`scripts/rag/bench/lexical-floor-gate.json`, committed alone at `8d15c39ddcfc2d22f6613055314fb3f1f2b37b8f` before any timed run. Migration 1060
reserved at `5b0d4af06` (header-only). Local PG16.15 + pgvector (apt) on port 5544, 4 cores, 15 GB RAM: shared_buffers 2GB, fsync off, JIT
off, max_parallel_workers_per_gather 0, random_page_cost 1.1, pg_stat_statements preloaded (track none by default, `all` in the profile
session only). Multi-tenant template `lsx_tmpl` with every migration of the execution base (1059 and 1062 applied, no
`lexical_gather_term_order` row); the harness asserts the term-order setting is empty and the row absent before every call (arm P).
Synthetic neutral tokens only; no hosted database, no setting written on any site, no paid call.

Harness: `lexical-scale-cell.py floor` (cells), `lexical-floor-profile.py` (profile), `lexical-floor-run.sh` (runner, one cell at a time),
`lexical-scale-gate.py floor` (evaluator in `lexical-floor-gate.py`).

## Task 1: profile of one call per leg (H 50000, 4MB, arm P)

Roles from pg_stat_statements per call (75 calls per leg: 3 token counts x 5 queries x 5), split by the auto_explain ratios of one call per
token count and query (registration key `profile`). Server time (pg_stat_statements exec time of the top-level call), not client time.

S1 BM25, H 50000, 4MB, 75 calls (3 token counts x 5 queries x 5), server time p50 180.8 ms, p95 381.7 ms; gathered terms per call median 9; heap blocks per gathered row 0.981 (415564 blocks / 423594 rows, split pass)

| role | p50 ms | share of p50 | p95 ms | share of p95 |
|---|---|---|---|---|
| stats_reads | 0.1 | 0.0% | 0.1 | 0.0% |
| gather.bitmap | 1.8 | 1.0% | 5.1 | 1.3% |
| gather.heap | 32.0 | 17.7% | 65.8 | 17.2% |
| gather.rest | 11.5 | 6.4% | 23.4 | 6.1% |
| first_pass | 23.9 | 13.2% | 143.8 | 37.7% |
| scoring | 71.8 | 39.7% | 92.1 | 24.1% |
| projection | 0.2 | 0.1% | 0.4 | 0.1% |
| other_setup | 16.8 | 9.3% | 35.6 | 9.3% |
| plpgsql | 14.0 | 7.7% | 21.6 | 5.7% |

S1 TSR, H 50000, 4MB, 75 calls (3 token counts x 5 queries x 5), server time p50 117.3 ms, p95 275.2 ms; gathered terms per call median 9; heap blocks per gathered row 0.978 (456468 blocks / 466524 rows, split pass)

| role | p50 ms | share of p50 | p95 ms | share of p95 |
|---|---|---|---|---|
| stats_reads | 0.0 | 0.0% | 0.0 | 0.0% |
| gather.bitmap | 2.2 | 1.8% | 5.2 | 1.9% |
| gather.heap | 33.0 | 28.2% | 79.0 | 28.7% |
| gather.rest | 13.5 | 11.5% | 29.3 | 10.7% |
| first_pass | 2.6 | 2.2% | 33.0 | 12.0% |
| scoring | 28.8 | 24.5% | 95.7 | 34.8% |
| projection | 0.3 | 0.2% | 0.3 | 0.1% |
| other_setup | 15.6 | 13.3% | 38.9 | 14.1% |
| plpgsql | 15.8 | 13.5% | 22.1 | 8.0% |

S1: avg(pg_column_size(c.*)) over the caller's live rows 6153 bytes; pg_relation_size / reltuples 4096 bytes (184328192 / 45000)

S3 BM25, H 50000, 4MB, 75 calls (3 token counts x 5 queries x 5), server time p50 313.1 ms, p95 475.7 ms; gathered terms per call median 8; heap blocks per gathered row 0.991 (629202 blocks / 634830 rows, split pass)

| role | p50 ms | share of p50 | p95 ms | share of p95 |
|---|---|---|---|---|
| stats_reads | 0.1 | 0.0% | 0.1 | 0.0% |
| gather.bitmap | 3.7 | 1.2% | 13.8 | 2.9% |
| gather.heap | 62.3 | 19.9% | 146.1 | 30.7% |
| gather.rest | 22.5 | 7.2% | 29.8 | 6.3% |
| first_pass | 86.8 | 27.7% | 147.9 | 31.1% |
| scoring | 74.5 | 23.8% | 91.8 | 19.3% |
| projection | 0.3 | 0.1% | 0.4 | 0.1% |
| other_setup | 34.5 | 11.0% | 38.3 | 8.0% |
| plpgsql | 14.0 | 4.5% | 21.2 | 4.5% |

S3 TSR, H 50000, 4MB, 75 calls (3 token counts x 5 queries x 5), server time p50 195.4 ms, p95 366.3 ms; gathered terms per call median 8; heap blocks per gathered row 0.991 (629202 blocks / 634830 rows, split pass)

| role | p50 ms | share of p50 | p95 ms | share of p95 |
|---|---|---|---|---|
| stats_reads | 0.0 | 0.0% | 0.0 | 0.0% |
| gather.bitmap | 4.0 | 2.1% | 12.1 | 3.3% |
| gather.heap | 62.6 | 32.0% | 150.9 | 41.2% |
| gather.rest | 22.5 | 11.5% | 30.2 | 8.2% |
| first_pass | 34.3 | 17.5% | 39.8 | 10.9% |
| scoring | 48.0 | 24.6% | 100.6 | 27.5% |
| projection | 0.3 | 0.2% | 0.4 | 0.1% |
| other_setup | 15.0 | 7.7% | 33.3 | 9.1% |
| plpgsql | 15.8 | 8.1% | 22.0 | 6.0% |

S3: avg(pg_column_size(c.*)) over the caller's live rows 6154 bytes; pg_relation_size / reltuples 4096 bytes (552968192 / 135002)

Reading of the profile:
- The heap row is wide: about 6.15 KB per caller row (`pg_column_size`), 4,096 heap bytes per tuple on disk (`fillfactor = 50`, so about one
  row per 8 KB page), and the gather reads about 0.98 to 0.99 heap blocks per gathered row: every gathered hit is one heap block.
- At H 50000 the BM25 floor is not one part. Gather (bitmap + heap + rest) is 25% of p50 at S1 and 28% at S3; the exact BM25 scoring of
  the 500 candidates (per-candidate unnest of the tsvector with positions) is 40% at S1 and 24% at S3; the first pass / rescoring of a
  truncated call (hit pairs, pre0 over min(H, 4 x cap) = 2,000 rows, pre with `tsvector_to_array`) is 13% at S1 and 28% at S3 and is the
  largest part of p95 (37% at S1); `other_setup` is mostly one statement outside C-a..C-d, the re-sort of the gathered (term, id) pairs into
  the 1036 token order (38 ms of a 373 ms S3 call); `stats_reads` is 0.0%.

## Task 3: cuts

Registered share rule (S1, BM25, 4MB, H 50000, share of p50): C-a -> stats_reads 0.0% (not eligible); C-b -> gather.heap 17.7% (eligible);
C-c -> gather.rest + gather.heap 24.1% (eligible); C-d -> first_pass 13.2% (not eligible).

Bound on what C-b and C-c can remove (auto_explain exclusive node times of every gather plan of the split pass, over the top-level time of
the same calls; auto_explain per-row timing inflates small per-row nodes, so these are upper bounds):

| cell | calls (ms) | gather (ms) | C-b: semi-join over `jsonb_each_text($24)` (Hash Join, Hash, Function Scan, its SubPlan) | C-c: documents probe (Nested Loop, Memoize, Index Only Scan on documents) |
|---|---|---|---|---|
| S1 | 4109.5 | 1056.1 | 61.9 ms, 1.5% | 111.2 ms, 2.7% |
| S3 | 5859.1 | 1676.1 | 97.4 ms, 1.7% | 164.0 ms, 2.8% |

- The planner already turns the per-row `EXISTS (... jsonb_each_text($24) ...)` into a hashed semi-join over the 6 effective-profile pairs
  (the legacy-fallback SubPlan never runs): removing it outright could lower BM25 p50 by at most about 1.5%.
- C-c keeps the join whenever the built filter text references `d.`; the gather filter of both functions always does (the `$8` language
  arm, the `$9`..`$12` invoice arms and the `$14` lexical-language arm read `d.`), so C-c would leave every real call unchanged; even
  removing the probe outright is at most 2.7%.
- Together at most about 4.2% < the 10% of PF-2, so no identity-preserving form of C-b or C-c can pass PF-2. They are not implemented
  (deviation from Task 3, recorded in the SUMMARY): the plan's rule "if every cut fails PF-2, proceed as for `cuts: none`" is applied on
  the measured upper bound instead of after building a cut whose maximum gain is below the gate.

cuts: none

1060 stays a header-only reserved file (no body); PF-1 and PF-2 do not apply.
