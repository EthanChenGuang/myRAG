import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { capSeedingPlan, stripAsOfFilters } from '../eval/harness/cap-fixtures.mts';
import { loadRunConfig } from '../eval/harness/run-config.mts';

/**
 * Plan 09-29 (D-43, D-19, R9-CTL): the cap tenant's data is seeded only in runs whose run configuration turns the matching switch on,
 * and the as-of key is stripped from the items of runs that leave the filter off. Pure functions first; the PGlite seeding follows.
 */

const REPO_ROOT = path.join(__dirname, '..');
const RUNS_DIR = path.join(REPO_ROOT, 'eval/config/runs');
const CAP_GOLDEN_FILE = path.join(REPO_ROOT, 'eval/fixtures/cap/golden.jsonl');
const MAIN_GOLDEN_FILE = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');

const CAP_RUN_CONFIGS = {
  'cap-all-on': { reference: true, validity: true, asOf: true },
  'cap-keys': { reference: true, validity: false, asOf: false },
  'cap-expansion': { reference: true, validity: false, asOf: false },
  'cap-validity': { reference: false, validity: true, asOf: false },
  'cap-reference': { reference: false, validity: false, asOf: false },
  'cap-as-of': { reference: false, validity: false, asOf: true },
  'cap-layer': { reference: true, validity: true, asOf: true },
  'cap-proposal': { reference: true, validity: true, asOf: true },
} as const;

type Item = { id: string; retrieval_filters?: Record<string, unknown> | null };

function readGolden(file: string): Item[] {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Item);
}

const runEnv = (name: string) => loadRunConfig(path.join(RUNS_DIR, `${name}.json`)).env;

describe('capSeedingPlan', () => {
  test('the plan of every registered cap run configuration', () => {
    expect(Object.keys(CAP_RUN_CONFIGS).sort()).toEqual(
      fs
        .readdirSync(RUNS_DIR)
        .filter((file) => /^cap-.*\.json$/.test(file))
        .map((file) => file.replace(/\.json$/, ''))
        .sort(),
    );
    for (const [name, expected] of Object.entries(CAP_RUN_CONFIGS)) {
      expect(capSeedingPlan(runEnv(name)), name).toEqual({ reference: expected.reference, validity: expected.validity });
    }
  });

  test('an env without the phase switches (the main set) seeds nothing', () => {
    expect(capSeedingPlan(undefined)).toEqual({ reference: false, validity: false });
    expect(capSeedingPlan({})).toEqual({ reference: false, validity: false });
    expect(capSeedingPlan({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' })).toEqual({ reference: false, validity: false });
  });

  test('only the literal true turns a part on', () => {
    expect(capSeedingPlan({ RAG_REFERENCE_KEYS: 'TRUE', RAG_IMPORT_VALIDITY: '1' })).toEqual({ reference: false, validity: false });
    expect(capSeedingPlan({ RAG_REFERENCE_KEYS: 'true' })).toEqual({ reference: true, validity: false });
    expect(capSeedingPlan({ RAG_IMPORT_VALIDITY: 'true' })).toEqual({ reference: false, validity: true });
  });
});

describe('stripAsOfFilters', () => {
  const dated = (asOf: string | null, extra: Record<string, unknown> = {}): Item => ({
    id: 'cap-en-neutral-001',
    retrieval_filters: { as_of: asOf, current_only: true, date_range: null, doc_types: null, ...extra },
  });

  test('with the filter off the as-of key goes and every other key stays, as today', () => {
    const items = [dated('2024-06-15', { languages: ['en'] }), { id: 'plain', retrieval_filters: null }, { id: 'no-filters' }];
    const { items: out, stripped } = stripAsOfFilters(items, { RAG_AS_OF_FILTER: 'false' });
    expect(stripped).toBe(1);
    expect(out[0]?.retrieval_filters).toEqual({ current_only: true, date_range: null, doc_types: null, languages: ['en'] });
    expect(out[1]).toEqual({ id: 'plain', retrieval_filters: null });
    expect(out[2]).toEqual({ id: 'no-filters' });
    expect(items[0]?.retrieval_filters?.as_of, 'the input items are not changed').toBe('2024-06-15');
  });

  test('filters left with only defaults keep the form today has (no key added, none dropped)', () => {
    const { items: out } = stripAsOfFilters([dated('2023-06-15')], undefined);
    expect(out[0]?.retrieval_filters).toEqual({ current_only: true, date_range: null, doc_types: null });
  });

  test('with the filter on the items come back unchanged and nothing is counted', () => {
    const items = [dated('2024-06-15')];
    const result = stripAsOfFilters(items, { RAG_AS_OF_FILTER: 'true' });
    expect(result.stripped).toBe(0);
    expect(result.items).toEqual(items);
  });

  test('a null as-of key is removed and not counted', () => {
    const { items: out, stripped } = stripAsOfFilters([dated(null)], {});
    expect(stripped).toBe(0);
    expect(out[0]?.retrieval_filters).toEqual({ current_only: true, date_range: null, doc_types: null });
  });

  test('per run configuration: the strip count over the cap golden file, and zero on the main set', () => {
    const cap = readGolden(CAP_GOLDEN_FILE);
    const dated = cap.filter((item) => item.retrieval_filters?.as_of).length;
    expect(dated).toBeGreaterThan(0);
    for (const [name, expected] of Object.entries(CAP_RUN_CONFIGS)) {
      const result = stripAsOfFilters(cap, runEnv(name));
      expect(result.stripped, name).toBe(expected.asOf ? 0 : dated);
      expect(result.items.some((item) => item.retrieval_filters?.as_of), name).toBe(expected.asOf);
    }
    const main = readGolden(MAIN_GOLDEN_FILE);
    for (const env of [undefined, runEnv('cap-reference'), runEnv('cap-all-on')]) {
      const result = stripAsOfFilters(main, env);
      expect(result.stripped).toBe(0);
      expect(result.items).toEqual(main);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// PGlite: the seeding in both fixture modes and both deployment modes. Each mode gets its own fake edge and a fresh module registry, so
// the app modules read that mode's environment (they keep what they saw at import time).
// ---------------------------------------------------------------------------------------------------------------------------------

type CapModule = typeof import('../eval/harness/cap-fixtures.mts');
type PgliteModule = typeof import('../eval/harness/pglite-supabase.mts');
type PGliteDb = import('@electric-sql/pglite').PGlite;
type IsolatedTenant = import('../eval/harness/q62-fixtures.mts').IsolatedFixtureTenant;

const PHASE_TABLES = ['rag_reference_rule_sets', 'rag_reference_aliases', 'rag_reference_keys', 'rag_reference_key_state'] as const;
const MODES = ['single-tenant', 'multi-tenant'] as const;

async function tableCounts(db: PGliteDb): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const table of PHASE_TABLES) out[table] = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0]?.n ?? -1;
  return out;
}

async function scalar(db: PGliteDb, sql: string, params: unknown[] = []): Promise<number> {
  return (await db.query<{ n: number }>(sql, params)).rows[0]?.n ?? -1;
}

describe.each(MODES)('cap tenant seeding (%s)', (deploymentMode) => {
  const MANIFEST = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/fixtures/cap-corpus/manifest.json'), 'utf8')) as {
    document_keys: Record<string, string>;
    validity: Record<string, { effective_from: string | null; effective_to: string | null }>;
    units: Array<{ doc_key: string; unit_path: string[] }>;
    reference_file: { rule_set: { document_key_attribute: string }; aliases: unknown[] };
    terminology: unknown[];
  };
  const ATTRIBUTE = MANIFEST.reference_file.rule_set.document_key_attribute;
  let cap: CapModule;
  let fixtures: PgliteModule;
  let edge: import('../eval/harness/fake-edge.mts').FakeEdge;
  let homeDb: PGliteDb;
  let client: import('@/lib/rag/backend/supabase-rpc').RpcClient;
  const open: PGliteDb[] = [];

  beforeAll(async () => {
    vi.resetModules();
    fixtures = await import('../eval/harness/pglite-supabase.mts');
    homeDb = (await fixtures.createEmptyFixtureDatabase({ deploymentMode })).db;
    open.push(homeDb);
    const { startFakeEdge } = await import('../eval/harness/fake-edge.mts');
    edge = await startFakeEdge({ db: homeDb });
    const { applyFixtureProcessEnv } = await import('../eval/harness/process-env.mts');
    applyFixtureProcessEnv({ edgeUrl: edge.url, deploymentMode });
    vi.resetModules();
    cap = await import('../eval/harness/cap-fixtures.mts');
    fixtures = await import('../eval/harness/pglite-supabase.mts');
    const { fixtureAdminClient } = await import('../eval/harness/ingest-fakes.mts');
    client = fixtureAdminClient(edge.url);
  });

  afterAll(async () => {
    await edge?.close().catch(() => undefined);
    for (const db of open) await db.close().catch(() => undefined);
  });

  async function loadPrechunked(name: keyof typeof CAP_RUN_CONFIGS, hooks: Parameters<CapModule['seedCapPrechunkedTenant']>[0]['testHooks'] = {}) {
    const tenant = await cap.loadCapPrechunkedTenant(deploymentMode);
    open.push(tenant.db);
    const counts = await cap.seedCapPrechunkedTenant({ edge, homeDb, tenant, deploymentMode, runEnv: runEnv(name), testHooks: hooks });
    return { tenant, counts };
  }

  async function versionIds(tenant: IsolatedTenant): Promise<Map<string, string>> {
    const { loadCorpus } = await import('../eval/harness/corpus.mts');
    const corpus = loadCorpus(path.join(REPO_ROOT, 'eval/fixtures/cap-corpus'));
    return new Map(corpus.documents.map((doc) => [doc.relpath, tenant.documentIds.get(doc.id) as string]));
  }

  test('prechunked, cap-all-on: definition and key values before the rule set, then tenant data, validity and keys', async () => {
    const order: string[] = [];
    const { tenant, counts } = await loadPrechunked('cap-all-on', { record: (step) => order.push(step) });
    const db = tenant.db;
    expect(order.indexOf('attribute_definition')).toBeLessThan(order.indexOf('rule_set'));
    expect(order.indexOf('document_key_values')).toBeLessThan(order.indexOf('rule_set'));
    expect(order.indexOf('attribute_definition')).toBeLessThan(order.indexOf('document_key_values'));
    expect(order.slice(order.indexOf('rule_set'))).toEqual(['rule_set', 'aliases', 'terminology', 'keys', 'validity']);

    const definition = await db.query<{ type: string }>('SELECT type FROM public.rag_attribute_definitions WHERE tenant_key = $1 AND key = $2', [tenant.tenantKey, ATTRIBUTE]);
    expect(definition.rows.map((row) => row.type)).toEqual(['code']);

    const ids = await versionIds(tenant);
    const { readDocumentAttributes } = await import('@/lib/rag/ingest/attributes/apply');
    edge.useDatabase(db);
    try {
      const keyed = Object.keys(MANIFEST.document_keys);
      const read = await readDocumentAttributes(client, tenant.tenantKey, keyed.map((relpath) => ids.get(relpath) as string), new AbortController().signal);
      expect(read.ok).toBe(true);
      if (!read.ok) return;
      const byId = new Map(read.rows.map((row) => [row.documentId, row.attributes?.[ATTRIBUTE]]));
      for (const relpath of keyed) expect(byId.get(ids.get(relpath) as string), relpath).toBe(MANIFEST.document_keys[relpath]);
      const superseded = await scalar(db, 'SELECT count(*)::int AS n FROM public.documents WHERE NOT is_current AND attributes ? $1', [ATTRIBUTE]);
      expect(superseded).toBe(6);
    } finally {
      edge.useDatabase(homeDb);
    }

    const ruleSets = await db.query('SELECT version FROM public.rag_reference_rule_sets_list($1::uuid, $2)', [cap.CAP_USER_ID, tenant.tenantKey]);
    expect(ruleSets.rows.length).toBe(1);
    const aliases = await db.query('SELECT alias FROM public.rag_reference_aliases_list($1::uuid, $2, NULL, NULL, 1000)', [cap.CAP_USER_ID, tenant.tenantKey]);
    expect(aliases.rows.length).toBe(MANIFEST.reference_file.aliases.length);
    expect(await scalar(db, 'SELECT count(*)::int AS n FROM public.rag_term_entries WHERE layer_key = $1', [tenant.tenantKey])).toBe(MANIFEST.terminology.length);

    for (const [relpath, entry] of Object.entries(MANIFEST.validity)) {
      const row = await db.query<{ effective_from: string | null; effective_to: string | null; effective_dates_origin: string | null }>(
        "SELECT to_char(effective_from, 'YYYY-MM-DD') AS effective_from, to_char(effective_to, 'YYYY-MM-DD') AS effective_to, effective_dates_origin FROM public.documents WHERE id = $1",
        [ids.get(relpath)],
      );
      expect(row.rows[0], relpath).toEqual({ effective_from: entry.effective_from, effective_to: entry.effective_to, effective_dates_origin: 'import' });
    }

    const { loadCorpus } = await import('../eval/harness/corpus.mts');
    for (const doc of loadCorpus(path.join(REPO_ROOT, 'eval/fixtures/cap-corpus')).documents) {
      for (const expected of cap.capChunkSectionPaths(doc)) {
        const stored = await db.query<{ section_path: string[] | null }>('SELECT section_path FROM public.document_chunks WHERE id = $1', [expected.chunkId]);
        expect(expected.sectionPath.length, doc.relpath).toBeGreaterThan(0);
        expect(stored.rows[0]?.section_path, doc.relpath).toEqual(expected.sectionPath);
      }
    }

    const units = new Set(await cap.readCapKeyUnits(db, tenant.tenantKey));
    for (const unit of MANIFEST.units) expect(units.has(`${unit.doc_key}\u0000${unit.unit_path.join('\u0001')}`), unit.doc_key + unit.unit_path.join('/')).toBe(true);
    expect(counts).toMatchObject({
      fixture_mode: 'prechunked',
      rule_sets: 1,
      aliases: MANIFEST.reference_file.aliases.length,
      terminology_rows: MANIFEST.terminology.length,
      document_key_values: Object.keys(MANIFEST.document_keys).length,
      validity_versions: Object.keys(MANIFEST.validity).length,
      key_units_missing: 0,
      unkeyed_documents: 1,
      as_of_stripped: 0,
    });
    expect(counts.key_rows_holds).toBeGreaterThan(0);
    expect(counts.key_rows_cites).toBeGreaterThan(0);
    expect(counts.key_units).toBe(units.size);
  });

  test('prechunked, the rule set saved before the attribute definition is refused with unknown_attribute', async () => {
    await expect(loadPrechunked('cap-all-on', { ruleSetFirst: true })).rejects.toThrow('[Cap Fixtures] reference_file: unknown_attribute');
  });

  test('prechunked, cap-reference: the phase tables stay empty, no attribute, no origin import; section paths are still written', async () => {
    const { tenant, counts } = await loadPrechunked('cap-reference');
    const db = tenant.db;
    expect(await tableCounts(db)).toEqual(Object.fromEntries(PHASE_TABLES.map((table) => [table, 0])));
    expect(await scalar(db, 'SELECT count(*)::int AS n FROM public.rag_attribute_definitions')).toBe(0);
    expect(await scalar(db, "SELECT count(*)::int AS n FROM public.documents WHERE attributes IS NOT NULL AND attributes <> '{}'::jsonb")).toBe(0);
    expect(await scalar(db, "SELECT count(*)::int AS n FROM public.documents WHERE effective_dates_origin = 'import'")).toBe(0);
    expect(await scalar(db, 'SELECT count(*)::int AS n FROM public.rag_term_entries')).toBe(0);
    expect(await scalar(db, 'SELECT count(*)::int AS n FROM public.document_chunks WHERE section_path IS NULL OR cardinality(section_path) = 0')).toBe(0);
    expect(counts).toMatchObject({ rule_sets: 0, aliases: 0, terminology_rows: 0, document_key_values: 0, validity_versions: 0, key_rows_holds: 0, key_rows_cites: 0, key_units: 0 });
  });

  const IMPORT_SKIP_LINE = '[Ingest] effective dates from import; extraction skipped';
  type Upload = { relpath: string; attributes: boolean; importValidity: boolean };

  test('ingest, cap-all-on: rules before the first upload, key and validity on each upload, keys from the indexer, the rebuild finds nothing', async () => {
    const order: string[] = [];
    const uploads: Upload[] = [];
    const logSpy = vi.spyOn(console, 'log');
    let tenant: Awaited<ReturnType<CapModule['loadCapIngestTenant']>>;
    let importSkips = 0;
    try {
      tenant = await cap.loadCapIngestTenant({
        edge,
        homeDb,
        deploymentMode,
        runEnv: runEnv('cap-all-on'),
        testHooks: { record: (step) => order.push(step), upload: (carried) => uploads.push(carried) },
      });
    } finally {
      importSkips = logSpy.mock.calls.filter((call) => call[0] === IMPORT_SKIP_LINE).length;
      logSpy.mockRestore();
    }
    open.push(tenant.db);

    expect(order.slice(0, 5)).toEqual(['attribute_definition', 'rule_set', 'aliases', 'terminology', 'upload']);
    expect(order.filter((step) => step !== 'upload').length, 'the rule data is saved once').toBe(4);
    const keyed = Object.keys(MANIFEST.document_keys);
    expect(uploads.length).toBe(keyed.length + 1);
    for (const upload of uploads) {
      expect(upload.attributes, upload.relpath).toBe(keyed.includes(upload.relpath));
      expect(upload.importValidity, upload.relpath).toBe(MANIFEST.validity[upload.relpath] !== undefined);
    }
    const handbookOrder = uploads.map((upload) => upload.relpath).filter((relpath) => relpath.startsWith('en/cap-orrin-handbook'));
    expect(handbookOrder, 'versions are ingested oldest first').toEqual(['en/cap-orrin-handbook.v1.en.md', 'en/cap-orrin-handbook.v2.en.md', 'en/cap-orrin-handbook.v3.en.md']);
    expect(importSkips, 'no date extraction for a version seeded with validity (G9-B-1)').toBe(Object.keys(MANIFEST.validity).length);

    const db = tenant.db;
    expect(await scalar(db, "SELECT count(*)::int AS n FROM public.documents WHERE effective_dates_origin = 'import'")).toBe(Object.keys(MANIFEST.validity).length);
    expect(tenant.seeding).toMatchObject({
      fixture_mode: 'ingest',
      rule_sets: 1,
      aliases: MANIFEST.reference_file.aliases.length,
      terminology_rows: MANIFEST.terminology.length,
      document_key_values: keyed.length,
      validity_versions: Object.keys(MANIFEST.validity).length,
      key_units_missing: 0,
      rebuild_stale: 0,
      rebuild_without_document_key: 0,
      rebuild_written: 0,
    });
    expect(tenant.seeding.key_rows_holds).toBeGreaterThan(0);

    // C-1: the distinct pairs of document key and unit path equal those of the prechunked load of the same corpus and deployment mode.
    const prechunked = await loadPrechunked('cap-all-on');
    const ingestUnits = await cap.readCapKeyUnits(db, tenant.tenantKey);
    expect(ingestUnits.length).toBeGreaterThan(0);
    expect(ingestUnits).toEqual(await cap.readCapKeyUnits(prechunked.tenant.db, prechunked.tenant.tenantKey));
    expect(tenant.seeding.key_units).toBe(prechunked.counts.key_units);
  });

  test('ingest, cap-reference: nothing of the phase is seeded and no upload carries an attribute or validity', async () => {
    const uploads: Upload[] = [];
    const tenant = await cap.loadCapIngestTenant({ edge, homeDb, deploymentMode, runEnv: runEnv('cap-reference'), testHooks: { upload: (carried) => uploads.push(carried) } });
    open.push(tenant.db);
    expect(uploads.length).toBeGreaterThan(0);
    expect(uploads.filter((upload) => upload.attributes || upload.importValidity)).toEqual([]);
    const db = tenant.db;
    expect(await tableCounts(db)).toEqual(Object.fromEntries(PHASE_TABLES.map((table) => [table, 0])));
    expect(await scalar(db, 'SELECT count(*)::int AS n FROM public.rag_attribute_definitions')).toBe(0);
    expect(await scalar(db, "SELECT count(*)::int AS n FROM public.documents WHERE effective_dates_origin = 'import'")).toBe(0);
    expect(tenant.seeding).toMatchObject({ rule_sets: 0, document_key_values: 0, validity_versions: 0, key_rows_holds: 0, rebuild_written: 0 });
  });

  test('ingest, cap-keys with the document key withheld: no validity is sent and the load stops with reference_keys_incomplete', async () => {
    const uploads: Upload[] = [];
    await expect(
      cap.loadCapIngestTenant({
        edge,
        homeDb,
        deploymentMode,
        runEnv: runEnv('cap-keys'),
        testHooks: { withholdDocumentKey: true, upload: (carried) => uploads.push(carried) },
      }),
    ).rejects.toThrow('[Cap Fixtures] ingest: reference_keys_incomplete');
    expect(uploads.length).toBeGreaterThan(0);
    expect(uploads.filter((upload) => upload.attributes || upload.importValidity)).toEqual([]);
  });
});

describe('cap tenant ingest build env', () => {
  test('RAG_DOC_ATTRIBUTES is derived for the cap build exactly when the plan seeds reference data', async () => {
    const { capIngestBuildEnv } = await import('../eval/harness/cap-fixtures.mts');
    const base = { RAG_INGEST_PIPELINE: 'unified' };
    for (const [name, expected] of Object.entries(CAP_RUN_CONFIGS)) {
      const env = runEnv(name);
      const { ingestEnv, processEnv } = capIngestBuildEnv(env, base);
      expect(ingestEnv.RAG_INGEST_PIPELINE, name).toBe('unified');
      expect(ingestEnv.RAG_DOC_ATTRIBUTES, name).toBe(expected.reference ? 'true' : undefined);
      expect(ingestEnv.RAG_IMPORT_VALIDITY, name).toBe(expected.validity ? 'true' : undefined);
      expect(processEnv.RAG_REFERENCE_KEYS, name).toBe(expected.reference ? 'true' : undefined);
      expect(processEnv.RAG_PIPELINE, name).toBe(expected.reference || expected.validity ? 'v2' : undefined);
      expect(processEnv.RAG_DOC_ATTRIBUTES, name).toBeUndefined();
      expect(env.RAG_DOC_ATTRIBUTES, `${name}: no run configuration carries RAG_DOC_ATTRIBUTES`).toBeUndefined();
    }
    expect(capIngestBuildEnv(undefined, base)).toEqual({ ingestEnv: base, processEnv: {} });
  });

  test('the main ingest build sees the same env with and without a cap run configuration', async () => {
    const { ingestBuildFor } = await import('../eval/harness/run-eval.mts');
    const without = ingestBuildFor({ fixtureMode: 'ingest' });
    for (const name of Object.keys(CAP_RUN_CONFIGS)) {
      expect(ingestBuildFor({ runConfigEnv: runEnv(name), fixtureMode: 'ingest' }), name).toEqual(without);
    }
    const userBuild = { RAG_INJECTION_SCAN: 'quarantine' };
    expect(ingestBuildFor({ runConfigEnv: runEnv('cap-all-on'), fixtureMode: 'ingest', ingestBuildEnv: userBuild })).toEqual(
      ingestBuildFor({ fixtureMode: 'ingest', ingestBuildEnv: userBuild }),
    );
  });
});

describe('as-of strip in the request and the run-directory record', () => {
  type RequestItem = Parameters<typeof import('../eval/harness/run-eval.mts').itemRequestOptions>[1];

  test('a main item builds the same request with and without the strip, under every cap run configuration', async () => {
    const { itemRequestOptions } = await import('../eval/harness/run-eval.mts');
    const base = {} as Parameters<typeof itemRequestOptions>[0];
    const main = readGolden(MAIN_GOLDEN_FILE) as unknown as RequestItem[];
    const filtered = main.find((item) => item.retrieval_filters);
    const plain = main.find((item) => !item.retrieval_filters);
    expect(filtered).toBeDefined();
    expect(plain).toBeDefined();
    for (const item of [filtered!, plain!]) {
      for (const name of [...Object.keys(CAP_RUN_CONFIGS), null]) {
        const stripped = stripAsOfFilters([item], name ? runEnv(name) : undefined);
        expect(stripped.stripped).toBe(0);
        expect(JSON.stringify(itemRequestOptions(base, stripped.items[0]!))).toBe(JSON.stringify(itemRequestOptions(base, item)));
      }
    }
  });

  test('a dated cap item sends no as-of key while the filter is off and keeps it while it is on', async () => {
    const { itemRequestOptions } = await import('../eval/harness/run-eval.mts');
    const base = {} as Parameters<typeof itemRequestOptions>[0];
    const capItems = readGolden(CAP_GOLDEN_FILE) as unknown as RequestItem[];
    const dated = capItems.find((item) => item.retrieval_filters?.as_of);
    expect(dated).toBeDefined();
    const off = itemRequestOptions(base, stripAsOfFilters([dated!], runEnv('cap-reference')).items[0]!);
    expect(off.retrieval_filters ? 'as_of' in off.retrieval_filters : false).toBe(false);
    expect({ ...off.retrieval_filters, as_of: dated!.retrieval_filters?.as_of }).toEqual(dated!.retrieval_filters);
    const on = itemRequestOptions(base, stripAsOfFilters([dated!], runEnv('cap-all-on')).items[0]!);
    expect(on.retrieval_filters?.as_of).toBe(dated!.retrieval_filters?.as_of);
  });

  test('cap-seeding.json holds the counts as written, as_of_stripped included', async () => {
    const os = await import('node:os');
    const { writeCapSeedingRecord, CAP_SEEDING_FILE } = await import('../eval/harness/cap-fixtures.mts');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-seeding-'));
    try {
      const counts = {
        fixture_mode: 'prechunked' as const,
        rule_sets: 0,
        aliases: 0,
        terminology_rows: 0,
        document_key_values: 0,
        validity_versions: 0,
        key_rows_holds: 0,
        key_rows_cites: 0,
        key_units: 0,
        key_units_missing: 54,
        unkeyed_documents: 1,
        as_of_stripped: stripAsOfFilters(readGolden(CAP_GOLDEN_FILE), runEnv('cap-reference')).stripped,
      };
      const file = writeCapSeedingRecord(dir, counts);
      expect(path.basename(file)).toBe(CAP_SEEDING_FILE);
      expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual(counts);
      expect(counts.as_of_stripped).toBeGreaterThan(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
