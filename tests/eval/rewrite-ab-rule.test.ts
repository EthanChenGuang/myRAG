import crypto from 'node:crypto';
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
  type RuleNoise,
  type RuleTimeoutProposal,
} from '../../eval/harness/rewrite-ab-rule.mts';

const ROOT = path.resolve(__dirname, '../..');
const PROPOSAL_FILE = path.join(ROOT, 'eval/reports/phase-06-live/query-timeout-proposal.json');
const timeouts = JSON.parse(fs.readFileSync(PROPOSAL_FILE, 'utf8')) as RuleTimeoutProposal;
const noise = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/config/noise.json'), 'utf8')) as RuleNoise;

const stat = (mean: number, low: number, high: number, n = 25): PairedStat => ({ n, n_nonzero: n, mean_d: mean, ci_low: low, ci_high: high });
const flat = () => stat(0, -0.05, 0.05);
const paired = (overallRecall: PairedStat, extra: PairedReport['slices'] = {}): PairedReport => ({
  slices: { overall: { recall_at_10: overallRecall, false_refusal_rate: stat(0, 0, 0) }, ...extra },
});
const completion = (share: number) => ({ condense: null, translate: null, decompose: share, expand: share });
const arm = (p95: number, share = 0.5) => ({ valid: true, pre_generation: { p50_ms: p95 / 2, p95_ms: p95, n: 25 }, completion: completion(share) });

function gain(): RewriteAbInput {
  return {
    schema_version: 1,
    arms: { OFF: arm(900), K: arm(1500, 0.4), O: arm(3100, 0.95), P: arm(1400, 0.6), M: arm(1600, 0.3) },
    paired: {
      O_vs_K: paired(stat(0.2, 0.08, 0.32)),
      K_vs_OFF: paired(stat(0.04, -0.02, 0.1)),
      P_vs_K: paired(stat(0, 0, 0)),
      M_vs_K: paired(stat(0, 0, 0)),
    },
    answer_correctness_O_vs_K: stat(0.1, 0.03, 0.17),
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

describe('rewrite A/B ship rule (plan 06-59, amendments 2 and 3)', () => {
  test('the latency limit is one_step\'s own budget, 3200 ms', () => {
    expect(propose(gain(), timeouts, noise).budget_pre_generation_p95_ms).toBe(3200);
  });

  test('an answer-correctness gain, nothing worse, latency within 3200 ms gives ship_one_step', () => {
    const out = propose(gain(), timeouts, noise);
    expect(out.conditions).toEqual({
      recall_at_10_better: true,
      answer_correctness_better: true,
      recall_at_10_not_worse: true,
      answer_correctness_not_worse: true,
      no_slice_worse: true,
      latency_within_budget: true,
    });
    expect(out.proposal).toBe('ship_one_step');
    expect(out.cuts.P).toEqual({ run: true, completes_more: true, latency_not_worse: true, recall_not_worse: true });
    expect(out.cuts.M).toEqual({ run: true, completes_more: false, latency_not_worse: false, recall_not_worse: true });
  });

  test('an answer-correctness gain with Recall@10 flat also ships', () => {
    const input = gain();
    input.paired.O_vs_K = paired(flat());
    expect(propose(input, timeouts, noise).proposal).toBe('ship_one_step');
  });

  test('amendment 3: a Recall@10 gain alone does not ship', () => {
    const input = gain();
    input.answer_correctness_O_vs_K = stat(0.01, -0.05, 0.07);
    const out = propose(input, timeouts, noise);
    expect(out.conditions.recall_at_10_better).toBe(true);
    expect(out.conditions.answer_correctness_better).toBe(false);
    expect(out.proposal).toBe('owner_decides');
  });

  test('no difference shown gives owner_decides, never a revert', () => {
    const input = gain();
    input.answer_correctness_O_vs_K = stat(0.12, 0, 0.24);
    const out = propose(input, timeouts, noise);
    expect(out.conditions.answer_correctness_better).toBe(false);
    expect(out.proposal).toBe('owner_decides');
  });

  test('a mean inside the noise band is not shown better', () => {
    const input = gain();
    input.answer_correctness_O_vs_K = stat(0.02, 0.01, 0.03);
    expect(propose(input, timeouts, noise).proposal).toBe('owner_decides');
  });

  test('2001 to 3200 ms is within the budget; above 3200 ms is a stop', () => {
    const input = gain();
    input.arms.O = arm(3200, 0.95);
    expect(propose(input, timeouts, noise).proposal).toBe('ship_one_step');
    input.arms.O = arm(3201, 0.95);
    const out = propose(input, timeouts, noise);
    expect(out.conditions.latency_within_budget).toBe(false);
    expect(out.proposal).toBe('stop');
  });

  test('answer correctness not measured gives owner_decides', () => {
    const input = gain();
    input.answer_correctness_O_vs_K = null;
    const out = propose(input, timeouts, noise);
    expect(out.conditions.answer_correctness_not_worse).toBe('not_measured');
    expect(out.proposal).toBe('owner_decides');
  });

  test('answer correctness shown worse is a stop', () => {
    const input = gain();
    input.answer_correctness_O_vs_K = stat(-0.1, -0.2, -0.03);
    expect(propose(input, timeouts, noise).proposal).toBe('stop');
  });

  test('Recall@10 shown worse is a stop', () => {
    const input = gain();
    input.paired.O_vs_K = paired(stat(-0.2, -0.32, -0.08));
    expect(propose(input, timeouts, noise).proposal).toBe('stop');
  });

  test('a slice shown worse is a stop', () => {
    const input = gain();
    input.paired.O_vs_K = paired(stat(0.2, 0.08, 0.32), { 'language:it': { correct_refusal_rate: stat(-0.4, -0.8, -0.1, 5) } });
    const out = propose(input, timeouts, noise);
    expect(out.conditions.no_slice_worse).toBe(false);
    expect(out.proposal).toBe('stop');
  });

  test('a lower-is-better metric rising is shown worse', () => {
    const input = gain();
    input.paired.O_vs_K = paired(stat(0.2, 0.08, 0.32), { 'category:x': { false_refusal_rate: stat(0.3, 0.1, 0.5, 10) } });
    expect(propose(input, timeouts, noise).conditions.no_slice_worse).toBe(false);
  });

  test('a missing arm gives owner_decides with not_measured conditions', () => {
    const input = gain();
    input.arms.O = null;
    const out = propose(input, timeouts, noise);
    expect(out.conditions.latency_within_budget).toBe('not_measured');
    expect(out.conditions.recall_at_10_better).toBe('not_measured');
    expect(out.proposal).toBe('owner_decides');
  });

  test('an invalid K run gives owner_decides', () => {
    const input = gain();
    input.arms.K = { ...arm(1500), valid: false };
    expect(propose(input, timeouts, noise).proposal).toBe('owner_decides');
  });

  test('missing cut arms read not run and not_measured', () => {
    const input = gain();
    input.arms.P = null;
    input.arms.M = null;
    input.paired.P_vs_K = null;
    input.paired.M_vs_K = null;
    const out = propose(input, timeouts, noise);
    expect(out.cuts.P).toEqual({ run: false, completes_more: 'not_measured', latency_not_worse: 'not_measured', recall_not_worse: 'not_measured' });
    expect(out.proposal).toBe('ship_one_step');
  });

  test('the CLI writes the outcome with input hashes and refuses a malformed input', () => {
    const inputFile = path.join(tmp, 'input.json');
    const outFile = path.join(tmp, 'out.json');
    fs.writeFileSync(inputFile, JSON.stringify(gain()));
    const args = ['propose', '--input', inputFile, '--proposal', PROPOSAL_FILE, '--noise', path.join(ROOT, 'eval/config/noise.json'), '--out', outFile];
    expect(runRewriteAbRule(args)).toBe(0);
    const out = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    expect(out.proposal).toBe('ship_one_step');
    expect(out.rule_version).toBe(3);
    expect(out.input_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(out.timeout_proposal_sha256).toMatch(/^[a-f0-9]{64}$/);
    fs.rmSync(outFile);
    fs.writeFileSync(inputFile, JSON.stringify({ schema_version: 1 }));
    expect(runRewriteAbRule(args)).toBe(2);
    expect(fs.existsSync(outFile)).toBe(false);
  });
});

describe('rewrite A/B arm files (plan 06-59)', () => {
  const arms = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/config/rewrite-ab/arms.json'), 'utf8'));
  const proposal = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/reports/phase-06-live/query-timeout-proposal.json'), 'utf8'));
  const sha = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex');
  const REGISTERED_BUDGETS = 'tests/fixtures/query-timeout-rule/latency-budgets-pre-a12.json';

  test('the latency limit is one_step\'s budget and the generator is the registered substitute', () => {
    expect(arms.latency_limit.ms).toBe(proposal.options.one_step.pre_generation_p95_ms);
    expect(arms.latency_limit.ms).toBe(3200);
    expect(arms.generator).toMatchObject({ model: 'google/gemini-2.5-flash-lite', kind: 'substitute' });
  });

  test('K and O numbers are the proposal options and the hashes hold', () => {
    expect(arms.proposal_sha256).toBe(sha(arms.proposal_file));
    expect(arms.budgets_file).toBe('eval/config/latency-budgets.json');
    // budgets_sha256 pins the budgets file as committed at registration; the live file moved later (06-56 keep_2000).
    expect(arms.budgets_sha256).toBe(sha(REGISTERED_BUDGETS));
    for (const [armName, option] of [['K', 'keep_2000'], ['O', 'one_step']] as const) {
      const a = arms.arms[armName];
      const p = proposal.options[option];
      expect(a.query_budget_ms).toBe(p.query_budget_ms);
      expect(a.group_deadline_ms).toBe(p.group_deadline_cap_ms);
      expect(a.timeouts_ms).toEqual(p.timeouts_ms);
    }
    for (const armName of ['P', 'M']) {
      const omit = (entry: Record<string, unknown>) =>
        Object.fromEntries(Object.entries(entry).filter(([key]) => !['state', 'base', 'answers', 'runner'].includes(key)));
      expect(omit(arms.arms[armName])).toEqual(omit(arms.arms.K));
    }
  });

  test('runner files carry request options only and match the arms', () => {
    for (const [armName, a] of Object.entries<Record<string, unknown>>(arms.arms)) {
      const runner = JSON.parse(fs.readFileSync(path.join(ROOT, a.runner as string), 'utf8'));
      expect(runner.env, armName).toBeUndefined();
      expect(runner.include_answer).toBe(true);
      expect(runner.generator_model).toBe(arms.generator.model);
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
