import { beforeEach, describe, expect, it, vi } from 'vitest';

const signInWithOAuth = vi.fn(async () => ({ data: {}, error: null }));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signInWithOAuth } }),
}));

import { signInWithSocial } from '@/lib/supabase-auth';

type OAuthArgs = { provider: string; options?: { redirectTo?: string; queryParams?: Record<string, string> } };

function lastCall(): OAuthArgs {
  const calls = signInWithOAuth.mock.calls as unknown as OAuthArgs[][];
  return calls[calls.length - 1][0];
}

describe('signInWithSocial account chooser', () => {
  beforeEach(() => signInWithOAuth.mockClear());

  it('asks Google to show the account chooser', async () => {
    await signInWithSocial('google');
    const args = lastCall();
    expect(args.provider).toBe('google');
    expect(args.options?.queryParams).toEqual({ prompt: 'select_account' });
    expect(args.options?.redirectTo).toMatch(/\/auth\/callback$/);
  });

  it('sends no prompt parameter for GitHub', async () => {
    await signInWithSocial('github');
    const args = lastCall();
    expect(args.provider).toBe('github');
    expect(args.options?.queryParams).toBeUndefined();
    expect(args.options?.redirectTo).toMatch(/\/auth\/callback$/);
  });
});
