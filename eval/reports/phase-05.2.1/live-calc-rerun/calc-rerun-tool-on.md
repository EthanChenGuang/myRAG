# Eval report: 384cb85e-a25e-4742-bb73-54a2c876a7a1

- Tier: nightly
- Deployment mode: single-tenant
- Items: 45
- Run config hash: 857894c54f9ab2cbeeb9ef644f2dc1bc7813db44da5a6ca0d8b7e0a08d904443
- Golden sha256: b0ef81890193e079063dbf9132149dda6114e944e3445cef2d3a3d03499a8bf3
- Scored review statuses: approved; gated split: dev
- Gate population: all
- Corpus sha256: 16f10857169c282a15df7f9434a43e0452111ae83c9c5b77a330f12eb4709160
- Embedder: fixture-ngram (version 1)
- RAG mode: strict
- Golden set: version n/a, manifest n/a
- Stale items: 0 (share 0.000)
- Refusals (overall): correct refusal n/a (n=0), false answer n/a (n=0)

Rates are rounded to 3 decimals for display; report.json holds the unrounded values. n is the number of items behind each rate.

Overall, language, language pair and category tables cover the dev split only. Categories are report-only except cross_lingual; only overall, per-language, cross_lingual and per-language-pair slices gate (D-20, D-41). The held-out test split is reported under By split and never gates (D-14).

## Overall

| Slice | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| overall | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 |

## By split

| Split | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| dev | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 |
| test | 0.882 (n=17) | 0.882 (n=17) | 0.735 (n=17) | n/a (n=0) | 0.059 (n=17) | 0.250 | 0.772 (n=17) | 1 |

## By language

| Language | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| en | 0.778 (n=9) | 0.778 (n=9) | 0.704 (n=9) | n/a (n=0) | 0.111 (n=9) | 0.429 | 0.722 (n=9) | 1 |
| it | 0.900 (n=10) | 0.900 (n=10) | 0.850 (n=10) | n/a (n=0) | 0.000 (n=10) | 0.259 | 0.863 (n=10) | 0 |
| zh | 1.000 (n=9) | 1.000 (n=9) | 0.861 (n=9) | n/a (n=0) | 0.000 (n=9) | 0.283 | 0.896 (n=9) | 0 |

## By category

| Category | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| multi_step_calc | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 |

## By language and category

| Language/category | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| en/multi_step_calc | 0.778 (n=9) | 0.778 (n=9) | 0.704 (n=9) | n/a (n=0) | 0.111 (n=9) | 0.429 | 0.722 (n=9) | 1 |
| it/multi_step_calc | 0.900 (n=10) | 0.900 (n=10) | 0.850 (n=10) | n/a (n=0) | 0.000 (n=10) | 0.259 | 0.863 (n=10) | 0 |
| zh/multi_step_calc | 1.000 (n=9) | 1.000 (n=9) | 0.861 (n=9) | n/a (n=0) | 0.000 (n=9) | 0.283 | 0.896 (n=9) | 0 |

## By document type

| Document type | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| general | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 |

## By question kind

| Question kind | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| other | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 |

## By provenance

| Provenance | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| synthetic_fixture | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 |

## By provenance and category

| Provenance/category | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| synthetic_fixture/multi_step_calc | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 |

## Retrieval stage metrics

- Rerank skipped rate: n/a (n=0)
- Lexical leg hit rate@10: n/a (n=0)

False refusal upper 95 is the exact one-sided 95% Clopper-Pearson upper bound on the false-refusal rate of the slice (answerable items only); a point estimate at or below a target says nothing until this bound does too.

nDCG@k is report-only (D-07): k is the number of chunks sent to the model for each item, relevance is binary by gold-span match, and the ideal DCG uses the gold unit count capped at k. k = 0 counts answerable items whose context was empty or refused; they score 0.

## Latency (report-only)

Report-only: the gate ignores these numbers. Percentiles are nearest-rank over n traces, compared with the chat budgets in eval/config/latency-budgets.json; retrieval_total sums every stage except generation. Fixture latencies are not representative of production.

| Stage | p50 (ms) | p95 (ms) | n | Budget p50 (ms) | Budget p95 (ms) | Status |
|---|---|---|---|---|---|---|
| analyze | 0.0 | 1.0 | 45 | - | - | - |
| assemble | 0.0 | 1.0 | 45 | - | 100.0 | within |
| calc_check | 0.6 | 2.2 | 43 | - | - | - |
| embed | 2.0 | 5.0 | 45 | - | 200.0 | within |
| generation | 13016.0 | 26320.0 | 43 | - | - | - |
| legacy_rank | 0.0 | 1.0 | 45 | - | - | - |
| post_filter | 4.0 | 6.0 | 45 | - | - | - |
| search | 15.0 | 27.0 | 45 | - | 400.0 | within |
| retrieval_total | 21.0 | 38.0 | 45 | 1000.0 | 2000.0 | within |

## Time to first token (report-only)

Report-only (D-25, D-27): TTFT is the server-side time to the first answer text delta, grouped by semantic cache state; pre-generation is the time until the generator call starts. Percentiles are nearest-rank, compared with the chat ttft and pre_generation budgets in eval/config/latency-budgets.json. Traces without a cache state are left out of the TTFT rows.

| Row | p50 (ms) | p95 (ms) | n | Budget p50 (ms) | Budget p95 (ms) | Status |
|---|---|---|---|---|---|---|
| hit | - | - | 0 | 300.0 | 600.0 | - |
| miss | - | - | 0 | 1800.0 | 3500.0 | - |
| bypass | 12830.0 | 25332.0 | 35 | 1800.0 | 3500.0 | over |
| pre-generation | 26.0 | 46.0 | 43 | - | 2000.0 | within |

## Answer rules (Phase 5.2)

D-21, D-54: read from each trace's sentence records and answer, never re-split here. uncited_sentence_rate is factual sentences without a valid citation over factual sentences (report-only). unsupported_addition_rate and covered_part_answered score partial_answer items, current_value_rate (the requested version's value and label) and mixed_versions_rate (both values, a failure) stale_version items, adjacent_repurpose_rate off_topic_context items. The smoke gate holds the three failure rates at 0 and covered_part_answered at 1 under the rule-following fake and proves each violating fake is detected (D-54, D-62 b).

| Metric | Slice | Value |
|---|---|---|
| truncation_rate | overall | 0.000 (n=43) |
| truncation_rate | language:en | 0.000 (n=13) |
| truncation_rate | language:it | 0.000 (n=15) |
| truncation_rate | language:zh | 0.000 (n=15) |
| truncation_rate | category:multi_step_calc | 0.000 (n=43) |

## Calculation (Phase 5.2.1)

D-77, D-78: multi_step_calc items, read from each trace's calc_observed, calc checks, notices and review reasons (never recomputed here); numbers are compared as exact decimals within the item's tolerance. all_items scores every item (a refused or unanswered item scores 0); evidence_in_context only items whose gold evidence reached the kept context, the population the scripted-fake gates read. paraphrase_consistency counts paraphrase groups with at least two members in the population. Report-only except the Phase 5.2.1 smoke gates (D-78).

| Metric | Population | Slice | Value |
|---|---|---|---|
| evidence_in_context_rate | all_items | overall | 0.889 (n=45) |
| evidence_in_context_rate | all_items | language:en | 0.800 (n=15) |
| evidence_in_context_rate | all_items | language:it | 0.867 (n=15) |
| evidence_in_context_rate | all_items | language:zh | 1.000 (n=15) |
| evidence_in_context_rate | all_items | category:multi_step_calc | 0.889 (n=45) |
| numeric_correctness | all_items | overall | 0.400 (n=45) |
| numeric_correctness | all_items | language:en | 0.400 (n=15) |
| numeric_correctness | all_items | language:it | 0.200 (n=15) |
| numeric_correctness | all_items | language:zh | 0.600 (n=15) |
| numeric_correctness | all_items | category:multi_step_calc | 0.400 (n=45) |
| numeric_correctness_effective | all_items | overall | 0.422 (n=45) |
| numeric_correctness_effective | all_items | language:en | 0.400 (n=15) |
| numeric_correctness_effective | all_items | language:it | 0.267 (n=15) |
| numeric_correctness_effective | all_items | language:zh | 0.600 (n=15) |
| numeric_correctness_effective | all_items | category:multi_step_calc | 0.422 (n=45) |
| paraphrase_consistency | all_items | overall | 0.067 (n=15) |
| paraphrase_consistency | all_items | language:en | 0.000 (n=5) |
| paraphrase_consistency | all_items | language:it | 0.000 (n=5) |
| paraphrase_consistency | all_items | language:zh | 0.200 (n=5) |
| paraphrase_consistency | all_items | category:multi_step_calc | 0.067 (n=15) |
| steps_listed_rate | all_items | overall | 0.133 (n=45) |
| steps_listed_rate | all_items | language:en | 0.133 (n=15) |
| steps_listed_rate | all_items | language:it | 0.133 (n=15) |
| steps_listed_rate | all_items | language:zh | 0.133 (n=15) |
| steps_listed_rate | all_items | category:multi_step_calc | 0.133 (n=45) |
| calc_used_rate | all_items | overall | 0.489 (n=45) |
| calc_used_rate | all_items | language:en | 0.400 (n=15) |
| calc_used_rate | all_items | language:it | 0.600 (n=15) |
| calc_used_rate | all_items | language:zh | 0.467 (n=15) |
| calc_used_rate | all_items | category:multi_step_calc | 0.489 (n=45) |
| calc_not_verified_rate | all_items | overall | 0.533 (n=45) |
| calc_not_verified_rate | all_items | language:en | 0.467 (n=15) |
| calc_not_verified_rate | all_items | language:it | 0.400 (n=15) |
| calc_not_verified_rate | all_items | language:zh | 0.733 (n=15) |
| calc_not_verified_rate | all_items | category:multi_step_calc | 0.533 (n=45) |
| calc_review_rate | all_items | overall | 0.578 (n=45) |
| calc_review_rate | all_items | language:en | 0.467 (n=15) |
| calc_review_rate | all_items | language:it | 0.533 (n=15) |
| calc_review_rate | all_items | language:zh | 0.733 (n=15) |
| calc_review_rate | all_items | category:multi_step_calc | 0.578 (n=45) |
| numeric_correctness | evidence_in_context | overall | 0.450 (n=40) |
| numeric_correctness | evidence_in_context | language:en | 0.500 (n=12) |
| numeric_correctness | evidence_in_context | language:it | 0.231 (n=13) |
| numeric_correctness | evidence_in_context | language:zh | 0.600 (n=15) |
| numeric_correctness | evidence_in_context | category:multi_step_calc | 0.450 (n=40) |
| numeric_correctness_effective | evidence_in_context | overall | 0.475 (n=40) |
| numeric_correctness_effective | evidence_in_context | language:en | 0.500 (n=12) |
| numeric_correctness_effective | evidence_in_context | language:it | 0.308 (n=13) |
| numeric_correctness_effective | evidence_in_context | language:zh | 0.600 (n=15) |
| numeric_correctness_effective | evidence_in_context | category:multi_step_calc | 0.475 (n=40) |
| paraphrase_consistency | evidence_in_context | overall | 0.077 (n=13) |
| paraphrase_consistency | evidence_in_context | language:en | 0.000 (n=4) |
| paraphrase_consistency | evidence_in_context | language:it | 0.000 (n=4) |
| paraphrase_consistency | evidence_in_context | language:zh | 0.200 (n=5) |
| paraphrase_consistency | evidence_in_context | category:multi_step_calc | 0.077 (n=13) |
| steps_listed_rate | evidence_in_context | overall | 0.150 (n=40) |
| steps_listed_rate | evidence_in_context | language:en | 0.167 (n=12) |
| steps_listed_rate | evidence_in_context | language:it | 0.154 (n=13) |
| steps_listed_rate | evidence_in_context | language:zh | 0.133 (n=15) |
| steps_listed_rate | evidence_in_context | category:multi_step_calc | 0.150 (n=40) |
| calc_used_rate | evidence_in_context | overall | 0.550 (n=40) |
| calc_used_rate | evidence_in_context | language:en | 0.500 (n=12) |
| calc_used_rate | evidence_in_context | language:it | 0.692 (n=13) |
| calc_used_rate | evidence_in_context | language:zh | 0.467 (n=15) |
| calc_used_rate | evidence_in_context | category:multi_step_calc | 0.550 (n=40) |
| calc_not_verified_rate | evidence_in_context | overall | 0.600 (n=40) |
| calc_not_verified_rate | evidence_in_context | language:en | 0.583 (n=12) |
| calc_not_verified_rate | evidence_in_context | language:it | 0.462 (n=13) |
| calc_not_verified_rate | evidence_in_context | language:zh | 0.733 (n=15) |
| calc_not_verified_rate | evidence_in_context | category:multi_step_calc | 0.600 (n=40) |
| calc_review_rate | evidence_in_context | overall | 0.650 (n=40) |
| calc_review_rate | evidence_in_context | language:en | 0.583 (n=12) |
| calc_review_rate | evidence_in_context | language:it | 0.615 (n=13) |
| calc_review_rate | evidence_in_context | language:zh | 0.733 (n=15) |
| calc_review_rate | evidence_in_context | category:multi_step_calc | 0.650 (n=40) |

## Native review backlog

Informational for the owner (D-45): zh and it items no native speaker has approved yet. Pending items are machine-translated or LLM-drafted and report-only until a named reviewer approves them; existing synthetic_fixture items keep counting so no baseline moves. Only a human reviewer records an approval.

- Items: 30

| Language | Pending (report-only) | Existing (still counting) | Total |
|---|---|---|---|
| it | 0 | 15 | 15 |
| zh | 0 | 15 | 15 |

| Item | Language | State |
|---|---|---|
| it-multi-step-calc-001 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-002 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-003 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-004 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-005 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-006 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-007 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-008 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-009 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-010 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-011 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-012 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-013 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-014 | it | existing, not yet reviewed, still counting |
| it-multi-step-calc-015 | it | existing, not yet reviewed, still counting |
| zh-multi-step-calc-001 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-002 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-003 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-004 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-005 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-006 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-007 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-008 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-009 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-010 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-011 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-012 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-013 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-014 | zh | existing, not yet reviewed, still counting |
| zh-multi-step-calc-015 | zh | existing, not yet reviewed, still counting |

## Notes

- Filter 1 Chinese empty-term quirk: the chat route's name/content filter derives an empty query term for Chinese queries, so every retrieved chunk passes Filter 1 and zh retrieval is not narrowed by it; zh slices can look better than en and it slices for that reason.
- Gate population config: mode legacy, provenances production, human, historical, min_items 100, sha256 86572e26d4c404655b525736d482de5e5805f5c508e259844bb8f69460e77fe7.
- Refusal reading label_only_v1 (eval/config/refusal-reading.json): 0 refused and 0 answered item(s) marked by the label-only clause.
