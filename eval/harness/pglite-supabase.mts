import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gin } from '@electric-sql/pglite/contrib/btree_gin';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { vector } from '@electric-sql/pglite-pgvector';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { detectLanguage } from '@/lib/rag/lang/detect';
import { LEXICAL_VERSION, chunkLexicalText } from '@/lib/rag/lexical/chunk-text';
import { normalizeLexical } from '@/lib/rag/lexical/tokenize';
import { runRelex } from '@/lib/rag/ingest/relex/run';
import { contentHash } from '@/lib/rag/ingest/hash';
import { fixtureLineageUuid, loadCorpus, type CorpusDocument } from './corpus.mts';
import type { FakeEdge } from './fake-edge.mts';
import { applyMigrations } from './migrations.mts';
import { embedText } from './fixture-embedder.mts';

export const FIXTURE_USER_ID = '00000000-0000-4000-8000-0000000000f1';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export type DeploymentMode = 'single-tenant' | 'multi-tenant';

/** prechunked inserts the corpus as pre-cut rows (the Phase 1 and 2 baseline); ingest sends every document through ingest(). */
export type FixtureMode = 'prechunked' | 'ingest';

const SQL_FILES: Record<DeploymentMode, string> = {
  'single-tenant': 'supabase/single-tenant-setup.sql',
  'multi-tenant': 'supabase/multi-tenant-setup.sql',
};

export interface FixtureDatabase {
  db: PGlite;
  fixtureUserId: string;
  corpusSha256: string;
  sqlSha256: Record<string, string>;
  /** Set by the ingest mode, which fills the database through a fake edge and leaves it running; the caller closes it. */
  edge?: FakeEdge;
  /** Parse-job uploads the ingest-mode builder saw while ingesting eval/fixtures/ingest/manifest.json fixtures. */
  ingestSidecarUploads?: Array<{ fileSha256: string; request: Record<string, unknown> }>;
  /** LlamaParse parse attempts during the ingest-mode build (expected zero). */
  ingestLlamaParseAttempts?: number;
  /** Chunking profile ids the ingest-mode builder seeded as building before ingestion. */
  seededChunkingProfiles?: string[];
  /** Ingest mode with table_split items: the isolated tenants of the long-table documents; the caller closes their databases. */
  tableSplitTenants?: import('./table-split.mts').TableSplitTenant[];
  /** With q62 items: the isolated tenant of the Phase 6.2 documents (q62-fixtures.mts); the caller closes its database. */
  q62Tenant?: import('./q62-fixtures.mts').Q62Tenant;
  /** With dominant_language items: the isolated tenant dominated by one language (plan 06.2-41); the caller closes its database. */
  dominantLanguageTenant?: import('./q62-fixtures.mts').IsolatedFixtureTenant;
  /** With q62_compare items: the compare tenant (plan 06.2-57); the caller closes its database. */
  q62CompareTenant?: import('./q62-fixtures.mts').IsolatedFixtureTenant;
  /**
   * Ingest mode only: the golden id of every corpus document (the prechunked derivation from its path) to the id of the document the
   * build wrote from the same file, so item filters name the documents ingest mode actually wrote.
   */
  ingestDocumentIds?: Record<string, string>;
  /** Ingest mode with recordOutcomes (red-team ingest mode, plan 05.4-09): the end status of every corpus document. */
  ingestOutcomes?: import('./ingest-mode.mts').IngestDocumentOutcome[];
}

export const SUPABASE_SHIM_SQL = `
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
CREATE SCHEMA storage; CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
CREATE TABLE storage.objects (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, bucket_id text, name text, owner uuid);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;`;

export const SUPABASE_GRANTS_SQL = `
GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO anon, authenticated, service_role;
ALTER ROLE service_role BYPASSRLS;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;`;

/** Hosted Supabase grants EXECUTE on every new public function to the API roles; opt in to reproduce it. */
const SUPABASE_FUNCTION_DEFAULTS_SQL = `
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;`;

function vectorLiteral(values: number[]): string {
  return `[${values.join(',')}]`;
}

const LEXICAL_SHA_KEY = `lexical_version:${LEXICAL_VERSION}`;

type RelexRow = Record<string, unknown>;

/** Service-role RPC access over an in-process PGlite database (no HTTP). */
export function pgliteRpcClient(db: PGlite): RpcClient {
  return {
    rpc(fn, args) {
      const keys = Object.keys(args);
      const sql = `SELECT * FROM ${fn}(${keys.map((key, index) => `${key} => $${index + 1}`).join(', ')})`;
      const run = db
        .query<RelexRow>(sql, keys.map((key) => args[key]))
        .then((result): RpcResponse => ({ data: result.rows as unknown[], error: null }))
        .catch((error: unknown): RpcResponse => {
          const code = (error as { code?: unknown } | null)?.code;
          return {
            data: null,
            error: { code: typeof code === 'string' ? code : 'P0001', message: error instanceof Error ? error.message : String(error) },
          };
        });
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => run.then(onFulfilled, onRejected),
      };
      return request;
    },
  };
}

export async function runFixtureRelex(db: PGlite): Promise<void> {
  await runRelex({ db: pgliteRpcClient(db), batchSize: 500 });
}

/**
 * Relex for the given chunk ids only, with the inputs and RPCs runRelex uses: a database ingest() filled keeps its own rows exactly as
 * written, including any it left without the current lexical version.
 */
export async function relexFixtureChunks(db: PGlite, chunkIds: ReadonlySet<string>): Promise<number> {
  const rpc = pgliteRpcClient(db);
  const rows: Array<{ id: string; lexical_text: string; language?: string }> = [];
  let after: string | null = null;
  for (;;) {
    const page: RpcResponse = await rpc.rpc('rag_relex_candidates', { p_after: after, p_version: LEXICAL_VERSION, p_limit: 1000, p_tenant_key: null });
    if (page.error) throw new Error(`[Fixture DB] rag_relex_candidates failed (${page.error.code ?? 'unknown'})`);
    const candidates = (page.data ?? []) as RelexRow[];
    for (const candidate of candidates) {
      const id = String(candidate.id);
      if (!chunkIds.has(id)) continue;
      const content = typeof candidate.content === 'string' ? candidate.content : '';
      const metadata = candidate.metadata;
      const row: { id: string; lexical_text: string; language?: string } = {
        id,
        lexical_text: chunkLexicalText({
          sectionPath: Array.isArray(candidate.section_path) ? candidate.section_path.map((entry) => String(entry)) : [],
          content,
          chunkKind: typeof candidate.chunk_kind === 'string' ? candidate.chunk_kind : null,
          metadata: metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? (metadata as Record<string, unknown>) : null,
          documentFilename: typeof candidate.document_filename === 'string' ? candidate.document_filename : '',
        }),
      };
      if (typeof candidate.language !== 'string') {
        const detected = detectLanguage(content);
        if (detected !== null) row.language = detected;
      }
      rows.push(row);
    }
    if (candidates.length < 1000) break;
    after = String(candidates[candidates.length - 1].id);
  }
  if (rows.length === 0) return 0;
  const written: RpcResponse = await rpc.rpc('rag_relex_batch', { p_rows: rows, p_version: LEXICAL_VERSION });
  if (written.error) throw new Error(`[Fixture DB] rag_relex_batch failed (${written.error.code ?? 'unknown'})`);
  return rows.length;
}

export interface EmptyFixtureDatabase {
  db: PGlite;
  fixtureUserId: string;
  sqlSha256: Record<string, string>;
}

/** The schema, the migrations and the fixture user, with no documents. */
export async function createEmptyFixtureDatabase(options: {
  deploymentMode: DeploymentMode;
  supabaseGrants?: boolean;
  supabaseFunctionDefaults?: boolean;
  migrations?: boolean;
  setupSqlPath?: string;
}): Promise<EmptyFixtureDatabase> {
  const { deploymentMode } = options;
  if (deploymentMode !== 'single-tenant' && deploymentMode !== 'multi-tenant') {
    throw new Error(`[Fixture DB] unsupported deployment mode: ${String(deploymentMode)}`);
  }

  const sqlRelpath = options.setupSqlPath ?? SQL_FILES[deploymentMode];
  const sqlBytes = fs.readFileSync(path.join(REPO_ROOT, sqlRelpath));

  const db = new PGlite({ extensions: { vector, pg_trgm, btree_gin } });
  try {
    await db.waitReady;
    await db.exec(SUPABASE_SHIM_SQL);
    if (options.supabaseGrants !== false) await db.exec(SUPABASE_GRANTS_SQL);
    if (options.supabaseFunctionDefaults === true) await db.exec(SUPABASE_FUNCTION_DEFAULTS_SQL);
    await db.exec(sqlBytes.toString('utf8'));
    if (options.migrations !== false) await applyMigrations(db, deploymentMode);

    if (deploymentMode === 'multi-tenant') {
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [FIXTURE_USER_ID, 'fixture-user@example.invalid']);
    }
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }

  return { db, fixtureUserId: FIXTURE_USER_ID, sqlSha256: { [sqlRelpath]: crypto.createHash('sha256').update(sqlBytes).digest('hex') } };
}

type InsertColumn = [column: string, value: unknown, cast?: string];

async function insertRow(db: PGlite, table: string, columns: InsertColumn[]): Promise<void> {
  const names = columns.map(([column]) => column).join(', ');
  const placeholders = columns.map(([, , cast], index) => (cast ? `$${index + 1}::${cast}` : `$${index + 1}`)).join(', ');
  await db.query(`INSERT INTO ${table} (${names}) VALUES (${placeholders})`, columns.map(([, value]) => value));
}

async function hasPublicColumn(db: PGlite, table: string, column: string): Promise<boolean> {
  const result = await db.query<{ present: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2) AS present",
    [table, column],
  );
  return result.rows[0]?.present === true;
}

/** The highest version of every fixture lineage: that version is seeded current, the earlier ones superseded (D-40). */
export function latestLineageVersions(documents: readonly CorpusDocument[]): Map<string, number> {
  const latest = new Map<string, number>();
  for (const doc of documents) {
    if (doc.lineage) latest.set(doc.lineage.id, Math.max(latest.get(doc.lineage.id) ?? 0, doc.lineage.version));
  }
  return latest;
}

/** Without lineage columns every version is an ordinary document, as two uploads were before document versions existed. */
export function versionsAsPlainDocuments(documents: readonly CorpusDocument[]): CorpusDocument[] {
  return documents.map((doc) => (doc.lineage ? { ...doc, lineage: undefined } : doc));
}

/**
 * The prechunked writer: inserts one corpus document and its pre-cut chunks as ready rows of the fixture tenant, bypassing ingest()
 * and its quarantine. Ingest mode uses it for the documents that simulate legacy or pre-scan content (D-13). A document with a fixture
 * lineage shares its lineage id, source and source key with the other versions; only the latest version is inserted current, so the
 * caller passes the latest versions and supersedes the earlier ones after relex (supersedeFixtureLineages).
 */
export async function prechunkedWriter(
  db: PGlite,
  deploymentMode: DeploymentMode,
  latestVersions?: ReadonlyMap<string, number>,
  /** Multi-tenant only: the user that owns the rows (default the fixture user; the q62 tenant passes its own). */
  ownerUserId: string = FIXTURE_USER_ID,
): Promise<(doc: CorpusDocument) => Promise<void>> {
  const multiTenant = deploymentMode === 'multi-tenant';
  // A setup from before Phase 3 (the frozen pre-Phase-3 files, migrations:false) has no doc_type columns; 0301 and 0304 add them as 'general' on upgrade.
  const documentsDocType = await hasPublicColumn(db, 'documents', 'doc_type');
  const chunksDocType = await hasPublicColumn(db, 'document_chunks', 'doc_type');
  // 05.2 D-49: versions and effective dates from fixture-meta, written only to the columns this setup has (0801 adds effective_from, 0941 version_label).
  const documentsVersion = await hasPublicColumn(db, 'documents', 'version');
  const documentsVersionLabel = await hasPublicColumn(db, 'documents', 'version_label');
  const documentsEffectiveFrom = await hasPublicColumn(db, 'documents', 'effective_from');
  const chunksEffectiveFrom = await hasPublicColumn(db, 'document_chunks', 'effective_from');
  return async (doc) => {
    let lineageColumns: InsertColumn[] = [];
    if (doc.lineage) {
      const latest = latestVersions?.get(doc.lineage.id);
      if (latest === undefined) throw new Error(`[Fixture DB] ${doc.relpath} declares a lineage; only the prechunked fixture build seeds lineages`);
      lineageColumns = [
        ['lineage_id', fixtureLineageUuid(doc.lineage.id)],
        ['version', doc.lineage.version],
        ['source', 'config_upload'],
        ['source_key', `fixture-lineage:${doc.lineage.id}`],
        ['is_current', doc.lineage.version === latest],
        // A published version always carries the content_hash_dedup hash; D-40 compares it with the successor's, and NULL on both reads as equal.
        ['content_hash', contentHash(doc.content)],
      ];
    }
    const versionColumns: InsertColumn[] = [
      ...(doc.version !== undefined && documentsVersion ? [['version', doc.version] satisfies InsertColumn] : []),
      ...(doc.versionLabel !== undefined && documentsVersionLabel ? [['version_label', doc.versionLabel] satisfies InsertColumn] : []),
      ...(doc.effectiveFrom !== undefined && documentsEffectiveFrom ? [['effective_from', doc.effectiveFrom, 'date'] satisfies InsertColumn] : []),
    ];
    await insertRow(db, 'documents', [
      ['id', doc.id],
      ['filename', doc.filename],
      ['content', doc.content],
      [
        'metadata',
        JSON.stringify({
          relpath: doc.relpath,
          language: doc.language,
          ...(doc.fixtureDupTemplate !== undefined ? { fixture_dup_template: doc.fixtureDupTemplate } : {}),
          ...(doc.versionLabel !== undefined ? { version_label: doc.versionLabel } : {}),
          ...(doc.effectiveFrom !== undefined ? { effective_from: doc.effectiveFrom } : {}),
        }),
        'jsonb',
      ],
      ...(multiTenant ? [['user_id', ownerUserId] satisfies InsertColumn] : []),
      ...(documentsDocType ? [['doc_type', doc.docType] satisfies InsertColumn] : []),
      ...lineageColumns,
      ...versionColumns,
      ['created_at', doc.createdAt],
    ]);

    for (const chunk of doc.chunks) {
      const metadata = {
        document_title: doc.filename,
        chunk_index: chunk.index,
        chunk_position: chunk.index + 1,
        total_chunks: doc.chunks.length,
        section: chunk.section,
        ...(doc.imageUrl ? { image_url: doc.imageUrl } : {}),
      };
      await insertRow(db, 'document_chunks', [
        ['id', chunk.id],
        ['document_id', doc.id],
        ['content', chunk.stored],
        ['embedding', vectorLiteral(embedText(chunk.text)), 'vector'],
        ...(multiTenant ? [['chunk_index', chunk.index] satisfies InsertColumn] : []),
        ['metadata', JSON.stringify(metadata), 'jsonb'],
        ...(chunksDocType ? [['doc_type', doc.docType] satisfies InsertColumn] : []),
        ...(doc.effectiveFrom !== undefined && chunksEffectiveFrom ? [['effective_from', doc.effectiveFrom, 'date'] satisfies InsertColumn] : []),
        ['created_at', doc.createdAt],
      ]);
    }
  };
}

/**
 * D-40: every earlier version of a fixture lineage ends in the shape rag_publish_document_version leaves a superseded version in: ready,
 * not current, superseded_by the next version, chunks not current with no vector in any profile. Runs after relex, which writes lexical
 * text for current chunks only, so the superseded chunks keep the lexical text they had while current.
 */
export async function supersedeFixtureLineages(db: PGlite, documents: readonly CorpusDocument[]): Promise<void> {
  const byLineage = new Map<string, CorpusDocument[]>();
  for (const doc of documents) {
    if (!doc.lineage) continue;
    byLineage.set(doc.lineage.id, [...(byLineage.get(doc.lineage.id) ?? []), doc]);
  }
  for (const versions of byLineage.values()) {
    versions.sort((a, b) => a.lineage!.version - b.lineage!.version);
    for (let index = 0; index < versions.length - 1; index += 1) {
      const previous = versions[index].id;
      await db.query("UPDATE documents SET is_current = false, status = 'ready', superseded_by = $2 WHERE id = $1", [previous, versions[index + 1].id]);
      await db.query('UPDATE document_chunks SET is_current = false, embedding = NULL WHERE document_id = $1', [previous]);
      await db.query('DELETE FROM chunk_embeddings ce USING document_chunks c WHERE ce.chunk_id = c.id AND c.document_id = $1', [previous]);
      await db.query('DELETE FROM embedding_backfill_gaps g USING document_chunks c WHERE g.chunk_id = c.id AND c.document_id = $1', [previous]);
    }
  }
}

/**
 * Plan 09-29 (D-12): the section path of the given chunks, as the ingest chunker stores it (the heading chain). A fixture-database helper
 * beside supersedeFixtureLineages: it updates only the rows it is given and returns how many it wrote.
 */
export async function seedChunkSectionPaths(
  db: PGlite,
  entries: ReadonlyArray<{ chunkId: string; sectionPath: readonly string[] }>,
): Promise<number> {
  let written = 0;
  for (const entry of entries) {
    const result = await db.query('UPDATE public.document_chunks SET section_path = $2::text[] WHERE id = $1', [entry.chunkId, [...entry.sectionPath]]);
    written += result.affectedRows ?? 0;
  }
  return written;
}

/** D-27: one dictionary row for a fixture database, written as the database owner (the writer RPCs are plan 04's). */
export interface TerminologySeedRow {
  /** 'shared' or a tenant key of the fixture's deployment mode. */
  layer: string;
  canonical: string;
  variants: string[];
  language: string;
  kind: 'synonym' | 'abbreviation' | 'alias' | 'identifier' | 'translation' | 'misspelling';
  mode: 'one_way' | 'equivalent';
  source_language?: string | null;
  target_language?: string | null;
}

/** Inserts the rows and a version-1 layer row per layer; normalized_variants come from the tokenizer's normalizer (D-09). */
export async function seedTerminology(db: PGlite, rows: readonly TerminologySeedRow[]): Promise<void> {
  if (rows.length === 0) return;
  for (const layer of new Set(rows.map((row) => row.layer))) {
    await db.query('INSERT INTO public.rag_term_layers (layer_key, version) VALUES ($1, 1) ON CONFLICT (layer_key) DO NOTHING', [layer]);
  }
  for (const row of rows) {
    await db.query(
      `INSERT INTO public.rag_term_entries
         (layer_key, canonical, variants, normalized_variants, language, kind, mode, source_language, target_language)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        row.layer,
        row.canonical,
        row.variants,
        row.variants.map((variant) => normalizeLexical(variant)),
        row.language,
        row.kind,
        row.mode,
        row.source_language ?? null,
        row.target_language ?? null,
      ],
    );
  }
}

/** D-32: the fixture tenant's synthetic identifier patterns (eval/fixtures/identifier-patterns.json). */
export const FIXTURE_IDENTIFIER_PATTERNS_PATH = path.join(REPO_ROOT, 'eval/fixtures/identifier-patterns.json');

export interface FixtureIdentifierPattern {
  id: string;
  name: string;
  pattern: string;
  flags: 'u' | 'iu';
}

export function loadFixtureIdentifierPatterns(filePath: string = FIXTURE_IDENTIFIER_PATTERNS_PATH): FixtureIdentifierPattern[] {
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { patterns?: unknown };
  if (!Array.isArray(parsed.patterns)) throw new Error('[Fixture DB] identifier patterns file has no patterns list');
  return parsed.patterns.map((entry) => {
    const { id, name, pattern, flags } = (entry ?? {}) as Record<string, unknown>;
    if (typeof id !== 'string' || typeof name !== 'string' || typeof pattern !== 'string' || (flags !== 'u' && flags !== 'iu')) {
      throw new Error('[Fixture DB] identifier pattern entries need id, name, pattern and flags u or iu');
    }
    return { id, name, pattern, flags };
  });
}

/** What feature seeding did; null keys were not part of the run. */
export interface FixtureFeatureReport {
  switches: string[];
  relexed: number | null;
  identifierDocuments: number | null;
  tableRowsWritten: number | null;
  dupClustered: number | null;
  /** Entries added to the database inputs hash (sqlSha256); none when every switch is off. */
  inputs: Record<string, string>;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/**
 * D-09, D-15, D-19, D-28, D-49: a prechunked fixture database after the rebuild commands of the Phase 4.2 ingestion-side switches the
 * run's environment turns on, through the product code those commands run: rag:relex with the typed configuration (tenant lexical
 * options from resolveLexicalOptions, stamps), rag:identifiers with the fixture pattern inserted as the owner, rag:table-rows, and
 * rag:dup-clusters with evalRun (a fixture threshold entry applies here and nowhere else). Runs after the fixture edge and the run's
 * process environment are in place, because these modules read the app environment when first imported. Every switch off: no read,
 * no write and no new inputs entry, so the database equals the plain build.
 */
export async function seedFixtureFeatures(
  fixture: { db: PGlite; fixtureUserId: string; sqlSha256: Record<string, string> },
  options: { deploymentMode: DeploymentMode; admin: RpcClient; patternsPath?: string },
): Promise<FixtureFeatureReport> {
  const { loadRagConfig } = await import('@/lib/rag/config');
  const { getRagDeps } = await import('@/lib/rag/deps');
  const config = loadRagConfig(getRagDeps().ragEnv());
  const { lexicalDictionary, lexicalStemIt, identifierIndex, tableLookup, dupClusters, lexicalQuantity } = config.v2;
  // Plan 03.3-23: RAG_LEXICAL_QUANTITY is the fourth lexical switch (lexicalOptionsOn); rag:relex moves the chunks to version 6 to 9.
  const lexical = lexicalDictionary || lexicalStemIt || identifierIndex || lexicalQuantity;
  const report: FixtureFeatureReport = {
    switches: [],
    relexed: null,
    identifierDocuments: null,
    tableRowsWritten: null,
    dupClustered: null,
    inputs: {},
  };
  if (!lexical && !tableLookup && !dupClusters) return report;
  report.switches = [
    ...(lexicalDictionary ? ['RAG_LEXICAL_DICTIONARY'] : []),
    ...(lexicalStemIt ? ['RAG_LEXICAL_STEM_IT'] : []),
    ...(identifierIndex ? ['RAG_IDENTIFIER_INDEX'] : []),
    ...(lexicalQuantity ? ['RAG_LEXICAL_QUANTITY'] : []),
    ...(tableLookup ? ['RAG_TABLE_LOOKUP'] : []),
    ...(dupClusters ? ['RAG_DUP_CLUSTERS'] : []),
  ];

  const { mintScope, scopeKey } = await import('@/lib/rag/tenant/scope');
  const scope = options.deploymentMode === 'multi-tenant' ? mintScope('personal', fixture.fixtureUserId, null) : mintScope('single', null, null);
  const tenantKey = scopeKey(scope).toLowerCase();

  if (identifierIndex) {
    const { validateIdentifierPattern } = await import('@/lib/rag/identifiers/validate');
    for (const entry of loadFixtureIdentifierPatterns(options.patternsPath)) {
      const checked = validateIdentifierPattern(entry.pattern, entry.flags);
      if (!checked.ok) throw new Error(`[Fixture DB] fixture identifier pattern ${entry.id} is rejected by the pattern validator`);
      await fixture.db.query(
        'INSERT INTO public.rag_identifier_patterns (id, tenant_key, name, pattern, flags, enabled) VALUES ($1, $2, $3, $4, $5, true)',
        [entry.id, tenantKey, entry.name, entry.pattern, entry.flags],
      );
    }
  }

  if (lexical) {
    const { resolveLexicalOptions } = await import('@/lib/rag/lexical/resolve-options');
    const { effectiveLexicalVersion } = await import('@/lib/rag/config');
    const resolved = await resolveLexicalOptions(scope, config, { language: null });
    if (resolved.warnings.length > 0) throw new Error(`[Fixture DB] lexical options did not load: ${resolved.warnings.join(', ')}`);
    const version = effectiveLexicalVersion(config);
    report.inputs[`lexical_effective_version:${version}`] = sha256Hex(String(version));
    if (resolved.stamp.dictVersion) report.inputs[`lexical_dict_version:${resolved.stamp.dictVersion}`] = sha256Hex(resolved.stamp.dictVersion);
    if (resolved.stamp.patterns) report.inputs[`lexical_patterns:${resolved.stamp.patterns}`] = sha256Hex(resolved.stamp.patterns);
    const relex = await runRelex({
      db: options.admin,
      batchSize: 500,
      tenantKey,
      config,
      resolveScope: async (key) => (key === tenantKey ? { ok: true, scope } : { ok: false, reason: 'unknown_tenant' }),
    });
    if (relex.warnings?.length) throw new Error(`[Fixture DB] relex reported ${relex.warnings.join(', ')}`);
    report.relexed = relex.updated;
  }

  if (identifierIndex) {
    const { backfillIdentifiers } = await import('@/lib/rag/identifiers/backfill');
    const indexed = await backfillIdentifiers({ db: options.admin, scope });
    if (indexed.failed > 0) throw new Error(`[Fixture DB] identifier backfill failed for ${indexed.failed} documents`);
    report.identifierDocuments = indexed.documents;
  }

  if (tableLookup) {
    const { backfillTableRows } = await import('@/lib/rag/tables/backfill');
    const tables = await backfillTableRows({ db: options.admin, scope });
    if (tables.failed > 0) throw new Error(`[Fixture DB] table-row backfill failed for ${tables.failed} documents`);
    report.tableRowsWritten = tables.rowsWritten;
    report.inputs['table_rows:on'] = sha256Hex('on');
  }

  if (dupClusters) report.dupClustered = await runFixtureDupClusters(options.admin, tenantKey, report.inputs);

  Object.assign(fixture.sqlSha256, report.inputs);
  return report;
}

/** rag:dup-clusters with evalRun for one tenant (a fixture threshold entry applies here only); records the dup_clusters:eval_run input. */
async function runFixtureDupClusters(admin: RpcClient, tenantKey: string, inputs: Record<string, string>): Promise<number> {
  const { runDupBackfill } = await import('@/lib/rag/dedupe/backfill');
  const clustered = await runDupBackfill({ db: admin, tenantKey, evalRun: true });
  const paramsPath = path.join(REPO_ROOT, 'eval/config/dup-cluster-params.json');
  inputs['dup_clusters:eval_run'] = sha256Hex(fs.existsSync(paramsPath) ? fs.readFileSync(paramsPath, 'utf8') : '');
  return clustered.clustered;
}

/**
 * Plan 04.4-18: the ingest fixture mode builds no duplicate clusters at ingestion (its build env leaves RAG_DUP_CLUSTERS off). For a run
 * whose effective config has dupClusters on, and only while no chunk of the tenant has a cluster yet, run the same rag:dup-clusters step
 * as the prechunked mode and record `dup_clusters:eval_run` plus the clustered count. Every other run reads one config value and writes
 * nothing.
 */
export async function seedIngestDupClusters(
  fixture: { db: PGlite; fixtureUserId: string; sqlSha256: Record<string, string> },
  options: { deploymentMode: DeploymentMode; admin: RpcClient },
): Promise<number | null> {
  const { loadRagConfig } = await import('@/lib/rag/config');
  const { getRagDeps } = await import('@/lib/rag/deps');
  if (!loadRagConfig(getRagDeps().ragEnv()).v2.dupClusters) return null;
  const { mintScope, scopeKey } = await import('@/lib/rag/tenant/scope');
  const scope = options.deploymentMode === 'multi-tenant' ? mintScope('personal', fixture.fixtureUserId, null) : mintScope('single', null, null);
  const tenantKey = scopeKey(scope).toLowerCase();
  const existing = await fixture.db.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM public.document_chunks WHERE tenant_key = $1 AND dup_cluster_id IS NOT NULL',
    [tenantKey],
  );
  if ((existing.rows[0]?.n ?? 0) > 0) return null;
  const inputs: Record<string, string> = {};
  const clustered = await runFixtureDupClusters(options.admin, tenantKey, inputs);
  inputs[`dup_clusters:clustered:${clustered}`] = sha256Hex(String(clustered));
  Object.assign(fixture.sqlSha256, inputs);
  return clustered;
}

/** What lexical statistics seeding did for a bm25 run (D-36); null when the run's effective scoring is ts_rank_cd. */
export interface RunLexicalStatsReport {
  k1: number;
  b: number;
  /** The run's effective DF mode (D-44, D-45): `cluster` also enabled and rebuilt corpus chunks_cluster. */
  dfMode: 'raw' | 'cluster';
  /** 04.4-21/22: the effective lexical scoring; ts_rank_cd here means the statistics were built for RAG_RERANK_LOCAL_STATS=tenant only. */
  scoring: 'bm25' | 'ts_rank_cd';
  /** 04.4-22 (D-58): present only while the effective RAG_RERANK_LOCAL_STATS is tenant. */
  rerankLocalStats?: 'tenant';
  tenants: import('./lexical-stats.mts').TenantLexicalStats[];
}

/**
 * D-36: after the corpus is loaded and relexed (and after seedFixtureFeatures and the ingest clustering step), enable and rebuild the
 * lexical statistics of every fixture tenant, the isolated table_split, q62, dominant-language and compare tenants included, when the run's effective scoring (the app
 * config under the run's environment) is bm25; with the effective DF mode `cluster` (plan 04.4-18) the cluster corpus too. Under ts_rank_cd nothing is read or written and the database inputs hash is unchanged, so the four statistics
 * tables stay empty.
 */
export async function seedRunLexicalStats(fixture: {
  db: PGlite;
  sqlSha256: Record<string, string>;
  tableSplitTenants?: ReadonlyArray<{ db: PGlite; tenantKey: string }>;
  q62Tenant?: { db: PGlite; tenantKey: string };
  dominantLanguageTenant?: { db: PGlite; tenantKey: string };
  q62CompareTenant?: { db: PGlite; tenantKey: string };
}): Promise<RunLexicalStatsReport | null> {
  const { loadRagConfig } = await import('@/lib/rag/config');
  const { getRagDeps } = await import('@/lib/rag/deps');
  const v2 = loadRagConfig(getRagDeps().ragEnv()).v2;
  const scoring = v2.lexicalScoring;
  // 04.4-22 (D-58): the local reranker's tenant statistics are the same tables, so a tenant-mode run builds them as a bm25 run does.
  const rerankTenant = v2.rerankLocalStats === 'tenant';
  // Plan 08.1-34: the common-term cutoff reads the same tables, so a run with the cutoff on builds them as a bm25 run does.
  const cutoff = v2.lexicalDfCutoff.effective;
  if (scoring.mode !== 'bm25' && !rerankTenant && !cutoff) return null;
  const { fixtureTenantKeys, seedFixtureLexicalStats } = await import('./lexical-stats.mts');
  const seedOptions = scoring.dfMode === 'cluster' ? { cluster: true } : {};
  const tenants = await seedFixtureLexicalStats(fixture.db, await fixtureTenantKeys(fixture.db), seedOptions);
  for (const tenant of fixture.tableSplitTenants ?? []) tenants.push(...(await seedFixtureLexicalStats(tenant.db, [tenant.tenantKey], seedOptions)));
  // The isolated q62 (06.2-22) and dominant-language (06.2-41) tenants are separate databases; their items search them under bm25 too.
  for (const tenant of [fixture.q62Tenant, fixture.dominantLanguageTenant, fixture.q62CompareTenant]) {
    if (tenant) tenants.push(...(await seedFixtureLexicalStats(tenant.db, [tenant.tenantKey], seedOptions)));
  }
  if (scoring.mode === 'bm25') fixture.sqlSha256['lexical_stats:bm25'] = sha256Hex('bm25');
  if (scoring.dfMode === 'cluster') fixture.sqlSha256['lexical_stats:cluster'] = sha256Hex('cluster');
  if (rerankTenant) fixture.sqlSha256['lexical_stats:rerank_tenant'] = sha256Hex('rerank_tenant');
  if (cutoff) fixture.sqlSha256['lexical_stats:df_cutoff'] = sha256Hex('df_cutoff');
  return {
    k1: scoring.k1,
    b: scoring.b,
    dfMode: scoring.dfMode,
    scoring: scoring.mode === 'bm25' ? 'bm25' : 'ts_rank_cd',
    ...(rerankTenant ? { rerankLocalStats: 'tenant' as const } : {}),
    tenants,
  };
}

/** Phase 12 (plan 12-09): `ready` converts and marks every fixture tenant ready; `not_ready` stops after the conversion (state converting). */
export type HalfvecPrepare = 'ready' | 'not_ready';

export const HALFVEC_PREPARE_VALUES: readonly HalfvecPrepare[] = ['ready', 'not_ready'];

/** What the half-precision preparation did for a run (counts only); null when the run's effective RAG_DENSE_STORAGE is float4. */
export interface RunHalfvecReport {
  prepare: HalfvecPrepare;
  tenants: number;
  converted_rows: number;
}

const HALFVEC_CONVERT_BATCH = 500;

/**
 * Plan 12-09: enable, convert (batches of 500 from the stored cursor until has_more is false) and, unless `not_ready`, mark ready each
 * tenant through the 1050 functions, the calls `npm run rag:halfvec` makes. A tenant already in the asked state is left as it is.
 * Returns the rows the conversion wrote or refreshed.
 */
export async function prepareFixtureHalfvec(db: PGlite, tenantKeys: readonly string[], prepare: HalfvecPrepare = 'ready'): Promise<number> {
  if (!HALFVEC_PREPARE_VALUES.includes(prepare)) throw new Error('[Fixture DB] halfvec preparation is ready or not_ready');
  let converted = 0;
  for (const tenantKey of tenantKeys) {
    const state = await db.query<{ status: string; converted_at: string | null; convert_cursor: string | null }>(
      `SELECT s.status, s.converted_at, s.convert_cursor
         FROM (SELECT 1) one LEFT JOIN public.rag_halfvec_state s ON s.tenant_key = $1`,
      [tenantKey],
    );
    const row = state.rows[0];
    if (row?.status === 'ready') {
      if (prepare === 'not_ready') throw new Error('[Fixture DB] a ready tenant cannot be prepared not_ready');
      continue;
    }
    if (prepare === 'not_ready' && row?.status === 'converting' && row.converted_at !== null) continue;
    await db.query('SELECT * FROM public.rag_halfvec_enable($1)', [tenantKey]);
    let after: string | null = row?.status === 'converting' ? row.convert_cursor : null;
    for (;;) {
      const batch = (
        await db.query<{ to_insert: string | number; to_update: string | number; has_more: boolean; next_after: string | null }>(
          'SELECT * FROM public.rag_halfvec_convert_batch($1, $2::uuid, $3, true)',
          [tenantKey, after, HALFVEC_CONVERT_BATCH],
        )
      ).rows[0];
      if (!batch) throw new Error('[Fixture DB] rag_halfvec_convert_batch returned no row');
      converted += Number(batch.to_insert) + Number(batch.to_update);
      if (batch.has_more !== true) break;
      after = batch.next_after;
    }
    if (prepare === 'ready') await db.query('SELECT * FROM public.rag_halfvec_mark_ready($1)', [tenantKey]);
  }
  return converted;
}

/**
 * Plan 12-09: when the run's effective RAG_DENSE_STORAGE (the app config under the run's environment) is halfvec, prepare every fixture
 * tenant after seeding, in both fixture modes: the tenants of the main database and of the isolated table_split, q62, dominant-language,
 * compare and cap databases. Records the input `halfvec:<prepare>`. At float4 nothing is read or written and the inputs are unchanged.
 */
export async function seedRunHalfvec(
  fixture: {
    db: PGlite;
    sqlSha256: Record<string, string>;
    tableSplitTenants?: ReadonlyArray<{ db: PGlite; tenantKey: string }>;
    q62Tenant?: { db: PGlite; tenantKey: string };
    dominantLanguageTenant?: { db: PGlite; tenantKey: string };
    q62CompareTenant?: { db: PGlite; tenantKey: string };
  },
  options: { prepare?: HalfvecPrepare; extraTenants?: ReadonlyArray<{ db: PGlite; tenantKey: string } | undefined> } = {},
): Promise<RunHalfvecReport | null> {
  const { loadRagConfig } = await import('@/lib/rag/config');
  const { getRagDeps } = await import('@/lib/rag/deps');
  if (loadRagConfig(getRagDeps().ragEnv()).denseStorage !== 'halfvec') return null;
  const prepare = options.prepare ?? 'ready';
  const { fixtureTenantKeys } = await import('./lexical-stats.mts');
  const mainKeys = await fixtureTenantKeys(fixture.db);
  let converted = await prepareFixtureHalfvec(fixture.db, mainKeys, prepare);
  let tenants = mainKeys.length;
  const isolated = [
    ...(fixture.tableSplitTenants ?? []),
    fixture.q62Tenant,
    fixture.dominantLanguageTenant,
    fixture.q62CompareTenant,
    ...(options.extraTenants ?? []),
  ];
  for (const tenant of isolated) {
    if (!tenant) continue;
    converted += await prepareFixtureHalfvec(tenant.db, [tenant.tenantKey], prepare);
    tenants += 1;
  }
  fixture.sqlSha256[`halfvec:${prepare}`] = sha256Hex(prepare);
  return { prepare, tenants, converted_rows: converted };
}

export async function createFixtureDatabase(options: {
  deploymentMode: DeploymentMode;
  corpusDir: string;
  fixtureMode?: FixtureMode;
  /** Variables the run reads from the app environment; the ingest mode sets them before it imports the app, which is earlier than the caller can. */
  processEnv?: Record<string, string>;
  /** Ingest mode only: fill the database through the queue (D-40). */
  ingestRouting?: import('./ingest-mode.mts').IngestRoutingOptions;
  supabaseGrants?: boolean;
  migrations?: boolean;
  setupSqlPath?: string;
  /** Rebuild lexical_text after corpus load. Defaults to whether migrations run: the relex RPCs come from 0402, so a migrations:false caller applies them and then calls runFixtureRelex. */
  relex?: boolean;
  /** Ingest mode only: candidate chunking profiles seeded before the first document. */
  chunkingProfiles?: import('../../src/lib/rag-eval/contracts.generated.ts').ChunkingProfile[];
  /** Ingest mode only: also load the isolated table_split tenants. */
  tableSplit?: boolean;
  /** Ingest mode only: the doc type the table_split documents are loaded with (default: the manifest's). */
  tableSplitDocType?: string;
  /** Ingest mode only: ingestion switches layered over the build's fixed ingest env. */
  ingestEnv?: Record<string, string>;
  /** Ingest mode only: also ingest the templated collection into the fixture tenant (plan 03.3-20). */
  templated?: boolean;
  /** D-27: dictionary rows written after the corpus load, in either fixture mode. */
  terminologySeed?: readonly TerminologySeedRow[];
  /** Also load the Phase 6.2 documents into their isolated tenant (q62-fixtures.mts), in either fixture mode. */
  q62?: boolean;
  /** Also load the dominant-language tenant (q62-fixtures.mts, plan 06.2-41), in either fixture mode. */
  dominantLanguage?: boolean;
  /** Ingest mode only: the tolerant build of the red-team ingest mode (buildIngestFixtureDatabase recordOutcomes). */
  recordOutcomes?: boolean;
  /** Ingest mode only: also ingest the typed and parse fixtures (default true). */
  includeTypedFixtures?: boolean;
  /** Also load the compare tenant (q62-fixtures.mts, plan 06.2-57), in either fixture mode. */
  q62Compare?: boolean;
}): Promise<FixtureDatabase> {
  const { deploymentMode, corpusDir } = options;
  if (deploymentMode !== 'single-tenant' && deploymentMode !== 'multi-tenant') {
    throw new Error(`[Fixture DB] unsupported deployment mode: ${String(deploymentMode)}`);
  }
  const fixtureMode = options.fixtureMode ?? 'prechunked';
  if (fixtureMode !== 'prechunked' && fixtureMode !== 'ingest') {
    throw new Error(`[Fixture DB] unsupported fixture mode: ${String(fixtureMode)}`);
  }
  if (fixtureMode === 'ingest') {
    // Loaded on demand: the ingest code reads its environment at import time, which prechunked runs must not disturb.
    const { buildIngestFixtureDatabase } = await import('./ingest-mode.mts');
    const built = await buildIngestFixtureDatabase({
      deploymentMode,
      corpusDir,
      processEnv: options.processEnv,
      supabaseGrants: options.supabaseGrants,
      migrations: options.migrations,
      setupSqlPath: options.setupSqlPath,
      ...(options.chunkingProfiles?.length ? { chunkingProfiles: options.chunkingProfiles } : {}),
      ...(options.ingestRouting ? { routing: options.ingestRouting } : {}),
      ...(options.tableSplit ? { tableSplit: true } : {}),
      ...(options.tableSplit && options.tableSplitDocType ? { tableSplitDocType: options.tableSplitDocType } : {}),
      ...(options.ingestEnv ? { ingestEnv: options.ingestEnv } : {}),
      ...(options.templated ? { templated: true } : {}),
      ...(options.q62 ? { q62: true } : {}),
      ...(options.dominantLanguage ? { dominantLanguage: true } : {}),
      ...(options.recordOutcomes ? { recordOutcomes: true } : {}),
      ...(options.includeTypedFixtures === false ? { includeTypedFixtures: false } : {}),
      ...(options.q62Compare ? { q62Compare: true } : {}),
    });
    if (options.terminologySeed?.length) {
      try {
        await seedTerminology(built.db, options.terminologySeed);
      } catch (error) {
        await built.q62Tenant?.db.close().catch(() => undefined);
        await built.dominantLanguageTenant?.db.close().catch(() => undefined);
        await built.q62CompareTenant?.db.close().catch(() => undefined);
        await built.db.close().catch(() => undefined);
        throw error;
      }
    }
    return built;
  }
  if (options.tableSplit) throw new Error('[Fixture DB] the table_split tenants need the ingest fixture mode');
  if (options.templated) throw new Error('[Fixture DB] the templated collection needs the ingest fixture mode');
  if (options.chunkingProfiles?.length) throw new Error('[Fixture DB] chunking profiles are seeded only in the ingest fixture mode');
  if (options.ingestRouting) throw new Error('[Fixture DB] routing and forced tiers need the ingest fixture mode');
  if (options.recordOutcomes) throw new Error('[Fixture DB] recordOutcomes needs the ingest fixture mode');

  const corpus = loadCorpus(corpusDir);
  const { db, sqlSha256 } = await createEmptyFixtureDatabase(options);
  try {
    // A setup from before document versions (no documents.lineage_id) holds every version as a plain document.
    const versioned = await hasPublicColumn(db, 'documents', 'lineage_id');
    const seeded = versioned ? corpus.documents : versionsAsPlainDocuments(corpus.documents);
    const writer = await prechunkedWriter(db, deploymentMode, versioned ? latestLineageVersions(corpus.documents) : undefined);
    for (const doc of seeded) await writer(doc);
    if (options.terminologySeed?.length) await seedTerminology(db, options.terminologySeed);
    if (options.relex ?? (options.migrations !== false)) {
      await runFixtureRelex(db);
      sqlSha256[LEXICAL_SHA_KEY] = crypto.createHash('sha256').update(String(LEXICAL_VERSION)).digest('hex');
    }
    if (versioned) await supersedeFixtureLineages(db, corpus.documents);
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }

  if (!options.q62 && !options.dominantLanguage && !options.q62Compare) return { db, fixtureUserId: FIXTURE_USER_ID, corpusSha256: corpus.corpusSha256, sqlSha256 };
  let q62Tenant: import('./q62-fixtures.mts').Q62Tenant | undefined;
  let dominantLanguageTenant: import('./q62-fixtures.mts').IsolatedFixtureTenant | undefined;
  let q62CompareTenant: import('./q62-fixtures.mts').IsolatedFixtureTenant | undefined;
  try {
    const fixtures = await import('./q62-fixtures.mts');
    const deps = {
      deploymentMode,
      createDatabase: () => createEmptyFixtureDatabase(options),
      prechunkedWriter,
      latestLineageVersions,
      supersedeFixtureLineages,
      runFixtureRelex,
      seedTerminology,
    };
    const hash = crypto.createHash('sha256').update(corpus.corpusSha256);
    if (options.q62) {
      q62Tenant = await fixtures.loadQ62PrechunkedTenant(deps);
      for (const part of fixtures.q62CorpusParts()) hash.update(Buffer.from([0])).update(part);
    }
    if (options.dominantLanguage) {
      dominantLanguageTenant = await fixtures.loadIsolatedPrechunkedTenant(fixtures.DOMINANT_LANGUAGE_TENANT, deps);
      for (const part of fixtures.dominantLanguageCorpusParts()) hash.update(Buffer.from([0])).update(part);
    }
    if (options.q62Compare) {
      q62CompareTenant = await fixtures.loadIsolatedPrechunkedTenant(fixtures.Q62_COMPARE_TENANT, deps);
      for (const part of fixtures.q62CompareCorpusParts()) hash.update(Buffer.from([0])).update(part);
    }
    return {
      db,
      fixtureUserId: FIXTURE_USER_ID,
      corpusSha256: hash.digest('hex'),
      sqlSha256,
      ...(q62Tenant ? { q62Tenant } : {}),
      ...(dominantLanguageTenant ? { dominantLanguageTenant } : {}),
      ...(q62CompareTenant ? { q62CompareTenant } : {}),
    };
  } catch (error) {
    await q62Tenant?.db.close().catch(() => undefined);
    await dominantLanguageTenant?.db.close().catch(() => undefined);
    await q62CompareTenant?.db.close().catch(() => undefined);
    await db.close().catch(() => undefined);
    throw error;
  }
}
