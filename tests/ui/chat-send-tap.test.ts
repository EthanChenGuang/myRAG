import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('send button on touch screens', () => {
  const src = read('src/components/ui/chat-input.tsx');
  const button = src.slice(src.indexOf('type={parentIsLoading ? "button" : "submit"}'), src.lastIndexOf('"chat-send-button'));

  it('keeps the textarea focused while the button is pressed', () => {
    expect(button).toMatch(/onMouseDown=\{keepComposerFocus\}/);
    expect(src).toMatch(/const keepComposerFocus = \(e: React\.MouseEvent\) => \{\s*e\.preventDefault\(\);/);
  });

  it('sends on touchend instead of waiting for a click the keyboard can swallow', () => {
    expect(button).toMatch(/onTouchEnd=\{handleSendTouchEnd\}/);
    const handler = src.slice(src.indexOf('const handleSendTouchEnd'), src.indexOf('const handleButtonClick'));
    expect(handler).toMatch(/e\.preventDefault\(\)/);
    expect(handler).toMatch(/button\.form\?\.requestSubmit\(\)/);
    expect(handler).toMatch(/handleStop\?\.\(\)/);
  });

  it('decides tap vs drag from touch deltas, not touch-vs-rect geometry the iOS keyboard offsets', () => {
    expect(button).toMatch(/onTouchStart=\{handleSendTouchStart\}/);
    expect(button).toMatch(/onTouchMove=\{handleSendTouchMove\}/);
    const handlers = src.slice(src.indexOf('const handleSendTouchStart'), src.indexOf('const handleButtonClick'));
    expect(handlers).not.toMatch(/getBoundingClientRect/);
    expect(handlers).toMatch(/start\.moved = true/);
  });

  it('shows the hover tooltips only on devices that hover, so iOS never spends the first tap on hover', () => {
    const render = src.slice(src.indexOf('const renderButton = () => {'), src.indexOf('const handleWebSearchToggle'));
    expect(render).not.toMatch(/(?<!\]:)group-hover:opacity-100/);
    expect(render.match(/\[@media\(hover:hover\)\]:group-hover:opacity-100/g)?.length).toBe(3);
  });
});

describe('thinking indicator', () => {
  it('replaces the bouncing dots with an announced, localized status', () => {
    const msg = read('src/components/ui/chat-message.tsx');
    expect(msg).toMatch(/<ThinkingIndicator \/>/);
    const comp = read('src/components/ui/thinking-indicator.tsx');
    expect(comp).toMatch(/role="status"/);
    expect(comp).toMatch(/'answeringStatus' : 'searchingStatus'/);
  });

  it('stops animating for reduced motion', () => {
    const css = read('src/app/chat-shell.css');
    const block = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(block).toMatch(/\.chat-thinking-dots > span \{ animation: none/);
    expect(block).toMatch(/\.chat-thinking-label/);
  });
});
