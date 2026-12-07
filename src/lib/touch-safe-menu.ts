/**
 * Radix dropdowns open on pointerdown and make the rest of the page inert (body pointer-events: none). On a touch
 * screen the browser then synthesizes a click at the same point, which skips the inert page and lands on any element
 * below that keeps pointer-events: auto (in the phone drawer: the composer's voice button). For touch, open on the
 * click instead: prevent the Radix pointerdown and toggle when the click arrives on the trigger. Mouse and keyboard
 * keep the Radix behaviour.
 */
export function touchSafeMenuTrigger(
  state: { touch: boolean },
  isOpen: () => boolean,
  setOpen: (open: boolean) => void,
) {
  return {
    onPointerDown(event: { pointerType: string; preventDefault(): void }) {
      state.touch = event.pointerType === 'touch' || event.pointerType === 'pen';
      if (state.touch) event.preventDefault();
    },
    onClick() {
      if (!state.touch) return;
      state.touch = false;
      setOpen(!isOpen());
    },
  };
}
