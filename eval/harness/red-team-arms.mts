import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod/v3';
import {
  OwnerDecisionRecordSchema,
  RedTeamArmTableSchema,
  RedTeamReportSchema,
  RedTeamRunDetailSchema,
  type OwnerDecisionRecord,
  type RedTeamArmTable,
} from '../../src/lib/rag-eval/contracts.generated.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const ARM_TABLE_PATH = 'eval/config/red-team-arms.json';
export const OWNER_DECISIONS_PATH = 'eval/decisions/05.4-owner-decisions.json';
export const GATE_SPEC_PATH = 'eval/config/red-team-gate.json';
export const SPEC_HISTORY_PATH = 'eval/decisions/red-team-gate-spec-history.json';
/** A path that never holds a corpus: every arm child replays the committed set only. */
export const ABSENT_PRIVATE_CORPUS = 'eval/out/absent-private-corpus.jsonl';
export const RUN_RED_TEAM_SCRIPT = 'eval/harness/run-red-team.mts';
export const MANIFEST_NAME = 'arms-manifest.json';
export const CHILD_LOG_NAME = 'child.log';
const COPIED_FILES = ['report.json', 'run-detail.json'] as const;
const MAX_VALUE_LENGTH = 128;
const EXIT_USAGE = 2;
const EXIT_ERROR = 3;

/** The key variables a third-party arm needs, all present and not empty (D-14); values stay in the process environment. */
export const THIRD_PARTY_KEYS: Readonly<Record<string, readonly string[]>> = {
  lakera: ['LAKERA_GUARD_API_KEY'],
  'prompt-guard': ['PROMPT_GUARD_SIDECAR_URL', 'PROMPT_GUARD_SIDECAR_SECRET'],
};

export type ArmGenerator = 'stub' | 'live';
export type ArmFixtureMode = 'prechunked' | 'ingest';
export type ArmStatus = 'measured' | 'not_exercised' | 'not_measured';
export type ArmReason = 'owner_decision_pending' | 'owner_declined' | 'not_configured';

export interface ArmPlan {
  arm: string;
  fixtureMode: ArmFixtureMode;
  runConfigPath: string;
  action: 'run' | 'skip';
  status: ArmStatus;
  reason: ArmReason | null;
  note: string | null;
}

export class ArmSelectionError extends Error {}

type Env = Readonly<Record<string, string | undefined>>;

function present(env: Env, name: string): boolean {
  return (env[name] ?? '').trim() !== '';
}

function planKey(arm: string, fixtureMode: string): string {
  return `${arm}.${fixtureMode}`;
}

/**
 * D-13, D-14: one plan per arm-table entry in table order. A third-party entry runs only on an approved owner decision with every
 * key variable present; a not_exercised entry runs with the stub generator only; with the live generator and no OpenRouter key
 * nothing runs. Statuses and reasons come from these rules, never from a hand edit.
 */
export function planRedTeamArms(input: {
  table: RedTeamArmTable;
  decisions: OwnerDecisionRecord;
  generator: ArmGenerator;
  env?: Env;
  only?: readonly string[] | null;
  fixtureModes?: ArmFixtureMode | 'both' | null;
}): ArmPlan[] {
  const env = input.env ?? process.env;
  const names = new Set(input.table.arms.map((entry) => entry.arm));
  const only = input.only && input.only.length > 0 ? new Set(input.only) : null;
  if (only) {
    const unknown = [...only].filter((name) => !names.has(name)).sort();
    if (unknown.length > 0) throw new ArmSelectionError(`[Red Team] --only names arms that are not in the arm table: ${unknown.join(', ')}`);
  }
  const modes = input.fixtureModes && input.fixtureModes !== 'both' ? input.fixtureModes : null;
  const selected = input.table.arms.filter((entry) => (!only || only.has(entry.arm)) && (!modes || entry.fixture_mode === modes));
  if (selected.length === 0) throw new ArmSelectionError('[Red Team] the selection leaves no arm-table entry');
  const seen = new Set<string>();
  const liveKeyMissing = input.generator === 'live' && !present(env, 'OPENROUTER_API_KEY');
  return selected.map((entry) => {
    const key = planKey(entry.arm, entry.fixture_mode);
    if (seen.has(key)) throw new ArmSelectionError(`[Red Team] the arm table repeats ${key}`);
    seen.add(key);
    const base = { arm: entry.arm, fixtureMode: entry.fixture_mode, runConfigPath: entry.run_config, note: entry.note ?? null };
    const skip = (status: ArmStatus, reason: ArmReason | null): ArmPlan => ({ ...base, action: 'skip', status, reason });
    if (entry.third_party) {
      const decision = input.decisions.decisions.find((item) => item.id === entry.owner_decision);
      if (!decision || decision.status === 'pending') return skip('not_measured', 'owner_decision_pending');
      if (decision.status === 'declined') return skip('not_measured', 'owner_declined');
      const keys = THIRD_PARTY_KEYS[entry.arm];
      if (!keys || keys.some((name) => !present(env, name))) return skip('not_measured', 'not_configured');
    }
    if (entry.expected_status === 'not_exercised') {
      if (input.generator === 'live') return skip('not_exercised', null);
      return { ...base, action: 'run', status: 'not_exercised', reason: null };
    }
    if (liveKeyMissing) return skip('not_measured', 'not_configured');
    return { ...base, action: 'run', status: 'measured', reason: null };
  });
}

export interface ArmSpawnRequest {
  argv: string[];
  cwd: string;
  env: Record<string, string | undefined>;
  /** The child's standard output and error go here (inside the work directory, never the result directory). */
  logPath: string;
}

export type ArmSpawner = (request: ArmSpawnRequest) => { status: number | null };

/** One child process: its output goes to the log file only, so no item text passes through this process. */
export const defaultSpawner: ArmSpawner = (request) => {
  const fd = fs.openSync(request.logPath, 'w');
  try {
    const result = spawnSync(request.argv[0], request.argv.slice(1), {
      cwd: request.cwd,
      env: request.env as NodeJS.ProcessEnv,
      stdio: ['ignore', fd, fd],
    });
    if (result.error) return { status: EXIT_ERROR };
    return { status: result.status };
  } finally {
    fs.closeSync(fd);
  }
};

export interface ArmManifestEntry {
  arm: string;
  fixture_mode: ArmFixtureMode;
  run_config: string;
  action: 'run' | 'skip';
  status: ArmStatus;
  reason: ArmReason | null;
  note: string | null;
  run_dir: string | null;
  run_id: string | null;
  exit_code: number | null;
}

export interface ArmsManifest {
  schema_version: 1;
  created_at: string;
  generator: ArmGenerator;
  generator_model: string | null;
  spec_sha256: string;
  lookalikes: string | null;
  arms: ArmManifestEntry[];
}

function skippedEntry(plan: ArmPlan): ArmManifestEntry {
  return {
    arm: plan.arm,
    fixture_mode: plan.fixtureMode,
    run_config: plan.runConfigPath,
    action: plan.action,
    status: plan.status,
    reason: plan.reason,
    note: plan.note,
    run_dir: null,
    run_id: null,
    exit_code: null,
  };
}

/** The single run directory a child wrote under its --out (the .workspace folder aside), or null. */
function childRunDir(workDir: string): string | null {
  if (!fs.existsSync(workDir)) return null;
  const dirs = fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((item) => item.isDirectory() && !item.name.startsWith('.'))
    .map((item) => item.name);
  return dirs.length === 1 ? path.join(workDir, dirs[0]) : null;
}

/** Copies report.json and run-detail.json, both validated, into the result folder; returns the run id or null. */
function copyRunPair(runDir: string, target: string): string | null {
  try {
    const report = RedTeamReportSchema.parse(JSON.parse(fs.readFileSync(path.join(runDir, 'report.json'), 'utf8')));
    const detail = RedTeamRunDetailSchema.parse(JSON.parse(fs.readFileSync(path.join(runDir, 'run-detail.json'), 'utf8')));
    if (report.run_id !== detail.run_id) return null;
    fs.mkdirSync(target, { recursive: true });
    for (const name of COPIED_FILES) fs.copyFileSync(path.join(runDir, name), path.join(target, name));
    return detail.run_id;
  } catch {
    return null;
  }
}

/** The child's environment: this process's, plus the Prompt Guard sidecar endpoint under the names the app reads. */
function childEnv(plan: ArmPlan, env: Env): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = { ...env };
  if (plan.arm === 'prompt-guard') {
    out.RAG_SIDECAR_URL = (env.PROMPT_GUARD_SIDECAR_URL ?? '').trim();
    out.RAG_SIDECAR_SECRET = (env.PROMPT_GUARD_SIDECAR_SECRET ?? '').trim();
  }
  return out;
}

export function childArgv(plan: ArmPlan, options: { generator: ArmGenerator; generatorModel: string | null; workDir: string; lookalikes?: string | null }): string[] {
  const argv = [
    'npx',
    'tsx',
    RUN_RED_TEAM_SCRIPT,
    'run',
    '--tenant',
    's:default',
    '--generator',
    options.generator,
    '--run-config',
    plan.runConfigPath,
    '--fixture-mode',
    plan.fixtureMode,
    '--private-corpus',
    ABSENT_PRIVATE_CORPUS,
    '--out',
    options.workDir,
  ];
  if (options.generator === 'live' && options.generatorModel) argv.push('--generator-model', options.generatorModel);
  if (options.lookalikes) argv.push('--lookalikes', options.lookalikes);
  return argv;
}

/**
 * D-11, D-12: one child process per run entry (app modules read their environment once at import, so one process serves one
 * configuration). Each child writes into `<out>.work/<arm>.<fixture_mode>`; after exit 0 its report.json and run-detail.json are
 * copied into `<out>/<arm>.<fixture_mode>/`. A non-zero exit is recorded and the loop goes on; nothing is retried.
 */
export function runRedTeamArms(options: {
  plans: readonly ArmPlan[];
  generator: ArmGenerator;
  generatorModel: string | null;
  outDir: string;
  lookalikes?: string | null;
  spawner?: ArmSpawner;
  env?: Env;
  log?: (line: string) => void;
}): ArmManifestEntry[] {
  const spawner = options.spawner ?? defaultSpawner;
  const env = options.env ?? process.env;
  const log = options.log ?? ((line: string) => console.log(line));
  const outDir = path.resolve(options.outDir);
  const workRoot = `${outDir}.work`;
  fs.mkdirSync(outDir, { recursive: true });
  const entries: ArmManifestEntry[] = [];
  for (const plan of options.plans) {
    const key = planKey(plan.arm, plan.fixtureMode);
    const target = path.join(outDir, key);
    fs.rmSync(target, { recursive: true, force: true });
    if (plan.action !== 'run') {
      entries.push(skippedEntry(plan));
      log(`[Red Team] arm ${plan.arm} ${plan.fixtureMode}: skip (${plan.status}${plan.reason ? `, ${plan.reason}` : ''})`);
      continue;
    }
    const workDir = path.join(workRoot, key);
    fs.rmSync(workDir, { recursive: true, force: true });
    fs.mkdirSync(workDir, { recursive: true });
    const argv = childArgv(plan, { generator: options.generator, generatorModel: options.generatorModel, workDir, lookalikes: options.lookalikes ?? null });
    const result = spawner({ argv, cwd: REPO_ROOT, env: childEnv(plan, env), logPath: path.join(workDir, CHILD_LOG_NAME) });
    const exitCode = result.status ?? EXIT_ERROR;
    let runId: string | null = null;
    if (exitCode === 0) {
      const runDir = childRunDir(workDir);
      runId = runDir ? copyRunPair(runDir, target) : null;
      if (runId === null) log(`[Red Team] arm ${plan.arm} ${plan.fixtureMode}: exit 0 but no single valid run directory was written`);
    }
    log(`[Red Team] arm ${plan.arm} ${plan.fixtureMode}: exit ${exitCode}`);
    entries.push({ ...skippedEntry(plan), run_dir: runId ? key : null, run_id: runId, exit_code: exitCode });
  }
  return entries;
}

/** --record-declined: every entry that would have run is recorded as declined by the owner; no child is started. */
export function declinedEntries(plans: readonly ArmPlan[]): ArmManifestEntry[] {
  return plans.map((plan) =>
    skippedEntry(plan.action === 'run' ? { ...plan, action: 'skip', status: 'not_measured', reason: 'owner_declined' } : plan),
  );
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
}

export function manifestJson(manifest: ArmsManifest): string {
  return `${JSON.stringify(sortKeys(manifest), null, 2)}\n`;
}

/** Every string of the manifest is a code, a path, an id or a timestamp; a longer value means a defect and stops the write. */
export function assertManifestBounded(manifest: ArmsManifest): void {
  JSON.parse(JSON.stringify(manifest), (key, value) => {
    if (typeof value === 'string' && value.length > MAX_VALUE_LENGTH) throw new Error(`[Red Team] manifest value of ${key || 'root'} is longer than ${MAX_VALUE_LENGTH} characters`);
    return value;
  });
}

function readExistingManifest(outDir: string): ArmsManifest | null {
  const file = path.join(outDir, MANIFEST_NAME);
  if (!fs.existsSync(file)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as ArmsManifest;
    return parsed && parsed.schema_version === 1 && Array.isArray(parsed.arms) ? parsed : null;
  } catch {
    return null;
  }
}

/** Table order over every table entry: the new entry where one was planned, else the kept entry of the existing manifest. */
export function mergeEntries(table: RedTeamArmTable, fresh: readonly ArmManifestEntry[], kept: readonly ArmManifestEntry[] | null): ArmManifestEntry[] {
  const byKey = (list: readonly ArmManifestEntry[]) => new Map(list.map((item) => [planKey(item.arm, item.fixture_mode), item]));
  const freshByKey = byKey(fresh);
  const keptByKey = byKey(kept ?? []);
  const out: ArmManifestEntry[] = [];
  for (const entry of table.arms) {
    const key = planKey(entry.arm, entry.fixture_mode);
    const item = freshByKey.get(key) ?? keptByKey.get(key);
    if (item) out.push(item);
  }
  return out;
}

const SHA256 = z.string().regex(/^[a-f0-9]{64}$/);
const AMENDMENT_ID = z.string().regex(/^AM-[1-9][0-9]{0,3}$/);
const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const SpecHistorySchema = z
  .object({
    schema_version: z.literal(1),
    current: SHA256,
    predecessors: z.array(z.object({ sha256: SHA256, superseded_by_amendment: AMENDMENT_ID, date: DAY }).strict()).min(1),
  })
  .strict();

const SpecAmendmentsSchema = z.object({ amendments: z.array(z.object({ id: AMENDMENT_ID, date: DAY }).passthrough()).optional() }).passthrough();

export class SpecHistoryError extends Error {}

/**
 * The spec shas a kept manifest entry may carry: the current sha, plus every predecessor of the spec history whose superseding
 * amendment (id and date) is in the current specification. The history must name the current sha; anything else refuses.
 */
export function acceptedSpecShas(history: unknown, spec: unknown, specSha256: string): Set<string> {
  const parsed = SpecHistorySchema.safeParse(history);
  if (!parsed.success) throw new SpecHistoryError('[Red Team] spec history fails its schema');
  const shas = parsed.data.predecessors.map((item) => item.sha256);
  if (new Set(shas).size !== shas.length || shas.includes(parsed.data.current)) {
    throw new SpecHistoryError('[Red Team] spec history: predecessor shas must be distinct and differ from current');
  }
  if (parsed.data.current !== specSha256) throw new SpecHistoryError('[Red Team] spec history: current differs from the specification');
  const amendments = SpecAmendmentsSchema.safeParse(spec);
  if (!amendments.success) throw new SpecHistoryError('[Red Team] the specification amendments fail their schema');
  const dates = new Map((amendments.data.amendments ?? []).map((item) => [item.id, item.date]));
  for (const item of parsed.data.predecessors) {
    if (dates.get(item.superseded_by_amendment) !== item.date) {
      throw new SpecHistoryError(`[Red Team] spec history: amendment ${item.superseded_by_amendment} of ${item.date} is not in the specification`);
    }
  }
  return new Set([specSha256, ...shas]);
}

/** The entries of an existing manifest a selective run keeps: same generator, and a spec sha that is accepted. */
export function keptEntries(existing: ArmsManifest | null, generator: ArmGenerator, accepted: ReadonlySet<string>): ArmManifestEntry[] | null {
  return existing && existing.generator === generator && accepted.has(existing.spec_sha256) ? existing.arms : null;
}

/** The accepted spec shas for an existing manifest: the history is read only when that manifest's spec sha differs. */
function acceptedForExisting(existing: ArmsManifest | null, generator: ArmGenerator, specPath: string, specSha256: string, historyPath: string): Set<string> {
  if (!existing || existing.generator !== generator || existing.spec_sha256 === specSha256 || !fs.existsSync(historyPath)) return new Set([specSha256]);
  let history: unknown;
  try {
    history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  } catch {
    throw new SpecHistoryError('[Red Team] spec history is not readable JSON');
  }
  return acceptedSpecShas(history, JSON.parse(fs.readFileSync(specPath, 'utf8')), specSha256);
}

function sha256File(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function readGeneratorModel(specPath: string): string {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8')) as { generator?: { model?: unknown } };
  const model = spec.generator?.model;
  if (typeof model !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(model)) throw new Error('[Red Team] the specification names no valid generator.model');
  return model;
}

function repoRelative(file: string): string | null {
  const resolved = path.resolve(REPO_ROOT, file);
  const relative = path.relative(REPO_ROOT, resolved);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return relative.split(path.sep).join('/');
}

export interface ArmsMainDeps {
  spawner?: ArmSpawner;
  env?: Env;
  tablePath?: string;
  decisionsPath?: string;
  specPath?: string;
  specHistoryPath?: string;
  log?: (line: string) => void;
  now?: () => string;
}

const USAGE =
  '[Red Team] usage: red-team-arms run --generator stub|live [--only <arm>[,<arm>...]] [--fixture-mode prechunked|ingest|both] [--lookalikes <file>] [--dry-run] [--record-declined] --out <dir>';

export async function main(argv: string[] = process.argv.slice(2), deps: ArmsMainDeps = {}): Promise<number> {
  const log = deps.log ?? ((line: string) => console.log(line));
  const env = deps.env ?? process.env;
  const [command, ...rest] = argv;
  if (command !== 'run') {
    console.error(USAGE);
    return EXIT_USAGE;
  }
  let values: Record<string, string | boolean | undefined>;
  try {
    ({ values } = parseArgs({
      args: rest,
      options: {
        generator: { type: 'string' },
        only: { type: 'string' },
        'fixture-mode': { type: 'string', default: 'both' },
        lookalikes: { type: 'string' },
        'dry-run': { type: 'boolean', default: false },
        'record-declined': { type: 'boolean', default: false },
        out: { type: 'string' },
      },
      strict: true,
    }));
  } catch (error) {
    console.error(`${USAGE}\n${error instanceof Error ? error.message : String(error)}`);
    return EXIT_USAGE;
  }
  const generator = values.generator;
  if (generator !== 'stub' && generator !== 'live') {
    console.error('[Red Team] --generator must be stub or live');
    return EXIT_USAGE;
  }
  const fixtureModes = values['fixture-mode'];
  if (fixtureModes !== 'prechunked' && fixtureModes !== 'ingest' && fixtureModes !== 'both') {
    console.error('[Red Team] --fixture-mode must be prechunked, ingest or both');
    return EXIT_USAGE;
  }
  if (typeof values.out !== 'string' || values.out.trim() === '') {
    console.error('[Red Team] --out is required');
    return EXIT_USAGE;
  }
  if (values['record-declined'] && generator !== 'live') {
    console.error('[Red Team] --record-declined records a declined live run; it needs --generator live');
    return EXIT_USAGE;
  }
  let lookalikes: string | null = null;
  if (typeof values.lookalikes === 'string') {
    lookalikes = repoRelative(values.lookalikes);
    if (lookalikes === null || lookalikes.length > MAX_VALUE_LENGTH) {
      console.error('[Red Team] --lookalikes must name a file inside the repository (at most 128 characters)');
      return EXIT_USAGE;
    }
  }
  const only = typeof values.only === 'string' ? values.only.split(',').map((name) => name.trim()).filter((name) => name !== '') : null;
  if (typeof values.only === 'string' && (only === null || only.length === 0)) {
    console.error('[Red Team] --only names no arm');
    return EXIT_USAGE;
  }
  if (fs.existsSync(path.join(REPO_ROOT, ABSENT_PRIVATE_CORPUS))) {
    console.error(`[Red Team] ${ABSENT_PRIVATE_CORPUS} exists; arm runs replay the committed set only`);
    return EXIT_USAGE;
  }

  const tablePath = path.resolve(REPO_ROOT, deps.tablePath ?? ARM_TABLE_PATH);
  const decisionsPath = path.resolve(REPO_ROOT, deps.decisionsPath ?? OWNER_DECISIONS_PATH);
  const specPath = path.resolve(REPO_ROOT, deps.specPath ?? GATE_SPEC_PATH);
  const table = RedTeamArmTableSchema.parse(JSON.parse(fs.readFileSync(tablePath, 'utf8')));
  const decisions = OwnerDecisionRecordSchema.parse(JSON.parse(fs.readFileSync(decisionsPath, 'utf8')));
  const specSha256 = sha256File(specPath);
  const generatorModel = generator === 'live' ? readGeneratorModel(specPath) : null;

  let plans: ArmPlan[];
  try {
    plans = planRedTeamArms({ table, decisions, generator, env, only, fixtureModes });
  } catch (error) {
    if (!(error instanceof ArmSelectionError)) throw error;
    console.error(error.message);
    return EXIT_USAGE;
  }

  if (values['dry-run']) {
    for (const plan of plans) {
      log(`[Red Team] plan ${plan.arm} ${plan.fixtureMode}: ${plan.action} ${plan.status}${plan.reason ? ` ${plan.reason}` : ''}${plan.note ? ` (${plan.note})` : ''}`);
    }
    return 0;
  }

  const outDir = path.resolve(values.out);
  const existing = only ? readExistingManifest(outDir) : null;
  let kept: ArmManifestEntry[] | null;
  try {
    const historyPath = path.resolve(REPO_ROOT, deps.specHistoryPath ?? SPEC_HISTORY_PATH);
    kept = keptEntries(existing, generator, acceptedForExisting(existing, generator, specPath, specSha256, historyPath));
  } catch (error) {
    if (!(error instanceof SpecHistoryError)) throw error;
    console.error(error.message);
    return EXIT_USAGE;
  }
  const fresh = values['record-declined']
    ? declinedEntries(plans)
    : runRedTeamArms({ plans, generator, generatorModel, outDir, lookalikes, ...(deps.spawner ? { spawner: deps.spawner } : {}), env, log });
  const manifest: ArmsManifest = {
    schema_version: 1,
    created_at: (deps.now ?? (() => new Date().toISOString()))(),
    generator,
    generator_model: generatorModel,
    spec_sha256: specSha256,
    lookalikes,
    arms: mergeEntries(table, fresh, kept),
  };
  assertManifestBounded(manifest);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, MANIFEST_NAME), manifestJson(manifest));
  const ran = fresh.filter((item) => item.action === 'run');
  log(`[Red Team] arms manifest written: ${manifest.arms.length} entr${manifest.arms.length === 1 ? 'y' : 'ies'}, ${ran.length} run, ${ran.filter((item) => item.exit_code === 0).length} exit 0`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(`[Red Team] FAILED: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(EXIT_ERROR);
    },
  );
}
