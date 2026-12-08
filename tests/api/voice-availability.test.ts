import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ url: '', key: '', secret: '' }));

vi.mock('@/lib/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/env')>();
  const override: Record<string, () => string> = {
    LIVEKIT_URL: () => state.url,
    LIVEKIT_API_KEY: () => state.key,
    LIVEKIT_API_SECRET: () => state.secret,
  };
  return {
    ...actual,
    env: new Proxy(actual.env as Record<string, unknown>, {
      get: (target, key) => (typeof key === 'string' && key in override ? override[key]() : target[key as string]),
    }),
  };
});

const route = await import('@/app/api/livekit/availability/route');

async function body() {
  const res = await route.GET();
  expect(res.status).toBe(200);
  return { json: (await res.json()) as Record<string, unknown>, cache: res.headers.get('cache-control') };
}

describe('voice availability signal', () => {
  it('reports unavailable when any LiveKit setting is missing, and names no setting', async () => {
    for (const s of [{ url: '', key: 'k', secret: 's' }, { url: 'wss://x.test', key: '', secret: 's' }, { url: 'wss://x.test', key: 'k', secret: '' }]) {
      Object.assign(state, s);
      const { json } = await body();
      expect(json).toEqual({ available: false });
    }
  });

  it('reports available when URL, key and secret are set, with no value in the response', async () => {
    Object.assign(state, { url: 'wss://x.test', key: 'placeholder-key', secret: 'placeholder-secret' });
    const { json, cache } = await body();
    expect(json).toEqual({ available: true });
    expect(cache).toMatch(/no-store/);
  });

  it('chat input shows the voice button and overlay only when the server reports voice available', () => {
    const src = readFileSync(path.resolve(__dirname, '../../src/components/ui/chat-input.tsx'), 'utf8');
    expect(src).toContain('useVoiceAvailable()');
    expect(src).not.toMatch(/\{VOICE_MODE_ENABLED && \(/);
    expect(src.match(/\{showVoiceMode && \(/g)?.length).toBe(2);
  });
});
