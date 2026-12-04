import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatRequest, emptyRetrieval, installChatPipeline, readSse } from '../helpers/chat-route-fakes';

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

const MODE = 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE';
let savedMode: string | undefined;

async function loadRoute() {
  vi.resetModules();
  await installChatPipeline(h);
  return import('@/app/api/chat/route');
}

/** A chat request whose body arrives only when release() is called. */
function slowBodyRequest(body: Record<string, unknown>) {
  const real = chatRequest(body);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const req = new Proxy(real, {
    get(target, key) {
      if (key === 'json') return async () => { await gate; return target.json(); };
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  return { req, release };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const body = { messages: [{ role: 'user', content: 'What does the sample record say?' }], data: { ragMode: 'strict', settings: { webSearch: false } } };

describe('chat route session lookup on the cold path', () => {
  beforeEach(() => {
    savedMode = process.env[MODE];
    h.capture.reset();
    h.retrieval.mockReset();
    h.retrieval.mockResolvedValue(emptyRetrieval());
    h.ssr.auth.getUser.mockClear();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    if (savedMode === undefined) delete process.env[MODE];
    else process.env[MODE] = savedMode;
    vi.restoreAllMocks();
  });

  it('multi-tenant: starts the session lookup while the body is still arriving, and looks the user up once', async () => {
    process.env[MODE] = 'multi-tenant';
    const { POST } = await loadRoute();
    const { req, release } = slowBodyRequest(body);
    const pending = POST(req as never);
    await tick();
    expect(h.ssr.auth.getUser).toHaveBeenCalledTimes(1);
    release();
    await readSse(await pending);
    expect(h.ssr.auth.getUser).toHaveBeenCalledTimes(1);
  });

  it('single-tenant: no session lookup before the body, as today', async () => {
    process.env[MODE] = 'single-tenant';
    const { POST } = await loadRoute();
    const { req, release } = slowBodyRequest(body);
    const pending = POST(req as never);
    await tick();
    expect(h.ssr.auth.getUser).not.toHaveBeenCalled();
    release();
    await readSse(await pending);
  });

  it('multi-tenant: a failed session lookup before an invalid body leaves no unhandled rejection and answers as today', async () => {
    process.env[MODE] = 'multi-tenant';
    h.ssr.auth.getUser.mockImplementationOnce(async () => { throw new Error('auth down'); });
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const { POST } = await loadRoute();
      const req = new Request('http://localhost/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json' });
      const response = await POST(req as never);
      await tick();
      expect(response.status).toBe(200);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});
