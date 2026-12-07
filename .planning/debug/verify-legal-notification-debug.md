---
status: resolved
trigger: legal-site verification 2026-12-07 (live read-only run on rag-leg.laoxiang.app)
branch: fix/verify-legal-notification-debug (off legal-site-release 022b1a6f)
---

# verify-legal: "NotificationSound: Ready" debug text on every page

## Symptom
Signed out, `/auth` on rag-leg.laoxiang.app: the page text (innerText, so screen readers too) contains
"NotificationSound: Ready". It sits in a fixed box at the bottom right with `opacity-0 hover:opacity-100`, so
pointer users see it when the cursor passes the corner, and assistive tech announces it on every page.
When audio needs manual activation, the activation card also shows a "Debug Info" disclosure (listener state,
AudioContext state) to customers.

## Root cause
`src/components/ui/notification-sound.tsx` (`NotificationSoundListener`, mounted by `src/app/client-layout.tsx` on
every page) renders a leftover debug element when no activation is needed, and a `<details>Debug Info</details>`
block inside the activation card.

## Evidence
- Live probe (read-only, GET only): body text of `/auth` starts with "NotificationSound: Ready".
- Failing test first: `tests/ui/notification-sound-no-debug.test.ts` (SSR markup must not contain the debug strings)
  failed on 022b1a6f, passes with the fix.

## Fix
Render `null` when no activation is needed; drop the Debug Info block. Listener behaviour (event wiring, sound)
is unchanged. Lint findings of the file are the same before and after (pre-existing).

## main
Same defect on origin/main (file identical to legal-site-release).
