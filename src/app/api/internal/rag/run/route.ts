import crypto from 'node:crypto';
import { asSchema, type ModelMessage } from 'ai';
import { NextRequest, NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { validateRequest } from '@/lib/api-middleware';
import { classifyQuery } from '@/lib/query-classifier';
import {
  answerLanguageOptions,
  appendAnswerLanguage,
  type AnswerLanguageOptions,
  BINDING_DOC_TYPES,
  CORE_STAGES,
  countTokens,
  createCitationSession,
  currentModelRoutingConfig,
  effectiveQueryParams,
  initialModelRoute,
  resolveRequestedModel,
  routeModel,
  type ModelRouteTrace,
  createCitationRecheck,
  scheduleSecurityEvent,
  scopeAccessFilter,
  createTraceCollector,
  defaultQueryContext,
  untaggedVoiceContext,
  type VoiceResult,
  awaitPreGenerationDelay,
  traceCacheState,
  type TraceCollector,
  type TenantScope,
  detectLanguage,
  evalScope,
  bodyNamesAccessGroups,
  resolveAccessScope,
  answerStructureFor,
  decomposedAnswerEffective,
  decomposedAnswerFor,
  type AnswerStructure,
  type DecomposedAnswerInput,
  cacheSourcesFromResult,
  finishTrace,
  groundednessEligibility,
  IDENTIFIER_NOT_FOUND,
  contentIdentifierNorms,
  currentAsOfFilter,
  currentAttributeFilterMode,
  currentLexicalVersion,
  hashSystemPromptTemplate,
  isCacheHitResult,
  OPTIONAL_STAGES,
  parseRetrievalFilters,
  requestsCurrentVersions,
  resolveScopesFilter,
  ScopeFilterError,
  AttributeFilterError,
  checkExplicitAttributeFilter,
  readGenerationConfig,
  injectionTraceVersions,
  RERANK_TEXT_VERSION,
  runRetrieval,
  scopeKey,
  scoreAnswerGroundedness,
  topkRedundancy,
  storeCacheAnswerNow,
  type AnswerGroundedness,
  type CitationSession,
  type ClaudeTurnFacts,
  type RetrievalCacheContext,
  type RetrievalFilterInput,
  type RetrievalOptions,
  type RetrievalResult,
  type StageName,
  type StageOverrides,
  detectMixedVersions,
  versionConflictTrace,
  applyAnswerPipelineToText,
  NO_ANSWER_SENTINEL,
  attributeSourceChunks,
  buildSentenceRecords,
  CLAUDE_MAX_OUTPUT_TOKENS,
  createAnswerTurn,
  readAnswerConfig,
  type AnswerTextPipelineResult,
  type AnswerTurn,
  buildAliasMap,
  buildCalculateTool,
  createCalcTraceHolder,
  createCitationLabeler,
  mayOfferCalc,
  runCalcChecks,
  calcBlocksFromRetrieval,
  calcFallbackLanguages,
  calcToolSources,
  shouldOfferCalcTool,
  turnCanUseTools,
  observeCalc,
  type CalcObserved,
  answerReserveTokens,
  assertQuestionLast,
  CALCULATE_TOOL_NAME,
  currentDocumentTokenTarget,
  decideOutputCap,
  finalizePromptBudget,
  modelContextLength,
  modelFamily,
  planPromptBudget,
  PROMPT_BUDGET_EXCEEDED,
  PromptOrderError,
  type BudgetMessage,
  type PromptBudgetPlan,
  referenceKeysParams,
  toStageRetrievalOverrides,
} from '@/lib/rag';
import { RagRunRequestSchema, RagTraceSchema, type RagRunRequest, type RagTrace } from '@/lib/rag-eval/contracts.generated';
import { checkEvalAccess } from '@/lib/rag-eval/auth';
import {
  answerRulesTraceFields,
  buildEffectiveConfig,
  configHash,
  outputGuardTraceSummary,
  residualOutputFindings,
  retrievalBackendTrace,
  evalTraceLanguages,
} from '@/lib/rag-eval/trace';
import {
  buildEvalAnswerSystemPrompt,
  buildEvalBudgetMessages,
  buildEvalBudgetSystemPrompt,
  evalGroundednessRequest,
  evalModelOutputLimit,
  evalModelToolCapability,
  generateEvalAnswerDetailed,
  type EvalAnswerUsage,
  type EvalBudgetInput,
  isGPTGeneratorModel,
  resolveEvalPromptTemplate,
  resolveGeneratorModel,
  type EvalConversationTurn,
} from '@/lib/rag-eval/answer';
import type { CitationRecord } from '@/lib/rag-eval/contracts.generated';

export const runtime = 'nodejs';

type RetrievalOverridesInput = NonNullable<RagRunRequest['options']>['retrieval_overrides'];
type RetrievalFiltersInput = NonNullable<RagRunRequest['options']>['retrieval_filters'];
type RetrievalOverrides = NonNullable<StageOverrides['retrievalOverrides']>;

function toRetrievalOverrides(input: RetrievalOverridesInput | undefined): RetrievalOverrides | undefined {
  return toStageRetrievalOverrides(input);
}

function toFilterBody(input: NonNullable<RetrievalFiltersInput>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (input.date_range != null) body.dateRange = { from: input.date_range.from, to: input.date_range.to };
  if (input.sources != null) body.sources = input.sources;
  if (input.document_ids != null) body.documentIds = input.document_ids;
  if (input.doc_types != null) body.docTypes = input.doc_types;
  if (input.languages != null) body.languages = input.languages;
  if (input.invoice != null) {
    body.invoice = {
      supplier: input.invoice.supplier,
      amountMin: input.invoice.amount_min,
      amountMax: input.invoice.amount_max,
      currency: input.invoice.currency,
    };
  }
  if (input.scopes != null) body.scopes = input.scopes;
  if (input.include_untagged === true) body.includeUntagged = true;
  if (input.versions != null) body.versions = input.versions;
  if (input.as_of != null) body.asOf = input.as_of;
  if (input.attributes != null) body.attributes = input.attributes;
  return body;
}

const REGISTERED_STAGES: ReadonlySet<string> = new Set<string>([...CORE_STAGES, ...OPTIONAL_STAGES]);

function isRegisteredStage(name: string): name is StageName {
  return REGISTERED_STAGES.has(name);
}

type BindingOverrides = Pick<RetrievalOptions, 'embeddingBindings' | 'domainControlLeg'>;
type BindingOverridesResult = { ok: true; value: BindingOverrides } | { ok: false; details: Array<{ path: string; message: string }> };

const BINDING_DOC_TYPE_SET: ReadonlySet<string> = new Set(BINDING_DOC_TYPES);

/** D-22: the generated schema keeps the map's value pattern but not its doc-type keys, so the keys are checked here. */
function toBindingOverrides(options: RagRunRequest['options']): BindingOverridesResult {
  const value: BindingOverrides = {};
  const bindings = options?.embedding_bindings;
  if (bindings) {
    const entries = Object.entries(bindings);
    const details = entries
      .filter(([docType]) => !BINDING_DOC_TYPE_SET.has(docType))
      .map(([docType]) => ({ path: `options.embedding_bindings.${docType.slice(0, 64)}`, message: 'Unknown doc type' }));
    if (entries.length > BINDING_DOC_TYPE_SET.size) {
      details.unshift({ path: 'options.embedding_bindings', message: `At most ${BINDING_DOC_TYPE_SET.size} entries` });
    }
    if (details.length > 0) return { ok: false, details };
    if (entries.length > 0) value.embeddingBindings = Object.fromEntries(entries) as NonNullable<BindingOverrides['embeddingBindings']>;
  }
  if (options?.domain_control_leg) value.domainControlLeg = options.domain_control_leg;
  return { ok: true, value };
}

type QueryLayerOverrides = NonNullable<StageOverrides['queryLayer']>;
type QueryTransformToggles = NonNullable<NonNullable<RagRunRequest['options']>['query_transforms']>;
type QueryTransformSwitchName = keyof NonNullable<QueryLayerOverrides['transforms']>;

const TRANSFORM_SWITCHES: ReadonlyArray<[keyof QueryTransformToggles, QueryTransformSwitchName]> = [
  ['condense', 'condense'],
  ['normalize_dates', 'normalizeDates'],
  ['translate', 'translate'],
  ['expand', 'expand'],
  ['hyde', 'hyde'],
  ['decompose', 'decompose'],
];

function withoutNulls<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(Object.entries(input).filter((entry) => entry[1] !== null && entry[1] !== undefined)) as Partial<T>;
}

/** D-38: the eval-only query-layer overrides. Built only here; the pipeline applies them for the eval profile only. */
function toQueryLayerOverrides(options: RagRunRequest['options']): QueryLayerOverrides | undefined {
  if (!options) return undefined;
  const out: QueryLayerOverrides = {};
  if (typeof options.query_layer === 'boolean') out.enabled = options.query_layer;
  if (options.query_framework) out.framework = options.query_framework;
  const transforms: NonNullable<QueryLayerOverrides['transforms']> = {};
  for (const [name, key] of TRANSFORM_SWITCHES) {
    const value = options.query_transforms?.[name];
    if (typeof value === 'boolean') transforms[key] = value;
  }
  if (Object.keys(transforms).length > 0) out.transforms = transforms;
  if (options.semantic_cache) out.semanticCache = options.semantic_cache;
  if (options.query_params) {
    const { query_budget_ms: budget, ...scalars } = options.query_params;
    const params: NonNullable<QueryLayerOverrides['queryParams']> = withoutNulls(scalars);
    const budgetParams = budget ? withoutNulls(budget) : {};
    if (Object.keys(budgetParams).length > 0) params.query_budget_ms = budgetParams;
    if (Object.keys(params).length > 0) out.queryParams = params;
  }
  if (options.query_deadline_profile) out.deadlineProfile = options.query_deadline_profile;
  return Object.keys(out).length > 0 ? out : undefined;
}

function toStageOverrides(options: RagRunRequest['options']): StageOverrides | undefined {
  const disabledStages = options?.disabled_stages?.flatMap((name) => (isRegisteredStage(name) ? [name] : []));
  const timeouts = Object.fromEntries(
    Object.entries(options?.stage_timeouts_ms ?? {}).filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
  );
  const hasTimeouts = Object.keys(timeouts).length > 0;
  const retrievalOverrides = toRetrievalOverrides(options?.retrieval_overrides);
  const queryLayer = toQueryLayerOverrides(options);
  if (!disabledStages?.length && !hasTimeouts && !retrievalOverrides && !queryLayer) return undefined;
  return {
    ...(disabledStages?.length ? { disabledStages } : {}),
    ...(hasTimeouts ? { timeouts } : {}),
    ...(retrievalOverrides ? { retrievalOverrides } : {}),
    ...(queryLayer ? { queryLayer } : {}),
  };
}

type RefusalReason =
  | 'no_relevant_context'
  | 'below_threshold'
  | 'below_similarity_floor'
  | 'injection_filtered'
  | 'out_of_scope'
  | typeof IDENTIFIER_NOT_FOUND;

function refusalReasonOf(result: RetrievalResult, refused: boolean): RefusalReason | null {
  if (!refused) return null;
  // D-09, A-3: the check dropped everything that would have reached the generator.
  if (result.status === 'empty' && result.reason === 'injection_filtered') return 'injection_filtered';
  if (result.status === 'empty' && result.reason === IDENTIFIER_NOT_FOUND) return IDENTIFIER_NOT_FOUND;
  // Phase 6.2 D-26: the scope gate skipped retrieval.
  if (result.status === 'empty' && result.skipReason === 'out_of_scope') return 'out_of_scope';
  const record = result.refusal;
  if (record?.decision === 'refuse') {
    const reason: string = record.reason;
    if (reason === 'below_threshold') return 'below_threshold';
    if (reason === 'below_similarity_floor') return 'below_similarity_floor';
    if (record.basis === 'rerank_threshold') return 'below_threshold';
    if (record.basis === 'similarity_floor') return 'below_similarity_floor';
  }
  return 'no_relevant_context';
}

/** D-31: counts and at most 3 suggestions of the caller's tenant; absent while the identifier filter did not run. */
function identifierTraceOf(result: RetrievalResult) {
  const summary = result.identifierFilter;
  if (!summary) return null;
  return {
    asked: summary.asked,
    resolved: summary.resolved,
    near_miss_dropped: summary.nearMissDropped,
    fallback: summary.fallback,
    suggestions: (result.identifierSuggestions ?? []).filter((value) => value.length > 0 && value.length <= 200).slice(0, 3),
  };
}

function stageCountsOf(stages: RetrievalResult['stages']): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const stage of stages) {
    if (stage.counts && Object.keys(stage.counts).length > 0) out[stage.name] = { ...stage.counts };
  }
  return out;
}

/** D-29, D-30: the attribute filter on the eval trace, from the attribute_resolve and search records; counts and flags only. */
function attributeFilterTrace(stages: RetrievalResult['stages'], mode: 'off' | 'hard' | 'soft') {
  const resolve = stages.find((stage) => stage.name === 'attribute_resolve');
  if (!resolve || resolve.status === 'disabled' || mode === 'off') return undefined;
  const counts = resolve.counts ?? {};
  const search = stages.find((stage) => stage.name === 'search')?.counts ?? {};
  const explicit = (counts.explicit_keys ?? 0) > 0 || (counts.explicit_rejected ?? 0) > 0;
  const explicitIds = counts.explicit_ids ?? 0;
  const hardIds = counts.hard_ids ?? 0;
  const softIds = counts.soft_ids ?? 0;
  return {
    attribute_filter: {
      mode,
      explicit,
      matched_attributes: counts.matched_keys ?? 0,
      resolved_documents: explicitIds + (mode === 'soft' ? softIds : hardIds + softIds),
      applied: explicit || (search.attribute_filter_applied ?? 0) > 0,
      fallback: (search.attribute_filter_fallback ?? 0) > 0,
      too_broad: (counts.too_broad ?? 0) > 0,
    },
  };
}

/**
 * CAP-08: the reference block of the eval trace (TraceReference, plan 09-03), from the reference_resolve, reference_lookup, dedupe,
 * reference_expand and assemble records; counts and chunk ids only. Absent while reference_resolve did not run or was disabled.
 */
function referenceTrace(result: RetrievalResult): { reference: NonNullable<RagTrace['reference']> } | undefined {
  const resolve = result.stages.find((stage) => stage.name === 'reference_resolve');
  if (!resolve || resolve.status === 'disabled') return undefined;
  const counts = resolve.counts ?? {};
  const count = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0);
  const block: NonNullable<RagTrace['reference']> = {
    resolve: {
      matched: count(counts.matched),
      resolved: count(counts.resolved),
      unresolved: count(counts.unresolved),
      ambiguous: count(counts.ambiguous),
      doc_only: count(counts.doc_only),
      capped: count(counts.capped),
      ...(count(counts.timeouts) > 0 ? { timed_out: true } : {}),
    },
  };
  const lookup = result.stages.find((stage) => stage.name === 'reference_lookup');
  if (lookup) {
    const chunkIds = result.candidates
      .filter((candidate) => typeof candidate.legs?.['ref:0'] === 'number')
      .sort((a, b) => (a.legs!['ref:0'] as number) - (b.legs!['ref:0'] as number))
      .map((candidate) => candidate.chunk_id)
      .slice(0, 50);
    const reserved = result.stages.find((stage) => stage.name === 'dedupe')?.counts?.ref_reserved;
    block.leg = {
      chunk_ids: chunkIds,
      leg_only: count(lookup.counts?.leg_only),
      reserved: count(reserved),
      ...(lookup.status === 'disabled' && lookup.detail ? { stood_down: lookup.detail } : {}),
    };
  }
  if (result.stages.some((stage) => stage.name === 'reference_expand')) {
    const appended: string[] = [];
    // referencedBy arrives with plan 09-16, hence the `in` check.
    for (const contextBlock of result.blocks ?? []) {
      if (!('referencedBy' in contextBlock)) continue;
      const first = contextBlock.chunkIds[0];
      if (typeof first === 'string') appended.push(first);
      if (appended.length >= 10) break;
    }
    block.expansion = {
      appended_chunk_ids: appended,
      appended_tokens: count(result.stages.find((stage) => stage.name === 'assemble')?.counts?.referenced_tokens),
      budget_tokens: referenceKeysParams().expansionTokenBudget,
    };
  }
  return { reference: block };
}

function v2TraceFields(result: RetrievalResult) {
  const record = result.refusal;
  return {
    retrieval_config_hash: result.retrievalConfigHash ?? null,
    context_tokens: countTokens(result.context),
    query_language: result.queryLanguage ?? null,
    retrieval_versions: { lexical: currentLexicalVersion(), rerank_text: RERANK_TEXT_VERSION },
    refusal: record
      ? {
          decision: record.decision,
          basis: record.basis,
          reason: record.reason,
          top_score: record.topScore,
          threshold: record.threshold,
          cell_key: record.cellKey,
        }
      : null,
  };
}

/** D-25 on the eval trace: present only when an answer was generated. */
function timingTraceFields(collector: TraceCollector) {
  const timing = collector.timing();
  if (!timing) return {};
  return {
    ...(timing.ttft_ms !== undefined ? { ttft_ms: timing.ttft_ms } : {}),
    ...(timing.pre_generation_ms !== undefined ? { pre_generation_ms: timing.pre_generation_ms } : {}),
    cache: timing.cache,
  };
}

type TraceInjection = NonNullable<RagTrace['injection']>;

/**
 * D-11, D-14: what injection_check did, per chunk. A referenced section's verdict applies to each of its chunks. The document is the
 * filename the graph read under the request's scope, else the trace's own name for it, else the id.
 */
function injectionTraceOf(result: RetrievalResult, documentNames: ReadonlyMap<string, string>): TraceInjection | null {
  const summary = result.injection;
  if (!summary) return null;
  const checked: TraceInjection['checked'] = [];
  const flagged: TraceInjection['flagged'] = [];
  const seen = new Set<string>();
  const flaggedSeen = new Set<string>();
  for (const item of summary.items ?? []) {
    const document = item.documentName ?? documentNames.get(item.documentId) ?? item.documentId;
    for (const chunkId of item.chunkIds) {
      if (!chunkId) continue;
      if (!seen.has(chunkId)) {
        seen.add(chunkId);
        checked.push({ chunk_id: chunkId, document });
      }
      if (item.flagged && item.detectors.length > 0 && !flaggedSeen.has(chunkId)) {
        flaggedSeen.add(chunkId);
        flagged.push({ chunk_id: chunkId, document, detectors: [...item.detectors], rule_ids: [...item.ruleIds] });
      }
    }
  }
  return {
    mode: summary.mode,
    checked,
    flagged,
    dropped: [...summary.droppedChunkIds],
    downweighted: [...summary.downweightedChunkIds],
    detectors_unavailable: [...summary.detectorsUnavailable],
  };
}

/** An eval turn is a single question with no tools, MCP or attachments; reasoning is not requested. */
const EVAL_CLAUDE_FACTS: ClaudeTurnFacts = { mcp: false, multiStep: false, webSearch: false, reasoning: false, attachments: false };

const NO_CITATIONS: CitationRecord[] = [];

type TraceTransform = NonNullable<RagTrace['query_transforms']>[number];
type TraceTransformName = NonNullable<TraceTransform['transform']>;
type TraceTransformStatus = NonNullable<TraceTransform['status']>;

/** Trace order: the D-05 order of the layer, translate last. */
const TRACE_TRANSFORMS: ReadonlyArray<{ name: TraceTransformName; plan: string; variant: string | null }> = [
  { name: 'condense', plan: 'condense_history', variant: 'condensed' },
  { name: 'normalize_dates', plan: 'normalize_dates', variant: null },
  { name: 'expand', plan: 'expand', variant: 'expanded' },
  { name: 'hyde', plan: 'hyde', variant: 'hyde' },
  { name: 'decompose', plan: 'decompose', variant: 'sub_question' },
  { name: 'translate', plan: 'translate', variant: 'translated' },
];

const TRACE_STATUSES: ReadonlySet<string> = new Set<TraceTransformStatus>(['ok', 'skipped', 'disabled', 'degraded', 'error', 'timeout', 'aborted']);

function traceReason(value: string | null | undefined): string | null {
  return value ? value.slice(0, 64) : null;
}

/**
 * D-38: every transform the query layer considered, with its status and skip reason; the rewrites it searched come first
 * in plan order. A transform without a searched variant has kind 'none' (or 'date_range' for a normalized range). Empty
 * while the layer is off.
 */
function queryTransformsOf(result: RetrievalResult): RagTrace['query_transforms'] {
  const plan = result.queryPlan;
  if (!plan) return [];
  const records = new Map(result.stages.map((stage) => [stage.name as string, stage]));
  const skipped = new Map((plan.skipped ?? []).map((entry) => [entry.transform as string, entry.reason as string]));
  const variants = (plan.variants ?? []).filter((variant) => variant.kind !== 'original');
  const out: TraceTransform[] = [];
  const tail: TraceTransform[] = [];
  // Until the layer handles translate, the Phase 4 slot records it on every v2 request; it counts only when the gate asked for it.
  const gateTranslate = plan.gate.transforms.includes('translate');
  for (const transform of TRACE_TRANSFORMS) {
    const record = transform.name === 'translate' && !gateTranslate ? undefined : records.get(transform.name);
    const planReason = skipped.get(transform.plan);
    const recordStatus = record && TRACE_STATUSES.has(record.status) ? (record.status as TraceTransformStatus) : null;
    const status: TraceTransformStatus | null = recordStatus ?? (planReason ? 'skipped' : null);
    const produced = transform.variant ? variants.filter((variant) => variant.kind === transform.variant) : [];
    if (produced.length > 0) {
      for (const variant of produced) {
        out.push({ kind: variant.kind, text: variant.text, transform: transform.name, status: 'ok', reason: traceReason(planReason) });
      }
      continue;
    }
    if (!status) continue;
    const reason = traceReason(planReason ?? (status === 'ok' ? null : (record?.detail ?? record?.reason)));
    if (transform.name === 'normalize_dates' && plan.date_range && status === 'ok') {
      tail.push({ kind: 'date_range', text: `${plan.date_range.from_date}..${plan.date_range.to_date}`, transform: transform.name, status, reason });
      continue;
    }
    tail.push({ kind: 'none', text: '', transform: transform.name, status, reason });
  }
  return [...out, ...tail];
}

interface CitationTraceFields {
  citations: CitationRecord[];
  citation_strategy: NonNullable<CitationSession['strategy']>;
  invalid_citations: number;
}

function citationTraceFields(session: CitationSession | null): CitationTraceFields | null {
  if (!session?.strategy) return null;
  const records = session.fullRecords();
  if (!records) return null;
  return { citations: records.citations, citation_strategy: session.strategy, invalid_citations: records.invalidCitations };
}

/** D-26: the citation access recheck of the run's scope; a scope the check cannot read fails closed, so every citation is dropped. */
function evalCitationRecheck(scope: TenantScope) {
  try {
    return createCitationRecheck(scope);
  } catch {
    return async (): Promise<ReadonlySet<string>> => {
      throw new Error('[RAG Access] citation recheck unavailable');
    };
  }
}

/** D-09: the access mode the run retrieved under; null while access is off, so off traces carry no access block. */
function evalAccessMode(scope: TenantScope): 'admin_all' | 'keys' | null {
  try {
    const mode = scopeAccessFilter(scope).mode;
    return mode === 'off' ? null : mode;
  } catch {
    return null;
  }
}

function errorDetail(error: unknown): string {
  const name = error instanceof Error ? error.name : 'Error';
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === 'number' ? `${name} (HTTP ${status})` : name;
}

/** Phase 5.2 D-04: the answer-rule options of an eval turn; the eval offers no webSearch tool. */
interface EvalAnswerRuleOptions {
  mode: string;
  webSearchOffered: boolean;
  /** Phase 5.2.1 D-70, D-72: set only when the calculation is offered on this turn. */
  calculation?: { mode: 'tool' | 'trailing_block' } | null;
}

type EvalCalcOffer = { mode: 'tool' | 'trailing_block'; aliases: ReadonlySet<string>; stripMarkers: boolean };

/** Phase 5.2.1 D-65: RAG_CALC_TOOL through the one answer-config reader. */
function calcToolSwitchOn(config: object): boolean {
  return (config as { readonly calcTool?: unknown }).calcTool === true;
}

function calcCheckSwitchOn(config: object): boolean {
  return (config as { readonly calcCheck?: unknown }).calcCheck === true;
}

/** D-09 and D-10 in the eval: the direct Claude call; a failure before any text falls back to chunk-alias once. */
async function generateClaudeAnswer(input: {
  session: CitationSession;
  query: string;
  conversation: EvalConversationTurn[];
  signal: AbortSignal;
  answerLanguage?: AnswerLanguageOptions;
  answerTurn: AnswerTurn | null;
  answerRuleOptions: EvalAnswerRuleOptions;
  decomposedAnswer?: DecomposedAnswerInput;
}): Promise<{ text: string; finishReason: string } | null> {
  const { session, answerTurn } = input;
  let streamError: unknown = null;
  try {
    const history: ModelMessage[] = session.stripHistory(
      input.conversation.map((turn) => ({ role: turn.role, content: turn.content })),
    ) as ModelMessage[];
    const claudeSystem = appendAnswerLanguage(
      session.claudeSystemPrompt(resolveEvalPromptTemplate(), input.decomposedAnswer ? { decomposedAnswer: input.decomposedAnswer } : undefined),
      input.answerLanguage,
    );
    const stream = session.startClaude({
      // Phase 5.2 D-07: the chat route composes the same block into the direct Claude call's system text
      system: answerTurn ? answerTurn.composeSystemPrompt(claudeSystem, input.answerRuleOptions) : claudeSystem,
      history,
      question: input.query,
      reasoning: false,
      ...(answerTurn?.outputCapDecision()?.applied ? { outputCap: answerTurn.maxOutputTokens(CLAUDE_MAX_OUTPUT_TOKENS) } : {}),
      abortSignal: input.signal,
      onError(error) {
        streamError = error;
      },
    });
    const text = await stream.result.text;
    if (text.length > 0) return { text, finishReason: await stream.result.finishReason };
  } catch (error: unknown) {
    streamError = error;
  }
  console.warn('[RAG Eval] Claude citations call failed, falling back to chunk-alias:', streamError ? errorDetail(streamError) : 'empty');
  session.fallback('error');
  return null;
}

type EvalTextBlock = NonNullable<RetrievalResult['blocks']>[number];

/**
 * Phase 5.2 on the eval trace (D-62 a): the inputs of answerRulesTraceFields from the turn and the whole-text chain. The
 * sentence records and the residual findings are computed on the final answer, the text the gates score.
 */
function evalAnswerRulesInput(input: {
  answerTurn: AnswerTurn;
  answer: string | null;
  answerChain: AnswerTextPipelineResult | null;
  finishReason: string | null;
  serverRefused: boolean;
  mixedVersions: boolean | undefined;
  textBlocks: readonly EvalTextBlock[];
  citationSession: CitationSession | null;
}): Parameters<typeof answerRulesTraceFields>[0] {
  const { answerTurn, answer, answerChain } = input;
  const config = answerTurn.config;
  const language = answerTurn.answerLanguage;
  const refusedByModel = answerChain?.refused === true;
  const generated = answer !== null && answerChain !== null;
  const sentences =
    generated && !refusedByModel && language && (config.citationPerSentence || config.claimCheck)
      ? buildSentenceRecords({
          text: answer,
          part: 0,
          language,
          aliases: input.citationSession?.aliases() ?? new Set<string>(),
          truncated: answerChain.truncated,
          // The eval runs no claim check on its answer: not_checked records carry claim_check_not_run while the switch is on
          claimCheck: config.claimCheck,
        })
      : null;
  let outputGuard = null;
  if (answerChain?.outputGuard) {
    const summary = answerChain.outputGuard;
    const sent = input.textBlocks.map((block) => ({ documentId: block.documentId, chunkIds: block.chunkIds, text: block.text }));
    const attributed = [...attributeSourceChunks(sent, summary.removedTargets), ...attributeSourceChunks(sent, summary.matchedPhrases)];
    const chunkIds = [...new Set(attributed.map((source) => source.chunkId).filter((id): id is string => typeof id === 'string'))].sort();
    outputGuard = outputGuardTraceSummary(summary, chunkIds);
  }
  // D-42: one flag-mode pass of the same guard core over the final answer, whatever RAG_OUTPUT_GUARD says
  const residualPass = generated
    ? applyAnswerPipelineToText(answer, { language, channel: 'eval', notices: false, guard: answerTurn.guardPolicyFor('flag') })
    : null;
  return {
    anyNonDefault: config.anyNonDefault,
    answerLanguage: language,
    refusedByServer: input.serverRefused,
    refusedByModel,
    finishReason: generated ? input.finishReason : null,
    parts: answerTurn.composedParts(),
    notices: answerChain?.notices ?? [],
    sentences,
    outputGuard,
    residual: residualPass?.outputGuard ? residualOutputFindings(residualPass.outputGuard) : null,
    mixedVersions: input.mixedVersions ?? null,
  };
}

type PromptBudgetInput = Parameters<typeof planPromptBudget>[0];

/** Phase 5.2.1 D-80: the tool schemas as the model receives them (name, description, JSON schema), counted on their JSON. */
async function toolSchemaParts(tools: Record<string, unknown>): Promise<unknown[]> {
  return Promise.all(
    Object.entries(tools).map(async ([name, definition]) => {
      const tool = definition as { description?: unknown; inputSchema?: unknown };
      let parameters: unknown = null;
      try {
        parameters = tool.inputSchema ? await Promise.resolve(asSchema(tool.inputSchema as Parameters<typeof asSchema>[0]).jsonSchema) : null;
      } catch {
        parameters = null;
      }
      return { name, description: typeof tool.description === 'string' ? tool.description : '', parameters };
    }),
  );
}

/** D-82: the eval conversation is user and assistant turns only, so kept history maps back one to one. */
function toEvalConversation(messages: readonly BudgetMessage[]): EvalConversationTurn[] {
  return messages.map((message) => ({
    role: message.role === 'assistant' ? 'assistant' : 'user',
    content: typeof message.content === 'string' ? message.content : JSON.stringify(message.content),
  }));
}

/** The first occurrence of `part` removed, so the system part is measured without the documents and the rules. */
function withoutPart(text: string, part: string): string {
  return part ? text.replace(part, () => '') : text;
}

type EvalTraceCacheState = NonNullable<RagTrace['cache']>;

/** D-38: the eval request asked for the semantic cache (the environment still has to select a backend). */
function cacheOverrideOn(options: RagRunRequest['options']): boolean {
  return options?.semantic_cache !== undefined && options.semantic_cache !== null && options.semantic_cache !== 'off';
}

/** The trace's cache outcome, from the semantic_cache stage record; absent when the stage did not run. */
function evalCacheTraceState(result: RetrievalResult): EvalTraceCacheState | undefined {
  if (isCacheHitResult(result)) return 'hit';
  const record = result.stages.find((stage) => stage.name === 'semantic_cache');
  if (!record) return undefined;
  if (Object.keys(record.counts ?? {}).some((key) => key.startsWith('bypass_'))) return 'bypass';
  if (record.status === 'disabled') return undefined;
  return 'miss';
}

type EvalKeptChunk = RagTrace['kept'][number];

/** Phase 6.2 D-16, P-26: the voice results in rank order as the trace's kept list, named by their document title. */
function voiceKept(results: readonly VoiceResult[]): EvalKeptChunk[] {
  return results.map((row, index) => ({
    chunk_id: row.chunk_id,
    document_id: row.document_id,
    document_name: voiceDocumentName(row),
    content: row.content,
    similarity: row.similarity,
    kept_by: row.rerankScore !== undefined ? 'rerank' : 'similarity',
    rank: index + 1,
  }));
}

function voiceDocumentName(row: VoiceResult): string {
  const metadata = row.metadata ?? {};
  for (const value of [metadata.document_title, metadata.filename, metadata.name]) {
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return row.document_id;
}

function voiceUsedDocuments(results: readonly VoiceResult[]): RagTrace['used_documents'] {
  const seen = new Map<string, RagTrace['used_documents'][number]>();
  for (const row of results) {
    if (seen.has(row.document_id)) continue;
    seen.set(row.document_id, { document_id: row.document_id, name: voiceDocumentName(row), similarity: row.similarity, image_url: row.image_url ?? null });
  }
  return [...seen.values()];
}

export async function POST(req: NextRequest) {
  const requestReceivedAt = Date.now();
  const access = checkEvalAccess(req.headers, {
    nodeEnv: process.env.NODE_ENV,
    endpointEnabled: env.RAG_EVAL_ENDPOINT_ENABLED,
    secret: env.RAG_EVAL_SECRET,
  });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  // D-06: groups never come from the body; a claim is logged once here and then rejected by the strict run contract
  const rawBody: unknown = await req.clone().json().catch(() => undefined);
  if (bodyNamesAccessGroups(rawBody)) console.warn('[RAG Access] body_group_claim_ignored', { route: 'eval_run' });

  const parsed = await validateRequest(req, RagRunRequestSchema);
  if (!parsed.success) {
    return parsed.response;
  }
  const { query, conversation, options, rag_mode: ragMode, item_id: itemId, include_answer: includeAnswer } = parsed.data;
  // Phase 9 G9-OFF-3: while RAG_AS_OF_FILTER is not effective, as_of keeps the pre-phase contract refusal, byte for byte.
  if (options?.retrieval_filters?.as_of != null && !currentAsOfFilter()) {
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid request data',
        details: [{ path: 'options.retrieval_filters', message: "Unrecognized key(s) in object: 'as_of'" }],
      },
      { status: 400 },
    );
  }
  // Plan 06-59: the contract's model validator, which the generated schema does not carry.
  const deadlineProfile = options?.query_deadline_profile ?? null;
  if (
    deadlineProfile !== null &&
    (options?.query_params?.group_deadline_ms == null || options.query_params.query_budget_ms?.[deadlineProfile] == null)
  ) {
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid request data',
        details: [{ path: 'options.query_deadline_profile', message: 'needs query_params.group_deadline_ms and query_params.query_budget_ms for its profile' }],
      },
      { status: 400 },
    );
  }
  // Plan-check B2: a caller-supplied answer is never accepted on a production server, before any retrieval, check or store.
  if (options?.cache_seed_answer != null && process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'cache_seed_answer_not_allowed' }, { status: 403 });
  }

  const deploymentMode = env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE;
  const organizationId = deploymentMode === 'multi-tenant' ? (options?.organization_id ?? null) : null;
  const userId = options?.user_id ?? null;
  const scoped = evalScope({ deploymentMode, organizationId, userId, allowedScopes: env.RAG_EVAL_ALLOWED_SCOPES });
  if (!scoped.ok) {
    console.warn('[RAG Eval] scope refused:', { deploymentMode, hasOrganization: !!organizationId, hasUser: !!userId });
    return NextResponse.json({ error: scoped.error }, { status: scoped.status });
  }
  // A-15: the access identity is the user id the eval scope check admitted. A refusal keeps the scope unresolved, so retrieval fails
  // closed with status error and the run answers its existing retrieval failure (D-10).
  const resolvedAccess = await resolveAccessScope({ scope: scoped.scope, identity: { kind: 'eval', userId }, signal: req.signal });
  const scope = resolvedAccess.ok ? resolvedAccess.scope : scoped.scope;
  // Phase 6.2 D-16, T-06.2-73: the voice entry runs the voice profile under the eval scope; it never reads a voice token and
  // applies no eval-only override, filter, cache or answer option (those are honoured for the eval profile only).
  const voiceEntry = options?.entry_profile === 'voice';
  const entryProfile = voiceEntry ? 'voice' : 'eval';

  let retrievalFilters: RetrievalFilterInput | undefined;
  let callerVersionsCurrent = false;
  if (options?.retrieval_filters && !voiceEntry) {
    const filterBody = toFilterBody(options.retrieval_filters);
    const filtersParsed = parseRetrievalFilters(filterBody);
    if (!filtersParsed.ok) {
      return NextResponse.json({ success: false, error: 'Invalid request data', details: filtersParsed.details }, { status: 400 });
    }
    retrievalFilters = filtersParsed.filters;
    callerVersionsCurrent = requestsCurrentVersions(filterBody);
    if (retrievalFilters?.scopes) {
      try {
        retrievalFilters = await resolveScopesFilter(retrievalFilters, { scope, signal: req.signal });
      } catch (error) {
        if (!(error instanceof ScopeFilterError)) throw error;
        return NextResponse.json({ success: false, error: error.code, details: error.details }, { status: error.status });
      }
    }
    if (retrievalFilters?.attributes) {
      try {
        await checkExplicitAttributeFilter(scope, retrievalFilters.attributes, { signal: req.signal });
      } catch (error) {
        if (!(error instanceof AttributeFilterError)) throw error;
        return NextResponse.json({ success: false, error: error.code, details: error.details }, { status: error.status });
      }
    }
  }

  const bindingOverrides = toBindingOverrides(options);
  if (!bindingOverrides.ok) {
    return NextResponse.json({ success: false, error: 'Invalid request data', details: bindingOverrides.details }, { status: 400 });
  }

  const stageOverrides = voiceEntry ? undefined : toStageOverrides(options);
  const collector = createTraceCollector({ profile: entryProfile, tenantKey: scopeKey(scope) });
  // D-16: the request conversation is the history; D-09: classified once at entry, and only while the query layer is on.
  const history = (conversation ?? []).map((turn) => ({ role: turn.role, content: turn.content }));
  const classification = env.RAG_QUERY_LAYER === 'true' ? classifyQuery(query) : undefined;

  try {
    // Phase 6.2 D-19, D-20: a selected_model is resolved once here (auto never reaches a helper); without it the eval is unchanged
    const modelRouting = includeAnswer && !voiceEntry && options?.selected_model ? currentModelRoutingConfig() : null;
    const modelSelection = modelRouting
      ? resolveRequestedModel(options?.selected_model, modelRouting, resolveGeneratorModel(options?.generator_model))
      : null;
    let modelRoute: ModelRouteTrace | null = modelSelection && modelRouting ? initialModelRoute(modelSelection, modelRouting) : null;
    const generatorModel =
      includeAnswer && !voiceEntry ? (modelSelection?.modelId ?? resolveGeneratorModel(options?.generator_model)) : null;
    const isGPTModel = generatorModel !== null && isGPTGeneratorModel(generatorModel);
    // D-05: an eval run has the citations capability only when it asks for it, and only when an answer is generated.
    const generationConfig = readGenerationConfig();
    const citationRecheck = evalCitationRecheck(scope);
    // 05.2.1 D-71: per-request facts, so a calculation turn can keep the citation strategy off the direct Claude path
    const claudeFacts: ClaudeTurnFacts = { ...EVAL_CLAUDE_FACTS };
    const citationSession =
      generatorModel !== null && options?.citations === true
        ? createCitationSession({
            capabilities: { citations: true },
            ragMode,
            modelId: generatorModel,
            language: detectLanguage(query) ?? 'en',
            config: { ...generationConfig, citations: true },
            facts: claudeFacts,
            ...(citationRecheck ? { recheck: citationRecheck } : {}),
            ...(modelSelection?.routable && modelRouting
              ? { routingCandidates: [modelRouting.fastModel, modelRouting.qualityModel] }
              : {}),
          })
        : null;
    // Phase 5.2 D-07, D-64: the eval turn; with every 5.2 switch off it changes neither the prompt, the limit nor the answer
    const answerTurn: AnswerTurn | null =
      generatorModel !== null
        ? createAnswerTurn({
            config: readAnswerConfig(),
            question: query,
            history: [...history, { role: 'user', content: query }],
            uiLanguage: null,
            channel: 'eval',
            ragMode,
          })
        : null;
    let answerRuleOptions: EvalAnswerRuleOptions = { mode: ragMode, webSearchOffered: false };
    // Phase 5.2.1 D-65, D-66: a turn that may get the calculation labels its blocks, so chunk operands can name an alias
    const calcMayBeOffered =
      answerTurn !== null && calcToolSwitchOn(answerTurn.config) && mayOfferCalc(query, answerTurn.answerLanguage);
    const retrievalLabeler = citationSession?.labeler ?? (calcMayBeOffered ? createCitationLabeler() : undefined);
    const calcHolder = createCalcTraceHolder();
    let calcOffer: EvalCalcOffer | null = null;

    // Phase 5.2.1 D-79 to D-82, D-95: with RAG_PROMPT_BUDGET on, the prompt is planned against the generator's window before
    // retrieval, with the v2 token budget as the document target in both pipelines; off, nothing is computed
    let budgetInput: PromptBudgetInput | null = null;
    let budgetPlan: PromptBudgetPlan | null = null;
    // D-61: report-only latency of the planner and the calculation check, in stage_latency_ms only while their switch ran them
    const answerCheckLatency: Record<string, number> = {};
    const timed = <T,>(stage: 'prompt_budget' | 'calc_check', run: () => T): T => {
      const startedAt = performance.now();
      try {
        return run();
      } finally {
        answerCheckLatency[stage] = (answerCheckLatency[stage] ?? 0) + (performance.now() - startedAt);
      }
    };
    if (answerTurn !== null && generatorModel !== null && answerTurn.config.promptBudget) {
      const modelLimit = evalModelOutputLimit(generatorModel);
      // D-31, D-80: the reserve the Phase 5.2 cap gives on a knowledge turn; checked again once the cap is decided
      const plannedReserve =
        answerTurn.config.maxOutputTokens.kind !== 'off'
          ? answerReserveTokens({
              decision: decideOutputCap({
                config: answerTurn.config,
                mode: ragMode,
                knowledgeContext: true,
                userMaxTokens: false,
                reasoning: generatorModel.includes('gpt-5'),
                approvalContinuation: false,
                channel: 'eval',
              }),
              modelLimit,
            })
          : modelLimit;
      budgetInput = {
        window: modelContextLength(generatorModel),
        family: modelFamily(generatorModel),
        parts: {
          system: buildEvalBudgetSystemPrompt(ragMode),
          rules: answerTurn.rulesBlock({ ...answerRuleOptions, ...(calcMayBeOffered ? { calculation: { mode: 'tool' as const } } : {}) }),
          tools: calcMayBeOffered
            ? await toolSchemaParts({ [CALCULATE_TOOL_NAME]: buildCalculateTool({ aliases: new Set<string>(), holder: createCalcTraceHolder() }) })
            : '',
          question: query,
        },
        history: history as BudgetMessage[],
        answerReserve: plannedReserve,
        documentTarget: currentDocumentTokenTarget(),
        ...(answerTurn.answerLanguage ? { answerLanguage: answerTurn.answerLanguage } : {}),
        overflowMode: 'truncate',
      };
      const plannedInput = budgetInput;
      budgetPlan = timed('prompt_budget', () => planPromptBudget(plannedInput));
      if (budgetPlan.status === 'exceeded') {
        console.warn('[Prompt Budget] Eval request does not fit the model window; not sent', {
          code: PROMPT_BUDGET_EXCEEDED,
          window: budgetPlan.trace.window,
          windowSource: budgetPlan.trace.window_source,
        });
      }
    }
    let promptBudgetTrace = budgetPlan?.trace ?? null;
    let answerError: string | null = null;
    let answerUsage: EvalAnswerUsage | null = null;

    // D-37/D-38: the key parts of an eval lookup; the pipeline derives the eval entry profile, so no entry reaches chat or embed.
    const cacheOverride = !voiceEntry && cacheOverrideOn(options);
    const cacheContext: RetrievalCacheContext | undefined = cacheOverride
      ? {
          // F-8: an Auto turn's key part is the selection and both routing ids; the routed model is unknown at check time
          generatorModel:
            modelSelection?.routable && modelRouting
              ? `auto|${modelRouting.fastModel}|${modelRouting.qualityModel}`
              : (generatorModel ?? resolveGeneratorModel(options?.generator_model)),
          systemPromptHash: hashSystemPromptTemplate(`${resolveEvalPromptTemplate()}\u0000citations:${citationSession?.strategy ?? 'none'}`),
          webSearch: false,
          mcpTools: false,
          chatId: null,
          // 06.2 G2: the decomposed-answer block enters the key only when this route passes it to the prompt
          ...(decomposedAnswerEffective() ? { decomposedAnswer: true } : {}),
        }
      : undefined;

    const result = await runRetrieval({
      scope,
      query,
      profile: entryProfile,
      // The voice route passes only the match count; unset, each pipeline keeps its own default.
      options: voiceEntry
        ? { ...(options?.max_results != null ? { maxResults: options.max_results } : {}) }
        : {
            // Unset: each pipeline applies RAG_FINAL_RESULT_COUNT itself (legacy) or keeps its own final top-k (v2).
            ...(options?.max_results != null ? { maxResults: options.max_results } : {}),
            isGPTModel,
            ragMode,
            webSearchEnabled: false,
            // Packing counts raw counter tokens, so the planner's raw packing budget is the option (not the factor-scaled one)
            ...(budgetPlan?.status === 'ok' ? { documentTokenBudget: budgetPlan.packingBudget } : {}),
            ...(options?.degrade ? { degrade: options.degrade } : {}),
            ...(options?.embedding_profile ? { embeddingProfile: options.embedding_profile } : {}),
            ...bindingOverrides.value,
          },
      signal: req.signal,
      trace: collector,
      ...(voiceEntry ? { evalEntry: true as const } : {}),
      ...(stageOverrides ? { stageOverrides } : {}),
      ...(retrievalFilters ? { retrievalFilters } : {}),
      ...(callerVersionsCurrent ? { callerVersionsCurrent: true as const } : {}),
      ...(retrievalLabeler ? { citationLabeler: retrievalLabeler } : {}),
      ...(history.length > 0 ? { history } : {}),
      ...(classification ? { classification } : {}),
      ...(cacheContext ? { cacheContext } : {}),
    });

    collector.setCacheState(traceCacheState(result));
    try {
      if (result.status === 'error') {
        console.error('[RAG Eval] retrieval failed:', { reason: result.reason });
        return NextResponse.json({ error: 'retrieval failed', reason: result.reason }, { status: 500 });
      }
      const assembled = result.stages.find((stage) => stage.name === 'assemble');
      if ((result.queryContext === null && !voiceEntry) || (assembled && assembled.status !== 'ok' && assembled.status !== 'disabled')) {
        console.error('[RAG Eval] retrieval incomplete:', { status: result.status, reason: result.reason });
        return NextResponse.json({ error: 'retrieval failed', reason: result.reason }, { status: 500 });
      }

      const candidates = result.candidates;
      const documentNames = new Map<string, string>();
      for (const doc of result.usedDocuments) documentNames.set(doc.id, doc.filename || doc.name);
      for (const chunk of result.kept) documentNames.set(chunk.document_id, chunk.document_name);
      const voiceResults = voiceEntry ? (result.voice?.results ?? []) : null;
      for (const row of voiceResults ?? []) documentNames.set(row.document_id, voiceDocumentName(row));
      const textBlocks = (result.blocks ?? []).filter((block) => !block.isImage);
      // D-37: the eval turn's allow evidence; the eval offers no webSearch tool and no tool results
      const guardSources = {
        blocks: () => textBlocks,
        serverUrls: () =>
          [...result.usedDocuments.map((doc) => doc.image_url), ...result.sourceImages.map((image) => image.url)].filter(
            (url): url is string => typeof url === 'string' && url !== '',
          ),
        contextFlagged: () => result.injection?.flagged === true,
      };

      let answer: string | null = null;
      let finishReason: string | null = null;
      let answerChain: AnswerTextPipelineResult | null = null;
      let decomposedAnswer: DecomposedAnswerInput | undefined;
      let answerStructure: AnswerStructure | null = null;
      const calcRun: { outcome: ReturnType<typeof runCalcChecks> | null } = { outcome: null };
      let calcObserved: CalcObserved | null = null;
      const cacheHit = isCacheHitResult(result) ? result.cacheHit : undefined;
      const serverRefused = cacheHit
        ? cacheHit.answer.is_refusal
        : result.refusalCandidate || result.refusal?.decision === 'refuse' || (voiceResults !== null && voiceResults.length === 0);
      // RAG_ENTITY_MISMATCH_REFUSAL: decided before generation; a mismatch sends no model call and takes the sentinel path
      const entityMismatch =
        !cacheHit && generatorModel !== null && !serverRefused && answerTurn
          ? answerTurn.decideEntityMismatch(textBlocks, { webSearchOffered: answerRuleOptions.webSearchOffered })
          : null;
      if (cacheHit) {
        if (includeAnswer) answer = cacheHit.answer.answer_text;
      } else if (entityMismatch !== null && answerTurn) {
        finishReason = 'stop';
        answerTurn.setGuardSources(guardSources);
        answerChain = applyAnswerPipelineToText(NO_ANSWER_SENTINEL, {
          refusalText: answerTurn.sentinelRefusalText(answerRuleOptions.webSearchOffered),
          finishReason,
          language: answerTurn.answerLanguage,
          channel: 'eval',
          guard: answerTurn.guardPolicy(),
        });
        answer = answerChain.text;
      } else if (generatorModel !== null && !serverRefused && budgetPlan?.status === 'exceeded') {
        // D-84: the request would not fit the window, so it is not sent; the eval records the structured error
        answerError = PROMPT_BUDGET_EXCEEDED;
      } else if (generatorModel !== null && !serverRefused) {
        // Phase 6.2 D-20: a routable Auto turn is routed after retrieval and before generation; others keep the resolved model
        let answerModel = generatorModel;
        if (modelSelection?.routable && modelRouting) {
          const decision = routeModel({
            query,
            classification,
            plan: result.queryPlan,
            retrievalHit: result.kept.length > 0 && result.context.trim().length > 0,
            contextTokens: countTokens(result.context),
            params: effectiveQueryParams('eval', options?.query_params),
            ids: modelRouting,
          });
          answerModel = decision.modelId;
          modelRoute = { tier: decision.tier, rule: decision.rule, selection: 'auto' };
          citationSession?.setFinalModel(answerModel);
          console.log('[Model Routing]', { tier: decision.tier, rule: decision.rule });
        }
        // D-25: only a turn that generates records timing, so a retrieval-only run traces as before
        collector.markRequestStart(requestReceivedAt);
        await awaitPreGenerationDelay();
        collector.markGenerationStart();
        const generationStart = collector.now();
        // Phase 5.2.1 D-70, D-72: the chat route's offer decision; the mode follows the tool rule, a fake registry may declare it
        let calcMode: 'tool' | 'trailing_block' | null = null;
        if (calcMayBeOffered && answerTurn && result.context.length > 0) {
          const decision = shouldOfferCalcTool({
            question: query,
            blockTexts: textBlocks.map((block) => block.text),
            language: answerTurn.answerLanguage,
          });
          if (decision.offer) {
            const canUseTools =
              evalModelToolCapability(answerModel) ?? turnCanUseTools({ provider: env.NEXT_PUBLIC_AI_PROVIDER, modelId: answerModel });
            calcMode = canUseTools ? 'tool' : 'trailing_block';
            claudeFacts.calculation = true;
            console.log('[Calc]', { offered: true, mode: calcMode, reason: decision.reason });
          }
        }
        citationSession?.attach(result);
        if (calcMode) {
          let aliases: ReadonlySet<string> = new Set<string>();
          if (citationSession?.strategy) {
            aliases = citationSession.aliases();
          } else {
            try {
              aliases = buildAliasMap(result.blocks, result.usedDocuments).aliases;
            } catch {
              console.warn('[Calc]', { offered: true, aliases: 'unavailable' });
            }
          }
          calcOffer = { mode: calcMode, aliases, stripMarkers: !citationSession?.strategy };
          answerRuleOptions = { ...answerRuleOptions, calculation: { mode: calcMode } };
        }
        const answerLanguage = answerLanguageOptions(result);
        // Phase 6.2 D-11, D-12: the per-sub-question block of a decomposed turn; undefined leaves the prompt unchanged
        decomposedAnswer =
          result.context.length > 0 ? decomposedAnswerFor(result, { citationsActive: Boolean(citationSession?.strategy) }) : undefined;
        // Phase 5.2 D-30: decided once, before the composer, with the chat route's rule (the eval request sets no limit of its own)
        if (answerTurn && answerTurn.config.maxOutputTokens.kind !== 'off') {
          answerTurn.decideOutputCap({
            knowledgeContext:
              result.context.length > 0 &&
              (result.status === 'ok' || result.status === 'degraded') &&
              (result.blocks ?? []).some((block) => !block.isImage),
            userMaxTokens: false,
            reasoning: answerModel.includes('gpt-5'),
            approvalContinuation: false,
          });
        }
        // D-04, D-07: the chat route's order: enhanced prompt, citation decoration, then the answer-rule block (with context only)
        let builtRules = '';
        const decorateSystemPrompt = (prompt: string): string => {
          if (!answerTurn || result.context.length === 0) return citationSession ? citationSession.decorateSystemPrompt(prompt) : prompt;
          const composed = answerTurn.composeSystemPrompt(citationSession ? citationSession.decorateSystemPrompt(prompt) : prompt, answerRuleOptions);
          // D-86: the rule block measured on its own; when it is not the composed suffix it stays counted in the system part
          if (budgetPlan) {
            const rules = answerTurn.rulesBlock(answerRuleOptions);
            builtRules = rules && composed.endsWith(rules) ? rules : '';
          }
          return composed;
        };
        const calcTool =
          calcOffer?.mode === 'tool'
            ? buildCalculateTool({
                aliases: calcOffer.aliases,
                holder: calcHolder,
                sources: calcToolSources(calcBlocksFromRetrieval(result), query, answerTurn?.answerLanguage ?? ''),
              })
            : undefined;
        // Phase 5.2.1 D-80 to D-84: the built request is checked against the window; history goes before any document and the
        // question stays last. A request that still does not fit is not sent.
        let budgetConversation = conversation;
        let budgetRequest: EvalBudgetInput | null = null;
        if (budgetPlan && budgetInput && answerTurn) {
          let plan = budgetPlan;
          const reserve = answerTurn.maxOutputTokens(evalModelOutputLimit(answerModel));
          if (reserve > budgetInput.answerReserve) {
            const reservedInput: PromptBudgetInput = { ...budgetInput, answerReserve: reserve };
            budgetInput = reservedInput;
            plan = timed('prompt_budget', () => planPromptBudget({ ...reservedInput, documentTarget: 0 }));
          }
          // D-82: when turns were dropped and the query layer condensed the question, the note is planned with the packed documents
          const standalone = result.queryPlan?.standalone?.trim();
          if (plan.status === 'ok' && standalone && standalone !== result.queryPlan?.original?.trim() && plan.trace.dropped_history_turns > 0) {
            const planned = plan;
            const replanInput = budgetInput;
            const replanned = timed('prompt_budget', () =>
              planPromptBudget({ ...replanInput, standaloneQuery: standalone, documentTarget: planned.documentBudget }),
            );
            if (replanned.status === 'ok') plan = replanned;
          }
          const system = buildEvalAnswerSystemPrompt({
            context: result.context,
            ragMode,
            decorateSystemPrompt,
            ...(answerLanguage ? { answerLanguage } : {}),
            ...(decomposedAnswer ? { decomposedAnswer } : {}),
          });
          const builtTools = calcTool ? await toolSchemaParts({ [CALCULATE_TOOL_NAME]: calcTool }) : '';
          const finalPlan = plan;
          const finalized = timed('prompt_budget', () =>
            finalizePromptBudget(finalPlan, {
              builtParts: {
                system: withoutPart(withoutPart(system, result.context), builtRules),
                rules: builtRules,
                tools: builtTools,
                documents: result.context,
              },
              droppedDocuments: result.packing?.droppedDocuments ?? 0,
            }),
          );
          promptBudgetTrace = finalized.trace;
          if (finalized.status === 'exceeded') {
            console.warn('[Prompt Budget] Built eval request does not fit the model window; not sent', {
              code: PROMPT_BUDGET_EXCEEDED,
              window: finalized.trace.window,
            });
            answerError = PROMPT_BUDGET_EXCEEDED;
          } else {
            budgetConversation = toEvalConversation(finalized.keptHistory);
            budgetRequest = { system, standaloneNote: finalized.standaloneNote };
            try {
              assertQuestionLast(buildEvalBudgetMessages(query, budgetConversation, finalized.standaloneNote) as BudgetMessage[], query);
            } catch (error: unknown) {
              if (!(error instanceof PromptOrderError)) throw error;
              answerError = error.code;
            }
          }
        }
        if (answerError === null) try {
          if (citationSession?.strategy === 'claude-citations') {
            const claude = await generateClaudeAnswer({
              session: citationSession,
              query,
              conversation: budgetConversation ?? [],
              signal: req.signal,
              ...(answerLanguage ? { answerLanguage } : {}),
              answerTurn,
              answerRuleOptions,
              ...(decomposedAnswer ? { decomposedAnswer } : {}),
            });
            if (claude) {
              answer = claude.text;
              finishReason = claude.finishReason;
            }
          }
          if (answer === null) {
            const generated = await generateEvalAnswerDetailed({
              query,
              conversation: budgetConversation,
              context: result.context,
              ragMode,
              generatorModel: answerModel,
              decorateSystemPrompt,
              ...(answerLanguage ? { answerLanguage } : {}),
              ...(decomposedAnswer ? { decomposedAnswer } : {}),
              outputCap: answerTurn?.outputCapDecision() ?? null,
              ...(calcOffer
                ? {
                    calc: {
                      mode: calcOffer.mode,
                      holder: calcHolder,
                      ...(calcTool ? { tool: calcTool } : {}),
                    },
                  }
                : {}),
              ...(budgetRequest ? { budget: budgetRequest } : {}),
            });
            answer = generated.text;
            finishReason = generated.finishReason;
            if (budgetRequest) answerUsage = generated.usage;
            await citationSession?.ingestFullText(answer);
          }
          await citationSession?.settleAccessCheck();
        } catch (error: unknown) {
          const detail = errorDetail(error);
          console.error('[RAG Eval] generation failed:', detail);
          return NextResponse.json({ error: `generation failed: ${detail}` }, { status: 500 });
        }
        // D-12: report-only structure of the model's answer; never a regeneration
        if (decomposedAnswer && answer !== null) {
          answerStructure = answerStructureFor(decomposedAnswer, answer, citationSession?.strategy ? citationSession.aliases() : null);
        }
        // Phase 5.2 RESEARCH Pitfall 21: the eval does not stream, so the whole-text twin of the chain runs on the answer:
        // sentinel, output guard, then the notices as a final paragraph (D-16, D-35, D-11, D-33). Off: the answer is untouched.
        const modelText = answer;
        if (answerTurn?.config.anyNonDefault && answer !== null) {
          answerTurn.setGuardSources(guardSources);
          const calcLanguage = answerTurn.answerLanguage;
          // Phase 5.2.1 D-73: RAG_CALC_CHECK on an answer that was offered the calculation, as the chat route's stream-end check
          const calcCheck =
            calcOffer && calcCheckSwitchOn(answerTurn.config) && calcLanguage !== null
              ? (rawText: string) => {
                  const outcome = timed('calc_check', () =>
                    runCalcChecks({
                      traces: calcHolder.traces(),
                      invalid: calcHolder.invalid(),
                      offered: true,
                      rawText,
                      blocks: calcBlocksFromRetrieval(result),
                      fallbackLanguages: calcFallbackLanguages(),
                      question: query,
                      answerLanguage: calcLanguage,
                    }),
                  );
                  calcRun.outcome = outcome;
                  return outcome.notices;
                }
              : null;
          answerChain = applyAnswerPipelineToText(answer, {
            refusalText: answerTurn.sentinelRefusalText(answerRuleOptions.webSearchOffered),
            finishReason,
            language: answerTurn.answerLanguage,
            channel: 'eval',
            guard: answerTurn.guardPolicy(),
            // D-72: the trailing block in block mode; in tool mode only the marker stripping, when it is needed
            ...(calcOffer?.mode === 'trailing_block'
              ? { calcBlock: { onTrace: calcHolder.recordBlock, stripMarkers: calcOffer.stripMarkers } }
              : calcOffer?.stripMarkers
                ? { calcBlock: { stripMarkers: true } }
                : {}),
            ...(calcCheck ? { calcCheck } : {}),
          });
          answer = answerChain.text;
        }
        // D-77: what the answer showed of a calculation, recorded on every generated answer, with the check on or off
        if (modelText !== null) {
          calcObserved = observeCalc({
            rawText: answerChain?.calcBlock?.rawText ?? modelText,
            traces: calcHolder.traces(),
            aliases: calcOffer?.aliases ?? citationSession?.aliases() ?? new Set<string>(),
            language: answerTurn?.answerLanguage ?? detectLanguage(modelText) ?? detectLanguage(query) ?? null,
            documentNames: (result.blocks ?? []).map((block) => block.documentName),
          });
        }
        // The eval answer is generated whole, so its first text is the full answer
        if (answer !== null && answer.length > 0) collector.markFirstTextDelta();
        collector.record({ name: 'generation', status: 'ok', startedAt: generationStart, endedAt: collector.now() });
      }
      const refusedByModel = answerChain?.refused === true;
      const refused = serverRefused || refusedByModel;
      const citationFields = citationTraceFields(citationSession);
      const accessCheck = citationSession?.accessCheck() ?? null;
      if (accessCheck) collector.addAccessViolations(accessCheck.violations);
      if (accessCheck && !accessCheck.failed && accessCheck.violations > 0) {
        scheduleSecurityEvent(scope, {
          event: 'citation_access_violation',
          chunkIds: accessCheck.chunkIds,
          documentIds: accessCheck.documentIds,
          requestId: collector.traceId,
        });
      }
      const accessMode = evalAccessMode(scope);

      let groundedness: AnswerGroundedness | null = null;
      if (generatorModel !== null && options?.groundedness === true) {
        // D-14 on the eval route: the run's ragMode and retrieval result decide; the premise is the blocks sent to the model.
        const premiseBlocks = (result.blocks ?? [])
          .filter((block) => !block.isImage)
          .map((block) => ({ alias: block.alias ?? '', text: block.text }));
        const eligibility = groundednessEligibility({
          enabled: true,
          webChatWithCitations: true,
          ragMode,
          retrievalStatus: result.status,
          blockCount: premiseBlocks.length,
          isRefusal: refused || answer === null,
          ghostChat: false,
          toolOutputUsed: false,
        });
        const request = evalGroundednessRequest();
        groundedness = await scoreAnswerGroundedness(
          {
            answerId: crypto.randomUUID(),
            answerText: answer ?? '',
            blocks: premiseBlocks,
            citedAliases: (citationFields?.citations ?? NO_CITATIONS).map((record) => record.alias),
            webSearchTexts: [],
            eligibility,
            multiTenant: deploymentMode === 'multi-tenant',
            config: generationConfig,
          },
          request ? { request } : {},
        );
      }

      if (cacheOverride && !cacheHit && result.cacheTicket && !refused) {
        const answerText = answer ?? options?.cache_seed_answer ?? null;
        if (answerText !== null) {
          const stored = await storeCacheAnswerNow({
            scope,
            ticket: result.cacheTicket,
            traceId: collector.traceId,
            facts: { chatId: null, sourceImages: result.sourceImages.length > 0, retrievalStatus: result.status, answerText, isRefusal: false },
            citations: citationFields?.citations ?? NO_CITATIONS,
            sources: cacheSourcesFromResult(result),
            groundedness: groundedness ? Promise.resolve(groundedness) : null,
          });
          console.log('[RAG Eval] semantic cache store:', { outcome: stored });
        }
      }
      const cacheState = cacheOverride ? evalCacheTraceState(result) : undefined;

      const retrievalStrategy = result.stages.find((stage) => stage.name === 'search')?.detail ?? 'unknown';
      const queryContext = result.queryContext ?? defaultQueryContext();
      const stageCounts = stageCountsOf(result.stages);
      const v2Result = result.retrievalConfigHash !== undefined;
      const injection = injectionTraceOf(result, documentNames);
      const effectiveConfig = buildEffectiveConfig({ security: injectionTraceVersions() });
      effectiveConfig.generator_model = generatorModel;
      const redundancy = topkRedundancy(result.kept);
      const identifierTrace = identifierTraceOf(result);
      const mixedVersions =
        result.versionConflict && answer !== null
          ? detectMixedVersions({ answerText: answer, conflict: result.versionConflict, blocks: result.blocks ?? [], question: query })
          : undefined;
      const answerRulesFields = answerTurn
        ? answerRulesTraceFields(evalAnswerRulesInput({ answerTurn, answer, answerChain, finishReason, serverRefused, mixedVersions, textBlocks, citationSession }))
        : {};
      const backendTrace = retrievalBackendTrace(result.stages);
      // LANG-10: the same languages block as the production trace; the answer language follows the chat route's rule
      const languagesField = evalTraceLanguages({
        collector,
        result,
        query,
        answerLanguage: cacheHit
          ? (cacheHit.answer.answer_language ?? null)
          : refusedByModel
            ? (answerTurn?.answerLanguage ?? null)
            : answer !== null
              ? (detectLanguage(answer) ?? null)
              : null,
      });
      // D-32: kept chunks carry their identifiers only while the identifier filter ran, so every other trace stays unchanged.
      const keptIdentifiers = identifierTrace
        ? await contentIdentifierNorms(scope, result.kept.map((chunk) => chunk.content), { signal: req.signal })
        : null;
      const traceCandidate = (chunk: (typeof candidates)[number], index: number) => ({
        chunk_id: chunk.chunk_id,
        document_id: chunk.document_id,
        document_name: documentNames.get(chunk.document_id) ?? null,
        content: chunk.content,
        similarity: chunk.similarity,
        final_score: chunk.final_score ?? null,
        match_reason: chunk.match_reason ?? null,
        has_image: !!chunk.metadata?.image_url,
        rank: index + 1,
        ...(chunk.rerank_score !== undefined ? { rerank_score: chunk.rerank_score } : {}),
        ...(chunk.fused_score !== undefined ? { fused_score: chunk.fused_score } : {}),
        ...(chunk.legs !== undefined ? { legs: chunk.legs } : {}),
        ...(chunk.language !== undefined ? { language: chunk.language } : {}),
        // Phase 6 D-06 revisions 1 and 2: the value the refusal floor read; present only while RAG_REFUSAL_FLOOR_TRANSLATED is
        // effective or the request tracks RAG_REFUSAL_FLOOR_HISTORY_FALLBACK.
        ...(chunk.floorSimilarity !== undefined ? { floor_similarity: chunk.floorSimilarity } : {}),
      });
      const trace = {
        schema_version: 1 as const,
        item_id: itemId ?? null,
        query,
        query_transforms: queryTransformsOf(result),
        query_plan: result.queryPlan ?? null,
        ...(result.searchesCounted !== undefined ? { searches_counted: result.searchesCounted } : {}),
        query_context: {
          is_financial_query: queryContext.isFinancialQuery,
          is_temporal_query: queryContext.isTemporalQuery,
          required_precision: queryContext.requiredPrecision,
          search_strategy: queryContext.searchStrategy,
          suggested_threshold: queryContext.suggestedThreshold,
        },
        retrieval_strategy: retrievalStrategy,
        candidates: candidates.map(traceCandidate),
        // 04.4-25: voice entry only; the reranked list the voice branch kept, read only by the local-rerank tooling.
        ...(voiceEntry && result.voiceRankCandidates ? { voice_rank_candidates: result.voiceRankCandidates.map(traceCandidate) } : {}),
        kept: voiceResults ? voiceKept(voiceResults) : result.kept.map(({ dupClusterId, alsoIn: _alsoIn, isCurrent, documentVersion, ...chunk }, index) => ({
          ...chunk,
          ...(dupClusterId ? { dup_cluster_id: dupClusterId } : {}),
          ...(isCurrent !== undefined ? { is_current: isCurrent } : {}),
          ...(documentVersion !== undefined ? { document_version: documentVersion } : {}),
          ...(keptIdentifiers ? { identifiers_norm: keptIdentifiers[index] ?? [] } : {}),
        })),
        ...(redundancy !== null ? { topk_redundancy: redundancy } : {}),
        ...(identifierTrace ? { identifier: identifierTrace } : {}),
        used_documents: voiceResults
          ? voiceUsedDocuments(voiceResults)
          : result.usedDocuments.map((doc) => ({
              document_id: doc.id,
              name: doc.name,
              similarity: doc.similarity ?? null,
              image_url: doc.image_url ?? null,
            })),
        context: voiceResults ? (result.voice?.context ?? untaggedVoiceContext(voiceResults)) : result.context,
        refused,
        refusal_reason: refusalReasonOf(result, refused),
        ...(v2Result ? v2TraceFields(result) : {}),
        ...(v2Result && backendTrace ? { retrieval_backend: backendTrace } : {}),
        ...(v2Result ? (attributeFilterTrace(result.stages, currentAttributeFilterMode()) ?? {}) : {}),
        ...(v2Result ? (referenceTrace(result) ?? {}) : {}),
        ...(Object.keys(stageCounts).length > 0 ? { stage_counts: stageCounts } : {}),
        // Phase 6.2 D-26, D-21, D-23: scores, timings and counts only, each absent while its stage did not run.
        ...(result.scopeGate ? { scope_gate: result.scopeGate } : {}),
        ...(result.searchesCounted !== undefined ? { searches_counted: result.searchesCounted } : {}),
        ...(result.speculative ? { speculative: result.speculative } : {}),
        ...(modelRoute ? { model_route: modelRoute } : {}),
        ...(result.sourceRecheck ? { stale_index_drop: result.sourceRecheck.dropped } : {}),
        ...(answerStructure ? { answer_structure: answerStructure } : {}),
        ...(injection ? { injection } : {}),
        ...(result.versionConflict ? { version_conflict: versionConflictTrace(result.versionConflict, mixedVersions) } : {}),
        answer,
        ...languagesField,
        citations: citationFields?.citations ?? NO_CITATIONS,
        ...(citationFields
          ? { citation_strategy: citationFields.citation_strategy, invalid_citations: citationFields.invalid_citations }
          : {}),
        ...(groundedness ? { groundedness } : {}),
        ...(answer !== null ? timingTraceFields(collector) : {}),
        ...(cacheState ? { cache: cacheState } : {}),
        ...answerRulesFields,
        ...(accessMode ? { access: { mode: accessMode, violations: accessCheck?.violations ?? 0 } } : {}),
        ...(calcRun.outcome ? { calc: calcRun.outcome.checks, review_reasons: calcRun.outcome.reviewReasons } : {}),
        ...(calcObserved ? { calc_observed: calcObserved } : {}),
        // Phase 5.2.1 D-86: counts and fixed words only; absent while RAG_PROMPT_BUDGET is off
        ...(promptBudgetTrace ? { prompt_budget: promptBudgetTrace } : {}),
        ...(answerUsage ? { usage: answerUsage } : {}),
        ...(answerError ? { answer_error: answerError } : {}),
        stage_latency_ms: { ...collector.toStageLatency(), ...answerCheckLatency },
        stage_status: collector.toStageStatus(),
        effective_config: effectiveConfig,
        config_hash: configHash(effectiveConfig),
      };

      const checked = RagTraceSchema.safeParse(trace);
      if (!checked.success) {
        console.error('[RAG Eval] trace contract violation:', checked.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })));
        return NextResponse.json({ error: 'trace contract violation' }, { status: 500 });
      }

      console.log('[RAG Eval] trace built:', { candidates: candidates.length, kept: result.kept.length, refused });
      return NextResponse.json(checked.data);
    } finally {
      finishTrace(collector, result, { query });
    }
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : 'Error';
    const message = error instanceof Error ? error.message : String(error);
    console.error('[RAG Eval] retrieval failed:', { name, message });
    return NextResponse.json({ error: `retrieval failed: ${name}` }, { status: 500 });
  }
}
