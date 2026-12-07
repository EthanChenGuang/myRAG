# Customer site verification: myrag.laoxiang.app (general site)

Date: 2026-12-07. Harness: `.claude/skills/verify-myrag/` on `verify/customer-site`. Devices: desktop Chromium 1280x800,
Pixel 7 profile, iPhone 15 profile (Chromium: WebKit is not installed in the container, so Safari engine quirks are not
covered).

## What was run

| Run | Target | Result |
|---|---|---|
| Read-only signed-out suite (`live.cjs`) | prod https://myrag.laoxiang.app, 2026-12-07 ~10:10Z | 17/17 on each device (51/51) |
| Stub suites (`pages`, `chat-composer`, `shell`, `embed`) | local build of origin/main 789f50a24, stub Supabase, stubbed `/api/chat` | 59/59 on each device (177/177) |
| Signed-in suite (`signed-in.cjs`) | local build of origin/main 789f50a24 on a local Supabase stack (setup + 250 migrations), throwaway users `verify-bot+1/+2@example.invalid` | desktop 10/10 (documents check after the harness learned the Settings -> Admin step); Pixel 7 and iPhone 15 9/10 (documents check fails: defects D-2, D-3) |
| Signed-in suite | local preview = main + the five new fix branches below | 10/10 on each device (30/30) |

No sign-in, sign-up, submit or write on prod; non-GET requests were aborted by the harness. No paid model call: chat and
title generation were stubbed in the browser; documents were inserted as synthetic rows (no upload, no embedding call).

## Feature x device matrix

P = pass, F = fail, N = not verified (reason). "main" = origin/main 789f50a24 (local) or prod as named; "fixed" = with
the branches below.

| Feature | Desktop | Pixel 7 | iPhone 15 | Source |
|---|---|---|---|---|
| Signed-out `/` -> `/auth` | P | P | P | prod |
| Auth pages: render, typing, paste, IME Enter does not submit, signup, verify-email | P | P | P | prod |
| Public pages stay public: `/pricing`, `/pricing-stripe`, `/source-unavailable`, `/embed/window`, `/embed/demo`, unknown `/shared/<id>` | P | P | P | prod |
| 404 page | P | P | P | prod |
| First visit follows a light OS theme | P | P | P | prod |
| Embed live config carries no debug block | P | P | P | prod |
| Embed launcher script on a host page | N (embed disabled on prod: `/embed/chat.js` 403) | N | N | prod; local stub suite P |
| Embed window: readable, typable, sends, error text, input not locked | P | P | P | local main |
| Composer: send button, click send, Enter, Shift+Enter, IME Enter, whitespace, Chinese round trip, follow-up after answer, status words, stop/type while streaming, paste and 15k paste, server error retry, copy answer, model picker, keyboard open, long answer, long scroll, tap target | P (21/21) | P (21/21) | P (21/21) | local main |
| Phone Enter on the touch keyboard inserts a newline; Send button sends | n/a | P | P | local main (behaviour from fix/chat-input-send-paste) |
| Shell: sidebar, drawer, new chat, theme, settings (open, Escape, fits phone), account menu, toolbar, MCP tools, incognito | P (17/17) | P | P | local main |
| Sign in lands on chat | P | P | P | local main |
| Chat history persists after reload; reopen and send in a persisted chat | P | P | P | local main |
| Rename chat persists | P | P | P | local main |
| Rename shows the title as typed | F | F | F | D-4, fixed |
| Delete chat persists | P | P | P | local main |
| Share link opens signed out | P | P | P | local main |
| Folder create persists | P | P | P | local main |
| Title failure ends the spinner | P | P | P | local main |
| Documents: admin activates, list, delete | P | F | F | D-2, D-3; fixed: P P P |
| Sign out | P | P | P | local main |
| Signed-out pages make no account requests | F (prod: 401 `/api/chats`, `/api/folders` on every public page) | F | F | D-5; fixed by code path, confirm on prod after deploy |
| Upload and ingest of a real file, sources panel, `source_images`, AI titles | N (paid embedding/model calls) | N | N | owner item |
| Checkout (Stripe/Polar test mode) | N (needs test-mode keys) | N | N | owner item |
| Signed-in flows on prod itself | N (no test account on prod; rule: no test users on prod) | N | N | owner item |
| Voice, WhatsApp, connectors (Nango) | N (out of this run's scope; external services) | N | N | owner item |

## Defects

### Found and fixed in this run (2026-12-07), each with a RED test commit first

| ID | Defect | Branch | Tip |
|---|---|---|---|
| D-1 | Setup file: 8 `DROP POLICY ... ON storage;` lines stopped a fresh `psql -v ON_ERROR_STOP=1` install at line 220. Already removed on main by 1c0024a4c; this branch adds the regression guard `tests/supabase-policy-targets.test.ts` (fresh install of both setup files proven on throwaway databases) | fix/verify-setup-storage-policies | 08ae523ad |
| D-2 | Documents on phones: stored names cut to ~8 characters, full name only in a hover tooltip; the dashboard trigger had no accessible name; its icon is now `aria-hidden` | fix/verify-doc-dashboard-phone | aeafb478e |
| D-3 | Documents list fetched once on mount: documents added later (connector sync, another tab or device) missing until reload; on phones the list is as old as the page | fix/verify-doc-list-refresh | b8366a90a |
| D-4 | Sidebar re-cased chat titles and dropped leading words ("iPhone setup" -> "IPhone Setup", "about pricing" -> "Pricing"); long titles now end with `…` | fix/verify-sidebar-title-case | 03ff65e05 |
| D-5 | Signed-out pages mounted the chat sidebar, which requested chats and folders (two 401s in the console on every public page on prod) | fix/verify-signed-out-sidebar-fetch | d25af555b |

Gates on each branch: `npx tsc --noEmit -p tsconfig.json` 0 errors, `npm run typecheck:new` clean, `tests/ui` vitest
green (the setup branch: setup-file vitest and node:test suites, 153/153 and 93/93). UI branches passed the
web-design-guidelines review after two findings were fixed (icon `aria-hidden`, `…`).

### Found 2026-12-06, all merged to main (trains 94 to 98) and passing on prod or local main today

fix/verify-ime-enter a402090a2, fix/verify-send-debounce-drop f952178c8, fix/verify-long-input-blank 754ee3b13,
fix/verify-embed-contrast ccbb458c8, fix/verify-account-menu-a11y b3d6110e3, fix/verify-settings-escape f1146a9a5,
fix/verify-embed-input-lock 7f52d4dcd, fix/verify-default-theme 40b6712ca, fix/verify-embed-error-text 457c44166,
fix/verify-a11y-batch d9ab106ba, fix/verify-public-routes 0cb7276d4 (hotfix #224), fix/verify-embed-preview-overrides
28dbe5eca, fix/verify-sidebar-stuck-skeleton b6be16d1b, fix/verify-chat-row-menu-touch deb665bb9,
fix/verify-title-failure-spinner b4a9ea0f0.

### Minor, not changed

- Generated chat titles are stored title-cased by the title generator (`src/lib/title-generator.ts`), which also
  re-cases identifiers in the question ("mxd4" -> "Mxd4"). D-4 only stops the sidebar from re-casing again.

## Owner items

1. Embed is disabled on prod (`/embed/chat.js` answers 403). Confirm that is intended; when enabling it, set
   `NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS` to the customer's domains, not `*` (owner decision 2026-12-06).
2. A prod test account (or a staging project) to run the signed-in suite against the deployed site; today it ran only
   against a local Supabase stack.
3. Approve a paid live check (written estimate first, under $3) for real upload and ingest, the sources panel,
   `source_images` and AI titles.
4. Stripe/Polar test-mode keys for a checkout check, or accept checkout as unverified.
5. After the five branches deploy: re-run `live.cjs` on prod to confirm D-5 (the 401s come from the multi-tenant
   workspace effect, which the local single-tenant build does not run).
6. Real Safari: the iPhone 15 runs use Chromium with the iPhone profile; a WebKit or device check is still open.

## Harness changes this run (on verify/customer-site)

- `lib.cjs` `submit()`: Enter on desktop, the Send button on phones (touch Enter is a newline since
  fix/chat-input-send-paste); `enter-sends` asserts the newline on phones.
- `signed-in.cjs`: documents check activates admin through Settings -> Admin and opens Stored Documents; the drawer
  check polls before opening the sidebar (fixes the phone rename tap timeout).
- `live.cjs`: stays checks for `/pricing-stripe`, `/embed/window`, `/embed/demo`.

Evidence: `.planning/verify/prod-2026-12-07/<device>/` (prod screenshots and JSON); local runs under
`artifacts/verify-myrag/` (git-ignored).
