import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

/**
 * verify-legal (2026-12-07): the coarse-pointer 44 px touch-target rules drew the auth "Remember me" checkbox as a
 * 44x44 empty box on phones. Checkboxes and radios keep their own size (their label is the tap target).
 */
const css = readFileSync('src/app/globals.css', 'utf8');

function touchTargetSelectors(): string[] {
  const out: string[] = [];
  const re = /([^{}]+)\{[^{}]*min-height:\s*44px;[^{}]*min-width:\s*44px;[^{}]*\}/g;
  for (const m of css.matchAll(re)) out.push(m[1]);
  return out;
}

describe('coarse-pointer touch targets', () => {
  test('the 44 px minimum is not applied to checkboxes or radios', () => {
    const lists = touchTargetSelectors();
    expect(lists.length).toBeGreaterThan(0);
    for (const list of lists) {
      const selectors = list.split(',').map((s) => s.replace(/\/\*[\s\S]*?\*\//g, '').trim()).filter(Boolean);
      for (const sel of selectors) {
        if (/^input\b/.test(sel)) {
          expect(sel, `selector "${sel}" also matches checkboxes`).toMatch(/:not\(\[type="checkbox"\]\)/);
          expect(sel, `selector "${sel}" also matches radios`).toMatch(/:not\(\[type="radio"\]\)/);
        }
      }
    }
  });
});
