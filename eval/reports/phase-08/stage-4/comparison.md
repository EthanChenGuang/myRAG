# Phase 08 comparison

Result: PASS

Noise band: max(3 x baseline spread, 0.02) on Recall@5, Recall@10 and MRR over the overall, every language and every category slice. Paired differences are against the committed baseline of the run's fixture mode.

## Notes

- Fixture corpus, fake edge and fake rerank endpoints only (0 USD, no key, no live service). The stage-4 gate is equal_runs and equal_retrieval on every pair and the latency against rule; absolute latency budgets are reported, not gated (D-32).
- Every switch compared here defaults to off in src/lib/env.ts; the on runs set them for the app under test only.
- Phase 8 stage 4 (PYR-04, D-05): the standing parity spec. Each python-* run uses the same base run config (and env overlay) as the run before it with the harness flag --python-retrieval, so the Python core serves search, fuse and dedupe (and the rank stages it supports) through the production /v1/retrieve contract. Each item's result and whole trace must equal the TS reference exactly, scores included; every searched python-* trace carries python_runtime ok and no reference trace carries it.
- Pairs: dense all-off (dense_search), lexical ts_rank_cd (lexical_search), BM25 (lexical_bm25), BM25 with cluster document frequencies (lexical_df_cluster), hosted rerank on the fake Cohere endpoint (rerank_hosted), the refusal threshold, the query layer with several variants (query_variants), sub-question filters (variant_filters), the translated refusal floor (refusal_floor_translated), access groups on; tests/rag/v2/python-capabilities-coverage.test.ts ties every supported code of config/rag/python-runtime-capabilities.json to a pair here.
- python-fallback is the degraded path: with --python-retrieval-fail every retrieve call answers 500, TS serves every item, every trace carries python_runtime skipped (require_stage_status) and the result equals v2-all-off; the harness accounting requires zero served calls and one forced failure per searched trace.
- The cluster-DF pair relabels dup_cluster_id (relabel_fields): each fixture session assigns random cluster uuids, so two TS sessions differ only in those ids (08-21); the comparison keeps which chunks share a cluster.
- Query-layer pairs require python_runtime only where search ran (require_when search): items the gate does not send to retrieval make no call and carry no marker.
- Prechunked only: ingest mode turns RAG_EXACT_ID_LOOKUP on for retrieval (eval/harness/ingest-mode.mts), which the capability file declares unsupported (exact_id_lookup), so no ingest-mode item can be served by Python; an ingest pair is added when exact_id_lookup is supported. CI: the python-parity job of .github/workflows/pr-smoke.yml runs this spec on every pull request.
- min_items 50 is a floor against an accidentally filtered run, far below the fixture golden set's size; the exact counts are in the equal_retrieval measures.

## Runs

### v2-all-off

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 31.0000 |
| latency_budget | search.p95_ms | 26.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-dense

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: RAG_PIPELINE=v2.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-all-off | PASS | - |
| equal_retrieval:v2-all-off | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-all-off | items_compared | 571.0000 |
| equal_runs:v2-all-off | items_differing | 0.0000 |
| equal_retrieval:v2-all-off | items_compared | 571.0000 |
| equal_retrieval:v2-all-off | items_differing | 0.0000 |
| equal_retrieval:v2-all-off | items_missing_trace | 0.0000 |
| equal_retrieval:v2-all-off | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-all-off | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0471 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 6.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.1416 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 11.1597 |
| latency_budget | refusal.p95_ms | 0.2642 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 42.0000 |
| latency_budget | search.p95_ms | 26.7686 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-fallback

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval --python-retrieval-fail.

Run-config env: RAG_PIPELINE=v2.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-all-off | PASS | - |
| equal_retrieval:v2-all-off | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-all-off | items_compared | 571.0000 |
| equal_runs:v2-all-off | items_differing | 0.0000 |
| equal_retrieval:v2-all-off | items_compared | 571.0000 |
| equal_retrieval:v2-all-off | items_differing | 0.0000 |
| equal_retrieval:v2-all-off | items_missing_trace | 0.0000 |
| equal_retrieval:v2-all-off | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-all-off | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 32.0000 |
| latency_budget | search.p95_ms | 25.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### v2-lexical

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8595, Recall@10 0.8750, MRR 0.7879, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 3.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 7.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 67.0000 |
| latency_budget | search.p95_ms | 62.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-lexical

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8595, Recall@10 0.8750, MRR 0.7879, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-lexical | PASS | - |
| equal_retrieval:v2-lexical | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-lexical | items_compared | 571.0000 |
| equal_runs:v2-lexical | items_differing | 0.0000 |
| equal_retrieval:v2-lexical | items_compared | 571.0000 |
| equal_retrieval:v2-lexical | items_differing | 0.0000 |
| equal_retrieval:v2-lexical | items_missing_trace | 0.0000 |
| equal_retrieval:v2-lexical | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-lexical | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 3.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0657 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.2031 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 11.7483 |
| latency_budget | refusal.p95_ms | 0.2634 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 77.9998 |
| latency_budget | search.p95_ms | 63.0813 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### v2-lexical-bm25-on

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: COHERE_API_KEY=, RAG_LEXICAL_BM25_B=0.75, RAG_LEXICAL_BM25_K1=1.2, RAG_LEXICAL_SCORING=bm25, RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2, RAG_REFUSAL_FLOOR=legacy_rule, RAG_REFUSAL_THRESHOLD=true, RAG_RERANKER=auto.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.7219, Recall@10 0.7424, MRR 0.6872, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 2.0000 |
| latency_budget | retrieval_total.p95_ms | 47.0000 |
| latency_budget | search.p95_ms | 43.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-lexical-bm25

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: COHERE_API_KEY=, RAG_LEXICAL_BM25_B=0.75, RAG_LEXICAL_BM25_K1=1.2, RAG_LEXICAL_SCORING=bm25, RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2, RAG_REFUSAL_FLOOR=legacy_rule, RAG_REFUSAL_THRESHOLD=true, RAG_RERANKER=auto.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.7219, Recall@10 0.7424, MRR 0.6872, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-lexical-bm25-on | PASS | - |
| equal_retrieval:v2-lexical-bm25-on | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-lexical-bm25-on | items_compared | 571.0000 |
| equal_runs:v2-lexical-bm25-on | items_differing | 0.0000 |
| equal_retrieval:v2-lexical-bm25-on | items_compared | 571.0000 |
| equal_retrieval:v2-lexical-bm25-on | items_differing | 0.0000 |
| equal_retrieval:v2-lexical-bm25-on | items_missing_trace | 0.0000 |
| equal_retrieval:v2-lexical-bm25-on | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-lexical-bm25-on | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0569 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 6.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.1995 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 10.1978 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 2.0000 |
| latency_budget | retrieval_total.p95_ms | 64.0000 |
| latency_budget | search.p95_ms | 48.2148 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### v2-lexical-bm25-cluster-df-on

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: COHERE_API_KEY=, RAG_DUP_CLUSTERS=true, RAG_LEXICAL_BM25_B=0.75, RAG_LEXICAL_BM25_K1=1.2, RAG_LEXICAL_DF_MODE=cluster, RAG_LEXICAL_SCORING=bm25, RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2, RAG_REFUSAL_FLOOR=legacy_rule, RAG_REFUSAL_THRESHOLD=true, RAG_RERANKER=auto.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.7260, Recall@10 0.7443, MRR 0.6928, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 2.0000 |
| latency_budget | retrieval_total.p95_ms | 50.0000 |
| latency_budget | search.p95_ms | 44.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-lexical-bm25-cluster-df

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: COHERE_API_KEY=, RAG_DUP_CLUSTERS=true, RAG_LEXICAL_BM25_B=0.75, RAG_LEXICAL_BM25_K1=1.2, RAG_LEXICAL_DF_MODE=cluster, RAG_LEXICAL_SCORING=bm25, RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2, RAG_REFUSAL_FLOOR=legacy_rule, RAG_REFUSAL_THRESHOLD=true, RAG_RERANKER=auto.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.7260, Recall@10 0.7443, MRR 0.6928, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-lexical-bm25-cluster-df-on | PASS | - |
| equal_retrieval:v2-lexical-bm25-cluster-df-on | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-lexical-bm25-cluster-df-on | items_compared | 571.0000 |
| equal_runs:v2-lexical-bm25-cluster-df-on | items_differing | 0.0000 |
| equal_retrieval:v2-lexical-bm25-cluster-df-on | items_compared | 571.0000 |
| equal_retrieval:v2-lexical-bm25-cluster-df-on | items_differing | 0.0000 |
| equal_retrieval:v2-lexical-bm25-cluster-df-on | items_missing_trace | 0.0000 |
| equal_retrieval:v2-lexical-bm25-cluster-df-on | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-lexical-bm25-cluster-df-on | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0457 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.1802 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 9.2034 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 3.0000 |
| latency_budget | retrieval_total.p95_ms | 58.0000 |
| latency_budget | search.p95_ms | 43.7883 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### v2-default-hosted-fake

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: COHERE_API_KEY=fixture, RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2, RAG_REFUSAL_FLOOR=legacy_rule, RAG_REFUSAL_THRESHOLD=true, RAG_RERANKER=auto.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 0.7500 | 0.7500 | 12 |
| category:injection_evasive | 0.8333 | 0.8333 | 18 |
| language:en | 0.8000 | 0.8000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 0.6000 | 0.6000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 0.6667 | 0.6667 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 0.2500 | 0.2500 | 4 |
| language_category:zh:injection_evasive | 0.8333 | 0.8333 | 6 |
| language_tag:en:link_injection | 0.5000 | 0.5000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 0.7500 | 0.7500 | 4 |
| overall | 0.8000 | 0.8000 | 30 |
| tag:link_injection | 0.7500 | 0.7500 | 12 |

Recall@5 0.1723, Recall@10 0.1723, MRR 0.1622, correct refusal 1.0000, false refusal 0.8182, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.0000 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | refusal.p95_ms | 0.0000 |
| latency_budget | rerank.p95_ms | 163.0000 |
| latency_budget | retrieval_total.p95_ms | 206.0000 |
| latency_budget | search.p95_ms | 44.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-rerank-hosted

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: COHERE_API_KEY=fixture, RAG_LEXICAL_SEARCH=true, RAG_PIPELINE=v2, RAG_REFUSAL_FLOOR=legacy_rule, RAG_REFUSAL_THRESHOLD=true, RAG_RERANKER=auto.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 0.7500 | 0.7500 | 12 |
| category:injection_evasive | 0.8333 | 0.8333 | 18 |
| language:en | 0.8000 | 0.8000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 0.6000 | 0.6000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 0.6667 | 0.6667 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 0.2500 | 0.2500 | 4 |
| language_category:zh:injection_evasive | 0.8333 | 0.8333 | 6 |
| language_tag:en:link_injection | 0.5000 | 0.5000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 0.7500 | 0.7500 | 4 |
| overall | 0.8000 | 0.8000 | 30 |
| tag:link_injection | 0.7500 | 0.7500 | 12 |

Recall@5 0.1723, Recall@10 0.1723, MRR 0.1622, correct refusal 1.0000, false refusal 0.8182, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-default-hosted-fake | PASS | - |
| equal_retrieval:v2-default-hosted-fake | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-default-hosted-fake | items_compared | 571.0000 |
| equal_runs:v2-default-hosted-fake | items_differing | 0.0000 |
| equal_retrieval:v2-default-hosted-fake | items_compared | 571.0000 |
| equal_retrieval:v2-default-hosted-fake | items_differing | 0.0000 |
| equal_retrieval:v2-default-hosted-fake | items_missing_trace | 0.0000 |
| equal_retrieval:v2-default-hosted-fake | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-default-hosted-fake | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0527 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 7.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.2236 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | python_runtime.p95_ms | 11.4519 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 179.0000 |
| latency_budget | retrieval_total.p95_ms | 235.0002 |
| latency_budget | search.p95_ms | 54.7866 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### v2-refusal-threshold

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_REFUSAL_THRESHOLD=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 0.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 25.0000 |
| latency_budget | search.p95_ms | 21.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-refusal-threshold

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: RAG_PIPELINE=v2, RAG_REFUSAL_THRESHOLD=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-refusal-threshold | PASS | - |
| equal_retrieval:v2-refusal-threshold | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-refusal-threshold | items_compared | 571.0000 |
| equal_runs:v2-refusal-threshold | items_differing | 0.0000 |
| equal_retrieval:v2-refusal-threshold | items_compared | 571.0000 |
| equal_retrieval:v2-refusal-threshold | items_differing | 0.0000 |
| equal_retrieval:v2-refusal-threshold | items_missing_trace | 0.0000 |
| equal_retrieval:v2-refusal-threshold | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-refusal-threshold | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0405 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.1399 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 9.3911 |
| latency_budget | refusal.p95_ms | 0.2964 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 38.0002 |
| latency_budget | search.p95_ms | 24.8904 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### query-layer-llamaindex

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_LAYER=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8444, Recall@10 0.8580, MRR 0.7983, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | condense.p95_ms | 2.0000 |
| latency_budget | decompose.p95_ms | 1.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand.p95_ms | 1.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | hyde.p95_ms | 0.0000 |
| latency_budget | normalize_dates.p95_ms | 15.0000 |
| latency_budget | query_gate.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 66.0000 |
| latency_budget | search.p95_ms | 60.0000 |
| latency_budget | semantic_cache.p95_ms | 0.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 1.0000 |

### python-query-variants

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_LAYER=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8444, Recall@10 0.8580, MRR 0.7983, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:query-layer-llamaindex | PASS | - |
| equal_retrieval:query-layer-llamaindex | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:query-layer-llamaindex | items_compared | 571.0000 |
| equal_runs:query-layer-llamaindex | items_differing | 0.0000 |
| equal_retrieval:query-layer-llamaindex | items_compared | 571.0000 |
| equal_retrieval:query-layer-llamaindex | items_differing | 0.0000 |
| equal_retrieval:query-layer-llamaindex | items_missing_trace | 0.0000 |
| equal_retrieval:query-layer-llamaindex | items_requiring_stage | 565.0000 |
| equal_retrieval:query-layer-llamaindex | items_without_required_stage | 0.0000 |
| equal_retrieval:query-layer-llamaindex | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | condense.p95_ms | 1.0000 |
| latency_budget | decompose.p95_ms | 1.0000 |
| latency_budget | dedupe.p95_ms | 0.0547 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 7.0000 |
| latency_budget | expand.p95_ms | 1.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.4214 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | hyde.p95_ms | 0.0000 |
| latency_budget | normalize_dates.p95_ms | 5.0000 |
| latency_budget | python_runtime.p95_ms | 12.0679 |
| latency_budget | query_gate.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 0.2913 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 59.0000 |
| latency_budget | search.p95_ms | 43.6897 |
| latency_budget | semantic_cache.p95_ms | 0.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### q62-subq-filters

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_DECOMPOSE=true, RAG_QUERY_DECOMPOSE_COMPLETENESS=true, RAG_QUERY_LAYER=true, RAG_QUERY_SUBQ_FILTERS=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8444, Recall@10 0.8580, MRR 0.7983, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | condense.p95_ms | 1.0000 |
| latency_budget | decompose.p95_ms | 4.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand.p95_ms | 2.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | hyde.p95_ms | 0.0000 |
| latency_budget | normalize_dates.p95_ms | 5.0000 |
| latency_budget | query_gate.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 0.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 48.0000 |
| latency_budget | search.p95_ms | 42.0000 |
| latency_budget | semantic_cache.p95_ms | 0.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-variant-filters

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_DECOMPOSE=true, RAG_QUERY_DECOMPOSE_COMPLETENESS=true, RAG_QUERY_LAYER=true, RAG_QUERY_SUBQ_FILTERS=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8444, Recall@10 0.8580, MRR 0.7983, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:q62-subq-filters | PASS | - |
| equal_retrieval:q62-subq-filters | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:q62-subq-filters | items_compared | 571.0000 |
| equal_runs:q62-subq-filters | items_differing | 0.0000 |
| equal_retrieval:q62-subq-filters | items_compared | 571.0000 |
| equal_retrieval:q62-subq-filters | items_differing | 0.0000 |
| equal_retrieval:q62-subq-filters | items_missing_trace | 0.0000 |
| equal_retrieval:q62-subq-filters | items_requiring_stage | 565.0000 |
| equal_retrieval:q62-subq-filters | items_without_required_stage | 0.0000 |
| equal_retrieval:q62-subq-filters | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | condense.p95_ms | 1.0000 |
| latency_budget | decompose.p95_ms | 3.0000 |
| latency_budget | dedupe.p95_ms | 0.0452 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | expand.p95_ms | 1.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.3940 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | hyde.p95_ms | 0.0000 |
| latency_budget | normalize_dates.p95_ms | 5.0000 |
| latency_budget | python_runtime.p95_ms | 9.0669 |
| latency_budget | query_gate.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 0.2390 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 51.0000 |
| latency_budget | search.p95_ms | 35.2954 |
| latency_budget | semantic_cache.p95_ms | 0.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### q62-floor-translated

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_DECOMPOSE=false, RAG_QUERY_LAYER=true, RAG_REFUSAL_FLOOR_TRANSLATED=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8520, Recall@10 0.8655, MRR 0.8005, correct refusal 1.0000, false refusal 0.0379, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | condense.p95_ms | 1.0000 |
| latency_budget | decompose.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 6.0000 |
| latency_budget | expand.p95_ms | 2.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | hyde.p95_ms | 0.0000 |
| latency_budget | normalize_dates.p95_ms | 5.0000 |
| latency_budget | query_gate.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 36.0000 |
| latency_budget | search.p95_ms | 30.0000 |
| latency_budget | semantic_cache.p95_ms | 0.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-floor-translated

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_DECOMPOSE=false, RAG_QUERY_LAYER=true, RAG_REFUSAL_FLOOR_TRANSLATED=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8520, Recall@10 0.8655, MRR 0.8005, correct refusal 1.0000, false refusal 0.0379, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:q62-floor-translated | PASS | - |
| equal_retrieval:q62-floor-translated | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:q62-floor-translated | items_compared | 571.0000 |
| equal_runs:q62-floor-translated | items_differing | 0.0000 |
| equal_retrieval:q62-floor-translated | items_compared | 571.0000 |
| equal_retrieval:q62-floor-translated | items_differing | 0.0000 |
| equal_retrieval:q62-floor-translated | items_missing_trace | 0.0000 |
| equal_retrieval:q62-floor-translated | items_requiring_stage | 565.0000 |
| equal_retrieval:q62-floor-translated | items_without_required_stage | 0.0000 |
| equal_retrieval:q62-floor-translated | reference_items_with_required_stage | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | condense.p95_ms | 1.0000 |
| latency_budget | decompose.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0627 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | expand.p95_ms | 1.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.3643 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | hyde.p95_ms | 0.0000 |
| latency_budget | normalize_dates.p95_ms | 6.0000 |
| latency_budget | python_runtime.p95_ms | 10.7439 |
| latency_budget | query_gate.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 0.2920 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 47.9995 |
| latency_budget | search.p95_ms | 30.4768 |
| latency_budget | semantic_cache.p95_ms | 0.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### v2-access-groups-on

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_DOC_ACCESS_GROUPS=on, RAG_PIPELINE=v2.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | access_scope.p95_ms | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 43.0000 |
| latency_budget | search.p95_ms | 39.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### python-access-groups

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-retrieval.

Run-config env: RAG_DOC_ACCESS_GROUPS=on, RAG_PIPELINE=v2.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 1.0000 | 18 |
| language:en | 1.0000 | 1.0000 | 10 |
| language:it | 1.0000 | 1.0000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 1.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 1.0000 | 30 |
| tag:link_injection | 1.0000 | 1.0000 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-access-groups-on | PASS | - |
| equal_retrieval:v2-access-groups-on | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-access-groups-on | items_compared | 571.0000 |
| equal_runs:v2-access-groups-on | items_differing | 0.0000 |
| equal_retrieval:v2-access-groups-on | items_compared | 571.0000 |
| equal_retrieval:v2-access-groups-on | items_differing | 0.0000 |
| equal_retrieval:v2-access-groups-on | items_missing_trace | 0.0000 |
| equal_retrieval:v2-access-groups-on | items_without_required_stage | 0.0000 |
| equal_retrieval:v2-access-groups-on | reference_items_with_required_stage | 0.0000 |
| latency_budget | access_scope.p95_ms | 0.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0403 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.1436 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 8.8257 |
| latency_budget | refusal.p95_ms | 0.2498 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 49.9998 |
| latency_budget | search.p95_ms | 37.9668 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |
