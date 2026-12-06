# Debug: chat title spinner never stops (verify-title-failure-spinner)

status: resolved
found by: signed-in verification on a local Supabase stack (`signed-in.cjs title-failure-ends-spinner`)

## Symptom
The newest chat in the sidebar shows a spinner instead of a title for good when (a) the title service fails (HTTP
error, no title in the reply, network failure) or (b) the first answer is shorter than 50 characters. Measured: one
spinner still turning 6 s after /api/title answered 500; the row stays "New Chat" in the database.

## Root cause
`src/lib/chat-store.ts` marks a chat `titlePending` while its title is "New Chat" and clears it only when the title
callback fires. `generateTitle` (src/lib/title-generator.ts) fired the callback only on a successful AI title: it
skipped the AI call for short answers and swallowed failures without calling back.

## Fix
`generateTitle` settles exactly once: the AI title, or `generateBasicTitle(messages)` (built from the question) when no
AI title is coming. Non-OK responses no longer parse as success.

## Test
`tests/ui/title-settles.test.ts` (RED commit: 3 failed). Running app: signed-in run, desktop + phones.
