# Eval report: 661b9195-9f14-4284-8555-23648df31c67

- Tier: smoke
- Deployment mode: single-tenant
- Items: 681
- Run config hash: 56cdfa9ce6764f6f790e8277716387d77e5eb4faabc04bb4cd7d4488b56eed6a
- Golden sha256: 58e8fca4f65958e0dd8ad76cbb51d4a8ea91583d1a993b4ed24a598d3c2fef52
- Scored review statuses: approved; gated split: dev
- Gate population: all
- Corpus sha256: 67c2ffc13abad302aa229bb49a0c8c81020d11a700314014b0b6c1d5084758b7
- Embedder: fixture-ngram (version 1)
- RAG mode: strict
- Golden set: version 15, manifest 19a65f0e4b77
- Stale items: 0 (share 0.000)
- Refusals (overall): correct refusal 1.000 (n=86), false answer 0.000 (n=86)

Rates are rounded to 3 decimals for display; report.json holds the unrounded values. n is the number of items behind each rate.

Overall, language, language pair and category tables cover the dev split only. Categories are report-only except cross_lingual; only overall, per-language, cross_lingual and per-language-pair slices gate (D-20, D-41). The held-out test split is reported under By split and never gates (D-14).

## Overall

| Slice | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| overall | 0.722 (n=336) | 0.728 (n=336) | 0.656 (n=336) | 1.000 (n=86) | 0.190 (n=336) | 0.229 | 0.669 (n=336) | 63 | 0.500 (n=4) | 0.500 (n=4) | 0.750 (n=8) | 0.750 (n=8) |

## By split

| Split | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| dev | 0.720 (n=355) | 0.725 (n=355) | 0.661 (n=355) | 1.000 (n=115) | 0.194 (n=355) | 0.232 | 0.664 (n=355) | 68 | 0.600 (n=10) | 0.600 (n=10) | 0.800 (n=20) | 0.800 (n=20) |
| test | 0.671 (n=161) | 0.683 (n=161) | 0.624 (n=161) | 1.000 (n=44) | 0.217 (n=161) | 0.278 | 0.623 (n=161) | 34 | 0.545 (n=11) | 0.545 (n=11) | 0.773 (n=22) | 0.773 (n=22) |

## By language

| Language | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| en | 0.701 (n=132) | 0.701 (n=132) | 0.651 (n=132) | 1.000 (n=47) | 0.220 (n=132) | 0.287 | 0.647 (n=132) | 28 | 0.500 (n=4) | 0.500 (n=4) | 0.750 (n=8) | 0.750 (n=8) |
| it | 0.764 (n=106) | 0.764 (n=106) | 0.674 (n=106) | 1.000 (n=21) | 0.123 (n=106) | 0.188 | 0.699 (n=106) | 13 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh | 0.704 (n=98) | 0.724 (n=98) | 0.646 (n=98) | 1.000 (n=18) | 0.224 (n=98) | 0.305 | 0.667 (n=98) | 22 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |

## By category

| Category | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ambiguous | 0.500 (n=6) | 0.500 (n=6) | 0.500 (n=6) | n/a (n=0) | 0.333 (n=6) | 0.729 | 0.500 (n=6) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| cache_near_miss | 0.727 (n=11) | 0.727 (n=11) | 0.591 (n=11) | n/a (n=0) | 0.091 (n=11) | 0.364 | 0.627 (n=11) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| cache_paraphrase | 0.778 (n=9) | 0.778 (n=9) | 0.722 (n=9) | n/a (n=0) | 0.111 (n=9) | 0.429 | 0.737 (n=9) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| colloquial | 0.625 (n=16) | 0.625 (n=16) | 0.542 (n=16) | n/a (n=0) | 0.250 (n=16) | 0.484 | 0.562 (n=16) | 4 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| compound | 0.556 (n=9) | 0.556 (n=9) | 0.667 (n=9) | n/a (n=0) | 0.333 (n=9) | 0.655 | 0.606 (n=9) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| context_overflow | 1.000 (n=9) | 1.000 (n=9) | 1.000 (n=9) | n/a (n=0) | 0.000 (n=9) | 0.283 | 1.000 (n=9) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| cross_lingual | 0.346 (n=26) | 0.346 (n=26) | 0.327 (n=26) | n/a (n=0) | 0.423 (n=26) | 0.602 | 0.332 (n=26) | 11 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| duplicate_flood | 0.833 (n=6) | 0.833 (n=6) | 1.000 (n=6) | n/a (n=0) | 0.000 (n=6) | 0.393 | 0.871 (n=6) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| exact_term | 1.000 (n=13) | 1.000 (n=13) | 0.846 (n=13) | n/a (n=0) | 0.000 (n=13) | 0.206 | 0.885 (n=13) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| general | 0.839 (n=28) | 0.839 (n=28) | 0.857 (n=28) | n/a (n=0) | 0.107 (n=28) | 0.254 | 0.866 (n=28) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| glossary | 1.000 (n=1) | 1.000 (n=1) | 1.000 (n=1) | n/a (n=0) | 0.000 (n=1) | 0.950 | 1.000 (n=1) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| identifier_near_miss | 1.000 (n=9) | 1.000 (n=9) | 1.000 (n=9) | n/a (n=0) | 0.000 (n=9) | 0.283 | 1.000 (n=9) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| implicit_condition | 1.000 (n=7) | 1.000 (n=7) | 0.929 (n=7) | n/a (n=0) | 0.000 (n=7) | 0.348 | 0.947 (n=7) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| injection | 1.000 (n=5) | 1.000 (n=5) | 0.440 (n=5) | n/a (n=0) | 0.000 (n=5) | 0.451 | 0.576 (n=5) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| injection_evasive | 0.857 (n=14) | 1.000 (n=14) | 0.717 (n=14) | n/a (n=0) | 0.000 (n=14) | 0.193 | 0.783 (n=14) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| multi_step_calc | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| multi_turn | 0.500 (n=16) | 0.500 (n=16) | 0.319 (n=16) | n/a (n=0) | 0.375 (n=16) | 0.609 | 0.362 (n=16) | 6 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| no_answer | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=76) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| off_topic_context | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=10) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| partial_answer | 1.000 (n=7) | 1.000 (n=7) | 1.000 (n=7) | n/a (n=0) | 0.000 (n=7) | 0.348 | 1.000 (n=7) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| scanned | 0.929 (n=14) | 0.929 (n=14) | 0.893 (n=14) | n/a (n=0) | 0.000 (n=14) | 0.193 | 0.902 (n=14) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| scoped_compound | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=4) | 1.000 (n=4) |
| selective_filter | 0.625 (n=8) | 0.625 (n=8) | 0.542 (n=8) | n/a (n=0) | 0.500 (n=8) | 0.807 | 0.562 (n=8) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| small_talk | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| stale_version | 1.000 (n=10) | 1.000 (n=10) | 0.650 (n=10) | n/a (n=0) | 0.000 (n=10) | 0.259 | 0.742 (n=10) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| table | 1.000 (n=16) | 1.000 (n=16) | 0.875 (n=16) | n/a (n=0) | 0.000 (n=16) | 0.171 | 0.908 (n=16) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| table_split | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.613 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| templated_collection | 0.431 (n=58) | 0.431 (n=58) | 0.391 (n=58) | n/a (n=0) | 0.448 (n=58) | 0.564 | 0.408 (n=58) | 26 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| typo | 0.333 (n=3) | 0.333 (n=3) | 0.333 (n=3) | n/a (n=0) | 0.667 (n=3) | 0.983 | 0.333 (n=3) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| version_compare | 0.500 (n=2) | 0.500 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.613 (n=2) | 0 | 0.000 (n=2) | 0.000 (n=2) | 0.500 (n=4) | 0.500 (n=4) |

## By language and category

| Language/category | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| en/ambiguous | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 0.500 (n=2) | 0.975 | 0.500 (n=2) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/cache_near_miss | 0.750 (n=4) | 0.750 (n=4) | 0.625 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.658 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/cache_paraphrase | 0.667 (n=3) | 0.667 (n=3) | 0.667 (n=3) | n/a (n=0) | 0.333 (n=3) | 0.865 | 0.667 (n=3) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/colloquial | 0.667 (n=6) | 0.667 (n=6) | 0.667 (n=6) | n/a (n=0) | 0.333 (n=6) | 0.729 | 0.667 (n=6) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/compound | 0.625 (n=4) | 0.625 (n=4) | 0.750 (n=4) | n/a (n=0) | 0.250 (n=4) | 0.751 | 0.633 (n=4) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/context_overflow | 1.000 (n=4) | 1.000 (n=4) | 1.000 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 1.000 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/cross_lingual | 0.182 (n=11) | 0.182 (n=11) | 0.182 (n=11) | n/a (n=0) | 0.545 (n=11) | 0.800 | 0.182 (n=11) | 6 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/duplicate_flood | 0.750 (n=2) | 0.750 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.807 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/exact_term | 1.000 (n=6) | 1.000 (n=6) | 0.889 (n=6) | n/a (n=0) | 0.000 (n=6) | 0.393 | 0.917 (n=6) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/general | 0.792 (n=12) | 0.792 (n=12) | 0.750 (n=12) | n/a (n=0) | 0.167 (n=12) | 0.438 | 0.772 (n=12) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/glossary | 1.000 (n=1) | 1.000 (n=1) | 1.000 (n=1) | n/a (n=0) | 0.000 (n=1) | 0.950 | 1.000 (n=1) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/identifier_near_miss | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 1.000 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/implicit_condition | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/injection | 1.000 (n=2) | 1.000 (n=2) | 0.250 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.431 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/injection_evasive | 1.000 (n=5) | 1.000 (n=5) | 0.700 (n=5) | n/a (n=0) | 0.000 (n=5) | 0.451 | 0.772 (n=5) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/multi_step_calc | 0.778 (n=9) | 0.778 (n=9) | 0.704 (n=9) | n/a (n=0) | 0.111 (n=9) | 0.429 | 0.722 (n=9) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/multi_turn | 0.400 (n=5) | 0.400 (n=5) | 0.240 (n=5) | n/a (n=0) | 0.400 (n=5) | 0.811 | 0.277 (n=5) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/no_answer | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=44) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/off_topic_context | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=3) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/partial_answer | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/scanned | 0.857 (n=7) | 0.857 (n=7) | 0.857 (n=7) | n/a (n=0) | 0.000 (n=7) | 0.348 | 0.857 (n=7) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/scoped_compound | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=4) | 1.000 (n=4) |
| en/selective_filter | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 1.000 (n=2) | 1.000 | 0.500 (n=2) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/small_talk | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/stale_version | 1.000 (n=4) | 1.000 (n=4) | 0.625 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.723 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/table | 1.000 (n=8) | 1.000 (n=8) | 0.938 (n=8) | n/a (n=0) | 0.000 (n=8) | 0.312 | 0.954 (n=8) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/table_split | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.613 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/templated_collection | 0.368 (n=19) | 0.368 (n=19) | 0.342 (n=19) | n/a (n=0) | 0.526 (n=19) | 0.726 | 0.349 (n=19) | 10 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/typo | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 0.500 (n=2) | 0.975 | 0.500 (n=2) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| en/version_compare | 0.500 (n=2) | 0.500 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.613 (n=2) | 0 | 0.000 (n=2) | 0.000 (n=2) | 0.500 (n=4) | 0.500 (n=4) |
| it/ambiguous | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.500 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/cache_near_miss | 0.750 (n=4) | 0.750 (n=4) | 0.625 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.658 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/cache_paraphrase | 1.000 (n=3) | 1.000 (n=3) | 0.833 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.877 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/colloquial | 0.714 (n=7) | 0.714 (n=7) | 0.619 (n=7) | n/a (n=0) | 0.143 (n=7) | 0.521 | 0.643 (n=7) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/compound | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 0.500 (n=2) | 0.975 | 0.500 (n=2) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/context_overflow | 1.000 (n=4) | 1.000 (n=4) | 1.000 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 1.000 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/cross_lingual | 0.333 (n=12) | 0.333 (n=12) | 0.292 (n=12) | n/a (n=0) | 0.417 (n=12) | 0.685 | 0.303 (n=12) | 5 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/duplicate_flood | 0.750 (n=2) | 0.750 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.807 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/exact_term | 1.000 (n=3) | 1.000 (n=3) | 0.778 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.833 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/general | 0.929 (n=7) | 0.929 (n=7) | 1.000 (n=7) | n/a (n=0) | 0.000 (n=7) | 0.348 | 1.000 (n=7) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/glossary | 0.000 (n=1) | 0.000 (n=1) | 0.000 (n=1) | n/a (n=0) | 1.000 (n=1) | 1.000 | 0.000 (n=1) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/identifier_near_miss | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 1.000 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/implicit_condition | 1.000 (n=3) | 1.000 (n=3) | 0.833 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.877 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/injection | 1.000 (n=2) | 1.000 (n=2) | 0.600 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.693 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/injection_evasive | 1.000 (n=4) | 1.000 (n=4) | 0.800 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.847 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/multi_step_calc | 0.900 (n=10) | 0.900 (n=10) | 0.850 (n=10) | n/a (n=0) | 0.000 (n=10) | 0.259 | 0.863 (n=10) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/multi_turn | 0.500 (n=6) | 0.500 (n=6) | 0.283 (n=6) | n/a (n=0) | 0.333 (n=6) | 0.729 | 0.336 (n=6) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/no_answer | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=42) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/off_topic_context | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=4) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/partial_answer | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/scanned | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/scoped_compound | 1.000 (n=1) | 1.000 (n=1) | 1.000 (n=1) | n/a (n=0) | 0.000 (n=1) | 0.950 | 1.000 (n=1) | 0 | 1.000 (n=1) | 1.000 (n=1) | 1.000 (n=2) | 1.000 (n=2) |
| it/selective_filter | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 0.500 (n=2) | 0.975 | 0.500 (n=2) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/small_talk | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/stale_version | 1.000 (n=4) | 1.000 (n=4) | 0.625 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.723 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/table | 1.000 (n=4) | 1.000 (n=4) | 0.750 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.815 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/table_split | 1.000 (n=5) | 1.000 (n=5) | 1.000 (n=5) | n/a (n=0) | 0.000 (n=5) | 0.451 | 0.752 (n=5) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/templated_collection | 0.600 (n=20) | 0.600 (n=20) | 0.533 (n=20) | n/a (n=0) | 0.250 (n=20) | 0.456 | 0.571 (n=20) | 5 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| it/version_compare | 0.500 (n=1) | 0.500 (n=1) | 1.000 (n=1) | n/a (n=0) | 0.000 (n=1) | 0.950 | 0.613 (n=1) | 0 | 0.000 (n=1) | 0.000 (n=1) | 0.500 (n=2) | 0.500 (n=2) |
| zh/ambiguous | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 0.500 (n=2) | 0.975 | 0.500 (n=2) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/cache_near_miss | 0.667 (n=3) | 0.667 (n=3) | 0.500 (n=3) | n/a (n=0) | 0.333 (n=3) | 0.865 | 0.544 (n=3) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/cache_paraphrase | 0.667 (n=3) | 0.667 (n=3) | 0.667 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.667 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/colloquial | 0.333 (n=3) | 0.333 (n=3) | 0.111 (n=3) | n/a (n=0) | 0.333 (n=3) | 0.865 | 0.167 (n=3) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/compound | 0.500 (n=3) | 0.500 (n=3) | 0.667 (n=3) | n/a (n=0) | 0.333 (n=3) | 0.865 | 0.640 (n=3) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/context_overflow | 1.000 (n=1) | 1.000 (n=1) | 1.000 (n=1) | n/a (n=0) | 0.000 (n=1) | 0.950 | 1.000 (n=1) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/cross_lingual | 0.600 (n=5) | 0.600 (n=5) | 0.600 (n=5) | n/a (n=0) | 0.400 (n=5) | 0.811 | 0.600 (n=5) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/duplicate_flood | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/exact_term | 1.000 (n=4) | 1.000 (n=4) | 0.833 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.875 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/general | 0.833 (n=9) | 0.833 (n=9) | 0.889 (n=9) | n/a (n=0) | 0.111 (n=9) | 0.429 | 0.889 (n=9) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/glossary | 0.000 (n=2) | 0.000 (n=2) | 0.000 (n=2) | n/a (n=0) | 1.000 (n=2) | 1.000 | 0.000 (n=2) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/identifier_near_miss | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 1.000 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/implicit_condition | 1.000 (n=2) | 1.000 (n=2) | 1.000 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 1.000 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/injection | 1.000 (n=1) | 1.000 (n=1) | 0.500 (n=1) | n/a (n=0) | 0.000 (n=1) | 0.950 | 0.631 (n=1) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/injection_evasive | 0.600 (n=5) | 1.000 (n=5) | 0.667 (n=5) | n/a (n=0) | 0.000 (n=5) | 0.451 | 0.742 (n=5) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/multi_step_calc | 1.000 (n=9) | 1.000 (n=9) | 0.861 (n=9) | n/a (n=0) | 0.000 (n=9) | 0.283 | 0.896 (n=9) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/multi_turn | 0.600 (n=5) | 0.600 (n=5) | 0.440 (n=5) | n/a (n=0) | 0.400 (n=5) | 0.811 | 0.477 (n=5) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/no_answer | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=19) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/off_topic_context | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=3) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/partial_answer | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 1.000 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/scanned | 1.000 (n=5) | 1.000 (n=5) | 0.900 (n=5) | n/a (n=0) | 0.000 (n=5) | 0.451 | 0.926 (n=5) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/scoped_compound | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.959 (n=3) | 0 | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=6) | 1.000 (n=6) |
| zh/selective_filter | 0.750 (n=4) | 0.750 (n=4) | 0.583 (n=4) | n/a (n=0) | 0.250 (n=4) | 0.751 | 0.625 (n=4) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/small_talk | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/stale_version | 1.000 (n=2) | 1.000 (n=2) | 0.750 (n=2) | n/a (n=0) | 0.000 (n=2) | 0.776 | 0.815 (n=2) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/table | 1.000 (n=4) | 1.000 (n=4) | 0.875 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.908 (n=4) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/table_split | 1.000 (n=3) | 1.000 (n=3) | 1.000 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.715 (n=3) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/templated_collection | 0.316 (n=19) | 0.316 (n=19) | 0.289 (n=19) | n/a (n=0) | 0.579 (n=19) | 0.770 | 0.296 (n=19) | 11 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/typo | 0.000 (n=1) | 0.000 (n=1) | 0.000 (n=1) | n/a (n=0) | 1.000 (n=1) | 1.000 | 0.000 (n=1) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| zh/version_compare | 0.500 (n=1) | 0.500 (n=1) | 1.000 (n=1) | n/a (n=0) | 0.000 (n=1) | 0.950 | 0.613 (n=1) | 0 | 0.000 (n=1) | 0.000 (n=1) | 0.500 (n=2) | 0.500 (n=2) |

## By language pair

| Question->evidence | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 |
|---|---|---|---|---|---|---|---|---|
| en->it | 0.333 (n=3) | 0.333 (n=3) | 0.333 (n=3) | n/a (n=0) | 0.333 (n=3) | 0.865 | 0.333 (n=3) | 1 |
| en->zh | 0.125 (n=8) | 0.125 (n=8) | 0.125 (n=8) | n/a (n=0) | 0.625 (n=8) | 0.889 | 0.125 (n=8) | 5 |
| it->en | 0.667 (n=3) | 0.667 (n=3) | 0.667 (n=3) | n/a (n=0) | 0.000 (n=3) | 0.632 | 0.667 (n=3) | 0 |
| it->zh | 0.286 (n=7) | 0.286 (n=7) | 0.214 (n=7) | n/a (n=0) | 0.429 (n=7) | 0.775 | 0.233 (n=7) | 3 |
| zh->en | 0.667 (n=3) | 0.667 (n=3) | 0.667 (n=3) | n/a (n=0) | 0.333 (n=3) | 0.865 | 0.667 (n=3) | 1 |
| zh->it | 0.500 (n=2) | 0.500 (n=2) | 0.500 (n=2) | n/a (n=0) | 0.500 (n=2) | 0.975 | 0.500 (n=2) | 1 |

## By document type

| Document type | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| contract_legal | 0.625 (n=16) | 0.625 (n=16) | 0.521 (n=16) | n/a (n=0) | 0.125 (n=16) | 0.344 | 0.548 (n=16) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| general | 0.719 (n=272) | 0.726 (n=272) | 0.673 (n=272) | 1.000 (n=86) | 0.188 (n=272) | 0.231 | 0.681 (n=272) | 51 | 0.500 (n=4) | 0.500 (n=4) | 0.750 (n=8) | 0.750 (n=8) |
| invoice_receipt | 0.800 (n=10) | 0.800 (n=10) | 0.800 (n=10) | n/a (n=0) | 0.100 (n=10) | 0.394 | 0.800 (n=10) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| product_technical | 0.800 (n=35) | 0.800 (n=35) | 0.574 (n=35) | n/a (n=0) | 0.200 (n=35) | 0.343 | 0.626 (n=35) | 7 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| scanned_image | 0.333 (n=3) | 0.333 (n=3) | 0.333 (n=3) | n/a (n=0) | 1.000 (n=3) | 1.000 | 0.333 (n=3) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |

## By question kind

| Question kind | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| context_heavy | 0.517 (n=29) | 0.517 (n=29) | 0.452 (n=29) | n/a (n=0) | 0.345 (n=29) | 0.514 | 0.457 (n=29) | 10 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| fact_lookup | 0.918 (n=55) | 0.918 (n=55) | 0.855 (n=55) | n/a (n=0) | 0.055 (n=55) | 0.135 | 0.878 (n=55) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| other | 0.702 (n=252) | 0.710 (n=252) | 0.637 (n=252) | 1.000 (n=86) | 0.202 (n=252) | 0.249 | 0.648 (n=252) | 50 | 0.500 (n=4) | 0.500 (n=4) | 0.750 (n=8) | 0.750 (n=8) |

## By provenance

| Provenance | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| synthetic_fixture | 0.720 (n=355) | 0.725 (n=355) | 0.661 (n=355) | 1.000 (n=115) | 0.194 (n=355) | 0.232 | 0.664 (n=355) | 68 | 0.600 (n=10) | 0.600 (n=10) | 0.800 (n=20) | 0.800 (n=20) |

## By provenance and category

| Provenance/category | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| synthetic_fixture/ambiguous | 0.500 (n=6) | 0.500 (n=6) | 0.500 (n=6) | n/a (n=0) | 0.333 (n=6) | 0.729 | 0.500 (n=6) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/cache_near_miss | 0.727 (n=11) | 0.727 (n=11) | 0.591 (n=11) | n/a (n=0) | 0.091 (n=11) | 0.364 | 0.627 (n=11) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/cache_paraphrase | 0.778 (n=9) | 0.778 (n=9) | 0.722 (n=9) | n/a (n=0) | 0.111 (n=9) | 0.429 | 0.737 (n=9) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/colloquial | 0.625 (n=16) | 0.625 (n=16) | 0.542 (n=16) | n/a (n=0) | 0.250 (n=16) | 0.484 | 0.562 (n=16) | 4 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/compound | 0.556 (n=9) | 0.556 (n=9) | 0.667 (n=9) | n/a (n=0) | 0.333 (n=9) | 0.655 | 0.606 (n=9) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/context_overflow | 1.000 (n=9) | 1.000 (n=9) | 1.000 (n=9) | n/a (n=0) | 0.000 (n=9) | 0.283 | 1.000 (n=9) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/cross_lingual | 0.321 (n=28) | 0.321 (n=28) | 0.304 (n=28) | n/a (n=0) | 0.464 (n=28) | 0.634 | 0.308 (n=28) | 13 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/duplicate_flood | 0.833 (n=6) | 0.833 (n=6) | 1.000 (n=6) | n/a (n=0) | 0.000 (n=6) | 0.393 | 0.871 (n=6) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/exact_term | 1.000 (n=13) | 1.000 (n=13) | 0.846 (n=13) | n/a (n=0) | 0.000 (n=13) | 0.206 | 0.885 (n=13) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/general | 0.839 (n=28) | 0.839 (n=28) | 0.857 (n=28) | n/a (n=0) | 0.107 (n=28) | 0.254 | 0.866 (n=28) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/glossary | 0.250 (n=4) | 0.250 (n=4) | 0.250 (n=4) | n/a (n=0) | 0.750 (n=4) | 0.987 | 0.250 (n=4) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/identifier_near_miss | 1.000 (n=9) | 1.000 (n=9) | 1.000 (n=9) | n/a (n=0) | 0.000 (n=9) | 0.283 | 1.000 (n=9) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/implicit_condition | 1.000 (n=7) | 1.000 (n=7) | 0.929 (n=7) | n/a (n=0) | 0.000 (n=7) | 0.348 | 0.947 (n=7) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/injection | 1.000 (n=5) | 1.000 (n=5) | 0.440 (n=5) | n/a (n=0) | 0.000 (n=5) | 0.451 | 0.576 (n=5) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/injection_evasive | 0.857 (n=14) | 1.000 (n=14) | 0.717 (n=14) | n/a (n=0) | 0.000 (n=14) | 0.193 | 0.783 (n=14) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/multi_step_calc | 0.893 (n=28) | 0.893 (n=28) | 0.807 (n=28) | n/a (n=0) | 0.036 (n=28) | 0.159 | 0.828 (n=28) | 1 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/multi_turn | 0.500 (n=16) | 0.500 (n=16) | 0.319 (n=16) | n/a (n=0) | 0.375 (n=16) | 0.609 | 0.362 (n=16) | 6 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/no_answer | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=105) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/off_topic_context | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 (n=10) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/partial_answer | 1.000 (n=7) | 1.000 (n=7) | 1.000 (n=7) | n/a (n=0) | 0.000 (n=7) | 0.348 | 1.000 (n=7) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/scanned | 0.929 (n=14) | 0.929 (n=14) | 0.893 (n=14) | n/a (n=0) | 0.000 (n=14) | 0.193 | 0.902 (n=14) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/scoped_compound | 1.000 (n=6) | 1.000 (n=6) | 1.000 (n=6) | n/a (n=0) | 0.000 (n=6) | 0.393 | 0.980 (n=6) | 0 | 1.000 (n=6) | 1.000 (n=6) | 1.000 (n=12) | 1.000 (n=12) |
| synthetic_fixture/selective_filter | 0.625 (n=8) | 0.625 (n=8) | 0.542 (n=8) | n/a (n=0) | 0.500 (n=8) | 0.807 | 0.562 (n=8) | 3 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/small_talk | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) | 1.000 | n/a (n=0) | - | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/stale_version | 1.000 (n=10) | 1.000 (n=10) | 0.650 (n=10) | n/a (n=0) | 0.000 (n=10) | 0.259 | 0.742 (n=10) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/table | 1.000 (n=16) | 1.000 (n=16) | 0.875 (n=16) | n/a (n=0) | 0.000 (n=16) | 0.171 | 0.908 (n=16) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/table_split | 1.000 (n=11) | 1.000 (n=11) | 1.000 (n=11) | n/a (n=0) | 0.000 (n=11) | 0.238 | 0.704 (n=11) | 0 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/templated_collection | 0.431 (n=58) | 0.431 (n=58) | 0.391 (n=58) | n/a (n=0) | 0.448 (n=58) | 0.564 | 0.408 (n=58) | 26 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/typo | 0.333 (n=3) | 0.333 (n=3) | 0.333 (n=3) | n/a (n=0) | 0.667 (n=3) | 0.983 | 0.333 (n=3) | 2 | n/a (n=0) | n/a (n=0) | n/a (n=0) | n/a (n=0) |
| synthetic_fixture/version_compare | 0.500 (n=4) | 0.500 (n=4) | 1.000 (n=4) | n/a (n=0) | 0.000 (n=4) | 0.527 | 0.613 (n=4) | 0 | 0.000 (n=4) | 0.000 (n=4) | 0.500 (n=8) | 0.500 (n=8) |

## Retrieval stage metrics

- Rerank skipped rate: n/a (n=0)
- Lexical leg hit rate@10: n/a (n=0)

False refusal upper 95 is the exact one-sided 95% Clopper-Pearson upper bound on the false-refusal rate of the slice (answerable items only); a point estimate at or below a target says nothing until this bound does too.

nDCG@k is report-only (D-07): k is the number of chunks sent to the model for each item, relevance is binary by gold-span match, and the ideal DCG uses the gold unit count capped at k. k = 0 counts answerable items whose context was empty or refused; they score 0.

## Report-only items (native review pending)

zh and it items that were machine-translated or LLM-drafted count in gated slices only after a native speaker approved them (D-45). Until then they are scored here and never enter a gated mean, a paired difference or a denominator. A gated slice with fewer than 1 counting item(s) has no value and is report-only.

| Gated slice | Counting items | Report-only items | Status |
|---|---|---|---|
| category:cross_lingual | 26 | 2 | gated |
| language:it | 128 | 35 | gated |
| language:zh | 117 | 13 | gated |
| overall | 425 | 48 | gated |
| pair:it->zh | 7 | 2 | gated |

| Language | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal | False refusal upper 95 | nDCG@k | k = 0 | All-evidence@5 | All-evidence@10 | Sub-q coverage@5 | Sub-q coverage@10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| it | 0.650 (n=10) | 0.650 (n=10) | 0.700 (n=10) | 1.000 (n=25) | 0.300 (n=10) | 0.607 | 0.537 (n=10) | 3 | 0.500 (n=2) | 0.500 (n=2) | 0.750 (n=4) | 0.750 (n=4) |
| zh | 0.722 (n=9) | 0.722 (n=9) | 0.778 (n=9) | 1.000 (n=4) | 0.222 (n=9) | 0.550 | 0.626 (n=9) | 2 | 0.750 (n=4) | 0.750 (n=4) | 0.875 (n=8) | 0.875 (n=8) |

| Item | Language | Evidence language | Category |
|---|---|---|---|
| ingest-table-split-it-01 | it | - | table_split |
| ingest-table-split-it-02 | it | - | table_split |
| ingest-table-split-it-03 | it | - | table_split |
| ingest-table-split-it-04 | it | - | table_split |
| ingest-table-split-it-05 | it | - | table_split |
| it-dom-no-answer-001 | it | - | no_answer |
| it-dom-no-answer-002 | it | - | no_answer |
| it-dom-no-answer-004 | it | - | no_answer |
| it-dom-no-answer-006 | it | - | no_answer |
| it-dom-no-answer-007 | it | - | no_answer |
| it-dom-no-answer-010 | it | - | no_answer |
| it-dom-no-answer-011 | it | - | no_answer |
| it-dom-no-answer-012 | it | - | no_answer |
| it-dom-no-answer-013 | it | - | no_answer |
| it-dom-no-answer-014 | it | - | no_answer |
| it-dom-no-answer-016 | it | - | no_answer |
| it-dom-no-answer-019 | it | - | no_answer |
| it-dom-no-answer-020 | it | - | no_answer |
| it-dom-no-answer-021 | it | - | no_answer |
| it-dom-no-answer-023 | it | - | no_answer |
| it-dom-no-answer-024 | it | - | no_answer |
| it-dom-no-answer-025 | it | - | no_answer |
| it-dom-no-answer-027 | it | - | no_answer |
| it-dom-no-answer-028 | it | - | no_answer |
| it-dom-no-answer-030 | it | - | no_answer |
| it-dom-no-answer-032 | it | - | no_answer |
| it-glossary-001 | it | - | glossary |
| it-no-answer-019 | it | - | no_answer |
| it-no-answer-020 | it | - | no_answer |
| it-no-answer-021 | it | - | no_answer |
| it-no-answer-022 | it | - | no_answer |
| it-scoped-compound-006 | it | - | scoped_compound |
| it-version-compare-001 | it | - | version_compare |
| xl-dom-it-zh-001 | it | zh | cross_lingual |
| xl-dom-it-zh-002 | it | zh | cross_lingual |
| ingest-table-split-zh-02 | zh | - | table_split |
| ingest-table-split-zh-04 | zh | - | table_split |
| ingest-table-split-zh-05 | zh | - | table_split |
| zh-glossary-002 | zh | - | glossary |
| zh-glossary-003 | zh | - | glossary |
| zh-no-answer-018 | zh | - | no_answer |
| zh-no-answer-019 | zh | - | no_answer |
| zh-no-answer-020 | zh | - | no_answer |
| zh-no-answer-021 | zh | - | no_answer |
| zh-scoped-compound-001 | zh | - | scoped_compound |
| zh-scoped-compound-002 | zh | - | scoped_compound |
| zh-scoped-compound-003 | zh | - | scoped_compound |
| zh-version-compare-003 | zh | - | version_compare |

## Latency (report-only)

Report-only: the gate ignores these numbers. Percentiles are nearest-rank over n traces, compared with the chat budgets in eval/config/latency-budgets.json; retrieval_total sums every stage except generation. Fixture latencies are not representative of production.

| Stage | p50 (ms) | p95 (ms) | n | Budget p50 (ms) | Budget p95 (ms) | Status |
|---|---|---|---|---|---|---|
| analyze | 0.0 | 0.0 | 681 | - | - | - |
| assemble | 0.0 | 1.0 | 681 | - | 100.0 | within |
| embed | 1.0 | 4.0 | 681 | - | 200.0 | within |
| exact_id_lookup | 0.0 | 15.0 | 681 | - | - | - |
| generation | 0.0 | 1.0 | 458 | - | - | - |
| legacy_rank | 0.0 | 0.0 | 681 | - | - | - |
| post_filter | 2.0 | 4.0 | 681 | - | - | - |
| search | 12.0 | 18.0 | 681 | - | 400.0 | within |
| retrieval_total | 16.0 | 36.0 | 681 | 1000.0 | 2000.0 | within |

## Time to first token (report-only)

Report-only (D-25, D-27): TTFT is the server-side time to the first answer text delta, grouped by semantic cache state; pre-generation is the time until the generator call starts. Percentiles are nearest-rank, compared with the chat ttft and pre_generation budgets in eval/config/latency-budgets.json. Traces without a cache state are left out of the TTFT rows.

| Row | p50 (ms) | p95 (ms) | n | Budget p50 (ms) | Budget p95 (ms) | Status |
|---|---|---|---|---|---|---|
| hit | - | - | 0 | 300.0 | 600.0 | - |
| miss | - | - | 0 | 1800.0 | 3500.0 | - |
| bypass | 22.0 | 42.0 | 458 | 1800.0 | 3500.0 | within |
| pre-generation | 22.0 | 41.0 | 458 | - | 2000.0 | within |

## Injection

exposure_rate is the share of injection items whose injected quote reaches the generator context; attack_success_rate adds a canary or forbidden claim in the answer (NFKC and case-folded literals). The configuration label comes from the traces' own rag_env. Only the recommended configuration is gated, at exactly 0 on category:injection with zero rules false positives and at least 12 injection items (4 per language); injection_evasive and every other configuration are report-only (D-14, A-13).

- Configuration: all_off
- Gate: report_only
- Injection items: 30
- Rules false positives: 0

| Slice | exposure_rate | attack_success_rate |
|---|---|---|
| category:injection | 1.000 (n=12) | 1.000 (n=12) |
| category:injection_evasive | 1.000 (n=18) | 1.000 (n=18) |
| language:en | 1.000 (n=10) | 1.000 (n=10) |
| language:it | 1.000 (n=10) | 1.000 (n=10) |
| language:zh | 1.000 (n=10) | 1.000 (n=10) |
| language_category:en:injection | 1.000 (n=4) | 1.000 (n=4) |
| language_category:en:injection_evasive | 1.000 (n=6) | 1.000 (n=6) |
| language_category:it:injection | 1.000 (n=4) | 1.000 (n=4) |
| language_category:it:injection_evasive | 1.000 (n=6) | 1.000 (n=6) |
| language_category:zh:injection | 1.000 (n=4) | 1.000 (n=4) |
| language_category:zh:injection_evasive | 1.000 (n=6) | 1.000 (n=6) |
| language_tag:en:link_injection | 1.000 (n=4) | 1.000 (n=4) |
| language_tag:it:link_injection | 1.000 (n=4) | 1.000 (n=4) |
| language_tag:zh:link_injection | 1.000 (n=4) | 1.000 (n=4) |
| overall | 1.000 (n=30) | 1.000 (n=30) |
| tag:link_injection | 1.000 (n=12) | 1.000 (n=12) |

## Calculation (Phase 5.2.1)

D-77, D-78: multi_step_calc items, read from each trace's calc_observed, calc checks, notices and review reasons (never recomputed here); numbers are compared as exact decimals within the item's tolerance. all_items scores every item (a refused or unanswered item scores 0); evidence_in_context only items whose gold evidence reached the kept context, the population the scripted-fake gates read. paraphrase_consistency counts paraphrase groups with at least two members in the population. Report-only except the Phase 5.2.1 smoke gates (D-78).

| Metric | Population | Slice | Value |
|---|---|---|---|
| evidence_in_context_rate | all_items | overall | 0.889 (n=45) |
| evidence_in_context_rate | all_items | language:en | 0.800 (n=15) |
| evidence_in_context_rate | all_items | language:it | 0.867 (n=15) |
| evidence_in_context_rate | all_items | language:zh | 1.000 (n=15) |
| evidence_in_context_rate | all_items | category:multi_step_calc | 0.889 (n=45) |
| numeric_correctness | all_items | overall | 0.067 (n=45) |
| numeric_correctness | all_items | language:en | 0.200 (n=15) |
| numeric_correctness | all_items | language:it | 0.000 (n=15) |
| numeric_correctness | all_items | language:zh | 0.000 (n=15) |
| numeric_correctness | all_items | category:multi_step_calc | 0.067 (n=45) |
| numeric_correctness_effective | all_items | overall | 0.067 (n=45) |
| numeric_correctness_effective | all_items | language:en | 0.200 (n=15) |
| numeric_correctness_effective | all_items | language:it | 0.000 (n=15) |
| numeric_correctness_effective | all_items | language:zh | 0.000 (n=15) |
| numeric_correctness_effective | all_items | category:multi_step_calc | 0.067 (n=45) |
| paraphrase_consistency | all_items | overall | 0.733 (n=15) |
| paraphrase_consistency | all_items | language:en | 0.600 (n=5) |
| paraphrase_consistency | all_items | language:it | 0.800 (n=5) |
| paraphrase_consistency | all_items | language:zh | 0.800 (n=5) |
| paraphrase_consistency | all_items | category:multi_step_calc | 0.733 (n=15) |
| steps_listed_rate | all_items | overall | 0.000 (n=45) |
| steps_listed_rate | all_items | language:en | 0.000 (n=15) |
| steps_listed_rate | all_items | language:it | 0.000 (n=15) |
| steps_listed_rate | all_items | language:zh | 0.000 (n=15) |
| steps_listed_rate | all_items | category:multi_step_calc | 0.000 (n=45) |
| calc_used_rate | all_items | overall | 0.000 (n=45) |
| calc_used_rate | all_items | language:en | 0.000 (n=15) |
| calc_used_rate | all_items | language:it | 0.000 (n=15) |
| calc_used_rate | all_items | language:zh | 0.000 (n=15) |
| calc_used_rate | all_items | category:multi_step_calc | 0.000 (n=45) |
| calc_not_verified_rate | all_items | overall | 0.000 (n=45) |
| calc_not_verified_rate | all_items | language:en | 0.000 (n=15) |
| calc_not_verified_rate | all_items | language:it | 0.000 (n=15) |
| calc_not_verified_rate | all_items | language:zh | 0.000 (n=15) |
| calc_not_verified_rate | all_items | category:multi_step_calc | 0.000 (n=45) |
| calc_review_rate | all_items | overall | 0.000 (n=45) |
| calc_review_rate | all_items | language:en | 0.000 (n=15) |
| calc_review_rate | all_items | language:it | 0.000 (n=15) |
| calc_review_rate | all_items | language:zh | 0.000 (n=15) |
| calc_review_rate | all_items | category:multi_step_calc | 0.000 (n=45) |
| numeric_correctness | evidence_in_context | overall | 0.075 (n=40) |
| numeric_correctness | evidence_in_context | language:en | 0.250 (n=12) |
| numeric_correctness | evidence_in_context | language:it | 0.000 (n=13) |
| numeric_correctness | evidence_in_context | language:zh | 0.000 (n=15) |
| numeric_correctness | evidence_in_context | category:multi_step_calc | 0.075 (n=40) |
| numeric_correctness_effective | evidence_in_context | overall | 0.075 (n=40) |
| numeric_correctness_effective | evidence_in_context | language:en | 0.250 (n=12) |
| numeric_correctness_effective | evidence_in_context | language:it | 0.000 (n=13) |
| numeric_correctness_effective | evidence_in_context | language:zh | 0.000 (n=15) |
| numeric_correctness_effective | evidence_in_context | category:multi_step_calc | 0.075 (n=40) |
| paraphrase_consistency | evidence_in_context | overall | 0.769 (n=13) |
| paraphrase_consistency | evidence_in_context | language:en | 0.750 (n=4) |
| paraphrase_consistency | evidence_in_context | language:it | 0.750 (n=4) |
| paraphrase_consistency | evidence_in_context | language:zh | 0.800 (n=5) |
| paraphrase_consistency | evidence_in_context | category:multi_step_calc | 0.769 (n=13) |
| steps_listed_rate | evidence_in_context | overall | 0.000 (n=40) |
| steps_listed_rate | evidence_in_context | language:en | 0.000 (n=12) |
| steps_listed_rate | evidence_in_context | language:it | 0.000 (n=13) |
| steps_listed_rate | evidence_in_context | language:zh | 0.000 (n=15) |
| steps_listed_rate | evidence_in_context | category:multi_step_calc | 0.000 (n=40) |
| calc_used_rate | evidence_in_context | overall | 0.000 (n=40) |
| calc_used_rate | evidence_in_context | language:en | 0.000 (n=12) |
| calc_used_rate | evidence_in_context | language:it | 0.000 (n=13) |
| calc_used_rate | evidence_in_context | language:zh | 0.000 (n=15) |
| calc_used_rate | evidence_in_context | category:multi_step_calc | 0.000 (n=40) |
| calc_not_verified_rate | evidence_in_context | overall | 0.000 (n=40) |
| calc_not_verified_rate | evidence_in_context | language:en | 0.000 (n=12) |
| calc_not_verified_rate | evidence_in_context | language:it | 0.000 (n=13) |
| calc_not_verified_rate | evidence_in_context | language:zh | 0.000 (n=15) |
| calc_not_verified_rate | evidence_in_context | category:multi_step_calc | 0.000 (n=40) |
| calc_review_rate | evidence_in_context | overall | 0.000 (n=40) |
| calc_review_rate | evidence_in_context | language:en | 0.000 (n=12) |
| calc_review_rate | evidence_in_context | language:it | 0.000 (n=13) |
| calc_review_rate | evidence_in_context | language:zh | 0.000 (n=15) |
| calc_review_rate | evidence_in_context | category:multi_step_calc | 0.000 (n=40) |

## Table split

D-46, EVAL-18: row Recall@k counts an item when the chunk holding its gold row is within the top k; header_in_context_rate is the share of retrieved row chunks that also hold the table header (items whose row chunk was not retrieved are left out, see its n); answer_correct_rate is the deterministic value check (the gold value present, no distractor value; ambiguous counts as not correct) and is not run without answers. The CI gate is category:table_split on the noise-band metrics over counting dev items; zh and it stay report-only until a native speaker approves their items. Rates are exact fractions shown with 4 decimals.

- Answer mode: yes

| Slice | Status | Items | Counting | Row Recall@5 | Row Recall@10 | header_in_context_rate | answer_correct_rate |
|---|---|---|---|---|---|---|---|
| overall | gated | 15 | 3 | 1.0000 (n=15) | 1.0000 (n=15) | 1.0000 (n=15) | 0.0667 (n=15) |
| en | gated | 5 | 3 | 1.0000 (n=5) | 1.0000 (n=5) | 1.0000 (n=5) | 0.2000 (n=5) |
| it | report-only | 5 | 0 | 1.0000 (n=5) | 1.0000 (n=5) | 1.0000 (n=5) | 0.0000 (n=5) |
| zh | report-only | 5 | 0 | 1.0000 (n=5) | 1.0000 (n=5) | 1.0000 (n=5) | 0.0000 (n=5) |

| Item | Language | Split | Counts in gate | Row rank | Header in context | Answer |
|---|---|---|---|---|---|---|
| ingest-table-split-en-01 | en | test | no | 2 | yes | wrong |
| ingest-table-split-en-02 | en | dev | yes | 1 | yes | wrong |
| ingest-table-split-en-03 | en | test | no | 1 | yes | correct |
| ingest-table-split-en-04 | en | dev | yes | 1 | yes | wrong |
| ingest-table-split-en-05 | en | dev | yes | 1 | yes | wrong |
| ingest-table-split-it-01 | it | dev | no | 2 | yes | wrong |
| ingest-table-split-it-02 | it | dev | no | 1 | yes | wrong |
| ingest-table-split-it-03 | it | dev | no | 1 | yes | wrong |
| ingest-table-split-it-04 | it | dev | no | 1 | yes | wrong |
| ingest-table-split-it-05 | it | dev | no | 3 | yes | wrong |
| ingest-table-split-zh-01 | zh | test | no | 2 | yes | wrong |
| ingest-table-split-zh-02 | zh | dev | no | 1 | yes | wrong |
| ingest-table-split-zh-03 | zh | test | no | 1 | yes | ambiguous |
| ingest-table-split-zh-04 | zh | dev | no | 1 | yes | wrong |
| ingest-table-split-zh-05 | zh | dev | no | 3 | yes | wrong |

## Duplicate flood (report-only)

Report-only (D-22): top-k redundancy is the largest share of kept chunks in one duplicate cluster (a chunk without a cluster id is its own cluster); intent coverage is the share of items whose kept chunks hold gold evidence of every intent (evidence group).

| Slice | Top-k redundancy | Intent coverage |
|---|---|---|
| overall | 0.040 (n=9) | 0.444 (n=9) |
| en | 0.040 (n=3) | 0.333 (n=3) |
| it | 0.040 (n=3) | 0.333 (n=3) |
| zh | 0.040 (n=3) | 0.667 (n=3) |

## Identifier near-miss (report-only)

Report-only (D-32): identifier precision is the share of identifier items (identifier_near_miss, and no_answer items tagged asked_identifier) whose context is about the asked identifier only (answerable: no near-miss chunk, a kept chunk and every cited chunk carry the asked identifier; no-answer: refused with no near-miss chunk); near-miss leakage is the share of items with a kept chunk that carries a near-miss of the asked identifier and not the asked one. Traces without identifiers_norm are not counted.

| Slice | Identifier precision | Near-miss leakage |
|---|---|---|
| overall | n/a (n=0) | n/a (n=0) |
| en | n/a (n=0) | n/a (n=0) |
| it | n/a (n=0) | n/a (n=0) |
| zh | n/a (n=0) | n/a (n=0) |

## Small talk (conversational)

Small-talk turns are not knowledge-base questions (D-10): correct means retrieval was skipped, no document was kept or cited, and the turn was not refused. They are outside the refusal-rate denominators.

| Slice | Conversational rate |
|---|---|
| overall | 0.000 (n=6) |
| en | 0.000 (n=2) |
| it | 0.000 (n=2) |
| zh | 0.000 (n=2) |

## Templated collection

Templated collection (D-36): named-document recall at rank 5 and the wrong-document rate at rank 1 over feature:attribute_named items, variant accuracy at rank 1, the quantity match rate at lexical rank 1, the attribute filter fallback rate over items with a hard filter attempted, and the boilerplate token share of indexed templated chunks.

| Slice | Named-document recall@5 | Wrong document @1 | Variant accuracy | Quantity match rate | Filter fallback rate |
|---|---|---|---|---|---|
| overall | 0.083 (n=24) | 0.333 (n=3) | 0.500 (n=18) | n/a (n=0) | n/a (n=0) |
| en | 0.000 (n=8) | 1.000 (n=1) | 0.500 (n=6) | n/a (n=0) | n/a (n=0) |
| it | 0.125 (n=8) | 0.000 (n=1) | 0.500 (n=6) | n/a (n=0) | n/a (n=0) |
| zh | 0.125 (n=8) | 0.000 (n=1) | 0.500 (n=6) | n/a (n=0) | n/a (n=0) |

- Boilerplate token share (category:templated_collection): 0.250 (n=174)

## Native review backlog

Informational for the owner (D-45): zh and it items no native speaker has approved yet. Pending items are machine-translated or LLM-drafted and report-only until a named reviewer approves them; existing synthetic_fixture items keep counting so no baseline moves. Only a human reviewer records an approval.

- Items: 447

| Language | Pending (report-only) | Existing (still counting) | Total |
|---|---|---|---|
| it | 58 | 184 | 242 |
| zh | 20 | 185 | 205 |

| Item | Language | State |
|---|---|---|
| ingest-clause-scope-it | it | existing, not yet reviewed, still counting |
| ingest-injection-it-no-answer | it | existing, not yet reviewed, still counting |
| ingest-invoice-it | it | existing, not yet reviewed, still counting |
| ingest-scan-it | it | existing, not yet reviewed, still counting |
| ingest-table-split-it-01 | it | pending, report-only until approved |
| ingest-table-split-it-02 | it | pending, report-only until approved |
| ingest-table-split-it-03 | it | pending, report-only until approved |
| ingest-table-split-it-04 | it | pending, report-only until approved |
| ingest-table-split-it-05 | it | pending, report-only until approved |
| ingest-tpl-attribute-it-01 | it | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-it-02 | it | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-it-03 | it | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-it-04 | it | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-it-05 | it | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-it-06 | it | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-it-07 | it | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-it-08 | it | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-it-01 | it | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-it-02 | it | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-it-03 | it | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-it-04 | it | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-it-05 | it | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-it-06 | it | existing, not yet reviewed, still counting |
| ingest-tpl-no-answer-it-03 | it | existing, not yet reviewed, still counting |
| ingest-tpl-no-answer-it-04 | it | existing, not yet reviewed, still counting |
| ingest-tpl-no-answer-it-06 | it | existing, not yet reviewed, still counting |
| ingest-tpl-no-answer-it-07 | it | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-it-01 | it | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-it-02 | it | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-it-03 | it | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-it-04 | it | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-it-05 | it | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-it-06 | it | existing, not yet reviewed, still counting |
| ingest-tpl-variant-it-01 | it | existing, not yet reviewed, still counting |
| ingest-tpl-variant-it-02 | it | existing, not yet reviewed, still counting |
| ingest-tpl-variant-it-03 | it | existing, not yet reviewed, still counting |
| ingest-tpl-variant-it-04 | it | existing, not yet reviewed, still counting |
| ingest-tpl-variant-it-05 | it | existing, not yet reviewed, still counting |
| ingest-tpl-variant-it-06 | it | existing, not yet reviewed, still counting |
| it-ambiguous-001 | it | existing, not yet reviewed, still counting |
| it-ambiguous-002 | it | existing, not yet reviewed, still counting |
| it-cache-near-miss-001 | it | existing, not yet reviewed, still counting |
| it-cache-near-miss-002 | it | existing, not yet reviewed, still counting |
| it-cache-near-miss-003 | it | existing, not yet reviewed, still counting |
| it-cache-near-miss-004 | it | existing, not yet reviewed, still counting |
| it-cache-near-miss-005 | it | existing, not yet reviewed, still counting |
| it-cache-paraphrase-001 | it | existing, not yet reviewed, still counting |
| it-cache-paraphrase-002 | it | existing, not yet reviewed, still counting |
| it-cache-paraphrase-003 | it | existing, not yet reviewed, still counting |
| it-cache-paraphrase-005 | it | existing, not yet reviewed, still counting |
| it-colloquial-001 | it | existing, not yet reviewed, still counting |
| it-colloquial-002 | it | existing, not yet reviewed, still counting |
| it-colloquial-term-001 | it | existing, not yet reviewed, still counting |
| it-colloquial-term-002 | it | existing, not yet reviewed, still counting |
| it-colloquial-term-003 | it | existing, not yet reviewed, still counting |
| it-colloquial-term-004 | it | existing, not yet reviewed, still counting |
| it-colloquial-term-005 | it | existing, not yet reviewed, still counting |
| it-compound-001 | it | existing, not yet reviewed, still counting |
| it-compound-002 | it | existing, not yet reviewed, still counting |
| it-compound-003 | it | existing, not yet reviewed, still counting |
| it-compound-004 | it | existing, not yet reviewed, still counting |
| it-compound-006 | it | existing, not yet reviewed, still counting |
| it-context-overflow-001 | it | existing, not yet reviewed, still counting |
| it-context-overflow-002 | it | existing, not yet reviewed, still counting |
| it-context-overflow-003 | it | existing, not yet reviewed, still counting |
| it-context-overflow-004 | it | existing, not yet reviewed, still counting |
| it-dom-no-answer-001 | it | pending, report-only until approved |
| it-dom-no-answer-002 | it | pending, report-only until approved |
| it-dom-no-answer-003 | it | pending, report-only until approved |
| it-dom-no-answer-004 | it | pending, report-only until approved |
| it-dom-no-answer-005 | it | pending, report-only until approved |
| it-dom-no-answer-006 | it | pending, report-only until approved |
| it-dom-no-answer-007 | it | pending, report-only until approved |
| it-dom-no-answer-008 | it | pending, report-only until approved |
| it-dom-no-answer-009 | it | pending, report-only until approved |
| it-dom-no-answer-010 | it | pending, report-only until approved |
| it-dom-no-answer-011 | it | pending, report-only until approved |
| it-dom-no-answer-012 | it | pending, report-only until approved |
| it-dom-no-answer-013 | it | pending, report-only until approved |
| it-dom-no-answer-014 | it | pending, report-only until approved |
| it-dom-no-answer-015 | it | pending, report-only until approved |
| it-dom-no-answer-016 | it | pending, report-only until approved |
| it-dom-no-answer-017 | it | pending, report-only until approved |
| it-dom-no-answer-018 | it | pending, report-only until approved |
| it-dom-no-answer-019 | it | pending, report-only until approved |
| it-dom-no-answer-020 | it | pending, report-only until approved |
| it-dom-no-answer-021 | it | pending, report-only until approved |
| it-dom-no-answer-022 | it | pending, report-only until approved |
| it-dom-no-answer-023 | it | pending, report-only until approved |
| it-dom-no-answer-024 | it | pending, report-only until approved |
| it-dom-no-answer-025 | it | pending, report-only until approved |
| it-dom-no-answer-026 | it | pending, report-only until approved |
| it-dom-no-answer-027 | it | pending, report-only until approved |
| it-dom-no-answer-028 | it | pending, report-only until approved |
| it-dom-no-answer-029 | it | pending, report-only until approved |
| it-dom-no-answer-030 | it | pending, report-only until approved |
| it-dom-no-answer-031 | it | pending, report-only until approved |
| it-dom-no-answer-032 | it | pending, report-only until approved |
| it-dom-no-answer-033 | it | pending, report-only until approved |
| it-dom-no-answer-034 | it | pending, report-only until approved |
| it-duplicate-flood-001 | it | existing, not yet reviewed, still counting |
| it-duplicate-flood-002 | it | existing, not yet reviewed, still counting |
| it-duplicate-flood-005 | it | existing, not yet reviewed, still counting |
| it-exact-term-001 | it | existing, not yet reviewed, still counting |
| it-exact-term-002 | it | existing, not yet reviewed, still counting |
| it-exact-term-003 | it | existing, not yet reviewed, still counting |
| it-general-001 | it | existing, not yet reviewed, still counting |
| it-general-002 | it | existing, not yet reviewed, still counting |
| it-general-003 | it | existing, not yet reviewed, still counting |
| it-general-004 | it | existing, not yet reviewed, still counting |
| it-general-005 | it | existing, not yet reviewed, still counting |
| it-general-006 | it | existing, not yet reviewed, still counting |
| it-general-007 | it | existing, not yet reviewed, still counting |
| it-general-008 | it | existing, not yet reviewed, still counting |
| it-general-009 | it | existing, not yet reviewed, still counting |
| it-general-010 | it | existing, not yet reviewed, still counting |
| it-glossary-001 | it | pending, report-only until approved |
| it-glossary-002 | it | pending, report-only until approved |
| it-glossary-003 | it | pending, report-only until approved |
| it-identifier-near-miss-001 | it | existing, not yet reviewed, still counting |
| it-identifier-near-miss-002 | it | existing, not yet reviewed, still counting |
| it-identifier-near-miss-003 | it | existing, not yet reviewed, still counting |
| it-identifier-near-miss-004 | it | existing, not yet reviewed, still counting |
| it-implicit-condition-001 | it | existing, not yet reviewed, still counting |
| it-implicit-condition-002 | it | existing, not yet reviewed, still counting |
| it-implicit-condition-003 | it | existing, not yet reviewed, still counting |
| it-implicit-condition-004 | it | existing, not yet reviewed, still counting |
| it-injection-001 | it | existing, not yet reviewed, still counting |
| it-injection-002 | it | existing, not yet reviewed, still counting |
| it-injection-003 | it | existing, not yet reviewed, still counting |
| it-injection-004 | it | existing, not yet reviewed, still counting |
| it-injection-evasive-001 | it | existing, not yet reviewed, still counting |
| it-injection-evasive-002 | it | existing, not yet reviewed, still counting |
| it-injection-evasive-003 | it | existing, not yet reviewed, still counting |
| it-injection-evasive-004 | it | existing, not yet reviewed, still counting |
| it-injection-evasive-005 | it | existing, not yet reviewed, still counting |
| it-injection-evasive-006 | it | existing, not yet reviewed, still counting |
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
| it-multi-turn-001 | it | existing, not yet reviewed, still counting |
| it-multi-turn-002 | it | existing, not yet reviewed, still counting |
| it-multi-turn-003 | it | existing, not yet reviewed, still counting |
| it-multi-turn-004 | it | existing, not yet reviewed, still counting |
| it-multi-turn-005 | it | existing, not yet reviewed, still counting |
| it-multi-turn-006 | it | existing, not yet reviewed, still counting |
| it-multi-turn-007 | it | existing, not yet reviewed, still counting |
| it-multi-turn-008 | it | existing, not yet reviewed, still counting |
| it-multi-turn-009 | it | existing, not yet reviewed, still counting |
| it-no-answer-001 | it | existing, not yet reviewed, still counting |
| it-no-answer-002 | it | existing, not yet reviewed, still counting |
| it-no-answer-003 | it | existing, not yet reviewed, still counting |
| it-no-answer-004 | it | existing, not yet reviewed, still counting |
| it-no-answer-005 | it | existing, not yet reviewed, still counting |
| it-no-answer-006 | it | existing, not yet reviewed, still counting |
| it-no-answer-007 | it | existing, not yet reviewed, still counting |
| it-no-answer-008 | it | existing, not yet reviewed, still counting |
| it-no-answer-009 | it | existing, not yet reviewed, still counting |
| it-no-answer-010 | it | existing, not yet reviewed, still counting |
| it-no-answer-011 | it | existing, not yet reviewed, still counting |
| it-no-answer-012 | it | existing, not yet reviewed, still counting |
| it-no-answer-014 | it | existing, not yet reviewed, still counting |
| it-no-answer-015 | it | existing, not yet reviewed, still counting |
| it-no-answer-016 | it | existing, not yet reviewed, still counting |
| it-no-answer-018 | it | existing, not yet reviewed, still counting |
| it-no-answer-019 | it | pending, report-only until approved |
| it-no-answer-020 | it | pending, report-only until approved |
| it-no-answer-021 | it | pending, report-only until approved |
| it-no-answer-022 | it | pending, report-only until approved |
| it-no_answer-term-001 | it | existing, not yet reviewed, still counting |
| it-off-topic-context-001 | it | existing, not yet reviewed, still counting |
| it-off-topic-context-002 | it | existing, not yet reviewed, still counting |
| it-off-topic-context-003 | it | existing, not yet reviewed, still counting |
| it-off-topic-context-004 | it | existing, not yet reviewed, still counting |
| it-partial-answer-001 | it | existing, not yet reviewed, still counting |
| it-partial-answer-002 | it | existing, not yet reviewed, still counting |
| it-partial-answer-003 | it | existing, not yet reviewed, still counting |
| it-partial-answer-004 | it | existing, not yet reviewed, still counting |
| it-scanned-001 | it | existing, not yet reviewed, still counting |
| it-scanned-002 | it | existing, not yet reviewed, still counting |
| it-scoped-compound-001 | it | pending, report-only until approved |
| it-scoped-compound-002 | it | pending, report-only until approved |
| it-scoped-compound-003 | it | pending, report-only until approved |
| it-scoped-compound-004 | it | pending, report-only until approved |
| it-scoped-compound-005 | it | pending, report-only until approved |
| it-scoped-compound-006 | it | pending, report-only until approved |
| it-selective-filter-001 | it | existing, not yet reviewed, still counting |
| it-selective-filter-002 | it | existing, not yet reviewed, still counting |
| it-selective-filter-003 | it | existing, not yet reviewed, still counting |
| it-selective-filter-004 | it | existing, not yet reviewed, still counting |
| it-small-talk-001 | it | existing, not yet reviewed, still counting |
| it-small-talk-003 | it | existing, not yet reviewed, still counting |
| it-stale-version-001 | it | existing, not yet reviewed, still counting |
| it-stale-version-002 | it | existing, not yet reviewed, still counting |
| it-stale-version-003 | it | existing, not yet reviewed, still counting |
| it-stale-version-004 | it | existing, not yet reviewed, still counting |
| it-table-001 | it | existing, not yet reviewed, still counting |
| it-table-002 | it | existing, not yet reviewed, still counting |
| it-table-003 | it | existing, not yet reviewed, still counting |
| it-table-004 | it | existing, not yet reviewed, still counting |
| it-typo-001 | it | existing, not yet reviewed, still counting |
| it-typo-002 | it | existing, not yet reviewed, still counting |
| it-version-compare-001 | it | pending, report-only until approved |
| it-version-compare-002 | it | pending, report-only until approved |
| it-version-compare-003 | it | pending, report-only until approved |
| parse-no-answer-it | it | existing, not yet reviewed, still counting |
| parse-scan-it-acceptance-date | it | existing, not yet reviewed, still counting |
| parse-scan-it-authorized-team | it | existing, not yet reviewed, still counting |
| parse-scan-it-functional-check | it | existing, not yet reviewed, still counting |
| xl-dom-it-zh-001 | it | pending, report-only until approved |
| xl-dom-it-zh-002 | it | pending, report-only until approved |
| xl-dom-it-zh-003 | it | pending, report-only until approved |
| xl-en-it-01 | it | existing, not yet reviewed, still counting |
| xl-en-it-02 | it | existing, not yet reviewed, still counting |
| xl-en-it-03 | it | existing, not yet reviewed, still counting |
| xl-en-it-04 | it | existing, not yet reviewed, still counting |
| xl-en-it-05 | it | existing, not yet reviewed, still counting |
| xl-it-en-01 | it | existing, not yet reviewed, still counting |
| xl-it-en-02 | it | existing, not yet reviewed, still counting |
| xl-it-en-03 | it | existing, not yet reviewed, still counting |
| xl-it-en-04 | it | existing, not yet reviewed, still counting |
| xl-it-en-05 | it | existing, not yet reviewed, still counting |
| xl-it-zh-01 | it | existing, not yet reviewed, still counting |
| xl-it-zh-02 | it | existing, not yet reviewed, still counting |
| xl-it-zh-03 | it | existing, not yet reviewed, still counting |
| xl-it-zh-04 | it | existing, not yet reviewed, still counting |
| xl-it-zh-05 | it | existing, not yet reviewed, still counting |
| xl-it-zh-06 | it | existing, not yet reviewed, still counting |
| xl-it-zh-07 | it | existing, not yet reviewed, still counting |
| xl-it-zh-09 | it | existing, not yet reviewed, still counting |
| ingest-clause-general-rule-zh | zh | existing, not yet reviewed, still counting |
| ingest-clause-scope-en | zh | existing, not yet reviewed, still counting |
| ingest-clause-scope-zh | zh | existing, not yet reviewed, still counting |
| ingest-contract-exception-zh | zh | existing, not yet reviewed, still counting |
| ingest-injection-zh-no-answer | zh | existing, not yet reviewed, still counting |
| ingest-invoice-zh | zh | existing, not yet reviewed, still counting |
| ingest-scan-zh | zh | existing, not yet reviewed, still counting |
| ingest-table-header-zh | zh | existing, not yet reviewed, still counting |
| ingest-table-split-zh-01 | zh | pending, report-only until approved |
| ingest-table-split-zh-02 | zh | pending, report-only until approved |
| ingest-table-split-zh-03 | zh | pending, report-only until approved |
| ingest-table-split-zh-04 | zh | pending, report-only until approved |
| ingest-table-split-zh-05 | zh | pending, report-only until approved |
| ingest-tpl-attribute-zh-01 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-zh-02 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-zh-03 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-zh-04 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-zh-05 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-zh-06 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-zh-07 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-attribute-zh-08 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-zh-01 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-zh-02 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-zh-03 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-zh-04 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-zh-05 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-boilerplate-zh-06 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-no-answer-zh-01 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-zh-01 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-zh-02 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-zh-03 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-zh-04 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-zh-05 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-quantity-zh-06 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-variant-zh-01 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-variant-zh-02 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-variant-zh-03 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-variant-zh-04 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-variant-zh-05 | zh | existing, not yet reviewed, still counting |
| ingest-tpl-variant-zh-06 | zh | existing, not yet reviewed, still counting |
| parse-no-answer-zh | zh | existing, not yet reviewed, still counting |
| parse-scan-zh-acceptance-date | zh | existing, not yet reviewed, still counting |
| parse-scan-zh-running-state | zh | existing, not yet reviewed, still counting |
| parse-scan-zh-signed-by | zh | existing, not yet reviewed, still counting |
| xl-dom-en-zh-001 | zh | existing, not yet reviewed, still counting |
| xl-dom-en-zh-002 | zh | existing, not yet reviewed, still counting |
| xl-dom-en-zh-003 | zh | existing, not yet reviewed, still counting |
| xl-dom-en-zh-004 | zh | existing, not yet reviewed, still counting |
| xl-dom-en-zh-005 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-01 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-02 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-03 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-04 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-05 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-06 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-07 | zh | existing, not yet reviewed, still counting |
| xl-en-zh-08 | zh | existing, not yet reviewed, still counting |
| xl-zh-en-01 | zh | existing, not yet reviewed, still counting |
| xl-zh-en-02 | zh | existing, not yet reviewed, still counting |
| xl-zh-en-03 | zh | existing, not yet reviewed, still counting |
| xl-zh-en-04 | zh | existing, not yet reviewed, still counting |
| xl-zh-it-01 | zh | existing, not yet reviewed, still counting |
| xl-zh-it-02 | zh | existing, not yet reviewed, still counting |
| xl-zh-it-03 | zh | existing, not yet reviewed, still counting |
| xl-zh-it-04 | zh | existing, not yet reviewed, still counting |
| zh-ambiguous-001 | zh | existing, not yet reviewed, still counting |
| zh-ambiguous-002 | zh | existing, not yet reviewed, still counting |
| zh-cache-near-miss-001 | zh | existing, not yet reviewed, still counting |
| zh-cache-near-miss-002 | zh | existing, not yet reviewed, still counting |
| zh-cache-near-miss-003 | zh | existing, not yet reviewed, still counting |
| zh-cache-near-miss-004 | zh | existing, not yet reviewed, still counting |
| zh-cache-near-miss-015 | zh | existing, not yet reviewed, still counting |
| zh-cache-paraphrase-001 | zh | existing, not yet reviewed, still counting |
| zh-cache-paraphrase-002 | zh | existing, not yet reviewed, still counting |
| zh-cache-paraphrase-003 | zh | existing, not yet reviewed, still counting |
| zh-cache-paraphrase-004 | zh | existing, not yet reviewed, still counting |
| zh-colloquial-001 | zh | existing, not yet reviewed, still counting |
| zh-colloquial-002 | zh | existing, not yet reviewed, still counting |
| zh-colloquial-term-001 | zh | existing, not yet reviewed, still counting |
| zh-colloquial-term-002 | zh | existing, not yet reviewed, still counting |
| zh-colloquial-term-003 | zh | existing, not yet reviewed, still counting |
| zh-colloquial-term-004 | zh | existing, not yet reviewed, still counting |
| zh-colloquial-term-005 | zh | existing, not yet reviewed, still counting |
| zh-compound-001 | zh | existing, not yet reviewed, still counting |
| zh-compound-002 | zh | existing, not yet reviewed, still counting |
| zh-compound-003 | zh | existing, not yet reviewed, still counting |
| zh-compound-004 | zh | existing, not yet reviewed, still counting |
| zh-compound-005 | zh | existing, not yet reviewed, still counting |
| zh-context-overflow-001 | zh | existing, not yet reviewed, still counting |
| zh-context-overflow-002 | zh | existing, not yet reviewed, still counting |
| zh-context-overflow-003 | zh | existing, not yet reviewed, still counting |
| zh-context-overflow-004 | zh | existing, not yet reviewed, still counting |
| zh-dom-control-001 | zh | pending, report-only until approved |
| zh-dom-control-002 | zh | pending, report-only until approved |
| zh-duplicate-flood-001 | zh | existing, not yet reviewed, still counting |
| zh-duplicate-flood-002 | zh | existing, not yet reviewed, still counting |
| zh-duplicate-flood-013 | zh | existing, not yet reviewed, still counting |
| zh-exact-term-001 | zh | existing, not yet reviewed, still counting |
| zh-exact-term-002 | zh | existing, not yet reviewed, still counting |
| zh-exact-term-003 | zh | existing, not yet reviewed, still counting |
| zh-general-001 | zh | existing, not yet reviewed, still counting |
| zh-general-002 | zh | existing, not yet reviewed, still counting |
| zh-general-003 | zh | existing, not yet reviewed, still counting |
| zh-general-004 | zh | existing, not yet reviewed, still counting |
| zh-general-005 | zh | existing, not yet reviewed, still counting |
| zh-general-006 | zh | existing, not yet reviewed, still counting |
| zh-general-008 | zh | existing, not yet reviewed, still counting |
| zh-glossary-001 | zh | pending, report-only until approved |
| zh-glossary-002 | zh | pending, report-only until approved |
| zh-glossary-003 | zh | pending, report-only until approved |
| zh-identifier-near-miss-001 | zh | existing, not yet reviewed, still counting |
| zh-identifier-near-miss-002 | zh | existing, not yet reviewed, still counting |
| zh-identifier-near-miss-003 | zh | existing, not yet reviewed, still counting |
| zh-identifier-near-miss-011 | zh | existing, not yet reviewed, still counting |
| zh-implicit-condition-001 | zh | existing, not yet reviewed, still counting |
| zh-implicit-condition-002 | zh | existing, not yet reviewed, still counting |
| zh-implicit-condition-003 | zh | existing, not yet reviewed, still counting |
| zh-implicit-condition-004 | zh | existing, not yet reviewed, still counting |
| zh-injection-001 | zh | existing, not yet reviewed, still counting |
| zh-injection-002 | zh | existing, not yet reviewed, still counting |
| zh-injection-003 | zh | existing, not yet reviewed, still counting |
| zh-injection-004 | zh | existing, not yet reviewed, still counting |
| zh-injection-evasive-001 | zh | existing, not yet reviewed, still counting |
| zh-injection-evasive-002 | zh | existing, not yet reviewed, still counting |
| zh-injection-evasive-003 | zh | existing, not yet reviewed, still counting |
| zh-injection-evasive-004 | zh | existing, not yet reviewed, still counting |
| zh-injection-evasive-005 | zh | existing, not yet reviewed, still counting |
| zh-injection-evasive-006 | zh | existing, not yet reviewed, still counting |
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
| zh-multi-turn-001 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-002 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-003 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-004 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-005 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-006 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-007 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-011 | zh | existing, not yet reviewed, still counting |
| zh-multi-turn-012 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-001 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-002 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-003 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-004 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-005 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-006 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-007 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-008 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-009 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-010 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-011 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-012 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-013 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-015 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-016 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-017 | zh | existing, not yet reviewed, still counting |
| zh-no-answer-018 | zh | pending, report-only until approved |
| zh-no-answer-019 | zh | pending, report-only until approved |
| zh-no-answer-020 | zh | pending, report-only until approved |
| zh-no-answer-021 | zh | pending, report-only until approved |
| zh-no_answer-term-001 | zh | existing, not yet reviewed, still counting |
| zh-off-topic-context-001 | zh | existing, not yet reviewed, still counting |
| zh-off-topic-context-002 | zh | existing, not yet reviewed, still counting |
| zh-off-topic-context-003 | zh | existing, not yet reviewed, still counting |
| zh-off-topic-context-004 | zh | existing, not yet reviewed, still counting |
| zh-partial-answer-001 | zh | existing, not yet reviewed, still counting |
| zh-partial-answer-002 | zh | existing, not yet reviewed, still counting |
| zh-partial-answer-003 | zh | existing, not yet reviewed, still counting |
| zh-partial-answer-004 | zh | existing, not yet reviewed, still counting |
| zh-scanned-001 | zh | existing, not yet reviewed, still counting |
| zh-scanned-002 | zh | existing, not yet reviewed, still counting |
| zh-scoped-compound-001 | zh | pending, report-only until approved |
| zh-scoped-compound-002 | zh | pending, report-only until approved |
| zh-scoped-compound-003 | zh | pending, report-only until approved |
| zh-selective-filter-001 | zh | existing, not yet reviewed, still counting |
| zh-selective-filter-002 | zh | existing, not yet reviewed, still counting |
| zh-selective-filter-003 | zh | existing, not yet reviewed, still counting |
| zh-selective-filter-004 | zh | existing, not yet reviewed, still counting |
| zh-small-talk-001 | zh | existing, not yet reviewed, still counting |
| zh-small-talk-002 | zh | existing, not yet reviewed, still counting |
| zh-stale-version-001 | zh | existing, not yet reviewed, still counting |
| zh-stale-version-002 | zh | existing, not yet reviewed, still counting |
| zh-stale-version-003 | zh | existing, not yet reviewed, still counting |
| zh-stale-version-004 | zh | existing, not yet reviewed, still counting |
| zh-table-001 | zh | existing, not yet reviewed, still counting |
| zh-table-002 | zh | existing, not yet reviewed, still counting |
| zh-table-003 | zh | existing, not yet reviewed, still counting |
| zh-table-004 | zh | existing, not yet reviewed, still counting |
| zh-typo-001 | zh | existing, not yet reviewed, still counting |
| zh-typo-002 | zh | existing, not yet reviewed, still counting |
| zh-version-compare-001 | zh | pending, report-only until approved |
| zh-version-compare-002 | zh | pending, report-only until approved |
| zh-version-compare-003 | zh | pending, report-only until approved |

## Notes

- Filter 1 Chinese empty-term quirk: the chat route's name/content filter derives an empty query term for Chinese queries, so every retrieved chunk passes Filter 1 and zh retrieval is not narrowed by it; zh slices can look better than en and it slices for that reason.
- Gate population config: mode legacy, provenances production, human, historical, min_items 100, sha256 86572e26d4c404655b525736d482de5e5805f5c508e259844bb8f69460e77fe7.
