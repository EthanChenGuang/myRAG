---
quick_id: 261206-uaf
slug: unanswerable-answer-rule-wording
date: 2026-12-06
source: .planning/debug/unanswerable-false-answers.md (F1, F3; orchestrator decision 2026-12-06)
---

# Quick task: answer-rule wording for unasked facts and near-name lures

## Tasks
1. RED: `tests/rag/generation/answer-rules-wording.test.ts` (en/zh/it): `instructions.partial_answer` excludes unasked
   facts and carries a single-fact example answered with the sentinel; `instructions.relevance`, `relevance_web`,
   `relevance_open` say a differing name or code is a different subject.
2. GREEN: change the wording in `config/rag/language-packs.json` and the sidecar copy (equal). Switches stay off.
3. Proof: texts-equality, defaults-equal (5.3, 5.4), affected tests, Phase 5.2 fixture comparison, live recheck.

## Live recheck estimate (written before the paid calls)
`anthropic/claude-sonnet-4.5` via OpenRouter, both answer rules on, legacy pipeline, fixture corpus and embedder:
- 29 no-answer items with the new wording (the old-wording arm and the defaults arm already ran in the debug session).
- 36 answerable control items that run 28 answered (categories identifier_near_miss, exact_term, colloquial, typo,
  partial_answer, glossary), once with the old wording and once with the new, to see whether the near-name clause adds
  false refusals.
101 calls, at most about 3k input and 500 output tokens each ($3/M in, $15/M out): upper bound 101 x $0.0165 = about
$1.67, expected about $0.9. With the debug session's 58 calls (upper bound $0.96) the worst case is about $2.63, under
$3. No judge.

## Second live estimate (F1 only, after the F3 wording was reverted)
10 items: the 4 controls the near-name clause refused, the 4 no-answer items still answered under F1+F3, and 2 no-answer
items F1+F3 turned into refusals (en-no-answer-013, it-no-answer-014). Upper bound 10 x $0.0165 = $0.17; worst case for
the whole task 169 calls x $0.0165 = about $2.79, under $3.
