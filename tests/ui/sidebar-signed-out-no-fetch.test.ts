import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sidebarDataEnabled } from '@/components/ui/sidebar-load-plan';

const root = path.resolve(__dirname, '../..');
const sidebar = readFileSync(path.join(root, 'src/components/ui/sidebar.tsx'), 'utf8');
const wrapper = readFileSync(path.join(root, 'src/components/ui/sidebar-wrapper.tsx'), 'utf8');

describe('sidebar data calls for a signed-out visitor', () => {
  it('loads chats and folders only for a signed-in user when auth is on', () => {
    expect(sidebarDataEnabled({ signedIn: false, authEnabled: true })).toBe(false);
    expect(sidebarDataEnabled({ signedIn: true, authEnabled: true })).toBe(true);
    expect(sidebarDataEnabled({ signedIn: false, authEnabled: false })).toBe(true);
  });

  it('the wrapper passes the gate and both load effects honour it', () => {
    expect(wrapper).toMatch(/dataEnabled=\{sidebarDataEnabled\(\{ signedIn: !!user, authEnabled: isAuthEnabled \}\)\}/);
    const orgEffect = sidebar.slice(sidebar.indexOf('// IMPORTANT: Refetch chats immediately when workspace/organization changes'), sidebar.indexOf('// Simplified initial load - single source of truth'));
    expect(orgEffect).toMatch(/if \(!dataEnabled\) return;/);
    const openEffect = sidebar.slice(sidebar.indexOf('// Simplified initial load - single source of truth'), sidebar.indexOf('// Initialize all folders as collapsed'));
    expect(openEffect).toMatch(/if \(plan\.fetch && dataEnabled\)/);
  });
});
