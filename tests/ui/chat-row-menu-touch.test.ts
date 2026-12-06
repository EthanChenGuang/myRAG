import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const sidebar = readFileSync(path.join(root, 'src/components/ui/sidebar.tsx'), 'utf8');

// The chat row's menu (rename, delete, pin, move) was a nameless button with opacity-0 until hover: invisible on
// phones and tablets, which have no hover, and invisible when reached with the keyboard.
describe('chat row menu trigger', () => {
  const start = sidebar.indexOf('<DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>');
  const trigger = sidebar.slice(start, sidebar.indexOf('</DropdownMenuTrigger>', start));

  it('is visible on touch screens and on keyboard focus', () => {
    expect(trigger).toMatch(/\[@media\(hover:none\)\]:opacity-100/);
    expect(trigger).toMatch(/focus-visible:opacity-100/);
  });

  it('has an accessible name', () => {
    expect(trigger).toMatch(/aria-label="More options"/);
  });

  it('the folder row menu trigger is visible on touch screens and on keyboard focus too', () => {
    const at = sidebar.indexOf("onMouseEnter={() => setHoveredItem('folder-menu-trigger')}");
    const folder = sidebar.slice(sidebar.lastIndexOf('className={cn(', at), at);
    expect(folder).toMatch(/\[@media\(hover:none\)\]:opacity-100/);
    expect(folder).toMatch(/focus-visible:opacity-100/);
  });
});
