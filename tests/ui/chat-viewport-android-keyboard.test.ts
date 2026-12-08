import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveKeyboardState, type KeyboardSample } from '@/lib/hooks/use-chat-viewport';

/*
 * Keyboard state for the composer dock (CSS px). Android Chrome with interactive-widget=resizes-content shrinks the
 * layout viewport with the keyboard, so the visual and layout viewports stay equal; edge-to-edge Chrome keeps reporting
 * the gesture/nav bar as env(safe-area-inset-bottom), which the dock adds as padding unless the keyboard counts as open.
 * Playwright, Pixel 7 profile, 48px bottom inset: card 48px above the keyboard before the fix, 8px after.
 */
const pixel: KeyboardSample = { innerHeight: 839, visualHeight: 839, visualOffsetTop: 0, baselineHeight: 839, editableFocused: false };
const iphone: KeyboardSample = { innerHeight: 664, visualHeight: 664, visualOffsetTop: 0, baselineHeight: 664, editableFocused: false };

describe('resolveKeyboardState', () => {
  it('Android resizes-content: a focused field and a layout viewport 45% shorter is an open keyboard with no inset', () => {
    expect(resolveKeyboardState({ ...pixel, innerHeight: 461, visualHeight: 461, editableFocused: true })).toEqual({ open: true, inset: 0 });
  });

  it('Android: a shorter window without a focused field (split screen, rotation) is not a keyboard', () => {
    expect(resolveKeyboardState({ ...pixel, innerHeight: 461, visualHeight: 461 })).toEqual({ open: false, inset: 0 });
  });

  it('Android: a small shrink with a focused field (URL bar hiding) is not a keyboard', () => {
    expect(resolveKeyboardState({ ...pixel, innerHeight: 783, visualHeight: 783, editableFocused: true })).toEqual({ open: false, inset: 0 });
  });

  it('iOS: the keyboard shrinks only the visual viewport; the dock rises by its height', () => {
    expect(resolveKeyboardState({ ...iphone, visualHeight: 365, editableFocused: true })).toEqual({ open: true, inset: 299 });
  });

  it('iOS: Safari panned most of the way still counts as open and the dock rises by the rest, not 0', () => {
    expect(resolveKeyboardState({ ...iphone, visualHeight: 365, visualOffsetTop: 220, editableFocused: true })).toEqual({ open: true, inset: 79 });
    expect(resolveKeyboardState({ ...iphone, visualHeight: 365, visualOffsetTop: 299, editableFocused: true })).toEqual({ open: true, inset: 0 });
  });

  it('iOS: toolbar collapse is not a keyboard', () => {
    expect(resolveKeyboardState({ ...iphone, visualHeight: 620 })).toEqual({ open: false, inset: 0 });
  });
});

describe('useChatViewport wiring', () => {
  const src = readFileSync(path.resolve(__dirname, '../../src/lib/hooks/use-chat-viewport.ts'), 'utf8');

  it('drives the dock from resolveKeyboardState with a per-width baseline height', () => {
    expect(src).toMatch(/resolveKeyboardState\(\{/);
    expect(src).toMatch(/baselineHeight/);
    expect(src).toMatch(/root\.dataset\.chatKeyboard = state\.open \? 'open' : 'closed'/);
  });
});
