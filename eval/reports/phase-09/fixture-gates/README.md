# Phase 09 gates: PASS

- Gates file: `eval/config/phase9-gates.json` (sha256 bd58851e71de, last commit bea1fbbb872e, 2 commit(s))

## Gates

| Rule | Decisions | Verdict | Measures | Offenders |
|---|---|---|---|---|
| composition | D-20, D-43 | pass | feature:point_in_time 27.0000; feature:reference_lookup 30.0000; feature:reference_unresolved 12.0000; feature:reference_expansion 18.0000; feature:as_of_proposal 12.0000 | - |
| G9-B-3 | D-20, D-36 | pass | prechunked:rank_hits 21.0000; prechunked:rank_n 21.0000; prechunked:wrong_version_kept 0.0000; prechunked:controls 3.0000; ingest:rank_hits 21.0000; ingest:rank_n 21.0000; ingest:wrong_version_kept 0.0000; ingest:controls 3.0000 | - |
| G9-B-5 | D-20, D-37 | pass | prechunked:rank_hits 12.0000; prechunked:rank_n 12.0000; prechunked:wrong_version_kept 0.0000; ingest:rank_hits 12.0000; ingest:rank_n 12.0000; ingest:wrong_version_kept 0.0000 | - |
| G9-C-1 | D-20, D-40 | pass | prechunked:resolved 30.0000; prechunked:registered 30.0000; ingest:resolved 30.0000; ingest:registered 30.0000 | - |
| G9-C-2 | D-20, D-40 | pass | prechunked:named_unit_top_k_hits 30.0000; prechunked:named_unit_top_k_n 30.0000; prechunked:named_unit_first_all_on_hits 30.0000; prechunked:named_unit_first_all_on_n 30.0000; ingest:named_unit_top_k_hits 30.0000; ingest:named_unit_top_k_n 30.0000; ingest:named_unit_first_all_on_hits 30.0000; ingest:named_unit_first_all_on_n 30.0000 | - |
| G9-C-3 | D-20, D-40 | pass | - | - |
| G9-C-4 | D-20, D-40 | pass | prechunked:no_answer_items 12.0000; ingest:no_answer_items 12.0000 | - |
| G9-C-5 | D-20, D-27 | pass | prechunked:invalid_citation_rate 0.0000; prechunked:largest_appended_tokens 461.0000; prechunked:cited_unit_in_context_hits 15.0000; prechunked:cited_unit_in_context_n 15.0000; ingest:invalid_citation_rate 0.0000; ingest:largest_appended_tokens 397.0000; ingest:cited_unit_in_context_hits 15.0000; ingest:cited_unit_in_context_n 15.0000 | - |
| G9-X-1 | D-15, D-20 | pass | prechunked:untagged_items 12.0000; ingest:untagged_items 12.0000 | - |
| G9-MAIN-1-trace | D-20, D-40 | pass | prechunked:traces 571.0000; ingest:traces 719.0000 | - |

## Report-only (never gates)

| Reading | Run | Reference | Values |
|---|---|---|---|
| version_at_1 | fx-all-on-prechunked | - | version_at_1 1.0000; n 21.0000 |
| version_at_1 | fx-all-on-ingest | - | version_at_1 1.0000; n 21.0000 |
| R9-LAT | fx-all-on-prechunked | - | reference_resolve:n 112.0000; reference_resolve:p50_ms 45.0000; reference_resolve:p95_ms 74.0000; reference_resolve:budget_p95_ms 60.0000; reference_lookup:n 30.0000; reference_lookup:p50_ms 0.0000; reference_lookup:p95_ms 0.0000; reference_lookup:budget_p95_ms 60.0000; reference_expand:n 109.0000; reference_expand:p50_ms 8.0000; reference_expand:p95_ms 42.0000; reference_expand:budget_p95_ms 100.0000; source_recheck:n 30.0000; source_recheck:p50_ms 25.0000; source_recheck:p95_ms 40.0000; source_recheck:budget_p95_ms 150.0000 |
| R9-LAT | fx-all-on-ingest | - | reference_resolve:n 112.0000; reference_resolve:p50_ms 44.0000; reference_resolve:p95_ms 82.0000; reference_resolve:budget_p95_ms 60.0000; reference_lookup:n 30.0000; reference_lookup:p50_ms 0.0000; reference_lookup:p95_ms 0.0000; reference_lookup:budget_p95_ms 60.0000; reference_expand:n 109.0000; reference_expand:p50_ms 8.0000; reference_expand:p95_ms 56.0000; reference_expand:budget_p95_ms 100.0000; source_recheck:n 30.0000; source_recheck:p50_ms 32.0000; source_recheck:p95_ms 49.0000; source_recheck:budget_p95_ms 150.0000 |
| R9-CTL | fx-reference-prechunked | - | as_of_stripped 30.0000; feature_tagged_dev_items 100.0000 |
| R9-CTL | fx-reference-ingest | - | as_of_stripped 30.0000; feature_tagged_dev_items 100.0000 |
| G9-MAIN-2 | main-cap-proposal-prechunked | main-cap-layer-prechunked | changed_items 0.0000; items 571.0000 |
| G9-MAIN-2 | main-cap-proposal-ingest | main-cap-layer-ingest | changed_items 0.0000; items 719.0000 |

## Notes

- G9-C-3 compares each unresolved item under cap-keys with the same item under cap-reference, hash included; the hashes can be equal because plan 09-02 gives RAG_REFERENCE_KEYS no static hash key and plan 09-13 adds the per-request reference block only for a resolved reference or an unfinished resolve.
