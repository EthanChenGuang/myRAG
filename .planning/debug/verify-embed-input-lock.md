# Debug: embed message field locks while an answer streams (verify-embed-input-lock)

status: resolved
found by: customer-site verification, code reading of src/app/embed/window/page.tsx after the main-composer fix

## Symptom
On the embed window the message field is disabled from send until the answer finishes. The browser drops focus from
a disabled field, so on phones the keyboard closes after every question and the visitor has to tap the field again;
they cannot type the next question while the answer streams.

## Root cause
`<input disabled={isLoading}>`. The main composer removed the same lock (src/lib/chat-composer-state.ts
isComposerTextareaDisabled) for the same reason.

## Fix
Drop `disabled` from the field. `handleSubmit` already returns while `isLoading`, and the Send button stays disabled.

## Test
`tests/ui/embed-window-input-lock.test.ts` (RED commit: 1 failed).

## Merge note
fix/verify-embed-contrast edits the neighbouring lines of the same `<input>`; whoever lands second resolves by keeping
both (no `disabled`, plus name/aria-label/autoComplete/colours).
