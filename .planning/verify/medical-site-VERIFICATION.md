# Medical site verification (rag-med.laoxiang.app)

Date 2026-12-07. Target: Vercel project rag-med, production branch medical-site-release, live deployment
a6d49ca5 (checked through the Vercel API: READY, created 2026-12-06 23:36Z). Branch: verify/medical-site.

## How it was verified

- Harness: `verify-myrag` skill copied from verify/customer-site (Playwright, preinstalled Chromium), with three changes
  made here: phone checks send by tapping Send (this release makes Enter a newline on touch keyboards, 9e204b31),
  `launch.sh` takes `VERIFY_DEPLOYMENT_MODE`, and a new check `no-debug-text` (live and local).
- pstack skills used: `maintain-verification-skill` (source/live reconcile, triage of app bug vs harness drift),
  `principle-prove-it-works` and `tdd` (RED test committed before the fix).
- Live: `live.cjs`, read-only (every non-GET request is aborted), signed out, desktop 1280x800, iPhone 15, Pixel 7.
  No account, no sign-in, no upload, no write. One page load per check.
- Local: `next build` of a6d49ca5 with the live site's public settings (`NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`;
  values read for the two public flags only, secrets never read), stub Supabase, `/api/chat` and `/api/embed/chat`
  answered by canned streams. Model calls: 0. Paid spend: $0.
- Fixed: the same build plus fix/verify-medical-debug-badge.
- Evidence: `.planning/verify/medical-site/{live,local,fixed}/<device>/*.json`, live screenshots.

## Feature x device matrix

P = pass, F = fail, NV = not verified (reason in the last column). Local = a6d49ca5 local build; Live = production.

| Feature | Desktop | iPhone 15 | Pixel 7 | Where | Notes |
|---|---|---|---|---|---|
| Signed-out `/` redirects to /auth | P | P | P | live | |
| Sign-in page renders, typing, paste, IME Enter does not submit | P | P | P | live + local | |
| Wrong password shows an error; empty submit blocked | P | P | P | local | |
| Sign-up, verify-email pages | P | P | P | live + local | |
| Pricing, pricing-stripe pages | P | P | P | live + local | checkout not run (creates sessions) |
| Shared chat, unknown id: friendly page | P | P | P | live + local | |
| Source unavailable page, 404 | P | P | P | live + local | |
| Theme: first visit follows OS; stored choice wins; toggle | P | P | P | live (first visit) + local | |
| No debug UI in customer pages | F | F | F | live + local | defect 1; fixed build P on all three |
| Composer: send, Enter (desktop) / Enter = newline (touch), Shift+Enter, whitespace | P | P | P | local | |
| Composer: IME Enter, Chinese round trip, paste, 15k-character paste | P | P | P | local | |
| Composer: follow-up after a fast answer, answer with status words, stop, type while streaming | P | P | P | local | |
| Composer: server error then retry, copy answer, long unbroken answer, long conversation scroll | P | P | P | local | |
| Composer: keyboard open keeps it visible, Send tap target | n/a | P | P | local | desktop: not applicable |
| Model picker reaches the request | P | P | P | local | |
| Sidebar open/close, drawer dismiss, New chat | P | P | P | local | |
| Incognito, account menu by keyboard, settings open/close/Escape, settings fits phone | P | P | P | local | |
| Language switch (zh) | P | P | P | local | no Italian UI exists: owner item 1 |
| Web search toggle reaches the request | P | P | P | local | |
| Upload menu entries; image mode toggle; voice entry | P | P | P | local | entries only; upload, generation and voice not run |
| Embed window and widget script | P | P | P | local | live: embed disabled on this site (`/embed/chat.js` 403): owner item 3 |
| Sign in with a real account; history persist/rename/delete; share link; folders; documents list/delete; sign out | NV | NV | NV | - | blocked: local Supabase stack could not be installed (below) |
| Multi-tenant UI (workspace switcher, team uploads, access groups) | NV | NV | NV | - | needs a signed-in user; same block |
| Sources panel, `source_images`, citations with real retrieval | NV | NV | NV | - | needs data + retrieval; same block |

Totals. Live: 17 of 18 checks pass on each device (the failure is defect 1). Local a6d49ca5: pages 13/13,
chat-composer 21/21, shell 17/17, embed 8/8 on each device, plus `no-debug-text` F. Fixed build: pages 14/14 on all
three devices, chat-composer 21/21 (Pixel 7, iPhone 15), shell 17/17 (desktop).

## Defects

1. **Debug badge and debug details in customer pages** — `NotificationSoundListener` renders a fixed, invisible
   `NotificationSound: Ready` box at the bottom right of every page (screen readers read it, hover shows it, it takes
   pointer events) and a "Debug Info" disclosure in the audio activation prompt.
   Record `.planning/debug/verify-medical-debug-badge.md`. Branch `fix/verify-medical-debug-badge`:
   88bd07f8 (RED test), 1b6881d8 (fix), 1d0a0a04 (record). **main: same defect** (file identical; the fix applies
   unchanged). Not deployed.

Low-impact observation, not fixed: a signed-out visit to `/auth` makes `GET /api/chats` and `GET /api/folders`, both
401 (handled by the store, which shows an empty list; two console errors). The fix would gate the sidebar's fetches on a
session; low value, left as a backlog item.

## Blocked

Signed-in flows on a local Supabase stack: installing the Supabase CLI (`npx supabase`, then a pinned
`supabase@3.5.0` in a scratch directory) was refused twice by this session's permission classifier. I did not work
around it. Docker itself runs here. To unblock: allow the pinned CLI install, or give a staging project with a throwaway
user; then run `signed-in.cjs` (already on this branch, sends with the touch-aware helper) on the three devices.

## Owner items

1. **Italian UI.** The site serves Italian documents (`RAG_SUPPORTED_LANGUAGES=it`, primary `it`) but the interface is
   English only; there is no Italian translation (`src/translations` has no `it`). Recommendation: add an `it` UI
   translation and default the medical build to it (product and content decision; a native review is needed).
2. **Branding.** The sign-in page says "Sign in to continue to myRAG" on the medical site. Recommendation: decide the
   product name shown on this domain.
3. **Embed disabled** on this deployment (`/embed/chat.js` answers 403). Recommendation: confirm that is intended.
4. **Deploy the fix** of defect 1 to rag-med (prod deploys are owner-only) and merge it to main.
5. **Signed-in verification** needs the permission above or a staging project.
