---
quick_id: 261128-qka
mode: quick
files_modified:
  - scripts/config-ui/index.html
  - scripts/config-ui/rag-panels/retrieval-tuning-switches.js
  - tests/ui/config-phase4-switches.test.ts
  - tests/ui/config-phase4-switches-i18n.test.ts
---

# Quick 261128-qka: zh and it for the Phase 4 retrieval switch box

Base: main at 1e18d2a6. The Phase 4 retrieval switch box in the Config UI had no zh/it mechanism.

## Task 1: key the box and localize it with the existing mechanism
- files: scripts/config-ui/index.html, scripts/config-ui/rag-panels/retrieval-tuning-switches.js
- action: give the box `id="rag-phase4-switches"`, add `data-rag-i18n` to every label and help text, add an en/zh/it table to the
  module that already localizes `#rag-tuning-switches` (no new component), and include the RAG_RERANK_LOCAL_IDF keys of 04.4-24.
- verify: `npx vitest run tests/ui`, `node scripts/ci/check-language-literals.mjs`

## Task 2: guard test
- files: tests/ui/config-phase4-switches-i18n.test.ts, tests/ui/config-phase4-switches.test.ts
- action: every key has en, zh, it; en equals the markup; code tokens and brand names survive; rendering in zh/it.
- verify: `npx vitest run tests/ui`; `npx tsc --noEmit -p tsconfig.json`; `npm run typecheck:new`
