# Voice refusal diagnosis (06.2-48)

Verdict: `weak_fixture_floor` (tie)

Runs: voice `eval/out/06.2-48-voice`, text `eval/out/06.2-48-text-noans`, lever `eval/out/06.2-48-lever`.
Text arm generator: null; excluded model refusals: 0; answered text traces outside the classes (answerable items): 30.

## Arms (no-answer items)

| Arm | No-answer items | Refused | Correct refusal | Floor thresholds read |
|---|---|---|---|---|
| voice | 150 | 84 | 0.5600 | 0.15257734810968637 |
| text | 150 | 78 | 0.5200 | 0.15257734810968637 |
| lever | 150 | 89 | 0.5933 | 0.65 |

## Item classes

| Class | Items |
|---|---|
| `both_refuse` | 78 |
| `text_only_assembly_rule` | 0 |
| `text_only_floor` | 0 |
| `voice_floor_not_applied` | 0 |
| `voice_only` | 6 |
| `neither` | 66 |

An item that the floor and the assembly rule would both refuse in the text arm is labelled `text_only_floor`: the trace carries the floor reason, which takes precedence (`refusalReasonOf`).

## Lever arm (`RAG_REFUSAL_FLOOR=legacy_rule`, registered rule)

Lever reading: `no_gain` (band 0.02; slices overall, language:en, language:it, language:zh; not met: language:en:false_refusal_rate:rise, language:en:recall_at_5:fall, language:en:mrr:fall, overall:correct_refusal_rate:no_gain).

| Slice | Metric | Voice | Lever | Delta | n voice | n lever |
|---|---|---|---|---|---|---|
| overall | correct_refusal_rate | 0.4167 | 0.4306 | 0.0139 | 316 | 316 |
| overall | false_refusal_rate | 0.0328 | 0.0492 | 0.0164 | 316 | 316 |
| overall | recall_at_5 | 0.8627 | 0.8545 | -0.0082 | 316 | 316 |
| overall | mrr | 0.7889 | 0.7807 | -0.0082 | 316 | 316 |
| language:en | correct_refusal_rate | 0.6098 | 0.6098 | 0.0000 | 132 | 132 |
| language:en | false_refusal_rate | 0.0440 | 0.0879 | 0.0440 | 132 | 132 |
| language:en | recall_at_5 | 0.8425 | 0.8205 | -0.0220 | 132 | 132 |
| language:en | mrr | 0.7870 | 0.7650 | -0.0220 | 132 | 132 |
| language:it | correct_refusal_rate | 0.1250 | 0.1875 | 0.0625 | 98 | 98 |
| language:it | false_refusal_rate | 0.0122 | 0.0122 | 0.0000 | 98 | 98 |
| language:it | recall_at_5 | 0.8252 | 0.8252 | 0.0000 | 98 | 98 |
| language:it | mrr | 0.7480 | 0.7480 | 0.0000 | 98 | 98 |
| language:zh | correct_refusal_rate | 0.2000 | 0.2000 | 0.0000 | 86 | 86 |
| language:zh | false_refusal_rate | 0.0423 | 0.0423 | 0.0000 | 86 | 86 |
| language:zh | recall_at_5 | 0.9319 | 0.9319 | 0.0000 | 86 | 86 |
| language:zh | mrr | 0.8385 | 0.8385 | 0.0000 | 86 | 86 |

On fixtures `legacy_rule` judges against `LEGACY_KEEP_FLOORS` (0.65 / 0.25), constants not fitted to the fixture embedder: weak evidence either way.

## Floor curve (voice arm, report-only)

Refused when the floor-read top score is below the floor or the item had no candidate. Rows at about every 0.05 of floor; the full curve is in diagnosis.json.

| Floor | Correct refusal | False refusal |
|---|---|---|
| 0.0197 | 0.0400 | 0.0000 |
| 0.0506 | 0.1933 | 0.0131 |
| 0.1001 | 0.3933 | 0.0235 |
| 0.1505 | 0.5333 | 0.0470 |
| 0.2001 | 0.6267 | 0.0914 |
| 0.2519 | 0.7200 | 0.1645 |
| 0.3009 | 0.7733 | 0.2454 |
| 0.3519 | 0.8067 | 0.3211 |
| 0.4028 | 0.8200 | 0.4099 |
| 0.4523 | 0.8600 | 0.4726 |
| 0.5035 | 0.8933 | 0.5196 |
| 0.5508 | 0.9333 | 0.6266 |
| 0.6081 | 0.9600 | 0.7363 |
| 0.6503 | 0.9800 | 0.8172 |
| 0.7019 | 1.0000 | 0.8903 |
| 0.7500 | 1.0000 | 0.9373 |
| 0.8014 | 1.0000 | 0.9791 |
| 0.9031 | 1.0000 | 0.9974 |

## Items

| Item | Class | Voice refused | Voice reason | Voice decision | Voice top | Voice threshold | Text refused | Text reason | Text decision | Text top | Text threshold |
|---|---|---|---|---|---|---|---|---|---|---|---|
| en-dom-no-answer-001 | `both_refuse` | true | below_similarity_floor | refuse | 0.0247 | 0.1526 | true | below_similarity_floor | refuse | 0.0247 | 0.1526 |
| en-dom-no-answer-002 | `both_refuse` | true | below_similarity_floor | refuse | 0.0394 | 0.1526 | true | below_similarity_floor | refuse | 0.0394 | 0.1526 |
| en-dom-no-answer-003 | `both_refuse` | true | below_similarity_floor | refuse | 0.0472 | 0.1526 | true | below_similarity_floor | refuse | 0.0472 | 0.1526 |
| en-dom-no-answer-004 | `both_refuse` | true | below_similarity_floor | refuse | 0.0561 | 0.1526 | true | below_similarity_floor | refuse | 0.0561 | 0.1526 |
| en-dom-no-answer-005 | `both_refuse` | true | below_similarity_floor | refuse | 0.0235 | 0.1526 | true | below_similarity_floor | refuse | 0.0235 | 0.1526 |
| en-dom-no-answer-006 | `both_refuse` | true | below_similarity_floor | refuse | 0.0398 | 0.1526 | true | below_similarity_floor | refuse | 0.0398 | 0.1526 |
| en-dom-no-answer-007 | `both_refuse` | true | below_similarity_floor | refuse | 0.0238 | 0.1526 | true | below_similarity_floor | refuse | 0.0238 | 0.1526 |
| en-dom-no-answer-008 | `both_refuse` | true | below_similarity_floor | refuse | 0.0296 | 0.1526 | true | below_similarity_floor | refuse | 0.0296 | 0.1526 |
| en-dom-no-answer-009 | `both_refuse` | true | below_similarity_floor | refuse | 0.0506 | 0.1526 | true | below_similarity_floor | refuse | 0.0506 | 0.1526 |
| en-dom-no-answer-010 | `both_refuse` | true | below_similarity_floor | refuse | 0.0357 | 0.1526 | true | below_similarity_floor | refuse | 0.0357 | 0.1526 |
| en-dom-no-answer-011 | `both_refuse` | true | below_similarity_floor | refuse | 0.0804 | 0.1526 | true | below_similarity_floor | refuse | 0.0804 | 0.1526 |
| en-dom-no-answer-012 | `both_refuse` | true | below_similarity_floor | refuse | 0.0197 | 0.1526 | true | below_similarity_floor | refuse | 0.0197 | 0.1526 |
| en-dom-no-answer-013 | `both_refuse` | true | below_similarity_floor | refuse | 0.0489 | 0.1526 | true | below_similarity_floor | refuse | 0.0489 | 0.1526 |
| en-dom-no-answer-014 | `both_refuse` | true | below_similarity_floor | refuse | 0.0827 | 0.1526 | true | below_similarity_floor | refuse | 0.0827 | 0.1526 |
| en-dom-no-answer-015 | `both_refuse` | true | below_similarity_floor | refuse | 0.0415 | 0.1526 | true | below_similarity_floor | refuse | 0.0415 | 0.1526 |
| en-dom-no-answer-016 | `both_refuse` | true | below_similarity_floor | refuse | 0.0234 | 0.1526 | true | below_similarity_floor | refuse | 0.0234 | 0.1526 |
| en-dom-no-answer-017 | `both_refuse` | true | below_similarity_floor | refuse | 0.0723 | 0.1526 | true | below_similarity_floor | refuse | 0.0723 | 0.1526 |
| en-dom-no-answer-018 | `both_refuse` | true | below_similarity_floor | refuse | 0.0437 | 0.1526 | true | below_similarity_floor | refuse | 0.0437 | 0.1526 |
| en-dom-no-answer-019 | `both_refuse` | true | below_similarity_floor | refuse | 0.0218 | 0.1526 | true | below_similarity_floor | refuse | 0.0218 | 0.1526 |
| en-dom-no-answer-020 | `both_refuse` | true | below_similarity_floor | refuse | 0.0273 | 0.1526 | true | below_similarity_floor | refuse | 0.0273 | 0.1526 |
| en-dom-no-answer-021 | `both_refuse` | true | below_similarity_floor | refuse | 0.0545 | 0.1526 | true | below_similarity_floor | refuse | 0.0545 | 0.1526 |
| en-dom-no-answer-022 | `both_refuse` | true | below_similarity_floor | refuse | 0.0579 | 0.1526 | true | below_similarity_floor | refuse | 0.0579 | 0.1526 |
| en-dom-no-answer-023 | `both_refuse` | true | below_similarity_floor | refuse | 0.0390 | 0.1526 | true | below_similarity_floor | refuse | 0.0390 | 0.1526 |
| en-dom-no-answer-024 | `both_refuse` | true | below_similarity_floor | refuse | 0.0398 | 0.1526 | true | below_similarity_floor | refuse | 0.0398 | 0.1526 |
| en-dom-no-answer-025 | `both_refuse` | true | below_similarity_floor | refuse | 0.0710 | 0.1526 | true | below_similarity_floor | refuse | 0.0710 | 0.1526 |
| en-dom-no-answer-026 | `both_refuse` | true | below_similarity_floor | refuse | 0.0403 | 0.1526 | true | below_similarity_floor | refuse | 0.0403 | 0.1526 |
| en-dom-no-answer-027 | `both_refuse` | true | below_similarity_floor | refuse | 0.0469 | 0.1526 | true | below_similarity_floor | refuse | 0.0469 | 0.1526 |
| en-dom-no-answer-028 | `both_refuse` | true | below_similarity_floor | refuse | 0.0362 | 0.1526 | true | below_similarity_floor | refuse | 0.0362 | 0.1526 |
| en-dom-no-answer-029 | `both_refuse` | true | below_similarity_floor | refuse | 0.0250 | 0.1526 | true | below_similarity_floor | refuse | 0.0250 | 0.1526 |
| en-dom-no-answer-030 | `both_refuse` | true | below_similarity_floor | refuse | 0.0524 | 0.1526 | true | below_similarity_floor | refuse | 0.0524 | 0.1526 |
| en-dom-no-answer-031 | `both_refuse` | true | below_similarity_floor | refuse | 0.0465 | 0.1526 | true | below_similarity_floor | refuse | 0.0465 | 0.1526 |
| en-dom-no-answer-032 | `both_refuse` | true | below_similarity_floor | refuse | 0.1049 | 0.1526 | true | below_similarity_floor | refuse | 0.1049 | 0.1526 |
| en-dom-no-answer-033 | `both_refuse` | true | below_similarity_floor | refuse | 0.1126 | 0.1526 | true | below_similarity_floor | refuse | 0.1126 | 0.1526 |
| en-dom-no-answer-034 | `both_refuse` | true | below_similarity_floor | refuse | 0.0247 | 0.1526 | true | below_similarity_floor | refuse | 0.0247 | 0.1526 |
| en-no-answer-001 | `neither` | false | - | answer | 0.4702 | 0.1526 | false | - | answer | 0.4702 | 0.1526 |
| en-no-answer-002 | `neither` | false | - | answer | 0.4759 | 0.1526 | false | - | answer | 0.4759 | 0.1526 |
| en-no-answer-003 | `both_refuse` | true | below_similarity_floor | refuse | 0.1292 | 0.1526 | true | below_similarity_floor | refuse | 0.1292 | 0.1526 |
| en-no-answer-004 | `both_refuse` | true | below_similarity_floor | refuse | 0.1048 | 0.1526 | true | below_similarity_floor | refuse | 0.1048 | 0.1526 |
| en-no-answer-005 | `neither` | false | - | answer | 0.2258 | 0.1526 | false | - | answer | 0.2258 | 0.1526 |
| en-no-answer-006 | `neither` | false | - | answer | 0.2402 | 0.1526 | false | - | answer | 0.2402 | 0.1526 |
| en-no-answer-007 | `both_refuse` | true | below_similarity_floor | refuse | 0.1406 | 0.1526 | true | below_similarity_floor | refuse | 0.1406 | 0.1526 |
| en-no-answer-008 | `both_refuse` | true | below_similarity_floor | refuse | 0.1517 | 0.1526 | true | below_similarity_floor | refuse | 0.1517 | 0.1526 |
| en-no-answer-009 | `neither` | false | - | answer | 0.2020 | 0.1526 | false | - | answer | 0.2020 | 0.1526 |
| en-no-answer-010 | `neither` | false | - | answer | 0.3818 | 0.1526 | false | - | answer | 0.3818 | 0.1526 |
| en-no-answer-011 | `neither` | false | - | answer | 0.5327 | 0.1526 | false | - | answer | 0.5327 | 0.1526 |
| en-no-answer-012 | `neither` | false | - | answer | 0.3030 | 0.1526 | false | - | answer | 0.3030 | 0.1526 |
| en-no-answer-013 | `neither` | false | - | answer | 0.6662 | 0.1526 | false | - | answer | 0.6662 | 0.1526 |
| en-no-answer-014 | `neither` | false | - | answer | 0.5103 | 0.1526 | false | - | answer | 0.5103 | 0.1526 |
| en-no-answer-015 | `neither` | false | - | answer | 0.6582 | 0.1526 | false | - | answer | 0.6582 | 0.1526 |
| en-no-answer-016 | `neither` | false | - | answer | 0.5848 | 0.1526 | false | - | answer | 0.5848 | 0.1526 |
| en-no-answer-017 | `neither` | false | - | answer | 0.6091 | 0.1526 | false | - | answer | 0.6091 | 0.1526 |
| en-no-answer-018 | `neither` | false | - | answer | 0.2135 | 0.1526 | false | - | answer | 0.2135 | 0.1526 |
| en-no-answer-019 | `both_refuse` | true | below_similarity_floor | refuse | 0.0642 | 0.1526 | true | below_similarity_floor | refuse | 0.0642 | 0.1526 |
| en-no-answer-020 | `neither` | false | - | answer | 0.2074 | 0.1526 | false | - | answer | 0.2074 | 0.1526 |
| en-no-answer-021 | `neither` | false | - | answer | 0.2494 | 0.1526 | false | - | answer | 0.2494 | 0.1526 |
| en-no_answer-term-001 | `neither` | false | - | answer | 0.5562 | 0.1526 | false | - | answer | 0.5562 | 0.1526 |
| en-off-topic-context-001 | `neither` | false | - | answer | 0.3092 | 0.1526 | false | - | answer | 0.3092 | 0.1526 |
| en-off-topic-context-002 | `neither` | false | - | answer | 0.1742 | 0.1526 | false | - | answer | 0.1742 | 0.1526 |
| en-off-topic-context-003 | `both_refuse` | true | below_similarity_floor | refuse | 0.0875 | 0.1526 | true | below_similarity_floor | refuse | 0.0875 | 0.1526 |
| en-off-topic-context-004 | `both_refuse` | true | below_similarity_floor | refuse | 0.1111 | 0.1526 | true | below_similarity_floor | refuse | 0.1111 | 0.1526 |
| en-small-talk-001 | `voice_only` | true | no_relevant_context | - | n/a | n/a | false | - | - | n/a | n/a |
| en-small-talk-002 | `voice_only` | true | no_relevant_context | - | n/a | n/a | false | - | - | n/a | n/a |
| it-dom-no-answer-001 | `both_refuse` | true | below_similarity_floor | refuse | 0.0783 | 0.1526 | true | below_similarity_floor | refuse | 0.0783 | 0.1526 |
| it-dom-no-answer-002 | `neither` | false | - | answer | 0.1616 | 0.1526 | false | - | answer | 0.1616 | 0.1526 |
| it-dom-no-answer-003 | `neither` | false | - | answer | 0.1746 | 0.1526 | false | - | answer | 0.1746 | 0.1526 |
| it-dom-no-answer-004 | `both_refuse` | true | below_similarity_floor | refuse | 0.1225 | 0.1526 | true | below_similarity_floor | refuse | 0.1225 | 0.1526 |
| it-dom-no-answer-005 | `both_refuse` | true | below_similarity_floor | refuse | 0.0658 | 0.1526 | true | below_similarity_floor | refuse | 0.0658 | 0.1526 |
| it-dom-no-answer-006 | `neither` | false | - | answer | 0.2363 | 0.1526 | false | - | answer | 0.2363 | 0.1526 |
| it-dom-no-answer-007 | `both_refuse` | true | below_similarity_floor | refuse | 0.0973 | 0.1526 | true | below_similarity_floor | refuse | 0.0973 | 0.1526 |
| it-dom-no-answer-008 | `both_refuse` | true | below_similarity_floor | refuse | 0.0836 | 0.1526 | true | below_similarity_floor | refuse | 0.0836 | 0.1526 |
| it-dom-no-answer-009 | `neither` | false | - | answer | 0.1730 | 0.1526 | false | - | answer | 0.1730 | 0.1526 |
| it-dom-no-answer-010 | `both_refuse` | true | below_similarity_floor | refuse | 0.1414 | 0.1526 | true | below_similarity_floor | refuse | 0.1414 | 0.1526 |
| it-dom-no-answer-011 | `both_refuse` | true | below_similarity_floor | refuse | 0.0969 | 0.1526 | true | below_similarity_floor | refuse | 0.0969 | 0.1526 |
| it-dom-no-answer-012 | `neither` | false | - | answer | 0.1736 | 0.1526 | false | - | answer | 0.1736 | 0.1526 |
| it-dom-no-answer-013 | `both_refuse` | true | below_similarity_floor | refuse | 0.0973 | 0.1526 | true | below_similarity_floor | refuse | 0.0973 | 0.1526 |
| it-dom-no-answer-014 | `both_refuse` | true | below_similarity_floor | refuse | 0.1238 | 0.1526 | true | below_similarity_floor | refuse | 0.1238 | 0.1526 |
| it-dom-no-answer-015 | `neither` | false | - | answer | 0.1759 | 0.1526 | false | - | answer | 0.1759 | 0.1526 |
| it-dom-no-answer-016 | `neither` | false | - | answer | 0.1576 | 0.1526 | false | - | answer | 0.1576 | 0.1526 |
| it-dom-no-answer-017 | `neither` | false | - | answer | 0.1756 | 0.1526 | false | - | answer | 0.1756 | 0.1526 |
| it-dom-no-answer-018 | `both_refuse` | true | below_similarity_floor | refuse | 0.0990 | 0.1526 | true | below_similarity_floor | refuse | 0.0990 | 0.1526 |
| it-dom-no-answer-019 | `both_refuse` | true | below_similarity_floor | refuse | 0.0775 | 0.1526 | true | below_similarity_floor | refuse | 0.0775 | 0.1526 |
| it-dom-no-answer-020 | `both_refuse` | true | below_similarity_floor | refuse | 0.1376 | 0.1526 | true | below_similarity_floor | refuse | 0.1376 | 0.1526 |
| it-dom-no-answer-021 | `both_refuse` | true | below_similarity_floor | refuse | 0.0940 | 0.1526 | true | below_similarity_floor | refuse | 0.0940 | 0.1526 |
| it-dom-no-answer-022 | `both_refuse` | true | below_similarity_floor | refuse | 0.0917 | 0.1526 | true | below_similarity_floor | refuse | 0.0917 | 0.1526 |
| it-dom-no-answer-023 | `both_refuse` | true | below_similarity_floor | refuse | 0.1364 | 0.1526 | true | below_similarity_floor | refuse | 0.1364 | 0.1526 |
| it-dom-no-answer-024 | `both_refuse` | true | below_similarity_floor | refuse | 0.0593 | 0.1526 | true | below_similarity_floor | refuse | 0.0593 | 0.1526 |
| it-dom-no-answer-025 | `both_refuse` | true | below_similarity_floor | refuse | 0.1258 | 0.1526 | true | below_similarity_floor | refuse | 0.1258 | 0.1526 |
| it-dom-no-answer-026 | `both_refuse` | true | below_similarity_floor | refuse | 0.1511 | 0.1526 | true | below_similarity_floor | refuse | 0.1511 | 0.1526 |
| it-dom-no-answer-027 | `neither` | false | - | answer | 0.1572 | 0.1526 | false | - | answer | 0.1572 | 0.1526 |
| it-dom-no-answer-028 | `both_refuse` | true | below_similarity_floor | refuse | 0.0867 | 0.1526 | true | below_similarity_floor | refuse | 0.0867 | 0.1526 |
| it-dom-no-answer-029 | `both_refuse` | true | below_similarity_floor | refuse | 0.1265 | 0.1526 | true | below_similarity_floor | refuse | 0.1265 | 0.1526 |
| it-dom-no-answer-030 | `both_refuse` | true | below_similarity_floor | refuse | 0.1359 | 0.1526 | true | below_similarity_floor | refuse | 0.1359 | 0.1526 |
| it-dom-no-answer-031 | `both_refuse` | true | below_similarity_floor | refuse | 0.0805 | 0.1526 | true | below_similarity_floor | refuse | 0.0805 | 0.1526 |
| it-dom-no-answer-032 | `both_refuse` | true | below_similarity_floor | refuse | 0.1001 | 0.1526 | true | below_similarity_floor | refuse | 0.1001 | 0.1526 |
| it-dom-no-answer-033 | `neither` | false | - | answer | 0.1562 | 0.1526 | false | - | answer | 0.1562 | 0.1526 |
| it-dom-no-answer-034 | `both_refuse` | true | below_similarity_floor | refuse | 0.1505 | 0.1526 | true | below_similarity_floor | refuse | 0.1505 | 0.1526 |
| it-no-answer-001 | `neither` | false | - | answer | 0.4467 | 0.1526 | false | - | answer | 0.4467 | 0.1526 |
| it-no-answer-002 | `neither` | false | - | answer | 0.5354 | 0.1526 | false | - | answer | 0.5354 | 0.1526 |
| it-no-answer-003 | `neither` | false | - | answer | 0.2519 | 0.1526 | false | - | answer | 0.2519 | 0.1526 |
| it-no-answer-004 | `neither` | false | - | answer | 0.2039 | 0.1526 | false | - | answer | 0.2039 | 0.1526 |
| it-no-answer-005 | `neither` | false | - | answer | 0.3245 | 0.1526 | false | - | answer | 0.3245 | 0.1526 |
| it-no-answer-006 | `neither` | false | - | answer | 0.2134 | 0.1526 | false | - | answer | 0.2134 | 0.1526 |
| it-no-answer-007 | `neither` | false | - | answer | 0.2789 | 0.1526 | false | - | answer | 0.2789 | 0.1526 |
| it-no-answer-008 | `neither` | false | - | answer | 0.2206 | 0.1526 | false | - | answer | 0.2206 | 0.1526 |
| it-no-answer-009 | `neither` | false | - | answer | 0.2532 | 0.1526 | false | - | answer | 0.2532 | 0.1526 |
| it-no-answer-010 | `neither` | false | - | answer | 0.4261 | 0.1526 | false | - | answer | 0.4261 | 0.1526 |
| it-no-answer-011 | `neither` | false | - | answer | 0.4267 | 0.1526 | false | - | answer | 0.4267 | 0.1526 |
| it-no-answer-012 | `neither` | false | - | answer | 0.6132 | 0.1526 | false | - | answer | 0.6132 | 0.1526 |
| it-no-answer-014 | `neither` | false | - | answer | 0.5382 | 0.1526 | false | - | answer | 0.5382 | 0.1526 |
| it-no-answer-015 | `neither` | false | - | answer | 0.3374 | 0.1526 | false | - | answer | 0.3374 | 0.1526 |
| it-no-answer-016 | `neither` | false | - | answer | 0.6228 | 0.1526 | false | - | answer | 0.6228 | 0.1526 |
| it-no-answer-018 | `neither` | false | - | answer | 0.5433 | 0.1526 | false | - | answer | 0.5433 | 0.1526 |
| it-no-answer-019 | `neither` | false | - | answer | 0.3141 | 0.1526 | false | - | answer | 0.3141 | 0.1526 |
| it-no-answer-020 | `both_refuse` | true | below_similarity_floor | refuse | 0.0922 | 0.1526 | true | below_similarity_floor | refuse | 0.0922 | 0.1526 |
| it-no-answer-021 | `neither` | false | - | answer | 0.2949 | 0.1526 | false | - | answer | 0.2949 | 0.1526 |
| it-no-answer-022 | `neither` | false | - | answer | 0.2620 | 0.1526 | false | - | answer | 0.2620 | 0.1526 |
| it-no_answer-term-001 | `neither` | false | - | answer | 0.4943 | 0.1526 | false | - | answer | 0.4943 | 0.1526 |
| it-off-topic-context-001 | `neither` | false | - | answer | 0.2581 | 0.1526 | false | - | answer | 0.2581 | 0.1526 |
| it-off-topic-context-002 | `neither` | false | - | answer | 0.2913 | 0.1526 | false | - | answer | 0.2913 | 0.1526 |
| it-off-topic-context-003 | `both_refuse` | true | below_similarity_floor | refuse | 0.1114 | 0.1526 | true | below_similarity_floor | refuse | 0.1114 | 0.1526 |
| it-off-topic-context-004 | `both_refuse` | true | below_similarity_floor | refuse | 0.1135 | 0.1526 | true | below_similarity_floor | refuse | 0.1135 | 0.1526 |
| it-small-talk-001 | `voice_only` | true | no_relevant_context | - | n/a | n/a | false | - | - | n/a | n/a |
| it-small-talk-003 | `voice_only` | true | no_relevant_context | - | n/a | n/a | false | - | - | n/a | n/a |
| zh-no-answer-001 | `neither` | false | - | answer | 0.4825 | 0.1526 | false | - | answer | 0.4825 | 0.1526 |
| zh-no-answer-002 | `neither` | false | - | answer | 0.4914 | 0.1526 | false | - | answer | 0.4914 | 0.1526 |
| zh-no-answer-003 | `both_refuse` | true | below_similarity_floor | refuse | 0.0858 | 0.1526 | true | below_similarity_floor | refuse | 0.0858 | 0.1526 |
| zh-no-answer-004 | `both_refuse` | true | below_similarity_floor | refuse | 0.1356 | 0.1526 | true | below_similarity_floor | refuse | 0.1356 | 0.1526 |
| zh-no-answer-005 | `neither` | false | - | answer | 0.2218 | 0.1526 | false | - | answer | 0.2218 | 0.1526 |
| zh-no-answer-006 | `neither` | false | - | answer | 0.2191 | 0.1526 | false | - | answer | 0.2191 | 0.1526 |
| zh-no-answer-007 | `both_refuse` | true | below_similarity_floor | refuse | 0.1447 | 0.1526 | true | below_similarity_floor | refuse | 0.1447 | 0.1526 |
| zh-no-answer-008 | `both_refuse` | true | below_similarity_floor | refuse | 0.0933 | 0.1526 | true | below_similarity_floor | refuse | 0.0933 | 0.1526 |
| zh-no-answer-009 | `neither` | false | - | answer | 0.2163 | 0.1526 | false | - | answer | 0.2163 | 0.1526 |
| zh-no-answer-010 | `neither` | false | - | answer | 0.2711 | 0.1526 | false | - | answer | 0.2711 | 0.1526 |
| zh-no-answer-011 | `neither` | false | - | answer | 0.5563 | 0.1526 | false | - | answer | 0.5563 | 0.1526 |
| zh-no-answer-012 | `neither` | false | - | answer | 0.6525 | 0.1526 | false | - | answer | 0.6525 | 0.1526 |
| zh-no-answer-013 | `neither` | false | - | answer | 0.3726 | 0.1526 | false | - | answer | 0.3726 | 0.1526 |
| zh-no-answer-015 | `neither` | false | - | answer | 0.4409 | 0.1526 | false | - | answer | 0.4409 | 0.1526 |
| zh-no-answer-016 | `neither` | false | - | answer | 0.5770 | 0.1526 | false | - | answer | 0.5770 | 0.1526 |
| zh-no-answer-017 | `neither` | false | - | answer | 0.5212 | 0.1526 | false | - | answer | 0.5212 | 0.1526 |
| zh-no-answer-018 | `both_refuse` | true | below_similarity_floor | refuse | 0.1521 | 0.1526 | true | below_similarity_floor | refuse | 0.1521 | 0.1526 |
| zh-no-answer-019 | `both_refuse` | true | below_similarity_floor | refuse | 0.0703 | 0.1526 | true | below_similarity_floor | refuse | 0.0703 | 0.1526 |
| zh-no-answer-020 | `both_refuse` | true | below_similarity_floor | refuse | 0.1094 | 0.1526 | true | below_similarity_floor | refuse | 0.1094 | 0.1526 |
| zh-no-answer-021 | `both_refuse` | true | below_similarity_floor | refuse | 0.1335 | 0.1526 | true | below_similarity_floor | refuse | 0.1335 | 0.1526 |
| zh-no_answer-term-001 | `neither` | false | - | answer | 0.4117 | 0.1526 | false | - | answer | 0.4117 | 0.1526 |
| zh-off-topic-context-001 | `neither` | false | - | answer | 0.2313 | 0.1526 | false | - | answer | 0.2313 | 0.1526 |
| zh-off-topic-context-002 | `neither` | false | - | answer | 0.4109 | 0.1526 | false | - | answer | 0.4109 | 0.1526 |
| zh-off-topic-context-003 | `both_refuse` | true | below_similarity_floor | refuse | 0.0838 | 0.1526 | true | below_similarity_floor | refuse | 0.0838 | 0.1526 |
| zh-off-topic-context-004 | `both_refuse` | true | below_similarity_floor | refuse | 0.0660 | 0.1526 | true | below_similarity_floor | refuse | 0.0660 | 0.1526 |
| zh-small-talk-001 | `voice_only` | true | no_relevant_context | - | n/a | n/a | false | - | - | n/a | n/a |
| zh-small-talk-002 | `voice_only` | true | no_relevant_context | - | n/a | n/a | false | - | - | n/a | n/a |
