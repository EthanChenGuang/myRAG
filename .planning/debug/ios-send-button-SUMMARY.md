# iOS: first tap on send does nothing while the keyboard is open (fix/ios-send-button)

## Symptom
iPhone, logged in, rag-med.laoxiang.app: paste a question, tap the round send button with the keyboard open, nothing happens. Dismiss the keyboard, tap again, it sends.

## Root cause
`handleSendTouchEnd` (added in merge-train-28 to fix the same report) only sent when the touchend
point fell inside `button.getBoundingClientRect()` (±8 px). With the iOS keyboard open the visual
viewport is scrolled (`visualViewport.offsetTop > 0`, the dock is placed with `--chat-kb-inset`) and
WebKit can report touch coordinates and fixed-element rects in frames that differ by that offset. The
guard then returned without `preventDefault`, so the send fell back to the synthetic click, and iOS
spends that first tap on hover: the button's tooltip turns visible on `group-hover` (opacity 0 → 1), a
content change WebKit treats as a hover-only tap, so no click is dispatched. Dismissing the keyboard
removes the offset, the guard passes and the touchend path sends, which matches the report.

## Fix (src/components/ui/chat-input.tsx)
- Tap vs drag is decided from touch deltas (touchstart → touchmove > 10 px cancels), never from
  touch-vs-rect geometry. Same touch identifier on touchend; `touchcancel` clears.
- The three tooltips in `renderButton` (send/stop, dictate, 3D) show only under `(hover: hover)`,
  so a touch device never gets a hover-only first tap. Desktop hover tooltip unchanged.
- Unchanged: mousedown `preventDefault` (keeps the textarea focused), stop while loading, Enter to
  send, voice-mode and dictate buttons.

## Evidence (Chromium, iPhone 15 emulation, local `next dev`, /api/chat stubbed; scripts not committed)
| case | before | after |
|---|---|---|
| paste (`insertFromPaste`) + real tap on send | sends | sends |
| paste + touch coordinates offset 300 px from rect (keyboard-scroll model) | touchend not prevented, no submit | prevented, submits |
| touch drag 80 px off the button | n/a | no submit, not prevented |
| tooltip opacity on `hover:none` after pointer over button | 1 | 0 |
| desktop: hover tooltip / click send / Enter send | 1 / ok / ok | 1 / ok / ok |

Regression test: `tests/ui/chat-send-tap.test.ts` (6 pass). `npx tsc --noEmit` clean; ESLint on the
file 140 problems before and after (all pre-existing, none on changed lines).

## What emulation cannot prove
No WebKit browser is installed here (Chromium only, not installed per instructions). Chromium hit-tests
and reports coordinates consistently and has no hover-content-change click suppression, so the exact
iOS coordinate frame and the hover-tap behaviour are inferred, not observed. The fix removes both
dependencies, so it holds whichever of the two was decisive on the device.

## Owner check after deploy (1 minute, iPhone)
1. Open the site, tap "Ask anything", keyboard opens.
2. Paste a question (long-press, Paste).
3. With the keyboard still open, tap the round send button once: the message must send on that tap.
4. Repeat while typing (no paste) and once with a long multi-line paste.
5. Put a finger on the send button and slide off before lifting: it must not send.

## Design skills
web-design-guidelines on the touched file: touch targets keep `touch-action: manipulation` and
`aria-label`; hover-only affordances are now gated on `(hover: hover)` (guideline: no hover-dependent
UI on touch). No visual change on desktop; no new UI.
