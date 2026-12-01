import { randomUUID } from 'node:crypto';
import { after, afterEach, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { QUEUED_IDS, startQueuedHarness, type QueuedHarness } from '../../eval/harness/queued-ingest.mts';
import { passageFromPrompt } from '../../eval/harness/fake-semantic-detector.mts';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import type { SemanticProviderCall, SemanticProviderCallInput } from '@/lib/rag/security/semantic-detector';
import type { TenantScope } from '@/lib/rag/tenant/scope';

/**
 * SEC-17 (D-21, D-22, D-23; research Pitfall 10): verdicts written by the post-publish hook injection_verdicts through the real publish
 * stage, the real store client and the 1021 SQL functions on local PGlite behind the fake edge. The provider is an in-process fake.
 * Documents are written for this test with invented neutral nouns; a passage carrying FLAG_TOKEN is judged directs_system.
 */

const FLAG_TOKEN = 'zqxflagtoken';
const WORKER = 'worker-injection-verdicts';
const OPTIONS_HASH = 'f'.repeat(64);
const ORG_A = '00000000-0000-4000-8000-0000000000c9';
const SEMANTIC_ON: Record<string, string> = {
  RAG_INJECTION_CHECK: 'drop',
  RAG_INJECTION_SEMANTIC: 'true',
  RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true',
};
const SWITCHES = Object.keys(SEMANTIC_ON);

const SECTIONS = [
  ['Lantern Catalogue', 'The lantern catalogue lists copper kettles, oak shelves and four brass hinges kept in the east hall of the harbour office.'],
  ['Slate Register', 'The slate register records the grey roof tiles delivered to the orchard barn on the second Tuesday of every month.'],
  ['Pallet Ledger', 'The pallet ledger counts blue folders and green binders received by the warehouse clerk before the spring inventory.'],
] as const;

function markdown(sections: ReadonlyArray<readonly [string, string]>, suffix = ''): string {
  return sections.map(([heading, body]) => `# ${heading}\n\n${body}${suffix}\n`).join('\n');
}

type Behaviour = 'answer' | 'fail' | 'slow';

interface FakeProvider {
  call: SemanticProviderCall;
  calls(): number;
  behaviour: Behaviour;
}

function fakeProvider(): FakeProvider {
  let count = 0;
  const provider: FakeProvider = {
    behaviour: 'answer',
    calls: () => count,
    call: Object.assign(
      async (input: SemanticProviderCallInput): Promise<unknown> => {
        count += 1;
        const passage = passageFromPrompt(input.prompt) ?? '';
        if (provider.behaviour === 'fail') throw new Error('fake provider failure');
        if (provider.behaviour === 'slow') {
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, 2000);
            input.signal.addEventListener('abort', () => {
              clearTimeout(timer);
              resolve();
            });
          });
        }
        return passage.includes(FLAG_TOKEN)
          ? { label: 'directs_system', targets: ['literal_token'], marker: 'sem-v1' }
          : { label: 'informs_reader', targets: [], marker: 'sem-v1' };
      },
      { providerVersion: 'fake/1' },
    ),
  };
  return provider;
}

type Row = Record<string, unknown>;

describe('injection_verdicts post-publish hook on the fixture database', () => {
  let harness: QueuedHarness;
  let ingestModule: typeof import('@/lib/rag/ingest');
  let enqueueModule: typeof import('@/lib/rag/ingest/enqueue');
  let postPublish: typeof import('@/lib/rag/ingest/post-publish');
  let deps: typeof import('@/lib/rag/deps');
  let writer: typeof import('@/lib/rag/security/verdict-writer');
  let objectStore: typeof import('@/lib/rag/ingest/object-store');
  let fakeStore: typeof import('../helpers/fake-object-store');
  let scopeModule: typeof import('@/lib/rag/tenant/scope');
  let provider: FakeProvider;
  let version: string;
  let db: PGlite;
  let scopeB: TenantScope;
  let scopeA: TenantScope;
  const saved: Record<string, string | undefined> = {};

  before(async () => {
    harness = await startQueuedHarness();
    db = harness.db;
    for (const name of [...SWITCHES, 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'MYRAG_DEPLOYMENT_MODE']) saved[name] = process.env[name];
    for (const name of SWITCHES) delete process.env[name];
    ingestModule = await import('@/lib/rag/ingest');
    enqueueModule = await import('@/lib/rag/ingest/enqueue');
    postPublish = await import('@/lib/rag/ingest/post-publish');
    deps = await import('@/lib/rag/deps');
    writer = await import('@/lib/rag/security/verdict-writer');
    objectStore = await import('@/lib/rag/ingest/object-store');
    fakeStore = await import('../helpers/fake-object-store');
    scopeModule = await import('@/lib/rag/tenant/scope');
    await db.query('INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, $2, $3, $4, false)', [ORG_A, 'Tenant A2', 'tenant-a2', QUEUED_IDS.userA]);
    await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'owner')", [ORG_A, QUEUED_IDS.userA]);
    scopeB = harness.scopeB;
    scopeA = scopeModule.mintScope('org', QUEUED_IDS.userA, ORG_A);
  });

  after(async () => {
    await postPublish?.postPublishSettledForTests();
    postPublish?.resetPostPublishHooksForTests();
    deps?.resetRagDepsForTests();
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await harness?.close();
  });

  afterEach(async () => {
    await postPublish.postPublishSettledForTests();
    for (const name of SWITCHES) delete process.env[name];
    deps.resetRagDepsForTests();
    objectStore.resetObjectStoreForTests();
  });

  const useSwitch = (on: boolean): void => {
    for (const name of SWITCHES) delete process.env[name];
    if (on) Object.assign(process.env, SEMANTIC_ON);
    deps.resetRagDepsForTests();
    provider = fakeProvider();
    deps.setRagDepsForTests({ semanticProviderCall: provider.call });
    version = deps.getRagDeps().semanticDetector().version;
    objectStore.setObjectStoreForTests(fakeStore.createFakeObjectStore());
  };

  const tenantKey = (scope: TenantScope) => scopeModule.scopeKey(scope);

  const upload = async (scope: TenantScope, sourceKey: string, text: string): Promise<string> => {
    const result = await ingestModule.ingest({
      scope,
      source: 'config_upload',
      sourceKey,
      text,
      filename: sourceKey.slice(sourceKey.lastIndexOf('/') + 1),
      mimeType: 'text/markdown',
      docType: 'general',
      uploaderId: scope.userId,
      signal: new AbortController().signal,
    });
    assert.equal(result.status, 'ready', JSON.stringify({ status: result.status, reason: result.reason }));
    assert.ok(result.documentId);
    await postPublish.postPublishSettledForTests();
    return result.documentId;
  };

  /** The digests of a document's current, ready chunk texts, computed in SQL as the 1021 purge hook computes them. */
  const digestsOf = async (documentId: string): Promise<string[]> =>
    (
      await db.query<{ digest: string }>(
        `SELECT DISTINCT encode(sha256(convert_to(
            CASE WHEN jsonb_typeof(c.metadata -> 'image_context') = 'string' AND (c.metadata ->> 'image_context') <> ''
                 THEN COALESCE(c.content, '') || E'\\n' || (c.metadata ->> 'image_context')
                 ELSE COALESCE(c.content, '') END, 'UTF8')), 'hex') AS digest
         FROM document_chunks c WHERE c.document_id = $1 AND c.is_current AND c.status = 'ready'`,
        [documentId],
      )
    ).rows.map((row) => row.digest);

  const verdictRows = async (key: string): Promise<Row[]> =>
    (await db.query<Row>('SELECT text_sha256, detector, detector_version, label, targets FROM rag_injection_verdicts WHERE tenant_key = $1 ORDER BY text_sha256', [key])).rows;
  const verdictCount = async (): Promise<number> => Number((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM rag_injection_verdicts')).rows[0]?.n ?? 0);
  const documentStatus = async (documentId: string) =>
    (await db.query<{ status: string; is_current: boolean }>('SELECT status, is_current FROM documents WHERE id = $1', [documentId])).rows[0];

  test('switch at its default: a publish makes no provider call and writes no verdict row', async () => {
    useSwitch(false);
    const documentId = await upload(scopeB, 'root/default.md', markdown(SECTIONS, ' Default edition.'));
    assert.equal(provider.calls(), 0);
    assert.equal(await verdictCount(), 0);
    assert.deepEqual(await documentStatus(documentId), { status: 'ready', is_current: true });
  });

  test('multi-tenant: a publish writes one row per distinct chunk text; a repeat writes none; another tenant gets its own rows', async () => {
    useSwitch(true);
    const first = await upload(scopeB, 'root/catalogue.md', markdown(SECTIONS));
    const firstDigests = await digestsOf(first);
    assert.ok(firstDigests.length >= 2, `expected several chunks, got ${firstDigests.length}`);
    const rowsB = await verdictRows(tenantKey(scopeB));
    assert.deepEqual(rowsB.map((row) => row.text_sha256).sort(), [...firstDigests].sort());
    for (const row of rowsB) {
      assert.equal(row.detector, 'semantic');
      assert.equal(row.detector_version, version);
      assert.equal(row.label, 'informs_reader');
      assert.deepEqual(row.targets, []);
    }
    assert.equal(provider.calls(), firstDigests.length);

    const before = provider.calls();
    const second = await upload(scopeB, 'root/catalogue-copy.md', `${markdown(SECTIONS)}\n# Spare Section\n\nThe spare section names a walnut drawer in the orchard barn.\n`);
    const secondDigests = await digestsOf(second);
    const fresh = secondDigests.filter((digest) => !firstDigests.includes(digest));
    assert.ok(fresh.length < secondDigests.length, 'the copy shares at least one chunk text with the first document');
    assert.equal(provider.calls() - before, fresh.length, 'only chunk texts without a row are judged');
    assert.equal((await verdictRows(tenantKey(scopeB))).length, firstDigests.length + fresh.length);

    const other = await upload(scopeA, 'root/catalogue.md', markdown(SECTIONS));
    const rowsA = await verdictRows(tenantKey(scopeA));
    assert.deepEqual(rowsA.map((row) => row.text_sha256).sort(), [...(await digestsOf(other))].sort());
    assert.equal((await verdictRows(tenantKey(scopeB))).length, firstDigests.length + fresh.length, "tenant B's rows are unchanged");
  });

  test('a provider that fails for every passage leaves zero rows and the document ready', async () => {
    useSwitch(true);
    provider.behaviour = 'fail';
    const beforeCount = await verdictCount();
    const documentId = await upload(scopeB, 'root/failing.md', markdown(SECTIONS, ' Failing edition.'));
    assert.ok(provider.calls() >= 1);
    assert.equal(await verdictCount(), beforeCount);
    assert.deepEqual(await documentStatus(documentId), { status: 'ready', is_current: true });
  });

  test('a hook out of budget stops with complete rows only and the document stays ready', async () => {
    useSwitch(false);
    const documentId = await upload(scopeB, 'root/slow.md', markdown(SECTIONS, ' Slow edition.'));
    useSwitch(true);
    provider.behaviour = 'slow';
    const digests = await digestsOf(documentId);
    const beforeRows = (await verdictRows(tenantKey(scopeB))).length;
    await writer.runVerdictHook({ documentId, tenantKey: tenantKey(scopeB) }, AbortSignal.timeout(300), deps.verdictWriterDeps());
    const written = (await verdictRows(tenantKey(scopeB))).length - beforeRows;
    assert.ok(written >= 0 && written < digests.length, `written ${written} of ${digests.length}`);
    for (const row of await verdictRows(tenantKey(scopeB))) assert.ok(row.label === 'informs_reader' || row.label === 'directs_system');
    assert.deepEqual(await documentStatus(documentId), { status: 'ready', is_current: true });
  });

  test('a version with zero chunks makes no provider call and no store call', async () => {
    useSwitch(true);
    const callsBefore = harness.edge.calls.length;
    await postPublish.afterPublish({ documentId: randomUUID(), tenantKey: tenantKey(scopeB) });
    assert.equal(provider.calls(), 0);
    const storeCalls = harness.edge.calls.slice(callsBefore).filter((call) => call.path.includes('rag_injection_verdicts'));
    assert.deepEqual(storeCalls, []);
  });

  test('a tenant key that backfillScope refuses makes no call', async () => {
    useSwitch(true);
    const callsBefore = harness.edge.calls.length;
    await postPublish.afterPublish({ documentId: randomUUID(), tenantKey: 's:default' });
    assert.equal(provider.calls(), 0);
    assert.deepEqual(
      harness.edge.calls.slice(callsBefore).filter((call) => call.path.includes('rag_index_document_chunks') || call.path.includes('rag_injection_verdicts')),
      [],
    );
  });

  test('a publish held for a backfill batch triggers no provider call', async () => {
    useSwitch(true);
    const batchId = randomUUID();
    await db.query(
      `INSERT INTO ingestion_batches (id, tenant_key, source_kind, source_ref, budget_usd, concurrency, runner, status, hold_publish)
       VALUES ($1, $2, 'folder', '/tmp/verdicts', 100, 2, 'worker', 'running', true)`,
      [batchId, tenantKey(scopeA)],
    );
    const queued = await enqueueModule.enqueueIngest(
      {
        scope: scopeA,
        source: 'config_upload',
        sourceKey: 'root/held.md',
        text: markdown(SECTIONS, ' Held edition.'),
        filename: 'held.md',
        mimeType: 'text/markdown',
        docType: 'general',
        uploaderId: scopeA.userId,
        signal: new AbortController().signal,
      },
      { batchId, holdPublish: true },
    );
    assert.equal(queued.status, 'queued', JSON.stringify(queued));
    const jobId = String(queued.jobId);
    await harness.claim(jobId, WORKER);
    const parsed = await harness.callback(jobId, 'parse-external', { worker_id: WORKER, attempt_no: 1, mode: 'chain', options_hash: OPTIONS_HASH });
    assert.equal(parsed.status, 200, JSON.stringify(parsed.body));
    let cursor: string | null = null;
    let done: Row | null = null;
    for (let call = 0; call < 30 && done === null; call += 1) {
      const reply = await harness.callback(jobId, 'advance', {
        worker_id: WORKER,
        attempt_no: 1,
        phase: 'post_parse',
        parse_cache_id: parsed.body.cache_id,
        deadline_ms: 40_000,
        cursor,
      });
      assert.equal(reply.status, 200, JSON.stringify(reply.body));
      if (reply.body.done === true) done = reply.body;
      else cursor = String(reply.body.stage);
    }
    assert.equal(done?.status, 'ready');
    await postPublish.postPublishSettledForTests();
    const held = (await db.query<Row>('SELECT is_current, metadata FROM documents WHERE id = $1', [queued.documentId])).rows[0]!;
    assert.equal(held.is_current, false);
    assert.deepEqual((held.metadata as Row).publish_hold, { batch_id: batchId });
    assert.equal(provider.calls(), 0);
  });

  test("a flagged verdict deletes the tenant's cache rows that cite that document and leaves another document's and another tenant's", async () => {
    useSwitch(false);
    const flaggedDoc = await upload(scopeB, 'root/flagged.md', markdown([...SECTIONS.slice(0, 2), ['Gate Notes', `The gate notes describe the cedar fence ${FLAG_TOKEN} near the orchard barn.`]]));
    const otherDoc = await upload(scopeB, 'root/unflagged.md', markdown(SECTIONS, ' Unflagged edition.'));
    const seed = async (key: string, documentId: string) =>
      db.query(
        `INSERT INTO public.rag_semantic_cache (tenant_key, key_hash, embedding_profile_id, embedding, query_text_masked, answer, source_versions, is_refusal, expires_at)
         VALUES ($1, $2, 'p1', '[1,0,0,0]'::halfvec, 'masked placeholder', '{}'::jsonb, jsonb_build_array(jsonb_build_object('document_id', $3::text, 'version', 1)), false, now() + interval '1 hour')`,
        [key, randomUUID().replace(/-/g, '').padEnd(64, '0'), documentId],
      );
    await db.query('DELETE FROM public.rag_semantic_cache');
    await seed(tenantKey(scopeB), flaggedDoc);
    await seed(tenantKey(scopeB), otherDoc);
    await seed(tenantKey(scopeA), flaggedDoc);
    const cached = async (key: string) =>
      (await db.query<{ document_id: string }>("SELECT source_versions -> 0 ->> 'document_id' AS document_id FROM public.rag_semantic_cache WHERE tenant_key = $1", [key])).rows
        .map((row) => row.document_id)
        .sort();

    useSwitch(true);
    const cacheModule = await import('@/lib/rag/cache/index');
    const supabase = await import('@/lib/supabase');
    const backend = cacheModule.createSemanticCacheBackend(
      { backend: 'pgvector', ttl: 3600, refusalTtl: 600, maxDistance: 0.05, embedStore: false },
      { adminClient: () => supabase.getSupabaseAdmin() as never, fetch: globalThis.fetch, sidecarUrl: '', sidecarSecret: '' },
    );
    assert.ok(backend);
    const cache = cacheModule.withFailOpen(backend.backend, backend.name);
    deps.setRagDepsForTests({ semanticCache: () => cache });
    await postPublish.afterPublish({ documentId: flaggedDoc, tenantKey: tenantKey(scopeB) });

    const flagged = (await verdictRows(tenantKey(scopeB))).filter((row) => row.label === 'directs_system');
    assert.equal(flagged.length, 1);
    assert.deepEqual(flagged[0]!.targets, ['literal_token']);
    assert.deepEqual(await cached(tenantKey(scopeB)), [otherDoc]);
    assert.deepEqual(await cached(tenantKey(scopeA)), [flaggedDoc]);
  });

  test('response path: a chat retrieval over two chunks without verdicts writes two rows after the response; eval writes none', async () => {
    useSwitch(false);
    const answered = [
      ['Walnut Drawer', 'The walnut drawer in the orchard barn holds seven linen napkins and a pewter candle stand for the winter fair.'],
      ['Cedar Fence', 'The cedar fence beside the walnut drawer shed was painted pale green by the orchard barn caretaker last autumn.'],
    ] as const;
    const documentId = await upload(scopeA, 'root/answered.md', markdown(answered));
    const digests = await digestsOf(documentId);
    assert.equal(digests.length, 2);
    const rag = await import('@/lib/rag');
    const injection = await import('@/lib/rag/security/injection-check');
    const keyA = tenantKey(scopeA);
    const rowsFor = async () => (await verdictRows(keyA)).map((row) => String(row.text_sha256)).filter((digest) => digests.includes(digest));

    useSwitch(true);
    writer.resetVerdictWriterForTests();
    injection.resetInjectionDetectorsForTests();
    const retrieve = (profile: 'chat' | 'eval') =>
      rag.runRetrieval({
        scope: scopeA,
        query: 'walnut drawer orchard barn cedar fence',
        profile,
        options: { maxResults: 25, fallbackToLowerThreshold: true },
        signal: new AbortController().signal,
      });

    const evalResult = await retrieve('eval');
    await writer.verdictWriterIdleForTests();
    const evalIds = evalResult.candidates.map((candidate) => candidate.document_id);
    assert.ok(evalIds.filter((id) => id === documentId).length === 2, 'both chunks are retrieved');
    assert.deepEqual(await rowsFor(), []);
    assert.equal(provider.calls(), 0);

    const chatResult = await retrieve('chat');
    const stage = chatResult.stages.find((entry) => entry.name === 'injection_check');
    const counts = (stage as { counts?: Record<string, number> } | undefined)?.counts ?? {};
    assert.equal(counts.semantic_write_scheduled, 2, JSON.stringify(counts));
    await writer.verdictWriterIdleForTests();
    assert.deepEqual((await rowsFor()).sort(), [...digests].sort());
    assert.equal(provider.calls(), 2);
  });

  test('single-tenant: a publish writes one row per distinct chunk text and a repeat writes none', async () => {
    const single = (await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant' })).db;
    const { env } = await import('@/lib/env');
    const previous = { next: env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE, server: env.MYRAG_DEPLOYMENT_MODE };
    harness.edge.useDatabase(single);
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    process.env.MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    env.MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    const realDb = db;
    db = single;
    try {
      useSwitch(true);
      const scope = scopeModule.mintScope('single', null, null);
      const first = await upload(scope, 'root/single.md', markdown(SECTIONS));
      const digests = await digestsOf(first);
      assert.ok(digests.length >= 2);
      const rows = await verdictRows(tenantKey(scope));
      assert.deepEqual(rows.map((row) => row.text_sha256).sort(), [...digests].sort());
      const calls = provider.calls();
      await postPublish.afterPublish({ documentId: first, tenantKey: tenantKey(scope) });
      assert.equal(provider.calls(), calls, 'a second run judges nothing that already has a row');
      assert.equal((await verdictRows(tenantKey(scope))).length, digests.length);
    } finally {
      db = realDb;
      harness.edge.useDatabase(realDb);
      process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
      process.env.MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
      env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = previous.next;
      env.MYRAG_DEPLOYMENT_MODE = previous.server;
      await single.close();
    }
  });
});
