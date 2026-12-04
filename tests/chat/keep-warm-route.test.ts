import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installChatPipeline } from '../helpers/chat-route-fakes';

const h = await vi.hoisted(async () => {
  const fakes = await import('../helpers/chat-route-fakes');
  return fakes.createChatRouteHarness();
});

vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  streamText: h.capture.streamText,
}));
vi.mock('@/lib/document-processor', () => ({ getQueryEmbedding: vi.fn(async () => []) }));
vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabaseAdmin: () => h.supabase.client,
  searchSimilarChunks: vi.fn(async () => []),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.ssr }));
vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: () => (modelId: string) => ({ specificationVersion: 'v3', provider: 'fake', modelId }),
}));
vi.mock('exa-js', () => ({ default: h.exa.Exa }));

const SECRET = 'w'.repeat(48);
const SUPABASE_URL = 'https://project.supabase.invalid';
const ENV_KEYS = ['RAG_KEEP_WARM', 'RAG_KEEP_WARM_SECRET', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'] as const;
const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

async function loadRoute() {
  vi.resetModules();
  await installChatPipeline(h);
  return import('@/app/api/chat/route');
}

function get(headers: Record<string, string> = {}, method = 'GET') {
  return new Request('https://app.invalid/api/chat', { method, headers });
}

describe('GET /api/chat (keep-warm ping)', () => {
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    for (const key of ENV_KEYS) saved[key] = process.env[key];
    delete process.env.RAG_KEEP_WARM;
    delete process.env.RAG_KEEP_WARM_SECRET;
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-placeholder';
    h.capture.reset();
    h.retrieval.mockReset();
    h.supabase.store.reset();
    h.supabase.client.from.mockClear();
    h.supabase.client.rpc.mockClear();
    h.ssr.auth.getUser.mockClear();
    fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function expectNothingTouched() {
    expect(h.retrieval).not.toHaveBeenCalled();
    expect(h.capture.streamText).not.toHaveBeenCalled();
    expect(h.supabase.store.calls).toEqual([]);
    expect(h.supabase.client.from).not.toHaveBeenCalled();
    expect(h.supabase.client.rpc).not.toHaveBeenCalled();
    expect(h.ssr.auth.getUser).not.toHaveBeenCalled();
  }

  it('with the switch unset answers the plain 405 Next.js gives a POST-only route today, even with the secret', async () => {
    process.env.RAG_KEEP_WARM_SECRET = SECRET;
    const route = await loadRoute();
    expect(typeof route.GET).toBe('function');
    const response = await route.GET(get({ 'x-keep-warm-secret': SECRET }));
    expect(response.status).toBe(405);
    expect(await response.text()).toBe('');
    expect([...response.headers.entries()]).toEqual([...new Response(null, { status: 405 }).headers.entries()]);
    expectNothingTouched();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('with the switch on and a wrong secret answers the same 405 and touches nothing', async () => {
    process.env.RAG_KEEP_WARM = 'true';
    process.env.RAG_KEEP_WARM_SECRET = SECRET;
    const route = await loadRoute();
    expect(typeof route.GET).toBe('function');
    const response = await route.GET(get({ 'x-keep-warm-secret': 'n'.repeat(48) }));
    expect(response.status).toBe(405);
    expect(await response.text()).toBe('');
    expectNothingTouched();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('OPTIONS keeps the Allow header of a POST-only route', async () => {
    const route = await loadRoute();
    expect(typeof route.OPTIONS).toBe('function');
    const response = await route.OPTIONS();
    expect(response.status).toBe(204);
    expect(response.headers.get('allow')).toBe('OPTIONS, POST');
  });

  it('with the switch on and the secret answers 204, reads no row, runs no retrieval or model, and only opens the Supabase health endpoint', async () => {
    process.env.RAG_KEEP_WARM = 'true';
    process.env.RAG_KEEP_WARM_SECRET = SECRET;
    const route = await loadRoute();
    expect(typeof route.GET).toBe('function');
    const response = await route.GET(get({ authorization: `Bearer ${SECRET}` }));
    expect(response.status).toBe(204);
    expectNothingTouched();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${SUPABASE_URL}/auth/v1/health`);
    expect((init.method ?? 'GET').toUpperCase()).toBe('GET');
    expect(init.body).toBeUndefined();
  });
});
