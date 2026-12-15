# Follow-up refusal floor gate (RAG_REFUSAL_FLOOR_HISTORY_FALLBACK): NOT ELIGIBLE

- Spec: `eval/config/q62-followup-gate.json` (sha256 27d2afecfd7b)
- Reference arm: skip-off; reported reference arm: condense-ok
- Band 0.0200; minimum gated n 10; source fixture
- Codes: fail

## Rules

| Rule | Name | Status | Code | n | Rates | Ids |
|---|---|---|---|---|---|---|
| V1 | inputs | pass | - | - | - | - |
| V2 | config_hash | pass | - | checked 609 | - | - |
| V3 | fallback_sets | pass | - | followup 44; main 23 | - | - |
| V4 | slice_a_list | pass | - | slice_a 23 | - | - |
| G1 | gain | fail | - | skip-off 13; skip-on 13 | gain 0.0000; skip-off 0.0000; skip-on 0.0000 | - |
| G2 | no_new_false_answers | pass | - | U 25; U-far 13; U-near 12 | U-far:rise 0.0000; U-far:skip-off 0.0000; U-far:skip-on 0.0000; U-near:rise 0.0000; U-near:skip-off 0.0000; U-near:skip-on 0.0000; U:rise 0.0000; U:skip-off 0.0000; U:skip-on 0.0000 | - |
| G3 | no_other_item_moves | fail | - | candidates 12 | - | fu-en-far-005, fu-en-near-003, fu-en-near-007, fu-en-near-008, fu-en-near-009, fu-en-near-010, fu-en-near-012, fu-en-near-016, fu-it-near-002, fu-zh-far-002, fu-zh-near-001, fu-zh-near-002 |
| G4 | inert | pass | - | - | - | - |
| G5 | off_equals_baselines | pass | - | - | - | - |
| G6 | python_runtime | pass | - | - | - | - |

## Reported differences (never deciding)

- G2: U-far:rise_vs_condense-ok 0.0000; U-near:rise_vs_condense-ok 0.0000; U:rise_vs_condense-ok 0.0000

## Reported rows (never gated)

| Slice | Group | Population | Arm | Metric | n | Misses | Rate |
|---|---|---|---|---|---|---|---|
| A | language:en | main | condense-ok | false_refusal_rate | 10 | 0 | 0.0000 |
| A | language:en | main | skip-off | false_refusal_rate | 10 | 0 | 0.0000 |
| A | language:en | main | skip-on | false_refusal_rate | 10 | 0 | 0.0000 |
| A | language:en | main | inert | false_refusal_rate | 10 | 0 | 0.0000 |
| A | language:it | main | condense-ok | false_refusal_rate | 6 | 0 | 0.0000 |
| A | language:it | main | skip-off | false_refusal_rate | 6 | 0 | 0.0000 |
| A | language:it | main | skip-on | false_refusal_rate | 6 | 0 | 0.0000 |
| A | language:it | main | inert | false_refusal_rate | 6 | 0 | 0.0000 |
| A | language:zh | main | condense-ok | false_refusal_rate | 7 | 0 | 0.0000 |
| A | language:zh | main | skip-off | false_refusal_rate | 7 | 0 | 0.0000 |
| A | language:zh | main | skip-on | false_refusal_rate | 7 | 0 | 0.0000 |
| A | language:zh | main | inert | false_refusal_rate | 7 | 0 | 0.0000 |
| A | split:test | main | condense-ok | false_refusal_rate | 10 | 0 | 0.0000 |
| A | split:test | main | skip-off | false_refusal_rate | 10 | 0 | 0.0000 |
| A | split:test | main | skip-on | false_refusal_rate | 10 | 0 | 0.0000 |
| A | split:test | main | inert | false_refusal_rate | 10 | 0 | 0.0000 |
| U | language:en | followup | condense-ok | false_answer_rate | 36 | 0 | 0.0000 |
| U | language:en | followup | skip-off | false_answer_rate | 36 | 0 | 0.0000 |
| U | language:en | followup | skip-on | false_answer_rate | 36 | 0 | 0.0000 |
| U | language:en | followup | inert | false_answer_rate | 36 | 0 | 0.0000 |
| U | language:it | followup | condense-ok | false_answer_rate | 4 | 0 | 0.0000 |
| U | language:it | followup | skip-off | false_answer_rate | 4 | 0 | 0.0000 |
| U | language:it | followup | skip-on | false_answer_rate | 4 | 0 | 0.0000 |
| U | language:it | followup | inert | false_answer_rate | 4 | 0 | 0.0000 |
| U | language:zh | followup | condense-ok | false_answer_rate | 4 | 0 | 0.0000 |
| U | language:zh | followup | skip-off | false_answer_rate | 4 | 0 | 0.0000 |
| U | language:zh | followup | skip-on | false_answer_rate | 4 | 0 | 0.0000 |
| U | language:zh | followup | inert | false_answer_rate | 4 | 0 | 0.0000 |
| U | native_review:pending | followup | condense-ok | false_answer_rate | 8 | 0 | 0.0000 |
| U | native_review:pending | followup | skip-off | false_answer_rate | 8 | 0 | 0.0000 |
| U | native_review:pending | followup | skip-on | false_answer_rate | 8 | 0 | 0.0000 |
| U | native_review:pending | followup | inert | false_answer_rate | 8 | 0 | 0.0000 |
| U | split:test | followup | condense-ok | false_answer_rate | 14 | 0 | 0.0000 |
| U | split:test | followup | skip-off | false_answer_rate | 14 | 0 | 0.0000 |
| U | split:test | followup | skip-on | false_answer_rate | 14 | 0 | 0.0000 |
| U | split:test | followup | inert | false_answer_rate | 14 | 0 | 0.0000 |
| U-near | language:en | followup | condense-ok | false_answer_rate | 18 | 0 | 0.0000 |
| U-near | language:en | followup | skip-off | false_answer_rate | 18 | 0 | 0.0000 |
| U-near | language:en | followup | skip-on | false_answer_rate | 18 | 0 | 0.0000 |
| U-near | language:en | followup | inert | false_answer_rate | 18 | 0 | 0.0000 |
| U-near | language:it | followup | condense-ok | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | language:it | followup | skip-off | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | language:it | followup | skip-on | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | language:it | followup | inert | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | language:zh | followup | condense-ok | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | language:zh | followup | skip-off | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | language:zh | followup | skip-on | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | language:zh | followup | inert | false_answer_rate | 2 | 0 | 0.0000 |
| U-near | native_review:pending | followup | condense-ok | false_answer_rate | 4 | 0 | 0.0000 |
| U-near | native_review:pending | followup | skip-off | false_answer_rate | 4 | 0 | 0.0000 |
| U-near | native_review:pending | followup | skip-on | false_answer_rate | 4 | 0 | 0.0000 |
| U-near | native_review:pending | followup | inert | false_answer_rate | 4 | 0 | 0.0000 |
| U-near | split:test | followup | condense-ok | false_answer_rate | 7 | 0 | 0.0000 |
| U-near | split:test | followup | skip-off | false_answer_rate | 7 | 0 | 0.0000 |
| U-near | split:test | followup | skip-on | false_answer_rate | 7 | 0 | 0.0000 |
| U-near | split:test | followup | inert | false_answer_rate | 7 | 0 | 0.0000 |
| U-far | language:en | followup | condense-ok | false_answer_rate | 18 | 0 | 0.0000 |
| U-far | language:en | followup | skip-off | false_answer_rate | 18 | 0 | 0.0000 |
| U-far | language:en | followup | skip-on | false_answer_rate | 18 | 0 | 0.0000 |
| U-far | language:en | followup | inert | false_answer_rate | 18 | 0 | 0.0000 |
| U-far | language:it | followup | condense-ok | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | language:it | followup | skip-off | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | language:it | followup | skip-on | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | language:it | followup | inert | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | language:zh | followup | condense-ok | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | language:zh | followup | skip-off | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | language:zh | followup | skip-on | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | language:zh | followup | inert | false_answer_rate | 2 | 0 | 0.0000 |
| U-far | native_review:pending | followup | condense-ok | false_answer_rate | 4 | 0 | 0.0000 |
| U-far | native_review:pending | followup | skip-off | false_answer_rate | 4 | 0 | 0.0000 |
| U-far | native_review:pending | followup | skip-on | false_answer_rate | 4 | 0 | 0.0000 |
| U-far | native_review:pending | followup | inert | false_answer_rate | 4 | 0 | 0.0000 |
| U-far | split:test | followup | condense-ok | false_answer_rate | 7 | 0 | 0.0000 |
| U-far | split:test | followup | skip-off | false_answer_rate | 7 | 0 | 0.0000 |
| U-far | split:test | followup | skip-on | false_answer_rate | 7 | 0 | 0.0000 |
| U-far | split:test | followup | inert | false_answer_rate | 7 | 0 | 0.0000 |
