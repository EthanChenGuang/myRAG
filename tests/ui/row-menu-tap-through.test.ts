import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { touchSafeMenuTrigger } from '@/lib/touch-safe-menu';

const root = path.resolve(__dirname, '../..');
const sidebar = readFileSync(path.join(root, 'src/components/ui/sidebar.tsx'), 'utf8');

// A Radix dropdown opens on pointerdown and sets body pointer-events:none. On a touch screen the browser then
// synthesizes the click at the same point, which skips the now inert drawer and lands on whatever below keeps
// pointer-events:auto: in the phone drawer, the composer's "Use voice mode" button (found by the live verification
// on the iPhone 15 profile: pointerdown/pointerup/touchend on "More options", click on "Use voice mode").
function pointer(pointerType: string) {
  return { pointerType, button: 0, preventDefault: vi.fn() };
}

describe('touch-safe menu trigger', () => {
  it('a touch tap opens the menu on click, not on pointerdown', () => {
    let open = false;
    const setOpen = vi.fn((v: boolean) => { open = v; });
    const t = touchSafeMenuTrigger({ touch: false }, () => open, setOpen);
    const down = pointer('touch');
    t.onPointerDown(down);
    expect(down.preventDefault).toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
    t.onClick();
    expect(setOpen).toHaveBeenCalledWith(true);
    t.onPointerDown(pointer('touch'));
    t.onClick();
    expect(setOpen).toHaveBeenLastCalledWith(false);
  });

  it('a mouse press keeps the default Radix pointerdown behaviour', () => {
    const setOpen = vi.fn();
    const t = touchSafeMenuTrigger({ touch: false }, () => false, setOpen);
    const down = pointer('mouse');
    t.onPointerDown(down);
    t.onClick();
    expect(down.preventDefault).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });
});

describe('sidebar row menus', () => {
  it('the chat row and folder row menu triggers both use the touch-safe trigger', () => {
    const uses = sidebar.match(/touchSafeMenuTrigger\(/g) || [];
    expect(uses.length).toBeGreaterThanOrEqual(2);
  });
});
