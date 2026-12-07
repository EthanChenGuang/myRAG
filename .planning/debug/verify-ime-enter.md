# Debug: Enter during IME composition sends the message (verify-ime-enter)

status: resolved
found by: customer-site verification (verify/customer-site), code reading confirmed by the Playwright IME check

## Symptom
Typing Chinese (or any IME language) in the chat box and pressing Enter to pick a candidate sends the half-typed
message. The same Enter commits a chat rename, folder rename, workspace rename or new personal workspace name
mid-composition, and Escape during composition cancels the edit instead of the composition.

## Root cause
No keydown handler checked `KeyboardEvent.isComposing` (or Safari's keyCode 229 for the keydown that ends a
composition). `src/components/ui/chat-input.tsx` handleKeyDown called `formRef.current?.requestSubmit()` on every
Enter without Shift.

## Fix
`src/lib/ime-composition.ts` `isImeComposing(e)`; every Enter/Escape handler on a text field returns early while it is
true: chat composer, sidebar chat and folder rename, workspace name (settings tab and modal), new personal workspace,
URL scraper, and the embed widget script (`e.isComposing || e.keyCode === 229`).

## Test
`tests/ui/ime-enter.test.ts` (RED commit 2eea1216 failed 10 assertions; green after the fix).
