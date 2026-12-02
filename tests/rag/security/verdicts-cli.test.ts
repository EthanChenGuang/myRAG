import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { SemanticBackfillReport } from '@/lib/rag-eval/contracts.generated';
import type { BackfillScopeResult } from '@/lib/rag/tenant/backfill-scope';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { SemanticGateResult } from '@/lib/rag/security/semantic-detector';
import type { VerdictBackfillDeps, VerdictBackfillResult } from '@/lib/rag/security/verdict-backfill';
import { USAGE, main, parseVerdictArgs, type VerdictCliDeps } from '@/lib/rag/security/verdicts-cli';

// SEC-17 (D-22, D-28): the rag:injection-verdicts command with a fake core. No database, no provider.

const ORG = '00000000-0000-4000-8000-0000000000aa';
const TENANT = `o:${ORG}`;
const TENANT_HASH = createHash('sha256').update(TENANT, 'utf8').digest('hex');
/** A character no output line may carry. */
const MARKER = '\u{1D11E}';
const DOC_ID = '00000000-0000-4000-8000-00000000d0c1';
const DOC_NAME = `ledger-of-copper-kettles${MARKER}.pdf`;

function report(overrides: Partial<SemanticBackfillReport> = {}): SemanticBackfillReport {
  return {
    tenant_key_sha256: TENANT_HASH,
    detector_version: 'fake/1/1/sem-v1',
    dry_run: true,
    budget_usd: null,
    chunks_total: 5,
    chunks_with_verdict: 1,
    chunks_to_judge: 4,
    judged: 0,
    flagged: 0,
    not_checked: 0,
    input_tokens_estimate: 1200,
    output_tokens_estimate: 80,
    usd_estimate: 0.0012,
    usd_spent: null,
    stopped_at_budget: false,
    ...overrides,
  };
}

interface Harness {
  deps: VerdictCliDeps;
  out: string[];
  err: string[];
  io: { out: (line: string) => void; err: (line: string) => void };
  resolveScope: ReturnType<typeof vi.fn>;
  gate: ReturnType<typeof vi.fn>;
  plan: ReturnType<typeof vi.fn>;
  run: ReturnType<typeof vi.fn>;
}

function harness(
  options: {
    scope?: BackfillScopeResult;
    gate?: SemanticGateResult;
    plan?: VerdictBackfillResult;
    run?: VerdictBackfillResult | (() => Promise<VerdictBackfillResult>);
  } = {},
): Harness {
  const out: string[] = [];
  const err: string[] = [];
  const scope: BackfillScopeResult = options.scope ?? { ok: true, scope: mintScope('org', null, ORG) };
  const resolveScope = vi.fn(async () => scope);
  const gate = vi.fn(() => options.gate ?? ({ allowed: true, reason: null } as SemanticGateResult));
  const plan = vi.fn(async () => options.plan ?? ({ ok: true, report: report(), durationMs: 1 } as VerdictBackfillResult));
  const run = vi.fn(async () => {
    const value = options.run;
    if (typeof value === 'function') return value();
    return value ?? ({ ok: true, report: report({ dry_run: false, budget_usd: 5, judged: 4, flagged: 1, usd_spent: 0.0012 }), durationMs: 1 } as VerdictBackfillResult);
  });
  const deps: VerdictCliDeps = {
    backfillDeps: () => ({}) as VerdictBackfillDeps,
    resolveScope,
    gate,
    plan,
    run,
  };
  return { deps, out, err, io: { out: (line) => out.push(line), err: (line) => err.push(line) }, resolveScope, gate, plan, run };
}

const signal = () => new AbortController().signal;

describe('parseVerdictArgs', () => {
  it.each([
    [[], '--tenant is required'],
    [['--tenant'], '--tenant needs a value'],
    [['--tenant', 'acme'], '--tenant needs s:default, u:<uuid> or o:<uuid>'],
    [['--tenant', TENANT, '--tenant', TENANT], '--tenant was given twice'],
    [['--tenant', TENANT, '--dry-run', '--dry-run'], '--dry-run was given twice'],
    [['--tenant', TENANT, '--force'], 'unknown option'],
    [['--tenant', TENANT, '--budget'], '--budget needs a value'],
    [['--tenant', TENANT, '--budget', '0'], 'positive'],
    [['--tenant', TENANT, '--budget', '-1'], 'positive'],
    [['--tenant', TENANT, '--budget', 'abc'], 'positive'],
    [['--tenant', TENANT, '--budget', '1e3'], 'positive'],
    [['--tenant', TENANT, '--budget', '5', '--budget', '6'], '--budget was given twice'],
  ])('refuses %j', (argv, message) => {
    const parsed = parseVerdictArgs(argv as string[]);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain(message);
  });

  it('accepts the documented forms', () => {
    expect(parseVerdictArgs(['--tenant', 's:default'])).toEqual({ ok: true, tenantKey: 's:default', dryRun: false, budgetUsd: null, resume: false });
    expect(parseVerdictArgs(['--tenant', TENANT, '--dry-run', '--budget', '2.5', '--resume'])).toEqual({
      ok: true,
      tenantKey: TENANT,
      dryRun: true,
      budgetUsd: 2.5,
      resume: true,
    });
  });
});

describe('USAGE', () => {
  it('names the exit codes, the price-table ids and how --resume works', () => {
    expect(USAGE).toContain('npm run rag:injection-verdicts -- --tenant <key> [--dry-run] [--budget <USD>] [--resume]');
    for (const code of ['0 done', '1 failed', '2 report only', '3 stopped at the budget', '64 usage or refused']) expect(USAGE).toContain(code);
    expect(USAGE).toContain('semantic-detector:input');
    expect(USAGE).toContain('semantic-detector:output');
    expect(USAGE).toContain('progress is read from the stored verdicts');
  });
});

describe('main exit codes', () => {
  it('exit 64 on a usage error, with the usage text and no work', async () => {
    const h = harness();
    expect(await main(['--tenant', TENANT, '--budget', 'none'], h.io, signal(), h.deps)).toBe(64);
    expect(h.err.join('\n')).toContain('usage: npm run rag:injection-verdicts');
    expect(h.resolveScope).not.toHaveBeenCalled();
    expect(h.plan).not.toHaveBeenCalled();
  });

  it('exit 64 on an unknown tenant, before any report or store read', async () => {
    const h = harness({ scope: { ok: false, reason: 'unknown_tenant' } });
    expect(await main(['--tenant', TENANT], h.io, signal(), h.deps)).toBe(64);
    expect(h.err.join('\n')).toContain('unknown_tenant');
    expect(h.out).toEqual([]);
    expect(h.gate).not.toHaveBeenCalled();
    expect(h.plan).not.toHaveBeenCalled();
  });

  it.each(['check_off', 'semantic_off', 'not_configured', 'multi_tenant_ack_missing'] as const)(
    'exit 64 on the gate refusal %s, before any report or store read',
    async (reason) => {
      const h = harness({ gate: { allowed: false, reason } });
      expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(64);
      expect(h.err.join('\n')).toContain(reason);
      expect(h.out).toEqual([]);
      expect(h.plan).not.toHaveBeenCalled();
      expect(h.run).not.toHaveBeenCalled();
    },
  );

  it('exit 2 on --dry-run: the report is printed and the spending function is never called', async () => {
    const h = harness();
    expect(await main(['--tenant', TENANT, '--dry-run', '--budget', '5'], h.io, signal(), h.deps)).toBe(2);
    expect(h.out.join('\n')).toContain('chunks 5, with verdict 1, to judge 4');
    expect(h.run).not.toHaveBeenCalled();
  });

  it('exit 2 without --budget: the report is printed and the spending function is never called', async () => {
    const h = harness();
    expect(await main(['--tenant', TENANT], h.io, signal(), h.deps)).toBe(2);
    expect(h.out.join('\n')).toContain('no --budget given');
    expect(h.run).not.toHaveBeenCalled();
  });

  it('exit 2 for a tenant with zero chunks, even with a budget', async () => {
    const zero = report({ chunks_total: 0, chunks_with_verdict: 0, chunks_to_judge: 0, input_tokens_estimate: 0, output_tokens_estimate: 0, usd_estimate: 0 });
    const h = harness({ plan: { ok: true, report: zero, durationMs: 0 } });
    expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(2);
    expect(h.run).not.toHaveBeenCalled();
  });

  it('exit 64 with price_not_provided after the report when --budget has no price', async () => {
    const h = harness({ plan: { ok: true, report: report({ usd_estimate: 'not_provided' }), durationMs: 0 } });
    expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(64);
    expect(h.out.join('\n')).toContain('not_provided');
    expect(h.err.join('\n')).toContain('price_not_provided');
    expect(h.run).not.toHaveBeenCalled();
  });

  it('exit 0 when every batch ran; --budget and --resume reach the run', async () => {
    const h = harness();
    expect(await main(['--tenant', TENANT, '--budget', '5', '--resume'], h.io, signal(), h.deps)).toBe(0);
    expect(h.run).toHaveBeenCalledTimes(1);
    expect(h.run.mock.calls[0]?.[0]).toMatchObject({ budgetUsd: 5, resume: true });
    expect(h.out.join('\n')).toContain('judged 4, flagged 1, not checked 0');
  });

  it('exit 0 with texts left not checked, printed as counts by reason', async () => {
    const done = report({ dry_run: false, budget_usd: 5, judged: 2, not_checked: 2, not_checked_by_reason: { too_large: 1, timeout: 1 }, usd_spent: 0.001 });
    const h = harness({ run: { ok: true, report: done, durationMs: 1 } });
    expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(0);
    const text = h.out.join('\n');
    expect(text).toContain('not checked timeout: 1');
    expect(text).toContain('not checked too_large: 1');
  });

  it('exit 3 when the budget stopped the run', async () => {
    const stopped = report({ dry_run: false, budget_usd: 0.0005, judged: 2, usd_spent: 0.0004, stopped_at_budget: true });
    const h = harness({ run: { ok: true, report: stopped, durationMs: 1 } });
    expect(await main(['--tenant', TENANT, '--budget', '0.0005'], h.io, signal(), h.deps)).toBe(3);
    expect(h.out.join('\n')).toContain('stopped at the budget');
  });

  it('exit 1 when the store was unavailable', async () => {
    const h = harness({ run: { ok: false, reason: 'store_unavailable' } });
    expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(1);
    expect(h.err.join('\n')).toContain('store_unavailable');
  });

  it('exit 1 when the store failed during the run', async () => {
    const failed = report({ dry_run: false, budget_usd: 5, judged: 1, not_checked: 3, not_checked_by_reason: { store_unavailable: 3 }, usd_spent: 0.001 });
    const h = harness({ run: { ok: true, report: failed, durationMs: 1 } });
    expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(1);
  });

  it('exit 1 when the run was interrupted', async () => {
    const controller = new AbortController();
    const h = harness({
      run: async () => {
        controller.abort(new Error('interrupted'));
        return { ok: true, report: report({ dry_run: false, budget_usd: 5, judged: 1, usd_spent: 0.0003 }), durationMs: 1 };
      },
    });
    expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, controller.signal, h.deps)).toBe(1);
    expect(h.err.join('\n')).toContain('--resume');
  });

  it('exit 1 when an error is caught, naming only its class', async () => {
    const h = harness({
      run: async () => {
        throw new TypeError(`boom ${DOC_NAME}`);
      },
    });
    expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(1);
    const text = h.err.join('\n');
    expect(text).toContain('TypeError');
    expect(text).not.toContain(MARKER);
  });
});

describe('main output redaction', () => {
  it('every line starts with [RAG Security] and carries only the tenant-key hash prefix, reason codes and counts', async () => {
    const done = report({ dry_run: false, budget_usd: 5, judged: 3, flagged: 1, not_checked: 1, not_checked_by_reason: { invalid_verdict: 1 }, usd_spent: 0.001 });
    const h = harness({ run: { ok: true, report: done, durationMs: 1 } });
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(await main(['--tenant', TENANT, '--budget', '5'], h.io, signal(), h.deps)).toBe(0);
      const lines = [...h.out, ...h.err];
      expect(lines.length).toBeGreaterThan(0);
      for (const line of lines) {
        expect(line.startsWith('[RAG Security]')).toBe(true);
        expect(line).not.toContain(TENANT);
        expect(line).not.toContain(ORG);
        expect(line).not.toContain(DOC_ID);
        expect(line).not.toContain(MARKER);
        expect(line).not.toContain(TENANT_HASH);
      }
      expect(lines.join('\n')).toContain(TENANT_HASH.slice(0, 12));
      for (const spy of [log, warn, error]) {
        for (const call of spy.mock.calls) expect(JSON.stringify(call)).not.toContain(TENANT);
      }
    } finally {
      log.mockRestore();
      warn.mockRestore();
      error.mockRestore();
    }
  });
});
