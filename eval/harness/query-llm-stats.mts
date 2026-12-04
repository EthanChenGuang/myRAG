import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod/v3';
import { normalizeLanguageSettings } from '../../config/rag/validate-language-settings.cjs';
import { getLanguageRegistry } from '../../src/lib/rag/lang/registry.ts';
import { QueryTranslationSchema } from '../../src/lib/rag-eval/contracts.generated.ts';
import { isOtherLanguage, rewriteReferenceLanguage } from '../../src/lib/rag/query/rewrite-language.ts';
import { effectiveQueryParams } from '../../src/lib/rag/query/query-params.ts';

/**
 * A-14 (plan 06-48): turns the per-call record of a live query-LLM run (query-llm-calls.jsonl, plan 06-47, or the probe
 * record of plan 06-52) into a numbers-only statistics file. Variant texts of the optional traces are read to classify
 * their language with the registry detector and are never written or printed (T-06-96). The enabled languages of the
 * reference rule come from each trace's own effective_config (RAG_SUPPORTED_LANGUAGES, RAG_PRIMARY_LANGUAGE), never a flag.
 *
 *   npx tsx eval/harness/query-llm-stats.mts --calls <dir>/query-llm-calls.jsonl --out <file>
 *     [--limits <transform=ms|ms,...>] [--drop-first <k>]
 *     [--traces <traces.jsonl> --golden <golden.jsonl> --compound-categories <a,b> [--excluded-categories <c,d>]
 *      [--max-sub-questions <n>]]
 *
 * Exit codes: 0 written, 2 invalid input or arguments.
 */

const PREFIX = '[Query LLM Stats]';
const TOKEN_RE = /^[A-Za-z0-9_.:/-]{1,128}$/;
const TRANSFORM_RE = /^[a-z][a-z0-9_]{0,31}$/;
const LANGUAGE_CODE_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const OUTCOMES = ['ok', 'timeout', 'error', 'capped'] as const;
const PROTECTED_TOKEN_LOST = 'protected_token_lost';
const LANGUAGE_DROPPED = 'language_dropped';
const DECOMPOSE = 'decompose';
const EXPAND = 'expand';
const SUB_QUESTION_KIND = 'sub_question';
const EXPANDED_KIND = 'expanded';
const STAGE_OK = 'ok';
const SUPPORTED_LANGUAGES_VAR = 'RAG_SUPPORTED_LANGUAGES';
const PRIMARY_LANGUAGE_VAR = 'RAG_PRIMARY_LANGUAGE';
const PLAN_LANGUAGES: readonly string[] = QueryTranslationSchema.shape.target_language.options;

export type QueryLlmStatsOutcome = (typeof OUTCOMES)[number];

/** The keys the tool reads from a per-call record; other keys (error_kind, target_language, ...) are ignored, never echoed. */
export interface QueryLlmCallRecord {
  seq: number;
  transform: string;
  model: string;
  wall_ms: number;
  input_tokens: number | null;
  output_tokens: number | null;
  outcome: QueryLlmStatsOutcome;
  region?: string | null;
}

/** A latency limit in ms for one transform, or for every transform when `transform` is null. */
export interface StatsLimit {
  transform: string | null;
  ms: number;
}

export interface TransformStats {
  /** Calls that were sent: ok, timeout and error; capped calls were never sent. */
  n: number;
  ok: number;
  timeout: number;
  error: number;
  capped: number;
  p50_ms: number | null;
  p95_ms: number | null;
  max_ms: number | null;
  mean_ms: number | null;
  input_tokens: number;
  output_tokens: number;
  /** Per limit in ms: ok calls with wall_ms at or below it, divided by n. */
  share_within: Record<string, number | null>;
}

export interface CallsSummary {
  drop_first: number;
  by_model: Record<string, { by_transform: Record<string, TransformStats> }>;
}

/** The trace fields the decompose block reads (RagTraceSchema: item_id, query_plan, stage_status, stage_counts, effective_config). */
export interface StatsTrace {
  item_id?: string | null;
  effective_config?: { rag_env?: Record<string, string> } | null;
  query_plan?: {
    original: string;
    standalone: string;
    language: string;
    language_detection?: unknown;
    gate: { lang: string; protected_tokens: string[] };
    variants: Array<{ kind: string; text: string }>;
    sub_questions: string[];
    skipped: Array<{ transform: string; reason: string }>;
  } | null;
  stage_status?: Record<string, string>;
  stage_counts?: Record<string, Record<string, number>>;
}

/** The golden fields the decompose block reads (GoldenItemSchema: id, category, language). */
export interface StatsGoldenItem {
  id: string;
  category: string;
  language: string;
}

export interface GroupStats {
  n: number;
  split_share: number | null;
  at_cap_share: number | null;
  mean_fanout: number | null;
}

export interface DecomposeOptions {
  compound: readonly string[];
  excluded: readonly string[];
  maxSubQuestions: number;
  confidenceThreshold: number;
}

export interface DecomposeSummary {
  decompose: {
    groups: { compound: GroupStats; non_compound: GroupStats; excluded: GroupStats };
    kept_language_mismatch: number;
    protected_token_lost_items: number;
    max_sub_questions: number;
    confidence_threshold: number;
    unmatched_traces: number;
  };
  expand: { items_ok: number; kept_language_mismatch: number; language_dropped_items: number };
  language: Record<string, { n: number; language_dropped_share: number | null; reference_other_n: number; same_reference_dropped_share: number | null }>;
  /** Amendment 3: how the reference was reached over the matched traces with a plan; numbers and language codes only. */
  reference: { enabled_languages: string[] | null; enabled_items: number; unconfigured_items: number; condensed_items: number };
}

const Token = z.string().regex(TOKEN_RE);
const Sha256 = z.string().regex(SHA256_RE);
const Count = z.number().int().min(0);
const Rate = z.number().min(0).max(1).nullable();
const Ms = z.number().min(0).nullable();

const TransformStatsSchema = z
  .object({
    n: Count,
    ok: Count,
    timeout: Count,
    error: Count,
    capped: Count,
    p50_ms: Ms,
    p95_ms: Ms,
    max_ms: Ms,
    mean_ms: Ms,
    input_tokens: Count,
    output_tokens: Count,
    share_within: z.record(z.string().regex(/^\d+$/), Rate),
  })
  .strict();

const GroupStatsSchema = z
  .object({ n: Count, split_share: Rate, at_cap_share: Rate, mean_fanout: z.number().min(0).nullable() })
  .strict();

/** The statistics file: numbers, counts, rates, model ids, transform names, group names, language codes and hashes only. */
export const QueryLlmStatsSchema = z
  .object({
    schema_version: z.literal(1),
    tool: z.literal('query-llm-stats'),
    inputs: z
      .object({
        calls_sha256: Sha256,
        calls_count: Count,
        traces_sha256: Sha256.optional(),
        traces_count: Count.optional(),
        golden_sha256: Sha256.optional(),
        golden_count: Count.optional(),
      })
      .strict(),
    drop_first: Count,
    region: Token.nullable(),
    limits: z.array(z.object({ transform: Token.nullable(), ms: Count }).strict()),
    by_model: z.record(Token, z.object({ by_transform: z.record(Token, TransformStatsSchema) }).strict()),
    decompose: z
      .object({
        groups: z.object({ compound: GroupStatsSchema, non_compound: GroupStatsSchema, excluded: GroupStatsSchema }).strict(),
        kept_language_mismatch: Count,
        protected_token_lost_items: Count,
        max_sub_questions: Count,
        confidence_threshold: z.number().min(0).max(1),
        unmatched_traces: Count,
      })
      .strict()
      .optional(),
    expand: z.object({ items_ok: Count, kept_language_mismatch: Count, language_dropped_items: Count }).strict().optional(),
    language: z
      .record(
        z.string().regex(LANGUAGE_CODE_RE),
        z.object({ n: Count, language_dropped_share: Rate, reference_other_n: Count, same_reference_dropped_share: Rate }).strict(),
      )
      .optional(),
    reference: z
      .object({
        enabled_languages: z.array(z.string().regex(LANGUAGE_CODE_RE)).nullable(),
        enabled_items: Count,
        unconfigured_items: Count,
        condensed_items: Count,
      })
      .strict()
      .optional(),
  })
  .strict();

export type QueryLlmStats = z.infer<typeof QueryLlmStatsSchema>;

/** An invalid input or argument; the message names a file kind, a line number and a key name, never a value. */
export class QueryLlmStatsError extends Error {}

/** Nearest rank: values sorted ascending, the element at index ceil(q / 100 * n) - 1; null for no value. */
export function percentileNearestRank(values: readonly number[], q: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((q * sorted.length) / 100) - 1));
  return sorted[index]!;
}

/** `transform=ms` for one transform, a bare `ms` for every transform; comma-separated. */
export function parseLimits(text: string): StatsLimit[] {
  const limits: StatsLimit[] = [];
  for (const raw of text.split(',')) {
    const entry = raw.trim();
    if (entry === '') continue;
    const at = entry.indexOf('=');
    const transform = at < 0 ? null : entry.slice(0, at).trim();
    const value = at < 0 ? entry : entry.slice(at + 1).trim();
    if (transform !== null && !TRANSFORM_RE.test(transform)) throw new QueryLlmStatsError(`${PREFIX} --limits: invalid transform name`);
    if (!/^\d{1,7}$/.test(value)) throw new QueryLlmStatsError(`${PREFIX} --limits: a limit is a whole number of ms`);
    limits.push({ transform, ms: Number(value) });
  }
  return limits;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function nonEmptyLines(text: string): Array<{ line: number; text: string }> {
  return text
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, text: line }))
    .filter((entry) => entry.text.trim() !== '');
}

function parseJsonLine(kind: string, line: number, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new QueryLlmStatsError(`${PREFIX} ${kind} line ${line}: not valid JSON`);
  }
}

/** Parses query-llm-calls.jsonl; a record without a required key or with an unknown outcome stops at its line number. */
export function parseQueryLlmCalls(text: string): QueryLlmCallRecord[] {
  const records: QueryLlmCallRecord[] = [];
  for (const { line, text: raw } of nonEmptyLines(text)) {
    const value = parseJsonLine('calls', line, raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new QueryLlmStatsError(`${PREFIX} calls line ${line}: not an object`);
    const row = value as Record<string, unknown>;
    const fail = (key: string): never => {
      throw new QueryLlmStatsError(`${PREFIX} calls line ${line}: missing or invalid key ${key}`);
    };
    if (!isCount(row.seq)) fail('seq');
    if (typeof row.transform !== 'string' || !TRANSFORM_RE.test(row.transform)) fail('transform');
    if (typeof row.model !== 'string' || !TOKEN_RE.test(row.model)) fail('model');
    if (typeof row.wall_ms !== 'number' || !Number.isFinite(row.wall_ms) || row.wall_ms < 0) fail('wall_ms');
    if (!('input_tokens' in row) || (row.input_tokens !== null && !isCount(row.input_tokens))) fail('input_tokens');
    if (!('output_tokens' in row) || (row.output_tokens !== null && !isCount(row.output_tokens))) fail('output_tokens');
    if (typeof row.outcome !== 'string' || !(OUTCOMES as readonly string[]).includes(row.outcome)) fail('outcome');
    if ('region' in row && row.region !== null && (typeof row.region !== 'string' || !TOKEN_RE.test(row.region) || row.region.length > 32)) fail('region');
    records.push({
      seq: row.seq as number,
      transform: row.transform as string,
      model: row.model as string,
      wall_ms: row.wall_ms as number,
      input_tokens: row.input_tokens as number | null,
      output_tokens: row.output_tokens as number | null,
      outcome: row.outcome as QueryLlmStatsOutcome,
      ...('region' in row ? { region: row.region as string | null } : {}),
    });
  }
  return records;
}

/** One region shared by every record, null when no record carries one; mixed (or partly absent) values are an error. */
export function regionOf(records: readonly QueryLlmCallRecord[]): string | null {
  const values = new Set(records.map((record) => record.region ?? null));
  if (values.size > 1) throw new QueryLlmStatsError(`${PREFIX} calls: records carry different region values`);
  return values.size === 1 ? [...values][0]! : null;
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function share(count: number, total: number): number | null {
  return total > 0 ? round(count / total) : null;
}

function transformStats(calls: readonly QueryLlmCallRecord[], limits: readonly StatsLimit[], transform: string): TransformStats {
  const counts = { ok: 0, timeout: 0, error: 0, capped: 0 };
  let inputTokens = 0;
  let outputTokens = 0;
  const okWall: number[] = [];
  for (const call of calls) {
    counts[call.outcome] += 1;
    inputTokens += call.input_tokens ?? 0;
    outputTokens += call.output_tokens ?? 0;
    if (call.outcome === 'ok') okWall.push(call.wall_ms);
  }
  const n = counts.ok + counts.timeout + counts.error;
  const shareWithin: Record<string, number | null> = {};
  for (const limit of limits) {
    if (limit.transform !== null && limit.transform !== transform) continue;
    shareWithin[String(limit.ms)] = share(okWall.filter((wall) => wall <= limit.ms).length, n);
  }
  return {
    n,
    ...counts,
    p50_ms: percentileNearestRank(okWall, 50),
    p95_ms: percentileNearestRank(okWall, 95),
    max_ms: okWall.length > 0 ? Math.max(...okWall) : null,
    mean_ms: okWall.length > 0 ? round(okWall.reduce((sum, wall) => sum + wall, 0) / okWall.length) : null,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    share_within: shareWithin,
  };
}

/** Per model and transform; `dropFirst` removes the k lowest seq values of each (model, transform) before any statistic. */
export function summarizeQueryLlmCalls(
  records: readonly QueryLlmCallRecord[],
  options: { limits: readonly StatsLimit[]; dropFirst: number },
): CallsSummary {
  const grouped = new Map<string, Map<string, QueryLlmCallRecord[]>>();
  for (const record of records) {
    const byTransform = grouped.get(record.model) ?? new Map<string, QueryLlmCallRecord[]>();
    grouped.set(record.model, byTransform);
    const list = byTransform.get(record.transform) ?? [];
    byTransform.set(record.transform, list);
    list.push(record);
  }
  const byModel: CallsSummary['by_model'] = {};
  for (const model of [...grouped.keys()].sort()) {
    const transforms: Record<string, TransformStats> = {};
    const byTransform = grouped.get(model)!;
    for (const transform of [...byTransform.keys()].sort()) {
      const calls = [...byTransform.get(transform)!].sort((a, b) => a.seq - b.seq).slice(options.dropFirst);
      transforms[transform] = transformStats(calls, options.limits, transform);
    }
    byModel[model] = { by_transform: transforms };
  }
  return { drop_first: options.dropFirst, by_model: byModel };
}

const StatsTraceSchema = z
  .object({
    item_id: z.string().nullable().optional(),
    effective_config: z.object({ rag_env: z.record(z.string()).default({}) }).passthrough().nullable().optional(),
    query_plan: z
      .object({
        original: z.string(),
        standalone: z.string(),
        language: z.string(),
        gate: z.object({ lang: z.string(), protected_tokens: z.array(z.string()) }).passthrough(),
        variants: z.array(z.object({ kind: z.string(), text: z.string() }).passthrough()).default([]),
        sub_questions: z.array(z.string()).default([]),
        skipped: z.array(z.object({ transform: z.string(), reason: z.string() }).passthrough()).default([]),
      })
      .passthrough()
      .nullable()
      .optional(),
    stage_status: z.record(z.string()).default({}),
    stage_counts: z.record(z.record(z.number())).default({}),
  })
  .passthrough();

const StatsGoldenSchema = z
  .object({ id: z.string().min(1), category: z.string().min(1), language: z.string().regex(LANGUAGE_CODE_RE) })
  .passthrough();

/** traces.jsonl of an eval run; an invalid line stops at its line number. */
export function parseStatsTraces(text: string): StatsTrace[] {
  return nonEmptyLines(text).map(({ line, text: raw }) => {
    const parsed = StatsTraceSchema.safeParse(parseJsonLine('traces', line, raw));
    if (!parsed.success) throw new QueryLlmStatsError(`${PREFIX} traces line ${line}: missing or invalid key ${String(parsed.error.issues[0]?.path[0] ?? '')}`);
    return parsed.data as StatsTrace;
  });
}

/** A golden JSONL file; an invalid line stops at its line number. */
export function parseStatsGolden(text: string): StatsGoldenItem[] {
  return nonEmptyLines(text).map(({ line, text: raw }) => {
    const parsed = StatsGoldenSchema.safeParse(parseJsonLine('golden', line, raw));
    if (!parsed.success) throw new QueryLlmStatsError(`${PREFIX} golden line ${line}: missing or invalid key ${String(parsed.error.issues[0]?.path[0] ?? '')}`);
    return { id: parsed.data.id, category: parsed.data.category, language: parsed.data.language };
  });
}

function countOf(trace: StatsTrace, stage: string, key: string): number {
  const value = trace.stage_counts?.[stage]?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function groupStats(fanouts: readonly number[], maxSubQuestions: number): GroupStats {
  const n = fanouts.length;
  if (n === 0) return { n: 0, split_share: null, at_cap_share: null, mean_fanout: null };
  return {
    n,
    split_share: share(fanouts.filter((count) => count >= 2).length, n),
    at_cap_share: share(fanouts.filter((count) => count === maxSubQuestions).length, n),
    mean_fanout: round(fanouts.reduce((sum, count) => sum + count, 0) / n),
  };
}

function isPlanLanguage(language: string): boolean {
  return PLAN_LANGUAGES.includes(language);
}

/**
 * Amendment 3 (WR-01): the enabled languages runQueryLayer passed to `rewriteReferenceLanguage` for this trace
 * (`resolved?.enabled`), read from the trace's own effective_config the way getLanguageSettings reads the environment.
 * Undefined, as in the layer, when both variables are blank, the settings do not validate, there is no primary or no plan
 * language, or the request language was not resolved (the plan then carries no language_detection).
 */
export function traceEnabledLanguages(trace: StatsTrace): readonly string[] | undefined {
  const plan = trace.query_plan ?? null;
  if (!plan || plan.language_detection === undefined || plan.language_detection === null) return undefined;
  const env = trace.effective_config?.rag_env ?? {};
  const supported = env[SUPPORTED_LANGUAGES_VAR];
  const primary = env[PRIMARY_LANGUAGE_VAR];
  if ((supported ?? '').trim() === '' && (primary ?? '').trim() === '') return undefined;
  let settings: ReturnType<typeof normalizeLanguageSettings>;
  try {
    settings = normalizeLanguageSettings(supported, primary, getLanguageRegistry());
  } catch {
    return undefined;
  }
  if (!settings.configured || !settings.primary || settings.languages.length === 0) return undefined;
  const enabled = settings.languages.filter(isPlanLanguage);
  return enabled.length > 0 ? enabled : undefined;
}

/**
 * Amendment 3: the language decompose and expand were asked for, and checked against, on this trace; runQueryLayer's
 * `rewriteLanguage`. A condensed turn (WR-02: the standalone query differs from the original only when condense rewrote it)
 * takes gate.lang; otherwise the shared `rewriteReferenceLanguage` with the trace's enabled languages (WR-01). Null without a plan.
 */
export function traceRewriteLanguage(trace: StatsTrace): string | null {
  const plan = trace.query_plan ?? null;
  if (!plan) return null;
  if (plan.standalone !== plan.original) return plan.gate.lang;
  const reference = rewriteReferenceLanguage(plan.original, plan.gate.protected_tokens, plan.gate.lang, traceEnabledLanguages(trace));
  return isPlanLanguage(reference) ? reference : plan.gate.lang;
}

/**
 * The decompose and expand block of plan 06-50 (key names fixed: 06-50 registers its gates on them). One trace line is one
 * item; a trace without a golden item is counted in `unmatched_traces` and left out of every other number.
 * `kept_language_mismatch` uses the guard's own functions (06-57, `rewrite-language.ts`): the reference is the language the
 * layer asked decompose and expand for (`traceRewriteLanguage`: gate.lang on a condensed turn, else the reference of the
 * trace's original text, protected tokens, gate language and enabled languages), and `isOtherLanguage` with the standalone
 * query as the input, so the metric counts exactly what the guard would have dropped. `reference_other_n` counts the
 * decompose-ok items whose reference is not the golden item's language; `same_reference_dropped_share` is the language-drop
 * share over the other decompose-ok items. `reference` records how the reference was reached; matched traces whose enabled
 * languages differ stop the tool.
 */
export function summarizeDecompose(traces: readonly StatsTrace[], golden: readonly StatsGoldenItem[], options: DecomposeOptions): DecomposeSummary {
  const items = new Map(golden.map((item) => [item.id, item]));
  const compound = new Set(options.compound);
  const excluded = new Set(options.excluded);
  const fanouts = { compound: [] as number[], non_compound: [] as number[], excluded: [] as number[] };
  const languages = new Map<string, { n: number; dropped: number; otherReference: number; sameReferenceDropped: number }>();
  let unmatched = 0;
  let decomposeMismatch = 0;
  let expandMismatch = 0;
  let protectedLost = 0;
  let expandOk = 0;
  let expandLanguageDropped = 0;
  let enabledSet: string | null = null;
  let enabledItems = 0;
  let unconfiguredItems = 0;
  let condensedItems = 0;

  for (const trace of traces) {
    const item = trace.item_id ? items.get(trace.item_id) : undefined;
    if (!item) {
      unmatched += 1;
      continue;
    }
    const plan = trace.query_plan ?? null;
    const reference = traceRewriteLanguage(trace);
    if (plan) {
      const enabled = traceEnabledLanguages(trace);
      if (enabled === undefined) unconfiguredItems += 1;
      else {
        const key = [...enabled].sort().join(',');
        if (enabledSet !== null && enabledSet !== key) throw new QueryLlmStatsError(`${PREFIX} traces carry different enabled languages`);
        enabledSet = key;
        enabledItems += 1;
      }
      if (plan.standalone !== plan.original) condensedItems += 1;
    }
    if (trace.stage_status?.[DECOMPOSE] === STAGE_OK) {
      const group = excluded.has(item.category) ? 'excluded' : compound.has(item.category) ? 'compound' : 'non_compound';
      fanouts[group].push(plan?.sub_questions.length ?? 0);
      const entry = languages.get(item.language) ?? { n: 0, dropped: 0, otherReference: 0, sameReferenceDropped: 0 };
      entry.n += 1;
      const dropped = countOf(trace, DECOMPOSE, LANGUAGE_DROPPED) >= 1;
      if (dropped) entry.dropped += 1;
      if (reference !== null && reference !== item.language) entry.otherReference += 1;
      else if (dropped) entry.sameReferenceDropped += 1;
      languages.set(item.language, entry);
    }
    if (trace.stage_status?.[EXPAND] === STAGE_OK) expandOk += 1;
    if (countOf(trace, EXPAND, LANGUAGE_DROPPED) >= 1) expandLanguageDropped += 1;
    if (!plan || reference === null) continue;
    for (const variant of plan.variants) {
      if (variant.kind !== SUB_QUESTION_KIND && variant.kind !== EXPANDED_KIND) continue;
      if (!isOtherLanguage(variant.text, reference, options.confidenceThreshold, plan.standalone)) continue;
      if (variant.kind === SUB_QUESTION_KIND) decomposeMismatch += 1;
      else expandMismatch += 1;
    }
    if (plan.skipped.some((entry) => entry.reason === PROTECTED_TOKEN_LOST && (entry.transform === DECOMPOSE || entry.transform === EXPAND))) {
      protectedLost += 1;
    }
  }

  const language: DecomposeSummary['language'] = {};
  for (const code of [...languages.keys()].sort()) {
    const entry = languages.get(code)!;
    language[code] = {
      n: entry.n,
      language_dropped_share: share(entry.dropped, entry.n),
      reference_other_n: entry.otherReference,
      same_reference_dropped_share: share(entry.sameReferenceDropped, entry.n - entry.otherReference),
    };
  }
  return {
    decompose: {
      groups: {
        compound: groupStats(fanouts.compound, options.maxSubQuestions),
        non_compound: groupStats(fanouts.non_compound, options.maxSubQuestions),
        excluded: groupStats(fanouts.excluded, options.maxSubQuestions),
      },
      kept_language_mismatch: decomposeMismatch,
      protected_token_lost_items: protectedLost,
      max_sub_questions: options.maxSubQuestions,
      confidence_threshold: options.confidenceThreshold,
      unmatched_traces: unmatched,
    },
    expand: { items_ok: expandOk, kept_language_mismatch: expandMismatch, language_dropped_items: expandLanguageDropped },
    language,
    reference: {
      enabled_languages: enabledSet === null ? null : enabledSet.split(','),
      enabled_items: enabledItems,
      unconfigured_items: unconfiguredItems,
      condensed_items: condensedItems,
    },
  };
}

function sha256(bytes: Buffer): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function readInput(kind: string, file: string): Buffer {
  try {
    return fs.readFileSync(file);
  } catch {
    throw new QueryLlmStatsError(`${PREFIX} cannot read the --${kind} file`);
  }
}

function categoryList(text: string | undefined): string[] {
  return (text ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}

function wholeNumber(flag: string, text: string | undefined, fallback: number): number {
  if (text === undefined) return fallback;
  if (!/^\d{1,4}$/.test(text.trim())) throw new QueryLlmStatsError(`${PREFIX} --${flag} must be a whole number`);
  return Number(text.trim());
}

function cell(value: number | null): string {
  if (value === null) return '-';
  return Number.isInteger(value) ? String(value) : value.toFixed(3);
}

/** One summary table on stdout with the same numbers as the file; model ids and transform names are the only words. */
function printSummary(stats: QueryLlmStats): void {
  const limitKeys = [...new Set(stats.limits.map((limit) => String(limit.ms)))];
  const header = ['transform', 'n', 'ok', 'timeout', 'error', 'capped', 'p50_ms', 'p95_ms', 'max_ms', 'mean_ms', 'in_tokens', 'out_tokens', ...limitKeys.map((ms) => `within_${ms}`)];
  console.log(`${PREFIX} calls ${stats.inputs.calls_count}, drop_first ${stats.drop_first}, region ${stats.region ?? '-'}`);
  for (const [model, block] of Object.entries(stats.by_model)) {
    console.log(`${PREFIX} model ${model}`);
    console.log(header.join('\t'));
    for (const [transform, row] of Object.entries(block.by_transform)) {
      const within = limitKeys.map((ms) => (ms in row.share_within ? cell(row.share_within[ms]!) : '-'));
      console.log(
        [transform, row.n, row.ok, row.timeout, row.error, row.capped, cell(row.p50_ms), cell(row.p95_ms), cell(row.max_ms), cell(row.mean_ms), row.input_tokens, row.output_tokens, ...within].join('\t'),
      );
    }
  }
  if (stats.decompose && stats.expand && stats.language) {
    for (const [group, row] of Object.entries(stats.decompose.groups)) {
      console.log(`${PREFIX} decompose ${group}: n ${row.n}, split ${cell(row.split_share)}, at_cap ${cell(row.at_cap_share)}, mean_fanout ${cell(row.mean_fanout)}`);
    }
    console.log(
      `${PREFIX} decompose kept_language_mismatch ${stats.decompose.kept_language_mismatch}, protected_token_lost_items ${stats.decompose.protected_token_lost_items}, unmatched_traces ${stats.decompose.unmatched_traces}`,
    );
    console.log(
      `${PREFIX} expand items_ok ${stats.expand.items_ok}, kept_language_mismatch ${stats.expand.kept_language_mismatch}, language_dropped_items ${stats.expand.language_dropped_items}`,
    );
    for (const [code, row] of Object.entries(stats.language)) {
      console.log(
        `${PREFIX} language ${code}: n ${row.n}, language_dropped_share ${cell(row.language_dropped_share)}, reference_other_n ${row.reference_other_n}, same_reference_dropped_share ${cell(row.same_reference_dropped_share)}`,
      );
    }
    if (stats.reference) {
      console.log(
        `${PREFIX} reference enabled_languages ${stats.reference.enabled_languages?.join(',') ?? '-'}, enabled_items ${stats.reference.enabled_items}, unconfigured_items ${stats.reference.unconfigured_items}, condensed_items ${stats.reference.condensed_items}`,
      );
    }
  }
}

function buildStats(argv: readonly string[]): { stats: QueryLlmStats; out: string } {
  let values: Record<string, string | undefined>;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      strict: true,
      allowPositionals: false,
      options: {
        calls: { type: 'string' },
        out: { type: 'string' },
        limits: { type: 'string' },
        'drop-first': { type: 'string' },
        traces: { type: 'string' },
        golden: { type: 'string' },
        'compound-categories': { type: 'string' },
        'excluded-categories': { type: 'string' },
        'max-sub-questions': { type: 'string' },
      },
    }) as { values: Record<string, string | undefined> });
  } catch {
    throw new QueryLlmStatsError(`${PREFIX} unknown or malformed option`);
  }
  if (!values.calls || !values.out) throw new QueryLlmStatsError(`${PREFIX} --calls and --out are required`);
  const withTraces = values.traces !== undefined || values.golden !== undefined;
  if (withTraces && (!values.traces || !values.golden)) throw new QueryLlmStatsError(`${PREFIX} --traces and --golden go together`);
  if (!withTraces && (values['compound-categories'] || values['excluded-categories'] || values['max-sub-questions'])) {
    throw new QueryLlmStatsError(`${PREFIX} the category and sub-question options need --traces and --golden`);
  }

  const limits = parseLimits(values.limits ?? '');
  const dropFirst = wholeNumber('drop-first', values['drop-first'], 0);
  const callsBytes = readInput('calls', values.calls);
  const records = parseQueryLlmCalls(callsBytes.toString('utf8'));
  const region = regionOf(records);
  const summary = summarizeQueryLlmCalls(records, { limits, dropFirst });

  const inputs: QueryLlmStats['inputs'] = { calls_sha256: sha256(callsBytes), calls_count: records.length };
  let decomposeBlock: Pick<QueryLlmStats, 'decompose' | 'expand' | 'language' | 'reference'> = {};
  if (withTraces) {
    const compound = categoryList(values['compound-categories']);
    const excluded = categoryList(values['excluded-categories']);
    if (compound.length === 0) throw new QueryLlmStatsError(`${PREFIX} --compound-categories is required with --traces`);
    if (compound.some((category) => excluded.includes(category))) throw new QueryLlmStatsError(`${PREFIX} a category is both compound and excluded`);
    const params = effectiveQueryParams('eval');
    const maxSubQuestions = wholeNumber('max-sub-questions', values['max-sub-questions'], params.max_sub_questions);
    if (maxSubQuestions < 1) throw new QueryLlmStatsError(`${PREFIX} --max-sub-questions must be at least 1`);
    const tracesBytes = readInput('traces', values.traces!);
    const goldenBytes = readInput('golden', values.golden!);
    const traces = parseStatsTraces(tracesBytes.toString('utf8'));
    const golden = parseStatsGolden(goldenBytes.toString('utf8'));
    inputs.traces_sha256 = sha256(tracesBytes);
    inputs.traces_count = traces.length;
    inputs.golden_sha256 = sha256(goldenBytes);
    inputs.golden_count = golden.length;
    decomposeBlock = summarizeDecompose(traces, golden, {
      compound,
      excluded,
      maxSubQuestions,
      confidenceThreshold: params.language_confidence_threshold,
    });
  }

  const candidate = {
    schema_version: 1 as const,
    tool: 'query-llm-stats' as const,
    inputs,
    drop_first: summary.drop_first,
    region,
    limits: limits.map((limit) => ({ transform: limit.transform, ms: limit.ms })),
    by_model: summary.by_model,
    ...decomposeBlock,
  };
  const parsed = QueryLlmStatsSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new QueryLlmStatsError(`${PREFIX} the statistics failed the output schema at ${String(parsed.error.issues[0]?.path[0] ?? '')}`);
  }
  return { stats: parsed.data, out: values.out };
}

/** The CLI: 0 written, 2 invalid input or arguments (nothing written). */
export function runQueryLlmStats(argv: readonly string[]): number {
  let built: { stats: QueryLlmStats; out: string };
  try {
    built = buildStats(argv);
  } catch (error) {
    console.error(error instanceof QueryLlmStatsError ? error.message : `${PREFIX} invalid input`);
    return 2;
  }
  fs.mkdirSync(path.dirname(path.resolve(built.out)), { recursive: true });
  fs.writeFileSync(built.out, `${JSON.stringify(built.stats, null, 2)}\n`);
  printSummary(built.stats);
  console.log(`${PREFIX} written`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runQueryLlmStats(process.argv.slice(2));
}
