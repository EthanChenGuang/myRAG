---
quick_id: 261128-t49a
status: complete
date: 2026-11-28
---
# Quick 261128-t49a: merge train 49 conflict resolutions

- Train: merge train 49 (`train/49`, base main 8433fdfb).
- Files: `.planning/STATE.md`, `scripts/config-ui/index.html`, `.planning/phases/06.2-query-layer-additions/06.2-CONTEXT.md` (merge resolutions only).

## Resolutions
- `STATE.md` (quick/trace-scope, quick/phase4-switch-i18n, later merges): newest frontmatter timestamp kept; quick-table rows of both sides kept.
- `scripts/config-ui/index.html` (quick/phase4-switch-i18n): main's `RAG_RERANK_LOCAL_IDF` form-control (04.4-24, train 48) kept as is; the Reranker label takes the branch's `data-rag-i18n="RAG_RERANKER.label"`. Resolution authorized by the orchestrator. The IDF label and help already carry `RAG_RERANK_LOCAL_IDF.label` / `.help`, and the branch's table in `scripts/config-ui/rag-panels/retrieval-tuning-switches.js` already holds their en, zh and it strings, so no key or string was added.
- `06.2-CONTEXT.md` (exec/06.2-47): both blocks kept.

## Evidence
- `tests/ui/config-phase4-switches-i18n.test.ts`, `config-phase4-switches.test.ts`, `config-phase44-switches.test.ts`: 3 files, 44/44 pass after the resolution.
