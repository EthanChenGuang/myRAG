import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod/v3';

/**
 * Plan 06-60 (A-15): the registered rule of the query-layer flip test (registration eval/decisions/06-flip-test-prereg.md).
 * A pure function of its input files: the fixture comparison (rag_eval.phase_compare), the optional fixture extras
 * (frameworks comparison exit code, protected-token losses), the report-only live query-LLM statistics, the ShipCheckResult
 * on the real gate population and the candidate arm's real report, against the latency budgets file. It writes one verdict
 * word per candidate; a part that did not run never reads as passed. No env var is read and no network call is made.
 *
 *   npx tsx eval/harness/flip-test-rule.mts evaluate --candidate <prod|medical> --comparison <comparison.json>
 *     --live-stats <file|none> --ship-check <ShipCheckResult|none> --real-report <report.json|none>
 *     --budgets eval/config/latency-budgets.json --out <file>
 *     [--fixture-extras <file|none>] [--live-not-run <code>] [--ship-not-run <code>]
 *
 * Exit codes: 0 written, 2 invalid or refused input. Nothing is written unless the exit code is 0.
 */

const PREFIX = '[Flip Test Rule]';
export const FLIP_TEST_RULE_VERSION = 1;
export const CANDIDATES = ['prod', 'medical'] as const;
export type Candidate = (typeof CANDIDATES)[number];
export const LIVE_QUERY_LLM_REFUSAL = 'live_query_llm_not_a_gate_input';
export const NOT_REAL_POPULATION = 'real_report_not_real_population';
const LIVE_QUERY_LLM_USAGE_FILE = 'query-llm-usage.json';
const LAYER_OFF_VERDICT = 'a';
const CODE_RE = /^[a-z0-9_]{1,64}$/;
const CHAT = 'chat';

const VerdictSchema = z.object({ label: z.string(), passed: z.boolean() });
export const ComparisonSchema = z.object({
  schema_version: z.literal(2),
  verdicts: z.array(VerdictSchema).optional(),
  all_off: z.object({ paired_all_zero: z.boolean() }).nullable().optional(),
});
export type FlipComparison = z.infer<typeof ComparisonSchema>;

export const FixtureExtrasSchema = z
  .object({ frameworks_exit: z.number().int(), token_losses: z.number().int().nonnegative() })
  .strict();
export type FixtureExtras = z.infer<typeof FixtureExtrasSchema>;

const TransformStatsSchema = z.object({
  n: z.number(),
  ok: z.number(),
  timeout: z.number(),
  error: z.number(),
  p50_ms: z.number().nullable(),
  p95_ms: z.number().nullable(),
  input_tokens: z.number(),
  output_tokens: z.number(),
  share_within: z.record(z.number().nullable()),
});
export const LiveStatsSchema = z.object({
  by_model: z.record(z.object({ by_transform: z.record(TransformStatsSchema) })),
});
export type LiveStats = z.infer<typeof LiveStatsSchema>;

export const ShipCheckSchema = z.object({
  schema_version: z.literal(1),
  passed: z.boolean(),
  reasons: z.array(z.string()),
  target_metric: z.string(),
  gate_population: z.string(),
});
export type ShipCheck = z.infer<typeof ShipCheckSchema>;

const LatencySchema = z.object({ p50_ms: z.number(), p95_ms: z.number(), n: z.number() });
export const RealReportSchema = z.object({
  gate_population: z.string(),
  golden_sha256: z.string(),
  pre_generation: z.record(LatencySchema).nullable().optional(),
});
export type RealReport = z.infer<typeof RealReportSchema>;

export const BudgetsSchema = z.object({ pre_generation: z.object({ chat: z.object({ p95_ms: z.number().positive() }) }) });
export type Budgets = z.infer<typeof BudgetsSchema>;

export type FixtureWord = 'pass' | 'fail';
export type ExtrasWord = 'pass' | 'fail' | 'not_given';
export type LatencyWord = 'pass' | 'fail' | 'not_measured';

export interface FlipInputs {
  candidate: Candidate;
  comparison: FlipComparison;
  fixtureExtras: FixtureExtras | null;
  liveStats: LiveStats | null;
  liveNotRun: string;
  shipCheck: ShipCheck | null;
  shipNotRun: string;
  realReport: RealReport | null;
  realReportIsLiveQueryLlm: boolean;
  budgets: Budgets;
}

export interface LiveTransformReading {
  n: number;
  ok: number;
  timeout: number;
  error: number;
  p50_ms: number | null;
  p95_ms: number | null;
  input_tokens: number;
  output_tokens: number;
  share_within: Record<string, number | null>;
}

export interface FlipResult {
  schema_version: 1;
  tool: 'flip-test-rule';
  rule_version: number;
  candidate: Candidate;
  fixture: FixtureWord;
  fixture_extras: ExtrasWord;
  live_reading: Record<string, Record<string, LiveTransformReading>> | string;
  ship_check: string;
  latency: LatencyWord;
  pre_generation_p95_ms: number | null;
  budget_pre_generation_p95_ms: number;
  verdict: string;
}

export class FlipRuleError extends Error {}

function code(value: string, label: string): string {
  if (!CODE_RE.test(value)) throw new FlipRuleError(`${PREFIX} ${label} is not a reason code`);
  return value;
}

function verdictPassed(comparison: FlipComparison, label: string): boolean {
  const row = comparison.verdicts?.find((v) => v.label === label);
  return row?.passed === true;
}

/** The registered rule. Throws FlipRuleError when a live-query-LLM or non-real report is offered as the real report. */
export function evaluate(input: FlipInputs): FlipResult {
  if (input.realReportIsLiveQueryLlm) throw new FlipRuleError(`${PREFIX} refused: ${LIVE_QUERY_LLM_REFUSAL}`);
  if (input.realReport && input.realReport.gate_population !== 'real') throw new FlipRuleError(`${PREFIX} refused: ${NOT_REAL_POPULATION}`);
  const fails: string[] = [];
  const notRun: string[] = [];

  const fixturePassed =
    input.comparison.all_off?.paired_all_zero === true &&
    verdictPassed(input.comparison, LAYER_OFF_VERDICT) &&
    verdictPassed(input.comparison, input.candidate);
  const fixture: FixtureWord = fixturePassed ? 'pass' : 'fail';
  if (!fixturePassed) fails.push('fixture_failed');

  let fixtureExtras: ExtrasWord = 'not_given';
  if (input.fixtureExtras) {
    const extrasFails: string[] = [];
    if (input.fixtureExtras.frameworks_exit !== 0) extrasFails.push('frameworks_failed');
    if (input.fixtureExtras.token_losses !== 0) extrasFails.push('protected_token_lost');
    fixtureExtras = extrasFails.length ? 'fail' : 'pass';
    fails.push(...extrasFails);
  } else {
    notRun.push('fixture_extras_missing');
  }

  let liveReading: FlipResult['live_reading'];
  if (input.liveStats) {
    liveReading = Object.fromEntries(
      Object.entries(input.liveStats.by_model).map(([model, entry]) => [
        model,
        Object.fromEntries(
          Object.entries(entry.by_transform).map(([t, s]) => [
            t,
            {
              n: s.n,
              ok: s.ok,
              timeout: s.timeout,
              error: s.error,
              p50_ms: s.p50_ms,
              p95_ms: s.p95_ms,
              input_tokens: s.input_tokens,
              output_tokens: s.output_tokens,
              share_within: s.share_within,
            },
          ]),
        ),
      ]),
    );
  } else {
    liveReading = `not_run:${code(input.liveNotRun, 'live reason')}`;
  }

  let shipCheck: string;
  if (!input.shipCheck) {
    const reason = code(input.shipNotRun, 'ship-check reason');
    shipCheck = `not_run:${reason}`;
    notRun.push(reason);
  } else if (input.shipCheck.gate_population !== 'real') {
    shipCheck = 'fail:not_real_population';
    fails.push('not_real_population');
  } else if (input.shipCheck.passed && input.shipCheck.reasons.length === 0) {
    shipCheck = 'pass';
  } else {
    const reasons = input.shipCheck.reasons.length ? input.shipCheck.reasons.map((r) => code(r, 'ship-check reason')) : ['ship_check_failed'];
    shipCheck = `fail:${reasons.join(',')}`;
    fails.push(...reasons);
  }

  const budget = input.budgets.pre_generation.chat.p95_ms;
  const p95 = input.realReport?.pre_generation?.[CHAT]?.p95_ms ?? null;
  let latency: LatencyWord;
  if (p95 === null) {
    latency = 'not_measured';
    notRun.push('latency_not_measured');
  } else if (p95 <= budget) {
    latency = 'pass';
  } else {
    latency = 'fail';
    fails.push('latency_over_budget');
  }

  const unique = (codes: string[]) => [...new Set(codes)];
  const verdict = fails.length
    ? `not_eligible:${unique(fails).join(',')}`
    : notRun.length
      ? `not_run:${unique(notRun).join(',')}`
      : 'eligible_for_owner_flip';

  return {
    schema_version: 1,
    tool: 'flip-test-rule',
    rule_version: FLIP_TEST_RULE_VERSION,
    candidate: input.candidate,
    fixture,
    fixture_extras: fixtureExtras,
    live_reading: liveReading,
    ship_check: shipCheck,
    latency,
    pre_generation_p95_ms: p95,
    budget_pre_generation_p95_ms: budget,
    verdict,
  };
}

function readJson<T>(file: string, schema: z.ZodType<T>, label: string): T {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new FlipRuleError(`${PREFIX} ${label} is not readable JSON`);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new FlipRuleError(`${PREFIX} ${label} does not match its schema`);
  return parsed.data;
}

function optional<T>(file: string | undefined, schema: z.ZodType<T>, label: string): T | null {
  if (!file || file === 'none') return null;
  return readJson(file, schema, label);
}

export function sha256File(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

const USAGE =
  `${PREFIX} usage: evaluate --candidate <prod|medical> --comparison <file> --live-stats <file|none> --ship-check <file|none> ` +
  '--real-report <file|none> --budgets <file> --out <file> [--fixture-extras <file|none>] [--live-not-run <code>] [--ship-not-run <code>]';

export function runFlipTestRule(argv: string[]): number {
  let values: Record<string, string | undefined>;
  let command: string | undefined;
  try {
    const parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      options: Object.fromEntries(
        [
          'candidate',
          'comparison',
          'live-stats',
          'ship-check',
          'real-report',
          'budgets',
          'out',
          'fixture-extras',
          'live-not-run',
          'ship-not-run',
        ].map((k) => [k, { type: 'string' as const }]),
      ),
    });
    values = parsed.values as Record<string, string | undefined>;
    command = parsed.positionals[0];
  } catch {
    console.error(USAGE);
    return 2;
  }
  const required = ['candidate', 'comparison', 'live-stats', 'ship-check', 'real-report', 'budgets', 'out'];
  if (command !== 'evaluate' || required.some((k) => !values[k]) || !CANDIDATES.includes(values.candidate as Candidate)) {
    console.error(USAGE);
    return 2;
  }
  try {
    const realReportFile = values['real-report'] === 'none' ? undefined : values['real-report'];
    const inputs: FlipInputs = {
      candidate: values.candidate as Candidate,
      comparison: readJson(values.comparison!, ComparisonSchema, 'comparison'),
      fixtureExtras: optional(values['fixture-extras'], FixtureExtrasSchema, 'fixture extras'),
      liveStats: optional(values['live-stats'], LiveStatsSchema, 'live statistics'),
      liveNotRun: values['live-not-run'] ?? 'not_given',
      shipCheck: optional(values['ship-check'], ShipCheckSchema, 'ship check'),
      shipNotRun: values['ship-not-run'] ?? 'not_given',
      realReport: optional(realReportFile, RealReportSchema, 'real report'),
      realReportIsLiveQueryLlm: !!realReportFile && fs.existsSync(path.join(path.dirname(realReportFile), LIVE_QUERY_LLM_USAGE_FILE)),
      budgets: readJson(values.budgets!, BudgetsSchema, 'budgets'),
    };
    const result = evaluate(inputs);
    const hashes: Record<string, string | null> = {};
    for (const key of ['comparison', 'fixture-extras', 'live-stats', 'ship-check', 'real-report', 'budgets']) {
      const file = values[key];
      hashes[`${key.replace(/-/g, '_')}_sha256`] = file && file !== 'none' ? sha256File(file) : null;
    }
    fs.mkdirSync(path.dirname(path.resolve(values.out!)), { recursive: true });
    fs.writeFileSync(values.out!, `${JSON.stringify({ ...result, ...hashes }, null, 2)}\n`);
    console.log(`${PREFIX} candidate=${result.candidate}; verdict=${result.verdict}`);
    return 0;
  } catch (error) {
    console.error(error instanceof FlipRuleError ? error.message : `${PREFIX} failed`);
    return 2;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runFlipTestRule(process.argv.slice(2));
}
