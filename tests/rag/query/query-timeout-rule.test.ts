import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { summarizeQueryLlmCalls, type QueryLlmCallRecord, type QueryLlmStats } from '../../../eval/harness/query-llm-stats.mts';
import {
  completionShare,
  decideQueryTimeouts,
  LatencyBudgetsFragmentSchema,
  pairShare,
  proposeQueryTimeouts,
  QUERY_TIMEOUT_RULE,
  QueryTimeoutRuleError,
  runQueryTimeoutRule,
  transformTimeoutMs,
  type QueryTimeoutProposal,
} from '../../../eval/harness/query-timeout-rule.mts';

const MODEL = 'openai/gpt-4.1-nano';
const REGION = 'dub1';
const OPTIONS = ['keep_2000', 'one_step', 'two_step'] as const;
const TRANSFORMS = ['condense', 'translate', 'decompose', 'expand'] as const;
type Transform = (typeof TRANSFORMS)[number];
// The budgets file as it stood when the rule was registered (pre-A-12); the live file has moved, which propose refuses.
const BUDGETS = path.resolve(__dirname, '../../fixtures/query-timeout-rule/latency-budgets-pre-a12.json');
const SHA = /^[a-f0-9]{64}$/;

let spies: MockInstance[] = [];
let tmp = '';

beforeEach(() => {
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'query-timeout-rule-'));
});

afterEach(() => {
  for (const spy of spies) spy.mockRestore();
  fs.rmSync(tmp, { recursive: true, force: true });
});

function consoleText(): string {
  return spies.flatMap((spy) => spy.mock.calls.map((call) => call.map((value) => String(value)).join(' '))).join('\n');
}

type Shape = { p50: number; p95: number; ok?: number; timeout?: number; error?: number; region?: string };

/** Three warm-up calls (dropped), then `ok` calls whose nearest-rank p50 and p95 are the given values, then the failed calls. */
function transformCalls(transform: string, shape: Shape, model = MODEL): QueryLlmCallRecord[] {
  const ok = shape.ok ?? 200;
  const i50 = Math.ceil(0.5 * ok) - 1;
  const i95 = Math.ceil(0.95 * ok) - 1;
  const region = shape.region ?? REGION;
  const rows: QueryLlmCallRecord[] = [];
  let seq = 0;
  const push = (wall: number, outcome: QueryLlmCallRecord['outcome']): void => {
    rows.push({ seq: seq++, transform, model, wall_ms: wall, input_tokens: outcome === 'ok' ? 100 : null, output_tokens: outcome === 'ok' ? 20 : null, outcome, region });
  };
  for (let i = 0; i < 3; i += 1) push(5000, 'ok');
  for (let i = 0; i < ok; i += 1) push(i <= i50 ? shape.p50 : i <= i95 ? shape.p95 : shape.p95 + 50, 'ok');
  for (let i = 0; i < (shape.timeout ?? 0); i += 1) push(9000, 'timeout');
  for (let i = 0; i < (shape.error ?? 0); i += 1) push(30, 'error');
  return rows;
}

const WORKED: Record<Transform, Shape> = {
  condense: { p50: 950, p95: 1750 },
  translate: { p50: 900, p95: 1650 },
  decompose: { p50: 1250, p95: 1990 },
  expand: { p50: 1100, p95: 1370 },
};

function callsFor(shapes: Partial<Record<Transform, Shape>>): QueryLlmCallRecord[] {
  return TRANSFORMS.flatMap((transform) => (shapes[transform] ? transformCalls(transform, shapes[transform]!) : []));
}

function statsFor(calls: readonly QueryLlmCallRecord[], region: string | null = REGION): QueryLlmStats {
  const summary = summarizeQueryLlmCalls(calls, { limits: [], dropFirst: 3 });
  return {
    schema_version: 1,
    tool: 'query-llm-stats',
    inputs: { calls_sha256: 'a'.repeat(64), calls_count: calls.length },
    drop_first: 3,
    region,
    limits: [],
    by_model: summary.by_model,
  };
}

function propose(shapes: Partial<Record<Transform, Shape>>): QueryTimeoutProposal {
  const calls = callsFor(shapes);
  return proposeQueryTimeouts({ stats: statsFor(calls), stats_sha256: 'b'.repeat(64), calls }, MODEL);
}

/** p95 values whose R1 timeouts are the given values (floors 600, 600, 800, 700; up50(1.10 * p95)). */
function shapesForTimeouts(condense: number, translate: number, decompose: number, expand: number): Record<Transform, Shape> {
  const p95For = (timeout: number): number => Math.floor((timeout * 100) / 110);
  return {
    condense: { p50: 400, p95: p95For(condense) },
    translate: { p50: 400, p95: p95For(translate) },
    decompose: { p50: 400, p95: p95For(decompose) },
    expand: { p50: 400, p95: p95For(expand) },
  };
}

function writeJsonl(name: string, rows: readonly unknown[]): string {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
  return file;
}

/** Writes the calls and a statistics file made by the 06-48 tool from them (drop-first 3). */
async function statsFiles(calls: readonly QueryLlmCallRecord[]): Promise<{ calls: string; stats: string }> {
  const { runQueryLlmStats } = await import('../../../eval/harness/query-llm-stats.mts');
  const callsFile = writeJsonl('calls.jsonl', calls);
  const statsFile = path.join(tmp, 'stats.json');
  expect(runQueryLlmStats(['--calls', callsFile, '--drop-first', '3', '--out', statsFile])).toBe(0);
  return { calls: callsFile, stats: statsFile };
}

function proposeArgs(files: { calls: string; stats: string }, out: string, budgets = BUDGETS): string[] {
  return ['propose', '--stats', files.stats, '--calls', files.calls, '--model', MODEL, '--budgets', budgets, '--out', out];
}

function strings(value: unknown, into: string[] = []): string[] {
  if (typeof value === 'string') into.push(value);
  else if (Array.isArray(value)) for (const entry of value) strings(entry, into);
  else if (value && typeof value === 'object') for (const entry of Object.values(value)) strings(entry, into);
  return into;
}

function keys(value: unknown, into: string[] = []): string[] {
  if (Array.isArray(value)) for (const entry of value) keys(entry, into);
  else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      into.push(key);
      keys(entry, into);
    }
  }
  return into;
}

describe('QUERY_TIMEOUT_RULE', () => {
  test('the frozen parameters of rule version 1', () => {
    expect(Object.isFrozen(QUERY_TIMEOUT_RULE)).toBe(true);
    expect(QUERY_TIMEOUT_RULE).toEqual({
      version: 1,
      margin: 1.1,
      rounding_ms: 50,
      ceiling_ms: 2500,
      floors_ms: { condense: 600, translate: 600, decompose: 800, expand: 700 },
      semantic_cache_ms: 150,
      non_query_allowance_ms: 800,
      today_query_budget_ms: 1200,
      today_pre_generation_p95_ms: 2000,
      min_ok_calls: 200,
      max_failed_share: 0.05,
      warmup_drop: 3,
      region: 'dub1',
      hyde_ms: 900,
      kb_shares_timeout_cap_ms: 600,
    });
  });
});

describe('R1 per-transform timeout', () => {
  test('R1: container p95 1750, 1650, 1990, 1370 give 1950, 1850, 2200, 1550', () => {
    expect(transformTimeoutMs(1750, 600)).toEqual({ ms: 1950, ceiling_bound: false });
    expect(transformTimeoutMs(1650, 600)).toEqual({ ms: 1850, ceiling_bound: false });
    expect(transformTimeoutMs(1990, 800)).toEqual({ ms: 2200, ceiling_bound: false });
    expect(transformTimeoutMs(1370, 700)).toEqual({ ms: 1550, ceiling_bound: false });
  });

  test('R1: a p95 of 300 ms gives the floor', () => {
    expect(transformTimeoutMs(300, 600)).toEqual({ ms: 600, ceiling_bound: false });
    expect(transformTimeoutMs(300, 800)).toEqual({ ms: 800, ceiling_bound: false });
  });

  test('R1: a p95 of 2400 ms gives 2500 ms with ceiling_bound true', () => {
    expect(transformTimeoutMs(2400, 600)).toEqual({ ms: 2500, ceiling_bound: true });
    expect(transformTimeoutMs(2272, 600)).toEqual({ ms: 2500, ceiling_bound: false });
  });

  test('R1: integer arithmetic, 1000 ms gives 1100 and 1001 ms gives 1150; a fractional p95 is rounded up first', () => {
    expect(transformTimeoutMs(1000, 600)).toEqual({ ms: 1100, ceiling_bound: false });
    expect(transformTimeoutMs(1001, 600)).toEqual({ ms: 1150, ceiling_bound: false });
    expect(transformTimeoutMs(999.2, 600)).toEqual({ ms: 1100, ceiling_bound: false });
    expect(transformTimeoutMs(1000.1, 600)).toEqual({ ms: 1150, ceiling_bound: false });
  });

  test('R1: the proposal flags a bound ceiling and gives the share of measured calls within 2500 ms', () => {
    const proposal = propose({ ...WORKED, decompose: { p50: 1250, p95: 2400, ok: 200, timeout: 5 } });
    expect(proposal.timeouts_ms.decompose).toBe(2500);
    expect(proposal.ceiling_bound).toEqual({ condense: false, translate: false, decompose: true, expand: false });
    // 190 ok calls at or below 2400 ms, 10 at 2450 ms, 5 timeouts: 200 of 205 sent calls within 2500 ms.
    expect(proposal.share_within_ceiling.decompose).toBeCloseTo(200 / 205, 6);
    expect(proposal.share_within_ceiling.condense).toBeNull();
  });
});

describe('R2, R3 worked example (06-46 container values, an illustration)', () => {
  test('worked example: timeouts, group cap, the three options and fit', () => {
    const proposal = propose(WORKED);
    expect(proposal.timeouts_ms).toEqual({ condense: 1950, translate: 1850, decompose: 2200, expand: 1550 });
    expect(proposal.group_cap_ms).toBe(2200);

    const one = proposal.options.one_step;
    expect(one.query_budget_ms).toBe(2350);
    expect(one.group_deadline_cap_ms).toBe(2200);
    expect(one.timeouts_ms).toEqual({ condense: 1950, translate: 1850, decompose: 2200, expand: 1550 });
    expect(one.pre_generation_p95_ms).toBe(3150);

    const two = proposal.options.two_step;
    expect(two.query_budget_ms).toBe(4300);
    expect(two.group_deadline_cap_ms).toBe(2200);
    expect(two.timeouts_ms).toEqual({ condense: 1950, translate: 1850, decompose: 2200, expand: 1550 });
    expect(two.pre_generation_p95_ms).toBe(5100);

    const keep = proposal.options.keep_2000;
    expect(keep.query_budget_ms).toBe(1200);
    expect(keep.group_deadline_cap_ms).toBe(1050);
    expect(keep.timeouts_ms).toEqual({ condense: 1050, translate: 1050, decompose: 1050, expand: 1050 });
    expect(keep.pre_generation_p95_ms).toBe(2000);

    expect(proposal.fit).toBe(false);
    expect(proposal.selected).toBeNull();

    expect(one.latency_budgets).toEqual({
      stages: { condense: 1750, translate: 1650, decompose: 2000, expand: 1400 },
      groups_query: { p50_ms: 950, p95_ms: 2350 },
      pre_generation_p95_ms: 3150,
      total_p95_ms: 3150,
    });
    expect(keep.latency_budgets).toEqual({
      stages: { condense: 1050, translate: 1050, decompose: 1050, expand: 1050 },
      groups_query: { p50_ms: 950, p95_ms: 1200 },
      pre_generation_p95_ms: 2000,
      total_p95_ms: 2000,
    });
    expect(two.latency_budgets.groups_query).toEqual({ p50_ms: 950, p95_ms: 4300 });
    expect(proposal.measured.condense).toEqual({ n: 200, ok: 200, p50_ms: 950, p95_ms: 1750 });
    expect(proposal.region).toBe('dub1');
    expect(proposal.model).toBe(MODEL);
    expect(proposal.hyde).toEqual({ timeout_ms: 900, measured: false, note: 'not_measured_expected_timeout_with_default_model' });
  });
});

describe('R4 fit', () => {
  test('R4: timeouts 900, 900, 1000, 950 fit today\'s budget and the rule selects keep_2000 with the timeouts uncut', () => {
    const proposal = propose(shapesForTimeouts(900, 900, 1000, 950));
    expect(proposal.timeouts_ms).toEqual({ condense: 900, translate: 900, decompose: 1000, expand: 950 });
    expect(proposal.group_cap_ms).toBe(1000);
    expect(proposal.fit).toBe(true);
    expect(proposal.selected).toBe('keep_2000');
    expect(proposal.options.keep_2000.timeouts_ms).toEqual({ condense: 900, translate: 900, decompose: 1000, expand: 950 });
    expect(proposal.options.keep_2000.group_deadline_cap_ms).toBe(1000);
  });

  test('R4: a group cap of 1100 ms does not fit and nothing is selected', () => {
    const proposal = propose(shapesForTimeouts(900, 900, 1100, 950));
    expect(proposal.group_cap_ms).toBe(1100);
    expect(proposal.fit).toBe(false);
    expect(proposal.selected).toBeNull();
  });

  test('R4: exactly 1050 fits, 1100 does not', () => {
    const at = propose(shapesForTimeouts(1050, 900, 1000, 950));
    expect(at.timeouts_ms.condense).toBe(1050);
    expect(at.fit).toBe(true);
    expect(at.selected).toBe('keep_2000');
    const above = propose(shapesForTimeouts(1100, 900, 1000, 950));
    expect(above.timeouts_ms.condense).toBe(1100);
    expect(above.fit).toBe(false);
  });
});

describe('R5 latency-budgets numbers', () => {
  test('R5: p50 never exceeds p95, a stage never exceeds its effective timeout, every block validates as a LatencyBudgets fragment', () => {
    const cases = [
      propose(WORKED),
      propose(shapesForTimeouts(900, 900, 1000, 950)),
      propose({ ...WORKED, condense: { p50: 1400, p95: 1450 }, translate: { p50: 1500, p95: 1550 } }),
    ];
    for (const proposal of cases) {
      for (const option of OPTIONS) {
        const block = proposal.options[option];
        expect(block.latency_budgets.groups_query.p50_ms).toBeLessThanOrEqual(block.latency_budgets.groups_query.p95_ms);
        for (const transform of TRANSFORMS) {
          expect(block.latency_budgets.stages[transform]).toBeLessThanOrEqual(block.timeouts_ms[transform]);
          expect(block.latency_budgets.stages[transform]).toBeGreaterThan(0);
        }
        expect(LatencyBudgetsFragmentSchema.safeParse(block.latency_budgets).success).toBe(true);
      }
    }
    // keep_2000 with p50 1500 above the 1200 budget: p50 is cut to the budget.
    expect(cases[2]!.options.keep_2000.latency_budgets.groups_query).toEqual({ p50_ms: 1200, p95_ms: 1200 });
    const bad = { ...cases[0]!.options.one_step.latency_budgets, groups_query: { p50_ms: 3000, p95_ms: 2000 } };
    expect(LatencyBudgetsFragmentSchema.safeParse(bad).success).toBe(false);
    const zero = { ...cases[0]!.options.one_step.latency_budgets, stages: { condense: 0, translate: 1, decompose: 1, expand: 1 } };
    expect(LatencyBudgetsFragmentSchema.safeParse(zero).success).toBe(false);
  });
});

describe('R6 completion shares', () => {
  function call(seq: number, wall: number, outcome: QueryLlmCallRecord['outcome'], transform = 'condense'): QueryLlmCallRecord {
    return { seq, transform, model: MODEL, wall_ms: wall, input_tokens: null, output_tokens: null, outcome, region: REGION };
  }

  test('R6: 10 condense calls, 6 ok within the limit, 2 ok above it, 2 timeouts, give 0.6', () => {
    const calls = [
      ...[100, 200, 300, 400, 500, 600].map((wall, index) => call(index, wall, 'ok')),
      call(6, 601, 'ok'),
      call(7, 900, 'ok'),
      call(8, 600, 'timeout'),
      call(9, 600, 'timeout'),
      call(10, 0, 'capped'),
    ];
    expect(completionShare(calls, 600)).toBe(0.6);
  });

  test('R6: the pair share counts a pair only when condense is within its limit and the sum is within budget minus 150', () => {
    const condense = [call(0, 300, 'ok'), call(1, 700, 'ok'), call(2, 300, 'timeout')];
    const translate = [call(0, 400, 'ok', 'translate'), call(1, 600, 'ok', 'translate'), call(2, 100, 'error', 'translate')];
    // limits: condense 600, translate 1000, budget 1200 (sum at most 1050).
    // pairs (300,400)=700 yes, (300,600)=900 yes, (300,error) no, (700,*) condense above its limit, (timeout,*) no.
    expect(pairShare(condense, translate, { condenseLimitMs: 600, translateLimitMs: 1000, queryBudgetMs: 1200 })).toBeCloseTo(2 / 9, 6);
    // a smaller budget: 900 - 150 = 750, so only (300,400) counts.
    expect(pairShare(condense, translate, { condenseLimitMs: 600, translateLimitMs: 1000, queryBudgetMs: 900 })).toBeCloseTo(1 / 9, 6);
    // a condense limit of 800 lets (700,*) in, but 700 + 400 = 1100 exceeds 1050.
    expect(pairShare(condense, translate, { condenseLimitMs: 800, translateLimitMs: 1000, queryBudgetMs: 1200 })).toBeCloseTo(2 / 9, 6);
  });

  test('R6: the proposal carries one share per transform and the follow-up pair share for every option', () => {
    const proposal = propose(WORKED);
    for (const option of OPTIONS) {
      const shares = proposal.options[option].completion_share;
      expect(Object.keys(shares)).toEqual(['condense', 'translate', 'decompose', 'expand', 'condense_then_translate']);
      for (const value of Object.values(shares)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
    // keep_2000 cuts every timeout to 1050: only the 100 condense calls at 950 ms fit.
    expect(proposal.options.keep_2000.completion_share.condense).toBe(0.5);
    expect(proposal.options.one_step.completion_share.condense).toBe(1);
    expect(proposal.options.two_step.completion_share.condense_then_translate).toBe(1);
    // one_step: condense 950 + translate 900 = 1850 <= 2200 counts; anything with a 1750 or 1800 condense call does not fit 2200 with a 900 translate call.
    expect(proposal.options.one_step.completion_share.condense_then_translate).toBeCloseTo(0.5 * 0.5, 6);
  });
});

describe('input requirements (exit 3, measurement_insufficient)', () => {
  async function expectInsufficient(calls: QueryLlmCallRecord[], transform: string): Promise<void> {
    const files = await statsFiles(calls);
    const out = path.join(tmp, 'proposal.json');
    expect(runQueryTimeoutRule(proposeArgs(files, out))).toBe(3);
    expect(fs.existsSync(out)).toBe(false);
    expect(consoleText()).toContain('measurement_insufficient');
    expect(consoleText()).toContain(transform);
  }

  test('199 ok calls for one transform', async () => {
    await expectInsufficient(callsFor({ ...WORKED, expand: { p50: 1100, p95: 1370, ok: 199 } }), 'expand');
  });

  test('an error share of 6% (15 of 250 sent calls); 5% exactly is accepted', async () => {
    await expectInsufficient(callsFor({ ...WORKED, translate: { p50: 900, p95: 1650, ok: 235, error: 10, timeout: 5 } }), 'translate');
    const calls = callsFor({ ...WORKED, translate: { p50: 900, p95: 1650, ok: 247, error: 13 } });
    expect(() => proposeQueryTimeouts({ stats: statsFor(calls), stats_sha256: 'b'.repeat(64), calls }, MODEL)).not.toThrow();
  });

  test('a missing transform', async () => {
    await expectInsufficient(callsFor({ condense: WORKED.condense, translate: WORKED.translate, expand: WORKED.expand }), 'decompose');
  });

  test('a region other than dub1', async () => {
    const calls = TRANSFORMS.flatMap((transform) => transformCalls(transform, { ...WORKED[transform], region: 'zz9' }));
    await expectInsufficient(calls, 'condense');
  });

  test('the pure function throws a typed error with exit 3 and the transform name', () => {
    const calls = callsFor({ ...WORKED, decompose: { p50: 1250, p95: 1990, ok: 199 } });
    let caught: unknown = null;
    try {
      proposeQueryTimeouts({ stats: statsFor(calls), stats_sha256: 'b'.repeat(64), calls }, MODEL);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(QueryTimeoutRuleError);
    expect((caught as QueryTimeoutRuleError).exitCode).toBe(3);
    expect((caught as QueryTimeoutRuleError).code).toBe('measurement_insufficient');
    expect((caught as QueryTimeoutRuleError).transform).toBe('decompose');
  });
});

describe('budgets_moved (exit 2)', () => {
  test('a budgets file whose pre_generation.chat.p95_ms is not 2000, or whose chat query group p95 is not 1200, is refused', async () => {
    const files = await statsFiles(callsFor(WORKED));
    const base = JSON.parse(fs.readFileSync(BUDGETS, 'utf8'));
    const moved1 = structuredClone(base);
    moved1.pre_generation.chat.p95_ms = 2500;
    const moved2 = structuredClone(base);
    moved2.profiles.chat.groups.query.p95_ms = 1300;
    for (const [index, moved] of [moved1, moved2].entries()) {
      const file = path.join(tmp, `budgets-${index}.json`);
      fs.writeFileSync(file, JSON.stringify(moved));
      const out = path.join(tmp, `proposal-${index}.json`);
      expect(runQueryTimeoutRule(proposeArgs(files, out, file))).toBe(2);
      expect(fs.existsSync(out)).toBe(false);
    }
    expect(consoleText()).toContain('budgets_moved');
  });

  test('a calls file that is not the one the statistics were made from is refused', async () => {
    const files = await statsFiles(callsFor(WORKED));
    const other = writeJsonl('other.jsonl', callsFor({ ...WORKED, expand: { p50: 1100, p95: 1400 } }));
    const out = path.join(tmp, 'proposal.json');
    expect(runQueryTimeoutRule(proposeArgs({ calls: other, stats: files.stats }, out))).toBe(2);
    expect(fs.existsSync(out)).toBe(false);
  });
});

describe('decide', () => {
  async function proposalFile(shapes: Record<Transform, Shape>): Promise<string> {
    const files = await statsFiles(callsFor(shapes));
    const out = path.join(tmp, 'proposal.json');
    expect(runQueryTimeoutRule(proposeArgs(files, out))).toBe(0);
    return out;
  }

  test('decide: --selected-by rule with an option the proposal did not select exits 2', async () => {
    const fitFile = await proposalFile(shapesForTimeouts(900, 900, 1000, 950));
    const out = path.join(tmp, 'decision.json');
    expect(runQueryTimeoutRule(['decide', '--proposal', fitFile, '--option', 'one_step', '--selected-by', 'rule', '--out', out])).toBe(2);
    expect(fs.existsSync(out)).toBe(false);
    expect(runQueryTimeoutRule(['decide', '--proposal', fitFile, '--option', 'keep_2000', '--selected-by', 'rule', '--out', out])).toBe(0);

    const unfit = JSON.parse(fs.readFileSync(await proposalFile(WORKED), 'utf8')) as QueryTimeoutProposal;
    for (const option of OPTIONS) expect(() => decideQueryTimeouts(unfit, option, 'rule')).toThrow(QueryTimeoutRuleError);
  });

  test('decide: --selected-by owner accepts any of the three options; apply equals the option numbers and the fixed constants', async () => {
    const file = await proposalFile(WORKED);
    const bytes = fs.readFileSync(file);
    const proposal = JSON.parse(bytes.toString('utf8')) as QueryTimeoutProposal;
    const proposalSha = crypto.createHash('sha256').update(bytes).digest('hex');
    for (const option of OPTIONS) {
      const out = path.join(tmp, `decision-${option}.json`);
      expect(runQueryTimeoutRule(['decide', '--proposal', file, '--option', option, '--selected-by', 'owner', '--out', out])).toBe(0);
      const decision = JSON.parse(fs.readFileSync(out, 'utf8'));
      const block = proposal.options[option];
      expect(decision).toEqual({
        schema_version: 1,
        tool: 'query-timeout-rule',
        rule_version: 1,
        selected_option: option,
        selected_by: 'owner',
        proposal_sha256: proposalSha,
        apply: {
          timeouts_ms: block.timeouts_ms,
          hyde_ms: 900,
          semantic_cache_ms: 150,
          group_deadline_cap_ms: block.group_deadline_cap_ms,
          query_budget_ms: { chat: block.query_budget_ms, embed: block.query_budget_ms },
          kb_shares_timeout_cap_ms: 600,
          latency_budgets: block.latency_budgets,
        },
      });
      expect(decideQueryTimeouts(proposal, option, 'owner')).toEqual(decision);
    }
  });

  test('decide: a hand-edited proposal (a number changed, or bytes not written by the tool) is refused', async () => {
    const file = await proposalFile(WORKED);
    const proposal = JSON.parse(fs.readFileSync(file, 'utf8')) as QueryTimeoutProposal;
    const edited = structuredClone(proposal);
    edited.options.one_step.query_budget_ms = 1200;
    expect(() => decideQueryTimeouts(edited, 'one_step', 'owner')).toThrow(QueryTimeoutRuleError);
    const selected = structuredClone(proposal);
    selected.selected = 'one_step';
    expect(() => decideQueryTimeouts(selected, 'one_step', 'rule')).toThrow(QueryTimeoutRuleError);

    const reformatted = path.join(tmp, 'reformatted.json');
    fs.writeFileSync(reformatted, JSON.stringify(proposal));
    const out = path.join(tmp, 'decision.json');
    expect(runQueryTimeoutRule(['decide', '--proposal', reformatted, '--option', 'one_step', '--selected-by', 'owner', '--out', out])).toBe(2);
    expect(runQueryTimeoutRule(['decide', '--proposal', file, '--option', 'three_step', '--selected-by', 'owner', '--out', out])).toBe(2);
    expect(runQueryTimeoutRule(['decide', '--proposal', file, '--option', 'one_step', '--selected-by', 'someone', '--out', out])).toBe(2);
    expect(fs.existsSync(out)).toBe(false);
  });
});

describe('outputs: fixed words only, no voice key, deterministic', () => {
  test('neither output holds a string that is not a model id, a transform, an option, a hash, dub1 or a fixed word; no voice key', async () => {
    const files = await statsFiles(callsFor(WORKED));
    const out = path.join(tmp, 'proposal.json');
    expect(runQueryTimeoutRule(proposeArgs(files, out))).toBe(0);
    const decisionOut = path.join(tmp, 'decision.json');
    expect(runQueryTimeoutRule(['decide', '--proposal', out, '--option', 'two_step', '--selected-by', 'owner', '--out', decisionOut])).toBe(0);
    const fixed = new Set<string>([MODEL, REGION, ...TRANSFORMS, ...OPTIONS, 'query-timeout-rule', 'rule', 'owner', 'not_measured_expected_timeout_with_default_model']);
    for (const file of [out, decisionOut]) {
      const text = fs.readFileSync(file, 'utf8');
      const value = JSON.parse(text);
      for (const entry of strings(value)) expect(fixed.has(entry) || SHA.test(entry)).toBe(true);
      expect(keys(value).some((key) => /voice/i.test(key))).toBe(false);
      expect(text).not.toMatch(/voice/i);
    }
  });

  test('the same inputs give byte-identical outputs on two runs', async () => {
    const files = await statsFiles(callsFor(WORKED));
    const a = path.join(tmp, 'a.json');
    const b = path.join(tmp, 'b.json');
    expect(runQueryTimeoutRule(proposeArgs(files, a))).toBe(0);
    expect(runQueryTimeoutRule(proposeArgs(files, b))).toBe(0);
    expect(fs.readFileSync(a).equals(fs.readFileSync(b))).toBe(true);
    const da = path.join(tmp, 'da.json');
    const db = path.join(tmp, 'db.json');
    expect(runQueryTimeoutRule(['decide', '--proposal', a, '--option', 'one_step', '--selected-by', 'owner', '--out', da])).toBe(0);
    expect(runQueryTimeoutRule(['decide', '--proposal', b, '--option', 'one_step', '--selected-by', 'owner', '--out', db])).toBe(0);
    expect(fs.readFileSync(da).equals(fs.readFileSync(db))).toBe(true);
  });
});
