# Phase 08 comparison

Result: PASS

Noise band: max(3 x baseline spread, 0.02) on Recall@5, Recall@10 and MRR over the overall, every language and every category slice. Paired differences are against the committed baseline of the run's fixture mode.

## Notes

- Fixture corpus only (prechunked): the stage-1 gate is the two equality checks and the latency against rule; absolute latency budgets are reported, not gated (D-32).
- Every switch compared here defaults to off in src/lib/env.ts; the on runs set them for the app under test only.
- Phase 8 stage 1 (D-16, D-31, D-32): python-dense runs the same base run config as v2-all-off with the harness flag --python-retrieval, so the Python core computes the RPC arguments, the hybrid_search_chunks call, the leg split, RRF and dedupe while TS keeps embedding, refusal and context. Each item's result and whole trace must equal v2-all-off exactly, scores included; every python-dense trace carries python_runtime ok and no v2-all-off trace carries it.
- min_items 50 is a floor against an accidentally filtered run, far below the fixture golden set's size; the exact count is in the equal_retrieval measures.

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
| latency_budget | embed.p95_ms | 6.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 37.0000 |
| latency_budget | search.p95_ms | 31.0000 |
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
| latency_budget | dedupe.p95_ms | 0.0374 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 6.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 0.1421 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | python_runtime.p95_ms | 5.7551 |
| latency_budget | refusal.p95_ms | 1.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 37.0000 |
| latency_budget | search.p95_ms | 27.2053 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |
