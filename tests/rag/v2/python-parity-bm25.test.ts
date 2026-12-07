import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { bm25ArgsFrom, bm25CandidateLimit, createPgvectorBackend, denseScanArgs } from '@/lib/rag/backend/pgvector';
import type { BackendLegs, BackendSearchRequest, LexicalScoringRequest, RetrievalFilters } from '@/lib/rag/backend/types';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { dropLexstatsReady, lexstatsReadiness, resetLexstatsCacheForTests } from '@/lib/rag/lexical/stats';
import { mintAccessScope, scopeAccessFilter } from '@/lib/rag/tenant/access';
import { mintScope, withAccess, type TenantScope } from '@/lib/rag/tenant/scope';

// Plan 08-21 Task 3 (D-06, D-23, D-33): shared vectors for rag_sidecar.retrieval.bm25. Inputs are hand-written; `expected` is written
// only here, with UPDATE_PARITY_VECTORS=1, from bm25ArgsFrom, bm25CandidateLimit, lexstatsReadiness and createPgvectorBackend(...).search.
// rag-sidecar/tests/test_retrieval_bm25.py runs the same file against the Python port.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const VECTOR_FILE = path.join(ROOT, 'tests', 'fixtures', 'python-parity', 'bm25.json');
const RPC_ARGS_FILE = path.join(ROOT, 'tests', 'fixtures', 'python-parity', 'rpc-args.json');
const RECORD = process.env.UPDATE_PARITY_VECTORS === '1';
const DOCUMENT = '00000000-0000-4000-8000-0000000000d1';
const DENSE_ONLY = ['p_dense_limit', 'p_iterative_scan', 'p_exact_scan_cutoff'];

type RowSpec = { leg: 'dense' | 'lexical'; rank: number; chunk_id: string };
/** A status with a JSON body, a status with rows of the shared template, or a transport failure before any answer. */
type Reply = { status: number; body?: unknown; rows?: RowSpec[] } | { transport: true };
type Access = { mode: 'off' | 'admin_all' | 'keys'; keys: string[] };

interface WireVariant {
  index: number;
  embedding_profile_id: string;
  dense_vector: number[] | null;
  lexical_tokens: string[];
  lexical_languages: string[] | null;
  dense_limit: number;
  lexical_limit: number;
  filters: {
    current_only: true;
    date_range?: { from?: string; to?: string; include_undated?: boolean };
    sources?: string[];
    doc_types?: string[];
    languages?: string[];
    scopes?: string[];
    scopes_include_untagged?: true;
    effective_on?: string;
  };
  chunking_profile_override: null;
  version_scope: null;
  identifiers_norm: null;
}

interface Case<I, E> {
  name: string;
  input: I;
  expected: E | null;
}

type ArgsCase = Case<{ hybrid_case: string; k1: number; b: number }, { keys: string[]; args: Record<string, unknown> }>;
type LimitCase = Case<{ lexical_limit: number }, number>;
type ReadinessCase = Case<{ reply: Reply }, { ready: boolean; cluster_ready: boolean }>;
type CacheStep =
  | { op: 'read'; tenant: string; now: number; reply: Reply }
  | { op: 'read_series'; count: number; now: number; reply: Reply }
  | { op: 'drop'; tenant: string };
type CacheStepResult = { called: boolean; ready: boolean; cluster_ready: boolean } | { calls: number } | null;
type CacheCase = Case<{ steps: CacheStep[] }, CacheStepResult[]>;
interface LadderInput {
  tenant: string;
  access: Access;
  scan: { iterative_scan: 'off' | 'relaxed_order' | 'strict_order'; exact_scan_cutoff: number };
  variant: WireVariant;
  scoring: { k1: number; b: number; df_mode: 'cluster' | null };
  cache: Reply | null;
  replies: Record<string, Reply[]>;
  searches?: number;
}
interface LadderResult {
  scoring: string | null;
  df: string | null;
  dense: string[];
  lexical: string[];
  dense_mode: string | null;
}
type LadderCall = { fn: string; keys: string[]; args: Record<string, unknown> };
type LadderCase = Case<LadderInput, { calls: LadderCall[]; results: LadderResult[]; cache_entry: boolean }>;

interface VectorFile {
  args: ArgsCase[];
  candidate_limit: LimitCase[];
  readiness: ReadinessCase[];
  cache: CacheCase[];
  ladder: LadderCase[];
}

const vectors = JSON.parse(fs.readFileSync(VECTOR_FILE, 'utf8')) as VectorFile;
const hybridCases = new Map(
  (JSON.parse(fs.readFileSync(RPC_ARGS_FILE, 'utf8')) as { cases: Array<{ name: string; expected: { keys: string[]; args: Record<string, unknown> } }> }).cases.map(
    (entry) => [entry.name, entry.expected] as const,
  ),
);

/** The series tenant of a read_series step; the Python runner builds the same key. */
function seriesKey(index: number): string {
  return `series:${index}`;
}

function wire(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

/** The one row template both runners expand a row spec with. */
function expandRow(spec: RowSpec): Record<string, unknown> {
  const dense = spec.leg === 'dense';
  return {
    leg: spec.leg,
    rank: spec.rank,
    chunk_id: spec.chunk_id,
    document_id: DOCUMENT,
    content: `synthetic body ${spec.rank}`,
    metadata: {},
    chunk_index: spec.rank,
    similarity: dense ? 0.8 : null,
    lexical_score: dense ? null : 0.5,
    doc_type: 'general',
    language: 'en',
    parent_id: null,
    section_path: [],
    chunk_kind: null,
    document_filename: 'f.md',
    document_created_at: null,
    document_metadata: {},
    document_content_preview: 'preview',
    dense_mode: dense ? 'ann' : null,
  };
}

function settle(reply: Reply): Promise<RpcResponse> {
  if ('transport' in reply) return Promise.reject(new Error('synthetic transport failure'));
  if (reply.status >= 400) {
    const body = reply.body as { message: string; code: string };
    return Promise.resolve({ data: null, error: { message: body.message, code: body.code } as RpcResponse['error'] });
  }
  return Promise.resolve({ data: reply.rows ? reply.rows.map(expandRow) : (reply.body ?? null), error: null });
}

/** A client answering each function from its own queue, recording a call when its `then` runs (the start order of the calls). */
function scriptedClient(replies: Record<string, Reply[]>) {
  const queues = new Map<string, Reply[]>(Object.entries(replies).map(([fn, list]) => [fn, [...list]]));
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const client: RpcClient = {
    rpc(fn, args) {
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          calls.push({ fn, args: structuredClone(args) });
          const next = queues.get(fn)?.shift();
          if (!next) return Promise.reject(new Error(`unscripted call: ${fn}`)).then(onFulfilled, onRejected);
          return settle(next).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  const leftover = () => [...queues.entries()].filter(([, list]) => list.length > 0).map(([fn]) => fn);
  return { client, calls, leftover };
}

function scopeOf(tenant: string, access: Access): TenantScope {
  let scope: TenantScope;
  if (tenant === 's:default') scope = mintScope('single', null, null);
  else if (tenant.startsWith('u:')) scope = mintScope('personal', tenant.slice(2), null);
  else if (tenant.startsWith('o:')) scope = mintScope('org', null, tenant.slice(2));
  else throw new Error(`unknown tenant key form: ${tenant}`);
  if (access.mode === 'off') return scope;
  return withAccess(scope, mintAccessScope(access.mode, access.keys));
}

function filtersOf(wireFilters: WireVariant['filters']): RetrievalFilters {
  const out: RetrievalFilters = { currentOnly: wireFilters.current_only };
  if (wireFilters.date_range) {
    const range = wireFilters.date_range;
    out.dateRange = {
      ...(range.from !== undefined ? { from: range.from } : {}),
      ...(range.to !== undefined ? { to: range.to } : {}),
      ...(range.include_undated !== undefined ? { includeUndated: range.include_undated } : {}),
    };
  }
  if (wireFilters.sources !== undefined) out.sources = [...wireFilters.sources];
  if (wireFilters.doc_types !== undefined) out.docTypes = [...wireFilters.doc_types];
  if (wireFilters.languages !== undefined) out.languages = [...wireFilters.languages];
  if (wireFilters.scopes !== undefined) out.scopes = [...wireFilters.scopes];
  if (wireFilters.scopes_include_untagged === true) out.scopesIncludeUntagged = true;
  if (wireFilters.effective_on !== undefined) out.effectiveOn = wireFilters.effective_on;
  return out;
}

function configFor(scan: LadderInput['scan']): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig({
    RAG_PIPELINE: 'v2',
    RAG_LEXICAL_SEARCH: 'true',
    RAG_HNSW_ITERATIVE_SCAN: scan.iterative_scan,
    RAG_EXACT_SCAN_CUTOFF: String(scan.exact_scan_cutoff),
  });
}

function scoringOf(input: LadderInput['scoring']): LexicalScoringRequest {
  return { mode: 'bm25', k1: input.k1, b: input.b, ...(input.df_mode === 'cluster' ? { dfMode: 'cluster' as const } : {}) };
}

function resultOf(legs: BackendLegs): LadderResult {
  return {
    scoring: legs.meta?.lexicalScoring ?? null,
    df: legs.meta?.lexicalDfMode ?? null,
    dense: legs.dense.map((hit) => hit.chunkId),
    lexical: legs.lexical.map((hit) => hit.chunkId),
    dense_mode: legs.meta?.denseMode ?? null,
  };
}

function callSortKey(call: LadderCall): string {
  return `${call.fn}\u0000${JSON.stringify(call.args)}`;
}

async function runLadder(testCase: LadderCase): Promise<NonNullable<LadderCase['expected']>> {
  const input = testCase.input;
  resetLexstatsCacheForTests();
  const scope = scopeOf(input.tenant, input.access);
  const access = scopeAccessFilter(scope);
  expect(access.mode).toBe(input.access.mode);
  const config = configFor(input.scan);
  const resolved = denseScanArgs(access, config, null);
  expect({ iterative_scan: resolved.iterativeScan, exact_scan_cutoff: resolved.exactScanCutoff }).toEqual(input.scan);
  if (input.cache) {
    const warm = scriptedClient({ rag_lexstats_status: [input.cache] });
    await lexstatsReadiness(warm.client, input.tenant, Date.now());
    expect(warm.calls).toHaveLength(1);
  }
  const variant = input.variant;
  const request: BackendSearchRequest = {
    scope,
    embeddingProfileId: variant.embedding_profile_id,
    denseVector: variant.dense_vector,
    lexicalTokens: variant.lexical_tokens,
    lexicalLanguages: variant.lexical_languages,
    filters: filtersOf(variant.filters),
    denseLimit: variant.dense_limit,
    lexicalLimit: variant.lexical_limit,
    access,
    lexicalScoring: scoringOf(input.scoring),
    signal: new AbortController().signal,
  };
  const scripted = scriptedClient(input.replies);
  const backend = createPgvectorBackend({ adminClient: () => scripted.client as never, getConfig: () => config, pgvectorVersion: () => null });
  const searches = input.searches ?? 1;
  const legs = await Promise.all(Array.from({ length: searches }, () => backend.search({ ...request })));
  expect(scripted.leftover(), `${testCase.name}: replies left unused`).toEqual([]);
  const probe = scriptedClient({ rag_lexstats_status: [{ status: 200, body: null }] });
  await lexstatsReadiness(probe.client, input.tenant, Date.now());
  let calls: LadderCall[] = scripted.calls.map((call) => ({ fn: call.fn, keys: Object.keys(call.args), args: wire(call.args) as Record<string, unknown> }));
  if (searches > 1) calls = [...calls].sort((a, b) => (callSortKey(a) < callSortKey(b) ? -1 : callSortKey(a) > callSortKey(b) ? 1 : 0));
  return { calls, results: legs.map(resultOf), cache_entry: probe.calls.length === 0 };
}

async function runCache(testCase: CacheCase): Promise<CacheStepResult[]> {
  resetLexstatsCacheForTests();
  const out: CacheStepResult[] = [];
  for (const step of testCase.input.steps) {
    if (step.op === 'drop') {
      dropLexstatsReady(step.tenant);
      out.push(null);
    } else if (step.op === 'read') {
      const scripted = scriptedClient({ rag_lexstats_status: [step.reply] });
      const readiness = await lexstatsReadiness(scripted.client, step.tenant, step.now);
      out.push({ called: scripted.calls.length === 1, ready: readiness.ready, cluster_ready: readiness.clusterReady });
    } else {
      let calls = 0;
      for (let index = 0; index < step.count; index += 1) {
        const scripted = scriptedClient({ rag_lexstats_status: [step.reply] });
        await lexstatsReadiness(scripted.client, seriesKey(index), step.now);
        calls += scripted.calls.length;
      }
      out.push({ calls });
    }
  }
  return out;
}

const recorded: Partial<Record<keyof VectorFile, unknown[]>> = {};

function check<E>(section: keyof VectorFile, testCase: Case<unknown, E>, actual: E): void {
  if (RECORD) {
    (recorded[section] ??= []).push({ name: testCase.name, input: testCase.input, expected: actual });
    return;
  }
  expect(testCase.expected, `${testCase.name} has no expected value; rerun with UPDATE_PARITY_VECTORS=1`).not.toBeNull();
  expect(wire(actual)).toStrictEqual(testCase.expected);
}

beforeEach(() => {
  resetRagConfigForTests();
  resetLexstatsCacheForTests();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRagConfigForTests();
  resetLexstatsCacheForTests();
});

afterAll(() => {
  if (!RECORD) return;
  const sections: Array<keyof VectorFile> = ['args', 'candidate_limit', 'readiness', 'cache', 'ladder'];
  for (const section of sections) expect(recorded[section] ?? []).toHaveLength(vectors[section].length);
  const out = Object.fromEntries(sections.map((section) => [section, recorded[section] ?? []]));
  fs.writeFileSync(VECTOR_FILE, `${JSON.stringify(out, null, 2)}\n`);
});

describe('python parity: BM25 arguments and candidate limit (D-22, D-26)', () => {
  it.each(vectors.args.map((entry) => [entry.name, entry] as const))('args %s', (_name, testCase) => {
    const hybrid = hybridCases.get(testCase.input.hybrid_case);
    expect(hybrid, `rpc-args.json has no case ${testCase.input.hybrid_case}`).toBeDefined();
    const args = bm25ArgsFrom(hybrid!.args, { mode: 'bm25', k1: testCase.input.k1, b: testCase.input.b }, hybrid!.args.p_lexical_limit as number);
    check('args', testCase, { keys: Object.keys(args), args: wire(args) as Record<string, unknown> });
  });

  it('for every case of rpc-args.json the BM25 keys are the hybrid keys without the dense-only three, then p_k1, p_b, p_candidate_limit', () => {
    expect(hybridCases.size).toBeGreaterThanOrEqual(20);
    for (const [name, hybrid] of hybridCases) {
      const args = bm25ArgsFrom(hybrid.args, { mode: 'bm25', k1: 1.2, b: 0.75 }, hybrid.args.p_lexical_limit as number);
      expect(Object.keys(args), name).toEqual([...hybrid.keys.filter((key) => !DENSE_ONLY.includes(key)), 'p_k1', 'p_b', 'p_candidate_limit']);
      for (const key of hybrid.keys.filter((entry) => !DENSE_ONLY.includes(entry))) expect(wire(args[key]), `${name}.${key}`).toEqual(hybrid.args[key]);
    }
  });

  it.each(vectors.candidate_limit.map((entry) => [entry.name, entry] as const))('candidate limit %s', (_name, testCase) => {
    check('candidate_limit', testCase, bm25CandidateLimit(testCase.input.lexical_limit));
  });
});

describe('python parity: lexical statistics readiness and its cache (D-25, D-49)', () => {
  it.each(vectors.readiness.map((entry) => [entry.name, entry] as const))('readiness %s', async (_name, testCase) => {
    const scripted = scriptedClient({ rag_lexstats_status: [testCase.input.reply] });
    const readiness = await lexstatsReadiness(scripted.client, 's:default', 0);
    expect(scripted.calls).toEqual([{ fn: 'rag_lexstats_status', args: { p_tenant_key: 's:default' } }]);
    check('readiness', testCase, { ready: readiness.ready, cluster_ready: readiness.clusterReady });
  });

  it.each(vectors.cache.map((entry) => [entry.name, entry] as const))('cache %s', async (_name, testCase) => {
    check('cache', testCase, await runCache(testCase));
  });
});

describe('python parity: the BM25 ladder, call for call (D-06, D-23)', () => {
  it.each(vectors.ladder.map((entry) => [entry.name, entry] as const))('ladder %s', async (_name, testCase) => {
    check('ladder', testCase, await runLadder(testCase));
  });

  const byName = new Map(vectors.ladder.map((entry) => [entry.name, entry] as const));
  const expectedOf = (name: string) => {
    const entry = byName.get(name);
    expect(entry?.expected, `${name} is recorded`).toBeTruthy();
    return entry!.expected!;
  };

  it.skipIf(RECORD)('the cluster refusal case has exactly two BM25 calls, the second without p_df_mode', () => {
    const bm25 = expectedOf('cluster_refused_one_raw_retry').calls.filter((call) => call.fn === 'rag_bm25_search_chunks');
    expect(bm25).toHaveLength(2);
    expect(bm25[0]!.keys.at(-1)).toBe('p_df_mode');
    expect(bm25[0]!.args.p_df_mode).toBe('cluster');
    expect(bm25[1]!.keys).not.toContain('p_df_mode');
  });

  it.skipIf(RECORD)('the not-ready case sends no BM25 call', () => {
    expect(expectedOf('not_ready_one_unchanged_hybrid_call').calls.map((call) => call.fn)).toEqual(['rag_lexstats_status', 'hybrid_search_chunks']);
  });

  it.skipIf(RECORD)('every call of every ladder case carries the case tenant as p_tenant_key, and access arguments when access is on', () => {
    for (const entry of vectors.ladder) {
      expect(entry.expected, `${entry.name} is recorded`).not.toBeNull();
      const expected = entry.expected!;
      expect(expected.calls.length, entry.name).toBeGreaterThan(0);
      for (const call of expected.calls) {
        expect(call.args.p_tenant_key, entry.name).toBe(entry.input.tenant);
        if (call.fn === 'rag_lexstats_status') {
          expect(call.keys, entry.name).toEqual(['p_tenant_key']);
          continue;
        }
        if (entry.input.access.mode === 'off') expect(call.keys, entry.name).not.toContain('p_access_keys');
        else expect(call.args.p_access_keys, entry.name).toEqual(entry.input.access.mode === 'admin_all' ? ['all'] : entry.input.access.keys);
      }
    }
  });
});
