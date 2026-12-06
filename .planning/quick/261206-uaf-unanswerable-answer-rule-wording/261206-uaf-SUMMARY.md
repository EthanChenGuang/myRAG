---
quick_id: 261206-uaf
slug: unanswerable-answer-rule-wording
date: 2026-12-06
status: done (F1 kept, F3 wording reverted, F2 open)
branch: fix/unanswerable-false-answers
---

# Quick 261206-uaf: answer-rule wording for unanswerable items

## Commits
- 78c98d47 test RED: `tests/rag/generation/answer-rules-wording.test.ts` (failed on assertions, 12/12)
- 5512080c GREEN: `instructions.partial_answer` (F1) and `instructions.relevance*` near-name clause (F3), en/zh/it, sidecar copy
- e16ff5ac, 927dbd78 plan and live estimate (written before the paid calls)
- (revert) drop the F3 near-name clause from the relevance rules; F1 stays
- 6965d720 estimate for the F1-only recheck

## Behaviour change
Only while `RAG_PARTIAL_ANSWER_RULE=true` (default off): the partial-answer instruction now says a part is what the
question asks for, facts nobody asked for are never covered parts, and a single asked fact the context does not state is
a no-part case (sentinel); a second example shows that case. The relevance texts are byte-identical to before. Off state:
no prompt change (the rule text is only appended when the switch is on); defaults-equal 5.3 and 5.4 and texts-equality pass.

## Live recheck (sonnet-4.5 via OpenRouter, legacy, fixture corpus/embedder, both answer rules on)
| Arm | 29 no-answer items refused | still answered (label / real) | 36 answerable controls refused |
|---|---|---|---|
| old wording | 14 | 14 / 1 | 9 |
| F1 + F3 | 25 | 3 / 1 (+ zh-no-answer-017 label) | 13 (+4: KZ3584DF, kz9061, termgamma, termepsilon) |
| F1 only (10-item recheck) | zh-no-answer-017, en-no-answer-013, it-no-answer-014 refused | en-no-answer-017, zh-no-answer-015 (label), zh-off-topic-context-002 (real) | 3 of the 4 F3 regressions answered again; it-identifier-near-miss-001 still refused (one sample) |

F3: the near-name clause did not stop `zh-off-topic-context-002` (the model notes 弈桥棋社 ≠ 弈桥围棋社 and answers anyway)
and refused identifier format variants, so it was reverted. Deterministic option for the orchestrator (not built): before
generation, compare the asked entity's name or code against the kept chunks' entity names (after identifier
normalisation: case, hyphens, spaces), and route an extra-word mismatch to the sentinel; it needs its own switch and a
false-refusal measurement on the identifier_near_miss and colloquial items.

## Gated false-answer rate (estimate, 72 no-answer items; the 45 server refusals are untouched by wording)
F1 only, from the arms above: 3 still answered (2 label, 1 real).
- F2 reading "label = answer" (H-13 (c) recommended): 3/72 = 0.042 overall; en 1/41 = 0.024, it 0/16, zh 2/15 = 0.133.
- F2 reading "label = refusal": 1/72 = 0.014 overall; en 0/41, it 0/16, zh 1/15 = 0.067.
zh stays above 0.05 either way because of the lure (one item = 6.7 points at n = 15). Single live samples: the same item
moved between label and sentinel across runs (zh-no-answer-017), so these are estimates, not a registered measurement.
Also for D-65: with both rules on, 9 of 36 answerable controls are already refused under the old wording.

## Spend
Debug session 58 calls + this task 111 calls = 169 sonnet-4.5 calls; worst case about $2.79, expected about $1.5. No judge.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: clean
- vitest: 70 files that import the texts, answer rules, registry, fake answer models or phase52 tier, plus the new test
  (all pass after the language-confidence input hash was refreshed by its writer); final rerun of the wording,
  texts-equality, answer-rules, texts, registry-equality and lang-confidence tests: 123 passed
- `node --import tsx --test tests/rag-e2e/defaults-equal-phase53.test.mts tests/rag-e2e/defaults-equal-phase54.test.mts`: 30/30
- rag-sidecar pytest language texts / registry equality: passed
- `rag_eval.phase_compare --spec eval/config/phase52-comparison.json` (fixture): PASS (run on the F1+F3 bytes; the fake
  generators do not read the wording)
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: 0; `npm run gen:schemas`: no diff

## Deviations
- Tool-written files changed: `tests/fixtures/contracts/samples.json` (gen:schemas) and
  `eval/config/language-confidence-calibration.json` (its only writer; input hash and timestamp only, bins unchanged).
- No gate, threshold, metric, floor, golden set or default switch changed.

## Deferred
- F2 (H-13 (c)): owner.
- D-66 lure: deterministic entity check (above), owner/orchestrator decision.
- it-identifier-near-miss-001 refused under F1 in one sample; recheck with more samples before registration (05.3-57).
