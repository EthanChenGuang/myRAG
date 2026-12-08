import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { BackendLegs, BackendSearchRequest, RetrievalBackend, RetrievalFilterInput } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import type { DocumentEmbedding } from '@/lib/rag/deps';
import type { EmbeddingProfile } from '@/lib/rag/embeddings/active-profile';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { QueryVariant } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { runSearchStages, type SearchStagesInput } from '@/lib/rag/v2/stages/search';
import { setVersionDenseParamsForTests } from '@/lib/rag/v2/version-dense-params';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

/** Plan 09-34: the decorator inside runSearchStages, built only while the switch is effective under a history scope. */
const scope = mintScope('single', null, null);
const D = '2025-03-15';
const QUERY = [0.1, 0.2];
const AS_OF: RetrievalFilterInput = { versionScope: { from: D, to: D }, asOf: D };
const RANGE: RetrievalFilterInput = { versionScope: { from: D, to: D } };
const ALL: RetrievalFilterInput = { versionScope: 'all' };
const BASE = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true', RAG_AS_OF_FILTER: 'true' };
const ON = { ...BASE, RAG_VERSION_SCOPE_DENSE: 'query_time' };

function config(env: Record<string, string>): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

interface Harness {
  requests: BackendSearchRequest[];
  embedCalls: Array<{ texts: string[]; profile: EmbeddingProfile | null }>;
  queryEmbedder: ReturnType<typeof vi.fn>;
}

interface HarnessOptions {
  fail?: boolean;
  delayMs?: number;
  /** Legs returned for a request; defaults to one current dense row and one superseded lexical-only row. */
  legsFor?: (req: BackendSearchRequest) => BackendLegs;
  reportBm25?: boolean;
  /** Rows an RPC answers, by function name (the lookup legs); every other RPC keeps every id it is asked about. */
  rpcRows?: Record<string, unknown[]>;
}

const defaultLegs = (): BackendLegs => ({
  dense: [hit('shared', { rank: 1, similarity: 0.8 })],
  lexical: [hit('shared', { rank: 1, lexicalScore: 1 }), hit('older', { rank: 2, lexicalScore: 0.9, isCurrent: false, documentVersion: 1 })],
});

function harness(env: Record<string, string>, options: HarnessOptions = {}): Harness {
  const requests: BackendSearchRequest[] = [];
  const embedCalls: Harness['embedCalls'] = [];
  const backend: RetrievalBackend = {
    id: 'pgvector',
    capabilities: { versionScope: true, identifierFilter: true, referenceKeys: true },
    search: async (req) => {
      requests.push(req);
      const legs = (options.legsFor ?? defaultLegs)(req);
      return options.reportBm25 && req.lexicalScoring ? { ...legs, meta: { denseMode: null, lexicalScoring: 'bm25' as const } } : legs;
    },
    searchTranslations: async () => [],
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  // The as-of check keeps every id it is asked about; the source recheck likewise.
  const rpc: RpcClient = {
    rpc(fn, args): RpcRequest {
      const ids = ((args ?? {}) as { p_chunk_ids?: string[] }).p_chunk_ids ?? [];
      const scripted = options.rpcRows?.[fn];
      const response = { data: scripted ?? ids.map((chunk_id) => ({ chunk_id })), error: null } as RpcResponse;
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => Promise.resolve(response).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  const queryEmbedder = vi.fn(fakeEmbedder().embedder);
  installDeps({
    embedder: queryEmbedder,
    adminClient: adminWithRpc(rpc, fakeAssemblyAdmin()),
    ragEnv: () => env,
    documentEmbedder: async (texts: string[], { profile }: { signal: AbortSignal; profile: EmbeddingProfile | null }): Promise<DocumentEmbedding> => {
      embedCalls.push({ texts: [...texts], profile });
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      if (options.fail) throw new Error('synthetic embedder failure');
      return { vectors: texts.map(() => [0.2, 0.4]), model: null };
    },
  });
  setRetrievalBackendForTests(backend);
  return { requests, embedCalls, queryEmbedder };
}

async function run(
  env: Record<string, string>,
  options: { filters?: RetrievalFilterInput; variants?: QueryVariant[]; extra?: Partial<SearchStagesInput>; query?: string } = {},
) {
  const cfg = config(env);
  await verifyV2Startup();
  const collector = createTraceCollector({ profile: 'chat', tenantKey: 's:default' });
  const output = await runSearchStages({
    input: {
      scope,
      query: options.query ?? 'synthetic question about quillet',
      profile: 'chat',
      signal: new AbortController().signal,
      ...(options.filters ? { retrievalFilters: options.filters } : {}),
    },
    scope,
    config: cfg,
    profile: 'chat',
    params: effectiveRetrievalParams('chat', cfg, null),
    embedding: { vector: QUERY, profile: null },
    signal: new AbortController().signal,
    collector,
    ...(options.variants ? { variants: options.variants } : {}),
    ...(options.extra ?? {}),
  });
  const stages = collector.stages();
  return { output, stages, search: stages.find((row) => row.name === 'search') };
}

/** Read through a plain record so the test compiles before the output type names the key. */
const incomplete = (output: object): unknown => (output as Record<string, unknown>).versionDenseIncomplete;
const detailCodes = (row: { detail?: string } | undefined) => row?.detail?.split(';') ?? [];
const denseKeys = (row: { counts?: Record<string, unknown> } | undefined) => Object.keys(row?.counts ?? {}).filter((key) => key.startsWith('version_dense_'));
const olderRow = (output: { fusedHits: Array<{ hit: { chunkId: string; similarity: number | null }; ranks: Record<string, number> }> }) =>
  output.fusedHits.find((row) => row.hit.chunkId === 'older');

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetRetrievalBackendForTests();
  resetV2StartupForTests();
  setVersionDenseParamsForTests(null);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRetrievalBackendForTests();
  resetRagConfigForTests();
  resetV2StartupForTests();
  setVersionDenseParamsForTests(null);
  vi.restoreAllMocks();
});

describe('runSearchStages with RAG_VERSION_SCOPE_DENSE (plan 09-34)', () => {
  const offEnvs: Array<[string, Record<string, string>]> = [
    ['unset', BASE],
    ['off', { ...BASE, RAG_VERSION_SCOPE_DENSE: 'off' }],
    ['query_time without RAG_VERSION_SCOPE', { ...ON, RAG_VERSION_SCOPE: 'false', RAG_AS_OF_FILTER: 'false' }],
  ];
  const historyFilters: Array<[string, RetrievalFilterInput]> = [
    ['as of a date', AS_OF],
    ['a range', RANGE],
    ['versions all', ALL],
  ];

  for (const [envLabel, env] of offEnvs) {
    it.each(historyFilters)(`${envLabel}, %s: no embedder call, similarity null, no code and no count key`, async (_label, filters) => {
      const h = harness(env);
      const { output, stages, search } = await run(env, { filters });
      expect(h.embedCalls).toHaveLength(0);
      const row = olderRow(output);
      if (row) expect(row.hit.similarity).toBeNull();
      for (const stage of stages) expect(stage.detail ?? '').not.toContain('version_dense');
      expect(denseKeys(search)).toEqual([]);
    });
  }

  it('query_time under a current scope: no embedder call and the fused hits of the off run', async () => {
    const off = harness(BASE);
    const offRun = await run(BASE);
    const on = harness(ON);
    const onRun = await run(ON);
    expect(on.embedCalls).toHaveLength(0);
    expect(off.embedCalls).toHaveLength(0);
    expect(onRun.output.fusedHits).toEqual(offRun.output.fusedHits);
    expect(denseKeys(onRun.search)).toEqual([]);
  });

  it.each(historyFilters)('query_time, %s: one call, the superseded row is scored into dense:0, codes and counts, status ok', async (_label, filters) => {
    const h = harness(ON);
    const { output, search } = await run(ON, { filters });
    expect(h.embedCalls).toEqual([{ texts: ['content-older'], profile: null }]);
    const row = olderRow(output)!;
    expect(row).toBeDefined();
    expect(Number.isFinite(row.hit.similarity)).toBe(true);
    expect(row.ranks['dense:0']).toBeGreaterThan(0);
    expect(detailCodes(search)).toEqual(expect.arrayContaining(['superseded_dense_unavailable', 'version_dense_query_time']));
    expect(search?.counts).toMatchObject({ version_dense_scored: 1, version_dense_over_cap: 0, version_dense_unscorable: 0, version_dense_failed: 0 });
    expect(search?.status).toBe('ok');
    expect(h.queryEmbedder).not.toHaveBeenCalled();
  });

  it('a failing document embedder: search degraded with version_dense_failed, the superseded row as the backend returned it', async () => {
    const control = harness(ON);
    const ok = await run(ON, { filters: ALL });
    expect(ok.search?.status).toBe('ok');
    expect(control.embedCalls).toHaveLength(1);

    harness(ON, { fail: true });
    const { output, search } = await run(ON, { filters: ALL });
    expect(search?.status).toBe('degraded');
    expect(detailCodes(search)).toContain('version_dense_failed');
    const row = olderRow(output)!;
    expect(row.hit.similarity).toBeNull();
    expect(row.ranks['dense:0']).toBeUndefined();
    expect(search?.counts).toMatchObject({ version_dense_failed: 1, version_dense_scored: 0 });
  });

  it('with RAG_LEXICAL_SCORING=bm25 the requests still carry lexicalScoring and both codes are in the detail', async () => {
    const env = { ...ON, RAG_LEXICAL_SCORING: 'bm25' };
    const h = harness(env, { reportBm25: true });
    const { search } = await run(env, { filters: ALL });
    expect(h.requests.length).toBeGreaterThan(0);
    for (const req of h.requests) expect(req.lexicalScoring).toMatchObject({ mode: 'bm25' });
    expect(detailCodes(search)).toEqual(expect.arrayContaining(['lexical_scoring_bm25', 'version_dense_query_time']));
  });

  it('a sub-question with its own history scope under a current request scope: only its search is scored; counts without superseded', async () => {
    const variants: QueryVariant[] = [
      { text: 'synthetic question about quillet', language: null, kind: 'original' },
      { text: 'synthetic part about quillet', language: null, kind: 'sub_question', subQuestionIndex: 0, versionScope: 'all' },
    ];
    const h = harness(ON, {
      legsFor: (req) => (req.versionScope === 'all' ? defaultLegs() : { dense: [hit('shared', { rank: 1, similarity: 0.8 })], lexical: [hit('shared', { rank: 1 })] }),
    });
    const { search } = await run(ON, { variants });
    expect(h.embedCalls).toHaveLength(1);
    expect(denseKeys(search).sort()).toEqual(['version_dense_failed', 'version_dense_over_cap', 'version_dense_scored', 'version_dense_unscorable']);
    expect(search?.counts && 'superseded' in search.counts).toBe(false);
    expect(search?.counts?.version_dense_scored).toBe(1);
  });

  it('after a failed or a late scoring the output carries versionDenseIncomplete; otherwise the key is absent', async () => {
    harness(ON, { fail: true });
    expect(incomplete((await run(ON, { filters: ALL })).output)).toBe(true);

    setVersionDenseParamsForTests({ schema_version: 1, max_texts_per_request: 150, deadline_ms: 100 });
    harness(ON, { delayMs: 400 });
    const late = await run(ON, { filters: ALL });
    expect(detailCodes(late.search)).toContain('version_dense_deadline');
    expect(incomplete(late.output)).toBe(true);
    setVersionDenseParamsForTests(null);

    for (const [env, filters] of [
      [ON, ALL],
      [BASE, ALL],
      [ON, undefined],
    ] as const) {
      harness(env);
      const { output } = await run(env, filters ? { filters } : {});
      expect('versionDenseIncomplete' in output).toBe(false);
    }
  });
});

describe('rows that do not move (D-40, G34-7)', () => {
  const texts = (h: Harness) => h.embedCalls.flatMap((call) => call.texts);

  it('a row only ref:0 returned keeps similarity null and no dense rank; its text is never embedded', async () => {
    const env = { ...ON, RAG_REFERENCE_KEYS: 'true' };
    const refRow = {
      ref_index: 0,
      match_kind: 'exact',
      match_depth: 1,
      unit_path: ['part=1'],
      chunk_id: 'ref-only',
      document_id: 'doc-ref-only',
      content: 'reference body quillet',
      metadata: { chunk_kind: 'text' },
      chunk_index: 0,
      doc_type: 'note',
      language: 'en',
      parent_id: null,
      section_path: ['Part one'],
      chunk_kind: 'text',
      document_filename: 'ref-only.md',
      document_created_at: '2026-01-01T00:00:00.000Z',
      document_metadata: {},
      document_content_preview: 'preview',
      dup_cluster_id: null,
      is_current: false,
      document_version: 1,
    };
    const references = {
      kind: 'matched',
      rows: [refRow],
      lookup: { refs: [{ names: ['alpha-ledger'], unit_path: ['part=1'] }], limit: 10 },
      resolvedRefs: [true],
      counts: { matched: 1, resolved: 1, unresolved: 0, ambiguous: 0, doc_only: 0, doc_missing: 0, capped: 0, rows: 1, timeouts: 0 },
      stateDigest: `reference:sha256:${'a'.repeat(64)}`,
    } as unknown as SearchStagesInput['references'];
    const h = harness(env, { rpcRows: { rag_reference_lookup: [refRow] } });
    const { output } = await run(env, { filters: ALL, extra: { references } });
    const row = output.fusedHits.find((entry) => entry.hit.chunkId === 'ref-only');
    expect(row?.ranks['ref:0']).toBeGreaterThan(0);
    expect(row?.hit.similarity).toBeNull();
    expect(row?.ranks['dense:0']).toBeUndefined();
    expect(texts(h)).not.toContain('reference body quillet');
  });

  it('a row only exact_id returned keeps similarity 1 and is never embedded', async () => {
    const env = { ...ON, RAG_EXACT_ID_LOOKUP: 'true' };
    const h = harness(env, {
      rpcRows: {
        rag_exact_id_documents: [
          { chunk_id: 'exact-only', document_id: 'doc-exact-only', content: 'exact body quillet', metadata: null, matched_field: 'invoice_number' },
        ],
      },
    });
    const { output } = await run(env, { filters: ALL, query: 'invoice FT-2025-77777' });
    const row = output.fusedHits.find((entry) => entry.hit.chunkId === 'exact-only');
    expect(row?.ranks.exact_id).toBe(1);
    expect(row?.hit.similarity).toBe(1);
    expect(texts(h)).not.toContain('exact body quillet');
  });

  it('a row only table:0 returned keeps similarity 1 and is never embedded', async () => {
    const env = { ...ON, RAG_TABLE_LOOKUP: 'true' };
    const tableRow = {
      row_id: 'r-1',
      document_id: 'doc-table-only',
      table_key: 't-1',
      row_index: 0,
      header: ['Quillet'],
      cells: { Quillet: 'quillet' },
      matched_cells: 1,
      chunk_ids: ['table-only'],
      chunk_id: 'table-only',
      content: 'table body quillet',
      metadata: null,
    };
    const h = harness(env, { rpcRows: { rag_table_lookup: [tableRow] } });
    const { output } = await run(env, { filters: ALL });
    const row = output.fusedHits.find((entry) => entry.hit.chunkId === 'table-only');
    expect(row?.ranks['table:0']).toBe(1);
    expect(row?.hit.similarity).toBe(1);
    expect(texts(h)).not.toContain('table body quillet');
  });

  it('the term:0 request is unchanged and none of its rows is embedded', async () => {
    const h = harness(ON, {
      legsFor: (req) =>
        req.denseVector === null ? { dense: [], lexical: [hit('term-older', { rank: 1, isCurrent: false, content: 'term body quillet' })] } : defaultLegs(),
    });
    await run(ON, { filters: ALL, extra: { terminology: { tokens: ['quillet'], expansionWeight: 0.5 } } });
    const term = h.requests.filter((req) => req.denseVector === null);
    expect(term).toHaveLength(1);
    expect(term[0]).toMatchObject({ denseLimit: 0, versionScope: 'all' });
    expect(texts(h)).toEqual(['content-older']);
  });

  it('a binding-leg request is passed through: no row it returned is embedded', async () => {
    const h = harness(ON, {
      legsFor: (req) =>
        req.lexicalLimit === 0 ? { dense: [], lexical: [hit('binding-older', { rank: 1, isCurrent: false, content: 'binding body quillet' })] } : defaultLegs(),
    });
    await run(ON, { filters: AS_OF, extra: { bindings: { plan: { legs: [], controlLeg: 'general', failures: [] }, embeds: [] } as unknown as SearchStagesInput['bindings'] } });
    expect(h.requests.some((req) => req.lexicalLimit === 0)).toBe(true);
    expect(texts(h)).toEqual(['content-older']);
  });
});

describe('query layer guards (D-06, Phase 6 D-06 revision 1)', () => {
  const ORIGINAL: QueryVariant = { text: 'synthetic question about quillet', language: null, kind: 'original' };
  const EXPANDED: QueryVariant = { text: 'synthetic expanded question about quillet', language: null, kind: 'expanded' };
  const TRANSLATED: QueryVariant = { text: 'synthetic translated question about quillet', language: 'it', kind: 'translated' };

  it('with trackStandalone the scored row carries standaloneSimilarity from the standalone variant and a dense:0 rank', async () => {
    harness(ON);
    const variantEmbeddings = [
      { vector: [1, 0], profile: null },
      { vector: [0, 1], profile: null },
    ];
    const { output } = await run(ON, { filters: ALL, variants: [ORIGINAL, EXPANDED], extra: { variantEmbeddings, trackStandalone: true } });
    const row = olderRow(output)!;
    // The document vector is [0.2, 0.4]: cosine with [1, 0] is 0.2 / sqrt(0.2).
    expect(row.ranks['dense:0']).toBeGreaterThan(0);
    expect((row as { standaloneSimilarity?: number }).standaloneSimilarity).toBeCloseTo(0.2 / Math.sqrt(0.2), 9);
  });

  it('with trackTranslated and the translated floor effective the scored row carries translatedSimilarity from that variant', async () => {
    const env = { ...ON, RAG_QUERY_LAYER: 'true', RAG_QUERY_TRANSLATE: 'true', RAG_REFUSAL_FLOOR_TRANSLATED: 'true' };
    harness(env);
    const variantEmbeddings = [
      { vector: [1, 0], profile: null },
      { vector: [0, 1], profile: null },
    ];
    const { output } = await run(env, {
      filters: ALL,
      variants: [ORIGINAL, TRANSLATED],
      extra: { variantEmbeddings, trackStandalone: true, trackTranslated: true },
    });
    const row = olderRow(output)!;
    // cosine([0, 1], [0.2, 0.4]) = 0.4 / sqrt(0.2).
    expect((row as { translatedSimilarity?: number }).translatedSimilarity).toBeCloseTo(0.4 / Math.sqrt(0.2), 9);
  });
});

