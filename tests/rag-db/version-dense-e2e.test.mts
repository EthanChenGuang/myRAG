import '../helpers/next-async-storage.mts';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { loadPinnedEvalEnv } from '../../eval/harness/eval-env.mts';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { createFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS, createTwoTenantDatabase } from '../../eval/harness/two-tenant.mts';

// Next.js creates its request stores from a global AsyncLocalStorage when its modules load; every Next import below is dynamic.
(globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage ??= AsyncLocalStorage;

/**
 * Plan 09-34 (CAP-05, D-19, D-28, D-35, D-40): with RAG_VERSION_SCOPE_DENSE=query_time a superseded version that only the lexical leg
 * finds gets a query-time cosine from the document side of the serving profile, so a point-in-time question about it is answered; with
 * the switch off or unset nothing changes. The embed route and runRetrieval run in process against a fixture database behind the fake
 * edge, with a fake model whose request body shows the context it was given. Each deployment mode runs in its own child process
 * (multi-tenant seeds a second tenant). All text is synthetic and neutral.
 */
const SELF = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SELF), '../..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const MODE_ENV = 'VERSION_DENSE_E2E_MODE';
const MODE = process.env[MODE_ENV];
const OPENROUTER_COMPLETIONS = 'https://openrouter.ai/api/v1/chat/completions';
const LONG_TIMER_MS = 60_000;

const TERM = 'vantrelquor';
const QUESTION = `The ${TERM} threshold value is units per cycle?`;
const OLD_TEXT = `The ${TERM} threshold value is seven units per cycle.`;
const NEW_TEXT = `The ${TERM} threshold value is nine units per cycle.`;
const FOREIGN_OLD = `The ${TERM} threshold value for each cycle is eleven units, ${TERM} threshold value cycle ${TERM}.`;
const FOREIGN_NEW = `The ${TERM} threshold value is thirteen units per cycle.`;
// The pure case: a past version of a second lineage, valid only in 2024, that shares two words with the question and does not answer it.
const PURE_OLD = 'Every quillet cycle carries a marrowlane value label for the dorvel shelf.';
const PURE_NEW = 'Every quillet rota carries a marrowlane colour label for the dorvel shelf.';

interface Period {
  oldFrom: string;
  oldTo: string;
  draftFrom: string;
  newFrom: string;
}

const LINEAGE_PERIOD: Period = { oldFrom: '2026-01-01', oldTo: '2026-03-31', draftFrom: '2026-02-01', newFrom: '2026-04-01' };
const PURE_PERIOD: Period = { oldFrom: '2024-01-01', oldTo: '2024-12-31', draftFrom: '2024-02-01', newFrom: '2025-01-01' };

interface Lineage {
  oldDoc: string;
  newDoc: string;
  oldChunk: string;
  newChunk: string;
  draftDoc: string;
  draftChunk: string;
}

interface NextScope {
  workAsyncStorage: { run<T>(store: unknown, fn: () => T): T };
  workUnitAsyncStorage: { run<T>(store: unknown, fn: () => T): T };
  RequestCookies: new (headers: Headers) => unknown;
}

type RouteModule = { POST: (request: Request) => Promise<Response> };

function vec(text: string): string {
  return `[${embedText(text).join(',')}]`;
}

function fakeCompletion(): Response {
  const encoder = new TextEncoder();
  const chunk = (delta: Record<string, unknown>, finish: string | null) =>
    `data: ${JSON.stringify({ id: 'fake-completion', object: 'chat.completion.chunk', created: 0, model: 'fake-model', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
  const parts = [chunk({ role: 'assistant', content: 'A neutral ' }, null), chunk({ content: 'answer.' }, null), chunk({}, 'stop'), 'data: [DONE]\n\n'];
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(encoder.encode(part));
        controller.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );
}

if (MODE === undefined) {
  describe('query-time dense scoring of superseded versions in both deployment modes', () => {
    for (const mode of ['single-tenant', 'multi-tenant'] as const) {
      test(mode, () => {
        // NODE_TEST_CONTEXT makes a nested node --test skip its files, so the child must not inherit it.
        const { NODE_TEST_CONTEXT: _context, ...parentEnv } = process.env;
        const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', SELF], {
          cwd: REPO_ROOT,
          encoding: 'utf8',
          env: { ...parentEnv, [MODE_ENV]: mode },
          timeout: 600_000,
        });
        const output = `${result.stdout}\n${result.stderr}`;
        const failures = output.split('\n').filter((line) => /not ok|AssertionError|expected|actual|found|Error/.test(line)).slice(0, 80).join('\n');
        assert.equal(result.status, 0, failures || output.slice(-2000));
        const passed = Number(/^# pass (\d+)$/m.exec(output)?.[1] ?? '0');
        assert.ok(passed > 0, `the child ran no tests:\n${output.slice(-2000)}`);
        assert.match(output, /^# fail 0$/m);
      });
    }
  });
} else {
  const mode = MODE as 'single-tenant' | 'multi-tenant';
  const multi = mode === 'multi-tenant';
  const ownKey = multi ? `u:${TWO_TENANT_IDS.userA}` : 's:default';
  const ownUser = multi ? TWO_TENANT_IDS.userA : null;
  let db: PGlite;
  let edge: FakeEdge;
  let next: NextScope;
  let embedRoute: RouteModule;
  let configModule: typeof import('../../src/lib/rag/config.ts');
  let own: Lineage;
  let pure: Lineage;
  let foreign: Lineage | null = null;
  const prompts: string[] = [];
  const originalFetch = globalThis.fetch;
  const realSetTimeout = globalThis.setTimeout;
  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;
  const savedEnv = { ...process.env };

  async function seedLineage(tenant: { key: string; userId: string | null }, oldText: string, newText: string, period: Period): Promise<Lineage> {
    const lineage = crypto.randomUUID();
    const ids: Lineage = {
      oldDoc: crypto.randomUUID(),
      newDoc: crypto.randomUUID(),
      oldChunk: crypto.randomUUID(),
      newChunk: crypto.randomUUID(),
      draftDoc: crypto.randomUUID(),
      draftChunk: crypto.randomUUID(),
    };
    const draftText = `${oldText} Provisional draft wording.`;
    const versions = [
      { doc: ids.newDoc, chunk: ids.newChunk, text: newText, version: 3, current: true, supersededBy: null, provisional: false, from: period.newFrom, to: null },
      { doc: ids.oldDoc, chunk: ids.oldChunk, text: oldText, version: 1, current: false, supersededBy: ids.newDoc, provisional: false, from: period.oldFrom, to: period.oldTo },
      { doc: ids.draftDoc, chunk: ids.draftChunk, text: draftText, version: 2, current: false, supersededBy: ids.newDoc, provisional: true, from: period.draftFrom, to: period.oldTo },
    ];
    for (const v of versions) {
      const columns: [string, unknown, string?][] = [
        ['id', v.doc],
        ['filename', `synthetic-lineage-${lineage.slice(0, 8)}-v${v.version}.md`],
        ['content', v.text],
        ['lineage_id', lineage],
        ['version', v.version],
        ['is_current', v.current],
        ['status', 'ready'],
        ['superseded_by', v.supersededBy],
        ['provisional', v.provisional],
        ['content_hash', crypto.createHash('sha256').update(v.text).digest('hex')],
        ['effective_from', v.from, 'date'],
        ['effective_to', v.to, 'date'],
        ...(tenant.userId ? [['user_id', tenant.userId] as [string, unknown]] : []),
      ];
      await db.query(
        `INSERT INTO documents (${columns.map(([name]) => name).join(', ')})
         VALUES (${columns.map(([, , cast], index) => (cast ? `$${index + 1}::${cast}` : `$${index + 1}`)).join(', ')})`,
        columns.map(([, value]) => value),
      );
      // D-58: a superseded version keeps no vector; that is the case under test.
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, chunk_index, provisional)
         VALUES ($1, $2, $3, $4::vector, $3, $5, $6, 'ready', 0, $7)`,
        [v.chunk, v.doc, v.text, v.current ? vec(v.text) : null, tenant.key, v.current, v.provisional],
      );
    }
    return ids;
  }

  async function inRequest(handler: () => Promise<Response>): Promise<Response> {
    const workStore = { route: '/api/version-dense-e2e-test', afterContext: { after: () => undefined } };
    const requestStore = { type: 'request', phase: 'render', cookies: new next.RequestCookies(new Headers()) };
    return next.workAsyncStorage.run(workStore, () => next.workUnitAsyncStorage.run(requestStore, handler));
  }

  interface Turn {
    status: number;
    body: string;
    prompt: string | null;
  }

  async function postEmbed(extra: Record<string, unknown> = {}): Promise<Turn> {
    const before = prompts.length;
    const request = new Request('http://localhost/api/embed/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9' },
      body: JSON.stringify({ messages: [{ role: 'user', content: QUESTION }], ...extra }),
    });
    const response = await inRequest(() => embedRoute.POST(request));
    const body = await response.text();
    return { status: response.status, body, prompt: prompts.length > before ? prompts[prompts.length - 1]! : null };
  }

  async function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
    const previous = Object.fromEntries(Object.keys(overrides).map((key) => [key, process.env[key]]));
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    configModule.resetRagConfigForTests();
    try {
      return await fn();
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      configModule.resetRagConfigForTests();
    }
  }

  type Channel = { profile: 'embed'; ragMode: 'balanced' } | { profile: 'chat'; ragMode: 'strict' };
  const EMBED_BALANCED: Channel = { profile: 'embed', ragMode: 'balanced' };
  const CHAT_STRICT: Channel = { profile: 'chat', ragMode: 'strict' };

  /** One pipeline run in process, to read the stage records, the refusal record and the sources. */
  async function retrieve(channel: Channel, retrievalFilters?: Record<string, unknown>, parseOptions?: { asOfFilter?: boolean }, query = QUESTION) {
    const rag = await import('../../src/lib/rag/index.ts');
    const { mintScope } = await import('../../src/lib/rag/tenant/scope.ts');
    const parsed = rag.parseRetrievalFilters(retrievalFilters, parseOptions);
    assert.ok(parsed.ok);
    return rag.runRetrieval({
      scope: ownUser ? mintScope('personal', ownUser, null) : mintScope('single', null, null),
      query,
      profile: channel.profile,
      ...(channel.profile === 'embed' ? { channel: 'embed' as const } : {}),
      options: { ragMode: channel.ragMode, webSearchEnabled: false },
      signal: new AbortController().signal,
      ...(parsed.filters ? { retrievalFilters: parsed.filters } : {}),
    });
  }

  type Result = Awaited<ReturnType<typeof retrieve>>;
  const searchRecord = (result: Result) => result.stages.find((stage) => stage.name === 'search');
  const searchDetail = (result: Result) =>
    result.stages.filter((stage) => stage.name === 'search').map((stage) => stage.detail ?? '').join(';');
  const codes = (result: Result) => searchDetail(result).split(/[;,]/);
  const versionDenseCountKeys = (result: Result) =>
    result.stages.flatMap((stage) => Object.keys(stage.counts ?? {})).filter((key) => key.startsWith('version_dense_'));
  const embeddingCalls = () => edge.calls.filter((call) => call.path === '/v1/embeddings').length;

  async function countedRetrieve(...args: Parameters<typeof retrieve>): Promise<{ result: Result; calls: number }> {
    const before = embeddingCalls();
    const result = await retrieve(...args);
    return { result, calls: embeddingCalls() - before };
  }

  // Plan 09-22: an as-of date inside the superseded version's period (2026-01-01 to 2026-03-31) and the provisional draft's.
  const AS_OF_DATE = '2026-02-15';
  const PURE_DATE = '2024-06-15';
  const AS_OF = { retrievalFilters: { asOf: AS_OF_DATE } };
  const RANGE = { retrievalFilters: { versions: { from: AS_OF_DATE, to: AS_OF_DATE } } };
  const AS_OF_ON = { RAG_AS_OF_FILTER: 'true', RAG_VERSION_SCOPE: 'true', RAG_EMBED_VERSION_SCOPE: 'true' };
  const DENSE_ON = { ...AS_OF_ON, RAG_VERSION_SCOPE_DENSE: 'query_time' };
  const DENSE_OFF = { ...AS_OF_ON, RAG_VERSION_SCOPE_DENSE: 'off' };
  const DENSE_UNSET = { ...AS_OF_ON, RAG_VERSION_SCOPE_DENSE: undefined };
  const RANGE_ON = { RAG_AS_OF_FILTER: 'false', RAG_VERSION_SCOPE: 'true', RAG_EMBED_VERSION_SCOPE: 'true', RAG_VERSION_SCOPE_DENSE: 'query_time' };

  before(async () => {
    const fixture = multi
      ? await createTwoTenantDatabase()
      : await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: CORPUS_DIR });
    db = fixture.db;
    edge = await startFakeEdge({ db });

    const env = process.env as Record<string, string | undefined>;
    for (const name of Object.keys(env)) {
      if (name.startsWith('RAG_') || name.startsWith('NEXT_PUBLIC_RAG_') || name.startsWith('LANGFUSE_')) delete env[name];
    }
    Object.assign(env, loadPinnedEvalEnv());
    Object.assign(env, fixtureProcessEnv(edge.url));
    env.NODE_ENV = 'test';
    env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = mode;
    env.OPENAI_EMBEDDING_MODEL = 'text-embedding-3-small';
    env.NEXT_PUBLIC_EMBED_ENABLED = 'true';
    env.NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS = '*';
    env.EMBED_RATE_LIMIT = '100000';
    env.RAG_PIPELINE = 'v2';
    env.RAG_LEXICAL_SEARCH = 'true';
    env.RAG_RERANKER = 'none';
    env.RAG_EXACT_ID_LOOKUP = 'false';
    if (multi) env.RAG_EMBED_TENANT = ownKey;

    globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.split('?')[0] === OPENROUTER_COMPLETIONS) {
        prompts.push(typeof init?.body === 'string' ? init.body : '');
        return fakeCompletion();
      }
      return originalFetch(input, init);
    };
    console.log = () => undefined;
    console.warn = () => undefined;
    console.error = () => undefined;
    globalThis.setTimeout = ((handler: TimerHandler, delay?: number, ...rest: unknown[]) => {
      const timer = realSetTimeout(handler as () => void, delay, ...rest) as unknown as NodeJS.Timeout;
      return typeof delay === 'number' && delay >= LONG_TIMER_MS ? timer.unref() : timer;
    }) as unknown as typeof setTimeout;

    const workStorage = (await import('next/dist/server/app-render/work-async-storage.external.js')) as unknown as Pick<NextScope, 'workAsyncStorage'>;
    const unitStorage = (await import('next/dist/server/app-render/work-unit-async-storage.external.js')) as unknown as Pick<NextScope, 'workUnitAsyncStorage'>;
    const cookies = (await import('next/dist/server/web/spec-extension/cookies.js')) as unknown as Pick<NextScope, 'RequestCookies'>;
    next = { ...workStorage, ...unitStorage, ...cookies };

    const realSetInterval = globalThis.setInterval;
    globalThis.setInterval = ((...args: Parameters<typeof setInterval>) => realSetInterval(...args).unref()) as typeof setInterval;
    try {
      embedRoute = (await import('../../src/app/api/embed/chat/route.ts')) as unknown as RouteModule;
    } finally {
      globalThis.setInterval = realSetInterval;
    }
    configModule = await import('../../src/lib/rag/config.ts');
    const { resetRetrievalBackendForTests } = await import('../../src/lib/rag/backend/registry.ts');
    const { verifyV2Startup, resetV2StartupForTests } = await import('../../src/lib/rag/v2/startup.ts');
    configModule.resetRagConfigForTests();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    await verifyV2Startup();

    own = await seedLineage({ key: ownKey, userId: ownUser }, OLD_TEXT, NEW_TEXT, LINEAGE_PERIOD);
    pure = await seedLineage({ key: ownKey, userId: ownUser }, PURE_OLD, PURE_NEW, PURE_PERIOD);
    if (multi) foreign = await seedLineage({ key: `u:${TWO_TENANT_IDS.userB}`, userId: TWO_TENANT_IDS.userB }, FOREIGN_OLD, FOREIGN_NEW, LINEAGE_PERIOD);
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = realSetTimeout;
    console.log = originalLog;
    console.warn = originalWarn;
    console.error = originalError;
    await edge?.close();
    await db?.close().catch(() => undefined);
    const env = process.env as Record<string, string | undefined>;
    for (const name of Object.keys(env)) if (!(name in savedEnv)) delete env[name];
    Object.assign(env, savedEnv);
  });

  const assertNoForeign = (result: Result) => {
    if (!foreign) return;
    const ids = new Set([...result.candidates, ...result.kept].map((candidate) => candidate.chunk_id));
    for (const id of [foreign.oldChunk, foreign.newChunk, foreign.draftChunk]) assert.ok(!ids.has(id), `foreign chunk ${id}`);
    const foreignDocs = new Set([foreign.oldDoc, foreign.newDoc, foreign.draftDoc]);
    assert.ok(result.usedDocuments.every((doc) => !foreignDocs.has(doc.id)), 'no used document of the second tenant');
  };

  describe(`query-time dense scoring of superseded versions (${mode})`, () => {
    test('the second tenant lineage exists in the multi-tenant child', { skip: !multi }, async () => {
      const rows = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM document_chunks WHERE tenant_key = $1', [`u:${TWO_TENANT_IDS.userB}`]);
      assert.ok((rows.rows[0]?.n ?? 0) >= 3, 'the second tenant holds its lineage');
    });

    test('G34-2: as of the past date through the embed route, the superseded text reaches the model and nothing else of the lineage', async () => {
      const asked = await withEnv(DENSE_ON, () => postEmbed(AS_OF));
      assert.equal(asked.status, 200, asked.body.slice(0, 300));
      assert.ok(asked.prompt?.includes('seven units'), 'the superseded version reaches the model');
      assert.ok(!asked.prompt?.includes('nine units'), 'the current version is not valid on the date');
      assert.ok(!asked.prompt?.includes('Provisional draft wording'));
      assert.ok(!asked.prompt?.includes('eleven units') && !asked.prompt?.includes('thirteen units'), 'no text of another tenant');
    });

    for (const channel of [EMBED_BALANCED, CHAT_STRICT]) {
      test(`G34-2: as of the past date through runRetrieval (${channel.profile} ${channel.ragMode}) the superseded chunk answers`, async () => {
        const result = await withEnv(DENSE_ON, () => retrieve(channel, { asOf: AS_OF_DATE }, { asOfFilter: true }));
        assert.equal(result.status, 'ok', `${result.status} ${result.reason}`);
        assert.ok(result.kept.some((chunk) => chunk.chunk_id === own.oldChunk), 'the superseded chunk is kept');
        const used = result.usedDocuments.find((doc) => doc.id === own.oldDoc);
        assert.ok(used, 'the superseded version is a used document');
        assert.equal(used.version, 1);
        assert.equal(used.isCurrent, false);
        assert.equal(result.refusal?.decision, 'answer');
        const found = codes(result);
        for (const code of ['as_of', 'superseded_dense_unavailable', 'version_dense_query_time']) assert.ok(found.includes(code), searchDetail(result));
        assert.equal(searchRecord(result)?.counts?.version_dense_scored, 1);
        assertNoForeign(result);
      });
    }

    test('G34-2: a plain versions range from the date to the date, as-of filter off, answers from the superseded text', async () => {
      const asked = await withEnv(RANGE_ON, () => postEmbed(RANGE));
      assert.equal(asked.status, 200, asked.body.slice(0, 300));
      assert.ok(asked.prompt?.includes('seven units'), 'the superseded version reaches the model');
      assert.ok(!asked.prompt?.includes('eleven units') && !asked.prompt?.includes('thirteen units'), 'no text of another tenant');
      const result = await withEnv(RANGE_ON, () => retrieve(EMBED_BALANCED, { versions: { from: AS_OF_DATE, to: AS_OF_DATE } }));
      assert.ok(!codes(result).includes('as_of'), searchDetail(result));
      assert.ok(codes(result).includes('version_dense_query_time'), searchDetail(result));
      assert.ok(result.kept.some((chunk) => chunk.chunk_id === own.oldChunk), 'the superseded chunk is kept');
    });

    test('G34-3 case 3, the pure case: a past text that does not answer passes unchecked today and is refused with the switch on', async () => {
      const off = await withEnv(DENSE_OFF, () => retrieve(CHAT_STRICT, { asOf: PURE_DATE }, { asOfFilter: true }));
      assert.equal(off.status, 'ok', `control: ${off.status} ${off.reason}`);
      assert.equal(off.refusal?.decision, 'not_applied');
      assert.equal(off.refusal?.reason, 'no_dense_similarity');
      assert.ok(off.kept.some((chunk) => chunk.chunk_id === pure.oldChunk), 'control: the lexical-only past chunk is kept today');

      const on = await withEnv(DENSE_ON, () => retrieve(CHAT_STRICT, { asOf: PURE_DATE }, { asOfFilter: true }));
      assert.equal(on.status, 'empty', `${on.status} ${on.reason}`);
      assert.equal(on.reason, 'below_similarity_floor');
      assert.equal(on.kept.length, 0);
    });

    test('G34-1 off rows: unset and off read as plan 09-22 recorded, with no scoring, no code, no count key and no extra embedding call', async () => {
      const unset = await withEnv(DENSE_UNSET, () => countedRetrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
      const off = await withEnv(DENSE_OFF, () => countedRetrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
      for (const [label, run] of [['unset', unset], ['off', off]] as const) {
        assert.equal(run.result.status, 'empty', `${label}: ${run.result.status} ${run.result.reason}`);
        assert.equal(run.result.reason, 'below_similarity_floor', label);
        assert.ok(!run.result.stages.some((stage) => (stage.detail ?? '').includes('version_dense')), label);
        assert.deepEqual(versionDenseCountKeys(run.result), [], label);
      }
      assert.equal(off.calls, unset.calls, 'unset and off make the same embedding calls');
    });

    test('G34-1: the switch on adds exactly one embedding call to the same request', async () => {
      const off = await withEnv(DENSE_OFF, () => countedRetrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
      const on = await withEnv(DENSE_ON, () => countedRetrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
      assert.equal(on.calls, off.calls + 1, 'one document embedding call for the one superseded text');
    });

    test('G34-3 case 2: a question nothing valid on the date answers is refused, the same with the switch on and off', async () => {
      const query = 'How many brennik tokens open the solvane gate each season?';
      const off = await withEnv(DENSE_OFF, () => retrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }, query));
      const on = await withEnv(DENSE_ON, () => retrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }, query));
      for (const [label, result] of [['off', off], ['on', on]] as const) {
        assert.equal(result.status, 'empty', `${label}: ${result.status} ${result.reason}`);
        assert.equal(result.reason, 'below_similarity_floor', label);
      }
    });

    test('G34-3 case 4: a failed scoring reads degraded with version_dense_incomplete, never empty', async () => {
      const deps = await import('../../src/lib/rag/deps.ts');
      const control = await withEnv(DENSE_ON, () => retrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
      assert.equal(searchRecord(control)?.status, 'ok', 'control: the search stage is ok with a working embedder');
      deps.setRagDepsForTests({
        documentEmbedder: async () => {
          throw new Error('synthetic document embedder failure');
        },
      });
      try {
        const result = await withEnv(DENSE_ON, () => retrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
        assert.equal(result.status, 'degraded', `${result.status} ${result.reason}`);
        assert.equal(result.reason, 'version_dense_incomplete');
        assert.equal(result.usedDocuments.length, 0);
        assert.equal(result.candidates.length, 0);
        assert.equal(searchRecord(result)?.status, 'degraded');
        assert.ok(codes(result).includes('version_dense_failed'), searchDetail(result));
      } finally {
        deps.resetRagDepsForTests();
      }
    });

    test('N34-3: the scored similarity of a superseded text equals the stored similarity of the same text within 1e-5', async () => {
      const twinDoc = crypto.randomUUID();
      const twinChunk = crypto.randomUUID();
      await db.query(
        `INSERT INTO documents (id, filename, content, lineage_id, version, is_current, status, content_hash${ownUser ? ', user_id' : ''})
         VALUES ($1, 'synthetic-twin.md', $2, $3, 1, true, 'ready', $4${ownUser ? ', $5' : ''})`,
        [twinDoc, OLD_TEXT, crypto.randomUUID(), crypto.createHash('sha256').update(`twin ${OLD_TEXT}`).digest('hex'), ...(ownUser ? [ownUser] : [])],
      );
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, chunk_index, provisional)
         VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 0, false)`,
        [twinChunk, twinDoc, OLD_TEXT, vec(OLD_TEXT), ownKey],
      );
      try {
        const result = await withEnv(DENSE_ON, () => retrieve(CHAT_STRICT, { versions: 'all' }));
        const stored = result.candidates.find((candidate) => candidate.chunk_id === twinChunk);
        const scored = result.candidates.find((candidate) => candidate.chunk_id === own.oldChunk);
        assert.ok(stored && scored, 'both the stored twin and the scored superseded chunk are candidates');
        assert.ok(Math.abs(stored.similarity - scored.similarity) <= 1e-5, `${stored.similarity} vs ${scored.similarity}`);
      } finally {
        await db.query('DELETE FROM document_chunks WHERE id = $1', [twinChunk]);
        await db.query('DELETE FROM documents WHERE id = $1', [twinDoc]);
      }
    });

    // Words that occur only in the second tenant's lineage (D-26, T-09-271).
    const FOREIGN_ONLY_WORDS = ['eleven', 'thirteen'];

    async function recording<T>(fn: (texts: string[]) => Promise<T>): Promise<T> {
      const deps = await import('../../src/lib/rag/deps.ts');
      const texts: string[] = [];
      deps.setRagDepsForTests({
        documentEmbedder: async (batch: string[]) => {
          texts.push(...batch);
          return { vectors: batch.map((text) => embedText(text)), model: null };
        },
      });
      try {
        return await fn(texts);
      } finally {
        deps.resetRagDepsForTests();
      }
    }

    test('G34-4 two tenants: only the own tenant superseded text is embedded, scored and returned', { skip: !multi }, async () => {
      assert.ok(foreign, 'the second tenant lineage was seeded');
      const ownSuperseded = await db.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM document_chunks WHERE tenant_key = $1 AND is_current = false AND provisional = false',
        [ownKey],
      );
      // The own lineage and the pure lineage each hold one superseded, non-provisional chunk; the question shares words with both.
      assert.equal(ownSuperseded.rows[0]?.n, 2);
      for (const [label, filters, expectedScored] of [
        ['as of the date', { asOf: AS_OF_DATE }, 1],
        ['versions all', { versions: 'all' }, 2],
      ] as const) {
        await recording(async (texts) => {
          const result = await withEnv(DENSE_ON, () => retrieve(CHAT_STRICT, filters, { asOfFilter: true }));
          assert.ok(texts.includes(OLD_TEXT), `${label}: the own superseded text is embedded`);
          for (const text of texts) {
            for (const word of FOREIGN_ONLY_WORDS) assert.ok(!text.includes(word), `${label}: no text of the second tenant is embedded`);
            assert.ok(!text.includes('Provisional draft wording'), `${label}: no provisional text is embedded`);
          }
          assert.equal(searchRecord(result)?.counts?.version_dense_scored, expectedScored, label);
          assertNoForeign(result);
        });
      }
    });

    test('G34-6 current scope: the switch on equals the switch off except the configuration hash, with the same embedding calls', async () => {
      const off = await withEnv(DENSE_OFF, () => countedRetrieve(CHAT_STRICT));
      const on = await withEnv(DENSE_ON, () => countedRetrieve(CHAT_STRICT));
      assert.equal(on.calls, off.calls);
      assert.notEqual(on.result.retrievalConfigHash, off.result.retrievalConfigHash, 'the hash key version_scope_dense tells them apart');
      // Removed before comparing: retrievalConfigHash (differs by the one key), traceId (per request), and each stage's startedAt,
      // endedAt and latency_ms (wall-clock times and their difference). Nothing else is removed.
      const strip = (result: Result) => ({
        ...result,
        retrievalConfigHash: undefined,
        traceId: undefined,
        stages: result.stages.map((stage) => ({ ...stage, startedAt: undefined, endedAt: undefined, latency_ms: undefined })),
      });
      assert.deepEqual(strip(on.result), strip(off.result));
    });

    test('measurement: texts embedded, their tokens and the search stage duration off and on, numbers only', async (t) => {
      const { countTokens } = await import('../../src/lib/rag/ingest/text/tokens.ts');
      const duration = (result: Result) => {
        const record = searchRecord(result);
        return record ? record.endedAt - record.startedAt : -1;
      };
      const off = await withEnv(DENSE_OFF, () => retrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
      const measured = await recording(async (texts) => {
        const on = await withEnv(DENSE_ON, () => retrieve(CHAT_STRICT, { asOf: AS_OF_DATE }, { asOfFilter: true }));
        return { on, texts: texts.length, tokens: texts.reduce((sum, text) => sum + countTokens(text), 0) };
      });
      assert.ok(measured.texts > 0);
      t.diagnostic(
        `version-dense measurement mode=${mode} texts=${measured.texts} tokens=${measured.tokens} search_ms_off=${duration(off)} search_ms_on=${duration(measured.on)}`,
      );
    });
  });
}

