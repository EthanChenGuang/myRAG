---
debug: password-eye-layout
status: resolved
key-files:
  modified:
    - src/components/ui/password-input.tsx
    - tests/ui/password-input-toggle.test.ts
---

# Password eye layout, native reveal and caret: SUMMARY

Record: `.planning/debug/password-eye-layout.md`.

## Changes
- Toggle pinned inside the field at the right end (`!absolute`; the unlayered `button:not([disabled]) { position: relative }` in
  globals.css had pushed it below the input); input `!pr-12` against the mobile `padding: 12px` rule.
- Edge native reveal/clear hidden (`::-ms-reveal`, `::-ms-clear`).
- Focus moves a collapsed caret to the end; the toggle keeps the selection across the type change.

## Design skills
| Skill | Outcome |
|-------|---------|
| frontend-design | n/a: fix to an existing control's placement; no new surface |
| Impeccable | n/a: no new surface; placement, padding, caret checked in Playwright at 390px touch and 1280px |
| web-design-guidelines | pass on src/components/ui/password-input.tsx: icon button keeps aria-label/aria-pressed/aria-controls, decorative icon aria-hidden, focus-visible ring, 44x48 target, touch-action manipulation, no text under the icon (48px right padding), one reveal control only |

## Deferred
- `src/app/globals.css` `button:not([disabled]) { position: relative }` (unlayered) overrides `.absolute` on every button in Chromium; other absolutely positioned buttons may be affected. Not changed here (broad blast radius).
