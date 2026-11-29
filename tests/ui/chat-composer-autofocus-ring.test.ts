import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('composer focus border on first load', () => {
  const css = read('src/app/chat-shell.css');
  const input = read('src/components/ui/chat-input.tsx');

  it('keeps the hairline border while focus came only from the mount autofocus', () => {
    expect(css).toMatch(
      /form\.chat-composer-card\[data-autofocused\]:focus-within\s*\{\s*border-color:\s*var\(--chat-hairline\);/,
    );
  });

  it('marks the card on mount autofocus and clears the mark on the first pointer or key input', () => {
    expect(input).toMatch(/data-autofocused=\{isMountAutofocused \? '' : undefined\}/);
    expect(input).toMatch(/setIsMountAutofocused\(true\);\s*textareaRef\.current\?\.focus\(\);/);
    expect(input).toMatch(/addEventListener\('pointerdown', clear/);
    expect(input).toMatch(/addEventListener\('keydown', clear/);
  });

  it('still shows the focus border for user-driven focus', () => {
    expect(css).toMatch(/form\.chat-composer-card:focus-within\s*\{\s*border-color:\s*var\(--chat-focus\);/);
  });
});
