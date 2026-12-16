import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { createPgvectorBackend } from '@/lib/rag/backend/pgvector';
import type { BackendSearchRequest } from '@/lib/rag/backend/types';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { resetHalfvecReadyForTests } from '@/lib/rag/halfvec/readiness';
import { resetLexstatsCacheForTests } from '@/lib/rag/lexical/stats';
import { mintScope } from '@/lib/rag/tenant/scope';
import { DENSE_STORAGE_HALFVEC, DENSE_STORAGE_UNAVAILABLE, denseStorageCode } from '@/lib/rag/v2/stages/search';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';

const USER = '00000000-0000-4000-8000-0000000000a1';
const LEGACY = 'openai-3-small-1536';
const OTHER = 'neutral-profile-3';
const SCORING = { mode: 'bm25' as const, k1: 1.2, b: 0.75 };

type Handler = (_args: Record<string, unknown>) => RpcResponse;
interface Call {
  fn: string;
  args: Record<string, unknown>;
}

function fakeClient(handlers: Record<string, Handler>) {
  const calls: Call[] = [];
  const client: RpcClient = {
    rpc(fn, args) {
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          calls.push({ fn, args });
          const handler = handlers[fn];
          const answer = handler ? handler(args) : { data: null, error: { message: 'no handler', code: 'PGRST202' } };
          return Promise.resolve(answer).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  return { client, calls };
}

function row(leg: 'dense' | 'lexical', id: string) {
  return {
    leg,
    rank: 1,
    chunk_id: id,
    document_id: '00000000-0000-4000-8000-0000000000d1',
    content: `synthetic body ${id}`,
    metadata: {},
    chunk_index: 1,
    similarity: leg === 'dense' ? 0.8 : null,
    lexical_score: leg === 'lexical' ? 0.5 : null,
    doc_type: 'general',
    language: 'en',
    parent_id: null,
    section_path: [],
    chunk_kind: null,
    document_filename: 'f.md',
    document_created_at: null,
    document_metadata: {},
    document_content_preview: 'preview',
    dense_mode: leg === 'dense' ? 'ann' : 'n/a',
  };
}

const ROWS: Handler = () => ({ data: [row('dense', 'c1'), row('lexical', 'c2')], error: null });
const REFUSE: Handler = (args) =>
  args.p_dense_storage === 'halfvec' ? { data: null, error: { message: 'halfvec_not_ready', code: '55000' } } : ROWS(args);
const status = (value: string): Handler => () => ({ data: [{ status: value, index_valid: true }], error: null });
const LEXSTATS_READY: Handler = () => ({ data: { state: 'ready', chunk_count: 10 }, error: null });

function request(over: Partial<BackendSearchRequest> = {}): BackendSearchRequest {
  return {
    scope: mintScope('personal', USER, null),
    embeddingProfileId: LEGACY,
    denseVector: [0.1, 0.2, 0.3],
    lexicalTokens: ['w1', 'w2'],
    lexicalLanguages: null,
    access: { mode: 'off' },
    filters: { currentOnly: true },
    denseLimit: 5,
    lexicalLimit: 7,
    signal: new AbortController().signal,
    ...over,
  };
}

function config(storage: 'float4' | 'halfvec'): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_DENSE_STORAGE: storage });
}

function backend(handlers: Record<string, Handler>, storage: 'float4' | 'halfvec') {
  const fake = fakeClient(handlers);
  const cfg = config(storage);
  return { ...fake, backend: createPgvectorBackend({ adminClient: () => fake.client, getConfig: () => cfg, pgvectorVersion: () => '0.8.0' }) };
}

const searchCalls = (calls: Call[]) => calls.filter((call) => call.fn === 'hybrid_search_chunks' || call.fn === 'rag_bm25_search_chunks');

beforeEach(() => {
  resetRagConfigForTests();
  resetHalfvecReadyForTests();
  resetLexstatsCacheForTests();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetHalfvecReadyForTests();
  resetLexstatsCacheForTests();
  resetRagConfigForTests();
});

describe('RAG_DENSE_STORAGE off paths (G12-OFF-5)', () => {
  async function today(over: Partial<BackendSearchRequest>) {
    const run = backend({ hybrid_search_chunks: ROWS, rag_bm25_search_chunks: ROWS, rag_lexstats_status: LEXSTATS_READY }, 'float4');
    const legs = await run.backend.search(request(over));
    return { calls: searchCalls(run.calls), legs };
  }

  it.each([
    ['hybrid only', {}],
    ['with BM25', { lexicalScoring: SCORING }],
  ])('halfvec on a non-legacy profile sends today\'s arguments in today\'s order (%s)', async (_name, over) => {
    const base = await today({ ...over, embeddingProfileId: OTHER });
    const run = backend({ hybrid_search_chunks: ROWS, rag_bm25_search_chunks: ROWS, rag_lexstats_status: LEXSTATS_READY, rag_halfvec_status: status('ready') }, 'halfvec');
    const legs = await run.backend.search(request({ ...over, embeddingProfileId: OTHER }));
    const calls = searchCalls(run.calls);
    expect(calls).toEqual(base.calls);
    for (const call of calls) expect(Object.keys(call.args)).toEqual(Object.keys(base.calls.find((c) => c.fn === call.fn)!.args));
    expect(run.calls.some((call) => call.fn === 'rag_halfvec_status')).toBe(false);
    expect(legs.meta?.denseStorage).toBeUndefined();
  });

  it.each([
    ['hybrid only', {}],
    ['with BM25', { lexicalScoring: SCORING }],
  ])('float4 sends no p_dense_storage, reads no readiness and adds no meta (%s)', async (_name, over) => {
    const run = backend({ hybrid_search_chunks: ROWS, rag_bm25_search_chunks: ROWS, rag_lexstats_status: LEXSTATS_READY, rag_halfvec_status: status('ready') }, 'float4');
    const legs = await run.backend.search(request(over));
    for (const call of searchCalls(run.calls)) expect('p_dense_storage' in call.args).toBe(false);
    expect(run.calls.some((call) => call.fn === 'rag_halfvec_status')).toBe(false);
    expect(legs.meta?.denseStorage).toBeUndefined();
  });
});

describe('RAG_DENSE_STORAGE=halfvec on the legacy profile (VEC-05, D-19)', () => {
  it('a ready tenant gets p_dense_storage as the last hybrid argument and meta halfvec', async () => {
    const base = await backend({ hybrid_search_chunks: ROWS }, 'float4').backend.search(request());
    expect(base.meta?.denseStorage).toBeUndefined();
    const run = backend({ hybrid_search_chunks: ROWS, rag_halfvec_status: status('ready') }, 'halfvec');
    const legs = await run.backend.search(request());
    const [call] = searchCalls(run.calls);
    expect(Object.keys(call!.args).at(-1)).toBe('p_dense_storage');
    expect(call!.args.p_dense_storage).toBe('halfvec');
    expect(run.calls.filter((c) => c.fn === 'rag_halfvec_status')).toEqual([{ fn: 'rag_halfvec_status', args: { p_tenant_key: `u:${USER}` } }]);
    expect(legs.meta?.denseStorage).toBe('halfvec');
  });

  it('a ready tenant gets p_dense_storage on both calls of the BM25 path', async () => {
    const run = backend({ hybrid_search_chunks: ROWS, rag_bm25_search_chunks: ROWS, rag_lexstats_status: LEXSTATS_READY, rag_halfvec_status: status('ready') }, 'halfvec');
    const legs = await run.backend.search(request({ lexicalScoring: SCORING }));
    const calls = searchCalls(run.calls);
    expect(calls.map((c) => c.fn).sort()).toEqual(['hybrid_search_chunks', 'rag_bm25_search_chunks']);
    for (const call of calls) expect(call.args.p_dense_storage).toBe('halfvec');
    expect(legs.meta?.denseStorage).toBe('halfvec');
    expect(legs.meta?.lexicalScoring).toBe('bm25');
  });

  it('a tenant that is not ready gets today\'s arguments and meta unavailable', async () => {
    const base = backend({ hybrid_search_chunks: ROWS }, 'float4');
    await base.backend.search(request());
    const run = backend({ hybrid_search_chunks: ROWS, rag_halfvec_status: status('converting') }, 'halfvec');
    const legs = await run.backend.search(request());
    expect(searchCalls(run.calls)).toEqual(searchCalls(base.calls));
    expect(legs.meta?.denseStorage).toBe('unavailable');
  });

  it('a hybrid refusal drops the readiness and repeats the search once without the argument', async () => {
    const run = backend({ hybrid_search_chunks: REFUSE, rag_halfvec_status: status('ready') }, 'halfvec');
    const legs = await run.backend.search(request());
    const calls = searchCalls(run.calls);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.args.p_dense_storage).toBe('halfvec');
    expect('p_dense_storage' in calls[1]!.args).toBe(false);
    expect(legs.meta?.denseStorage).toBe('unavailable');
    expect(legs.dense.map((h) => h.chunkId)).toEqual(['c1']);
    // the readiness was dropped: the next request reads the status again
    await run.backend.search(request());
    expect(run.calls.filter((c) => c.fn === 'rag_halfvec_status')).toHaveLength(2);
  });

  it('a refusal from the BM25 call alone is retried the same way and not counted as bm25_failed', async () => {
    const run = backend(
      { hybrid_search_chunks: ROWS, rag_bm25_search_chunks: REFUSE, rag_lexstats_status: LEXSTATS_READY, rag_halfvec_status: status('ready') },
      'halfvec',
    );
    const legs = await run.backend.search(request({ lexicalScoring: SCORING }));
    const calls = searchCalls(run.calls);
    expect(calls.filter((c) => c.args.p_dense_storage === 'halfvec')).toHaveLength(2);
    const retried = calls.filter((c) => !('p_dense_storage' in c.args));
    expect(retried.map((c) => c.fn).sort()).toEqual(['hybrid_search_chunks', 'rag_bm25_search_chunks']);
    expect(legs.meta?.denseStorage).toBe('unavailable');
    expect(legs.meta?.lexicalScoring).toBe('bm25');
  });

  it('a second refusal is not retried again', async () => {
    const always: Handler = () => ({ data: null, error: { message: 'halfvec_not_ready', code: '55000' } });
    const run = backend({ hybrid_search_chunks: always, rag_halfvec_status: status('ready') }, 'halfvec');
    await expect(run.backend.search(request())).rejects.toThrow();
    expect(searchCalls(run.calls)).toHaveLength(2);
  });

  it('a request without a query vector reads no readiness and adds no meta', async () => {
    const run = backend({ hybrid_search_chunks: ROWS, rag_halfvec_status: status('ready') }, 'halfvec');
    const legs = await run.backend.search(request({ denseVector: null }));
    expect(run.calls.some((c) => c.fn === 'rag_halfvec_status')).toBe(false);
    expect('p_dense_storage' in searchCalls(run.calls)[0]!.args).toBe(false);
    expect(legs.meta?.denseStorage).toBeUndefined();
  });
});

describe('one dense storage code per request (D-19)', () => {
  it('unavailable wins over halfvec; none when no call reported', () => {
    expect(denseStorageCode([])).toBeUndefined();
    expect(denseStorageCode(['halfvec', 'halfvec'])).toBe(DENSE_STORAGE_HALFVEC);
    expect(denseStorageCode(['halfvec', 'unavailable'])).toBe(DENSE_STORAGE_UNAVAILABLE);
    expect(denseStorageCode(['unavailable'])).toBe(DENSE_STORAGE_UNAVAILABLE);
  });
});

describe('v2 startup dense storage line', () => {
  const BASE = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_SUPPORTED_LANGUAGES: 'en', RAG_PRIMARY_LANGUAGE: 'en' };
  function countingAdmin(count: number | null) {
    const tables: string[] = [];
    const admin = {
      from(table: string) {
        tables.push(table);
        return { select: () => ({ eq: () => Promise.resolve(count === null ? { count: null, error: { code: '42P01' } } : { count, error: null }) }) };
      },
    };
    return { admin, tables };
  }
  const startup = (env: Record<string, string>, admin: unknown) =>
    verifyV2Startup({
      ragEnv: () => env,
      adminClient: () => admin as never,
      icuSegmentsChinese: () => true,
      pgvectorVersion: async () => '0.8.0',
      chunkingCoverage: async () => [],
    });
  const lines = (warn: { mock: { calls: unknown[][] } }): string[] =>
    warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes('RAG_DENSE_STORAGE'));

  beforeEach(() => resetV2StartupForTests());
  afterEach(() => resetV2StartupForTests());

  it('halfvec: one line with the count of ready tenants and never a tenant key', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { admin, tables } = countingAdmin(2);
    await startup({ ...BASE, RAG_DENSE_STORAGE: 'halfvec' }, admin);
    expect(lines(warn)).toEqual([
      '[RAG Config] RAG_DENSE_STORAGE=halfvec: tenants with a ready halfvec copy: 2; any other tenant is served by float4 until npm run rag:halfvec prepares it',
    ]);
    expect(tables).toContain('rag_halfvec_state');
    expect(lines(warn).join('')).not.toMatch(/\b[su]:[0-9a-z-]/);
  });

  it('halfvec with an unreadable count says unknown', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await startup({ ...BASE, RAG_DENSE_STORAGE: 'halfvec' }, countingAdmin(null).admin);
    expect(lines(warn)).toEqual([
      '[RAG Config] RAG_DENSE_STORAGE=halfvec: tenants with a ready halfvec copy: unknown; any other tenant is served by float4 until npm run rag:halfvec prepares it',
    ]);
  });

  it('float4: no line and no read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { admin, tables } = countingAdmin(2);
    await startup(BASE, admin);
    expect(lines(warn)).toEqual([]);
    expect(tables).not.toContain('rag_halfvec_state');
  });
});

describe('halfvec readiness read failure (12-13 S12-4 legal)', () => {
  it('serves float4 without p_dense_storage, reports reason rpc_error and logs one [RAG Halfvec] line', async () => {
    const warn = vi.mocked(console.warn);
    const run = backend(
      {
        hybrid_search_chunks: ROWS,
        rag_halfvec_status: () => ({ data: null, error: { message: 'Could not find the function in the schema cache', code: 'PGRST202' } }),
      },
      'halfvec',
    );
    const legs = await run.backend.search(request());
    const calls = searchCalls(run.calls);
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call.args).not.toHaveProperty('p_dense_storage');
    expect(legs.meta?.denseStorage).toBe('unavailable');
    expect(legs.meta?.denseStorageReason).toBe('rpc_error');
    const lines = warn.mock.calls.filter((args) => args[0] === '[RAG Halfvec] readiness read failed; float4 serves');
    expect(lines).toHaveLength(1);
    expect(lines[0][1]).toMatchObject({ code: 'rpc_error', error_code: 'PGRST202' });
    expect(JSON.stringify(lines)).not.toContain('schema cache');
  });

  it('reports reason ready when the copy serves and refused when the SQL refuses it', async () => {
    const ready = backend({ hybrid_search_chunks: ROWS, rag_halfvec_status: status('ready') }, 'halfvec');
    expect((await ready.backend.search(request())).meta).toMatchObject({ denseStorage: 'halfvec', denseStorageReason: 'ready' });
    resetHalfvecReadyForTests();
    const refused = backend({ hybrid_search_chunks: REFUSE, rag_halfvec_status: status('ready') }, 'halfvec');
    expect((await refused.backend.search(request())).meta).toMatchObject({ denseStorage: 'unavailable', denseStorageReason: 'refused' });
  });
});
