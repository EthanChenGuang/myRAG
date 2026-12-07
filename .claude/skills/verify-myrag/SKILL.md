---
name: verify-myrag
description: Drive the customer-facing myRAG web app (Next.js chat UI, auth pages, embed widget) in headless Chromium with Playwright and prove behaviour with screenshots and JSON results. Use before shipping UI changes to chat input/send, sidebar, settings, auth, pricing, shared chats or the embed; to reproduce a customer report; or to run the read-only signed-out checks against a deployed URL.
---

# Verify myRAG (customer surfaces)

Plain Playwright scripts (the preinstalled Chromium; never `playwright install`) against a local `next build && next start`
wired to a stub Supabase, with `/api/chat` and `/api/embed/chat` answered by canned AI SDK v6 streams. Nothing reaches a
real database or a model, so every run is free and writes no data. A deployed URL can be checked read-only.

Read `features/README.md` for the verification matrix before driving anything; each feature file is the recipe.

## Launch

```bash
.claude/skills/verify-myrag/scripts/launch.sh            # build (~5-10 min) + stub Supabase :54399 + next start :3100
.claude/skills/verify-myrag/scripts/launch.sh --no-build # reuse .next from a previous launch.sh build
```

Ready = the script prints `[launch] ready on http://127.0.0.1:3100`. It refuses to run when `.env.local` exists (Next
would layer real keys over the stub); never read or print that file. `NEXT_PUBLIC_*` values are inlined at build time,
so a build made by anything other than `launch.sh` may point at a real project: run Doctor.

The build leaves `NEXT_PUBLIC_AUTH_ENABLED` unset, so `/` renders the chat without a session. To check the signed-out
redirect, see `features/auth.md` (prod read-only, or a second build with the flag).

## Doctor (run first whenever anything looks off)

```bash
.claude/skills/verify-myrag/scripts/doctor.sh
```

Checks: our server and stub pids are alive, `GET /` is 200, the stub answers, and the built JS references the stub URL
(not a real Supabase project). Prints the build id and commit.

## Drive

```bash
cd .claude/skills/verify-myrag/scripts
node chat-composer.cjs               # all composer checks; or name some: node chat-composer.cjs paste-long-text ime-enter-does-not-send
node shell.cjs                       # sidebar, new chat, theme, incognito, account menu, settings, language, toggles, upload, voice entry
node pages.cjs                       # every route at 1280 px and 390 px + auth form behaviour
node embed.cjs                       # embed window (contrast, send, Enter) and the widget script on /embed/demo
./run-all.sh                         # every suite on desktop, pixel7, iphone15, then summarize.cjs -> <VERIFY_OUT>/matrix.md
VERIFY_DEVICE=pixel7 node shell.cjs  # one suite on one device (desktop | pixel7 | iphone15)
VERIFY_BASE_URL=https://<deployed-host> VERIFY_DEVICE=iphone15 node live.cjs   # deployed site: read-only, signed out
```

Devices: `desktop` (Chromium 1280x800), `pixel7` (Playwright "Pixel 7"), `iphone15` (Playwright "iPhone 15" profile; WebKit
when installed, else Chromium with the same viewport, UA, touch and isMobile). Phones tap instead of click, and reach
theme/incognito through "Open toolbar", web search/generation through the composer's "MCP Tools" sheet, New chat
through the drawer. Evidence goes to `<VERIFY_OUT>/<device>/`.

`live.cjs` is the only suite for a deployed site: it aborts every non-GET request, never signs in or sends, and
reports the embed as not applicable when `/embed/chat.js` answers 403. Commit its evidence under `.planning/verify/`.

Each script runs one browser per check, prints `PASS id` / `FAIL id - reason`, exits 1 on any failure, and finishes in
under ~5 minutes (run suites in the foreground, one at a time; background jobs here die around 30 minutes).

Handles (no `data-testid` exists in the app; these are the stable ones):
- Composer: `textarea[placeholder="Ask anything"]:visible` (`lib.cjs composer()`; layouts keep a hidden twin textarea).
  The placeholder is localized (`询问任何问题` in Chinese); launch in English.
- Send / Stop: role button "Send prompt" / "Stop generating" (same element). With an empty box the send button is replaced
  by "Dictate" and "Use voice mode".
- Model pill: role button /Select AI model/; its list is `[role=menu] button` (no menuitem roles).
- Shell: "Open sidebar", "Close sidebar", "New chat", "New folder", "Toggle theme", "Use incognito chat", account button
  named "Settings" (or the user's email) then the menu entry text "Settings", "Upload file(s)", "Search" (web search),
  "Generate Image", "Video + Context", "Use voice mode".
- Auth: `#email`, `#password`, `form button[type=submit]`. Embed window: `input[placeholder^="Type your message"]`, button "Send".

Stubs: `lib.cjs stubChat(page, answers, { slowMs })` fulfils `/api/chat` POSTs in order and records each request body;
`{ status: 500 }` as an answer simulates a server failure. Mocks sit only at the HTTP boundary the browser already crosses.

## Evidence

`artifacts/verify-myrag/` (repo root; untracked): `<suite>.json` per suite (id, pass/fail, ms, note), `fail-<id>.png` for
every failed check, named screenshots for visual checks, and `matrix.md` from `summarize.cjs`. Proof standards:
- Drive the real user path (click, type, keyboard, clipboard paste); never call store setters or test-only endpoints.
- Prove side effects: the recorded `/api/chat` request body (text, model, web-search flag), not just the screen.
- A visual claim needs a computed value (contrast ratio, `scrollWidth`) or a screenshot, not a selector match.
- A check that needs data the stub cannot hold (chat history, documents, shares) is reported "not verified: needs the
  staging project", never weakened to pass.

## Cleanup

```bash
.claude/skills/verify-myrag/scripts/cleanup.sh
```

Stops only the pids `launch.sh` recorded; never kills by process name. Evidence in `artifacts/verify-myrag/` stays.

## Signed-in data paths (not covered by the stub)

Chat history persistence, rename/delete/share, the shared page with a real share, documents upload/list/delete, folders,
sources panel with real retrieval, pricing checkout. These need a staging Supabase project and a throwaway test user;
the recipes are in `features/signed-in-data.md`. Never point this harness at production data or print the service-role key.

## Maintaining

When a check fails, decide app bug vs harness drift from the screenshot first. Update the feature file and `features/README.md`
matrix in the same change as the script. Keep each new check to one user-visible claim.

## Site builds with sign-in on a local Supabase stack (legal site, 2026-12-07)

```bash
dockerd &                                   # if no daemon runs
(cd <scratch> && npx -y supabase@2 init && npx -y supabase@2 start -x studio,imgproxy,logflare,vector,supavisor,edge-runtime,mailpit,realtime)
psql <local db> -f supabase/multi-tenant-setup.sql   # then every unfolded migration in --list-migrations order, then 0410
SB_DIR=<scratch> scripts/launch-legal-local.sh       # legal-site-release settings, local API only
VERIFY_SIGNIN_EMAIL=... VERIFY_SIGNIN_PASSWORD=... VERIFY_EXPECT_OFF=web-search,image VERIFY_SITE_LANG=it node shell.cjs
```

Users are created with the local auth admin API (`*@example.invalid`), the admin by a row in `public.admin_users`; the
admin turns on admin mode in Settings → Admin like a real admin. A worktree build needs a hard-link copy of
`node_modules` (`cp -al`), not a symlink (Turbopack refuses it). Report: `.planning/verify/legal-site-VERIFICATION.md`.
