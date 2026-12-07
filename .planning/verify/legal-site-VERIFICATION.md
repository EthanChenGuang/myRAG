# Legal site verification (rag-leg.laoxiang.app)

Date: 2026-12-07. Target: Vercel project `rag-leg` (prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw), production branch
`legal-site-release` at `022b1a6f` (checked: `git rev-parse origin/legal-site-release`). Verification branch `verify/legal-site`.

## How it was verified

| Part | What ran | Where |
|---|---|---|
| Live, signed out | `live.cjs` (18 checks incl. the new checkbox-size check), every non-GET request aborted; no sign-in, no submit, no chat, normal pace (one browser at a time) | https://rag-leg.laoxiang.app |
| Signed in | `next build` of `022b1a6f` with the live site's public and plain settings (names from the Vercel project; `sensitive` values not readable and not used) against a local Supabase stack (`supabase start`, `multi-tenant-setup.sql` + 167 unfolded migrations + 0410, 0 errors); two throwaway users `verify-user@` / `verify-admin@example.invalid` on the local stack only | `launch-legal-local.sh`, port 3100 |
| Suites | `signed-in.cjs` (10), `chat-composer.cjs` (22), `shell.cjs` (18), `pages.cjs` (14), `embed.cjs` (8) | local build |
| Devices | desktop Chromium 1280x800, Pixel 7 profile, iPhone 15 profile (Chromium engine; WebKit is not installed here) | all |
| Model calls | none: `/api/chat` and title generation are stubbed in the browser; no paid call ($0 spent) | |

Settings mirrored: `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`, `NEXT_PUBLIC_AUTH_ENABLED=true`, `RAG_SUPPORTED_LANGUAGES=it`,
`RAG_PRIMARY_LANGUAGE=it`, `RAG_PIPELINE=v2`, `RAG_BEHAVIOR_MODE=strict`, `RAG_INGEST_PIPELINE=unified`, `RAG_INGEST_ASYNC=on`,
`RAG_PARSER_ALLOW_CLOUD=false`, `RAG_SEMANTIC_CACHE=off` and the other plain values; web search, image/video generation and the embed
are not enabled on this project (no `NEXT_PUBLIC_*_ENABLED`), so their entries are expected to be absent.

pstack skills used: `maintain-verification-skill` (source-then-live pass, harness drift vs product gap triage, evidence kept),
`principle-prove-it-works` (every fix re-driven on a real build), `tdd` (failing test or failing harness check before each fix).
Project skill: `verify-myrag` (copied from `verify/customer-site`, extended here).

## Feature x device matrix (legal-site-release 022b1a6f)

| Feature | Desktop | Pixel 7 | iPhone 15 | Notes / defect |
|---|---|---|---|---|
| Signed-out `/` redirects to `/auth` (live) | pass | pass | pass | |
| Auth form: typing, paste, IME Enter does not submit (live) | pass | pass | pass | |
| Auth "Remember me" checkbox size (live + local) | pass (16 px) | **fail** (44x44 box) | **fail** (44x44 box) | D2, fix/verify-legal-checkbox-size |
| Wrong password shows error; empty submit blocked (local) | pass | pass | pass | |
| Sign-up, verify-email, pricing, pricing-stripe, source-unavailable pages (live) | pass | pass | pass | |
| Unknown share link friendly (live) | pass | pass | pass | |
| Unknown URL: HTTP 404 (live) | pass | pass | pass | body shows the sign-in form to a signed-out visitor: owner item O3 |
| First-visit theme follows OS light/dark; stored choice wins | pass | pass | pass | |
| Debug text on every page ("NotificationSound: Ready", live) | **fail** | **fail** | **fail** | D1, fix/verify-legal-notification-debug |
| Sign in lands on chat | pass | pass | pass | |
| Composer: send, Enter, Shift+Enter, IME, whitespace, paste, 15k paste, stop, type while streaming, server error, copy, follow-ups, model picker, tap target, long answers | pass (22/22) | pass (22/22) | pass (22/22) | |
| Italian text round trip (accents, apostrophes, guillemets) | pass | pass | pass | new check |
| History persists after reload; reopen and send | pass | pass | pass | |
| Rename chat (IME-safe, persists); delete chat | pass | pass | pass | |
| Share link opens for a signed-out viewer | pass | pass | pass | |
| Folder create persists | pass | pass | pass | |
| Title service failure ends the spinner | pass | pass | pass | |
| Sign out | pass | pass | pass | |
| Admin mode (Settings → Admin → Activate) | pass | pass | pass | driven inside documents check |
| Documents dashboard lists current documents and deletes | pass | **fail** ("No documents found") | **fail** | D3, fix/verify-legal-docs-refresh |
| Sidebar open/close, new chat, theme toggle, incognito | pass | pass | pass | |
| Account menu by keyboard; Settings open/close/Escape | pass | pass | pass | |
| Language switch (zh) changes UI | pass | pass | pass | |
| **Italian UI offered** (site language `it`) | **fail** | **fail** | **fail** | owner item O1: no Italian UI at all, `<html lang="en">` |
| Upload menu entries | pass | pass | pass | real upload not run (paid embedding) |
| Voice entry does not crash | pass | pass | pass | live voice not run |
| Web search toggle | n/a | n/a | n/a | off on this site; entry absent as expected |
| Image generation toggle | n/a | n/a | n/a | off on this site; entry absent as expected |
| Embed window readable and typable (live) | pass (17.7:1) | pass | pass | |
| Embed widget script / demo page | n/a | n/a | n/a | embed disabled: `/embed/chat.js` answers 403 live; local failures are the same cause |
| Strict "informazione non disponibile" / KB-unavailable text in Italian | not verified in browser | | | chat is stubbed (no model calls); registry parity test `tests/rag/lang/texts-equality.test.ts` passes (34) |
| Answers with sources panel, `source_images`, citations from real retrieval | not verified | | | needs a corpus and model calls; the legal corpus is never committed |
| Real document upload and ingestion | not verified | | | paid embedding + sidecar worker |

Evidence: `.planning/verify/legal-live/<device>/live.json` + screenshots, `.planning/verify/legal-live-extra/` (checkbox check live),
`.planning/verify/legal-local/<device>/<suite>.json` + `fail-*.png`, fix proofs in `.planning/verify/legal-fix-checkbox/` and
`.planning/verify/legal-fix-docs/`.

## Defects (each on its own branch off legal-site-release 022b1a6f; none merged, deployed or PR'd)

| # | Defect | Branch | sha | Test first | Proof of fix | main |
|---|---|---|---|---|---|---|
| D1 | `NotificationSoundListener` renders "NotificationSound: Ready" (opacity-0, hover-visible, read by screen readers) on every page, plus a "Debug Info" disclosure in the audio activation card | `fix/verify-legal-notification-debug` | `df258d6b` | `tests/ui/notification-sound-no-debug.test.ts` failed on 022b1a6f | test passes; lint findings of the file unchanged (pre-existing) | same defect |
| D2 | Coarse-pointer 44 px touch-target CSS applies to checkboxes: "Remember me" drawn as a 44x44 empty box on phones | `fix/verify-legal-checkbox-size` | `380395e5` | `tests/ui/touch-target-checkbox.test.ts` failed; harness `auth-remember-checkbox-normal-size` failed live and locally on phones | local build of the branch: 16x16 on all three devices; auth checks still pass | same defect |
| D3 | Document dashboard fetches the list only at mount; phones mount it hidden at page load, so documents added later are missing ("No documents found") until a reload | `fix/verify-legal-docs-refresh` | `d9cadf86` | harness `documents-list-and-delete` failed on Pixel 7 and iPhone 15 | local build of the branch: pass on all three devices | same defect |

Debug records: `.planning/debug/verify-legal-notification-debug.md`, `verify-legal-checkbox-size.md`, `verify-legal-docs-refresh.md`
(on each fix branch, copies here).

## Owner items (content, product choices)

| # | Item | Recommendation |
|---|---|---|
| O1 | The site answers in Italian only, but the whole UI is English (`src/translations` has no `it`; 18 languages offered, Italian not among them; `<html lang="en">`; sign-in says "Sign in to continue to myRAG") | Add an `it` translation file and a per-site default UI language (e.g. a `NEXT_PUBLIC_DEFAULT_LANGUAGE=it` read by the language provider and `<html lang>`); have an Italian speaker review it (owner rule: Italian review needs a native speaker, else recorded "not reviewed"). Product + content decision, so not done here. |
| O2 | Branding: the legal site shows "myRAG" in the chat header and the sign-in card ("Sign in to continue to myRAG") | Decide the legal site's public name; make it a per-site setting. |
| O3 | Signed-out visitors of an unknown URL get HTTP 404 with the sign-in form, not a "page not found" message | Acceptable for a login-only site; if a 404 page is preferred for signed-out visitors, exempt not-found from the auth redirect. Recommend leaving as is. |
| O4 | Document names on phones are shortened to ~8 characters ("verify-s….txt"; full name in a tooltip, search works) | Legal file names are long; recommend a phone layout that wraps the name over two lines or hides the date column. UI design work (frontend-design pipeline), not a correctness bug. |
| O5 | Signed-out pages call `/api/folders` and `/api/chats` (401, handled, console noise only) | Low priority; skip those fetches when there is no session. |
| O6 | Sign-in offers Google and GitHub buttons; not exercised (would sign in on prod) | Confirm both OAuth providers are configured on the legal Supabase project, or hide the buttons. |
| O7 | Sources panel, citations, Italian refusal text and real ingestion were not verified end to end | Needs a small synthetic Italian corpus on a staging project and a paid run (estimate first, < $3). |

## Harness changes (verify-myrag, on this branch)

- `launch-legal-local.sh`: legal-site settings against a local Supabase stack (refuses a non-local API URL).
- `lib.cjs`: `VERIFY_SIGNIN_EMAIL/PASSWORD` signs in first on auth-enabled local builds (`signInIfAsked`).
- `shell.cjs`: account button named by the email when signed in; `VERIFY_EXPECT_OFF` (features a site turns off must be absent);
  `site-language-offered` (`VERIFY_SITE_LANG`); keyboard menu check walks to "Settings" by focus.
- `signed-in.cjs`: admin mode through Settings → Admin; "Stored Documents" tab; search-box narrowing (names are shortened);
  delete button must be inside the table's visible box; clearer failure text.
- `chat-composer.cjs`: `italian-text-roundtrip`. `pages.cjs` / `live.cjs`: `auth-remember-checkbox-normal-size`.
