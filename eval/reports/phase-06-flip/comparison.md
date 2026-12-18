# Phase 06 comparison

Result: PASS

Noise band: max(3 x baseline spread, 0.02) on Recall@5, Recall@10 and MRR over the overall, every language and every category slice. Paired differences are against the committed baseline of the run's fixture mode.

## Notes

- Fixture corpus only, fake query LLM (D-39), lexical fixture embedder. Wiring and no-harm proof; it gives no verdict on a flip (plan 06-60).
- Every switch compared here defaults to off in src/lib/env.ts; the on runs set them for the app under test only.
- Plan 06-60 (A-15) fixture proof: candidates prod (condense, translate, date normalization) and medical (condense only); expand, decompose, HyDE and the semantic cache off in both.
- Fixture runs supply no UI and no previous-turn language hint; the eval pins zh,en,it with primary en.
- The shipped defaults stay off: RAG_QUERY_LAYER=false and RAG_SEMANTIC_CACHE=off in src/lib/env.ts.

## Verdicts

| Check | Verdict | Evidence |
|---|---|---|
| (a) Layer off: legacy paired differences zero in both modes, query-layer-off equals v2-all-off | PASS | legacy-prechunked/gate, legacy-prechunked/paired_all_zero, legacy-ingest/gate, legacy-ingest/paired_all_zero, query-layer-off-prechunked/equal_runs:v2-all-off-prechunked, query-layer-off-ingest/equal_runs:v2-all-off-ingest |
| (prod) Candidate prod: no named slice beyond the noise band against query-layer-off in both modes; transform delays | PASS | q06-flip-prod-prechunked/slice_hold:query-layer-off-prechunked, q06-flip-prod-prechunked/transform_delays, q06-flip-prod-ingest/slice_hold:query-layer-off-ingest, q06-flip-prod-ingest/transform_delays |
| (medical) Candidate medical: no named slice beyond the noise band against query-layer-off in both modes; transform delays | PASS | q06-flip-medical-prechunked/slice_hold:query-layer-off-prechunked, q06-flip-medical-prechunked/transform_delays, q06-flip-medical-ingest/slice_hold:query-layer-off-ingest, q06-flip-medical-ingest/transform_delays |

## Summary

| Check | Result | Runs |
|---|---|---|
| Every switch off: paired differences all zero | PASS | legacy-prechunked, legacy-ingest |
| Gated runs pass (negative controls fail as designed) | PASS | legacy-prechunked, legacy-ingest |
| Noise-band violations: 0 | PASS | legacy-ingest, legacy-prechunked |

## Runs

### legacy-prechunked

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false.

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

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| paired_all_zero | PASS | - |

### legacy-ingest

Fixture mode: ingest. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false.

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

Recall@5 0.7217, Recall@10 0.7289, MRR 0.6730, correct refusal 1.0000, false refusal 0.1798, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| paired_all_zero | PASS | - |

### v2-all-off-prechunked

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
| report_only | PASS | reported, not gated |

### query-layer-off-prechunked

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_LAYER=false.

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
| equal_runs:v2-all-off-prechunked | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-all-off-prechunked | items_compared | 571.0000 |
| equal_runs:v2-all-off-prechunked | items_differing | 0.0000 |

### q06-flip-prod-prechunked

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_CONDENSE=true, RAG_QUERY_DATE_NORMALIZE=true, RAG_QUERY_DECOMPOSE=false, RAG_QUERY_EXPAND=false, RAG_QUERY_HYDE=false, RAG_QUERY_LAYER=true, RAG_QUERY_TRANSLATE=true, RAG_SEMANTIC_CACHE=off.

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

Recall@5 0.8444, Recall@10 0.8580, MRR 0.7986, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| slice_hold:query-layer-off-prechunked | PASS | - |
| transform_delays | PASS | - |

| Check | Measure | Value |
|---|---|---|
| slice_hold:query-layer-off-prechunked | category:compound:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:compound:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:compound:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:cross_lingual:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:cross_lingual:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:cross_lingual:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:multi_turn:mrr_delta | 0.0438 |
| slice_hold:query-layer-off-prechunked | category:multi_turn:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:multi_turn:recall_at_5_delta | 0.0625 |
| slice_hold:query-layer-off-prechunked | language:en:mrr_delta | 0.0026 |
| slice_hold:query-layer-off-prechunked | language:en:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:en:recall_at_5_delta | 0.0090 |
| slice_hold:query-layer-off-prechunked | language:it:mrr_delta | 0.0061 |
| slice_hold:query-layer-off-prechunked | language:it:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:it:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:zh:mrr_delta | -0.0012 |
| slice_hold:query-layer-off-prechunked | language:zh:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:zh:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | overall:mrr_delta | 0.0027 |
| slice_hold:query-layer-off-prechunked | overall:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | overall:recall_at_5_delta | 0.0038 |

### q06-flip-medical-prechunked

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_CONDENSE=true, RAG_QUERY_DATE_NORMALIZE=false, RAG_QUERY_DECOMPOSE=false, RAG_QUERY_EXPAND=false, RAG_QUERY_HYDE=false, RAG_QUERY_LAYER=true, RAG_QUERY_TRANSLATE=false, RAG_SEMANTIC_CACHE=off.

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

Recall@5 0.8444, Recall@10 0.8580, MRR 0.8005, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| slice_hold:query-layer-off-prechunked | PASS | - |
| transform_delays | PASS | - |

| Check | Measure | Value |
|---|---|---|
| slice_hold:query-layer-off-prechunked | category:compound:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:compound:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:compound:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:cross_lingual:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:cross_lingual:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:cross_lingual:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:multi_turn:mrr_delta | 0.0750 |
| slice_hold:query-layer-off-prechunked | category:multi_turn:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | category:multi_turn:recall_at_5_delta | 0.0625 |
| slice_hold:query-layer-off-prechunked | language:en:mrr_delta | 0.0071 |
| slice_hold:query-layer-off-prechunked | language:en:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:en:recall_at_5_delta | 0.0090 |
| slice_hold:query-layer-off-prechunked | language:it:mrr_delta | 0.0061 |
| slice_hold:query-layer-off-prechunked | language:it:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:it:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:zh:mrr_delta | -0.0012 |
| slice_hold:query-layer-off-prechunked | language:zh:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | language:zh:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | overall:mrr_delta | 0.0045 |
| slice_hold:query-layer-off-prechunked | overall:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-prechunked | overall:recall_at_5_delta | 0.0038 |

### v2-all-off-ingest

Fixture mode: ingest. Result: PASS.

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

Recall@5 0.8256, Recall@10 0.8385, MRR 0.7575, correct refusal 0.9884, false refusal 0.0534, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| report_only | PASS | reported, not gated |

### query-layer-off-ingest

Fixture mode: ingest. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_LAYER=false.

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

Recall@5 0.8256, Recall@10 0.8385, MRR 0.7575, correct refusal 0.9884, false refusal 0.0534, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| equal_runs:v2-all-off-ingest | PASS | - |

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-all-off-ingest | items_compared | 719.0000 |
| equal_runs:v2-all-off-ingest | items_differing | 0.0000 |

### q06-flip-prod-ingest

Fixture mode: ingest. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_CONDENSE=true, RAG_QUERY_DATE_NORMALIZE=true, RAG_QUERY_DECOMPOSE=false, RAG_QUERY_EXPAND=false, RAG_QUERY_HYDE=false, RAG_QUERY_LAYER=true, RAG_QUERY_TRANSLATE=true, RAG_SEMANTIC_CACHE=off.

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

Recall@5 0.8256, Recall@10 0.8413, MRR 0.7646, correct refusal 0.9884, false refusal 0.0506, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| slice_hold:query-layer-off-ingest | PASS | - |
| transform_delays | PASS | - |

| Check | Measure | Value |
|---|---|---|
| slice_hold:query-layer-off-ingest | category:compound:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:compound:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:compound:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:cross_lingual:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:cross_lingual:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:cross_lingual:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:multi_turn:mrr_delta | 0.1583 |
| slice_hold:query-layer-off-ingest | category:multi_turn:recall_at_10_delta | 0.0625 |
| slice_hold:query-layer-off-ingest | category:multi_turn:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:en:mrr_delta | 0.0106 |
| slice_hold:query-layer-off-ingest | language:en:recall_at_10_delta | 0.0066 |
| slice_hold:query-layer-off-ingest | language:en:recall_at_5_delta | 0.0066 |
| slice_hold:query-layer-off-ingest | language:it:mrr_delta | 0.0094 |
| slice_hold:query-layer-off-ingest | language:it:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:it:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:zh:mrr_delta | -0.0009 |
| slice_hold:query-layer-off-ingest | language:zh:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:zh:recall_at_5_delta | -0.0102 |
| slice_hold:query-layer-off-ingest | overall:mrr_delta | 0.0071 |
| slice_hold:query-layer-off-ingest | overall:recall_at_10_delta | 0.0028 |
| slice_hold:query-layer-off-ingest | overall:recall_at_5_delta | 0.0000 |

### q06-flip-medical-ingest

Fixture mode: ingest. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_QUERY_CONDENSE=true, RAG_QUERY_DATE_NORMALIZE=false, RAG_QUERY_DECOMPOSE=false, RAG_QUERY_EXPAND=false, RAG_QUERY_HYDE=false, RAG_QUERY_LAYER=true, RAG_QUERY_TRANSLATE=false, RAG_SEMANTIC_CACHE=off.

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

Recall@5 0.8256, Recall@10 0.8413, MRR 0.7646, correct refusal 0.9884, false refusal 0.0506, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| slice_hold:query-layer-off-ingest | PASS | - |
| transform_delays | PASS | - |

| Check | Measure | Value |
|---|---|---|
| slice_hold:query-layer-off-ingest | category:compound:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:compound:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:compound:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:cross_lingual:mrr_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:cross_lingual:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:cross_lingual:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | category:multi_turn:mrr_delta | 0.1583 |
| slice_hold:query-layer-off-ingest | category:multi_turn:recall_at_10_delta | 0.0625 |
| slice_hold:query-layer-off-ingest | category:multi_turn:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:en:mrr_delta | 0.0106 |
| slice_hold:query-layer-off-ingest | language:en:recall_at_10_delta | 0.0066 |
| slice_hold:query-layer-off-ingest | language:en:recall_at_5_delta | 0.0066 |
| slice_hold:query-layer-off-ingest | language:it:mrr_delta | 0.0094 |
| slice_hold:query-layer-off-ingest | language:it:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:it:recall_at_5_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:zh:mrr_delta | -0.0009 |
| slice_hold:query-layer-off-ingest | language:zh:recall_at_10_delta | 0.0000 |
| slice_hold:query-layer-off-ingest | language:zh:recall_at_5_delta | -0.0102 |
| slice_hold:query-layer-off-ingest | overall:mrr_delta | 0.0071 |
| slice_hold:query-layer-off-ingest | overall:recall_at_10_delta | 0.0028 |
| slice_hold:query-layer-off-ingest | overall:recall_at_5_delta | 0.0000 |
