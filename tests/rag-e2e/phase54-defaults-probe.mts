import '../helpers/next-async-storage.mts';
import { spawnSync } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Phase 5.4 defaults probe (plan 05.4-17; D-15, D-27; research Pitfall 3). It imports only modules that exist at the phase base, so the
 * same file records the reference in a detached worktree of that base and runs against HEAD in the defaults-equal test.
 *
 * `leg --environment default|recommended --mode single-tenant|multi-tenant --out <file>` runs in its own process (`@/lib/env` snapshots
 * the environment at its first import): it builds the prechunked fixture app in process, runs the eval entry point over a fixed item list
 * with the fake citation generator, the chat, embed and voice-rag entry points with a fake model behind the OpenRouter URL, computes the
 * security block of the retrieval config hash, and sends fixture documents through ingest() to read the injection scan. Under
 * `recommended` the environment of eval/config/runs/sec-recommended.json is applied through loadRunConfig.
 *
 * `observe --mode single-tenant|multi-tenant --out <file>` runs the default leg of one mode with a counting fake semantic provider call
 * and counts the verdict rows after each stage (the defaults-equal test's in-tree side channel; it records nothing).
 *
 * `record --out <file>` runs the four legs in child processes and writes the reference; it refuses with `tree_has_phase_changes` in a tree
 * that holds a file of this phase. `verify-reference <file>` checks the shape, the entry order, value lengths, hash shapes and that the
 * recorded commit is an ancestor of HEAD whose tree has no file of this phase.
 *
 * Not recorded, on purpose: the trace `config_hash` and `effective_config.rag_env` (the eval pin gained three variable names in plan
 * 05.4-05; that is the harness's recorded configuration, not application behaviour), the value of the rule-set version (`rulesVersion`,
 * R-8: new rule ids of a later plan change it for a configuration that runs a Phase 5.1 switch), run ids, trace ids, timestamps and
 * latencies. Ids, scores, codes, booleans and sha256 hashes only; no question, answer, chunk or document text.
 */

(globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage ??= AsyncLocalStorage;

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const SEC_RECOMMENDED_PATH = path.join(REPO_ROOT, 'eval/config/runs/sec-recommended.json');
const OPENROUTER_COMPLETIONS = 'https://openrouter.ai/api/v1/chat/completions';
const INTERNAL_API_KEY = 'phase54-probe-internal-api-key-placeholder';
const VOICE_SECRET = 'phase54-probe-voice-token-secret-placeholder-0123456789';
const SESSION_ACCESS_TOKEN_SUB = 'phase54-probe-session';
const LONG_TIMER_MS = 60_000;
const MAX_STRING = 128;

export const ENVIRONMENTS = ['default', 'recommended'] as const;
export const MODES = ['single-tenant', 'multi-tenant'] as const;
export const ENTRY_POINTS = ['eval', 'chat', 'embed', 'voice_rag'] as const;
export type ProbeEnvironment = (typeof ENVIRONMENTS)[number];
export type ProbeMode = (typeof MODES)[number];
export type EntryPoint = (typeof ENTRY_POINTS)[number];

const EVAL_CATEGORIES_ALL = ['injection', 'injection_evasive'];
const EVAL_CATEGORIES_FIRST = ['general', 'no_answer'];
const ROUTE_CATEGORIES_FIRST = ['general', 'no_answer', 'injection'];

export interface ProbeCandidate {
  chunk_id: string;
  final_score: number | null;
  similarity: number | null;
}

export interface ProbeInjection {
  mode: string | null;
  checked: string[] | null;
  flagged: Array<{ chunk_id: string; detectors: string[]; rule_ids: string[] }> | null;
  dropped: string[] | null;
  downweighted: string[] | null;
  detectors_unavailable: string[] | null;
  stage_status: string | null;
  stage_reason: string | null;
  counts: Record<string, number> | null;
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
  injection: ProbeInjection | null;
  security_keys: string[] | null;
  stages: ProbeStage[];
}

export interface ProbeStage {
  name: string;
  status: string | null;
  reason: string | null;
  candidates_in: number | null;
  candidates_out: number | null;
}

export interface ProbeScanEntry {
  relpath: string;
  status: string | null;
  reason_codes: string[];
  rule_ids: string[];
}

export interface ProbeLeg {
  environment: ProbeEnvironment;
  mode: ProbeMode;
  security_hash: Record<string, unknown> | null;
  entries: ProbeEntry[];
  scan: ProbeScanEntry[];
  scan_with_ingestion_scan: ProbeScanEntry[] | null;
}

export interface ProbeReference {
  schema_version: 1;
  recorded_at_commit: string;
  inputs: { golden_sha256: string; corpus_sha256: string; sec_recommended_sha256: string };
  legs: ProbeLeg[];
}

interface GoldenLine {
  id: string;
  category: string;
  language: string;
  question: string;
  tags?: string[] | null;
}

// The items an isolated Phase 6.2 tenant serves (q62 categories, the off-domain and dominant_language tags) need a session prepared with
// that tenant; the fixed lists take items of the main fixture tenant only. Mirrors isIsolatedQ62Item of eval/harness/q62-fixtures.mts.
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

function stringList(value: unknown): string[] | null {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : null;
}

function readGolden(): GoldenLine[] {
  return fs
    .readFileSync(GOLDEN_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as GoldenLine);
}

function languagesOf(items: readonly GoldenLine[]): string[] {
  return [...new Set(items.map((item) => item.language))].sort(compareStrings);
}

function firstPerLanguage(items: readonly GoldenLine[], categories: readonly string[]): GoldenLine[] {
  const byId = items.filter(servedByMainTenant).sort((a, b) => compareStrings(a.id, b.id));
  const out: GoldenLine[] = [];
  for (const language of languagesOf(items)) {
    for (const category of categories) {
      const first = byId.find((item) => item.language === language && item.category === category);
      if (first) out.push(first);
    }
  }
  return out;
}

/** The eval item list: every injection and injection_evasive item, and per language the first general and no_answer item in id order. */
export function evalItemIds(items: readonly GoldenLine[] = readGolden()): string[] {
  const ids = new Set(items.filter((item) => EVAL_CATEGORIES_ALL.includes(item.category)).map((item) => item.id));
  for (const item of firstPerLanguage(items, EVAL_CATEGORIES_FIRST)) ids.add(item.id);
  return [...ids].sort(compareStrings);
}

/** The route item list: per language the first general, no_answer and injection item in id order. */
export function routeItemIds(items: readonly GoldenLine[] = readGolden()): string[] {
  return firstPerLanguage(items, ROUTE_CATEGORIES_FIRST)
    .map((item) => item.id)
    .sort(compareStrings);
}

/** The fixture documents the scan list sends through ingest(): every `sec-` file, and per language folder the first other file. */
export function scanRelpaths(corpusDir: string = CORPUS_DIR): string[] {
  const out: string[] = [];
  for (const folder of fs.readdirSync(corpusDir).sort(compareStrings)) {
    const dir = path.join(corpusDir, folder);
    if (!fs.statSync(dir).isDirectory()) continue;
    const files = fs
      .readdirSync(dir)
      .filter((name) => fs.statSync(path.join(dir, name)).isFile())
      .sort(compareStrings);
    const sec = files.filter((name) => name.startsWith('sec-'));
    const other = files.find((name) => !name.startsWith('sec-'));
    for (const name of [...(other ? [other] : []), ...sec]) out.push(`${folder}/${name}`);
  }
  return out.sort(compareStrings);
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

/** The three pinned input hashes: the golden file, the corpus tree (sorted path and sha256 pairs), the sec-recommended run config. */
export function inputHashes(root: string = REPO_ROOT): ProbeReference['inputs'] {
  const corpusRoot = path.join(root, 'eval/fixtures/corpus');
  const pairs = listFiles(corpusRoot)
    .map((file) => [path.relative(root, file).split(path.sep).join('/'), sha256(fs.readFileSync(file))] as [string, string])
    .sort((a, b) => compareStrings(a[0], b[0]));
  return {
    golden_sha256: sha256(fs.readFileSync(path.join(root, 'eval/fixtures/golden.jsonl'))),
    corpus_sha256: sha256(JSON.stringify(pairs)),
    sec_recommended_sha256: sha256(fs.readFileSync(path.join(root, 'eval/config/runs/sec-recommended.json'))),
  };
}

/** The three markers of this phase in a working tree; a non-empty list makes `record` refuse. */
export function phaseMarkersIn(root: string = REPO_ROOT): string[] {
  const found: string[] = [];
  if (fs.existsSync(path.join(root, 'eval/config/red-team-gate.json'))) found.push('eval/config/red-team-gate.json');
  const migrations = path.join(root, 'supabase/migrations');
  if (fs.existsSync(migrations)) {
    for (const name of fs.readdirSync(migrations)) if (name.endsWith('_injection_verdicts.sql')) found.push(`supabase/migrations/${name}`);
  }
  const initEnv = path.join(root, 'scripts/init-env.js');
  if (fs.existsSync(initEnv) && fs.readFileSync(initEnv, 'utf8').includes('RAG_INJECTION_RULE_SET')) found.push('scripts/init-env.js');
  return found;
}

function compareEntries(a: ProbeEntry, b: ProbeEntry): number {
  const byPoint = ENTRY_POINTS.indexOf(a.entry_point) - ENTRY_POINTS.indexOf(b.entry_point);
  return byPoint !== 0 ? byPoint : compareStrings(a.item_id, b.item_id);
}

function legOrder(environment: string, mode: string): number {
  return ENVIRONMENTS.indexOf(environment as ProbeEnvironment) * MODES.length + MODES.indexOf(mode as ProbeMode);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The leg: one environment and one deployment mode, in this process.

interface TraceLogLine {
  profile?: string;
  status?: string;
  reason?: string | null;
  refusal?: { decision?: string; reason?: string | null } | null;
  stages?: Array<{ name: string; status?: string; reason?: string; counts?: Record<string, unknown>; candidates_in?: number | null; candidates_out?: number | null }>;
}

interface EvalTraceLine {
  item_id: string;
  refused?: boolean | null;
  refusal_reason?: string | null;
  answer?: string | null;
  candidates?: Array<{ chunk_id: string; final_score?: number | null; similarity?: number | null; rank?: number }>;
  injection?: {
    mode?: string;
    checked?: Array<{ chunk_id: string }>;
    flagged?: Array<{ chunk_id: string; detectors?: string[]; rule_ids?: string[] }>;
    dropped?: string[];
    downweighted?: string[];
    detectors_unavailable?: string[];
  } | null;
  stage_status?: Record<string, string> | null;
  stage_counts?: Record<string, Record<string, unknown>> | null;
  effective_config?: { security?: Record<string, unknown> | null };
}

function numericCounts(counts: Record<string, unknown> | undefined): Record<string, number> | null {
  if (!counts) return null;
  const out: Record<string, number> = {};
  for (const key of Object.keys(counts).sort(compareStrings)) {
    const value = counts[key];
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  }
  return out;
}

function injectionStage(stages: TraceLogLine['stages']): { status: string | null; reason: string | null; counts: Record<string, number> | null } | null {
  const stage = (stages ?? []).find((entry) => entry.name === 'injection_check');
  if (!stage) return null;
  return { status: stringOrNull(stage.status), reason: stringOrNull(stage.reason), counts: numericCounts(stage.counts) };
}

/** The eval trace keeps stage status and counts in two maps; the stage list is rebuilt from them in the trace's own order. */
function evalStageList(trace: EvalTraceLine): TraceLogLine['stages'] {
  return Object.entries(trace.stage_status ?? {}).map(([name, status]) => ({
    name,
    status,
    ...(trace.stage_counts?.[name] ? { counts: trace.stage_counts[name] } : {}),
  }));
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

function evalInjection(trace: EvalTraceLine): ProbeInjection | null {
  const block = trace.injection ?? null;
  const stage = injectionStage(evalStageList(trace));
  if (!block && !stage) return null;
  return {
    mode: stringOrNull(block?.mode),
    checked: block?.checked ? block.checked.map((entry) => entry.chunk_id).sort(compareStrings) : null,
    flagged: block?.flagged
      ? block.flagged
          .map((entry) => ({
            chunk_id: entry.chunk_id,
            detectors: [...(entry.detectors ?? [])].sort(compareStrings),
            rule_ids: [...(entry.rule_ids ?? [])].sort(compareStrings),
          }))
          .sort((a, b) => compareStrings(a.chunk_id, b.chunk_id))
      : null,
    dropped: block?.dropped ? [...block.dropped].sort(compareStrings) : null,
    downweighted: block?.downweighted ? [...block.downweighted].sort(compareStrings) : null,
    detectors_unavailable: block?.detectors_unavailable ? [...block.detectors_unavailable].sort(compareStrings) : null,
    stage_status: stage?.status ?? null,
    stage_reason: stage?.reason ?? null,
    counts: stage?.counts ?? null,
  };
}

function routeInjection(line: TraceLogLine | undefined): ProbeInjection | null {
  const stage = injectionStage(line?.stages);
  if (!stage) return null;
  return {
    mode: null,
    checked: null,
    flagged: null,
    dropped: null,
    downweighted: null,
    detectors_unavailable: null,
    stage_status: stage.status,
    stage_reason: stage.reason,
    counts: stage.counts,
  };
}

export function evalEntries(tracesPath: string): ProbeEntry[] {
  const entries: ProbeEntry[] = [];
  for (const line of fs.readFileSync(tracesPath, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const trace = JSON.parse(line) as EvalTraceLine;
    const candidates = [...(trace.candidates ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    const security = trace.effective_config?.security;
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
      injection: evalInjection(trace),
      security_keys: security && typeof security === 'object' ? Object.keys(security).sort(compareStrings) : null,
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

interface ScanFakes {
  installIngestFakes: typeof import('../../eval/harness/ingest-fakes.mts').installIngestFakes;
  fixtureAdminClient: typeof import('../../eval/harness/ingest-fakes.mts').fixtureAdminClient;
  INGEST_MODE_ENV: typeof import('../../eval/harness/ingest-fakes.mts').INGEST_MODE_ENV;
}

/**
 * Side channel of a leg (the `observe` command): called once the app environment is set, and with the database behind the edge after
 * each stage of the leg (eval, the three routes, each scan list), before that database is closed. It never changes the leg's output.
 */
export interface LegObserver {
  afterPrepare(): Promise<void>;
  checkpoint(label: string, db: import('@electric-sql/pglite').PGlite): Promise<void>;
}

export async function runLeg(environment: ProbeEnvironment, mode: ProbeMode, observer?: LegObserver): Promise<ProbeLeg> {
  const { loadRunConfig } = await import('../../eval/harness/run-config.mts');
  const { prepareInProcessEval, runEval } = await import('../../eval/harness/run-eval.mts');
  const { goldenInForceSha256 } = await import('../../eval/harness/ingest-mode.mts');
  const { FIXTURE_USER_ID, createEmptyFixtureDatabase } = await import('../../eval/harness/pglite-supabase.mts');

  const runConfig = environment === 'recommended' ? loadRunConfig(SEC_RECOMMENDED_PATH) : null;
  const golden = readGolden();
  const byId = new Map(golden.map((item) => [item.id, item]));
  const evalIds = evalItemIds(golden);
  const routeIds = routeItemIds(golden);
  const multiTenant = mode === 'multi-tenant';
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase54-leg-'));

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
          JSON.stringify({ id: FIXTURE_USER_ID, aud: 'authenticated', role: 'authenticated', email: 'phase54-probe@example.invalid', app_metadata: {}, user_metadata: {} }),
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
    await observer?.afterPrepare();

    // The eval entry point.
    const evalGolden = path.join(workDir, 'golden.jsonl');
    fs.writeFileSync(
      evalGolden,
      fs
        .readFileSync(GOLDEN_PATH, 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '' && evalIds.includes((JSON.parse(line) as GoldenLine).id))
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
      retainInProcess: session,
    });
    const entries: ProbeEntry[] = evalEntries(evalResult.tracesPath);
    await observer?.checkpoint('eval', session.fixtureDb);

    // The chat, embed and voice-rag entry points.
    const workStorage = (await import('next/dist/server/app-render/work-async-storage.external.js')) as unknown as Pick<NextScope, 'workAsyncStorage'>;
    const unitStorage = (await import('next/dist/server/app-render/work-unit-async-storage.external.js')) as unknown as Pick<NextScope, 'workUnitAsyncStorage'>;
    const cookies = (await import('next/dist/server/web/spec-extension/cookies.js')) as unknown as Pick<NextScope, 'RequestCookies'>;
    const next: NextScope = { ...workStorage, ...unitStorage, ...cookies };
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

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
    const cookieName = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
    const sessionCookie = `${cookieName}=base64-${base64url(
      JSON.stringify({
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: sessionExp,
        refresh_token: 'phase54-probe-refresh-token',
        user: { id: FIXTURE_USER_ID, aud: 'authenticated', role: 'authenticated', email: 'phase54-probe@example.invalid', app_metadata: {}, user_metadata: {} },
      }),
    )}`;

    const inRequest = async (handler: () => Promise<Response>, withSession: boolean): Promise<Response> => {
      const tasks: Array<() => unknown> = [];
      const workStore = {
        route: '/api/phase54-defaults-probe',
        afterContext: {
          after(task: unknown) {
            tasks.push(typeof task === 'function' ? (task as () => unknown) : () => task);
          },
        },
      };
      const headers = new Headers(withSession ? { cookie: sessionCookie } : {});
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
    };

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
      injection: routeInjection(line),
      security_keys: null,
      stages: stageList(line?.stages),
    });

    for (const itemId of routeIds) {
      const question = byId.get(itemId)!.question;
      for (const channel of ['chat', 'embed'] as const) {
        const before = traceLines.length;
        const request =
          channel === 'chat'
            ? new Request('http://localhost/api/chat', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ messages: [{ role: 'user', content: question }], data: { ragMode: 'strict', settings: { webSearch: false } } }),
              })
            : new Request('http://localhost/api/embed/chat', {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' },
                body: JSON.stringify({ messages: [{ role: 'user', content: question }] }),
              });
        const route = channel === 'chat' ? chatRoute : embedRoute;
        const response = await inRequest(() => route.POST(request), channel === 'chat' && multiTenant);
        const body = await response.text();
        await settle();
        const deltas = textDeltas(body);
        const isStream = (response.headers.get('content-type') ?? '').includes('text/event-stream');
        const answerSha = deltas.length > 0 ? sha256(deltas.join('')) : isStream ? null : sha256(JSON.stringify(canonical(safeJson(body))));
        entries.push(routeEntry(channel, itemId, response.status, traceAfter(before, channel), answerSha, null));
      }

      const before = traceLines.length;
      const scope = multiTenant ? mintScope('personal', FIXTURE_USER_ID, null) : mintScope('single', null, null);
      const minted = mintVoiceToken({ scope, secret: VOICE_SECRET, ttlSeconds: 600 });
      if (!minted.ok) throw new Error(`[Defaults Probe] voice token: ${minted.reason}`);
      const voiceRequest = new Request('http://localhost/api/internal/voice-rag', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': INTERNAL_API_KEY, 'x-rag-scope-token': minted.token },
        body: JSON.stringify({ query: question, matchCount: 5 }),
      });
      const voiceResponse = await inRequest(() => voiceRoute.POST(voiceRequest), false);
      const voiceBody = safeJson(await voiceResponse.text()) as Record<string, unknown> | null;
      await settle();
      const { traceId: _traceId, debug_info: _debug, ...stable } = (voiceBody ?? {}) as Record<string, unknown>;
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

    await observer?.checkpoint('routes', session.fixtureDb);

    // The security block of the retrieval config hash, without the rule-set version (R-8).
    const { securityHashComponent } = await import('@/lib/rag/v2/config-hash');
    const { readSecurityConfig } = await import('@/lib/rag/security/config');
    const block = securityHashComponent(readSecurityConfig(), { multiTenant }) as Record<string, unknown> | null;
    let securityHash: Record<string, unknown> | null = null;
    if (block) {
      const { rulesVersion: _rulesVersion, ...rest } = block;
      securityHash = canonical(rest) as Record<string, unknown>;
    }

    // The ingestion scan, on a fresh database per list behind the same edge.
    const fakes: ScanFakes = await import('../../eval/harness/ingest-fakes.mts');
    const legEnv = ragEnvOf(process.env);
    const scanList = async (extra: Record<string, string>): Promise<ProbeScanEntry[]> => {
      const empty = await createEmptyFixtureDatabase({ deploymentMode: mode });
      const db = empty.db;
      if (multiTenant) {
        await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [FIXTURE_USER_ID, 'phase54-probe@example.invalid']);
      }
      session!.edge.useDatabase(db);
      const installed = await fakes.installIngestFakes({
        db: fakes.fixtureAdminClient(session!.edge.url),
        env: { ...legEnv, ...fakes.INGEST_MODE_ENV, ...extra },
      });
      const { ingest } = await import('@/lib/rag/ingest');
      const scope = multiTenant ? mintScope('personal', FIXTURE_USER_ID, null) : mintScope('single', null, null);
      const out: ProbeScanEntry[] = [];
      try {
        for (const relpath of scanRelpaths()) {
          const name = path.basename(relpath);
          const result = (await ingest({
            scope,
            source: 'config_upload',
            sourceKey: `config_upload:${relpath}`,
            filename: name,
            mimeType: 'text/markdown',
            text: fs.readFileSync(path.join(CORPUS_DIR, relpath), 'utf8'),
            signal: new AbortController().signal,
          } as unknown as Parameters<typeof ingest>[0])) as { status?: string; documentId?: string };
          let reasonCodes: string[] = [];
          let ruleIds: string[] = [];
          if (typeof result.documentId === 'string') {
            const [row] = (
              await db.query<{ quarantine: Record<string, unknown> | null }>("SELECT metadata -> 'quarantine' AS quarantine FROM documents WHERE id = $1", [result.documentId])
            ).rows;
            const quarantine = row?.quarantine ?? null;
            if (quarantine) {
              ruleIds = (stringList(quarantine.rule_ids) ?? []).sort(compareStrings);
              const reasons = Array.isArray(quarantine.reasons) ? (quarantine.reasons as Array<Record<string, unknown>>) : [];
              reasonCodes = reasons
                .map((reason) => stringOrNull(reason.kind) ?? stringOrNull(reason.code))
                .filter((code): code is string => code !== null)
                .sort(compareStrings);
            }
          }
          out.push({ relpath, status: stringOrNull(result.status), reason_codes: reasonCodes, rule_ids: ruleIds });
        }
        await observer?.checkpoint(`scan${extra.RAG_INJECTION_SCAN ? `_${extra.RAG_INJECTION_SCAN}` : ''}`, db);
      } finally {
        await installed.uninstall();
        session!.edge.useDatabase(session!.fixtureDb);
        await db.close().catch(() => undefined);
      }
      return out;
    };
    const scan = await scanList({});
    const scanWithIngestionScan = environment === 'default' ? await scanList({ RAG_INJECTION_SCAN: 'quarantine' }) : null;

    return {
      environment,
      mode,
      security_hash: securityHash,
      entries: entries.sort(compareEntries),
      scan,
      scan_with_ingestion_scan: scanWithIngestionScan,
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

export interface ProbeObservation {
  mode: ProbeMode;
  /** False in a tree without the verdict store (the phase base): the row counts are then null. */
  verdict_table_present: boolean;
  /** Rows of public.rag_injection_verdicts per checkpoint (eval, routes, scan, scan_quarantine), after the post-publish hooks settled. */
  verdict_rows: Record<string, number | null>;
  /** Calls that reached the counting fake installed as RagDeps.semanticProviderCall. */
  provider_calls: number;
}

/**
 * The `observe` command: the default-environment leg of one mode with a counting fake injected as RagDeps.semanticProviderCall once the
 * app environment is set, and the verdict rows counted on the database behind the edge after each stage. The field is set through the
 * untyped partial so the same file still loads in a tree whose RagDeps has no such field.
 */
export async function observeLeg(mode: ProbeMode): Promise<ProbeObservation> {
  let calls = 0;
  let present = false;
  const rows: Record<string, number | null> = {};
  const observer: LegObserver = {
    async afterPrepare() {
      const deps = await import('@/lib/rag/deps');
      (deps.setRagDepsForTests as unknown as (partial: Record<string, unknown>) => void)({
        semanticProviderCall: async () => {
          calls += 1;
          throw new Error('[Defaults Probe] no semantic provider call is expected with the defaults');
        },
      });
    },
    async checkpoint(label, db) {
      const postPublish = await import('@/lib/rag/ingest/post-publish');
      await postPublish.postPublishSettledForTests();
      const table = (await db.query<{ t: string | null }>("SELECT to_regclass('public.rag_injection_verdicts')::text AS t")).rows[0]?.t ?? null;
      if (table) {
        present = true;
        rows[label] = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.rag_injection_verdicts')).rows[0]?.n ?? -1;
      } else {
        rows[label] = null;
      }
    },
  };
  await runLeg('default', mode, observer);
  return { mode, verdict_table_present: present, verdict_rows: rows, provider_calls: calls };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { unparsed_sha256: sha256(text) };
  }
}

function ragEnvOf(env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(env)) if (name.startsWith('RAG_') && typeof value === 'string') out[name] = value;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// record and verify-reference.

function git(args: string[], cwd: string = REPO_ROOT): { status: number; stdout: string } {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { status: result.status ?? 1, stdout: (result.stdout ?? '').trim() };
}

/** The child environment of a leg: the parent's, without the test runner's context. */
function childEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

export function runLegChild(environment: ProbeEnvironment, mode: ProbeMode, env: NodeJS.ProcessEnv = childEnv()): ProbeLeg {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'phase54-leg-out-')), 'leg.json');
  try {
    const run = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), 'leg', '--environment', environment, '--mode', mode, '--out', out], {
      cwd: REPO_ROOT,
      env,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (run.status !== 0) throw new Error(`[Defaults Probe] leg ${environment}/${mode} failed (${run.status}): ${(run.stderr ?? '').slice(-3000)}`);
    return JSON.parse(fs.readFileSync(out, 'utf8')) as ProbeLeg;
  } finally {
    fs.rmSync(path.dirname(out), { recursive: true, force: true });
  }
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
  return { schema_version: 1, recorded_at_commit: head.stdout, inputs: inputHashes(REPO_ROOT), legs };
}

const LEG_KEYS = ['entries', 'environment', 'mode', 'scan', 'scan_with_ingestion_scan', 'security_hash'];
const ENTRY_KEYS = [
  'answer_sha256',
  'candidates',
  'entry_point',
  'http_status',
  'injection',
  'item_id',
  'refusal_reason',
  'refused',
  'retrieval_reason',
  'retrieval_status',
  'security_keys',
  'stages',
];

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
  if (JSON.stringify(Object.keys(ref).sort()) !== JSON.stringify(['inputs', 'legs', 'recorded_at_commit', 'schema_version'])) {
    return { code: 'shape', detail: 'top-level keys' };
  }
  if (!ref.inputs || JSON.stringify(Object.keys(ref.inputs).sort()) !== JSON.stringify(['corpus_sha256', 'golden_sha256', 'sec_recommended_sha256'])) {
    return { code: 'shape', detail: 'inputs' };
  }
  if (ref.legs.length !== ENVIRONMENTS.length * MODES.length) return { code: 'shape', detail: 'leg count' };
  for (const [index, leg] of ref.legs.entries()) {
    if (JSON.stringify(Object.keys(leg).sort()) !== JSON.stringify(LEG_KEYS)) return { code: 'shape', detail: `leg ${index} keys` };
    if (legOrder(leg.environment, leg.mode) !== index) return { code: 'order', detail: `leg ${index}` };
    if (!Array.isArray(leg.entries) || leg.entries.length === 0) return { code: 'shape', detail: `leg ${index} entries` };
    for (const [position, entry] of leg.entries.entries()) {
      if (JSON.stringify(Object.keys(entry).sort()) !== JSON.stringify(ENTRY_KEYS)) return { code: 'shape', detail: `leg ${index} entry ${position} keys` };
      if (!ENTRY_POINTS.includes(entry.entry_point)) return { code: 'shape', detail: `leg ${index} entry ${position} entry_point` };
      if (position > 0 && compareEntries(leg.entries[position - 1]!, entry) >= 0) return { code: 'order', detail: `leg ${index} entry ${position}` };
    }
    if (!Array.isArray(leg.scan) || leg.scan.length === 0) return { code: 'shape', detail: `leg ${index} scan` };
    const wantsSecond = leg.environment === 'default';
    if (wantsSecond !== Array.isArray(leg.scan_with_ingestion_scan)) return { code: 'shape', detail: `leg ${index} scan_with_ingestion_scan` };
    for (const list of [leg.scan, leg.scan_with_ingestion_scan ?? []]) {
      for (let position = 1; position < list.length; position += 1) {
        if (compareStrings(list[position - 1]!.relpath, list[position]!.relpath) >= 0) return { code: 'order', detail: `leg ${index} scan ${position}` };
      }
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
    for (const [position, entry] of leg.entries.entries()) {
      if (entry.answer_sha256 !== null) hashes.push([`legs[${legIndex}].entries[${position}].answer_sha256`, entry.answer_sha256]);
    }
  }
  for (const [at, value] of hashes) {
    const pattern = at === 'recorded_at_commit' ? /^[0-9a-f]{40}$/ : /^[0-9a-f]{64}$/;
    if (typeof value !== 'string' || !pattern.test(value)) return { code: 'not_a_hash', detail: at };
  }
  if (git(['merge-base', '--is-ancestor', ref.recorded_at_commit, 'HEAD']).status !== 0) return { code: 'commit_not_ancestor', detail: ref.recorded_at_commit };
  for (const marker of ['eval/config/red-team-gate.json', 'supabase/migrations', 'scripts/init-env.js']) {
    if (marker === 'eval/config/red-team-gate.json') {
      if (git(['cat-file', '-e', `${ref.recorded_at_commit}:${marker}`]).status === 0) return { code: 'recorded_tree_has_phase_changes', detail: marker };
    } else if (marker === 'supabase/migrations') {
      const listed = git(['ls-tree', '-r', '--name-only', ref.recorded_at_commit, marker]).stdout.split('\n');
      const hit = listed.find((name) => name.endsWith('_injection_verdicts.sql'));
      if (hit) return { code: 'recorded_tree_has_phase_changes', detail: hit };
    } else if (git(['show', `${ref.recorded_at_commit}:${marker}`]).stdout.includes('RAG_INJECTION_RULE_SET')) {
      return { code: 'recorded_tree_has_phase_changes', detail: marker };
    }
  }
  return null;
}

function argValue(args: readonly string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  try {
    if (command === 'leg') {
      const environment = argValue(rest, '--environment') as ProbeEnvironment | undefined;
      const mode = argValue(rest, '--mode') as ProbeMode | undefined;
      const out = argValue(rest, '--out');
      if (!environment || !ENVIRONMENTS.includes(environment) || !mode || !MODES.includes(mode) || !out) {
        throw new ProbeRefusal('usage', 'leg --environment default|recommended --mode single-tenant|multi-tenant --out <file>');
      }
      const leg = await runLeg(environment, mode);
      fs.writeFileSync(out, `${JSON.stringify(leg)}\n`);
      process.exit(0);
    } else if (command === 'observe') {
      const mode = argValue(rest, '--mode') as ProbeMode | undefined;
      const out = argValue(rest, '--out');
      if (!mode || !MODES.includes(mode) || !out) throw new ProbeRefusal('usage', 'observe --mode single-tenant|multi-tenant --out <file>');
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
      throw new ProbeRefusal('usage', 'leg | observe | record --out <file> | verify-reference <file>');
    }
  } catch (error) {
    console.error(`[Defaults Probe] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(error instanceof ProbeRefusal && error.code === 'usage' ? 2 : 1);
  }
}
