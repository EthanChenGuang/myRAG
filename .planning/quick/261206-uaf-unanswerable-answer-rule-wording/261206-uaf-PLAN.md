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
- 60 answerable control items that run 28 answered (categories identifier_near_miss, exact_term, colloquial, typo,
  partial_answer, general, cache_near_miss, glossary), once with the old wording and once with the new, to see
  whether the near-name clause adds false refusals.
149 calls, at most about 3k input and 500 output tokens each ($3/M in, $15/M out): upper bound 149 x $0.0165 = about
$2.46, expected about $1.3. Together with the debug session's 58 calls (about $0.5) the total stays under $3. No judge.
