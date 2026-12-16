import '../helpers/next-async-storage.mts';
import { spawnSync } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Phase 9 defaults probe (plan 09-04; CAP-10; D-19, D-28, D-40; rules G9-OFF-2 to G9-OFF-5; research X pitfall 7). It imports only
 * modules that exist on the phase base, so the same file records the reference in a detached worktree of that base and runs against HEAD
 * in the defaults-equal test.
 *
 * `leg --environment default|v2-default --mode single-tenant|multi-tenant --out <file>` runs in its own process (`@/lib/env` snapshots
 * the environment at its first import): it builds the prechunked fixture app in process, runs the eval entry point over a fixed item list
 * (per language the first general and the first no_answer item of the main fixture tenant) with the fake citation generator, the chat,
 * embed and voice-rag entry points over the same list with a fake model behind the OpenRouter URL, and computes the retrieval
 * configuration hash of the chat profile from the leg's own RagConfig. It then sends the four off inputs of rule G9-OFF-3: a chat and an
 * embed body with `retrievalFilters.asOf`, and two eval run requests whose `retrieval_filters` carry `as_of` (one also `versions: all`).
 * Under `default` it also lists a temporary manifest whose rows carry the validity keys. Under `v2-default` the environment of
 * eval/config/runs/v2-default.json is applied through loadRunConfig.
 *
 * `upload --mode <m> --out <file>` posts two neutral markdown files to /api/process-document as an admin of the tenant, under the legacy
 * and the unified ingest pipeline, one with the form fields effective_from, effective_to and version_label and one without, and reads the
 * stored document by its file name.
 *
 * `observe --mode <m> --out <file>` runs the default leg of one mode and counts, after each step, the rows of the four tables the phase
 * adds (a table that does not exist counts 0) and the documents whose effective_dates_origin is `import` (rule G9-OFF-4). It records
 * nothing; the test asserts every count is 0.
 *
 * `record --out <file>` runs the four legs and the two upload legs in child processes and writes the reference; it refuses with
 * `tree_has_phase_changes` in a tree that holds a marker of this phase (PHASE_MARKERS). `verify-reference <file>` checks the shape, the
 * order, value lengths, hash shapes and that the recorded commit is an ancestor of HEAD whose tree holds no marker.
 *
 * Recorded per entry: entry point, item id, HTTP status, retrieval status and reason, refused, refusal reason, the sha256 of the answer,
 * candidate chunk ids with final score and similarity, the stage list (name, status, reason, candidates in and out) and, for eval entries,
 * the trace's retrieval_config_hash. Not recorded, on purpose: the trace `config_hash` and `effective_config.rag_env` (the eval pin gains
 * the five Phase 9 names in plan 09-02; that is the harness's recorded configuration, not behaviour), run ids, trace ids, timestamps and
 * latencies. The reference holds ids, scores, codes, booleans, counts and sha256 hashes only: no question, answer, chunk, document or
 * tenant text (D-25, D-22).
 */

(globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage ??= AsyncLocalStorage;

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const V2_DEFAULT_PATH = path.join(REPO_ROOT, 'eval/config/runs/v2-default.json');
const OPENROUTER_COMPLETIONS = 'https://openrouter.ai/api/v1/chat/completions';
const INTERNAL_API_KEY = 'phase9-probe-internal-api-key-placeholder';
const VOICE_SECRET = 'phase9-probe-voice-token-secret-placeholder-0123456789';
const SESSION_ACCESS_TOKEN_SUB = 'phase9-probe-session';
const UPLOAD_ADMIN_SINGLE = '00000000-0000-4000-8000-0000000019a1';
const LONG_TIMER_MS = 60_000;
const MAX_STRING = 128;
const AS_OF = '2025-06-30';

export const ENVIRONMENTS = ['default', 'v2-default'] as const;
export const MODES = ['single-tenant', 'multi-tenant'] as const;
export const ENTRY_POINTS = ['eval', 'chat', 'embed', 'voice_rag'] as const;
export const OFF_INPUT_KINDS = ['chat_as_of', 'embed_as_of', 'eval_as_of', 'eval_as_of_versions'] as const;
export const UPLOAD_PIPELINES = ['legacy', 'unified'] as const;
export const UPLOAD_FILES = ['a', 'b'] as const;
/** The four tables the phase adds and the import origin it adds (rule G9-OFF-4). */
export const SIDE_CHANNEL_TABLES = ['rag_reference_rule_sets', 'rag_reference_aliases', 'rag_reference_keys', 'rag_reference_key_state'] as const;
export const SIDE_CHANNEL_KEYS = [...SIDE_CHANNEL_TABLES, 'documents_effective_dates_origin_import'] as const;
/** The stage names of capability C; none may appear in a trace of a run with the switches off (D-40, rule G9-OFF-5). */
export const REFERENCE_STAGES = ['reference_resolve', 'reference_lookup', 'reference_expand'] as const;

export type ProbeEnvironment = (typeof ENVIRONMENTS)[number];
export type ProbeMode = (typeof MODES)[number];
export type EntryPoint = (typeof ENTRY_POINTS)[number];
export type OffInputKind = (typeof OFF_INPUT_KINDS)[number];
export type UploadPipeline = (typeof UPLOAD_PIPELINES)[number];
export type UploadFile = (typeof UPLOAD_FILES)[number];

const ITEM_CATEGORIES = ['general', 'no_answer'];

export interface ProbeCandidate {
  chunk_id: string;
  final_score: number | null;
  similarity: number | null;
}

export interface ProbeStage {
  name: string;
  status: string | null;
  reason: string | null;
  candidates_in: number | null;
  candidates_out: number | null;
}

export interface ProbeEntry {
  entry_point: EntryPoint;
  item_id: string;
  http_status: number | null;
  retrieval_status: string | null;
  retrieval_reason: string | null;
  refused: boolean | null;
  refusal_reason: string | null;
  answer_sha256: string | null;
  candidates: ProbeCandidate[] | null;
  retrieval_config_hash: string | null;
  stages: ProbeStage[];
}

export interface ProbeOffInput {
  kind: OffInputKind;
  http_status: number;
  error: string | null;
  /** True when a detail's path or message, case folded with underscores removed, contains `asof`; null when the answer has no details. */
  detail_names_key: boolean | null;
  /** The sha256 of the body bytes of a refused (4xx/5xx) answer; null otherwise (the answer is then an entry `<item>#as_of`). */
  body_sha256: string | null;
  /** Whether a retrieval trace line was written while the request ran. */
  started: boolean;
}

export interface ProbeManifest {
  reasons: string[];
  yielded: number;
}

export interface ProbeLeg {
  environment: ProbeEnvironment;
  mode: ProbeMode;
  retrieval_config_hash: string;
  entries: ProbeEntry[];
  off_inputs: ProbeOffInput[];
  /** The manifest check; run in the default environment only (null under v2-default). */
  manifest: ProbeManifest | null;
}

export interface ProbeUploadDocument {
  status: string | null;
  effective_from: string | null;
  effective_to: string | null;
  effective_dates_origin: string | null;
  version_label: string | null;
}

export interface ProbeUpload {
  pipeline: UploadPipeline;
  file: UploadFile;
  http_status: number;
  success: boolean | null;
  /** The answer's error word; a value longer than 64 characters is stored as its sha256. */
  error: string | null;
  document: ProbeUploadDocument | null;
}

export type SideChannelCounts = Record<(typeof SIDE_CHANNEL_KEYS)[number], number>;

export interface ProbeUploadLeg {
  mode: ProbeMode;
  uploads: ProbeUpload[];
  /** The side channel of rule G9-OFF-4 after each pipeline's uploads. */
  side_channel: Record<string, SideChannelCounts>;
}

export interface ProbeReference {
  schema_version: 1;
  recorded_at_commit: string;
  inputs: { golden_sha256: string; corpus_sha256: string; v2_default_sha256: string };
  legs: ProbeLeg[];
  upload_legs: ProbeUploadLeg[];
}

export interface ProbeObservation {
  mode: ProbeMode;
  counts: Record<string, SideChannelCounts>;
}

interface GoldenLine {
  id: string;
  category: string;
  language: string;
  question: string;
  tags?: string[] | null;
}

// The items an isolated Phase 6.2 tenant serves (the off-domain and dominant_language tags) need a session prepared with that tenant;
// the fixed lists take items of the main fixture tenant only. Mirrors isIsolatedQ62Item of eval/harness/q62-fixtures.mts.
const ISOLATED_TAGS = new Set(['dominant_language', 'off_domain']);

function servedByMainTenant(item: GoldenLine): boolean {
  return !(item.tags ?? []).some((tag) => ISOLATED_TAGS.has(tag));
}

function sha256(text: string | Buffer): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** JSON with object keys sorted at every level (the canonical form the reference stores). */
export function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort(compareStrings)) out[key] = canonical((value as Record<string, unknown>)[key]);
    return out;
  }
  return value;
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function readGolden(): GoldenLine[] {
  return fs
    .readFileSync(GOLDEN_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as GoldenLine);
}

/** The item list of every entry point: per language the first general and the first no_answer item of the main tenant, in id order. */
export function itemIds(items: readonly GoldenLine[] = readGolden()): string[] {
  const byId = items.filter(servedByMainTenant).sort((a, b) => compareStrings(a.id, b.id));
  const out: string[] = [];
  for (const language of [...new Set(items.map((item) => item.language))].sort(compareStrings)) {
    for (const category of ITEM_CATEGORIES) {
      const first = byId.find((item) => item.language === language && item.category === category);
      if (first) out.push(first.id);
    }
  }
  return out.sort(compareStrings);
}

/** The item the off inputs carry: the first general `en` item of the list. */
export function offInputItemId(items: readonly GoldenLine[] = readGolden()): string {
  const ids = new Set(itemIds(items));
  const first = items
    .filter((item) => ids.has(item.id) && item.language === 'en' && item.category === 'general')
    .sort((a, b) => compareStrings(a.id, b.id))[0];
  if (!first) throw new Error('[Defaults Probe] no general en item in the main golden set');
  return first.id;
}

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of fs.readdirSync(dir).sort(compareStrings)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

/** The three pinned input hashes: the golden file, the corpus tree (sorted path and sha256 pairs), the v2-default run config. */
export function inputHashes(root: string = REPO_ROOT): ProbeReference['inputs'] {
  const corpusRoot = path.join(root, 'eval/fixtures/corpus');
  const pairs = listFiles(corpusRoot)
    .map((file) => [path.relative(root, file).split(path.sep).join('/'), sha256(fs.readFileSync(file))] as [string, string])
    .sort((a, b) => compareStrings(a[0], b[0]));
  return {
    golden_sha256: sha256(fs.readFileSync(path.join(root, 'eval/fixtures/golden.jsonl'))),
    corpus_sha256: sha256(JSON.stringify(pairs)),
    v2_default_sha256: sha256(fs.readFileSync(path.join(root, 'eval/config/runs/v2-default.json'))),
  };
}

/** Planner decision 6: the markers of this phase. The probe file itself is not one: it is copied into the worktree to record. */
export const PHASE_MARKERS = {
  paths: [
    'tests/rag-e2e/defaults-equal-phase9.test.mts',
    'tests/rag-e2e/defaults-equal-phase9.reference.json',
    'src/lib/rag/references',
    'eval/harness/cap-fixtures.mts',
    'eval/fixtures/cap-corpus',
    'eval/fixtures/cap',
    'config/rag/reference-keys.json',
  ],
  migrationSuffixes: [
    '_reference_tenant_data.sql',
    '_reference_key_store.sql',
    '_effective_dates_import_origin.sql',
    '_reference_read_functions.sql',
    '_as_of_valid_chunks.sql',
  ],
  texts: [
    { file: 'scripts/init-env.js', pattern: /RAG_REFERENCE_KEYS/ },
    { file: 'rag-sidecar/src/rag_sidecar/contracts/retrieval.py', pattern: /\bas_of\b/ },
  ],
} as const;

interface TreeReader {
  exists(rel: string): boolean;
  migrations(): string[];
  read(rel: string): string | null;
}

function markersOf(tree: TreeReader): string[] {
  const found: string[] = [];
  for (const rel of PHASE_MARKERS.paths) if (tree.exists(rel)) found.push(rel);
  for (const name of tree.migrations()) {
    if (PHASE_MARKERS.migrationSuffixes.some((suffix) => name.endsWith(suffix))) found.push(`supabase/migrations/${name}`);
  }
  for (const { file, pattern } of PHASE_MARKERS.texts) {
    const text = tree.read(file);
    if (text !== null && pattern.test(text)) found.push(file);
  }
  return found;
}

/** The markers of this phase in a working tree; a non-empty list makes `record` refuse. */
export function phaseMarkersIn(root: string = REPO_ROOT): string[] {
  const migrations = path.join(root, 'supabase/migrations');
  return markersOf({
    exists: (rel) => fs.existsSync(path.join(root, rel)),
    migrations: () => (fs.existsSync(migrations) ? fs.readdirSync(migrations) : []),
    read: (rel) => (fs.existsSync(path.join(root, rel)) ? fs.readFileSync(path.join(root, rel), 'utf8') : null),
  });
}

function git(args: string[], cwd: string = REPO_ROOT): { status: number; stdout: string } {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: result.status ?? 1, stdout: (result.stdout ?? '').trim() };
}

/** The markers of this phase in the tree of a commit. */
export function phaseMarkersInCommit(commit: string, cwd: string = REPO_ROOT): string[] {
  const listed = new Set(git(['ls-tree', '-r', '--name-only', commit], cwd).stdout.split('\n').filter((line) => line !== ''));
  return markersOf({
    exists: (rel) => listed.has(rel) || [...listed].some((name) => name.startsWith(`${rel}/`)),
    migrations: () =>
      [...listed].filter((name) => name.startsWith('supabase/migrations/') && !name.slice('supabase/migrations/'.length).includes('/')).map((name) => name.slice('supabase/migrations/'.length)),
    read: (rel) => (listed.has(rel) ? git(['show', `${commit}:${rel}`], cwd).stdout : null),
  });
}

function compareEntries(a: ProbeEntry, b: ProbeEntry): number {
  const byPoint = ENTRY_POINTS.indexOf(a.entry_point) - ENTRY_POINTS.indexOf(b.entry_point);
  return byPoint !== 0 ? byPoint : compareStrings(a.item_id, b.item_id);
}

function legOrder(environment: string, mode: string): number {
  return ENVIRONMENTS.indexOf(environment as ProbeEnvironment) * MODES.length + MODES.indexOf(mode as ProbeMode);
}

function uploadOrder(upload: Pick<ProbeUpload, 'pipeline' | 'file'>): number {
  return UPLOAD_PIPELINES.indexOf(upload.pipeline) * UPLOAD_FILES.length + UPLOAD_FILES.indexOf(upload.file);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The side channel (rule G9-OFF-4).

type Queryable = { query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> };

/** Rows of the four new tables (an absent table counts 0) and documents whose effective_dates_origin is `import`. */
export async function sideChannelCounts(db: Queryable): Promise<SideChannelCounts> {
  const counts = {} as SideChannelCounts;
  for (const table of SIDE_CHANNEL_TABLES) {
    const present = (await db.query<{ t: string | null }>(`SELECT to_regclass('public.${table}')::text AS t`)).rows[0]?.t ?? null;
    counts[table] = present ? ((await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0]?.n ?? -1) : 0;
  }
  // to_jsonb reads the column when it exists and null when it does not, so the same query runs before and after the phase.
  counts.documents_effective_dates_origin_import =
    (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.documents d WHERE to_jsonb(d) ->> 'effective_dates_origin' = 'import'")).rows[0]?.n ?? -1;
  return counts;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The leg: one environment and one deployment mode, in this process.

interface TraceLogLine {
  profile?: string;
  status?: string;
  reason?: string | null;
  refusal?: { decision?: string; reason?: string | null } | null;
  stages?: Array<{ name: string; status?: string; reason?: string; candidates_in?: number | null; candidates_out?: number | null }>;
}

interface EvalTraceLine {
  item_id: string;
  refused?: boolean | null;
  refusal_reason?: string | null;
  answer?: string | null;
  candidates?: Array<{ chunk_id: string; final_score?: number | null; similarity?: number | null; rank?: number }>;
  stage_status?: Record<string, string> | null;
  retrieval_config_hash?: string | null;
}

/** The eval trace keeps stage status in a map; the stage list is rebuilt from it in the trace's own order. */
function evalStageList(trace: EvalTraceLine): TraceLogLine['stages'] {
  return Object.entries(trace.stage_status ?? {}).map(([name, status]) => ({ name, status }));
}

function stageList(stages: TraceLogLine['stages']): ProbeStage[] {
  return (stages ?? []).map((stage) => ({
    name: stage.name,
    status: stringOrNull(stage.status),
    reason: stringOrNull(stage.reason),
    candidates_in: finiteOrNull(stage.candidates_in),
    candidates_out: finiteOrNull(stage.candidates_out),
  }));
}

export function evalEntries(tracesPath: string): ProbeEntry[] {
  const entries: ProbeEntry[] = [];
  for (const line of fs.readFileSync(tracesPath, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const trace = JSON.parse(line) as EvalTraceLine;
    const candidates = [...(trace.candidates ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    entries.push({
      entry_point: 'eval',
      item_id: trace.item_id,
      http_status: null,
      // The eval trace carries no retrieval status or reason field; its stage list and candidates stand for retrieval.
      retrieval_status: null,
      retrieval_reason: null,
      refused: typeof trace.refused === 'boolean' ? trace.refused : null,
      refusal_reason: stringOrNull(trace.refusal_reason),
      answer_sha256: typeof trace.answer === 'string' ? sha256(trace.answer) : null,
      candidates: candidates.map((candidate) => ({
        chunk_id: candidate.chunk_id,
        final_score: finiteOrNull(candidate.final_score),
        similarity: finiteOrNull(candidate.similarity),
      })),
      retrieval_config_hash: stringOrNull(trace.retrieval_config_hash),
      stages: stageList(evalStageList(trace)),
    });
  }
  return entries;
}

function textDeltas(body: string): string[] {
  const deltas: string[] = [];
  for (const line of body.split('\n')) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload === '' || payload === '[DONE]') continue;
    try {
      const part = JSON.parse(payload) as { type?: string; delta?: string; errorText?: string };
      if (part.type === 'text-delta' && typeof part.delta === 'string') deltas.push(part.delta);
      if (part.type === 'error' && typeof part.errorText === 'string') deltas.push(`\u0000error:${part.errorText}`);
    } catch {
      continue;
    }
  }
  return deltas;
}

/** A fake OpenAI-compatible streaming completion: three content deltas, then stop (the ttft gate's fake model). */
function fakeCompletion(): Response {
  const encoder = new TextEncoder();
  const chunk = (delta: Record<string, unknown>, finish: string | null, usage?: Record<string, number>) =>
    `data: ${JSON.stringify({
      id: 'fake-completion',
      object: 'chat.completion.chunk',
      created: 0,
      model: 'fake-model',
      choices: [{ index: 0, delta, finish_reason: finish }],
      ...(usage ? { usage } : {}),
    })}\n\n`;
  const parts = [
    chunk({ role: 'assistant', content: 'A neutral ' }, null),
    chunk({ content: 'synthetic ' }, null),
    chunk({ content: 'answer.' }, null),
    chunk({}, 'stop', { prompt_tokens: 1, completion_tokens: 3, total_tokens: 4 }),
    'data: [DONE]\n\n',
  ];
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

function base64url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

/** An unsigned session token for the fixture user; only the probe's own fetch hook answers for it. */
function sessionAccessToken(userId: string, exp: number): string {
  return `${base64url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${base64url(
    JSON.stringify({ sub: userId, aud: 'authenticated', role: 'authenticated', exp, session_id: SESSION_ACCESS_TOKEN_SUB }),
  )}.probe`;
}

interface NextScope {
  workAsyncStorage: { run<T>(store: unknown, fn: () => T): T };
  workUnitAsyncStorage: { run<T>(store: unknown, fn: () => T): T };
  RequestCookies: new (headers: Headers) => unknown;
}

type RouteModule = { POST: (request: Request) => Promise<Response> };

async function settle(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve));
}

async function nextScope(): Promise<NextScope> {
  const workStorage = (await import('next/dist/server/app-render/work-async-storage.external.js')) as unknown as Pick<NextScope, 'workAsyncStorage'>;
  const unitStorage = (await import('next/dist/server/app-render/work-unit-async-storage.external.js')) as unknown as Pick<NextScope, 'workUnitAsyncStorage'>;
  const cookies = (await import('next/dist/server/web/spec-extension/cookies.js')) as unknown as Pick<NextScope, 'RequestCookies'>;
  return { ...workStorage, ...unitStorage, ...cookies };
}

/** Runs a route handler in a Next request scope with the given cookie header; after() tasks run to completion before this returns. */
async function inRequestScope(next: NextScope, cookie: string | null, handler: () => Promise<Response>): Promise<Response> {
  const tasks: Array<() => unknown> = [];
  const workStore = {
    route: '/api/phase9-defaults-probe',
    afterContext: {
      after(task: unknown) {
        tasks.push(typeof task === 'function' ? (task as () => unknown) : () => task);
      },
    },
  };
  const headers = new Headers(cookie ? { cookie } : {});
  const requestStore = { type: 'request', phase: 'render', cookies: new next.RequestCookies(headers) };
  const response = await next.workAsyncStorage.run(workStore, () => next.workUnitAsyncStorage.run(requestStore, handler));
  for (const task of tasks) {
    try {
      await task();
    } catch {
      // after() work never changes the response
    }
  }
  return response;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { unparsed_sha256: sha256(text) };
  }
}

/** True when a detail's path or message names the as-of key (case folded, underscores removed); null without a details list. */
export function detailNamesKey(body: unknown): boolean | null {
  const details = (body as { details?: unknown } | null)?.details;
  if (!Array.isArray(details)) return null;
  const fold = (value: unknown) => (typeof value === 'string' ? value.toLowerCase().replace(/_/g, '') : '');
  return details.some((detail) => {
    const record = (detail ?? {}) as { path?: unknown; message?: unknown };
    const pathText = Array.isArray(record.path) ? record.path.join('.') : record.path;
    return fold(pathText).includes('asof') || fold(record.message).includes('asof');
  });
}

/**
 * Side channel of a leg (the `observe` command): called with the database behind the edge after each step of the leg (eval, each route,
 * the off inputs, the manifest check), before that database is closed. It never changes the leg's output.
 */
export interface LegObserver {
  checkpoint(label: string, db: import('@electric-sql/pglite').PGlite): Promise<void>;
}

export async function runLeg(environment: ProbeEnvironment, mode: ProbeMode, observer?: LegObserver): Promise<ProbeLeg> {
  const { loadRunConfig } = await import('../../eval/harness/run-config.mts');
  const { prepareInProcessEval, runEval } = await import('../../eval/harness/run-eval.mts');
  const { goldenInForceSha256 } = await import('../../eval/harness/ingest-mode.mts');
  const { FIXTURE_USER_ID } = await import('../../eval/harness/pglite-supabase.mts');

  const runConfig = environment === 'v2-default' ? loadRunConfig(V2_DEFAULT_PATH) : null;
  const golden = readGolden();
  const byId = new Map(golden.map((item) => [item.id, item]));
  const ids = itemIds(golden);
  const offItem = offInputItemId(golden);
  const multiTenant = mode === 'multi-tenant';
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase9-leg-'));

  const originalFetch = globalThis.fetch;
  const realSetTimeout = globalThis.setTimeout;
  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;
  const traceLines: TraceLogLine[] = [];
  const sessionExp = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = sessionAccessToken(FIXTURE_USER_ID, sessionExp);

  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const bare = url.split('?')[0] ?? url;
    if (bare === OPENROUTER_COMPLETIONS) return fakeCompletion();
    if (bare.endsWith('/auth/v1/user')) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      if (headers.get('authorization') === `Bearer ${accessToken}`) {
        return new Response(
          JSON.stringify({ id: FIXTURE_USER_ID, aud: 'authenticated', role: 'authenticated', email: 'phase9-probe@example.invalid', app_metadata: {}, user_metadata: {} }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ message: 'invalid token' }), { status: 401, headers: { 'content-type': 'application/json' } });
    }
    return originalFetch(input, init);
  };
  const capture = (...args: unknown[]) => {
    const first = args[0];
    if (typeof first === 'string' && first.startsWith('[RAG Trace] ')) {
      try {
        traceLines.push(JSON.parse(first.slice('[RAG Trace] '.length)) as TraceLogLine);
      } catch {
        // not a trace payload
      }
    }
  };
  console.log = capture;
  console.warn = () => undefined;
  console.error = () => undefined;
  globalThis.setTimeout = ((handler: TimerHandler, delay?: number, ...rest: unknown[]) => {
    const timer = realSetTimeout(handler as () => void, delay, ...rest) as unknown as NodeJS.Timeout;
    return typeof delay === 'number' && delay >= LONG_TIMER_MS ? timer.unref() : timer;
  }) as unknown as typeof setTimeout;

  let session: Awaited<ReturnType<typeof prepareInProcessEval>> | undefined;
  try {
    const appEnv: Record<string, string> = {
      NEXT_PUBLIC_EMBED_ENABLED: 'true',
      NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS: '*',
      EMBED_RATE_LIMIT: '100000',
      MYRAG_INTERNAL_API_KEY: INTERNAL_API_KEY,
      RAG_VOICE_TOKEN_SECRET: VOICE_SECRET,
      ...(multiTenant ? { RAG_EMBED_TENANT: `u:${FIXTURE_USER_ID}` } : {}),
    };
    session = await prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: mode,
      fixtureMode: 'prechunked',
      fixtureFloorGolden: goldenInForceSha256('prechunked'),
      ...(runConfig && Object.keys(runConfig.env).length > 0 ? { envOverrides: { ...runConfig.env } } : {}),
      appEnv,
    });
    const prepared = session;

    // The eval entry point.
    const evalGolden = path.join(workDir, 'golden.jsonl');
    fs.writeFileSync(
      evalGolden,
      fs
        .readFileSync(GOLDEN_PATH, 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '' && ids.includes((JSON.parse(line) as GoldenLine).id))
        .join('\n') + '\n',
    );
    const evalResult = await runEval({
      goldenPath: evalGolden,
      corpusDir: CORPUS_DIR,
      outDir: path.join(workDir, 'eval'),
      deploymentMode: mode,
      fixtureMode: 'prechunked',
      tier: 'smoke',
      citations: true,
      retainInProcess: prepared,
    });
    const entries: ProbeEntry[] = evalEntries(evalResult.tracesPath);
    await observer?.checkpoint('eval', prepared.fixtureDb);

    // The chat, embed and voice-rag entry points.
    const next = await nextScope();
    const realSetInterval = globalThis.setInterval;
    globalThis.setInterval = ((...args: Parameters<typeof setInterval>) => realSetInterval(...args).unref()) as typeof setInterval;
    let chatRoute: RouteModule;
    let embedRoute: RouteModule;
    let voiceRoute: RouteModule;
    try {
      chatRoute = (await import('@/app/api/chat/route')) as unknown as RouteModule;
      embedRoute = (await import('@/app/api/embed/chat/route')) as unknown as RouteModule;
      voiceRoute = (await import('@/app/api/internal/voice-rag/route')) as unknown as RouteModule;
    } finally {
      globalThis.setInterval = realSetInterval;
    }
    const { mintVoiceToken } = await import('@/lib/rag/tenant/voice-token');
    const { mintScope } = await import('@/lib/rag/tenant/scope');
    const { NextRequest } = await import('next/server');

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
    const cookieName = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
    const sessionCookie = `${cookieName}=base64-${base64url(
      JSON.stringify({
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: sessionExp,
        refresh_token: 'phase9-probe-refresh-token',
        user: { id: FIXTURE_USER_ID, aud: 'authenticated', role: 'authenticated', email: 'phase9-probe@example.invalid', app_metadata: {}, user_metadata: {} },
      }),
    )}`;

    const traceAfter = (from: number, profile: string): TraceLogLine | undefined => traceLines.slice(from).find((line) => line.profile === profile);

    const routeEntry = (
      entryPoint: EntryPoint,
      itemId: string,
      status: number,
      line: TraceLogLine | undefined,
      answerSha: string | null,
      candidates: ProbeCandidate[] | null,
    ): ProbeEntry => ({
      entry_point: entryPoint,
      item_id: itemId,
      http_status: status,
      retrieval_status: stringOrNull(line?.status),
      retrieval_reason: stringOrNull(line?.reason),
      refused: line?.refusal ? line.refusal.decision === 'refuse' : null,
      refusal_reason: stringOrNull(line?.refusal?.reason),
      answer_sha256: answerSha,
      candidates,
      retrieval_config_hash: null,
      stages: stageList(line?.stages),
    });

    interface ChannelAnswer {
      status: number;
      isStream: boolean;
      bodyText: string;
      answerSha: string | null;
      line: TraceLogLine | undefined;
      started: boolean;
    }

    const askChannel = async (channel: 'chat' | 'embed', question: string, extra: Record<string, unknown> = {}): Promise<ChannelAnswer> => {
      const before = traceLines.length;
      const request =
        channel === 'chat'
          ? new Request('http://localhost/api/chat', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ messages: [{ role: 'user', content: question }], data: { ragMode: 'strict', settings: { webSearch: false } }, ...extra }),
            })
          : new Request('http://localhost/api/embed/chat', {
              method: 'POST',
              headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' },
              body: JSON.stringify({ messages: [{ role: 'user', content: question }], ...extra }),
            });
      const route = channel === 'chat' ? chatRoute : embedRoute;
      const response = await inRequestScope(next, channel === 'chat' && multiTenant ? sessionCookie : null, () => route.POST(request));
      const bodyText = await response.text();
      await settle();
      const deltas = textDeltas(bodyText);
      const isStream = (response.headers.get('content-type') ?? '').includes('text/event-stream');
      const answerSha = deltas.length > 0 ? sha256(deltas.join('')) : isStream ? null : sha256(JSON.stringify(canonical(safeJson(bodyText))));
      return { status: response.status, isStream, bodyText, answerSha, line: traceAfter(before, channel), started: traceLines.length > before };
    };

    for (const channel of ['chat', 'embed'] as const) {
      for (const itemId of ids) {
        const answer = await askChannel(channel, byId.get(itemId)!.question);
        entries.push(routeEntry(channel, itemId, answer.status, answer.line, answer.answerSha, null));
      }
      await observer?.checkpoint(channel, prepared.fixtureDb);
    }

    for (const itemId of ids) {
      const before = traceLines.length;
      const scope = multiTenant ? mintScope('personal', FIXTURE_USER_ID, null) : mintScope('single', null, null);
      const minted = mintVoiceToken({ scope, secret: VOICE_SECRET, ttlSeconds: 600 });
      if (!minted.ok) throw new Error(`[Defaults Probe] voice token: ${minted.reason}`);
      const voiceRequest = new Request('http://localhost/api/internal/voice-rag', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': INTERNAL_API_KEY, 'x-rag-scope-token': minted.token },
        body: JSON.stringify({ query: byId.get(itemId)!.question, matchCount: 5 }),
      });
      const voiceResponse = await inRequestScope(next, null, () => voiceRoute.POST(voiceRequest));
      const voiceBody = safeJson(await voiceResponse.text()) as Record<string, unknown> | null;
      await settle();
      // The trace id and the debug block differ on every request; the rest of the answer is compared.
      const stable: Record<string, unknown> = { ...((voiceBody ?? {}) as Record<string, unknown>) };
      delete stable.traceId;
      delete stable.debug_info;
      const results = Array.isArray(stable.results) ? (stable.results as Array<Record<string, unknown>>) : null;
      entries.push(
        routeEntry(
          'voice_rag',
          itemId,
          voiceResponse.status,
          traceAfter(before, 'voice'),
          sha256(JSON.stringify(canonical(stable))),
          results
            ? results.map((result) => ({
                chunk_id: String(result.chunk_id ?? result.id ?? ''),
                final_score: finiteOrNull(result.final_score ?? result.score),
                similarity: finiteOrNull(result.similarity),
              }))
            : null,
        ),
      );
    }
    await observer?.checkpoint('voice_rag', prepared.fixtureDb);

    // The four off inputs of rule G9-OFF-3, on the first general en item.
    const offQuestion = byId.get(offItem)!.question;
    const offInputs: ProbeOffInput[] = [];
    for (const [kind, channel] of [
      ['chat_as_of', 'chat'],
      ['embed_as_of', 'embed'],
    ] as const) {
      const answer = await askChannel(channel, offQuestion, { retrievalFilters: { asOf: AS_OF } });
      const refused = answer.status >= 400;
      const body = refused ? safeJson(answer.bodyText) : null;
      offInputs.push({
        kind,
        http_status: answer.status,
        error: refused ? stringOrNull((body as { error?: unknown } | null)?.error) : null,
        detail_names_key: refused ? detailNamesKey(body) : null,
        body_sha256: refused ? sha256(answer.bodyText) : null,
        started: answer.started,
      });
      // An answer that was not refused (the legacy pipeline reads no filter) keeps the entry shape of the other chat and embed entries.
      if (!refused) entries.push(routeEntry(channel, `${offItem}#as_of`, answer.status, answer.line, answer.answerSha, null));
    }
    for (const [kind, filters] of [
      ['eval_as_of', { as_of: AS_OF }],
      ['eval_as_of_versions', { as_of: AS_OF, versions: 'all' }],
    ] as const) {
      const before = traceLines.length;
      const request = new NextRequest('http://localhost/api/internal/rag/run', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
        body: JSON.stringify({
          query: offQuestion,
          item_id: `${offItem}#${kind}`,
          rag_mode: 'strict',
          options: { retrieval_filters: filters, ...(multiTenant ? { user_id: FIXTURE_USER_ID } : {}) },
        }),
      });
      const response = await prepared.POST(request);
      const bodyText = await response.text();
      await settle();
      const body = safeJson(bodyText);
      offInputs.push({
        kind,
        http_status: response.status,
        error: stringOrNull((body as { error?: unknown } | null)?.error),
        detail_names_key: detailNamesKey(body),
        body_sha256: sha256(bodyText),
        started: traceLines.length > before,
      });
    }
    await observer?.checkpoint('off_inputs', prepared.fixtureDb);

    // The retrieval configuration hash of the chat profile, from the leg's own RagConfig (rule G9-OFF-5).
    const { loadRagConfig } = await import('@/lib/rag/config');
    const { getRagDeps } = await import('@/lib/rag/deps');
    const { readSecurityConfig } = await import('@/lib/rag/security/config');
    const { requestRetrievalConfigHash } = await import('@/lib/rag/v2/result');
    const { LEGACY_PROFILE } = await import('@/lib/rag/embeddings/active-profile');
    const retrievalConfigHash = await requestRetrievalConfigHash({
      input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as unknown as Parameters<typeof requestRetrievalConfigHash>[0]['input'],
      config: loadRagConfig(getRagDeps().ragEnv()),
      profile: 'chat',
      embeddingProfileId: LEGACY_PROFILE.id,
      queryLanguage: 'en',
      security: readSecurityConfig(),
    });

    // The manifest check (default environment): rows that carry the validity keys.
    let manifest: ProbeManifest | null = null;
    if (environment === 'default') {
      manifest = await manifestCheck();
      await observer?.checkpoint('manifest', prepared.fixtureDb);
    }

    return {
      environment,
      mode,
      retrieval_config_hash: retrievalConfigHash,
      entries: entries.sort(compareEntries),
      off_inputs: offInputs,
      manifest,
    };
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = realSetTimeout;
    console.log = originalLog;
    console.warn = originalWarn;
    console.error = originalError;
    await session?.close().catch(() => undefined);
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

/** listSource of kind manifest over a temporary root: a plain row, one row per validity key and one row with all three. */
export async function manifestCheck(): Promise<ProbeManifest> {
  const { listSource } = await import('@/lib/rag/ingest/backfill/sources');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phase9-manifest-'));
  try {
    fs.writeFileSync(path.join(root, 'one.txt'), 'The quorvane widget rests beside the teal lantern on the lower shelf.\n');
    fs.writeFileSync(path.join(root, 'two.txt'), 'The brindlewick panel hangs from two brass hooks above the slate bench.\n');
    const rows = [
      { source_key: 'probe/plain', path: 'one.txt' },
      { source_key: 'probe/from', path: 'two.txt', effective_from: '2024-01-01' },
      { source_key: 'probe/to', path: 'one.txt', effective_to: '2024-12-31' },
      { source_key: 'probe/label', path: 'two.txt', version_label: 'edition two' },
      { source_key: 'probe/all', path: 'one.txt', effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: 'edition two' },
    ];
    const manifestPath = path.join(root, 'manifest.jsonl');
    fs.writeFileSync(manifestPath, `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`);
    const reasons: string[] = [];
    const items: unknown[] = [];
    for await (const item of listSource({ kind: 'manifest', ref: manifestPath, root, deps: { onReject: (reason) => reasons.push(reason) } })) items.push(item);
    return { reasons: reasons.sort(compareStrings), yielded: items.length };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

/** The `observe` command: the default leg of one mode with the side channel counted after each step. */
export async function observeLeg(mode: ProbeMode): Promise<ProbeObservation> {
  const counts: Record<string, SideChannelCounts> = {};
  await runLeg('default', mode, {
    async checkpoint(label, db) {
      counts[label] = await sideChannelCounts(db);
    },
  });
  return { mode, counts };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The upload leg (planner decision 3): /api/process-document with and without the three validity form fields.

function uploadNote(token: string): string {
  return `# Gadget Notes ${token}\n\nThe ${token} gadget is clipped to the copper rail beside the oak frame and the grey panel.\n`;
}

export async function runUpload(mode: ProbeMode): Promise<ProbeUploadLeg> {
  const { fixtureProcessEnv, startFakeEdge } = await import('../../eval/harness/fake-edge.mts');
  const multiTenant = mode === 'multi-tenant';
  let db: import('@electric-sql/pglite').PGlite;
  let admin: string;
  let organization: string | null = null;
  if (multiTenant) {
    const { TWO_TENANT_IDS, createTwoTenantDatabase } = await import('../../eval/harness/two-tenant.mts');
    db = (await createTwoTenantDatabase()).db;
    admin = TWO_TENANT_IDS.userA;
    organization = TWO_TENANT_IDS.orgO;
    await db.query("UPDATE organization_members SET role = 'owner' WHERE organization_id = $1 AND user_id = $2", [organization, admin]);
  } else {
    const { createEmptyFixtureDatabase } = await import('../../eval/harness/pglite-supabase.mts');
    db = (await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant' })).db;
    admin = UPLOAD_ADMIN_SINGLE;
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [admin, 'phase9-upload-admin@example.invalid']);
  }
  await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [admin]);
  const edge = await startFakeEdge({ db, documentFilenameFilter: true });

  const originalFetch = globalThis.fetch;
  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;
  const realSetTimeout = globalThis.setTimeout;
  const token = 'phase9-probe-upload-token';
  try {
    Object.assign(process.env, {
      ...fixtureProcessEnv(edge.url),
      NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode,
      MYRAG_DEPLOYMENT_MODE: mode,
      LLAMA_CLOUD_API_KEY: 'llx-placeholder-key-0000000000',
      // The legacy parsers call LlamaCloud with their own HTTP client; with cloud parsing off no request leaves the machine.
      RAG_PARSER_ALLOW_CLOUD: 'false',
    });
    const userUrl = `${edge.url}/auth/v1/user`;
    globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.split('?')[0] === userUrl) {
        const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        if ((headers.get('authorization') ?? '') !== `Bearer ${token}`) return Response.json({ code: 401, msg: 'invalid token' }, { status: 401 });
        return Response.json({ id: admin, aud: 'authenticated', role: 'authenticated', email: 'phase9-upload-admin@example.invalid' });
      }
      if (/llamaindex\.ai/i.test(url)) return Response.json({ detail: 'fixture' }, { status: 500 });
      const parsed = new URL(url);
      // The admin guard reads admin_users, which the fake edge does not serve; answer it from the fixture database.
      if (parsed.pathname === '/rest/v1/admin_users') {
        const id = (parsed.searchParams.get('id') ?? '').replace(/^eq\./, '');
        const found = (await db.query('SELECT id FROM admin_users WHERE id::text = $1', [id])).rows;
        const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        if ((headers.get('accept') ?? '').includes('vnd.pgrst.object')) {
          return found[0] ? Response.json(found[0]) : Response.json({ code: 'PGRST116', message: 'no rows' }, { status: 406 });
        }
        return Response.json(found);
      }
      // The organization check reads select=*; the fake edge serves named columns only.
      if (parsed.pathname === '/rest/v1/organizations' && parsed.searchParams.get('select') === '*') {
        parsed.searchParams.set('select', 'id,name,slug,owner_id,is_personal,subscription_tier,created_at');
        return originalFetch(parsed.href, init ?? (input instanceof Request ? input : undefined));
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

    const next = await nextScope();
    const envObject = (await import('@/lib/env')).env as unknown as Record<string, string>;
    const queueConfig = await import('@/lib/rag/ingest/queue-config');
    const objectStore = await import('@/lib/rag/ingest/object-store');
    const fakeStore = await import('../helpers/fake-object-store');
    const captioner = await import('@/lib/rag/ingest/captioner');
    const processDocument = ((await import('@/app/api/process-document/route')) as unknown as RouteModule).POST;
    const cookieName = `sb-${new URL(edge.url).hostname.split('.')[0]}-auth-token`;
    const cookie = `${cookieName}=base64-${base64url(
      JSON.stringify({
        access_token: token,
        refresh_token: `refresh-${token}`,
        token_type: 'bearer',
        expires_in: 86_400,
        expires_at: Math.floor(Date.now() / 1000) + 86_400,
        user: { id: admin, aud: 'authenticated', role: 'authenticated', email: 'phase9-upload-admin@example.invalid' },
      }),
    )}`;

    const uploads: ProbeUpload[] = [];
    const sideChannel: Record<string, SideChannelCounts> = {};
    const savedPipeline = { env: process.env.RAG_INGEST_PIPELINE, object: envObject.RAG_INGEST_PIPELINE };
    try {
      for (const pipeline of UPLOAD_PIPELINES) {
        process.env.RAG_INGEST_PIPELINE = pipeline;
        envObject.RAG_INGEST_PIPELINE = pipeline;
        queueConfig.resetQueueConfigForTests();
        for (const file of UPLOAD_FILES) {
          objectStore.setObjectStoreForTests(fakeStore.createFakeObjectStore());
          captioner.setCaptionerForTests(async () => 'A small square gadget photo on a plain background.');
          try {
            const noun = `zqx${pipeline}${file}gadget`;
            const filename = `phase9-probe-${pipeline}-${file}.md`;
            const form = new FormData();
            form.set('file', new File([uploadNote(noun)], filename, { type: 'text/markdown' }));
            if (organization) form.set('organization_id', organization);
            if (file === 'a') {
              form.set('effective_from', '2024-01-01');
              form.set('effective_to', '2024-12-31');
              form.set('version_label', 'edition two');
            }
            const response = await inRequestScope(next, cookie, () =>
              processDocument(new Request('http://localhost/api/process-document', { method: 'POST', body: form })),
            );
            const body = safeJson(await response.text()) as { success?: unknown; error?: unknown } | null;
            const error = stringOrNull(body?.error);
            await settle();
            const row = (
              await db.query<{ row: Record<string, unknown> }>(
                'SELECT to_jsonb(d) AS row FROM public.documents d WHERE d.filename = $1 ORDER BY d.created_at DESC LIMIT 1',
                [filename],
              )
            ).rows[0]?.row;
            uploads.push({
              pipeline,
              file,
              http_status: response.status,
              success: typeof body?.success === 'boolean' ? body.success : null,
              error: error !== null && error.length > 64 ? sha256(error) : error,
              document: row
                ? {
                    status: stringOrNull(row.status),
                    effective_from: stringOrNull(row.effective_from),
                    effective_to: stringOrNull(row.effective_to),
                    effective_dates_origin: stringOrNull(row.effective_dates_origin),
                    version_label: stringOrNull(row.version_label),
                  }
                : null,
            });
          } finally {
            objectStore.resetObjectStoreForTests();
            captioner.resetCaptionerForTests();
          }
        }
        sideChannel[`after_${pipeline}`] = await sideChannelCounts(db);
      }
    } finally {
      if (savedPipeline.env === undefined) delete process.env.RAG_INGEST_PIPELINE;
      else process.env.RAG_INGEST_PIPELINE = savedPipeline.env;
      envObject.RAG_INGEST_PIPELINE = savedPipeline.object;
      queueConfig.resetQueueConfigForTests();
    }
    return { mode, uploads: uploads.sort((a, b) => uploadOrder(a) - uploadOrder(b)), side_channel: sideChannel };
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = realSetTimeout;
    console.log = originalLog;
    console.warn = originalWarn;
    console.error = originalError;
    await edge.close().catch(() => undefined);
    await db.close().catch(() => undefined);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Child processes, record and verify-reference.

/** The child environment of a leg: the parent's, without the test runner's context. */
function childEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function runChild<T>(args: string[], label: string, env: NodeJS.ProcessEnv): T {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'phase9-probe-out-')), 'out.json');
  try {
    const run = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), ...args, '--out', out], {
      cwd: REPO_ROOT,
      env,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (run.status !== 0) throw new Error(`[Defaults Probe] ${label} failed (${run.status}): ${(run.stderr ?? '').slice(-3000)}`);
    return JSON.parse(fs.readFileSync(out, 'utf8')) as T;
  } finally {
    fs.rmSync(path.dirname(out), { recursive: true, force: true });
  }
}

export function runLegChild(environment: ProbeEnvironment, mode: ProbeMode, env: NodeJS.ProcessEnv = childEnv()): ProbeLeg {
  return runChild<ProbeLeg>(['leg', '--environment', environment, '--mode', mode], `leg ${environment}/${mode}`, env);
}

export function runUploadChild(mode: ProbeMode, env: NodeJS.ProcessEnv = childEnv()): ProbeUploadLeg {
  return runChild<ProbeUploadLeg>(['upload', '--mode', mode], `upload ${mode}`, env);
}

export function runObserveChild(mode: ProbeMode, env: NodeJS.ProcessEnv = childEnv()): ProbeObservation {
  return runChild<ProbeObservation>(['observe', '--mode', mode], `observe ${mode}`, env);
}

export class ProbeRefusal extends Error {
  constructor(readonly code: string, detail: string) {
    super(`${code}: ${detail}`);
  }
}

export function record(): ProbeReference {
  const markers = phaseMarkersIn(REPO_ROOT);
  if (markers.length > 0) throw new ProbeRefusal('tree_has_phase_changes', markers.join(', '));
  const head = git(['rev-parse', 'HEAD']);
  if (head.status !== 0 || !/^[0-9a-f]{40}$/.test(head.stdout)) throw new ProbeRefusal('no_commit', 'git rev-parse HEAD failed');
  const legs: ProbeLeg[] = [];
  for (const environment of ENVIRONMENTS) for (const mode of MODES) legs.push(runLegChild(environment, mode));
  const uploadLegs = MODES.map((mode) => runUploadChild(mode));
  return { schema_version: 1, recorded_at_commit: head.stdout, inputs: inputHashes(REPO_ROOT), legs, upload_legs: uploadLegs };
}

const TOP_KEYS = ['inputs', 'legs', 'recorded_at_commit', 'schema_version', 'upload_legs'];
const INPUT_KEYS = ['corpus_sha256', 'golden_sha256', 'v2_default_sha256'];
const LEG_KEYS = ['entries', 'environment', 'manifest', 'mode', 'off_inputs', 'retrieval_config_hash'];
const ENTRY_KEYS = [
  'answer_sha256',
  'candidates',
  'entry_point',
  'http_status',
  'item_id',
  'refusal_reason',
  'refused',
  'retrieval_config_hash',
  'retrieval_reason',
  'retrieval_status',
  'stages',
];
const OFF_INPUT_KEYS = ['body_sha256', 'detail_names_key', 'error', 'http_status', 'kind', 'started'];
const UPLOAD_LEG_KEYS = ['mode', 'side_channel', 'uploads'];
const UPLOAD_KEYS = ['document', 'error', 'file', 'http_status', 'pipeline', 'success'];
const DOCUMENT_KEYS = ['effective_dates_origin', 'effective_from', 'effective_to', 'status', 'version_label'];

const keysOf = (value: unknown): string => JSON.stringify(Object.keys((value ?? {}) as Record<string, unknown>).sort());

function walkStrings(value: unknown, visit: (text: string, at: string) => void, at = '$'): void {
  if (typeof value === 'string') visit(value, at);
  else if (Array.isArray(value)) value.forEach((entry, index) => walkStrings(entry, visit, `${at}[${index}]`));
  else if (value && typeof value === 'object') for (const [key, entry] of Object.entries(value)) {
    visit(key, `${at}.<key>`);
    walkStrings(entry, visit, `${at}.${key}`);
  }
}

/** Returns null when the reference passes every check, else the code of the first failed check and where. */
export function verifyReference(reference: unknown): { code: string; detail: string } | null {
  const ref = reference as ProbeReference;
  if (!ref || typeof ref !== 'object' || ref.schema_version !== 1 || typeof ref.recorded_at_commit !== 'string' || !Array.isArray(ref.legs)) {
    return { code: 'shape', detail: 'top level' };
  }
  if (keysOf(ref) !== JSON.stringify(TOP_KEYS)) return { code: 'shape', detail: 'top-level keys' };
  if (!ref.inputs || keysOf(ref.inputs) !== JSON.stringify(INPUT_KEYS)) return { code: 'shape', detail: 'inputs' };
  if (ref.legs.length !== ENVIRONMENTS.length * MODES.length) return { code: 'shape', detail: 'leg count' };
  for (const [index, leg] of ref.legs.entries()) {
    if (keysOf(leg) !== JSON.stringify(LEG_KEYS)) return { code: 'shape', detail: `leg ${index} keys` };
    if (legOrder(leg.environment, leg.mode) !== index) return { code: 'order', detail: `leg ${index}` };
    if (!Array.isArray(leg.entries) || leg.entries.length === 0) return { code: 'shape', detail: `leg ${index} entries` };
    for (const [position, entry] of leg.entries.entries()) {
      if (keysOf(entry) !== JSON.stringify(ENTRY_KEYS)) return { code: 'shape', detail: `leg ${index} entry ${position} keys` };
      if (!ENTRY_POINTS.includes(entry.entry_point)) return { code: 'shape', detail: `leg ${index} entry ${position} entry_point` };
      if (!Array.isArray(entry.stages)) return { code: 'shape', detail: `leg ${index} entry ${position} stages` };
      if (position > 0 && compareEntries(leg.entries[position - 1]!, entry) >= 0) return { code: 'order', detail: `leg ${index} entry ${position}` };
    }
    if (!Array.isArray(leg.off_inputs) || leg.off_inputs.length !== OFF_INPUT_KINDS.length) return { code: 'shape', detail: `leg ${index} off_inputs` };
    for (const [position, offInput] of leg.off_inputs.entries()) {
      if (keysOf(offInput) !== JSON.stringify(OFF_INPUT_KEYS)) return { code: 'shape', detail: `leg ${index} off_input ${position} keys` };
      if (offInput.kind !== OFF_INPUT_KINDS[position]) return { code: 'order', detail: `leg ${index} off_input ${position}` };
    }
    const wantsManifest = leg.environment === 'default';
    if (wantsManifest !== (leg.manifest !== null && typeof leg.manifest === 'object')) return { code: 'shape', detail: `leg ${index} manifest` };
    if (leg.manifest && (keysOf(leg.manifest) !== JSON.stringify(['reasons', 'yielded']) || !Array.isArray(leg.manifest.reasons))) {
      return { code: 'shape', detail: `leg ${index} manifest keys` };
    }
  }
  if (!Array.isArray(ref.upload_legs) || ref.upload_legs.length !== MODES.length) return { code: 'shape', detail: 'upload leg count' };
  for (const [index, uploadLeg] of ref.upload_legs.entries()) {
    if (keysOf(uploadLeg) !== JSON.stringify(UPLOAD_LEG_KEYS)) return { code: 'shape', detail: `upload leg ${index} keys` };
    if (uploadLeg.mode !== MODES[index]) return { code: 'order', detail: `upload leg ${index}` };
    if (!Array.isArray(uploadLeg.uploads) || uploadLeg.uploads.length !== UPLOAD_PIPELINES.length * UPLOAD_FILES.length) {
      return { code: 'shape', detail: `upload leg ${index} uploads` };
    }
    for (const [position, upload] of uploadLeg.uploads.entries()) {
      if (keysOf(upload) !== JSON.stringify(UPLOAD_KEYS)) return { code: 'shape', detail: `upload leg ${index} upload ${position} keys` };
      if (uploadOrder(upload) !== position) return { code: 'order', detail: `upload leg ${index} upload ${position}` };
      if (upload.document !== null && keysOf(upload.document) !== JSON.stringify(DOCUMENT_KEYS)) {
        return { code: 'shape', detail: `upload leg ${index} upload ${position} document keys` };
      }
    }
    for (const pipeline of UPLOAD_PIPELINES) {
      const counts = uploadLeg.side_channel?.[`after_${pipeline}`];
      if (!counts || keysOf(counts) !== JSON.stringify([...SIDE_CHANNEL_KEYS].sort())) return { code: 'shape', detail: `upload leg ${index} side_channel ${pipeline}` };
    }
  }
  let tooLong: string | null = null;
  walkStrings(ref, (text, at) => {
    if (tooLong === null && text.length > MAX_STRING) tooLong = at;
  });
  if (tooLong !== null) return { code: 'value_too_long', detail: tooLong };
  const hashes: Array<[string, unknown]> = [
    ['recorded_at_commit', ref.recorded_at_commit],
    ...Object.entries(ref.inputs).map(([key, value]) => [`inputs.${key}`, value] as [string, unknown]),
  ];
  for (const [legIndex, leg] of ref.legs.entries()) {
    hashes.push([`legs[${legIndex}].retrieval_config_hash`, leg.retrieval_config_hash]);
    for (const [position, entry] of leg.entries.entries()) {
      if (entry.answer_sha256 !== null) hashes.push([`legs[${legIndex}].entries[${position}].answer_sha256`, entry.answer_sha256]);
      if (entry.retrieval_config_hash !== null) hashes.push([`legs[${legIndex}].entries[${position}].retrieval_config_hash`, entry.retrieval_config_hash]);
    }
    for (const [position, offInput] of leg.off_inputs.entries()) {
      if (offInput.body_sha256 !== null) hashes.push([`legs[${legIndex}].off_inputs[${position}].body_sha256`, offInput.body_sha256]);
    }
  }
  for (const [at, value] of hashes) {
    const pattern = at === 'recorded_at_commit' ? /^[0-9a-f]{40}$/ : /^[0-9a-f]{64}$/;
    if (typeof value !== 'string' || !pattern.test(value)) return { code: 'not_a_hash', detail: at };
  }
  if (git(['merge-base', '--is-ancestor', ref.recorded_at_commit, 'HEAD']).status !== 0) return { code: 'commit_not_ancestor', detail: ref.recorded_at_commit };
  const markers = phaseMarkersInCommit(ref.recorded_at_commit);
  if (markers.length > 0) return { code: 'recorded_tree_has_phase_changes', detail: markers.join(', ') };
  return null;
}

function argValue(args: readonly string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  try {
    const modeArg = () => {
      const mode = argValue(rest, '--mode') as ProbeMode | undefined;
      return mode && MODES.includes(mode) ? mode : undefined;
    };
    if (command === 'leg') {
      const environment = argValue(rest, '--environment') as ProbeEnvironment | undefined;
      const mode = modeArg();
      const out = argValue(rest, '--out');
      if (!environment || !ENVIRONMENTS.includes(environment) || !mode || !out) {
        throw new ProbeRefusal('usage', 'leg --environment default|v2-default --mode single-tenant|multi-tenant --out <file>');
      }
      fs.writeFileSync(out, `${JSON.stringify(await runLeg(environment, mode))}\n`);
      process.exit(0);
    } else if (command === 'upload') {
      const mode = modeArg();
      const out = argValue(rest, '--out');
      if (!mode || !out) throw new ProbeRefusal('usage', 'upload --mode single-tenant|multi-tenant --out <file>');
      fs.writeFileSync(out, `${JSON.stringify(await runUpload(mode))}\n`);
      process.exit(0);
    } else if (command === 'observe') {
      const mode = modeArg();
      const out = argValue(rest, '--out');
      if (!mode || !out) throw new ProbeRefusal('usage', 'observe --mode single-tenant|multi-tenant --out <file>');
      fs.writeFileSync(out, `${JSON.stringify(await observeLeg(mode))}\n`);
      process.exit(0);
    } else if (command === 'record') {
      const out = argValue(rest, '--out');
      if (!out) throw new ProbeRefusal('usage', 'record --out <file>');
      const reference = record();
      fs.writeFileSync(out, `${JSON.stringify(reference, null, 1)}\n`);
      process.exit(0);
    } else if (command === 'verify-reference') {
      const file = rest[0];
      if (!file) throw new ProbeRefusal('usage', 'verify-reference <file>');
      const failure = verifyReference(JSON.parse(fs.readFileSync(file, 'utf8')));
      if (failure) {
        console.error(`[Defaults Probe] ${failure.code}: ${failure.detail}`);
        process.exit(1);
      }
      console.log('[Defaults Probe] reference ok');
      process.exit(0);
    } else {
      throw new ProbeRefusal('usage', 'leg | upload | observe | record --out <file> | verify-reference <file>');
    }
  } catch (error) {
    console.error(`[Defaults Probe] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(error instanceof ProbeRefusal && error.code === 'usage' ? 2 : 1);
  }
}
