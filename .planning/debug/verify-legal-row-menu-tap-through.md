# Debug: tapping a chat row's menu in the phone drawer also presses "Use voice mode" (verify-legal-row-menu-tap-through)

status: investigating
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
Touch-safe trigger (`src/lib/touch-safe-menu.ts`): on a touch pointerdown, prevent Radix from opening; open/close on
the click instead, which then lands on the trigger itself. Mouse and keyboard keep the Radix behaviour. Used by the
chat row and folder row menus.

## Test
RED: `tests/ui/row-menu-tap-through.test.ts`. Running app: verify-myrag `live-signed-in.cjs` row-menu checks on the
iPhone 15 profile with the token request recorded.
