---
status: diagnosed
trigger: "deferred finding of .planning/debug/062-voice-far.md: voice correct refusal 0.157 (8 of 51 no-answer items) against about 0.96 on the text arms of the same pipeline"
found_by: 06.2-48 executor
classification: measurement difference between entries (answer-level refusal scored on the text entry only); not a voice floor defect
fix_applied: false (nothing ships; owner decision in eval/decisions/06.2-voice-refusal.md)
---

# Debug: why the voice entry refuses so few no-answer items

Verdict: `weak_fixture_floor`

(tie: `text_only_assembly_rule` 0, `text_only_floor` 0; a tie reads `weak_fixture_floor` by the registered rule.)

## Symptom
On the fixtures the voice entry's correct refusal is far below the text arms': 0.157 in the 062-voice-far run (afba6b2a),
0.204 in the 06.2-30 report, and in the 06.2-47 report (`eval/reports/q62-additions-fixture/report.json`, f2b99baf)
`voice-no-translate` 0.44 against `single-pass` 0.973333. 062-voice-far guessed the voice path does not apply the
similarity floor. This plan tested that guess, and the planner's alternative reading (the voice entry has no assembly
relevance rule), item by item.

## Method
Registration first: `.planning/phases/06.2-query-layer-additions/06.2-48-GATES.md` (f6c156a8, pushed before any run;
amendments 1 and 2, 9b7cc66c and 1258ecfe, pushed before the runs and the tool step they govern). Branch base 05514112
(exec/06.2-31 @6d0934fb merged with main @1bfc41a5). Runs, one at a time, with `RAG_REFUSAL_FLOOR_TRANSLATED` off:

| Arm | Config | Run directory (ignored) |
|---|---|---|
| voice | `eval/config/runs/q62-voice-no-translate.json` | `eval/out/06.2-48-voice` (parity: `gate.json` `.paired.all_zero == true`, `.passed == true`) |
| text, answered (default `test-rag`) | `eval/config/runs/q62-single-pass.json` | `eval/out/06.2-48-text` (exit 2, `selected_model` mismatch) |
| text, retrieval only (amendment 1) | same, `--no-answers` | `eval/out/06.2-48-text-noans` (exit 2) |
| lever | `eval/config/diagnostics/q62-voice-legacy-rule-floor.json` | `eval/out/06.2-48-lever` (exit 10 against the voice baseline, not read) |

The answered text run carries a generator (`fake/instruction-sensitive-v1` in the manifest, `anthropic/claude-sonnet-5.5`
in each trace through `selected_model`), because in-process `test-rag` answers by default (`run-smoke.mts`, D-54). The tool
stopped on it with `text_arm_generator_present`, as designed. The retrieval-only text run has the same `refused` and
`refusal_reason` on all 533 items as the answered run (0 differences) and was classified instead (amendment 1). Its 30
answered traces are answerable injection items that the harness always answers, none refused, outside the classes
(amendment 2). Tool: `eval/harness/voice-refusal-diagnosis.mts`; report: `eval/reports/q62-voice-refusal/diagnosis.json`
and `diagnosis.md` (1e10430e).

## Evidence

Per-item classes (no-answer items = golden `answerable: false`, 150 items, `diagnosis.json` `.counts`):

| Class | Items | Golden categories |
|---|---|---|
| `both_refuse` | 78 | 72 no_answer, 6 off_topic_context |
| `text_only_assembly_rule` | 0 | |
| `text_only_floor` | 0 | |
| `voice_floor_not_applied` | 0 | |
| `voice_only` | 6 | 6 small_talk (conversational; outside the scorer's refusal denominators) |
| `neither` | 66 | 60 no_answer, 6 off_topic_context |

An item that the floor and the assembly rule would both refuse in the text arm is labelled `text_only_floor` (the trace
carries the floor reason); here that class is empty.

Floor each arm read: every voice and text trace's refusal record has threshold 0.15257734810968637 (`diagnosis.json`
`.arms.*.thresholds`), which is `eval/config/fixture-score-calibration.json`
`modes.prechunked.score_calibration.context_threshold` as 06.2-31 recorded it (`06.2-31-GATES.md`, "Calibration files",
unchanged by 06.2-31). The lever arm's records read 0.65 (`LEGACY_KEEP_FLOORS.text`).

Scored metrics, `report.json` overall slice (no-answer n 72, answerable n 244):

| Arm | correct_refusal_rate | false_refusal_rate | recall_at_5 | mrr |
|---|---|---|---|---|
| voice | 0.416667 | 0.032787 | 0.862705 | 0.788866 |
| text, answered | 1.0 | (answer-level) | | |
| text, retrieval only | 0.416667 | | | |
| lever | 0.430556 | 0.049180 | 0.854508 | 0.780669 |

Where the reported gap comes from: the scorer counts an item refused when `trace.refused or
is_refusal_answer(trace.answer, item.language)` (`eval/src/rag_eval/metrics.py`, `score_items`, line 308). In the answered
text run, 66 of the 144 scored no-answer items have `refused: false` in the trace and are refused in `report.json`: the
fake generator's answer is the registry refusal text. With the Phase 5.2 switches off the trace records no
`refusal_origin` (`answerRulesTraceFields` returns nothing while no answer rule is on), so this refusal is invisible in
the trace fields. The voice entry generates no answer, so only its server refusal counts. Server-side, the two entries
refuse the same items.

Lever arm (`RAG_REFUSAL_FLOOR=legacy_rule`), registered reading: `no_gain` (band 0.02; overall correct refusal +0.0139,
not above the band; `language:en` false refusal +0.0440, recall_at_5 −0.0220, mrr −0.0220). Weak evidence either way on
fixtures (`LEGACY_KEEP_FLOORS` 0.65 / 0.25 are not fitted to the fixture embedder).

## Root cause
Verdict: `weak_fixture_floor`. The floor is applied on the voice entry (every voice trace with candidates has a refusal
record with the fixture floor's threshold; `voice_floor_not_applied` 0), so the 062-voice-far guess is refuted. The text
entry's assembly rule refuses no item that voice answers (`text_only_assembly_rule` 0), so the planner's reading is refuted
too. The same no-answer items pass the fixture floor in both entries; the low voice number and the high text number differ
because the text report also counts answer-level refusals written by the eval's fake generator, which a retrieval-only
voice run cannot produce.

## Voice translate-floor arm (06.2-47)
Cited from `.planning/phases/06.2-query-layer-additions/06.2-47-SUMMARY.md` (section "Voice (report-only)") and
`eval/reports/q62-additions-fixture/report.json` (`arms.voice-translate-floor.dominant`), last changed at 6fbbcf10:
`q62-voice-translate-floor` no-answer false answer 0.142857 (3 of 21: `it-dom-no-answer-011`, `it-dom-no-answer-025`,
`it-dom-no-answer-027`; near topic 3 of 10, far topic 0 of 11); exit 10 against the voice baseline (overall correct refusal
0.375 against a threshold of 0.3967); report-only, as registered there.

This plan does not explain those 3 items: its verdict is not `assembly_rule_absent_on_voice`, and no run of this plan
turned `RAG_REFUSAL_FLOOR_TRANSLATED` on (pre-flight option A). The switch-off arms show no text-only server refusal, so
06.2-47's reading (the text entry's assembly rule refuses what the translated floor lets through) is neither confirmed nor
refuted for the switch-on arm. `RAG_REFUSAL_FLOOR_TRANSLATED` stays off for voice (orchestrator decision) until a plan
explains them.

## Not changed
No file under `src/`, `voice-agent/`, `eval/config/*.json`, `eval/baselines/` or `eval/fixtures/`; no default, threshold,
baseline, golden item, calibration file or gate mode. `062-voice-far.md`, AGENTS.md and the CONTEXT files are untouched.
