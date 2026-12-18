import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { isTenantKey } from '../ingest/writer';
import {
  DEFAULT_COMPACT_MAX_ROWS,
  DEFAULT_PAGE_SIZE,
  LexstatsRpcError,
  MAX_PAGE_SIZE,
  abortStatsRun,
  checkTenantStats,
  compactTenantStats,
  disableClusterStats,
  disableTenantStats,
  enableClusterStats,
  enableTenantStats,
  finishStatsCheck,
  finishStatsRebuild,
  lexicalIndexAdvice,
  listStatsTenants,
  pageStatsRun,
  rebuildTenantStats,
  startStatsRun,
  statusStatsRun,
  statusTenantStats,
  type LexicalIndexAdvice,
  type LexstatsDb,
  type StatsRun,
  type StatsRunKind,
  type TenantStatsCheck,
  type TenantStatsStatus,
} from './stats-admin';

export const LEXSTATS_COMMANDS = ['enable', 'rebuild', 'compact', 'check', 'status', 'disable', 'abort', 'index'] as const;
export type LexstatsCommand = (typeof LEXSTATS_COMMANDS)[number];

/** `site`: the whole database (the `index` sub-command, 1062); it names no tenant. */
export type LexstatsTarget = { kind: 'tenant'; tenantKey: string } | { kind: 'all' } | { kind: 'site' };

export type ParsedLexstatsArgs =
  | {
      ok: true;
      command: LexstatsCommand;
      target: LexstatsTarget;
      repair: boolean;
      maxRows: number;
      json: boolean;
      cluster: boolean;
      /** 1057: build or check in pages (enable, rebuild, check). Off: today's one-shot calls. */
      paged: boolean;
      pageSize: number;
      resume: boolean;
      restart: boolean;
      /** Page calls before the run is left open (exit 3); null: no limit. */
      maxPages: number | null;
    }
  | { ok: false; error: string };

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

export interface LexstatsDeps {
  db: LexstatsDb;
  /** The effective RAG_LEXICAL_SCORING mode; under `bm25` a tenant that is not ready fails `check`. */
  scoringMode: 'ts_rank_cd' | 'bm25';
  /** The effective RAG_LEXICAL_DF_MODE (D-45); under `cluster`, `enable` without --cluster prints a hint and enables nothing more. */
  dfMode?: 'raw' | 'cluster';
  /** --paged: the wait between settle polls (default a setTimeout promise). */
  sleep?: (ms: number) => Promise<void>;
  /** --paged: registers an interrupt handler (SIGINT in main) and returns its removal; none: no interrupt handling. */
  onInterrupt?: (handler: () => void) => () => void;
}

/** Sub-commands that take --cluster (D-49): the cluster-aware corpus chunks_cluster of 0905. */
const CLUSTER_COMMANDS: readonly LexstatsCommand[] = ['enable', 'rebuild', 'check', 'disable'];
/** Sub-commands that take --paged (1057). */
const PAGED_COMMANDS: readonly LexstatsCommand[] = ['enable', 'rebuild', 'check'];
const VALUE_OPTIONS = ['--tenant', '--max-rows', '--page-size', '--max-pages'];
const FLAG_OPTIONS = ['--all', '--repair', '--json', '--cluster', '--paged', '--resume', '--restart'];

const SETTLE_POLL_MS = 2000;
const SETTLE_LIMIT_MS = 120000;
const FINISH_RETRY_LIMIT = 20;
const PAGE_RETRY_LIMIT = 3;

const MAX_ROWS_LIMIT = 50000;
const COMPACT_LOOP_LIMIT = 100000;
const PREFIX = '[Lexical Stats]';

export const USAGE =
  'usage: npm run rag:lexstats -- <enable|rebuild|compact|check|status|disable|abort> [--tenant <key> | --all] [--cluster] [--repair] [--max-rows <n>] [--json]\n' +
  '       npm run rag:lexstats -- index [--json]: read-only, whether the narrow lexical index 1045 is advised on this database (1062)\n' +
  '  --cluster (enable, rebuild, check, disable): the cluster-aware statistics of RAG_LEXICAL_DF_MODE=cluster; disable --cluster removes only those\n' +
  `  --paged (enable, rebuild, check): build or check in pages; [--page-size <1-${MAX_PAGE_SIZE}>] (default ${DEFAULT_PAGE_SIZE}) [--resume | --restart] [--max-pages <n>]\n` +
  '  abort --tenant <key>: removes the tenant\'s open paged run; the live statistics are unchanged. Exit 3: a paged run was left open, run the same command again';

/** `<command> (--tenant <key> | --all) [--repair] [--max-rows n] [--json]`; --repair only with check, --max-rows only with compact. */
export function parseLexstatsArgs(argv: string[]): ParsedLexstatsArgs {
  const [command, ...rest] = argv;
  if (command === undefined) return { ok: false, error: 'missing sub-command' };
  if (!(LEXSTATS_COMMANDS as readonly string[]).includes(command)) return { ok: false, error: `unknown sub-command: ${command.slice(0, 32)}` };

  if (command === 'index') return parseIndexArgs(rest);

  const seen = new Set<string>();
  let tenantKey: string | null = null;
  let rawMaxRows: string | null = null;
  let rawPageSize: string | null = null;
  let rawMaxPages: string | null = null;
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i] as string;
    if (!VALUE_OPTIONS.includes(arg) && !FLAG_OPTIONS.includes(arg)) {
      return { ok: false, error: `unknown option: ${arg.slice(0, 32)}` };
    }
    if (seen.has(arg)) return { ok: false, error: `${arg} was given twice` };
    seen.add(arg);
    if (VALUE_OPTIONS.includes(arg)) {
      const value = rest[(i += 1)];
      if (value === undefined || value.startsWith('--')) return { ok: false, error: `${arg} needs a value` };
      if (arg === '--tenant') tenantKey = value;
      else if (arg === '--max-rows') rawMaxRows = value;
      else if (arg === '--page-size') rawPageSize = value;
      else rawMaxPages = value;
    }
  }

  const all = seen.has('--all');
  if (tenantKey !== null && all) return { ok: false, error: '--tenant and --all cannot be combined' };
  if (tenantKey === null && !all) return { ok: false, error: 'give --tenant <key> or --all' };
  if (tenantKey !== null && !isTenantKey(tenantKey)) return { ok: false, error: '--tenant needs a tenant key: s:default, u:<uuid> or o:<uuid>' };
  if (command === 'disable' && all) return { ok: false, error: 'disable --all is refused: disable one tenant at a time' };
  if (command === 'abort' && all) return { ok: false, error: 'abort --all is refused: abort one tenant at a time' };

  const paged = seen.has('--paged');
  if (paged && !PAGED_COMMANDS.includes(command as LexstatsCommand)) return { ok: false, error: '--paged goes with enable, rebuild or check' };
  const resume = seen.has('--resume');
  const restart = seen.has('--restart');
  if ((resume || restart) && !paged) return { ok: false, error: '--resume and --restart need --paged' };
  if (resume && restart) return { ok: false, error: '--resume and --restart cannot be combined' };
  let pageSize = DEFAULT_PAGE_SIZE;
  if (rawPageSize !== null) {
    if (!paged) return { ok: false, error: '--page-size needs --paged' };
    const parsedSize = /^\d+$/.test(rawPageSize) ? Number(rawPageSize) : NaN;
    if (!Number.isInteger(parsedSize) || parsedSize < 1 || parsedSize > MAX_PAGE_SIZE) return { ok: false, error: `--page-size needs an integer from 1 to ${MAX_PAGE_SIZE}` };
    pageSize = parsedSize;
  }
  let maxPages: number | null = null;
  if (rawMaxPages !== null) {
    if (!paged) return { ok: false, error: '--max-pages needs --paged' };
    const parsedPages = /^\d+$/.test(rawMaxPages) ? Number(rawMaxPages) : NaN;
    if (!Number.isSafeInteger(parsedPages) || parsedPages < 1) return { ok: false, error: '--max-pages needs an integer of at least 1' };
    maxPages = parsedPages;
  }

  const cluster = seen.has('--cluster');
  if (cluster && !CLUSTER_COMMANDS.includes(command as LexstatsCommand)) return { ok: false, error: '--cluster goes with enable, rebuild, check or disable' };

  const repair = seen.has('--repair');
  if (repair && command !== 'check') return { ok: false, error: '--repair only goes with check' };

  let maxRows = DEFAULT_COMPACT_MAX_ROWS;
  if (rawMaxRows !== null) {
    if (command !== 'compact') return { ok: false, error: '--max-rows only goes with compact' };
    const parsed = /^\d+$/.test(rawMaxRows) ? Number(rawMaxRows) : NaN;
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_ROWS_LIMIT) return { ok: false, error: `--max-rows needs an integer from 1 to ${MAX_ROWS_LIMIT}` };
    maxRows = parsed;
  }

  return {
    ok: true,
    command: command as LexstatsCommand,
    target: tenantKey !== null ? { kind: 'tenant', tenantKey } : { kind: 'all' },
    repair,
    maxRows,
    json: seen.has('--json'),
    cluster,
    paged,
    pageSize,
    resume,
    restart,
    maxPages,
  };
}

/** `index [--json]`: no tenant, no other option (1062). */
function parseIndexArgs(rest: string[]): ParsedLexstatsArgs {
  let json = false;
  for (const arg of rest) {
    if (arg !== '--json') return { ok: false, error: `index takes only --json (got ${arg.slice(0, 32)})` };
    if (json) return { ok: false, error: '--json was given twice' };
    json = true;
  }
  return {
    ok: true,
    command: 'index',
    target: { kind: 'site' },
    repair: false,
    maxRows: DEFAULT_COMPACT_MAX_ROWS,
    json,
    cluster: false,
    paged: false,
    pageSize: DEFAULT_PAGE_SIZE,
    resume: false,
    restart: false,
    maxPages: null,
  };
}

/** Display id of a tenant key: sha256, first 12 hex characters (D-34). */
export function tenantHash(tenantKey: string): string {
  return createHash('sha256').update(tenantKey).digest('hex').slice(0, 12);
}

interface TenantReport {
  status: TenantStatsStatus;
  check?: TenantStatsCheck;
  extra?: Record<string, number | boolean | string>;
  run?: StatsRun | null;
}

function report(io: CliIo, json: boolean, command: LexstatsCommand, tenantKey: string, showKey: boolean, r: TenantReport): void {
  const state = r.status.state ?? 'not_enabled';
  const fields: Record<string, unknown> = {
    tenant: tenantHash(tenantKey),
    ...(showKey ? { tenant_key: tenantKey } : {}),
    command,
    state,
    chunks: r.status.chunkCount,
    lexemes: r.status.lexemeCount,
    pending: r.status.pending,
  };
  if (r.check) {
    fields.df_mismatch = r.check.dfMismatchWithPending;
    fields.chunk_count_diff = r.check.chunkCountDiffWithPending;
    fields.total_len_diff = r.check.totalLenDiffWithPending;
    fields.clean = r.check.clean;
  }
  // Cluster fields whenever the tenant keeps cluster statistics (counts and states only, D-34).
  const clusterStatus = r.status.cluster ?? null;
  if (clusterStatus || r.check?.cluster) {
    fields.cluster_status = r.check?.cluster?.status ?? clusterStatus?.status;
    fields.cluster_dirty = r.check?.cluster?.dirty ?? clusterStatus?.dirty;
    if (clusterStatus) fields.cluster_oldest_dirty_age_s = clusterStatus.oldestDirtyAgeS;
  }
  if (r.check?.cluster) {
    fields.cluster_df_diff = r.check.cluster.dfDiff;
    fields.cluster_chunk_count_diff = r.check.cluster.chunkCountDiff;
    fields.cluster_total_len_diff = r.check.cluster.totalLenDiff;
    fields.cluster_ledger_diff = r.check.cluster.ledgerDiff;
  }
  Object.assign(fields, r.extra ?? {});
  if (r.run) {
    fields.run = `${r.run.kind}:${r.run.phase}`;
    fields.pages = r.run.pages;
    fields.scanned = r.run.chunksScanned;
  }
  if (json) {
    io.out(JSON.stringify(fields));
    return;
  }
  const tail = Object.entries(fields)
    .filter(([k]) => !['tenant', 'tenant_key', 'command', 'state', 'chunks', 'lexemes', 'pending'].includes(k))
    .map(([k, v]) => `${k}=${v === null ? '-' : String(v)}`);
  io.out(
    [`${fields.tenant} ${state} chunks=${fields.chunks} lexemes=${fields.lexemes} pending=${fields.pending}`, ...tail, ...(showKey ? [`tenant=${tenantKey}`] : [])].join(
      ' ',
    ),
  );
}

async function compactAll(db: LexstatsDb, tenantKey: string, maxRows: number): Promise<number> {
  let folded = 0;
  for (let i = 0; i < COMPACT_LOOP_LIMIT; i += 1) {
    const n = await compactTenantStats(db, tenantKey, maxRows);
    if (n === 0) return folded;
    folded += n;
  }
  throw new LexstatsRpcError('rag_lexstats_compact', 'no_converge');
}

type Parsed = Extract<ParsedLexstatsArgs, { ok: true }>;

/** One tenant's paged state across the runs of one command (a rebuild sequence then a check). */
interface PagedCtx {
  parsed: Parsed;
  tenantKey: string;
  deps: LexstatsDeps;
  pageCalls: number;
  firstStart: boolean;
  lastRun: StatsRun | null;
  /** The last finished run of each kind in this command (the report shows the rebuild for enable and rebuild, the check for check). */
  doneRuns: Partial<Record<StatsRunKind, StatsRun>>;
  interrupted: () => boolean;
}

interface PagedOutcome {
  status: 'done' | 'open' | 'failed' | 'interrupted';
  reason?: string;
  check?: TenantStatsCheck;
}

/** Unwinds a tenant's flow when a paged run did not finish (left open, interrupted or failed with a reason). */
class PagedStop extends Error {
  readonly outcome: PagedOutcome;

  constructor(outcome: PagedOutcome) {
    super(`[Lexical Stats] paged run ${outcome.status}`);
    this.name = 'PagedStop';
    this.outcome = outcome;
  }
}

const NOT_ENABLED_CHECK: TenantStatsCheck = {
  state: null,
  pending: 0,
  dfMismatch: null,
  dfMismatchWithPending: null,
  chunkCountDiff: null,
  chunkCountDiffWithPending: null,
  totalLenDiff: null,
  totalLenDiffWithPending: null,
  clean: null,
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A page call; a statement timeout (57014) or a failed transport is retried with the same arguments (a committed page moved the cursor). */
async function pageWithRetry(ctx: PagedCtx, runId: string) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const page = await pageStatsRun(ctx.deps.db, ctx.tenantKey, runId);
      ctx.pageCalls += 1;
      return page;
    } catch (error) {
      const retryable = !(error instanceof LexstatsRpcError) || error.code === '57014' || error.code === 'unknown';
      if (!retryable || attempt >= PAGE_RETRY_LIMIT) throw error;
    }
  }
}

/**
 * D6 (1057): start (resumes an open run of the same kind), page until the scan is final (settle polls at most 120 s), then the final of
 * the kind, repeated on `more` with a draining page call in between (at most 20 times) and after a compaction on `compact_first`.
 */
async function runPaged(kind: StatsRunKind, ctx: PagedCtx): Promise<PagedOutcome> {
  const { db } = ctx.deps;
  const { parsed, tenantKey } = ctx;
  const first = ctx.firstStart;
  ctx.firstStart = false;
  if (parsed.resume && first) {
    const open = await statusStatsRun(db, tenantKey);
    if (!open || open.phase === 'done') return { status: 'failed', reason: 'no_open_run' };
  }
  let run: StatsRun;
  try {
    run = await startStatsRun(db, tenantKey, kind, parsed.pageSize, parsed.restart && first);
  } catch (error) {
    if (error instanceof LexstatsRpcError && error.code === '55000') {
      const open = await statusStatsRun(db, tenantKey);
      if (open && open.phase !== 'done' && open.kind !== kind) {
        ctx.lastRun = open;
        return { status: 'failed', reason: 'run_open' };
      }
    }
    throw error;
  }
  ctx.lastRun = run;

  const sleep = ctx.deps.sleep ?? defaultSleep;
  let waited = 0;
  for (;;) {
    if (ctx.interrupted()) return { status: 'interrupted' };
    if (parsed.maxPages !== null && ctx.pageCalls >= parsed.maxPages) return { status: 'open', reason: 'max_pages' };
    const page = await pageWithRetry(ctx, run.runId);
    if (page.outcome === 'gone' || !page.run) return { status: 'failed', reason: 'run_gone' };
    run = page.run;
    ctx.lastRun = run;
    if (page.outcome === 'final') break;
    if (page.outcome === 'waiting') {
      if (waited >= SETTLE_LIMIT_MS) return { status: 'open', reason: 'settle_timeout' };
      await sleep(SETTLE_POLL_MS);
      waited += SETTLE_POLL_MS;
    } else if (page.outcome !== 'more') {
      throw new LexstatsRpcError('rag_lexstats_run_page', 'bad_answer');
    }
  }

  let mores = 0;
  for (;;) {
    if (ctx.interrupted()) return { status: 'interrupted' };
    const finish = kind === 'rebuild' ? await finishStatsRebuild(db, tenantKey, run.runId) : await finishStatsCheck(db, tenantKey, run.runId);
    if (finish.outcome === 'done') {
      ctx.lastRun = { ...run, phase: 'done', queue: 0 };
      ctx.doneRuns[kind] = ctx.lastRun;
      return { status: 'done', ...('check' in finish && finish.check ? { check: finish.check } : {}) };
    }
    if (finish.outcome === 'gone') return { status: 'failed', reason: 'run_gone' };
    if (finish.outcome === 'compact_first') {
      await compactAll(db, tenantKey, DEFAULT_COMPACT_MAX_ROWS);
      continue;
    }
    if (finish.outcome !== 'more') throw new LexstatsRpcError(kind === 'rebuild' ? 'rag_lexstats_run_finish_rebuild' : 'rag_lexstats_run_finish_check', 'bad_answer');
    mores += 1;
    if (mores > FINISH_RETRY_LIMIT) return { status: 'failed', reason: 'not_converged' };
    const drain = await pageWithRetry(ctx, run.runId);
    if (drain.outcome === 'gone' || !drain.run) return { status: 'failed', reason: 'run_gone' };
    run = drain.run;
    ctx.lastRun = run;
  }
}

/** The rebuild step of a flow: one-shot, or a paged rebuild followed by compaction until nothing is pending (D6). */
async function rebuildStep(ctx: PagedCtx): Promise<void> {
  if (!ctx.parsed.paged) {
    await rebuildTenantStats(ctx.deps.db, ctx.tenantKey);
    return;
  }
  const outcome = await runPaged('rebuild', ctx);
  if (outcome.status !== 'done') throw new PagedStop(outcome);
  await compactAll(ctx.deps.db, ctx.tenantKey, DEFAULT_COMPACT_MAX_ROWS);
}

/** The check step of a flow: one-shot, or a paged check (a tenant without statistics answers like the one-shot check). */
async function checkStep(ctx: PagedCtx): Promise<TenantStatsCheck> {
  if (!ctx.parsed.paged) return checkTenantStats(ctx.deps.db, ctx.tenantKey);
  let outcome: PagedOutcome;
  try {
    outcome = await runPaged('check', ctx);
  } catch (error) {
    if (error instanceof LexstatsRpcError && error.code === '55000' && (await statusTenantStats(ctx.deps.db, ctx.tenantKey)).state === null) {
      return NOT_ENABLED_CHECK;
    }
    throw error;
  }
  if (outcome.status !== 'done' || !outcome.check) throw new PagedStop(outcome);
  return outcome.check;
}

/** The command that continues a run left open: the check part of a rebuild flow continues with check --paged. */
function continueCommand(parsed: Parsed, tenantKey: string, showKey: boolean, run: StatsRun | null): string {
  const command = run?.kind === 'check' && parsed.command !== 'check' ? 'check' : parsed.command;
  return [
    'npm run rag:lexstats --',
    command,
    '--tenant',
    showKey ? tenantKey : '<key>',
    ...(parsed.cluster ? ['--cluster'] : []),
    '--paged',
    ...(parsed.pageSize !== DEFAULT_PAGE_SIZE ? ['--page-size', String(parsed.pageSize)] : []),
  ].join(' ');
}

type TenantResult = boolean | 'open' | 'interrupted';

/** Runs one sub-command for one tenant; false makes the exit code 1, 'open' 3 and 'interrupted' 130. */
async function runTenant(parsed: Parsed, tenantKey: string, io: CliIo, deps: LexstatsDeps, interrupted: () => boolean): Promise<TenantResult> {
  const showKey = parsed.target.kind === 'tenant';
  const ctx: PagedCtx = { parsed, tenantKey, deps, pageCalls: 0, firstStart: true, lastRun: null, doneRuns: {}, interrupted };
  const shownRun = (): StatsRun | null => (parsed.command === 'check' ? ctx.doneRuns.check : ctx.doneRuns.rebuild) ?? ctx.lastRun;
  const emit = (r: TenantReport) => report(io, parsed.json, parsed.command, tenantKey, showKey, parsed.paged && r.run === undefined ? { ...r, run: shownRun() } : r);
  try {
    return await runTenantFlow(parsed, tenantKey, io, deps, emit, ctx);
  } catch (error) {
    if (!(error instanceof PagedStop)) throw error;
    const { status, reason } = error.outcome;
    emit({ status: await statusTenantStats(deps.db, tenantKey) });
    const hash = tenantHash(tenantKey);
    if (status === 'open' || status === 'interrupted') {
      io.err(`${PREFIX} ${hash} run left open (${reason ?? 'interrupted'}); continue with: ${continueCommand(parsed, tenantKey, showKey, ctx.lastRun)}`);
      return status === 'open' ? 'open' : 'interrupted';
    }
    if (reason === 'run_open') {
      io.err(`${PREFIX} ${hash} run_open: a paged ${ctx.lastRun?.kind ?? 'other'} run is open; finish it, pass --restart, or abort --tenant <key>`);
    } else {
      io.err(`${PREFIX} ${hash} paged run failed (${reason ?? 'unknown'})`);
    }
    return false;
  }
}

async function runTenantFlow(
  parsed: Parsed,
  tenantKey: string,
  io: CliIo,
  deps: LexstatsDeps,
  emit: (r: TenantReport) => void,
  ctx: PagedCtx,
): Promise<boolean> {
  const { db } = deps;
  if (parsed.cluster) return runCluster(parsed, tenantKey, io, deps, emit, ctx);

  switch (parsed.command) {
    case 'enable': {
      const before = await enableTenantStats(db, tenantKey);
      if (deps.dfMode === 'cluster') {
        io.err(`${PREFIX} ${tenantHash(tenantKey)} RAG_LEXICAL_DF_MODE=cluster: add --cluster to build the cluster-aware statistics; raw BM25 serves this tenant until then`);
      }
      let rebuilds = 0;
      if (before !== 'ready') {
        await rebuildStep(ctx);
        rebuilds += 1;
      }
      let check = await checkStep(ctx);
      if (check.clean !== true) {
        await rebuildStep(ctx);
        rebuilds += 1;
        check = await checkStep(ctx);
      }
      emit({ status: await statusTenantStats(db, tenantKey), check, extra: { rebuilds } });
      return check.clean === true;
    }
    case 'rebuild': {
      const status = await statusTenantStats(db, tenantKey);
      if (status.state === null) {
        emit({ status });
        io.err(`${PREFIX} ${tenantHash(tenantKey)} not enabled: run enable first`);
        return false;
      }
      await rebuildStep(ctx);
      const check = await checkStep(ctx);
      emit({ status: await statusTenantStats(db, tenantKey), check });
      return check.clean === true;
    }
    case 'compact': {
      const folded = await compactAll(db, tenantKey, parsed.maxRows);
      emit({ status: await statusTenantStats(db, tenantKey), extra: { folded } });
      return true;
    }
    case 'check': {
      let check = await checkStep(ctx);
      let repaired = false;
      if (parsed.repair && check.state !== null && check.clean !== true) {
        await rebuildStep(ctx);
        repaired = true;
        check = await checkStep(ctx);
      }
      emit({ status: await statusTenantStats(db, tenantKey), check, ...(parsed.repair ? { extra: { repaired } } : {}) });
      const drift = check.state !== null && check.clean !== true;
      const notReady = deps.scoringMode === 'bm25' && check.state !== 'ready';
      return !drift && !notReady;
    }
    case 'status': {
      emit({ status: await statusTenantStats(db, tenantKey) });
      return true;
    }
    case 'disable': {
      const removed = await disableTenantStats(db, tenantKey);
      emit({ status: await statusTenantStats(db, tenantKey), extra: { removed } });
      return true;
    }
    case 'abort': {
      const aborted = await abortStatsRun(db, tenantKey);
      emit({ status: await statusTenantStats(db, tenantKey), extra: { aborted } });
      return true;
    }
    case 'index':
      // Site-wide and answered by runIndex before any tenant loop; never reached per tenant.
      return false;
  }
}

function clusterClean(check: TenantStatsCheck): boolean {
  return check.clean === true && check.cluster?.status === 'ready';
}

/**
 * --cluster (D-49). enable: raw enable when missing, rag_lexstats_cluster_enable, rebuild, check, one more rebuild when the check is not
 * clean (D-18). rebuild and check need a cluster-enabled tenant; check fails on any cluster difference (--repair rebuilds once).
 * disable removes only the cluster statistics.
 */
async function runCluster(
  parsed: Parsed,
  tenantKey: string,
  io: CliIo,
  deps: LexstatsDeps,
  emit: (r: TenantReport) => void,
  ctx: PagedCtx,
): Promise<boolean> {
  const { db } = deps;
  const notEnabled = async (): Promise<boolean> => {
    emit({ status: await statusTenantStats(db, tenantKey) });
    io.err(`${PREFIX} ${tenantHash(tenantKey)} cluster statistics not enabled: run enable --cluster first`);
    return false;
  };
  switch (parsed.command) {
    case 'enable': {
      await enableTenantStats(db, tenantKey);
      await enableClusterStats(db, tenantKey);
      await rebuildStep(ctx);
      let rebuilds = 1;
      let check = await checkStep(ctx);
      if (!clusterClean(check)) {
        await rebuildStep(ctx);
        rebuilds += 1;
        check = await checkStep(ctx);
      }
      emit({ status: await statusTenantStats(db, tenantKey), check, extra: { rebuilds } });
      return clusterClean(check);
    }
    case 'rebuild': {
      if (!(await statusTenantStats(db, tenantKey)).cluster) return notEnabled();
      await rebuildStep(ctx);
      const check = await checkStep(ctx);
      emit({ status: await statusTenantStats(db, tenantKey), check });
      return clusterClean(check);
    }
    case 'check': {
      let check = await checkStep(ctx);
      if (!check.cluster) return notEnabled();
      let repaired = false;
      if (parsed.repair && !clusterClean(check)) {
        await rebuildStep(ctx);
        repaired = true;
        check = await checkStep(ctx);
      }
      emit({ status: await statusTenantStats(db, tenantKey), check, ...(parsed.repair ? { extra: { repaired } } : {}) });
      return clusterClean(check);
    }
    case 'disable': {
      const removed = await disableClusterStats(db, tenantKey);
      emit({ status: await statusTenantStats(db, tenantKey), extra: { cluster_removed: removed } });
      return true;
    }
    default:
      return false;
  }
}

/**
 * The command body, for tests: parses the arguments and runs the sub-command per tenant. Exit code 0 when every tenant passed,
 * 1 on drift, a not-ready tenant under bm25 or a failed call (the loop goes on with the next tenant), 2 on bad arguments.
 * Prints tenant-key hashes and counts only; a raw key only when --tenant named it, never a lexeme (D-19, D-34).
 */
export async function runLexstatsCli(argv: string[], io: CliIo, deps: LexstatsDeps): Promise<number> {
  const parsed = parseLexstatsArgs(argv);
  if (!parsed.ok) {
    io.err(`${PREFIX} ${parsed.error}`);
    io.err(USAGE);
    return 2;
  }

  if (parsed.command === 'index') return runIndex(io, deps.db, parsed.json);

  let failed = false;
  let open = false;
  let stopped = false;
  const removeInterrupt = parsed.paged && deps.onInterrupt ? deps.onInterrupt(() => (stopped = true)) : undefined;
  const exitCode = () => (stopped ? 130 : failed ? 1 : open ? 3 : 0);
  const one = async (tenantKey: string) => {
    try {
      const result = await runTenant(parsed, tenantKey, io, deps, () => stopped);
      if (result === false) failed = true;
      else if (result === 'open') open = true;
      else if (result === 'interrupted') stopped = true;
    } catch (error) {
      failed = true;
      if (error instanceof LexstatsRpcError) {
        io.err(`${PREFIX} ${tenantHash(tenantKey)} ${error.rpc} failed (${error.code})`);
        if (error.code === '57014' && (error.rpc === 'rag_lexstats_rebuild' || error.rpc === 'rag_lexstats_check')) {
          io.err(`${PREFIX} ${tenantHash(tenantKey)} the one-shot call ran past its statement timeout: run the same command with --paged`);
        }
      } else io.err(`${PREFIX} ${tenantHash(tenantKey)} failed (${error instanceof Error ? error.name : 'unknown'})`);
    }
  };

  try {
    if (parsed.target.kind === 'tenant') {
      await one(parsed.target.tenantKey);
      return exitCode();
    }
    return await allTenants(parsed, io, deps, one, () => stopped, () => {
      failed = true;
    }, exitCode);
  } finally {
    removeInterrupt?.();
  }
}

const ADVICE_HINT: Record<LexicalIndexAdvice['advice'], string> = {
  build_1045:
    'more than one tenant or chunking profile holds lexical text: build 1045 from psql (CREATE INDEX CONCURRENTLY, quick 261208-lpgin OWNER-APPLY.md), then apply 1045; keep the 0401 index',
  present: '1045 is built and valid; keep the 0401 index',
  not_needed: 'one tenant and one chunking profile (or no lexical text): 1045 narrows nothing here; keep the 0401 index',
  invalid_rebuild: 'an INVALID index of the 1045 name (a failed concurrent build): drop it, then build it again (OWNER-APPLY.md)',
};

/**
 * `index` (1062): one read-only call, counts and index state only (no tenant key, no profile id). Exit 0; 1 on a failed call, with
 * "apply 1062" when the function is missing. Nothing is built: the two statements are printed for the owner to run from psql.
 */
async function runIndex(io: CliIo, db: LexstatsDb, json: boolean): Promise<number> {
  let a: LexicalIndexAdvice;
  try {
    a = await lexicalIndexAdvice(db);
  } catch (error) {
    if (error instanceof LexstatsRpcError) {
      io.err(`${PREFIX} index: ${error.rpc} failed (${error.code})`);
      if (error.code === 'PGRST202' || error.code === '42883') io.err(`${PREFIX} index: rag_lexical_index_advice is missing: apply 1062`);
    } else io.err(`${PREFIX} index failed (${error instanceof Error ? error.name : 'unknown'})`);
    return 1;
  }
  if (json) {
    io.out(
      JSON.stringify({
        command: 'index',
        tenants: a.tenants,
        profiles: a.profiles,
        counts_source: a.countsSource,
        counts_complete: a.countsComplete,
        btree_gin_installed: a.btreeGinInstalled,
        index_name: a.indexName,
        index_present: a.indexPresent,
        index_valid: a.indexValid,
        index_bytes: a.indexBytes,
        index_idx_scan: a.indexIdxScan,
        base_index_idx_scan: a.baseIndexIdxScan,
        advice: a.advice,
        create_sql: a.createSql,
        drop_sql: a.dropSql,
      }),
    );
    return 0;
  }
  const v = (n: number | null) => (n === null ? '-' : String(n));
  io.out(
    `${PREFIX} index tenants=${a.tenants} profiles=${a.profiles} counts=${a.countsSource} complete=${a.countsComplete} btree_gin=${a.btreeGinInstalled}`,
  );
  io.out(
    `${PREFIX} index ${a.indexName} present=${a.indexPresent} valid=${a.indexValid} bytes=${v(a.indexBytes)} idx_scan=${v(a.indexIdxScan)} base_idx_scan=${v(a.baseIndexIdxScan)}`,
  );
  io.out(`${PREFIX} index advice=${a.advice}: ${ADVICE_HINT[a.advice]}`);
  if (a.advice === 'build_1045' || a.advice === 'invalid_rebuild') {
    if (!a.btreeGinInstalled) io.out(`${PREFIX} index btree_gin is not installed: install it first (OWNER-APPLY.md step 1)`);
    if (a.advice === 'invalid_rebuild') io.out(`${PREFIX} index drop: ${a.dropSql}`);
    io.out(`${PREFIX} index create: ${a.createSql}`);
  } else if (a.advice === 'present') io.out(`${PREFIX} index rollback: ${a.dropSql}`);
  return 0;
}

async function allTenants(
  parsed: Parsed,
  io: CliIo,
  deps: LexstatsDeps,
  one: (tenantKey: string) => Promise<void>,
  stopped: () => boolean,
  fail: () => void,
  exitCode: () => number,
): Promise<number> {
  let failed = false;

  // enable --all starts from the tenants that have member chunks; every other command works on the tenants that keep statistics.
  const source = parsed.command === 'enable' ? 'chunks' : 'enabled';
  let tenants = 0;
  try {
    for await (const tenantKey of listStatsTenants(deps.db, source)) {
      if (stopped()) break;
      tenants += 1;
      await one(tenantKey);
    }
  } catch (error) {
    failed = true;
    fail();
    if (error instanceof LexstatsRpcError) io.err(`${PREFIX} tenant listing: ${error.rpc} failed (${error.code})`);
    else io.err(`${PREFIX} tenant listing failed`);
  }
  const code = exitCode();
  if (!parsed.json) io.err(`${PREFIX} ${parsed.command}: ${tenants} tenant(s)${failed || code === 1 ? ', with failures' : ''}`);
  return code;
}

const consoleIo: CliIo = { out: (line) => console.log(line), err: (line) => console.error(line) };

/** CLI entry. Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY; works whatever RAG_LEXICAL_SCORING says. */
export async function main(argv: string[] = process.argv.slice(2), io: CliIo = consoleIo): Promise<number> {
  if (argv.length === 1 && (argv[0] === '--help' || argv[0] === '-h')) {
    io.out(USAGE);
    return 0;
  }
  const parsed = parseLexstatsArgs(argv);
  if (!parsed.ok) {
    io.err(`${PREFIX} ${parsed.error}`);
    io.err(USAGE);
    return 2;
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    io.err(`${PREFIX} refused: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY`);
    return 1;
  }
  // The service-role client from the two variables alone, so the command runs without the app's other keys (models, embeddings).
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL.trim(), process.env.SUPABASE_SERVICE_ROLE_KEY.trim(), {
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as LexstatsDb;
  let scoringMode: LexstatsDeps['scoringMode'] = 'ts_rank_cd';
  let dfMode: NonNullable<LexstatsDeps['dfMode']> = 'raw';
  try {
    const { loadRagConfig } = await import('../config');
    const { getRagDeps } = await import('../deps');
    const scoring = loadRagConfig(getRagDeps().ragEnv()).v2.lexicalScoring;
    scoringMode = scoring.mode;
    dfMode = scoring.dfMode === 'cluster' ? 'cluster' : 'raw';
  } catch {
    io.err(`${PREFIX} RAG configuration not loadable; check treats the scoring mode as ts_rank_cd`);
  }
  const onInterrupt = (handler: () => void) => {
    process.once('SIGINT', handler);
    return () => {
      process.off('SIGINT', handler);
    };
  };
  return runLexstatsCli(argv, io, { db, scoringMode, dfMode, onInterrupt });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadDotenv({ path: '.env.local', quiet: true });
  main(process.argv.slice(2), consoleIo).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(`${PREFIX} failed`, { error: error instanceof Error ? error.name : 'unknown' });
      process.exit(1);
    },
  );
}
