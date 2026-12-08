# Signed-in data paths (need the staging project)

Everything that reads or writes the customer's own rows: chat history, rename, delete, share, the shared page with a
real share, documents (upload, list, delete, ingest status), folders, sources panel and `source_images` from real
retrieval, pricing checkout. The stub Supabase answers every read with an empty list, so these are not provable locally
without a real project.

## Sub-features

- `history-persist` a sent chat appears in the sidebar after reload.
- `history-rename` / `history-delete` sidebar "More options" -> Rename (Enter commits, Escape cancels; IME-safe) / Delete with confirm.
- `share-create` / `shared-view` share dialog creates a link; `/shared/<id>` renders read-only for a signed-out viewer.
- `docs-upload-list-delete` upload a small synthetic .txt via the + menu "Upload temporary document" or the document dashboard;
  it lists with an ingest status badge and deletes.
- `folders` "New folder", rename, move a chat, delete.
- `sources-panel` an answer with document sources opens the sources panel; images in `source_images` render above the text.
- `checkout-entry` pricing buttons post to `/api/create-checkout` / `/api/create-stripe-checkout` (test mode only).

## How to get to it (user POV)

- Sign in at `/auth`; sidebar on the left; settings via the avatar; documents via Settings or the + menu.

## Driving it with Playwright

Preconditions:

- A build made with the staging project's URL and anon key (never production), `NEXT_PUBLIC_AUTH_ENABLED=true`.
- A throwaway auth user on that project created for the run (email `verify-bot+<run>@example.invalid`), deleted afterwards.
- Synthetic, domain-neutral content only; no customer data. No paid model call without a written estimate under $3.

- Sign in through the form (`#email`, `#password`, submit), wait for `/` and the composer.
- Use the composer recipes from `chat-composer.md`; then reload and assert the chat title appears in the sidebar.

## Deployed site, signed in (live-session.cjs, live-composer.cjs)

- Preflight first: `scripts/supabase-proxy-check.sh <ref>` must print OK.
- `live-session.cjs signedIn()` signs in with VERIFY_EMAIL / VERIFY_PASSWORD (typed, never printed), keeps cookies and storage
  only under VERIFY_STATE_DIR (outside the repo) and counts paid questions in `<state>/<host>-spend.json` (`countQuestion`,
  cap VERIFY_QUESTION_CAP, default 25). `shot()` masks password fields.
- `live-composer.cjs` runs every chat-composer check against the live site with `/api/chat` stubbed in the browser: no
  model call, but the client saves each stub turn as a chat of the test account, so record the pre-existing chat ids
  first and delete only the others at the end (GET `/api/chats?organization_id=<id|null>&limit=100` per workspace).
- The account button's accessible name is the account email: redact it from every log line.

## Gotchas

- Playwright `response.body()` of the SSE chat stream returns double-encoded UTF-8 (è shows as Ã¨) while the page renders
  correctly; judge text from the DOM, not from the captured body.
- Phones: theme and ghost are items of the "Open toolbar" menu ("Theme", "Ghost Mode"); Share is the toolbar item "Share"
  (the "Share chat" button in the DOM sits off-screen at -9999px and cannot be tapped).
- Rename in the sidebar commits on Enter only; tapping elsewhere discards the edit.
- Sign-out revokes the session for every device's saved state; sign in fresh (FRESH=1) afterwards. Restoring a phone state
  after a sign-out logged "Cannot create property 'user' on string"; a fresh sign-in does not.
- The delete-folder confirm is not a role=dialog; find it by its heading text.

- Not run in the 2026-12-06 verification: the staging project ref and a test user were not available. Report each row
  here as "not verified" until a run covers it.

## Live re-verification scripts (2026-12-08, medical)

- `live-snapshot.cjs <label>` records chat ids, document and folder counts per workspace in VERIFY_STATE_DIR (baseline
  before any write); `live-cleanup.cjs` deletes only chats absent from `snap-before.json`, through the sidebar Delete.
- `live-ask.cjs` sends one counted question (Q, TAG, WS=team|private|keep, Q2 follow-up, STOP_AFTER_MS, COPY=1,
  OPEN_SOURCES=1, ATTACH=<.txt>, EXPECT=<synthetic string>) and records counts and flags only.
- `live-docs.cjs` STEP=upload|delete in the private "Default Workspace" only (refuses when the workspace holds other docs).
- `live-auth.cjs`, `live-free.cjs`, `live-lang.cjs`: sign-in/out and protected routes, search/share/voice, UI language.
- Gotchas: the private no-organization workspace is labelled "Default Workspace" in the switcher; on phones the account
  button and "Upload document" have off-screen twins at -9999 px (pick the on-screen one); the dashboard is
  `position: fixed`, so test visibility with getClientRects, not offsetParent; a page reload starts a new chat, so a
  follow-up must be sent in the same page; wait for `/api/title` before closing or the chat keeps "New Chat".
