---
quick_id: 261201-g6x
slug: 05-2-1-review-fixes-cr-01-wr-01-07
status: complete
date: 2026-12-01
branch: quick/05.2.1-review-fixes
base: origin/main ed1a6d7d
---

# Quick 261201-g6x: Phase 5.2.1 review fixes (summary)

The source reports are on `verify/05.2.1` @ 18e4d6cd: REVIEW, SECURITY and VERIFICATION. Each item below got a failing test first, then the fix, then its own commit. Every Phase 5.2.1 switch is still off by default, and no env var was added.

## Fixed

| Item | Commit | Fix | Tests (new) |
|------|--------|-----|-------------|
| CR-01 (blocker) | 98345946 | The check compares a percent-written stated number with recomputed x 100 when the calculation has no percent units, and a correction is formatted in percent. Voice now replaces 25.0% with 33.3%, where it used to replace 33.3% with 0.3%. | `check.test.ts` +4, `check-step.test.ts` +2 |
| WR-01 | 0e496eeb | voice-calc resolves the token actor's access scope (as voice-rag does). Both the chunk read and the document read overlap `access_groups` when the filter has keys. A refused lookup answers 503 `knowledge_base_unavailable`. `off` and `admin_all` send nothing new. | `calc/voice-sources-access.test.ts` 2 |
| WR-02, WR-03 | 39bcdf00 | The calculate tool (chat, eval run, voice-calc execute) rejects `unsourced_operand` when an operand value is not written in its block or question, with or without `RAG_CALC_CHECK`. Calc blocks now carry their chunks' language (`relevantChunks`/`candidates`; `document_chunks.language` in voice-calc). An unknown block language is read in the answer language and then each enabled language. The fake edge allows `document_chunks.language`. | `calc/review-fixes-05.2.1.test.ts` 6, `voice-calc-route.test.ts` +1 |
| WR-04 | 274bc601 | `planPromptBudget` returns `exceeded` when reserved (untrimmable) history still overflows the window. | `prompt-budget.test.ts` +1 |
| WR-05 | d0c250b8 | The voice agent `RAGClient` maps 413 `prompt_budget_exceeded` (with a message of at most 500 characters) to `prompt_too_long`, and the pipeline speaks that registry message. Every other failure keeps the knowledge-base-unavailable line. | `voice-agent/test/rag_client.test.ts` +2 |
| WR-06 | 1e44f65c | On a refine-split turn that is answered from the truncate context, everything is narrowed to the first batch: `citationSession.restrictAliases`, `usedDocuments`, `retrievalResult.blocks` (which feeds premise and groundedness), calc evidence blocks, and the calc tool sources (read lazily). Image blocks and image documents are kept. | `context/refine-fallback-narrow.test.ts` 2 |
| WR-07 | 0f209706 | Calc review ids come from the blocks that the traces' chunk operands name (all blocks when none is named), capped at 50 each. `enqueueReviewItem` also caps both lists at 50. | `calc/review-fixes-05.2.1.test.ts` +2, `enqueue-item.test.ts` +1 |

## Deferred (owner decision, not code)

- **T-05.2.1-54 (blocking):** the 0950 live apply has no backup and no read-back. This needs plan 05.2.1-25 (live) or a recorded deferral. The owner also has to run the read-only `schema_migrations` query (OWNER-LIVE-RUNBOOK.md:45-55), confirm the train-36 push, and re-confirm the "no backup" decision.
- **T-05.2.1-55 (blocking):** the live record does not exist yet, and its mitigation is procedural. This needs plan 05.2.1-25 or a recorded deferral.
- **T-05.2.1-SC (blocking):** the owner has to sign AR-05.2.1-01 (no package installed by 5.2.1), or name a package to examine. The premise still holds by inspection: this fix installs no package either.
- Not in scope: IN-01 to IN-04 (info). SECURITY's non-blocking T-07, T-15 and T-39 are now addressed by the WR-06, WR-02 and WR-07 fixes, and UF-01 and UF-02 by WR-01 and CR-01. T-34 (WR-04) is fixed in code, and AR-05.2.1-02 needs re-reading by the owner. Re-run `/gsd-secure-phase 05.2.1` to update the register.

## Verification

- `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci --ignore-scripts`: ok (root and voice-agent).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: 0 errors. voice-agent `tsc --noEmit`: 0 errors.
- vitest, targeted: `tests/rag/calc`, `tests/rag/context`, `tests/rag/feedback-loop`: 1599 passed.
- vitest, behaviour suites: citations, chat, characterize chat and embed, embed route and answer rules, voice-rag route and two-tenant, voice-calc route, eval citations, generation, agents guide, `rag-e2e/defaults-equal-phase3` and `phase53`: 94 files, 1423 passed, 2 skipped (both skips predate this task).
- voice-agent `node --test`: 106 passed.
- `check-rag-boundary`, `check-zod-isolation` and `check-language-literals`: ok.
- New tests: 23 (21 vitest, 2 node:test).

## Deviation

The quick workflow was run inline, with no planner or executor subagents. The items were already specified in REVIEW.md, and each one shipped as an atomic test-first commit.
