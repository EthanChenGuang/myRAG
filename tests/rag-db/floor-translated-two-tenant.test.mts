import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { createClient } from '@supabase/supabase-js';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import type { RetrievalBackend } from '../../src/lib/rag/backend/types.ts';
import type { FusedHit } from '../../src/lib/rag/fusion/rrf.ts';
import type { QueryPlan } from '../../src/lib/rag-eval/contracts.generated.ts';
import type { QueryVariant } from '../../src/lib/rag/types.ts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';

/**
 * 06.2-45 (Phase 6 D-06 revision 1, T-06.2-112): with RAG_REFUSAL_FLOOR_TRANSLATED effective, the translated variant is searched under
 * the caller's scope like every other variant, so a strong translated-variant match in tenant B never lets tenant A's request clear
 * the refusal floor, in both deployment modes, on the real hybrid_search_chunks. Neutral synthetic text only.
 */
const PROFILE = 'openai-3-small-1536';
const ORIGINAL = 'How often is the synthetic quillon gauge serviced?';
const TRANSLATED = 'zentrava quillon gauge service interval brolvent cadence';
const A_TEXT = 'Unrelated synthetic note about a marbel archive shelf layout.';
const B_TEXT = TRANSLATED;
const USER_B = '00000000-0000-4000-8000-0000000645b2';

const ENV = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_QUERY_LAYER: 'true',
  RAG_QUERY_TRANSLATE: 'true',
  RAG_REFUSAL_FLOOR_TRANSLATED: 'true',
  RAG_HNSW_ITERATIVE_SCAN: 'off',
  RAG_EXACT_SCAN_CUTOFF: '0',
};

function vec(text: string): string {
  return `[${embedText(text).join(',')}]`;
}

async function seedChunk(db: PGlite, mode: DeploymentMode, tenantKey: string, userId: string | null, content: string): Promise<string> {
  const docId = crypto.randomUUID();
  const chunkId = crypto.randomUUID();
  if (mode === 'multi-tenant') {
    await db.query(
      `INSERT INTO documents (id, filename, content, metadata, user_id, lineage_id, source_key, status, is_current, doc_type, language)
       VALUES ($1, $2, $3, '{}'::jsonb, $4, $1, $5, 'ready', true, 'general', 'en')`,
      [docId, `doc-${docId}.md`, content, userId, `legacy:${docId}`],
    );
  } else {
    await db.query(
      `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, doc_type, language)
       VALUES ($1, $2, $3, '{}'::jsonb, $1, $4, 'ready', true, 'general', 'en')`,
      [docId, `doc-${docId}.md`, content, `legacy:${docId}`],
    );
  }
  await db.query(
    `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language)
     VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', 'en')`,
    [chunkId, docId, content, vec(content), tenantKey],
  );
  return chunkId;
}

for (const mode of ['multi-tenant', 'single-tenant'] as DeploymentMode[]) {
  const multi = mode === 'multi-tenant';
  const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  // Single-tenant: the deployment is one tenant (a chunk's tenant_key is always its document's generated s:default), so tenant B is a
  // scope under another tenant's key, which the SQL tenant guard refuses before any search.
  const tenantB = `u:${USER_B}`;

  describe(`translated refusal floor stays inside the caller's tenant (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let backend: RetrievalBackend;
    let scopeA: TenantScope;
    let scopeB: TenantScope | null = null;
    let chunkA: string;
    let chunkB: string | null = null;
    let foreignScope: TenantScope;
    let searchModule: typeof import('../../src/lib/rag/v2/stages/search.ts');
    let rankModule: typeof import('../../src/lib/rag/v2/stages/rank.ts');
    let contextModule: typeof import('../../src/lib/rag/v2/stages/context.ts');
    let configModule: typeof import('../../src/lib/rag/config.ts');
    let paramsModule: typeof import('../../src/lib/rag/v2/retrieval-params.ts');
    let traceModule: typeof import('../../src/lib/rag/trace/collector.ts');
    let planModule: typeof import('../../src/lib/rag/query/plan.ts');
    let registry: typeof import('../../src/lib/rag/backend/registry.ts');
    const savedEnv = { ...process.env };

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      edge = await startFakeEdge({ db });
      const env = fixtureProcessEnv(edge.url);
      Object.assign(process.env, env, ENV);
      const client = createClient(edge.url, env.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } });
      const { createPgvectorBackend } = await import('../../src/lib/rag/backend/pgvector.ts');
      const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
      configModule = await import('../../src/lib/rag/config.ts');
      searchModule = await import('../../src/lib/rag/v2/stages/search.ts');
      rankModule = await import('../../src/lib/rag/v2/stages/rank.ts');
      contextModule = await import('../../src/lib/rag/v2/stages/context.ts');
      paramsModule = await import('../../src/lib/rag/v2/retrieval-params.ts');
      traceModule = await import('../../src/lib/rag/trace/collector.ts');
      planModule = await import('../../src/lib/rag/query/plan.ts');
      registry = await import('../../src/lib/rag/backend/registry.ts');
      const { resetV2StartupForTests, verifyV2Startup } = await import('../../src/lib/rag/v2/startup.ts');
      configModule.resetRagConfigForTests();
      const config = configModule.loadRagConfig(ENV);
      backend = createPgvectorBackend({ adminClient: () => client, getConfig: () => config, pgvectorVersion: () => null });
      registry.setRetrievalBackendForTests(backend);
      resetV2StartupForTests();
      await verifyV2Startup();
      scopeA = multi ? scopeModule.mintScope('personal', FIXTURE_USER_ID, null) : scopeModule.mintScope('single', null, null);
      foreignScope = scopeModule.mintScope('personal', USER_B, null);
      chunkA = await seedChunk(db, mode, tenantA, multi ? FIXTURE_USER_ID : null, A_TEXT);
      if (multi) {
        await db.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'tenant-b@example.invalid') ON CONFLICT (id) DO NOTHING`, [USER_B]).catch(() => undefined);
        scopeB = foreignScope;
        chunkB = await seedChunk(db, mode, tenantB, USER_B, B_TEXT);
      }
    });

    after(async () => {
      registry?.resetRetrievalBackendForTests();
      await edge?.close();
      await db?.close();
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
    });

    function plan(): QueryPlan {
      return planModule.buildQueryPlan({
        original: ORIGINAL,
        gate: { rewrite: true, transforms: ['translate'], reasons: ['language'], lang: 'en', protectedTokens: [] } as never,
        framework: 'llamaindex',
        translated: [{ text: TRANSLATED, language: 'it' }],
      });
    }

    async function retrieve(scope: TenantScope) {
      configModule.resetRagConfigForTests();
      const config = configModule.loadRagConfig(ENV);
      assert.equal(config.v2.refusalFloorTranslated, true, 'the switch is effective');
      const queryPlan = plan();
      const variants: QueryVariant[] = planModule.planToVariants(queryPlan);
      const signal = new AbortController().signal;
      const collector = traceModule.createTraceCollector({ profile: 'chat', tenantKey: tenantA });
      const input = { scope, query: ORIGINAL, profile: 'chat' as const, signal };
      const embedding = { vector: embedText(ORIGINAL), profile: null };
      const search = await searchModule.runSearchStages({
        input,
        scope,
        config,
        profile: 'chat',
        params: paramsModule.effectiveRetrievalParams('chat', config, null),
        embedding,
        variantEmbeddings: variants.map((variant) => ({ vector: embedText(variant.denseText ?? variant.text), profile: null })),
        variants,
        signal,
        collector,
        trackStandalone: true,
        trackTranslated: true,
      });
      const rank = await rankModule.runRankStages({
        input,
        config,
        profile: 'chat',
        embedding,
        queryLanguage: 'en',
        fusedHits: search.fusedHits,
        referenced: null,
        signal,
        collector,
        variants,
        queryPlan,
      });
      return { search, rank, collector };
    }

    test("tenant A refuses below the floor and its candidates hold no chunk of tenant B; each candidate carries the floor value", async () => {
      const logs: string[] = [];
      const original = { log: console.log, warn: console.warn, error: console.error };
      for (const level of ['log', 'warn', 'error'] as const) {
        console[level] = (...args: unknown[]) => {
          logs.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
        };
      }
      let run: Awaited<ReturnType<typeof retrieve>>;
      try {
        run = await retrieve(scopeA);
      } finally {
        Object.assign(console, original);
      }
      const { search, rank, collector } = run;
      const ids = search.fusedHits.map((row) => row.hit.chunkId);
      assert.ok(ids.includes(chunkA), "tenant A's own chunk is a candidate");
      if (chunkB) assert.ok(!ids.includes(chunkB), "no chunk of tenant B reaches tenant A's candidates");
      const owners = await db.query<{ tenant_key: string }>('SELECT DISTINCT tenant_key FROM document_chunks WHERE id = ANY($1::uuid[])', [ids]);
      assert.deepEqual(owners.rows.map((row) => row.tenant_key), [tenantA], "every candidate is tenant A's");
      assert.equal(rank.decision.decision, 'refuse');
      assert.equal(rank.decision.reason, 'below_similarity_floor');
      assert.ok((rank.decision.topScore ?? 0) < 0.65, `top score ${rank.decision.topScore} stays below the floor`);
      assert.ok(rank.preRefusalHits.length > 0);
      for (const row of rank.preRefusalHits as Array<FusedHit & { floorSimilarity?: number }>) {
        assert.equal(typeof row.floorSimilarity, 'number', 'each pre-refusal candidate carries the floor value');
        const candidate = contextModule.fusedToCandidate(row) as { floorSimilarity?: number };
        assert.equal(candidate.floorSimilarity, row.floorSimilarity);
      }
      const refusal = collector.stages().find((stage) => stage.name === 'refusal');
      assert.equal(typeof refusal?.counts?.floor_translated_candidates, 'number');
      const recorded = JSON.stringify({ stages: collector.stages(), logs });
      for (const text of [ORIGINAL, TRANSLATED, A_TEXT, B_TEXT]) assert.ok(!recorded.includes(text), 'no query or chunk text in a stage record or log line');
    });

    test('the backend never returns tenant B rows to tenant A, and (multi-tenant) tenant B answers on its own translated match', async () => {
      if (!multi) {
        await assert.rejects(
          backend.search({
            scope: foreignScope,
            embeddingProfileId: PROFILE,
            denseVector: embedText(TRANSLATED),
            lexicalTokens: [],
            lexicalLanguages: null,
            filters: { currentOnly: true },
            denseLimit: 50,
            lexicalLimit: 0,
            access: (await import('../../src/lib/rag/tenant/access.ts')).scopeAccessFilter(foreignScope),
            signal: new AbortController().signal,
          }),
          'a scope under another tenant key is refused in single-tenant mode',
        );
        const keys = await db.query<{ tenant_key: string }>('SELECT DISTINCT tenant_key FROM document_chunks');
        assert.deepEqual(keys.rows.map((row) => row.tenant_key), ['s:default'], 'single-tenant holds one tenant only');
        return;
      }
      const legs = await backend.search({
        scope: scopeA,
        embeddingProfileId: PROFILE,
        denseVector: embedText(TRANSLATED),
        lexicalTokens: [],
        lexicalLanguages: null,
        filters: { currentOnly: true },
        denseLimit: 50,
        lexicalLimit: 0,
        access: (await import('../../src/lib/rag/tenant/access.ts')).scopeAccessFilter(scopeA),
        signal: new AbortController().signal,
      });
      assert.ok(legs.dense.every((hit) => hit.chunkId !== chunkB), "the translated vector never reaches tenant B's chunk from tenant A");
      const stored = await db.query<{ tenant_key: string }>('SELECT tenant_key FROM document_chunks WHERE id = $1', [chunkB]);
      assert.equal(stored.rows[0]?.tenant_key, tenantB, "tenant B's chunk exists under its own key");
      if (!scopeB) return;
      const own = await retrieve(scopeB);
      assert.ok(own.search.fusedHits.some((row) => row.hit.chunkId === chunkB), "control: tenant B's request finds its chunk");
      assert.equal(own.rank.decision.decision, 'answer', 'control: the translated match clears the floor inside tenant B');
      assert.ok(own.search.fusedHits.every((row) => row.hit.chunkId !== chunkA), "control: tenant B never sees tenant A's chunk");
    });
  });
}
