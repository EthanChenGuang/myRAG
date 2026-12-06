---
quick_id: 261206-emp
slug: entity-mismatch-paths
date: 2026-12-06
status: done (same switch, default off)
branch: fix/entity-mismatch-paths
base: c1a08ca4 (fix/entity-mismatch-refusal)
---

# Quick 261206-emp: entity-mismatch refusal on the Claude Citations path and voice-rag, no model call on a mismatch

Closes the two deferred gaps of 261206-emr and the cheap route-level skip. Same switch (`RAG_ENTITY_MISMATCH_REFUSAL`),
same rules (`src/lib/rag/generation/entity-mismatch.ts` unchanged), no new switch, no gate, threshold, metric, golden set or
default change. 0 USD: no live calls.

## Commits
- 517ad0c3 test RED: `tests/rag/citations/chat-claude-route.test.ts` (+4), `tests/rag/generation/chat-chain-route.test.ts`
  (+3, model stream counter), `tests/rag/voice-answer-rules.test.ts` (+1). 5 assertion failures (Anthropic request made,
  OpenRouter stream count 1 and 2, voice body carried `context`/results, Claude stream shape), no module error.
- 477d97da GREEN: `src/lib/rag/generation/entity-refusal-model.ts` (new), `citations/claude.ts` and `citations/session.ts`
  (optional `model` override), `src/lib/rag/index.ts` (export), `src/app/api/chat/route.ts`,
  `src/app/api/internal/voice-rag/route.ts`; the chat-chain test's switch set gained `RAG_CITATIONS` (answer records are
  written only with citations on; the RED assertion on the stream count is unchanged).
- this summary

## Behaviour (switch on; off is unchanged)
1. Direct Claude Citations path: before `startClaude` the route calls `answerTurn.decideEntityMismatch` with the same blocks
   and webSearch flag as the OpenRouter chain. A mismatch keeps the direct stream but gives it the turn's full answer chain
   (`answerTurn.transforms([], …)`: forced sentinel, output guard, notice collector) instead of the guard alone, and the local
   refusal model instead of the Anthropic model. Result: `notices.no_information`, `refusal: true`,
   `refusalOrigin: model_relevance`, rules `refusal_origin:model_relevance` and `entity_mismatch:<kind>`, citation strategy
   `claude-citations` with no citations, no fallback rule, no Anthropic or OpenRouter request.
2. `/api/internal/voice-rag` (voice is always strict, never webSearch): after retrieval, a mismatch between the query and the
   returned results' text returns exactly the strict empty-retrieval body `{ results: [], traceId }` (same headers). The
   retrieval log outcome is `refused_no_context`. No new wire field; the agent handles it as today's no-result answer.
3. Model skip (chat): on a mismatch the OpenRouter path sets `streamParams.model` to `entityRefusalModel(modelId)`, a local
   `LanguageModelV3` (provider `rag-entity-refusal`, zero usage) that streams the no-answer sentinel in one text block;
   the forced sentinel turns it into the registry refusal. Same `streamText`, transforms, hooks and UI message stream, so the
   stream shape is that of an answered one-block turn (test compares the chunk type sequences). The refine path
   (`RAG_CONTEXT_OVERFLOW=refine`) is untouched: there the model is still called and its text dropped, as before.
   Embed: not wired, because the embed route always runs in `balanced` mode and the check is strict-only, so it never fires
   there (the earlier summary's "chat and embed" is accurate only for the chain; embed never decides a mismatch).

Off (default): `decideEntityMismatch` returns null before reading anything, no chain change, no model swap, voice body
unchanged (defaults-equal phase53/54 pass; the switch-off tests in all three files compare against today's path).

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: clean
- vitest, 94 files (importers of citations/claude, citations/session, voice-rag, the chat route, sentinel, entity-mismatch,
  plus eval-route and embed answer-rules): 94 passed, 1161 tests passed, 6 skipped
- `node --import tsx --test tests/rag-e2e/defaults-equal-phase53.test.mts tests/rag-e2e/defaults-equal-phase54.test.mts`: 30/30
- check-rag-boundary, check-config, check-language-literals, check-settings-classification, `scripts/check-release-defaults.mjs`: 0
- `npm run test-rag -- --out eval/out/261206-emp`: gate PASS, absolute gate PASS; `--fixture-mode ingest`: gate PASS, absolute PASS
- Not run: full vitest, rag-db suite (no SQL touched), gen:schemas (no contract touched).

## Deviations
- Brief path `scripts/ci/check-release-defaults.mjs` does not exist; ran `scripts/check-release-defaults.mjs`.
- Test tweak inside the GREEN commit (`RAG_CITATIONS` added to one test's switch set), see Commits.

## Limits and deferred
- A skipped chat turn still records a generation span (zero tokens, provider `rag-entity-refusal`, the selected model id);
  cost and usage read 0 for it.
- Claude path with a mismatch: one text block instead of Claude's usual several; the event grammar is the same.
- Refine path still calls the model on a mismatch (non-default, edge case).
- Voice decides on the voice results' text only (no headings from the tagged context); recount on real retrieval before
  any default change, as 261206-emr already notes.
