# Phase 08 comparison

Result: PASS

Noise band: max(3 x baseline spread, 0.02) on Recall@5, Recall@10 and MRR over the overall, every language and every category slice. Paired differences are against the committed baseline of the run's fixture mode.

## Notes

- Fixture corpus and the fake query LLM only (prechunked, D-29): both arms read the same fixture table eval/fixtures/query-llm/transforms.json. The stage-3 gate is the two equality checks.
- Every switch compared here defaults to off in src/lib/env.ts; the on runs set them for the app under test only.
- Phase 8 stage 3 (PYR-03, D-19, D-04, D-34): python-transforms runs the same base run config as query-layer-llamaindex with the harness flag --python-transforms, so condense and the parallel transforms (expand, HyDE, decompose, translate) run in the loopback Python worker behind the TS QueryTransformer contract, while TS keeps the gate, the protected tokens, budgets, the plan, embeddings, retrieval and context. Each item's result and whole trace, query_plan included, must equal query-layer-llamaindex exactly.
- python_transform is the adapter's stage marker: it is ok on every python-transforms trace whose query was rewritten (a condense, expand, hyde, decompose or translate stage ok) and absent from every query-layer-llamaindex trace; items the gate does not rewrite make no worker call and carry no marker.
- min_items 50 is a floor against an accidentally filtered run, far below the fixture golden set's size; the exact counts are in the equal_retrieval measures.

## Runs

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
| report_only | PASS | reported, not gated |

### python-transforms

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: --python-transforms.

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

| Check | Measure | Value |
|---|---|---|
| equal_runs:query-layer-llamaindex | items_compared | 571.0000 |
| equal_runs:query-layer-llamaindex | items_differing | 0.0000 |
| equal_retrieval:query-layer-llamaindex | items_compared | 571.0000 |
| equal_retrieval:query-layer-llamaindex | items_differing | 0.0000 |
| equal_retrieval:query-layer-llamaindex | items_missing_trace | 0.0000 |
| equal_retrieval:query-layer-llamaindex | items_requiring_stage | 202.0000 |
| equal_retrieval:query-layer-llamaindex | items_without_required_stage | 0.0000 |
| equal_retrieval:query-layer-llamaindex | reference_items_with_required_stage | 0.0000 |
