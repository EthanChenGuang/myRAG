import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm } from '../../../eval/harness/fake-query-llm.mts';
import { runRetrieval } from '@/lib/rag';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type {
  BackendLegs,
  BackendSearchRequest,
  BackendTranslationSearchRequest,
  RetrievalBackend,
  RetrievalFilterInput,
  RetrievalFilters,
  TranslationHit,
} from '@/lib/rag/backend/types';
import type { CacheQuery, SemanticCache } from '@/lib/rag/cache/types';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import type { QueryEmbedding } from '@/lib/rag/embeddings/query-embedding';
import { asOfProposal, asOfProposalEnabled, explicitAsOfDate, type AsOfProposalInput } from '@/lib/rag/query/plan';
import { runQueryLayer } from '@/lib/rag/query/run-layer';
import { mintScope, scopeKey } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, RetrievalCacheContext, StageOverrides } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import {
  AS_OF_APPLIED,
  AS_OF_PROPOSAL_FALLBACK,
  AS_OF_PROPOSED,
  IDENTIFIER_FILTER_FALLBACK,
  runSearchStages,
  type SearchStagesInput,
} from '@/lib/rag/v2/stages/search';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const D = '2025-03-15';
const D_RANGE = { from: D, to: D };
const CHECK_RPC = 'rag_as_of_valid_chunks';
const RECHECK_RPC = 'rag_source_recheck';
const DATED_QUESTION = `What did the quillet rule say on ${D}?`;
const PLAIN_QUESTION = 'What does the quillet rule say?';
const BASE = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true', RAG_AS_OF_FILTER: 'true' };
const LAYER = { ...BASE, RAG_QUERY_LAYER: 'true', RAG_QUERY_DATE_NORMALIZE: 'true' };
const PROPOSE = { ...LAYER, RAG_AS_OF_PROPOSE: 'true' };

function config(env: Record<string, string>): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

function quiet() {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
}

function reset() {
  uninstallDeps();
  resetRagConfigForTests();
  resetRetrievalBackendForTests();
  resetV2StartupForTests();
}

const detailCodes = (row: { detail?: string } | undefined) => row?.detail?.split(';') ?? [];

describe('explicitAsOfDate and asOfProposal (D-37, CAP-05)', () => {
  afterEach(() => resetRagConfigForTests());

  it.each([
    ['ISO', `rules on ${D}`, D],
    ['month name', 'rules on 15 March 2025', D],
    ['month name first', 'rules on March 15, 2025', D],
    ['CJK year-month-day', '2025年3月15日的规定', D],
    ['the same date twice', `rules on ${D}, yes ${D}`, D],
    ['two different dates', `rules on ${D} and 2025-04-01`, null],
    ['an ambiguous slash date', 'rules on 03/04/2025', null],
    ['no date', 'rules today', null],
    ['a year and month only', 'rules in 2025-03', null],
  ])('%s', (_label, text, expected) => {
    expect(explicitAsOfDate(text)).toBe(expected);
  });

  const cfg = () => config(PROPOSE);
  const base = (over: Partial<AsOfProposalInput> = {}): AsOfProposalInput => ({
    enabled: true,
    profile: 'chat',
    config: cfg(),
    standalone: DATED_QUESTION,
    original: DATED_QUESTION,
    filters: undefined,
    callerVersionsCurrent: false,
    ...over,
  });

  it('gives D when every condition holds, for chat, embed (with its switch) and eval', () => {
    expect(asOfProposal(base())).toBe(D);
    expect(asOfProposal(base({ profile: 'eval' }))).toBe(D);
    expect(asOfProposal(base({ profile: 'embed', channel: 'embed', config: config({ ...PROPOSE, RAG_EMBED_VERSION_SCOPE: 'true' }) }))).toBe(D);
  });

  it.each<[string, Partial<AsOfProposalInput>]>([
    ['the switch off', { enabled: false }],
    ['voice', { profile: 'voice' }],
    ['the caller sent an as-of date', { filters: { asOf: '2024-01-01', versionScope: { from: '2024-01-01', to: '2024-01-01' } } }],
    ['the caller sent versions all', { filters: { versionScope: 'all' } }],
    ['the caller sent a versions range', { filters: { versionScope: { from: '2024-01-01', to: '2024-12-31' } } }],
    ['the caller sent a date range', { filters: { dateRange: { from: '2024-01-01', to: '2024-12-31' } } as RetrievalFilterInput }],
    ['the caller asked for current versions', { callerVersionsCurrent: true }],
    ['embed without RAG_EMBED_VERSION_SCOPE', { profile: 'embed', channel: 'embed' }],
    ['chat over the embed channel without RAG_EMBED_VERSION_SCOPE', { channel: 'embed' }],
    ['a relative-time expression in the standalone question', { standalone: `What changed since yesterday compared to ${D}?` }],
    ['a relative-time expression in the original', { original: `What changed since yesterday compared to ${D}?` }],
    ['no date', { standalone: PLAIN_QUESTION, original: PLAIN_QUESTION }],
  ])('gives null with %s', (_label, over) => {
    expect(asOfProposal(base(over))).toBeNull();
  });

  it('reads the standalone question first, then the original when the two differ', () => {
    expect(asOfProposal(base({ standalone: PLAIN_QUESTION, original: DATED_QUESTION }))).toBe(D);
    expect(asOfProposal(base({ standalone: 'rules on 2024-02-02', original: DATED_QUESTION }))).toBe('2024-02-02');
  });

  it('asOfProposalEnabled needs the effective switch and date normalisation for the request', () => {
    expect(asOfProposalEnabled(config(PROPOSE), 'chat', undefined)).toBe(true);
    expect(asOfProposalEnabled(config(LAYER), 'chat', undefined)).toBe(false);
    expect(asOfProposalEnabled(config({ ...PROPOSE, RAG_QUERY_DATE_NORMALIZE: 'false' }), 'chat', undefined)).toBe(false);
    expect(asOfProposalEnabled(config({ ...PROPOSE, RAG_DISABLED_STAGES: 'normalize_dates' }), 'chat', undefined)).toBe(false);
    const offOverride: StageOverrides = { queryLayer: { transforms: { normalizeDates: false } } };
    expect(asOfProposalEnabled(config(PROPOSE), 'eval', offOverride)).toBe(false);
    expect(asOfProposalEnabled(config(PROPOSE), 'chat', offOverride)).toBe(true);
  });
});

const CONTEXT: RetrievalCacheContext = {
  generatorModel: 'provider/model-a',
  systemPromptHash: 'b'.repeat(64),
  webSearch: false,
  mcpTools: false,
  chatId: null,
};

function memoryCache() {
  const checks: CacheQuery[] = [];
  const cache: SemanticCache = {
    async check(q) {
      checks.push(q);
      return null;
    },
    async store() {},
    async invalidateTenant() {
      return 0;
    },
  };
  return { cache, checks };
}

async function runLayer(envOver: Record<string, string>, query: string, profile: Profile = 'chat', stageOverrides?: StageOverrides) {
  resetRagConfigForTests();
  const fake = createFakeQueryLlm({ table: { version: 1, entries: [] } });
  const memory = memoryCache();
  setRagDepsForTests({ queryLlm: () => fake, semanticCache: () => memory.cache });
  const collector = createTraceCollector({ profile, tenantKey: scopeKey(scope) });
  const signal = new AbortController().signal;
  const env = { ...envOver, RAG_SEMANTIC_CACHE: 'pgvector' };
  const out = await runQueryLayer({
    input: {
      scope,
      query,
      profile,
      signal,
      options: { ragMode: 'strict', webSearchEnabled: false },
      cacheContext: CONTEXT,
      ...(stageOverrides ? { stageOverrides } : {}),
    },
    config: loadRagConfig(env),
    profile,
    signal,
    collector,
    ...(stageOverrides ? { stageOverrides } : {}),
    scope,
    cache: {
      embed: async (): Promise<QueryEmbedding> => ({ vector: [0.1, 0.2, 0.3], profile: null }),
      retrievalConfigHash: async () => 'e'.repeat(64),
    },
  });
  return { out, record: collector.stages().find((row) => row.name === 'semantic_cache'), checks: memory.checks };
}

describe('the proposal in the query layer: one computation, the cache fact and the outcome field (G9-B-4)', () => {
  beforeEach(() => {
    reset();
    quiet();
  });
  afterEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  it('with the switch effective a dated question bypasses the cache as version_scope and the outcome carries D', async () => {
    const { out, record, checks } = await runLayer(PROPOSE, DATED_QUESTION);
    expect(record).toMatchObject({ status: 'disabled', detail: 'bypass=version_scope', counts: { bypass_version_scope: 1 } });
    expect(checks).toHaveLength(0);
    expect(out.asOfProposal).toBe(D);
  });

  it('with the switch off the same question records what it records today and the outcome has no field', async () => {
    const off = await runLayer(LAYER, DATED_QUESTION);
    expect(off.record?.detail).not.toBe('bypass=version_scope');
    expect('asOfProposal' in off.out).toBe(false);
  });

  it('a question without a date gets no proposal and no version_scope bypass with the switch on', async () => {
    const { out, record } = await runLayer(PROPOSE, PLAIN_QUESTION);
    expect(record?.detail).not.toBe('bypass=version_scope');
    expect('asOfProposal' in out).toBe(false);
  });

  it('an eval run whose layer override turns date normalisation off proposes nothing', async () => {
    const { out } = await runLayer(PROPOSE, DATED_QUESTION, 'eval', { queryLayer: { transforms: { normalizeDates: false } } });
    expect('asOfProposal' in out).toBe(false);
  });
});

interface Harness {
  requests: BackendSearchRequest[];
  translationRequests: BackendTranslationSearchRequest[];
  rpcCalls: Array<{ fn: string; args: Record<string, unknown> }>;
}

interface HarnessOptions {
  /** The SQL legs find nothing under a version scope (a dated search with no hit). */
  emptyWhenScoped?: boolean;
  /** What rag_as_of_valid_chunks answers: the kept ids, or an error code. */
  check?: { kept: string[] } | { error: string };
  /** The identifier resolve finds one identifier, and the filtered legs find nothing. */
  identifiers?: boolean;
}

function harness(env: Record<string, string>, options: HarnessOptions = {}): Harness {
  const requests: BackendSearchRequest[] = [];
  const translationRequests: BackendTranslationSearchRequest[] = [];
  const rpcCalls: Harness['rpcCalls'] = [];
  const legs: BackendLegs = {
    dense: [hit('shared', { rank: 1, similarity: 0.8 })],
    lexical: [hit('shared', { rank: 1, lexicalScore: 1 }), hit('older', { rank: 2, lexicalScore: 0.9, isCurrent: false, documentVersion: 1 })],
  };
  const translationHits: TranslationHit[] = [{ leg: 'dense', translationLanguage: 'en', hit: hit('translation-only', { rank: 1 }) }];
  const backend: RetrievalBackend = {
    id: 'pgvector',
    capabilities: { versionScope: true, identifierFilter: true },
    search: async (req) => {
      requests.push(req);
      if (options.emptyWhenScoped && req.versionScope !== undefined) return { dense: [], lexical: [] };
      if (options.identifiers && req.identifiersNorm) return { dense: [], lexical: [] };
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
      } else if (fn === 'rag_identifier_resolve' && options.identifiers) {
        response = { data: (callArgs.p_norm as string[]).map((norm) => ({ norm })), error: null } as RpcResponse;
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
  filters?: RetrievalFilterInput;
  shared?: RetrievalFilters;
  proposal?: string;
  translations?: boolean;
  query?: string;
}

async function run(env: Record<string, string>, options: RunOptions = {}) {
  const profile = options.profile ?? 'chat';
  const cfg = config(env);
  await verifyV2Startup();
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const searchInput: SearchStagesInput = {
    input: {
      scope,
      query: options.query ?? DATED_QUESTION,
      profile,
      signal: new AbortController().signal,
      ...(options.filters ? { retrievalFilters: options.filters } : {}),
    },
    scope,
    config: cfg,
    profile,
    params: effectiveRetrievalParams(profile === 'eval' ? 'eval' : profile, cfg, null),
    embedding: { vector: [0.1, 0.2], profile: null },
    signal: new AbortController().signal,
    collector,
    ...(options.shared ? { filters: options.shared } : {}),
    ...(options.translations ? { translations: { languages: ['en'], stale: [], failures: [] } } : {}),
    ...(options.proposal ? { asOfProposal: options.proposal } : {}),
  };
  const output = await runSearchStages(searchInput);
  const stages = collector.stages();
  return {
    output,
    stages,
    searches: stages.filter((row) => row.name === 'search'),
    recheck: stages.find((row) => row.name === 'source_recheck'),
  };
}

describe('the search stage under a proposed as-of date (D-37, G9-B-5)', () => {
  beforeEach(() => {
    reset();
    quiet();
  });
  afterEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  it('every leg runs under the as-of state for D, the check runs, the detail carries as_of and as_of_proposed', async () => {
    const h = harness(PROPOSE);
    const { output, searches, recheck } = await run(PROPOSE, { proposal: D, translations: true });
    expect(searches).toHaveLength(1);
    expect(detailCodes(searches[0])).toEqual(expect.arrayContaining([AS_OF_APPLIED, AS_OF_PROPOSED]));
    expect(h.requests.length).toBeGreaterThan(0);
    for (const req of h.requests) expect(req.versionScope).toEqual(D_RANGE);
    for (const req of h.translationRequests) expect(req.filters.effectiveOn).toBe(D);
    const checks = h.rpcCalls.filter((call) => call.fn === CHECK_RPC);
    expect(checks).toHaveLength(1);
    expect(checks[0]!.args.p_as_of).toBe(D);
    expect(recheck?.detail).toBe(`as_of=${D}`);
    expect(output.versionScope).toEqual(D_RANGE);
    expect(output.fusedHits.map((row) => row.hit.chunkId)).not.toContain('older');
  });

  it('with RAG_EFFECTIVE_DATES on the legs receive effectiveOn = D in place of today', async () => {
    const env = { ...PROPOSE, RAG_EFFECTIVE_DATES: 'true' };
    const h = harness(env);
    await run(env, { proposal: D, shared: { currentOnly: true, effectiveOn: '2026-12-08' } });
    expect(h.requests.length).toBeGreaterThan(0);
    for (const req of h.requests) expect(req.filters.effectiveOn).toBe(D);
  });

  it('without a proposal nothing changes: no versionScope, no as-of code, no check', async () => {
    const h = harness(PROPOSE);
    const { searches } = await run(PROPOSE);
    for (const req of h.requests) expect('versionScope' in req).toBe(false);
    expect(detailCodes(searches[0])).not.toContain(AS_OF_PROPOSED);
    expect(h.rpcCalls.some((call) => call.fn === CHECK_RPC)).toBe(false);
  });

  it('the caller\'s own as-of date wins over a proposal that reached the stage', async () => {
    const own = '2024-06-01';
    const h = harness(PROPOSE);
    const { searches } = await run(PROPOSE, { proposal: D, filters: { asOf: own, versionScope: { from: own, to: own } } });
    for (const req of h.requests) expect(req.versionScope).toEqual({ from: own, to: own });
    expect(detailCodes(searches[0])).toContain(AS_OF_APPLIED);
    expect(detailCodes(searches[0])).not.toContain(AS_OF_PROPOSED);
  });

  it('an empty dated search reruns the legs once without the proposal, recorded, and is served as without it', async () => {
    const h = harness({ ...PROPOSE, RAG_SOURCE_RECHECK: 'true' }, { emptyWhenScoped: true });
    const { output, searches } = await run({ ...PROPOSE, RAG_SOURCE_RECHECK: 'true' }, { proposal: D, translations: true });
    expect(searches).toHaveLength(2);
    expect(detailCodes(searches[1])).toContain(AS_OF_PROPOSAL_FALLBACK);
    expect(detailCodes(searches[1])).not.toContain(AS_OF_APPLIED);
    expect(detailCodes(searches[1])).not.toContain(AS_OF_PROPOSED);
    expect(h.rpcCalls.some((call) => call.fn === CHECK_RPC)).toBe(false);
    expect(h.rpcCalls.some((call) => call.fn === RECHECK_RPC)).toBe(true);
    expect(output.versionScope).toBe('current');
    expect(output.fusedHits.map((row) => row.hit.chunkId)).toContain('shared');
    const unscoped = h.requests.filter((req) => !('versionScope' in req));
    expect(unscoped.length).toBeGreaterThan(0);
  });

  it('the same empty search under the caller\'s own as-of date is never retried', async () => {
    const h = harness(PROPOSE, { emptyWhenScoped: true });
    const { searches } = await run(PROPOSE, { filters: { asOf: D, versionScope: D_RANGE } });
    expect(searches).toHaveLength(1);
    expect(detailCodes(searches[0])).not.toContain(AS_OF_PROPOSAL_FALLBACK);
    for (const req of h.requests) expect(req.versionScope).toEqual(D_RANGE);
  });

  it('a dated search that found something is not retried', async () => {
    harness(PROPOSE);
    const { searches } = await run(PROPOSE, { proposal: D });
    expect(searches).toHaveLength(1);
    expect(detailCodes(searches[0])).not.toContain(AS_OF_PROPOSAL_FALLBACK);
  });

  it('on a failed check the fail-safe drops candidates only the undated lists found', async () => {
    harness(PROPOSE, { check: { error: '57014' } });
    const { output } = await run(PROPOSE, { proposal: D, translations: true });
    const ids = output.fusedHits.map((row) => row.hit.chunkId);
    expect(ids).not.toContain('translation-only');
    expect(ids).toContain('shared');
  });

  it('identifier filter and proposal: the identifier fallback runs first, then the proposal retry, at most once', async () => {
    const env = { ...PROPOSE, RAG_IDENTIFIER_INDEX: 'true', RAG_IDENTIFIER_FILTER: 'true' };
    harness(env, { emptyWhenScoped: true, identifiers: true });
    const { searches } = await run(env, { proposal: D, query: `What did form QX-4471 say on ${D}?` });
    const codes = searches.map(detailCodes);
    expect(searches).toHaveLength(3);
    expect(codes[0]).toEqual(expect.arrayContaining([AS_OF_PROPOSED]));
    expect(codes[1]).toEqual(expect.arrayContaining([IDENTIFIER_FILTER_FALLBACK, AS_OF_PROPOSED]));
    expect(codes[2]).toEqual(expect.arrayContaining([IDENTIFIER_FILTER_FALLBACK, AS_OF_PROPOSAL_FALLBACK]));
    expect(codes[2]).not.toContain(AS_OF_PROPOSED);
  });
});

function pipelineBackend(requests: BackendSearchRequest[]): RetrievalBackend {
  return {
    id: 'pgvector',
    capabilities: { versionScope: true, identifierFilter: true },
    async search(req) {
      requests.push(req);
      return { dense: [hit('chunk-1', { rank: 1, similarity: 0.9 })], lexical: [] } satisfies BackendLegs;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
}

async function runPipeline(env: Record<string, string>, query: string, profile: Profile = 'chat') {
  resetActiveChunkingProfilesForTests();
  const fake = createFakeQueryLlm({ table: { version: 1, entries: [] } });
  const memory = memoryCache();
  const rpcCalls: Harness['rpcCalls'] = [];
  const rpc: RpcClient = {
    rpc(fn, args): RpcRequest {
      rpcCalls.push({ fn, args: (args ?? {}) as Record<string, unknown> });
      const response = { data: [], error: null } as RpcResponse;
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => Promise.resolve(response).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  const fullEnv = { ...env, RAG_SEMANTIC_CACHE: 'pgvector' };
  installDeps({
    embedder: fakeEmbedder().embedder,
    adminClient: adminWithRpc(rpc, fakeAssemblyAdmin()),
    queryLlm: () => fake,
    semanticCache: () => memory.cache,
    ragEnv: () => fullEnv,
  });
  const requests: BackendSearchRequest[] = [];
  setRetrievalBackendForTests(pipelineBackend(requests));
  await verifyV2Startup();
  const collector = createTraceCollector({ profile, tenantKey: scopeKey(scope) });
  await runRetrieval({
    scope,
    query,
    profile,
    options: { ragMode: 'strict', webSearchEnabled: false, maxResults: 25 },
    signal: new AbortController().signal,
    trace: collector,
    cacheContext: CONTEXT,
  });
  const stages = collector.stages();
  return { stages, requests, rpcCalls, checks: memory.checks };
}

describe('the v2 pipeline carries the layer\'s proposal to the search stage (T-09-196)', () => {
  beforeEach(() => {
    reset();
    quiet();
  });
  afterEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  it('the search stage applies exactly the date the cache stage bypassed for', async () => {
    const { stages, requests, rpcCalls, checks } = await runPipeline(PROPOSE, DATED_QUESTION);
    const cache = stages.find((row) => row.name === 'semantic_cache');
    expect(cache).toMatchObject({ status: 'disabled', detail: 'bypass=version_scope' });
    expect(checks).toHaveLength(0);
    const search = stages.find((row) => row.name === 'search');
    expect(detailCodes(search)).toEqual(expect.arrayContaining([AS_OF_APPLIED, AS_OF_PROPOSED]));
    expect(requests.length).toBeGreaterThan(0);
    for (const req of requests) expect(req.versionScope).toEqual(D_RANGE);
    const check = rpcCalls.find((call) => call.fn === CHECK_RPC);
    expect(check?.args.p_as_of).toBe(D);
  });

  it('with the switch off, with the layer off and for voice no stage carries as_of or as_of_proposed', async () => {
    for (const [env, profile] of [
      [LAYER, 'chat'],
      [{ ...BASE, RAG_AS_OF_PROPOSE: 'true' }, 'chat'],
      [PROPOSE, 'voice'],
    ] as Array<[Record<string, string>, Profile]>) {
      reset();
      const { stages, requests } = await runPipeline(env, DATED_QUESTION, profile);
      for (const row of stages) {
        expect(detailCodes(row)).not.toContain(AS_OF_APPLIED);
        expect(detailCodes(row)).not.toContain(AS_OF_PROPOSED);
      }
      for (const req of requests) expect('versionScope' in req).toBe(false);
    }
  });
});
