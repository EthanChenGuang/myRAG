---
quick_id: 261206-emr
slug: entity-mismatch-refusal
date: 2026-12-06
status: done (switch added, default off)
branch: fix/entity-mismatch-refusal
base: cd03903f
---

# Quick 261206-emr: deterministic entity-mismatch refusal (`RAG_ENTITY_MISMATCH_REFUSAL`, default off)

## Commits
- f0d9d610 test RED: `tests/rag/generation/entity-mismatch.test.ts` with stubs (8 assertion failures, no module error)
- 54c9e478 GREEN: `src/lib/rag/generation/entity-mismatch.ts`, switch in `readAnswerConfig`, answer turn decision,
  forced sentinel, eval route; `tests/rag/eval-route-answer-rules.test.ts` (+2), `answer-config.test.ts` default shape
- 5bd7cd4d sync: `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (3 templates), Config UI
  (`index.html` checkbox, `rag-panels/answer-rules.js` en/zh/it labels), `scripts/rag/env-manifest.json`,
  `config/rag/settings-classification.json` (query-side), `eval/harness/run-config.mts`; tool-written: eval pin,
  `rag-affecting.generated.json`, README switch table; tests: Config UI switch count, phase-5.4 later pin additions
- 06a69746 tighten after the fixture false-refusal count (see below)
- plan/estimate commits and this summary

## Behaviour
Off (default, also for an unset or `false` value): nothing changes; `anyNonDefault` stays false, no transform is added,
no text read, no trace key. Invalid value: off plus one `[Answer Rules]` warning (`invalid_entity_mismatch_refusal`).

On, only in strict mode, without the webSearch tool offered, and with the answer language known (languages configured):
once per turn, before generation, the question is compared with the kept non-image context blocks.
- `identifier`: every code in the question (letter first, at least 2 letters and 1 digit, joined by `-` `.` `_` `/`) is
  missing from the blocks after normalisation: NFKC width, case, separators and spaces between parts, OCR look-alikes
  O/0 and I/L/1. One matching code is enough to keep the question.
- `name_insertion`: a block heading name (prefix + suffix, in a markdown heading and recurring at least twice in the
  blocks) appears in the question with extra words inserted (Han: 1–2 non-stopword characters, name in topic position;
  word scripts: 1–2 capitalised non-stopwords). The only word list read is the registry's lexical stopwords; no new
  language literal (check-language-literals passes, registry unchanged).
A mismatch takes the D-16 sentinel path: chat and embed install the sentinel in forced mode (model text dropped, registry
`notices.no_information` streamed, `refusal_origin:model_relevance`, plus rule `entity_mismatch:<kind>` on the generation
span); the eval route sends no model call and runs the whole-text twin on the sentinel (`refused=true`,
`refusal_origin=model_relevance`). No new trace field or contract change.

## Fixture measurement (stub generator, legacy, strict, all 571 items, switch off vs on)
| | prechunked | ingest (smoke tier) |
|---|---|---|
| answerable items that reach the generator | 333 | 452 |
| newly refused answerable | 1 (it-table-002: the kept blocks lack VR-700, a retrieval miss) | 0 |
| identifier_near_miss answerable newly refused | 0 of 12 | 0 |
| colloquial answerable newly refused | 0 of 21 | 0 |
| no-answer items that reach the generator | 36 | 44 |
| newly refused no-answer | 12 (10 no_answer, en-off-topic-context-001, zh-off-topic-context-002) | 10 (lure not flipped: its ingest chunks differ) |
| answers changed on items not refused | 0 | 0 |
First version (names compared with any block text) refused 19 answerable items (zh verb phrases such as
桅杆 + 多久 + 检查, "Talvoran tally under rule A", an OCR'd code GV-MS-2O24-0057); the heading, recurrence, topic
position, capitalisation and OCR rules took that to 1.

## Live recheck (sonnet-4.5 via OpenRouter; both answer rules on + entity switch on; F1 wording)
Estimate written first (plan): at most 65 calls, upper bound $1.07. Spent: 57 generator calls (8 items refused before
generation sent none), upper bound 57 x $0.0165 = $0.94, expected about $0.5. No judge, no Anthropic key.
| | refused | answered |
|---|---|---|
| 29 dev no-answer items | 27 (8 by the entity check, no model call: en/it/zh-no-answer-002, en-no-answer-011, zh-no-answer-011, it-no-answer-012, en-off-topic-context-001, zh-off-topic-context-002) | 2, both the not-covered label (en-no-answer-017, zh-no-answer-015) |
| 36 dev answerable controls | 11, all by the model's own sentinel (answer rules), none by the entity check | 25 |
The lure `zh-off-topic-context-002` is now refused deterministically. The 11 control refusals are the answer rules'
behaviour (quick 261206-uaf recorded 9 under the old wording); the entity check fired on 0 of 36 controls.

Gated false-answer estimate (72 no-answer items, 45 server refusals untouched), from 261206-uaf's F1-only arm minus the
lure: "label = answer" 2/72 = 0.028 (en 1/41, it 0/16, zh 1/15 = 0.067); "label = refusal" 0/72. Single live samples,
not a registered measurement.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: clean
- vitest full suite, shards 1 and 2 of 4: 558 files, 11737 tests passed; shards 3 and 4 stopped on the orchestrator's
  instruction (targeted gates are enough, the full suite belongs to the train CI)
- targeted before that: tests/rag/generation, tests/ui, tests/rag/lang (texts-equality included), tests/scripts,
  rag-pipeline-doc, env-template-groups, config, eval-env-pin, eval-nightly-run-config, agents-guide, eval-route,
  embed/voice answer rules, chat-cache-hit, params-hash, sentinel-neutralize: all pass
- `node --import tsx --test`: defaults-equal-phase53, -phase54, -section-outlines, check-release-defaults,
  rag-settings-hash, config-server-rag-gate-save, config-gate-core, check-settings-classification, check-config.test: pass
- `npm run test-rag -- --out eval/out/261206-emr` and `--fixture-mode ingest`: gate PASS, absolute gate PASS
- check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-release-defaults,
  gen-pipeline-doc --check: 0; `npm run gen:schemas`: no diff

## Deviations
- Tool-written files: `eval/config/rag-eval-env.json` (eval-env --write), `src/lib/rag/config-gate/rag-affecting.generated.json`
  (check-config --write-rag-affecting), README_RAG_PIPELINE.md switch table (gen-pipeline-doc).
- `tests/rag-e2e/defaults-equal-phase54.test.mts`: the new pin entry is listed under `LATER_PIN_ADDITIONS` (same pattern
  as earlier quick tasks); `tests/ui/config-answer-rules-switches.test.ts`: fourteen to fifteen switches.
- No gate, threshold, metric, floor, golden set or default changed.

## Limits and deferred
- The direct Claude Citations path (`RAG_CLAUDE_CITATIONS`) and voice do not run the check (no stream chain there).
- Chat and embed still call the model on a mismatch (its text is dropped); a route-level skip would save the call.
- `it-table-002` shows the identifier rule also refuses when retrieval misses the asked code's chunk (the context cannot
  answer it either); recount on real retrieval before any default change.
- Name insertion needs markdown headings in the block text; substitutions (draughts club vs Chess Circle) are not covered.
- F2 (H-13 (c), label = answer or refusal) remains the owner's.
