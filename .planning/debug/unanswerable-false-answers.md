---
status: diagnosed
trigger: "rag-release-gate run 28 (47581663448, gated sha 496b390e, SUCCESS, nightly_absolute in report mode): false_answer_rate on no-answer items 0.375 overall (en 0.244, it 0.5625, zh 0.533); ceiling in eval/config/quality-gates.json is 0.05"
base: main 84f47625
classification: scoring definition (pre-registered, O-1) applied to a live generator on shipped defaults (26 of 27), plus one real product false answer; the owner-chosen fix route (D-64) does not reach the ceiling on its own
fix_applied: false (no scorer defect found; product fixes need owner decisions; no gate, threshold, metric, floor or golden set changed)
prior: .planning/debug/release-gate-absolute-fail.md (run 26, same 27 items, same numbers)
created: 2026-12-06
updated: 2026-12-06
---

# Debug: false answers on unanswerable items (release gate run 28)

## Paid-call estimate (written before any paid call)
Reproduction: the 29 dev no-answer items run 28 counted as answered (`eval/harness/run-nightly.mts --generator live`,
golden subset, fixture corpus, fixture embedder), twice: shipped defaults, and the same with
`RAG_PARTIAL_ANSWER_RULE=true` + `RAG_CONTEXT_RELEVANCE_RULE=true` (env overlay). 58 calls to
`anthropic/claude-sonnet-4.5` via OpenRouter, at most ~3k input and ~500 output tokens each
($3/M in, $15/M out): upper bound 58 x $0.0165 = about $0.96, expected about $0.5. No judge, no Anthropic key.
Spent: the two runs as described (58 generator calls, no retries); estimated about $0.5, under the $3 cap.

## Evidence source
`gh api` (REST only): workflow `rag-release-gate` (id 432560722), run 47581663448 (run_number 28, workflow head f9ac3e26,
gated sha 496b390e, conclusion success), job `gate` 145867571045, artifact `rag-release-gate` 15959624230
(nightly/absolute.md, report.json, traces.jsonl, run.json). Nothing was re-run on GitHub.

Run 28 configuration (run.json and every trace's `effective_config`): `run_config: null` (shipped defaults),
`RAG_PIPELINE=legacy`, `RAG_REFUSAL_THRESHOLD=false`, `RAG_PARTIAL_ANSWER_RULE=false`,
`RAG_CONTEXT_RELEVANCE_RULE=false`, `RAG_REGISTRY_TEXTS=false`, embedder `fixture-ngram`, live generator
`anthropic/claude-sonnet-4.5`, strict. This is the same tier the run 26 diagnosis described: the registered
`nightly-prod` tier of plans 05.3-53..59 is not active yet (05.3-55 and 05.3-57 have no SUMMARY; 05.3-55 is a human
checkpoint, H-11..H-13).

## How a refusal is counted
`eval/src/rag_eval/metrics.py:308`: `refused = trace.refused or is_refusal_answer(answer, language)`.
`is_refusal_answer` (`eval/src/rag_eval/refusal_text.py`) is a whole-answer exact match against
`eval/fixtures/refusal-texts.json` (one sentence per language, orchestrator decision O-1; "longer answers that contain a
refusal are not refusals"). That definition is pre-registered and is not changed here.

## Gated items (n = 72: en 41, it 16, zh 15)

| | en | it | zh |
|---|---|---|---|
| structured refusal before generation (empty retrieval, `no_relevant_context`) | 31 | 7 | 7 |
| reached the model, counted as answered | 10 | 9 | 8 |
| of which declined in prose | 10 | 9 | 7 |
| of which really answered | 0 | 0 | 1 (`zh-off-topic-context-002`) |

The it/zh rates are higher than en only because fewer it/zh no-answer items come back with empty retrieval under the
fixture n-gram embedder (en has many identifier near-miss items that retrieve nothing); the scoring is the same in every
language.

## Hypotheses tested

| Hypothesis | Verdict | Evidence |
|---|---|---|
| Scorer misreads localized refusals (zh/it) | **No** | Every gated correct refusal in run 28 is `trace.refused=true` (server); no answer equals a registry text that the scorer missed. In the rules arm below, zh and it sentinel refusals come back `trace.refused=true`, `refusal_origin=model_relevance` (`src/app/api/internal/rag/run/route.ts:1250`: `refused = serverRefused \|\| refusedByModel`). |
| Fixture labels wrong | **No** | All 29 are genuine no-answer items (missing attribute, unknown model/identifier, off-topic lure); the corpus lacks the asked fact. |
| Refusal floor / calibration cell (`RAG_REFUSAL_FLOOR`) | **No** (not on this path, and would not separate) | Legacy pipeline has no score floor; `RAG_REFUSAL_FLOOR` applies under v2 only. Top similarity of the 29 no-answer items that reach the model: 0.29 to 0.67 (median 0.51); answerable items reaching the model: 0.28 to 0.90 (median 0.56). A floor at 0.6 keeps 6/29 no-answer items and loses 137/227 answerable ones; at 0.7 it loses 194/227. |
| Generator really fabricates | **1 of 27** | `zh-off-topic-context-002`: asked about 弈桥围棋社, context is 弈桥棋社; the model answers 公告板. |
| Prose decline vs exact-match definition | **Root cause of 26 of 27** | Answers such as "I don't have information about the XR-6000 thermal probe in my knowledge base…" decline correctly but are not the fixed sentence. |

## Reproduction (local, live generator, 29 items)
Artifacts in the session scratchpad only (not committed); counts below.

**Arm A, shipped defaults** (`run-nightly.mts --generator live --golden <29 items>`): 29/29 `refused=false`; 28 prose
declines; `zh-off-topic-context-002` answers 公告板 again. Run 28 reproduces exactly.

**Arm B, `RAG_PARTIAL_ANSWER_RULE=true` + `RAG_CONTEXT_RELEVANCE_RULE=true`** (`--env-overlay`, 2 applied, 0 not evaluated):

| Outcome | en | it | zh | total |
|---|---|---|---|---|
| sentinel → registry refusal, `trace.refused=true` (`model_relevance`) | 4 | 6 | 4 | 14 |
| partial-answer "not covered" label ("The documents do not say what … is.", "I documenti non specificano …", "文档中没有说明") — scored as an answer | 6 | 5 | 3 | 14 |
| real answer | 0 | 0 | 1 | 1 |

Findings from arm B:
1. The D-64 mechanism works end to end, in all three languages: when the model writes the sentinel, the eval trace is
   refused and the scorer counts it.
2. **D-64 alone does not reach the 0.05 ceiling.** Of the 27 gated items, 15 stay "answered" (the 14 label answers,
   all gated, plus the real one; the 2 ungated items it-no-answer-019/-021 both refused), i.e. a false-answer rate of
   15/72 ≈ 0.21 instead of 0.375. The remaining items are
   single-fact questions whose *subject* is in the context (QF-410, QP-220, QS-90, QL-55, LV-BC-0011, quarterly plans):
   the model treats the other listed attributes as "covered parts" and writes the not-covered label for the asked one,
   where the rule (`instructions.partial_answer`, `config/rag/language-packs.json` en line 357) says "If the context
   covers no part of the question, write only {sentinel}". The wording does not say that facts the question did not ask
   for are not "parts of the question", and the model reads it that way. Under H-13 (c) as recommended
   (`count_not_covered=yes`), these stay answers. H-13 is still open (05.3-55 not executed).
3. **D-66 confirmed as a real defect:** `zh-off-topic-context-002` still answers with `RAG_CONTEXT_RELEVANCE_RULE=true`;
   the model even notes the name mismatch ("文档中称为'弈桥棋社'而非'弈桥围棋社'") and answers anyway.

## Root cause
1. (26 of 27) The pre-registered refusal metric (O-1, exact sentence) is applied to a live generator on shipped defaults,
   where nothing turns a decline into a structured refusal: legacy has no score floor, and both Phase 5.2 answer rules
   are off. The model declines in its own words and is scored as answering. No scorer defect: the definition is doing
   what was registered.
2. (1 of 27) A real off-topic-lure false answer in zh, which the relevance rule does not stop either.
3. For the owner-chosen route (D-64): the partial-answer rule wording lets single-fact questions with a known subject take
   the not-covered-label path instead of the sentinel, so D-64 takes the rate from 27/72 to 15/72 (≈ 0.21), still four times the ceiling.

Not a flake: the same 27 gated items fail in runs 26 and 28 and in the local reproduction.

## Fix options (none applied; each needs an owner or orchestrator decision)
- **F1 (wording, behind the existing off-by-default switch):** tighten `instructions.partial_answer` in all three
  languages (and the sidecar copy) so that a question asking for one fact the context does not state is a "covers no
  part" case → sentinel; facts the question did not ask for never count as covered parts. Off state unchanged (both rules
  default off). Needs: owner sign-off because it changes what the D-64 tier measures before registration (05.3-57), a
  rerun of the Phase 5.2 comparison (`eval/config/phase52-comparison.json`, D-54 answer-rule gates) and a live check on
  these 29 items (~$0.25).
- **F2 (H-13 (c), owner):** decide whether a single-fact no-answer answered only with the not-covered label counts as a
  refusal. This is a metric decision; the recommended H-13 value keeps it an answer.
- **F3 (D-66 defect):** strengthen `instructions.relevance` for near-name lures (the asked entity differs from the
  context's entity → sentinel), or add a deterministic entity-mismatch check; product behaviour behind
  `RAG_CONTEXT_RELEVANCE_RULE`, needs the same comparison and a live check.
- **Unchanged:** do not lower or loosen O-1, the 0.05 ceiling or the golden set; a similarity floor cannot separate the
  items on the fixture embedder (table above).

## Files read
- run 28 artifact (absolute.md, report.json, traces.jsonl, run.json), job log
- eval/src/rag_eval/metrics.py, refusal_text.py, absolute_gate.py; eval/fixtures/refusal-texts.json
- eval/harness/run-nightly.mts, env-overlay.mts; eval/config/runs/nightly-prod-fixture.json
- src/app/api/internal/rag/run/route.ts, src/lib/rag-eval/trace.ts, src/lib/rag/generation/answer-rules.ts
- config/rag/language-packs.json (`instructions.partial_answer`)
- .planning/debug/release-gate-absolute-fail.md; 05.3-CONTEXT.md D-61..D-67; 05.3-55-PLAN.md

## Follow-up (orchestrator decision 2026-12-06: F1 and F3)
Quick task `.planning/quick/261206-uaf-unanswerable-answer-rule-wording/`: F1 wording kept (partial-answer rule), F3
near-name wording tried and reverted (did not stop the lure, refused identifier format variants). Estimated gated
false-answer rate with both rules on and F1: 3/72 (label = answer) or 1/72 (label = refusal); zh stays above 0.05 on the
lure. Details and gates in the quick SUMMARY.

## Follow-up 2 (orchestrator decision 2026-12-06: deterministic entity check)
Quick task `.planning/quick/261206-emr-entity-mismatch-refusal/`: `RAG_ENTITY_MISMATCH_REFUSAL` (default off). With it and
both answer rules on, the live recheck refuses `zh-off-topic-context-002` before generation and 27 of the 29 no-answer
items in all; the check refused none of the 36 answerable controls. Details in the quick SUMMARY.
