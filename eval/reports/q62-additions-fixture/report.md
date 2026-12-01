# Phase 6.2 query additions: decision report

Source: fixture. Noise floor 0.02 (k 3). Written by `python -m rag_eval.compare query-additions`.

## Switches

| Switch | Arm vs reference | Eligible | Improved slices | Regressions | Notes |
|---|---|---|---|---|---|
| `RAG_QUERY_DECOMPOSE` | decompose vs single-pass | no | - | - | targets measured: category:scoped_compound, category:version_compare |
| `RAG_QUERY_DECOMPOSE_COMPLETENESS` | completeness vs decompose | no | - | - | targets measured: category:scoped_compound, category:version_compare |
| `RAG_QUERY_SUBQ_FILTERS` | subq-filters vs completeness | no | - | - | targets measured: category:scoped_compound, category:version_compare |
| `RAG_TRANSLATION_GLOSSARY` | glossary vs single-pass | yes | - | - | tests passed: tests/rag/query/glossary-translate.test.ts, tests/rag/query/glossary-rewrite.test.ts, tests/rag/ingest-translate-glossary.test.ts |
| `RAG_SPECULATIVE_RETRIEVAL` | speculative vs single-pass | yes | - | - | all-turns pre-retrieval p95 40 ms vs 42 ms |
| `RAG_MODEL_ROUTING` | routing vs single-pass | no | - | - | generation p95 162 ms vs 162 ms against the fixed quality model; answer correctness is a live judge run |
| `RAG_SCOPE_GATE` | scope-gate vs single-pass | no | - | category:cross_lingual:false_refusal_rate, category:multi_turn:false_refusal_rate, category:typo:false_refusal_rate, language:zh:false_refusal_rate, pair:zh->en:false_refusal_rate | correct refusals 0.973333 vs 0.973333; off equal to baseline: 31-defaults: gate passed=True, paired all_zero=True; 31-defaults-ingest: gate passed=True, paired all_zero=True |
| `RAG_QUERY_VOICE_TRANSFORMS:translate` | voice-translate vs voice-no-translate | no | - | - | query-stage voice p95 1 ms (budget 300 ms) |
| `RAG_REFUSAL_FLOOR_TRANSLATED` | floor-translated vs single-pass | yes | dominant_answerable:false_refusal_rate | - | U n=21, near 10, far 11, non-dev n=0; U false answer 0 -> 0; near_topic false answer 0 -> 0; far_topic false answer 0 -> 0; non-dev false answer n/a -> n/a; answerable dominant false refusal 1 -> 0 (n 3); decided on q62-floor-translated; translated floor calibrated 0.580034 |

## D-31 checklist

| Letter | Passed | Evidence |
|---|---|---|
| a | yes | 31-defaults: gate passed=True, paired all_zero=True; 31-defaults-ingest: gate passed=True, paired all_zero=True |
| b | no | completeness vs single-pass: improved none, regressions none; targets measured: category:scoped_compound, category:version_compare |
| c | yes | glossary entry eligible=True; tests passed: tests/rag/query/glossary-translate.test.ts, tests/rag/query/glossary-rewrite.test.ts, tests/rag/ingest-translate-glossary.test.ts |
| d | yes | 30 detection cases (sha256 46a98551c0cf); tests passed: tests/rag/lang/detect-cases.test.ts, tests/rag/lang/resolve-query-language.test.ts |
| e | yes | pairs pair:en->it, pair:en->zh, pair:it->en, pair:it->zh, pair:zh->en, pair:zh->it; voice gates passed=True; query-stage voice p95 1 ms (budget 300 ms) |
| f | yes | speculative traced on 527 turns, model_route on 533; eligibility recorded; tests passed: tests/rag/query/speculative.test.ts, tests/rag/model-router.test.ts |
| g | yes | WhatsApp report passed=True; tests passed: tests/rag/query/history-fallback.test.ts, tests/whatsapp/history.test.ts |
| h | no | 7 unanswerable items refused out_of_scope; scope gate p95 0.292259 ms (budget 5 ms); false-refusal regressions ['category:cross_lingual:false_refusal_rate', 'category:multi_turn:false_refusal_rate', 'category:typo:false_refusal_rate', 'language:zh:false_refusal_rate', 'pair:zh->en:false_refusal_rate']; off equal True; tests passed: tests/rag/scope/stage.test.ts |
| i | yes | written by rag_eval.compare query-additions from 14 arm runs |

## Pre-retrieval latency (D-37)

| Arm | All turns p50/p95 (n) | New variant p95 (n) | No new variant p95 (n) |
|---|---|---|---|
| 31-defaults | n/a | n/a | n/a |
| 31-defaults-ingest | n/a | n/a | n/a |
| completeness | 26/44 (527) | 90 (109) | 36 (418) |
| decompose | 23/45 (527) | 81 (109) | 34 (418) |
| floor-translated | 26/43 (527) | 64 (98) | 38 (429) |
| glossary | 24/40 (527) | 49 (98) | 33 (429) |
| routing | 26/43 (527) | 61 (98) | 37 (429) |
| scope-gate | 24/40 (511) | 53 (98) | 33 (413) |
| single-pass | 25/42 (527) | 63 (98) | 37 (429) |
| speculative | 24/40 (527) | 49 (98) | 37 (429) |
| subq-filters | 24/44 (527) | 81 (109) | 34 (418) |
| voice-no-translate | 23/40 (527) | 68 (22) | 33 (505) |
| voice-translate | 24/39 (527) | 50 (98) | 35 (429) |
| voice-translate-floor | 24/39 (527) | 56 (98) | 34 (429) |

## Voice cross_lingual per pair

| Pair | Recall@5 off -> on | MRR off -> on |
|---|---|---|
| pair:en->it | 0.333333 -> 0.333333 | 0.333333 -> 0.333333 |
| pair:en->zh | 0.142857 -> 0.142857 | 0.142857 -> 0.142857 |
| pair:it->en | 0.666667 -> 0.666667 | 0.666667 -> 0.666667 |
| pair:it->zh | 0.333333 -> 0.333333 | 0.25 -> 0.25 |
| pair:zh->en | 0.666667 -> 0.666667 | 0.666667 -> 0.666667 |
| pair:zh->it | 0.5 -> 0.5 | 0.5 -> 0.5 |

## Language resolved by the LANG-08 chain (P-21, report-only)

| Arm | Slice | Items | Recall@5 | False refusal |
|---|---|---|---|---|
| completeness | language_source:primary | 63 | 0.826923 | 0.057692 |
| decompose | language_source:primary | 63 | 0.826923 | 0.057692 |
| floor-translated | language_source:primary | 63 | 0.846154 | 0.038462 |
| glossary | language_source:primary | 63 | 0.826923 | 0.057692 |
| routing | language_source:primary | 63 | 0.826923 | 0.057692 |
| scope-gate | language_source:primary | 63 | 0.807692 | 0.076923 |
| single-pass | language_source:primary | 63 | 0.826923 | 0.057692 |
| speculative | language_source:primary | 63 | 0.826923 | 0.057692 |
| subq-filters | language_source:primary | 63 | 0.826923 | 0.057692 |
| voice-no-translate | language_source:primary | 63 | 0.826923 | 0.038462 |
| voice-translate | language_source:primary | 63 | 0.826923 | 0.038462 |
| voice-translate-floor | language_source:primary | 63 | 0.846154 | 0.019231 |

## Dominant-language slices (06.2-47, RAG_REFUSAL_FLOOR_TRANSLATED)

translated floor calibrated 0.580034. U = gated items tagged dominant_language with answerable false; false answer = not refused.

| Arm | U false answer (n) | near_topic (n) | far_topic (n) | non-dev (n) | Answerable false refusal (n) | Report-only U answered |
|---|---|---|---|---|---|---|
| 31-defaults | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| 31-defaults-ingest | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| completeness | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| decompose | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| floor-translated | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 0 (3) | 0 |
| glossary | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| routing | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| scope-gate | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| single-pass | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| speculative | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| subq-filters | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| voice-no-translate | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 10 |
| voice-translate | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 10 |
| voice-translate-floor | 0.142857 (21) | 0.3 (10) | 0 (11) | n/a (0) | 0 (3) | 3 |

## Items whose trace raised R8_LANGUAGE_MISMATCH

| Arm | Counts per pair |
|---|---|
| completeness | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| decompose | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| floor-translated | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| glossary | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| routing | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| scope-gate | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| single-pass | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| speculative | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| subq-filters | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| voice-translate | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| voice-translate-floor | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |

## Notes

- Noise band per slice and metric: max(k * spread, floor) with a single-run reference arm, so the band is the floor.
- Improvement: a slice metric strictly better than the reference arm; regression: worse beyond the band.
- Pre-retrieval time (D-37): request start to the end of fuse, the parallel transform group counted by its slowest member, minus the traced speculative overlap; eligibility uses the all-turns p95, the new-variant split is report-only.
- language_source:<source> slices (P-21) list items whose language the LANG-08 chain resolved past the confident detector; report-only.
- Fixture numbers prove the wiring and the rules; the live comparison is an operator run.
