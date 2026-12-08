import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendLegs, RetrievalBackend, RetrievalFilters } from '@/lib/rag/backend/types';
import type { DedupeResult } from '@/lib/rag/fusion/dedupe';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetBackendFactoryForTests, setExternalBackendForTests } from '@/lib/rag/backend/factory';
import { resetReadinessCacheForTests } from '@/lib/rag/backend/readiness';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { buildQueryPlan } from '@/lib/rag/query/plan';
import type { GateResult } from '@/lib/rag/query/rewrite-gate';
import type { ReferenceLookupRow } from '@/lib/rag/references/lookup';
import { referenceKeysParams, setReferenceKeysParamsForTests } from '@/lib/rag/references/params';
import type { ReferenceResolveOutcome } from '@/lib/rag/references/resolve';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector, type TraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, QueryVariant } from '@/lib/rag/types';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { runRankStages } from '@/lib/rag/v2/stages/rank';
import {
  hitFromReferenceRow,
  REFERENCE_LEG_ALONE,
  REFERENCE_LEG_NARROWED,
  REFERENCE_LIST_ID,
  reserveReferenceHits,
  runSearchStages,
  type SearchStagesInput,
} from '@/lib/rag/v2/stages/search';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const ids = vi.hoisted(() => ({ found: [] as string[] }));

vi.mock('@/lib/rag/identifiers/patterns', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rag/identifiers/patterns')>()),
  loadTenantIdentifierPatterns: async () => ({ expressions: [/ID-\d+/gu] }),
}));

vi.mock('@/lib/rag/retrieval/identifiers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rag/retrieval/identifiers')>()),
  resolveQueryIdentifiers: async () => ({ asked: ids.found.map((norm) => ({ norm, raw: norm.toUpperCase() })), found: [...ids.found], missing: [] }),
}));

const scope = mintScope('single', null, null);
const QUERY = 'what does the second item of part one say';
const LOOKUP_RPC = 'rag_reference_lookup';

interface RpcCall {
  fn: string;
  args: Record<string, unknown>;
}

function refRow(chunkId: string, over: Partial<ReferenceLookupRow> = {}): ReferenceLookupRow {
  return {
    ref_index: 0,
    match_kind: 'exact',
    match_depth: 2,
    doc_key: 'alpha-ledger',
    unit_path: ['part=1', 'item=2'],
    chunk_id: chunkId,
    document_id: `doc-${chunkId}`,
    content: `unit body ${chunkId}`,
    metadata: { chunk_kind: 'text' },
    chunk_index: 0,
    doc_type: 'note',
    language: 'en',
    parent_id: `parent-${chunkId}`,
    section_path: ['Part one', 'Item two'],
    chunk_kind: 'text',
    document_filename: `${chunkId}.md`,
    document_created_at: '2026-01-01T00:00:00.000Z',
    document_metadata: { origin: 'upload' },
    document_content_preview: `preview ${chunkId}`,
    dup_cluster_id: null,
    is_current: true,
    document_version: 1,
    ...over,
  };
}

function outcome(rows: ReferenceLookupRow[]): ReferenceResolveOutcome {
  return {
    kind: 'matched',
    rows,
    lookup: { refs: [{ names: ['alpha-ledger'], unit_path: ['part=1', 'item=2'] }], limit: 10 },
    resolvedRefs: [rows.length > 0],
    counts: { matched: 1, resolved: rows.length > 0 ? 1 : 0, unresolved: rows.length > 0 ? 0 : 1, ambiguous: 0, doc_only: 0, doc_missing: 0, capped: 0, rows: rows.length, timeouts: 0 },
    stateDigest: rows.length > 0 ? `reference:sha256:${'a'.repeat(64)}` : null,
  };
}

/** Three rows of one reference, given out of order: c3 of the nearest ancestor, then c2 and c1 of the exact unit. */
function threeRows(): ReferenceLookupRow[] {
  return [
    refRow('c3', { match_kind: 'ancestor', match_depth: 1, unit_path: ['part=1'], chunk_index: 0 }),
    refRow('c2', { chunk_index: 5 }),
    refRow('c1', { chunk_index: 4 }),
  ];
}

const READINESS_RPC = 'rag_backend_readiness';
const HYBRID_RPC = 'hybrid_search_chunks';

function hybridRow(chunkId: string, similarity: number): Record<string, unknown> {
  return {
    leg: 'dense',
    rank: 1,
    chunk_id: chunkId,
    document_id: `doc-${chunkId}`,
    content: `pgvector body ${chunkId}`,
    metadata: null,
    chunk_index: 0,
    similarity,
    lexical_score: null,
    doc_type: null,
    language: 'en',
    parent_id: null,
    section_path: null,
    chunk_kind: null,
    document_filename: `${chunkId}.md`,
    document_created_at: null,
    document_metadata: null,
    document_content_preview: null,
    dense_mode: 'ann',
  };
}

function recordingRpc(
  rows: () => ReferenceLookupRow[] = () => [],
  hybrid: Record<string, unknown>[] = [],
): { client: RpcClient; calls: RpcCall[] } {
  const calls: RpcCall[] = [];
  const client: RpcClient = {
    rpc(fn: string, args?: Record<string, unknown>): RpcRequest {
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          calls.push({ fn, args: args ?? {} });
          const data =
            fn === LOOKUP_RPC
              ? rows()
              : fn === HYBRID_RPC
                ? hybrid
                : fn === READINESS_RPC
                  ? [{ state: 'ready', lag_seconds: 0, outbox_lag_seconds: 0 }]
                  : [];
          return Promise.resolve({ data, error: null } as RpcResponse).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  } as RpcClient;
  return { client, calls };
}

function legsOf(dense: Array<[string, number]>, lexical: string[] = []): BackendLegs {
  return {
    dense: dense.map(([chunkId, similarity], index) => hit(chunkId, { rank: index + 1, similarity, documentId: `doc-${chunkId}` })),
    lexical: lexical.map((chunkId, index) => hit(chunkId, { rank: index + 1, lexicalScore: 1 - index * 0.1, documentId: `doc-${chunkId}` })),
  };
}

function backendOf(
  legs: BackendLegs | ((call: number) => BackendLegs),
  id: RetrievalBackend['id'] = 'pgvector',
): RetrievalBackend & { calls: () => number } {
  let call = 0;
  return {
    id,
    capabilities:
      id === 'pgvector' ? { versionScope: true, identifierFilter: true, accessFilter: true, referenceKeys: true } : { accessFilter: true },
    calls: () => call,
    search: async () => (typeof legs === 'function' ? legs(call++) : (call++, legs)),
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
}

const BASE_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_RERANKER: 'none', RAG_REFUSAL_THRESHOLD: 'false' };

function envOf(on: boolean, extra: Record<string, string> = {}): Record<string, string> {
  return { ...BASE_ENV, ...(on ? { RAG_REFERENCE_KEYS: 'true' } : {}), ...extra };
}

function configOf(env: Record<string, string>): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

async function install(env: Record<string, string>, backend: RetrievalBackend, rpc = recordingRpc()): Promise<RagConfig> {
  installDeps({ embedder: fakeEmbedder().embedder, adminClient: adminWithRpc(rpc.client, fakeAssemblyAdmin()), ragEnv: () => env });
  setRetrievalBackendForTests(backend);
  const cfg = configOf(env);
  await verifyV2Startup();
  return cfg;
}

interface SearchRun {
  output: Awaited<ReturnType<typeof runSearchStages>>;
  collector: TraceCollector;
  config: RagConfig;
}

async function search(
  env: Record<string, string>,
  backend: RetrievalBackend,
  over: Partial<SearchStagesInput> & { profile?: Profile } = {},
  rpc = recordingRpc(),
): Promise<SearchRun> {
  const cfg = await install(env, backend, rpc);
  const profile = over.profile ?? 'eval';
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const signal = new AbortController().signal;
  const output = await runSearchStages({
    input: { scope, query: QUERY, profile, signal },
    scope,
    config: cfg,
    profile,
    params: effectiveRetrievalParams(profile, cfg, null),
    embedding: { vector: [0.1, 0.2], profile: null },
    signal,
    collector,
    ...over,
  });
  return { output, collector, config: cfg };
}

function record(collector: TraceCollector, name: string) {
  return collector.stages().find((stage) => stage.name === name);
}

function row(fused: FusedHit[], chunkId: string): FusedHit | undefined {
  return fused.find((entry) => entry.hit.chunkId === chunkId);
}

/** The fused rows without object identity, so two runs compare by value. */
function plain(fused: FusedHit[]): unknown {
  return JSON.parse(JSON.stringify(fused));
}

function reset(): void {
  uninstallDeps();
  resetBackendFactoryForTests();
  resetReadinessCacheForTests();
  resetRagConfigForTests();
  resetRetrievalBackendForTests();
  resetV2StartupForTests();
}

describe('reference leg list ref:0 (CAP-08, D-40, D-48)', () => {
  beforeEach(() => {
    reset();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  it('builds ref:0 from the resolve rows in reference, match and chunk order; leg-only hits carry no similarity', async () => {
    const { output, collector } = await search(envOf(true), backendOf(legsOf([['d1', 0.82], ['c2', 0.71]])), { references: outcome(threeRows()) });
    const fused = output.fusedHits;
    expect(row(fused, 'c1')?.ranks[REFERENCE_LIST_ID]).toBe(1);
    expect(row(fused, 'c2')?.ranks[REFERENCE_LIST_ID]).toBe(2);
    expect(row(fused, 'c3')?.ranks[REFERENCE_LIST_ID]).toBe(3);

    const c1 = row(fused, 'c1')!.hit;
    expect(c1.similarity).toBeNull();
    expect(c1.lexicalScore).toBeNull();
    expect(c1.sectionPath).toEqual(['Part one', 'Item two']);
    expect(c1.chunkIndex).toBe(4);
    expect(c1.parentId).toBe('parent-c1');
    expect(c1.document.filename).toBe('c1.md');
    expect(c1.document.contentPreview).toBe('preview c1');

    const c2 = row(fused, 'c2')!;
    expect(c2.hit.similarity).toBe(0.71);
    expect(c2.ranks['dense:0']).toBe(2);

    const lookup = record(collector, 'reference_lookup');
    expect(lookup?.status).toBe('ok');
    expect(lookup?.counts).toMatchObject({ rows: 3, leg_only: 2, shared: 1 });
  });

  it('a leg-only rank-1 hit scores refListWeight / (rrf_k + 1) = 2/61, never from leg_weights', async () => {
    expect(referenceKeysParams().refListWeight).toBe(2);
    const { output, config } = await search(envOf(true), backendOf(legsOf([['d1', 0.82]])), { references: outcome([refRow('c1')]) });
    expect(effectiveRetrievalParams('eval', config, null).rrf_k).toBe(60);
    expect(row(output.fusedHits, 'c1')?.score).toBeCloseTo(2 / 61, 12);
  });

  it('hitFromReferenceRow builds the hit from the row alone: no similarity, an empty section path for null', () => {
    const built = hitFromReferenceRow(refRow('c9', { section_path: null, dup_cluster_id: 'cluster-1' }), 3);
    expect(built).toMatchObject({ rank: 3, chunkId: 'c9', similarity: null, lexicalScore: null, sectionPath: [], dupClusterId: 'cluster-1' });
  });

  it('stands down when no other list returned a candidate (reference_leg_alone): no ref:0, empty result', async () => {
    const { output, collector } = await search(envOf(true), backendOf(legsOf([])), { references: outcome(threeRows()) });
    expect(output.fusedHits).toEqual([]);
    const lookup = record(collector, 'reference_lookup');
    expect(lookup?.status).toBe('disabled');
    expect(lookup?.detail).toBe(REFERENCE_LEG_ALONE);
  });

  it('a resolve outcome without rows writes no record and changes nothing', async () => {
    const legs = legsOf([['d1', 0.82]], ['d2']);
    const off = await search(envOf(false), backendOf(legs));
    reset();
    const on = await search(envOf(true), backendOf(legs), { references: outcome([]) });
    expect(record(on.collector, 'reference_lookup')).toBeUndefined();
    expect(plain(on.output.fusedHits)).toEqual(plain(off.output.fusedHits));
  });

  it('switch off: a planted outcome is never read, no reference_lookup record, the fused list equals today', async () => {
    const legs = legsOf([['d1', 0.82]], ['d2']);
    const today = await search(envOf(false), backendOf(legs));
    reset();
    const planted = await search(envOf(false), backendOf(legs), { references: outcome(threeRows()) });
    expect(record(planted.collector, 'reference_lookup')).toBeUndefined();
    expect(plain(planted.output.fusedHits)).toEqual(plain(today.output.fusedHits));
    expect(planted.output.dedupeCounts).toEqual(today.output.dedupeCounts);
  });
});

function gate(): GateResult {
  return { rewrite: true, transforms: ['condense_history'], reasons: ['history'], lang: 'en', protectedTokens: [] } as unknown as GateResult;
}

/** Search then rank, as the pipeline runs them; returns the refusal decision and the hits it judged. */
async function decide(
  env: Record<string, string>,
  legs: BackendLegs,
  references: ReferenceResolveOutcome | undefined,
  layer = false,
): Promise<{ decision: string; reason: string; judged: string[] }> {
  const variants: QueryVariant[] = layer
    ? [
        { text: QUERY, language: 'en', kind: 'original' },
        { text: `${QUERY} standalone`, language: 'en', kind: 'condensed' },
      ]
    : [{ text: QUERY, language: 'en', kind: 'original' }];
  const run = await search(env, backendOf(legs), {
    variants,
    ...(layer ? { trackStandalone: true } : {}),
    ...(references ? { references } : {}),
  });
  const signal = new AbortController().signal;
  const queryPlan = layer
    ? buildQueryPlan({ original: QUERY, gate: gate(), framework: 'llamaindex', condensed: `${QUERY} standalone` })
    : null;
  const rank = await runRankStages({
    input: { scope, query: QUERY, profile: 'eval', signal },
    config: run.config,
    profile: 'eval',
    embedding: { vector: [0.1, 0.2], profile: null },
    queryLanguage: 'en',
    fusedHits: run.output.fusedHits,
    referenced: null,
    signal,
    collector: run.collector,
    variants,
    dedupeCounts: run.output.dedupeCounts,
    ...(queryPlan ? { queryPlan } : {}),
  });
  return { decision: rank.decision.decision, reason: rank.decision.reason, judged: rank.preRefusalHits.map((entry) => entry.hit.chunkId) };
}

describe('reference leg never decides a refusal (G9-C-4, D-28, D-40)', () => {
  beforeEach(() => {
    reset();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  const cases: Array<{ name: string; extra: Record<string, string>; legs: BackendLegs; expected: string; layer?: boolean }> = [
    { name: '(a) similarity floor, dense below it', extra: {}, legs: legsOf([['d1', 0.4], ['d2', 0.3]]), expected: 'refuse' },
    { name: '(b) similarity floor, dense above it', extra: {}, legs: legsOf([['d1', 0.9], ['d2', 0.3]]), expected: 'answer' },
    { name: '(c) legacy_rule floor', extra: { RAG_REFUSAL_FLOOR: 'legacy_rule' }, legs: legsOf([['d1', 0.4], ['d2', 0.3]]), expected: 'refuse' },
    { name: '(d) query layer, standalone similarity', extra: {}, legs: legsOf([['d1', 0.4], ['d2', 0.3]]), expected: 'refuse', layer: true },
  ];

  for (const entry of cases) {
    it(`${entry.name}: the decision equals the switch-off run`, async () => {
      const off = await decide(envOf(false, entry.extra), entry.legs, undefined, entry.layer);
      reset();
      const on = await decide(envOf(true, entry.extra), entry.legs, outcome([refRow('c1'), refRow('c2', { chunk_index: 1 })]), entry.layer);
      expect(on.judged).toContain('c1');
      expect(off.judged).not.toContain('c1');
      expect(on.decision).toBe(off.decision);
      expect(on.reason).toBe(off.reason);
      expect(on.decision).toBe(entry.expected);
    });
  }
});

describe('reference leg reserve, filters, identifier filter and profiles (D-48, D-41)', () => {
  beforeEach(() => {
    reset();
    ids.found = [];
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    reset();
    setReferenceKeysParamsForTests(null);
    vi.restoreAllMocks();
  });

  function fusedRow(chunkId: string, ranks: Record<string, number>, score: number, parentId: string | null = null): FusedHit {
    return { hit: hit(chunkId, { parentId }), score, ranks };
  }

  function dedupeOf(rows: FusedHit[], termReserved?: number): DedupeResult {
    return {
      hits: rows,
      counts: { candidates_in: rows.length, deduped: 0, rerank_input: rows.length, capped_from: rows.length, ...(termReserved !== undefined ? { term_reserved: termReserved } : {}) },
    };
  }

  it('reserves up to N9-2 places for leg-only hits outside the input, last and in ref:0 order', () => {
    const input = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => fusedRow(id, { 'dense:0': index + 1 }, 1 - index * 0.01));
    const legOnly = ['r1', 'r2', 'r3', 'r4'].map((id, index) => fusedRow(id, { [REFERENCE_LIST_ID]: index + 1 }, 0.001));
    const shared = fusedRow('s1', { 'dense:0': 9, [REFERENCE_LIST_ID]: 5 }, 0.002);
    const fused = [...input, shared, ...legOnly];
    const refHits = [...legOnly.map((entry) => ({ ...entry.hit, rank: entry.ranks[REFERENCE_LIST_ID]! })), { ...shared.hit, rank: 5 }];
    const out = reserveReferenceHits(dedupeOf(input), fused, refHits, { reserveSlots: 2, byParent: false, alreadyReserved: 0 });
    expect(out.hits.map((entry) => entry.hit.chunkId)).toEqual(['a', 'b', 'c', 'd', 'r1', 'r2']);
    expect(out.counts.ref_reserved).toBe(2);
  });

  it('with the terminology reserve the two together never exceed half the input; its tail is kept', () => {
    const input = ['a', 'b', 'c', 'd', 't1', 't2'].map((id, index) => fusedRow(id, { 'dense:0': index + 1 }, 1 - index * 0.01));
    const legOnly = ['r1', 'r2'].map((id, index) => fusedRow(id, { [REFERENCE_LIST_ID]: index + 1 }, 0.001));
    const refHits = legOnly.map((entry) => ({ ...entry.hit, rank: entry.ranks[REFERENCE_LIST_ID]! }));
    const out = reserveReferenceHits(dedupeOf(input, 2), [...input, ...legOnly], refHits, { reserveSlots: 2, byParent: false, alreadyReserved: 2 });
    expect(out.hits.map((entry) => entry.hit.chunkId)).toEqual(['a', 'b', 'c', 't1', 't2', 'r1']);
    expect(out.counts.ref_reserved).toBe(1);
  });

  it('reserves nothing with N9-2 = 0 and returns the input unchanged without a list', () => {
    const input = ['a', 'b'].map((id, index) => fusedRow(id, { 'dense:0': index + 1 }, 1));
    const legOnly = fusedRow('r1', { [REFERENCE_LIST_ID]: 1 }, 0.001);
    const zero = reserveReferenceHits(dedupeOf(input), [...input, legOnly], [{ ...legOnly.hit, rank: 1 }], { reserveSlots: 0, byParent: false, alreadyReserved: 0 });
    expect(zero.hits.map((entry) => entry.hit.chunkId)).toEqual(['a', 'b']);
    expect(zero.counts.ref_reserved).toBe(0);
    const none = dedupeOf(input);
    expect(reserveReferenceHits(none, input, null, { reserveSlots: 2, byParent: false, alreadyReserved: 0 })).toBe(none);
  });

  it('runs in the dedupe stage: ref_reserved is recorded while the list exists, read from the numbers file', async () => {
    const legs = legsOf(
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id, index): [string, number] => [id, 0.9 - index * 0.01]),
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
    );
    const refs = outcome(['z1', 'z2', 'z3', 'z4'].map((id, index) => refRow(id, { chunk_index: index })));
    const cfg = configOf(envOf(true));
    const params = { ...effectiveRetrievalParams('eval', cfg, null), rerank_input_cap: 6, leg_weights: { dense: 3, lexical: 3, exact_id: 1 } };
    const on = await search(envOf(true), backendOf(legs), { references: refs, params });
    expect(on.output.fusedHits.map((entry) => entry.hit.chunkId).slice(-2)).toEqual(['z1', 'z2']);
    expect(on.output.dedupeCounts.ref_reserved).toBe(2);

    reset();
    setReferenceKeysParamsForTests({ ...(await import('../../../config/rag/reference-keys.json')).default, ref_reserve_slots: 0 });
    const zero = await search(envOf(true), backendOf(legs), { references: refs, params });
    expect(zero.output.dedupeCounts.ref_reserved).toBe(0);
    expect(zero.output.fusedHits.map((entry) => entry.hit.chunkId)).not.toContain('z1');

    reset();
    const off = await search(envOf(false), backendOf(legs), { references: refs, params });
    expect(off.output.dedupeCounts).not.toHaveProperty('ref_reserved');
  });

  const narrowing: Array<[string, Partial<RetrievalFilters>]> = [
    ['a date range', { dateRange: { from: '2026-01-01' } }],
    ['sources', { sources: ['upload'] }],
    ['document types', { docTypes: ['note'] }],
    ['languages', { languages: ['en'] }],
    ['scopes', { scopes: ['area:north'] }],
    ['an invoice filter', { invoice: { currency: 'EUR' } }],
  ];

  for (const [name, filter] of narrowing) {
    it(`stands down for ${name} (reference_leg_narrowed)`, async () => {
      const { output, collector } = await search(envOf(true), backendOf(legsOf([['d1', 0.8]])), {
        references: outcome(threeRows()),
        filters: { currentOnly: true, ...filter } as RetrievalFilters,
      });
      expect(output.fusedHits.some((entry) => entry.ranks[REFERENCE_LIST_ID] !== undefined)).toBe(false);
      const lookup = record(collector, 'reference_lookup');
      expect(lookup?.status).toBe('disabled');
      expect(lookup?.detail).toBe(REFERENCE_LEG_NARROWED);
    });
  }

  it('keeps its list under an effective-on date alone, and under document ids alone keeps only rows of those documents', async () => {
    const dated = await search(envOf(true), backendOf(legsOf([['d1', 0.8]])), {
      references: outcome(threeRows()),
      filters: { currentOnly: true, effectiveOn: '2026-06-01' },
    });
    expect(dated.output.fusedHits.filter((entry) => entry.ranks[REFERENCE_LIST_ID] !== undefined)).toHaveLength(3);

    reset();
    const byDoc = await search(envOf(true), backendOf(legsOf([['d1', 0.8]])), {
      references: outcome(threeRows()),
      filters: { currentOnly: true, documentIds: ['doc-c1', 'doc-d1'] },
    });
    const listed = byDoc.output.fusedHits.filter((entry) => entry.ranks[REFERENCE_LIST_ID] !== undefined).map((entry) => entry.hit.chunkId);
    expect(listed).toEqual(['c1']);
  });

  it('identifier filter in force: one repeated lookup with the found identifiers and resolve arguments; the list is built from it', async () => {
    ids.found = ['id-1'];
    const rpc = recordingRpc(() => [refRow('c2', { chunk_index: 5 })]);
    const refs = outcome(threeRows());
    const { output } = await search(
      envOf(true, { RAG_IDENTIFIER_INDEX: 'true', RAG_IDENTIFIER_FILTER: 'true' }),
      backendOf(legsOf([['d1', 0.8]])),
      { references: refs },
      rpc,
    );
    const lookups = rpc.calls.filter((call) => call.fn === LOOKUP_RPC);
    expect(lookups).toHaveLength(1);
    expect(lookups[0]!.args).toMatchObject({ p_identifiers_norm: ['id-1'], p_refs: refs.lookup!.refs, p_limit: refs.lookup!.limit });
    expect(output.fusedHits.filter((entry) => entry.ranks[REFERENCE_LIST_ID] !== undefined).map((entry) => entry.hit.chunkId)).toEqual(['c2']);
  });

  it('after the identifier fallback the list is built from the resolve rows and no lookup is made', async () => {
    ids.found = ['id-1'];
    const rpc = recordingRpc(() => [refRow('c2')]);
    const { output, collector } = await search(
      envOf(true, { RAG_IDENTIFIER_INDEX: 'true', RAG_IDENTIFIER_FILTER: 'true' }),
      backendOf((call) => (call === 0 ? legsOf([]) : legsOf([['d1', 0.8]]))),
      { references: outcome(threeRows()) },
      rpc,
    );
    expect(rpc.calls.filter((call) => call.fn === LOOKUP_RPC)).toHaveLength(0);
    expect(output.fusedHits.filter((entry) => entry.ranks[REFERENCE_LIST_ID] !== undefined)).toHaveLength(3);
    expect(collector.stages().filter((stage) => stage.name === 'reference_lookup')).toHaveLength(1);
  });

  it('a voice request with a planted outcome gets no list and no record', async () => {
    const { output, collector } = await search(envOf(true), backendOf(legsOf([['d1', 0.8]])), { references: outcome(threeRows()), profile: 'voice' });
    expect(output.fusedHits.some((entry) => entry.ranks[REFERENCE_LIST_ID] !== undefined)).toBe(false);
    expect(record(collector, 'reference_lookup')).toBeUndefined();
  });
});

describe('external backends hand a resolved reference to pgvector (D-29)', () => {
  beforeEach(() => {
    reset();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  for (const target of ['weaviate', 'qdrant'] as const) {
    it(`${target} selected and a resolved reference: pgvector serves every leg, the search record is degraded, ref:0 is fused`, async () => {
      const external = backendOf(legsOf([['ex1', 0.9]]), target);
      setExternalBackendForTests(target, external);
      const env = envOf(true, { RAG_RETRIEVAL_BACKEND: target });
      const { output, collector } = await search(env, backendOf(legsOf([])), { references: outcome(threeRows()) }, recordingRpc(() => [], [hybridRow('pg1', 0.8)]));
      expect(external.calls()).toBe(0);
      const searched = record(collector, 'search');
      expect(searched?.status).toBe('degraded');
      expect(searched?.detail).toContain('backend_field_unsupported');
      const ids = output.fusedHits.map((entry) => entry.hit.chunkId);
      expect(ids).toContain('pg1');
      expect(row(output.fusedHits, 'c1')?.ranks[REFERENCE_LIST_ID]).toBe(1);
    });
  }

  it('an external backend and a matched but unresolved reference: routed as today, the search record ok', async () => {
    const external = backendOf(legsOf([['ex1', 0.9]]), 'qdrant');
    setExternalBackendForTests('qdrant', external);
    const env = envOf(true, { RAG_RETRIEVAL_BACKEND: 'qdrant' });
    const { output, collector } = await search(env, backendOf(legsOf([])), { references: outcome([]) }, recordingRpc(() => [], [hybridRow('pg1', 0.8)]));
    expect(external.calls()).toBe(1);
    expect(record(collector, 'search')?.status).toBe('ok');
    // The external hits are re-validated against Supabase (the fake validates none); pgvector served nothing.
    expect(output.fusedHits.map((entry) => entry.hit.chunkId)).not.toContain('pg1');
    expect(record(collector, 'search')?.detail ?? '').not.toContain('backend_field_unsupported');
  });
});
