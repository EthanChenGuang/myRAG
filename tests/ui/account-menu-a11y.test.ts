import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('account menu and settings dialog', () => {
  const menu = read('src/components/ui/user-menu.tsx');
  const content = menu.slice(menu.indexOf('<DropdownMenuContent'), menu.indexOf('</DropdownMenuContent>'));

  it('makes Settings and Log out real menu items, reachable by keyboard and screen readers', () => {
    expect(content).toMatch(/<DropdownMenuItem[\s\S]*?onSelect=\{handleOpenSettings\}/);
    expect(content).toMatch(/<DropdownMenuItem[\s\S]*?onSelect=\{handleSignOut\}/);
    expect(content).not.toMatch(/<div\s+onMouseEnter=\{\(\) => setHoveredItem/);
  });

  it('does not keep the closed menu mounted as a dismissable layer above the settings dialog', () => {
    expect(content).not.toMatch(/forceMount/);
  });

  it('labels the settings close button as closing the dialog, not the sidebar', () => {
    const modal = read('src/components/ui/settings/SettingsModal.tsx');
    const close = modal.slice(modal.indexOf('<DialogPrimitive.Close'), modal.indexOf('</DialogPrimitive.Close>'));
    expect(close).toMatch(/t\('close'\)/);
    expect(close).not.toMatch(/closeSidebar/);
  });
});
