import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type {
  BackendLegs,
  BackendSearchRequest,
  BackendTranslationSearchRequest,
  RetrievalBackend,
  RetrievalFilterInput,
  TranslationHit,
} from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { AS_OF_CHECK_MAX_IDS, asOfValidChunks } from '@/lib/rag/retrieval/as-of-check';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { Profile, QueryVariant } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { AS_OF_APPLIED, AS_OF_IGNORED, isAsOfUnfilteredList, runSearchStages } from '@/lib/rag/v2/stages/search';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const CHECK_RPC = 'rag_as_of_valid_chunks';
const RECHECK_RPC = 'rag_source_recheck';
const D = '2025-03-15';
const AS_OF: RetrievalFilterInput = { versionScope: { from: D, to: D }, asOf: D };
const BASE = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true' };
const ON = { ...BASE, RAG_AS_OF_FILTER: 'true' };

function config(env: Record<string, string>): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

interface Harness {
  requests: BackendSearchRequest[];
  translationRequests: BackendTranslationSearchRequest[];
  rpcCalls: Array<{ fn: string; args: Record<string, unknown> }>;
}

interface HarnessOptions {
  capable?: boolean;
  /** What rag_as_of_valid_chunks answers: the kept ids, or an error code. */
  check?: { kept: string[] } | { error: string };
}

function harness(env: Record<string, string>, options: HarnessOptions = {}): Harness {
  const requests: BackendSearchRequest[] = [];
  const translationRequests: BackendTranslationSearchRequest[] = [];
  const rpcCalls: Harness['rpcCalls'] = [];
  const legs: BackendLegs = {
    dense: [hit('shared', { rank: 1, similarity: 0.8 })],
    lexical: [hit('shared', { rank: 1, lexicalScore: 1 }), hit('older', { rank: 2, lexicalScore: 0.9, isCurrent: false, documentVersion: 1 })],
  };
  const translationHits: TranslationHit[] = [
    { leg: 'dense', translationLanguage: 'en', hit: hit('translation-only', { rank: 1 }) },
    { leg: 'dense', translationLanguage: 'en', hit: hit('shared', { rank: 2 }) },
  ];
  const backend: RetrievalBackend = {
    id: options.capable === false ? 'qdrant' : 'pgvector',
    ...(options.capable === false ? {} : { capabilities: { versionScope: true, identifierFilter: true } }),
    search: async (req) => {
      requests.push(req);
      return legs;
    },
    searchTranslations: async (req) => {
      translationRequests.push(req);
      return translationHits;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  const rpc: RpcClient = {
    rpc(fn, args): RpcRequest {
      const callArgs = (args ?? {}) as Record<string, unknown>;
      rpcCalls.push({ fn, args: callArgs });
      let response: RpcResponse = { data: [], error: null } as RpcResponse;
      if (fn === CHECK_RPC) {
        const check = options.check ?? { kept: (callArgs.p_chunk_ids as string[]).filter((id) => id !== 'older') };
        response = ('error' in check
          ? { data: null, error: { code: check.error, message: 'synthetic failure' } }
          : { data: check.kept.map((chunk_id) => ({ chunk_id })), error: null }) as RpcResponse;
      } else if (fn === RECHECK_RPC) {
        response = { data: (callArgs.p_chunk_ids as string[]).map((chunk_id) => ({ chunk_id })), error: null } as RpcResponse;
      }
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => Promise.resolve(response).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  installDeps({ embedder: fakeEmbedder().embedder, adminClient: adminWithRpc(rpc, fakeAssemblyAdmin()), ragEnv: () => env });
  setRetrievalBackendForTests(backend);
  return { requests, translationRequests, rpcCalls };
}

interface RunOptions {
  profile?: Profile;
  channel?: 'embed';
  filters?: RetrievalFilterInput;
  variants?: QueryVariant[];
  extras?: boolean;
}

async function run(env: Record<string, string>, options: RunOptions = {}) {
  const profile = options.profile ?? 'chat';
  const cfg = config(env);
  await verifyV2Startup();
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const output = await runSearchStages({
    input: {
      scope,
      query: 'synthetic question about quillet',
      profile,
      signal: new AbortController().signal,
      ...(options.channel ? { channel: options.channel } : {}),
      ...(options.filters ? { retrievalFilters: options.filters } : {}),
    },
    scope,
    config: cfg,
    profile,
    params: effectiveRetrievalParams(profile === 'eval' ? 'eval' : profile, cfg, null),
    embedding: { vector: [0.1, 0.2], profile: null },
    signal: new AbortController().signal,
    collector,
    ...(options.variants ? { variants: options.variants } : {}),
    ...(options.extras === false
      ? {}
      : {
          bindings: { plan: { legs: [], controlLeg: 'general', failures: [] }, embeds: [] },
          translations: { languages: ['en'], stale: [], failures: [] },
        }),
  });
  const stages = collector.stages();
  return {
    output,
    stages,
    search: stages.find((row) => row.name === 'search'),
    recheck: stages.find((row) => row.name === 'source_recheck'),
  };
}

const bindingRequests = (h: Harness) => h.requests.filter((req) => req.filters.docTypes?.length === 1 && req.lexicalLimit === 0);
const variantRequests = (h: Harness) => h.requests.filter((req) => !req.filters.docTypes);
const detailCodes = (row: { detail?: string } | undefined) => row?.detail?.split(';') ?? [];

describe('runSearchStages under an as-of date (plan 09-22, D-27, D-35)', () => {
  beforeEach(() => {
    uninstallDeps();
    resetRagConfigForTests();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRagConfigForTests();
    resetV2StartupForTests();
    vi.restoreAllMocks();
  });

  it.each([
    ['RAG_SOURCE_RECHECK off', ON],
    ['RAG_SOURCE_RECHECK on', { ...ON, RAG_SOURCE_RECHECK: 'true' }],
  ])('%s: the as-of check runs once in place of the source recheck and keeps what it returns', async (_label, env) => {
    const h = harness(env);
    const { output, recheck } = await run(env, { filters: AS_OF });
    const checks = h.rpcCalls.filter((call) => call.fn === CHECK_RPC);
    expect(checks).toHaveLength(1);
    expect(checks[0]!.args).toMatchObject({ p_tenant_key: 's:default', p_as_of: D });
    expect(h.rpcCalls.some((call) => call.fn === RECHECK_RPC)).toBe(false);
    const ids = output.fusedHits.map((row) => row.hit.chunkId);
    expect(ids).not.toContain('older');
    expect(ids).toContain('shared');
    expect(recheck?.status).toBe('ok');
    expect(recheck?.counts).toMatchObject({ as_of_drop: 1, checked: (checks[0]!.args.p_chunk_ids as string[]).length });
    expect(recheck?.counts && 'stale_index_drop' in recheck.counts).toBe(false);
    expect(recheck?.detail).toBe(`as_of=${D}`);
    expect(output.sourceRecheck).toBeUndefined();
  });

  it.each([
    ['without an as-of date', undefined],
    ['with a versions range', { versionScope: { from: '2025-01-01', to: '2025-06-30' } } as RetrievalFilterInput],
  ])('%s and RAG_SOURCE_RECHECK on: the source recheck runs as today and the as-of check is never called', async (_label, filters) => {
    const env = { ...ON, RAG_SOURCE_RECHECK: 'true' };
    const h = harness(env);
    const { output } = await run(env, filters ? { filters } : {});
    expect(h.rpcCalls.some((call) => call.fn === RECHECK_RPC)).toBe(true);
    expect(h.rpcCalls.some((call) => call.fn === CHECK_RPC)).toBe(false);
    expect(output.sourceRecheck).toBeDefined();
  });

  it('asOfValidChunks sends batches of at most 500 ids with the scope key, the date and the access arguments', async () => {
    const h = harness(ON);
    const ids = Array.from({ length: AS_OF_CHECK_MAX_IDS * 2 + 3 }, (_v, index) => `c-${index}`);
    const { getRagDeps } = await import('@/lib/rag/deps');
    const client = getRagDeps().adminClient() as unknown as RpcClient;
    const result = await asOfValidChunks(scope, ids, D, { client, signal: new AbortController().signal });
    const calls = h.rpcCalls.filter((call) => call.fn === CHECK_RPC);
    expect(calls.map((call) => (call.args.p_chunk_ids as string[]).length)).toEqual([500, 500, 3]);
    for (const call of calls) {
      expect(call.args.p_tenant_key).toBe('s:default');
      expect(call.args.p_as_of).toBe(D);
      expect('p_access_keys' in call.args || 'p_access_all' in call.args || Object.keys(call.args).length === 3).toBe(true);
    }
    expect(result.checked).toBe(ids.length);
  });

  it('the binding legs carry the as-of scope only under an as-of date', async () => {
    const asOf = harness(ON);
    await run(ON, { filters: AS_OF });
    expect(bindingRequests(asOf).length).toBeGreaterThan(0);
    for (const req of bindingRequests(asOf)) expect(req.versionScope).toEqual({ from: D, to: D });

    for (const filters of [{ versionScope: { from: '2025-01-01', to: '2025-06-30' } }, { versionScope: 'all' as const }, undefined]) {
      const h = harness(ON);
      await run(ON, filters ? { filters } : {});
      expect(bindingRequests(h).length).toBeGreaterThan(0);
      for (const req of bindingRequests(h)) expect('versionScope' in req).toBe(false);
    }
  });

  it.each([
    ['RAG_EFFECTIVE_DATES off', ON],
    ['RAG_EFFECTIVE_DATES on', { ...ON, RAG_EFFECTIVE_DATES: 'true' }],
  ])('%s: every translation request carries effectiveOn = D under an as-of date; without one the filters are today\'s', async (_label, env) => {
    const asOf = harness(env);
    await run(env, { filters: AS_OF });
    expect(asOf.translationRequests.length).toBeGreaterThan(0);
    for (const req of asOf.translationRequests) expect(req.filters.effectiveOn).toBe(D);
    for (const req of variantRequests(asOf)) expect(req.filters.effectiveOn).toBeUndefined();

    const plain = harness(env);
    await run(env);
    const shared = variantRequests(plain)[0]!.filters;
    for (const req of plain.translationRequests) expect(req.filters).toEqual(shared);
  });

  it('under an as-of date a sub-question with its own scope searches the as-of scope; without one it searches its own', async () => {
    const variants: QueryVariant[] = [
      { text: 'synthetic question about quillet', language: null, kind: 'original' },
      { text: 'synthetic part about quillet', language: null, kind: 'sub_question', subQuestionIndex: 0, versionScope: 'all' },
    ];
    const asOf = harness(ON);
    await run(ON, { filters: AS_OF, variants, extras: false });
    for (const req of variantRequests(asOf)) expect(req.versionScope).toEqual({ from: D, to: D });

    const plain = harness(ON);
    await run(ON, { variants, extras: false });
    expect(variantRequests(plain).map((req) => req.versionScope ?? null)).toContain('all');
  });

  it.each([
    ['the check RPC fails', ON, { check: { error: '57014' } } as HarnessOptions],
    ['the stage is disabled', { ...ON, RAG_DISABLED_STAGES: 'source_recheck' }, {} as HarnessOptions],
  ])('fail-safe when %s: translation-only candidates are dropped, the others kept, the record shows the failure', async (_label, env, options) => {
    const h = harness(env, options);
    const { output, recheck } = await run(env, { filters: AS_OF });
    const ids = output.fusedHits.map((row) => row.hit.chunkId);
    expect(ids).not.toContain('translation-only');
    expect(ids).toContain('shared');
    expect(ids).toContain('older');
    expect(recheck?.status).not.toBe('ok');
    expect(h.rpcCalls.some((call) => call.fn === RECHECK_RPC)).toBe(false);
    expect(output.sourceRecheck).toBeUndefined();
  });

  it('isAsOfUnfilteredList is true for the translation lists only', () => {
    for (const id of ['dense_tr:en', 'lexical_tr:en']) expect(isAsOfUnfilteredList(id)).toBe(true);
    for (const id of ['dense:0', 'lexical:1', 'term:0', 'attr:0', 'dense_domain:general', 'exact_id', 'table:0', 'ref:0']) {
      expect(isAsOfUnfilteredList(id)).toBe(false);
    }
  });
});

describe('search stage trace codes and backend route under an as-of date (G9-B-4)', () => {
  beforeEach(() => {
    uninstallDeps();
    resetRagConfigForTests();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRagConfigForTests();
    resetV2StartupForTests();
    vi.restoreAllMocks();
  });

  it('an effective as-of date puts as_of and superseded_dense_unavailable in the search detail', async () => {
    harness(ON);
    const { search } = await run(ON, { filters: AS_OF });
    expect(detailCodes(search)).toContain(AS_OF_APPLIED);
    expect(detailCodes(search)).toContain('superseded_dense_unavailable');
    expect(detailCodes(search)).not.toContain(AS_OF_IGNORED);
  });

  it('embed without RAG_EMBED_VERSION_SCOPE: as_of_ignored beside versions_ignored, current versions, no as-of check', async () => {
    const h = harness(ON);
    const { search, output } = await run(ON, { profile: 'embed', channel: 'embed', filters: AS_OF });
    expect(detailCodes(search)).toEqual(expect.arrayContaining([AS_OF_IGNORED, 'versions_ignored']));
    expect(detailCodes(search)).not.toContain(AS_OF_APPLIED);
    expect(h.rpcCalls.some((call) => call.fn === CHECK_RPC)).toBe(false);
    for (const req of h.requests) expect('versionScope' in req).toBe(false);
    expect(output.versionScope).toBe('current');
  });

  it('embed with both version switches honours the as-of date', async () => {
    const env = { ...ON, RAG_EMBED_VERSION_SCOPE: 'true' };
    const h = harness(env);
    const { search } = await run(env, { profile: 'embed', channel: 'embed', filters: AS_OF });
    expect(detailCodes(search)).toContain(AS_OF_APPLIED);
    expect(h.rpcCalls.some((call) => call.fn === CHECK_RPC)).toBe(true);
  });

  it('a selected backend without the version capability: pgvector serves the as-of request, degraded, and the check still runs', async () => {
    const h = harness(ON, { capable: false });
    const { search, recheck } = await run(ON, { filters: AS_OF, extras: false });
    expect(h.requests).toHaveLength(0);
    const hybrid = h.rpcCalls.filter((call) => call.fn === 'hybrid_search_chunks');
    expect(hybrid.length).toBeGreaterThan(0);
    expect(search?.status).toBe('degraded');
    expect(detailCodes(search)).toContain('backend_field_unsupported');
    expect(recheck?.detail).toBe(`as_of=${D}`);
    expect(h.rpcCalls.some((call) => call.fn === RECHECK_RPC)).toBe(false);
  });

  it.each([
    ['no filters', undefined],
    ['versions all', { versionScope: 'all' as const }],
  ])('RAG_AS_OF_FILTER at its default (%s): no as-of code, no as-of check, no new stage record', async (_label, filters) => {
    const h = harness(BASE);
    const { stages } = await run(BASE, filters ? { filters } : {});
    for (const row of stages) {
      expect(detailCodes(row)).not.toContain(AS_OF_APPLIED);
      expect(detailCodes(row)).not.toContain(AS_OF_IGNORED);
    }
    expect(stages.some((row) => row.name === 'source_recheck')).toBe(false);
    expect(h.rpcCalls.some((call) => call.fn === CHECK_RPC)).toBe(false);
  });
});
