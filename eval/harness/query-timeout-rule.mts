import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod/v3';
import {
  parseQueryLlmCalls,
  percentileNearestRank,
  QueryLlmStatsSchema,
  type QueryLlmCallRecord,
  type QueryLlmStats,
} from './query-llm-stats.mts';

/**
 * A-12 (plan 06-51): the registered rule that turns measured query-LLM latency (region dub1) into the chat and embed
 * transform timeouts, the group cap, the query budget and the query numbers of eval/config/latency-budgets.json.
 * Registration: eval/decisions/06-query-timeouts-prereg.md. The rule reads no code constant and no config value at run
 * time; its parameters are QUERY_TIMEOUT_RULE. Voice is outside the rule.
 *
 *   npx tsx eval/harness/query-timeout-rule.mts propose --stats <file> --calls <file> --model <id>
 *     --budgets eval/config/latency-budgets.json --out <file>
 *   npx tsx eval/harness/query-timeout-rule.mts decide --proposal <file> --option <keep_2000|one_step|two_step>
 *     --selected-by <rule|owner> --out <file>
 *
 * Exit codes: 0 written, 2 invalid input, arguments, budgets_moved or a refused decision, 3 measurement_insufficient.
 * Nothing is written unless the exit code is 0.
 */

const PREFIX = '[Query Timeout Rule]';
const TOOL = 'query-timeout-rule';
const HYDE_NOTE = 'not_measured_expected_timeout_with_default_model';
const TOKEN_RE = /^[A-Za-z0-9_.:/-]{1,128}$/;
const SHA256_RE = /^[a-f0-9]{64}$/;

export const QUERY_TIMEOUT_RULE = Object.freeze({
  version: 1 as const,
  margin: 1.1,
  rounding_ms: 50,
  ceiling_ms: 2500,
  floors_ms: Object.freeze({ condense: 600, translate: 600, decompose: 800, expand: 700 }),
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

const RULE = QUERY_TIMEOUT_RULE;
const MARGIN_PERCENT = Math.round(RULE.margin * 100);
const MAX_FAILED_PERCENT = Math.round(RULE.max_failed_share * 100);
/** keep_2000: what today's query budget leaves for one step after the semantic-cache stage (1200 - 150). */
const KEEP_LIMIT_MS = RULE.today_query_budget_ms - RULE.semantic_cache_ms;

export const QUERY_TIMEOUT_TRANSFORMS = ['condense', 'translate', 'decompose', 'expand'] as const;
export type QueryTimeoutTransform = (typeof QUERY_TIMEOUT_TRANSFORMS)[number];
const GROUP_TRANSFORMS = ['translate', 'decompose', 'expand'] as const;
export const QUERY_TIMEOUT_OPTIONS = ['keep_2000', 'one_step', 'two_step'] as const;
export type QueryTimeoutOption = (typeof QUERY_TIMEOUT_OPTIONS)[number];
export type QueryTimeoutSelectedBy = 'rule' | 'owner';
type PerTransform<T> = Record<QueryTimeoutTransform, T>;

export type QueryTimeoutErrorCode =
  | 'invalid_input'
  | 'budgets_moved'
  | 'measurement_insufficient'
  | 'proposal_inconsistent'
  | 'not_selected_by_rule';

/** A refusal; the message holds fixed words, a transform name and a code, never a value from the input. */
export class QueryTimeoutRuleError extends Error {
  readonly code: QueryTimeoutErrorCode;
  readonly exitCode: 2 | 3;
  readonly transform: string | null;

  constructor(code: QueryTimeoutErrorCode, detail: string, transform: string | null = null) {
    super(`${PREFIX} ${code}${transform ? ` ${transform}` : ''} ${detail}`);
    this.code = code;
    this.exitCode = code === 'measurement_insufficient' ? 3 : 2;
    this.transform = transform;
  }
}

const Ms = z.number().int().positive();
const Count = z.number().int().min(0);
const Share = z.number().min(0).max(1);
const Sha256 = z.string().regex(SHA256_RE);
const Option = z.enum(QUERY_TIMEOUT_OPTIONS);
const perTransform = <T extends z.ZodTypeAny>(schema: T) =>
  z.object({ condense: schema, translate: schema, decompose: schema, expand: schema }).strict();

/** The query numbers of one option for latency-budgets.json, checked with the LatencyBudgets rules (positive, p50 at most p95). */
export const LatencyBudgetsFragmentSchema = z
  .object({
    stages: perTransform(Ms),
    groups_query: z
      .object({ p50_ms: Ms, p95_ms: Ms })
      .strict()
      .refine((group) => group.p50_ms <= group.p95_ms, { message: 'p50_ms must not exceed p95_ms' }),
    pre_generation_p95_ms: Ms,
    total_p95_ms: Ms,
  })
  .strict();

export type LatencyBudgetsFragment = z.infer<typeof LatencyBudgetsFragmentSchema>;

const OptionBlockSchema = z
  .object({
    query_budget_ms: Ms,
    group_deadline_cap_ms: Ms,
    timeouts_ms: perTransform(Ms),
    effective_limit_ms: perTransform(Ms),
    pre_generation_p95_ms: Ms,
    latency_budgets: LatencyBudgetsFragmentSchema,
    completion_share: z
      .object({ condense: Share, translate: Share, decompose: Share, expand: Share, condense_then_translate: Share })
      .strict(),
  })
  .strict();

export type QueryTimeoutOptionBlock = z.infer<typeof OptionBlockSchema>;

const RuleParamsSchema = z
  .object({
    version: z.literal(1),
    margin: z.number(),
    rounding_ms: Ms,
    ceiling_ms: Ms,
    floors_ms: perTransform(Ms),
    semantic_cache_ms: Ms,
    non_query_allowance_ms: Ms,
    today_query_budget_ms: Ms,
    today_pre_generation_p95_ms: Ms,
    min_ok_calls: Ms,
    max_failed_share: Share,
    warmup_drop: Count,
    region: z.literal('dub1'),
    hyde_ms: Ms,
    kb_shares_timeout_cap_ms: Ms,
  })
  .strict();

/** The proposal: numbers, flags, a model id, transform and option names, hashes, `dub1` and fixed words only. */
export const QueryTimeoutProposalSchema = z
  .object({
    schema_version: z.literal(1),
    tool: z.literal(TOOL),
    rule_version: z.literal(1),
    rule: RuleParamsSchema,
    stats_sha256: Sha256,
    calls_sha256: Sha256,
    model: z.string().regex(TOKEN_RE),
    region: z.literal('dub1'),
    measured: perTransform(z.object({ n: Count, ok: Count, p50_ms: z.number().min(0), p95_ms: z.number().min(0) }).strict()),
    timeouts_ms: perTransform(Ms),
    ceiling_bound: perTransform(z.boolean()),
    share_within_ceiling: perTransform(Share.nullable()),
    group_cap_ms: Ms,
    options: z.object({ keep_2000: OptionBlockSchema, one_step: OptionBlockSchema, two_step: OptionBlockSchema }).strict(),
    fit: z.boolean(),
    selected: Option.nullable(),
    hyde: z.object({ timeout_ms: Ms, measured: z.literal(false), note: z.literal(HYDE_NOTE) }).strict(),
  })
  .strict();

export type QueryTimeoutProposal = z.infer<typeof QueryTimeoutProposalSchema>;

/** The decision plans 06-53 and 06-56 apply; the shape of `apply` is fixed because they read it by key. */
export const QueryTimeoutDecisionSchema = z
  .object({
    schema_version: z.literal(1),
    tool: z.literal(TOOL),
    rule_version: z.literal(1),
    selected_option: Option,
    selected_by: z.enum(['rule', 'owner']),
    proposal_sha256: Sha256,
    apply: z
      .object({
        timeouts_ms: perTransform(Ms),
        hyde_ms: Ms,
        semantic_cache_ms: Ms,
        group_deadline_cap_ms: Ms,
        query_budget_ms: z.object({ chat: Ms, embed: Ms }).strict(),
        kb_shares_timeout_cap_ms: Ms,
        latency_budgets: LatencyBudgetsFragmentSchema,
      })
      .strict(),
  })
  .strict();

export type QueryTimeoutDecision = z.infer<typeof QueryTimeoutDecisionSchema>;

/** The proposal input: the 06-48 statistics file, its sha256, and the per-call record it was made from. */
export interface RuleStatistics {
  stats: QueryLlmStats;
  stats_sha256: string;
  calls: readonly QueryLlmCallRecord[];
}

function roundShare(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** Rounds a whole number of ms up to the next multiple of the rule's rounding step. */
function up50(ms: number): number {
  const whole = Math.ceil(ms);
  return Math.ceil(whole / RULE.rounding_ms) * RULE.rounding_ms;
}

/** R1 in integer arithmetic: min(ceiling, max(floor, up50(ceil(ceil(p95) * 110 / 100)))). */
export function transformTimeoutMs(p95: number, floor: number): { ms: number; ceiling_bound: boolean } {
  const whole = Math.ceil(p95);
  const scaled = Math.floor((whole * MARGIN_PERCENT + 99) / 100);
  const rounded = Math.floor((scaled + RULE.rounding_ms - 1) / RULE.rounding_ms) * RULE.rounding_ms;
  const raised = Math.max(floor, rounded);
  return { ms: Math.min(RULE.ceiling_ms, raised), ceiling_bound: raised > RULE.ceiling_ms };
}

function isSent(call: QueryLlmCallRecord): boolean {
  return call.outcome !== 'capped';
}

/** R6: the share of sent calls (ok, timeout, error) that end ok within the limit; null when no call was sent. */
function shareWithin(calls: readonly QueryLlmCallRecord[], limitMs: number): number | null {
  const sent = calls.filter(isSent);
  if (sent.length === 0) return null;
  return roundShare(sent.filter((call) => call.outcome === 'ok' && call.wall_ms <= limitMs).length / sent.length);
}

/** R6: the share of sent calls that end ok within the limit. */
export function completionShare(calls: readonly QueryLlmCallRecord[], limitMs: number): number {
  return shareWithin(calls, limitMs) ?? 0;
}

/**
 * R6, a follow-up that needs condense and then translate: over the cross product of sent condense and sent translate calls,
 * a pair counts when both end ok, the condense call is within its limit, the translate call within its own limit and the
 * sum within the query budget minus the semantic-cache stage.
 */
export function pairShare(
  condense: readonly QueryLlmCallRecord[],
  translate: readonly QueryLlmCallRecord[],
  limits: { condenseLimitMs: number; translateLimitMs: number; queryBudgetMs: number },
): number {
  const sentCondense = condense.filter(isSent);
  const sentTranslate = translate.filter(isSent);
  const total = sentCondense.length * sentTranslate.length;
  if (total === 0) return 0;
  const room = limits.queryBudgetMs - RULE.semantic_cache_ms;
  const okCondense = sentCondense.filter((call) => call.outcome === 'ok' && call.wall_ms <= limits.condenseLimitMs).map((call) => call.wall_ms);
  const okTranslate = sentTranslate.filter((call) => call.outcome === 'ok' && call.wall_ms <= limits.translateLimitMs).map((call) => call.wall_ms);
  let count = 0;
  for (const first of okCondense) for (const second of okTranslate) if (first + second <= room) count += 1;
  return roundShare(count / total);
}

function perTransformOf<T>(make: (_transform: QueryTimeoutTransform) => T): PerTransform<T> {
  return {
    condense: make('condense'),
    translate: make('translate'),
    decompose: make('decompose'),
    expand: make('expand'),
  };
}

type Measured = QueryTimeoutProposal['measured'];

/** R2 to R5: every number of the proposal that follows from the measured p50 and p95 alone. */
function deriveNumbers(measured: Measured) {
  const r1 = perTransformOf((transform) => transformTimeoutMs(measured[transform].p95_ms, RULE.floors_ms[transform]));
  const timeouts = perTransformOf((transform) => r1[transform].ms);
  const groupCap = Math.max(...GROUP_TRANSFORMS.map((transform) => timeouts[transform]));
  const oneStepBudget = Math.max(timeouts.condense, groupCap) + RULE.semantic_cache_ms;
  const fit = oneStepBudget <= RULE.today_query_budget_ms;
  const preGeneration = (budget: number): number => up50(budget + RULE.non_query_allowance_ms);

  const shapes: Record<QueryTimeoutOption, { budget: number; cap: number; timeouts: PerTransform<number>; preGeneration: number }> = {
    keep_2000: {
      budget: RULE.today_query_budget_ms,
      cap: Math.min(groupCap, KEEP_LIMIT_MS),
      timeouts: perTransformOf((transform) => Math.min(timeouts[transform], KEEP_LIMIT_MS)),
      preGeneration: RULE.today_pre_generation_p95_ms,
    },
    one_step: { budget: oneStepBudget, cap: groupCap, timeouts, preGeneration: preGeneration(oneStepBudget) },
    two_step: {
      budget: timeouts.condense + groupCap + RULE.semantic_cache_ms,
      cap: groupCap,
      timeouts,
      preGeneration: preGeneration(timeouts.condense + groupCap + RULE.semantic_cache_ms),
    },
  };

  const p50Query = up50(Math.max(measured.condense.p50_ms, measured.translate.p50_ms));
  const options = {} as Record<QueryTimeoutOption, Omit<QueryTimeoutOptionBlock, 'completion_share'>>;
  for (const option of QUERY_TIMEOUT_OPTIONS) {
    const shape = shapes[option];
    const effective = perTransformOf((transform) =>
      transform === 'condense'
        ? shape.timeouts.condense
        : Math.min(shape.timeouts[transform], shape.cap, shape.budget - RULE.semantic_cache_ms),
    );
    options[option] = {
      query_budget_ms: shape.budget,
      group_deadline_cap_ms: shape.cap,
      timeouts_ms: { ...shape.timeouts },
      effective_limit_ms: effective,
      pre_generation_p95_ms: shape.preGeneration,
      latency_budgets: {
        stages: perTransformOf((transform) => Math.min(effective[transform], up50(measured[transform].p95_ms))),
        groups_query: { p50_ms: Math.min(shape.budget, p50Query), p95_ms: shape.budget },
        pre_generation_p95_ms: shape.preGeneration,
        total_p95_ms: shape.preGeneration,
      },
    };
  }
  return {
    timeouts,
    ceiling_bound: perTransformOf((transform) => r1[transform].ceiling_bound),
    group_cap_ms: groupCap,
    options,
    fit,
    selected: (fit ? 'keep_2000' : null) as QueryTimeoutOption | null,
  };
}

function insufficient(transform: string, reason: string): never {
  throw new QueryTimeoutRuleError('measurement_insufficient', reason, transform);
}

function invalid(detail: string): never {
  throw new QueryTimeoutRuleError('invalid_input', detail);
}

/** The calls of one transform after the warm-up drop: ascending seq, the first k removed (as the 06-48 tool does). */
function measuredCalls(calls: readonly QueryLlmCallRecord[], model: string, transform: string): QueryLlmCallRecord[] {
  return calls
    .filter((call) => call.model === model && call.transform === transform)
    .sort((a, b) => a.seq - b.seq)
    .slice(RULE.warmup_drop);
}

/** R1 to R6 on a statistics file and the per-call record it was made from. Pure; throws QueryTimeoutRuleError. */
export function proposeQueryTimeouts(statistics: RuleStatistics, model: string): QueryTimeoutProposal {
  if (!TOKEN_RE.test(model)) invalid('model');
  if (!SHA256_RE.test(statistics.stats_sha256)) invalid('stats_sha256');
  const parsed = QueryLlmStatsSchema.safeParse(statistics.stats);
  if (!parsed.success) invalid('statistics_schema');
  const stats = parsed.data;
  if (stats.drop_first !== RULE.warmup_drop) invalid('drop_first_mismatch');

  const block = stats.by_model[model];
  const lists = {} as PerTransform<QueryLlmCallRecord[]>;
  const measured = {} as Measured;
  for (const transform of QUERY_TIMEOUT_TRANSFORMS) {
    const row = block?.by_transform[transform];
    if (!row) insufficient(transform, 'missing');
    const list = measuredCalls(statistics.calls, model, transform);
    const all = statistics.calls.filter((call) => call.model === model && call.transform === transform);
    if (stats.region !== RULE.region || all.some((call) => call.region !== RULE.region)) insufficient(transform, 'region');
    if (row.ok < RULE.min_ok_calls || row.p50_ms === null || row.p95_ms === null) insufficient(transform, 'too_few_ok');
    if ((row.timeout + row.error) * 100 > MAX_FAILED_PERCENT * row.n) insufficient(transform, 'failed_share');

    const okWall = list.filter((call) => call.outcome === 'ok').map((call) => call.wall_ms);
    const sent = list.filter(isSent).length;
    if (
      sent !== row.n ||
      okWall.length !== row.ok ||
      percentileNearestRank(okWall, 50) !== row.p50_ms ||
      percentileNearestRank(okWall, 95) !== row.p95_ms
    ) {
      invalid('stats_calls_mismatch');
    }
    lists[transform] = list;
    measured[transform] = { n: row.n, ok: row.ok, p50_ms: row.p50_ms, p95_ms: row.p95_ms };
  }

  const derived = deriveNumbers(measured);
  const options = {} as Record<QueryTimeoutOption, QueryTimeoutOptionBlock>;
  for (const option of QUERY_TIMEOUT_OPTIONS) {
    const numbers = derived.options[option];
    const limit = numbers.effective_limit_ms;
    options[option] = {
      ...numbers,
      completion_share: {
        ...perTransformOf((transform) => completionShare(lists[transform], limit[transform])),
        condense_then_translate: pairShare(lists.condense, lists.translate, {
          condenseLimitMs: limit.condense,
          translateLimitMs: Math.min(numbers.timeouts_ms.translate, numbers.group_deadline_cap_ms),
          queryBudgetMs: numbers.query_budget_ms,
        }),
      },
    };
  }

  const proposal: QueryTimeoutProposal = {
    schema_version: 1,
    tool: TOOL,
    rule_version: RULE.version,
    rule: ruleParams(),
    stats_sha256: statistics.stats_sha256,
    calls_sha256: stats.inputs.calls_sha256,
    model,
    region: 'dub1',
    measured,
    timeouts_ms: derived.timeouts,
    ceiling_bound: derived.ceiling_bound,
    share_within_ceiling: perTransformOf((transform) =>
      derived.ceiling_bound[transform] ? shareWithin(lists[transform], RULE.ceiling_ms) : null,
    ),
    group_cap_ms: derived.group_cap_ms,
    options,
    fit: derived.fit,
    selected: derived.selected,
    hyde: { timeout_ms: RULE.hyde_ms, measured: false, note: HYDE_NOTE },
  };
  const checked = QueryTimeoutProposalSchema.safeParse(proposal);
  if (!checked.success) invalid('proposal_schema');
  return checked.data;
}

function ruleParams(): QueryTimeoutProposal['rule'] {
  return {
    version: RULE.version,
    margin: RULE.margin,
    rounding_ms: RULE.rounding_ms,
    ceiling_ms: RULE.ceiling_ms,
    floors_ms: { ...RULE.floors_ms },
    semantic_cache_ms: RULE.semantic_cache_ms,
    non_query_allowance_ms: RULE.non_query_allowance_ms,
    today_query_budget_ms: RULE.today_query_budget_ms,
    today_pre_generation_p95_ms: RULE.today_pre_generation_p95_ms,
    min_ok_calls: RULE.min_ok_calls,
    max_failed_share: RULE.max_failed_share,
    warmup_drop: RULE.warmup_drop,
    region: 'dub1',
    hyde_ms: RULE.hyde_ms,
    kb_shares_timeout_cap_ms: RULE.kb_shares_timeout_cap_ms,
  };
}

/** The bytes the tool writes for a JSON output; also the bytes whose sha256 a decision names. */
export function canonicalJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function sha256(text: string | Buffer): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function stripShares(block: QueryTimeoutOptionBlock): Omit<QueryTimeoutOptionBlock, 'completion_share'> {
  return {
    query_budget_ms: block.query_budget_ms,
    group_deadline_cap_ms: block.group_deadline_cap_ms,
    timeouts_ms: block.timeouts_ms,
    effective_limit_ms: block.effective_limit_ms,
    pre_generation_p95_ms: block.pre_generation_p95_ms,
    latency_budgets: block.latency_budgets,
  };
}

/**
 * A proposal plus an option becomes the decision file. Refused (exit 2) when the proposal fails its schema, holds other
 * rule parameters, holds a number that does not follow from its measured p50 and p95, or when `rule` names an option the
 * proposal did not select. Pure; reads no budgets file.
 */
export function decideQueryTimeouts(proposal: QueryTimeoutProposal, option: QueryTimeoutOption, selectedBy: QueryTimeoutSelectedBy): QueryTimeoutDecision {
  if (!(QUERY_TIMEOUT_OPTIONS as readonly string[]).includes(option)) invalid('option');
  if (selectedBy !== 'rule' && selectedBy !== 'owner') invalid('selected_by');
  const parsed = QueryTimeoutProposalSchema.safeParse(proposal);
  if (!parsed.success) invalid('proposal_schema');
  const checked = parsed.data;
  if (canonicalJson(checked.rule) !== canonicalJson(ruleParams())) {
    throw new QueryTimeoutRuleError('proposal_inconsistent', 'rule_parameters');
  }
  const derived = deriveNumbers(checked.measured);
  const consistent =
    canonicalJson(derived.timeouts) === canonicalJson(checked.timeouts_ms) &&
    canonicalJson(derived.ceiling_bound) === canonicalJson(checked.ceiling_bound) &&
    derived.group_cap_ms === checked.group_cap_ms &&
    derived.fit === checked.fit &&
    derived.selected === checked.selected &&
    QUERY_TIMEOUT_OPTIONS.every((name) => canonicalJson(derived.options[name]) === canonicalJson(stripShares(checked.options[name])));
  if (!consistent) throw new QueryTimeoutRuleError('proposal_inconsistent', 'numbers');
  if (selectedBy === 'rule' && checked.selected !== option) {
    throw new QueryTimeoutRuleError('not_selected_by_rule', option);
  }

  const block = checked.options[option];
  const decision: QueryTimeoutDecision = {
    schema_version: 1,
    tool: TOOL,
    rule_version: RULE.version,
    selected_option: option,
    selected_by: selectedBy,
    proposal_sha256: sha256(canonicalJson(checked)),
    apply: {
      timeouts_ms: { ...block.timeouts_ms },
      hyde_ms: RULE.hyde_ms,
      semantic_cache_ms: RULE.semantic_cache_ms,
      group_deadline_cap_ms: block.group_deadline_cap_ms,
      query_budget_ms: { chat: block.query_budget_ms, embed: block.query_budget_ms },
      kb_shares_timeout_cap_ms: RULE.kb_shares_timeout_cap_ms,
      latency_budgets: block.latency_budgets,
    },
  };
  const output = QueryTimeoutDecisionSchema.safeParse(decision);
  if (!output.success) invalid('decision_schema');
  return output.data;
}

type BudgetsFile = {
  pre_generation?: Record<string, { p95_ms?: unknown } | undefined>;
  profiles?: Record<string, { groups?: { query?: { p95_ms?: unknown } } } | undefined>;
};

/** The two committed values the rule reads (2000 and 1200) must still hold, for chat and embed. */
export function checkBudgetsUnmoved(budgets: unknown): void {
  const file = (budgets ?? {}) as BudgetsFile;
  for (const profile of ['chat', 'embed']) {
    if (file.pre_generation?.[profile]?.p95_ms !== RULE.today_pre_generation_p95_ms) {
      throw new QueryTimeoutRuleError('budgets_moved', `pre_generation ${profile}`);
    }
    if (file.profiles?.[profile]?.groups?.query?.p95_ms !== RULE.today_query_budget_ms) {
      throw new QueryTimeoutRuleError('budgets_moved', `groups query ${profile}`);
    }
  }
}

function readFile(flag: string, file: string): Buffer {
  try {
    return fs.readFileSync(file);
  } catch {
    return invalid(`cannot read --${flag}`);
  }
}

function readJson(flag: string, bytes: Buffer): unknown {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    return invalid(`--${flag} is not valid JSON`);
  }
}

function options(argv: readonly string[], names: readonly string[]): Record<string, string> {
  let values: Record<string, string | undefined>;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      strict: true,
      allowPositionals: false,
      options: Object.fromEntries(names.map((name) => [name, { type: 'string' as const }])),
    }) as { values: Record<string, string | undefined> });
  } catch {
    return invalid('unknown or malformed option');
  }
  for (const name of names) if (!values[name]) invalid(`--${name} is required`);
  return values as Record<string, string>;
}

function propose(argv: readonly string[]): { out: string; text: string; summary: string[] } {
  const values = options(argv, ['stats', 'calls', 'model', 'budgets', 'out']);
  checkBudgetsUnmoved(readJson('budgets', readFile('budgets', values.budgets!)));
  const statsBytes = readFile('stats', values.stats!);
  const callsBytes = readFile('calls', values.calls!);
  const statsParsed = QueryLlmStatsSchema.safeParse(readJson('stats', statsBytes));
  if (!statsParsed.success) invalid('statistics_schema');
  if (sha256(callsBytes) !== statsParsed.data.inputs.calls_sha256) invalid('calls_sha256_mismatch');
  let calls: QueryLlmCallRecord[];
  try {
    calls = parseQueryLlmCalls(callsBytes.toString('utf8'));
  } catch {
    return invalid('calls_record');
  }
  const proposal = proposeQueryTimeouts({ stats: statsParsed.data, stats_sha256: sha256(statsBytes), calls }, values.model!);
  const summary = [
    `${PREFIX} timeouts_ms ${QUERY_TIMEOUT_TRANSFORMS.map((t) => `${t} ${proposal.timeouts_ms[t]}${proposal.ceiling_bound[t] ? ' ceiling_bound' : ''}`).join(', ')}`,
    `${PREFIX} group_cap_ms ${proposal.group_cap_ms}`,
    ...QUERY_TIMEOUT_OPTIONS.map((name) => {
      const block = proposal.options[name];
      return `${PREFIX} ${name}: query_budget_ms ${block.query_budget_ms}, group_deadline_cap_ms ${block.group_deadline_cap_ms}, pre_generation_p95_ms ${block.pre_generation_p95_ms}, condense_then_translate ${block.completion_share.condense_then_translate}`;
    }),
    `${PREFIX} fit ${proposal.fit}, selected ${proposal.selected ?? 'none'}`,
  ];
  return { out: values.out!, text: canonicalJson(proposal), summary };
}

function decide(argv: readonly string[]): { out: string; text: string; summary: string[] } {
  const values = options(argv, ['proposal', 'option', 'selected-by', 'out']);
  const option = values.option!;
  const selectedBy = values['selected-by']!;
  if (!(QUERY_TIMEOUT_OPTIONS as readonly string[]).includes(option)) invalid('--option is keep_2000, one_step or two_step');
  if (selectedBy !== 'rule' && selectedBy !== 'owner') invalid('--selected-by is rule or owner');
  const bytes = readFile('proposal', values.proposal!);
  const parsed = QueryTimeoutProposalSchema.safeParse(readJson('proposal', bytes));
  if (!parsed.success) invalid('proposal_schema');
  if (canonicalJson(parsed.data) !== bytes.toString('utf8')) invalid('proposal_not_written_by_the_tool');
  const decision = decideQueryTimeouts(parsed.data, option as QueryTimeoutOption, selectedBy);
  const summary = [`${PREFIX} selected_option ${decision.selected_option}, selected_by ${decision.selected_by}`];
  return { out: values.out!, text: canonicalJson(decision), summary };
}

/** The CLI: 0 written, 2 invalid input, arguments, budgets_moved or a refused decision, 3 measurement_insufficient. */
export function runQueryTimeoutRule(argv: readonly string[]): number {
  const [command, ...rest] = argv;
  let result: { out: string; text: string; summary: string[] };
  try {
    if (command === 'propose') result = propose(rest);
    else if (command === 'decide') result = decide(rest);
    else invalid('the subcommand is propose or decide');
  } catch (error) {
    if (error instanceof QueryTimeoutRuleError) {
      console.error(error.message);
      return error.exitCode;
    }
    console.error(`${PREFIX} invalid_input`);
    return 2;
  }
  fs.mkdirSync(path.dirname(path.resolve(result.out)), { recursive: true });
  fs.writeFileSync(result.out, result.text);
  for (const line of result.summary) console.log(line);
  console.log(`${PREFIX} written`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runQueryTimeoutRule(process.argv.slice(2));
}
