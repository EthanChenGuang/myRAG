---
status: resolved
trigger: "rag-med preview (claude/kind-turing-93ajay = main + #182), 2026-12-04: Q1 of a chat showed citation chips; Q4 in the same chat answered from the knowledge base with no chips (request 2m2n6-1796375959055, 09:19:19Z)"
found_by: owner on iPhone; Vercel runtime logs read 2026-12-04 09:24Z (Hobby retention 1 h)
base: main fdad302c (PR #182 citation-glue read, not merged: UI-only line glue, unrelated)
branch: fix/rag-med-citations-latency
classification: prompt placement; the model followed a marker-free history pattern
fix_applied: true
---

# Debug: no citation chips on a later knowledge-base turn

## Symptom
Strict mode, pipeline v2, `anthropic/claude-sonnet-4.5` via OpenRouter, reasoning off, Italian.
- Q1 (first turn, 10 messages = 9 system + 1 user): chips 1, 3, 4, 5 and a "Fonte:" line.
- Q4 (4th question, 18 messages = 9 system + 9 history/question): answered from the context (trace ok, 8 chunks in 2 groups, 12 767 characters), no chips.

## Which path rendered Q1's chips
**chunk-alias** (`RAG_CITATIONS=true` on rag-med). Evidence, Q1 log (request q7p54-1796375400251): the model text carries `[S1]`, `[S7]`, `[S3][S8]` markers;
the context is labelled `[S1] <doc>, p.N`; the client sent `capabilities: { citations: true }`; two `/api/rag/answers` reads followed.
Not claude-citations (that path has no `[S<n>]` text), not the legacy `**Source:**` line (it renders as text, not chips; Q1 also printed it,
because system message 5 `system-docref-instruction` asks for it).

## Why Q4 got none
Q4's log shows the same labelled context (`[S1] 023475_RCP.pdf, p.27`), the same capabilities and the same strategy inputs, so the session was
`chunk-alias` again; the parser simply received no marker (no `[Citations]` line, because a marker-free answer logged nothing).
What the model saw:
1. The `[S<number>]` instruction appended at the end of system message 1 (`decorateSystemPrompt`).
2. Eight more system messages after it, one of which (`system-docref-instruction`) prescribes a different citation format, `**Source:** [Document Name]`.
3. History: Q1's answer with its markers stripped (`stripHistory`, by design: aliases belong to the request that made them) and three
   "Informazione non disponibile" refusals. Every assistant turn in view is marker-free.
4. The question, with nothing near it about markers.
The model continued the pattern of its own visible answers. Candidates ruled out:
- switch read per request: `readGenerationConfig()` per request, same env, same capabilities; the labels prove the labeler ran;
- marker parsing on headings or lists: new test `keeps and verifies markers written in headings and list items on that later turn` passes on the old code;
- 18 messages / 9 system messages: contributes (instruction buried, conflicting docref format), but the deciding difference to Q1 is the history.

## Fix (commits on fix/rag-med-citations-latency)
- `CitationSession.remindQuestion()` (`src/lib/rag/generation/citations/session.ts`): on a chunk-alias (or claude-citations fallback) turn the
  same localized instruction (`citationInstructionFor`, registry or legacy text, per-sentence variant) is prefixed to the final user message;
  the question stays last (`assertQuestionLast` still holds), string and multipart content both handled. No-op with the switch off, without the
  capability, in bypass, or when the last message is not a user message. Used for the first build and the prompt-budget rebuild.
- A finished chunk-alias answer without a valid marker logs `[Citations] Answer finished without a valid marker:` with counts only.
- Strict refusal, `{{context}}`, the system prompt text and the switch-off prompt are unchanged.

## Tests
- RED `4cee052d` `tests/rag/citations/later-turn-citations.test.ts`: a 7-message chat (one cited answer, two refusals, then the question) must carry
  the instruction after the history, in the question turn, with the question last. Failed on the assertion (`expected 'What is the refund window…' to contain '[S<number>]'`).
- GREEN `377c2047`: same file passes; `tests/rag/citations/session.test.ts` new case for `remindQuestion` (string, multipart, no-op cases).

## Limits and Deferred
- Not verified live (a live call is an operator action). Owner check: ask the same four questions in one chat; Q4 should show chips, and a
  marker-free answer now shows up as a `[Citations] Answer finished without a valid marker` log line.
- The reminder makes markers far more likely but cannot force them. A guaranteed citation needs a post-hoc attribution of answer sentences to
  blocks (owner decision: it would add chips the model did not write). Expected gain: chips on 100 % of answered turns instead of "almost all".
- `system-docref-instruction` still asks for `**Source:** [Document Name]` on chunk-alias turns. Making it consistent (or dropping it when a
  marker strategy is active) changes the visible answer format (the "Fonte:" line): owner decision.
- The prompt-budget planner (RAG_PROMPT_BUDGET, off) does not count the ~50-token reminder; its margins cover it.
