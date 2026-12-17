import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import {
  evaluate,
  runFlipTestRule,
  type Budgets,
  type FlipComparison,
  type FlipInputs,
  type ShipCheck,
} from '../../eval/harness/flip-test-rule.mts';

const SHA = 'a'.repeat(64);
const budgets: Budgets = { pre_generation: { chat: { p95_ms: 3200 } } };

const comparison = (overrides: Partial<Record<'a' | 'prod' | 'medical', boolean>> = {}, allOff = true): FlipComparison => ({
  schema_version: 2,
  all_off: { paired_all_zero: allOff },
  verdicts: [
    { label: 'a', passed: overrides.a ?? true },
    { label: 'prod', passed: overrides.prod ?? true },
    { label: 'medical', passed: overrides.medical ?? true },
  ],
});

const ship = (reasons: string[] = []): ShipCheck => ({
  schema_version: 1,
  passed: reasons.length === 0,
  reasons,
  target_metric: 'recall_at_10',
  gate_population: 'real',
});

function inputs(overrides: Partial<FlipInputs> = {}): FlipInputs {
  return {
    candidate: 'prod',
    comparison: comparison(),
    fixtureExtras: { frameworks_exit: 0, token_losses: 0 },
    liveStats: null,
    liveNotRun: 'not_given',
    shipCheck: ship(),
    shipNotRun: 'not_given',
    realReport: { gate_population: 'real', golden_sha256: SHA, pre_generation: { chat: { p50_ms: 1500, p95_ms: 3000, n: 100 } } },
    realReportIsLiveQueryLlm: false,
    budgets,
    ...overrides,
  };
}

describe('flip-test rule', () => {
  test('all parts pass: eligible_for_owner_flip', () => {
    const r = evaluate(inputs());
    expect(r).toMatchObject({ fixture: 'pass', fixture_extras: 'pass', ship_check: 'pass', latency: 'pass', verdict: 'eligible_for_owner_flip' });
    expect(r.live_reading).toBe('not_run:not_given');
  });

  test('latency exactly at the budget passes', () => {
    const r = evaluate(inputs({ realReport: { gate_population: 'real', golden_sha256: SHA, pre_generation: { chat: { p50_ms: 1, p95_ms: 3200, n: 100 } } } }));
    expect(r.verdict).toBe('eligible_for_owner_flip');
  });

  test('fixture fail: own candidate verdict, layer-off verdict or all_off', () => {
    expect(evaluate(inputs({ comparison: comparison({ prod: false }) })).verdict).toBe('not_eligible:fixture_failed');
    expect(evaluate(inputs({ comparison: comparison({ a: false }) })).fixture).toBe('fail');
    expect(evaluate(inputs({ comparison: comparison({}, false) })).fixture).toBe('fail');
    expect(evaluate(inputs({ comparison: comparison({ medical: false }) })).verdict).toBe('eligible_for_owner_flip');
    expect(evaluate(inputs({ candidate: 'medical', comparison: comparison({ medical: false }) })).verdict).toBe('not_eligible:fixture_failed');
  });

  test('missing candidate verdict row reads fail', () => {
    const c: FlipComparison = { schema_version: 2, all_off: { paired_all_zero: true }, verdicts: [{ label: 'a', passed: true }] };
    expect(evaluate(inputs({ comparison: c })).fixture).toBe('fail');
  });

  test('fixture extras: failures and missing file', () => {
    expect(evaluate(inputs({ fixtureExtras: { frameworks_exit: 1, token_losses: 2 } })).verdict).toBe('not_eligible:frameworks_failed,protected_token_lost');
    const r = evaluate(inputs({ fixtureExtras: null }));
    expect(r.fixture_extras).toBe('not_given');
    expect(r.verdict).toBe('not_run:fixture_extras_missing');
  });

  test('ship check fail carries its reason codes', () => {
    const r = evaluate(inputs({ shipCheck: ship(['target_not_improved', 'slice_regression_language_it']) }));
    expect(r.ship_check).toBe('fail:target_not_improved,slice_regression_language_it');
    expect(r.verdict).toBe('not_eligible:target_not_improved,slice_regression_language_it');
  });

  test('ship check on a non-real population fails', () => {
    const r = evaluate(inputs({ shipCheck: { ...ship(), gate_population: 'all' } }));
    expect(r.verdict).toBe('not_eligible:not_real_population');
  });

  test('ship check missing: not_run with the given reason, never eligible', () => {
    const r = evaluate(inputs({ shipCheck: null, shipNotRun: 'owner_declined', realReport: null }));
    expect(r.ship_check).toBe('not_run:owner_declined');
    expect(r.verdict).toBe('not_run:owner_declined,latency_not_measured');
    expect(evaluate(inputs({ shipCheck: null })).verdict).toBe('not_run:not_given');
  });

  test('latency above budget: not_eligible', () => {
    const r = evaluate(inputs({ realReport: { gate_population: 'real', golden_sha256: SHA, pre_generation: { chat: { p50_ms: 1, p95_ms: 3201, n: 100 } } } }));
    expect(r.latency).toBe('fail');
    expect(r.verdict).toBe('not_eligible:latency_over_budget');
  });

  test('latency missing: not_measured', () => {
    expect(evaluate(inputs({ realReport: null })).verdict).toBe('not_run:latency_not_measured');
    expect(evaluate(inputs({ realReport: { gate_population: 'real', golden_sha256: SHA, pre_generation: null } })).latency).toBe('not_measured');
  });

  test('a fail outranks a not_run', () => {
    expect(evaluate(inputs({ comparison: comparison({ prod: false }), shipCheck: null })).verdict).toBe('not_eligible:fixture_failed');
  });

  test('a live-query-LLM report offered as the real report is refused', () => {
    expect(() => evaluate(inputs({ realReportIsLiveQueryLlm: true }))).toThrow(/live_query_llm_not_a_gate_input/);
  });

  test('a non-real report offered as the real report is refused', () => {
    expect(() => evaluate(inputs({ realReport: { gate_population: 'all', golden_sha256: SHA, pre_generation: null } }))).toThrow(
      /real_report_not_real_population/,
    );
  });

  test('live statistics are carried as numbers only and gate nothing', () => {
    const liveStats = {
      by_model: {
        'openai/gpt-4.1-nano': {
          by_transform: {
            condense: { n: 10, ok: 9, timeout: 1, error: 0, p50_ms: 900, p95_ms: 2100, input_tokens: 100, output_tokens: 10, share_within: { '2000': 0.8 } },
          },
        },
      },
    };
    const r = evaluate(inputs({ liveStats }));
    expect(r.verdict).toBe('eligible_for_owner_flip');
    expect(r.live_reading).toEqual({ 'openai/gpt-4.1-nano': liveStats.by_model['openai/gpt-4.1-nano'].by_transform });
  });

  test('an invalid reason code is rejected', () => {
    expect(() => evaluate(inputs({ shipCheck: null, shipNotRun: 'Not A Code' }))).toThrow();
  });
});

describe('flip-test rule CLI', () => {
  let dir: string;
  let errSpy: MockInstance;
  let logSpy: MockInstance;
  const write = (name: string, value: unknown) => {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(value));
    return file;
  };
  const base = () => [
    'evaluate',
    '--candidate',
    'prod',
    '--comparison',
    write('comparison.json', comparison()),
    '--live-stats',
    'none',
    '--budgets',
    write('budgets.json', budgets),
    '--out',
    path.join(dir, 'out.json'),
  ];

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flip-rule-'));
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => {
    errSpy.mockRestore();
    logSpy.mockRestore();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('none inputs write a not_run verdict with hashes', () => {
    expect(runFlipTestRule([...base(), '--ship-check', 'none', '--real-report', 'none'])).toBe(0);
    const out = JSON.parse(fs.readFileSync(path.join(dir, 'out.json'), 'utf8'));
    expect(out.verdict).toBe('not_run:fixture_extras_missing,not_given,latency_not_measured');
    expect(out.comparison_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(out.ship_check_sha256).toBeNull();
  });

  test('full inputs give eligible', () => {
    const real = write('real/report.json', { gate_population: 'real', golden_sha256: SHA, pre_generation: { chat: { p50_ms: 1, p95_ms: 2000, n: 100 } } });
    const args = [...base(), '--ship-check', write('ship.json', ship()), '--real-report', real, '--fixture-extras', write('extras.json', { frameworks_exit: 0, token_losses: 0 })];
    expect(runFlipTestRule(args)).toBe(0);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'out.json'), 'utf8')).verdict).toBe('eligible_for_owner_flip');
  });

  test('a report next to query-llm-usage.json is refused and nothing is written', () => {
    const real = write('live/report.json', { gate_population: 'real', golden_sha256: SHA, pre_generation: null });
    write('live/query-llm-usage.json', {});
    expect(runFlipTestRule([...base(), '--ship-check', 'none', '--real-report', real])).toBe(2);
    expect(fs.existsSync(path.join(dir, 'out.json'))).toBe(false);
    expect(String(errSpy.mock.calls[0][0])).toContain('live_query_llm_not_a_gate_input');
  });

  test('bad arguments exit 2', () => {
    expect(runFlipTestRule(['evaluate', '--candidate', 'other'])).toBe(2);
    expect(runFlipTestRule(['propose'])).toBe(2);
  });
});
