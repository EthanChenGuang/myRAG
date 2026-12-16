---
status: resolved
trigger: legal-site verification 2026-12-07 (live read-only run on rag-leg.laoxiang.app, iPhone 15 and Pixel 7)
branch: fix/verify-legal-checkbox-size (off legal-site-release 022b1a6f)
---

# verify-legal: "Remember me" checkbox drawn as a 44x44 empty box on phones

## Symptom
On `/auth` with a touch screen (Playwright "iPhone 15" and "Pixel 7" profiles) the "Remember me for 14 days" checkbox
is a 44x44 px outlined square next to its label; on desktop it is 16x16. Live and local build agree
(harness check `auth-remember-checkbox-normal-size` in live.cjs and pages.cjs).

## Root cause
`src/app/globals.css` has two coarse-pointer touch-target rules (`@media (pointer: coarse)` and
`@media (max-width: 640px) and (pointer: coarse)`) that give every `input` `min-height`/`min-width: 44px`.
That includes checkboxes and radios, which then render at 44 px regardless of their `h-4 w-4` classes.

## Fix
The two rules select `input:not([type="checkbox"]):not([type="radio"])`; text inputs, buttons and selects keep the
44 px minimum. The checkbox's label (`htmlFor`) stays its tap target.

## Evidence
- Test first: `tests/ui/touch-target-checkbox.test.ts` failed on 022b1a6f (bare `input` in the 44 px rules), passes with the fix.
- Build of this branch against the local Supabase stack: checkbox 16x16 on desktop, Pixel 7 and iPhone 15; `auth` and
  `auth-wrong-password-shows-error` still pass on all three.

## main
Same defect on origin/main (globals.css rules identical).
