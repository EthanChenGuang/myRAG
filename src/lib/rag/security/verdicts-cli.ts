import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import type { SemanticBackfillReport } from '@/lib/rag-eval/contracts.generated';
import { isTenantKey } from '../ingest/writer';
import type { BackfillScopeResult } from '../tenant/backfill-scope';
import type { TenantScope } from '../tenant/scope';
import type { SemanticGateResult } from './semantic-detector';
import type { VerdictBackfillDeps, VerdictBackfillRefusal, VerdictBackfillResult } from './verdict-backfill';

const TAG = '[RAG Security]';

export type ParsedVerdictArgs =
  | { ok: true; tenantKey: string; dryRun: boolean; budgetUsd: number | null; resume: boolean }
  | { ok: false; error: string };

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

export const USAGE = [
  'usage: npm run rag:injection-verdicts -- --tenant <key> [--dry-run] [--budget <USD>] [--resume]',
  '  Judges the chunk texts of the tenant\'s current, ready documents that have no stored semantic verdict (RAG_INJECTION_SEMANTIC=true,',
  '  RAG_INJECTION_CHECK not off, a provider configured and, in multi-tenant mode, RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK=true).',
  '  The dry run always runs first and calls no provider. Without --budget, or with --dry-run, the command stops after the report (exit 2).',
  '  --budget needs a unit price: add the entries semantic-detector:input and semantic-detector:output (usd_per_million_tokens, model',
  '  equal to the detector model) to config/rag/price-table.json; until then dollar figures read not_provided and --budget is refused.',
  '  --resume continues an interrupted or budget-stopped run; progress is read from the stored verdicts.',
  '  Exit codes: 0 done, 1 failed, 2 report only, 3 stopped at the budget, 64 usage or refused.',
].join('\n');

const MAX_BUDGET_USD = 1_000_000;
const WITH_VALUE = new Set(['--tenant', '--budget']);
const FLAGS = new Set(['--dry-run', '--resume']);

export function parseVerdictArgs(argv: string[]): ParsedVerdictArgs {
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
      return { ok: false, error: 'unknown option' };
    }
  }
  const tenantKey = values.get('--tenant');
  if (!tenantKey) return { ok: false, error: '--tenant is required' };
  if (!isTenantKey(tenantKey)) return { ok: false, error: '--tenant needs s:default, u:<uuid> or o:<uuid>' };
  let budgetUsd: number | null = null;
  const rawBudget = values.get('--budget');
  if (rawBudget !== undefined) {
    const parsed = /^\d+(\.\d+)?$/.test(rawBudget) ? Number(rawBudget) : Number.NaN;
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_BUDGET_USD) return { ok: false, error: `--budget needs a positive USD amount up to ${MAX_BUDGET_USD}` };
    budgetUsd = parsed;
  }
  return { ok: true, tenantKey: tenantKey.toLowerCase(), dryRun: flags.has('--dry-run'), budgetUsd, resume: flags.has('--resume') };
}

/** What the command needs; every member is injectable for tests. */
export interface VerdictCliDeps {
  backfillDeps: () => VerdictBackfillDeps;
  resolveScope: (tenantKey: string, signal: AbortSignal) => Promise<BackfillScopeResult>;
  gate: (deps: VerdictBackfillDeps) => SemanticGateResult;
  plan: (input: { scope: TenantScope; signal: AbortSignal }, deps: VerdictBackfillDeps) => Promise<VerdictBackfillResult>;
  run: (input: { scope: TenantScope; budgetUsd: number | null; resume: boolean; signal: AbortSignal }, deps: VerdictBackfillDeps) => Promise<VerdictBackfillResult>;
}

async function defaultDeps(): Promise<VerdictCliDeps> {
  const [{ verdictWriterDeps }, core, { backfillScope }] = await Promise.all([import('../deps'), import('./verdict-backfill'), import('../tenant/backfill-scope')]);
  return {
    backfillDeps: () => verdictWriterDeps(),
    resolveScope: async (tenantKey, signal) => {
      const deps = verdictWriterDeps();
      let admin: ReturnType<typeof deps.adminClient>;
      try {
        admin = deps.adminClient();
      } catch {
        admin = null;
      }
      return backfillScope(tenantKey, { admin, signal });
    },
    gate: core.verdictBackfillGate,
    plan: core.planVerdictBackfill,
    run: core.runVerdictBackfill,
  };
}

const consoleIo: CliIo = { out: (line) => console.log(line), err: (line) => console.error(line) };

const REFUSALS: Record<VerdictBackfillRefusal | 'invalid_tenant' | 'unknown_tenant' | 'unavailable', string> = {
  check_off: 'the injection check is off (RAG_INJECTION_CHECK=off); nothing was read',
  semantic_off: 'the semantic detector is off (RAG_INJECTION_SEMANTIC is not true); nothing was read',
  not_configured: 'no semantic detector provider is configured; nothing was read',
  multi_tenant_ack_missing: 'multi-tenant mode needs RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK=true; nothing was read',
  price_not_provided: 'no unit price for the detector model in config/rag/price-table.json (semantic-detector:input, semantic-detector:output); nothing was judged',
  invalid_budget: 'the budget is not a positive amount; nothing was judged',
  invalid_tenant: 'the tenant key does not belong to this deployment mode',
  unknown_tenant: 'the tenant does not exist',
  unavailable: 'the database could not be reached: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY',
  store_unavailable: 'the verdict store could not be read or written',
  chunks_unavailable: 'the tenant\'s documents or chunks could not be read',
  aborted: 'interrupted; continue with --resume',
};

const FAILED: ReadonlySet<string> = new Set(['unavailable', 'store_unavailable', 'chunks_unavailable', 'aborted']);

function refused(io: CliIo, reason: keyof typeof REFUSALS): number {
  io.err(`${TAG} refused: ${reason}: ${REFUSALS[reason]}`);
  return FAILED.has(reason) ? 1 : 64;
}

function usage(io: CliIo, error: string): number {
  io.err(`${TAG} ${error}`);
  for (const line of USAGE.split('\n')) io.err(`${TAG} ${line}`);
  return 64;
}

const usd = (value: number | 'not_provided' | null): string => (typeof value === 'number' ? `$${value.toFixed(4)}` : value === null ? 'none' : value);

function printReport(io: CliIo, report: SemanticBackfillReport): void {
  const tenant = report.tenant_key_sha256.slice(0, 12);
  io.out(`${TAG} injection verdicts ${report.dry_run ? 'dry run' : 'run'}: tenant ${tenant}, detector ${report.detector_version}`);
  io.out(`${TAG}   chunks ${report.chunks_total}, with verdict ${report.chunks_with_verdict}, to judge ${report.chunks_to_judge}`);
  io.out(
    `${TAG}   estimate: ${report.input_tokens_estimate} input tokens, ${report.output_tokens_estimate} output tokens, ${usd(report.usd_estimate)}` +
      (report.budget_usd !== null ? `, budget ${usd(report.budget_usd)}` : ''),
  );
  if (report.dry_run) return;
  io.out(`${TAG}   judged ${report.judged}, flagged ${report.flagged}, not checked ${report.not_checked}, spent ${usd(report.usd_spent)}`);
  for (const [reason, count] of Object.entries(report.not_checked_by_reason ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    io.out(`${TAG}   not checked ${reason}: ${count}`);
  }
  if (report.stopped_at_budget) io.out(`${TAG} stopped at the budget; continue with --resume and a budget`);
}

/**
 * The CLI body: parse, resolve the tenant, evaluate the gate, print the report, then stop or spend. Exit codes: 0 done, 1 failed,
 * 2 report only, 3 stopped at the budget, 64 usage or refused. Output carries the tenant-key hash prefix, reason codes and counts only.
 * The environment must already be loaded.
 */
export async function main(
  argv: string[] = process.argv.slice(2),
  io: CliIo = consoleIo,
  signal: AbortSignal = new AbortController().signal,
  injected?: VerdictCliDeps,
): Promise<number> {
  const parsed = parseVerdictArgs(argv);
  if (!parsed.ok) return usage(io, parsed.error);
  try {
    const cli = injected ?? (await defaultDeps());
    const scoped = await cli.resolveScope(parsed.tenantKey, signal);
    if (!scoped.ok) return refused(io, scoped.reason);
    const deps = cli.backfillDeps();
    const gate = cli.gate(deps);
    if (!gate.allowed) return refused(io, gate.reason);

    const planned = await cli.plan({ scope: scoped.scope, signal }, deps);
    if (!planned.ok) return refused(io, planned.reason);
    printReport(io, planned.report);
    if (planned.report.chunks_total === 0) {
      io.out(`${TAG} the tenant has no chunks in scope: nothing to judge`);
      return 2;
    }
    if (parsed.dryRun) return 2;
    if (parsed.budgetUsd === null) {
      io.out(`${TAG} no --budget given: stopping after the report`);
      return 2;
    }
    if (planned.report.usd_estimate === 'not_provided') return refused(io, 'price_not_provided');

    const result = await cli.run({ scope: scoped.scope, budgetUsd: parsed.budgetUsd, resume: parsed.resume, signal }, deps);
    if (!result.ok) return refused(io, result.reason);
    printReport(io, result.report);
    if (result.report.stopped_at_budget) return 3;
    const reasons = result.report.not_checked_by_reason ?? {};
    if (signal.aborted || (reasons.aborted ?? 0) > 0) {
      io.err(`${TAG} interrupted; continue with --resume`);
      return 1;
    }
    if ((reasons.store_unavailable ?? 0) > 0) {
      io.err(`${TAG} failed: store_unavailable`);
      return 1;
    }
    return 0;
  } catch (error) {
    if (signal.aborted) {
      io.err(`${TAG} interrupted; continue with --resume`);
      return 1;
    }
    io.err(`${TAG} failed: ${error instanceof Error ? error.name : 'unknown error'}`);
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
      console.error(`${TAG} failed`, error instanceof Error ? { error: error.name } : { error: 'unknown' });
      process.exit(1);
    },
  );
}
