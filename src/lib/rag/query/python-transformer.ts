import { z } from 'zod/v3';
import { QueryPlanSchema } from '@/lib/rag-eval/contracts.generated';
import type { TraceCollector } from '../trace/collector';
import { QueryLlmError, type QueryLlmTransform } from './llm';
import type { PostCheckLimits, PostCheckSkip } from './post-checks';
import { renderTerminologyAddendum } from './prompts/render';
import type { Lang } from './rewrite-gate';
import type {
  CondenseInput,
  CondenseResult,
  DecomposeResult,
  ExpandResult,
  HydeResult,
  QueryTransformer,
  TransformDecomposeInput,
  TransformExpandInput,
  TransformHydeInput,
  TransformTranslateInput,
  TranslateResult,
} from './transformer';

// Phase 8 stage 3 (PYR-03, D-19, D-04, D-34): an eval-only QueryTransformer whose rewrites run in the loopback Python worker. condense
// is one worker call; expand, HyDE, decompose and translate of one request share one group call, which Python runs concurrently.
// TS keeps the gate, the protected tokens, the glossary and terminology reads, budgets, plan and trace, and sends what it computed.
// There is no fallback to the native transformer: a failed or malformed worker reply fails each transform that waited on it.

/** The stage marker an eval trace carries for each worker call that served a transform (status ok only). */
export const PYTHON_TRANSFORM_STAGE = 'python_transform';

const PARALLEL = ['expand', 'hyde', 'decompose', 'translate'] as const;
type ParallelName = (typeof PARALLEL)[number];

type WireLimits = { variant_max_chars: number; variant_max_ratio: number; max_sub_questions: number };
type WireBase = { query: string; language: Lang; protected_tokens: string[]; limits?: WireLimits };

export type PythonCondenseBody = WireBase & {
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  glossary_protected: string[];
  terminology_addendum: string;
};
export type PythonExpandBody = WireBase & { max_items: number; glossary_protected: string[] };
export type PythonHydeBody = WireBase & { terminology_addendum: string };
export type PythonDecomposeBody = WireBase & {
  glossary_protected: string[];
  required_terms?: Array<{ cls: string; surface: string; forms: string[]; verbatim: boolean }>;
};
export type PythonTranslateBody = WireBase & { targets: Lang[]; max_items?: number };
export type PythonGroupBody = {
  expand?: PythonExpandBody;
  hyde?: PythonHydeBody;
  decompose?: PythonDecomposeBody;
  translate?: PythonTranslateBody;
};

/**
 * What the adapter tells the harness besides the worker's own counts (stage-3 WR-01): a reply it refused, an input this port does not
 * serve, and a fake-LLM error outcome (an ordinary transform skip). The first two fail a --python-transforms run.
 */
export type PythonTransformReport = 'reply_refused' | 'unsupported' | 'transform_error';

/** The two worker calls (eval/harness/python-retrieval.mts); each answers the parsed JSON reply or throws. */
export interface PythonTransformCall {
  condense(body: PythonCondenseBody, signal: AbortSignal): Promise<unknown>;
  group(body: PythonGroupBody, signal: AbortSignal): Promise<unknown>;
  /** Told once per refused reply, per refused input and per transform error outcome. */
  report?(event: PythonTransformReport): void;
}

/** A worker reply the schema refused, or one that does not answer exactly the transforms sent; names the call only. */
export class PythonTransformReplyError extends Error {
  constructor(readonly call: 'condense' | 'group') {
    super(`[Python Transform] malformed ${call} reply`);
    this.name = 'PythonTransformReplyError';
  }
}

/** An input this port does not serve (sub-question filters, the translation glossary); refused, never ignored. */
export class PythonTransformUnsupported extends Error {
  constructor(readonly transform: QueryLlmTransform) {
    super(`[Python Transform] ${transform}: unsupported input`);
    this.name = 'PythonTransformUnsupported';
  }
}

// The replies, mirroring rag_sidecar.retrieval.transform.wire and .protocol (strict: an unknown or missing field is refused).
const LangSchema = QueryPlanSchema.shape.language;
const PostCheckSkipSchema = z
  .object({
    kind: z.enum(['condense', 'expand', 'translate', 'decompose', 'hyde']),
    reason: z.enum(['protected_token_lost', 'length', 'empty', 'cap', 'error']),
    index: z.number().int().nonnegative().nullable(),
    count: z.number().int().nonnegative().nullable(),
  })
  .strict();
const NativeSkipSchema = z.object({ transform: z.enum(['expand', 'hyde', 'decompose']), reason: z.literal('error') }).strict();
const SkippedSchema = z.array(z.union([PostCheckSkipSchema, NativeSkipSchema]));
const CondenseResultSchema = z
  .object({ standalone: z.string(), pass_through: z.boolean(), skip: PostCheckSkipSchema.nullable(), reported_language: LangSchema.nullable() })
  .strict();
const ExpandResultSchema = z
  .object({
    variants: z.array(
      z.object({ text: z.string(), language: LangSchema, kind: z.literal('expanded'), legs: z.literal('both'), protected_ok: z.literal(true) }).strict(),
    ),
    skipped: SkippedSchema,
  })
  .strict();
const HydeResultSchema = z
  .object({
    variant: z
      .object({ text: z.string(), language: LangSchema, kind: z.literal('hyde'), legs: z.literal('dense'), protected_ok: z.boolean() })
      .strict()
      .nullable(),
    truncated: z.boolean(),
    skipped: SkippedSchema,
  })
  .strict();
const DecomposeResultSchema = z
  .object({
    variants: z.array(
      z
        .object({
          text: z.string(),
          language: LangSchema,
          kind: z.literal('sub_question'),
          legs: z.literal('both'),
          protected_ok: z.literal(true),
          sub_question_index: z.number().int().nonnegative(),
        })
        .strict(),
    ),
    not_compound: z.boolean(),
    skipped: SkippedSchema,
    completeness: QueryPlanSchema.shape.completeness.unwrap().nullable(),
    filter_trace: z.array(QueryPlanSchema.shape.filter_trace.unwrap().element).nullable(),
  })
  .strict();
const TranslateResultSchema = z
  .object({
    variants: z.array(z.object({ kind: z.literal('translated'), language: LangSchema, text: z.string() }).strict()),
    skipped: z.array(
      z
        .object({
          kind: z.literal('translate'),
          target: LangSchema,
          reason: z.enum(['protected_token_lost', 'length', 'empty', 'cap', 'error', 'glossary_term_lost', 'invalid_output', 'unavailable', 'aborted']),
        })
        .strict(),
    ),
    source_language: LangSchema.nullable(),
  })
  .strict();
const TransformFailedSchema = z
  .object({
    outcome: z.literal('error'),
    error: z
      .object({
        transform: z.enum(['condense', 'expand', 'hyde', 'decompose', 'translate']),
        kind: z.enum(['unavailable', 'aborted', 'invalid_output', 'error', 'unsupported']),
      })
      .strict(),
  })
  .strict();
const outcome = <T extends z.ZodTypeAny>(result: T) =>
  z.discriminatedUnion('outcome', [z.object({ outcome: z.literal('result'), result }).strict(), TransformFailedSchema]);

export const PythonCondenseReplySchema = z.object({ condense: outcome(CondenseResultSchema) }).strict();
export const PythonGroupReplySchema = z
  .object({
    expand: outcome(ExpandResultSchema).optional(),
    hyde: outcome(HydeResultSchema).optional(),
    decompose: outcome(DecomposeResultSchema).optional(),
    translate: outcome(TranslateResultSchema).optional(),
  })
  .strict();

type Failed = z.infer<typeof TransformFailedSchema>;

function limitsWire(limits: PostCheckLimits | undefined): { limits?: WireLimits } {
  return limits
    ? { limits: { variant_max_chars: limits.variantMaxChars, variant_max_ratio: limits.variantMaxRatio, max_sub_questions: limits.maxSubQuestions } }
    : {};
}

function baseWire(input: { query: string; language: Lang; protectedTokens: readonly string[]; limits?: PostCheckLimits }): WireBase {
  return { query: input.query, language: input.language, protected_tokens: [...input.protectedTokens], ...limitsWire(input.limits) };
}

function skipOf(entry: z.infer<typeof PostCheckSkipSchema> | z.infer<typeof NativeSkipSchema>): ExpandResult['skipped'][number] {
  if ('transform' in entry) return { transform: entry.transform, reason: entry.reason };
  const skip: PostCheckSkip = { kind: entry.kind, reason: entry.reason };
  if (entry.index !== null) skip.index = entry.index;
  if (entry.count !== null) skip.count = entry.count;
  return skip;
}

function thrown(failed: Failed, report: (event: PythonTransformReport) => void): Error {
  if (failed.error.kind === 'unsupported') {
    report('unsupported');
    return new PythonTransformUnsupported(failed.error.transform);
  }
  report('transform_error');
  return new QueryLlmError(failed.error.kind, failed.error.transform);
}

function condenseResult(result: z.infer<typeof CondenseResultSchema>): CondenseResult {
  return {
    standalone: result.standalone,
    passThrough: result.pass_through,
    skip: result.skip ? (skipOf(result.skip) as PostCheckSkip) : null,
    ...(result.reported_language !== null ? { reportedLanguage: result.reported_language } : {}),
  };
}

function expandResult(result: z.infer<typeof ExpandResultSchema>): ExpandResult {
  return {
    variants: result.variants.map((variant) => ({ text: variant.text, language: variant.language, kind: 'expanded', legs: 'both', protectedOk: true })),
    skipped: result.skipped.map(skipOf),
  };
}

function hydeResult(result: z.infer<typeof HydeResultSchema>): HydeResult {
  const { variant } = result;
  return {
    variant: variant ? { text: variant.text, language: variant.language, kind: 'hyde', legs: 'dense', protectedOk: variant.protected_ok } : null,
    truncated: result.truncated,
    skipped: result.skipped.map(skipOf),
  };
}

function decomposeResult(result: z.infer<typeof DecomposeResultSchema>): DecomposeResult {
  return {
    variants: result.variants.map((variant) => ({
      text: variant.text,
      language: variant.language,
      kind: 'sub_question',
      legs: 'both',
      protectedOk: true,
      subQuestionIndex: variant.sub_question_index,
    })),
    notCompound: result.not_compound,
    skipped: result.skipped.map(skipOf),
    ...(result.completeness !== null ? { completeness: { ...result.completeness } } : {}),
    ...(result.filter_trace !== null ? { filterTrace: result.filter_trace.map((entry) => ({ ...entry })) } : {}),
  };
}

function translateResult(result: z.infer<typeof TranslateResultSchema>): TranslateResult {
  return {
    variants: result.variants.map((variant) => ({ kind: 'translated', language: variant.language, text: variant.text })),
    skipped: result.skipped.map((entry) => ({ kind: 'translate', target: entry.target, reason: entry.reason })),
    ...(result.source_language !== null ? { sourceLanguage: result.source_language } : {}),
  };
}

const READERS = {
  expand: expandResult,
  hyde: hydeResult,
  decompose: decomposeResult,
  translate: translateResult,
} as const;

interface Member {
  resolve(value: unknown): void;
  reject(error: unknown): void;
  signal: AbortSignal;
}

interface GroupBatch {
  body: PythonGroupBody;
  members: Partial<Record<ParallelName, Member>>;
}

/** Aborts once every signal has aborted, so the shared call stops only when no transform still waits on it. */
function whenAllAborted(signals: readonly AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  let left = signals.filter((signal) => !signal.aborted).length;
  if (left === 0) controller.abort();
  for (const signal of signals) {
    if (signal.aborted) continue;
    signal.addEventListener(
      'abort',
      () => {
        left -= 1;
        if (left === 0) controller.abort();
      },
      { once: true },
    );
  }
  return controller.signal;
}

/**
 * The transformer of one eval request (RagDeps.queryTransformerOverride builds one per request). The parallel transforms called in
 * the same turn of the event loop join one group call, sent once those calls are in (setImmediate); a transform called again, or
 * called after its group was sent, starts a new group. Each worker call that served at least one result records one
 * `python_transform` marker (ok); an error-only reply records none.
 */
export function createPythonEvalTransformer(call: PythonTransformCall, request: { collector?: TraceCollector } = {}): QueryTransformer {
  const { collector } = request;
  let open: GroupBatch | null = null;
  const report = (event: PythonTransformReport) => call.report?.(event);
  const unsupported = (transform: QueryLlmTransform) => {
    report('unsupported');
    return Promise.reject(new PythonTransformUnsupported(transform));
  };

  const mark = (startedAt: number, counts: Record<string, number>) => {
    if (collector) collector.record({ name: PYTHON_TRANSFORM_STAGE, status: 'ok', startedAt, endedAt: collector.now(), counts });
  };

  async function dispatch(batch: GroupBatch): Promise<void> {
    const names = PARALLEL.filter((name) => batch.members[name] !== undefined);
    const members = names.map((name) => batch.members[name]!);
    const failAll = (error: unknown) => {
      for (const member of members) member.reject(error);
    };
    const startedAt = collector?.now() ?? 0;
    let raw: unknown;
    try {
      raw = await call.group(batch.body, whenAllAborted(members.map((member) => member.signal)));
    } catch (error) {
      failAll(error);
      return;
    }
    const parsed = PythonGroupReplySchema.safeParse(raw);
    if (!parsed.success || PARALLEL.some((name) => (parsed.data[name] !== undefined) !== names.includes(name))) {
      report('reply_refused');
      failAll(new PythonTransformReplyError('group'));
      return;
    }
    if (names.some((name) => parsed.data[name]!.outcome === 'result')) mark(startedAt, { group_transforms: names.length });
    for (const name of names) {
      const answer = parsed.data[name]!;
      const member = batch.members[name]!;
      if (answer.outcome === 'error') member.reject(thrown(answer, report));
      else member.resolve((READERS[name] as (value: unknown) => unknown)(answer.result));
    }
  }

  function join<T>(name: ParallelName, body: NonNullable<PythonGroupBody[ParallelName]>, signal: AbortSignal): Promise<T> {
    if (!open || open.members[name]) {
      const batch: GroupBatch = { body: {}, members: {} };
      open = batch;
      setImmediate(() => {
        if (open === batch) open = null;
        void dispatch(batch);
      });
    }
    const batch: GroupBatch = open;
    (batch.body as Record<string, unknown>)[name] = body;
    return new Promise<T>((resolve, reject) => {
      batch.members[name] = { resolve: resolve as (value: unknown) => void, reject, signal };
    });
  }

  return {
    framework: 'llamaindex',
    async condense(input: CondenseInput): Promise<CondenseResult> {
      const body: PythonCondenseBody = {
        ...baseWire(input),
        history: input.history.map((turn) => ({ role: turn.role, content: turn.content })),
        glossary_protected: [...(input.glossaryProtected ?? [])],
        terminology_addendum: input.terminology ? renderTerminologyAddendum(input.terminology) : '',
      };
      const startedAt = collector?.now() ?? 0;
      const raw = await call.condense(body, input.signal);
      const parsed = PythonCondenseReplySchema.safeParse(raw);
      if (!parsed.success) {
        report('reply_refused');
        throw new PythonTransformReplyError('condense');
      }
      const answer = parsed.data.condense;
      if (answer.outcome === 'error') throw thrown(answer, report);
      mark(startedAt, { condense: 1 });
      return condenseResult(answer.result);
    },
    expand(input: TransformExpandInput): Promise<ExpandResult> {
      const body: PythonExpandBody = { ...baseWire(input), max_items: input.maxItems, glossary_protected: [...(input.glossaryProtected ?? [])] };
      return join<ExpandResult>('expand', body, input.signal);
    },
    hyde(input: TransformHydeInput): Promise<HydeResult> {
      const body: PythonHydeBody = { ...baseWire(input), terminology_addendum: input.terminology ? renderTerminologyAddendum(input.terminology) : '' };
      return join<HydeResult>('hyde', body, input.signal);
    },
    decompose(input: TransformDecomposeInput): Promise<DecomposeResult> {
      if (input.subqFilters) return unsupported('decompose');
      const body: PythonDecomposeBody = {
        ...baseWire(input),
        glossary_protected: [...(input.glossaryProtected ?? [])],
        ...(input.requiredTerms
          ? { required_terms: input.requiredTerms.map((term) => ({ cls: term.cls, surface: term.surface, forms: [...term.forms], verbatim: term.verbatim })) }
          : {}),
      };
      return join<DecomposeResult>('decompose', body, input.signal);
    },
    translate(input: TransformTranslateInput): Promise<TranslateResult> {
      if (input.glossary) return unsupported('translate');
      const body: PythonTranslateBody = {
        ...baseWire(input),
        targets: [...input.targets],
        ...(input.maxItems !== undefined ? { max_items: input.maxItems } : {}),
      };
      return join<TranslateResult>('translate', body, input.signal);
    },
  };
}
