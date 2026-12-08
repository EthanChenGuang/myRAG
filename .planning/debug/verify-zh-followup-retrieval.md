---
status: resolved
resolution: owner_decision (configuration, no code defect)
trigger: "verify findings: finance (RAG_PIPELINE=legacy) follow-ups and zh questions do not retrieve; legal zh question refused in Italian"
created: 2026-12-08
updated: 2026-12-08
base: origin/main d3c920bb6a0bb248720251ba139dfb1715f7c7d9
branch: fix/verify-zh-followup-retrieval
---

# verify-zh-followup-retrieval

## Symptoms (from the verify reports; ids, counts, pass/fail only)
- Finance (`verify/finance-signed-in`, release 90de6d37, legacy pipeline): "Follow-up uses history" F (desktop); "Answer language:
  Chinese" F: correct Chinese strict refusal, no retrieval over the en corpus. Owner item 2 of that report.
- Legal (`verify/legal-signed-in`, release 1bd26d6c, v2): "Answer language: zh question" F-finding: refused, refusal in Italian.
  Owner item 5. Follow-ups P on legal.
- `handoff/VERIFY-STATUS-2026-12-08.md` C: both listed as open.

## Evidence
- `src/app/api/chat/route.ts:2626-2649`: the retrieval query is the last user message. History reaches retrieval only as
  `queryLayerInputs` (`buildHistoryWindow`), which `runRetrieval` reads only on the v2 query layer.
- `src/lib/rag/pipeline.ts:1090-1113`: `RAG_PIPELINE=legacy` runs `runLegacyPipeline`, which has no condense or translate stage;
  the query layer is v2-only (AGENTS.md Phase 6; `tests/rag/query/parity-off.test.ts` "RAG_QUERY_LAYER=true under legacy equals
  legacy without it").
- `src/lib/rag/lang/answer-language.ts:34-43` (D-09): refusal language = confident question language among the enabled languages,
  then previous turn, UI language (if enabled), then primary. Legal runs `RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`
  (`.planning/research/legal/OWNER-STEPS.md:113`), so a zh question resolves to `it` by design.
- `config/rag/settings-classification.json`: `RAG_SUPPORTED_LANGUAGES` is ingestion-side (mechanism `reparse`); `RAG_PRIMARY_LANGUAGE`
  and `RAG_QUERY_LAYER` are query-side.

## Reproduction ($0, fixtures only)
`tests/rag/verify/zh-followup-config.test.ts` (3 tests, pass on main unchanged):
1. languages `it`/`it`, zh question, UI zh -> refusal turn `answerLanguage: 'it'` (legal finding reproduced).
2. languages `it,zh`/`it`, zh question -> `answerLanguage: 'zh'` (configuration resolves it).
3. `RAG_PIPELINE=legacy` + `RAG_QUERY_LAYER=true` with a two-turn history: the embedder only ever sees the last message, no
   `queryPlan`, no `condense` stage (finance finding reproduced).

## Eliminated
- Code defect in the strict refusal localization: the chain does what D-09 specifies; finance's zh refusal was correctly Chinese.
- Code defect in legacy follow-up handling: legacy never had history-aware retrieval; adding it would change the shipped legacy
  pipeline, which must stay byte-identical with the switches off.

## Resolution
root_cause: configuration. Finance serves `RAG_PIPELINE=legacy` (last message only, no translation). Legal lists only `it` as a
supported language, so D-09 falls back to the primary language for a zh question.
fix: none in code. The repro test is kept as a pin of the documented behaviour. Owner actions below; nothing changed in production.

### Owner decisions
1. Finance follow-ups and zh questions: move finance to `RAG_PIPELINE=v2` + `RAG_QUERY_LAYER=true` (condense on by default; translate
   on by default, fires when the query language's share of the tenant's documents is 20% or less). v2 requires
   `RAG_SUPPORTED_LANGUAGES`/`RAG_PRIMARY_LANGUAGE` set (e.g. `en,zh` / `en`), else `languages_not_configured`. Gate it through the
   release regression (`rag_eval.regression plan|run|decide`) before flipping. Until then follow-ups and zh-over-en questions refuse.
2. Legal zh: if Chinese users are expected, `npm run rag:languages -- baseline|plan|add zh` (needs a zh eval baseline; the change is
   ingestion-side `reparse`, shows the affected count and rebuilds nothing by itself). That alone makes refusals Chinese; zh
   questions also retrieving over the Italian corpus needs `RAG_QUERY_LAYER=true` with translate. If Chinese users are not expected,
   no action (the Italian refusal is the intended fallback). An alternative, amending D-09 so a confident non-enabled question
   language with registry texts gets its own refusal text, is a design change for the owner, not made here.

## Verification (gates, all on this branch)
- `npx tsc --noEmit -p tsconfig.json` 0; `npm run typecheck:new` 0.
- vitest `tests/rag/verify tests/rag/lang/answer-language.test.ts tests/rag/query/parity-off.test.ts tests/rag/generation`:
  38 files, 531 tests passed.
- `npm run test-rag` prechunked: gate PASS, absolute gate PASS; `--fixture-mode ingest`: gate PASS, absolute gate PASS.
- `check-rag-boundary`, `check-zod-isolation`, `check-language-literals`, `check-settings-classification`: exit 0.

files_changed: tests/rag/verify/zh-followup-config.test.ts, .planning/debug/verify-zh-followup-retrieval.md
