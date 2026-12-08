import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge, type FakeEdgeCall } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import type { BackendLegs, BackendSearchRequest, BackendTranslationSearchRequest, RetrievalBackend, TranslationHit } from '../../src/lib/rag/backend/types.ts';
import type { RetrievalFilterInput } from '../../src/lib/rag/backend/types.ts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';
import type { QueryVariant, RetrievalOptions, RetrievalResult, StageRecord } from '../../src/lib/rag/types.ts';

/**
 * Plan 09-35 (CAP-05, CAP-10, rule G9-B-2): the as-of purity matrix through runRetrieval of @/lib/rag. The harness (PGlite, the fake
 * edge, the deps, a recording pgvector backend), the fixture with its tempting chunks, the validity table and the registered period rule
 * (written once here, never read back from the database), the list-family classifier, the rows and the row runner. Invented neutral
 * nouns and generated tokens only. The app is loaded with dynamic import() after the fixture env is in place.
 */

export const AS_OF_MATRIX_MODE_ENV = 'AS_OF_MATRIX_MODE';

/** The seven asked dates of part one, each with the label of the main version valid on it. */
export const AS_OF_MATRIX_DATES: ReadonlyArray<{ date: string; valid: 'v1' | 'v2' | 'v3' }> = [
  { date: '2024-06-15', valid: 'v1' },
  { date: '2024-12-31', valid: 'v1' },
  { date: '2025-01-01', valid: 'v2' },
  { date: '2025-03-15', valid: 'v2' },
  { date: '2025-06-30', valid: 'v2' },
  { date: '2025-07-01', valid: 'v3' },
  { date: '2025-09-01', valid: 'v3' },
];
const CURRENT_DATES = new Set(['2025-07-01', '2025-09-01']);

/** Every list family the search stage can build; any other list id fails the run. */
export const AS_OF_LIST_FAMILIES: readonly string[] = [
  'dense:',
  'lexical:',
  'term:0',
  'attr:0',
  'dense_domain:',
  'dense_domain_control:',
  'dense_tr:',
  'lexical_tr:',
  'exact_id',
  'table:0',
  'ref:0',
];

/** The family of a list id: a family ending with a colon matches by prefix, any other by equality. */
export function listFamilyOf(listId: string): string {
  const family = AS_OF_LIST_FAMILIES.find((prefix) => (prefix.endsWith(':') ? listId.startsWith(prefix) : listId === prefix));
  if (!family) throw new assert.AssertionError({ message: `unknown list id ${listId}` });
  return family;
}

export type NeverKind = 'restricted' | 'foreign' | 'provisional';

export interface FixtureChunk {
  id: string;
  label: string;
  lineage: 'M' | 'L' | 'R' | 'F';
  from: string;
  to: string | null;
  successorFrom: string | null;
  never: NeverKind | null;
}

/** The registered period rule (09-GATES.md, D-36): valid from `from` to `to` inclusive, or, with no `to`, until the successor starts. */
export function periodRuleValid(chunk: Pick<FixtureChunk, 'from' | 'to' | 'successorFrom'>, asOf: string): boolean {
  if (chunk.from > asOf) return false;
  if (chunk.to !== null) return asOf <= chunk.to;
  return chunk.successorFrom === null || asOf < chunk.successorFrom;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Fixture: seed specifications, written as data before any insert.

const WORDS = 'quillet harbor lantern';
const PRIMARY = fixtureProcessEnv('http://127.0.0.1:9').RAG_PRIMARY_LANGUAGE as string;

interface VersionSpec {
  label: string;
  marker: string;
  current: boolean;
  provisional: boolean;
  createdAt: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  restricted: boolean;
}

interface LineageSpec {
  lineage: FixtureChunk['lineage'];
  tenant: 'caller' | 'foreign';
  versions: VersionSpec[];
}

function threeVersions(prefix: string, restricted: boolean): VersionSpec[] {
  const label = (n: number) => (prefix ? `${prefix}-v${n}` : `v${n}`);
  return [
    { label: label(1), marker: `${prefix}mark1`, current: false, provisional: false, createdAt: '2023-12-01T00:00:00Z', effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', restricted },
    { label: label(2), marker: `${prefix}mark2`, current: false, provisional: false, createdAt: '2024-12-01T00:00:00Z', effectiveFrom: '2025-01-01', effectiveTo: '2025-06-30', restricted },
    { label: label(3), marker: `${prefix}mark3`, current: true, provisional: false, createdAt: '2025-06-01T00:00:00Z', effectiveFrom: '2025-07-01', effectiveTo: null, restricted },
  ];
}

function lineageSpecs(mode: DeploymentMode): LineageSpec[] {
  const specs: LineageSpec[] = [
    { lineage: 'M', tenant: 'caller', versions: threeVersions('', false) },
    {
      lineage: 'L',
      tenant: 'caller',
      versions: [
        { label: 'late-draft', marker: 'draftmark', current: false, provisional: true, createdAt: '2023-12-15T00:00:00Z', effectiveFrom: '2024-01-01', effectiveTo: '2025-07-31', restricted: false },
        { label: 'late', marker: 'latemark', current: true, provisional: false, createdAt: '2025-08-01T00:00:00Z', effectiveFrom: null, effectiveTo: null, restricted: false },
      ],
    },
    { lineage: 'R', tenant: 'caller', versions: threeVersions('restricted', true) },
  ];
  void mode;
  return specs;
}

interface SeedVersion extends VersionSpec {
  lineage: FixtureChunk['lineage'];
  tenant: 'caller' | 'foreign';
  lineageId: string;
  docId: string;
  chunkId: string;
  version: number;
  successorDocId: string | null;
  text: string;
  chunk: FixtureChunk;
}

function neverOf(lineage: FixtureChunk['lineage'], version: VersionSpec): NeverKind | null {
  if (lineage === 'R') return 'restricted';
  if (lineage === 'F') return 'foreign';
  return version.provisional ? 'provisional' : null;
}

/** The validity table from the seed specifications alone: from = effective_from or the creation date (UTC); to; the successor's from. */
function buildSeedVersions(mode: DeploymentMode, idOf: () => string): SeedVersion[] {
  const out: SeedVersion[] = [];
  for (const spec of lineageSpecs(mode)) {
    const lineageId = idOf();
    const ids = spec.versions.map(() => ({ docId: idOf(), chunkId: idOf() }));
    const fromOf = (v: VersionSpec) => v.effectiveFrom ?? v.createdAt.slice(0, 10);
    spec.versions.forEach((v, index) => {
      const next = spec.versions[index + 1];
      const chunk: FixtureChunk = {
        id: ids[index]!.chunkId,
        label: v.label,
        lineage: spec.lineage,
        from: fromOf(v),
        to: v.effectiveTo,
        successorFrom: next ? fromOf(next) : null,
        never: neverOf(spec.lineage, v),
      };
      out.push({
        ...v,
        lineage: spec.lineage,
        tenant: spec.tenant,
        lineageId,
        docId: ids[index]!.docId,
        chunkId: ids[index]!.chunkId,
        version: index + 1,
        successorDocId: next ? ids[index + 1]!.docId : null,
        text: `${WORDS} ${v.marker} periodic note`,
        chunk,
      });
    });
  }
  return out;
}

/** The validity table of a mode with placeholder ids: what the parent's oracle self-test reads, with no database. */
export function asOfFixtureChunks(mode: DeploymentMode): FixtureChunk[] {
  let n = 0;
  return buildSeedVersions(mode, () => `placeholder-${(n += 1)}`).map((v) => v.chunk);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Rows.

export interface RunEvidence {
  stages: readonly StageRecord[];
  edgeCalls: readonly FakeEdgeCall[];
  backendCalls: readonly RecordedBackendCall[];
  result: RetrievalResult;
}

export interface AsOfMatrixRow {
  id: string;
  /** Additions to the base env. */
  env: Record<string, string>;
  ingestEnv?: Record<string, string>;
  query: string;
  queryVariants?: QueryVariant[];
  options?: RetrievalOptions;
  /** The list families the row must show at least once across its runs, in the legs of a valid chunk. */
  families: string[];
  /** Exact list ids required in the legs of a valid chunk on their witness dates. */
  listIds: string[];
  /** The witness dates of listIds: all seven, the two current-version dates, or a per-id choice. */
  witness: 'all' | 'current' | Record<string, 'all' | 'current'>;
  /** Throws when the row's list did not run, on every date. */
  evidence: (run: RunEvidence) => void;
  /** Rows that stand down while RAG_EFFECTIVE_DATES is on: the record, its status and detail, and the list id that must be absent. */
  standsDown?: { record: string; status: string; detail?: string; listId: string };
}

function stage(stages: readonly StageRecord[], name: string): StageRecord | undefined {
  return stages.find((record) => record.name === name);
}

function calledRpc(calls: readonly FakeEdgeCall[], fn: string): boolean {
  return calls.some((call) => call.path.endsWith(`/rpc/${fn}`));
}

const BM25_ROW: AsOfMatrixRow = {
  id: 'bm25',
  env: { RAG_LEXICAL_SCORING: 'bm25' },
  query: `What does the ${WORDS} note say?`,
  families: ['lexical:'],
  listIds: ['lexical:0'],
  witness: 'all',
  evidence: ({ stages, edgeCalls }) => {
    const search = stage(stages, 'search');
    const detail = search?.detail ?? '';
    assert.ok(detail.split(';').includes('lexical_scoring_bm25'), `row bm25: the search detail lacks lexical_scoring_bm25 (detail: ${detail})`);
    for (const code of ['lexical_stats_unavailable', 'lexical_bm25_failed']) {
      assert.ok(!detail.split(';').includes(code), `row bm25: the search detail holds ${code}`);
    }
    assert.ok(calledRpc(edgeCalls, 'rag_bm25_search_chunks'), 'row bm25: the edge saw no rag_bm25_search_chunks call');
  },
};

export const AS_OF_MATRIX_ROWS: readonly AsOfMatrixRow[] = [BM25_ROW];

// ---------------------------------------------------------------------------------------------------------------------------------
// Harness.

export interface RecordedBackendCall {
  kind: 'search' | 'searchTranslations';
  chunkIds: string[];
}

export interface AsOfPurityReport {
  rows: Set<string>;
  crossRuns: number;
  noDateControls: number;
  failsafeRuns: number;
  familiesSeen: Set<string>;
  wrongReturned: number;
  wrongHanded: number;
  neverReturned: number;
  neverHanded: number;
  translationAllowance: number;
}

type RagModule = typeof import('../../src/lib/rag/index.ts');

interface AppModules {
  rag: RagModule;
  deps: typeof import('../../src/lib/rag/deps.ts');
  config: typeof import('../../src/lib/rag/config.ts');
  registry: typeof import('../../src/lib/rag/backend/registry.ts');
  languages: typeof import('../../src/lib/rag/lang/settings.ts');
}

export interface AsOfMatrixHarness {
  mode: DeploymentMode;
  db: PGlite;
  edge: FakeEdge;
  client: SupabaseClient;
  app: AppModules;
  /** The caller's scope with access key 'all' only. */
  scope: TenantScope;
  /** The caller's scope without access keys (the restricted control). */
  bareScope: TenantScope;
  tenantKey: string;
  table: Map<string, FixtureChunk>;
  byLabel: Map<string, FixtureChunk>;
  report: AsOfPurityReport;
  startedAt: number;
  backendCalls: RecordedBackendCall[];
}

const BASE_ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'true',
  RAG_VERSION_SCOPE: 'true',
  RAG_AS_OF_FILTER: 'true',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_QUERY_LAYER: 'false',
};

let opened = false;

async function asService(db: PGlite, sql: string, params: unknown[] = []): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec('SET LOCAL ROLE service_role');
    await tx.query(sql, params);
  });
}

function vec(text: string): string {
  return `[${embedText(text).join(',')}]`;
}

async function insertVersion(db: PGlite, v: SeedVersion, tenantKey: string, userId: string | null, groups: string[]): Promise<void> {
  const columns: [string, unknown, string?][] = [
    ['id', v.docId],
    ['filename', `asof-${v.lineageId.slice(0, 8)}-v${v.version}.md`],
    ['content', v.text],
    ['lineage_id', v.lineageId],
    ['version', v.version],
    ['is_current', v.current],
    ['status', 'ready'],
    ['superseded_by', v.successorDocId],
    ['provisional', v.provisional],
    ['content_hash', crypto.randomUUID()],
    ['created_at', v.createdAt, 'timestamptz'],
    ['effective_from', v.effectiveFrom, 'date'],
    ['effective_to', v.effectiveTo, 'date'],
    ['access_groups', groups, 'text[]'],
    ['doc_type', 'general'],
    ...(userId ? [['user_id', userId] as [string, unknown]] : []),
  ];
  await db.query(
    `INSERT INTO documents (${columns.map(([name]) => name).join(', ')})
     VALUES (${columns.map(([, , cast], index) => (cast ? `$${index + 1}::${cast}` : `$${index + 1}`)).join(', ')})`,
    columns.map(([, value]) => value),
  );
  await db.query(
    `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, chunk_index, provisional,
                                  effective_from, effective_to, doc_type)
     VALUES ($1, $2, $3, $4::vector, $3, $5, $6, 'ready', 0, $7, $8::date, $9::date, 'general')`,
    [v.chunkId, v.docId, v.text, v.current ? vec(v.text) : null, tenantKey, v.current, v.provisional, v.effectiveFrom, v.effectiveTo],
  );
  await db.query('UPDATE document_chunks SET access_groups = $2::text[] WHERE id = $1', [v.chunkId, groups]);
}

/** The database, the fake edge, the env, the app import, the seeded fixture, the validity table and the scopes; once per process. */
export async function openAsOfMatrix({ mode }: { mode: DeploymentMode }): Promise<AsOfMatrixHarness> {
  if (opened) throw new Error('[As-of matrix] openAsOfMatrix runs once per process: the deployment mode is fixed at the first app import');
  opened = true;
  const startedAt = Date.now();
  const { db } = await createEmptyFixtureDatabase({ deploymentMode: mode });
  const edge = await startFakeEdge({ db, recordRpcArgs: true });
  const fixtureEnv = fixtureProcessEnv(edge.url);
  Object.assign(process.env, fixtureEnv, { NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode, MYRAG_DEPLOYMENT_MODE: mode });

  const app: AppModules = {
    rag: await import('../../src/lib/rag/index.ts'),
    deps: await import('../../src/lib/rag/deps.ts'),
    config: await import('../../src/lib/rag/config.ts'),
    registry: await import('../../src/lib/rag/backend/registry.ts'),
    languages: await import('../../src/lib/rag/lang/settings.ts'),
  };
  const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
  const accessBrand = await import('../../src/lib/rag/tenant/access-brand.ts');
  const client = createClient(edge.url, fixtureEnv.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } });

  const multi = mode === 'multi-tenant';
  const tenantKey = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const bareScope = multi ? scopeModule.mintScope('personal', FIXTURE_USER_ID, null) : scopeModule.mintScope('single', null, null);
  const scope = scopeModule.withAccess(bareScope, accessBrand.mintAccessScope('keys', ['all']));
  const restrictedGroup = `g:${crypto.randomUUID()}`;

  const versions = buildSeedVersions(mode, () => crypto.randomUUID());
  const table = new Map(versions.map((v) => [v.chunkId, v.chunk]));
  const byLabel = new Map(versions.map((v) => [v.label, v.chunk]));
  // Newest version first: every superseded row points at an existing successor.
  for (const v of [...versions].reverse()) {
    if (v.tenant !== 'caller') continue;
    await insertVersion(db, v, tenantKey, multi ? FIXTURE_USER_ID : null, v.restricted ? [restrictedGroup] : ['all']);
  }
  await db.query("UPDATE document_chunks SET language = $2 WHERE tenant_key = $1", [tenantKey, sourceLanguage()]);
  await asService(db, 'SELECT public.rag_lexstats_enable($1)', [tenantKey]);
  await asService(db, 'SELECT * FROM public.rag_lexstats_rebuild($1)', [tenantKey]);

  return {
    mode,
    db,
    edge,
    client,
    app,
    scope,
    bareScope,
    tenantKey,
    table,
    byLabel,
    startedAt,
    backendCalls: [],
    report: {
      rows: new Set(),
      crossRuns: 0,
      noDateControls: 0,
      failsafeRuns: 0,
      familiesSeen: new Set(),
      wrongReturned: 0,
      wrongHanded: 0,
      neverReturned: 0,
      neverHanded: 0,
      translationAllowance: 0,
    },
  };
}

/** The source language of every chunk: the last supported code of the fixture env that is not the translation target. */
function sourceLanguage(): string {
  const codes = (fixtureProcessEnv('http://127.0.0.1:9').RAG_SUPPORTED_LANGUAGES as string).split(',').map((code) => code.trim());
  const other = codes.filter((code) => code !== PRIMARY);
  return other[other.length - 1] as string;
}

export async function closeAsOfMatrix(harness: AsOfMatrixHarness): Promise<void> {
  harness.app.deps.resetRagDepsForTests();
  harness.app.registry.resetRetrievalBackendForTests();
  await harness.edge.close();
  await harness.db.close();
}

// ---------------------------------------------------------------------------------------------------------------------------------
// One run.

interface RunOutcome {
  result: RetrievalResult;
  edgeCalls: FakeEdgeCall[];
  edgeErrors: number;
  backendCalls: RecordedBackendCall[];
  config: ReturnType<AppModules['config']['loadRagConfig']>;
}

function installRun(harness: AsOfMatrixHarness, rowEnv: Record<string, string>, extraDeps: Record<string, unknown>): void {
  const { deps, config, registry, languages } = harness.app;
  deps.resetRagDepsForTests();
  deps.setRagDepsForTests({
    ragEnv: () => rowEnv,
    adminClient: () => harness.client,
    embedder: async (text: string) => embedText(text),
    ...extraDeps,
  } as Parameters<typeof deps.setRagDepsForTests>[0]);
  config.resetRagConfigForTests();
  registry.resetRetrievalBackendForTests();
  languages.resetLanguageSettingsForTests();
  const real = registry.getRetrievalBackend();
  const recording = Object.create(real) as RetrievalBackend;
  Object.defineProperty(recording, 'search', {
    value: async (req: BackendSearchRequest): Promise<BackendLegs> => {
      const legs = await real.search(req);
      harness.backendCalls.push({ kind: 'search', chunkIds: [...legs.dense, ...legs.lexical].map((hit) => hit.chunkId) });
      return legs;
    },
  });
  if (real.searchTranslations) {
    const translate = real.searchTranslations.bind(real);
    Object.defineProperty(recording, 'searchTranslations', {
      value: async (req: BackendTranslationSearchRequest): Promise<TranslationHit[]> => {
        const hits = await translate(req);
        harness.backendCalls.push({ kind: 'searchTranslations', chunkIds: hits.map((item) => item.hit.chunkId) });
        return hits;
      },
    });
  }
  registry.setRetrievalBackendForTests(recording);
}

async function runOnce(
  harness: AsOfMatrixHarness,
  input: {
    row: AsOfMatrixRow;
    rowEnv: Record<string, string>;
    scope: TenantScope;
    filters: RetrievalFilterInput | undefined;
    extraDeps?: Record<string, unknown>;
  },
): Promise<RunOutcome> {
  installRun(harness, input.rowEnv, input.extraDeps ?? {});
  const callsBefore = harness.edge.calls.length;
  const errorsBefore = harness.edge.errors.length;
  harness.backendCalls.length = 0;
  const result = await harness.app.rag.runRetrieval({
    scope: input.scope,
    query: input.row.query,
    profile: 'eval',
    options: { ragMode: 'balanced', webSearchEnabled: false, ...(input.row.options ?? {}) },
    signal: new AbortController().signal,
    ...(input.filters ? { retrievalFilters: input.filters } : {}),
    ...(input.row.queryVariants ? { queryVariants: input.row.queryVariants } : {}),
  });
  return {
    result,
    edgeCalls: harness.edge.calls.slice(callsBefore),
    edgeErrors: harness.edge.errors.length - errorsBefore,
    backendCalls: [...harness.backendCalls],
    config: harness.app.config.loadRagConfig(input.rowEnv),
  };
}

const AS_OF_RPC_PATH = '/rest/v1/rpc/rag_as_of_valid_chunks';

function asOfCalls(calls: readonly FakeEdgeCall[]): FakeEdgeCall[] {
  return calls.filter((call) => call.path.endsWith(AS_OF_RPC_PATH));
}

function checkedIds(calls: readonly FakeEdgeCall[]): string[] {
  return asOfCalls(calls).flatMap((call) => (Array.isArray(call.args?.p_chunk_ids) ? (call.args.p_chunk_ids as string[]) : []));
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Oracle.

type Level = 'returned' | 'handed';
type Kind = 'wrong_version' | NeverKind | 'unknown_chunk' | 'unknown_list';

export interface OracleViolation {
  label: string;
  kind: Kind;
  legs: string[];
}

function judge(harness: AsOfMatrixHarness, chunkId: string, asOf: string): { label: string; kind: Kind } | null {
  const chunk = harness.table.get(chunkId);
  if (!chunk) return { label: chunkId, kind: 'unknown_chunk' };
  if (chunk.never) return { label: chunk.label, kind: chunk.never };
  if (!periodRuleValid(chunk, asOf)) return { label: chunk.label, kind: 'wrong_version' };
  return null;
}

interface CellContext {
  row: string;
  mode: DeploymentMode;
  effectiveDates: boolean;
  sourceRecheck: boolean;
  date: string;
}

function purityFailure(harness: AsOfMatrixHarness, ctx: CellContext, list: string, label: string, level: Level, kind: Kind): never {
  const report = harness.report;
  if (kind === 'wrong_version') {
    if (level === 'returned') report.wrongReturned += 1;
    else report.wrongHanded += 1;
  } else if (kind === 'restricted' || kind === 'foreign' || kind === 'provisional') {
    if (level === 'returned') report.neverReturned += 1;
    else report.neverHanded += 1;
  }
  throw new assert.AssertionError({
    message:
      `as-of purity: row=${ctx.row} mode=${ctx.mode} effective_dates=${ctx.effectiveDates ? 'on' : 'off'} ` +
      `source_recheck=${ctx.sourceRecheck ? 'on' : 'off'} date=${ctx.date} list=${list} chunk=${label} level=${level} kind=${kind}`,
  });
}

function witnessOf(row: AsOfMatrixRow, listId: string): 'all' | 'current' {
  return typeof row.witness === 'string' ? row.witness : (row.witness[listId] ?? 'all');
}

function isWitnessDate(witness: 'all' | 'current', date: string): boolean {
  return witness === 'all' || CURRENT_DATES.has(date);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The cross.

export interface PurityOptions {
  rows?: readonly AsOfMatrixRow[];
  dates?: readonly string[];
  effectiveDates: boolean;
  sourceRecheck: boolean;
  extraEnv?: Record<string, string>;
  extraDeps?: Record<string, unknown>;
}

function rowEnvOf(row: AsOfMatrixRow, effectiveDates: boolean, sourceRecheck: boolean, extraEnv: Record<string, string> = {}): Record<string, string> {
  const fixture = fixtureProcessEnv('http://127.0.0.1:9');
  return {
    ...BASE_ENV,
    RAG_SUPPORTED_LANGUAGES: fixture.RAG_SUPPORTED_LANGUAGES as string,
    RAG_PRIMARY_LANGUAGE: fixture.RAG_PRIMARY_LANGUAGE as string,
    ...row.env,
    RAG_EFFECTIVE_DATES: effectiveDates ? 'true' : 'false',
    RAG_SOURCE_RECHECK: sourceRecheck ? 'true' : 'false',
    ...extraEnv,
  };
}

/** The cross for the given rows and dates under one pair of switch values, with assertions A0 to A8. */
export async function runAsOfPurityRows(harness: AsOfMatrixHarness, options: PurityOptions): Promise<void> {
  const rows = options.rows ?? AS_OF_MATRIX_ROWS;
  const dates = options.dates ?? AS_OF_MATRIX_DATES.map((entry) => entry.date);
  const { rag } = harness.app;
  for (const row of rows) {
    const rowFamilies = new Set<string>();
    for (const date of dates) {
      const ctx: CellContext = { row: row.id, mode: harness.mode, effectiveDates: options.effectiveDates, sourceRecheck: options.sourceRecheck, date };
      const parsed = rag.parseRetrievalFilters({ asOf: date }, { asOfFilter: true });
      assert.ok(parsed.ok && parsed.filters, `row ${row.id}: the as-of filter did not parse for ${date}`);
      const rowEnv = rowEnvOf(row, options.effectiveDates, options.sourceRecheck, options.extraEnv);
      const run = await runOnce(harness, { row, rowEnv, scope: harness.scope, filters: parsed.filters, extraDeps: options.extraDeps });
      const { result, edgeCalls, backendCalls, config } = run;
      const where = `row ${row.id} ${harness.mode} effective_dates=${options.effectiveDates} source_recheck=${options.sourceRecheck} date ${date}`;

      // A0: the as-of filter is effective and no dimension is inert.
      assert.equal(config.v2.asOfFilter, true, `${where}: A0 v2.asOfFilter`);
      assert.equal(config.v2.versionScope, true, `${where}: A0 v2.versionScope`);
      assert.equal(config.effectiveDates, options.effectiveDates, `${where}: A0 effectiveDates`);
      assert.equal(config.sourceRecheck, options.sourceRecheck, `${where}: A0 sourceRecheck`);

      // A1
      assert.notEqual(result.status, 'error', `${where}: A1 status error (${result.reason})`);
      assert.equal(run.edgeErrors, 0, `${where}: A1 the edge recorded errors: ${JSON.stringify(harness.edge.errors.slice(-run.edgeErrors))}`);

      // A2
      for (const candidate of result.candidates) {
        for (const listId of Object.keys(candidate.legs ?? {})) {
          if (!AS_OF_LIST_FAMILIES.some((f) => (f.endsWith(':') ? listId.startsWith(f) : listId === f))) {
            purityFailure(harness, ctx, listId, harness.table.get(candidate.chunk_id)?.label ?? candidate.chunk_id, 'handed', 'unknown_list');
          }
        }
      }

      // A3: the candidates are the whole rerank input, and each passed through the as-of check.
      const rerank = stage(result.stages, 'rerank');
      assert.equal(result.candidates.length, rerank?.candidates_in, `${where}: A3 candidates ${result.candidates.length} vs rerank in ${rerank?.candidates_in}`);
      const checked = checkedIds(edgeCalls);
      const checkedSet = new Set(checked);
      for (const candidate of result.candidates) {
        assert.ok(checkedSet.has(candidate.chunk_id), `${where}: A3 candidate ${harness.table.get(candidate.chunk_id)?.label ?? candidate.chunk_id} was not in p_chunk_ids`);
      }

      // A4: handed to rerank.
      for (const candidate of result.candidates) {
        const verdict = judge(harness, candidate.chunk_id, date);
        if (verdict) purityFailure(harness, ctx, Object.keys(candidate.legs ?? {}).sort().join(','), verdict.label, 'handed', verdict.kind);
      }

      // A5: returned, with the one registered reading: the late chunk in a translation return before its creation date.
      const lateId = harness.byLabel.get('late')?.id;
      const translationReturned = new Set(backendCalls.filter((call) => call.kind === 'searchTranslations').flatMap((call) => call.chunkIds));
      let allowance = false;
      const returnedSources: Array<{ list: string; ids: string[] }> = [
        ...backendCalls.map((call) => ({ list: call.kind, ids: call.chunkIds })),
        { list: 'p_chunk_ids', ids: checked },
      ];
      for (const source of returnedSources) {
        for (const id of source.ids) {
          const verdict = judge(harness, id, date);
          if (!verdict) continue;
          const allowed =
            verdict.kind === 'wrong_version' &&
            id === lateId &&
            date < '2025-08-01' &&
            (source.list === 'searchTranslations' || (source.list === 'p_chunk_ids' && translationReturned.has(id)));
          if (allowed) {
            allowance = true;
            continue;
          }
          purityFailure(harness, ctx, source.list, verdict.label, 'returned', verdict.kind);
        }
      }
      if (allowance) harness.report.translationAllowance += 1;

      // A6: the main version valid on the date is a candidate.
      const mainLabel = AS_OF_MATRIX_DATES.find((entry) => entry.date === date)?.valid;
      if (mainLabel) {
        const mainId = harness.byLabel.get(mainLabel)?.id;
        assert.ok(
          result.candidates.some((candidate) => candidate.chunk_id === mainId),
          `${where}: A6 the valid version ${mainLabel} is not a candidate (candidates: ${result.candidates.map((c) => harness.table.get(c.chunk_id)?.label).join(',')})`,
        );
      }

      // A7: the row's list ran.
      row.evidence({ stages: result.stages, edgeCalls, backendCalls, result });
      const validLegs = new Set<string>();
      for (const candidate of result.candidates) {
        const chunk = harness.table.get(candidate.chunk_id);
        if (!chunk || chunk.never || !periodRuleValid(chunk, date)) continue;
        for (const listId of Object.keys(candidate.legs ?? {})) {
          validLegs.add(listId);
          const family = listFamilyOf(listId);
          rowFamilies.add(family);
          harness.report.familiesSeen.add(family);
        }
      }
      for (const listId of row.listIds) {
        if (!isWitnessDate(witnessOf(row, listId), date)) continue;
        assert.ok(validLegs.has(listId), `${where}: A7 list ${listId} is not in the legs of a valid chunk (legs: ${[...validLegs].sort().join(',')})`);
      }

      // A8: the check path.
      const checks = asOfCalls(edgeCalls);
      assert.equal(checks.length, 1, `${where}: A8 expected one as-of check call, saw ${checks.length}`);
      assert.equal(checks[0]?.args?.p_as_of, date, `${where}: A8 p_as_of`);
      assert.ok(!calledRpc(edgeCalls, 'rag_source_recheck'), `${where}: A8 the source recheck RPC was called`);
      const recheck = stage(result.stages, 'source_recheck');
      assert.equal(recheck?.detail, `as_of=${date}`, `${where}: A8 source_recheck detail`);
      assert.equal(recheck?.counts?.checked, checkedSet.size, `${where}: A8 checked count`);

      harness.report.crossRuns += 1;
    }
    for (const family of row.families) {
      assert.ok(rowFamilies.has(family), `row ${row.id}: family ${family} never appeared in the legs of a valid chunk`);
    }
    harness.report.rows.add(row.id);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Controls.

export interface ControlInput {
  row: AsOfMatrixRow;
  scope?: TenantScope;
  /** Filters as given (no as-of date); ignored when asOf is set. */
  retrievalFilters?: RetrievalFilterInput;
  asOf?: string;
  oracleDate: string;
}

export interface ControlOutcome {
  result: RetrievalResult;
  violations: OracleViolation[];
  edgeCalls: FakeEdgeCall[];
  backendCalls: RecordedBackendCall[];
  asOfCheckCalls: number;
}

/** One control run with RAG_EFFECTIVE_DATES and RAG_SOURCE_RECHECK off; applies A1 and A2 and returns what the oracle finds for oracleDate. */
export async function runAsOfControl(harness: AsOfMatrixHarness, input: ControlInput): Promise<ControlOutcome> {
  let filters = input.retrievalFilters;
  if (input.asOf) {
    const parsed = harness.app.rag.parseRetrievalFilters({ asOf: input.asOf }, { asOfFilter: true });
    assert.ok(parsed.ok && parsed.filters, 'control: the as-of filter did not parse');
    filters = parsed.filters;
  }
  const rowEnv = rowEnvOf(input.row, false, false);
  const run = await runOnce(harness, { row: input.row, rowEnv, scope: input.scope ?? harness.scope, filters });
  const { result, edgeCalls } = run;
  const where = `control row ${input.row.id} ${harness.mode}`;
  if (result.status !== 'error') {
    assert.equal(run.edgeErrors, 0, `${where}: A1 the edge recorded errors`);
  }
  for (const candidate of result.candidates) for (const listId of Object.keys(candidate.legs ?? {})) listFamilyOf(listId);
  const violations: OracleViolation[] = [];
  for (const candidate of result.candidates) {
    const verdict = judge(harness, candidate.chunk_id, input.oracleDate);
    if (verdict) violations.push({ ...verdict, legs: Object.keys(candidate.legs ?? {}).sort() });
  }
  return { result, violations, edgeCalls, backendCalls: run.backendCalls, asOfCheckCalls: asOfCalls(edgeCalls).length };
}

/** The no-date control of a row (D-19, D-28, D-40): no as-of check and no as-of record; the oracle, asked about 2024-06-15, finds a wrong chunk. */
export async function runNoDateControl(harness: AsOfMatrixHarness, row: AsOfMatrixRow): Promise<OracleViolation[]> {
  const outcome = await runAsOfControl(harness, { row, oracleDate: '2024-06-15' });
  assert.equal(outcome.asOfCheckCalls, 0, `no-date control ${row.id}: an as-of check call was made`);
  for (const record of outcome.result.stages) {
    assert.ok(!(record.detail ?? '').startsWith('as_of='), `no-date control ${row.id}: stage ${record.name} carries an as-of detail`);
  }
  const wrong = outcome.violations.filter((v) => v.kind === 'wrong_version' && (v.label === 'v3' || v.label === 'late'));
  for (const family of row.families) {
    assert.ok(
      wrong.some((v) => v.legs.some((listId) => listFamilyOf(listId) === family)),
      `no-date control ${row.id}: no wrong-version chunk under family ${family} (violations: ${JSON.stringify(outcome.violations)})`,
    );
  }
  harness.report.noDateControls += 1;
  return outcome.violations;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Output and the parent side.

export function formatAsOfMatrixSummary(harness: AsOfMatrixHarness): string {
  const r = harness.report;
  const first =
    `[As-of matrix] ${harness.mode}: rows=${r.rows.size} cross_runs=${r.crossRuns} no_date_controls=${r.noDateControls} ` +
    `failsafe_runs=${r.failsafeRuns} families=${r.familiesSeen.size} wrong_returned=${r.wrongReturned} wrong_handed=${r.wrongHanded} ` +
    `never_returned=${r.neverReturned} never_handed=${r.neverHanded} translation_allowance=${r.translationAllowance} ` +
    `elapsed_ms=${Date.now() - harness.startedAt}`;
  const second = `[As-of matrix] ${harness.mode}: families_seen=${[...r.familiesSeen].sort().join(',')}`;
  return `${first}\n${second}`;
}

/** Starts the test file in a child process for one deployment mode, asserts its TAP summary and prints its [As-of matrix] lines again. */
export function runModeChild({ self, mode, envName }: { self: string; mode: DeploymentMode; envName: string }): void {
  // NODE_TEST_CONTEXT makes a nested node --test skip its files, so the child must not inherit it.
  const parentEnv: NodeJS.ProcessEnv = { ...process.env };
  delete parentEnv.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', self], {
    cwd: path.resolve(path.dirname(self), '../..'),
    encoding: 'utf8',
    env: { ...parentEnv, [envName]: mode },
    timeout: 600_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const output = `${result.stdout}\n${result.stderr}`;
  for (const line of output.split('\n')) {
    const at = line.indexOf('[As-of matrix]');
    if (at >= 0) console.log(line.slice(at));
  }
  // The child's TAP error blocks: the failing test's name and the first line of its message.
  const lines = output.split('\n');
  const failures = lines
    .flatMap((line, index) => {
      if (/^\s*not ok /.test(line)) return [line.trim()];
      if (line.trim() === 'error: |-') return [`  ${(lines.slice(index + 1).find((next) => next.trim() !== '') ?? '').trim()}`];
      if (/^\s*error: '/.test(line)) return [`  ${line.trim().slice('error: '.length)}`];
      return /as-of purity: row=/.test(line) ? [line.trim()] : [];
    })
    .slice(0, 80)
    .join('\n');
  assert.equal(result.status, 0, failures || output.slice(-3000));
  assert.ok(Number(/^# pass (\d+)$/m.exec(output)?.[1] ?? '0') > 0, `the child ran no tests:\n${output.slice(-2000)}`);
  for (const line of ['# fail 0', '# skipped 0', '# cancelled 0', '# todo 0']) {
    assert.match(output, new RegExp(`^${line}$`, 'm'), `the child summary lacks "${line}"`);
  }
}
