import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startPythonRetrievalWorker, type PythonRetrievalWorker } from '../../../eval/harness/python-retrieval.mts';
import { createFakeQueryLlm } from '../../../eval/harness/fake-query-llm.mts';
import { getRetrievalBackend, resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { getRagDeps, resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import { runRetrieval } from '@/lib/rag';
import { mintScope, scopeKey, withAccess, type TenantScope } from '@/lib/rag/tenant/scope';
import { mintAccessScope, scopeAccessFilter, type ScopeAccessFilter } from '@/lib/rag/tenant/access';
import { StageError } from '@/lib/rag/pipeline';
import type { HistoryTurn, Profile, QueryVariant } from '@/lib/rag/types';
import { RetrievalBackendError, type RpcClient, type RpcRequest, type RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import {
  assertStage1Supported,
  PYTHON_CORE_UNSUPPORTED_CODES,
  PythonCoreReplyError,
  PythonCoreUnsupportedError,
  runPythonCoreOrFallback,
  runPythonRetrievalCore,
  SEARCH_INPUT_DISPOSITION,
  type PythonCoreUnsupportedCode,
  type RetrievalCoreDelegate,
  type RetrievalCoreReply,
  type RetrievalCoreRequest,
} from '@/lib/rag/v2/python-core';
import { runSearchStages, type SearchStagesInput } from '@/lib/rag/v2/stages/search';
import {
  RetrieveRequestSchema,
  RetrieveResultSchema,
  RetrieveSearchPayloadSchema,
  RetrieveTenantTokenSchema,
} from '@/lib/rag-eval/contracts.generated';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { StageRecord } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { resetLexstatsCacheForTests } from '@/lib/rag/lexical/stats';
import { fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps, type FakeRpcCall } from '../helpers/pipeline-fakes';
import { comparableCalls } from '../../helpers/python-parity-calls';

// Phase 8 D-31: the eval-only seam is inert by default and reachable only for profile eval.

// The search input the pipeline built for the Python core, captured so the refusal and reply tests start from a real request.
const captured = vi.hoisted(() => ({ inputs: [] as unknown[] }));
vi.mock('@/lib/rag/v2/python-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/v2/python-core')>();
  return {
    ...actual,
    runPythonRetrievalCore: (ctx: SearchStagesInput, delegate: RetrievalCoreDelegate) => {
      captured.inputs.push(ctx);
      return actual.runPythonRetrievalCore(ctx, delegate);
    },
  };
});

const BASE_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none' } as const;
// Plan 08-21 Task 3: the two BM25 configurations of the fixture runs v2-lexical-bm25-on and v2-lexical-bm25-cluster-df-on.
const BM25_ENV = { RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_BM25_K1: '1.2', RAG_LEXICAL_BM25_B: '0.75' } as const;
const BM25_CLUSTER_ENV = { ...BM25_ENV, RAG_DUP_CLUSTERS: 'true', RAG_LEXICAL_DF_MODE: 'cluster' } as const;
const REPO_ROOT = path.resolve(__dirname, '../../..');
const SEARCH_SOURCE = path.join(REPO_ROOT, 'src/lib/rag/v2/stages/search.ts');

const scope = mintScope('single', null, null);
const CHUNK = '00000000-0000-4000-8000-000000000001';
const DOCUMENT = '00000000-0000-4000-8000-0000000000d1';

// The request id the fixed reply carries; the fakes below echo the id of the request they answer, as the core does.
const FIXED_REQUEST_ID = '0'.repeat(31) + '1';

const FIXED_REPLY: RetrievalCoreReply = {
  contract_version: 1,
  request_id: FIXED_REQUEST_ID,
  fused_hits: [
    {
      hit: {
        rank: 1,
        chunk_id: CHUNK,
        document_id: DOCUMENT,
        parent_id: null,
        content: 'fixture chunk body',
        metadata: {},
        chunk_index: 0,
        section_path: [],
        chunk_kind: null,
        similarity: 0.9,
        lexical_score: null,
        doc_type: null,
        language: 'en',
        document: { filename: 'fixture.md', created_at: null, metadata: {}, content_preview: '' },
      },
      score: 1 / 61,
      ranks: { 'dense:0': 1 },
    },
  ],
  dedupe_counts: { candidates_in: 1, deduped: 0, rerank_input: 1, capped_from: 1 },
  dense_modes: ['exact'],
  stages: [
    { name: 'search', status: 'ok', started_ms: 0, ended_ms: 1, candidates_in: null, candidates_out: 1, counts: { dense: 1, lexical: 0 } },
    { name: 'fuse', status: 'ok', started_ms: 1, ended_ms: 1, candidates_in: null, candidates_out: 1 },
    {
      name: 'dedupe',
      status: 'ok',
      started_ms: 1,
      ended_ms: 2,
      candidates_in: 1,
      candidates_out: 1,
      counts: { candidates_in: 1, deduped: 0, rerank_input: 1, capped_from: 1 },
    },
  ],
  rpc_calls: 1,
};

const HYBRID_ROWS = [
  {
    leg: 'dense',
    rank: 1,
    chunk_id: CHUNK,
    document_id: DOCUMENT,
    content: 'fixture chunk body',
    metadata: null,
    chunk_index: 0,
    similarity: 0.9,
    lexical_score: null,
    doc_type: null,
    language: 'en',
    parent_id: null,
    section_path: null,
    chunk_kind: null,
    document_filename: 'fixture.md',
    document_created_at: null,
    document_metadata: null,
    document_content_preview: null,
    dense_mode: 'exact',
  },
];

/** One answer of the scripted edge: the HTTP status and the JSON body PostgREST would send. */
type ScriptedAnswer = { status: number; body: unknown };
/** Given the function name and the parsed arguments, the answer both arms see (the TS fake client and the HTTP edge). */
type Responder = (fn: string, args: Record<string, unknown>) => ScriptedAnswer;

/** While set, the TS search client answers from this responder instead of the HYBRID_ROWS fake. */
let scripted: Responder | null = null;

function scriptedRequest(fn: string, args: Record<string, unknown>, responder: Responder): RpcRequest {
  const answer = responder(fn, structuredClone(args));
  const response: RpcResponse =
    answer.status >= 200 && answer.status < 300
      ? { data: answer.body ?? null, error: null }
      : { data: null, error: answer.body as RpcResponse['error'] };
  const request: RpcRequest = {
    abortSignal() {
      return request;
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve(response).then(onFulfilled, onRejected);
    },
  };
  return request;
}

let rpcCalls: FakeRpcCall[] = [];
// The argument bodies of every rpc call, recorded beside the fake (FakeRpcCall keeps the function name and the signal only).
let rpcArgs: Array<{ fn: string; args: Record<string, unknown> }> = [];
let delegateCalls: RetrievalCoreRequest[] = [];
// The scope each delegate call received: the token's tenant and access come from it (plan 08-20), never from a payload field.
let delegateScopes: TenantScope[] = [];

const fakeDelegate: RetrievalCoreDelegate = async (request, ctx) => {
  delegateCalls.push(request);
  delegateScopes.push(ctx.scope);
  return { ...structuredClone(FIXED_REPLY), request_id: request.request_id };
};

/** A delegate that answers every request with this reply, its request id echoed. */
function answering(reply: RetrievalCoreReply): RetrievalCoreDelegate {
  return async (request) => ({ ...structuredClone(reply), request_id: request.request_id });
}

/** A core request without its request id (the trace id of the collector that sent it). */
function withoutRequestId(request: RetrievalCoreRequest | undefined): RetrievalCoreRequest {
  expect(request).toBeDefined();
  return { ...request!, request_id: 'ignored' };
}

function install(): void {
  resetActiveChunkingProfilesForTests();
  const rpc = fakeRpcClient({ rows: HYBRID_ROWS as never });
  rpcCalls = rpc.calls;
  rpcArgs = [];
  const recording: RpcClient = {
    rpc(fn, args) {
      rpcArgs.push({ fn, args: structuredClone(args) });
      if (scripted) return scriptedRequest(fn, args, scripted);
      return rpc.client.rpc(fn, args);
    },
  };
  installDeps({
    embedder: fakeEmbedder().embedder,
    searchRpc: recording,
    ragEnv: () => ({ ...BASE_ENV }),
  });
  resetRetrievalBackendForTests();
}

async function retrieve(
  profile: Profile,
  extra: { stageOverrides?: import('@/lib/rag/types').StageOverrides; retrievalFilters?: import('@/lib/rag/backend/types').RetrievalFilterInput } = {},
) {
  await verifyV2Startup();
  return runRetrieval({ scope, query: 'neutral sample question', profile, options: {}, signal: new AbortController().signal, ...extra });
}

function hybridCalls(): number {
  return rpcCalls.filter((call) => call.fn === 'hybrid_search_chunks').length;
}

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetV2StartupForTests();
  delegateCalls = [];
  delegateScopes = [];
  captured.inputs = [];
  scripted = null;
  install();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRetrievalBackendForTests();
  vi.restoreAllMocks();
});

describe('Python core seam (Phase 8 D-31)', () => {
  it('without a retrievalCore an eval request reaches hybrid_search_chunks and no delegate is called', async () => {
    expect(getRagDeps().retrievalCore).toBeUndefined();
    const result = await retrieve('eval');
    expect(result.status).not.toBe('error');
    expect(hybridCalls()).toBeGreaterThan(0);
    expect(delegateCalls).toHaveLength(0);
  });

  it.each(['chat', 'embed', 'voice'] as const)('with a retrievalCore installed, profile %s never calls the delegate', async (profile) => {
    setRagDepsForTests({ retrievalCore: fakeDelegate });
    const result = await retrieve(profile);
    expect(result.status).not.toBe('error');
    expect(delegateCalls).toHaveLength(0);
    expect(hybridCalls()).toBeGreaterThan(0);
  });

  it('with a retrievalCore installed, profile eval calls the delegate once and not hybrid_search_chunks', async () => {
    setRagDepsForTests({ retrievalCore: fakeDelegate });
    const result = await retrieve('eval');
    expect(result.status).not.toBe('error');
    expect(delegateCalls).toHaveLength(1);
    expect(scopeKey(delegateScopes[0]!)).toBe('s:default');
    expect(delegateCalls[0]).not.toHaveProperty('tenant_key');
    expect(delegateCalls[0]).not.toHaveProperty('access');
    expect(hybridCalls()).toBe(0);
    expect(result.stages.map((stage) => stage.name)).toContain('python_runtime');
  });

  it('getRagDeps().retrievalCore is undefined after resetRagDepsForTests()', () => {
    setRagDepsForTests({ retrievalCore: fakeDelegate });
    expect(getRagDeps().retrievalCore).toBe(fakeDelegate);
    resetRagDepsForTests();
    expect(getRagDeps().retrievalCore).toBeUndefined();
  });
});

/** The real search input of an all-off eval request, as the pipeline handed it to the Python core. */
async function capturedInput(): Promise<SearchStagesInput> {
  setRagDepsForTests({ retrievalCore: fakeDelegate });
  const result = await retrieve('eval');
  expect(result.status).not.toBe('error');
  expect(captured.inputs).toHaveLength(1);
  return captured.inputs[0] as SearchStagesInput;
}

function freshCollector() {
  return createTraceCollector({ profile: 'eval', tenantKey: 's:default' });
}

function withConfig(base: SearchStagesInput, env: Record<string, string>): SearchStagesInput {
  return { ...base, config: loadRagConfig({ ...BASE_ENV, ...env }) };
}

function withV2(base: SearchStagesInput, v2: Partial<RagConfig['v2']>): SearchStagesInput {
  return { ...base, config: { ...base.config, v2: { ...base.config.v2, ...v2 } } as RagConfig };
}

function withVariant(base: SearchStagesInput, variant: Partial<NonNullable<SearchStagesInput['variants']>[number]>): SearchStagesInput {
  return { ...base, variants: [{ text: 'neutral sample question', language: null, kind: 'original', ...variant }] };
}

type RefusalCase = {
  code: PythonCoreUnsupportedCode;
  name: string;
  build: (base: SearchStagesInput) => SearchStagesInput;
  setup?: () => void | Promise<void>;
};

const REFUSAL_CASES: RefusalCase[] = [
  { code: 'filters_missing', name: 'no filters', build: (b) => ({ ...b, filters: undefined }) },
  { code: 'multiple_variants', name: 'zero variants', build: (b) => ({ ...b, variants: [] }) },
  {
    code: 'multiple_variants',
    name: '17 variants',
    build: (b) => ({
      ...b,
      variants: Array.from({ length: 17 }, (_unused, index) => ({ text: `neutral sample question ${index}`, language: null, kind: 'expanded' as const })),
    }),
  },
  {
    code: 'variant_kind',
    name: 'a terminology variant among others',
    build: (b) => ({
      ...b,
      variants: [
        { text: 'neutral sample question', language: null, kind: 'original' },
        { text: 'neutral sample term', language: null, kind: 'terminology' },
      ],
    }),
  },
  {
    code: 'version_scope',
    name: 'a non-current version scope',
    build: (b) => withV2({ ...b, input: { ...b.input, retrievalFilters: { versionScope: 'all' } } }, { versionScope: true }),
  },
  {
    code: 'version_scope',
    name: 'an as-of ask the embed channel ignores (plan 09-22: as_of_ignored is a TS-only code)',
    build: (b) =>
      withV2(
        { ...b, input: { ...b.input, channel: 'embed', retrievalFilters: { versionScope: { from: '2025-03-15', to: '2025-03-15' }, asOf: '2025-03-15' } } },
        { versionScope: true, asOfFilter: true },
      ),
  },
  {
    code: 'version_scope',
    name: 'an as-of date the query layer proposed (plan 09-24: as_of_proposed is a TS-only code)',
    build: (b) => withV2({ ...b, asOfProposal: '2025-03-15' }, { versionScope: true, asOfFilter: true }),
  },
  {
    code: 'version_scope',
    name: 'a variant with its own honoured version scope',
    build: (b) => withV2(withVariant(b, { versionScope: 'all' }), { versionScope: true }),
  },
  {
    code: 'version_scope',
    name: 'a second variant with its own honoured version scope',
    build: (b) =>
      withV2(
        {
          ...b,
          variants: [
            { text: 'neutral sample question', language: null, kind: 'original' },
            { text: 'neutral sample sub-question', language: null, kind: 'sub_question', subQuestionIndex: 0, versionScope: 'all' },
          ],
        },
        { versionScope: true },
      ),
  },
  {
    code: 'bindings',
    name: 'a planned binding leg',
    build: (b) => ({ ...b, bindings: { plan: { legs: [{} as never], controlLeg: null, failures: [] }, embeds: [] } }),
  },
  { code: 'search_delegate', name: 'a query framework delegate', build: (b) => ({ ...b, searchDelegate: (async () => ({})) as never }) },
  { code: 'translations', name: 'a planned translation leg', build: (b) => ({ ...b, translations: { languages: ['it'], stale: [], failures: [] } }) },
  { code: 'terminology', name: 'a terminology expansion', build: (b) => ({ ...b, terminology: { tokens: ['sample'], expansionWeight: 0.5 } }) },
  { code: 'lexical_options', name: 'lexical options', build: (b) => ({ ...b, lexical: {} as never }) },
  { code: 'attributes', name: 'an attribute search input', build: (b) => ({ ...b, attributes: {} as never }) },
  {
    code: 'reference_keys',
    name: 'a resolved reference with rows under RAG_REFERENCE_KEYS',
    build: (b) => withConfig({ ...b, references: { rows: [{}] } as never }, { RAG_REFERENCE_KEYS: 'true' }),
  },
  { code: 'speculative', name: 'a speculative handle', build: (b) => ({ ...b, speculative: {} as never }) },
  { code: 'rollout', name: 'a rollout chunking override', build: (b) => ({ ...b, rolloutChunkingOverride: { general: 'candidate-1' } }) },
  { code: 'rollout', name: 'a rollout span detail', build: (b) => ({ ...b, rolloutDetail: 'rollout=r1:candidate' }) },
  { code: 'stage_overrides', name: 'retrieval overrides', build: (b) => ({ ...b, stageOverrides: { retrievalOverrides: { candidatePoolSize: 10 } } }) },
  {
    code: 'stage_overrides',
    name: 'retrieval overrides on the input',
    build: (b) => ({ ...b, input: { ...b.input, stageOverrides: { retrievalOverrides: { candidatePoolSize: 10 } } } }),
  },
  {
    code: 'refusal_floor_history_fallback',
    name: 'trackHistoryFallback with a history_fallback variant (plan 06.2-59)',
    build: (b) => ({
      ...b,
      trackStandalone: true,
      trackHistoryFallback: true,
      variants: [
        { text: 'neutral sample follow-up', language: null, kind: 'original' as const },
        { text: 'neutral earlier question neutral sample follow-up', language: null, kind: 'history_fallback' as const },
      ],
    }),
  },
  { code: 'backend_not_pgvector', name: 'RAG_RETRIEVAL_BACKEND=weaviate', build: (b) => withConfig(b, { RAG_RETRIEVAL_BACKEND: 'weaviate' }) },
  {
    code: 'backend_not_pgvector',
    name: 'a registered backend that is not pgvector',
    build: (b) => b,
    setup: () => setRetrievalBackendForTests({ ...getRetrievalBackend(), id: 'fake-backend' } as never),
  },
  {
    code: 'lexical_icu_unavailable',
    name: 'RAG_LEXICAL_SEARCH=true while ICU cannot segment Chinese',
    build: (b) => withConfig(b, { RAG_LEXICAL_SEARCH: 'true' }),
    setup: async () => {
      resetV2StartupForTests();
      await verifyV2Startup({ icuSegmentsChinese: () => false });
    },
  },
  { code: 'identifier_filter', name: 'an effective identifier filter', build: (b) => withV2(b, { identifierFilter: true }) },
  { code: 'table_lookup', name: 'RAG_TABLE_LOOKUP=true', build: (b) => withConfig(b, { RAG_TABLE_LOOKUP: 'true' }) },
  { code: 'exact_id_lookup', name: 'RAG_EXACT_ID_LOOKUP=true', build: (b) => withConfig(b, { RAG_EXACT_ID_LOOKUP: 'true' }) },
  {
    code: 'exact_id_lookup',
    name: 'RAG_EXACT_ID_LOOKUP=true with the stage in RAG_DISABLED_STAGES',
    build: (b) => withConfig(b, { RAG_EXACT_ID_LOOKUP: 'true', RAG_DISABLED_STAGES: 'exact_id_lookup' }),
  },
  { code: 'source_recheck', name: 'RAG_SOURCE_RECHECK=true', build: (b) => withConfig(b, { RAG_SOURCE_RECHECK: 'true' }) },
  {
    code: 'source_recheck',
    name: 'RAG_SOURCE_RECHECK=true with the stage in RAG_DISABLED_STAGES',
    build: (b) => withConfig(b, { RAG_SOURCE_RECHECK: 'true', RAG_DISABLED_STAGES: 'source_recheck' }),
  },
  { code: 'dense_storage_halfvec', name: 'RAG_DENSE_STORAGE=halfvec', build: (b) => withConfig(b, { RAG_DENSE_STORAGE: 'halfvec' }) },
  {
    code: 'lexical_df_cutoff',
    name: 'RAG_LEXICAL_DF_CUTOFF=on with lexical search',
    build: (b) => withConfig(b, { RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_DF_CUTOFF: 'on' }),
  },
  { code: 'stage_disabled', name: 'dedupe in RAG_DISABLED_STAGES', build: (b) => withConfig(b, { RAG_DISABLED_STAGES: 'dedupe' }) },
  { code: 'stage_disabled', name: "dedupe in the eval request's disabledStages", build: (b) => ({ ...b, stageOverrides: { disabledStages: ['dedupe'] } }) },
];

const EXPECTED_CODES = [
  'filters_missing',
  'multiple_variants',
  'variant_kind',
  'version_scope',
  'bindings',
  'search_delegate',
  'translations',
  'terminology',
  'lexical_options',
  'attributes',
  'reference_keys',
  'speculative',
  'rollout',
  'stage_overrides',
  'refusal_floor_history_fallback',
  'backend_not_pgvector',
  'lexical_icu_unavailable',
  'identifier_filter',
  'table_lookup',
  'exact_id_lookup',
  'source_recheck',
  'dense_storage_halfvec',
  'lexical_df_cutoff',
  'stage_disabled',
];
/** The codes a member of SearchStagesInput drives (the first 15); the other nine come from the configuration. */
const INPUT_DRIVEN_CODES = EXPECTED_CODES.slice(0, 15);

function refusalCode(run: () => void): string | null {
  try {
    run();
  } catch (error) {
    if (error instanceof PythonCoreUnsupportedError) return error.code;
    throw error;
  }
  return null;
}

describe('Python core refusals (plan 08-04, closed list)', () => {
  it('PYTHON_CORE_UNSUPPORTED_CODES is exactly the 24 codes, in order', () => {
    expect([...PYTHON_CORE_UNSUPPORTED_CODES]).toEqual(EXPECTED_CODES);
    expect(PYTHON_CORE_UNSUPPORTED_CODES).toHaveLength(24);
    expect(PYTHON_CORE_UNSUPPORTED_CODES.indexOf('refusal_floor_history_fallback')).toBe(14);
  });

  it('every code has at least one refusal case', () => {
    const covered = new Set(REFUSAL_CASES.map((entry) => entry.code));
    const missing = PYTHON_CORE_UNSUPPORTED_CODES.filter((code) => !covered.has(code));
    expect(missing).toEqual([]);
  });

  it('the all-off eval request passes assertStage1Supported', async () => {
    const base = await capturedInput();
    expect(refusalCode(() => assertStage1Supported(base))).toBeNull();
    expect(refusalCode(() => assertStage1Supported({ ...base, terminology: null }))).toBeNull();
  });

  // Plan 08-26: 'current' reads what no scope reads (scopeForVariant drops it), so a sub-question variant scoped to it is served.
  it('a variant asking for the current versions passes assertStage1Supported', async () => {
    const base = await capturedInput();
    expect(refusalCode(() => assertStage1Supported(withVariant(base, { versionScope: 'current' })))).toBeNull();
  });

  it.each(REFUSAL_CASES.map((entry) => [entry.code, entry.name, entry] as const))('refuses %s: %s', async (code, _name, entry) => {
    const base = await capturedInput();
    await entry.setup?.();
    expect(refusalCode(() => assertStage1Supported(entry.build(base)))).toBe(code);
  });

  it('lexical search passes assertStage1Supported while ICU is available: the tokens TS computed are sent', async () => {
    const base = await capturedInput();
    resetV2StartupForTests();
    await verifyV2Startup({ icuSegmentsChinese: () => true });
    expect(refusalCode(() => assertStage1Supported(withConfig(base, { RAG_LEXICAL_SEARCH: 'true' })))).toBeNull();
  });

  const PASSING_CASES: Array<[string, (base: SearchStagesInput) => SearchStagesInput]> = [
    ...(['condensed', 'expanded', 'hyde', 'translated', 'sub_question', 'history_fallback'] as const).map(
      (kind) => [`a variant of kind ${kind}`, (b: SearchStagesInput) => withVariant(b, { kind })] as [string, (base: SearchStagesInput) => SearchStagesInput],
    ),
    ['a variant with applied filters', (b) => withVariant(b, { filters: { currentOnly: true, docTypes: ['general'] }, filterApplied: true })],
    ['trackStandalone', (b) => ({ ...b, trackStandalone: true })],
    ['trackTranslated', (b) => ({ ...b, trackTranslated: true })],
    ['trackHistoryFallback without a history_fallback variant', (b) => ({ ...b, trackStandalone: true, trackHistoryFallback: true })],
    [
      'a history_fallback variant without trackHistoryFallback',
      (b) => ({
        ...b,
        trackStandalone: true,
        variants: [
        { text: 'neutral sample follow-up', language: null, kind: 'original' as const },
        { text: 'neutral earlier question neutral sample follow-up', language: null, kind: 'history_fallback' as const },
      ],
      }),
    ],
    ['maxSearches', (b) => ({ ...b, maxSearches: 4 })],
    ['bm25 lexical scoring', (b) => withConfig(b, BM25_ENV)],
    ['bm25 lexical scoring with cluster document frequencies', (b) => withConfig(b, BM25_CLUSTER_ENV)],
    [
      '16 variants',
      (b) => ({
        ...b,
        variants: Array.from({ length: 16 }, (_unused, index) => ({ text: `neutral sample question ${index}`, language: null, kind: 'expanded' as const })),
      }),
    ],
  ];

  it.each(PASSING_CASES)('passes assertStage1Supported: %s', async (_name, build) => {
    const base = await capturedInput();
    expect(refusalCode(() => assertStage1Supported(build(base)))).toBeNull();
  });

  it('a refused request sends nothing to the delegate', async () => {
    const base = await capturedInput();
    const calls = delegateCalls.length;
    await expect(runPythonRetrievalCore({ ...base, speculative: {} as never }, fakeDelegate)).rejects.toBeInstanceOf(PythonCoreUnsupportedError);
    expect(delegateCalls).toHaveLength(calls);
  });

  it('a request tracking the history-fallback floor sends nothing to the delegate (plan 06.2-59)', async () => {
    const base = await capturedInput();
    const calls = delegateCalls.length;
    const input: SearchStagesInput = {
      ...base,
      trackStandalone: true,
      trackHistoryFallback: true,
      variants: [
        { text: 'neutral sample follow-up', language: null, kind: 'original' as const },
        { text: 'neutral earlier question neutral sample follow-up', language: null, kind: 'history_fallback' as const },
      ],
    };
    await expect(runPythonRetrievalCore(input, fakeDelegate)).rejects.toMatchObject({ code: 'refusal_floor_history_fallback' });
    expect(delegateCalls).toHaveLength(calls);
  });

  it('the stage timeouts of the eval overrides are not a refusal: they travel in timeouts_ms', async () => {
    setRagDepsForTests({ retrievalCore: fakeDelegate });
    const result = await retrieve('eval', { stageOverrides: { timeouts: { search: 4321, fuse: 1234, dedupe: 2345 } } });
    expect(result.status).not.toBe('error');
    expect(delegateCalls).toHaveLength(1);
    expect(delegateCalls[0]!.timeouts_ms).toEqual({ search: 4321, fuse: 1234, dedupe: 2345 });
  });
});

// Plan 06.2-60 (Phase 6 D-06 revision 2): the eval seam refuses a request whose refusal floor reads the history-fallback value with
// refusal_floor_history_fallback before any delegate call; through the fallback arm TS serves it, never ranking on Python hits.
describe('the history-fallback floor on the eval seam (plan 06.2-60)', () => {
  const FALLBACK_VARIANTS: NonNullable<SearchStagesInput['variants']> = [
    { text: 'neutral sample follow-up', language: null, kind: 'original' },
    { text: 'neutral earlier question neutral sample follow-up', language: null, kind: 'history_fallback' },
  ];
  const withFloor = (base: SearchStagesInput): SearchStagesInput => ({
    ...base,
    trackStandalone: true,
    trackHistoryFallback: true,
    variants: FALLBACK_VARIANTS,
  });

  it('without the fallback arm: PythonCoreUnsupportedError refusal_floor_history_fallback, the delegate never called', async () => {
    const base = await capturedInput();
    const calls = delegateCalls.length;
    const delegate = vi.fn(fakeDelegate);
    const error = await runPythonRetrievalCore(withFloor(base), delegate).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(PythonCoreUnsupportedError);
    expect((error as PythonCoreUnsupportedError).code).toBe('refusal_floor_history_fallback');
    expect(delegate).not.toHaveBeenCalled();
    expect(delegateCalls).toHaveLength(calls);
  });

  it('through the fallback arm: null, exactly one skipped python_runtime record, no Python stage record committed', async () => {
    const base = await capturedInput();
    const calls = delegateCalls.length;
    const collector = freshCollector();
    const output = await runPythonCoreOrFallback({ ...withFloor(base), collector }, fakeDelegate, undefined);
    expect(output).toBeNull();
    expect(delegateCalls).toHaveLength(calls);
    const stages = collector.stages();
    expect(stages.filter((stage) => stage.name === 'python_runtime')).toEqual([expect.objectContaining({ status: 'skipped' })]);
    expect(stages.map((stage) => stage.name)).toEqual(['python_runtime']);
  });

  describe('end to end through the pipeline (query layer on, condense of the follow-up fails with error)', () => {
    const PREVIOUS_USER = 'Tell me about the neutral sample service.';
    const HISTORY: HistoryTurn[] = [
      { role: 'user', content: PREVIOUS_USER },
      { role: 'assistant', content: 'The neutral sample service routes synthetic requests between modules.' },
    ];
    const FOLLOW_UP = 'What does it log?';
    const LAYER_ENV = {
      ...BASE_ENV,
      RAG_QUERY_LAYER: 'true',
      RAG_QUERY_HISTORY_FALLBACK: 'true',
      RAG_QUERY_EXPAND: 'false',
      RAG_QUERY_DECOMPOSE: 'false',
      RAG_QUERY_TRANSLATE: 'false',
      RAG_QUERY_DATE_NORMALIZE: 'false',
      RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'true',
    } as const;

    function installLayer(seam: boolean): void {
      uninstallDeps();
      resetActiveChunkingProfilesForTests();
      const rpc = fakeRpcClient({ rows: HYBRID_ROWS as never });
      rpcCalls = rpc.calls;
      installDeps({ embedder: fakeEmbedder().embedder, searchRpc: rpc.client, ragEnv: () => ({ ...LAYER_ENV }) });
      const fake = createFakeQueryLlm({ table: { version: 1, entries: [{ transform: 'condense', query: FOLLOW_UP, fail: 'error' }] } });
      setRagDepsForTests({ queryLlm: () => fake, ...(seam ? { retrievalCore: fakeDelegate, retrievalCoreFallback: true } : {}) });
      resetRetrievalBackendForTests();
    }

    async function followUp() {
      await verifyV2Startup();
      return runRetrieval({ scope, query: FOLLOW_UP, profile: 'eval', options: {}, history: HISTORY, signal: new AbortController().signal });
    }

    const decision = (result: Awaited<ReturnType<typeof followUp>>) => ({
      status: result.status,
      reason: result.reason,
      refusal: result.refusal ?? null,
      candidates: result.candidates.map((candidate) => candidate.chunk_id),
      kept: result.kept.map((chunk) => chunk.chunk_id),
    });

    it('the request falls back to TS with one skipped record; its decision equals a TS-only run', async () => {
      installLayer(true);
      const seamResult = await followUp();
      expect(delegateCalls).toHaveLength(0);
      expect(hybridCalls()).toBeGreaterThan(0);
      expect(seamResult.stages.filter((stage) => stage.name === 'python_runtime')).toEqual([expect.objectContaining({ status: 'skipped' })]);
      expect(seamResult.stages.filter((stage) => stage.name === 'search')).toHaveLength(1);
      expect(seamResult.queryPlan?.variants?.map((variant) => variant.kind)).toContain('history_fallback');

      installLayer(false);
      const ts = await followUp();
      expect(ts.stages.filter((stage) => stage.name === 'python_runtime')).toHaveLength(0);
      expect(decision(seamResult)).toEqual(decision(ts));
      expect(untimed(seamResult.stages.filter((stage) => stage.name !== 'python_runtime'))).toEqual(untimed(ts.stages));
    });
  });

  it('check order: an earlier refused member wins (speculative); the new code comes before the configuration-driven ones', async () => {
    const base = await capturedInput();
    expect(refusalCode(() => assertStage1Supported({ ...withFloor(base), speculative: {} as never }))).toBe('speculative');
    expect(refusalCode(() => assertStage1Supported({ ...withFloor(base), stageOverrides: { disabledStages: ['dedupe'] } }))).toBe(
      'refusal_floor_history_fallback',
    );
    expect(refusalCode(() => assertStage1Supported(withConfig(withFloor(base), { RAG_DISABLED_STAGES: 'dedupe' })))).toBe(
      'refusal_floor_history_fallback',
    );
    expect(refusalCode(() => assertStage1Supported(withConfig(withFloor(base), { RAG_EXACT_ID_LOOKUP: 'true' })))).toBe(
      'refusal_floor_history_fallback',
    );
  });

  it('the flag without the variant and the variant without the flag both pass the stage-1 check', async () => {
    const base = await capturedInput();
    expect(refusalCode(() => assertStage1Supported({ ...base, trackStandalone: true, trackHistoryFallback: true }))).toBeNull();
    expect(refusalCode(() => assertStage1Supported({ ...base, trackStandalone: true, variants: FALLBACK_VARIANTS }))).toBeNull();
  });
});

// Under RAG_VERSION_SCOPE off TS ignores an asked version scope: it searches the current versions and only adds versions_ignored to
// the search stage detail (request scope), or drops the variant's own scope. The seam must produce exactly that.
describe('an ignored version scope is served as TS serves it (versions_ignored)', () => {
  const IGNORED = { versionScope: 'all' } as const;

  function searchRecord(stages: readonly StageRecord[]) {
    const record = stages.find((stage) => stage.name === 'search');
    expect(record).toBeDefined();
    return { status: record!.status, detail: record!.detail, attributes: record!.attributes };
  }

  function hybridArgs(): Array<Record<string, unknown>> {
    const args = rpcArgs.filter((call) => call.fn === 'hybrid_search_chunks').map((call) => call.args);
    expect(args.length).toBeGreaterThan(0);
    return args;
  }

  it('the request scope: same search record, same request to the core, same database arguments as the current scope', async () => {
    const plainTs = await retrieve('eval');
    const plainArgs = hybridArgs();
    rpcArgs = [];
    const ignoredTs = await retrieve('eval', { retrievalFilters: IGNORED });
    const ignoredArgs = hybridArgs();
    expect(plainTs.status).not.toBe('error');
    expect(ignoredTs.status).not.toBe('error');
    expect(ignoredArgs).toEqual(plainArgs);
    expect(searchRecord(ignoredTs.stages).detail).toBe('versions_ignored');

    setRagDepsForTests({ retrievalCore: fakeDelegate });
    const plainPy = await retrieve('eval');
    const ignoredPy = await retrieve('eval', { retrievalFilters: IGNORED });
    expect(plainPy.status).not.toBe('error');
    expect(ignoredPy.status).not.toBe('error');
    expect(delegateCalls).toHaveLength(2);
    expect(withoutRequestId(delegateCalls[1])).toEqual(withoutRequestId(delegateCalls[0]));
    expect(delegateCalls[1]!.variants[0]!.version_scope).toBeNull();
    expect(searchRecord(ignoredPy.stages)).toEqual(searchRecord(ignoredTs.stages));
    expect(searchRecord(plainPy.stages)).toEqual(searchRecord(plainTs.stages));
  });

  it('the request scope under bm25: versions_ignored comes before the scoring code, as runSearchStages joins them', async () => {
    const base = await capturedInput();
    const ctx = withConfig({ ...base, input: { ...base.input, retrievalFilters: IGNORED } }, BM25_ENV);
    resetLexstatsCacheForTests();
    scripted = (fn) => {
      if (fn === 'rag_lexstats_status') return { status: 200, body: { state: 'ready', chunk_count: 10 } };
      if (fn === 'rag_bm25_search_chunks') return { status: 200, body: [legRow('lexical', 1, CHUNK, null, 0.5)] };
      return { status: 200, body: [legRow('dense', 1, CHUNK, 0.9, null)] };
    };
    const tsCtx = { ...ctx, collector: freshCollector() };
    await runSearchStages(tsCtx);
    expect(searchRecord(tsCtx.collector.stages()).detail).toBe('versions_ignored;lexical_scoring_bm25');

    const withDetail: RetrievalCoreReply = {
      ...FIXED_REPLY,
      stages: FIXED_REPLY.stages.map((stage) => (stage.name === 'search' ? { ...stage, detail: 'lexical_scoring_bm25' } : stage)),
    };
    const pyCtx = { ...ctx, collector: freshCollector() };
    await runPythonRetrievalCore(pyCtx, answering(withDetail));
    expect(searchRecord(pyCtx.collector.stages()).detail).toBe('versions_ignored;lexical_scoring_bm25');
    expect(searchRecord(pyCtx.collector.stages()).detail).toBe(searchRecord(tsCtx.collector.stages()).detail);
  });

  it.each([
    ['a made-up detail', 'core_detail'],
    ['versions_ignored from the core', 'versions_ignored'],
    ['the DF code alone', 'lexical_df_cluster'],
    ['the DF code first', 'lexical_df_cluster;lexical_scoring_bm25'],
    ['two scoring codes', 'lexical_scoring_bm25;lexical_bm25_failed'],
    ['an empty detail', ''],
  ])('a search detail TS cannot produce is a rejected reply: %s', async (_name, detail) => {
    const base = await capturedInput();
    const reply: RetrievalCoreReply = {
      ...FIXED_REPLY,
      stages: FIXED_REPLY.stages.map((stage) => (stage.name === 'search' ? { ...stage, detail } : stage)),
    };
    const ctx = withConfig({ ...base, collector: freshCollector() }, BM25_CLUSTER_ENV);
    expect(await settle(runPythonRetrievalCore(ctx, answering(reply)))).toBeInstanceOf(PythonCoreReplyError);
  });

  it.each([
    'lexical_scoring_bm25',
    'lexical_stats_unavailable',
    'lexical_bm25_failed',
    'lexical_scoring_bm25;lexical_df_cluster',
    'lexical_scoring_bm25;lexical_df_cluster_unavailable',
    'lexical_stats_unavailable;lexical_df_cluster',
    'lexical_stats_unavailable;lexical_df_cluster_unavailable',
    'lexical_bm25_failed;lexical_df_cluster',
    'lexical_bm25_failed;lexical_df_cluster_unavailable',
  ])('the search detail %s is accepted under bm25 and rejected without scoring', async (detail) => {
    const base = await capturedInput();
    const reply: RetrievalCoreReply = {
      ...FIXED_REPLY,
      stages: FIXED_REPLY.stages.map((stage) => (stage.name === 'search' ? { ...stage, detail } : stage)),
    };
    const ctx = withConfig({ ...base, collector: freshCollector() }, BM25_CLUSTER_ENV);
    await runPythonRetrievalCore(ctx, answering(reply));
    expect(searchRecord(ctx.collector.stages()).detail).toBe(detail);
    const plain = { ...base, collector: freshCollector() };
    expect(await settle(runPythonRetrievalCore(plain, answering(reply)))).toBeInstanceOf(PythonCoreReplyError);
  });

  it('a detail on a stage other than search is a rejected reply', async () => {
    const base = await capturedInput();
    const reply: RetrievalCoreReply = {
      ...FIXED_REPLY,
      stages: FIXED_REPLY.stages.map((stage) => (stage.name === 'fuse' ? { ...stage, detail: 'lexical_scoring_bm25' } : stage)),
    };
    const ctx = withConfig({ ...base, collector: freshCollector() }, BM25_ENV);
    expect(await settle(runPythonRetrievalCore(ctx, answering(reply)))).toBeInstanceOf(PythonCoreReplyError);
  });

  it('a failed search records no versions_ignored, as TS records none on a failed search', async () => {
    const base = await capturedInput();
    const failed: RetrievalCoreReply = {
      ...FIXED_REPLY,
      fused_hits: [],
      stages: FIXED_REPLY.stages.map((stage) => (stage.name === 'search' ? { ...stage, status: 'error', reason: 'failed' } : stage)),
    };
    const ctx = { ...base, input: { ...base.input, retrievalFilters: IGNORED }, collector: freshCollector() };
    const outcome = await settle(runPythonRetrievalCore(ctx, answering(failed)));
    expect(outcome).not.toBeInstanceOf(PythonCoreReplyError);
    expect(searchRecord(ctx.collector.stages()).status).toBe('error');
    expect(searchRecord(ctx.collector.stages()).detail).toBeUndefined();
  });

  it("a variant's own ignored scope: dropped, as runSearchStages drops it; same search record and same request as without it", async () => {
    const base = await capturedInput();
    const scoped = withVariant(base, { versionScope: 'all' });
    expect(refusalCode(() => assertStage1Supported(scoped))).toBeNull();

    const tsPlain = { ...base, collector: freshCollector() };
    const tsScoped = { ...scoped, collector: freshCollector() };
    rpcArgs = [];
    await runSearchStages(tsPlain);
    const plainArgs = hybridArgs();
    rpcArgs = [];
    await runSearchStages(tsScoped);
    expect(hybridArgs()).toEqual(plainArgs);

    const pyPlain = { ...base, collector: freshCollector() };
    const pyScoped = { ...scoped, collector: freshCollector() };
    const before = delegateCalls.length;
    await runPythonRetrievalCore(pyPlain, fakeDelegate);
    await runPythonRetrievalCore(pyScoped, fakeDelegate);
    expect(delegateCalls.slice(before)).toHaveLength(2);
    expect(withoutRequestId(delegateCalls[before + 1])).toEqual(withoutRequestId(delegateCalls[before]));
    expect(searchRecord(pyScoped.collector.stages())).toEqual(searchRecord(tsScoped.collector.stages()));
    expect(searchRecord(tsScoped.collector.stages()).detail).toBeUndefined();
  });

  it('the request scope and a variant scope, both ignored, pass the refusal list', async () => {
    const base = await capturedInput();
    const both = withVariant({ ...base, input: { ...base.input, retrievalFilters: IGNORED } }, { versionScope: { from: '2020-01-01' } });
    expect(refusalCode(() => assertStage1Supported(both))).toBeNull();
  });
});

describe('SEARCH_INPUT_DISPOSITION and the runSearchStages guards (plan 08-04)', () => {
  const source = fs.readFileSync(SEARCH_SOURCE, 'utf8');

  function interfaceMembers(): string[] {
    const start = source.indexOf('export interface SearchStagesInput {');
    expect(start).toBeGreaterThanOrEqual(0);
    const lines = source.slice(start).split('\n');
    const end = lines.findIndex((line) => line === '}');
    const members: string[] = [];
    for (const line of lines.slice(1, end)) {
      const match = /^  ([A-Za-z0-9_]+)\??:/.exec(line);
      if (match) members.push(match[1]!);
    }
    return members;
  }

  function runSearchStagesBody(): string {
    const lines = source.split('\n');
    const start = lines.findIndex((line) => line.startsWith('export async function runSearchStages'));
    expect(start).toBeGreaterThanOrEqual(0);
    const end = lines.findIndex((line, index) => index > start && line === '}');
    expect(end).toBeGreaterThan(start);
    return lines.slice(start, end + 1).join('\n');
  }

  // Each config read of runSearchStages and what covers it in the Python arm.
  const CLASSIFIED_CONFIG_READS: Record<string, string> = {
    'config.denseStorage': 'refused: dense_storage_halfvec',
    'config.exactIdLookup': 'refused: exact_id_lookup',
    'config.sourceRecheck': 'refused: source_recheck',
    'config.v2.asOfFilter': 'an as-of ask, honoured or ignored, is refused: version_scope',
    'config.v2.versionScopeDense': 'acts only under a non-current version scope, which is refused: version_scope',
    'config.v2.domainEmbeddings.timeoutMs': 'binding legs only; refused: bindings',
    'config.v2.embedVersionScope': 'named in a comment; the rule is inside effectiveVersionScope; refused: version_scope',
    'config.v2.identifierFilter': 'refused: identifier_filter',
    'config.v2.lexicalDfCutoff': 'refused when effective: lexical_df_cutoff',
    'config.v2.lexicalDictionary': 'acts with lexical only; refused: lexical_options',
    'config.v2.lexicalSearch': 'tokens sent per variant; the ICU-unavailable branch is refused: lexical_icu_unavailable',
    'config.v2.parentChild': 'sent as params.dedupe_by_parent',
    'config.v2.referenceKeys': 'refused with resolved rows: reference_keys',
    'config.v2.refusalFloorTranslated': 'acts with trackTranslated only; sent as tracking.translated_indexes',
    'config.v2.tableLookup': 'refused: table_lookup',
  };
  // Each stage runSearchStages records through spec(...) and what covers it.
  const CLASSIFIED_STAGES: Record<string, string> = {
    search: 'performed by the Python core',
    fuse: 'performed by the Python core',
    dedupe: 'performed by the Python core; disabled: stage_disabled',
    exact_id_lookup: 'refused: exact_id_lookup',
    table_lookup: 'refused: table_lookup',
    reference_lookup: 'refused: reference_keys',
    source_recheck: 'refused: source_recheck',
  };

  it('names every member of SearchStagesInput, and nothing else', () => {
    const members = interfaceMembers();
    expect(members).toHaveLength(29);
    expect(SEARCH_INPUT_DISPOSITION.trackHistoryFallback).toEqual(['refusal_floor_history_fallback']);
    expect(Object.keys(SEARCH_INPUT_DISPOSITION).sort()).toEqual([...members].sort());
  });

  it('names only known codes, and every input-driven code is named by a member', () => {
    const named = new Set<string>();
    for (const disposition of Object.values(SEARCH_INPUT_DISPOSITION)) {
      if (disposition === 'sent' || disposition === 'inert') continue;
      for (const code of disposition) {
        expect(PYTHON_CORE_UNSUPPORTED_CODES as readonly string[]).toContain(code);
        named.add(code);
      }
    }
    expect(INPUT_DRIVEN_CODES.filter((code) => !named.has(code))).toEqual([]);
  });

  it('runSearchStages reads no config member the seam has not classified', () => {
    const reads = new Set([...runSearchStagesBody().matchAll(/config\.[A-Za-z0-9_.]+/g)].map((match) => match[0].replace(/\.+$/, '')));
    expect([...reads].sort()).toEqual(Object.keys(CLASSIFIED_CONFIG_READS).sort());
  });

  it('runSearchStages records no stage the seam has not classified', () => {
    const stages = new Set([...runSearchStagesBody().matchAll(/spec\('([a-z_]+)'/g)].map((match) => match[1]!));
    expect([...stages].sort()).toEqual(Object.keys(CLASSIFIED_STAGES).sort());
  });
});

describe('Python core replies: fail closed, no fallback, negative control (plan 08-04)', () => {
  const OTHER_CHUNK = '00000000-0000-4000-8000-000000000002';

  function twoHitReply(): RetrievalCoreReply {
    const first = FIXED_REPLY.fused_hits[0]!;
    const second = {
      hit: { ...first.hit, rank: 2, chunk_id: OTHER_CHUNK, content: 'second fixture chunk body', similarity: 0.8 },
      score: 1 / 62,
      ranks: { 'dense:0': 2 },
    };
    return {
      ...FIXED_REPLY,
      fused_hits: [first, second],
      dedupe_counts: { candidates_in: 2, deduped: 0, rerank_input: 2, capped_from: 2 },
    };
  }

  it('a delegate error rejects and never falls back to hybrid_search_chunks', async () => {
    const base = await capturedInput();
    const before = hybridCalls();
    const failing: RetrievalCoreDelegate = async () => {
      throw new Error('worker unavailable');
    };
    await expect(runPythonRetrievalCore(base, failing)).rejects.toThrow('worker unavailable');
    expect(hybridCalls()).toBe(before);

    // The pipeline does not catch it either: the request fails (the eval route answers 500) and TS never searches.
    setRagDepsForTests({ retrievalCore: failing });
    await expect(retrieve('eval')).rejects.toThrow('worker unavailable');
    expect(hybridCalls()).toBe(before);
  });

  type Mutation = (_reply: RetrievalCoreReply) => unknown;
  const firstHit = (reply: RetrievalCoreReply, hit: Record<string, unknown>) => ({
    ...reply,
    fused_hits: [{ ...reply.fused_hits[0]!, hit: { ...reply.fused_hits[0]!.hit, ...hit } }],
  });
  const firstStage = (reply: RetrievalCoreReply, stage: Record<string, unknown>) => ({
    ...reply,
    stages: reply.stages.map((record, index) => (index === 0 ? { ...record, ...stage } : record)),
  });

  // The four cases of plan 08-04, then what RetrieveResultSchema adds (IN-01), then the checks the schema cannot express.
  const MALFORMED: Array<[string, Mutation]> = [
    ['without fused_hits', ({ fused_hits: _dropped, ...rest }) => rest],
    ['with a non-finite score', (reply) => ({ ...reply, fused_hits: [{ ...reply.fused_hits[0]!, score: Number.POSITIVE_INFINITY }] })],
    [
      'with a hit lacking chunk_id',
      (reply) => {
        const { chunk_id: _dropped, ...hit } = reply.fused_hits[0]!.hit;
        return { ...reply, fused_hits: [{ ...reply.fused_hits[0]!, hit }] };
      },
    ],
    ['with fewer than three stage records', (reply) => ({ ...reply, stages: reply.stages.slice(0, 2) })],
    ['with an unknown top-level field', (reply) => ({ ...reply, tenant_key: 's:default' })],
    [
      'without contract_version',
      (reply) => {
        const copy: Record<string, unknown> = { ...reply };
        delete copy.contract_version;
        return copy;
      },
    ],
    ['with contract_version 2', (reply) => ({ ...reply, contract_version: 2 })],
    ['with an unknown stage status', (reply) => firstStage(reply, { status: 'OK' })],
    ['with an unknown failure reason', (reply) => firstStage(reply, { status: 'error', reason: 'crashed' })],
    ['with a non-integer candidates_out', (reply) => firstStage(reply, { candidates_out: 1.5 })],
    ['with a negative stage clock', (reply) => firstStage(reply, { started_ms: -1 })],
    ['with a string count', (reply) => firstStage(reply, { counts: { dense: '1' } })],
    ['with a non-integer rank', (reply) => firstHit(reply, { rank: 1.5 })],
    ['with an unknown hit field', (reply) => firstHit(reply, { tenant_key: 's:default' })],
    ['with a string similarity', (reply) => firstHit(reply, { similarity: '0.9' })],
    ['with a non-integer dedupe count', (reply) => ({ ...reply, dedupe_counts: { ...reply.dedupe_counts, deduped: 0.5 } })],
    ['with an unknown dense mode', (reply) => ({ ...reply, dense_modes: ['hnsw'] })],
    ['with a string rpc_calls', (reply) => ({ ...reply, rpc_calls: '1' })],
    ['with another request id', (reply) => ({ ...reply, request_id: 'f'.repeat(32) })],
    ['with the stage records out of order', (reply) => ({ ...reply, stages: [reply.stages[1]!, reply.stages[0]!, reply.stages[2]!] })],
    ['with two dense modes for one variant', (reply) => ({ ...reply, dense_modes: ['exact', 'ann'] })],
  ];

  it.each(MALFORMED)('a reply %s rejects with PythonCoreReplyError and no fallback', async (_name, mutate) => {
    const base = await capturedInput();
    const before = hybridCalls();
    const malformed: RetrievalCoreDelegate = async (request) =>
      mutate({ ...structuredClone(FIXED_REPLY), request_id: request.request_id }) as RetrievalCoreReply;
    await expect(runPythonRetrievalCore(base, malformed)).rejects.toBeInstanceOf(PythonCoreReplyError);
    expect(hybridCalls()).toBe(before);
  });

  it('every reply RetrieveResultSchema rejects is rejected by the seam, and the error names paths, not values', async () => {
    const base = await capturedInput();
    const marker = 'SECRET_VALUE_MARKER';
    const reply = firstStage({ ...structuredClone(FIXED_REPLY) }, { status: marker });
    expect(RetrieveResultSchema.safeParse(reply).success).toBe(false);
    const error = await settle(runPythonRetrievalCore(base, async (request) => ({ ...reply, request_id: request.request_id }) as RetrievalCoreReply));
    expect(error).toBeInstanceOf(PythonCoreReplyError);
    expect((error as Error).message).toContain('reply.stages.0.status');
    expect((error as Error).message).not.toContain(marker);
  });

  it('the seam sends the trace id as request_id, and the whole request parses with RetrieveSearchPayloadSchema', async () => {
    const base = await capturedInput();
    const collector = freshCollector();
    const before = delegateCalls.length;
    await runPythonRetrievalCore({ ...base, collector }, fakeDelegate);
    const request = delegateCalls[before]!;
    expect(request.request_id).toBe(collector.traceId);
    // Plan 08-20: no tenant or access member; the schema (extra fields refused) accepts the request as sent.
    expect(RetrieveSearchPayloadSchema.safeParse(JSON.parse(JSON.stringify(request))).success).toBe(true);
    expect(RetrieveSearchPayloadSchema.safeParse({ ...JSON.parse(JSON.stringify(request)), tenant_key: 's:default' }).success).toBe(false);
  });

  it('negative control: swapping the first two fused hits shows in fusedHits and in the trace candidates', async () => {
    const base = await capturedInput();
    const reply = twoHitReply();
    const swapped: RetrievalCoreReply = { ...reply, fused_hits: [reply.fused_hits[1]!, reply.fused_hits[0]!] };

    const straight = await runPythonRetrievalCore(base, answering(reply));
    const crossed = await runPythonRetrievalCore(base, answering(swapped));
    expect(straight.fusedHits.map((row) => row.hit.chunkId)).toEqual([CHUNK, OTHER_CHUNK]);
    expect(crossed.fusedHits.map((row) => row.hit.chunkId)).toEqual([OTHER_CHUNK, CHUNK]);

    setRagDepsForTests({ retrievalCore: answering(reply) });
    const straightRun = await retrieve('eval');
    setRagDepsForTests({ retrievalCore: answering(swapped) });
    const crossedRun = await retrieve('eval');
    expect(straightRun.status).not.toBe('error');
    expect(crossedRun.status).not.toBe('error');
    expect(straightRun.candidates.map((row) => row.chunk_id)).toEqual([CHUNK, OTHER_CHUNK]);
    expect(crossedRun.candidates.map((row) => row.chunk_id)).toEqual([OTHER_CHUNK, CHUNK]);
    expect(crossedRun.candidates).not.toEqual(straightRun.candidates);
  });
});

/** A stage record without its clock readings, so a TS and a Python record of the same stage compare equal. */
function untimed(stages: readonly StageRecord[]) {
  return stages.map(({ startedAt: _startedAt, endedAt: _endedAt, latency_ms: _latency, ...rest }) => rest);
}

async function settle(run: Promise<unknown>): Promise<unknown> {
  return run.then(
    () => null,
    (error: unknown) => error,
  );
}

function expectAccessMismatch(error: unknown): void {
  expect(error).toBeInstanceOf(StageError);
  const stageError = error as StageError;
  expect(stageError.stage).toBe('search');
  expect(stageError.reason).toBe('failed');
  expect(stageError.original).toBeInstanceOf(RetrievalBackendError);
  expect((stageError.original as RetrievalBackendError).rpc).toBe('hybrid_search_chunks');
  expect((stageError.original as RetrievalBackendError).code).toBe('access_filter_mismatch');
}

const KEY_GROUP = 'g:00000000-0000-4000-8000-0000000000f1';
const KEY_USER = 'u:00000000-0000-4000-8000-0000000000c3';

// WR-01 (D-05): TS refuses, before any SQL, a request whose access filter is not the one its scope resolves to; the Python seam must
// refuse it the same way before anything reaches the worker.
describe('the D-05 access re-check runs before the Python core (WR-01)', () => {
  const keysScope = () => withAccess(mintScope('single', null, null), mintAccessScope('keys', ['all', KEY_GROUP]));
  const MISMATCHES: Array<[string, () => TenantScope | null, ScopeAccessFilter]> = [
    ['admin_all on a scope without access', () => null, { mode: 'admin_all' }],
    ['keys on a scope without access', () => null, { mode: 'keys', keys: ['all'], setHash: 'f'.repeat(64) }],
    ['off on a keys scope', keysScope, { mode: 'off' }],
    ['admin_all on a keys scope', keysScope, { mode: 'admin_all' }],
    [
      'the same keys with another set hash',
      keysScope,
      { mode: 'keys', keys: ['all', KEY_GROUP], setHash: '0'.repeat(64) },
    ],
    ['a wider key set on a keys scope', keysScope, { mode: 'keys', keys: ['all', KEY_GROUP, KEY_USER], setHash: 'a'.repeat(64) }],
  ];

  it.each(MISMATCHES)('%s: TS and the seam both fail the search stage with access_filter_mismatch; nothing is sent', async (_name, scopeOf, access) => {
    const base = await capturedInput();
    const scoped = scopeOf();
    const withScope = scoped ? { ...base, scope: scoped } : base;
    const hybridBefore = hybridCalls();
    const delegateBefore = delegateCalls.length;

    const ts = { ...withScope, access, collector: freshCollector() };
    expectAccessMismatch(await settle(runSearchStages(ts)));
    expect(hybridCalls()).toBe(hybridBefore);

    const py = { ...withScope, access, collector: freshCollector() };
    expectAccessMismatch(await settle(runPythonRetrievalCore(py, fakeDelegate)));
    expect(delegateCalls).toHaveLength(delegateBefore);
    expect(hybridCalls()).toBe(hybridBefore);
    expect(untimed(py.collector.stages())).toEqual(untimed(ts.collector.stages()));
    expect(py.collector.stages().map((stage) => stage.name)).not.toContain('python_runtime');
  });

  it("the scope's own filter passes the check and reaches the delegate", async () => {
    const base = await capturedInput();
    const scope = keysScope();
    const before = delegateCalls.length;
    await runPythonRetrievalCore({ ...base, scope, access: scopeAccessFilter(scope), collector: freshCollector() }, fakeDelegate);
    expect(delegateCalls).toHaveLength(before + 1);
  });
});

// WR-04: the seam lines that turn the TS scope into the wire tenant and access fields, driven with a personal and an org tenant and
// with access on (keys and admin_all). The fake delegate shows what the seam sends; the real Python core, reaching a recording edge,
// shows that hybrid_search_chunks receives the same argument bodies as on the TS path, and that the Python trace equals the TS trace.
const PERSONAL_USER = '00000000-0000-4000-8000-0000000000a1';
const ORG = '00000000-0000-4000-8000-0000000000b2';

type ScopeCase = [string, () => TenantScope, string];

const TENANT_ACCESS_CASES: ScopeCase[] = [
  ['personal, access off', () => mintScope('personal', PERSONAL_USER, null), `u:${PERSONAL_USER}`],
  [
    'personal, access keys',
    () => withAccess(mintScope('personal', PERSONAL_USER, null), mintAccessScope('keys', ['all', `u:${PERSONAL_USER}`, KEY_GROUP])),
    `u:${PERSONAL_USER}`,
  ],
  ['personal, access admin_all', () => withAccess(mintScope('personal', PERSONAL_USER, null), mintAccessScope('admin_all', [])), `u:${PERSONAL_USER}`],
  ['org, access off', () => mintScope('org', null, ORG), `o:${ORG}`],
  ['org, access keys', () => withAccess(mintScope('org', null, ORG), mintAccessScope('keys', [KEY_USER, KEY_GROUP, 'all'])), `o:${ORG}`],
  ['org, access admin_all', () => withAccess(mintScope('org', null, ORG), mintAccessScope('admin_all', [])), `o:${ORG}`],
  ['single, access keys', () => withAccess(mintScope('single', null, null), mintAccessScope('keys', ['all', KEY_GROUP])), 's:default'],
  ['single, access admin_all', () => withAccess(mintScope('single', null, null), mintAccessScope('admin_all', [])), 's:default'],
];

/** The wire access the TS arguments imply: accessRpcArgs read backwards (no keys is off, p_access_all is admin_all). */
function accessFromArgs(args: Record<string, unknown>): { mode: ScopeAccessFilter['mode']; keys: string[] } {
  if (!('p_access_keys' in args)) {
    expect(args).not.toHaveProperty('p_access_all');
    return { mode: 'off', keys: [] };
  }
  if (args.p_access_all === true) {
    expect(args.p_access_keys).toEqual(['all']);
    return { mode: 'admin_all', keys: [] };
  }
  expect(args.p_access_all).toBe(false);
  return { mode: 'keys', keys: args.p_access_keys as string[] };
}

/**
 * A loopback PostgREST stand-in: records the raw body of every rpc call and answers hybrid_search_chunks with HYBRID_ROWS, or, while
 * `edge.respond` is set, every call with the responder's answer (the same responder the TS fake client reads through `scripted`).
 */
async function startRecordingEdge(): Promise<{
  url: string;
  bodies: Array<{ fn: string; raw: string }>;
  respond: Responder | null;
  close: () => Promise<void>;
}> {
  const bodies: Array<{ fn: string; raw: string }> = [];
  const state: { respond: Responder | null } = { respond: null };
  const server = http.createServer((request, response) => {
    let raw = '';
    request.setEncoding('utf8');
    request.on('data', (chunk: string) => {
      raw += chunk;
    });
    request.on('end', () => {
      const match = /^\/rest\/v1\/rpc\/([a-z0-9_]+)$/.exec(request.url ?? '');
      if (request.method !== 'POST' || !match) {
        response.writeHead(404, { 'content-type': 'application/json' }).end('{"code":"not_found"}');
        return;
      }
      bodies.push({ fn: match[1]!, raw });
      if (state.respond) {
        const answer = state.respond(match[1]!, JSON.parse(raw) as Record<string, unknown>);
        response.writeHead(answer.status, { 'content-type': 'application/json' }).end(JSON.stringify(answer.body));
        return;
      }
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(match[1] === 'hybrid_search_chunks' ? HYBRID_ROWS : []));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    bodies,
    get respond() {
      return state.respond;
    },
    set respond(next: Responder | null) {
      state.respond = next;
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** A hybrid_search_chunks row of the given leg, rank and chunk (synthetic, neutral content). */
function legRow(leg: 'dense' | 'lexical', rank: number, chunk: string, similarity: number | null, lexicalScore: number | null) {
  return {
    ...HYBRID_ROWS[0]!,
    leg,
    rank,
    chunk_id: chunk,
    similarity,
    lexical_score: lexicalScore,
    dense_mode: leg === 'dense' ? 'exact' : null,
  };
}

const CHUNK_2 = '00000000-0000-4000-8000-000000000002';
const CHUNK_3 = '00000000-0000-4000-8000-000000000003';

describe('tenant and access fields of the seam, personal and org tenants, access on (WR-04)', () => {
  let edge: Awaited<ReturnType<typeof startRecordingEdge>> | undefined;
  let worker: PythonRetrievalWorker | undefined;

  beforeAll(async () => {
    edge = await startRecordingEdge();
    worker = await startPythonRetrievalWorker({ edgeUrl: edge.url, serviceKey: 'placeholder-service-key' });
  });

  afterAll(async () => {
    await worker?.close();
    await edge?.close();
  });

  it.each(TENANT_ACCESS_CASES)('%s: the same tenant and access reach hybrid_search_chunks, and the traces are equal', async (_name, scopeOf, tenantKey) => {
    const base = await capturedInput();
    const scope = scopeOf();
    const access = scopeAccessFilter(scope);
    const ctx = { ...base, scope, access };

    rpcArgs = [];
    const tsCollector = freshCollector();
    const tsOut = await runSearchStages({ ...ctx, collector: tsCollector });
    const tsArgs = rpcArgs.filter((call) => call.fn === 'hybrid_search_chunks').map((call) => call.args);
    expect(tsArgs).toHaveLength(1);
    expect(tsArgs[0]!.p_tenant_key).toBe(tenantKey);

    const before = delegateCalls.length;
    await runPythonRetrievalCore({ ...ctx, collector: freshCollector() }, fakeDelegate);
    expect(delegateCalls).toHaveLength(before + 1);
    const request = delegateCalls[before]!;
    expect(request).not.toHaveProperty('tenant_key');
    expect(request).not.toHaveProperty('access');
    // The delegate receives the request's own scope; the token minted from it carries this tenant key and access.
    const sentScope = delegateScopes[before]!;
    expect(sentScope).toBe(scope);
    expect(scopeKey(sentScope)).toBe(tenantKey);
    const sentAccess = scopeAccessFilter(sentScope);
    expect({ mode: sentAccess.mode, keys: sentAccess.mode === 'keys' ? [...sentAccess.keys] : [] }).toEqual(accessFromArgs(tsArgs[0]!));
    expect(sentAccess.mode).toBe(access.mode);

    edge!.bodies.length = 0;
    const pyCollector = freshCollector();
    const pyOut = await runPythonRetrievalCore({ ...ctx, collector: pyCollector }, worker!.delegate);
    expect(edge!.bodies.map((body) => body.fn)).toEqual(['hybrid_search_chunks']);
    // Both sides parsed and printed the same way: the argument bodies match key for key, in the same order.
    expect(edge!.bodies.map((body) => JSON.stringify(JSON.parse(body.raw)))).toEqual(tsArgs.map((args) => JSON.stringify(args)));

    expect(pyOut.fusedHits).toEqual(tsOut.fusedHits);
    expect(pyOut.dedupeCounts).toEqual(tsOut.dedupeCounts);
    const pyStages = untimed(pyCollector.stages().filter((stage) => stage.name !== 'python_runtime'));
    expect(pyStages).toEqual(untimed(tsCollector.stages()));
    expect(pyCollector.stages().find((stage) => stage.name === 'python_runtime')?.status).toBe('ok');
  });
});

// Plan 08-21 Task 1: the lexical ts_rank_cd leg through the real worker. Both arms see the same rows of both legs, one chunk in both.
describe('the lexical leg through the real Python core (plan 08-21)', () => {
  let edge: Awaited<ReturnType<typeof startRecordingEdge>> | undefined;
  let worker: PythonRetrievalWorker | undefined;

  beforeAll(async () => {
    edge = await startRecordingEdge();
    worker = await startPythonRetrievalWorker({ edgeUrl: edge.url, serviceKey: 'placeholder-service-key' });
  });

  afterAll(async () => {
    await worker?.close();
    await edge?.close();
  });

  it('a lexical request sends the tokens TS computed and fuses a chunk of both legs into one entry', async () => {
    const base = await capturedInput();
    const responder: Responder = (fn) =>
      fn === 'hybrid_search_chunks'
        ? {
            status: 200,
            body: [
              legRow('dense', 1, CHUNK, 0.9, null),
              legRow('dense', 2, CHUNK_2, 0.8, null),
              legRow('lexical', 1, CHUNK, null, 0.5),
              legRow('lexical', 2, CHUNK_3, null, 0.25),
            ],
          }
        : { status: 200, body: [] };
    scripted = responder;
    edge!.respond = responder;
    const ctx = withConfig(base, { RAG_LEXICAL_SEARCH: 'true' });

    rpcArgs = [];
    const tsCollector = freshCollector();
    const tsOut = await runSearchStages({ ...ctx, collector: tsCollector });
    const tsArgs = rpcArgs.filter((call) => call.fn === 'hybrid_search_chunks').map((call) => call.args);
    expect(tsArgs).toHaveLength(1);
    expect((tsArgs[0]!.p_lexical_tokens as string[]).length).toBeGreaterThan(0);
    expect(tsArgs[0]!.p_lexical_limit).toBe(ctx.params.candidate_pool_size);

    edge!.bodies.length = 0;
    const pyCollector = freshCollector();
    const pyOut = await runPythonRetrievalCore({ ...ctx, collector: pyCollector }, worker!.delegate);
    expect(edge!.bodies.map((body) => body.fn)).toEqual(['hybrid_search_chunks']);
    expect(edge!.bodies.map((body) => JSON.stringify(JSON.parse(body.raw)))).toEqual(tsArgs.map((args) => JSON.stringify(args)));

    expect(pyOut.fusedHits).toEqual(tsOut.fusedHits);
    const both = pyOut.fusedHits.find((row) => row.hit.chunkId === CHUNK);
    expect(both?.ranks).toEqual({ 'dense:0': 1, 'lexical:0': 1 });
    expect(pyOut.dedupeCounts).toEqual(tsOut.dedupeCounts);
    const pyStages = untimed(pyCollector.stages().filter((stage) => stage.name !== 'python_runtime'));
    expect(pyStages).toEqual(untimed(tsCollector.stages()));
    expect(pyCollector.stages().find((stage) => stage.name === 'search')?.counts).toEqual({ dense: 2, lexical: 2 });
  });
});

// Plan 08-21 Task 2: per-variant search with the filters, the retries and the standalone tracking of runSearchStages.
const SUB_FILTERS = { currentOnly: true as const, docTypes: ['general'] };

function original(): QueryVariant {
  return { text: 'neutral sample question', language: null, kind: 'original' };
}

function subQuestion(index: number, filtered: boolean): QueryVariant {
  return {
    text: `neutral sample sub-question ${index}`,
    language: null,
    kind: 'sub_question',
    subQuestionIndex: index,
    ...(filtered ? { filters: SUB_FILTERS, filterApplied: true } : {}),
  };
}

/** A delegate answering every request with a reply consistent with it (dense modes, retry entries, tracking members). */
function consistentDelegate(adjust: (reply: RetrievalCoreReply, request: RetrievalCoreRequest) => RetrievalCoreReply = (reply) => reply): RetrievalCoreDelegate {
  return async (request, ctx) => {
    delegateCalls.push(request);
    delegateScopes.push(ctx.scope);
    const retries = request.variants.filter((variant) => variant.retry != null);
    const reply: RetrievalCoreReply = {
      ...structuredClone(FIXED_REPLY),
      request_id: request.request_id,
      dense_modes: request.variants.map(() => 'exact' as const),
      ...(retries.length > 0
        ? { filter_retries: retries.map((variant) => ({ sub_question_index: variant.retry!.sub_question_index, retried: false, retry_skipped_cap: false })) }
        : {}),
    };
    if (request.tracking) reply.fused_hits = reply.fused_hits.map((row) => ({ ...row, standalone_similarity: 0.5 }));
    return adjust(reply, request);
  };
}

describe('per-variant search, filter retries and standalone tracking: the request and the reply (plan 08-21)', () => {
  async function requestFor(ctx: SearchStagesInput): Promise<RetrievalCoreRequest> {
    const before = delegateCalls.length;
    await runPythonRetrievalCore({ ...ctx, collector: freshCollector() }, consistentDelegate());
    expect(delegateCalls).toHaveLength(before + 1);
    return delegateCalls[before]!;
  }

  it('a filtered sub-question sends its narrowed filters and a retry with its index and the shared filters', async () => {
    const base = await capturedInput();
    const request = await requestFor({
      ...base,
      filters: { currentOnly: true },
      variants: [original(), subQuestion(3, true), subQuestion(4, false)],
      maxSearches: 5,
    });
    expect(request.variants.map((variant) => variant.filters)).toEqual([
      { current_only: true },
      { current_only: true, doc_types: ['general'] },
      { current_only: true },
    ]);
    expect(request.variants[1]!.retry).toEqual({ sub_question_index: 3, filters: { current_only: true } });
    expect(request.variants[0]).not.toHaveProperty('retry');
    expect(request.variants[2]).not.toHaveProperty('retry');
    expect(request.filter_retry_budget).toBe(2);
    expect(request).not.toHaveProperty('tracking');
  });

  it('a variant whose intersection is empty searches the shared filters and sends no retry and no budget', async () => {
    const base = await capturedInput();
    const request = await requestFor({
      ...base,
      filters: { currentOnly: true, docTypes: ['alpha'] },
      variants: [original(), { ...subQuestion(0, true), filters: { currentOnly: true, docTypes: ['beta'] } }],
      maxSearches: 5,
    });
    expect(request.variants[1]!.filters).toEqual({ current_only: true, doc_types: ['alpha'] });
    expect(request.variants[1]).not.toHaveProperty('retry');
    expect(request).not.toHaveProperty('filter_retry_budget');
  });

  it.each([
    ['maxSearches absent reads 8', undefined, 2, 6],
    ['maxSearches below the variants reads 0', 2, 3, 0],
    ['maxSearches 8 with three variants', 8, 3, 5],
  ] as const)('the retry budget: %s', async (_name, maxSearches, count, budget) => {
    const base = await capturedInput();
    const variants = [original(), subQuestion(0, true), subQuestion(1, false)].slice(0, count);
    const request = await requestFor({ ...base, filters: { currentOnly: true }, variants, ...(maxSearches !== undefined ? { maxSearches } : {}) });
    expect(request.filter_retry_budget).toBe(budget);
  });

  it('tracking is sent only with trackStandalone and names the condensed variant, else the original', async () => {
    const base = await capturedInput();
    const kinds = (list: QueryVariant['kind'][]): QueryVariant[] => list.map((kind, index) => ({ text: `neutral sample ${index}`, language: null, kind }));
    expect(await requestFor({ ...base, variants: kinds(['original', 'condensed', 'translated']) })).not.toHaveProperty('tracking');
    expect((await requestFor({ ...base, variants: kinds(['original', 'condensed', 'translated']), trackStandalone: true })).tracking).toEqual({
      standalone_index: 1,
      translated_indexes: [],
    });
    expect((await requestFor({ ...base, variants: kinds(['expanded', 'original']), trackStandalone: true })).tracking).toEqual({
      standalone_index: 1,
      translated_indexes: [],
    });
    expect((await requestFor({ ...base, variants: kinds(['expanded', 'hyde']), trackStandalone: true })).tracking).toEqual({
      standalone_index: null,
      translated_indexes: [],
    });
    const translated = kinds(['original', 'translated', 'expanded', 'translated']);
    expect((await requestFor({ ...base, variants: translated, trackStandalone: true, trackTranslated: true })).tracking).toEqual({
      standalone_index: 0,
      translated_indexes: [],
    });
    const floorOn = withV2({ ...base, variants: translated, trackStandalone: true, trackTranslated: true }, { refusalFloorTranslated: true });
    expect((await requestFor(floorOn)).tracking).toEqual({ standalone_index: 0, translated_indexes: [1, 3] });
  });

  it('the request of the all-off input carries no new member', async () => {
    const base = await capturedInput();
    const request = await requestFor(base);
    expect(Object.keys(request).sort()).toEqual(['params', 'request_id', 'scan', 'timeouts_ms', 'variants']);
    expect(request.variants[0]).not.toHaveProperty('retry');
  });

  it('the reply members become standaloneSimilarity, translatedSimilarity, filterRetries and searchesCounted', async () => {
    const base = await capturedInput();
    const ctx = withV2(
      {
        ...base,
        filters: { currentOnly: true },
        variants: [original(), subQuestion(2, true), { text: 'neutral translated', language: null, kind: 'translated' }],
        trackStandalone: true,
        trackTranslated: true,
        maxSearches: 6,
        collector: freshCollector(),
      },
      { refusalFloorTranslated: true },
    );
    const out = await runPythonRetrievalCore(
      ctx,
      consistentDelegate((reply) => ({
        ...reply,
        fused_hits: reply.fused_hits.map((row) => ({ ...row, standalone_similarity: 0.75, translated_similarity: 0.25 })),
        filter_retries: [{ sub_question_index: 2, retried: true, retry_skipped_cap: false }],
      })),
    );
    expect(out.fusedHits[0]!.standaloneSimilarity).toBe(0.75);
    expect(out.fusedHits[0]!.translatedSimilarity).toBe(0.25);
    expect(out.filterRetries).toEqual([{ subQuestionIndex: 2, retried: true, retrySkippedCap: false }]);
    expect(out.searchesCounted).toBe(4);

    const noMax = await runPythonRetrievalCore({ ...ctx, maxSearches: undefined, collector: freshCollector() }, consistentDelegate());
    expect(noMax).not.toHaveProperty('searchesCounted');
    expect(noMax.filterRetries).toEqual([{ subQuestionIndex: 2, retried: false, retrySkippedCap: false }]);
    const plain = await runPythonRetrievalCore({ ...base, collector: freshCollector() }, consistentDelegate());
    expect(plain).not.toHaveProperty('filterRetries');
    expect(plain).not.toHaveProperty('searchesCounted');
    expect(plain.fusedHits[0]).not.toHaveProperty('standaloneSimilarity');
  });

  type Adjust = (reply: RetrievalCoreReply, request: RetrievalCoreRequest) => RetrievalCoreReply;
  const BAD_REPLIES: Array<[string, Adjust]> = [
    ['no retry entry for a filtered variant', ({ filter_retries: _dropped, ...reply }) => reply],
    ['one retry entry too many', (reply) => ({ ...reply, filter_retries: [...(reply.filter_retries ?? []), { sub_question_index: 9, retried: false, retry_skipped_cap: false }] })],
    ['a retry entry with another sub-question index', (reply) => ({ ...reply, filter_retries: [{ sub_question_index: 7, retried: false, retry_skipped_cap: false }] })],
    ['a retry entry with both flags', (reply) => ({ ...reply, filter_retries: [{ sub_question_index: 2, retried: true, retry_skipped_cap: true }] })],
    ['a hit without standalone_similarity under tracking', (reply) => ({ ...reply, fused_hits: reply.fused_hits.map(({ standalone_similarity: _s, ...row }) => row) })],
    [
      'translated_similarity without translated indexes',
      (reply) => ({ ...reply, fused_hits: reply.fused_hits.map((row) => ({ ...row, translated_similarity: 0.5 })) }),
    ],
  ];

  it.each(BAD_REPLIES)('a reply with %s is rejected', async (_name, adjust) => {
    const base = await capturedInput();
    const ctx: SearchStagesInput = { ...base, filters: { currentOnly: true }, variants: [original(), subQuestion(2, true)], trackStandalone: true, maxSearches: 4 };
    const outcome = await settle(runPythonRetrievalCore({ ...ctx, collector: freshCollector() }, consistentDelegate(adjust)));
    expect(outcome).toBeInstanceOf(PythonCoreReplyError);
  });

  it('a reply that retried more than the budget is rejected', async () => {
    const base = await capturedInput();
    const ctx: SearchStagesInput = { ...base, filters: { currentOnly: true }, variants: [original(), subQuestion(0, true), subQuestion(1, true)], maxSearches: 4 };
    const adjust: Adjust = (reply) => ({
      ...reply,
      filter_retries: [
        { sub_question_index: 0, retried: true, retry_skipped_cap: false },
        { sub_question_index: 1, retried: true, retry_skipped_cap: false },
      ],
    });
    expect(await settle(runPythonRetrievalCore({ ...ctx, collector: freshCollector() }, consistentDelegate(adjust)))).toBeInstanceOf(PythonCoreReplyError);
  });

  it('retry entries or similarity members in the reply of a request without them are rejected', async () => {
    const base = await capturedInput();
    const withRetries: Adjust = (reply) => ({ ...reply, filter_retries: [{ sub_question_index: 0, retried: false, retry_skipped_cap: false }] });
    const withSimilarity: Adjust = (reply) => ({ ...reply, fused_hits: reply.fused_hits.map((row) => ({ ...row, standalone_similarity: 0 })) });
    for (const adjust of [withRetries, withSimilarity]) {
      expect(await settle(runPythonRetrievalCore({ ...base, collector: freshCollector() }, consistentDelegate(adjust)))).toBeInstanceOf(PythonCoreReplyError);
    }
  });
});

describe('per-variant search through the real Python core, paired with runSearchStages (plan 08-21)', () => {
  let edge: Awaited<ReturnType<typeof startRecordingEdge>> | undefined;
  let worker: PythonRetrievalWorker | undefined;

  beforeAll(async () => {
    edge = await startRecordingEdge();
    worker = await startPythonRetrievalWorker({ edgeUrl: edge.url, serviceKey: 'placeholder-service-key' });
  });

  afterAll(async () => {
    await worker?.close();
    await edge?.close();
  });

  function withVectors(base: SearchStagesInput, variants: QueryVariant[]): SearchStagesInput {
    return {
      ...base,
      variants,
      variantEmbeddings: variants.map((_variant, index) => ({ ...base.embedding, vector: [index + 1, 0.5, 0.25] })),
    };
  }

  /** Both arms with the same responder; returns the outputs, the normalised call bodies and the stage records. */
  async function bothArms(ctx: SearchStagesInput, responder: Responder) {
    scripted = responder;
    edge!.respond = responder;
    rpcArgs = [];
    const tsCollector = freshCollector();
    const tsOut = await runSearchStages({ ...ctx, collector: tsCollector });
    const tsCalls = comparableCalls(rpcArgs.map((call) => ({ path: call.fn, args: call.args })));

    edge!.bodies.length = 0;
    const pyCollector = freshCollector();
    const pyOut = await runPythonRetrievalCore({ ...ctx, collector: pyCollector }, worker!.delegate);
    const pyCalls = comparableCalls(edge!.bodies.map((body) => ({ path: body.fn, args: JSON.parse(body.raw) as Record<string, unknown> })));
    return {
      tsOut,
      pyOut,
      tsCalls: tsCalls.map((call) => JSON.stringify(call)),
      pyCalls: pyCalls.map((call) => JSON.stringify(call)),
      tsStages: untimed(tsCollector.stages()),
      pyStages: untimed(pyCollector.stages().filter((stage) => stage.name !== 'python_runtime')),
    };
  }

  const vectorOf = (args: Record<string, unknown>): number => (args.p_query_embedding as number[])[0]!;

  it('three variants with trackStandalone, one filtered variant retried and one skipped by the cap: same calls and output', async () => {
    const base = await capturedInput();
    const ctx = { ...withVectors({ ...base, filters: { currentOnly: true } }, [original(), subQuestion(0, true), subQuestion(1, true)]), trackStandalone: true, maxSearches: 4 };
    const responder: Responder = (fn, args) => {
      if (fn !== 'hybrid_search_chunks') return { status: 200, body: [] };
      const filtered = args.p_doc_types !== null;
      if (vectorOf(args) === 1) return { status: 200, body: [legRow('dense', 1, CHUNK, 0.9, null), legRow('dense', 2, CHUNK_2, 0.8, null)] };
      if (vectorOf(args) === 2 && !filtered) return { status: 200, body: [legRow('dense', 1, CHUNK_3, 0.7, null), legRow('dense', 2, CHUNK, 0.95, null)] };
      return { status: 200, body: [] };
    };
    const arms = await bothArms(ctx, responder);

    expect(arms.tsCalls).toHaveLength(4);
    expect(arms.pyCalls).toEqual(arms.tsCalls);
    expect(arms.tsOut.filterRetries).toEqual([
      { subQuestionIndex: 0, retried: true, retrySkippedCap: false },
      { subQuestionIndex: 1, retried: false, retrySkippedCap: true },
    ]);
    expect(arms.tsOut.searchesCounted).toBe(4);
    expect(arms.pyOut.filterRetries).toEqual(arms.tsOut.filterRetries);
    expect(arms.pyOut.searchesCounted).toBe(arms.tsOut.searchesCounted);
    expect(arms.tsOut.fusedHits.every((row) => typeof row.standaloneSimilarity === 'number')).toBe(true);
    expect(arms.pyOut.fusedHits).toEqual(arms.tsOut.fusedHits);
    expect(arms.pyOut.dedupeCounts).toEqual(arms.tsOut.dedupeCounts);
    expect(arms.pyStages).toEqual(arms.tsStages);
  });

  it('translated variants with the translated floor on: equal translatedSimilarity', async () => {
    const base = await capturedInput();
    const translated = (index: number): QueryVariant => ({ text: `neutral translated ${index}`, language: 'it', kind: 'translated' });
    const ctx = withV2(
      { ...withVectors(base, [original(), translated(1), translated(2)]), trackStandalone: true, trackTranslated: true, maxSearches: 3 },
      { refusalFloorTranslated: true },
    );
    const responder: Responder = (fn, args) => {
      if (fn !== 'hybrid_search_chunks') return { status: 200, body: [] };
      const rows: Record<number, unknown[]> = {
        1: [legRow('dense', 1, CHUNK, 0.8, null), legRow('dense', 2, CHUNK_2, 0.7, null)],
        2: [legRow('dense', 1, CHUNK_2, 0.66, null), legRow('dense', 2, CHUNK_3, 0.65, null)],
        3: [legRow('dense', 1, CHUNK_2, 0.61, null), legRow('dense', 2, CHUNK, 0.72, null)],
      };
      return { status: 200, body: rows[vectorOf(args)] ?? [] };
    };
    const arms = await bothArms(ctx, responder);

    expect(arms.pyCalls).toEqual(arms.tsCalls);
    expect(arms.tsOut.fusedHits.some((row) => row.translatedSimilarity !== undefined)).toBe(true);
    expect(arms.pyOut.fusedHits).toEqual(arms.tsOut.fusedHits);
    expect(arms.pyOut.fusedHits.map((row) => row.translatedSimilarity)).toEqual(arms.tsOut.fusedHits.map((row) => row.translatedSimilarity));
    expect(arms.pyOut).not.toHaveProperty('filterRetries');
    expect(arms.pyOut.searchesCounted).toBe(3);
    expect(arms.pyStages).toEqual(arms.tsStages);
  });
});

// Plan 08-21 Task 3: the BM25 ladder. The request carries lexical_scoring only while bm25 is the effective mode.
describe('BM25 lexical scoring: the request member (plan 08-21)', () => {
  async function requestFor(ctx: SearchStagesInput): Promise<RetrievalCoreRequest> {
    const before = delegateCalls.length;
    await runPythonRetrievalCore({ ...ctx, collector: freshCollector() }, consistentDelegate());
    expect(delegateCalls).toHaveLength(before + 1);
    return delegateCalls[before]!;
  }

  it('a bm25 request carries k1 and b, and no df_mode', async () => {
    const base = await capturedInput();
    const request = await requestFor(withConfig(base, { ...BM25_ENV, RAG_LEXICAL_BM25_K1: '1.4', RAG_LEXICAL_BM25_B: '0.6' }));
    expect(request.lexical_scoring).toEqual({ k1: 1.4, b: 0.6 });
    expect(Object.keys(request.lexical_scoring!)).toEqual(['k1', 'b']);
  });

  it('a bm25 request with cluster document frequencies carries df_mode cluster', async () => {
    const base = await capturedInput();
    const request = await requestFor(withConfig(base, BM25_CLUSTER_ENV));
    expect(request.lexical_scoring).toEqual({ k1: 1.2, b: 0.75, df_mode: 'cluster' });
  });

  it.each([
    ['lexical search off', { RAG_LEXICAL_SEARCH: 'false' }],
    ['ts_rank_cd scoring', { RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'ts_rank_cd' }],
    ['bm25 asked while lexical search is off', { RAG_LEXICAL_SEARCH: 'false', RAG_LEXICAL_SCORING: 'bm25' }],
  ])('%s: the request carries no lexical_scoring member', async (_name, env) => {
    const base = await capturedInput();
    const request = await requestFor(withConfig(base, env));
    expect(request).not.toHaveProperty('lexical_scoring');
  });

  it('the request validates against the generated payload schema', async () => {
    const base = await capturedInput();
    const request = await requestFor(withConfig(base, BM25_CLUSTER_ENV));
    expect(RetrieveSearchPayloadSchema.safeParse(request).success).toBe(true);
  });
});

describe('the BM25 ladder through the real Python core, paired with runSearchStages (plan 08-21)', () => {
  let edge: Awaited<ReturnType<typeof startRecordingEdge>> | undefined;
  let worker: PythonRetrievalWorker | undefined;

  beforeAll(async () => {
    edge = await startRecordingEdge();
    worker = await startPythonRetrievalWorker({ edgeUrl: edge.url, serviceKey: 'placeholder-service-key' });
  });

  afterAll(async () => {
    await worker?.close();
    await edge?.close();
  });

  const BM25_ROWS = [legRow('lexical', 1, CHUNK_3, null, 0.7), legRow('lexical', 2, CHUNK, null, 0.4)];
  const DENSE_ROWS = [legRow('dense', 1, CHUNK, 0.9, null), legRow('dense', 2, CHUNK_2, 0.8, null)];
  const FALLBACK_ROWS = [legRow('lexical', 1, CHUNK_2, null, 0.3)];
  const refusal = (message: string): ScriptedAnswer => ({ status: 400, body: { code: 'P0001', message, details: null, hint: null } });

  /** Each case on a tenant of its own, so both processes start with a cold readiness cache for it. */
  function onTenant(base: SearchStagesInput, user: string): SearchStagesInput {
    const tenantScope = mintScope('personal', user, null);
    return { ...base, scope: tenantScope, access: scopeAccessFilter(tenantScope) };
  }

  async function bothArms(ctx: SearchStagesInput, responder: Responder) {
    scripted = responder;
    edge!.respond = responder;
    resetLexstatsCacheForTests();
    rpcArgs = [];
    const tsCollector = freshCollector();
    const tsOut = await runSearchStages({ ...ctx, collector: tsCollector });
    const tsCalls = comparableCalls(rpcArgs.map((call) => ({ path: call.fn, args: call.args })));

    edge!.bodies.length = 0;
    const pyCollector = freshCollector();
    const pyOut = await runPythonRetrievalCore({ ...ctx, collector: pyCollector }, worker!.delegate);
    const pyCalls = comparableCalls(edge!.bodies.map((body) => ({ path: body.fn, args: JSON.parse(body.raw) as Record<string, unknown> })));
    return {
      tsOut,
      pyOut,
      tsFns: rpcArgs.map((call) => call.fn),
      tsCalls: tsCalls.map((call) => JSON.stringify(call)),
      pyCalls: pyCalls.map((call) => JSON.stringify(call)),
      tsStages: untimed(tsCollector.stages()),
      pyStages: untimed(pyCollector.stages().filter((stage) => stage.name !== 'python_runtime')),
    };
  }

  function expectEqualArms(arms: Awaited<ReturnType<typeof bothArms>>, tenant: string): void {
    expect(arms.pyCalls).toEqual(arms.tsCalls);
    for (const call of arms.tsCalls) expect((JSON.parse(call) as { args: Record<string, unknown> }).args.p_tenant_key).toBe(tenant);
    expect(arms.pyOut.fusedHits).toEqual(arms.tsOut.fusedHits);
    expect(arms.pyOut.dedupeCounts).toEqual(arms.tsOut.dedupeCounts);
    expect(arms.pyStages).toEqual(arms.tsStages);
  }

  it('statistics ready: the dense call beside the BM25 call, detail lexical_scoring_bm25', async () => {
    const user = '00000000-0000-4000-8000-0000000000e1';
    const ctx = onTenant(withConfig(await capturedInput(), BM25_ENV), user);
    const arms = await bothArms(ctx, (fn) => {
      if (fn === 'rag_lexstats_status') return { status: 200, body: [{ rag_lexstats_status: { state: 'ready', chunk_count: 12 } }] };
      if (fn === 'rag_bm25_search_chunks') return { status: 200, body: BM25_ROWS };
      return { status: 200, body: DENSE_ROWS };
    });
    expect(arms.tsFns).toEqual(['rag_lexstats_status', 'hybrid_search_chunks', 'rag_bm25_search_chunks']);
    expectEqualArms(arms, `u:${user}`);
    expect(arms.pyStages.find((stage) => stage.name === 'search')?.detail).toBe('lexical_scoring_bm25');
    expect(arms.pyOut.fusedHits.find((row) => row.hit.chunkId === CHUNK)?.ranks).toEqual({ 'dense:0': 1, 'lexical:0': 2 });
  });

  it('a cluster refusal: one raw retry, detail lexical_scoring_bm25;lexical_df_cluster_unavailable', async () => {
    const user = '00000000-0000-4000-8000-0000000000e2';
    const ctx = onTenant(withConfig(await capturedInput(), BM25_CLUSTER_ENV), user);
    const arms = await bothArms(ctx, (fn, args) => {
      if (fn === 'rag_lexstats_status') return { status: 200, body: [{ rag_lexstats_status: { state: 'ready', chunk_count: 12, cluster_status: 'ready' } }] };
      if (fn === 'rag_bm25_search_chunks') return args.p_df_mode === 'cluster' ? refusal('lexical_cluster_stats_not_ready: synthetic') : { status: 200, body: BM25_ROWS };
      return { status: 200, body: DENSE_ROWS };
    });
    expect(arms.tsFns).toEqual(['rag_lexstats_status', 'hybrid_search_chunks', 'rag_bm25_search_chunks', 'rag_bm25_search_chunks']);
    expectEqualArms(arms, `u:${user}`);
    expect(arms.pyStages.find((stage) => stage.name === 'search')?.detail).toBe('lexical_scoring_bm25;lexical_df_cluster_unavailable');
  });

  it('statistics not ready: one unchanged hybrid call, detail lexical_stats_unavailable', async () => {
    const user = '00000000-0000-4000-8000-0000000000e3';
    const ctx = onTenant(withConfig(await capturedInput(), BM25_CLUSTER_ENV), user);
    const arms = await bothArms(ctx, (fn) => {
      if (fn === 'rag_lexstats_status') return { status: 200, body: [{ rag_lexstats_status: { state: 'building', chunk_count: 12 } }] };
      if (fn === 'rag_bm25_search_chunks') return { status: 200, body: BM25_ROWS };
      return { status: 200, body: [...DENSE_ROWS, ...FALLBACK_ROWS] };
    });
    expect(arms.tsFns).toEqual(['rag_lexstats_status', 'hybrid_search_chunks']);
    expectEqualArms(arms, `u:${user}`);
    expect(arms.pyStages.find((stage) => stage.name === 'search')?.detail).toBe('lexical_stats_unavailable');
  });

  it('a BM25 call refused for statistics: the ts_rank_cd fallback, detail lexical_stats_unavailable', async () => {
    const user = '00000000-0000-4000-8000-0000000000e4';
    const ctx = onTenant(withConfig(await capturedInput(), BM25_ENV), user);
    const arms = await bothArms(ctx, (fn, args) => {
      if (fn === 'rag_lexstats_status') return { status: 200, body: [{ rag_lexstats_status: { state: 'ready', chunk_count: 12 } }] };
      if (fn === 'rag_bm25_search_chunks') return refusal('lexical_stats_not_ready: synthetic');
      return { status: 200, body: args.p_dense_limit === 0 ? FALLBACK_ROWS : DENSE_ROWS };
    });
    expect(arms.tsFns).toEqual(['rag_lexstats_status', 'hybrid_search_chunks', 'rag_bm25_search_chunks', 'hybrid_search_chunks']);
    expectEqualArms(arms, `u:${user}`);
    expect(arms.pyStages.find((stage) => stage.name === 'search')?.detail).toBe('lexical_stats_unavailable');
  });
});

// PYR-02: the generated Zod schemas reject what the Pydantic models reject (rag-sidecar/tests/test_retrieve_contracts.py). A JSON
// number cannot tell 1 from 1.0, so the integral-float cases there have no counterpart here.
describe('the generated Retrieve schemas accept and reject as the Pydantic contracts do (plan 08-08)', () => {
  const fixture = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tests', 'fixtures', 'contracts', 'samples.json'), 'utf8')) as {
    samples: Record<string, Record<string, unknown>>;
    variants: Record<string, { model: string; value: Record<string, unknown> }>;
  };
  const sample = (name: string): Record<string, unknown> => structuredClone(fixture.samples[name]!);
  type Path = ReadonlyArray<string | number>;
  /** The value at a path of a JSON value. */
  function at(value: unknown, path: Path): unknown {
    return path.reduce<unknown>((node, key) => (node as Record<string | number, unknown>)[key], value);
  }
  /** A copy of a JSON value with the member at the path replaced. */
  function withAt(value: Record<string, unknown>, path: Path, member: unknown): Record<string, unknown> {
    const copy = structuredClone(value);
    const parent = at(copy, path.slice(0, -1)) as Record<string | number, unknown>;
    parent[path[path.length - 1]!] = member;
    return copy;
  }
  const ONE = '11111111-1111-1111-1111-111111111111';
  const ZERO = '00000000-0000-0000-0000-000000000000';
  const HEX_ID = 'abcdef00-0000-0000-0000-0000000000ab';
  const FORBIDDEN = ['tenant_key', 'tenant', 'user_id', 'organization_id', 'access', 'access_keys', 'profile'];
  const schemas = {
    RetrieveRequest: RetrieveRequestSchema,
    RetrieveSearchPayload: RetrieveSearchPayloadSchema,
    RetrieveResult: RetrieveResultSchema,
    RetrieveTenantToken: RetrieveTenantTokenSchema,
  } as const;

  it('every Retrieve sample and variant parses', () => {
    const entries = [
      ...Object.keys(schemas).map((name) => [name, fixture.samples[name]] as const),
      ...Object.values(fixture.variants)
        .filter((variant) => variant.model in schemas)
        .map((variant) => [variant.model, variant.value] as const),
    ];
    expect(entries.length).toBeGreaterThanOrEqual(9);
    for (const [name, value] of entries) {
      expect(schemas[name as keyof typeof schemas].safeParse(value).success, name).toBe(true);
    }
  });

  const TOKEN_REJECTS: Array<[string, Record<string, unknown>]> = [
    ['v 2', { v: 2 }],
    ['v true', { v: true }],
    ['another audience', { aud: 'voice-rag' }],
    ['float iat', { iat: 1_800_000_000.5 }],
    ['boolean iat', { iat: true }],
    ['string iat', { iat: '1800000000' }],
    ['boolean exp', { exp: false }],
    ['negative iat', { iat: -1 }],
    ['exp above 2^53-1', { exp: 2 ** 53 }],
    ['profile voice', { pf: 'voice' }],
    ['profile eval', { pf: 'eval' }],
    ['tenant without prefix', { tk: ONE }],
    ['tenant s:other', { tk: 's:other' }],
    ['tenant g:<uuid>', { tk: `g:${ONE}` }],
    ['keys without a key', { am: 'keys', ak: [] }],
    ['off with a key', { am: 'off', ak: ['all'] }],
    ['admin_all with a key', { am: 'admin_all', ak: ['all'] }],
    ['unknown access mode', { am: 'everything' }],
    ['513 keys', { ak: Array.from({ length: 513 }, () => 'all') }],
    ['malformed access key', { ak: ['group-1'] }],
    ['bh too short', { bh: '0'.repeat(63) }],
    ['bh uppercase', { bh: 'A'.repeat(64) }],
    ['ash not hex', { ash: 'z'.repeat(64) }],
    ['uid not a uuid', { uid: 'user-1' }],
    ['jti too short', { jti: 'short' }],
    ['unknown claim', { qh: '0'.repeat(64) }],
    // Stage-2 WR-02: the claim combinations JSON Schema can state. The tk suffix equal to uid/oid cannot be stated there; the model
    // validator and both verifiers hold it (tests/fixtures/python-parity/retrieve-token.json, claims_* cases).
    ['personal tenant with an organization', { tk: `u:${ZERO}`, uid: ZERO, oid: ONE }],
    ['personal tenant without a user', { tk: `u:${ZERO}`, uid: null, oid: null }],
    ['single tenant with a user', { tk: 's:default', uid: ZERO, oid: null }],
    ['single tenant with an organization', { tk: 's:default', uid: null, oid: ONE }],
    ['organization tenant without an organization', { oid: null }],
    ['keys without a set hash', { ash: null }],
    ['admin_all with a set hash', { am: 'admin_all', ak: [] }],
    ['off with a set hash', { am: 'off', ak: [] }],
    ['uppercase tenant key', { tk: `o:${HEX_ID.toUpperCase()}`, oid: HEX_ID.toUpperCase() }],
    ['uppercase user', { uid: HEX_ID.toUpperCase() }],
    ['uppercase organization', { oid: HEX_ID.toUpperCase() }],
    ['uppercase access key', { ak: ['all', `g:${HEX_ID.toUpperCase()}`] }],
  ];

  it.each(TOKEN_REJECTS)('RetrieveTenantTokenSchema rejects %s', (_name, overrides) => {
    expect(RetrieveTenantTokenSchema.safeParse({ ...sample('RetrieveTenantToken'), ...overrides }).success).toBe(false);
  });

  it.each(['v', 'aud', 'iat', 'exp', 'jti', 'tk', 'uid', 'oid', 'pf', 'am', 'ak', 'ash', 'bh'])('RetrieveTenantTokenSchema requires %s', (claim) => {
    const token = sample('RetrieveTenantToken');
    delete token[claim];
    expect(RetrieveTenantTokenSchema.safeParse(token).success).toBe(false);
  });

  it('RetrieveTenantTokenSchema accepts off and admin_all with no key, keys with keys', () => {
    for (const name of ['RetrieveTenantToken:nulls', 'RetrieveTenantToken:admin_all']) {
      expect(RetrieveTenantTokenSchema.safeParse(fixture.variants[name]!.value).success, name).toBe(true);
    }
    expect(RetrieveTenantTokenSchema.safeParse({ ...sample('RetrieveTenantToken'), am: 'keys', ak: ['all'] }).success).toBe(true);
  });

  it('RetrieveTenantTokenSchema accepts every tenant and access shape the minter produces', () => {
    const accepted: Array<Record<string, unknown>> = [
      { tk: 's:default', uid: null, oid: null, am: 'off', ak: [], ash: null },
      { tk: `u:${ZERO}`, uid: ZERO, oid: null },
      { uid: null },
      { tk: `o:${HEX_ID}`, oid: HEX_ID, uid: HEX_ID, ak: ['all', `g:${HEX_ID}`, `u:${HEX_ID}`] },
      { am: 'admin_all', ak: [], ash: null },
    ];
    for (const overrides of accepted) {
      expect(RetrieveTenantTokenSchema.safeParse({ ...sample('RetrieveTenantToken'), ...overrides }).success, JSON.stringify(overrides)).toBe(true);
    }
  });

  const REQUEST_REJECTS: Array<[string, Record<string, unknown>]> = [
    ['an empty token', { token: '' }],
    ['an empty payload', { payload: '' }],
    ['a token of 16385 characters', { token: 'a'.repeat(16385) }],
    ['a payload of 2000001 characters', { payload: 'a'.repeat(2_000_001) }],
    ['contract version 2', { contract_version: 2 }],
    ['contract version true', { contract_version: true }],
    ['the payload as an object', { payload: {} }],
    ...FORBIDDEN.map((field): [string, Record<string, unknown>] => [`a ${field} field`, { [field]: 's:default' }]),
  ];

  it.each(REQUEST_REJECTS)('RetrieveRequestSchema rejects %s', (_name, overrides) => {
    expect(RetrieveRequestSchema.safeParse({ ...sample('RetrieveRequest'), ...overrides }).success).toBe(false);
  });

  it('RetrieveRequestSchema accepts a token of 16384 and a payload of 2000000 characters', () => {
    expect(RetrieveRequestSchema.safeParse({ ...sample('RetrieveRequest'), token: 'a'.repeat(16384), payload: 'a'.repeat(2_000_000) }).success).toBe(true);
  });

  const payloadSample = sample('RetrieveSearchPayload');
  const firstVariant = at(payloadSample, ['variants', 0]) as Record<string, unknown>;
  const PAYLOAD_REJECTS: Array<[string, Path, unknown]> = [
    ['zero variants', ['variants'], []],
    ['17 variants', ['variants'], Array.from({ length: 17 }, () => firstVariant)],
    ['a vector of 4097 components', ['variants', 0, 'dense_vector'], new Array(4097).fill(0)],
    ['a boolean component', ['variants', 0, 'dense_vector'], [true]],
    ['a float limit', ['variants', 0, 'dense_limit'], 75.5],
    ['a boolean limit', ['variants', 0, 'dense_limit'], true],
    ['a limit above 500', ['variants', 0, 'lexical_limit'], 501],
    ['a negative limit', ['variants', 0, 'dense_limit'], -1],
    ['a cap above 500', ['params', 'rerank_input_cap'], 501],
    ['rrf_k zero', ['params', 'rrf_k'], 0],
    ['a string dedupe flag', ['params', 'dedupe_by_parent'], 'false'],
    ['an integer dedupe flag', ['params', 'dedupe_by_parent'], 0],
    ['a timeout of 0', ['timeouts_ms', 'search'], 0],
    ['a timeout above 60000', ['timeouts_ms', 'fuse'], 60001],
    ['257 lexical tokens', ['variants', 0, 'lexical_tokens'], new Array(257).fill('t')],
    ['current_only false', ['variants', 0, 'filters'], { current_only: false }],
    ['current_only 1', ['variants', 0, 'filters'], { current_only: 1 }],
    ['1025 document ids', ['variants', 0, 'filters'], { current_only: true, document_ids: new Array(1025).fill(ONE) }],
    ['257 identifiers', ['variants', 0, 'identifiers_norm'], new Array(257).fill('id')],
    ['an empty request id', ['request_id'], ''],
    ['a request id with spaces', ['request_id'], 'not an id'],
    ['an unknown filter', ['variants', 0, 'filters', 'tenant'], 's:default'],
    ['an unknown scan member', ['scan', 'access'], 'keys'],
    ['an unknown variant member', ['variants', 0, 'profile'], 'chat'],
    ['an empty embedding profile id', ['variants', 0, 'embedding_profile_id'], ''],
    ['an unknown rank action', ['rank', 'rerank', 'action'], 'call_later'],
    ['a float rank lexical_version', ['rank', 'refusal', 'lexical_version'], 2.5],
    ['a boolean cell threshold', ['rank', 'refusal', 'cells', 0, 'threshold'], true],
    ['a rank reranker outside the hosted pair', ['rank', 'rerank', 'reranker', 'id'], 'local_bm25'],
    ['an api_key member on the rank record', ['rank', 'rerank', 'api_key'], 'fixture'],
    ['an integer floor_standalone', ['rank', 'refusal', 'floor_standalone'], 1],
    ...FORBIDDEN.map((field): [string, Path, unknown] => [`a ${field} field`, [field], 's:default']),
  ];

  it.each(PAYLOAD_REJECTS)('RetrieveSearchPayloadSchema rejects %s', (_name, memberPath, member) => {
    expect(RetrieveSearchPayloadSchema.safeParse(withAt(payloadSample, memberPath, member)).success).toBe(false);
  });

  it('RetrieveSearchPayloadSchema accepts no vector, no lexical tokens, 16 variants and 4096 components', () => {
    const nulls = fixture.variants['RetrieveSearchPayload:nulls']!.value;
    expect(at(nulls, ['variants', 0, 'dense_vector'])).toBeNull();
    expect(at(nulls, ['variants', 0, 'lexical_tokens'])).toEqual([]);
    expect(RetrieveSearchPayloadSchema.safeParse(nulls).success).toBe(true);
    const many = Array.from({ length: 16 }, (_unused, index) => ({ ...firstVariant, index, dense_vector: new Array(4096).fill(0.5) }));
    expect(RetrieveSearchPayloadSchema.safeParse(withAt(payloadSample, ['variants'], many)).success).toBe(true);
  });

  it('plan 08-22: the default payload and result carry rank, the nulls variants none; the stage list names rerank and refusal', () => {
    expect(at(payloadSample, ['rank', 'rerank', 'action'])).toBe('record');
    expect(fixture.variants['RetrieveSearchPayload:nulls']!.value.rank ?? null).toBeNull();
    const result = sample('RetrieveResult');
    expect((result.stages as Array<{ name: string }>).map((entry) => entry.name)).toEqual(['search', 'fuse', 'dedupe', 'rerank', 'refusal']);
    expect(RetrieveResultSchema.safeParse(result).success).toBe(true);
    expect('rank' in fixture.variants['RetrieveResult:nulls']!.value).toBe(false);
    expect(RetrieveResultSchema.safeParse(withAt(result, ['stages', 0, 'name'], 'context')).success).toBe(false);
    expect(RetrieveResultSchema.safeParse(withAt(result, ['rank', 'refusal', 'decision', 'decision'], 'maybe')).success).toBe(false);
    expect(RetrieveResultSchema.safeParse(withAt(result, ['rank', 'refusal', 'gate', 'reason'], 'Switch_off')).success).toBe(false);
  });

  it('the sample request payload is a RetrieveSearchPayload and the sample token binds its hash', async () => {
    const { createHash } = await import('node:crypto');
    const payload = sample('RetrieveRequest').payload as string;
    expect(RetrieveSearchPayloadSchema.safeParse(JSON.parse(payload)).success).toBe(true);
    expect(sample('RetrieveTenantToken').bh).toBe(createHash('sha256').update(payload, 'utf8').digest('hex'));
  });
});
