import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { runFixtureRelex } from '../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS, createTwoTenantDatabase, type TwoTenantDatabase } from '../../eval/harness/two-tenant.mts';

type TenantScope = import('@/lib/rag/tenant/scope').TenantScope;
type RetrievalResult = import('@/lib/rag/types').RetrievalResult;
type BackendSearchRequest = import('@/lib/rag/backend/types').BackendSearchRequest;
type BackendLegs = import('@/lib/rag/backend/types').BackendLegs;
type RetrievalBackend = import('@/lib/rag/backend/types').RetrievalBackend;

// Phase 12 plan 12-07 (VEC-05, D-19): the v2 read switch end to end on the PGlite fixture. A tenant whose copy is ready is served from
// it (dense_storage_halfvec); a tenant that is converting is served by float4 with dense_storage_unavailable and today's result.
const TENANT_A = `u:${TWO_TENANT_IDS.userA}`;
const QUESTION = 'w5 w7 canary';
const OPTIONS = { maxResults: 25, fallbackToLowerThreshold: true, ragMode: 'balanced' as const };
const V2_ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'true',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_DENSE_STORAGE: 'float4',
};
const HALFVEC = { RAG_DENSE_STORAGE: 'halfvec' };

/** Neutral synthetic chunks (D-41). */
const CHUNKS = [
  'Synthetic note w5 w5 w5 w7 canary',
  'Synthetic note w5 w2 w3 w4 w6 w8 w9 w10 w11 w12 w13',
  'Synthetic note w7 w7 w1 canary canary',
  'Synthetic note w1 w2 w3',
  'Synthetic note w5 w7 w9 w11 w13 w15 w17 w19 w21 canary',
].map((text, index) => ({
  text,
  docId: `00000000-0000-4000-8000-00000000c6${String(index).padStart(2, '0')}`,
  chunkId: `00000000-0000-4000-8000-00000000c7${String(index).padStart(2, '0')}`,
}));

function vec(text: string): string {
  return `[${embedText(text).join(',')}]`;
}

describe('halfvec read switch through the v2 pipeline (VEC-05, D-19)', () => {
  let fixture: TwoTenantDatabase;
  let edge: FakeEdge;
  let rag: typeof import('@/lib/rag');
  let resolver: typeof import('@/lib/rag/tenant/resolve-chat');
  let supabaseModule: typeof import('@/lib/supabase');
  let configModule: typeof import('@/lib/rag/config');
  let registryModule: typeof import('@/lib/rag/backend/registry');
  let readinessModule: typeof import('@/lib/rag/halfvec/readiness');
  let languageSettings: typeof import('@/lib/rag/lang/settings');
  const saved: Record<string, string | undefined> = {};
  const recorded: Array<{ req: BackendSearchRequest; legs: BackendLegs }> = [];

  before(async () => {
    fixture = await createTwoTenantDatabase({ relex: false });
    for (const chunk of CHUNKS) {
      await fixture.db.query("INSERT INTO documents (id, filename, content, user_id, language) VALUES ($1, 'synthetic.md', $2, $3, 'en')", [
        chunk.docId,
        chunk.text,
        TWO_TENANT_IDS.userA,
      ]);
      await fixture.db.query(
        `INSERT INTO document_chunks (id, document_id, content, embedding, chunk_index, metadata, tenant_key, language, doc_type)
         VALUES ($1, $2, $3, $4::vector, 0, '{}'::jsonb, $5, 'en', 'general')`,
        [chunk.chunkId, chunk.docId, chunk.text, vec(chunk.text), TENANT_A],
      );
    }
    await runFixtureRelex(fixture.db);
    edge = await startFakeEdge({ db: fixture.db });
    for (const name of [...Object.keys(V2_ENV), 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'MYRAG_DEPLOYMENT_MODE']) saved[name] = process.env[name];
    Object.assign(process.env, fixtureProcessEnv(edge.url), V2_ENV);
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
    process.env.MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
    rag = await import('@/lib/rag');
    resolver = await import('@/lib/rag/tenant/resolve-chat');
    supabaseModule = await import('@/lib/supabase');
    configModule = await import('@/lib/rag/config');
    registryModule = await import('@/lib/rag/backend/registry');
    readinessModule = await import('@/lib/rag/halfvec/readiness');
    languageSettings = await import('@/lib/rag/lang/settings');
    configModule.resetRagConfigForTests();
    registryModule.resetRetrievalBackendForTests();
    const real = registryModule.getRetrievalBackend();
    const recording = Object.create(real) as RetrievalBackend;
    Object.defineProperty(recording, 'search', {
      value: async (req: BackendSearchRequest) => {
        const legs = await real.search(req);
        recorded.push({ req, legs });
        return legs;
      },
    });
    registryModule.setRetrievalBackendForTests(recording);
  });

  after(async () => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    configModule?.resetRagConfigForTests();
    registryModule?.resetRetrievalBackendForTests();
    readinessModule?.resetHalfvecReadyForTests();
    await edge?.close();
    await fixture?.db.close();
  });

  const scopeOf = async (userId: string): Promise<TenantScope> => {
    const resolved = await resolver.resolveTenantScope({
      requestedOrganizationId: null,
      deploymentMode: 'multi-tenant',
      getUser: async () => ({ id: userId }),
      admin: supabaseModule.getSupabaseAdmin(),
      signal: new AbortController().signal,
    });
    assert.ok(resolved.ok && resolved.scope, 'scope must resolve');
    return resolved.scope;
  };

  const retrieve = async (env: Record<string, string> = {}) => {
    const previous: Record<string, string | undefined> = {};
    for (const [name, value] of Object.entries(env)) {
      previous[name] = process.env[name];
      process.env[name] = value;
    }
    configModule.resetRagConfigForTests();
    languageSettings.resetLanguageSettingsForTests();
    readinessModule.resetHalfvecReadyForTests();
    recorded.length = 0;
    try {
      const scope = await scopeOf(TWO_TENANT_IDS.userA);
      const start = edge.calls.length;
      const result: RetrievalResult = await rag.runRetrieval({ scope, query: QUESTION, profile: 'chat', options: OPTIONS, signal: new AbortController().signal });
      return { result, calls: edge.calls.slice(start).map((call) => call.path), searches: [...recorded] };
    } finally {
      for (const [name, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
      configModule.resetRagConfigForTests();
      languageSettings.resetLanguageSettingsForTests();
    }
  };

  const searchStage = (result: RetrievalResult) => result.stages.find((entry) => entry.name === 'search');
  const codes = (result: RetrievalResult) => (searchStage(result)?.detail ?? '').split(';');
  const view = (result: RetrievalResult) => ({
    status: result.status,
    candidates: result.candidates.map((entry) => [entry.chunk_id, entry.similarity]),
  });
  const statusRpcs = (calls: string[]) => calls.filter((path) => path.endsWith('/rpc/rag_halfvec_status'));
  const storageCounts = (result: RetrievalResult) =>
    Object.fromEntries(Object.entries(searchStage(result)?.counts ?? {}).filter(([key]) => key.startsWith('dense_storage_')));

  let baseline: ReturnType<typeof view>;
  let baselineStatus: string | undefined;

  test('float4: no readiness read, no p_dense_storage, no dense_storage code', async () => {
    const { result, calls, searches } = await retrieve();
    assert.ok(result.stages.some((entry) => entry.name === 'fuse'), 'the v2 graph ran');
    assert.ok(!codes(result).some((code) => code.startsWith('dense_storage_')), 'no dense storage code');
    assert.deepEqual(statusRpcs(calls), []);
    for (const { legs } of searches) assert.equal(legs.meta?.denseStorage, undefined);
    assert.deepEqual(storageCounts(result), {}, 'no dense storage count at float4');
    baseline = view(result);
    baselineStatus = searchStage(result)?.status;
    assert.ok(baseline.candidates.length > 0);
  });

  test('halfvec with the tenant converting: float4 serves with dense_storage_unavailable, the float4 result and no degraded stage', async () => {
    await fixture.db.query('SELECT * FROM public.rag_halfvec_enable($1)', [TENANT_A]);
    const { result, calls, searches } = await retrieve(HALFVEC);
    assert.ok(codes(result).includes('dense_storage_unavailable'), `detail: ${searchStage(result)?.detail}`);
    assert.ok(statusRpcs(calls).length > 0, 'the readiness was read');
    assert.notEqual(searchStage(result)?.status, 'degraded');
    assert.equal(searchStage(result)?.status, baselineStatus);
    assert.ok(searches.every(({ legs }) => legs.meta?.denseStorage !== 'halfvec'));
    const counts = storageCounts(result);
    assert.ok(counts.dense_storage_requested > 0, JSON.stringify(counts));
    assert.equal(counts.dense_storage_served_float4, counts.dense_storage_requested);
    assert.equal(counts.dense_storage_reason_not_ready, counts.dense_storage_requested);
    assert.deepEqual(view(result), baseline, 'status, candidates and similarity equal the float4 run');
  });

  test('halfvec with the tenant converted and marked ready: the dense legs read the copy (dense_storage_halfvec)', async () => {
    let after: string | null = null;
    for (;;) {
      const batch: { has_more: boolean; next_after: string | null } | undefined = (await fixture.db.query<{ has_more: boolean; next_after: string | null }>(
        'SELECT * FROM public.rag_halfvec_convert_batch($1, $2::uuid, 500, true)',
        [TENANT_A, after],
      )).rows[0];
      if (!batch || batch.has_more !== true) break;
      after = batch.next_after;
    }
    await fixture.db.query('SELECT * FROM public.rag_halfvec_mark_ready($1)', [TENANT_A]);
    const { result, searches } = await retrieve(HALFVEC);
    assert.ok(codes(result).includes('dense_storage_halfvec'), `detail: ${searchStage(result)?.detail}`);
    assert.ok(!codes(result).includes('dense_storage_unavailable'));
    assert.notEqual(searchStage(result)?.status, 'degraded');
    const dense = searches.filter(({ req }) => req.denseVector && req.denseVector.length > 0);
    assert.ok(dense.length > 0 && dense.every(({ legs }) => legs.meta?.denseStorage === 'halfvec'));
    const counts = storageCounts(result);
    assert.equal(counts.dense_storage_served_halfvec, counts.dense_storage_requested, JSON.stringify(counts));
    assert.equal(counts.dense_storage_reason_ready, counts.dense_storage_requested);
    assert.equal(counts.dense_storage_served_float4, undefined);
    assert.ok(result.candidates.length > 0, 'the copy answers the dense question');
    assert.deepEqual(
      result.candidates.map((entry) => entry.chunk_id),
      baseline.candidates.map(([id]) => id),
      'the half-precision copy ranks the synthetic chunks as float4 does',
    );
  });

  test('halfvec with the readiness function unreachable: float4 serves, the reason is counted and one [RAG Halfvec] line names the codes', async () => {
    const warnings: unknown[][] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args);
    };
    await fixture.db.query('ALTER FUNCTION public.rag_halfvec_status(text) RENAME TO rag_halfvec_status_hidden');
    try {
      const { result, calls, searches } = await retrieve(HALFVEC);
      assert.ok(statusRpcs(calls).length > 0, 'the readiness was asked for');
      assert.ok(codes(result).includes('dense_storage_unavailable'), `detail: ${searchStage(result)?.detail}`);
      assert.ok(searches.every(({ legs }) => legs.meta?.denseStorage !== 'halfvec'));
      const counts = storageCounts(result);
      assert.equal(counts.dense_storage_served_float4, counts.dense_storage_requested, JSON.stringify(counts));
      assert.equal(counts.dense_storage_reason_rpc_error, counts.dense_storage_requested);
      const lines = warnings.filter((args) => args[0] === '[RAG Halfvec] readiness read failed; float4 serves');
      assert.equal(lines.length, 1, 'one line per failed read');
      const data = lines[0][1] as Record<string, unknown>;
      assert.deepEqual(Object.keys(data).sort(), ['code', 'error_code', 'tenant']);
      assert.equal(data.code, 'rpc_error');
      assert.ok(!JSON.stringify(lines).includes(TENANT_A), 'no tenant key in the line');
      assert.deepEqual(view(result), baseline);
    } finally {
      await fixture.db.query('ALTER FUNCTION public.rag_halfvec_status_hidden(text) RENAME TO rag_halfvec_status');
      console.warn = original;
    }
  });

  test('float4 after the tenant is ready: still no code and the baseline result', async () => {
    const { result, calls } = await retrieve();
    assert.ok(!codes(result).some((code) => code.startsWith('dense_storage_')));
    assert.deepEqual(statusRpcs(calls), []);
    assert.deepEqual(view(result), baseline);
  });
});
