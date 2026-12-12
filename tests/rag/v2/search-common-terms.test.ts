import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { BackendLegs, BackendSearchRequest, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { resetLexstatsCacheForTests } from '@/lib/rag/lexical/stats';
import { selectCommonTermDrops } from '@/lib/rag/lexical/common-terms';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { mintScope, scopeKey } from '@/lib/rag/tenant/scope';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import {
  LEXICAL_COMMON_TERMS_DROPPED,
  LEXICAL_COMMON_TERMS_KEPT,
  LEXICAL_COMMON_TERMS_SMALL_CORPUS,
  LEXICAL_COMMON_TERMS_UNAVAILABLE,
  runSearchStages,
} from '@/lib/rag/v2/stages/search';
import type { QueryVariant } from '@/lib/rag/types';
import { hit } from '../fusion/helpers';
import { fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const TENANT = scopeKey(scope);
const BASE = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_SUPPORTED_LANGUAGES: 'en', RAG_PRIMARY_LANGUAGE: 'en' };
const ON = { ...BASE, RAG_LEXICAL_DF_CUTOFF: 'on', RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: '100' };
const QUERY = 'zeta kappa omicron';

interface Stats {
  ready?: boolean;
  chunks?: number;
  df?: Record<string, number>;
  /** Rows of this tenant only; another tenant's rows sit beside them and must never count. */
  otherTenantDf?: Record<string, number>;
  failTable?: string;
}

interface Harness {
  requests: BackendSearchRequest[];
  reads: Array<{ table: string; filters: Record<string, unknown> }>;
}

function config(env: Record<string, string>): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

function harness(env: Record<string, string>, stats: Stats = {}): Harness {
  const requests: BackendSearchRequest[] = [];
  const reads: Harness['reads'] = [];
  const backend: RetrievalBackend = {
    id: 'pgvector',
    capabilities: { versionScope: true, identifierFilter: true },
    search: async (req) => {
      requests.push(req);
      const legs: BackendLegs = {
        dense: req.denseLimit > 0 ? [hit('a', { rank: 1, similarity: 0.8 })] : [],
        lexical: req.lexicalLimit > 0 && req.lexicalTokens.length > 0 ? [hit('b', { rank: 1, lexicalScore: 1 })] : [],
      };
      return legs;
    },
    searchTranslations: async () => [],
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  const dfRows = [
    ...Object.entries(stats.df ?? {}).flatMap(([lexeme, df]) => [
      { tenant_key: TENANT, corpus: 'chunks', lexeme, df: Math.ceil(df / 2) },
      { tenant_key: TENANT, corpus: 'chunks', lexeme, df: Math.floor(df / 2) },
    ]),
    ...Object.entries(stats.otherTenantDf ?? {}).map(([lexeme, df]) => ({ tenant_key: 's:other', corpus: 'chunks', lexeme, df })),
  ];
  const corpusRows = [
    { tenant_key: TENANT, corpus: 'chunks', chunk_count: Math.ceil((stats.chunks ?? 1000) / 2) },
    { tenant_key: TENANT, corpus: 'chunks', chunk_count: Math.floor((stats.chunks ?? 1000) / 2) },
    { tenant_key: 's:other', corpus: 'chunks', chunk_count: 7 },
  ];
  const client = {
    rpc(fn: string): RpcRequest {
      const data = fn === 'rag_lexstats_status' ? { state: stats.ready === false ? 'building' : 'ready', chunk_count: stats.chunks ?? 1000 } : [];
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => Promise.resolve({ data, error: null } as RpcResponse).then(onFulfilled, onRejected),
      };
      return request;
    },
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => ((filters[column] = value), builder),
        in: (column: string, values: unknown[]) => ((filters[column] = values), builder),
        abortSignal: () => builder,
        then: (onFulfilled: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) => {
          reads.push({ table, filters });
          if (stats.failTable === table) return Promise.resolve({ data: null, error: { message: 'boom' } }).then(onFulfilled, onRejected);
          const source = table === 'rag_lexical_df' ? dfRows : table === 'rag_lexical_corpus' ? corpusRows : [];
          const rows = source.filter(
            (row) =>
              row.tenant_key === filters.tenant_key &&
              row.corpus === filters.corpus &&
              (!Array.isArray(filters.lexeme) || (filters.lexeme as string[]).includes((row as { lexeme: string }).lexeme)),
          );
          return Promise.resolve({ data: rows, error: null }).then(onFulfilled, onRejected);
        },
      };
      return builder;
    },
  };
  installDeps({ embedder: fakeEmbedder().embedder, adminClient: () => client as never, ragEnv: () => env });
  setRetrievalBackendForTests(backend);
  return { requests, reads };
}

async function run(env: Record<string, string>, options: { variants?: QueryVariant[]; terminology?: boolean } = {}) {
  const cfg = config(env);
  await verifyV2Startup();
  const collector = createTraceCollector({ profile: 'chat', tenantKey: TENANT });
  const variants = options.variants ?? [{ text: QUERY, language: null, kind: 'original' }];
  const output = await runSearchStages({
    input: { scope, query: variants[0]!.text, profile: 'chat', signal: new AbortController().signal },
    scope,
    config: cfg,
    profile: 'chat',
    params: effectiveRetrievalParams('chat', cfg, null),
    embedding: { vector: [0.1, 0.2], profile: null },
    signal: new AbortController().signal,
    collector,
    variants,
    ...(options.terminology ? { terminology: { tokens: ['zeta', 'kappa'], expansionWeight: 0.5 } } : {}),
  });
  const search = collector.stages().find((row) => row.name === 'search');
  return { output, search };
}

const lexicalRequests = (h: Harness) => h.requests.filter((req) => req.lexicalTokens.length > 0);

describe('search stage common-term cutoff (plan 08.1-34)', () => {
  beforeEach(() => {
    uninstallDeps();
    resetRagConfigForTests();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    resetLexstatsCacheForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRagConfigForTests();
    resetV2StartupForTests();
    resetLexstatsCacheForTests();
    vi.restoreAllMocks();
  });

  it('on with ready statistics: the backend gets the request without the common token and the trace carries the dropped code', async () => {
    const h = harness(ON, { chunks: 1000, df: { zeta: 600, kappa: 10, omicron: 5 } });
    const { search } = await run(ON);
    const [req] = lexicalRequests(h);
    expect(req!.lexicalTokens).toEqual(['kappa', 'omicron']);
    expect('commonTermKeep' in req!).toBe(false);
    expect(search?.detail).toContain(LEXICAL_COMMON_TERMS_DROPPED);
    expect(search?.counts).toMatchObject({ common_terms_tokens_seen: 3, common_terms_tokens_dropped: 1, common_terms_request_dropped: 1 });
  });

  it.each([['unset', {}], ['empty', { RAG_LEXICAL_DF_CUTOFF: '' }], ['off', { RAG_LEXICAL_DF_CUTOFF: 'off' }], ['invalid', { RAG_LEXICAL_DF_CUTOFF: 'maybe' }]])(
    'off (%s): the request equals today, no statistics read, no detail and no count',
    async (_name, extra) => {
      const reference = harness(BASE, { df: { zeta: 900 } });
      const today = await run(BASE);
      const env = { ...BASE, ...extra };
      const h = harness(env, { df: { zeta: 900 } });
      const { search } = await run(env);
      const plain = (reqs: BackendSearchRequest[]) => reqs.map((req) => Object.fromEntries(Object.entries(req).filter(([key]) => key !== 'signal')));
      expect(plain(h.requests)).toEqual(plain(reference.requests));
      for (const req of h.requests) expect('commonTermKeep' in req).toBe(false);
      expect(h.reads).toEqual([]);
      expect(search?.detail).toEqual(today.search?.detail);
      expect(search?.counts).toEqual(today.search?.counts);
    },
  );

  it('the switch needs v2 and lexical search: legacy or lexical off is inert with one warning', () => {
    const legacy = config({ ...ON, RAG_PIPELINE: 'legacy', RAG_LEXICAL_SEARCH: 'true' });
    expect(legacy.v2.lexicalDfCutoff.effective).toBe(false);
    const noLexical = config({ ...ON, RAG_LEXICAL_SEARCH: 'false' });
    expect(noLexical.v2.lexicalDfCutoff.effective).toBe(false);
    expect(noLexical.warnings.some((w) => w.includes('RAG_LEXICAL_DF_CUTOFF=on needs RAG_LEXICAL_SEARCH=true'))).toBe(true);
  });

  it('invalid share, keep and minimum fall back to their defaults with a warning; bounds are inclusive', () => {
    const bad = config({ ...ON, RAG_LEXICAL_DF_CUTOFF_SHARE: '0.95', RAG_LEXICAL_DF_CUTOFF_KEEP: '0', RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: '-1' });
    expect(bad.v2.lexicalDfCutoff).toEqual({ effective: true, share: 0.2, keep: 2, minChunks: 1000 });
    expect(bad.warnings.filter((w) => w.includes('RAG_LEXICAL_DF_CUTOFF_')).length).toBe(3);
    const edge = config({ ...ON, RAG_LEXICAL_DF_CUTOFF_SHARE: '0.90', RAG_LEXICAL_DF_CUTOFF_KEEP: '64', RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: '0' });
    expect(edge.v2.lexicalDfCutoff).toEqual({ effective: true, share: 0.9, keep: 64, minChunks: 0 });
  });

  it('keep: when every token is common the rarest come back, in their order, and the list is never empty', async () => {
    const h = harness(ON, { chunks: 1000, df: { zeta: 900, kappa: 400, omicron: 300 } });
    const { search } = await run(ON);
    expect(lexicalRequests(h)[0]!.lexicalTokens).toEqual(['kappa', 'omicron']);
    expect(search?.detail).toContain(LEXICAL_COMMON_TERMS_DROPPED);
    const one = harness({ ...ON, RAG_LEXICAL_DF_CUTOFF_KEEP: '1' }, { chunks: 1000, df: { zeta: 900 } });
    await run({ ...ON, RAG_LEXICAL_DF_CUTOFF_KEEP: '1' }, { variants: [{ text: 'zeta', language: null, kind: 'original' }] });
    expect(lexicalRequests(one)[0]!.lexicalTokens).toEqual(['zeta']);
  });

  it('a token at the share stays; protected (quoted) and non-letter tokens stay whatever their share', async () => {
    const h = harness(ON, { chunks: 1000, df: { zeta: 200, kappa: 800, omicron: 900, x9: 999 } });
    await run(ON, { variants: [{ text: 'zeta "kappa" omicron x9 lambda', language: null, kind: 'original' }] });
    expect(lexicalRequests(h)[0]!.lexicalTokens).toEqual(['zeta', 'kappa', 'x9', 'lambda']);
  });

  it('below the minimum number of chunks nothing is dropped: small corpus', async () => {
    const h = harness(ON, { chunks: 50, df: { zeta: 40 } });
    const { search } = await run(ON);
    expect(lexicalRequests(h)[0]!.lexicalTokens).toEqual(['zeta', 'kappa', 'omicron']);
    expect(search?.detail).toContain(LEXICAL_COMMON_TERMS_SMALL_CORPUS);
    expect(search?.status).not.toBe('failed');
  });

  it.each([
    ['not ready', { ready: false, df: { zeta: 900 } }],
    ['df read error', { df: { zeta: 900 }, failTable: 'rag_lexical_df' }],
    ['corpus read error', { df: { zeta: 900 }, failTable: 'rag_lexical_corpus' }],
  ])('%s: tokens unchanged and the unavailable code, never a refusal', async (_name, stats) => {
    const h = harness(ON, stats);
    const { search, output } = await run(ON);
    expect(lexicalRequests(h)[0]!.lexicalTokens).toEqual(['zeta', 'kappa', 'omicron']);
    expect(search?.detail).toContain(LEXICAL_COMMON_TERMS_UNAVAILABLE);
    expect(output).toBeDefined();
  });

  it('nothing common: the kept code; the terminology list keeps its tokens', async () => {
    const h = harness(ON, { chunks: 1000, df: { zeta: 900, kappa: 900 } });
    const { search } = await run(ON, { variants: [{ text: 'omicron lambda', language: null, kind: 'original' }], terminology: true });
    const tokens = lexicalRequests(h).map((req) => req.lexicalTokens);
    expect(tokens).toContainEqual(['zeta', 'kappa']);
    expect(tokens).toContainEqual(['omicron', 'lambda']);
    expect(search?.detail).toContain(LEXICAL_COMMON_TERMS_KEPT);
  });

  it('the read is scoped to the request tenant: another tenant rows never count', async () => {
    const h = harness(ON, { chunks: 1000, df: { kappa: 10 }, otherTenantDf: { zeta: 999 } });
    await run(ON);
    expect(lexicalRequests(h)[0]!.lexicalTokens).toEqual(['zeta', 'kappa', 'omicron']);
    for (const read of h.reads) expect(read.filters.tenant_key).toBe(TENANT);
  });

  it('statistics are read once per request across variants', async () => {
    const env = { ...ON, RAG_LEXICAL_DF_CUTOFF_KEEP: '1' };
    const h = harness(env, { chunks: 1000, df: { zeta: 900 } });
    await run(env, {
      variants: [
        { text: QUERY, language: null, kind: 'original' },
        { text: 'zeta lambda', language: null, kind: 'expanded' },
      ],
    });
    expect(h.reads.filter((read) => read.table === 'rag_lexical_corpus')).toHaveLength(1);
    for (const req of lexicalRequests(h)) expect(req.lexicalTokens).not.toContain('zeta');
  });
});

describe('selectCommonTermDrops (pure rule)', () => {
  const stats = { status: 'ready' as const, chunks: 100, df: new Map([['aa', 50], ['bb', 30], ['cc', 21], ['dd', 20]]) };
  const params = { share: 0.2, keep: 2, minChunks: 0 };
  it('drops above the share only, keeps order, honours keepForms', () => {
    expect(selectCommonTermDrops(['aa', 'dd', 'ee'], stats, params, new Set())).toEqual({ tokens: ['dd', 'ee'], outcome: 'dropped', dropped: 1 });
    expect(selectCommonTermDrops(['aa', 'dd', 'ee'], stats, params, new Set(['aa'])).outcome).toBe('kept');
  });
  it('restores the rarest dropped tokens up to keep', () => {
    expect(selectCommonTermDrops(['aa', 'bb', 'cc'], stats, params, new Set()).tokens).toEqual(['bb', 'cc']);
    expect(selectCommonTermDrops(['aa'], stats, params, new Set()).tokens).toEqual(['aa']);
  });
  it('unavailable and small corpus leave the tokens unchanged', () => {
    expect(selectCommonTermDrops(['aa'], { status: 'unavailable' }, params, new Set())).toEqual({ tokens: ['aa'], outcome: 'unavailable', dropped: 0 });
    expect(selectCommonTermDrops(['aa'], stats, { ...params, minChunks: 101 }, new Set()).outcome).toBe('small_corpus');
  });
});
