import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { applyMode, configuredDatabaseHost } from '../chunking/cli';
import { isTenantKey } from '../ingest/writer';
import {
  DEFAULT_BATCH_SIZE,
  HalfvecRpcError,
  MAX_BATCH_SIZE,
  checkTenant,
  clearApply,
  clearBatch,
  convertApply,
  convertReport,
  disableTenant,
  enableTenant,
  markReady,
  removalReport,
  tenantState,
  type HalfvecCheck,
  type HalfvecDb,
  type RemovalRow,
} from './admin';

export const HALFVEC_COMMANDS = ['status', 'enable', 'convert', 'check', 'ready', 'disable', 'clear', 'removal-report'] as const;
export type HalfvecCommand = (typeof HALFVEC_COMMANDS)[number];
const WRITING: readonly HalfvecCommand[] = ['enable', 'convert', 'ready', 'disable', 'clear'];
const BATCHED: readonly HalfvecCommand[] = ['convert', 'clear'];

export type HalfvecTarget = { kind: 'tenant'; tenantKey: string } | { kind: 'all' };

export type ParsedHalfvecArgs =
  | { ok: true; command: 'removal-report' }
  | { ok: true; command: Exclude<HalfvecCommand, 'removal-report'>; target: HalfvecTarget; batchSize: number; apply: boolean; databaseHost: string | null }
  | { ok: false; error: string };

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

export interface HalfvecDeps {
  db: HalfvecDb;
  /** The host of the database the client talks to (the host of NEXT_PUBLIC_SUPABASE_URL); --apply must repeat it. */
  databaseHost: string | null;
}

const PREFIX = '[RAG Halfvec]';
const POSITIVE_INT = /^[1-9][0-9]{0,8}$/;
const MS_PER_ROW_LOW = 3.4;
const MS_PER_ROW_HIGH = 15;
const COPY_BYTES_PER_ROW = 3400;
const FLOAT4_INDEX = 'public.idx_document_chunks_embedding';
const DROP_STATEMENT = `DROP INDEX CONCURRENTLY ${FLOAT4_INDEX};`;
const CONFIRM_LINE = 'RAG_DENSE_STORAGE=halfvec on every deployment that reads this database';
/** Readers of the float4 value that block step 2 (clearing float4 values); 12-PLAN-INDEX.md, section "Deferred". */
export const STEP2_READERS = [
  'rag_validate_chunks (0704)',
  'rag_validate_chunks_for_groups (0742)',
  'rag_vector_sync_chunk_row, rag_vector_sync_document_rows (0742)',
  'rag_vector_sync_bucket_rows, rag_vector_sync_reconcile_summary (0707)',
  'the vector sync outbox trigger float4 compare (0742)',
  'rag_finetune_export_vectors (1022) and the predicate of idx_document_chunks_tenant_current_id (1033)',
  'rag_scope_centroids_rebuild, rag_scope_centroids_on_chunks_update (0987)',
  'rag_dup_candidates (0857)',
  'rag_vectors_complete, rag_deferred_embed_chunks (0359)',
  'rag_fingerprint_backfill_page (0808)',
  'rag_activate_embedding_profile (0706), rag_rollback_embedding_profile (0425)',
  'rag_rebuild_activate, rag_rebuild_rollback, rag_rollout_rebuild_publish_tenant, rag_rollout_rebuild_restore_tenant (1032)',
  'rag_recaption_candidates, rag_recaption_rollback_run (0813)',
];

export const USAGE = [
  'usage: npm run rag:halfvec -- status|check (--tenant <key> | --all)',
  '       npm run rag:halfvec -- enable|ready|disable (--tenant <key> | --all) [--dry-run | --apply --database-host <host>]',
  '       npm run rag:halfvec -- convert|clear (--tenant <key> | --all) [--batch-size <n>] [--dry-run | --apply --database-host <host>]',
  '       npm run rag:halfvec -- removal-report',
  `  --batch-size: 1 to ${MAX_BATCH_SIZE} rows a call (default ${DEFAULT_BATCH_SIZE}); every writing command prints its report and writes only with --apply`,
  'exit codes: 0 done, 1 database error or missing service key, 2 wrong arguments or report only, 3 refused by a gate',
].join('\n');

/** sha256 of the tenant key, 12 hex: the only form a tenant key takes in the output. */
export function tenantHash(tenantKey: string): string {
  return `tenant:${createHash('sha256').update(tenantKey).digest('hex').slice(0, 12)}`;
}

export function parseHalfvecArgs(argv: string[]): ParsedHalfvecArgs {
  const [command, ...rest] = argv;
  if (command === undefined) return { ok: false, error: 'a command is required' };
  if (!(HALFVEC_COMMANDS as readonly string[]).includes(command)) return { ok: false, error: `unknown command: ${command.slice(0, 32)}` };
  const cmd = command as HalfvecCommand;

  const valueFlags = ['--tenant', ...(BATCHED.includes(cmd) ? ['--batch-size'] : []), ...(WRITING.includes(cmd) ? ['--database-host'] : [])];
  const boolFlags = ['--all', ...(WRITING.includes(cmd) ? ['--dry-run', '--apply'] : [])];
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i] as string;
    if (boolFlags.includes(arg)) {
      if (flags.has(arg)) return { ok: false, error: `${arg} was given twice` };
      flags.add(arg);
      continue;
    }
    if (!valueFlags.includes(arg)) return { ok: false, error: `unknown option for ${cmd}: ${arg.slice(0, 32)}` };
    const value = rest[(i += 1)];
    if (value === undefined || value.startsWith('--')) return { ok: false, error: `${arg} needs a value` };
    if (values.has(arg)) return { ok: false, error: `${arg} was given twice` };
    values.set(arg, value);
  }

  if (cmd === 'removal-report') {
    return values.size === 0 && flags.size === 0 ? { ok: true, command: 'removal-report' } : { ok: false, error: 'removal-report takes no arguments' };
  }

  const tenantKey = values.get('--tenant') ?? null;
  const all = flags.has('--all');
  if ((tenantKey === null) === !all) return { ok: false, error: `${cmd} needs exactly one of --tenant <key> or --all` };
  if (tenantKey !== null && !isTenantKey(tenantKey)) return { ok: false, error: '--tenant needs a tenant key (s:default, u:<uuid> or o:<uuid>)' };

  let batchSize = DEFAULT_BATCH_SIZE;
  const rawBatch = values.get('--batch-size');
  if (rawBatch !== undefined) {
    if (!POSITIVE_INT.test(rawBatch) || Number(rawBatch) > MAX_BATCH_SIZE) return { ok: false, error: `--batch-size needs an integer from 1 to ${MAX_BATCH_SIZE}` };
    batchSize = Number(rawBatch);
  }

  let apply = false;
  let databaseHost: string | null = null;
  if (WRITING.includes(cmd)) {
    const mode = applyMode({ values, flags });
    if (!mode.ok) return mode;
    apply = mode.apply;
    databaseHost = mode.databaseHost;
  }

  return {
    ok: true,
    command: cmd,
    target: tenantKey !== null ? { kind: 'tenant', tenantKey } : { kind: 'all' },
    batchSize,
    apply,
    databaseHost,
  };
}

type Outcome = 'done' | 'report' | 'refused' | 'failed';

function estimateLine(rows: number): string {
  const low = Math.round((rows * MS_PER_ROW_LOW) / 1000);
  const high = Math.round((rows * MS_PER_ROW_HIGH) / 1000);
  return `estimate (not a measurement): statement time ${low}-${high} s (${MS_PER_ROW_LOW} to ${MS_PER_ROW_HIGH} ms a row); copy ${rows * COPY_BYTES_PER_ROW} bytes (${COPY_BYTES_PER_ROW} a row)`;
}

function checkLine(hash: string, c: HalfvecCheck): string {
  return (
    `${PREFIX} ${hash} check: state=${c.status} float4_rows=${c.float4Rows} copy_rows=${c.copyRows} missing=${c.missing} orphans=${c.orphans} ` +
    `sample=${c.sampleSize} mismatched_sample=${c.mismatchedSample} index_valid=${c.indexValid} index_bytes=${c.indexBytes}`
  );
}

/** What stands between a tenant and ready, evaluated from the check (mark_ready re-evaluates it in SQL). */
function readyBlockers(c: HalfvecCheck): string[] {
  const blockers: string[] = [];
  if (c.status !== 'converting') blockers.push(`state ${c.status}, not converting`);
  if (c.convertedAt === null || (c.enabledAt !== null && Date.parse(c.convertedAt) < Date.parse(c.enabledAt))) blockers.push('no complete sweep since the last enable');
  if (c.missing > 0) blockers.push(`${c.missing} missing`);
  if (c.orphans > 0) blockers.push(`${c.orphans} orphans`);
  if (c.mismatchedSample > 0) blockers.push(`${c.mismatchedSample} sampled mismatches`);
  if (!c.indexValid) blockers.push('copy index not valid');
  return blockers;
}

async function runTenant(
  parsed: Extract<ParsedHalfvecArgs, { ok: true; target: HalfvecTarget }>,
  tenantKey: string,
  io: CliIo,
  deps: HalfvecDeps,
): Promise<Outcome> {
  const { db } = deps;
  const hash = tenantHash(tenantKey);
  const reportOnly = (): Outcome => {
    io.out(`${PREFIX} ${hash} ${parsed.command}: report only, nothing written (rerun with --apply --database-host <host>)`);
    return 'report';
  };

  switch (parsed.command) {
    case 'status': {
      const s = await tenantState(db, tenantKey);
      const c = await checkTenant(db, tenantKey);
      io.out(
        `${PREFIX} ${hash} status: state=${s.status} enabled_at=${s.enabledAt ?? 'none'} converted_at=${s.convertedAt ?? 'none'} ` +
          `ready_at=${s.readyAt ?? 'none'} disabled_at=${s.disabledAt ?? 'none'} resume_cursor=${c.convertCursor === null ? 'none' : 'set'}`,
      );
      io.out(checkLine(hash, c));
      return 'done';
    }
    case 'check': {
      io.out(checkLine(hash, await checkTenant(db, tenantKey)));
      return 'done';
    }
    case 'enable': {
      const s = await tenantState(db, tenantKey);
      const next = s.status === 'absent' || s.status === 'disabled' ? 'converting (new sweep)' : `${s.status} (unchanged)`;
      io.out(`${PREFIX} ${hash} enable: state=${s.status} -> ${next}`);
      if (!parsed.apply) return reportOnly();
      const done = await enableTenant(db, tenantKey);
      io.out(`${PREFIX} ${hash} enabled: state=${done.status}`);
      return 'done';
    }
    case 'convert': {
      const report = await convertReport(db, tenantKey, parsed.batchSize);
      const rows = report.toInsert + report.toUpdate;
      io.out(
        `${PREFIX} ${hash} convert: float4_rows=${report.scanned} to_insert=${report.toInsert} to_update=${report.toUpdate} ` +
          `unchanged=${report.unchanged} orphans=${report.orphans} batches=${report.batches} batch_size=${parsed.batchSize}`,
      );
      io.out(`${PREFIX} ${hash} ${estimateLine(rows)}`);
      if (!parsed.apply) return reportOnly();
      const done = await convertApply(db, tenantKey, parsed.batchSize);
      io.out(
        `${PREFIX} ${hash} converted: inserted=${done.inserted} updated=${done.updated} orphans_deleted=${done.orphansDeleted} ` +
          `batches=${done.batches}${done.resumed ? ' (resumed from the stored cursor)' : ''}`,
      );
      io.out(checkLine(hash, await checkTenant(db, tenantKey)));
      return 'done';
    }
    case 'ready': {
      const c = await checkTenant(db, tenantKey);
      io.out(checkLine(hash, c));
      const blockers = readyBlockers(c);
      io.out(`${PREFIX} ${hash} ready blockers: ${blockers.length === 0 ? 'none' : blockers.join('; ')}`);
      if (!parsed.apply) return reportOnly();
      const done = await markReady(db, tenantKey);
      io.out(`${PREFIX} ${hash} marked: state=${done.status}`);
      return 'done';
    }
    case 'disable': {
      const s = await tenantState(db, tenantKey);
      io.out(`${PREFIX} ${hash} disable: state=${s.status} -> ${s.status === 'absent' ? 'absent (nothing to disable)' : 'disabled'}; copy rows kept`);
      if (!parsed.apply) return reportOnly();
      const done = await disableTenant(db, tenantKey);
      io.out(`${PREFIX} ${hash} disabled: state=${done.status}`);
      return 'done';
    }
    case 'clear': {
      const s = await tenantState(db, tenantKey);
      const c = await checkTenant(db, tenantKey);
      const enabled = s.status === 'converting' || s.status === 'ready';
      io.out(`${PREFIX} ${hash} clear: state=${s.status} copy_rows=${c.copyRows} blockers: ${enabled ? 'halfvec_enabled (disable first)' : 'none'}`);
      if (!parsed.apply) return reportOnly();
      if (c.copyRows === 0) {
        await clearBatch(db, tenantKey, parsed.batchSize, false);
        io.out(`${PREFIX} ${hash} cleared: deleted=0`);
        return 'done';
      }
      const done = await clearApply(db, tenantKey, parsed.batchSize);
      io.out(`${PREFIX} ${hash} cleared: deleted=${done.deleted} batches=${done.batches}`);
      return 'done';
    }
    default:
      return 'failed';
  }
}

function concurrentlyDefinition(definition: string): string {
  return definition.replace(/^CREATE (UNIQUE )?INDEX (?!CONCURRENTLY)/, (_m, unique: string | undefined) => `CREATE ${unique ?? ''}INDEX CONCURRENTLY `) + ';';
}

async function runRemovalReport(io: CliIo, deps: HalfvecDeps): Promise<number> {
  const rows: RemovalRow[] = await removalReport(deps.db);
  const float4 = rows.find((row) => row.kind === 'float4_index');
  const copy = rows.find((row) => row.kind === 'copy_index');
  const tenants = rows.filter((row) => row.kind === 'tenant');
  const blockers: string[] = [];

  io.out(`${PREFIX} removal report (step S12-5): target database host: ${deps.databaseHost ?? 'unknown'}`);
  if (float4 && float4.detail !== null) {
    io.out(`${PREFIX} float4_index: ${FLOAT4_INDEX} bytes=${float4.bytes ?? 0} valid=${float4.ok}`);
  } else {
    io.out(`${PREFIX} float4_index: absent`);
    blockers.push('the float4 index is absent (nothing to drop, and no definition for the way back)');
  }
  io.out(`${PREFIX} copy_index: rows=${copy?.rows ?? 0} bytes=${copy?.bytes ?? 0} valid=${copy?.ok === true}`);
  if (copy?.ok !== true) blockers.push('the copy index is not valid');
  for (const tenant of tenants) {
    const hash = tenantHash(tenant.tenantKey ?? '');
    io.out(`${PREFIX} tenant ${hash}: float4_rows=${tenant.rows ?? 0} state=${tenant.detail ?? 'absent'} ok=${tenant.ok}`);
    if (!tenant.ok) blockers.push(`${hash} is ${tenant.detail ?? 'absent'}, not ready`);
  }
  io.out(`${PREFIX} tenants with float4 vectors: ${tenants.length}, ready: ${tenants.filter((tenant) => tenant.ok).length}`);

  if (blockers.length > 0) {
    io.out(`${PREFIX} blockers (no statement is printed while one remains):`);
    for (const blocker of blockers) io.out(`${PREFIX}   - ${blocker}`);
    return 3;
  }

  io.out(`${PREFIX} step 1 may run. Owner confirms first: ${CONFIRM_LINE}`);
  io.out(`${PREFIX} step 1 (run from psql, never through the Management API or the dashboard; lock SHARE UPDATE EXCLUSIVE):`);
  io.out(`  ${DROP_STATEMENT}`);
  io.out(`${PREFIX} the way back (from psql; lock SHARE UPDATE EXCLUSIVE):`);
  io.out(`  ${concurrentlyDefinition(float4?.detail ?? '')}`);
  io.out(`${PREFIX} step 2 (clearing float4 values) stays deferred; these readers must read the copy first:`);
  for (const reader of STEP2_READERS) io.out(`${PREFIX}   - ${reader}`);
  return 0;
}

/**
 * The command body, for tests. Prints tenant-key hashes, counts, sizes and index definitions only, never a tenant key or a vector.
 * Exit code: 0 done, 1 a database error, 2 wrong arguments or report only, 3 refused by a gate (a wrong --database-host included).
 */
export async function runHalfvecCli(argv: string[], io: CliIo, deps: HalfvecDeps): Promise<number> {
  const parsed = parseHalfvecArgs(argv);
  if (!parsed.ok) {
    io.err(`${PREFIX} ${parsed.error}`);
    io.err(USAGE);
    return 2;
  }

  try {
    if (parsed.command === 'removal-report') return await runRemovalReport(io, deps);
  } catch (error) {
    io.err(`${PREFIX} removal report: ${error instanceof HalfvecRpcError ? `${error.rpc} failed (${error.code})` : 'failed'}`);
    return 1;
  }

  if (WRITING.includes(parsed.command)) io.out(`${PREFIX} target database host: ${deps.databaseHost ?? 'unknown'}`);
  if (parsed.apply && (deps.databaseHost === null || parsed.databaseHost !== deps.databaseHost)) {
    io.err(`${PREFIX} refused: --database-host does not match the host of the report (${deps.databaseHost ?? 'unknown'})`);
    return 3;
  }

  let tenants: string[];
  if (parsed.target.kind === 'tenant') {
    tenants = [parsed.target.tenantKey];
  } else {
    try {
      tenants = (await removalReport(deps.db)).filter((row) => row.kind === 'tenant' && row.tenantKey !== null).map((row) => row.tenantKey as string);
    } catch (error) {
      io.err(`${PREFIX} tenant listing: ${error instanceof HalfvecRpcError ? `${error.rpc} failed (${error.code})` : 'failed'}`);
      return 1;
    }
  }

  const outcomes: Outcome[] = [];
  for (const tenantKey of tenants) {
    try {
      outcomes.push(await runTenant(parsed, tenantKey, io, deps));
    } catch (error) {
      if (error instanceof HalfvecRpcError && error.refused) {
        io.err(`${PREFIX} ${tenantHash(tenantKey)} refused: ${error.refusal} (${error.rpc})`);
        outcomes.push('refused');
      } else {
        io.err(`${PREFIX} ${tenantHash(tenantKey)} ${error instanceof HalfvecRpcError ? `${error.rpc} failed (${error.code})` : 'failed'}`);
        outcomes.push('failed');
      }
    }
  }
  if (parsed.target.kind === 'all') io.out(`${PREFIX} ${parsed.command}: ${tenants.length} tenant(s)`);

  if (outcomes.includes('failed')) return 1;
  if (outcomes.includes('refused')) return 3;
  if (outcomes.includes('report')) return 2;
  return 0;
}

const consoleIo: CliIo = { out: (line) => console.log(line), err: (line) => console.error(line) };

/** CLI entry. Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (every rag_halfvec_* function is service_role only). */
export async function main(argv: string[] = process.argv.slice(2), io: CliIo = consoleIo): Promise<number> {
  if (argv.length === 1 && (argv[0] === '--help' || argv[0] === '-h')) {
    io.out(USAGE);
    return 0;
  }
  const parsed = parseHalfvecArgs(argv);
  if (!parsed.ok) {
    io.err(`${PREFIX} ${parsed.error}`);
    io.err(USAGE);
    return 2;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    io.err(`${PREFIX} refused: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY`);
    return 1;
  }
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) as unknown as HalfvecDb;
  return runHalfvecCli(argv, io, { db, databaseHost: configuredDatabaseHost() });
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
