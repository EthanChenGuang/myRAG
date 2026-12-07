import { after, afterEach, before, describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { createFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS, createTwoTenantDatabase } from '../../eval/harness/two-tenant.mts';
import type { TenantScope } from '@/lib/rag/tenant/scope';

/**
 * Plan 09-12 (CAP-07, D-12, D-19, D-39): an ingest through the unified pipeline writes each chunk's reference keys to the key store of
 * plan 09-07, built from its stored section path in the pattern worker. The deployment mode is bound per process: without
 * REFERENCE_KEYS_INGEST_MODE this file runs the multi-tenant cases and starts itself once more for the single-tenant run. Documents,
 * units, names and patterns are invented neutral nouns.
 */

type Row = Record<string, unknown>;

const MODE: DeploymentMode = process.env.REFERENCE_KEYS_INGEST_MODE === 'single-tenant' ? 'single-tenant' : 'multi-tenant';
const MULTI = MODE === 'multi-tenant';
const ADMIN = '00000000-0000-4000-8000-0000000912a1';
const ATTRIBUTE = 'ferrow_key';
const DOC_KEY_RAW = 'Ferrow Key';
const DOC_KEY = 'ferrow key';

const RULES = {
  key_template: '{doc}/{block}/{item}',
  document_key_attribute: ATTRIBUTE,
  unit_patterns: [
    { name: 'Block heading', pattern: '^Block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'Item heading', pattern: '^Item (?<item>[0-9][0-9.]*)', flags: 'u' },
  ],
  reference_patterns: [
    { name: 'Item of block', pattern: 'item (?<item>[0-9][0-9.]*) of block (?<block>[0-9][0-9.]*)(?: of the (?<doc>[A-Z][a-z]+ Guide))?', flags: 'iu' },
  ],
};

const passage = (seed: string) => `The ${seed} passage holds ordinary neutral sentences that describe a plain process in several careful steps.`;

function documentText(label: string, cite = ''): string {
  return [
    `# Ferrow Handbook ${label}`,
    '',
    passage(`${label} opening`),
    '',
    '## Block 1',
    '',
    passage(`${label} first block`),
    '',
    '## Block 2',
    '',
    `${passage(`${label} second block`)}${cite}`,
    '',
    '### Item 2.1',
    '',
    passage(`${label} item`),
    '',
  ].join('\n');
}

/** The held unit path the rules give a stored section path: Block and Item headings only, in template order. */
function expectedUnitPath(sectionPath: readonly string[]): string[] {
  const block = sectionPath.map((element) => /^Block ([0-9][0-9.]*)/u.exec(element)?.[1]).find(Boolean);
  const item = sectionPath.map((element) => /^Item ([0-9][0-9.]*)/u.exec(element)?.[1]).find(Boolean);
  return [...(block ? [`block=${block}`] : []), ...(item ? [`item=${item}`] : [])];
}

if (MULTI) {
  test('the single-tenant run passes in its own process', async () => {
    const { spawnSync } = await import('node:child_process');
    // Without NODE_TEST_CONTEXT the child is a test run of its own, not a file of this run.
    const { NODE_TEST_CONTEXT: _context, ...env } = process.env;
    const child = spawnSync(process.execPath, ['--import', 'tsx', '--test', path.resolve('tests/rag-e2e/reference-keys-ingest.test.mts')], {
      env: { ...env, REFERENCE_KEYS_INGEST_MODE: 'single-tenant' },
      encoding: 'utf8',
      timeout: 600_000,
    });
    const summary = `${child.stdout ?? ''}\n${child.stderr ?? ''}`;
    assert.equal(child.status, 0, summary.slice(-4000));
    assert.match(summary, /# pass [1-9]/);
    assert.match(summary, /# fail 0/);
  });
}

describe(`reference keys at ingestion (${MODE})`, () => {
  let db: PGlite;
  let edge: FakeEdge;
  let ingestModule: typeof import('@/lib/rag/ingest');
  let ingestDeps: typeof import('@/lib/rag/ingest/deps');
  let ingestConfig: typeof import('@/lib/rag/ingest/config');
  let objectStoreModule: typeof import('@/lib/rag/ingest/object-store');
  let ragDeps: typeof import('@/lib/rag/deps');
  let scopeModule: typeof import('@/lib/rag/tenant/scope');
  let loadModule: typeof import('@/lib/rag/references/load');
  let buildModule: typeof import('@/lib/rag/references/build');
  let aliasesModule: typeof import('@/lib/rag/terminology/aliases');
  let paramsModule: typeof import('@/lib/rag/references/params');
  let workerModule: typeof import('@/lib/rag/identifiers/probe-worker');
  let referenceKeys: 'true' | 'false' = 'true';
  let workerStarts = 0;

  const tenantA = MULTI ? `u:${TWO_TENANT_IDS.userA}` : 's:default';
  const actorA = MULTI ? TWO_TENANT_IDS.userA : ADMIN;
  const rows = async (sql: string, params: unknown[] = []): Promise<Row[]> => (await db.query<Row>(sql, params)).rows;
  const scopeA = (): TenantScope => (MULTI ? scopeModule.mintScope('personal', TWO_TENANT_IDS.userA, null) : scopeModule.mintScope('single', null, null));
  const rpcCalls = (name: string): number => edge.calls.filter((call) => call.path.endsWith(`/rpc/${name}`)).length;

  const upload = (scope: TenantScope, sourceKey: string, text: string, attributes?: Record<string, string>) =>
    ingestModule.ingest({
      scope,
      source: 'config_upload',
      sourceKey,
      text,
      filename: `${sourceKey.replace(/\//g, '-')}.md`,
      mimeType: 'text/markdown',
      ...(attributes ? { attributes } : {}),
      signal: new AbortController().signal,
    });

  const keysOf = (documentId: unknown) =>
    rows('SELECT chunk_id, role, ordinal, doc_key, unit_path, tenant_key FROM rag_reference_keys WHERE document_id = $1 ORDER BY chunk_id, role, ordinal', [documentId]);
  const chunksOf = (documentId: unknown) => rows('SELECT id, section_path, xmin::text AS xmin FROM document_chunks WHERE document_id = $1 ORDER BY id', [documentId]);

  before(async () => {
    const emptyCorpus = fs.mkdtempSync(path.join(os.tmpdir(), 'reference-keys-ingest-'));
    try {
      db = MULTI
        ? (await createTwoTenantDatabase({ corpusDir: emptyCorpus })).db
        : (await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: emptyCorpus })).db;
    } finally {
      fs.rmdirSync(emptyCorpus);
    }
    edge = await startFakeEdge({ db });
    Object.assign(process.env, fixtureProcessEnv(edge.url));
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = MODE;
    process.env.MYRAG_DEPLOYMENT_MODE = MODE;
    ingestModule = await import('@/lib/rag/ingest');
    ingestDeps = await import('@/lib/rag/ingest/deps');
    ingestConfig = await import('@/lib/rag/ingest/config');
    objectStoreModule = await import('@/lib/rag/ingest/object-store');
    ragDeps = await import('@/lib/rag/deps');
    scopeModule = await import('@/lib/rag/tenant/scope');
    loadModule = await import('@/lib/rag/references/load');
    buildModule = await import('@/lib/rag/references/build');
    aliasesModule = await import('@/lib/rag/terminology/aliases');
    paramsModule = await import('@/lib/rag/references/params');
    workerModule = await import('@/lib/rag/identifiers/probe-worker');
    objectStoreModule.setObjectStoreForTests((await import('../helpers/fake-object-store')).createFakeObjectStore());
    ingestConfig.resetIngestConfigForTests();
    ingestDeps.setIngestDepsForTests({
      ingestEnv: () => ({ RAG_INGEST_PIPELINE: 'unified', RAG_EMBEDDING_PROFILES: 'off', RAG_DOC_ATTRIBUTES: 'true' }),
      embedDocuments: async (texts) => texts.map((text, index) => Array.from({ length: 1536 }, (_, i) => (i === (text.length + index) % 1536 ? 1 : 0))),
    });
    ragDeps.setRagDepsForTests({ ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: referenceKeys }) });
    const { Worker } = await import('node:worker_threads');
    workerModule.setPatternWorkerFactoryForTests((source, options) => {
      workerStarts += 1;
      return new Worker(source, options);
    });

    // An admin of tenant A seeds the tenant rule data through the admin functions (plan 09-06), as the admin routes would: in multi-tenant
    // mode an operator admin administers its own personal tenant, so tenant A's user is that admin.
    if (!MULTI) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [ADMIN, 'reference-admin@example.invalid']);
    await db.query('INSERT INTO admin_users (id) VALUES ($1)', [actorA]);
    await db.query(
      `SELECT * FROM rag_attribute_definition_upsert(p_actor => $1, p_tenant_key => $2, p_key => $3, p_type => 'code',
        p_filterable => false, p_in_header => false, p_in_identifier_index => false, p_soft => false)`,
      [actorA, tenantA, ATTRIBUTE],
    );
    await db.query('SELECT * FROM rag_reference_rule_set_upsert(p_actor => $1, p_tenant_key => $2, p_rules => $3::jsonb)', [actorA, tenantA, JSON.stringify(RULES)]);
  });

  afterEach(() => {
    mock.restoreAll();
    loadModule.resetReferenceRulesCacheForTests();
  });

  after(async () => {
    workerModule?.setPatternWorkerFactoryForTests(null);
    objectStoreModule?.resetObjectStoreForTests();
    ingestDeps?.resetIngestDepsForTests();
    ingestConfig?.resetIngestConfigForTests();
    ragDeps?.resetRagDepsForTests();
    await edge?.close();
    await db?.close();
  });

  test('switch effective: one held key per chunk under a matched heading and one state row with the document stamp', async () => {
    referenceKeys = 'true';
    const result = await upload(scopeA(), 'refs/one', documentText('one'), { [ATTRIBUTE]: DOC_KEY_RAW });
    assert.equal(result.status, 'ready', JSON.stringify(result));
    assert.deepEqual(result.warnings.filter((warning) => warning.startsWith('index_') || warning.startsWith('reference_')), []);

    const chunks = await chunksOf(result.documentId);
    const expected = chunks
      .map((chunk) => ({ chunk_id: chunk.id, unit_path: expectedUnitPath(chunk.section_path as string[]) }))
      .filter((entry) => entry.unit_path.length > 0);
    assert.ok(expected.length >= 3, `three headed parts give held keys: ${JSON.stringify(chunks.map((chunk) => chunk.section_path))}`);
    const keys = await keysOf(result.documentId);
    assert.deepEqual(
      keys.filter((key) => key.role === 'holds').map((key) => ({ chunk_id: key.chunk_id, unit_path: key.unit_path })),
      expected,
    );
    for (const key of keys.filter((row) => row.role === 'holds')) {
      assert.equal(key.doc_key, DOC_KEY);
      assert.equal(key.ordinal, 0);
      assert.equal(key.tenant_key, tenantA);
    }

    const loaded = await loadModule.loadReferenceRules(scopeA(), { withAliases: true, client: ingestDeps.getIngestDeps().db() as never });
    assert.equal(loaded.kind, 'rules');
    if (loaded.kind !== 'rules') return;
    const terminology = await aliasesModule.getTerminologyAliasMap(scopeA(), { client: ingestDeps.getIngestDeps().db() as never });
    const stamp = buildModule.documentReferenceStamp(
      buildModule.tenantReferenceStamp({
        version: loaded.version,
        rulesDigest: loaded.rulesDigest,
        aliasesDigest: loaded.aliasesDigest,
        terminologyVersion: terminology.version,
        paramsVersion: paramsModule.referenceKeysParamsVersion(),
      }),
      DOC_KEY,
    );
    const state = await rows('SELECT stamp, held_keys, tenant_key FROM rag_reference_key_state WHERE document_id = $1', [result.documentId]);
    assert.deepEqual(state, [{ stamp, held_keys: expected.length, tenant_key: tenantA }]);
  });

  test('the indexer updates no chunk row: a re-index leaves every xmin as it was and writes the same keys', async () => {
    referenceKeys = 'true';
    const [document] = await rows("SELECT id FROM documents WHERE tenant_key = $1 AND source_key = 'refs/one' AND is_current", [tenantA]);
    assert.ok(document?.id, 'the document of the first case exists');
    const before = await chunksOf(document.id);
    const keysBefore = await keysOf(document.id);
    const { indexDocumentForLookup } = await import('@/lib/rag/ingest/write-indexers');
    const { createIngestWriter } = await import('@/lib/rag/ingest/writer');
    const signal = new AbortController().signal;
    const writer = createIngestWriter({ db: ingestDeps.getIngestDeps().db() as never, scope: scopeA(), signal });
    const report = await indexDocumentForLookup({ writer, scope: scopeA(), documentId: String(document.id), tables: false, identifiers: false, references: true, signal });
    assert.deepEqual(report.warnings, []);
    assert.equal(report.references?.outcome, 'built');
    assert.deepEqual(await chunksOf(document.id), before, 'no chunk row changed');
    assert.deepEqual(await keysOf(document.id), keysBefore);
  });
});
