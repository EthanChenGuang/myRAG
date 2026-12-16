import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import type { RpcClient, RpcRequest } from '../../src/lib/rag/backend/supabase-rpc';
import { isTenantKey } from '../../src/lib/rag/ingest/writer';
import { GoldenItemSchema } from '../../src/lib/rag-eval/contracts.generated.ts';
import { percentileNearestRank } from './query-llm-stats.mts';

/**
 * VEC-06, D-08, D-17 (12-GATES.md, "Arms"): the dense leg alone, at the search-function level, in four arms on one tenant. Each question
 * is embedded once and the same vector is sent to hybrid_search_chunks in every arm: F-ANN (today's float4 HNSW scan), H-ANN
 * (p_dense_storage halfvec), F-EXACT and H-EXACT (the same with the exact-scan cutoff, so the function takes its exact path). Every arm:
 * the legacy embedding profile, p_dense_limit 50, p_lexical_limit 0, no filter other than the tenant, one pinned p_iterative_scan. The
 * ranked chunk ids, similarities, document names, chunk content and call milliseconds are written per item and arm to a git-ignored
 * directory with a manifest; the console gets counts and durations only. `--fixture` runs on the prechunked PGlite fixture with the
 * fixture embedder (no hosted project, no paid call); without it the owner runs it with the service-role environment of the owner's
 * machine (step S12-3). Eval tooling, service role, never imported by src/.
 */

const PREFIX = '[Dense Legs]';
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const LEGACY_PROFILE_ID = 'openai-3-small-1536';
export const LEGACY_DIMS = 1536;
/** N12-9: the dense limit of the reading. */
export const DENSE_LEG_LIMIT = 50;
/**
 * N12-10 registers 1,000,000, but hybrid_search_chunks refuses a cutoff above 100,000 (22023 "limit out of range", 1048). The tool sends
 * the largest accepted value and refuses a run whose exact arm did not report dense_mode exact (exact_not_taken), which is what N12-10
 * asks of the number: that the function takes its exact path.
 */
export const EXACT_SCAN_CUTOFF = 100000;
export const DENSE_ARMS = ['F-ANN', 'H-ANN', 'F-EXACT', 'H-EXACT'] as const;
export type DenseArm = (typeof DENSE_ARMS)[number];
export const ITERATIVE_SCANS = ['off', 'relaxed_order', 'strict_order'] as const;
export type IterativeScan = (typeof ITERATIVE_SCANS)[number];
export const DENSE_LEGS_FILE = 'dense-legs.jsonl';
export const MANIFEST_FILE = 'manifest.json';
const FIXTURE_CORPUS = 'eval/fixtures/corpus';
const EMBED_TIMEOUT_MS = 30000;

export type DenseLegErrorCode =
  | 'halfvec_not_ready'
  | 'exact_not_taken'
  | 'rpc_failed'
  | 'embedding_failed'
  | 'bad_arguments'
  | 'out_not_ignored'
  | 'missing_environment';

export class DenseLegError extends Error {
  constructor(
    readonly code: DenseLegErrorCode,
    readonly detail: string | null = null,
  ) {
    super(detail ? `${code} (${detail})` : code);
    this.name = 'DenseLegError';
  }
}

export interface DenseLegItem {
  id: string;
  question: string;
  language: string;
}

export interface DenseArmSpec {
  name: DenseArm;
  storage: 'float4' | 'halfvec';
  exact: boolean;
}

export const DENSE_ARM_SPECS: readonly DenseArmSpec[] = [
  { name: 'F-ANN', storage: 'float4', exact: false },
  { name: 'H-ANN', storage: 'halfvec', exact: false },
  { name: 'F-EXACT', storage: 'float4', exact: true },
  { name: 'H-EXACT', storage: 'halfvec', exact: true },
];

export interface DenseLegHit {
  rank: number;
  chunk_id: string;
  document_id: string;
  document_name: string | null;
  content: string;
  similarity: number;
}

export interface DenseArmResult {
  ms: number;
  dense_mode: 'ann' | 'exact' | null;
  hits: DenseLegHit[];
}

export interface DenseLegItemResult {
  item_id: string;
  language: string;
  arms: Record<DenseArm, DenseArmResult>;
}

/** The tenant's copy as rag_halfvec_check and rag_halfvec_status read it (numbers and states only). */
export interface HalfvecCheckSummary {
  status: string;
  float4_rows: number;
  copy_rows: number;
  missing: number;
  orphans: number;
  mismatched_sample: number;
  index_valid: boolean;
}

export interface DenseLegsInput {
  rpc: RpcClient;
  tenantKey: string;
  items: readonly DenseLegItem[];
  /** One call per question; the vector is reused by every arm. */
  embed: (question: string) => Promise<number[]>;
  iterativeScan?: IterativeScan;
  limit?: number;
  /** With access groups enforced on the site: the arguments the site's own requests pass for an admin of the tenant. */
  accessAdminAll?: boolean;
  now?: () => number;
}

export interface DenseLegsResult {
  items: DenseLegItemResult[];
  halfvec: HalfvecCheckSummary;
}

/** The hybrid_search_chunks arguments of one arm: a dense-only call with no filter other than the tenant. */
export function denseArmArgs(
  arm: DenseArm,
  tenantKey: string,
  vector: readonly number[],
  options: { iterativeScan: IterativeScan; limit?: number; accessAdminAll?: boolean },
): Record<string, unknown> {
  const spec = DENSE_ARM_SPECS.find((candidate) => candidate.name === arm);
  if (!spec) throw new DenseLegError('bad_arguments', 'unknown arm');
  return {
    p_tenant_key: tenantKey,
    p_profile_id: LEGACY_PROFILE_ID,
    p_query_embedding: [...vector],
    p_lexical_tokens: [],
    p_dense_limit: options.limit ?? DENSE_LEG_LIMIT,
    p_lexical_limit: 0,
    p_iterative_scan: options.iterativeScan,
    p_exact_scan_cutoff: spec.exact ? EXACT_SCAN_CUTOFF : 0,
    ...(options.accessAdminAll ? { p_access_keys: ['all'], p_access_all: true } : {}),
    ...(spec.storage === 'halfvec' ? { p_dense_storage: 'halfvec' } : {}),
  };
}

function rowsOf(data: unknown): Record<string, unknown>[] {
  return Array.isArray(data) ? (data.filter((row) => row !== null && typeof row === 'object') as Record<string, unknown>[]) : [];
}

function denseHits(data: unknown): { hits: DenseLegHit[]; modes: Set<string> } {
  const rows = rowsOf(data)
    .filter((row) => row.leg === 'dense')
    .sort((a, b) => Number(a.rank) - Number(b.rank));
  const modes = new Set(rows.map((row) => String(row.dense_mode)));
  return {
    modes,
    hits: rows.map((row) => ({
      rank: Number(row.rank),
      chunk_id: String(row.chunk_id),
      document_id: String(row.document_id),
      document_name: typeof row.document_filename === 'string' ? row.document_filename : null,
      content: typeof row.content === 'string' ? row.content : '',
      similarity: Number(row.similarity),
    })),
  };
}

async function call(rpc: RpcClient, fn: string, args: Record<string, unknown>): Promise<unknown> {
  const response = await rpc.rpc(fn, args);
  if (response.error) {
    if ((response.error.message ?? '').includes('halfvec_not_ready')) throw new DenseLegError('halfvec_not_ready', fn);
    throw new DenseLegError('rpc_failed', `${fn} ${response.error.code ?? 'unknown'}`);
  }
  return response.data;
}

/** G12-SITE-0: the tenant's copy is read before any arm; a tenant that is not ready, or a copy index that is not valid, is refused. */
export async function readHalfvecCheck(rpc: RpcClient, tenantKey: string): Promise<HalfvecCheckSummary> {
  const status = rowsOf(await call(rpc, 'rag_halfvec_status', { p_tenant_key: tenantKey }))[0] as { status?: unknown; index_valid?: unknown } | undefined;
  if (!status || status.status !== 'ready' || status.index_valid !== true) {
    throw new DenseLegError('halfvec_not_ready', `state ${typeof status?.status === 'string' ? status.status : 'unknown'}`);
  }
  const check = rowsOf(await call(rpc, 'rag_halfvec_check', { p_tenant_key: tenantKey }))[0];
  if (!check) throw new DenseLegError('rpc_failed', 'rag_halfvec_check returned no row');
  return {
    status: String(check.status),
    float4_rows: Number(check.float4_rows),
    copy_rows: Number(check.copy_rows),
    missing: Number(check.missing),
    orphans: Number(check.orphans),
    mismatched_sample: Number(check.mismatched_sample),
    index_valid: check.index_valid === true,
  };
}

/**
 * Every item and arm, or an error and no result: the copy is checked first, each question is embedded once, and any failed call or
 * an exact arm that did not take the exact path ends the run (the error carries the function name and the error code only).
 */
export async function runDenseLegs(input: DenseLegsInput): Promise<DenseLegsResult> {
  const limit = input.limit ?? DENSE_LEG_LIMIT;
  const iterativeScan = input.iterativeScan ?? 'off';
  const now = input.now ?? (() => performance.now());
  if (!isTenantKey(input.tenantKey)) throw new DenseLegError('bad_arguments', 'a tenant key is s:default, u:<uuid> or o:<uuid>');
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new DenseLegError('bad_arguments', 'the limit is an integer from 1 to 200');
  if (!(ITERATIVE_SCANS as readonly string[]).includes(iterativeScan)) throw new DenseLegError('bad_arguments', 'unknown iterative scan');
  const halfvec = await readHalfvecCheck(input.rpc, input.tenantKey);
  const items: DenseLegItemResult[] = [];
  for (const item of input.items) {
    let vector: number[];
    try {
      vector = await input.embed(item.question);
    } catch {
      throw new DenseLegError('embedding_failed', 'the query embedder failed');
    }
    if (!Array.isArray(vector) || vector.length !== LEGACY_DIMS) throw new DenseLegError('embedding_failed', `the vector has ${Array.isArray(vector) ? vector.length : 0} dimensions`);
    const arms = {} as Record<DenseArm, DenseArmResult>;
    for (const spec of DENSE_ARM_SPECS) {
      const args = denseArmArgs(spec.name, input.tenantKey, vector, { iterativeScan, limit, accessAdminAll: input.accessAdminAll });
      const started = now();
      const data = await call(input.rpc, 'hybrid_search_chunks', args);
      const ms = now() - started;
      const { hits, modes } = denseHits(data);
      const wanted = spec.exact ? 'exact' : 'ann';
      if (hits.length > 0 && (modes.size !== 1 || !modes.has(wanted))) {
        if (spec.exact) throw new DenseLegError('exact_not_taken', `${spec.name} ran ${[...modes].join(',')}`);
        throw new DenseLegError('rpc_failed', `${spec.name} ran ${[...modes].join(',')}`);
      }
      arms[spec.name] = { ms: Math.round(ms * 1000) / 1000, dense_mode: hits.length > 0 ? wanted : null, hits };
    }
    items.push({ item_id: item.id, language: item.language, arms });
  }
  return { items, halfvec };
}

// ---------- command line

export interface DenseLegArgs {
  golden: string;
  tenant: string;
  out: string;
  fixture: boolean;
  iterativeScan: IterativeScan;
  limit: number;
  accessAdminAll: boolean;
}

const USAGE =
  'usage: node --import tsx eval/harness/dense-leg-run.mts --golden <file> --tenant <key> --out <dir> [--fixture] [--iterative-scan off|relaxed_order|strict_order] [--limit 50] [--access-admin-all]';

const VALUE_FLAGS = ['--golden', '--tenant', '--out', '--iterative-scan', '--limit'];
const BOOLEAN_FLAGS = ['--fixture', '--access-admin-all'];

export function parseDenseLegArgs(argv: readonly string[]): DenseLegArgs {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i]!;
    if (BOOLEAN_FLAGS.includes(flag)) {
      flags.add(flag);
      continue;
    }
    if (!VALUE_FLAGS.includes(flag)) throw new DenseLegError('bad_arguments', `unknown argument ${flag.startsWith('--') ? flag : '(value)'}`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) throw new DenseLegError('bad_arguments', `${flag} needs a value`);
    values.set(flag, value);
    i += 1;
  }
  for (const flag of ['--golden', '--tenant', '--out']) {
    if (!values.get(flag)) throw new DenseLegError('bad_arguments', `${flag} is required`);
  }
  const tenant = values.get('--tenant')!;
  if (!isTenantKey(tenant)) throw new DenseLegError('bad_arguments', '--tenant needs a tenant key: s:default, u:<uuid> or o:<uuid>');
  const iterativeScan = values.get('--iterative-scan') ?? 'off';
  if (!(ITERATIVE_SCANS as readonly string[]).includes(iterativeScan)) throw new DenseLegError('bad_arguments', '--iterative-scan takes off, relaxed_order or strict_order');
  const limit = Number(values.get('--limit') ?? DENSE_LEG_LIMIT);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new DenseLegError('bad_arguments', '--limit is an integer from 1 to 200');
  const fixture = flags.has('--fixture');
  if (fixture && tenant.startsWith('o:')) throw new DenseLegError('bad_arguments', '--fixture serves s:default (single-tenant) or the fixture user u:<uuid> (multi-tenant)');
  return {
    golden: values.get('--golden')!,
    tenant,
    out: values.get('--out')!,
    fixture,
    iterativeScan: iterativeScan as IterativeScan,
    limit,
    accessAdminAll: flags.has('--access-admin-all'),
  };
}

/** The output directory must be git-ignored (eval/out/, eval/reports/<run>/private/, ...): it holds chunk content. */
export function assertGitIgnored(dir: string, cwd: string = REPO_ROOT): void {
  const absolute = path.resolve(cwd, dir);
  const relative = path.relative(cwd, absolute);
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new DenseLegError('out_not_ignored', 'the output directory must be inside the repository');
  const probe = path.join(relative, DENSE_LEGS_FILE);
  const result = spawnSync('git', ['check-ignore', '-q', '--no-index', probe], { cwd });
  if (result.status !== 0) throw new DenseLegError('out_not_ignored', 'the output directory is not git-ignored');
}

export function readDenseLegItems(goldenPath: string): { items: DenseLegItem[]; sha256: string } {
  let bytes: Buffer;
  try {
    bytes = fs.readFileSync(goldenPath);
  } catch {
    throw new DenseLegError('bad_arguments', 'the golden file is unreadable');
  }
  const items: DenseLegItem[] = [];
  bytes
    .toString('utf8')
    .split('\n')
    .forEach((line, index) => {
      if (line.trim() === '') return;
      let raw: unknown;
      try {
        raw = JSON.parse(line);
      } catch {
        throw new DenseLegError('bad_arguments', `golden line ${index + 1} is not valid JSON`);
      }
      const parsed = GoldenItemSchema.safeParse(raw);
      if (!parsed.success) throw new DenseLegError('bad_arguments', `golden line ${index + 1} violates GoldenItemSchema`);
      items.push({ id: parsed.data.id, question: parsed.data.question, language: parsed.data.language });
    });
  return { items, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
}

export function tenantHash(tenantKey: string): string {
  return crypto.createHash('sha256').update(tenantKey).digest('hex').slice(0, 12);
}

export interface DenseLegManifest {
  schema_version: 1;
  created_at: string;
  eval_set_sha256: string;
  tenant_hash: string;
  profile_id: string;
  limit: number;
  arms: DenseArmSpec[];
  iterative_scan: IterativeScan;
  exact_scan_cutoff: number;
  access: 'off' | 'admin_all';
  fixture: boolean;
  embedder: 'fixture' | 'app';
  item_count: number;
  halfvec: HalfvecCheckSummary;
  /** Nearest-rank call milliseconds per arm (R12-LAT reads them; dense_compare recomputes them from the records). */
  latency_ms: Record<DenseArm, { p50: number | null; p95: number | null }>;
}

/** Nearest-rank p50 and p95 of the call milliseconds per arm. */
export function armLatency(items: readonly DenseLegItemResult[]): DenseLegManifest['latency_ms'] {
  const out = {} as DenseLegManifest['latency_ms'];
  for (const arm of DENSE_ARMS) {
    const values = items.map((item) => item.arms[arm].ms);
    out[arm] = { p50: percentileNearestRank(values, 50), p95: percentileNearestRank(values, 95) };
  }
  return out;
}

/** Writes both files only after every item finished (no partial output). */
export function writeDenseLegs(
  out: string,
  result: DenseLegsResult,
  manifest: Omit<DenseLegManifest, 'item_count' | 'halfvec' | 'latency_ms' | 'arms' | 'exact_scan_cutoff' | 'profile_id'>,
): DenseLegManifest {
  const full: DenseLegManifest = {
    schema_version: manifest.schema_version,
    created_at: manifest.created_at,
    eval_set_sha256: manifest.eval_set_sha256,
    tenant_hash: manifest.tenant_hash,
    profile_id: LEGACY_PROFILE_ID,
    limit: manifest.limit,
    arms: [...DENSE_ARM_SPECS],
    iterative_scan: manifest.iterative_scan,
    exact_scan_cutoff: EXACT_SCAN_CUTOFF,
    access: manifest.access,
    fixture: manifest.fixture,
    embedder: manifest.embedder,
    item_count: result.items.length,
    halfvec: result.halfvec,
    latency_ms: armLatency(result.items),
  };
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, DENSE_LEGS_FILE), result.items.map((item) => JSON.stringify(item)).join('\n') + (result.items.length ? '\n' : ''));
  fs.writeFileSync(path.join(out, MANIFEST_FILE), `${JSON.stringify(full, null, 2)}\n`);
  return full;
}

/**
 * PostgREST takes the query vector as a JSON array; PGlite needs the pgvector text form. Wraps a fixture RpcClient so the tool sends
 * the same argument objects to both.
 */
export function fixtureRpc(inner: RpcClient): RpcClient {
  return {
    rpc(fn, args) {
      const vector = args.p_query_embedding;
      const converted = Array.isArray(vector) ? { ...args, p_query_embedding: JSON.stringify(vector) } : args;
      return inner.rpc(fn, converted) as RpcRequest;
    },
  };
}

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

const consoleIo: CliIo = { out: (line) => console.log(line), err: (line) => console.error(line) };

export interface MainOptions {
  /** Tests: run --fixture on this prechunked fixture database instead of building one (it is prepared, not closed). */
  fixtureDb?: PGlite;
}

interface Runner {
  rpc: RpcClient;
  embed: (question: string) => Promise<number[]>;
  embedder: 'fixture' | 'app';
  close: () => Promise<void>;
}

async function fixtureRunner(args: DenseLegArgs, options: MainOptions): Promise<Runner> {
  const { createFixtureDatabase, prepareFixtureHalfvec } = await import('./pglite-supabase.mts');
  const { serviceRoleRpc } = await import('./two-tenant-v2.mts');
  const { embedText } = await import('./fixture-embedder.mts');
  const owned = options.fixtureDb === undefined;
  const db =
    options.fixtureDb ??
    (
      await createFixtureDatabase({
        deploymentMode: args.tenant.startsWith('u:') ? 'multi-tenant' : 'single-tenant',
        corpusDir: path.join(REPO_ROOT, FIXTURE_CORPUS),
      })
    ).db;
  try {
    // The preparation of a run with RAG_DENSE_STORAGE=halfvec: enable, convert and mark ready (12-09, seedRunHalfvec).
    await prepareFixtureHalfvec(db, [args.tenant], 'ready');
  } catch (error) {
    if (owned) await db.close().catch(() => undefined);
    throw error;
  }
  return {
    rpc: fixtureRpc(serviceRoleRpc(db)),
    embed: async (question) => embedText(question),
    embedder: 'fixture',
    close: async () => {
      if (owned) await db.close().catch(() => undefined);
    },
  };
}

async function liveRunner(): Promise<Runner> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new DenseLegError('missing_environment', 'set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  const { createClient } = await import('@supabase/supabase-js');
  const rpc = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) as unknown as RpcClient;
  const { getRagDeps } = await import('../../src/lib/rag/deps');
  // The legacy profile's query embedder, as the legacy-column search embeds a question (query-embedding.ts, embedWithProfile).
  const embedder = getRagDeps().embedder;
  return {
    rpc,
    embed: (question) => embedder(question, { signal: AbortSignal.timeout(EMBED_TIMEOUT_MS) }),
    embedder: 'app',
    close: async () => undefined,
  };
}

/**
 * --fixture: the prechunked PGlite fixture, prepared as a halfvec run prepares it. Otherwise the real project: NEXT_PUBLIC_SUPABASE_URL
 * and SUPABASE_SERVICE_ROLE_KEY from the environment only (the owner's machine). Exit 0 done, 1 refused or failed, 2 usage.
 */
export async function main(argv: readonly string[] = process.argv.slice(2), io: CliIo = consoleIo, options: MainOptions = {}): Promise<number> {
  let args: DenseLegArgs;
  try {
    args = parseDenseLegArgs(argv);
  } catch (error) {
    io.err(`${PREFIX} ${error instanceof DenseLegError ? error.message : 'bad arguments'}`);
    io.err(USAGE);
    return 2;
  }
  const started = Date.now();
  let runner: Runner | null = null;
  try {
    assertGitIgnored(args.out);
    const { items, sha256 } = readDenseLegItems(path.resolve(REPO_ROOT, args.golden));
    runner = args.fixture ? await fixtureRunner(args, options) : await liveRunner();
    const result = await runDenseLegs({
      rpc: runner.rpc,
      tenantKey: args.tenant,
      items,
      embed: runner.embed,
      iterativeScan: args.iterativeScan,
      limit: args.limit,
      accessAdminAll: args.accessAdminAll,
    });
    const manifest = writeDenseLegs(path.resolve(REPO_ROOT, args.out), result, {
      schema_version: 1,
      created_at: new Date().toISOString(),
      eval_set_sha256: sha256,
      tenant_hash: tenantHash(args.tenant),
      limit: args.limit,
      iterative_scan: args.iterativeScan,
      access: args.accessAdminAll ? 'admin_all' : 'off',
      fixture: args.fixture,
      embedder: runner.embedder,
    });
    const latency = DENSE_ARMS.map((arm) => `${arm} p50 ${manifest.latency_ms[arm].p50 ?? '-'} ms p95 ${manifest.latency_ms[arm].p95 ?? '-'} ms`).join('; ');
    io.out(`${PREFIX} ${manifest.item_count} item(s), ${DENSE_ARMS.length} arm(s), ${Date.now() - started} ms; ${latency}`);
    return 0;
  } catch (error) {
    const reason = error instanceof DenseLegError ? error.message : error instanceof Error ? error.name : 'unknown';
    io.err(`${PREFIX} ${error instanceof DenseLegError && error.code === 'missing_environment' ? 'refused' : 'failed'}: ${reason} after ${Date.now() - started} ms`);
    return 1;
  } finally {
    await runner?.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    () => process.exit(1),
  );
}
