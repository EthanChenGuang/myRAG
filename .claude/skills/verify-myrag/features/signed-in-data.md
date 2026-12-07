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

## Gotchas

- Runs on a local Supabase stack only (`scripts/signed-in.cjs`; see SKILL.md): the 2026-12-07 run covered sign-in,
  history, reopen, rename, delete, share, folders, title failure, documents list/delete and sign-out on all devices.
  Upload/ingest, sources panel and checkout stay "not verified" (paid calls or test-mode keys).
- The document dashboard button appears only after an admin activates Settings -> Admin (`admin_session` cookie).
- Phones: touch-keyboard Enter is a newline; send with the Send button (`submit()` in lib.cjs).
