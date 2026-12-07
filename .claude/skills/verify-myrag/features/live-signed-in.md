# Live signed-in checks (deployed site, one test account)

`scripts/live-signed-in.cjs` drives a deployed site signed in as one test account. First used on rag-fin (2026-12-07).

## Before any sign-in

- `scripts/supabase-proxy-check.sh <ref>` must print OK (see `signed-in-data.md` gotchas).
- `VERIFY_EMAIL` / `VERIFY_PASSWORD` come from the environment only; the suite redacts the email from every note
  (the account button's accessible name is the email) and types the password from the env var.
- `VERIFY_LEDGER` and `VERIFY_STATE_DIR` must point outside the repository (scratchpad): the ledger counts paid
  questions and lists every created object; the state dir holds storage state (cookies) per device. Never commit either.

```bash
export VERIFY_BASE_URL=https://<site> VERIFY_LEDGER=<scratch>/ledger.json VERIFY_STATE_DIR=<scratch>/state VERIFY_PAID_MAX=25
VERIFY_OUT=<scratch>/out VERIFY_DEVICE=desktop node live-signed-in.cjs                # all checks except cleanup
VERIFY_DEVICE=pixel7 VERIFY_PAID_MODEL="GPT-4.1 Mini" node live-signed-in.cjs kb-answer-with-source
node live-signed-in.cjs cleanup-ledger                                                # delete what the ledger lists
```

## Paid vs free

- Paid = a real `/api/chat` call (`kb-*`, `stop-real-request`, `documents-upload-ask-delete` asks twice). Each is
  recorded in the ledger; the suite refuses once `VERIFY_PAID_MAX` is reached.
- Every other check fulfils `/api/chat` and `/api/title` in the browser; the chat save, share, folder and document
  routes are the site's real ones, so stored rows are real (and cleaned up).

## Site facts that shape the checks (multi-tenant)

- Workspace switcher in the sidebar header: personal "Default Workspace" plus team workspaces. The choice is kept per
  browser; a fresh sign-in lands in the first team, not necessarily the KB workspace. `switchWorkspace()` asserts the
  switch took effect. Uploads go only to the personal workspace; the suite asserts the KB workspace count is unchanged.
- Opening `/` reopens the last chat; `run()` clicks New chat first unless `keepChat`, and records every chat id that
  appeared during the check (titles can be "New Chat").
- KB answers cite with an inline "Source: <file>" line; the "Show sources" panel button appears only for web/tool
  sources (by design in `SourcesButtonContainer`).

## Evidence rules

Notes carry ids, statuses, counts and timings only. Answer and document text is matched in memory and never written.
Screenshots of answers stay outside the repo; UI-only screenshots may be committed.
