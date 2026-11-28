# 04.4-23 Local rerank diagnosis (D-59)

Cause of `en-scanned-001` (ingest, default v2 configuration, tenant statistics): **`length_normalization`**. `idf_floor_indicated`: **true**.

Diagnosis only. No product file, default, baseline, golden item, threshold or run config changed; the 04.4-22 gate was not called and its spec, reports and decision record are byte-identical (hashes below). Ids, counts, df, N, lengths, scores and codes only; terms are query-token indexes.

## The scanned item

| Number | Value |
| --- | --- |
| gold chunk | `16af6005-7d35-260c-d2d6-54f5e37bf87c` |
| rerank candidates | 75 |
| context boundary (candidates the context takes) | 8 |
| query terms | 8 |
| gold rank, tenant statistics | 10 |
| gold rank, pool statistics | 8 |
| raw gap to the candidate at the boundary (tenant) | 0.1499 |
| request maximum raw score (tenant) | 25.5619 |
| gold statistics group | profile `legacy`, language `en`, 337 chunks, own group true |
| reproduction (max abs diff of normalized scores) | tenant 0.00e+0 over 8, pool 0.00e+0 over 8 |

### Single changes (tenant statistics, one factor at a time)

| Change | Gold rank | Inside the boundary |
| --- | --- | --- |
| `idf_nonneg` | 10 | no |
| `pool_avgdl` | 8 | yes |
| `pool_corpus` | 9 | no |
| `no_df_clamp` | 10 | no |

Restoring changes: `pool_avgdl`.

### Decomposition under tenant statistics (gold chunk and every candidate that outranks it)

| Rank | Chunk | Raw | Normalized | Length | Avg length | N | Group chunks | Term: tf / df / idf / contribution |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `3e967fdd` | 25.5619 | 1.0000 | 29 | 36.4 | 337 | 337 | t3: 1 / 1 / 5.413 / 5.903; t4: 1 / 1 / 5.413 / 5.903; t5: 1 / 3 / 4.560 / 4.973; t6: 1 / 22 / 2.641 / 2.880; t7: 1 / 1 / 5.413 / 5.903 |
| 2 | `1963f8ef` | 16.3992 | 0.6415 | 28 | 36.4 | 337 | 337 | t0: 1 / 3 / 4.560 / 5.034; t2: 2 / 4 / 4.306 / 6.330; t5: 1 / 3 / 4.560 / 5.034 |
| 3 | `24df0378` | 14.4028 | 0.5634 | 72 | 36.4 | 337 | 337 | t1: 1 / 3 / 4.560 / 3.256; t2: 4 / 4 / 4.306 / 6.231; t5: 2 / 3 / 4.560 / 4.916 |
| 4 | `fefcc14b` | 6.5946 | 0.2580 | 35 | 95.0 | 334 | 334 | t2: 1 / 2 / 4.890 / 6.595 |
| 5 | `0dc155d2` | 6.3304 | 0.2476 | 28 | 36.4 | 337 | 337 | t2: 2 / 4 / 4.306 / 6.330 |
| 6 | `5052ff76` | 5.7281 | 0.2241 | 8 | 36.3 | 327 | 327 | t1: 1 / 6 / 3.901 / 5.728 |
| 7 | `6b6d6bf9` | 5.5895 | 0.2187 | 20 | 36.4 | 337 | 337 | t0: 1 / 3 / 4.560 / 5.590 |
| 8 | `9801984f` | 5.5895 | 0.2187 | 20 | 36.4 | 337 | 337 | t0: 1 / 3 / 4.560 / 5.590 |
| 9 | `07ad5e98` | 5.5796 | 0.2183 | 25 | 36.3 | 327 | 327 | t2: 1 / 2 / 4.869 / 5.580 |
| 10 | `16af6005` (gold) | 5.4396 | 0.2128 | 22 | 36.4 | 337 | 337 | t1: 1 / 3 / 4.560 / 5.440 |

`*`: no df counter in the group (clamped to 1).

### The gold chunk under pool statistics

Rank 8, raw 3.0297, normalized 0.1437, N 75, average length 96.8; terms: t1: 1 / 8 / 2.072 / 3.030.

## All-zero items by class

Items whose reranked candidates all scored 0, default v2 configuration. Every item is in one class: `no_term_overlap` (no query token in any candidate), `all_negative_idf` (every matching term has idf at or below 0), `mixed`. `negative_normalized` (a score below zero beside a positive maximum) is report-only.

| Mode | Statistics | Golden set | All zero | no_term_overlap | all_negative_idf | mixed | negative_normalized | 04.4-22 impact.json | 04.4-22 SUMMARY | Reproduced items |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prechunked | pool | v11 | 22 of 454 | 21 | 0 | 1 | 18 | 22 of 454 (equal) | 22 of 454 | 454 (max diff 0.00e+0) |
| prechunked | tenant | v11 | 23 of 454 | 21 | 2 | 0 | 1 | 23 of 454 (equal) | 23 of 454 | 454 (max diff 0.00e+0) |
| ingest | pool | v13 | 27 of 602 | 24 | 2 | 1 | 40 | 27 of 602 (equal) | 28 of 602 | 602 (max diff 0.00e+0) |
| ingest | tenant | v13 | 41 of 602 | 24 | 2 | 15 | 1 | 41 of 602 (equal) | 41 of 602 | 602 (max diff 0.00e+0) |

The 04.4-22 SUMMARY counts were measured on prechunked set 8 and ingest set 10; impact.json on main carries the counts on the current manifests. The golden set has moved since the SUMMARY; a difference to it is reported, not an error.

## 04.4-22 artifacts (sha256, unchanged)

| File | sha256 |
| --- | --- |
| `eval/config/phase44-local-rerank-stats-comparison.json` | `37054fc730f9a5a943a0c54841af356440cee8e8060f758f8e60450792fe6b2e` |
| `eval/reports/phase-04.4-local-rerank-stats/gate.json` | `203c86c6cc2b78651b87fa35c695d84f20b0baa9b3a7265e31178bdc2bb601ca` |
| `eval/reports/phase-04.4-local-rerank-stats/gate.md` | `f062c81cec44edd723986908f1fe4ec449fcbac1bc9a773593babf51405180ed` |
| `eval/reports/phase-04.4-local-rerank-stats/impact.json` | `d63bc04814c166803a704d4e0582e89180191ecfbeccfa8306744a4a8a8fdb18` |
| `eval/reports/phase-04.4-local-rerank-stats/impact.md` | `f4f5593558e54187d5634c8f80be21b926b0b1b82581734bdba36f62b4cf5f00` |
| `eval/decisions/04.4-local-rerank-stats.md` | `31c2232f28bd980846a6e751e1322ce8f12118463abf1d4e37e5d065b26a45aa` |

