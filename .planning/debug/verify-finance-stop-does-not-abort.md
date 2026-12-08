---
status: investigating
trigger: "Stop generating does not stop: /api/chat is not aborted and the full answer renders after Stop (live verification of rag-fin.laoxiang.app, release finance-site-release 90de6d37)"
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

# Debug: Stop does not abort the chat request (verify-finance-stop-does-not-abort)

found by: live verification of https://rag-fin.laoxiang.app (deployed release = `finance-site-release` 90de6d376ef93b1206ee33a0bb9e8361e0b3c10d)

## Current Focus

hypothesis: handleStop clears abortControllerRef (resetStreamingState sets it to null) without calling abort(), so the page's own fetch('/api/chat') and its stream reader keep running; the read loop then finalizes the full answer after Stop.
test: read handleStop, resetStreamingState and the handleSubmit fetch / read loop / finalization in src/app/page.tsx
expecting: no abort() on the request controller anywhere on the Stop path
next_action: write RED test tests/ui/chat-stop-aborts.test.ts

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

## Resolution

root_cause: (pending RED)
fix: (pending)
verification: (pending)
files_changed: []
