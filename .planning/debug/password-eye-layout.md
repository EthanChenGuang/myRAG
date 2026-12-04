---
status: resolved
trigger: "owner report (Edge, real device): password eye renders below the input at its left edge; a second (native) eye appears inside the field after typing; returning to the field puts the caret at the start"
created: 2026-12-04
updated: 2026-12-04
branch: fix/password-eye-layout
base: 57ebb06c (ci/merge-train-67)
---

# Debug: password eye below the field, double eye in Edge, caret at the start

## Symptoms
1. Our toggle renders under the input at its left edge (between the field and "Remember me").
2. After typing in Edge a second eye shows inside the field, about 3/4 across.
3. After leaving and returning, the native eye is gone and only ours (still misplaced) remains.
4. Refocusing the field puts the caret at the start; new characters go before the old password.

## Reproduction (Playwright, Chromium, `next dev` on /auth, 390px touch and 1280px desktop)
Before the fix: toggle `position: relative`, box at the input's left edge right under it (phone `{x:49,y:369}` under input
`{x:49,y:321,h:48}`); clicking the field near its left edge after the caret was at 0 gave `selectionStart 0`, typing `X` gave `Xabcdef`.
On 390px the input's right padding was 12px, so text ran under the icon once the icon was placed inside.
After: toggle `absolute`, 44x48 at the input's right end, vertically centred; padding-right 48px at both widths; click and touch tap
leave the caret at 6, typing gives `abcdefX`; a toggle tap keeps focus and the selection.

## Root cause
1. `src/app/globals.css` (~3933, outside the Tailwind layers, inside `@supports (-webkit-appearance: none)`) sets
   `button:not([disabled]) { position: relative; }`. Its specificity (0,1,1) beats Tailwind's `.absolute` (0,1,0), so in every
   Chromium browser (Edge included) the toggle lost `position: absolute` and flowed below the input.
2. Edge draws its own reveal button (`::-ms-reveal`) inside a password input once it has a value; nothing hid it.
3. Follows from 2: Edge shows its reveal only until the field is re-rendered/refilled, so only ours stayed.
4. Edge restores a refilled password with the caret at 0, and a click on a masked value lands the caret where clicked; nothing moved
   it to the end. Also `input[type="password"] { padding: 12px }` at ~3486 (mobile) overrode `pr-12`.

## Fix (`src/components/ui/password-input.tsx`)
- Toggle class `!absolute` (with `inset-y-0 right-0 w-11`), input `!pr-12`: the component wins over the two global rules without
  editing globals.css (other buttons rely on the global rule).
- Input `[&::-ms-reveal]:hidden [&::-ms-clear]:hidden`: Edge/IE native reveal and clear are hidden, only our eye shows. Safari's
  credentials autofill key is left alone (it is the password manager entry point, not a second eye).
- `onFocus` (caller's handler still called first): after the browser places the caret (`setTimeout 0`), a collapsed caret goes to the
  end; a non-collapsed selection is kept.
- Toggle click: the selection is read before `onToggleVisible` and restored in `requestAnimationFrame` while the input still has
  focus, for engines that reset it on a type change (Chromium keeps it; the restore is a no-op there). `pointerdown`/`mousedown`
  `preventDefault` stays, so the input keeps focus and the iOS keyboard stays open.
- aria-label, aria-pressed, aria-controls, title and the 44px target are unchanged.

## Tests
`tests/ui/password-input-toggle.test.ts`: 5 new tests, RED at 2baeedac on assertions (class `absolute` not `!absolute`, no ms-reveal
class, caret stayed `[0,0]`, raf never called), green after the fix (14 passed).
