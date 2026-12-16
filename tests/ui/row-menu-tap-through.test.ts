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
const down = (pointerType: string, x = 100, y = 100) => ({ pointerType, clientX: x, clientY: y, preventDefault: vi.fn() });
const up = (x = 100, y = 100) => ({ changedTouches: [{ clientX: x, clientY: y }], preventDefault: vi.fn(), stopPropagation: vi.fn() });

describe('touch-safe menu trigger', () => {
  it('a touch tap opens on touchend and cancels the synthesized click', () => {
    let open = false;
    const setOpen = vi.fn((v: boolean) => { open = v; });
    const t = touchSafeMenuTrigger({ touch: false }, () => open, setOpen);
    const d = down('touch');
    t.onPointerDown(d);
    expect(d.preventDefault).toHaveBeenCalled(); // Radix does not open on pointerdown
    expect(setOpen).not.toHaveBeenCalled();
    const u = up();
    t.onTouchEnd(u);
    expect(u.preventDefault).toHaveBeenCalled(); // no click is synthesized afterwards
    expect(u.stopPropagation).toHaveBeenCalled(); // the row does not also select the chat
    expect(setOpen).toHaveBeenCalledWith(true);
    t.onPointerDown(down('touch'));
    t.onTouchEnd(up());
    expect(setOpen).toHaveBeenLastCalledWith(false);
  });

  it('a touch that scrolls toggles nothing', () => {
    const setOpen = vi.fn();
    const t = touchSafeMenuTrigger({ touch: false }, () => false, setOpen);
    t.onPointerDown(down('touch', 100, 100));
    const u = up(100, 160);
    t.onTouchEnd(u);
    expect(setOpen).not.toHaveBeenCalled();
    expect(u.preventDefault).not.toHaveBeenCalled();
  });

  it('a mouse press keeps the default Radix pointerdown behaviour', () => {
    const setOpen = vi.fn();
    const t = touchSafeMenuTrigger({ touch: false }, () => false, setOpen);
    const d = down('mouse');
    t.onPointerDown(d);
    expect(d.preventDefault).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });
});

describe('sidebar row menus', () => {
  it('the chat row and folder row menu triggers both use the touch-safe trigger', () => {
    expect((sidebar.match(/touchSafeMenuTrigger\(/g) || []).length).toBeGreaterThanOrEqual(2);
    expect((sidebar.match(/onTouchEnd=\{[^}]*menuTouch\.onTouchEnd/g) || []).length).toBe(2);
  });
});
