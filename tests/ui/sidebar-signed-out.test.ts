import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as plan from '@/components/ui/sidebar-load-plan';

const root = path.resolve(__dirname, '../..');
const wrapper = readFileSync(path.join(root, 'src/components/ui/sidebar-wrapper.tsx'), 'utf8');

// Signed out, the layout still mounted the chat sidebar on /auth, /pricing and every public page; it asked for the
// visitor's chats and folders and every page logged two 401 errors in the console.
describe('sidebar for a signed-out visitor', () => {
  it('is not mounted when auth is on and nobody is signed in', () => {
    const mount = (plan as Record<string, unknown>).sidebarHasAccount as ((i: { authEnabled: boolean; signedIn: boolean }) => boolean) | undefined;
    expect(typeof mount).toBe('function');
    expect(mount!({ authEnabled: true, signedIn: false })).toBe(false);
    expect(mount!({ authEnabled: true, signedIn: true })).toBe(true);
    expect(mount!({ authEnabled: false, signedIn: false })).toBe(true);
  });

  it('the layout wrapper uses it before rendering the sidebar', () => {
    expect(wrapper).toMatch(/sidebarHasAccount\(\{ authEnabled: isAuthEnabled, signedIn: Boolean\(user\) \}\)/);
    expect(wrapper.indexOf('sidebarHasAccount(')).toBeLessThan(wrapper.indexOf('<Sidebar'));
  });
});
