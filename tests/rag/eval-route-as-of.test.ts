import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { installChatPipeline, retrievalWith } from '../helpers/chat-route-fakes';

const SECRET = 'a'.repeat(48);
const ENV_NAMES = [
  'RAG_EVAL_SECRET',
  'RAG_EVAL_ENDPOINT_ENABLED',
  'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE',
  'RAG_PIPELINE',
  'RAG_LEXICAL_SEARCH',
  'RAG_VERSION_SCOPE',
  'RAG_AS_OF_FILTER',
  'RAG_SUPPORTED_LANGUAGES',
  'RAG_PRIMARY_LANGUAGE',
] as const;
const env = process.env as Record<string, string | undefined>;

const h = await vi.hoisted(async () => {
  const fakes = await import('../helpers/chat-route-fakes');
  return { ...fakes.createChatRouteHarness(), runSpy: vi.fn() };
});

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabaseAdmin: () => h.supabase.client,
}));

let saved: Record<string, string | undefined>;

function chunkRow(id: string, similarity: number) {
  return {
    chunk_id: `chunk-${id}`,
    document_id: `doc-${id}`,
    content: `Neutral probe chunk ${id}`,
    similarity,
    metadata: null,
    temporal_score: 0,
    financial_score: 0,
    final_score: similarity,
    match_reason: 'similarity',
  };
}

async function loadRoute() {
  vi.resetModules();
  vi.doMock('@/lib/rag', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/rag')>();
    return {
      ...actual,
      runRetrieval: (input: Parameters<typeof actual.runRetrieval>[0]) => {
        h.runSpy(input);
        return actual.runRetrieval(input);
      },
    };
  });
  await installChatPipeline(h);
  return import('@/app/api/internal/rag/run/route');
}

function evalRequest(options: Record<string, unknown> | undefined) {
  return new NextRequest('http://localhost/api/internal/rag/run', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rag-eval-secret': SECRET },
    body: JSON.stringify({
      schema_version: 1,
      query: 'What does the neutral probe say?',
      rag_mode: 'flexible',
      ...(options ? { options } : {}),
    }),
  });
}

function namesAsOf(detail: { path?: unknown; message?: unknown }): boolean {
  const fold = (value: unknown) => String(value ?? '').toLowerCase().replace(/_/g, '');
  return fold(detail.path).includes('asof') || fold(detail.message).includes('asof');
}

/**
 * Phase 9 plan 09-03, D-19, rule G9-OFF-3: from the commit that teaches the contract as_of, an eval run request whose
 * retrieval_filters carry as_of keeps the unrecognised-key 400 and is never run without the filter, until plan 09-19 makes
 * the body key asOf known.
 */
describe('eval route retrieval_filters.as_of before the body key is known', () => {
  beforeEach(() => {
    saved = Object.fromEntries(ENV_NAMES.map((name) => [name, env[name]]));
    env.RAG_EVAL_SECRET = SECRET;
    env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    h.runSpy.mockReset();
    h.supabase.store.reset();
    h.supabase.store.documents = [{ id: 'doc-1', filename: 'probe-1.md', created_at: '2026-01-01T00:00:00.000Z', content: 'neutral probe', metadata: {} }];
    h.supabase.store.document_chunks = [{ id: 'chunk-1', document_id: 'doc-1', metadata: null }];
    h.retrieval.mockReset();
    h.retrieval.mockResolvedValue(retrievalWith([chunkRow('1', 0.9)]));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const name of ENV_NAMES) {
      if (saved[name] === undefined) delete env[name];
      else env[name] = saved[name];
    }
    vi.resetModules();
  });

  it.each([['legacy', undefined], ['v2', 'v2']])(
    'answers the unrecognised-key 400 naming the key and runs nothing (%s pipeline)',
    async (_label, pipeline) => {
      if (pipeline) env.RAG_PIPELINE = pipeline;
      const route = await loadRoute();
      const response = await route.POST(evalRequest({ retrieval_filters: { as_of: '2025-06-30' } }));

      expect(response.status).toBe(400);
      const body = (await response.json()) as { success: boolean; error: string; details?: { path?: unknown; message?: unknown }[] };
      expect(body).toMatchObject({ success: false, error: 'Invalid request data' });
      expect(Array.isArray(body.details)).toBe(true);
      expect(body.details!.some(namesAsOf)).toBe(true);
      expect(h.runSpy).not.toHaveBeenCalled();
    },
  );

  it('a request with as_of and versions both answers 400 and is not run', async () => {
    env.RAG_PIPELINE = 'v2';
    const route = await loadRoute();
    const response = await route.POST(evalRequest({ retrieval_filters: { as_of: '2025-06-30', versions: 'all' } }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ success: false, error: 'Invalid request data' });
    expect(h.runSpy).not.toHaveBeenCalled();
  });

  it('a request without filters is run as before', async () => {
    const route = await loadRoute();
    const response = await route.POST(evalRequest({ max_results: 5 }));

    expect(response.status).toBe(200);
    expect(h.runSpy).toHaveBeenCalled();
  });
});

/** Plan 09-19, CAP-05, D-35: while RAG_AS_OF_FILTER is effective the key is known and becomes the one-day version range. */
describe('eval route retrieval_filters.as_of while RAG_AS_OF_FILTER is effective', () => {
  beforeEach(() => {
    saved = Object.fromEntries(ENV_NAMES.map((name) => [name, env[name]]));
    env.RAG_EVAL_SECRET = SECRET;
    env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    env.RAG_PIPELINE = 'v2';
    env.RAG_LEXICAL_SEARCH = 'true';
    env.RAG_AS_OF_FILTER = 'true';
    env.RAG_SUPPORTED_LANGUAGES = 'en';
    env.RAG_PRIMARY_LANGUAGE = 'en';
    h.runSpy.mockReset();
    h.supabase.store.reset();
    h.supabase.store.documents = [{ id: 'doc-1', filename: 'probe-1.md', created_at: '2026-01-01T00:00:00.000Z', content: 'neutral probe', metadata: {} }];
    h.supabase.store.document_chunks = [{ id: 'chunk-1', document_id: 'doc-1', metadata: null }];
    h.retrieval.mockReset();
    h.retrieval.mockResolvedValue(retrievalWith([chunkRow('1', 0.9)]));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const name of ENV_NAMES) {
      if (saved[name] === undefined) delete env[name];
      else env[name] = saved[name];
    }
    vi.resetModules();
  });

  it('runs the request with the one-day version range and the as-of marker', async () => {
    env.RAG_VERSION_SCOPE = 'true';
    const route = await loadRoute();
    const response = await route.POST(evalRequest({ retrieval_filters: { as_of: '2024-06-15' } }));

    expect(response.status).toBe(200);
    expect(h.runSpy).toHaveBeenCalledTimes(1);
    expect(h.runSpy.mock.calls[0]![0].retrievalFilters).toEqual({
      versionScope: { from: '2024-06-15', to: '2024-06-15' },
      asOf: '2024-06-15',
    });
    const hybrid = h.supabase.store.rpcCalls.filter((call) => call.rpc === 'hybrid_search_chunks');
    expect(hybrid.length).toBeGreaterThan(0);
    for (const call of hybrid) {
      expect((call.args as { p_version_scope?: unknown }).p_version_scope).toEqual({ mode: 'range', from: '2024-06-15', to: '2024-06-15' });
    }
  });

  it('without an effective RAG_VERSION_SCOPE the key keeps the unrecognised-key 400 and runs nothing', async () => {
    env.RAG_VERSION_SCOPE = 'false';
    const route = await loadRoute();
    const response = await route.POST(evalRequest({ retrieval_filters: { as_of: '2024-06-15' } }));

    expect(response.status).toBe(400);
    const body = (await response.json()) as { success: boolean; error: string; details?: { path?: unknown; message?: unknown }[] };
    expect(body).toMatchObject({ success: false, error: 'Invalid request data' });
    expect(body.details!.some(namesAsOf)).toBe(true);
    expect(h.runSpy).not.toHaveBeenCalled();
  });

  it('as_of together with versions is refused and not run', async () => {
    env.RAG_VERSION_SCOPE = 'true';
    const route = await loadRoute();
    const response = await route.POST(evalRequest({ retrieval_filters: { as_of: '2024-06-15', versions: 'all' } }));

    expect(response.status).toBe(400);
    expect(h.runSpy).not.toHaveBeenCalled();
  });
});
