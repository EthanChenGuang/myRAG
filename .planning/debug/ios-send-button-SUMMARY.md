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

## Round 2: owner screenshot (Microsoft Edge on iOS, Wispr Flow keyboard)
New evidence from the orchestrator: the browser is Edge, not Safari. With the keyboard open, Edge docks
a compact address bar ("rag-med.laoxiang.app") directly above the keyboard. The expanded composer's
bottom row (+, model pill, wrench, send) is cut in half behind that bar, and a tap on the half-visible
send button goes to the browser, not the page.

Verification (Chromium, iPhone 15, `visualViewport.height`/`offsetTop` overridden to model the keyboard):
the dock follows the visual viewport exactly (dock bottom = visual bottom; send button 19 px above it)
for Safari, Edge and Chrome UAs, with and without a panned viewport (offsetTop 0/100/120). So
`useChatViewport` is correct for what the browser reports. The owner sees about half of the 36 px button
hidden, i.e. roughly 19 + 18 ≈ 37 px of page covered, which is about the height of Edge's compact bar.
That fits Edge drawing the bar over the web view without shrinking the visual viewport. No web API
(visualViewport, env(safe-area-inset-*), keyboard-inset-*) reports it on iOS.

Fix: `src/lib/hooks/use-chat-viewport.ts` sets `--chat-kb-chrome` to 48 px while a text field is focused
in Edge or Firefox for iOS (UA `EdgiOS/`, `FxiOS/`; both dock their address bar above the keyboard),
and 0 otherwise. `.chat-dock` adds it to its bottom padding in `src/app/chat-shell.css`. It applies
on focus, not on the computed inset, so it also covers a browser that resizes its web view (inset 0).
Safari and Chrome for iOS are unchanged (measured: dock padding 8 px, send button 19 px above the visual
bottom); Edge/Firefox: padding 56 px, send button 67 px above the visual bottom, so it clears a bar of
up to ~48 px with room to spare.

Tests: `tests/ui/chat-viewport-chrome.test.ts` (new), `tests/ui/chat-shell-layout.test.ts` updated for
the calc() padding; `tests/ui/` 129 files / 2607 tests pass; tsc clean; ESLint clean on the changed TS.

Limits: the 48 px figure comes from the screenshot geometry, not a device measurement; Chrome for iOS
is left unchanged (not confirmed either way); a browser that later reports the bar in the visual
viewport would get a ~48 px gap above the bar (cosmetic, send still tappable).

Owner check (Edge, iPhone): tap "Ask anything", paste a question; with the keyboard (Wispr Flow) open,
the whole toolbar row including the round send button must sit fully above Edge's address bar; tap send
once: it sends. Repeat with the system keyboard, then quickly in Safari (no gap above the keyboard there).

## Round 3: owner screenshots 23:26 (empty) and 23:27 (3-line paste), Edge + Wispr Flow, pre-fix build
Measured from the PNG/JPEG (3x; web view starts at 48 pt, Edge bar top at 383 pt, autofill bar 402-484,
keyboard from 484):
- 23:26, empty: send bottom 364 = 383 - 19, the dock's own gap, so the dock bottom sat exactly at the bar.
  The 349-383 band is page area (the toolbar buttons are drawn whole across it), not Edge chrome.
  The page was panned (header off screen).
- 23:27, 3 lines: card top 286 and last text line ~381 give a dock bottom of ~458 pt (emulated geometry
  for the same text: card top = dock bottom - 173, last line = dock bottom - 77), i.e. 75 pt below the bar's
  top edge. The page was not panned (header in place). The whole toolbar row was hidden.
So the amount Edge's reported viewport overstates the visible area varies by state (0 to ~75 pt). 48 px
was not enough for 23:27 (send would end at 391, under the bar).

Change: `IOS_KEYBOARD_CHROME_PX` 48 → 88, still only while a text field is focused in Edge/Firefox for
iOS. I tried a pan-aware value (88 minus visualViewport.offsetTop) and rejected it: if Edge overstates the
height while the page is also panned, it would hide the row again; a fixed value has no failure case.

Emulation (iPhone, dark, same 3-line Italian text):
- 23:27 model (true visible bottom 383, Edge reports 458, no pan): card 197-362, send 307-351: card bottom
  21 pt and send bottom 32 pt above the bar.
- 23:26 model (reported = true = 383): send bottom 276, a ~107 pt gap above the bar (cosmetic, accepted).
- Safari (383): unchanged, padding 8 px, card bottom 375, send bottom 364.
Tests: `tests/ui/` 129 files pass; tsc clean; ESLint clean on changed TS.

Owner acceptance (Edge, Wispr Flow): paste the 3-line question; the whole toolbar row including send is
above Edge's address bar and one tap sends. Safari: no extra gap above the keyboard.

## Design skills
web-design-guidelines on the touched file: touch targets keep `touch-action: manipulation` and
`aria-label`; hover-only affordances are now gated on `(hover: hover)` (guideline: no hover-dependent
UI on touch). No visual change on desktop; no new UI.
