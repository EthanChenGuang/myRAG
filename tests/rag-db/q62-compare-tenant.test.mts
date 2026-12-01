import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import type { PGlite } from '@electric-sql/pglite';
import { buildIngestFixtureDatabase } from '../../eval/harness/ingest-mode.mts';
import { createFixtureDatabase, type FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';

/**
 * Plan 06.2-57 (G-A, D-45): the fourth isolated fixture tenant, the compare tenant. These tests read database rows, the scope
 * vocabulary and the sub-question filter context only; they run no search, no retrieval and no eval route against the compare tenant.
 */
const ROOT = process.cwd();
const CORPUS_DIR = path.join(ROOT, 'eval/fixtures/corpus');
const COMPARE_DIR = path.join(ROOT, 'eval/fixtures/q62-compare-corpus');
const PRECHUNKED_GOLDEN = path.join(ROOT, 'eval/fixtures/golden.jsonl');
const ARM_CONFIG = path.join(ROOT, 'eval/config/runs/q62-vs-subq-filters.json');
const BASE_CONFIG = path.join(ROOT, 'eval/config/runs/q62-subq-filters.json');
const COMPARE_USER_ID = '00000000-0000-4000-8000-0000000006d2';
const EVAL_SECRET = 'q62-compare-tenant-eval-secret-000000000';
const COMPARE_FILE = /^q62c-(sheet-[a-z]+-[a-z]+|rules-[a-z]+)\.(zh|en|it)\.md$/;
const LANGUAGES = ['zh', 'en', 'it'] as const;
const BOOKS = ['tarn', 'wessel', 'yarrow'] as const;
const LABELS = ['Unit Heron', 'Unit Ibex', 'Zone Arden', 'Zone Brevik', 'Zone Calder'];

interface IsolatedTenant {
  db: PGlite;
  tenantKey: string;
  userId: string | null;
  documentIds: Map<string, string>;
  filenames: string[];
}

interface CompareFixture extends FixtureDatabase {
  q62Tenant?: IsolatedTenant;
  dominantLanguageTenant?: IsolatedTenant;
  q62CompareTenant?: IsolatedTenant;
}

interface Manifest {
  vocabulary: Array<{ dimension: string; value: string; label: string }>;
  document_scopes: Record<string, string[]>;
  effective_dates: Record<string, { from: string | null; to: string | null }>;
}

const manifest = (): Manifest => JSON.parse(fs.readFileSync(path.join(COMPARE_DIR, 'manifest.json'), 'utf8')) as Manifest;
const scopePairs = () =>
  manifest()
    .vocabulary.map((entry) => `${entry.dimension}:${entry.value}`)
    .sort();
const tenantKeyOf = (deploymentMode: 'single-tenant' | 'multi-tenant') => (deploymentMode === 'multi-tenant' ? `u:${COMPARE_USER_ID}` : 's:default');

async function count(db: PGlite, sql: string, params: unknown[] = []): Promise<number> {
  const result = await db.query<{ n: number }>(sql, params);
  return result.rows[0]?.n ?? -1;
}

interface VersionRow {
  id: string;
  version: number;
  is_current: boolean;
  status: string;
  superseded_by: string | null;
  lineage_id: string | null;
  effective_from: string | null;
  effective_to: string | null;
}

async function assertCompareTenant(fixture: CompareFixture, tenantKey: string): Promise<void> {
  const tenant = fixture.q62CompareTenant;
  assert.ok(tenant, 'the build exposes its compare tenant');
  assert.equal(tenant.tenantKey, tenantKey);
  const docs = await tenant.db.query<{ filename: string; status: string; tenant_key: string; scopes: string[] | null }>(
    'SELECT filename, status, tenant_key, scopes FROM documents ORDER BY filename, version',
  );
  assert.equal(docs.rows.length, 36, 'the compare tenant holds its 36 document rows');
  for (const row of docs.rows) {
    assert.match(row.filename, COMPARE_FILE);
    assert.equal(row.status, 'ready', row.filename);
    assert.equal(row.tenant_key, tenantKey, row.filename);
    assert.deepEqual([...(row.scopes ?? [])].sort(), [...(manifest().document_scopes[row.filename] ?? [])].sort(), `${row.filename} scopes`);
  }

  // The 18 sheets and every chunk of them carry their two scope tags.
  const sheets = Object.keys(manifest().document_scopes);
  assert.equal(sheets.length, 18);
  for (const filename of sheets) {
    const stats = await tenant.db.query<{ n: number; tagged: number; scopes: string[] }>(
      `SELECT count(*)::int AS n, count(*) FILTER (WHERE c.scopes = d.scopes)::int AS tagged, max(d.scopes::text)::text[] AS scopes
         FROM document_chunks c JOIN documents d ON d.id = c.document_id WHERE d.filename = $1`,
      [filename],
    );
    const row = stats.rows[0];
    assert.ok(row && row.n > 0, `${filename} has chunks`);
    assert.equal(row.tagged, row.n, `${filename}: every chunk carries the document's scope tags`);
    assert.equal(row.scopes.length, 2, `${filename}: two scope tags`);
  }

  // Per language and book: two versions of one lineage, v1 superseded by v2, effective dates as in the manifest on documents and chunks.
  for (const language of LANGUAGES) {
    for (const book of BOOKS) {
      const filename = `q62c-rules-${book}.${language}.md`;
      const rows = await tenant.db.query<VersionRow>(
        `SELECT id::text, version, is_current, status, superseded_by::text, lineage_id::text, effective_from::text, effective_to::text
           FROM documents WHERE filename = $1 AND tenant_key = $2 ORDER BY version`,
        [filename, tenantKey],
      );
      assert.equal(rows.rows.length, 2, `${filename}: two versions`);
      const [older, newer] = rows.rows as [VersionRow, VersionRow];
      assert.deepEqual([older.version, newer.version], [1, 2], filename);
      assert.ok(older.lineage_id && older.lineage_id === newer.lineage_id, `${filename}: one lineage`);
      const dates = (version: number) => manifest().effective_dates[`${language}/q62c-rules-${book}.v${version}.${language}.md`];
      assert.deepEqual(
        { current: older.is_current, status: older.status, supersededBy: older.superseded_by, from: older.effective_from, to: older.effective_to },
        { current: false, status: 'ready', supersededBy: newer.id, from: dates(1)?.from, to: dates(1)?.to },
        `${filename}: v1 is superseded by v2`,
      );
      assert.deepEqual(
        { current: newer.is_current, status: newer.status, supersededBy: newer.superseded_by, from: newer.effective_from, to: newer.effective_to },
        { current: true, status: 'ready', supersededBy: null, from: dates(2)?.from, to: dates(2)?.to },
        `${filename}: v2 is current`,
      );
      for (const row of [older, newer]) {
        const chunks = await tenant.db.query<{ n: number; dated: number; current: number }>(
          `SELECT count(*)::int AS n,
                  count(*) FILTER (WHERE c.effective_from IS NOT DISTINCT FROM d.effective_from AND c.effective_to IS NOT DISTINCT FROM d.effective_to)::int AS dated,
                  count(*) FILTER (WHERE c.is_current)::int AS current
             FROM document_chunks c JOIN documents d ON d.id = c.document_id WHERE d.id = $1::uuid`,
          [row.id],
        );
        const stats = chunks.rows[0];
        assert.ok(stats && stats.n > 0, `${filename} v${row.version} has chunks`);
        assert.equal(stats.dated, stats.n, `${filename} v${row.version}: every chunk carries the effective dates`);
        assert.equal(stats.current, row.is_current ? stats.n : 0, `${filename} v${row.version}: chunk currency follows the document`);
      }
    }
  }

  const vocabulary = await tenant.db.query<{ dimension: string; value: string; label: string; active: boolean }>(
    'SELECT dimension, value, label, active FROM public.rag_scope_vocabulary WHERE tenant_key = $1 ORDER BY label',
    [tenantKey],
  );
  assert.deepEqual(
    vocabulary.rows.map((row) => row.label),
    LABELS,
    'the scope vocabulary holds the five labels',
  );
  assert.ok(vocabulary.rows.every((row) => row.active), 'the five values are active');
  assert.deepEqual(vocabulary.rows.map((row) => `${row.dimension}:${row.value}`).sort(), scopePairs());

  assert.equal(await count(tenant.db, "SELECT count(*)::int AS n FROM documents WHERE filename NOT LIKE 'q62c-%'"), 0, 'the compare tenant holds no other document');
  assert.equal(await count(fixture.db, "SELECT count(*)::int AS n FROM documents WHERE filename LIKE 'q62c-%'"), 0, 'the main tenant holds no compare document');
}

async function closeFixture(fixture: CompareFixture | undefined): Promise<void> {
  if (!fixture) return;
  for (const tenant of [fixture.q62Tenant, fixture.dominantLanguageTenant, fixture.q62CompareTenant]) await tenant?.db.close().catch(() => undefined);
  await fixture.edge?.close().catch(() => undefined);
  await fixture.db.close().catch(() => undefined);
}

describe('prechunked mode: the compare tenant beside the main, q62 and dominant-language tenants', () => {
  const fixtures: CompareFixture[] = [];

  after(async () => {
    for (const fixture of fixtures) await closeFixture(fixture);
  });

  for (const deploymentMode of ['single-tenant', 'multi-tenant'] as const) {
    test(`${deploymentMode}: the compare tenant holds its 36 documents, scope tags, versions and vocabulary; no other tenant holds one`, async () => {
      const fixture = (await createFixtureDatabase({
        deploymentMode,
        corpusDir: CORPUS_DIR,
        fixtureMode: 'prechunked',
        q62: true,
        dominantLanguage: true,
        q62Compare: true,
      } as Parameters<typeof createFixtureDatabase>[0])) as CompareFixture;
      fixtures.push(fixture);
      await assertCompareTenant(fixture, tenantKeyOf(deploymentMode));
      assert.ok(fixture.q62Tenant && fixture.dominantLanguageTenant, 'the q62 and dominant-language tenants load beside it');
      for (const other of [fixture.q62Tenant, fixture.dominantLanguageTenant]) {
        assert.equal(await count(other.db, "SELECT count(*)::int AS n FROM documents WHERE filename LIKE 'q62c-%'"), 0, 'no compare document elsewhere');
      }
      if (deploymentMode === 'multi-tenant') {
        const keys = new Set([fixture.q62Tenant.tenantKey, fixture.dominantLanguageTenant.tenantKey, fixture.q62CompareTenant?.tenantKey]);
        assert.equal(keys.size, 3, 'each isolated tenant has its own tenant key');
      }
    });
  }

  test('a fixture built without the compare option holds no compare tenant and keeps its corpus hash', async () => {
    const plain = (await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: CORPUS_DIR, fixtureMode: 'prechunked' })) as CompareFixture;
    fixtures.push(plain);
    assert.equal(plain.q62CompareTenant, undefined);
    assert.equal(await count(plain.db, "SELECT count(*)::int AS n FROM documents WHERE filename LIKE 'q62c-%'"), 0);
    const withCompare = (await createFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir: CORPUS_DIR,
      fixtureMode: 'prechunked',
      q62Compare: true,
    } as Parameters<typeof createFixtureDatabase>[0])) as CompareFixture;
    fixtures.push(withCompare);
    assert.ok(withCompare.q62CompareTenant, 'the option loads the compare tenant');
    assert.notEqual(withCompare.corpusSha256, plain.corpusSha256, 'the compare corpus enters the hash only when loaded');
  });

  test('a run whose items carry no q62_compare tag never loads the compare tenant (main-tenant item only)', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'q62-compare-untagged-'));
    try {
      const line = fs
        .readFileSync(PRECHUNKED_GOLDEN, 'utf8')
        .split('\n')
        .find((entry) => entry.trim() !== '' && (JSON.parse(entry) as { category: string }).category === 'general');
      assert.ok(line);
      const golden = path.join(tmp, 'golden.jsonl');
      fs.writeFileSync(golden, `${line}\n`);
      const out = path.join(tmp, 'out');
      const run = spawnSync(process.execPath, ['--import', 'tsx', 'eval/harness/run-smoke.mts', '--golden', golden, '--no-gate', '--out', out], {
        cwd: ROOT,
        encoding: 'utf8',
        timeout: 900_000,
        env: { ...process.env },
      });
      assert.equal(run.status, 0, `run-smoke failed: ${run.stderr.slice(-2000)}`);
      const manifestJson = JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8')) as { corpus_sha256: string };
      const plain = (await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: CORPUS_DIR, fixtureMode: 'prechunked' })) as CompareFixture;
      fixtures.push(plain);
      assert.equal(manifestJson.corpus_sha256, plain.corpusSha256, 'the run loaded no isolated tenant');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('ingest mode: the compare tenant loads through ingest(); the scope vocabulary reaches the sub-question filter context', () => {
  let multi: CompareFixture | undefined;
  let single: CompareFixture | undefined;

  // The single-tenant build comes first: the app modules keep the edge URL they saw first, and the wiring check serves that edge.
  before(async () => {
    single = (await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir: CORPUS_DIR,
      processEnv: { RAG_EVAL_SECRET: EVAL_SECRET },
      q62Compare: true,
    } as Parameters<typeof buildIngestFixtureDatabase>[0])) as CompareFixture;
    multi = (await buildIngestFixtureDatabase({
      deploymentMode: 'multi-tenant',
      corpusDir: CORPUS_DIR,
      includeTypedFixtures: false,
      processEnv: { RAG_EVAL_SECRET: EVAL_SECRET },
      q62Compare: true,
    } as Parameters<typeof buildIngestFixtureDatabase>[0])) as CompareFixture;
  });

  after(async () => {
    await closeFixture(multi);
    await closeFixture(single);
  });

  test('multi-tenant: the compare tenant holds its 36 documents, scope tags, versions and vocabulary; the main tenant none', async () => {
    assert.ok(multi);
    await assertCompareTenant(multi, tenantKeyOf('multi-tenant'));
  });

  test('single-tenant: the compare tenant holds its 36 documents, scope tags, versions and vocabulary; the main tenant none', async () => {
    assert.ok(single);
    await assertCompareTenant(single, tenantKeyOf('single-tenant'));
  });

  test('wiring: under the arm configuration scope tags are on and the filter context holds the five values; under the base configuration none', async () => {
    assert.ok(single);
    const { loadRunConfig } = await import('../../eval/harness/run-config.mts');
    const { prepareInProcessEval } = await import('../../eval/harness/run-eval.mts');
    const arm = loadRunConfig(ARM_CONFIG);
    const base = loadRunConfig(BASE_CONFIG);
    assert.equal(arm.env.RAG_SCOPE_TAGS, 'true');
    assert.equal(base.env.RAG_SCOPE_TAGS, undefined);
    const session = await prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      fixtureMode: 'ingest',
      ingestFixture: single,
      q62Compare: true,
      envOverrides: arm.env,
    } as Parameters<typeof prepareInProcessEval>[0]);
    try {
      const compare = (session as { q62CompareTenant?: IsolatedTenant }).q62CompareTenant;
      assert.ok(compare, 'the session holds the compare tenant');
      const onSwitch = (session as { resetCompareTenantCaches?: () => void }).resetCompareTenantCaches;
      assert.ok(onSwitch, 'the session resets the per-tenant-key caches when it serves the compare tenant');
      const { withIsolatedTenant } = await import('../../eval/harness/q62-fixtures.mts');
      const { loadRagConfig } = await import('../../src/lib/rag/config.ts');
      const { getRagDeps } = await import('../../src/lib/rag/deps.ts');
      const { subqFilterContextFor } = await import('../../src/lib/rag/query/run-layer.ts');
      const { loadTenantVocabulary } = await import('../../src/lib/rag/query/tenant-vocabulary.ts');
      const { mintScope } = await import('../../src/lib/rag/tenant/scope.ts');
      const scope = mintScope('single', null, null);
      const signal = new AbortController().signal;
      const contextFor = (scopeTags: boolean) => subqFilterContextFor({ scope, scopeTags, base: undefined, vocabCap: 50, signal });

      const armConfig = loadRagConfig(getRagDeps().ragEnv());
      assert.equal(armConfig.scopeTags, true, 'the arm configuration reads scope tags on');
      // The main tenant answers to s:default too and has no vocabulary: its read fills the 60 s cache before the compare items run.
      assert.deepEqual((await contextFor(armConfig.scopeTags)).vocabulary.scopes, []);
      const served = await withIsolatedTenant(
        session.edge,
        session.fixtureDb,
        compare,
        async () => ({ context: await contextFor(armConfig.scopeTags), vocabulary: await loadTenantVocabulary(scope, { signal }) }),
        onSwitch,
      );
      assert.deepEqual(served.context.vocabulary.scopes.map((value) => `${value.dimension}:${value.slug}`).sort(), scopePairs());
      assert.deepEqual((served.vocabulary ?? []).map((value) => value.label).sort(), LABELS);

      const { applyFixtureProcessEnv } = await import('../../eval/harness/process-env.mts');
      applyFixtureProcessEnv({ edgeUrl: session.edge.url, deploymentMode: 'single-tenant', extra: { ...base.env } });
      const baseConfig = loadRagConfig(getRagDeps().ragEnv());
      assert.equal(baseConfig.scopeTags, false, 'the base configuration reads scope tags off');
      const baseServed = await withIsolatedTenant(session.edge, session.fixtureDb, compare, () => contextFor(baseConfig.scopeTags), onSwitch);
      assert.deepEqual(baseServed.vocabulary.scopes, [], 'no scope value without scope tags');
    } finally {
      await session.close();
    }
  });
});
