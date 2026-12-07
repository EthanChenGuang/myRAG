# verify-medical-debug-badge

status: resolved (fix on branch, not deployed)
found by: medical-site verification 2026-12-07 (verify-myrag `live.cjs no-debug-text`, `pages.cjs no-debug-text`)
branch: fix/verify-medical-debug-badge off medical-site-release a6d49ca5

## Symptom
Every page of rag-med.laoxiang.app (production a6d49ca5) carries a `NotificationSound: Ready` element: a fixed
104x20 px box at the bottom right, `opacity-0`, shown on hover, reachable by screen readers and taking pointer events.
When audio needs a user gesture, the "Enable Audio Notifications" prompt also shows a "Debug Info" disclosure
(listeners, AudioContext state, last event time).

## Evidence
- Live, signed out, desktop / iPhone 15 / Pixel 7: `no-debug-text` FAIL, text node `NotificationSound: Ready`
  (`.planning/verify/medical-site/live/<device>/live.json` on verify/medical-site).
- Local build of a6d49ca5 (stub Supabase, multi-tenant): same FAIL.

## Root cause
`src/components/ui/notification-sound.tsx` (`NotificationSoundListener`, mounted in `src/app/client-layout.tsx`)
returns a "minimal debug element" in its ready state and renders the debug state in the activation prompt. Leftover
development UI, never gated.

## Fix
Ready state renders `null`; the debug disclosure and the debug state it read are removed. Listener registration,
sound playback and the activation prompt are unchanged.

## Tests
- RED 88bd07f8 `tests/ui/notification-sound-no-debug.test.ts` (render is empty; no debug strings) — both fail.
- GREEN 1b6881d8 — 2/2 pass; `tsc --noEmit` 0 errors; eslint on the file: same 3 pre-existing errors as before.
- Built app with the fix (local, stub Supabase, multi-tenant): `pages.cjs` 14/14 on desktop, Pixel 7, iPhone 15;
  `chat-composer.cjs` 21/21 on Pixel 7 and iPhone 15; `shell.cjs` 17/17 on desktop.

## main
origin/main has the same component body (`NotificationSound: Ready` present): same defect. The fix commit applies to
main unchanged (file identical apart from this change).
