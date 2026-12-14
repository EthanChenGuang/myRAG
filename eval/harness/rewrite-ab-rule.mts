import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod/v3';

/**
 * Plan 06-59: the registered ship rule of the rewrite A/B (registration eval/decisions/06-rewrite-ab-prereg.md). It reads the
 * paired files (O against K, K against OFF, P against K, M against K), the arms' pre-generation latency, the per-transform
 * completion shares and one_step's own pre-generation budget from the query-timeout proposal, and writes the outcome
 * (amendment 2, owner decision 2026-12-14): ship_one_step on a shown quality gain, owner_decides when no difference is shown
 * or a metric is not measured, stop when anything is shown worse or the latency is over the budget. The tool never selects a revert.
 *
 *   npx tsx eval/harness/rewrite-ab-rule.mts propose --input <file>
 *     --proposal eval/reports/phase-06-live/query-timeout-proposal.json --noise eval/config/noise.json --out <file>
 *
 * Exit codes: 0 written, 2 invalid input or arguments. Nothing is written unless the exit code is 0.
 */

const PREFIX = '[Rewrite AB Rule]';
export const REWRITE_AB_RULE_VERSION = 2;
export const OUTCOMES = ['ship_one_step', 'owner_decides', 'stop'] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const ARMS = ['OFF', 'K', 'O', 'P', 'M'] as const;
export const PAIRS = ['O_vs_K', 'K_vs_OFF', 'P_vs_K', 'M_vs_K'] as const;
export const TRANSFORMS = ['condense', 'translate', 'decompose', 'expand'] as const;
const PRIMARY_METRIC = 'recall_at_10';

export type Arm = (typeof ARMS)[number];
export type Pair = (typeof PAIRS)[number];
export type Tri = true | false | 'not_measured';

const PairedStatSchema = z.object({
  n: z.number().int().nonnegative(),
  n_nonzero: z.number().int().nonnegative().optional(),
  mean_d: z.number().nullable(),
  ci_low: z.number().nullable(),
  ci_high: z.number().nullable(),
});
export type PairedStat = z.infer<typeof PairedStatSchema>;

const PairedReportSchema = z.object({
  slices: z.record(z.record(PairedStatSchema)),
});
export type PairedReport = z.infer<typeof PairedReportSchema>;

const LatencySchema = z.object({ p50_ms: z.number().nonnegative(), p95_ms: z.number().nonnegative(), n: z.number().int().positive() });
const ShareSchema = z.number().min(0).max(1).nullable();
const CompletionSchema = z.object(Object.fromEntries(TRANSFORMS.map((t) => [t, ShareSchema])) as Record<(typeof TRANSFORMS)[number], typeof ShareSchema>);

const ArmInputSchema = z
  .object({
    valid: z.boolean(),
    pre_generation: LatencySchema.nullable(),
    completion: CompletionSchema.nullable(),
  })
  .strict();

export const RewriteAbInputSchema = z
  .object({
    schema_version: z.literal(1),
    arms: z.object(Object.fromEntries(ARMS.map((a) => [a, ArmInputSchema.nullable()])) as Record<Arm, z.ZodNullable<typeof ArmInputSchema>>).strict(),
    paired: z.object(Object.fromEntries(PAIRS.map((p) => [p, PairedReportSchema.nullable()])) as Record<Pair, z.ZodNullable<typeof PairedReportSchema>>).strict(),
    answer_correctness_O_vs_K: PairedStatSchema.nullable(),
  })
  .strict();
export type RewriteAbInput = z.infer<typeof RewriteAbInputSchema>;

const TimeoutProposalSchema = z.object({ options: z.object({ one_step: z.object({ pre_generation_p95_ms: z.number().positive() }) }) });
const NoiseSchema = z.object({ floor: z.number().nonnegative(), metrics: z.record(z.enum(['higher', 'lower'])) });
export type RuleTimeoutProposal = z.infer<typeof TimeoutProposalSchema>;
export type RuleNoise = z.infer<typeof NoiseSchema>;

export interface CutReading {
  run: boolean;
  completes_more: Tri;
  latency_not_worse: Tri;
  recall_not_worse: Tri;
}

export interface RewriteAbProposal {
  schema_version: 1;
  tool: 'rewrite-ab-rule';
  rule_version: number;
  budget_pre_generation_p95_ms: number;
  noise_band: number;
  conditions: {
    recall_at_10_better: Tri;
    answer_correctness_better: Tri;
    recall_at_10_not_worse: Tri;
    answer_correctness_not_worse: Tri;
    no_slice_worse: Tri;
    latency_within_budget: Tri;
  };
  proposal: Outcome;
  readings: {
    O_vs_K_recall_at_10: PairedStat | null;
    K_vs_OFF_recall_at_10: PairedStat | null;
    answer_correctness_O_vs_K: PairedStat | null;
    pre_generation_p95_ms: Record<Arm, number | null>;
  };
  cuts: { P: CutReading; M: CutReading };
}

export class RewriteAbRuleError extends Error {}

function measured(stat: PairedStat | null | undefined): stat is PairedStat & { mean_d: number; ci_low: number; ci_high: number } {
  return !!stat && stat.n > 0 && stat.mean_d !== null && stat.ci_low !== null && stat.ci_high !== null;
}

/** Shown better: interval entirely above zero and the mean beyond the noise band, in the metric's direction. */
export function shownBetter(stat: PairedStat | null | undefined, direction: 'higher' | 'lower', band: number): Tri {
  if (!measured(stat)) return 'not_measured';
  return direction === 'higher' ? stat.ci_low > 0 && stat.mean_d > band : stat.ci_high < 0 && stat.mean_d < -band;
}

/** Shown worse: interval entirely on the losing side of zero and the mean beyond the noise band. */
export function shownWorse(stat: PairedStat | null | undefined, direction: 'higher' | 'lower', band: number): Tri {
  if (!measured(stat)) return 'not_measured';
  return direction === 'higher' ? stat.ci_high < 0 && stat.mean_d < -band : stat.ci_low > 0 && stat.mean_d > band;
}

function not(value: Tri): Tri {
  return value === 'not_measured' ? value : !value;
}

function overallRecall(report: PairedReport | null): PairedStat | null {
  return report?.slices.overall?.[PRIMARY_METRIC] ?? null;
}

/** No gated slice and no noise-file metric is shown worse; not measured when the paired file is missing or has no measured cell. */
export function noSliceWorse(report: PairedReport | null, noise: RuleNoise): Tri {
  if (!report) return 'not_measured';
  let any = false;
  for (const stats of Object.values(report.slices)) {
    for (const [metric, stat] of Object.entries(stats)) {
      const direction = noise.metrics[metric];
      if (!direction) continue;
      const worse = shownWorse(stat, direction, noise.floor);
      if (worse === 'not_measured') continue;
      any = true;
      if (worse) return false;
    }
  }
  return any ? true : 'not_measured';
}

function p95Of(input: RewriteAbInput, arm: Arm): number | null {
  const entry = input.arms[arm];
  return entry && entry.valid && entry.pre_generation ? entry.pre_generation.p95_ms : null;
}

/** Sum of the completion shares over the transforms exercised in both arms; more only when strictly greater. */
export function completesMore(input: RewriteAbInput, arm: Arm, base: Arm): Tri {
  const a = input.arms[arm];
  const b = input.arms[base];
  if (!a?.valid || !b?.valid || !a.completion || !b.completion) return 'not_measured';
  let sumA = 0;
  let sumB = 0;
  let shared = 0;
  for (const t of TRANSFORMS) {
    const x = a.completion[t];
    const y = b.completion[t];
    if (x === null || y === null) continue;
    sumA += x;
    sumB += y;
    shared += 1;
  }
  if (shared === 0) return 'not_measured';
  return sumA > sumB;
}

function cutReading(input: RewriteAbInput, arm: 'P' | 'M', pair: Pair, noise: RuleNoise): CutReading {
  const entry = input.arms[arm];
  const run = !!entry?.valid;
  const armP95 = p95Of(input, arm);
  const kP95 = p95Of(input, 'K');
  return {
    run,
    completes_more: completesMore(input, arm, 'K'),
    latency_not_worse: armP95 === null || kP95 === null ? 'not_measured' : armP95 <= kP95,
    recall_not_worse: not(shownWorse(overallRecall(input.paired[pair]), 'higher', noise.floor)),
  };
}

/**
 * Amendment 2 (owner decision 2026-12-14): stop when any registered metric or slice is shown worse or O's pre-generation p95 is
 * over one_step's own budget; ship_one_step when answer correctness was measured, at least one registered quality metric
 * (Recall@10, answer correctness) is shown better, none is shown worse and the latency is within the budget; otherwise owner_decides.
 */
export function propose(input: RewriteAbInput, timeoutProposal: RuleTimeoutProposal, noise: RuleNoise): RewriteAbProposal {
  const budget = timeoutProposal.options.one_step.pre_generation_p95_ms;
  const band = noise.floor;
  const armsValid = (['K', 'O'] as const).every((arm) => input.arms[arm]?.valid === true);
  const oVsK = armsValid ? input.paired.O_vs_K : null;
  const oP95 = p95Of(input, 'O');
  const answer = armsValid ? input.answer_correctness_O_vs_K : null;
  const recall = overallRecall(oVsK);
  const conditions = {
    recall_at_10_better: shownBetter(recall, 'higher', band),
    answer_correctness_better: shownBetter(answer, 'higher', band),
    recall_at_10_not_worse: not(shownWorse(recall, 'higher', band)),
    answer_correctness_not_worse: not(shownWorse(answer, 'higher', band)),
    no_slice_worse: noSliceWorse(oVsK, noise),
    latency_within_budget: (oP95 === null ? 'not_measured' : oP95 <= budget) as Tri,
  };
  const stop =
    conditions.recall_at_10_not_worse === false ||
    conditions.answer_correctness_not_worse === false ||
    conditions.no_slice_worse === false ||
    conditions.latency_within_budget === false;
  const ship =
    !stop &&
    conditions.answer_correctness_not_worse === true &&
    (conditions.recall_at_10_better === true || conditions.answer_correctness_better === true) &&
    conditions.recall_at_10_not_worse === true &&
    conditions.no_slice_worse === true &&
    conditions.latency_within_budget === true;
  return {
    schema_version: 1,
    tool: 'rewrite-ab-rule',
    rule_version: REWRITE_AB_RULE_VERSION,
    budget_pre_generation_p95_ms: budget,
    noise_band: band,
    conditions,
    proposal: stop ? 'stop' : ship ? 'ship_one_step' : 'owner_decides',
    readings: {
      O_vs_K_recall_at_10: recall,
      K_vs_OFF_recall_at_10: overallRecall(input.paired.K_vs_OFF),
      answer_correctness_O_vs_K: answer ?? null,
      pre_generation_p95_ms: Object.fromEntries(ARMS.map((arm) => [arm, p95Of(input, arm)])) as Record<Arm, number | null>,
    },
    cuts: { P: cutReading(input, 'P', 'P_vs_K', noise), M: cutReading(input, 'M', 'M_vs_K', noise) },
  };
}

function readJson<T>(file: string, schema: z.ZodType<T>, label: string): T {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new RewriteAbRuleError(`${PREFIX} ${label} is not readable JSON`);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new RewriteAbRuleError(`${PREFIX} ${label} does not match its schema`);
  return parsed.data;
}

export function sha256File(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function runRewriteAbRule(argv: string[]): number {
  let values: Record<string, string | undefined>;
  let command: string | undefined;
  try {
    const parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      options: { input: { type: 'string' }, proposal: { type: 'string' }, noise: { type: 'string' }, out: { type: 'string' } },
    });
    values = parsed.values as Record<string, string | undefined>;
    command = parsed.positionals[0];
  } catch {
    console.error(`${PREFIX} usage: propose --input <file> --proposal <file> --noise <file> --out <file>`);
    return 2;
  }
  if (command !== 'propose' || !values.input || !values.proposal || !values.noise || !values.out) {
    console.error(`${PREFIX} usage: propose --input <file> --proposal <file> --noise <file> --out <file>`);
    return 2;
  }
  try {
    const input = readJson(values.input, RewriteAbInputSchema, 'input');
    const timeoutProposal = readJson(values.proposal, TimeoutProposalSchema, 'timeout proposal');
    const noise = readJson(values.noise, NoiseSchema, 'noise');
    const proposal = propose(input, timeoutProposal, noise);
    const out = {
      ...proposal,
      input_sha256: sha256File(values.input),
      timeout_proposal_sha256: sha256File(values.proposal),
      noise_sha256: sha256File(values.noise),
    };
    fs.mkdirSync(path.dirname(path.resolve(values.out)), { recursive: true });
    fs.writeFileSync(values.out, `${JSON.stringify(out, null, 2)}\n`);
    console.log(`${PREFIX} outcome: ${proposal.proposal}`);
    return 0;
  } catch (error) {
    console.error(error instanceof RewriteAbRuleError ? error.message : `${PREFIX} failed`);
    return 2;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runRewriteAbRule(process.argv.slice(2));
}
