import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import {
  propose,
  runRewriteAbRule,
  type PairedReport,
  type PairedStat,
  type RewriteAbInput,
  type RuleBudgets,
  type RuleNoise,
} from '../../eval/harness/rewrite-ab-rule.mts';

const ROOT = path.resolve(__dirname, '../..');
const budgets = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/config/latency-budgets.json'), 'utf8')) as RuleBudgets;
const noise = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/config/noise.json'), 'utf8')) as RuleNoise;

const stat = (mean: number, low: number, high: number, n = 25): PairedStat => ({ n, n_nonzero: n, mean_d: mean, ci_low: low, ci_high: high });
const paired = (overallRecall: PairedStat, extra: PairedReport['slices'] = {}): PairedReport => ({
  slices: { overall: { recall_at_10: overallRecall, false_refusal_rate: stat(0, 0, 0) }, ...extra },
});
const completion = (share: number) => ({ condense: null, translate: null, decompose: share, expand: share });
const arm = (p95: number, share = 0.5) => ({ valid: true, pre_generation: { p50_ms: p95 / 2, p95_ms: p95, n: 25 }, completion: completion(share) });

function allTrue(): RewriteAbInput {
  return {
    schema_version: 1,
    arms: { OFF: arm(900), K: arm(1500, 0.4), O: arm(1900, 0.95), P: arm(1400, 0.6), M: arm(1600, 0.3) },
    paired: {
      O_vs_K: paired(stat(0.2, 0.08, 0.32)),
      K_vs_OFF: paired(stat(0.04, -0.02, 0.1)),
      P_vs_K: paired(stat(0, 0, 0)),
      M_vs_K: paired(stat(0, 0, 0)),
    },
    answer_correctness_O_vs_K: stat(0.01, -0.05, 0.07),
  };
}

let spies: MockInstance[] = [];
let tmp = '';
beforeEach(() => {
  spies = (['log', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rewrite-ab-rule-'));
});
afterEach(() => {
  for (const spy of spies) spy.mockRestore();
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('rewrite A/B ship rule (plan 06-59)', () => {
  test('every condition true gives one_step_eligible', () => {
    const out = propose(allTrue(), budgets, noise);
    expect(out.budget_pre_generation_p95_ms).toBe(2000);
    expect(out.conditions).toEqual({
      recall_at_10_better: true,
      answer_correctness_not_worse: true,
      no_slice_worse: true,
      latency_within_budget: true,
    });
    expect(out.proposal).toBe('one_step_eligible');
    expect(out.cuts.P).toEqual({ run: true, completes_more: true, latency_not_worse: true, recall_not_worse: true });
    expect(out.cuts.M).toEqual({ run: true, completes_more: false, latency_not_worse: false, recall_not_worse: true });
  });

  test('O latency above the 2000 ms budget gives keep_2000', () => {
    const input = allTrue();
    input.arms.O = arm(2001, 0.95);
    const out = propose(input, budgets, noise);
    expect(out.conditions.latency_within_budget).toBe(false);
    expect(out.proposal).toBe('keep_2000');
  });

  test('a Recall@10 interval touching zero gives keep_2000', () => {
    const input = allTrue();
    input.paired.O_vs_K = paired(stat(0.12, 0, 0.24));
    const out = propose(input, budgets, noise);
    expect(out.conditions.recall_at_10_better).toBe(false);
    expect(out.proposal).toBe('keep_2000');
  });

  test('a mean inside the noise band is not shown better', () => {
    const input = allTrue();
    input.paired.O_vs_K = paired(stat(0.02, 0.01, 0.03));
    expect(propose(input, budgets, noise).conditions.recall_at_10_better).toBe(false);
  });

  test('answer correctness not measured gives keep_2000', () => {
    const input = allTrue();
    input.answer_correctness_O_vs_K = null;
    const out = propose(input, budgets, noise);
    expect(out.conditions.answer_correctness_not_worse).toBe('not_measured');
    expect(out.proposal).toBe('keep_2000');
  });

  test('answer correctness shown worse gives keep_2000', () => {
    const input = allTrue();
    input.answer_correctness_O_vs_K = stat(-0.1, -0.2, -0.03);
    expect(propose(input, budgets, noise).conditions.answer_correctness_not_worse).toBe(false);
  });

  test('a slice shown worse gives keep_2000', () => {
    const input = allTrue();
    input.paired.O_vs_K = paired(stat(0.2, 0.08, 0.32), { 'language:it': { correct_refusal_rate: stat(-0.4, -0.8, -0.1, 5) } });
    const out = propose(input, budgets, noise);
    expect(out.conditions.no_slice_worse).toBe(false);
    expect(out.proposal).toBe('keep_2000');
  });

  test('a lower-is-better metric rising is shown worse', () => {
    const input = allTrue();
    input.paired.O_vs_K = paired(stat(0.2, 0.08, 0.32), { 'category:x': { false_refusal_rate: stat(0.3, 0.1, 0.5, 10) } });
    expect(propose(input, budgets, noise).conditions.no_slice_worse).toBe(false);
  });

  test('a missing arm gives keep_2000 with not_measured conditions', () => {
    const input = allTrue();
    input.arms.O = null;
    const out = propose(input, budgets, noise);
    expect(out.conditions.latency_within_budget).toBe('not_measured');
    expect(out.conditions.recall_at_10_better).toBe('not_measured');
    expect(out.proposal).toBe('keep_2000');
  });

  test('an invalid K run gives keep_2000', () => {
    const input = allTrue();
    input.arms.K = { ...arm(1500), valid: false };
    expect(propose(input, budgets, noise).proposal).toBe('keep_2000');
  });

  test('missing cut arms read not run and not_measured', () => {
    const input = allTrue();
    input.arms.P = null;
    input.arms.M = null;
    input.paired.P_vs_K = null;
    input.paired.M_vs_K = null;
    const out = propose(input, budgets, noise);
    expect(out.cuts.P).toEqual({ run: false, completes_more: 'not_measured', latency_not_worse: 'not_measured', recall_not_worse: 'not_measured' });
    expect(out.proposal).toBe('one_step_eligible');
  });

  test('the CLI writes the proposal with input hashes and refuses a malformed input', () => {
    const inputFile = path.join(tmp, 'input.json');
    const outFile = path.join(tmp, 'out.json');
    fs.writeFileSync(inputFile, JSON.stringify(allTrue()));
    const args = ['propose', '--input', inputFile, '--budgets', path.join(ROOT, 'eval/config/latency-budgets.json'), '--noise', path.join(ROOT, 'eval/config/noise.json'), '--out', outFile];
    expect(runRewriteAbRule(args)).toBe(0);
    const out = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    expect(out.proposal).toBe('one_step_eligible');
    expect(out.input_sha256).toMatch(/^[a-f0-9]{64}$/);
    fs.rmSync(outFile);
    fs.writeFileSync(inputFile, JSON.stringify({ schema_version: 1 }));
    expect(runRewriteAbRule(args)).toBe(2);
    expect(fs.existsSync(outFile)).toBe(false);
  });
});

describe('rewrite A/B arm files (plan 06-59)', () => {
  const arms = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/config/rewrite-ab/arms.json'), 'utf8'));
  const proposal = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/reports/phase-06-live/query-timeout-proposal.json'), 'utf8'));
  const sha = (file: string) => require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex');

  test('K and O numbers are the proposal options and the hashes hold', () => {
    expect(arms.proposal_sha256).toBe(sha(arms.proposal_file));
    expect(arms.budgets_sha256).toBe(sha(arms.budgets_file));
    for (const [armName, option] of [['K', 'keep_2000'], ['O', 'one_step']] as const) {
      const a = arms.arms[armName];
      const p = proposal.options[option];
      expect(a.query_budget_ms).toBe(p.query_budget_ms);
      expect(a.group_deadline_ms).toBe(p.group_deadline_cap_ms);
      expect(a.timeouts_ms).toEqual(p.timeouts_ms);
    }
    for (const armName of ['P', 'M']) {
      const { state: _s, base: _b, answers: _a, runner: _r, ...rest } = arms.arms[armName];
      const { state: _ks, answers: _ka, runner: _kr, ...k } = arms.arms.K;
      expect(rest).toEqual(k);
    }
  });

  test('runner files carry request options only and match the arms', () => {
    for (const [armName, a] of Object.entries<Record<string, unknown>>(arms.arms)) {
      const runner = JSON.parse(fs.readFileSync(path.join(ROOT, a.runner as string), 'utf8'));
      expect(runner.env, armName).toBeUndefined();
      expect(runner.include_answer).toBe(true);
      if (armName === 'OFF') {
        expect(runner.request_options).toEqual({ query_layer: false });
        continue;
      }
      expect(runner.request_options).toEqual({
        query_layer: true,
        query_transforms: a.transforms,
        query_deadline_profile: 'chat',
        stage_timeouts_ms: a.timeouts_ms,
        query_params: { group_deadline_ms: a.group_deadline_ms, query_budget_ms: { chat: a.query_budget_ms } },
      });
    }
  });
});
