import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import type { RunnerIo } from '../backfill/runners';
import type { BackfillScopeResult } from '@/lib/rag/tenant/backfill-scope';
import type { ValidityImportDeps } from './validity-import';

export type ParsedValidityArgs = { ok: true; tenantKey: string; file: string; apply: boolean } | { ok: false; error: string };

export const USAGE = [
  'usage: npm run rag:validity -- --tenant <key> --file <path> [--dry-run | --apply]',
  '  The file is JSON Lines: one { "source_key", "version", "source"?, "effective_from"?, "effective_to"?, "version_label"? } object per line, at most 50,000 rows.',
  '  The report always runs first. Without --apply, or with --dry-run, the command stops after the report (exit 2).',
  '  Exit codes: 0 done, 1 failed, 2 report only, 3 file refused, 64 usage.',
  '  Each version is written in one call; the 60 s statement limit of the setter bounds one version.',
].join('\n');

const LOG = '[RAG Validity]';
const WITH_VALUE = new Set(['--tenant', '--file']);
const FLAGS = new Set(['--dry-run', '--apply']);

export const SWITCH_OFF_LINE = `${LOG} RAG_IMPORT_VALIDITY is off: it needs RAG_IMPORT_VALIDITY=true and RAG_INGEST_PIPELINE=unified; nothing was read or written`;

/** `--tenant <key>` and `--file <path>` are required; `--dry-run` and `--apply` take no value and exclude each other. */
export function parseValidityArgs(argv: string[]): ParsedValidityArgs {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (FLAGS.has(arg)) {
      if (flags.has(arg)) return { ok: false, error: `${arg} was given twice` };
      flags.add(arg);
    } else if (WITH_VALUE.has(arg)) {
      const value = argv[(i += 1)];
      if (value === undefined || value.startsWith('--')) return { ok: false, error: `${arg} needs a value` };
      if (values.has(arg)) return { ok: false, error: `${arg} was given twice` };
      values.set(arg, value);
    } else {
      return { ok: false, error: `unknown option: ${arg}` };
    }
  }
  if (flags.has('--dry-run') && flags.has('--apply')) return { ok: false, error: '--dry-run and --apply exclude each other' };
  const tenantKey = values.get('--tenant');
  if (!tenantKey) return { ok: false, error: '--tenant is required' };
  const file = values.get('--file');
  if (!file) return { ok: false, error: '--file is required' };
  return { ok: true, tenantKey, file, apply: flags.has('--apply') };
}

/** The effective switch of plan 09-02 (RAG_IMPORT_VALIDITY=true under the unified pipeline), read from the ingest configuration. */
export async function validityEnabled(): Promise<boolean> {
  const [{ loadIngestConfig }, { getIngestDeps }, { importValidityEffective }] = await Promise.all([
    import('../config'),
    import('../deps'),
    import('./import-validity'),
  ]);
  return importValidityEffective(loadIngestConfig(getIngestDeps().ingestEnv()));
}

const consoleIo: RunnerIo = { out: (line) => console.log(line), err: (line) => console.error(line) };

/** Test and embedding hooks: the run's dependencies plus the tenant resolver and the switch. */
export type ValidityCliOverrides = Partial<Omit<ValidityImportDeps, 'signal' | 'io'>> & {
  resolveScope?: (tenantKey: string) => Promise<BackfillScopeResult>;
  enabled?: () => boolean;
};

/**
 * The CLI body: 0 done, 1 failed, 2 stopped after the report, 3 file refused, 64 usage (flags, the switch off, a refused tenant, an
 * unreadable file). The switch is checked before the file is opened. The environment must already be loaded.
 */
export async function main(
  argv: string[] = process.argv.slice(2),
  io: RunnerIo = consoleIo,
  signal: AbortSignal = new AbortController().signal,
  overrides: ValidityCliOverrides = {},
): Promise<number> {
  const parsed = parseValidityArgs(argv);
  if (!parsed.ok) {
    io.err(`${LOG} ${parsed.error}`);
    io.err(USAGE);
    return 64;
  }

  if (!(overrides.enabled ? overrides.enabled() : await validityEnabled())) {
    io.err(SWITCH_OFF_LINE);
    return 64;
  }

  const { backfillScope } = await import('@/lib/rag/tenant/backfill-scope');
  const { ValidityFileError, runValidityImport } = await import('./validity-import');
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
    const deps: ValidityImportDeps = { signal, io };
    if (overrides.store !== undefined) deps.store = overrides.store;
    if (overrides.rpc !== undefined) deps.rpc = overrides.rpc;
    if (overrides.mode !== undefined) deps.mode = overrides.mode;
    if (overrides.host !== undefined) deps.host = overrides.host;
    const outcome = await runValidityImport({ scope: scope.scope, file: parsed.file, apply: parsed.apply }, deps);
    return outcome.exitCode;
  } catch (error) {
    if (error instanceof ValidityFileError) {
      io.err(`${LOG} ${error.message}`);
      io.err(USAGE);
      return 64;
    }
    if (signal.aborted) {
      io.err(`${LOG} interrupted; versions already set stay set, and running the same file again completes the import`);
      return 1;
    }
    io.err(`${LOG} failed: ${error instanceof Error ? error.name : 'unknown error'}`);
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
