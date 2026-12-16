import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const env = process.env as Record<string, string | undefined>;
const KEYS = ['NEXT_PUBLIC_EMBED_ENABLED', 'NEXT_PUBLIC_DEMO_MODE'] as const;

describe('GET /embed/chat.js feature gate (debug embed-chatjs-403)', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of KEYS) {
      saved[key] = env[key];
      delete env[key];
    }
    vi.resetModules();
  });

  afterEach(() => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete env[key];
      else env[key] = saved[key];
    }
    vi.resetModules();
  });

  async function get() {
    const { GET } = await import('@/app/embed/chat.js/route');
    return GET(new NextRequest('https://example.test/embed/chat.js'));
  }

  it('answers 403 "Embed functionality is disabled" when NEXT_PUBLIC_EMBED_ENABLED is unset (the production state)', async () => {
    const response = await get();
    expect(response.status).toBe(403);
    expect(await response.text()).toBe('Embed functionality is disabled');
  });

  it('answers 403 for any value other than the literal "true"', async () => {
    env.NEXT_PUBLIC_EMBED_ENABLED = 'TRUE';
    expect((await get()).status).toBe(403);
  });

  it('serves the launcher script when NEXT_PUBLIC_EMBED_ENABLED=true', async () => {
    env.NEXT_PUBLIC_EMBED_ENABLED = 'true';
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('javascript');
    expect(await response.text()).toContain('https://example.test');
  });
});
