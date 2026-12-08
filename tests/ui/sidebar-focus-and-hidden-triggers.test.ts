import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

// Verify 2026-12-08 (medical): the focusable chat row had no visible focus ring, and the off-screen "Share chat"
// trigger of the phone toolbar stayed in the accessibility tree and the tab order.
describe('keyboard focus and hidden toolbar triggers', () => {
  it('the focusable chat row shows a visible focus ring', () => {
    const sidebar = read('src/components/ui/sidebar.tsx');
    const row = sidebar.slice(sidebar.indexOf('role="button"'), sidebar.indexOf('"chat-item-hover"'));
    expect(row).toMatch(/tabIndex=\{isEditing \? -1 : 0\}/);
    expect(row).toMatch(/focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-\[#FF6417\]/);
  });

  it('the off-screen trigger container of the phone toolbar is inert', () => {
    const toolbar = read('src/components/ui/mobile-toolbar-fixed.tsx');
    expect(toolbar).toMatch(/<div inert aria-hidden="true" style=\{\{ position: 'fixed', top: '-9999px', left: '-9999px', visibility: 'hidden' \}\}>\s*<div data-mobile-share-trigger>/);
  });
});
