# Debug: tapping a chat row's menu in the phone drawer also presses "Use voice mode" (verify-legal-row-menu-tap-through)

status: resolved (branch fix/verify-legal-row-menu-tap-through, not deployed)
found by: live signed-in verification of rag-leg (release 1bd26d6c), iPhone 15 profile (393x659)

## Symptom
In the phone sidebar drawer, tapping "More options" on a chat row that lies over the composer's voice button opens the
row menu and also starts voice mode: the page requests `/api/livekit/token` and shows "Connection Failed" (voice is
not set up on that site, so the server answered 500 and no session started).

## Evidence (probe, voice token route blocked with 503)
- `document.elementsFromPoint` at the trigger centre: "More options" on top.
- Events: pointerdown, pointerup and touchend on "More options"; click on "Use voice mode"; one token request.
- After pointerdown, `body` is `pointer-events: none` (Radix modal dropdown) while the voice button keeps
  `pointer-events: auto`; the click the browser synthesizes after touchend is hit-tested at the same point and lands
  on the voice button behind the now inert drawer.

## Root cause
Radix DropdownMenu opens on pointerdown. On touch, the compatibility click comes after the menu has opened and made the
drawer inert, so it falls through to the element below that still accepts pointer events.

## Fix
Touch-safe trigger (`src/lib/touch-safe-menu.ts`), used by the chat row and folder row menus: a touch pointerdown is
prevented (Radix does not open on it), the menu toggles on the touchend, which is preventDefault-ed (no compatibility
click is synthesized) and stopped at the trigger (the row's own tap handler would select the chat and close the
drawer). A touch that moved more than 10 px (scroll) toggles nothing. Mouse and keyboard keep the Radix behaviour.
First attempt (open on click) was dropped: in Chromium a prevented touch pointerdown suppresses the click, so the
menu never opened (seen on the local build).

## Test
- RED: `tests/ui/row-menu-tap-through.test.ts` (RED commit: module missing); GREEN 4/4 with
  `tests/ui/chat-row-menu-touch.test.ts` 3/3.
- Running app (local build of this branch, stub Supabase, 14 stubbed sidebar rows, voice token route counted):
  iPhone 15: events pointerdown/touchstart/touchend on "More options", no click, menu open, 0 token requests
  (trigger 16 px from the voice button); Pixel 7: same, 0 token requests; desktop: mouse click and keyboard Enter
  open the menu. Before the fix (live release): click landed on "Use voice mode", 1 token request.
- Gates: full `tsc --noEmit` 0 errors; full vitest run not finished (stopped at handover); `npm run typecheck:new` clean; check-language-literals, check-zod-isolation,
  check-rag-boundary, check-settings-classification exit 0.
- main: same defect (no touch handling on the row triggers).
