import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { IOS_KEYBOARD_CHROME_PX, computeKeyboardInset, keyboardChromeClearance } from '@/lib/hooks/use-chat-viewport';

const ua = (token: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${token} Mobile/15E148 Safari/604.1`;

describe('composer clearance for the address bar some iOS browsers dock above the keyboard', () => {
  it('applies on Edge and Firefox for iOS only while a text field is focused', () => {
    expect(keyboardChromeClearance(ua('EdgiOS/131.0.2903.92'), true)).toBe(IOS_KEYBOARD_CHROME_PX);
    expect(keyboardChromeClearance(ua('FxiOS/140.0'), true)).toBe(IOS_KEYBOARD_CHROME_PX);
    expect(keyboardChromeClearance(ua('EdgiOS/131.0.2903.92'), false)).toBe(0);
  });

  it('is large enough for the worst owner screenshot (dock 75 pt below the bar, plus margin)', () => {
    expect(IOS_KEYBOARD_CHROME_PX).toBeGreaterThanOrEqual(83);
  });

  it('leaves Safari and Chrome for iOS as they are', () => {
    expect(keyboardChromeClearance(ua('Version/18.5'), true)).toBe(0);
    expect(keyboardChromeClearance(ua('CriOS/131.0.6778.73'), true)).toBe(0);
  });

  it('keeps the keyboard inset from the visual viewport', () => {
    expect(computeKeyboardInset({ innerHeight: 659, visualHeight: 279, visualOffsetTop: 0 })).toBe(380);
    expect(computeKeyboardInset({ innerHeight: 659, visualHeight: 279, visualOffsetTop: 120 })).toBe(260);
  });

  it('adds the clearance to the dock padding with the keyboard open and closed', () => {
    const css = readFileSync(path.resolve(__dirname, '../../src/app/chat-shell.css'), 'utf8');
    expect(css).toMatch(/html\[data-chat-keyboard='open'\] \.chat-dock \{\s*padding-bottom: calc\(8px \+ var\(--chat-kb-chrome, 0px\)\) !important;/);
    expect(css).toMatch(/padding-bottom: calc\(max\(8px, env\(safe-area-inset-bottom, 0px\)\) \+ var\(--chat-kb-chrome, 0px\)\) !important;/);
  });
});
