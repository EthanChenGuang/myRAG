import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

// train 100f: /embed/window (and /shared/<missing>) showed the not-found page with HTTP 200. The AuthProvider rendered only a
// spinner during SSR, so the route's server tree never ran in the first HTML and Next committed 200 before notFound() arrived.
// Public pages now render while the session loads; other pages keep the spinner.
let pathname = '/';
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
      signOut: vi.fn(),
      signInWithOAuth: vi.fn(),
    },
  }),
}));
vi.mock('@/lib/organization-auth-sync', () => ({ syncOrganizationsWithAuth: vi.fn() }));

const { AuthProvider } = await import('@/components/providers/auth-provider');

function render(path: string): string {
  pathname = path;
  return renderToString(createElement(AuthProvider, null, createElement('p', { 'data-testid': 'route' }, 'route content')));
}

describe('AuthProvider server render (train 100f 404 status)', () => {
  it.each(['/embed/window', '/shared/abc', '/pricing', '/source-unavailable'])('renders the route on public page %s', (path) => {
    const html = render(path);
    expect(html).toContain('route content');
    expect(html).not.toContain('role="status"');
  });

  it.each(['/', '/zz-not-public', '/auth'])('keeps the loading spinner on %s until the session is known', (path) => {
    const html = render(path);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('route content');
  });

  it('no loading.tsx brings back a Suspense boundary above the gated routes', async () => {
    const { existsSync } = await import('node:fs');
    for (const file of ['src/app/loading.tsx', 'src/app/embed/loading.tsx', 'src/app/embed/window/loading.tsx', 'src/app/shared/[shareId]/loading.tsx']) {
      expect(existsSync(file), file).toBe(false);
    }
  });
});
