# Finance site verification (rag-fin.laoxiang.app)

- Date: 2026-12-07. Release verified: `finance-site-release` @ 022b1a6f (Vercel project rag-fin, production deployment READY at that sha).
- Live settings (names and non-secret values only): `NEXT_PUBLIC_AUTH_ENABLED=true`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`,
  `RAG_PIPELINE=v2`, `RAG_BEHAVIOR_MODE=strict`, `RAG_SUPPORTED_LANGUAGES=zh,en,it`, `RAG_PRIMARY_LANGUAGE=en`. No other `NEXT_PUBLIC_*`
  flag is set, so web search, image/video generation and the embed are off on the live site.
- Harness: `.claude/skills/verify-myrag` copied from `verify/customer-site` (678f6bc4), plus `VERIFY_DEPLOYMENT_MODE` in
  `launch.sh` and a new `signed-out-requests.cjs`.
- pstack skills used: `maintain-verification-skill` (reused and extended the project verify skill and its feature map),
  `principle-prove-it-works` (every row has a scripted check and JSON evidence), `tdd` (failing check and unit test before
  the fix).

## Runs

| Run | Target | Devices | Result | Evidence |
|---|---|---|---|---|
| A. Live, read-only, signed out | https://rag-fin.laoxiang.app (no sign-in, non-GET aborted) | desktop, Pixel 7, iPhone 15 | 51/51 live.cjs pass; signed-out-requests 0/2 (defect 1) | `finance-site/live/` |
| B. Local build, stub Supabase, finance mode (`multi-tenant`) | finance-site-release @ 022b1a6f, `/api/chat` stubbed | desktop, Pixel 7, iPhone 15 | 177/177 pass (pages, chat-composer, shell, embed) | `finance-site/local/` (`matrix.md`) |
| C. Local build of the fix, auth on, multi-tenant | fix/verify-finance-signed-out-api @ 10a2e463 | desktop, iPhone 15 | signed-out-requests 2/2 pass | `finance-site/fix-signed-out/` |
| D. Signed-in flows on a local Supabase stack | | | **blocked** (see below) | |

iPhone 15 ran as Chromium with the iPhone 15 profile (viewport, UA, touch); WebKit is not installed here.
Run B builds with web search, generation and embed flags on (a superset of the live UI), and with auth unset, so the chat
renders without a session: it proves the UI, not the data.

**Run D blocked:** starting a local Supabase stack (Docker daemon plus `npx supabase`) was refused twice by this
session's permission classifier. I did not work around it. Signed-in rows that need real rows (history, rename, delete,
share, folders, documents, sources) are "not verified" below. To unblock: allow Docker and the Supabase CLI in this
environment, then run `signed-in.cjs` (recipe in `features/signed-in-data.md`).

## Feature x device matrix

P = pass, F = fail, NV = not verified. Live = Run A; Local = Run B.

| Feature | Desktop | Pixel 7 | iPhone 15 | Source / note |
|---|---|---|---|---|
| Signed-out `/` redirects to `/auth` | P | P | P | Live |
| Auth page: renders, typing, paste, IME Enter does not submit | P | P | P | Live + Local |
| Sign-up, verify-email pages | P | P | P | Live |
| Pricing, pricing-stripe pages | P | P | P | Live (checkout not run: it creates sessions) |
| Source-unavailable, 404, unknown share id | P | P | P | Live |
| First-visit theme follows OS; stored choice wins | P | P | P | Live + Local |
| Embed script | n/a | n/a | n/a | Live: `/embed/chat.js` 403 (embed off). Local embed suite 8/8 P |
| Public pages make no signed-in API calls | **F** | **F** | **F** | Live + Local: `/api/chats`, `/api/folders` 401. Fixed in Run C (defect 1) |
| Composer: send, Enter, Shift+Enter, IME, paste, long paste, stop, retry, copy, model picker | P | P | P | Local (21 checks) |
| Sidebar open/close, drawer dismiss, New chat | P | P | P | Local |
| Settings open/close/Escape, fits phone; account menu by keyboard | P | P | P | Local |
| Incognito toggle | P | P | P | Local |
| Language switch: zh | P | P | P | Local |
| Language switch: it | F | F | F | No Italian UI translation exists (owner item 1) |
| Language switch: en | P | P | P | Local (default) |
| Upload menu, voice entry, web search / image toggles | P | P | P | Local; these toggles are off on the live site |
| Chat history persists, reopen, rename, delete | NV | NV | NV | Run D blocked |
| Share link opens signed out | NV | NV | NV | Run D blocked |
| Folders | NV | NV | NV | Run D blocked |
| Documents list / delete | NV | NV | NV | Run D blocked |
| Sources panel, `source_images`, real strict answers | NV | NV | NV | Needs retrieval on real rows; no live chat allowed |
| Sign-in, sign-out | NV | NV | NV | Run D blocked (live sign-in not allowed) |

No paid model call was made (spend $0).

## Defects

| # | Defect | Branch | sha | main |
|---|---|---|---|---|
| 1 | Every public page calls `/api/chats` and `/api/folders` while signed out (two 401s and console errors per page, all devices) | `fix/verify-finance-signed-out-api` (off finance-site-release) | 10a2e463 | Same defect; the files are identical on main and the branch applies unchanged |

Debug record: `.planning/debug/verify-finance-signed-out-api.md`. Tests: `tests/ui/sidebar-signed-out-no-fetch.test.ts`
(failed first), `signed-out-requests.cjs` (failed live and locally, passes on the fix), `tsc --noEmit` clean. Not
deployed; no PR.

## Owner items

1. **No Italian UI.** The finance site serves zh, it and en content, but the app's translations (`src/translations/`)
   have no Italian; Italian visitors get the English UI. Recommendation: add `it.ts` (copy of `en.ts` keys, translated)
   and the `it` entry in `languageNames` and the language provider; have an Italian speaker review it before release.
   It is a content addition, not a code fix, so it is not on a fix branch.
2. **Sign-in pages ignore the browser language.** A zh-CN or it-IT visitor sees English on `/auth` (no language picker
   there, no `navigator.language` use). Recommendation: default the UI language from the browser language when it is
   one of the site's supported languages and nothing is stored yet; product choice for the owner.
3. **Branding.** The page title is "myRAG" on the finance site. Recommendation: set the finance site's name and
   description if a finance brand is wanted.
4. **`/embed/window` renders while the embed is off.** It shows a chat box whose messages the API refuses. Visitors only
   reach it through the widget, which is off. Recommendation: leave it, or show "unavailable" when the embed is off.
5. **Signed-in verification needs Docker and the Supabase CLI** allowed in the verification environment (Run D).
