---
slug: phase44-scanned-tenant-stats
status: diagnosed
trigger: "04.4-22 gate (b) FAIL: v2-default-tenant-ingest category:scanned recall_at_10 0.9286 < 0.9800 (pool 1.0000, n 14); en-scanned-001 below the context under tenant statistics. Deferred with it: items reranked to all zeros (04.4-22 SUMMARY: prechunked 22 / 23, ingest 28 / 41)"
found_by: 04.4-22
cause: length_normalization
idf_floor_indicated: true
date: 2026-11-28
branch: exec/04.4-23
base: 8e2ae8c6 (merge of exec/plan-deferred-six 20f6c4a7 with origin/main 3f26dcaf)
mode: diagnosis only (no product, fixture, golden, baseline, threshold, run config or gate-spec change)
report: eval/reports/phase-04.4-local-rerank-diagnosis/diagnosis.json
tool: eval/harness/local-rerank-explain.mts
related:
  - .planning/phases/04.4-true-bm25-lexical-scoring/04.4-22-SUMMARY.md (sections "Outcome", "Negative-idf all-zero frequency")
  - eval/config/phase44-local-rerank-stats-comparison.json (04.4-22 registration, unchanged, not re-run)
  - eval/decisions/04.4-local-rerank-stats.md (not_flipped, unchanged)
---

# `en-scanned-001` below the context under tenant rerank statistics

Two machine-readable lines above are what the follow-up plans read: `cause:` (for 04.4-26) and `idf_floor_indicated:` (for 04.4-24).
The numbers below are copied from the committed report; they hold ids, counts, df, N, lengths, scores and codes only. Terms are named
by their index in the query's token list (t0 to t7).

## Symptom

- 04.4-22 gate (b): `v2-default-tenant-ingest` `category:scanned` `recall_at_10` 0.9286 against pool 1.0000 (n 14). The one item is
  `en-scanned-001`: no hit within the context under tenant statistics, rank 8 under pool statistics.
- Reproduced on the current golden set (prechunked set 11, ingest set 13; the 04.4-22 SUMMARY ran on sets 8 and 10): in the ingest
  mode of the default v2 configuration (`eval/config/runs/v2-default.json`, `RAG_RERANK_LOCAL_STATS` pool or tenant) the gold chunk
  is rank 8 under pool statistics and rank 10 under tenant statistics; the context takes the first 8 reranked candidates.

## Method

`eval/harness/local-rerank-explain.mts` runs the in-process eval for the arm with a recording wrapper around the admin client's `rpc`
(installed through `setRagDepsForTests`; no product file changes). Per item it takes the rerank candidate ids in order from the
`rag_lexical_rerank_stats` call (a pool run reuses the ids of the tenant run of the same mode), the chunk text and section path from the
search rows of the same request, and rebuilds the reranker's inputs with the exported tokenizer and `rerankText`. The rebuilt scores,
computed with the exported `bm25Scores` / `bm25ScoresWithStats` and a per-term decomposition asserted equal to them, reproduce the
traced rerank scores of every item of all four runs (1,056 items per statistics mode; largest absolute difference 0, tolerance 1e-9).
Then one factor of the tenant statistics is changed at a time and the gold chunk's rank is compared with the boundary.

## Evidence

### Single changes (tenant statistics, gold rank against a boundary of 8)

| Change | Gold rank | Inside the boundary |
| --- | --- | --- |
| `idf_nonneg` (ln(1 + (N - df + 0.5) / (df + 0.5))) | 10 | no |
| `pool_avgdl` (pool average length instead of the group's) | 8 | yes |
| `pool_corpus` (pool N and df instead of the group's) | 9 | no |
| `no_df_clamp` (df 0 for a term without a counter) | 10 | no |

One change restores it: `pool_avgdl`. The gold chunk misses the boundary by two places (rank 10 against 8; raw gap to the candidate at
the boundary 0.1499 against a request maximum of 25.5619), so it is not a `boundary_only` case. Its statistics group is its own
(profile `legacy`, language `en`, 337 chunks), so it is not `stats_group`.

### Decomposition under tenant statistics (gold chunk and every candidate that outranks it)

| Rank | Chunk | Raw | Normalized | Length | Group avg length | N (group) | Group language | Matching terms: tf / df / idf / contribution |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `3e967fdd` | 25.5619 | 1.0000 | 29 | 36.4 | 337 | en | t3: 1 / 1 / 5.413 / 5.903; t4: 1 / 1 / 5.413 / 5.903; t5: 1 / 3 / 4.560 / 4.973; t6: 1 / 22 / 2.641 / 2.880; t7: 1 / 1 / 5.413 / 5.903 |
| 2 | `1963f8ef` | 16.3992 | 0.6415 | 28 | 36.4 | 337 | en | t0: 1 / 3 / 4.560 / 5.034; t2: 2 / 4 / 4.306 / 6.330; t5: 1 / 3 / 4.560 / 5.034 |
| 3 | `24df0378` | 14.4028 | 0.5634 | 72 | 36.4 | 337 | en | t1: 1 / 3 / 4.560 / 3.256; t2: 4 / 4 / 4.306 / 6.231; t5: 2 / 3 / 4.560 / 4.916 |
| 4 | `fefcc14b` | 6.5946 | 0.2580 | 35 | 95.0 | 334 | zh | t2: 1 / 2 / 4.890 / 6.595 |
| 5 | `0dc155d2` | 6.3304 | 0.2476 | 28 | 36.4 | 337 | en | t2: 2 / 4 / 4.306 / 6.330 |
| 6 | `5052ff76` | 5.7281 | 0.2241 | 8 | 36.3 | 327 | it | t1: 1 / 6 / 3.901 / 5.728 |
| 7 | `6b6d6bf9` | 5.5895 | 0.2187 | 20 | 36.4 | 337 | en | t0: 1 / 3 / 4.560 / 5.590 |
| 8 | `9801984f` | 5.5895 | 0.2187 | 20 | 36.4 | 337 | en | t0: 1 / 3 / 4.560 / 5.590 |
| 9 | `07ad5e98` | 5.5796 | 0.2183 | 25 | 36.3 | 327 | it | t2: 1 / 2 / 4.869 / 5.580 |
| 10 | `16af6005` (gold) | 5.4396 | 0.2128 | 22 | 36.4 | 337 | en | t1: 1 / 3 / 4.560 / 5.440 |

Under pool statistics the gold chunk is rank 8: raw 3.0297, normalized 0.1437, N 75 (the rerank pool), pool average length 96.8,
t1: tf 1, df 8, idf 2.072. Every matching idf of the ranks 1 to 10 under tenant statistics is positive, and every matching term has a
df counter.

### All-zero items by class (default v2 configuration)

| Mode | Statistics | Golden set | All zero | no_term_overlap | all_negative_idf | mixed | negative_normalized | 04.4-22 impact.json | 04.4-22 SUMMARY |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prechunked | pool | v11 | 22 of 454 | 21 | 0 | 1 | 18 | 22 of 454 (equal) | 22 of 454 |
| prechunked | tenant | v11 | 23 of 454 | 21 | 2 | 0 | 1 | 23 of 454 (equal) | 23 of 454 |
| ingest | pool | v13 | 27 of 602 | 24 | 2 | 1 | 40 | 27 of 602 (equal) | 28 of 602 |
| ingest | tenant | v13 | 41 of 602 | 24 | 2 | 15 | 1 | 41 of 602 (equal) | 41 of 602 |

The counts equal those of the 04.4-22 impact report on the current manifests. The SUMMARY's ingest pool count (28) was taken on ingest
set 10; the golden set has moved since, so the difference of one is reported, not treated as an error. `negative_normalized` (items with
a score below zero beside a positive maximum) is report-only. No count of all-zero items under another idf form was computed (D-61).

## Root cause

Under tenant statistics each candidate's length is normalized against the average length of its own statistics group, and the groups
of one tenant differ by language: the `legacy` en group averages 36.4 tokens, the it group 36.3 and the zh group 95.0, while the 75
candidates of this request average 96.8. The gold chunk (en, 22 tokens) matches one query term (t1, df 3 of 337, idf 4.560) and scores
5.440; the six candidates at ranks 4 to 9 also match one term each, score between 5.580 and 6.595 and outrank it, and three of them
(ranks 4, 6 and 9) come from the zh and it groups, which are normalized on their own average length. Replacing only the average length by the pool's brings the gold
chunk back to rank 8; replacing N and df by the pool's (rank 9), making idf non-negative (rank 10, every matching idf is already
positive) or dropping the df clamp (rank 10, every term has a counter) does not. The cause is `length_normalization`. It is not a
negative idf: the idf floor is indicated by the all-zero census (two `all_negative_idf` items in three of the four arms), not by this
item.

## What the follow-up plans may do with it

- **04.4-24** builds the `RAG_RERANK_LOCAL_IDF` switch only when `idf_floor_indicated` is true. It is true here, because of the
  `all_negative_idf` all-zero items. This evidence does not say that the `lucene` form restores `en-scanned-001` (`idf_nonneg` leaves it
  at rank 10).
- **04.4-25** registers the idf comparison; the number of all-zero items left under `lucene` is its gate (c) and was not computed here.
- **04.4-26** routes by `cause`. `length_normalization` is neither `negative_idf` nor `boundary_only`, so by D-62 it stops with
  `scanned_cause_needs_plan` and one owner question: the remedy changes how tenant statistics normalize length (each group's own
  average against a request-level or tenant-level average) and is not designed by this plan. No code fix is indicated by this
  evidence beyond that question.

## What was not changed

- No file under `src/`, no env default, no run config, baseline, golden item, threshold, noise band or tool-written config.
- `eval/config/phase44-local-rerank-stats-comparison.json`, `eval/reports/phase-04.4-local-rerank-stats/` and
  `eval/decisions/04.4-local-rerank-stats.md` are byte-identical (sha256 in the report); `rag_eval.phase44_gate` was not called and the
  diagnostic runs (`eval/out/04.4-23-*`, ignored) are not a registration. `RAG_RERANK_LOCAL_STATS` stays `pool`.
