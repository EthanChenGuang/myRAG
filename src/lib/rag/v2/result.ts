import { selectedBackendId } from '../backend/factory';
import type { CalibratedFloorState } from '../refusal/calibrated-floor';
import { backendIndexParams } from '../backend/index-params';
import { getRetrievalBackend } from '../backend/registry';
import { CORE_STAGES, QUERY_LAYER_STAGES, effectiveLexicalVersion, historyFallbackFloorHashSwitch, terminologyDenseFor, translatedFloorHashSwitch, type RagConfig } from '../config';
import { getActiveChunkingProfiles } from '../chunking/active';
import { LEGACY_PROFILE } from '../embeddings/active-profile';
import type { QueryEmbedding } from '../embeddings/query-embedding';
import type { FusedHit } from '../fusion/rrf';
import type { ChunkWithScore } from '../rerank/local-hybrid';
import { assembleDisabledStatus, deriveStatus, failure, injectionFilteredAll, injectionReason } from '../pipeline';
import type { VoiceResults } from '../context/voice';
import { evalRetrievalOverrides, evalTuningOverrides, hashedChunkingProfiles } from './overrides';
import { loadThresholds } from '../refusal/thresholds';
import type { RefusalRecord } from '../refusal/types';
import { describeReranker } from '../rerank/select';
import { RERANK_TEXT_VERSION } from '../rerank/types';
import type { TraceCollector } from '../trace/collector';
import type { Candidate, InjectionSummary, PackingSummary, Profile, RetrievalResult, RunRetrievalInput, StageRecord } from '../types';
import type { CacheHit, CacheTicket } from '../cache/types';
import type { TemporalQueryContext } from '../query/temporal-query-detector';
import { isMultiTenant } from '@/lib/deployment-mode';
import { getRagDeps } from '../deps';
import type { SecurityConfig } from '../security/config';
import { readAnswerConfig } from '../generation/answer-config';
import {
  attributeFilterHashBlock,
  referenceHashBlock,
  type ReferenceHashStage,
  computeRetrievalConfigHash,
  lexicalScoringHashBlock,
  rerankLocalIdfHashBlock,
  lexicalDfCutoffHashBlock,
  rerankLocalStatsHashBlock,
  securityHashComponent,
  answerRulesHashComponent,
  calcBudgetHashComponent,
  terminologyHashBlock,
  calibratedFloorHashBlock,
  glossaryHashBlock,
  type AnswerRulesHashConfig,
  type CalcBudgetHashConfig,
  type AttributeFilterHashStage,
  type GlossaryHashStage,
  type RetrievalConfigHashQueryLayer,
  type TerminologyHashStage,
} from './config-hash';
import { attributeFilterConfig } from '../retrieval/attribute-filter-config';
import { terminologyParams } from '../terminology/expand';
import { referenceKeysParamsVersion } from '../references/params';
import { recordMiss } from '../terminology/miss-log';
import { effectiveRetrievalParams } from './retrieval-params';
import { effectiveTuningParams, tuningHashComponent } from './tuning-params';
import type { TranslationHashField } from './translation-legs';
import type { AssembleOutput } from '../context/assemble';
import { recordAnswerConflict } from '../context/version-conflicts';
import { scopeKey } from '../tenant/scope';
import type { QueryPlan, RetrievalParams, ScopeGateResult } from '@/lib/rag-eval/contracts.generated';
import type { LexicalStamp } from '../lexical/resolve-options';
import type { SearchIdentifiers } from './stages/search';

/** D-31: the refusal reason of a strict request whose asked identifiers do not exist in the tenant (RagTrace.refusal_reason). */
export const IDENTIFIER_NOT_FOUND = 'identifier_not_found';
/** Plan 09-34 (D-28): a refusal decided while the query-time scoring of superseded versions failed or was late; never empty. */
export const VERSION_DENSE_INCOMPLETE = 'version_dense_incomplete';

export interface BuildV2ResultInput {
  input: RunRetrievalInput;
  config: RagConfig;
  profile: Profile;
  params: RetrievalParams;
  embedding: QueryEmbedding;
  assembly: AssembleOutput<Candidate> | null;
  candidates: Candidate[];
  collector: TraceCollector;
  queryContext: TemporalQueryContext | null;
  refusal: RefusalRecord | null;
  queryLanguage?: string | null;
  preRefusalCandidates?: Candidate[];
  /** Wire payload from assembleVoiceResults in runV2Pipeline when profile is voice. */
  voice?: VoiceResults | null;
  /** The injection_check summary; absent when RAG_INJECTION_CHECK is off. */
  injection?: InjectionSummary;
  injectionStalled?: boolean;
  /** D-86: the packing summary; set only when the request gave documentTokenBudget. */
  packing?: PackingSummary;
  /** The request's security config; defaults to RagDeps.securityConfig(). */
  security?: SecurityConfig;
  /** The planned binding legs (bindingHashFields); empty when none is planned. */
  bindingHash?: { embeddingBindings?: Record<string, string>; domainControlLeg?: string };
  /** The translation legs that ran (translationHashFields); empty when none ran. */
  translationHash?: TranslationHashField;
  /** The query layer's plan; absent while the layer is off, so the result stays identical to Phase 4. */
  queryPlan?: QueryPlan | null;
  /** Phase 6.2 P-10: searches counted against max_searches; set only while the layer ran the search stage. */
  searchesCounted?: number;
  /** True when the query layer served the translate stage (D-24): its record is then soft like the other layer stages. */
  layerTranslate?: boolean;
  /** D-44: the effective date the search used; absent while RAG_EFFECTIVE_DATES is off. */
  effectiveOn?: string;
  /** The query-layer part of the config hash; present only while the layer ran (research A-7). */
  queryLayerHash?: RetrievalConfigHashQueryLayer;
  /** The semantic_cache stage's store ticket (D-32). */
  cacheTicket?: CacheTicket;
  /** D-21: how the terminology stage ended; absent reads as disabled. */
  terminology?: TerminologyHashStage;
  /** D-31: the identifier_resolve outcome and the guard's drop count; absent while RAG_IDENTIFIER_FILTER is off. */
  identifiers?: SearchIdentifiers & { nearMissDropped: number };
  /** D-31: strict and no asked identifier exists: the result is empty with reason identifier_not_found and the suggestions. */
  identifierRefusal?: boolean;
  /** LANG-07: what the request's lexical options were built from; present only while a lexical option switch is on. */
  lexicalStamp?: LexicalStamp;
  /** D-30: how the attribute_resolve stage ended; absent reads as disabled. */
  attributeFilter?: AttributeFilterHashStage;
  /** D-14: the glossary state; absent reads as switch off. */
  glossary?: GlossaryHashStage;
  /** D-34: the request's calibrated floor resolution; set only while RAG_REFUSAL_FLOOR_CALIBRATED is effective. */
  calibratedFloor?: CalibratedFloorState;
  /** D-46: the source_recheck marker from the search stages; absent when the stage did not run or did not complete. */
  sourceRecheck?: { checked: number; dropped: number };
  /** Plan 09-34: the search output's flag; a refusal then reads degraded with VERSION_DENSE_INCOMPLETE. */
  versionDenseIncomplete?: boolean;
  /** LANG-11: the candidate chunking profiles of the tenant's rollout arm, for the hash. */
  rolloutChunkingOverride?: Record<string, string>;  /** CAP-08: how the reference_resolve stage ended; absent reads as disabled. */
  reference?: ReferenceHashStage;
}

export interface RequestConfigHashInput {
  /** Phase 5.2 D-58 and 5.2.1 D-88: the answer switches; read from the environment when absent. */
  answerConfig?: AnswerRulesHashConfig & CalcBudgetHashConfig;
  input: RunRetrievalInput;
  config: RagConfig;
  profile: Profile;
  embeddingProfileId: string;
  queryLanguage: string | null;
  security: SecurityConfig;
  bindingHash?: { embeddingBindings?: Record<string, string>; domainControlLeg?: string };
  /** The translation legs that ran (translationHashFields); empty when none ran. */
  translationHash?: TranslationHashField;
  queryLayerHash?: RetrievalConfigHashQueryLayer;
  effectiveOn?: string;
  /** D-21: how the terminology stage ended; absent reads as disabled, so the hash is the pre-terminology value. */
  terminology?: TerminologyHashStage;
  /** LANG-07 (D-34): the request's lexical stamp; absent adds no lexical key to the hash. */
  lexicalStamp?: LexicalStamp;
  /** D-30: how the attribute_resolve stage ended; absent reads as disabled, so the hash is the value before the filter. */
  attributeFilter?: AttributeFilterHashStage;
  /** D-14: the glossary state; absent reads as switch off, so the hash keeps its value. */
  glossary?: GlossaryHashStage;
  /** D-34: the request's one calibrated floor resolution; read only while RAG_REFUSAL_FLOOR_CALIBRATED is effective. */
  calibratedFloor?: CalibratedFloorState;
  /** LANG-11: the candidate chunking profiles of the tenant's rollout arm; absent keeps the hash unchanged. */
  rolloutChunkingOverride?: Record<string, string>;  /** CAP-08: how the reference_resolve stage ended; absent reads as disabled, so the hash keeps its value. */
  reference?: ReferenceHashStage;
}

/** The request's retrieval-config hash; the result and the semantic-cache key both use it, so they never disagree. */
export async function requestRetrievalConfigHash(ctx: RequestConfigHashInput): Promise<string> {
  const { input, config, profile, queryLanguage, security } = ctx;
  const { configHash: thresholdsConfigHash } = loadThresholds();
  const answerConfig = ctx.answerConfig ?? readAnswerConfig();
  const chunking = await getActiveChunkingProfiles();
  const terminology = terminologyHashBlock(ctx.terminology ?? { enabled: false }, terminologyParams(), terminologyDenseFor(config, profile));
  const attributeStage = ctx.attributeFilter ?? { enabled: false };
  const attributeFilter = attributeStage.enabled
    ? attributeFilterHashBlock(attributeStage, config.v2.attributeFilter, attributeFilterConfig())
    : undefined;
  const reference = ctx.reference?.enabled ? referenceHashBlock(ctx.reference, referenceKeysParamsVersion()) : undefined;
  // D-24: the configured backend of this entry point; pgvector keeps the registry id and no index block, so its hash is unchanged.
  const backendChoice = selectedBackendId(profile, config, input.stageOverrides?.retrievalOverrides);
  const backendIndex = backendIndexParams(backendChoice, ctx.embeddingProfileId);
  return computeRetrievalConfigHash({
    backendId: backendIndex ? backendChoice : getRetrievalBackend().id,
    ...(backendIndex ? { backendIndex } : {}),
    embeddingProfileId: ctx.embeddingProfileId,
    lexicalVersion: effectiveLexicalVersion(config),
    rerankTextVersion: RERANK_TEXT_VERSION,
    params: effectiveRetrievalParams(profile, config, evalRetrievalOverrides(profile, input.stageOverrides?.retrievalOverrides)),
    reranker: describeReranker(config, profile, queryLanguage ?? '', input.stageOverrides?.retrievalOverrides),
    thresholdsConfigHash,
    activeChunkingProfiles: hashedChunkingProfiles(profile, chunking, input.stageOverrides?.retrievalOverrides, ctx.rolloutChunkingOverride),
    switches: {
      lexicalSearch: config.v2.lexicalSearch,
      refusalThreshold: config.v2.refusalThreshold,
      edgeOrder: config.v2.edgeOrder,
      compression: config.v2.compression,
      tokenBudget: config.v2.tokenBudget,
      parentChild: config.v2.parentChild,
      iterativeScan: config.v2.iterativeScan,
      exactScanCutoff: config.v2.exactScanCutoff,
      lexicalTranslation: config.v2.lexicalTranslation,
      exactIdLookup: config.exactIdLookup,
      rerankTierChat: config.v2.rerankTier.chat,
      rerankTierVoice: config.v2.rerankTier.voice,
      ...(config.monolingual ? { monolingual: true as const } : {}),
      ...(config.sourceRecheck ? { sourceRecheck: true as const } : {}),
      ...translatedFloorHashSwitch(config),
      ...historyFallbackFloorHashSwitch(config),
    },
    security: securityHashComponent(security, {
      multiTenant: isMultiTenant(),
      // D-21: the detector is built only while the switch is effective, so the default path never constructs it.
      ...(security.semantic && security.injectionCheck !== 'off' ? { semanticVersion: getRagDeps().semanticDetector().version } : {}),
    }),
    answerRules: answerRulesHashComponent(answerConfig),
    calcBudget: calcBudgetHashComponent(answerConfig),
    tuning: tuningHashComponent(
      config,
      effectiveTuningParams(profile, config, evalTuningOverrides(profile, input.stageOverrides?.retrievalOverrides), { embeddingProfileId: ctx.embeddingProfileId }),
      ctx.lexicalStamp,
    ),
    ...(ctx.bindingHash ?? {}),
    ...(ctx.translationHash ?? {}),
    ...(ctx.queryLayerHash ? { queryLayer: ctx.queryLayerHash } : {}),
    ...(ctx.effectiveOn ? { effectiveOn: ctx.effectiveOn } : {}),
    ...(terminology ? { terminology } : {}),
    ...(attributeFilter ? { attributeFilter } : {}),
    lexicalScoring: lexicalScoringHashBlock(config),
    ...rerankLocalStatsHashBlock(config),
    ...rerankLocalIdfHashBlock(config),
    ...lexicalDfCutoffHashBlock(config),
    glossary: glossaryHashBlock(ctx.glossary ?? { enabled: false }),
    calibratedFloor: calibratedFloorHashBlock(config.v2.refusalFloorCalibrated, ctx.calibratedFloor),
    ...(reference ? { reference } : {}),
  });
}

export function fusedHitsToVoiceChunks(hits: FusedHit[], scoreByChunk?: Map<string, number>): ChunkWithScore[] {
  return hits.map((row) => {
    const chunkId = row.hit.chunkId;
    const rerankScore = scoreByChunk?.get(chunkId);
    const chunk: ChunkWithScore = {
      chunk_id: chunkId,
      document_id: row.hit.documentId,
      content: row.hit.content,
      similarity: row.hit.similarity ?? 0,
      metadata: row.hit.metadata ?? undefined,
      ...(rerankScore !== undefined ? { rerankScore } : {}),
    };
    return chunk;
  });
}

const QUERY_LAYER_STAGE_NAMES: ReadonlySet<string> = new Set(QUERY_LAYER_STAGES);
const CORE_STAGE_NAMES: ReadonlySet<string> = new Set(CORE_STAGES);

/**
 * A-2: query-layer stages are soft. semantic_cache never affects the status; the other query-layer stages are left out
 * only when nothing survived and every core stage (embed, the original-query search, fuse) is ok, so a slow optional
 * transform cannot turn a legitimate empty answer into a degraded one. The records themselves stay in the trace.
 */
export function statusRecords(records: readonly StageRecord[], survivors: number, layerTranslate = false): StageRecord[] {
  // Phase 6.2 D-26: like semantic_cache, a scope_gate failure is unsure and never changes the status. Plan 08-25 (D-35): neither
  // does the python_runtime marker; after a fallback TS decides the status, so a strict refusal stays a refusal.
  const withoutCache = records.filter(
    (record) => record.name !== 'semantic_cache' && record.name !== 'scope_gate' && record.name !== 'python_runtime',
  );
  if (survivors > 0) return withoutCache;
  const core = records.filter((record) => CORE_STAGE_NAMES.has(record.name));
  const coreOk = core.length > 0 && core.every((record) => record.status === 'ok');
  if (!coreOk) return withoutCache;
  return withoutCache.filter((record) => !QUERY_LAYER_STAGE_NAMES.has(record.name) && !(layerTranslate && record.name === 'translate'));
}

/** D-10: small talk under the query layer skips retrieval; ok with an empty context, never a refusal candidate. */
export function buildSmallTalkResult(ctx: {
  collector: TraceCollector;
  profile: Profile;
  queryContext: TemporalQueryContext | null;
  queryLanguage: string | null;
  queryPlan: QueryPlan | null;
}): RetrievalResult {
  const base = failure(ctx.collector, 'ok', 'small_talk', ctx.queryContext);
  return {
    ...base,
    ...(ctx.queryPlan ? { queryPlan: ctx.queryPlan } : {}),
    ...(ctx.profile === 'voice' ? { voice: { results: [], source_images: [] } } : {}),
    refusal: null,
    queryLanguage: ctx.queryLanguage,
  };
}

/**
 * Phase 6.2 D-26: the scope gate labelled the query out_of_scope, so search, rank and context did not run. empty with skip reason
 * out_of_scope: strict answers "information not available" (or calls webSearch), the others answer without knowledge-base context.
 * The cache ticket is kept for the trace and marked so the store bypasses the turn.
 */
export function buildOutOfScopeResult(ctx: {
  collector: TraceCollector;
  queryContext: TemporalQueryContext | null;
  queryLanguage: string | null;
  queryPlan: QueryPlan | null;
  scopeGate: ScopeGateResult;
  cacheTicket?: CacheTicket;
}): RetrievalResult {
  const base = failure(ctx.collector, 'empty', 'out_of_scope', ctx.queryContext);
  return {
    ...base,
    ...(ctx.queryPlan ? { queryPlan: ctx.queryPlan } : {}),
    ...(ctx.cacheTicket ? { cacheTicket: { ...ctx.cacheTicket, turn: { ...ctx.cacheTicket.turn, skipReason: 'out_of_scope' as const } } } : {}),
    refusal: null,
    refusalCandidate: true,
    queryLanguage: ctx.queryLanguage,
    skipReason: 'out_of_scope',
    scopeGate: ctx.scopeGate,
  };
}

/** D-32: a semantic-cache hit skips search, rank and context; ok with the cached answer for the entry point to stream. */
export function buildCacheHitResult(ctx: {
  collector: TraceCollector;
  queryContext: TemporalQueryContext | null;
  queryLanguage: string | null;
  queryPlan: QueryPlan | null;
  cacheHit: CacheHit;
  retrievalConfigHash?: string;
}): RetrievalResult {
  const base = failure(ctx.collector, 'ok', 'cache_hit', ctx.queryContext);
  return {
    ...base,
    ...(ctx.queryPlan ? { queryPlan: ctx.queryPlan } : {}),
    ...(ctx.retrievalConfigHash ? { retrievalConfigHash: ctx.retrievalConfigHash } : {}),
    cacheHit: ctx.cacheHit,
    refusal: null,
    queryLanguage: ctx.queryLanguage,
  };
}

/** D-32: true only for the semantic-cache short-circuit. */
export function isCacheHitResult(result: Pick<RetrievalResult, 'status' | 'reason' | 'cacheHit'> | null | undefined): boolean {
  return result?.status === 'ok' && result.reason === 'cache_hit' && result.cacheHit !== undefined;
}

/** D-10: true only for the query layer's small-talk short-circuit, never for an ordinary ok result. */
export function isSmallTalkResult(result: Pick<RetrievalResult, 'status' | 'reason' | 'queryPlan'> | null | undefined): boolean {
  return result?.status === 'ok' && result.reason === 'small_talk' && result.queryPlan?.gate.skip_retrieval === true;
}

function survivorCount(assembly: AssembleOutput<Candidate>): number {
  return assembly.usedDocuments.length + assembly.relevantChunks.length;
}

function refusedReason(record: RefusalRecord): string {
  if (record.reason === 'below_threshold' || record.reason === 'below_similarity_floor') return record.reason;
  return 'below_similarity_floor';
}

function resolveCandidates(
  profile: Profile,
  refusal: RefusalRecord | null,
  candidates: Candidate[],
  preRefusalCandidates: Candidate[] | undefined,
): Candidate[] {
  if (refusal?.decision === 'refuse' && profile === 'eval' && preRefusalCandidates) return preRefusalCandidates;
  if (refusal?.decision === 'refuse') return [];
  return candidates;
}

export async function buildV2Result(ctx: BuildV2ResultInput): Promise<RetrievalResult> {
  const {
    input,
    config,
    profile,
    params,
    embedding,
    assembly,
    candidates,
    collector,
    queryContext,
    refusal,
    queryLanguage = null,
    preRefusalCandidates,
    voice = null,
    injection,
    injectionStalled = false,
    queryPlan = null,
    layerTranslate = false,
  } = ctx;
  const security = ctx.security ?? getRagDeps().securityConfig();
  const records = collector.stages();
  const outputCandidates = resolveCandidates(profile, refusal, candidates, preRefusalCandidates);
  const voiceCount = voice?.results.length ?? 0;
  const survivors = profile === 'voice' ? voiceCount : assembly ? survivorCount(assembly) : outputCandidates.length;
  const assemblyWeight = profile === 'voice' ? (voiceCount > 0 ? 1 : 0) : assembly ? 1 : 0;

  const derived = assembleDisabledStatus(records, deriveStatus(statusRecords(records, survivors, layerTranslate), survivors), assemblyWeight);
  const injectionFiltered = (profile === 'voice' || assembly !== null) && injectionFilteredAll(injection, survivors, derived);
  let status: RetrievalResult['status'] = injectionFiltered ? 'empty' : derived;
  let reason = injectionFiltered
    ? 'injection_filtered'
    : status === 'ok'
      ? 'ok'
      : status === 'empty'
        ? outputCandidates.length === 0
          ? 'no_candidates'
          : 'no_relevant_context'
        : injectionReason(records, injectionStalled);

  if (refusal?.decision === 'refuse') {
    // Plan 09-34 (D-28): unscored past text could have answered, so an incomplete scoring is an outage, never "information not available".
    status = ctx.versionDenseIncomplete ? 'degraded' : 'empty';
    reason = ctx.versionDenseIncomplete ? VERSION_DENSE_INCOMPLETE : refusedReason(refusal);
  }

  const identifiers = ctx.identifiers;
  if (ctx.identifierRefusal && identifiers?.notFound) {
    status = 'empty';
    reason = IDENTIFIER_NOT_FOUND;
  }

  const retrievalConfigHash = await requestRetrievalConfigHash({
    input,
    config,
    profile,
    embeddingProfileId: embedding.profile?.id ?? LEGACY_PROFILE.id,
    queryLanguage,
    security,
    ...(ctx.bindingHash ? { bindingHash: ctx.bindingHash } : {}),
    ...(ctx.translationHash ? { translationHash: ctx.translationHash } : {}),
    ...(ctx.queryLayerHash ? { queryLayerHash: ctx.queryLayerHash } : {}),
    ...(ctx.effectiveOn ? { effectiveOn: ctx.effectiveOn } : {}),
    ...(ctx.terminology ? { terminology: ctx.terminology } : {}),
    ...(ctx.lexicalStamp ? { lexicalStamp: ctx.lexicalStamp } : {}),
    ...(ctx.attributeFilter ? { attributeFilter: ctx.attributeFilter } : {}),
    ...(ctx.glossary ? { glossary: ctx.glossary } : {}),
    ...(ctx.calibratedFloor ? { calibratedFloor: ctx.calibratedFloor } : {}),
    ...(ctx.rolloutChunkingOverride ? { rolloutChunkingOverride: ctx.rolloutChunkingOverride } : {}),
    ...(ctx.reference ? { reference: ctx.reference } : {}),
  });

  const base = {
    ...failure(collector, status, reason, queryContext),
    ...(identifiers
      ? {
          identifierFilter: {
            asked: identifiers.asked.length,
            resolved: identifiers.found.length,
            fallback: identifiers.fallback,
            nearMissDropped: identifiers.nearMissDropped,
          },
        }
      : {}),
    ...(identifiers?.notFound ? { identifierSuggestions: [...identifiers.suggestions] } : {}),
    ...(injection ? { injection } : {}),
    ...(queryPlan ? { queryPlan } : {}),
    ...(ctx.searchesCounted !== undefined ? { searchesCounted: ctx.searchesCounted } : {}),
    ...(ctx.cacheTicket && profile !== 'voice' ? { cacheTicket: ctx.cacheTicket } : {}),
    ...(ctx.packing ? { packing: ctx.packing } : {}),
    ...(ctx.sourceRecheck ? { sourceRecheck: ctx.sourceRecheck } : {}),
  };

  let result: RetrievalResult;
  if (profile === 'voice') {
    result = {
      ...base,
      candidates: outputCandidates,
      voice: voice ?? { results: [], source_images: [] },
      retrievalConfigHash,
      refusal,
      queryLanguage,
      ...(reason === IDENTIFIER_NOT_FOUND ? { refusalCandidate: true } : {}),
    };
  } else if (!assembly) {
    result = {
      ...base,
      candidates: outputCandidates,
      retrievalConfigHash,
      refusal,
      queryLanguage,
      ...(reason === IDENTIFIER_NOT_FOUND ? { refusalCandidate: true } : {}),
    };
  } else {
    result = {
      ...base,
      candidates: outputCandidates,
      context: assembly.context,
      usedDocuments: assembly.usedDocuments,
      sourceImages: assembly.sourceImages,
      links: assembly.links,
      relevantChunks: assembly.relevantChunks,
      kept: assembly.kept,
      queryTerms: assembly.queryTerms,
      refusalCandidate: assembly.refusalCandidate,
      blocks: assembly.blocks,
      retrievalConfigHash,
      refusal,
      queryLanguage,
      ...(assembly.versionConflict ? { versionConflict: assembly.versionConflict } : {}),
    };
    if (assembly.versionConflict && profile !== 'eval' && input.scope) {
      recordAnswerConflict({ tenantKey: scopeKey(input.scope), conflict: assembly.versionConflict, traceId: collector.traceId });
    }
  }

  // D-25: fire-and-forget; the response never waits on the miss log.
  void recordMiss({
    enabled: config.v2.terminologyMining,
    profile,
    scope: input.scope,
    query: input.query,
    queryLanguage,
    status,
    reason,
    refusal,
    candidates: outputCandidates,
    scoredCandidates: refusal?.decision === 'refuse' ? (preRefusalCandidates ?? candidates) : outputCandidates,
    ...(ctx.terminology ? { terminology: ctx.terminology } : {}),
    retrievalConfigHash,
  });

  return result;
}