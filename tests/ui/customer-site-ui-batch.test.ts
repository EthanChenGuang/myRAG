import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeTitlePure } from '@/lib/utils/sanitize-title';

const root = path.resolve(__dirname, '../..');
const sidebar = readFileSync(path.join(root, 'src/components/ui/sidebar.tsx'), 'utf8');
const dashboard = readFileSync(path.join(root, 'src/components/ui/document-dashboard.tsx'), 'utf8');

describe('sidebar chat titles keep the case they were typed in', () => {
  it('does not title-case a statement', () => {
    expect(sanitizeTitlePure('notes on the quarterly plan')).toBe('notes on the quarterly plan');
    expect(sanitizeTitlePure('iPhone setup for a new device')).toBe('iPhone setup for a new device');
  });

  it('does not recase a question', () => {
    expect(sanitizeTitlePure('what does the lantern module export?')).toBe('what does the lantern module export?');
  });

  it('still strips markdown and falls back to New Chat', () => {
    expect(sanitizeTitlePure('a **bold** title')).toBe('a bold title');
    expect(sanitizeTitlePure('')).toBe('New Chat');
  });
});

describe('document dashboard trigger', () => {
  it('has an accessible name in both trigger variants', () => {
    const triggers = dashboard.split('ref={triggerRef}').slice(1).map((part) => part.slice(0, part.indexOf('</button>')));
    expect(triggers).toHaveLength(2);
    for (const trigger of triggers) {
      expect(trigger).toMatch(/aria-label=\{/);
      expect(trigger).toMatch(/<HardDriveUpload[^>]*aria-hidden="true"/);
    }
  });
});

describe('document list on phones', () => {
  it('row action buttons grow to a touch-sized target on coarse pointers', () => {
    const rowButtons = dashboard.match(/className="h-7 w-7 flex-shrink-0[^"]*"/g) ?? [];
    expect(rowButtons.length).toBe(3);
    for (const cls of rowButtons) {
      expect(cls).toMatch(/\[@media\(pointer:coarse\)\]:h-10/);
      expect(cls).toMatch(/\[@media\(pointer:coarse\)\]:w-10/);
    }
  });

  it('hides the upload date column below sm so the delete column stays on screen', () => {
    const dateHead = dashboard.slice(dashboard.lastIndexOf('<TableHead', dashboard.indexOf("{t('uploadDate')}")), dashboard.indexOf("{t('uploadDate')}"));
    expect(dateHead).toMatch(/hidden sm:table-cell/);
    const dateCells = dashboard.match(/<TableCell className="hidden sm:table-cell[^"]*"/g) ?? [];
    expect(dateCells.length).toBe(2);
  });

  it('the non-admin table scrolls sideways instead of clipping the actions column', () => {
    expect(dashboard).not.toMatch(/: "h-full overflow-y-auto overflow-x-hidden/);
  });
});

describe('signed-out sidebar makes no chat or folder request', () => {
  it('gates both load effects on a signed-in user', () => {
    expect(sidebar).toMatch(/const canLoadChats = !authEnabled \|\| !!authUser;/);
    const orgEffect = sidebar.slice(sidebar.indexOf('// IMPORTANT: Refetch chats immediately'), sidebar.indexOf('// Simplified initial load'));
    expect(orgEffect).toMatch(/if \(!canLoadChats\) return;/);
    const openEffect = sidebar.slice(sidebar.indexOf('// Simplified initial load'), sidebar.indexOf('// Initialize all folders'));
    expect(openEffect.indexOf('if (!canLoadChats)')).toBeGreaterThan(-1);
    expect(openEffect.indexOf('if (!canLoadChats)')).toBeLessThan(openEffect.indexOf('fetchFolders()'));
  });
});
