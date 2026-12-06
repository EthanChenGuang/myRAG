export interface ImeKeyEventLike {
  key?: string;
  keyCode?: number;
  nativeEvent?: { isComposing?: boolean };
}

export function isImeComposing(_e: ImeKeyEventLike): boolean {
  return false;
}
