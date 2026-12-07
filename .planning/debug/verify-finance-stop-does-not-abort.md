---
status: awaiting_human_verify
trigger: "Stop generating does not stop: /api/chat is not aborted and the full answer renders after Stop (live verification of rag-fin.laoxiang.app, release finance-site-release 90de6d37)"
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

# Debug: Stop does not abort the chat request (verify-finance-stop-does-not-abort)

found by: live verification of https://rag-fin.laoxiang.app (deployed release = `finance-site-release` 90de6d376ef93b1206ee33a0bb9e8361e0b3c10d)

## Current Focus

bug_class: Bohrbug (deterministic: every Stop leaves the request running)
hypothesis: CONFIRMED - handleStop clears abortControllerRef (resetStreamingState sets it to null) without calling abort(), so the page's own fetch('/api/chat') and its stream reader keep running; the read loop then finalizes the full answer after Stop.
next_action: owner verifies Stop on a preview deployment of this branch (not deployed by the agent).

reasoning_checkpoint:
  hypothesis: "Stop leaves /api/chat running because handleStop nulls the controller instead of aborting it, and the read loop finalizes whatever the stream delivers regardless of Stop."
  confirming_evidence:
    - "resetStreamingState: `abortControllerRef.current = null` with no abort(); handleStop calls nothing else on the controller (page.tsx ~585, ~978)."
    - "The read loop ends only on done/[DONE]/read error and then always appends a final message from streamingContentRef (page.tsx ~2321-2510); the observed post-Stop answer is that final message."
    - "RED: tests/ui/chat-stop-aborts.test.ts 6/6 fail; handleStop has no abort call."
  falsification_test: "With abortChatRequest called first in handleStop, a real HTTP stream must reject the next read with AbortError and the server must see the connection close; if the read still resolves with the rest of the answer, the hypothesis is wrong."
  fix_rationale: "Aborting the controller cancels the fetch (searching phase) or errors the body stream (answering phase); the read loop then throws into the existing AbortError branch instead of finalizing, so neither the full answer nor a duplicate partial is appended. handleStop keeps settling the partial text as today."
  blind_spots: "No browser run here (no prod access, no Playwright run against a dev server in this pass); the behavioral test uses Node's fetch (undici), whose abort semantics follow the same Fetch spec as browsers."
  candidate_causes:
    - "code: handleStop/resetStreamingState never abort the request controller (confirmed)"
    - "code: read loop finalizes after Stop (confirmed, second contributing condition once the abort exists)"
    - "config/environment: a proxy or Vercel buffering the stream so abort arrives late (eliminated: the request is never aborted at all in the client code)"
  and_gate: "yes - two conditions: no abort on Stop, and a read loop that finalizes regardless of Stop. Aborting alone would still append a second copy of the partial text via the loop's catch->break->finalization; both are fixed."

## Symptoms

expected: Stop aborts the in-flight /api/chat request, the pending answer never renders, the composer is usable, partial text already streamed is kept.
actual: pressing "Stop generating" 1.6 s into a real request did not abort /api/chat, and the full answer (2,859 chars) rendered afterwards; same with a delayed stubbed response.
errors: none
reproduction: send a question, press Stop while "Searching the knowledge base…" or while the answer streams.
started: unknown; the code path is the same on origin/main.

## Eliminated

- hypothesis: the AI SDK `stop()` returned by useChat (destructured as `stopStream`) is the missing call.
  evidence: page.tsx never calls sendMessage; every chat request is the page's own `fetch('/api/chat', { signal: abortControllerRef.current.signal })` in handleSubmit. useChat's status stays `ready`, so its `stop()` (and its `onError`, `onResponse`, `onFinish` options) never act on the request. Calling `stopStream()` would be a no-op.
  timestamp: 2026-12-07T00:00:00Z

## Evidence

- timestamp: 2026-12-07T00:00:00Z
  checked: src/app/page.tsx resetStreamingState (line ~585) and handleStop (line ~978)
  found: resetStreamingState does `abortControllerRef.current = null` with no `.abort()`; handleStop only calls resetStreamingState and settles the messages. No code on the Stop path aborts the controller.
  implication: the fetch and its body reader keep running after Stop.
- timestamp: 2026-12-07T00:00:00Z
  checked: handleSubmit fetch (line ~1691) and read loop (line ~2321) and the manual finalization after it
  found: the loop reads until `done`/`[DONE]`, then filters the thinking/streaming placeholders and appends a final message built from `streamingContentRef.current` (the whole answer). It never looks at whether the user stopped.
  implication: after Stop the full answer is appended when the stream ends (the observed 2,859 chars). If only the controller were aborted, the read would reject, the loop's catch would `break`, and the same finalization would append a second copy of the partial text that handleStop already kept.
- timestamp: 2026-12-07T00:00:00Z
  checked: the Stop button gating: ChatInput `isLoading={isChatLoading || isStreaming}`; useChat (ai v6) returns no `isLoading`, so the button follows `isStreaming`, which handleSubmit sets true before the fetch.
  found: handleStop's `if (!isStreaming) return` does not fire in the normal flow, but it reads React state rather than whether a request is in flight.
  implication: gate Stop on the in-flight request (controller) as well as the flag.
- timestamp: 2026-12-07T00:00:00Z
  checked: `git diff origin/finance-site-release origin/main -- src/app/page.tsx src/lib/chat`
  found: no difference.
  implication: origin/main has the same defect.

- timestamp: 2026-12-07T00:00:00Z
  checked: RED run of tests/ui/chat-stop-aborts.test.ts on the release tip (commit fa79dc54)
  found: 6/6 fail; "AssertionError: handleStop must abort the in-flight /api/chat request: expected -1 to be greater than -1"
  implication: the Stop path has no abort, as hypothesised.

## Resolution

root_cause: handleStop (src/app/page.tsx) called resetStreamingState, which only sets abortControllerRef.current to null, and never aborted the controller whose signal the page's own fetch('/api/chat') uses; the request and its stream reader kept running, and the read loop then appended the full answer after Stop. Contributing: the read loop finalized whatever the stream delivered with no check for Stop, so an abort alone would have appended a second copy of the partial text. useChat's stop() is not involved: the page never sends through useChat.
fix: |
  - src/lib/chat/chat-request-stop.ts: abortChatRequest(ref) aborts the in-flight controller and clears the ref.
  - handleStop calls it first, before any early return and before resetStreamingState; the early return now needs both no request in flight and not streaming.
  - handleSubmit keeps its own requestController (fetch signal); the read loop stops when it is aborted, drops pending text commits and rethrows into the existing AbortError branch instead of finalizing; the outer catch treats any failure of a stopped request as a stop. handleStop still keeps the partial text already shown, as before.
verification: |
  - RED -> GREEN: tests/ui/chat-stop-aborts.test.ts 6/6 (real local HTTP stream: the read rejects with AbortError and the server sees the connection close; abort while searching rejects the fetch; page wiring). 10/10 repeated runs green.
  - Mutation guardrail: replacing the abort with a ref read, flushing instead of cancelling commits, and a no-op abortChatRequest each fail the test (3/3 killed).
  - Regression: all 12 test files that read page.tsx (451 tests) and tests/chat + tests/rag/chat pass.
  - Gates: npm ci --ignore-scripts ok; npx next typegen && npx tsc --noEmit -p tsconfig.json 0 errors; npm run typecheck:new ok; eslint on the new files clean, page.tsx 230 problems before and after (all pre-existing); check-rag-boundary ok; check-zod-isolation ok.
  - Not run: a browser run of the page (no deployment, no prod access); owner check on a preview.
oracle_type: specified (the brief's expected behaviour: Stop aborts the request and the answer never renders)
files_changed: [src/lib/chat/chat-request-stop.ts, src/app/page.tsx, tests/ui/chat-stop-aborts.test.ts]

## origin/main
`git diff origin/finance-site-release origin/main -- src/app/page.tsx src/lib/chat` is empty: origin/main (789f50a2) has the same defect; this fix applies to it unchanged.

## Out of scope, noted
handleNewChat and the 90 s global timeout also reset the streaming flag without aborting the request, so a running answer can still land after them; not part of this report.
