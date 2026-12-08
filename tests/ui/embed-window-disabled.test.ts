import { afterEach, describe, expect, it } from 'vitest';
import { env } from '@/lib/env';

// Finance: /embed/window rendered while the embed is off; /embed/chat.js and the API answer 403. The page now 404s.
const mutable = env as unknown as Record<string, string | undefined>;
const saved = { enabled: mutable.NEXT_PUBLIC_EMBED_ENABLED, demo: mutable.NEXT_PUBLIC_DEMO_MODE };

describe('/embed/window while the embed is off', () => {
  afterEach(() => {
    mutable.NEXT_PUBLIC_EMBED_ENABLED = saved.enabled;
    mutable.NEXT_PUBLIC_DEMO_MODE = saved.demo;
  });

  it('the layout answers not found', async () => {
    mutable.NEXT_PUBLIC_EMBED_ENABLED = 'false';
    mutable.NEXT_PUBLIC_DEMO_MODE = 'false';
    const { default: Layout } = await import('@/app/embed/window/layout');
    expect(() => Layout({ children: null })).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
  });

  it('renders when the embed is on, or in demo mode (unchanged)', async () => {
    const { default: Layout } = await import('@/app/embed/window/layout');
    mutable.NEXT_PUBLIC_EMBED_ENABLED = 'true';
    expect(() => Layout({ children: null })).not.toThrow();
    mutable.NEXT_PUBLIC_EMBED_ENABLED = 'false';
    mutable.NEXT_PUBLIC_DEMO_MODE = 'true';
    expect(() => Layout({ children: null })).not.toThrow();
  });
});
