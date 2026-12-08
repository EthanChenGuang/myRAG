import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getComposerEnterAction, isTouchKeyboardDevice, type ComposerEnterInput } from '@/lib/chat-composer-state';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

const enter: ComposerEnterInput = { key: 'Enter', shiftKey: false, composing: false, touchKeyboard: false, isResponding: false };

describe('Enter in the composer', () => {
  it('desktop: Enter sends, Shift+Enter is a newline', () => {
    expect(getComposerEnterAction(enter)).toBe('send');
    expect(getComposerEnterAction({ ...enter, shiftKey: true })).toBe('newline');
  });

  it('touch keyboard: Enter inserts a newline and never sends', () => {
    expect(getComposerEnterAction({ ...enter, touchKeyboard: true })).toBe('newline');
    expect(getComposerEnterAction({ ...enter, touchKeyboard: true, isResponding: true })).toBe('newline');
  });

  it('desktop: Enter while a response streams neither sends nor adds a newline', () => {
    expect(getComposerEnterAction({ ...enter, isResponding: true })).toBe('block');
  });

  it('an Enter that confirms an IME candidate is left alone on every device', () => {
    expect(getComposerEnterAction({ ...enter, composing: true })).toBe('ignore');
    expect(getComposerEnterAction({ ...enter, composing: true, touchKeyboard: true })).toBe('ignore');
  });

  it('other keys are ignored', () => {
    expect(getComposerEnterAction({ ...enter, key: 'a' })).toBe('ignore');
  });
});

describe('isTouchKeyboardDevice', () => {
  it('a phone or tablet with only a coarse pointer types on a soft keyboard', () => {
    expect(isTouchKeyboardDevice({ coarsePointer: true, finePointerAvailable: false, mobileUserAgent: true })).toBe(true);
    expect(isTouchKeyboardDevice({ coarsePointer: true, finePointerAvailable: false, mobileUserAgent: false })).toBe(true);
  });

  it('a desktop, or a tablet with a trackpad and keyboard attached, keeps Enter = send', () => {
    expect(isTouchKeyboardDevice({ coarsePointer: false, finePointerAvailable: true, mobileUserAgent: false })).toBe(false);
    expect(isTouchKeyboardDevice({ coarsePointer: true, finePointerAvailable: true, mobileUserAgent: false })).toBe(false);
  });

  it('a mobile user agent with a coarse primary pointer counts as touch even if a fine pointer is reported', () => {
    expect(isTouchKeyboardDevice({ coarsePointer: true, finePointerAvailable: true, mobileUserAgent: true })).toBe(true);
  });
});

describe('chat-input wiring', () => {
  const src = read('src/components/ui/chat-input.tsx');

  it('the composer keydown uses getComposerEnterAction and keeps the IME guard first', () => {
    const start = src.indexOf('const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {');
    const body = src.slice(start, start + 4000);
    expect(body.indexOf('isImeComposing(e)) return;')).toBeGreaterThan(-1);
    expect(body).toMatch(/getComposerEnterAction\(/);
  });

  it('the textarea sets enterKeyHint from the touch-keyboard detection', () => {
    expect(src).toMatch(/enterKeyHint=\{isTouchKeyboard \? 'enter' : 'send'\}/);
  });
});
