import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge, type FakeEdgeCall } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, prepareFixtureHalfvec, runFixtureRelex } from '../../eval/harness/pglite-supabase.mts';
import { runHalfvecCli, tenantHash } from '../../src/lib/rag/halfvec/cli';
import { MODES, openDb, rpcClient, seedFloat4, tenantsOf } from '../helpers/halfvec-convert-fixture.mts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';
import type { RetrievalResult } from '../../src/lib/rag/types.ts';

// Phase 12 plan 12-10 (VEC-07, D-16, D-19, rule G12-X-5): the rollback levers. (1) `disable` of a ready tenant makes the next request,
// with readiness still cached as ready, fall back to float4: the SQL refuses halfvec_not_ready, the backend retries once without the
// argument, the search stage records dense_storage_unavailable and the result is the float4 result; no redeploy (same process, same
// environment). (2) The switch at float4 sends today's arguments. (3) `removal-report` refuses (exit 3) while one tenant with float4
// vectors is not ready or the copy index is invalid, and prints the step-1 statements only when neither holds. Neutral synthetic text only.

const HOST = 'db.fixture.invalid';
const TENANT = `u:${FIXTURE_USER_ID}`;
const QUESTION = 'Where is the velmora lantern stored?';
const CHUNKS = [
  'The velmora lantern is stored in the north vault.',
  'Synthetic quillon gauge notes: the zentrava panel and the archive shelf layout.',
  'Unrelated synthetic note about a marbel archive shelf layout.',
  'The velmora lantern case is checked in the north vault every week.',
];
const docIdOf = (index: number): string => `00000000-0000-4000-8000-0000001210d${index}`;
const chunkIdOf = (index: number): string => `00000000-0000-4000-8000-0000001210c${index}`;

const BASE_ENV: Record<string, string> = {
  RAG_EMBEDDING_PROFILES: 'off',
  RAG_QUERY_LAYER: 'false',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_SEMANTIC_CACHE: 'off',
  RAG_SUPPORTED_LANGUAGES: 'en',
  RAG_PRIMARY_LANGUAGE: 'en',
};
type Pipeline = 'legacy' | 'v2';
const PIPELINES: Pipeline[] = ['legacy', 'v2'];
const PIPELINE_ENV: Record<Pipeline, Record<string, string | undefined>> = {
  legacy: { RAG_PIPELINE: undefined },
  v2: { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' },
};
const SEARCH_RPCS: Record<Pipeline, string> = { legacy: 'match_documents_by_workspace', v2: 'hybrid_search_chunks' };

describe('rollback lever: disable falls back at the next request; float4 sends today\'s arguments (multi-tenant, both pipelines)', () => {
  let db: PGlite;
  let edge: FakeEdge;
  let scope: TenantScope;
  let rag: typeof import('../../src/lib/rag/index.ts');
  let configModule: typeof import('../../src/lib/rag/config.ts');
  let readinessModule: typeof import('../../src/lib/rag/halfvec/readiness.ts');
  let languageModule: typeof import('../../src/lib/rag/lang/settings.ts');
  const savedEnv = { ...process.env };

  before(async () => {
    ({ db } = await createEmptyFixtureDatabase({ deploymentMode: 'multi-tenant' }));
    edge = await startFakeEdge({ db, recordRpcArgs: true });
    Object.assign(process.env, fixtureProcessEnv(edge.url), BASE_ENV, { NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: 'multi-tenant', MYRAG_DEPLOYMENT_MODE: 'multi-tenant' });
    delete process.env.RAG_PIPELINE;
    delete process.env.RAG_DENSE_STORAGE;
    rag = await import('../../src/lib/rag/index.ts');
    configModule = await import('../../src/lib/rag/config.ts');
    readinessModule = await import('../../src/lib/rag/halfvec/readiness.ts');
    languageModule = await import('../../src/lib/rag/lang/settings.ts');
    const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
    scope = scopeModule.mintScope('personal', FIXTURE_USER_ID, null);
    for (const [index, content] of CHUNKS.entries()) {
      const docId = docIdOf(index);
      await db.query(
        `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, doc_type, language, user_id)
         VALUES ($1, $2, $3, '{}'::jsonb, $1, $4, 'ready', true, 'general', 'en', $5)`,
        [docId, `doc-${docId}.md`, content, `legacy:${docId}`, FIXTURE_USER_ID],
      );
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language)
         VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', 'en')`,
        [chunkIdOf(index), docId, content, `[${embedText(content).join(',')}]`, TENANT],
      );
    }
    await runFixtureRelex(db);
    readinessModule.resetHalfvecReadyForTests();
  });

  after(async () => {
    readinessModule?.resetHalfvecReadyForTests();
    await edge?.close();
    await db?.close();
    for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
  });

  /** One request in the same process and environment; readiness is never reset here (the cache is what the lever must survive). */
  async function retrieve(pipeline: Pipeline, storage: 'unset' | 'float4' | 'halfvec') {
    for (const [name, value] of Object.entries(PIPELINE_ENV[pipeline])) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    if (storage === 'unset') delete process.env.RAG_DENSE_STORAGE;
    else process.env.RAG_DENSE_STORAGE = storage;
    configModule.resetRagConfigForTests();
    languageModule.resetLanguageSettingsForTests();
    const start = edge.calls.length;
    const result: RetrievalResult = await rag.runRetrieval({
      scope,
      query: QUESTION,
      profile: 'chat',
      options: { ragMode: 'balanced', maxResults: 25, fallbackToLowerThreshold: true, webSearchEnabled: false },
      signal: new AbortController().signal,
    });
    const calls = edge.calls.slice(start);
    return {
      result,
      searchCalls: calls.filter((call) => call.path.endsWith(`/rpc/${SEARCH_RPCS[pipeline]}`)),
      statusCalls: calls.filter((call) => call.path.endsWith('/rpc/rag_halfvec_status')),
    };
  }

  const searchStage = (result: RetrievalResult) => result.stages.find((entry) => entry.name === 'search');
  const codes = (result: RetrievalResult): string[] => (searchStage(result)?.detail ?? '').split(';');
  const view = (result: RetrievalResult) => ({
    status: result.status,
    reason: result.reason ?? null,
    refusal: result.refusal ?? null,
    candidates: result.candidates.map((entry) => [entry.chunk_id, entry.similarity]),
  });
  const argsOf = (calls: FakeEdgeCall[]): Array<Record<string, unknown>> => calls.map((call) => (call.args ?? {}) as Record<string, unknown>);
  const withoutStorage = (args: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(Object.entries(args).filter(([key]) => key !== 'p_dense_storage'));

  const baselines = new Map<Pipeline, { view: ReturnType<typeof view>; args: Array<Record<string, unknown>>; status: string | undefined }>();

  test('the switch unset and at float4: today\'s arguments, no readiness read, no code, the same result (tenant absent)', async () => {
    for (const pipeline of PIPELINES) {
      const unset = await retrieve(pipeline, 'unset');
      const float4 = await retrieve(pipeline, 'float4');
      for (const [label, run] of [
        ['unset', unset],
        ['float4', float4],
      ] as const) {
        assert.ok(run.searchCalls.length > 0, `${pipeline} ${label}: the search RPC ran`);
        assert.deepEqual(run.statusCalls, [], `${pipeline} ${label}: no readiness read`);
        assert.ok(argsOf(run.searchCalls).every((args) => !('p_dense_storage' in args)), `${pipeline} ${label}: p_dense_storage sent`);
        assert.ok(!codes(run.result).some((code) => code.startsWith('dense_storage_')), `${pipeline} ${label}: ${searchStage(run.result)?.detail}`);
      }
      assert.deepEqual(argsOf(float4.searchCalls), argsOf(unset.searchCalls), `${pipeline}: float4 sends exactly today's arguments`);
      assert.deepEqual(view(float4.result), view(unset.result), `${pipeline}: float4 result equals the default`);
      assert.ok(unset.result.candidates.length > 0, `${pipeline}: the question is answered`);
      baselines.set(pipeline, { view: view(unset.result), args: argsOf(unset.searchCalls), status: searchStage(unset.result)?.status });
    }
  });

  test('the switch at float4 with the tenant ready still sends today\'s arguments and reads no readiness', async () => {
    await prepareFixtureHalfvec(db, [TENANT], 'ready');
    readinessModule.resetHalfvecReadyForTests();
    for (const pipeline of PIPELINES) {
      const run = await retrieve(pipeline, 'float4');
      assert.deepEqual(run.statusCalls, [], pipeline);
      assert.deepEqual(argsOf(run.searchCalls), baselines.get(pipeline)!.args, `${pipeline}: today's arguments`);
      assert.deepEqual(view(run.result), baselines.get(pipeline)!.view, pipeline);
    }
  });

  for (const pipeline of PIPELINES) {
    test(`${pipeline}: disable of a ready tenant, with readiness cached as ready, falls back to float4 at the next request (refusal, one retry)`, async () => {
      await prepareFixtureHalfvec(db, [TENANT], 'ready');
      readinessModule.resetHalfvecReadyForTests();
      const baseline = baselines.get(pipeline)!;

      const served = await retrieve(pipeline, 'halfvec');
      assert.ok(codes(served.result).includes('dense_storage_halfvec'), `served from the copy: ${searchStage(served.result)?.detail}`);
      assert.equal(served.statusCalls.length, 1, 'readiness read once and cached as ready');
      assert.ok(argsOf(served.searchCalls).every((args) => args.p_dense_storage === 'halfvec'));

      const lines: string[] = [];
      const disabled = await runHalfvecCli(['disable', '--tenant', TENANT, '--apply', '--database-host', HOST], { out: (l) => lines.push(l), err: (l) => lines.push(l) }, {
        db: rpcClient(db),
        databaseHost: HOST,
      });
      assert.equal(disabled, 0, lines.join('\n'));
      assert.equal((await db.query<{ status: string }>('SELECT status FROM public.rag_halfvec_state WHERE tenant_key = $1', [TENANT])).rows[0]?.status, 'disabled');

      // Same process, same environment, readiness still cached as ready: the first call carries halfvec and is refused in SQL; the search
      // runs once more without the argument.
      const next = await retrieve(pipeline, 'halfvec');
      assert.deepEqual(next.statusCalls, [], 'the cached readiness was used (no status read before the refusal)');
      const args = argsOf(next.searchCalls);
      const halfvecCalls = args.filter((a) => a.p_dense_storage === 'halfvec');
      const float4Calls = args.filter((a) => !('p_dense_storage' in a));
      assert.ok(halfvecCalls.length >= 1, 'the cached ready tenant sent halfvec first');
      assert.equal(args.findIndex((a) => !('p_dense_storage' in a)), halfvecCalls.length, 'every retry follows the refused calls');
      assert.deepEqual(float4Calls, baseline.args, 'the retry sends today\'s arguments, once');
      assert.deepEqual(halfvecCalls.map(withoutStorage), baseline.args.slice(0, halfvecCalls.length), 'the refused call differed only by p_dense_storage');
      assert.ok(codes(next.result).includes('dense_storage_unavailable'), `detail: ${searchStage(next.result)?.detail}`);
      assert.ok(!codes(next.result).includes('dense_storage_halfvec'));
      assert.notEqual(searchStage(next.result)?.status, 'degraded');
      assert.equal(searchStage(next.result)?.status, baseline.status);
      assert.deepEqual(view(next.result), baseline.view, 'the float4 result');

      // The refusal dropped the cached answer: the request after reads the status again and sends no argument at all.
      const after = await retrieve(pipeline, 'halfvec');
      assert.equal(after.statusCalls.length, 1, 'the readiness was read again');
      assert.ok(argsOf(after.searchCalls).every((a) => !('p_dense_storage' in a)), 'no halfvec argument for a disabled tenant');
      assert.deepEqual(argsOf(after.searchCalls), baseline.args);
      assert.ok(codes(after.result).includes('dense_storage_unavailable'));
      assert.deepEqual(view(after.result), baseline.view);
    });
  }
});

for (const mode of MODES) {
  const { a: A, b: B } = tenantsOf(mode);

  describe(`rollback lever: removal-report refuses step 1 while a tenant is not ready or the copy index is invalid (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = await openDb(mode);
      await seedFloat4(db, A, 'rollback-a', 12);
      if (B) await seedFloat4(db, B, 'rollback-b', 7);
    });

    after(async () => {
      await db?.close();
    });

    async function report(): Promise<{ code: number; text: string }> {
      const lines: string[] = [];
      const code = await runHalfvecCli(['removal-report'], { out: (l) => lines.push(l), err: (l) => lines.push(l) }, { db: rpcClient(db), databaseHost: HOST });
      return { code, text: lines.join('\n') };
    }

    function assertRefused(result: { code: number; text: string }, blocker: RegExp, label: string): void {
      assert.equal(result.code, 3, `${label}: ${result.text}`);
      assert.match(result.text, /blockers \(no statement is printed while one remains\)/, label);
      assert.match(result.text, blocker, label);
      assert.doesNotMatch(result.text, /DROP INDEX/, `${label}: a statement was printed`);
      assert.doesNotMatch(result.text, /CREATE INDEX CONCURRENTLY/, `${label}: the way back was printed`);
    }

    async function setIndexValid(valid: boolean): Promise<void> {
      await db.query("UPDATE pg_index SET indisvalid = $1 WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass", [valid]);
    }

    test(`no tenant enabled: refused, each tenant with float4 vectors named as not ready [${mode}]`, async () => {
      const result = await report();
      assertRefused(result, new RegExp(`${tenantHash(A.key)} is absent, not ready`), 'none enabled');
      if (B) assert.match(result.text, new RegExp(`${tenantHash(B.key)} is absent, not ready`));
    });

    test(`one tenant converting (or, with two tenants, one ready and one not): refused [${mode}]`, async () => {
      await prepareFixtureHalfvec(db, [A.key], 'not_ready');
      assertRefused(await report(), new RegExp(`${tenantHash(A.key)} is converting, not ready`), 'converting');
      await prepareFixtureHalfvec(db, [A.key], 'ready');
      if (B) {
        assertRefused(await report(), new RegExp(`${tenantHash(B.key)} is absent, not ready`), 'A ready, B absent');
        await prepareFixtureHalfvec(db, [B.key], 'not_ready');
        assertRefused(await report(), new RegExp(`${tenantHash(B.key)} is converting, not ready`), 'A ready, B converting');
        await prepareFixtureHalfvec(db, [B.key], 'ready');
      }
    });

    test(`every tenant ready but the copy index invalid: refused [${mode}]`, async () => {
      await setIndexValid(false);
      try {
        assertRefused(await report(), /the copy index is not valid/, 'index invalid');
      } finally {
        await setIndexValid(true);
      }
    });

    test(`every tenant ready and the copy index valid: step 1, the way back and the deferred step-2 readers are printed (exit 0) [${mode}]`, async () => {
      const result = await report();
      assert.equal(result.code, 0, result.text);
      assert.match(result.text, /^ {2}DROP INDEX CONCURRENTLY public\.idx_document_chunks_embedding;$/m);
      assert.match(result.text, /^ {2}CREATE INDEX CONCURRENTLY idx_document_chunks_embedding ON public\.document_chunks USING hnsw/m);
      assert.match(result.text, /Owner confirms first: RAG_DENSE_STORAGE=halfvec on every deployment that reads this database/);
      assert.match(result.text, new RegExp(`tenants with float4 vectors: ${B ? 2 : 1}, ready: ${B ? 2 : 1}`));
    });

    test(`disable of one tenant (the rollback lever) blocks step 1 again [${mode}]`, async () => {
      const lines: string[] = [];
      const code = await runHalfvecCli(['disable', '--tenant', A.key, '--apply', '--database-host', HOST], { out: (l) => lines.push(l), err: (l) => lines.push(l) }, {
        db: rpcClient(db),
        databaseHost: HOST,
      });
      assert.equal(code, 0, lines.join('\n'));
      assertRefused(await report(), new RegExp(`${tenantHash(A.key)} is disabled, not ready`), 'disabled');
    });
  });
}
