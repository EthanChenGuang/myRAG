export interface ImeKeyEventLike {
  key?: string;
  keyCode?: number;
  nativeEvent?: { isComposing?: boolean };
}

/**
 * True while an input method (Chinese, Japanese, Korean...) is composing. The Enter that confirms a candidate must
 * not send or commit. Safari reports the keydown that ends a composition with isComposing false but keyCode 229.
 */
export function isImeComposing(e: ImeKeyEventLike): boolean {
  return Boolean(e.nativeEvent?.isComposing) || e.keyCode === 229;
}
