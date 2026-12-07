---
status: awaiting_human_verify
trigger: "A failed /api/chat (HTTP 500 with a JSON body) shows nothing: 25 s later the 'Searching the knowledge base…' row is still on screen and no error is shown (live verification of rag-fin.laoxiang.app, release finance-site-release 90de6d37)"
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

# Debug: failed chat request leaves the searching row and shows no error (verify-finance-chat-error-stuck-indicator)

found by: live verification of https://rag-fin.laoxiang.app (deployed release = `finance-site-release` 90de6d376ef93b1206ee33a0bb9e8361e0b3c10d)

## Current Focus

bug_class: Bohrbug (deterministic: every non-OK /api/chat response or network failure before the stream)
hypothesis: CONFIRMED - handleSubmit's catch removes the 'thinking' placeholder only for AbortError; any other failure (the `throw new Error(response.statusText)` on a non-OK response, a network failure) only logs and resets the streaming flag, so the placeholder, rendered as the searching row, stays and nothing tells the user.
next_action: owner verifies a failed /api/chat on a preview deployment of this branch (not deployed by the agent).

reasoning_checkpoint:
  hypothesis: "A failed /api/chat leaves the searching row because only the AbortError branch of handleSubmit's catch removes the 'thinking' placeholder, and nothing in the other branch adds a message."
  confirming_evidence:
    - "page.tsx catch: `if (error.name === 'AbortError') { setMessages(filter thinking/streaming) } else { console.error(...) }`, then resetStreamingState; a non-OK response throws `new Error(response.statusText)` into the else branch."
    - "The 'thinking' message renders ThinkingIndicator ('Searching the knowledge base…') from its id alone, independent of the streaming flag, and blank in-flight ids are never filtered from the list."
    - "RED: tests/ui/chat-request-failure.test.ts 7 fail; the else branch has no message update."
  falsification_test: "If the placeholder were removed elsewhere on failure (e.g. useChat onError, the 90 s timeout), the row would not persist 25 s; neither touches messages (onError never runs; the timeout only resets flags)."
  fix_rationale: "Settling the placeholders in the failure branch removes the row at its source and puts the app's existing localized inline notice (⚠️ emptyReply) in its place; restoring the question into an empty composer makes retry one action without new UI."
  blind_spots: "No browser run (no deployment here); a failure thrown after a successful finalization would also restore the question into an empty composer - no such throw exists on that path today (listeners' exceptions do not propagate from dispatchEvent)."
  candidate_causes:
    - "code: non-abort catch branch never settles the placeholder (confirmed)"
    - "config/environment: Vercel function timeout or crash returning 500 (the trigger, not the defect: any non-OK or network failure hits the same branch)"
  and_gate: "no - the server failure is the trigger; the client defect alone decides that nothing is shown."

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

- timestamp: 2026-12-07T00:00:00Z
  checked: RED run of tests/ui/chat-request-failure.test.ts on the release tip (commit 6f4ba803)
  found: 7 fail, 1 pass (translation coverage guard); "AssertionError: a failed request must settle the placeholder with the localized notice"
  implication: the failure branch has no message update, as hypothesised.

## Resolution

root_cause: handleSubmit's catch (src/app/page.tsx) removed the 'thinking'/'streaming' placeholders only for AbortError. A non-OK /api/chat response (thrown as `new Error(response.statusText)`) or a network failure went to the else branch, which only logged and reset the streaming flag, so the 'thinking' placeholder kept rendering "Searching the knowledge base…" and no error was shown. useChat's onError is not involved: the page never sends through useChat.
fix: |
  - src/lib/chat/request-failure.ts: settleFailedChatRequest(messages, notice, makeId) removes the placeholders, keeps text that already streamed, and appends one assistant message `⚠️ <notice>` (the app's existing inline error pattern); composerAfterFailure(current, failed) puts the failed question back into an empty composer.
  - The non-abort branch of handleSubmit's catch calls both with t('emptyReply') (localized in all 18 UI languages: "I could not produce an answer this time. Please try again or rephrase your question."); retry = send again, the question is already in the composer. No new translation key, no new UI component. The notice is not saved on its own; it is saved with the chat on the next successful turn, like the empty-reply notice.
verification: |
  - RED -> GREEN: tests/ui/chat-request-failure.test.ts 8/8 (placeholder replaced by the notice; partial text kept; blank placeholder dropped; no-op without a placeholder; composer restore; notice present in every UI language; page wiring).
  - Mutation guardrail: keeping the thinking row, dropping the notice, keeping a blank streaming bubble, and removing the page call each fail the test (4/4 killed).
  - Regression: all 12 test files that read page.tsx plus tests/chat, tests/rag/chat and chat-searching-status (40 files, 710 tests) pass.
  - Gates: npm ci --ignore-scripts ok; npx next typegen && npx tsc --noEmit -p tsconfig.json 0 errors; npm run typecheck:new ok; eslint on the new files clean, page.tsx 230 problems before and after (all pre-existing); check-rag-boundary ok; check-zod-isolation ok.
  - Not run: a browser run of the page (no deployment, no prod access); owner check on a preview.
oracle_type: specified (the brief's expected behaviour: progress row gone, visible localized error, a way to retry)
files_changed: [src/lib/chat/request-failure.ts, src/app/page.tsx, tests/ui/chat-request-failure.test.ts]

## origin/main
`git diff origin/finance-site-release origin/main -- src/app/page.tsx src/lib/chat` is empty: origin/main (789f50a2) has the same defect; this fix applies to it unchanged.

## Merge note
Independent of fix/verify-finance-stop-does-not-abort (both touch handleSubmit's catch: that branch changes the AbortError condition, this one the else branch; imports placed apart). A trial merge of the two branches is clean.
