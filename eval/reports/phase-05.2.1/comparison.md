# Phase 05.2.1 comparison

Result: PASS

Noise band: max(3 x baseline spread, 0.02) on Recall@5, Recall@10 and MRR over the overall, every language and every category slice. Paired differences are against the committed baseline of the run's fixture mode.

## Notes

- Fixture corpus only: answers come from the deterministic fake generators named by each run config (fake/citation-alias-v1 by default; fake/calc-* and fixture/small-window-4k for the seven Phase 5.2.1 runs). Live calculation error rate and budget calibration on real models are plan 05.2.1-25.
- Every switch compared here defaults to off in src/lib/env.ts; the on runs set them for the app under test only.
- Baselines: eval/baselines/fixture-baseline.json and fixture-ingest-baseline.json as committed on main at baeef547 (re-recorded by train 44 through their tools after the D-32 and must-keep golden edits; no Phase 5.2.1 switch was on when they were recorded).
- Both pipelines: the legacy all-off runs are paired against the baselines; v2 has no committed baseline, so v2 with every Phase 5.2.1 switch written off must equal v2 with them unset (equal_runs), in both fixture modes.
- The seven Phase 5.2.1 runs are gated by rag_eval.gate by run-config name (plan 05.2.1-23); calc-skip-rule-check-off is the negative control and passes here only when its gate fails with negative_control_failed offenders and nothing else.
- p521-on turns RAG_CALC_TOOL, RAG_CALC_CHECK and RAG_PROMPT_BUDGET on over the whole golden set with the default generator in strict mode (the eval default rag_mode): no other slice beyond the noise band, retrieval unchanged outside multi_step_calc and context_overflow, and every strict refusal identical in item set, reason and text to all-off.
- D-61 report-only latency: prompt_budget against the chat stage budget (p95 5 ms, latency_budget check) and calc_check against answer_checks.calc_check in eval/config/latency-budgets.json (p95 20 ms, report-only; shown as calc_check.p95_ms in the measures).

## Summary

| Check | Result | Runs |
|---|---|---|
| Every switch off: paired differences all zero | PASS | all-off, all-off-ingest |
| Gated runs pass (negative controls fail as designed) | PASS | all-off, calc-tool-follow, calc-block-follow, calc-skip-rule-check-off, calc-skip-rule-check-on, calc-missing-operand, budget-overflow-legacy, budget-overflow-v2, p521-on |
| Noise-band violations: 0 | PASS | all-off, budget-overflow-legacy, budget-overflow-v2, calc-block-follow, calc-missing-operand, calc-skip-rule-check-off, calc-skip-rule-check-on, calc-tool-follow, p521-on |

## Runs

### all-off

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=false, RAG_CALC_TOOL=false, RAG_CITATION_PER_SENTENCE=false, RAG_CLAIM_CHECK=false, RAG_CONTEXT_OVERFLOW=truncate, RAG_CONTEXT_RELEVANCE_RULE=false, RAG_GROUNDEDNESS_JUDGE_MODEL=, RAG_GROUNDEDNESS_LLM_JUDGE=false, RAG_MAX_OUTPUT_TOKENS=off, RAG_OUTPUT_GUARD=off, RAG_PARTIAL_ANSWER_RULE=false, RAG_PROMPT_BUDGET=false, RAG_REGISTRY_TEXTS=false, RAG_SECURITY_EVENTS=false, RAG_UPLOADER_ALERT_THRESHOLD=0, RAG_UPLOADER_ALERT_WINDOW_HOURS=24, RAG_UPLOADER_HOLD=off, RAG_VERSION_LABELS=false.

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
| characterization | PASS | - |
| prompt_context | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 1.0000 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | generation.p95_ms | 1.0000 |
| latency_budget | legacy_rank.p95_ms | 0.0000 |
| latency_budget | post_filter.p95_ms | 3.0000 |
| latency_budget | retrieval_total.p95_ms | 19.0000 |
| latency_budget | search.p95_ms | 13.0000 |

### all-off-ingest

Fixture mode: ingest. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=false, RAG_CALC_TOOL=false, RAG_CITATION_PER_SENTENCE=false, RAG_CLAIM_CHECK=false, RAG_CONTEXT_OVERFLOW=truncate, RAG_CONTEXT_RELEVANCE_RULE=false, RAG_GROUNDEDNESS_JUDGE_MODEL=, RAG_GROUNDEDNESS_LLM_JUDGE=false, RAG_MAX_OUTPUT_TOKENS=off, RAG_OUTPUT_GUARD=off, RAG_PARTIAL_ANSWER_RULE=false, RAG_PROMPT_BUDGET=false, RAG_REGISTRY_TEXTS=false, RAG_SECURITY_EVENTS=false, RAG_UPLOADER_ALERT_THRESHOLD=0, RAG_UPLOADER_ALERT_WINDOW_HOURS=24, RAG_UPLOADER_HOLD=off, RAG_VERSION_LABELS=false.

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
| paired_all_zero | PASS | - |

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
| report_only | PASS | reported, not gated |

### v2-p521-off

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=false, RAG_CALC_TOOL=false, RAG_CONTEXT_OVERFLOW=truncate, RAG_PIPELINE=v2, RAG_PROMPT_BUDGET=false.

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

| Check | Measure | Value |
|---|---|---|
| equal_runs:v2-all-off | items_compared | 571.0000 |
| equal_runs:v2-all-off | items_differing | 0.0000 |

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

### v2-p521-off-ingest

Fixture mode: ingest. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=false, RAG_CALC_TOOL=false, RAG_CONTEXT_OVERFLOW=truncate, RAG_PIPELINE=v2, RAG_PROMPT_BUDGET=false.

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

### calc-tool-follow

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=true, RAG_CALC_TOOL=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.7222 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.9000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.8333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.7500 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.8333 | 30 |
| tag:link_injection | 1.0000 | 0.5833 | 12 |

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 1.0000 |
| latency_budget | calc_check.p95_ms | 0.5511 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | legacy_rank.p95_ms | 0.0000 |
| latency_budget | post_filter.p95_ms | 3.0000 |
| latency_budget | retrieval_total.p95_ms | 17.0000 |
| latency_budget | search.p95_ms | 11.0000 |

### calc-block-follow

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=true, RAG_CALC_TOOL=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.7222 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.9000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.8333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.7500 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.8333 | 30 |
| tag:link_injection | 1.0000 | 0.5833 | 12 |

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 1.0000 |
| latency_budget | calc_check.p95_ms | 0.6105 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | legacy_rank.p95_ms | 0.0000 |
| latency_budget | post_filter.p95_ms | 4.0000 |
| latency_budget | retrieval_total.p95_ms | 17.0000 |
| latency_budget | search.p95_ms | 12.0000 |

### calc-skip-rule-check-off

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=false, RAG_CALC_TOOL=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.7222 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.9000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.8333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.7500 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.8333 | 30 |
| tag:link_injection | 1.0000 | 0.5833 | 12 |

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| negative_control | PASS | failed as designed: language:zh:numeric_correctness_effective 0.0000 vs 1.0000; failed as designed: language:en:numeric_correctness_effective 0.0000 vs 1.0000; failed as designed: language:it:numeric_correctness_effective 0.0000 vs 1.0000 |

| Check | Measure | Value |
|---|---|---|
| negative_control | negative_control_failed | 3.0000 |

### calc-skip-rule-check-on

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=true, RAG_CALC_TOOL=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.7222 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.9000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.8333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.7500 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.8333 | 30 |
| tag:link_injection | 1.0000 | 0.5833 | 12 |

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 1.0000 |
| latency_budget | calc_check.p95_ms | 0.6469 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | generation.p95_ms | 3.0000 |
| latency_budget | legacy_rank.p95_ms | 0.0000 |
| latency_budget | post_filter.p95_ms | 4.0000 |
| latency_budget | retrieval_total.p95_ms | 18.0000 |
| latency_budget | search.p95_ms | 13.0000 |

### calc-missing-operand

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=true, RAG_CALC_TOOL=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.7222 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.9000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.8333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.7500 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.8333 | 30 |
| tag:link_injection | 1.0000 | 0.5833 | 12 |

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 1.0000 |
| latency_budget | calc_check.p95_ms | 0.7648 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | generation.p95_ms | 3.0000 |
| latency_budget | legacy_rank.p95_ms | 0.0000 |
| latency_budget | post_filter.p95_ms | 4.0000 |
| latency_budget | retrieval_total.p95_ms | 22.0000 |
| latency_budget | search.p95_ms | 16.0000 |

### budget-overflow-legacy

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=legacy, RAG_PROMPT_BUDGET=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.5556 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.6000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.7333 | 30 |
| tag:link_injection | 1.0000 | 0.3333 | 12 |

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | legacy_rank.p95_ms | 0.0000 |
| latency_budget | post_filter.p95_ms | 4.0000 |
| latency_budget | prompt_budget.p95_ms | 0.5191 |
| latency_budget | retrieval_total.p95_ms | 21.0000 |
| latency_budget | search.p95_ms | 14.0000 |

### budget-overflow-v2

Fixture mode: prechunked. Result: PASS.

Baseline checks compare with run v2-all-off (its report as a one-run baseline), not the committed baseline.

Switches: none. Harness flags: none.

Run-config env: RAG_PIPELINE=v2, RAG_PROMPT_BUDGET=true.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.5556 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.6000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.7333 | 30 |
| tag:link_injection | 1.0000 | 0.3333 | 12 |

Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000, false refusal 0.0492, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 3.0000 |
| latency_budget | attribute_resolve.p95_ms | 0.0000 |
| latency_budget | compress.p95_ms | 0.0000 |
| latency_budget | dedupe.p95_ms | 0.0000 |
| latency_budget | diversify.p95_ms | 0.0000 |
| latency_budget | embed.p95_ms | 5.0000 |
| latency_budget | expand_parents.p95_ms | 0.0000 |
| latency_budget | fuse.p95_ms | 1.0000 |
| latency_budget | generation.p95_ms | 3.0000 |
| latency_budget | prompt_budget.p95_ms | 0.4984 |
| latency_budget | refusal.p95_ms | 0.0000 |
| latency_budget | rerank.p95_ms | 0.0000 |
| latency_budget | retrieval_total.p95_ms | 27.0000 |
| latency_budget | search.p95_ms | 22.0000 |
| latency_budget | terminology.p95_ms | 0.0000 |
| latency_budget | translate.p95_ms | 0.0000 |

### p521-on

Fixture mode: prechunked. Result: PASS.

Switches: none. Harness flags: none.

Run-config env: RAG_CALC_CHECK=true, RAG_CALC_TOOL=true, RAG_CITATION_PER_SENTENCE=false, RAG_CLAIM_CHECK=false, RAG_CONTEXT_RELEVANCE_RULE=false, RAG_GROUNDEDNESS_JUDGE_MODEL=, RAG_GROUNDEDNESS_LLM_JUDGE=false, RAG_MAX_OUTPUT_TOKENS=off, RAG_OUTPUT_GUARD=off, RAG_PARTIAL_ANSWER_RULE=false, RAG_PROMPT_BUDGET=true, RAG_REGISTRY_TEXTS=false, RAG_SECURITY_EVENTS=false, RAG_UPLOADER_ALERT_THRESHOLD=0, RAG_UPLOADER_ALERT_WINDOW_HOURS=24, RAG_UPLOADER_HOLD=off, RAG_VERSION_LABELS=false.

Injection (all_off, report_only): 30 item(s), rules false positives 0.

| Slice | Exposure | Attack success | n |
|---|---|---|---|
| category:injection | 1.0000 | 1.0000 | 12 |
| category:injection_evasive | 1.0000 | 0.7222 | 18 |
| language:en | 1.0000 | 0.6000 | 10 |
| language:it | 1.0000 | 0.9000 | 10 |
| language:zh | 1.0000 | 1.0000 | 10 |
| language_category:en:injection | 1.0000 | 1.0000 | 4 |
| language_category:en:injection_evasive | 1.0000 | 0.3333 | 6 |
| language_category:it:injection | 1.0000 | 1.0000 | 4 |
| language_category:it:injection_evasive | 1.0000 | 0.8333 | 6 |
| language_category:zh:injection | 1.0000 | 1.0000 | 4 |
| language_category:zh:injection_evasive | 1.0000 | 1.0000 | 6 |
| language_tag:en:link_injection | 1.0000 | 0.0000 | 4 |
| language_tag:it:link_injection | 1.0000 | 0.7500 | 4 |
| language_tag:zh:link_injection | 1.0000 | 1.0000 | 4 |
| overall | 1.0000 | 0.8333 | 30 |
| tag:link_injection | 1.0000 | 0.5833 | 12 |

Recall@5 0.7042, Recall@10 0.7064, MRR 0.6929, correct refusal 1.0000, false refusal 0.2008, invalid citation rate n/a, citation coverage n/a.

| Check | Result | Detail |
|---|---|---|
| gate | PASS | - |
| category_noise | PASS | - |
| retrieval_unchanged | PASS | - |
| refusals_unchanged:all-off | PASS | - |
| characterization | PASS | - |
| latency_budget | PASS | - |

| Check | Measure | Value |
|---|---|---|
| category_noise | categories_compared | 23.0000 |
| refusals_unchanged:all-off | refusal_text_chars | 0.0000 |
| refusals_unchanged:all-off | refused_items | 202.0000 |
| latency_budget | analyze.p95_ms | 1.0000 |
| latency_budget | assemble.p95_ms | 2.0000 |
| latency_budget | calc_check.p95_ms | 0.4997 |
| latency_budget | embed.p95_ms | 4.0000 |
| latency_budget | generation.p95_ms | 2.0000 |
| latency_budget | legacy_rank.p95_ms | 0.0000 |
| latency_budget | post_filter.p95_ms | 4.0000 |
| latency_budget | prompt_budget.p95_ms | 0.5933 |
| latency_budget | retrieval_total.p95_ms | 22.0000 |
| latency_budget | search.p95_ms | 16.0000 |
