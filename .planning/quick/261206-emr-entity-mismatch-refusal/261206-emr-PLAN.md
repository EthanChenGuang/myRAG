---
quick_id: 261206-emr
slug: entity-mismatch-refusal
date: 2026-12-06
branch: fix/entity-mismatch-refusal
base: cd03903f (fix/unanswerable-false-answers)
decision: orchestrator under the owner's standing authorisation (owner may overrule); default stays off
---

# Quick 261206-emr: deterministic entity-mismatch refusal (default off)

Follow-up to `.planning/debug/unanswerable-false-answers.md` (D-66) and quick 261206-uaf: the near-name lure
`zh-off-topic-context-002` (asks 弈桥围棋社, context has only 弈桥棋社) is not stopped by rule wording (F3 reverted).

## Tasks
1. RED: `tests/rag/generation/entity-mismatch.test.ts` (pure check, config parsing, answer turn stream and whole-text twin);
   stubs only, so the test fails on assertions.
2. GREEN: `src/lib/rag/generation/entity-mismatch.ts` (identifier normalisation: width, case, hyphens, dots, underscores,
   slashes, spaces; name insertion with registry lexical stopwords only), `RAG_ENTITY_MISMATCH_REFUSAL` in
   `readAnswerConfig` (invalid value: off plus one `[Answer Rules]` warning), the answer turn decides once before
   generation (strict mode, no webSearch, answer language known) and a mismatch takes the D-16 sentinel path (forced
   sentinel in the stream chain; the eval route skips the model call and runs the whole-text twin on the sentinel).
3. Sync the switch: `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js`, Config UI,
   `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json` (query-side).
4. Proof: off state byte-identical (defaults-equal, texts-equality); fixture false-refusal count on answerable items
   (identifier_near_miss, colloquial and all others) with the switch on; live recheck (29 no-answer + 36 answerable
   controls, sonnet) only after a written estimate under $3.
5. Gates: tsc, typecheck:new, affected vitest, check-rag-boundary / check-config / check-language-literals /
   check-settings-classification, gen:schemas.

No gate, threshold, metric, floor, golden set or default changes.

## Live recheck estimate (written before any paid call)
`anthropic/claude-sonnet-4.5` via OpenRouter (`run-nightly.mts --generator live`), legacy pipeline, fixture corpus and
embedder, strict, one arm: `RAG_PARTIAL_ANSWER_RULE=true`, `RAG_CONTEXT_RELEVANCE_RULE=true`,
`RAG_ENTITY_MISMATCH_REFUSAL=true` (env overlay). Items (dev split only, reconstructed from the shipped-default fixture
run: the dev items that reach the model): the 29 no-answer items of the debug session and the 36 answerable controls of
quick 261206-uaf (identifier_near_miss, exact_term, colloquial, typo, partial_answer, glossary). The comparison arm (both
rules on, entity switch off, F1 wording) is quick 261206-uaf's recorded result, not rerun.
At most 65 calls (an entity mismatch sends none), at most about 3k input and 500 output tokens each ($3/M in, $15/M
out): upper bound 65 x $0.0165 = about $1.07, expected about $0.6. No judge, no Anthropic key. Total for this task
under $3.
