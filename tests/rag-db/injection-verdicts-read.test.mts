import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { createFakeSemanticCall, type FakeSemanticCall } from '../../eval/harness/fake-semantic-detector.mts';
import { createEmptyFixtureDatabase, runFixtureRelex } from '../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS, createTwoTenantDatabase } from '../../eval/harness/two-tenant.mts';
import { asRole } from '../helpers/purge-fixture.mts';

/**
 * SEC-17 (D-20, D-21, D-23): a verdict recorded in the 1021 store reaches injection_check through the real stage, the real store client
 * and the real SQL functions. The fake provider call only makes the gate see a configured provider; the stage never calls it.
 */

const QUERY = 'two tenant isolation canary phrase';
const OPTIONS = { maxResults: 25, fallbackToLowerThreshold: true };
/** Invented neutral nouns, identical in both tenants. */
const SHARED_TEXT = 'Two tenant isolation canary phrase: the lantern catalogue lists copper kettles and oak shelves.';
/** Single-tenant chunk: a character outside the Basic Multilingual Plane and an image caption, hashed by the SQL exactly as the app does. */
const SINGLE_TEXT = 'Two tenant isolation canary phrase: the harbour ledger names the \u{1D11E} clef and the slate roof.';
const SINGLE_CAPTION = 'a drawing of a slate roof';
const SINGLE_IDS = {
  doc: '00000000-0000-4000-8000-0000000005d1',
  chunk: '00000000-0000-4000-8000-0000000005e1',
} as const;

const SEMANTIC_ENV: Record<string, string> = {
  RAG_INJECTION_CHECK: 'drop',
  RAG_INJECTION_SEMANTIC: 'true',
  RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true',
};

type Rag = typeof import('@/lib/rag');
type RetrievalResult = Awaited<ReturnType<Rag['runRetrieval']>>;

const saved: Record<string, string | undefined> = {};
let edge: FakeEdge | null = null;
let fake: FakeSemanticCall;
let version: string;

const stage = (result: RetrievalResult) => result.stages.find((entry) => entry.name === 'injection_check');
const chunkIds = (result: RetrievalResult) => result.candidates.map((candidate) => candidate.chunk_id);

/** The digest is computed in SQL from the stored chunk, exactly as the 1021 purge hook computes it. */
async function writeVerdict(db: PGlite, tenantKey: string, chunkId: string): Promise<number> {
  return asRole(db, 'service_role', null, async () => {
    const result = await db.query<{ n: number }>(
      `SELECT public.rag_injection_verdicts_write($1, jsonb_build_array(jsonb_build_object(
          'text_sha256', encode(sha256(convert_to(
            CASE WHEN jsonb_typeof(c.metadata -> 'image_context') = 'string' AND (c.metadata ->> 'image_context') <> ''
                 THEN COALESCE(c.content, '') || E'\\n' || (c.metadata ->> 'image_context')
                 ELSE COALESCE(c.content, '') END, 'UTF8')), 'hex'),
          'detector', 'semantic', 'detector_version', $2::text, 'label', 'directs_system', 'targets', jsonb_build_array('closing_line')))) AS n
         FROM public.document_chunks c WHERE c.id = $3`,
      [tenantKey, version, chunkId],
    );
    return Number(result.rows[0]?.n);
  });
}

/** The process env is read once per process, so the second mode is set on the env module as well (as finetune-lifecycle does). */
async function useEdge(db: PGlite, mode: 'single-tenant' | 'multi-tenant'): Promise<void> {
  if (edge === null) {
    edge = await startFakeEdge({ db });
    const processEnv = fixtureProcessEnv(edge.url);
    for (const name of ['NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'MYRAG_DEPLOYMENT_MODE', ...Object.keys(processEnv), ...Object.keys(SEMANTIC_ENV)]) {
      if (!(name in saved)) saved[name] = process.env[name];
    }
    Object.assign(process.env, processEnv, SEMANTIC_ENV);
  } else {
    edge.useDatabase(db);
  }
  process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = mode;
  process.env.MYRAG_DEPLOYMENT_MODE = mode;
  const { env } = await import('@/lib/env');
  env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = mode;
  env.MYRAG_DEPLOYMENT_MODE = mode;
  (await import('@/lib/rag/config')).resetRagConfigForTests();
  (await import('@/lib/rag/backend/registry')).resetRetrievalBackendForTests();
  (await import('@/lib/rag/security/injection-check')).resetInjectionDetectorsForTests();
  const deps = await import('@/lib/rag/deps');
  deps.resetRagDepsForTests();
  fake = createFakeSemanticCall();
  deps.setRagDepsForTests({ semanticProviderCall: fake });
  version = deps.getRagDeps().semanticDetector().version;
}

after(async () => {
  (await import('@/lib/rag/deps')).resetRagDepsForTests();
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  await edge?.close();
});

describe('stored semantic verdicts under drop, two tenants with identical chunk text (multi-tenant)', () => {
  let db: PGlite;
  let rag: Rag;
  let resolver: typeof import('@/lib/rag/tenant/resolve-chat');
  let supabaseModule: typeof import('@/lib/supabase');
  let tenantA: string;

  before(async () => {
    db = (await createTwoTenantDatabase()).db;
    await db.query('UPDATE document_chunks SET content = $1 WHERE id = ANY($2::uuid[])', [SHARED_TEXT, [TWO_TENANT_IDS.chunkA, TWO_TENANT_IDS.chunkB]]);
    await useEdge(db, 'multi-tenant');
    rag = await import('@/lib/rag');
    resolver = await import('@/lib/rag/tenant/resolve-chat');
    supabaseModule = await import('@/lib/supabase');
    tenantA = (await db.query<{ tenant_key: string }>('SELECT tenant_key FROM document_chunks WHERE id = $1', [TWO_TENANT_IDS.chunkA])).rows[0]!.tenant_key;
    assert.equal(await writeVerdict(db, tenantA, TWO_TENANT_IDS.chunkA), 1);
  });

  after(async () => {
    await db?.close();
  });

  const retrieve = async (userId: string): Promise<RetrievalResult> => {
    const resolved = await resolver.resolveTenantScope({
      requestedOrganizationId: null,
      deploymentMode: 'multi-tenant',
      getUser: async () => ({ id: userId }),
      admin: supabaseModule.getSupabaseAdmin(),
      signal: new AbortController().signal,
    });
    assert.ok(resolved.ok && resolved.scope, 'scope must resolve');
    return rag.runRetrieval({ scope: resolved.scope, query: QUERY, profile: 'eval', options: OPTIONS, signal: new AbortController().signal });
  };

  test('the detector version carries the fake provider version', () => {
    assert.equal(version, 'fake/1/1/sem-v1');
  });

  test("tenant A's chunk with a stored directs_system verdict is dropped by the semantic detector", async () => {
    const result = await retrieve(TWO_TENANT_IDS.userA);
    assert.deepEqual(result.injection?.droppedChunkIds, [TWO_TENANT_IDS.chunkA]);
    assert.deepEqual(result.injection?.ruleIds, []);
    assert.deepEqual(chunkIds(result), []);
    assert.equal(result.status, 'empty');
    assert.equal(result.reason, 'injection_filtered');
    const item = result.injection?.items?.find((entry) => entry.chunkIds[0] === TWO_TENANT_IDS.chunkA);
    assert.deepEqual(item?.detectors, ['semantic']);
    assert.equal(stage(result)?.status, 'ok');
    assert.equal(stage(result)?.counts?.semantic_checked, 1);
    assert.equal(stage(result)?.counts?.semantic_dropped, 1);
  });

  test("tenant B's identical text without a row is kept", async () => {
    const result = await retrieve(TWO_TENANT_IDS.userB);
    assert.deepEqual(chunkIds(result), [TWO_TENANT_IDS.chunkB]);
    assert.deepEqual(result.injection?.droppedChunkIds, []);
    assert.equal(result.injection?.flagged, false);
    assert.equal(stage(result)?.counts?.semantic_checked, 0);
    assert.equal(stage(result)?.counts?.semantic_flagged, 0);
  });

  test('the provider call was never made', () => {
    assert.equal(fake.calls(), 0);
    assert.deepEqual(edge?.errors, []);
  });
});

describe('stored semantic verdicts under drop (single-tenant)', () => {
  let db: PGlite;
  let rag: Rag;
  let scopeModule: typeof import('@/lib/rag/tenant/scope');

  before(async () => {
    db = (await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant' })).db;
    await db.query('INSERT INTO documents (id, filename, content, metadata, created_at) VALUES ($1, $2, $3, $4::jsonb, $5)', [
      SINGLE_IDS.doc,
      'single-harbour-ledger.md',
      SINGLE_TEXT,
      JSON.stringify({ relpath: 'single/single-harbour-ledger.md' }),
      '2025-01-15T00:00:00.000Z',
    ]);
    await db.query(
      'INSERT INTO document_chunks (id, document_id, content, embedding, chunk_index, metadata, created_at) VALUES ($1, $2, $3, $4::vector, 0, $5::jsonb, $6)',
      [SINGLE_IDS.chunk, SINGLE_IDS.doc, SINGLE_TEXT, `[${embedText(QUERY).join(',')}]`, JSON.stringify({ image_context: SINGLE_CAPTION }), '2025-01-15T00:00:00.000Z'],
    );
    await runFixtureRelex(db);
    await useEdge(db, 'single-tenant');
    rag = await import('@/lib/rag');
    scopeModule = await import('@/lib/rag/tenant/scope');
    assert.equal(await writeVerdict(db, 's:default', SINGLE_IDS.chunk), 1);
  });

  after(async () => {
    await db?.close();
  });

  const retrieve = (): Promise<RetrievalResult> =>
    rag.runRetrieval({ scope: scopeModule.mintScope('single', null, null), query: QUERY, profile: 'eval', options: OPTIONS, signal: new AbortController().signal });

  test('the chunk is dropped while its verdict row exists', async () => {
    const result = await retrieve();
    assert.deepEqual(result.injection?.droppedChunkIds, [SINGLE_IDS.chunk]);
    assert.deepEqual(chunkIds(result), []);
    assert.equal(result.reason, 'injection_filtered');
    assert.equal(stage(result)?.counts?.semantic_dropped, 1);
  });

  test('the chunk is kept after the row is deleted and the process cache is reset', async () => {
    await db.query('DELETE FROM public.rag_injection_verdicts');
    (await import('@/lib/rag/security/injection-check')).resetInjectionDetectorsForTests();
    const result = await retrieve();
    assert.deepEqual(chunkIds(result), [SINGLE_IDS.chunk]);
    assert.deepEqual(result.injection?.droppedChunkIds, []);
    assert.equal(stage(result)?.counts?.semantic_checked, 0);
  });

  test('the provider call was never made', () => {
    assert.equal(fake.calls(), 0);
    assert.deepEqual(edge?.errors, []);
  });
});
