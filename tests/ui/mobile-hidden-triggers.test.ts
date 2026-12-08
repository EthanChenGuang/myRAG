import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Phones listed Share and Upload document twice: the off-screen trigger copies stayed in the accessibility tree and tab order.
describe('mobile toolbar hidden triggers', () => {
  const toolbar = readFileSync('src/components/ui/mobile-toolbar-fixed.tsx', 'utf8');
  const container = toolbar.slice(toolbar.indexOf('{/* Hidden buttons'), toolbar.indexOf('<div data-mobile-share-trigger>'));

  it('the trigger container is hidden from assistive technology and the tab order', () => {
    expect(container).toContain('aria-hidden="true"');
    expect(container).toMatch(/visibility:\s*'hidden'/);
  });

  it('the menu still opens the dialogs by clicking the hidden triggers', () => {
    expect(toolbar).toContain("document.querySelector('[data-mobile-share-trigger] button')");
    expect(toolbar).toContain("document.querySelector('[data-mobile-documents-trigger] button')");
  });
});
