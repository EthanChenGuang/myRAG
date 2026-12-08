# Signed-in checks on a deployed site (prod-signed-in.cjs)

One owner-approved test account; only its own data. Paid chat questions go through a capped ledger. Evidence holds ids, counts,
timings and flags; never answer or document text, never the credentials.

## Run

```bash
export VERIFY_BASE_URL=https://<host> VERIFY_STATE_DIR=<dir outside the repo> VERIFY_OUT=<dir outside the repo>
export VERIFY_EMAIL=... VERIFY_PASSWORD=...          # from the environment only; never echoed
VERIFY_DEVICE=desktop node scripts/prod-signed-in.cjs sign-in            # saves the session cookies (chmod 600)
VERIFY_DEVICE=desktop node scripts/prod-signed-in.cjs <check> [<check> ...]
```

Order: `sign-in` per device first. Admin-only checks (documents) need Settings > Admin > "Activate Admin Access" once per session.
`sign-out-then-relogin-history` signs out globally (Supabase default): every other device's saved session dies; sign in again.
Run the knowledge-base checks only where the account's documents are private (multi-tenant personal workspace).

## Checks
- Auth: wrong-password-shows-error, sign-in, session-persists-reload, signed-out-protected-routes, sign-out-then-relogin-history.
- Composer (no paid call, /api/chat aborted): composer-keys-no-send, web-search-toggle-reaches-request, network-failure-recovers.
- Chat (paid): chat-send-stream-model, stop-partial-kept-after-reload, stop-followup-kept-after-reload, incognito-no-chat-saved,
  out-of-kb-question, chat-attachment-txt (VERIFY_ATTACHMENT, a tiny synthetic .txt).
- Knowledge base (paid, admin): doc-upload-ingest-ready (VERIFY_DOC), kb-answer-with-sources, kb-long-answer-table-stop,
  kb-answer-language, doc-delete-no-longer-answers.
- History: history-rows-reopen-search, chat-rename-delete, share-link-signed-out, shared-link-dead-after-chat-delete,
  folders-create-rename-move-delete.
- Settings: settings-language-theme-escape, workspace-and-access-view, pricing-pages-view, a11y-keyboard-focus-dialogs (desktop).
- Cleanup: cleanup-test-folders, cleanup-all-test-chats (the account must hold only this run's chats).

## Gotchas
- Strict mode refuses general questions while the knowledge base is empty: upload the synthetic document before answer checks.
- `home()` alone reopens the last chat; checks start with `newChat()`. Sessions reuse cookies only (localStorage holds the current chat).
- Phones: model pill and tools show once the composer has focus; Share, Theme and Ghost Mode live in the "Open toolbar" menu;
  the drawer can be restored open after a reload. Sidebar rows below the fold render lazily; titles repeat (use unique ones).
- Toasts close after 5 s (Radix default): read them early.
- Local repros for the chat defects: `slow-sse-server.mjs` + `stop-local.cjs` (Stop), `send-failure-local.cjs` (dropped request).
