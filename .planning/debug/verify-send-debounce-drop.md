# Debug: a quick follow-up message is silently lost (verify-send-debounce-drop)

status: resolved
found by: customer-site verification, Playwright check `chat-composer.cjs second-message-after-answer`

## Symptom
Send a question; when the answer comes back fast (cache hit, refusal, short reply) and the user sends the next
question within about 2 s of the first send, the send button is enabled, the click clears the box, and nothing is
sent. The typed message is gone. Repro: answer stubbed instantly, follow-up clicked 300 ms and 1000 ms after the
answer renders -> 1 request; at 2000 ms -> 2 requests.

## Root cause
`handleFormSubmit` in `src/components/ui/chat-input.tsx` dropped every submit within 2000 ms of the previous one
(`window._lastSubmitTime`), whatever its text. `handleButtonClick` clears the input in a `setTimeout` regardless, so
the dropped message was also erased.

## Fix
`isDuplicateSubmit` in `src/lib/chat-composer-state.ts`: inside the 2 s window only the same text is dropped (double
click / double Enter); a different message always goes through.

## Test
`tests/ui/chat-submit-debounce.test.ts` (RED commit failed 2 assertions on the old code shape); Playwright
`second-message-after-answer` against a build with the fix.
