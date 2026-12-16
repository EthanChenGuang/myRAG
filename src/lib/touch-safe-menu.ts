/**
 * Radix dropdowns open on pointerdown and make the rest of the page inert (body pointer-events: none). On a touch
 * screen the browser then synthesizes a click at the same point, which skips the inert page and lands on any element
 * below that keeps pointer-events: auto (in the phone drawer: the composer's voice button). For touch, keep Radix from
 * opening on pointerdown and toggle on touchend instead, cancelling the synthesized click. A touch that moved (a
 * scroll) toggles nothing. The touchend stops at the trigger, so the row under it does not take the tap as well. Mouse and keyboard keep the Radix behaviour.
 */
const TAP_SLOP_PX = 10;

type PointerLike = { pointerType: string; clientX: number; clientY: number; preventDefault(): void };
type TouchEndLike = { changedTouches: ArrayLike<{ clientX: number; clientY: number }>; preventDefault(): void; stopPropagation(): void };

export function touchSafeMenuTrigger(
  state: { touch: boolean; x?: number; y?: number },
  isOpen: () => boolean,
  setOpen: (open: boolean) => void,
) {
  return {
    onPointerDown(event: PointerLike) {
      state.touch = event.pointerType === 'touch' || event.pointerType === 'pen';
      if (!state.touch) return;
      state.x = event.clientX;
      state.y = event.clientY;
      event.preventDefault();
    },
    onTouchEnd(event: TouchEndLike) {
      if (!state.touch) return;
      state.touch = false;
      event.stopPropagation(); // the row's own tap handler would select the chat and close the drawer
      const end = event.changedTouches[0];
      const moved = end && state.x !== undefined && state.y !== undefined
        && Math.hypot(end.clientX - state.x, end.clientY - state.y) > TAP_SLOP_PX;
      if (moved) return;
      event.preventDefault();
      setOpen(!isOpen());
    },
  };
}
