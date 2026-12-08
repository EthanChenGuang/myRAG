import { isImeComposing, type ImeKeyEventLike } from '@/lib/ime-composition';

type PreventableKey = ImeKeyEventLike & { preventDefault: () => void };
type Preventable = { preventDefault: () => void };

/**
 * Key and blur handlers of an inline rename field: Enter and blur commit, Escape cancels, an empty name on blur cancels.
 * `settled` (reset when editing starts) keeps the blur that follows Enter or Escape from committing a second time.
 */
export function renameInputHandlers<E extends Preventable>(
  settled: { current: boolean },
  value: string,
  submit: (e: E) => void,
  cancel: () => void,
) {
  return {
    onKeyDown: (e: PreventableKey) => {
      if (isImeComposing(e)) return;
      if (e.key === 'Escape') {
        settled.current = true;
        cancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (value.trim()) settled.current = true;
        submit(e as unknown as E);
      }
    },
    onBlur: (e: E) => {
      if (settled.current) return;
      settled.current = true;
      if (value.trim()) submit(e);
      else cancel();
    },
  };
}
