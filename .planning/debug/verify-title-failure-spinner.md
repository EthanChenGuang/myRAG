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
- Short answer (no AI request): `generateTitle` returns `generateBasicTitle(messages)` at once, a final title; the store
  marks a chat pending only when an AI title was actually requested (`hasEnoughContentForTitle`).
- AI requested: the callback fires exactly once, with the AI title or `generateBasicTitle(messages)` on an HTTP error,
  a reply without a title or a network failure. Non-OK responses no longer parse as success.
- Race: a title that settles before `createChat` has added the chat (fast failure) is kept in `earlySettledTitles`
  and applied, in state and in the database, when the inserted chat is added.

## Found while proving it
The first version settled short answers through the callback synchronously, before the row was inserted; the update
matched no row and the chat was then added as pending (Playwright: spinner still turning). Fixed as above.

## Test
`tests/ui/title-settles.test.ts` (RED commit: 3 failed). Running app: signed-in run, desktop + phones.
