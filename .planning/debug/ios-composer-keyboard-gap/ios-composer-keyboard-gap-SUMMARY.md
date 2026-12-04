---
status: resolved
slug: ios-composer-keyboard-gap
branch: fix/ios-composer-keyboard-gap
key-files:
  modified:
    - src/lib/hooks/use-chat-viewport.ts
    - tests/ui/chat-viewport-chrome.test.ts
  created:
    - tests/ui/chat-viewport-keyboard-gap.test.ts
---

# iOS Edge: composer floats ~50px above the keyboard's URL strip

## Symptom
iPhone, Microsoft Edge for iOS, Wispr Flow keyboard. With the composer focused there is an empty band of
about 50-65 CSS px between the composer card and Edge's compact URL strip above the AutoFill bar, both
on an empty chat and after typing. Unfocused layout is correct. Screenshots:
ops/orchestrator-briefs handoff/screenshots/ios-keyboard-gap/{empty,typed,unfocused}.png.

## Root cause
`keyboardChromeClearance` (35097869, raised to 88 in 463e802f) added a fixed 88px below the dock in
Edge and Firefox for iOS while a field is focused. Measured from the screenshots (3x): the send button
bottom is 19 + 88 px above the reported viewport bottom, which puts the reported bottom 31px (empty)
and 10px (typed) below the strip's top edge. The real overlap is the ~20px strip (plus measuring
error). 88px over-corrected by 57-78px. Of the 88px, 8px is dock padding and the rest is the gap.

No web API exposes the strip. `visualViewport` (height, offsetTop) is already measured and is what the
dock follows; the strip is drawn over the web view without shrinking it, so the clearance can only be
a per-browser figure. Measuring it on the device is not possible.

## Fix
- `src/lib/hooks/use-chat-viewport.ts`: the clearance is per browser. Edge gets 40px (compact strip: the
  worst measured overlap of 31px plus ~9px). Firefox for iOS keeps more, 64px (it docks its full address
  bar, ~56px; not observed on a device). Safari and Chrome for iOS: 0, as before.
- The hook re-measures 150 and 450 ms after focus and viewport resize events. Between the two
  screenshots the keyboard top moved 27px while the dock moved only 6px, which points at late keyboard
  height changes (Wispr Flow's suggestion row). The re-measure picks up a late viewport value; it cannot
  correct a viewport the browser never updates.
- CSS unchanged (`--chat-kb-chrome` is still added to the dock padding).

## Tests
- RED d7bc00aa: `tests/ui/chat-viewport-keyboard-gap.test.ts`, a viewport simulation (Safari; Edge
  compact strip with 10/20/31px overlap, unpanned and panned; Firefox tall bar 56px). On the old code
  5 of 6 tests failed on assertions (Edge gaps 65-86px, Firefox 40px).
- GREEN: same file plus the re-measure check; `tests/ui/chat-viewport-chrome.test.ts` updated for the
  per-browser constants.

## Gates run
- `npm ci --ignore-scripts`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `npx vitest run tests/ui`: 135 files, 2745 tests pass
- `node scripts/ci/check-frontend-design-summary.mjs .planning/debug/ios-composer-keyboard-gap`: exit 0, SKIP (no UI path under its rules: the hook is under src/lib/hooks)

## Simulated only
All browser cases are simulated (pure viewport model in vitest); no WebKit or device here. Not
verified on a device: Edge's exact strip height, Firefox for iOS's bar height, and whether the round-3
case (23:27, estimated 75pt overlap from emulated geometry on a pre-fix build) recurs. If it does, the
send button would sit ~16px under the strip top (button 44px tall, upper part still tappable).

## Owner check (Edge + Wispr Flow, then Safari)
1. New chat, tap "Ask anything": the card sits just above the URL strip (gap ~10-30px), whole toolbar visible.
2. Type or paste three lines: the send button stays fully above the strip; one tap sends.
3. Safari: card 8px above the keyboard, as before.

## Deferred
- In the focused screenshots the top bar is off screen although it is translated by `--chat-vv-top`;
  Edge's reported `offsetTop` does not seem to match the real pan. Cosmetic; needs on-device numbers.

## Design skills
web-design-guidelines on use-chat-viewport.ts and the `.chat-dock` CSS: no findings (layout reads in rAF,
not render; read then write per apply; safe-area inset kept when the keyboard is closed; JS measurement
needed because iOS has no CSS keyboard inset). Spacing-only change, no new UI.
