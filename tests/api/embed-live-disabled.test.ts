import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ enabled: 'false' }));

vi.mock('@/lib/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/env')>();
  return {
    ...actual,
    env: new Proxy(actual.env as Record<string, unknown>, {
      get: (target, key) => (key === 'NEXT_PUBLIC_EMBED_ENABLED' ? state.enabled : target[key as string]),
    }),
  };
});

vi.mock('@/lib/admin-route-auth', () => ({
  checkAdmin: vi.fn(async (request: Request) =>
    request.headers.get('x-test-admin') === 'yes'
      ? { ok: true, userId: '00000000-0000-4000-8000-000000000001' }
      : { ok: false, status: 401, reason: 'no_session' }),
}));

const { GET } = await import('@/app/api/config/embed/live/route');

async function config(query: string, headers: Record<string, string> = {}) {
  const res = await GET(new Request(`http://localhost/api/config/embed/live${query}`, { headers }) as never);
  return (await res.json()).config as Record<string, unknown>;
}

describe('embed live config while the embed is turned off', () => {
  it('reports embedEnabled false to visitors, so the window does not load the chat', async () => {
    state.enabled = 'false';
    expect((await config('')).embedEnabled).toBe(false);
    expect((await config('?title=x')).embedEnabled).toBe(false);
  });

  it('still lets a verified admin preview the widget', async () => {
    state.enabled = 'false';
    expect((await config('?title=x', { 'x-test-admin': 'yes' })).embedEnabled).toBe(true);
  });

  it('reports embedEnabled true when the embed is on', async () => {
    state.enabled = 'true';
    expect((await config('')).embedEnabled).toBe(true);
  });
});
