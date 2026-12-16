import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';
import type { BackfillScopeResult } from '@/lib/rag/tenant/backfill-scope';
import type { ReferenceRebuildDeps, ReferenceRebuildIo } from './rebuild';

const DEFAULT_BATCH_SIZE = 50;
const MAX_BATCH_SIZE = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TENANT_KEY = /^(s:default|[uo]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const LOG = '[RAG Reference Keys]';
const SUBCOMMANDS = new Set(['rebuild']);
const WITH_VALUE = new Set(['--tenant', '--batch-size', '--resume-after']);
const FLAGS = new Set(['--dry-run', '--apply', '--all']);

export const USAGE = [
  'usage: npm run rag:reference-keys -- rebuild --tenant <key> [--dry-run | --apply] [--all] [--batch-size <n>] [--resume-after <documentId>]',
  "  Rebuilds the reference keys of the tenant's ready documents, current and superseded versions, from their stored section paths and text.",
  '  No document is parsed or embedded and no chunk row is written.',
  '  The report always runs first. Without --apply, or with --dry-run, the command stops after the report (exit 2).',
  '  Without --all only stale documents are rebuilt; --all rebuilds every listed document (the step after rag:rechunk).',
  `  --batch-size counts documents per batch, 1 to ${MAX_BATCH_SIZE} (default ${DEFAULT_BATCH_SIZE}); --resume-after continues after that document id.`,
  '  Exit codes: 0 done, 1 failed, 2 report only, 64 usage, 130 interrupted.',
].join('\n');

export const SWITCH_OFF_LINE = `${LOG} RAG_REFERENCE_KEYS is off: it needs RAG_REFERENCE_KEYS=true and RAG_PIPELINE=v2; nothing was read or written`;

export type ParsedReferenceRebuildArgs =
  | { ok: true; command: 'rebuild'; tenantKey: string; apply: boolean; all: boolean; batchSize: number; resumeAfter: string | null }
  | { ok: false; error: string };

/** `rebuild --tenant <key>` first; `--dry-run` and `--apply` exclude each other; every flag at most once. */
export function parseReferenceRebuildArgs(argv: string[]): ParsedReferenceRebuildArgs {
  const [command, ...rest] = argv;
  if (command === undefined || command.startsWith('--')) return { ok: false, error: 'a subcommand is required: rebuild' };
  if (!SUBCOMMANDS.has(command)) return { ok: false, error: `unknown subcommand: ${command}` };
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i] as string;
    if (FLAGS.has(arg)) {
      if (flags.has(arg)) return { ok: false, error: `${arg} was given twice` };
      flags.add(arg);
    } else if (WITH_VALUE.has(arg)) {
      const value = rest[(i += 1)];
      if (value === undefined || value.startsWith('--')) return { ok: false, error: `${arg} needs a value` };
      if (values.has(arg)) return { ok: false, error: `${arg} was given twice` };
      values.set(arg, value);
    } else {
      return { ok: false, error: `unknown option: ${arg}` };
    }
  }
  if (flags.has('--dry-run') && flags.has('--apply')) return { ok: false, error: '--dry-run and --apply exclude each other' };
  const rawTenant = values.get('--tenant');
  if (rawTenant === undefined) return { ok: false, error: '--tenant is required: the cursor and the stamps belong to one tenant' };
  const tenantKey = rawTenant.trim().toLowerCase();
  if (!TENANT_KEY.test(tenantKey)) return { ok: false, error: '--tenant needs a tenant key: s:default, u:<uuid> or o:<uuid>' };

  let batchSize = DEFAULT_BATCH_SIZE;
  const rawBatch = values.get('--batch-size');
  if (rawBatch !== undefined) {
    const parsed = /^\d+$/.test(rawBatch) ? Number(rawBatch) : NaN;
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_BATCH_SIZE) return { ok: false, error: `--batch-size needs an integer from 1 to ${MAX_BATCH_SIZE}` };
    batchSize = parsed;
  }
  const resumeAfter = values.get('--resume-after')?.toLowerCase() ?? null;
  if (resumeAfter !== null && !UUID.test(resumeAfter)) return { ok: false, error: '--resume-after needs a document id (a UUID)' };
  return { ok: true, command: 'rebuild', tenantKey, apply: flags.has('--apply'), all: flags.has('--all'), batchSize, resumeAfter };
}

/** Display id of a tenant key: sha256, first 12 hex characters. */
function tenantHash(tenantKey: string): string {
  return createHash('sha256').update(tenantKey).digest('hex').slice(0, 12);
}

const consoleIo: ReferenceRebuildIo = { out: (line) => console.log(line), err: (line) => console.error(line) };

/** Test and embedding hooks: the service-role RPC client, the tenant resolver, the switch and the rebuild seams. */
export interface ReferenceRebuildCliOverrides {
  rpc?: RpcClient | null;
  resolveScope?: (tenantKey: string) => Promise<BackfillScopeResult>;
  enabled?: () => boolean;
  deps?: ReferenceRebuildDeps;
}

/**
 * The CLI body: 0 done, 1 failed, 2 stopped after the report, 64 usage (flags, the switch off, a refused tenant), 130 interrupted. The
 * switch is checked before anything is read. The environment must already be loaded.
 */
export async function main(
  argv: string[] = process.argv.slice(2),
  io: ReferenceRebuildIo = consoleIo,
  signal: AbortSignal = new AbortController().signal,
  overrides: ReferenceRebuildCliOverrides = {},
): Promise<number> {
  const parsed = parseReferenceRebuildArgs(argv);
  if (!parsed.ok) {
    io.err(`${LOG} ${parsed.error}`);
    io.err(USAGE);
    return 64;
  }

  const { referenceKeysEnabled } = await import('./service');
  if (!(overrides.enabled ?? referenceKeysEnabled)()) {
    io.err(SWITCH_OFF_LINE);
    return 64;
  }

  const { backfillScope } = await import('@/lib/rag/tenant/backfill-scope');
  const { planReferenceRebuild, referenceRebuildReportLines, runReferenceRebuild } = await import('./rebuild');
  const hash = tenantHash(parsed.tenantKey);
  try {
    const scope = await (overrides.resolveScope ?? ((key: string) => backfillScope(key, { signal })))(parsed.tenantKey);
    if (!scope.ok) {
      if (scope.reason === 'unavailable') {
        io.err(`${LOG} the tenant could not be checked: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY`);
        return 1;
      }
      io.err(`${LOG} tenant refused: ${scope.reason}`);
      io.err(USAGE);
      return 64;
    }
    let db = overrides.rpc ?? null;
    if (overrides.rpc === undefined) {
      const { getIngestDeps } = await import('@/lib/rag/ingest/deps');
      db = getIngestDeps().db() as RpcClient | null;
    }
    if (!db) {
      io.err(`${LOG} no database client: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY`);
      return 1;
    }
    const plan = await planReferenceRebuild({
      db,
      scope: scope.scope,
      all: parsed.all,
      resumeAfter: parsed.resumeAfter,
      signal,
      ...(overrides.deps ? { deps: overrides.deps } : {}),
    });
    for (const line of referenceRebuildReportLines(plan, hash)) io.out(line);
    if (!parsed.apply) {
      io.out(`${LOG} report only: nothing was written; run again with --apply to rebuild`);
      return 2;
    }
    if (plan.targets.length === 0) {
      io.out(`${LOG} nothing to rebuild`);
      return 0;
    }
    return await runReferenceRebuild({
      db,
      scope: scope.scope,
      plan,
      batchSize: parsed.batchSize,
      signal,
      io,
      tenantHash: hash,
      ...(overrides.deps ? { deps: overrides.deps } : {}),
    });
  } catch (error) {
    if (signal.aborted) {
      io.err(`${LOG} interrupted before any write; run the same command again`);
      return 130;
    }
    const code = (error as { code?: unknown; rpcCode?: unknown } | null) ?? null;
    io.err(
      `${LOG} failed: ${error instanceof Error ? error.name : 'unknown error'}${typeof code?.code === 'string' ? ` ${code.code}` : ''}${typeof code?.rpcCode === 'string' ? ` (${code.rpcCode})` : ''}`,
    );
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadDotenv({ path: '.env.local', quiet: true });
  const controller = new AbortController();
  process.once('SIGINT', () => controller.abort(new Error('interrupted')));
  process.once('SIGTERM', () => controller.abort(new Error('interrupted')));
  main(process.argv.slice(2), consoleIo, controller.signal).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(`${LOG} failed`, error instanceof Error ? { error: error.name } : { error: 'unknown' });
      process.exit(1);
    },
  );
}
