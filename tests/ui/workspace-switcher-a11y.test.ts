import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nextMenuIndex } from '@/components/organization-switcher-keys';

const src = readFileSync('src/components/organization-switcher.tsx', 'utf8');

// Legal re-verification: the workspace switcher trigger had no aria-haspopup/aria-expanded and its items no menu roles.
describe('workspace switcher accessibility', () => {
  it('the trigger announces a menu and its state', () => {
    expect(src).toContain('aria-haspopup="menu"');
    expect(src).toContain('aria-expanded={isOpen}');
    expect(src).toContain('aria-controls={menuId}');
  });

  it('the list is a menu of radio items with aria-checked', () => {
    expect(src).toContain('role="menu"');
    expect((src.match(/\srole="menuitemradio"/g) ?? []).length).toBe(3);
    expect(src).toContain('aria-checked={isPersonalMode}');
    expect(src).toContain('aria-checked={current?.id === org.id}');
  });

  it('settings and create entries are menu items with localized names', () => {
    expect((src.match(/\srole="menuitem"/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(src).not.toContain('title="Workspace Settings"');
    expect(src).toContain('onKeyDown={handleMenuKeyDown}');
  });

  it('arrow, Home and End keys move between items and wrap', () => {
    expect(nextMenuIndex('ArrowDown', 0, 3)).toBe(1);
    expect(nextMenuIndex('ArrowDown', 2, 3)).toBe(0);
    expect(nextMenuIndex('ArrowUp', 0, 3)).toBe(2);
    expect(nextMenuIndex('Home', 2, 3)).toBe(0);
    expect(nextMenuIndex('End', 0, 3)).toBe(2);
    expect(nextMenuIndex('a', 1, 3)).toBeNull();
    expect(nextMenuIndex('ArrowDown', -1, 0)).toBeNull();
  });
});
