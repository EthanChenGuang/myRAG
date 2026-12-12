# Phase 09 gates: FAIL

- Gates file: `eval/config/phase9-gates.json` (sha256 bd58851e71de, last commit bea1fbbb872e, 2 commit(s))

## Gates

| Rule | Decisions | Verdict | Measures | Offenders |
|---|---|---|---|---|
| composition | D-20, D-43 | pass | feature:point_in_time 27.0000; feature:reference_lookup 30.0000; feature:reference_unresolved 12.0000; feature:reference_expansion 18.0000; feature:as_of_proposal 12.0000 | - |
| G9-B-3 | D-20, D-36 | fail | prechunked:rank_hits 17.0000; prechunked:rank_n 21.0000; prechunked:wrong_version_kept 0.0000; prechunked:controls 3.0000; ingest:rank_hits 18.0000; ingest:rank_n 21.0000; ingest:wrong_version_kept 0.0000; ingest:controls 3.0000 | ingest:rank:18_of_21, prechunked:rank:17_of_21 |
| G9-B-5 | D-20, D-37 | fail | prechunked:rank_hits 8.0000; prechunked:rank_n 12.0000; prechunked:wrong_version_kept 0.0000; ingest:rank_hits 8.0000; ingest:rank_n 12.0000; ingest:wrong_version_kept 0.0000 | ingest:rank:8_of_12, prechunked:rank:8_of_12 |
| G9-C-1 | D-20, D-40 | pass | prechunked:resolved 30.0000; prechunked:registered 30.0000; ingest:resolved 30.0000; ingest:registered 30.0000 | - |
| G9-C-2 | D-20, D-40 | pass | prechunked:named_unit_top_k_hits 30.0000; prechunked:named_unit_top_k_n 30.0000; prechunked:named_unit_first_all_on_hits 30.0000; prechunked:named_unit_first_all_on_n 30.0000; ingest:named_unit_top_k_hits 30.0000; ingest:named_unit_top_k_n 30.0000; ingest:named_unit_first_all_on_hits 30.0000; ingest:named_unit_first_all_on_n 30.0000 | - |
| G9-C-3 | D-20, D-40 | pass | - | - |
| G9-C-4 | D-20, D-40 | pass | prechunked:no_answer_items 12.0000; ingest:no_answer_items 12.0000 | - |
| G9-C-5 | D-20, D-27 | fail | prechunked:invalid_citation_rate 0.1418; prechunked:largest_appended_tokens 461.0000; prechunked:cited_unit_in_context_hits 14.0000; prechunked:cited_unit_in_context_n 15.0000; ingest:invalid_citation_rate 0.1560; ingest:largest_appended_tokens 397.0000; ingest:cited_unit_in_context_hits 14.0000; ingest:cited_unit_in_context_n 15.0000 | ingest:cap-en-exp-008:no_answer_not_refused, ingest:cap-it-exp-006:no_answer_not_refused, ingest:cap-zh-exp-007:no_answer_not_refused, ingest:cited_unit_in_context:14_of_15, ingest:invalid_citation_rate, prechunked:cap-en-exp-008:no_answer_not_refused, prechunked:cap-it-exp-006:no_answer_not_refused, prechunked:cap-zh-exp-007:no_answer_not_refused, prechunked:cited_unit_in_context:14_of_15, prechunked:invalid_citation_rate |
| G9-X-1 | D-15, D-20 | pass | prechunked:untagged_items 12.0000; ingest:untagged_items 12.0000 | - |
| G9-MAIN-1-trace | D-20, D-40 | pass | prechunked:traces 571.0000; ingest:traces 719.0000 | - |

## Report-only (never gates)

| Reading | Run | Reference | Values |
|---|---|---|---|
| version_at_1 | fx-all-on-prechunked | - | version_at_1 0.6667; n 21.0000 |
| version_at_1 | fx-all-on-ingest | - | version_at_1 0.5238; n 21.0000 |
| R9-LAT | fx-all-on-prechunked | - | reference_resolve:n 112.0000; reference_resolve:p50_ms 41.0000; reference_resolve:p95_ms 68.0000; reference_resolve:budget_p95_ms 60.0000; reference_lookup:n 30.0000; reference_lookup:p50_ms 0.0000; reference_lookup:p95_ms 0.0000; reference_lookup:budget_p95_ms 60.0000; reference_expand:n 106.0000; reference_expand:p50_ms 7.0000; reference_expand:p95_ms 39.0000; reference_expand:budget_p95_ms 100.0000; source_recheck:n 30.0000; source_recheck:p50_ms 21.0000; source_recheck:p95_ms 36.0000; source_recheck:budget_p95_ms 150.0000 |
| R9-LAT | fx-all-on-ingest | - | reference_resolve:n 112.0000; reference_resolve:p50_ms 43.0000; reference_resolve:p95_ms 76.0000; reference_resolve:budget_p95_ms 60.0000; reference_lookup:n 30.0000; reference_lookup:p50_ms 0.0000; reference_lookup:p95_ms 0.0000; reference_lookup:budget_p95_ms 60.0000; reference_expand:n 102.0000; reference_expand:p50_ms 7.0000; reference_expand:p95_ms 57.0000; reference_expand:budget_p95_ms 100.0000; source_recheck:n 30.0000; source_recheck:p50_ms 31.0000; source_recheck:p95_ms 52.0000; source_recheck:budget_p95_ms 150.0000 |
| R9-CTL | fx-reference-prechunked | - | as_of_stripped 30.0000; feature_tagged_dev_items 100.0000 |
| R9-CTL | fx-reference-ingest | - | as_of_stripped 30.0000; feature_tagged_dev_items 100.0000 |
| G9-MAIN-2 | main-cap-proposal-prechunked | main-cap-layer-prechunked | changed_items 0.0000; items 571.0000 |
| G9-MAIN-2 | main-cap-proposal-ingest | main-cap-layer-ingest | changed_items 0.0000; items 719.0000 |

## Notes

- G9-C-3 compares each unresolved item under cap-keys with the same item under cap-reference, hash included; the hashes can be equal because plan 09-02 gives RAG_REFERENCE_KEYS no static hash key and plan 09-13 adds the per-request reference block only for a resolved reference or an unfinished resolve.
