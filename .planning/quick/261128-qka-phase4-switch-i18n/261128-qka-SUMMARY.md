---
quick_id: 261128-qka
status: complete
base: 1e18d2a6
commit: 9f21003e
files_modified:
  - scripts/config-ui/index.html
  - scripts/config-ui/rag-panels/retrieval-tuning-switches.js
  - tests/ui/config-phase4-switches.test.ts
  - tests/ui/config-phase4-switches-i18n.test.ts
---

# Quick 261128-qka: zh and it for the Phase 4 retrieval switch box

## What changed
- `scripts/config-ui/index.html`: the box is now `#rag-phase4-switches`; all 40 visible labels and help texts carry a
  `data-rag-i18n` key (the heading, every label, every help and both "needs" notes). The Voyage example `zh=rerank-2.5` is now a
  `<code translate="no">` like the other code tokens in the box. No other markup change.
- `scripts/config-ui/rag-panels/retrieval-tuning-switches.js`: reuses the mechanism that already localizes `#rag-tuning-switches`
  (same detection, `retrievalTuningLocalize`, `retrievalTuningFill`); new table `RETRIEVAL_TUNING_PHASE4_LABELS` (en, zh, it).
  `en` repeats the markup and is not applied. `retrievalTuningFill` gained one token, `[[name]]`, for a `translate="no"` brand
  span, so "Cohere" stays protected in zh and it.
- Tests: new `tests/ui/config-phase4-switches-i18n.test.ts`; two regexes in `config-phase4-switches.test.ts` now allow the new
  attribute and span.

## Keys for 04.4-24 (RAG_RERANK_LOCAL_IDF)
Already in the table for en, zh and it: `RAG_RERANK_LOCAL_IDF.label`, `RAG_RERANK_LOCAL_IDF.help` (help covers `local_bm25`,
`classic`, `lucene`, `RAG_PIPELINE=v2`). They are the keys exec/04.4-24 (449dd6a2) already puts on its select and help, so the
train builder only merges; nothing to add. Before the merge they match no node and do nothing. Checked: with 04.4-24's index.html
hunk applied on top, the guard passes, including "en equals the markup" for both IDF keys. Merge note: the 04.4-24 hunk applies
with fuzz (this branch adds attributes near it); the IDF block sits between RAG_RERANK_LOCAL_STATS and RAG_RERANKER.

## Verification
- `npx vitest run tests/ui`: 118 files, 2506 tests passed (main alone: green, same count minus the new file).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no errors.
- `node scripts/ci/check-language-literals.mjs`: ok. ESLint on the touched JS/TS: no findings.
- `npm ci --ignore-scripts`: ran.

## Limits
- Attribute text is not localized (placeholders, the Cohere key button `aria-label`): the mechanism sets text content only, as in
  the other panels.
- Locale detection is the existing `navigator.language` rule of the module, unchanged.

## Design skills
| Skill | Outcome |
| --- | --- |
| frontend-design | Not applicable: no new interface or visual direction; copy and i18n keys on an existing box. |
| Impeccable | Critique of the copy: zh/it terms follow the retrieval tuning box (关键词检索, 重复内容分组, ricerca per parole chiave, gruppi di duplicati); code tokens kept verbatim; no layout change. |
| web-design-guidelines | pass — all findings resolved: brand name lost `translate="no"` in zh/it (fixed with `[[name]]`); code tokens keep `translate="no"`; curly apostrophes; heading keeps `text-balance`; labels stay tied to controls. |
