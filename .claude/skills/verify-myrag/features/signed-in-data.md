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

- Not run in the 2026-12-06 verification: the staging project ref and a test user were not available. Report each row
  here as "not verified" until a run covers it.
- 2026-12-07 (legal signed-in run): a cloud container whose environment injects credentials for the site's Supabase
  host (`<ref>.supabase.co` in the proxy-injected list) replaces the browser's anon apikey with a secret key, and
  Supabase answers every browser sign-in with 401 "Forbidden use of secret API key in browser". Run
  `scripts/supabase-proxy-check.sh <ref>` first; exit 3 means stop and report (never route around it: that would use
  the secret key). Fix: run from an environment without a network secret for that host.
