---
site: https://myrag.laoxiang.app (general / Proof, multi-tenant)
deployed: d8a63cc2fe75957593046515975426c913926774 (prod-site-release = main b99a2755 + brand), Vercel dpl_4tExdhjLdvxLXi651b6JFXCvekak
branch: verify/prod-reverify-1208
status: issues_found
date: 2026-12-08
devices: desktop 1280x800 (Chromium), iPhone 15 profile (Chromium with iPhone 15 viewport/UA/touch), Pixel 7 profile
paid_questions: 19 of 25 (cap 1 USD)
---

# Prod re-verification after deploy F: myrag.laoxiang.app

## Run
- Owner consent relayed by the dispatcher ("ok verifica completa, $1 per sito") and confirmed by the owner in this session.
- Preflight `scripts/supabase-proxy-check.sh ppvywaxrycaxrtrrditl` -> `OK` (copied from
  `origin/verify/legal-signed-in:.claude/skills/verify-myrag/scripts/supabase-proxy-check.sh`).
- Every command ran with `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`.
  Test account only (VERIFY_EMAIL / VERIFY_PASSWORD, values never printed). No SQL, no DB writes outside the app's own routes, no deploy,
  no env change.
- Harness: `.claude/skills/verify-myrag/scripts/` = the live harness from verify/prod-signed-in (`prod-lib.cjs`, `prod-signed-in.cjs`,
  `live.cjs`) plus `prod-reverify.cjs` (new defect re-checks). Session state and the paid ledger stayed outside the repo.
- Evidence: `.planning/verify/prod-reverify-1208-evidence/<device>/*.json` (ids, counts, timings, flags). Failure screenshots were
  deleted (they showed the synthetic test document); no answer text with document content is stored.
- Test document: synthetic `verify-probe-catalog.txt` (invented content), uploaded to the account's personal "Default Workspace"
  (0 teams, 0 documents before), deleted at the end. Temporary attachment: synthetic `verify-attachment-note.txt`.

## Rows
P = pass, F = fail, NV = not verified (reason). Paid questions are numbered `#n`.

| Area | Row | Desktop | iPhone 15 | Pixel 7 | Notes |
|---|---|---|---|---|---|
| Signed-out | 18 live rows (`/` -> /auth, auth form, paste, IME Enter, signup, verify-email, pricing, pricing-stripe, source-unavailable, embed window/demo, unknown share, no debug text, 404, theme, embed script 403, embed config) | P 18/18 | P 18/18 | P 18/18 | one 401 on `/`: `GET /api/mcp/tools` (N2) |
| Auth | Wrong password: error, stays on /auth, field masked | P | NV | NV | desktop only this run |
| Auth | Sign in | P 3.2 s | P 2.5 s | P 2.5 s | |
| Auth | Session persists on reload | P | NV | NV | |
| Auth | Protected routes signed out: `/`, `/settings`, `/admin` -> /auth; `/api/chats`, `/api/folders`, `/api/documents` 401 | P | NV | NV | |
| Auth | Logout -> /auth, API 401; re-login, history intact (13 -> 13) | P | NV | NV | global-logout question not re-checked |
| Chat | Send, stream, model reaches request (`openai/gpt-4.1-mini`) | P #1 | NV | NV | |
| Chat | Strict refusal "information not available" in the site language (English) | P #4 | P #15 | P #17 | 329 chars, 1.2-2.2 s; "KB temporarily unavailable" never seen |
| Chat | KB answer correct, sources panel names the document, Source line | P #5 | P #16 | P #18 | `POST /api/rag/retrieval/<id>/signal` 404 each time (C-open) |
| Chat | Long answer: 30-row markdown table, no page overflow | P #6 | NV | NV | |
| Chat | Stop on a follow-up keeps the partial and the turn | **F (D1)** #7,#8,#9 | NV | NV | see D1 below |
| Chat | Copy on a finished answer -> clipboard | P | NV | NV | after a follow-up Stop the clipboard was empty (part of D1) |
| Chat | Retry / regenerate | NV | NV | NV | no such control: answer actions are Show source, Copy, Play text to speech, Download as PDF, Send to knowledge base |
| Chat | Answer language follows question (zh, it) | P #12,#13 | NV | NV | zh answer omitted the 15:30 time (model quality, same as last run) |
| Chat | Temporary .txt attachment: processed, used in the answer, not added to the KB | P #11,#14 | NV | NV | `/api/process-document` 200; tile shows no file name (N3) |
| Chat | Failed send: placeholder cleared, error toast | P (toast 99 ms) | P (362 ms) | P (334 ms) | |
| Chat | Composer: Shift+Enter / touch Enter newline, IME Enter no send, paste, whitespace | P | P | P | touch Enter no longer sends |
| Chat | Web search toggle reaches request | P | NV | NV | request aborted, Exa not called |
| Chat | Incognito: answered, no chat saved (7 -> 7) | P #10 | NV | NV | |
| Chat | Source links (`/api/documents/[id]/original`) | NV | NV | NV | switch off on this site (`POST /api/documents/source-links` 404) |
| Chat | `source_images` | NV | NV | NV | the test document has no images; no image upload made (cost) |
| History | Rows appear, reopen | P | P | P | |
| History | Search | P | NV | NV | phones: no search control found in the drawer by the harness |
| History | Rename persists, delete | P | P | P | phone row-menu tap works |
| History | Relative time labels (no raw keys) | P | P | P | |
| History | Chat titles generated | **F (N1)** | | | 4 of 10 chats kept "New Chat" |
| Share | Create link; signed-out view read-only; dead after chat delete (404) | P | NV | NV | |
| Folders | Create, rename, move chat in, shown in folder, move out, delete | P | NV | NV | harness title match failed; the in-folder row was confirmed by a probe screenshot; test folder deleted through the UI |
| Documents | Upload .txt to private space -> ready | P 12.3 s | NV | NV | doc `310b9535-a75f-48e3-a2c5-20174ef7ed48`, statuses processing>ready |
| Documents | Answer from it (rows above), delete, no longer answers | P #19 | NV | NV | list 0, API count 0 |
| Documents | List refreshes without reload after a change elsewhere | NV | NV | P | delete on desktop -> Pixel close+reopen shows 0 (an open list does not live-update) |
| Documents | Full document name on phones | n/a | P | P | 24/24 chars, wraps, not clipped |
| Documents | Checkbox size on phones | n/a | NV | NV | the general site's document dialog has no row checkboxes |
| Documents | Dialog closes with Escape | P | n/a | n/a | |
| Admin | Settings > Admin > Activate Admin Access; dashboard entry | P ("Upload document") | P ("Documents") | P ("Documents") | the test account still has admin (owner item) |
| Settings | Account menu, 19 UI languages, zh and back, Escape, theme | P | NV | NV | 19 languages incl. Italian (`it.ts` in build); Italian switch itself not exercised |
| Language | `/auth` with an it-IT browser | **F (C-open)** | | | English (0 Italian markers, `html lang=en`) |
| Workspace | Default Workspace, 0 teams, access groups disabled | P | NV | NV | |
| Pricing | `/pricing`, `/pricing-stripe` 200, no overflow | P | NV | NV | |
| A11y | Tab order composer > tools > header, focus visible; no debug text or NotificationSound button | P | P (no debug) | P (no debug) | |

## Re-check of previous defects (deployed d8a63cc2)
Sources: `handoff/VERIFY-STATUS-2026-12-08.md` (origin/ops/orchestrator-briefs), verify/customer-site@505561a8, verify/prod-signed-in@a767c3a8.

| Old id | Defect | Result | Evidence |
|---|---|---|---|
| A1 | Debug badge ("NotificationSound: Ready", "Debug Info") | **fixed** | 0 visible, 0 in DOM, signed in and out, 3 devices |
| A2 | Checkbox 44x44 on phones | not checkable here | no checkbox in this site's document dialog (legal-site row) |
| A3 / D-3 | Document list stale until reload | **fixed** (on reopen) | Pixel: after a delete on desktop, close+reopen without reload lists 0 |
| A4 / D-2 | Document names cut to ~8 chars on phones | **fixed** | iPhone and Pixel 24/24 chars, not clipped |
| A5 / D-1 | Setup storage-policy regression test | not checkable on a deployed build | repo item |
| A6 | `…` ellipsis | not verified | |
| D-2 a11y | Dashboard trigger accessible name | **fixed** | "Upload document" (desktop), "Documents" (phones) |
| D-5 | Signed-out pages fetch `/api/chats`, `/api/folders` (401) | **fixed** | not requested signed out; a different 401 remains: `GET /api/mcp/tools` (N2) |
| D1 | Stop on a follow-up loses the partial / history | **still broken** | request is now aborted (`net::ERR_ABORTED`), but see D1 below |
| D2 | Temporary attachment 422/500 | **fixed** | `/api/process-document` 200, correct answer, KB count 1 -> 1 |
| D3 | Failed send leaves "Searching…", no error | **fixed** | placeholder gone, toast in 99/362/334 ms (the old harness looked only at 10 s, after the toast had gone) |
| D4 | `oneMinuteAgo` raw key | **fixed** | no raw keys, 3 devices |
| 98 | Touch-keyboard Enter sends | **fixed** | iPhone and Pixel: Enter inserts a newline, nothing sent |
| 100a legal F | Phone row-menu tap falls through | **fixed** (general site) | rename and delete through the row menu on iPhone and Pixel |
| 100a medical | Escape cannot close dialogs | **fixed** (general site) | Settings and document dialog close with Escape |
| 100b | "New Chat" title kept | **still broken** | N1 |
| 99 | Chat titles kept as typed | not verified | titles here are generated |
| C | Retrieval-signal POST 404 when sources open | **still present** | every KB answer, 3 devices |
| C | Logout is global across devices | not re-checked | owner decision |
| C | Silent attachment errors need a toast | not checkable | no attachment error occurred (D2 fixed) |
| C | rag-originals cleanup of the deleted document | not checkable | no DB access (rule) |
| C all | No Italian UI | **fixed** | 19 UI languages, `it.ts` in the build |
| C all | `/auth` ignores the browser language | **still broken** | it-IT browser gets English |
| C all | Embed off; `/embed/window` renders while off | **unchanged** | `/embed/chat.js` 403; window renders |
| C all | Revoke the test account's admin | **still admin** | owner desk |
| Finance / legal / medical rows | site-specific | not checkable here | other sites |

## Defects

### D1 (still broken): Stop on a follow-up removes the partial answer and the follow-up turn is not saved
Repro (desktop, KB with a document): new chat -> ask a short KB question -> ask a long follow-up -> press Stop about 1.2 s after the first token.
Measured (`prod-reverify.cjs kb-stop-followup-d1`, #8 #9): before Stop 2 user / 2 assistant messages (partial 29 chars); right after Stop
2 user / **1** assistant; after 8 s unchanged; after reload **1** user / 1 assistant. `/api/chat` aborted 1 (`net::ERR_ABORTED`).
So the abort part of fix c29e62488 works; keeping the partial and saving the turn does not.
Suspected: `src/app/page.tsx` Stop handler (around line 988) with `messagesAfterStop` (`src/lib/chat/stop-stream.ts`): when the streamed
text has not been committed to the `streaming` entry yet (stream commit scheduler) and `streamingContentRef` holds nothing usable,
only the placeholders are removed; the save runs only when the list grew, so the follow-up user turn is never stored.

### N1 (new on this build): chats keep the title "New Chat"
Repro: ask questions in new chats (this run: zh, it, and temporary-attachment chats) and reload the sidebar. 4 of 10 saved chats kept
"New Chat" (ids ea3fc3ed, f99eb9b3, e61a0194, a1baffaf; the 4 most recent). Fix fd1f82514 (train 100b) is deployed.
Suspected: `src/lib/title-generator.ts` (sentinel handling / language detection) or the client path that writes the title after the stream.

### N2 (minor, new): signed-out pages request `GET /api/mcp/tools` -> 401
Repro: open `/` signed out (redirects to /auth); console shows one 401 for `/api/mcp/tools`. Suspected: the MCP tool box / tools store
fetching without a session (`src/components/ui/mcp-tool-box.tsx` or its store).

### N3 (minor a11y, new): temporary attachment tile has no file name
Repro: Upload file(s) -> Upload temporary document -> choose a .txt. The composer shows an icon tile with a remove button; no visible
or accessible file name. Suspected: the attachment preview in `src/components/ui/chat-input.tsx`.

### Still open from before (not new)
Retrieval-signal 404 on sources open; `/auth` ignores the browser language; `/embed/window` renders while the embed is off; test account still admin.

## Questions and spend
19 paid questions of 25: desktop 15 (#1-#14, #19), iPhone 2 (#15, #16), Pixel 2 (#17, #18). Model `openai/gpt-4.1-mini` picked for
every question. Other calls: title generation and `extract-name` per chat, one temporary-document parse, embedding of one 1.2 KB document.
No image/video/3D generation, no web search call, no voice. Estimate from sizes (no billing access): under 0.10 USD, inside the 1 USD cap.
Two of the questions (#2, #3) were spent on rows that could not run while the KB was empty (strict refusal finishes too fast for Stop
and a table); the rows were re-run after the upload.

## Cleanup proof
- Chats 13 -> 0 (sidebar UI), folders 0 (test folder deleted through the UI), documents 0 (test document deleted; API count 0;
  it no longer answers, #19), share link 2ff20f… -> 404.
- Not deleted: the test account and its admin grant (owner item); the stored original of the deleted document in `rag-originals`
  could not be checked (no DB access).

## Owner items
1. D1: reopen the Stop fix (keep the partial when nothing was committed; save the follow-up turn). Recommendation: `/gsd-debug` on page.tsx stop path.
2. N1: titles still "New Chat" in 4/10 chats after fd1f82514. Recommendation: `/gsd-debug` on title generation for zh/it/attachment chats.
3. N2, N3 and the retrieval-signal 404: small quick fixes.
4. Revoke the test account's admin on this site.
