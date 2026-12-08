import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CorpusDocument } from './corpus.mts';
import { isFixtureItem } from './fixture-provenance.mts';
import type { FakeEdge } from './fake-edge.mts';
import type { DeploymentMode, FixtureMode, TerminologySeedRow } from './pglite-supabase.mts';
import {
  closeIsolatedTenant,
  isolatedCorpus,
  isolatedCorpusParts,
  isolatedTenantKey,
  loadIsolatedIngestTenant,
  loadIsolatedPrechunkedTenant,
  withIsolatedTenant,
  type IsolatedFixtureTenant,
  type IsolatedTenantDescriptor,
} from './q62-fixtures.mts';
import type { PGlite } from '@electric-sql/pglite';
import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';
import type { IngestEnvInput } from '@/lib/rag/ingest/config';
import type { TenantScope } from '@/lib/rag/tenant/scope';

/**
 * Phase 9 (plan 09-05, D-43): the fixture of the structure, time and reference capabilities is a fifth isolated fixture tenant. Its
 * documents would be distractors for every existing item, so they load into their own database, served by the fake edge only while an
 * item tagged cap_fixture runs, and in multi-tenant mode under their own reserved fixture user. Every other item runs against its tenant
 * unchanged, and a run without a cap item loads nothing of this corpus. The validity and reference data of the phase are seeded by plan
 * 09-29 under keys of their own in the cap manifest, never under `effective_dates` (the shared loader writes those with origin extracted).
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CAP_CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/cap-corpus');
export const CAP_FIXTURE_TAG = 'cap_fixture';
/** The fixture user that owns the cap documents (a reserved fixture id, never a real account). */
export const CAP_USER_ID = '00000000-0000-4000-8000-0000000009e1';

export const CAP_TENANT: IsolatedTenantDescriptor = {
  name: 'cap',
  corpusDir: CAP_CORPUS_DIR,
  userId: CAP_USER_ID,
  email: 'cap-fixture@example.invalid',
};

type RoutedItem = { tags?: readonly string[] | null; provenance?: string | null };

/** An item tagged cap_fixture runs against the cap tenant and no other, whatever its category or other tags. */
export function isCapItem(item: RoutedItem): boolean {
  return isFixtureItem(item) && (item.tags ?? []).includes(CAP_FIXTURE_TAG);
}

/** Takes the cap items out of a run's items before the shared partition (which would put them with the main tenant). */
export function routeCapItems<T extends RoutedItem>(items: readonly T[]): { cap: T[]; rest: T[] } {
  return { cap: items.filter((item) => isCapItem(item)), rest: items.filter((item) => !isCapItem(item)) };
}

/** What the corpus hash of a run adds when the cap tenant is loaded. */
export function capCorpusParts(): string[] {
  return isolatedCorpusParts(CAP_TENANT);
}

export function capTenantKey(deploymentMode: DeploymentMode): string {
  return isolatedTenantKey(CAP_TENANT, deploymentMode);
}


// ---------------------------------------------------------------------------------------------------------------------------------
// Plan 09-29 (D-43, D-19, C-1, C-2): the cap tenant's data, seeded through the phase's own writers and only in runs that switch it on.
// ---------------------------------------------------------------------------------------------------------------------------------

type RunEnv = Readonly<Record<string, string | undefined>> | null | undefined;

/** What a run seeds into the cap tenant, read from the run configuration's env exactly as it sets the switches. */
export interface CapSeedingPlan {
  /** RAG_REFERENCE_KEYS=true: the document-key attribute, the rule set, the aliases, the terminology rows and the keys. */
  reference: boolean;
  /** RAG_IMPORT_VALIDITY=true: the manifest's validity with origin import. */
  validity: boolean;
}

export function capSeedingPlan(env: RunEnv): CapSeedingPlan {
  return { reference: env?.RAG_REFERENCE_KEYS === 'true', validity: env?.RAG_IMPORT_VALIDITY === 'true' };
}

type FilteredItem = { retrieval_filters?: Record<string, unknown> | null };

/**
 * R9-CTL, D-28: a run that leaves RAG_AS_OF_FILTER off would have every dated item refused with the unrecognised-key 400 (G9-OFF-3), so
 * the control reading is "what today returns for the question": the as-of key is removed from the item's filters (every other key stays
 * as written) and counted. With the filter on the items come back unchanged and the count is 0. The input items are not changed.
 */
export function stripAsOfFilters<T extends FilteredItem>(items: readonly T[], env: RunEnv): { items: T[]; stripped: number } {
  if (env?.RAG_AS_OF_FILTER === 'true') return { items: [...items], stripped: 0 };
  let stripped = 0;
  const out = items.map((item) => {
    const filters = item.retrieval_filters;
    if (!filters || !Object.prototype.hasOwnProperty.call(filters, 'as_of')) return item;
    const { as_of: asOf, ...rest } = filters;
    if (asOf !== null && asOf !== undefined) stripped += 1;
    return { ...item, retrieval_filters: rest };
  });
  return { items: out, stripped };
}

/** The run-directory record of what the cap tenant was seeded with (counts only, no key, alias, pattern or text). */
export const CAP_SEEDING_FILE = 'cap-seeding.json';

/** The layer placeholder of the manifest's terminology rows; it reads the cap tenant's key of the run's deployment mode. */
export const CAP_TENANT_KEY_PLACEHOLDER = '__CAP_TENANT_KEY__';

export interface CapValidityEntry {
  effective_from: string | null;
  effective_to: string | null;
  version_label: string | null;
}

export interface CapManifest {
  validity: Record<string, CapValidityEntry>;
  reference_file: {
    schema_version: number;
    rule_set: Record<string, unknown> & { document_key_attribute: string };
    aliases: Array<{ alias: string; document_key: string }>;
  };
  document_keys: Record<string, string>;
  terminology: Array<Omit<TerminologySeedRow, 'layer'> & { layer: string }>;
  units: Array<{ id: string; doc_key: string; unit_path: string[] }>;
}

export function loadCapManifest(dir: string = CAP_CORPUS_DIR): CapManifest {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Partial<CapManifest>;
  const attribute = raw.reference_file?.rule_set?.document_key_attribute;
  if (typeof attribute !== 'string' || !raw.validity || !raw.document_keys || !Array.isArray(raw.reference_file?.aliases) || !Array.isArray(raw.units)) {
    throw new Error('[Cap Fixtures] manifest.json: the validity, reference_file, document_keys and units keys are required');
  }
  return { ...raw, terminology: raw.terminology ?? [] } as CapManifest;
}

export interface CapSeedingCounts {
  fixture_mode: FixtureMode;
  rule_sets: number;
  aliases: number;
  terminology_rows: number;
  /** Versions whose document-key attribute reads back with the manifest's value. */
  document_key_values: number;
  /** Versions whose effective dates carry origin import. */
  validity_versions: number;
  key_rows_holds: number;
  key_rows_cites: number;
  /** Distinct pairs of document key and unit path among holds rows. */
  key_units: number;
  /** Manifest units without a holds row. */
  key_units_missing: number;
  /** Versions the manifest names no document key for (the 09-05 stub document). */
  unkeyed_documents: number;
  as_of_stripped: number;
  /** Ingest mode only: the plan-09-14 rebuild report and apply after the load. */
  rebuild_stale?: number;
  rebuild_without_document_key?: number;
  rebuild_written?: number;
}

export function writeCapSeedingRecord(outDir: string, counts: CapSeedingCounts): string {
  const file = path.join(outDir, CAP_SEEDING_FILE);
  fs.writeFileSync(file, `${JSON.stringify(counts, null, 2)}\n`);
  return file;
}

/**
 * The section path the ingest chunker stores for a fixture chunk: the heading chain, that is the last `##` heading of the document up to
 * and including that chunk, then the chunk's `###` heading. Headings as written, without the markers.
 */
export function capChunkSectionPaths(doc: CorpusDocument): Array<{ chunkId: string; sectionPath: string[] }> {
  let top = '';
  return doc.chunks.map((chunk) => {
    let inner = '';
    for (const line of chunk.text.split('\n')) {
      const h2 = /^##\s+(.*\S)\s*$/.exec(line);
      if (h2) {
        top = h2[1];
        inner = '';
        continue;
      }
      const h3 = /^###\s+(.*\S)\s*$/.exec(line);
      if (h3 && inner === '') inner = h3[1];
    }
    return { chunkId: chunk.id, sectionPath: [top, inner].filter((heading) => heading !== '') };
  });
}

export class CapSeedingError extends Error {
  constructor(label: string, code: string) {
    super(`[Cap Fixtures] ${label}: ${code}`);
    this.name = 'CapSeedingError';
  }
}

/** The code word of a refusal (the SQL exception word, or the service's reason); never the database message beyond it. */
function refusalCode(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const word = /^[a-z][a-z0-9_]*/.exec(message)?.[0];
  if (word) return word;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'unknown';
}

/** Test seams: the recorded call order, the reversed order (rule set before the attribute definition), and uploads without the key. */
export interface CapSeedingTestHooks {
  record?: (step: string) => void;
  ruleSetFirst?: boolean;
  withholdDocumentKey?: boolean;
  /** Ingest mode: what each upload carried (field presence only). */
  upload?: (carried: { relpath: string; attributes: boolean; importValidity: boolean }) => void;
}

export interface CapSeedingContext {
  /** The cap tenant's database: the role-1 functions and the attribute setter run here on the service path, as writeEffectiveDates does. */
  db: PGlite;
  /** A service-role client that reaches the same database (the fake edge while it serves the cap tenant). */
  client: RpcClient;
  scope: TenantScope;
  tenantKey: string;
  signal?: AbortSignal;
  testHooks?: CapSeedingTestHooks;
}

const RULE_SET_LABEL = 'reference_file';

function capDocuments(tenant: Pick<IsolatedFixtureTenant, 'documentIds'>): Array<{ doc: CorpusDocument; documentId: string }> {
  return isolatedCorpus(CAP_TENANT)
    .documents.map((doc) => ({ doc, documentId: tenant.documentIds.get(doc.id) }))
    .filter((entry): entry is { doc: CorpusDocument; documentId: string } => typeof entry.documentId === 'string');
}

function importValidityOf(entry: CapValidityEntry): { effectiveFrom?: string; effectiveTo?: string; versionLabel?: string } {
  return {
    ...(entry.effective_from ? { effectiveFrom: entry.effective_from } : {}),
    ...(entry.effective_to ? { effectiveTo: entry.effective_to } : {}),
    ...(entry.version_label ? { versionLabel: entry.version_label } : {}),
  };
}

/** The fixture user becomes the tenant's admin the way seedTemplatedTenant does it (rag_admin_tenant_keys admits its key in both modes). */
async function makeCapAdmin(db: PGlite): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [CAP_USER_ID, CAP_TENANT.email]);
  await db.query('INSERT INTO public.admin_users (id) VALUES ($1) ON CONFLICT (id) DO NOTHING', [CAP_USER_ID]);
}

async function defineDocumentKeyAttribute(ctx: CapSeedingContext, manifest: CapManifest): Promise<void> {
  const { upsertAttributeDefinition } = await import('@/lib/rag/ingest/attributes/schema');
  const saved = await upsertAttributeDefinition(
    { actorUserId: CAP_USER_ID, tenantKey: ctx.tenantKey, signal: ctx.signal ?? new AbortController().signal },
    { key: manifest.reference_file.rule_set.document_key_attribute, type: 'code' },
  );
  if (!saved.ok) throw new CapSeedingError(RULE_SET_LABEL, saved.reason);
  ctx.testHooks?.record?.('attribute_definition');
}

async function saveRuleSet(ctx: CapSeedingContext, manifest: CapManifest): Promise<void> {
  ctx.testHooks?.record?.('rule_set');
  try {
    await ctx.db.query('SELECT version FROM public.rag_reference_rule_set_upsert($1::uuid, $2, $3::jsonb)', [
      CAP_USER_ID,
      ctx.tenantKey,
      JSON.stringify(manifest.reference_file.rule_set),
    ]);
  } catch (error) {
    throw new CapSeedingError(RULE_SET_LABEL, refusalCode(error));
  }
}

async function saveAliases(ctx: CapSeedingContext, manifest: CapManifest): Promise<void> {
  const { normalizeDocumentKey } = await import('@/lib/rag/references/rules');
  const seen = new Set<string>();
  const rows: Array<{ alias: string; doc_key: string }> = [];
  for (const entry of manifest.reference_file.aliases) {
    const alias = normalizeDocumentKey(entry.alias);
    const docKey = normalizeDocumentKey(entry.document_key);
    if (alias === null || docKey === null) throw new CapSeedingError(RULE_SET_LABEL, 'invalid_argument');
    if (seen.has(`${alias}\u0000${docKey}`)) continue;
    seen.add(`${alias}\u0000${docKey}`);
    rows.push({ alias, doc_key: docKey });
  }
  ctx.testHooks?.record?.('aliases');
  if (rows.length === 0) return;
  try {
    await ctx.db.query('SELECT inserted FROM public.rag_reference_alias_upsert($1::uuid, $2, $3::jsonb, false)', [CAP_USER_ID, ctx.tenantKey, JSON.stringify(rows)]);
  } catch (error) {
    throw new CapSeedingError(RULE_SET_LABEL, refusalCode(error));
  }
}

async function seedCapTerminology(ctx: CapSeedingContext, manifest: CapManifest): Promise<void> {
  const { seedTerminology } = await import('./pglite-supabase.mts');
  const rows = manifest.terminology.map((row) => ({ ...row, layer: row.layer === CAP_TENANT_KEY_PLACEHOLDER ? ctx.tenantKey : row.layer }));
  if (rows.some((row) => row.layer !== ctx.tenantKey)) throw new CapSeedingError('terminology', 'invalid_layer');
  await seedTerminology(ctx.db, rows);
  ctx.testHooks?.record?.('terminology');
}

/** The rule data was written with the SQL functions, not the services, so the per-tenant caches of the rules and terminology are dropped. */
async function dropReferenceCaches(tenantKey: string): Promise<void> {
  const [{ invalidateReferenceRules }, { invalidateTerminologyCache }] = await Promise.all([
    import('@/lib/rag/references/load'),
    import('@/lib/rag/terminology/load'),
  ]);
  invalidateReferenceRules(tenantKey);
  invalidateTerminologyCache(tenantKey);
}

/**
 * C-2: the attribute definition, then (prechunked mode) the document-key values, then the rule set, the aliases and the terminology
 * rows. The upsert refuses `unknown_attribute` while the definition is missing (09-06 decision 3), which stops the load.
 */
async function seedReferenceData(
  ctx: CapSeedingContext,
  manifest: CapManifest,
  writeValues: (() => Promise<void>) | null,
): Promise<void> {
  if (ctx.testHooks?.ruleSetFirst) await saveRuleSet(ctx, manifest);
  await defineDocumentKeyAttribute(ctx, manifest);
  if (writeValues) await writeValues();
  if (!ctx.testHooks?.ruleSetFirst) await saveRuleSet(ctx, manifest);
  await saveAliases(ctx, manifest);
  await seedCapTerminology(ctx, manifest);
  await dropReferenceCaches(ctx.tenantKey);
}

/** Prechunked mode: every version, current and superseded, through rag_set_document_attributes (the import function reaches current ones only). */
async function writeDocumentKeyValues(ctx: CapSeedingContext, manifest: CapManifest, documents: ReadonlyArray<{ doc: CorpusDocument; documentId: string }>): Promise<void> {
  const attribute = manifest.reference_file.rule_set.document_key_attribute;
  for (const { doc, documentId } of documents) {
    const value = manifest.document_keys[doc.relpath];
    if (value === undefined) continue;
    try {
      await ctx.db.query('SELECT changed FROM public.rag_set_document_attributes($1, $2::uuid, $3::jsonb)', [
        ctx.tenantKey,
        documentId,
        JSON.stringify({ [attribute]: value }),
      ]);
    } catch (error) {
      throw new CapSeedingError(doc.relpath, refusalCode(error));
    }
  }
  ctx.testHooks?.record?.('document_key_values');
}

/** Prechunked mode (D-12): every version's keys from its stored section paths, through the builder of plan 09-12 and rag_write_reference_keys. */
async function buildCapReferenceKeys(ctx: CapSeedingContext, documents: ReadonlyArray<{ doc: CorpusDocument; documentId: string }>): Promise<void> {
  const signal = ctx.signal ?? new AbortController().signal;
  const [{ indexDocumentForLookup, readReferenceDocumentKeys }, { createIngestWriter }, { loadReferenceRules }, { getTerminologyAliasMap }] = await Promise.all([
    import('@/lib/rag/ingest/write-indexers'),
    import('@/lib/rag/ingest/writer'),
    import('@/lib/rag/references/load'),
    import('@/lib/rag/terminology/aliases'),
  ]);
  const writer = createIngestWriter({ db: ctx.client, scope: ctx.scope, signal });
  for (const { doc, documentId } of documents) {
    const report = await indexDocumentForLookup({
      writer,
      scope: ctx.scope,
      documentId,
      tables: false,
      identifiers: false,
      references: true,
      signal,
      loadReferenceRules: (scope, options) => loadReferenceRules(scope, { withAliases: true, signal: options.signal, client: ctx.client }),
      loadTerminologyAliases: (scope, options) => getTerminologyAliasMap(scope, { signal: options.signal, client: ctx.client }),
      loadDocumentKey: async (_scope, id, attributeName, options) =>
        (await readReferenceDocumentKeys(ctx.client, ctx.tenantKey, [id], attributeName, options.signal)).get(id) ?? null,
    });
    const warning = report.warnings[0];
    if (warning) throw new CapSeedingError(doc.relpath, warning);
    if (report.references?.outcome !== 'built') throw new CapSeedingError(doc.relpath, report.references?.outcome ?? 'reference_keys_not_built');
  }
  ctx.testHooks?.record?.('keys');
}

/** Prechunked mode: the manifest's dates and label through plan 09-18's import-validity write (origin import). */
async function writeCapValidity(ctx: CapSeedingContext, manifest: CapManifest, documents: ReadonlyArray<{ doc: CorpusDocument; documentId: string }>): Promise<void> {
  const { writeImportValidity } = await import('@/lib/rag/ingest/versions/import-validity');
  const signal = ctx.signal ?? new AbortController().signal;
  for (const { doc, documentId } of documents) {
    const entry = manifest.validity[doc.relpath];
    if (!entry) continue;
    try {
      await writeImportValidity(ctx.client, ctx.tenantKey, documentId, importValidityOf(entry), signal);
    } catch {
      throw new CapSeedingError(doc.relpath, 'validity_write_failed');
    }
  }
  ctx.testHooks?.record?.('validity');
}

/** Distinct `doc_key\u0000unit_path` pairs among the cap tenant's holds rows. */
export async function readCapKeyUnits(db: PGlite, tenantKey: string): Promise<string[]> {
  const rows = await db.query<{ doc_key: string; unit_path: string[] }>(
    "SELECT DISTINCT doc_key, unit_path FROM public.rag_reference_keys WHERE tenant_key = $1 AND role = 'holds'",
    [tenantKey],
  );
  return rows.rows.map((row) => `${row.doc_key}\u0000${row.unit_path.join('\u0001')}`).sort();
}

/** The counts of the run-directory record, read back from the cap tenant's database (as_of_stripped is the run's, set by run-eval). */
export async function readCapSeedingCounts(
  ctx: Pick<CapSeedingContext, 'db' | 'client' | 'tenantKey' | 'signal'>,
  tenant: Pick<IsolatedFixtureTenant, 'documentIds'>,
  manifest: CapManifest,
  mode: FixtureMode,
): Promise<CapSeedingCounts> {
  const { db, tenantKey } = ctx;
  const signal = ctx.signal ?? new AbortController().signal;
  const one = async (sql: string): Promise<number> => (await db.query<{ n: number }>(sql, [tenantKey])).rows[0]?.n ?? 0;
  const rules = await db.query<{ alias_count: number }>('SELECT alias_count FROM public.rag_reference_rules_for($1, false)', [tenantKey]);
  const documents = capDocuments(tenant);
  const attribute = manifest.reference_file.rule_set.document_key_attribute;
  const { readDocumentAttributes } = await import('@/lib/rag/ingest/attributes/apply');
  const read = await readDocumentAttributes(ctx.client, tenantKey, documents.map((entry) => entry.documentId), signal);
  if (!read.ok) throw new CapSeedingError('document_keys', read.reason);
  const relpathById = new Map(documents.map((entry) => [entry.documentId, entry.doc.relpath]));
  const documentKeyValues = read.rows.filter((row) => {
    const relpath = relpathById.get(row.documentId);
    return relpath !== undefined && manifest.document_keys[relpath] !== undefined && row.attributes?.[attribute] === manifest.document_keys[relpath];
  }).length;
  const roles = await db.query<{ role: string; n: number }>('SELECT role, count(*)::int AS n FROM public.rag_reference_keys WHERE tenant_key = $1 GROUP BY role', [tenantKey]);
  const units = new Set(await readCapKeyUnits(db, tenantKey));
  const { normalizeDocumentKey } = await import('@/lib/rag/references/rules');
  const missing = manifest.units.filter((unit) => !units.has(`${normalizeDocumentKey(unit.doc_key) ?? unit.doc_key}\u0000${unit.unit_path.join('\u0001')}`)).length;
  return {
    fixture_mode: mode,
    rule_sets: rules.rows.length,
    aliases: rules.rows[0]?.alias_count ?? 0,
    terminology_rows: await one('SELECT count(*)::int AS n FROM public.rag_term_entries WHERE layer_key = $1'),
    document_key_values: documentKeyValues,
    validity_versions: await one("SELECT count(*)::int AS n FROM public.documents WHERE tenant_key = $1 AND effective_dates_origin = 'import'"),
    key_rows_holds: roles.rows.find((row) => row.role === 'holds')?.n ?? 0,
    key_rows_cites: roles.rows.find((row) => row.role === 'cites')?.n ?? 0,
    key_units: units.size,
    key_units_missing: missing,
    unkeyed_documents: documents.filter((entry) => manifest.document_keys[entry.doc.relpath] === undefined).length,
    as_of_stripped: 0,
  };
}

/**
 * Prechunked mode, after the versions exist and the lineages are superseded (section paths were written with each version, before the
 * load's relex): when `plan.reference`, the document-key attribute (definition, then the value of every version), the rule set, the
 * aliases, the terminology rows and the keys; when `plan.validity`, the import validity. Nothing is written for a part that is off.
 */
export async function seedCapTenantData(
  ctx: CapSeedingContext,
  tenant: Pick<IsolatedFixtureTenant, 'documentIds'>,
  manifest: CapManifest,
  plan: CapSeedingPlan,
  mode: FixtureMode,
): Promise<CapSeedingCounts> {
  if (mode !== 'prechunked') throw new Error('[Cap Fixtures] ingest mode seeds through loadCapIngestTenant');
  const documents = capDocuments(tenant);
  if (plan.reference) {
    await makeCapAdmin(ctx.db);
    await seedReferenceData(ctx, manifest, () => writeDocumentKeyValues(ctx, manifest, documents));
    await buildCapReferenceKeys(ctx, documents);
  }
  if (plan.validity) await writeCapValidity(ctx, manifest, documents);
  return readCapSeedingCounts(ctx, tenant, manifest, mode);
}

/** Prechunked mode: the cap documents as pre-cut ready rows in a database of their own, with the section path of every chunk written before the load's relex. */
export async function loadCapPrechunkedTenant(deploymentMode: DeploymentMode): Promise<IsolatedFixtureTenant> {
  const fixtures = await import('./pglite-supabase.mts');
  return loadIsolatedPrechunkedTenant(CAP_TENANT, {
    deploymentMode,
    createDatabase: () => fixtures.createEmptyFixtureDatabase({ deploymentMode }),
    prechunkedWriter: async (db, mode, latestVersions, ownerUserId) => {
      const write = await fixtures.prechunkedWriter(db, mode, latestVersions, ownerUserId);
      return async (doc) => {
        await write(doc);
        await fixtures.seedChunkSectionPaths(db, capChunkSectionPaths(doc));
      };
    },
    latestLineageVersions: fixtures.latestLineageVersions,
    supersedeFixtureLineages: fixtures.supersedeFixtureLineages,
    runFixtureRelex: fixtures.runFixtureRelex,
    seedTerminology: fixtures.seedTerminology,
  });
}

/** Prechunked mode: the seeding of a loaded cap tenant while the edge serves its database (run-eval calls it once per session). */
export async function seedCapPrechunkedTenant(options: {
  edge: FakeEdge;
  homeDb: PGlite;
  tenant: IsolatedFixtureTenant;
  deploymentMode: DeploymentMode;
  runEnv: RunEnv;
  testHooks?: CapSeedingTestHooks;
}): Promise<CapSeedingCounts> {
  const { fixtureAdminClient } = await import('./ingest-fakes.mts');
  const { mintScope } = await import('@/lib/rag/tenant/scope');
  const scope = options.deploymentMode === 'multi-tenant' ? mintScope('personal', CAP_USER_ID, null) : mintScope('single', null, null);
  return withIsolatedTenant(options.edge, options.homeDb, options.tenant, () =>
    seedCapTenantData(
      {
        db: options.tenant.db,
        client: fixtureAdminClient(options.edge.url),
        scope,
        tenantKey: options.tenant.tenantKey,
        ...(options.testHooks ? { testHooks: options.testHooks } : {}),
      },
      options.tenant,
      loadCapManifest(),
      capSeedingPlan(options.runEnv),
      'prechunked',
    ),
  );
}

/**
 * Ingest mode: the ingest env of the cap tenant's build and the process switches set while it loads. RAG_DOC_ATTRIBUTES is derived from
 * the plan (no run configuration carries it) and RAG_IMPORT_VALIDITY joins only when the plan seeds validity; RAG_REFERENCE_KEYS and
 * RAG_PIPELINE (read from the process env by the ingest-time indexer) come from the run configuration when the plan seeds reference data.
 * The main build's env (INGEST_TIME_SWITCHES, phase33BuildEnv) is never this one.
 */
export function capIngestBuildEnv(
  runEnv: RunEnv,
  base: IngestEnvInput,
): { ingestEnv: IngestEnvInput; processEnv: Record<string, string> } {
  const plan = capSeedingPlan(runEnv);
  const ingestEnv: IngestEnvInput = {
    ...base,
    ...(plan.reference ? { RAG_DOC_ATTRIBUTES: 'true' } : {}),
    ...(plan.validity ? { RAG_IMPORT_VALIDITY: 'true' } : {}),
  };
  const processEnv: Record<string, string> = {};
  if (plan.reference || plan.validity) {
    for (const name of ['RAG_PIPELINE', ...(plan.reference ? ['RAG_REFERENCE_KEYS'] : []), ...(plan.validity ? ['RAG_IMPORT_VALIDITY'] : [])]) {
      const value = runEnv?.[name];
      if (typeof value === 'string') processEnv[name] = value;
    }
  }
  return { ingestEnv, processEnv };
}

function withProcessEnv(values: Record<string, string>): () => void {
  const env = process.env as Record<string, string | undefined>;
  const previous = Object.fromEntries(Object.keys(values).map((name) => [name, env[name]]));
  Object.assign(env, values);
  return () => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete env[name];
      else env[name] = value;
    }
  };
}

/**
 * Ingest mode: after the main build, the cap documents go through the unified ingest() of the running build on the session's edge, with
 * the build's fakes installed again around the load and removed afterwards; the shared loader points the edge back at the home
 * database. A LlamaParse attempt fails the load, as it fails the compare tenant's.
 *
 * Plan 09-29 (C-1, C-2): when the run's plan seeds reference data, the attribute definition, the rule set, the aliases and the
 * terminology rows are saved before the first upload; each upload carries its document key on IngestInput.attributes and, when the plan
 * seeds validity, its validity on IngestInput.importValidity. After the last upload the rebuild of plan 09-14 runs for the cap tenant:
 * anything stale, keyless or rewritten stops the load with `[Cap Fixtures] ingest: reference_keys_incomplete`.
 */
export async function loadCapIngestTenant(options: {
  edge: FakeEdge;
  homeDb: PGlite;
  deploymentMode: DeploymentMode;
  runEnv?: RunEnv;
  testHooks?: CapSeedingTestHooks;
}): Promise<IsolatedFixtureTenant & { seeding: CapSeedingCounts }> {
  const { edge, homeDb, deploymentMode } = options;
  const plan = capSeedingPlan(options.runEnv);
  const manifest = loadCapManifest();
  const fixtures = await import('./pglite-supabase.mts');
  const { installDeterministicDocumentIds } = await import('./ingest-mode.mts');
  const { fixtureAdminClient, installIngestFakes, INGEST_MODE_FEATURE_ENV } = await import('./ingest-fakes.mts');
  const { ingest } = await import('@/lib/rag/ingest');
  const { buildSourceKey } = await import('@/lib/rag/ingest/identity');
  const { mintScope, scopeKey } = await import('@/lib/rag/tenant/scope');
  const build = capIngestBuildEnv(options.runEnv, INGEST_MODE_FEATURE_ENV);
  const restoreEnv = withProcessEnv(build.processEnv);
  const client = fixtureAdminClient(edge.url);
  const fakes = await installIngestFakes({ db: client, env: build.ingestEnv });
  const scope = deploymentMode === 'multi-tenant' ? mintScope('personal', CAP_USER_ID, null) : mintScope('single', null, null);
  const tenantKey = scopeKey(scope).toLowerCase();
  const byContent = new Map(isolatedCorpus(CAP_TENANT).documents.map((doc) => [doc.content, doc]));
  const attribute = manifest.reference_file.rule_set.document_key_attribute;
  let created: PGlite | null = null;
  let seeded = false;
  const context = (db: PGlite): CapSeedingContext => ({ db, client, scope, tenantKey, ...(options.testHooks ? { testHooks: options.testHooks } : {}) });
  try {
    const tenant = await loadIsolatedIngestTenant(CAP_TENANT, {
      edge,
      homeDb,
      deploymentMode,
      createDatabase: async () => {
        const fresh = await fixtures.createEmptyFixtureDatabase({ deploymentMode });
        try {
          await installDeterministicDocumentIds(fresh.db);
        } catch (error) {
          await fresh.db.close().catch(() => undefined);
          throw error;
        }
        created = fresh.db;
        return fresh;
      },
      // The edge serves the new database from here on; the rule data is saved once, before the first upload.
      ingest: async (input) => {
        if (!seeded && plan.reference && created) {
          await makeCapAdmin(created);
          await seedReferenceData(context(created), manifest, null);
        }
        seeded = true;
        const doc = typeof input.text === 'string' ? byContent.get(input.text) : undefined;
        if (!doc) throw new CapSeedingError('ingest', 'unknown_document');
        const documentKey = manifest.document_keys[doc.relpath];
        const validity = manifest.validity[doc.relpath];
        const attributes = plan.reference && documentKey !== undefined && !options.testHooks?.withholdDocumentKey ? { [attribute]: documentKey } : null;
        const importValidity = plan.validity && validity ? importValidityOf(validity) : null;
        options.testHooks?.record?.('upload');
        options.testHooks?.upload?.({ relpath: doc.relpath, attributes: attributes !== null, importValidity: importValidity !== null });
        return ingest({ ...input, ...(attributes ? { attributes } : {}), ...(importValidity ? { importValidity } : {}) });
      },
      buildSourceKey,
      mintScope,
      scopeKey,
      seedTerminology: fixtures.seedTerminology,
    });
    if (fakes.llamaParseAttempts() !== 0) {
      await closeIsolatedTenant(tenant);
      throw new Error('[Cap Fixtures] the cap tenant reached LlamaParse');
    }
    let seeding: CapSeedingCounts;
    try {
      seeding = await withIsolatedTenant(edge, homeDb, tenant, () => checkIngestedKeys(context(tenant.db), tenant, manifest, plan));
    } catch (error) {
      await closeIsolatedTenant(tenant);
      throw error;
    }
    return { ...tenant, seeding };
  } finally {
    edge.useDatabase(homeDb);
    await fakes.uninstall();
    restoreEnv();
  }
}

/**
 * C-1: after the ingest-mode load the rebuild of plan 09-14 runs for the cap tenant through its library functions. Its report must read
 * stale 0 and without document key 0 (over the versions the manifest keys) and its apply must write nothing; every manifest unit must
 * have a holds row. Otherwise the load stops (counts only in the message).
 */
async function checkIngestedKeys(
  ctx: CapSeedingContext,
  tenant: IsolatedFixtureTenant,
  manifest: CapManifest,
  plan: CapSeedingPlan,
): Promise<CapSeedingCounts> {
  const counts = await readCapSeedingCounts(ctx, tenant, manifest, 'ingest');
  const result: CapSeedingCounts = { ...counts, rebuild_stale: 0, rebuild_without_document_key: 0, rebuild_written: 0 };
  if (!plan.reference) return result;
  const { planReferenceRebuild, runReferenceRebuild } = await import('@/lib/rag/references/rebuild');
  const rebuildPlan = await planReferenceRebuild({ db: ctx.client, scope: ctx.scope });
  const keyed = new Set(capDocuments(tenant).filter((entry) => manifest.document_keys[entry.doc.relpath] !== undefined).map((entry) => entry.documentId));
  result.rebuild_stale = rebuildPlan.stale;
  result.rebuild_without_document_key = [...rebuildPlan.documentKeys].filter(([documentId, key]) => keyed.has(documentId) && key === null).length;
  let written = 0;
  await runReferenceRebuild({
    db: ctx.client,
    scope: ctx.scope,
    plan: rebuildPlan,
    tenantHash: 'cap',
    io: {
      out: (line) => {
        const done = /documents rebuilt (\d+)/.exec(line);
        if (done) written = Number(done[1]);
      },
      err: () => undefined,
    },
  });
  result.rebuild_written = written;
  if (rebuildPlan.targets.length > written) result.rebuild_written = rebuildPlan.targets.length;
  if (result.rebuild_stale > 0 || result.rebuild_without_document_key > 0 || result.rebuild_written > 0 || result.key_units_missing > 0) {
    throw new CapSeedingError(
      'ingest',
      `reference_keys_incomplete (stale ${result.rebuild_stale}, without document key ${result.rebuild_without_document_key}, written ${result.rebuild_written}, units missing ${result.key_units_missing})`,
    );
  }
  return result;
}
