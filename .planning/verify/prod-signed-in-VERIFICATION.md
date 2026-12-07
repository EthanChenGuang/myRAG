---
site: https://myrag.laoxiang.app (general / Proof, multi-tenant)
release: 05ab1f7c8225dfbc37ba5856976854f19fcbf5cc (prod-site-release)
branch: verify/prod-signed-in
status: gaps_found
date: 2026-12-07
devices: desktop 1280x800 (Chromium), iPhone 15 profile (Chromium with the iPhone 15 viewport, UA, touch), Pixel 7 profile
paid_questions: 20 of 25 (cap 1 USD)
---

# Prod signed-in verification: myrag.laoxiang.app

## Runs
1. 2026-12-07 morning: sign-in refused ("Invalid login credentials"); stopped. Owner approved creating the account in this session;
   one public sign-up -> "Check your email" -> stopped. Owner desk confirmed the email and granted admin.
2. 2026-12-07: full run with the live harness `.claude/skills/verify-myrag/scripts/prod-signed-in.cjs` (+ `prod-lib.cjs`), state and
   paid-call ledger outside the repo. Evidence: `.planning/verify/prod-signed-in-evidence/` (results per device, ids, counts,
   timings; `paid-ledger.json`). Some batch files were overwritten during the run (fixed in the harness); every outcome below was
   read from the run output.

Site facts: `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`; the test account's personal workspace (organization_id null + its
user_id) held 0 documents, 0 chats, 0 folders at start, so the upload test was allowed. Strict mode: general questions are refused
while the knowledge base is empty. Source links (`NEXT_PUBLIC_RAG_SOURCE_LINKS`) are off. Access groups are off. Model used for every
paid question: `openai/gpt-4.1-mini` (picked through the model pill, proven in the request body).

## Feature x device matrix
P = pass, F = fail (defect id), NV = not verified (reason). Phones are UI-behaviour checks with 2 paid questions each.

| Feature | Desktop | iPhone 15 | Pixel 7 | Notes |
|---|---|---|---|---|
| Sign in (form) | P 3.5 s | P 3.7 s | P 3.5 s | |
| Wrong password error, field masked | P | P | P | |
| Session persists on reload | P | P | P | |
| Signed-out `/`, `/settings`, `/admin` -> /auth; `/api/chats|folders|documents` 401 | P | P | P | |
| Sign out -> /auth, API 401; sign in again, history intact | P | P | P | sign-out is global: every device's session ends (O-6) |
| Chat send, streamed answer, Stop visible while streaming | P | P | P | |
| Model picker reaches the request (`data.settings.model`) | P | P | P | phones: pill shows once the composer has focus |
| Stop (first turn) | P | NV (UI only) | NV | live answer finished in ~1.7 s, so the live first-turn case proves little; local stream repro confirms D1 for both cases |
| Stop (follow-up) | F D1 | NV | NV | partial removed at once; history depends on reload timing |
| Copy answer | P (1,775 chars) | NV (tap only) | NV | after a follow-up Stop, Copy copied the previous answer (D1) |
| Retry / regenerate | NV | NV | NV | no such control in the UI |
| Enter / Shift+Enter / IME / paste / whitespace | P | F known | F known | touch keyboards: Enter sends; main has the fix (`getComposerEnterAction`), the release does not (O-2) |
| Long answer: 30-row table, code, no page overflow | P | NV | NV | |
| Network drop / HTTP error during send | F D3 | F D3 | F D3 | "Searching the knowledge base…" stays, no error |
| KB answer correct + sources panel names the document | P | P | P | |
| Source links / originals | NV | NV | NV | switch off on this site |
| `source_images` | NV | NV | NV | test KB has no images (no image upload made) |
| Out-of-KB question -> "information not available" (strict) | P | P | P | "knowledge base temporarily unavailable" never seen |
| Follow-up uses history (request carries prior turns) | P | NV | NV | |
| Answer language follows question: en, zh, it | P | NV | NV | zh answer dropped the 15:30 time (quality note, model) |
| Web search toggle reaches the request | P | P | P | request aborted, Exa not called |
| File attachment (temporary .txt) | F D2 | NV | NV | `/api/process-document` 500 (LlamaParse 422), nothing shown to the user |
| Incognito: answer, no chat saved | P | NV | NV | chats 8 -> 8 |
| History: row appears, persists after reload and re-login, reopen | P | P | P | |
| History: rename (persists), delete | P | P | P | |
| History: search | P | NV | NV | phones have a search field in the drawer; not exercised |
| Share: create link, signed-out view read-only | P | P | P | no revoke control; deleting the chat kills the link (P, 3 of 3 -> 404) |
| Folders: create, rename, move chat in/out, delete | P | P | P | "Move to folder" shows only when a folder exists |
| Documents: list, upload .txt, status processing -> ready | P 12.7 s | NV | NV | admin dashboard, personal workspace |
| Documents: answer from it, delete, no longer answers | P | NV | NV | |
| Settings: 18 UI languages offered, switch to zh and back | P | P | P | Italian is not a UI language (by design: 18 in `Language`) |
| Theme toggle | P | P | P | phones: toolbar "Theme" |
| Settings dialog closes with Escape | P | P | P | |
| Account menu (Settings, Log out); profile page | P / NV | P / NV | P / NV | no profile page in this release |
| Pricing pages (view only) | P | P | P | `/pricing`, `/pricing-stripe` 200, no overflow |
| Workspace switcher, teams, access groups (view) | P | P | P | Default Workspace, 0 teams, access groups disabled |
| Admin: Activate Admin Access, document dashboard, ingest status | P | NV | NV | no other admin panel in the app (`/admin` 404) |
| Keyboard: Tab reaches composer, tools, header; focus visible | P | n/a | n/a | one invisible focusable element ("NotificationSound") |
| Dialogs / menus close with Escape (settings, model menu, doc dashboard) | P | n/a | n/a | |
| Relative time labels in chat list | F D4 | F D4 | F D4 | shows `oneMinuteAgo` |

## Console errors and failed requests (all pages)
- `GET /api/chats` and `GET /api/folders` 401 on `/auth`, on the first paint of `/` and on `/shared/<id>` (requests made before or
  without a session).
- `POST /api/rag/retrieval/<id>/signal` 404 whenever the sources panel opens (the client sends the source-open signal while the
  server switch is off).
- `POST /api/extract-name` twice on each new chat.
- `POST /api/process-document` 500 for temporary attachments (D2).
- Vercel insights script missing locally only; no page errors (`pageerror`) on any page.

## Defects (RED test first, fix branch off prod-site-release 05ab1f7c, not deployed)
| Id | Defect | Branch @ sha | Gates | main |
|---|---|---|---|---|
| D1 | Stop does not abort the chat request: on a follow-up the partial answer disappears (live) or the full answer arrives later as a second message (local stream repro); saved history depends on reload timing | `fix/verify-prod-stop-followup` @ cc8cd107 | unit RED->GREEN (`tests/chat/stop-stream.test.ts`), browser repro RED on release code -> GREEN (request closed at 16-17/80, partial kept, desktop + Pixel 7), tsc 0, typecheck:new, rag-boundary, tests/chat 131 | same |
| D2 | Temporary attachments fail: LlamaParse `language` sent as one comma-joined value ("en,ch_sim,it") -> 422 -> 500 | `fix/verify-prod-temp-doc-language` @ 0926a578 | RED->GREEN in `tests/routes/process-document-language-aware.test.ts` (route + legacy processor), tsc 0, typecheck:new, rag-boundary, language-literals, zod-isolation, 5 related files 108 tests | same |
| D3 | A failed send (network drop or HTTP error) leaves "Searching the knowledge base…" for good and shows no error | `fix/verify-prod-send-failure-spinner` @ 136c770c | unit RED->GREEN (`tests/chat/submit-failure.test.ts`), browser 4/4 on a local build (abort and 500, desktop + Pixel 7), tsc 0, typecheck:new, rag-boundary, language-literals, 132 tests | same |
| D4 | `oneMinuteAgo` missing in all 18 translation files (and `sw` lacked every relative-time key) | `fix/verify-prod-one-minute-ago` @ e1633c8d | RED 19/19 -> GREEN (`tests/i18n/relative-time-keys.test.ts`), tsc 0, typecheck:new, language-literals | same |

Merge note: D1 and D3 both add an import after the `stream-commit-scheduler` import in `src/app/page.tsx` (trivial conflict).
Debug records: `.planning/debug/verify-prod-*.md` on each fix branch.

## Spend
20 paid chat questions (desktop 16, iPhone 2, Pixel 2) on gpt-4.1-mini, plus per-chat title generation, `extract-name`, and the
embedding of one 1.6 KB document. No image/video/3D generation, no web search call, no voice. Estimate from token sizes (no billing
access from here): under 0.10 USD, well inside the 1 USD cap.

## Cleanup proof
- Chats: 12 -> 0 (`cleanup-all-test-chats`, through the sidebar row menu). Folders: 9 leftover test folders deleted through the UI,
  final 0. Documents: test document `a54ee7e4-ba19-40ed-9b6d-18414a9f2ef6` deleted from the dashboard, list 0, and it no longer
  answers. Shares: 3 links created, all answer 404 after their chats were deleted.
- Not deleted: the test account itself (created on the owner's instruction) and its admin grant; the stored original of the deleted
  document in `rag-originals` could not be checked without database access.
- Never touched: other users' data, settings, prompts, models, env, billing.

## Owner items (recommendation each)
1. Review and merge D1-D4 into main, then into the next prod release. Recommendation: merge D2 and D3 first (user-blocking), then D1.
2. Touch-keyboard Enter sends on phones in this release; main already has `getComposerEnterAction`. Recommendation: include it in
   the next release.
3. Chats answered from the knowledge base kept the title "New Chat" (2 of 3), and an English question got a Chinese title.
   Recommendation: a `/gsd-debug` on title generation (not investigated here).
4. `POST /api/rag/retrieval/<id>/signal` 404 when sources open. Recommendation: send the signal only when the server switch is on.
5. 401 noise from `/api/chats` and `/api/folders` before a session exists. Recommendation: skip these fetches when signed out.
6. Sign-out ends every session of the account (Supabase global scope). Recommendation: decide whether "Log out" should be local.
7. The test account is still admin on this site. Recommendation: owner desk revokes admin now that the run is done.
8. Confirm on the owner desk that the deleted test document's original was removed from `rag-originals` (soft delete otherwise).
9. `source_images` and source links were not verifiable (no image document, switch off). Recommendation: cover them on staging.
10. The temporary-attachment error was silent in the UI (console only). Recommendation: reuse D3's toast for it after D2 lands.
