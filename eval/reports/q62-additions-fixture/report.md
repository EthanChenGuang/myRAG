# Phase 6.2 query additions: decision report

Source: fixture. Noise floor 0.02 (k 3). Written by `python -m rag_eval.compare query-additions`.

## Switches

| Switch | Arm vs reference | Eligible | Improved slices | Regressions | Notes |
|---|---|---|---|---|---|
| `RAG_QUERY_DECOMPOSE` | vs-decompose vs vs-single-pass (guard decompose vs single-pass) | no | category:scoped_compound | - | pair q62-vs-decompose vs q62-vs-single-pass; guard q62-decompose vs q62-single-pass; category:scoped_compound n=12/12, category:version_compare n=12/12; not improved on both families: category:version_compare |
| `RAG_QUERY_DECOMPOSE_COMPLETENESS` | vs-completeness vs vs-decompose (guard completeness vs decompose) | no | - | - | pair q62-vs-completeness vs q62-vs-decompose; guard q62-completeness vs q62-decompose; category:scoped_compound n=12/12, category:version_compare n=12/12; not improved on both families: category:scoped_compound, category:version_compare |
| `RAG_QUERY_SUBQ_FILTERS` | vs-subq-filters vs vs-completeness (guard subq-filters vs completeness) | yes | category:scoped_compound, category:version_compare | - | pair q62-vs-subq-filters vs q62-vs-completeness; guard q62-subq-filters vs q62-completeness; category:scoped_compound n=12/12, category:version_compare n=12/12 |
| `RAG_TRANSLATION_GLOSSARY` | glossary vs single-pass | yes | - | - | tests passed: tests/rag/query/glossary-translate.test.ts, tests/rag/query/glossary-rewrite.test.ts, tests/rag/ingest-translate-glossary.test.ts |
| `RAG_SPECULATIVE_RETRIEVAL` | speculative vs single-pass | yes | - | - | all-turns pre-retrieval p95 25 ms vs 34 ms |
| `RAG_MODEL_ROUTING` | routing vs single-pass | no | - | - | generation p95 162 ms vs 162 ms against the fixed quality model; answer correctness is a live judge run |
| `RAG_SCOPE_GATE` | scope-gate vs single-pass | no | - | category:cross_lingual:false_refusal_rate, category:typo:false_refusal_rate, pair:zh->en:false_refusal_rate | correct refusals 0.973333 vs 0.973333; off equal to baseline: 53-defaults: gate passed=True, paired all_zero=True; 53-defaults-ingest: gate passed=True, paired all_zero=True |
| `RAG_QUERY_VOICE_TRANSFORMS:translate` | voice-translate vs voice-no-translate | no | - | - | query-stage voice p95 1 ms (budget 300 ms) |
| `RAG_REFUSAL_FLOOR_TRANSLATED` | floor-translated vs single-pass | yes | dominant_answerable:false_refusal_rate | - | U n=21, near 10, far 11, non-dev n=0; U false answer 0 -> 0; near_topic false answer 0 -> 0; far_topic false answer 0 -> 0; non-dev false answer n/a -> n/a; answerable dominant false refusal 1 -> 0 (n 3); decided on q62-floor-translated; translated floor calibrated 0.580034 |

## D-31 checklist

| Letter | Passed | Evidence |
|---|---|---|
| a | yes | 53-defaults: gate passed=True, paired all_zero=True; 53-defaults-ingest: gate passed=True, paired all_zero=True |
| b | no | pair q62-vs-completeness vs q62-vs-single-pass; guard q62-completeness vs q62-single-pass; category:scoped_compound n=12/12, category:version_compare n=12/12; not improved on both families: category:version_compare; improved ['category:scoped_compound'], regressions none; information only, q62-vs-subq-filters vs q62-vs-single-pass: improved ['category:scoped_compound', 'category:version_compare'], regressions none |
| c | yes | glossary entry eligible=True; tests passed: tests/rag/query/glossary-translate.test.ts, tests/rag/query/glossary-rewrite.test.ts, tests/rag/ingest-translate-glossary.test.ts |
| d | yes | 30 detection cases (sha256 46a98551c0cf); tests passed: tests/rag/lang/detect-cases.test.ts, tests/rag/lang/resolve-query-language.test.ts |
| e | yes | pairs pair:en->it, pair:en->zh, pair:it->en, pair:it->zh, pair:zh->en, pair:zh->it; voice gates passed=True; query-stage voice p95 1 ms (budget 300 ms) |
| f | yes | speculative traced on 565 turns, model_route on 571; eligibility recorded; tests passed: tests/rag/query/speculative.test.ts, tests/rag/model-router.test.ts |
| g | yes | WhatsApp report passed=True; tests passed: tests/rag/query/history-fallback.test.ts, tests/whatsapp/history.test.ts |
| h | no | 7 unanswerable items refused out_of_scope; scope gate p95 0.193539 ms (budget 5 ms); false-refusal regressions ['category:cross_lingual:false_refusal_rate', 'category:typo:false_refusal_rate', 'pair:zh->en:false_refusal_rate']; off equal True; tests passed: tests/rag/scope/stage.test.ts |
| i | yes | written by rag_eval.compare query-additions from 18 arm runs |

## Pre-retrieval latency (D-37)

| Arm | All turns p50/p95 (n) | New variant p95 (n) | No new variant p95 (n) |
|---|---|---|---|
| 53-defaults | n/a | n/a | n/a |
| 53-defaults-ingest | n/a | n/a | n/a |
| completeness | 17/40 (565) | 51 (147) | 23 (418) |
| decompose | 17/47 (565) | 59 (147) | 24 (418) |
| floor-translated | 19/34 (565) | 40 (98) | 29 (467) |
| glossary | 17/27 (565) | 35 (98) | 23 (467) |
| routing | 20/34 (565) | 44 (98) | 30 (467) |
| scope-gate | 18/31 (549) | 36 (98) | 24 (451) |
| single-pass | 20/34 (565) | 49 (98) | 29 (467) |
| speculative | 17/25 (565) | 42 (98) | 23 (467) |
| subq-filters | 18/48 (565) | 68 (147) | 23 (418) |
| voice-no-translate | 16/29 (565) | 44 (22) | 24 (543) |
| voice-translate | 17/31 (565) | 41 (98) | 26 (467) |
| voice-translate-floor | 17/27 (565) | 35 (98) | 25 (467) |
| vs-completeness | 25/75 (565) | 95 (147) | 41 (418) |
| vs-decompose | 23/60 (565) | 82 (147) | 32 (418) |
| vs-single-pass | 21/39 (565) | 57 (98) | 33 (467) |
| vs-subq-filters | 22/52 (565) | 74 (147) | 33 (418) |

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
| completeness | language_source:primary | 63 | 0.807692 | 0.076923 |
| decompose | language_source:primary | 63 | 0.807692 | 0.076923 |
| floor-translated | language_source:primary | 63 | 0.826923 | 0.057692 |
| glossary | language_source:primary | 63 | 0.807692 | 0.076923 |
| routing | language_source:primary | 63 | 0.807692 | 0.076923 |
| scope-gate | language_source:primary | 63 | 0.788462 | 0.096154 |
| single-pass | language_source:primary | 63 | 0.807692 | 0.076923 |
| speculative | language_source:primary | 63 | 0.807692 | 0.076923 |
| subq-filters | language_source:primary | 63 | 0.807692 | 0.076923 |
| voice-no-translate | language_source:primary | 63 | 0.807692 | 0.057692 |
| voice-translate | language_source:primary | 63 | 0.807692 | 0.057692 |
| voice-translate-floor | language_source:primary | 63 | 0.826923 | 0.038462 |
| vs-completeness | language_source:primary | 63 | 0.846154 | 0.076923 |
| vs-decompose | language_source:primary | 63 | 0.846154 | 0.076923 |
| vs-single-pass | language_source:primary | 63 | 0.846154 | 0.076923 |
| vs-subq-filters | language_source:primary | 63 | 0.846154 | 0.076923 |

## Dominant-language slices (06.2-47, RAG_REFUSAL_FLOOR_TRANSLATED)

translated floor calibrated 0.580034. U = gated items tagged dominant_language with answerable false; false answer = not refused.

| Arm | U false answer (n) | near_topic (n) | far_topic (n) | non-dev (n) | Answerable false refusal (n) | Report-only U answered |
|---|---|---|---|---|---|---|
| 53-defaults | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| 53-defaults-ingest | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| completeness | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| decompose | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| floor-translated | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 0 (3) | 0 |
| glossary | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| routing | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| scope-gate | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| single-pass | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| speculative | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| subq-filters | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| voice-no-translate | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 6 |
| voice-translate | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 6 |
| voice-translate-floor | 0.142857 (21) | 0.3 (10) | 0 (11) | n/a (0) | 0 (3) | 3 |
| vs-completeness | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| vs-decompose | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| vs-single-pass | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |
| vs-subq-filters | 0 (21) | 0 (10) | 0 (11) | n/a (0) | 1 (3) | 0 |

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
| vs-completeness | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| vs-decompose | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| vs-single-pass | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |
| vs-subq-filters | dominant_unanswerable:en 34, dominant_unanswerable:it 34, pair:en->zh 5, pair:it->zh 3 |

## Notes

- Noise band per slice and metric: max(k * spread, floor) with a single-run reference arm, so the band is the floor.
- Improvement: a slice metric strictly better than the reference arm; regression: worse beyond the band.
- Pre-retrieval time (D-37): request start to the end of fuse, the parallel transform group counted by its slowest member, minus the traced speculative overlap; eligibility uses the all-turns p95, the new-variant split is report-only.
- language_source:<source> slices (P-21) list items whose language the LANG-08 chain resolved past the confident detector; report-only.
- Fixture numbers prove the wiring and the rules; the live comparison is an operator run.
- Sub-question entries and letter b (rule subq_vs, 06.2-49-GATES.md section C): decided on the version-scope arm pair with both targets at gated n >= 10, improved on both families with a gain beyond the band; regressions on the base guard pair (prefix base:) also block.
