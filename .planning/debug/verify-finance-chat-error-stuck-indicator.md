---
status: investigating
trigger: "A failed /api/chat (HTTP 500 with a JSON body) shows nothing: 25 s later the 'Searching the knowledge base…' row is still on screen and no error is shown (live verification of rag-fin.laoxiang.app, release finance-site-release 90de6d37)"
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

# Debug: failed chat request leaves the searching row and shows no error (verify-finance-chat-error-stuck-indicator)

found by: live verification of https://rag-fin.laoxiang.app (deployed release = `finance-site-release` 90de6d376ef93b1206ee33a0bb9e8361e0b3c10d)

## Current Focus

bug_class: Bohrbug (deterministic: every non-OK /api/chat response or network failure before the stream)
hypothesis: handleSubmit's catch removes the 'thinking' placeholder only for AbortError; any other failure (the `throw new Error(response.statusText)` on a non-OK response, a network failure) only logs and resets the streaming flag, so the placeholder, rendered as the searching row, stays and nothing tells the user.
test: read handleSubmit's catch and how the 'thinking' message renders
expecting: non-abort branch leaves messages untouched
next_action: write RED test tests/ui/chat-request-failure.test.ts

## Symptoms

expected: when /api/chat fails, the progress row disappears and a visible, localized error appears with a way to retry.
actual: /api/chat answering HTTP 500 with a JSON body (as a crashed or timed-out function would): 25 s later the UI still shows "Searching the knowledge base…" and no error; the composer is re-enabled.
errors: none on screen; console "Error in form submit: Error: Internal Server Error"
reproduction: stub /api/chat to answer 500 with a JSON body, send a question.
started: unknown; the code path is the same on origin/main.

## Eliminated

- hypothesis: useChat's onError (page.tsx ~816) is the handler that should clean up.
  evidence: page.tsx never sends through useChat (no sendMessage); every request is the page's own fetch('/api/chat') in handleSubmit, so useChat's onError never runs for it. The handler that runs is handleSubmit's catch.
  timestamp: 2026-12-07T00:00:00Z

## Evidence

- timestamp: 2026-12-07T00:00:00Z
  checked: handleSubmit (page.tsx ~1381-1559, ~1691-1709, catch ~2536)
  found: the user message and the `id: 'thinking'` placeholder are added before the fetch; `if (!response.ok) throw new Error(response.statusText)`; the catch filters the 'thinking'/'streaming' placeholders only in the `AbortError` branch; the else branch is `console.error('Error in form submit:', error)`, then resetStreamingState (composer re-enabled).
  implication: a 500 leaves the placeholder in messages with no other message.
- timestamp: 2026-12-07T00:00:00Z
  checked: rendering of the placeholder: displayMessages keeps in-flight ids ('thinking', 'streaming') even when blank (src/lib/chat/blank-message.ts), and the list renders `isThinking={message.id === 'thinking' ...}` as ThinkingIndicator ("Searching the knowledge base…", src/components/ui/thinking-indicator.tsx) regardless of the streaming flag.
  implication: the searching row stays on screen for as long as the placeholder stays in messages, i.e. for good.
- timestamp: 2026-12-07T00:00:00Z
  checked: existing error display patterns
  found: failures that reach the client are shown inline as an assistant message `⚠️ <text>`: the stream `error` event (page.tsx ~2271) and the empty reply (`⚠️ ${t('emptyReply')}`, localized in all 18 UI languages: "I could not produce an answer this time. Please try again or rephrase your question."). No retry button exists anywhere in the chat; the composer is the retry path.
  implication: reuse the inline `⚠️ ${t('emptyReply')}` notice; make retry one action by putting the failed question back into an empty composer.
- timestamp: 2026-12-07T00:00:00Z
  checked: `git diff origin/finance-site-release origin/main -- src/app/page.tsx src/lib/chat`
  found: no difference.
  implication: origin/main has the same defect.

## Resolution

root_cause: (pending RED)
fix: (pending)
verification: (pending)
files_changed: []
