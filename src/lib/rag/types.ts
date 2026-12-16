import type { ExtractedURL } from '@/lib/url-extractor';
import type { QueryClassification } from '@/lib/query-classifier';
import type { QueryPlan, RagTrace, ScopeGateResult } from '@/lib/rag-eval/contracts.generated';
import type { QueryParamsOverrides } from './query/query-params';
import type { BackendId, RetrievalFilterInput, RetrievalFilters, VersionScope } from './backend/types';
import type { VoiceResults } from './context/voice';
import type { QueryFramework, QueryTransformSwitches, SemanticCacheBackend, StageName, StageTimeouts } from './config';
import type { TemporalQueryContext } from './query/temporal-query-detector';
import type { RefusalRecord } from './refusal/types';
import type { DocType } from './ingest/profiles/load';
import type { VersionConflict } from './context/version-conflicts';
import type { InjectionCheckMode } from './security/config';
import type { CarrierKind } from './security/injection-carriers';
import type { RerankProviderId } from './rerank/types';
import type { TenantScope } from './tenant/scope';
import type { TraceCollector } from './trace/collector';
import type { CacheHit, CacheTicket } from './cache/types';

export type Profile = 'chat' | 'embed' | 'voice' | 'media' | 'eval';

export type RetrievalStatus = 'ok' | 'empty' | 'error' | 'degraded';

/** D-11, A-8: the reasons an external backend's request was served by pgvector, which make the result degraded. */
export type BackendDegradedReason = 'backend_not_ready' | 'backend_error' | 'backend_slow';

/** D-03, D-07: filter_unsupported routes the request to pgvector without degrading it. */
export type BackendFallbackReason = BackendDegradedReason | 'filter_unsupported';

/** D-24, D-25: which backend served a request's search stage, and why when it was not the selected one. */
export interface RetrievalBackendSelection {
  backend: BackendId;
  fallbackReason: BackendFallbackReason | null;
  tenantValidationDropped: number;
  degraded: boolean;
  /** RET-05: set only when every search call of the request was served by the external backend; its re-validation is the recheck. */
  sourceRecheck?: { checked: number; dropped: number };
}

export interface Candidate {
  chunk_id: string;
  document_id: string;
  content: string;
  similarity: number;
  metadata: any;
  temporal_score: number;
  financial_score: number;
  final_score: number;
  match_reason: string;
  rerank_score?: number;
  fused_score?: number;
  parent_id?: string | null;
  legs?: Record<string, number>;
  language?: string | null;
  /** Query layer only: the dense similarity under the standalone variant's list (0 when that list missed the chunk). */
  standaloneSimilarity?: number;
  /**
   * Phase 6 D-06 revisions 1 and 2, only while RAG_REFUSAL_FLOOR_TRANSLATED is effective or the request tracks
   * RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: the value the refusal floor read.
   */
  floorSimilarity?: number;
}

export type StageRunStatus = 'ok' | 'skipped' | 'disabled' | 'degraded' | 'error' | 'timeout' | 'aborted';

export type StageFailureReason = 'failed' | 'timeout' | 'aborted';

export interface StageRecord {
  name: string;
  status: StageRunStatus;
  reason?: StageFailureReason | 'disabled';
  startedAt: number;
  endedAt: number;
  latency_ms: number;
  candidates_in: number | null;
  candidates_out: number | null;
  rules: string[];
  detail?: string;
  counts?: Record<string, number>;
  versions?: string[];
  /** Scalar span metadata exported to Langfuse (ids and counts only); set only by the stages that need it. */
  attributes?: Record<string, string | number | boolean>;
}

export interface UsedDocument {
  id: string;
  name: string;
  filename: string;
  created_at?: string;
  content_preview?: string;
  similarity?: number;
  matched_chunk?: string;
  explicitly_referenced?: boolean;
  image_url?: string;
  external_url?: string;
  /** D-13: set only when the effective version scope is not current; effective dates are the document's own, else null. */
  version?: number;
  isCurrent?: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  /** D-21: other documents holding the same passage as a kept chunk of this document; set only when there are any. */
  alsoIn?: AlsoIn[];
}

export interface SourceImage {
  name: string;
  size: number;
  type: string;
  url: string | undefined;
}

export type KeptBy = 'similarity' | 'name' | 'image' | 'rerank' | 'fused';

export interface KeptChunk {
  chunk_id: string;
  document_id: string;
  document_name: string;
  content: string;
  similarity: number;
  rank: number;
  kept_by: KeptBy;
  /** D-48: the chunk's near-duplicate cluster, when the search returned one. */
  dupClusterId?: string;
  /** D-21: other documents of the cluster that the diversify stage dropped, in rank order. */
  alsoIn?: AlsoIn[];
  /** D-13, D-40: set only when the effective version scope is not current; false for a superseded version. */
  isCurrent?: boolean;
  documentVersion?: number;
}

/** Another document of a kept chunk's duplicate cluster (D-21): the first dropped chunk of that document. */
export interface AlsoIn {
  documentId: string;
  filename: string;
  chunkId: string;
}

export type RagMode = 'strict' | 'balanced' | 'flexible' | 'bypass';

export interface ReferencedSection {
  documentId: string;
  documentName: string;
  /** Chunks whose content was used; empty when the document's full text was used. */
  chunkIds: string[];
  text: string;
  /** True when the document was referenced but no content could be read; rendered as a note, never a block. */
  missing?: boolean;
}

export interface ReferencedState {
  usedDocuments: UsedDocument[];
  context: string;
  /** The referenced part of the context as data, in render order. */
  sections?: ReferencedSection[];
}

/** One citable unit of the final context, in the order it appears in the rendered context (Phase 5 D-02). */
export interface ContextBlock {
  documentId: string;
  documentName: string;
  documentVersion: number | null;
  chunkIds: string[];
  page: number | null;
  sectionPath: string[] | null;
  title: string;
  /** Exactly the text written to the context for this block. */
  text: string;
  isImage: boolean;
  alias: string | null;
  /** The document's documents.user_id; present only while RAG_SECURITY_EVENTS is on (D-44), null for a document without owner. */
  uploaderId?: string | null;
  /** RAG_VERSION_LABELS (D-50): documents.version_label, else the integer version in the label language; absent without either. */
  versionLabel?: string;
  /** RAG_VERSION_LABELS (D-50): ISO YYYY-MM-DD from effective_from, else the document date; absent without either. */
  effectiveFrom?: string;
  /** Phase 6.2 D-11: the sub-questions (QueryPlan indexes) whose variants retrieved this block; absent without decomposition. */
  subQuestionIndexes?: number[];
  /** CAP-09 (D-27): the chunk and document that cite this appended unit; absent on every retrieved block. */
  referencedBy?: { chunkId: string; documentId: string };
}

export interface CitationLabel {
  alias: string;
  /** One line written before the block. */
  header: string;
  /** Written in place of the block text. */
  text: string;
}

/** Called once per non-image block in render order, ordinals from 1. */
export type CitationLabeler = (block: Omit<ContextBlock, 'alias'>, ordinal: number) => CitationLabel;

export interface DocumentPartRef {
  id: string;
  name: string;
}

export interface DocumentRefsInput {
  mentions: string[];
  documentParts: DocumentPartRef[];
}

export interface RetrievalOptions {
  maxResults?: number;
  fallbackToLowerThreshold?: boolean;
  isGPTModel?: boolean;
  ragMode?: RagMode;
  webSearchEnabled?: boolean;
  mediaKind?: 'image' | 'video';
  generalOverview?: boolean;
  degrade?: 'drop_top_candidate';
  /** Eval profile only: embed and search a specific embedding profile (non-active allowed). */
  embeddingProfile?: string;
  /** Eval profile only: doc type to binding profile id; replaces the effective bindings for this request (D-22). */
  embeddingBindings?: Partial<Record<DocType, string>>;
  /** Eval profile only: adds a global-profile leg filtered to this doc type (the comparison's control arm, D-22). */
  domainControlLeg?: DocType;
  /**
   * D-83: the document token budget from the prompt-budget planner; absent keeps every assembly as it is. Set server-side only.
   */
  documentTokenBudget?: number;
}

/** D-86: what packing to documentTokenBudget did; present only when the option was given. */
export interface PackingSummary {
  documentBudget: number;
  droppedDocuments: number;
  keptParents: number;
}

export type QueryVariantKind = 'original' | 'condensed' | 'expanded' | 'hyde' | 'sub_question' | 'translated' | 'terminology' | 'history_fallback';

export interface QueryVariant {
  text: string;
  language: string | null;
  kind: QueryVariantKind;
  /** Retrieval legs this variant searches: 'dense' sends no lexical tokens (HyDE); absent means both (Phase 4 behaviour). */
  legs?: 'both' | 'dense';
  /** sub_question variants only: the index into QueryPlan.sub_questions. */
  subQuestionIndex?: number;
  /** The text embedded for the dense leg when it differs from text; absent means text. */
  denseText?: string;
  /** Phase 6.2 D-05: a sub-question's validated narrowing, already intersected with the request filters; absent means the request's. */
  filters?: RetrievalFilters;
  /** Phase 6.2 D-05: whether filters narrowed this variant's search. */
  filterApplied?: boolean;
  /** Phase 6.2 P-35: a sub-question's narrowed version scope; the search stage applies it to this variant only, under RAG_VERSION_SCOPE. */
  versionScope?: VersionScope;
}

export interface RetrievalOverrides {
  candidatePoolSize?: number;
  rerankInputCap?: number;
  finalTopK?: number;
  rrfK?: number;
  legWeights?: { dense?: number; lexical?: number; exactId?: number; domain?: number };
  reranker?: RerankProviderId | 'none';
  rerankModel?: string;
  rerankTier?: 'fast' | 'quality';
  switches?: {
    lexicalSearch?: boolean;
    refusalThreshold?: boolean;
    edgeOrder?: boolean;
    compression?: boolean;
    parentChild?: boolean;
    lexicalTranslation?: boolean;
  };
  iterativeScan?: string;
  exactScanCutoff?: number;
  chunkingProfileByDocType?: Record<string, string>;
  /** Eval only (D-24): the retrieval backend this run searches; every other profile ignores it. */
  backend?: BackendId;
  /** Eval only: the structured table leg's parameters (TableLookupParams). */
  tableLookup?: { min_cells?: number; limit?: number; weight?: number };
  /** Eval only: the result-diversity parameters (DiversityParams). */
  diversity?: { mmr_lambda?: number; mmr_window_factor?: number };
  /** Eval only: the duplicate-cluster threshold (DupClusterParams). */
  dupCluster?: { threshold?: number; by_profile?: Record<string, { threshold: number; source: 'fixture' | 'live' }> };
}

export type { QueryParamsOverrides } from './query/query-params';

/** D-38 eval-only query-layer overrides; ignored for every other profile. They can only narrow what the environment enables. */
export interface QueryLayerOverrides {
  enabled?: boolean;
  framework?: QueryFramework;
  transforms?: Partial<QueryTransformSwitches>;
  semanticCache?: SemanticCacheBackend;
  queryParams?: QueryParamsOverrides;
  /** Plan 06-59: the group deadline follows this profile's rule from the request's own numbers, without the code cap. */
  deadlineProfile?: 'chat' | 'embed';
}

export interface StageOverrides {
  disabledStages?: StageName[];
  timeouts?: StageTimeouts;
  retrievalOverrides?: RetrievalOverrides;
  queryLayer?: QueryLayerOverrides;
}

/** One earlier conversation turn, as sent in the request body (D-16). */
export interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

/** What the semantic cache needs from the entry point (D-32, spec rule 1). The entry profile is never caller data: it follows profile. */
export interface RetrievalCacheContext {
  generatorModel: string;
  /** hashSystemPromptTemplate of the system prompt template before {{context}} substitution. */
  systemPromptHash: string;
  webSearch: boolean;
  mcpTools: boolean;
  chatId: string | null;
  /**
   * 06.2 G2: true only when the entry point passes the GEN-13 decomposed-answer block to the prompt (RAG_DECOMPOSED_ANSWER effective).
   * The cache stage then folds the block template into systemPromptHash for a plan of two or more sub-questions; absent or false
   * leaves the key unchanged.
   */
  decomposedAnswer?: boolean;
}

export interface RunRetrievalInput {
  scope: TenantScope | null;
  query: string;
  profile: Profile;
  documentRefs?: DocumentRefsInput;
  options?: RetrievalOptions;
  signal: AbortSignal;
  trace?: TraceCollector;
  stageOverrides?: StageOverrides;
  /** The caller's filters; `asOf` (D-35) arrives only from parseRetrievalFilters, never set by a route itself. */
  retrievalFilters?: RetrievalFilterInput;
  /** Phase 6.2 P-35: the caller's retrievalFilters asked for versions current; a sub-question version proposal is then ignored. */
  callerVersionsCurrent?: true;
  queryVariants?: QueryVariant[];
  /** When absent the context is rendered exactly as without citations. */
  citationLabeler?: CitationLabeler;
  /** Earlier turns of the conversation, oldest first; read only by the query layer (D-16). */
  history?: HistoryTurn[];
  /** The entry point's classifyQuery result; the pipeline never classifies again (D-09). */
  classification?: QueryClassification;
  /** The client's IANA time zone for relative dates (D-11); validated where it is used. */
  timeZone?: string;
  /** Who asked and through which channel; read only by the retrieval log when this call owns its trace. */
  logContext?: LogContext;
  /** Chat and embed only; without it the semantic_cache stage stands down. */
  cacheContext?: RetrievalCacheContext;
  /** D-58: set server-side by the embed route only, never from a request body; a version scope then also needs RAG_EMBED_VERSION_SCOPE. */
  channel?: 'embed';
  /** Phase 6.2 D-17: the client's UI language code, a late step of the query-language chain; validated where it is used. */
  uiLanguage?: string;
  /** Phase 6.2 D-22, D-23: the previous turn's stored standalone query, for the history_fallback variant. */
  previousStandaloneQuery?: string | null;
  /** Phase 6.2 D-17, D-22: the previous turn's resolved query language code. */
  previousTurnLanguage?: string | null;
  /** Phase 6.2 D-16: set only by the eval route's voice entry; lets the harness-installed fixture floor apply to that voice call. */
  evalEntry?: true;
}

export type LogOutcomeValue = 'answered' | 'refused_no_context' | 'kb_unavailable' | 'degraded_answer' | 'unknown';

/** Set by every pipeline exit with value unknown; routes update it in place, and copies made with object spread share it. */
export interface LogOutcome {
  value: LogOutcomeValue;
  /** A language code of the final answer, never its text (D-03a). */
  answerLanguage: string | null;
  /** The pipeline that produced the result, set by runRetrieval. */
  pipeline?: 'legacy' | 'v2';
}

export type LogChannel = 'chat' | 'embed' | 'voice';

/** The request facts the retrieval log needs; no row is written without a channel. */
export interface LogContext {
  userId?: string | null;
  organizationId?: string | null;
  chatId?: string | null;
  channel?: LogChannel;
  ragMode?: RagMode | null;
  /** True for requests that must never be logged. */
  skip?: boolean;
}

/** What the injection_check stage found and did for one request (ids and rule ids only, never text). */
/** One checked item (a chunk or a referenced section): ids, document and rule ids only, never text. */
export interface InjectionItemRecord {
  kind: 'chunk' | 'reference';
  chunkIds: string[];
  documentId: string;
  /** The document's filename when the graph had the scoped document rows loaded. */
  documentName?: string;
  flagged: boolean;
  /** Detectors that flagged the item; empty when it was not flagged. */
  detectors: string[];
  ruleIds: string[];
}

export interface InjectionSummary {
  mode: Exclude<InjectionCheckMode, 'off'>;
  checkedCount: number;
  /** Flagged retrieved chunks and the chunks of flagged referenced sections. */
  flaggedChunkIds: string[];
  /** Documents whose referenced section was flagged. */
  flaggedReferenceIds: string[];
  droppedChunkIds: string[];
  droppedReferenceIds: string[];
  downweightedChunkIds: string[];
  ruleIds: string[];
  detectorsUnavailable: string[];
  /** Set only when an ML detector was configured but refused or unusable for this request, with the reason. */
  detectorsDisabled?: Record<string, string>;
  /** Set only when a needed ML detector failed: the first failure reason per detector (e.g. timeout, http_429). */
  detectorFailures?: Record<string, string>;
  flagged: boolean;
  /** Every checked item in check order; the eval trace's injection record is built from it. */
  items?: InjectionItemRecord[];
  /** Layer2 only: the carrier kinds of the flagged items' hits beyond the body, in CARRIER_KIND_ORDER; absent when none (D-28). */
  carrierKinds?: CarrierKind[];
}

/** Why retrieval was skipped without searching: the Phase 6 small-talk gate or the Phase 6.2 scope gate (D-26). */
export type RetrievalSkipReason = 'small_talk' | 'out_of_scope';

/** Phase 6.2 D-21: speculative retrieval timing and waste, as the generated trace carries it. */
export type SpeculativeTrace = NonNullable<RagTrace['speculative']>;

export interface RetrievalResult {
  status: RetrievalStatus;
  reason: string;
  candidates: Candidate[];
  /**
   * Eval only (04.4-25): the voice branch's reranked final list, built only for the eval route's voice entry (`evalEntry`);
   * absent everywhere else, so `candidates` stays [] for voice and no other reader sees it.
   */
  voiceRankCandidates?: Candidate[];
  context: string;
  usedDocuments: UsedDocument[];
  sourceImages: SourceImage[];
  links: ExtractedURL[];
  relevantChunks: Candidate[];
  kept: KeptChunk[];
  queryTerms: string[];
  refusalCandidate: boolean;
  stages: StageRecord[];
  traceId: string;
  queryContext: TemporalQueryContext | null;
  voice?: VoiceResults;
  refusal?: RefusalRecord | null;
  retrievalConfigHash?: string;
  queryLanguage?: string | null;
  /** The final context blocks in render order; absent when no assembly ran. */
  blocks?: ContextBlock[];
  /** Absent when RAG_INJECTION_CHECK is off or the stage did not run. */
  injection?: InjectionSummary;
  /** The D-03 query plan; absent unless the query layer ran. */
  queryPlan?: QueryPlan;
  /** Mutable holder the route sets before it returns (D-07); read by the after-response retrieval log write. */
  logOutcome?: LogOutcome;
  /** Set only on the semantic-cache short-circuit (status ok, reason cache_hit). */
  cacheHit?: CacheHit;
  /** Set when the semantic_cache stage checked with no check-time bypass; the entry point stores the answer with it. */
  cacheTicket?: CacheTicket;
  /**
   * D-31, D-51: at most 3 existing identifiers of the caller's tenant closest to the asked ones; set only when the question names
   * identifiers and none exists (strict: reason identifier_not_found). Rendered with identifierSuggestionMessage.
   */
  identifierSuggestions?: string[];
  /** D-31: identifier filter counts for the trace; absent while RAG_IDENTIFIER_FILTER is off or the resolve stage did not run. */
  identifierFilter?: IdentifierFilterSummary;
  /** D-52: version conflicts among the context blocks; absent without one or while RAG_VERSION_LABELS is off. */
  versionConflict?: VersionConflict;
  /** D-86: present only when RetrievalOptions.documentTokenBudget was given and an assembly ran. */
  packing?: PackingSummary;
  /** Phase 6.2 D-26: set when retrieval was skipped before search (status empty for out_of_scope); absent otherwise. */
  skipReason?: RetrievalSkipReason;
  /** Phase 6.2 D-26: the scope gate's label and scores; absent while the stage did not run. */
  scopeGate?: ScopeGateResult;
  /** Phase 6.2 D-23: searches counted against the Phase 6 D-08 cap, history_fallback included; absent without the query layer. */
  searchesCounted?: number;
  /** Phase 6.2 D-21: absent while RAG_SPECULATIVE_RETRIEVAL is off. */
  speculative?: SpeculativeTrace;
  /** D-46: set only when a source recheck completed; the trace's stale_index_drop is its dropped count. */
  sourceRecheck?: { checked: number; dropped: number };
  /**
   * D-25, A-06: server-side only. The access_groups of each document the result used, read in one batched query while
   * RAG_DOC_ACCESS_GROUPS is on (the scope's mode is not off); absent while off or when the read failed. Set as a non-enumerable
   * property, so neither JSON serialisation nor a spread copy carries it: read it from the object runRetrieval returned.
   */
  readonly accessLabels?: ReadonlyMap<string, readonly string[]>;
}

/** D-31: counts only, never an identifier. */
export interface IdentifierFilterSummary {
  asked: number;
  resolved: number;
  fallback: boolean;
  nearMissDropped: number;
}

/** Phase 9 D-35: set by effectiveAsOf; recorded on the search stage detail by plan 09-22. */
export type AsOfTraceCode = 'as_of' | 'as_of_ignored';
