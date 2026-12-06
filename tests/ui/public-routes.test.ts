import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isPublicPath, needsSignInRedirect } from '@/lib/public-routes';

const root = path.resolve(__dirname, '../..');
const provider = readFileSync(path.join(root, 'src/components/providers/auth-provider.tsx'), 'utf8');

describe('signed-out access to public pages', () => {
  it('shared chats, the embed, pricing and the source notice are public', () => {
    for (const p of ['/shared/abc', '/embed/window', '/embed/demo', '/pricing', '/pricing-stripe', '/source-unavailable']) {
      expect(isPublicPath(p)).toBe(true);
      expect(needsSignInRedirect(p)).toBe(false);
    }
  });

  it('the auth pages never redirect to themselves', () => {
    for (const p of ['/auth', '/auth/signup', '/auth/verify-email', '/auth/callback']) expect(needsSignInRedirect(p)).toBe(false);
  });

  it('the app and look-alike paths still require sign-in', () => {
    for (const p of ['/', '/settings', '/sharedx', '/pricingx', '/embedded', '/api/chats']) expect(needsSignInRedirect(p)).toBe(true);
  });

  it('every signed-out redirect in AuthProvider goes through needsSignInRedirect', () => {
    const redirects = provider.match(/^(?!\s*\/\/).*router\.push\('\/auth'\)/gm) ?? [];
    const guarded = provider.match(/needsSignInRedirect\(window\.location\.pathname\)[\s\S]{0,200}?router\.push\('\/auth'\)/g) ?? [];
    expect(redirects.length).toBeGreaterThan(0);
    expect(guarded.length).toBe(redirects.length);
  });
});
