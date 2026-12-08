---
status: fixed
trigger: "verify-prod signed-in run 2026-12-07 (myrag.laoxiang.app, release 05ab1f7c): Stop during a follow-up answer removes the partial answer at once; after reload the turn is missing or holds more than was shown"
created: 2026-12-07
updated: 2026-12-07
branch: fix/verify-prod-stop-followup
---

# Debug: Stop does not stop the request; the stopped answer is lost or replaced

## Symptom
Live site, desktop, gpt-4.1-mini, knowledge-base follow-up question, Stop 1.5 s after the first token:
- assistant messages 2 -> 1 within 400 ms of Stop (the partial vanished);
- reload before the stream would have ended: the follow-up question and its answer are gone (user messages 1 of 2);
- reload after: the chat holds a 1,680-character answer although 29 characters were on screen at Stop.
A first-turn Stop looked fine live only because the short answer had already finished.

## Reproduction
- Live: `prod-signed-in.cjs stop-followup-kept-after-reload` (stop snapshot pre {asst 2} post {asst 1}).
- Browser, local build of release code + slow SSE stub (`/api/chat` routed to a local server sending 80 deltas 100 ms apart):
  the request was never closed (server sent 80/80) and 9 s after Stop a second assistant message with the full answer appeared
  (asst 2 -> 3 for a follow-up, 1 -> 2 for a first turn).
- Unit: `tests/chat/stop-stream.test.ts`, RED on 05ab1f7c (module missing; handleStop neither aborted nor fell back to the streamed text).

## Root cause
`handleStop` (`src/app/page.tsx`) only called `resetStreamingState()`, which sets `abortControllerRef.current = null` without calling
`abort()`. The fetch and the reader loop kept running; at the end of the stream the loop's manual onFinish appended the full answer as
another message and saved it (debounced), so what history holds depends on when the user reloads. `handleStop` also built the stopped
message only from the `streaming` entry's `content`; when that entry had not been committed with text yet, it dropped the answer.

## Fix
- `src/lib/chat/stop-stream.ts` `messagesAfterStop(messages, streamedText, finalId)`: the in-flight answer becomes a final message
  with a new id, from the entry's content or the text streamed so far (`streamingContentRef`); nothing streamed: placeholders only.
- `handleStop`: sets `userStoppedRef`, calls `abortControllerRef.current?.abort()`, then saves the stopped turn as before.
- Reader loop: after a user stop it returns before `textCommits.flush()` and the manual onFinish (no second message, no late save);
  the read error of the abort is not logged as an error. `userStoppedRef` resets when a new request starts.

## Gates
tsc 0 errors (after next typegen); typecheck:new ok; check-rag-boundary ok; vitest tests/chat 131 passed.
Browser, local build of the fix + slow SSE stub: follow-up Stop desktop and Pixel 7 PASS (request closed at part 16-17 of 80,
partial kept, no later message); first-turn Stop desktop PASS (closed at 17/80).

## Main
origin/main has the same handleStop (no abort): same defect.

## Not covered
Persistence of the stopped turn against a real database was not re-run (no deploy); the save call is unchanged from the release.
