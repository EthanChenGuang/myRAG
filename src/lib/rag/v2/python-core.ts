import { assertExternalAccess } from '../backend/external';
import { denseScanArgs } from '../backend/pgvector';
import { resolveRetrievalBackend } from '../backend/factory';
import { sourceRecheckDecision } from '../backend/source-recheck';
import type { z } from 'zod/v3';
import { RetrieveResultSchema, type RetrieveResult, type RetrieveSearchPayloadSchema } from '../../rag-eval/contracts.generated';
import type { BackendSearchRequest, RankedHit, RetrievalFilters } from '../backend/types';
import type { FusedHit } from '../fusion/rrf';
import { bufferedCollector, StageError, stageSpec } from '../pipeline';
import { callPythonRetrieve, pythonRetrieveSettings, type PythonRetrieveEnv, type PythonRetrieveFailure } from './python-runtime-client';
import { effectiveVersionScope, isCurrentVersionScope } from '../query/filters';
import { scopeAccessFilter } from '../tenant/access';
import type { TenantScope } from '../tenant/scope';
import { sanitizeStageCounts, type TraceCollector } from '../trace/collector';
import type { QueryVariant } from '../types';
import { requestChunkingOverride } from './overrides';
import { applyVariantFilters, variantSearchRequest, type VariantFilterRetry } from './port';
import { getV2StartupVerdict } from './startup';
import { hasBindingWork } from './stages/binding-legs';
import { rerankUsageCounts, sortedByScore, type PythonRankDecision, type PythonRankPlan, type PythonRankServed } from './stages/rank';
import {
  backendAttributes,
  LEXICAL_BM25_FAILED,
  LEXICAL_DF_CLUSTER,
  LEXICAL_DF_CLUSTER_UNAVAILABLE,
  LEXICAL_SCORING_BM25,
  LEXICAL_STATS_UNAVAILABLE,
  lexicalScoringArg,
  MAX_SEARCHES_FALLBACK,
  standaloneVariantIndex,
  VERSIONS_IGNORED,
  type SearchStagesInput,
  type SearchStagesOutput,
} from './stages/search';
import { hasTranslationWork } from './translation-legs';

// Phase 8 stage 1 (D-31): the eval-only hand-off of the search, fuse and dedupe stages to the Python retrieval core. TS keeps
// embedding, tokenizing, refusal and context; there is no fallback to runSearchStages, so a Python arm never shows equality it did
// not compute.

/** The search payload the core receives (rag_sidecar.contracts.retrieve.RetrieveSearchPayload), as the seam builds it. */
export type RetrievalCoreSearchPayload = z.input<typeof RetrieveSearchPayloadSchema>;
export type RetrievalCoreVariant = RetrievalCoreSearchPayload['variants'][number];
export type RetrievalCoreFilters = RetrievalCoreVariant['filters'];

/**
 * What the delegate sends (PYR-04, plan 08-20): the search payload only. The tenant key and the access reach Python through the
 * signed token minted from the scope the delegate receives, never through a payload field.
 */
export type RetrievalCoreRequest = RetrievalCoreSearchPayload;

/** The core's reply (rag_sidecar.contracts.retrieve.RetrieveResult), validated by the generated RetrieveResultSchema. */
export type RetrievalCoreReply = RetrieveResult;
export type RetrievalCoreHit = RetrievalCoreReply['fused_hits'][number]['hit'];
export type RetrievalCoreStage = RetrievalCoreReply['stages'][number];

/** Eval harness only (RagDeps.retrievalCore); absent in production. `scope` is the request's scope, for the token. */
export type RetrievalCoreDelegate = (
  request: RetrievalCoreRequest,
  ctx: { signal: AbortSignal; scope: TenantScope },
) => Promise<RetrievalCoreReply>;

/**
 * The closed refusal list (plan 08-04): the 15 conditions a member of SearchStagesInput drives, then the 8 the configuration drives,
 * in the order assertStage1Supported checks them (plan 06.2-59 added refusal_floor_history_fallback: Python's fuse stage does not
 * compute the history-fallback floor value). Stage 4 gives every code a disposition; a code leaves only when Python performs it
 * (plan 08-21: lexical search, several variants, variant filters with their retries, standalone and translated tracking, the BM25
 * ladder).
 */
export const PYTHON_CORE_UNSUPPORTED_CODES = [
  'filters_missing',
  'multiple_variants',
  'variant_kind',
  'version_scope',
  'bindings',
  'search_delegate',
  'translations',
  'terminology',
  'lexical_options',
  'attributes',
  'reference_keys',
  'speculative',
  'rollout',
  'stage_overrides',
  'refusal_floor_history_fallback',
  'backend_not_pgvector',
  'lexical_icu_unavailable',
  'identifier_filter',
  'table_lookup',
  'exact_id_lookup',
  'source_recheck',
  'dense_storage_halfvec',
  'lexical_df_cutoff',
  'stage_disabled',
] as const;

export type PythonCoreUnsupportedCode = (typeof PYTHON_CORE_UNSUPPORTED_CODES)[number];

/** How the seam treats one member of SearchStagesInput: sent (or used) as it is, inert in stage 1, or refused with these codes. */
export type SearchInputDisposition = 'sent' | 'inert' | readonly PythonCoreUnsupportedCode[];

/**
 * Every member of SearchStagesInput, classified. A member added to SearchStagesInput fails the type check here until it is
 * classified; the seam test compares the keys with the interface in the source file.
 */
export const SEARCH_INPUT_DISPOSITION = {
  input: 'sent',
  scope: 'sent',
  config: 'sent',
  profile: 'sent',
  params: 'sent',
  embedding: 'sent',
  signal: 'sent',
  collector: 'sent',
  stageOverrides: ['stage_overrides', 'stage_disabled'],
  variants: ['multiple_variants', 'variant_kind', 'version_scope'],
  variantEmbeddings: 'sent',
  filters: ['filters_missing'],
  trackStandalone: 'sent',
  trackTranslated: 'sent',
  trackHistoryFallback: ['refusal_floor_history_fallback'],
  bindings: ['bindings'],
  searchDelegate: ['search_delegate'],
  translations: ['translations'],
  terminology: ['terminology'],
  terminologyDenseWeight: 'inert',
  lexical: ['lexical_options'],
  attributes: ['attributes'],
  access: 'sent',
  maxSearches: 'sent',
  speculative: ['speculative'],
  rolloutChunkingOverride: ['rollout'],
  rolloutDetail: ['rollout'],
  references: ['reference_keys'],
  asOfProposal: ['version_scope'],
} as const satisfies Record<keyof SearchStagesInput, SearchInputDisposition>;

/** The request needs a branch of runSearchStages the stage-1 Python core does not perform; nothing was sent. */
export class PythonCoreUnsupportedError extends Error {
  readonly code: PythonCoreUnsupportedCode;

  constructor(code: PythonCoreUnsupportedCode) {
    super(`[RAG Python Core] unsupported: ${code}`);
    this.name = 'PythonCoreUnsupportedError';
    this.code = code;
  }
}

/** The worker's reply does not have the shape of a core result. */
export class PythonCoreReplyError extends Error {
  constructor(reason: string) {
    super(`[RAG Python Core] invalid reply: ${reason}`);
    this.name = 'PythonCoreReplyError';
  }
}

export const PYTHON_RUNTIME_STAGE = 'python_runtime';
/** The contract's bound on the variants of one request (MAX_VARIANTS of rag_sidecar.contracts.retrieve). */
const MAX_CORE_VARIANTS = 16;
const CORE_STAGE_NAMES = ['search', 'fuse', 'dedupe'] as const;
/** Plan 08-22: the stage records of a reply whose rank stages Python served. */
const RANK_STAGE_NAMES = ['search', 'fuse', 'dedupe', 'rerank', 'refusal'] as const;
const RERANK_STAGE_INDEX = 3;
const REFUSAL_STAGE_INDEX = 4;

function variantScopeIgnored(ctx: SearchStagesInput, variant: QueryVariant): boolean {
  return variant.versionScope !== undefined && effectiveVersionScope(ctx.config, ctx.profile, variant.versionScope, ctx.input.channel).ignored;
}

/** As runSearchStages reads them: a variant's own version scope that TS ignores (P-35) is dropped. */
function requestVariants(ctx: SearchStagesInput): QueryVariant[] {
  return (ctx.variants ?? [{ text: ctx.input.query, language: null, kind: 'original' as const }]).map((variant) => {
    if (!variantScopeIgnored(ctx, variant)) return variant;
    const { versionScope: _ignored, ...rest } = variant;
    return rest;
  });
}

/**
 * TS adds versions_ignored to the detail of a search that ran (ok or degraded), never to a failed one, and joins it before the lexical
 * scoring code the core reported (joinDetail([extraDetail, ...versionCodes, ...backendCodes, scoringCode])).
 */
function searchDetail(stage: RetrievalCoreStage, versionsIgnored: boolean): string | undefined {
  if (stage.name !== 'search' || !versionsIgnored || (stage.status !== 'ok' && stage.status !== 'degraded')) return stage.detail;
  return [VERSIONS_IGNORED, stage.detail].filter((part): part is string => part !== undefined && part.length > 0).join(';');
}

/** The nine search details TS can record from the lexical outcomes: a scoring code, alone or followed by a DF code (plan 08-21). */
const LEXICAL_DETAILS: ReadonlySet<string> = new Set(
  [LEXICAL_SCORING_BM25, LEXICAL_STATS_UNAVAILABLE, LEXICAL_BM25_FAILED].flatMap((code) => [
    code,
    `${code};${LEXICAL_DF_CLUSTER}`,
    `${code};${LEXICAL_DF_CLUSTER_UNAVAILABLE}`,
  ]),
);

const RANK_OVERRIDE_KEYS: ReadonlySet<string> = new Set(['reranker', 'rerankModel', 'rerankTier']);

function rankOverridesOnly(overrides: object | undefined): boolean {
  if (overrides === undefined) return true;
  return Object.entries(overrides).every(([key, value]) => value === undefined || RANK_OVERRIDE_KEYS.has(key));
}

function refuse(code: PythonCoreUnsupportedCode): never {
  throw new PythonCoreUnsupportedError(code);
}

/**
 * The closed refusal list (PYTHON_CORE_UNSUPPORTED_CODES, in this order): every branch of runSearchStages other than the per-variant
 * search (filters, retries, the lexical ts_rank_cd leg), list building, RRF with standalone tracking, and dedupe on pgvector. A
 * condition is refused whenever TS would run or record something for it. Pure: returns the first refused code, or null (plan 08-24:
 * pythonRuntimeSupports reads it).
 */
export function stage1UnsupportedCode(ctx: SearchStagesInput): PythonCoreUnsupportedCode | null {
  const { input, config, profile, stageOverrides } = ctx;
  const variants = requestVariants(ctx);

  if (ctx.filters === undefined) return 'filters_missing';
  if (variants.length === 0 || variants.length > MAX_CORE_VARIANTS) return 'multiple_variants';
  if (variants.some((variant) => variant.kind === 'terminology')) return 'variant_kind';
  const versions = effectiveVersionScope(config, profile, input.retrievalFilters?.versionScope, input.channel);
  // An ignored ask (RAG_VERSION_SCOPE off) reads the current versions and only adds versions_ignored; requestVariants drops an
  // ignored variant scope. A scope TS honours reads superseded versions, which the Python core does not perform.
  // Plan 08-26: a sub-question variant scoped to 'current' reads what no scope reads (runSearchStages' scopeForVariant drops it).
  if (versions.scope !== 'current' || variants.some((variant) => !isCurrentVersionScope(variant.versionScope))) return 'version_scope';
  // Plan 09-22: an as-of ask, honoured or not, adds TS-only trace codes (as_of, as_of_ignored) and the as-of check.
  if (config.v2.asOfFilter && input.retrievalFilters?.asOf !== undefined) return 'version_scope';
  // Plan 09-24: a proposed as-of date (D-37) runs the same TS-only as-of state and check.
  if (ctx.asOfProposal !== undefined) return 'version_scope';
  if (ctx.bindings && hasBindingWork(ctx.bindings.plan)) return 'bindings';
  if (ctx.searchDelegate !== undefined) return 'search_delegate';
  if (hasTranslationWork(ctx.translations)) return 'translations';
  if (ctx.terminology !== undefined && ctx.terminology !== null) return 'terminology';
  if (ctx.lexical !== undefined) return 'lexical_options';
  if (ctx.attributes !== undefined) return 'attributes';
  // CAP-08: TS builds list ref:0 from resolved rows (chat, embed, eval); the Python core does not, so such a request stays on TS.
  if (ctx.config.v2.referenceKeys && ctx.references !== undefined && ctx.references.rows.length > 0) return 'reference_keys';
  if (ctx.speculative !== undefined) return 'speculative';
  if (ctx.rolloutChunkingOverride !== undefined || ctx.rolloutDetail !== undefined) return 'rollout';
  // Plan 08-22c: the eval seam admits retrieval overrides whose defined keys are only the rank keys (they reach pythonRankPlan, never
  // the search payload); any other key is refused. Plan 08-25's production hand-off must re-check this allowance.
  if (!rankOverridesOnly(stageOverrides?.retrievalOverrides) || !rankOverridesOnly(input.stageOverrides?.retrievalOverrides)) {
    return 'stage_overrides';
  }
  // Plan 06.2-59 (Phase 6 D-06 revision 2): TS computes the history-fallback floor value in its fuse stage; Python does not.
  if (ctx.trackHistoryFallback && variants.some((variant) => variant.kind === 'history_fallback')) return 'refusal_floor_history_fallback';

  const resolved = resolveRetrievalBackend(profile, config, stageOverrides?.retrievalOverrides);
  if (resolved.choice !== 'pgvector' || resolved.backend.id !== 'pgvector') return 'backend_not_pgvector';
  // TS records a lexical search without ICU as a degraded search run without a stage timeout, which the Python core does not perform.
  if (config.v2.lexicalSearch && !getV2StartupVerdict().icuAvailable) return 'lexical_icu_unavailable';
  if (config.v2.identifierFilter) return 'identifier_filter';
  if (config.v2.tableLookup) return 'table_lookup';
  if (config.exactIdLookup) return 'exact_id_lookup';
  if (sourceRecheckDecision('pgvector', config.sourceRecheck).run) return 'source_recheck';
  // VEC-05 (D-20): the core forwards resolved scan arguments and has no readiness ladder, so a halfvec read that met a refusal would
  // fail with no fallback; such a request stays on TS.
  if (config.denseStorage === 'halfvec') return 'dense_storage_halfvec';
  // Plan 08.1-34: the common-term cutoff cuts tokens in the TS search stage; Python sends them uncut, so the request stays on TS.
  if (config.v2.lexicalDfCutoff.effective) return 'lexical_df_cutoff';
  for (const name of CORE_STAGE_NAMES) {
    if (!stageSpec(config, profile, name, name === 'dedupe' ? 'skip' : 'throw', stageOverrides).enabled) return 'stage_disabled';
  }
  return null;
}

/** The eval arm's form of stage1UnsupportedCode: throws PythonCoreUnsupportedError with the first refused code. */
export function assertStage1Supported(ctx: SearchStagesInput): void {
  const code = stage1UnsupportedCode(ctx);
  if (code !== null) refuse(code);
}

function wireFilters(filters: RetrievalFilters): RetrievalCoreFilters {
  const out: RetrievalCoreFilters = { current_only: true };
  if (filters.dateRange) {
    out.date_range = {
      ...(filters.dateRange.from !== undefined ? { from: filters.dateRange.from } : {}),
      ...(filters.dateRange.to !== undefined ? { to: filters.dateRange.to } : {}),
      ...(filters.dateRange.includeUndated !== undefined ? { include_undated: filters.dateRange.includeUndated } : {}),
    };
  }
  if (filters.sources !== undefined) out.sources = [...filters.sources];
  if (filters.documentIds !== undefined) out.document_ids = [...filters.documentIds];
  if (filters.docTypes !== undefined) out.doc_types = [...filters.docTypes];
  if (filters.languages !== undefined) out.languages = [...filters.languages];
  if (filters.invoice) {
    const invoice = filters.invoice;
    out.invoice = {
      ...(invoice.supplier !== undefined ? { supplier: invoice.supplier } : {}),
      ...(invoice.amountMin !== undefined ? { amount_min: invoice.amountMin } : {}),
      ...(invoice.amountMax !== undefined ? { amount_max: invoice.amountMax } : {}),
      ...(invoice.currency !== undefined ? { currency: invoice.currency } : {}),
    };
  }
  if (filters.scopes !== undefined) out.scopes = [...filters.scopes];
  if (filters.scopesIncludeUntagged === true) out.scopes_include_untagged = true;
  if (filters.effectiveOn !== undefined) out.effective_on = filters.effectiveOn;
  return out;
}

function wireVariant(
  index: number,
  request: BackendSearchRequest,
  denseFactor: number,
  retry?: NonNullable<RetrievalCoreVariant['retry']>,
): RetrievalCoreVariant {
  return {
    index,
    embedding_profile_id: request.embeddingProfileId,
    dense_vector: request.denseVector,
    lexical_tokens: [...request.lexicalTokens],
    lexical_languages: request.lexicalLanguages,
    dense_limit: request.denseLimit,
    lexical_limit: request.lexicalLimit,
    dense_factor: denseFactor,
    filters: wireFilters(request.filters),
    chunking_profile_override: request.chunkingProfileOverride ?? null,
    version_scope: request.versionScope ?? null,
    identifiers_norm: request.identifiersNorm ?? null,
    ...(retry ? { retry } : {}),
  };
}

const MAX_REPLY_ISSUES = 5;

/** The path of the first number a JSON reply cannot carry (an in-process delegate could hand one over; z.number() accepts Infinity). */
function nonFinitePath(value: unknown, path: string): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? null : path;
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const found = nonFinitePath(value[index], `${path}.${index}`);
      if (found !== null) return found;
    }
    return null;
  }
  if (typeof value === 'object' && value !== null) {
    for (const [key, member] of Object.entries(value)) {
      const found = nonFinitePath(member, `${path}.${key}`);
      if (found !== null) return found;
    }
  }
  return null;
}

/**
 * T-08-19, fail closed: the generated RetrieveResultSchema, then what the schema cannot say (the echoed request id, the three
 * stage records in order, one dense mode per variant, the cap). Errors name issue paths and codes, never values.
 */
function checkReply(reply: unknown, request: RetrievalCoreRequest, rankPlan: PythonRankPlan | null): RetrievalCoreReply {
  const nonFinite = nonFinitePath(reply, 'reply');
  if (nonFinite !== null) throw new PythonCoreReplyError(`${nonFinite}:not_finite`);
  const parsed = RetrieveResultSchema.safeParse(reply);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, MAX_REPLY_ISSUES).map((issue) => `${['reply', ...issue.path].join('.')}:${issue.code}`);
    throw new PythonCoreReplyError(issues.join(';'));
  }
  const result = parsed.data;
  if (result.request_id !== request.request_id) throw new PythonCoreReplyError('reply.request_id:mismatch');
  const stageNames: readonly string[] = rankPlan && result.rank?.unserved === undefined ? RANK_STAGE_NAMES : CORE_STAGE_NAMES;
  if (result.stages.length !== stageNames.length || result.stages.some((stage, index) => stage.name !== stageNames[index])) {
    throw new PythonCoreReplyError('reply.stages:order');
  }
  if (result.dense_modes.length !== request.variants.length) throw new PythonCoreReplyError('reply.dense_modes:length');
  if (result.fused_hits.length > request.params.rerank_input_cap) throw new PythonCoreReplyError('reply.fused_hits:cap');
  checkRetries(result, request);
  checkTracking(result, request);
  checkDetails(result, request);
  checkRank(result, rankPlan);
  return result;
}

const DECISION_COUNT_KEYS = { refuse: 'refused', answer: 'answered', not_applied: 'not_applied' } as const;

/**
 * Plan 08-22: a reply to a request without a rank plan carries no rank member; a served one carries the rerank status of the plan's
 * record, the rerank record TS would write for it (status, reason, detail), and a refusal record whose counts name exactly the decision
 * (and floor_translated_candidates only while the translated floor decided) and whose detail is the decision's basis or reason.
 */
function checkRank(result: RetrievalCoreReply, rankPlan: PythonRankPlan | null): void {
  if (!rankPlan) {
    if (result.rank !== undefined) throw new PythonCoreReplyError('reply.rank:unexpected');
    return;
  }
  const rank = result.rank;
  if (rank === undefined) throw new PythonCoreReplyError('reply.rank:missing');
  const action = rankPlan.wire.rerank;
  // Plan 08-22c: exactly one of unserved, or both rerank and refusal; unserved only for a call (checkReply held it to three stages).
  if (rank.unserved !== undefined) {
    if (action.action !== 'call') throw new PythonCoreReplyError('reply.rank.unserved:record');
    if (rank.rerank !== undefined || rank.refusal !== undefined) throw new PythonCoreReplyError('reply.rank:unserved');
    return;
  }
  if (rank.rerank === undefined || rank.refusal === undefined) throw new PythonCoreReplyError('reply.rank:missing');
  const rerankStage = result.stages[RERANK_STAGE_INDEX]!;
  if (action.action === 'call') {
    checkCall(rank.rerank, rerankStage, action, result.fused_hits.length);
  } else {
    if (rank.rerank.status !== action.status) throw new PythonCoreReplyError('reply.rank.rerank.status:plan');
    if (rank.rerank.scores !== undefined || rank.rerank.order !== undefined || rank.rerank.spans !== undefined || rank.rerank.usage !== undefined) {
      throw new PythonCoreReplyError('reply.rank.rerank:unexpected');
    }
    if (rerankStage.status !== action.status || rerankStage.reason !== action.reason) {
      throw new PythonCoreReplyError(`reply.stages.${RERANK_STAGE_INDEX}.status:plan`);
    }
    if (rerankStage.detail !== (action.detail ?? undefined)) throw new PythonCoreReplyError(`reply.stages.${RERANK_STAGE_INDEX}.detail:unexpected`);
    if (rerankStage.counts !== undefined) throw new PythonCoreReplyError(`reply.stages.${RERANK_STAGE_INDEX}.counts:unexpected`);
  }

  const { decision, gate } = rank.refusal;
  if (gate.decision !== 'not_applied' && canonicalRecord(decision) !== canonicalRecord(gate)) {
    throw new PythonCoreReplyError('reply.rank.refusal:gate');
  }
  const refusalStage = result.stages[REFUSAL_STAGE_INDEX]!;
  if (refusalStage.status === 'skipped') {
    if (refusalStage.counts !== undefined) throw new PythonCoreReplyError(`reply.stages.${REFUSAL_STAGE_INDEX}.counts:decision`);
    if (refusalStage.detail !== undefined) throw new PythonCoreReplyError(`reply.stages.${REFUSAL_STAGE_INDEX}.detail:unexpected`);
    return;
  }
  if (refusalStage.status !== 'ok') throw new PythonCoreReplyError(`reply.stages.${REFUSAL_STAGE_INDEX}.status:unexpected`);
  const expectedKeys: string[] = [DECISION_COUNT_KEYS[decision.decision]];
  if (rankPlan.translatedFloor && gate.decision === 'not_applied') expectedKeys.push('floor_translated_candidates');
  const counts = refusalStage.counts ?? {};
  if (
    Object.keys(counts).sort().join(',') !== [...expectedKeys].sort().join(',') ||
    counts[DECISION_COUNT_KEYS[decision.decision]] !== 1
  ) {
    throw new PythonCoreReplyError(`reply.stages.${REFUSAL_STAGE_INDEX}.counts:decision`);
  }
  const detail = decision.basis !== 'none' ? decision.basis : decision.reason;
  if (refusalStage.detail !== detail) throw new PythonCoreReplyError(`reply.stages.${REFUSAL_STAGE_INDEX}.detail:unexpected`);
}

type CallAction = Extract<PythonRankPlan['wire']['rerank'], { action: 'call' }>;
type RerankReply = NonNullable<NonNullable<RetrievalCoreReply['rank']>['rerank']>;

/**
 * Plan 08-22c: an ok call carries scores and order of the fused-hit count, the order is the TS sortedByScore order of the scores, spans
 * only when asked, the success detail and the rerank counts; a skipped call (failed or timed out) carries none of them and no detail.
 */
function checkCall(rerank: RerankReply, stage: RetrievalCoreReply['stages'][number], action: CallAction, hitCount: number): void {
  const at = `reply.stages.${RERANK_STAGE_INDEX}`;
  if (rerank.status === 'disabled') throw new PythonCoreReplyError('reply.rank.rerank.status:plan');
  if (stage.status !== rerank.status) throw new PythonCoreReplyError(`${at}.status:plan`);
  if (rerank.status === 'skipped') {
    if (rerank.scores !== undefined || rerank.order !== undefined || rerank.spans !== undefined || rerank.usage !== undefined) {
      throw new PythonCoreReplyError('reply.rank.rerank:skipped');
    }
    if (stage.reason !== 'failed' && stage.reason !== 'timeout') throw new PythonCoreReplyError(`${at}.reason:unexpected`);
    if (stage.detail !== undefined) throw new PythonCoreReplyError(`${at}.detail:unexpected`);
    if (stage.counts !== undefined) throw new PythonCoreReplyError(`${at}.counts:unexpected`);
    return;
  }
  const { scores, order } = rerank;
  if (scores === undefined || order === undefined || scores.length !== hitCount || order.length !== hitCount) {
    throw new PythonCoreReplyError('reply.rank.rerank:length');
  }
  if (new Set(order).size !== hitCount || order.some((index) => index >= hitCount)) {
    throw new PythonCoreReplyError('reply.rank.rerank.order:permutation');
  }
  const expected = sortedByScore(
    scores.map(() => ({}) as FusedHit),
    scores.map((score, index) => ({ index, score })),
  ).map((entry) => entry.index);
  if (expected.some((index, position) => index !== order[position])) throw new PythonCoreReplyError('reply.rank.rerank.order:mismatch');
  if (rerank.spans !== undefined && (!action.want_spans || rerank.spans.length !== hitCount)) {
    throw new PythonCoreReplyError('reply.rank.rerank.spans:unexpected');
  }
  if (stage.reason !== undefined) throw new PythonCoreReplyError(`${at}.reason:unexpected`);
  if (stage.detail !== action.detail) throw new PythonCoreReplyError(`${at}.detail:unexpected`);
  if (stage.candidates_in !== hitCount || stage.candidates_out !== hitCount) throw new PythonCoreReplyError(`${at}.candidates:count`);
  const counts = stage.counts ?? {};
  if (Object.keys(counts).join(',') !== 'rerank_input,capped_from' || counts.rerank_input !== hitCount) {
    throw new PythonCoreReplyError(`${at}.counts:unexpected`);
  }
}

function canonicalRecord(record: NonNullable<NonNullable<RetrievalCoreReply['rank']>['refusal']>['decision']): string {
  return JSON.stringify([record.decision, record.basis, record.reason, record.top_score, record.threshold, record.cell_key]);
}

/** Plan 08-21: only the search record carries a detail, one of the nine lexical details, and only for a request with lexical_scoring. */
function checkDetails(result: RetrievalCoreReply, request: RetrievalCoreRequest): void {
  result.stages.forEach((stage, index) => {
    // Plan 08-22: the rerank and refusal details are held to the rank plan by checkRank.
    if (stage.detail === undefined || stage.name === 'rerank' || stage.name === 'refusal') return;
    if (stage.name !== 'search' || request.lexical_scoring == null || !LEXICAL_DETAILS.has(stage.detail)) {
      throw new PythonCoreReplyError(`reply.stages.${index}.detail:unexpected`);
    }
  });
}

/** Plan 08-21: one retry entry per variant that carried a retry, in order and with its index; at most the budget retried. */
function checkRetries(result: RetrievalCoreReply, request: RetrievalCoreRequest): void {
  const expected = request.variants.filter((variant) => variant.retry != null).map((variant) => variant.retry!.sub_question_index);
  const entries = result.filter_retries;
  if (expected.length === 0) {
    if (entries !== undefined) throw new PythonCoreReplyError('reply.filter_retries:unexpected');
    return;
  }
  if (entries === undefined || entries.length !== expected.length) throw new PythonCoreReplyError('reply.filter_retries:length');
  entries.forEach((entry, index) => {
    if (entry.sub_question_index !== expected[index]) throw new PythonCoreReplyError(`reply.filter_retries.${index}:sub_question_index`);
    if (entry.retried && entry.retry_skipped_cap) throw new PythonCoreReplyError(`reply.filter_retries.${index}:flags`);
  });
  if (entries.filter((entry) => entry.retried).length > (request.filter_retry_budget ?? 0)) {
    throw new PythonCoreReplyError('reply.filter_retries:budget');
  }
}

/** Plan 08-21: with tracking every hit carries its standalone similarity; without it no similarity member; translated only when named. */
function checkTracking(result: RetrievalCoreReply, request: RetrievalCoreRequest): void {
  const tracking = request.tracking ?? null;
  const translatedNamed = (tracking?.translated_indexes ?? []).length > 0;
  result.fused_hits.forEach((row, index) => {
    if (tracking ? row.standalone_similarity === undefined : row.standalone_similarity !== undefined) {
      throw new PythonCoreReplyError(`reply.fused_hits.${index}.standalone_similarity:tracking`);
    }
    if (row.translated_similarity !== undefined && !translatedNamed) {
      throw new PythonCoreReplyError(`reply.fused_hits.${index}.translated_similarity:tracking`);
    }
  });
}

export function toRankedHit(hit: RetrievalCoreHit): RankedHit {
  return {
    rank: hit.rank,
    chunkId: hit.chunk_id,
    documentId: hit.document_id,
    parentId: hit.parent_id,
    content: hit.content,
    metadata: hit.metadata,
    chunkIndex: hit.chunk_index,
    sectionPath: hit.section_path,
    chunkKind: hit.chunk_kind,
    similarity: hit.similarity,
    lexicalScore: hit.lexical_score,
    docType: hit.doc_type,
    language: hit.language,
    document: {
      filename: hit.document.filename,
      createdAt: hit.document.created_at,
      metadata: hit.document.metadata,
      contentPreview: hit.document.content_preview,
    },
    ...(hit.dup_cluster_id !== undefined ? { dupClusterId: hit.dup_cluster_id } : {}),
    ...(hit.is_current !== undefined ? { isCurrent: hit.is_current } : {}),
    ...(hit.document_version !== undefined ? { documentVersion: hit.document_version } : {}),
  };
}

/**
 * D-05: the check the pgvector backend runs before any SQL (the request's filter must be the one its scope resolves to), run on every
 * variant request before anything reaches the worker. A mismatch fails the search stage as runStage records a failed search in TS.
 */
async function assertRequestAccess(requests: readonly BackendSearchRequest[], collector: TraceCollector): Promise<void> {
  const startedAt = collector.now();
  try {
    for (const request of requests) await assertExternalAccess(request, 'hybrid_search_chunks');
  } catch (error) {
    collector.record({ name: 'search', status: 'error', reason: 'failed', startedAt, endedAt: collector.now(), candidatesIn: null });
    throw new StageError('search', 'failed', error);
  }
}

/** Plan 08-22: the seam's output, with Python's rank stages when it served them. */
export type PythonRetrievalCoreOutput = SearchStagesOutput & { pythonRank?: PythonRankServed };

/**
 * `rank` (plan 08-22): the rank decision pythonRankPlan made for this request; a served plan is sent as the payload's `rank` and its
 * rerank and refusal records are recorded here. Absent (every caller before plan 08-22), python_runtime counts rpc_calls only.
 */
export async function runPythonRetrievalCore(
  ctx: SearchStagesInput,
  delegate: RetrievalCoreDelegate,
  rank?: PythonRankDecision,
): Promise<PythonRetrievalCoreOutput> {
  assertStage1Supported(ctx);
  const rankPlan = rank?.kind === 'python' ? rank.plan : null;
  const { input, scope, config, profile, params, embedding, signal, collector, stageOverrides } = ctx;
  const variants = requestVariants(ctx);
  const access = ctx.access ?? scopeAccessFilter(scope);
  const filters = ctx.filters as RetrievalFilters;
  const resolved = resolveRetrievalBackend(profile, config, stageOverrides?.retrievalOverrides);
  const chunkingOverride = requestChunkingOverride(profile, stageOverrides?.retrievalOverrides, ctx.rolloutChunkingOverride);
  const verdict = getV2StartupVerdict();
  const lexicalEnabled = config.v2.lexicalSearch && verdict.icuAvailable;
  const versionsIgnored = effectiveVersionScope(config, profile, input.retrievalFilters?.versionScope, input.channel).ignored;
  const scoring = lexicalScoringArg(config).lexicalScoring;

  // D-08: a filtered sub-question searches its narrowed filters (a new object); every other variant the shared filters, unchanged.
  const variantFilters = variants.map((variant) => applyVariantFilters(filters, variant));
  const searchRequests = variants.map((variant, index) =>
    variantSearchRequest({
      scope,
      variant,
      embedding: ctx.variantEmbeddings?.[index] ?? embedding,
      filters: variantFilters[index]!,
      pool: params.candidate_pool_size,
      lexicalEnabled,
      signal,
      chunkingProfileOverride: chunkingOverride,
      access,
    }),
  );
  await assertRequestAccess(searchRequests, collector);
  const anyFiltered = variantFilters.some((own) => own !== filters);
  const wireVariants = searchRequests.map((request, index) =>
    wireVariant(
      index,
      request,
      1,
      variantFilters[index] !== filters ? { sub_question_index: variants[index]!.subQuestionIndex ?? index, filters: wireFilters(filters) } : undefined,
    ),
  );
  const standaloneIndex = standaloneVariantIndex(variants);
  const tracking = ctx.trackStandalone
    ? {
        standalone_index: standaloneIndex >= 0 ? standaloneIndex : null,
        translated_indexes:
          ctx.trackTranslated && config.v2.refusalFloorTranslated
            ? variants.flatMap((variant, index) => (variant.kind === 'translated' ? [index] : []))
            : [],
      }
    : null;
  const scan = denseScanArgs(access, config, verdict.pgvectorVersion);
  const weights = params.leg_weights ?? { dense: 1, lexical: 1, exact_id: 1 };
  const timeout = (name: (typeof CORE_STAGE_NAMES)[number]) =>
    stageSpec(config, profile, name, name === 'dedupe' ? 'skip' : 'throw', stageOverrides).timeoutMs;
  const request: RetrievalCoreRequest = {
    request_id: collector.traceId,
    scan: {
      iterative_scan: scan.iterativeScan,
      exact_scan_cutoff: scan.exactScanCutoff,
      ...(scan.forced
        ? { forced: { access_exact_cutoff: scan.forced.accessExactCutoff, access_iterative_scan: scan.forced.accessIterativeScan } }
        : {}),
    },
    params: {
      rrf_k: params.rrf_k,
      leg_weight_dense: weights.dense,
      leg_weight_lexical: weights.lexical,
      rerank_input_cap: params.rerank_input_cap,
      dedupe_by_parent: config.v2.parentChild,
    },
    timeouts_ms: { search: timeout('search'), fuse: timeout('fuse'), dedupe: timeout('dedupe') },
    variants: wireVariants,
    // runRound's retryBudget: the term:0 place is never taken here (terminology is refused).
    ...(anyFiltered ? { filter_retry_budget: Math.max(0, (ctx.maxSearches ?? MAX_SEARCHES_FALLBACK) - variants.length) } : {}),
    ...(tracking ? { tracking } : {}),
    // D-28: k1 and b from the server configuration; df_mode only for cluster document frequencies, as lexicalScoringArg sends dfMode.
    ...(scoring ? { lexical_scoring: { k1: scoring.k1, b: scoring.b, ...(scoring.dfMode === 'cluster' ? { df_mode: 'cluster' as const } : {}) } } : {}),
    ...(rankPlan ? { rank: rankPlan.wire } : {}),
  };

  const t0 = collector.now();
  const reply = checkReply(await delegate(request, { signal, scope }), request, rankPlan);
  const t1 = collector.now();

  let pythonStagesMs = 0;
  for (const stage of reply.stages) {
    pythonStagesMs += Math.max(0, stage.ended_ms - stage.started_ms);
    const usage = stage.name === 'rerank' && stage.status === 'ok' ? rerankUsageCounts(reply.rank?.rerank?.usage) : {};
    const counts = stage.counts ? sanitizeStageCounts({ ...stage.counts, ...usage }) : undefined;
    const detail = searchDetail(stage, versionsIgnored);
    collector.record({
      name: stage.name,
      status: stage.status,
      ...(stage.reason !== undefined ? { reason: stage.reason } : {}),
      startedAt: t0 + stage.started_ms,
      endedAt: t0 + stage.ended_ms,
      candidatesIn: stage.candidates_in,
      candidatesOut: stage.candidates_out,
      ...(counts !== undefined ? { counts } : {}),
      ...(stage.name === 'search' ? { attributes: backendAttributes(resolved.selection()) } : {}),
      ...(stage.name === 'refusal' && stage.status === 'ok' && floorKeyObserved(rankPlan, reply)
        ? { attributes: { floor_threshold_key: rankPlan!.floorKey } }
        : {}),
      ...(detail !== undefined ? { detail } : {}),
    });
  }
  collector.record({
    name: PYTHON_RUNTIME_STAGE,
    status: 'ok',
    startedAt: t0,
    endedAt: t0 + Math.max(0, t1 - t0 - pythonStagesMs),
    counts: { rpc_calls: reply.rpc_calls, ...rankCount(rank, reply.rank?.unserved) },
  });

  const fusedHits: FusedHit[] = reply.fused_hits.map((row) => ({
    hit: toRankedHit(row.hit),
    score: row.score,
    ranks: { ...row.ranks },
    ...(row.standalone_similarity !== undefined ? { standaloneSimilarity: row.standalone_similarity } : {}),
    ...(row.translated_similarity !== undefined ? { translatedSimilarity: row.translated_similarity } : {}),
  }));
  const filterRetries: VariantFilterRetry[] = (reply.filter_retries ?? []).map((entry) => ({
    subQuestionIndex: entry.sub_question_index,
    retried: entry.retried,
    retrySkippedCap: entry.retry_skipped_cap,
  }));
  return {
    fusedHits,
    dedupeCounts: {
      candidates_in: reply.dedupe_counts.candidates_in,
      deduped: reply.dedupe_counts.deduped,
      rerank_input: reply.dedupe_counts.rerank_input,
      capped_from: reply.dedupe_counts.capped_from,
    },
    versionScope: 'current',
    // P-10: plan variants plus filter retries, as runSearchStages counts them.
    ...(ctx.maxSearches !== undefined ? { searchesCounted: variants.length + filterRetries.filter((entry) => entry.retried).length } : {}),
    ...(filterRetries.length > 0 ? { filterRetries } : {}),
    ...(rankPlan && reply.rank?.rerank && reply.rank.refusal
      ? { pythonRank: { plan: rankPlan, result: { rerank: reply.rank.rerank, refusal: reply.rank.refusal } } }
      : {}),
  };
}

/** Plan 08-22: rank_python when Python served the rank stages, rank_ts_<code> when TS keeps them; nothing when no decision was passed. */
function rankCount(rank: PythonRankDecision | undefined, unserved: string | undefined): Record<string, number> {
  if (!rank) return {};
  // Plan 08-22c: a call the sidecar could not serve is counted rank_ts_<unserved>, and TS ranks.
  if (unserved !== undefined) return { [`rank_ts_${unserved}`]: 1 };
  return rank.kind === 'python' ? { rank_python: 1 } : { [`rank_ts_${rank.code}`]: 1 };
}

/** The observed(...) rule of applyRefusal: the floor key is named while the translated floor is effective and the floor decided. */
function floorKeyObserved(rankPlan: PythonRankPlan | null, reply: RetrievalCoreReply): boolean {
  return rankPlan !== null && rankPlan.translatedFloor && reply.rank?.refusal?.gate.decision === 'not_applied';
}

/** Plan 08-25: the reason codes of a python_runtime record with status skipped (D-35); the record's detail carries one of them. */
export type PythonRuntimeFallbackReason = PythonRetrieveFailure | 'failed';

/** A failed /v1/retrieve hop; its reason is the python_runtime record's detail. Exported for the eval harness's forced failure. */
export class PythonRuntimeHopError extends Error {
  constructor(readonly reason: PythonRetrieveFailure) {
    super(`[Python Runtime] ${reason}`);
    this.name = 'PythonRuntimeHopError';
  }
}

/** The hop's share of the profile's search timeout: a cold or slow sidecar ends in the TS fallback within the search budget. */
const HOP_TIMEOUT_SHARE = 0.8;

export function pythonRuntimeHopTimeoutMs(searchTimeoutMs: number): number {
  return Math.max(1, Math.floor(searchTimeoutMs * HOP_TIMEOUT_SHARE));
}

export interface PythonRuntimeInput {
  search: SearchStagesInput;
  rank: PythonRankDecision;
  /** The server settings; the sidecar URL and both secrets are read from it through pythonRetrieveSettings, nothing else. */
  env: PythonRetrieveEnv;
  fetch?: typeof fetch;
}

function fallbackReason(error: unknown): PythonRuntimeFallbackReason {
  if (error instanceof PythonRuntimeHopError) return error.reason;
  if (error instanceof PythonCoreReplyError) return 'invalid_reply';
  return 'failed';
}

/**
 * PYR-04 (plan 08-25; D-02, D-23, D-35): the production hand-off of chat and embed retrieval to POST /v1/retrieve. Returns the
 * search output (with Python's rank stages when it served them), or null when TS must serve the request:
 * - the effective request is not supported: one python_runtime record, status disabled, detail runtime_unsupported:<code>, no call;
 * - the hop failed (timeout, non-200, capability mismatch, invalid reply, ...): Python's stage records are discarded and one
 *   python_runtime record, status skipped, detail <reason>, is kept; one [Python Runtime] log line with the trace id and the reason.
 * The record never enters the status derivation (statusRecords), so a fallback never changes what the user is told.
 */
export async function runPythonRuntime(runtime: PythonRuntimeInput): Promise<PythonRetrievalCoreOutput | null> {
  const ctx = runtime.search;
  const { collector, config, profile, stageOverrides } = ctx;
  // Imported here: python-capabilities reads this module's code list at load.
  const { pythonRuntimeSupports } = await import('./python-capabilities');
  const verdict = pythonRuntimeSupports({ search: ctx, rank: runtime.rank });
  if (!verdict.supported) {
    const at = collector.now();
    collector.record({
      name: PYTHON_RUNTIME_STAGE,
      status: 'disabled',
      reason: 'disabled',
      startedAt: at,
      endedAt: at,
      detail: `runtime_unsupported:${verdict.code}`,
    });
    return null;
  }

  const timeoutMs = pythonRuntimeHopTimeoutMs(stageSpec(config, profile, 'search', 'throw', stageOverrides).timeoutMs);
  const tokenProfile = profile === 'embed' ? 'embed' : 'chat';
  const delegate: RetrievalCoreDelegate = async (request, { signal, scope }) => {
    const outcome = await callPythonRetrieve({
      scope,
      profile: tokenProfile,
      payload: request,
      ...pythonRetrieveSettings(runtime.env),
      signal,
      timeoutMs,
      ...(runtime.fetch ? { fetch: runtime.fetch } : {}),
    });
    if (!outcome.ok) throw new PythonRuntimeHopError(outcome.reason);
    return outcome.result;
  };

  return runPythonCoreOrFallback(ctx, delegate, runtime.rank);
}

/**
 * The fallback of runPythonRuntime (plan 08-25), shared with the eval seam's forced-failure arm (plan 08-26): Python's stage records
 * are buffered and committed only on success; on any failure they are dropped, one python_runtime record with status skipped and
 * detail <reason> is kept, one [Python Runtime] line is logged, and null tells the caller to run the TS search stages.
 */
export async function runPythonCoreOrFallback(
  ctx: SearchStagesInput,
  delegate: RetrievalCoreDelegate,
  rank: PythonRankDecision | undefined,
): Promise<PythonRetrievalCoreOutput | null> {
  const { collector, profile } = ctx;
  const attempt = bufferedCollector(collector);
  const startedAt = collector.now();
  try {
    const output = await runPythonRetrievalCore({ ...ctx, collector: attempt }, delegate, rank);
    attempt.commit();
    return output;
  } catch (error) {
    const reason = ctx.signal.aborted ? 'aborted' : fallbackReason(error);
    collector.record({ name: PYTHON_RUNTIME_STAGE, status: 'skipped', startedAt, endedAt: collector.now(), detail: reason });
    // One line per fallback (the shared logger would fold repeats): ids, the reason code and counts only.
    console.warn('[Python Runtime] fallback to TS retrieval', { traceId: collector.traceId, profile, reason });
    return null;
  }
}
