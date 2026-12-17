import type { Profile } from './types';
import { RETRIEVAL_BACKEND_IDS, type BackendId } from './backend/types';
import { getLanguageSettings } from './lang/settings';
import { LEXICAL_VERSION } from './lexical/tokenize';
import { LANGUAGES_NOT_CONFIGURED, pipelineSourceOf, resolvePipelines, type LanguagesNotConfigured, type PipelineSource } from './lang/resolve';

export const CORE_STAGES = ['embed', 'search', 'fuse'] as const;
export const OPTIONAL_STAGES = [
  'refs',
  'analyze',
  'legacy_rank',
  'post_filter',
  'assemble',
  'voice_keyword_fallback',
  'local_rerank',
  'exact_id_lookup',
  'translate',
  'dedupe',
  'rerank',
  'refusal',
  'expand_parents',
  'compress',
  'injection_check',
  'query_gate',
  'condense',
  'normalize_dates',
  'expand',
  'hyde',
  'decompose',
  'semantic_cache',
  'table_lookup',
  'diversify',
  'identifier_resolve',
  'identifier_guard',
  'terminology',
  'attribute_resolve',
  'scope_gate',
  'source_recheck',
  'reference_resolve',
  'reference_lookup',
  'reference_expand',
] as const;

/** Phase 6 query-layer stages (D-05); translate is the shared Phase 4 slot and is not listed here. */
export const QUERY_LAYER_STAGES = [
  'query_gate',
  'condense',
  'normalize_dates',
  'expand',
  'hyde',
  'decompose',
  'semantic_cache',
] as const satisfies readonly OptionalStageName[];

export type QueryLayerStageName = (typeof QUERY_LAYER_STAGES)[number];

export type CoreStageName = (typeof CORE_STAGES)[number];
export type OptionalStageName = (typeof OPTIONAL_STAGES)[number];
export type StageName = CoreStageName | OptionalStageName;

export type StageTimeouts = Partial<Record<StageName, number>>;

const LEGACY_STANDARD: StageTimeouts = {
  refs: 5000,
  analyze: 1000,
  embed: 15000,
  search: 15000,
  legacy_rank: 2000,
  post_filter: 10000,
  assemble: 10000,
  exact_id_lookup: 1000,
};

const V2_STANDARD: StageTimeouts = {
  translate: 1000,
  terminology: 50,
  fuse: 1000,
  dedupe: 1000,
  rerank: 600,
  refusal: 1000,
  expand_parents: 3000,
  compress: 1000,
  table_lookup: 1000,
  diversify: 1000,
  identifier_resolve: 1000,
  identifier_guard: 1000,
  attribute_resolve: 1000,
  source_recheck: 1000,
};

const V2_VOICE: StageTimeouts = {
  translate: 300,
  terminology: 30,
  fuse: 300,
  dedupe: 300,
  rerank: 250,
  refusal: 300,
  expand_parents: 1000,
  compress: 1000,
  table_lookup: 500,
  diversify: 300,
  identifier_resolve: 500,
  identifier_guard: 300,
  attribute_resolve: 500,
  source_recheck: 300,
};

const V2_EVAL: StageTimeouts = {
  rerank: 60000,
  expand_parents: 10000,
};

/** The injection_check stage budget per profile; eval uses the registry maximum as a safety ceiling (Phase 4 F-16). */
const INJECTION_CHECK_TIMEOUTS: Record<Profile, number> = {
  chat: 400,
  embed: 400,
  media: 400,
  voice: 1000,
  eval: 60000,
};

/**
 * Query-layer budgets (D-27 mechanism; numbers from A-12, eval/decisions/06-query-timeouts.md); query_gate and
 * normalize_dates are pure. Eval has no effective timeout (Phase 4 precedent).
 */
const QUERY_STANDARD: StageTimeouts = {
  query_gate: 50,
  condense: 1050,
  normalize_dates: 50,
  expand: 1050,
  hyde: 900,
  decompose: 1050,
  semantic_cache: 150,
};

const QUERY_VOICE: StageTimeouts = {
  query_gate: 50,
  condense: 300,
  normalize_dates: 50,
};

const QUERY_EVAL: StageTimeouts = {
  query_gate: 60000,
  condense: 60000,
  normalize_dates: 60000,
  expand: 60000,
  hyde: 60000,
  decompose: 60000,
  semantic_cache: 60000,
};

/**
 * The translate budget while the query layer serves the slot (A-12, eval/decisions/06-query-timeouts.md; Phase 6.2 D-16
 * for voice); with the layer off the Phase 4 value stays.
 */
const QUERY_LAYER_TRANSLATE: Partial<Record<Profile, number>> = {
  chat: 1050,
  embed: 1050,
  media: 1050,
  voice: 250,
  eval: 60000,
};

/** Phase 6.2 D-26: the in-process scope gate; voice has no entry because the stage never runs there (scopeGateEnabledFor). */
const SCOPE_GATE_TIMEOUTS: Partial<Record<Profile, StageTimeouts>> = {
  chat: { scope_gate: 20 },
  embed: { scope_gate: 20 },
  media: { scope_gate: 20 },
  eval: { scope_gate: 60000 },
};

/** Phase 9 D-40, D-41: the reference stages; voice has no entry because they never run there. */
const REFERENCE_STAGE_TIMEOUTS: Partial<Record<Profile, StageTimeouts>> = {
  chat: { reference_resolve: 1000, reference_lookup: 1000, reference_expand: 1000 },
  embed: { reference_resolve: 1000, reference_lookup: 1000, reference_expand: 1000 },
  media: { reference_resolve: 1000, reference_lookup: 1000, reference_expand: 1000 },
  eval: { reference_resolve: 60000, reference_lookup: 60000, reference_expand: 60000 },
};

function mergeProfileDefaults(legacy: StageTimeouts, v2: StageTimeouts, extra?: StageTimeouts): StageTimeouts {
  return { ...legacy, ...v2, ...extra };
}

export const PROFILE_STAGE_DEFAULTS: Record<Profile, StageTimeouts> = {
  chat: mergeProfileDefaults(LEGACY_STANDARD, V2_STANDARD, { injection_check: INJECTION_CHECK_TIMEOUTS.chat, ...QUERY_STANDARD, ...SCOPE_GATE_TIMEOUTS.chat, ...REFERENCE_STAGE_TIMEOUTS.chat }),
  embed: mergeProfileDefaults(LEGACY_STANDARD, V2_STANDARD, { injection_check: INJECTION_CHECK_TIMEOUTS.embed, ...QUERY_STANDARD, ...SCOPE_GATE_TIMEOUTS.embed, ...REFERENCE_STAGE_TIMEOUTS.embed }),
  eval: mergeProfileDefaults(LEGACY_STANDARD, V2_STANDARD, {
    ...V2_EVAL,
    translate: 1000,
    terminology: 1000,
    fuse: 1000,
    dedupe: 1000,
    refusal: 1000,
    compress: 1000,
    injection_check: INJECTION_CHECK_TIMEOUTS.eval,
    ...QUERY_EVAL,
    ...SCOPE_GATE_TIMEOUTS.eval,
    ...REFERENCE_STAGE_TIMEOUTS.eval,
  }),
  media: mergeProfileDefaults(LEGACY_STANDARD, V2_STANDARD, { injection_check: INJECTION_CHECK_TIMEOUTS.media, ...QUERY_STANDARD, ...SCOPE_GATE_TIMEOUTS.media, ...REFERENCE_STAGE_TIMEOUTS.media }),
  voice: {
    ...mergeProfileDefaults(
      {
        refs: 5000,
        analyze: 500,
        embed: 5000,
        search: 5000,
        voice_keyword_fallback: 3000,
        local_rerank: 1000,
        post_filter: 3000,
        assemble: 3000,
        exact_id_lookup: 500,
      },
      V2_VOICE,
      { injection_check: INJECTION_CHECK_TIMEOUTS.voice, ...QUERY_VOICE },
    ),
  },
};

export const FALLBACK_STAGE_TIMEOUT_MS = 10000;

const MIN_TIMEOUT_MS = 1;
const MAX_TIMEOUT_MS = 60000;
const PROFILES = Object.keys(PROFILE_STAGE_DEFAULTS) as Profile[];

export type RerankerKind = 'none' | 'cohere' | 'voyage' | 'local_bm25';
/** RAG_RERANKER as configured; `auto` resolves per request to a RerankerKind (src/lib/rag/rerank/select.ts). */
export type RerankerSetting = RerankerKind | 'auto';
export type RerankTier = 'quality' | 'fast';
export type IterativeScanMode = 'off' | 'relaxed_order' | 'strict_order';
export type LexicalScoringMode = 'ts_rank_cd' | 'bm25';
/** D-44: raw counts every chunk in BM25 document frequency; cluster counts a duplicate cluster once (corpus chunks_cluster). */
export type LexicalDfMode = 'raw' | 'cluster';
export interface LexicalScoringConfig {
  mode: LexicalScoringMode;
  k1: number;
  b: number;
  /** Effective: cluster only with bm25 effective and RAG_DUP_CLUSTERS on (D-45). */
  dfMode: LexicalDfMode;
}
/** D-54: pool computes local_bm25 df and avgdl over the rerank pool (today); tenant reads the tenant's lexical statistics (plan 04.4-21). */
export type RerankLocalStatsMode = 'pool' | 'tenant';
/** D-60: classic is the pre-plan local_bm25 idf ln((N - df + 0.5) / (df + 0.5)); lucene is ln(1 + (N - df + 0.5) / (df + 0.5)) (plan 04.4-24). */
export type RerankLocalIdfMode = 'classic' | 'lucene';
export const LEXICAL_SCORING_DEFAULTS: Readonly<LexicalScoringConfig> = Object.freeze({ mode: 'ts_rank_cd', k1: 1.2, b: 0.75, dfMode: 'raw' });
export type BgeM3Serving = 'hosted' | 'sidecar';
/** Which OpenAI-compatible host answers hosted BGE-M3 calls; openrouter pins its upstream to DeepInfra. */
export type BgeM3Via = 'deepinfra' | 'openrouter';

export interface RetrievalParamsOverride {
  candidate_pool_size?: number;
  rerank_input_cap?: number;
  final_top_k?: number;
  rrf_k?: number;
}

export interface DomainEmbeddingsConfig {
  enabled: boolean;
  maxLegs: number;
  timeoutMs: number;
}

export const REFUSAL_FLOOR_POLICIES = ['similarity', 'legacy_rule'] as const;

export type RefusalFloorPolicy = (typeof REFUSAL_FLOOR_POLICIES)[number];

export const RESULT_DIVERSITY_MODES = ['off', 'collapse', 'mmr'] as const;

export type ResultDiversityMode = (typeof RESULT_DIVERSITY_MODES)[number];

export const ATTRIBUTE_FILTER_MODES = ['off', 'hard', 'soft'] as const;

export type AttributeFilterMode = (typeof ATTRIBUTE_FILTER_MODES)[number];

export interface V2Config {
  lexicalSearch: boolean;
  reranker: RerankerSetting;
  rerankTier: { chat: RerankTier; voice: RerankTier };
  voyageModelByLang: Record<string, string>;
  refusalThreshold: boolean;
  refusalFloor: RefusalFloorPolicy;
  /** Phase 6 D-06 revision 1: effective only with RAG_PIPELINE=v2, the query layer on and a translate transform in some profile. */
  refusalFloorTranslated: boolean;
  /** Phase 6 D-06 revision 2: effective only with the query layer on and RAG_QUERY_HISTORY_FALLBACK effective; read per request through historyFallbackFloorFor. */
  refusalFloorHistoryFallback: boolean;
  /** D-34: effective only with RAG_PIPELINE=v2 and RAG_REFUSAL_FLOOR=similarity. */
  refusalFloorCalibrated: boolean;
  edgeOrder: boolean;
  compression: boolean;
  tokenBudget: number;
  parentChild: boolean;
  iterativeScan: IterativeScanMode;
  exactScanCutoff: number;
  lexicalTranslation: boolean;
  /** D-05: effective scoring of the lexical leg; bm25 only with RAG_PIPELINE=v2 and RAG_LEXICAL_SEARCH=true. */
  lexicalScoring: LexicalScoringConfig;
  /** D-54, D-55: effective; tenant only with RAG_PIPELINE=v2. */
  rerankLocalStats: RerankLocalStatsMode;
  /** D-60: effective; lucene only with RAG_PIPELINE=v2, and it acts only on a local_bm25 rerank. */
  rerankLocalIdf: RerankLocalIdfMode;
  /** Plan 08.1-34 (D-60): the common-term cutoff of the lexical leg; effective only with RAG_PIPELINE=v2 and RAG_LEXICAL_SEARCH=true. */
  lexicalDfCutoff: LexicalDfCutoffConfig;
  /** D-15: the terminology stage; acts only inside the v2 graph. */
  terminology: boolean;
  /** D-18: the dense terminology variant; requires terminology, never in voice (see terminologyDenseFor). */
  terminologyDense: boolean;
  terminologyMining: boolean;
  paramsOverride: RetrievalParamsOverride;
  hasCohereKey: boolean;
  hasVoyageKey: boolean;
  domainEmbeddings: DomainEmbeddingsConfig;
  lexicalDictionary: boolean;
  lexicalStemIt: boolean;
  /** Effective: false while RAG_LEXICAL_SEARCH is off (D-40). */
  versionScope: boolean;
  /** Effective: true only while RAG_EMBED_VERSION_SCOPE and the effective versionScope are both on (D-58). */
  embedVersionScope: boolean;
  tableLookup: boolean;
  dupClusters: boolean;
  resultDiversity: ResultDiversityMode;
  identifierIndex: boolean;
  /** Effective: false while RAG_IDENTIFIER_INDEX is off (D-04). */
  identifierFilter: boolean;
  /** Effective: 'off' unless RAG_DOC_ATTRIBUTES=true and the effective pipeline is v2. */
  attributeFilter: AttributeFilterMode;
  lexicalQuantity: boolean;
  /** D-42: LEXICAL_VERSION plus 1 for the dictionary, 2 for Italian stemming and 4 for quantity tokens. */
  lexicalVersion: number;
  /** Phase 9 D-19: effective; true only with RAG_REFERENCE_KEYS=true and RAG_PIPELINE=v2. */
  referenceKeys: boolean;
  /** Phase 9 D-19: effective; 'on' only with RAG_REFERENCE_EXPANSION=on and an effective referenceKeys. */
  referenceExpansion: 'off' | 'on';
  /** Phase 9 D-19: effective; true only with RAG_AS_OF_FILTER=true and an effective versionScope. */
  asOfFilter: boolean;
  /** Phase 9 D-37: effective; true only with an effective asOfFilter, the query layer on and date normalisation on. */
  asOfPropose: boolean;
  /** Phase 9 plan 09-34: effective; 'query_time' only with RAG_VERSION_SCOPE_DENSE=query_time and an effective versionScope. */
  versionScopeDense: 'off' | 'query_time';
}

export type QueryFramework = 'llamaindex' | 'langchain';
export type VoiceTransform = 'condense_history' | 'normalize_dates' | 'translate';
export type SemanticCacheBackend = 'off' | 'pgvector' | 'redisvl';

export interface QueryTransformSwitches {
  condense: boolean;
  expand: boolean;
  decompose: boolean;
  translate: boolean;
  normalizeDates: boolean;
  hyde: boolean;
}

/** Sub-switches keep their parsed values while the layer is off; only `enabled` and disabledStages gate them. */
export interface QueryLayerConfig {
  enabled: boolean;
  framework: QueryFramework;
  model: string;
  /** Plan 06-59: OpenRouter provider slugs for the query LLM; empty keeps today's latency-sorted routing. */
  providerOrder: string[];
  transforms: QueryTransformSwitches;
  /** Embedding-profile ids (D-24), not pipeline profiles. */
  translateDisabledProfiles: string[];
  voiceTransforms: VoiceTransform[];
}

/** Phase 6.2 D-28 switches gated by the query layer; RAG_WHATSAPP_HISTORY is separate (D-24). */
export interface QueryAdditionSwitches {
  completeness: boolean;
  subqFilters: boolean;
  decomposedAnswer: boolean;
  translationGlossary: boolean;
  langidSidecar: boolean;
  speculativeRetrieval: boolean;
  historyFallback: boolean;
  scopeGate: boolean;
}

export interface QueryAdditionsConfig {
  /** As parsed, kept while the layer is off. */
  raw: QueryAdditionSwitches;
  /** What runs: raw and the query layer on (which implies RAG_PIPELINE=v2). */
  effective: QueryAdditionSwitches;
  /** D-24: applies to the WhatsApp channel by itself, independent of the query layer. */
  whatsappHistory: boolean;
}

export type ModelRoutingMode = 'off' | 'auto';

export interface ModelRoutingConfig {
  requestedMode: ModelRoutingMode;
  /** Effective: 'off' unless requested and the query layer is on. */
  mode: ModelRoutingMode;
  fastModel: string;
  qualityModel: string;
}

/** D-35: ids that already exist in the model lists; routing stays off through RAG_MODEL_ROUTING=off. */
export const DEFAULT_ROUTING_FAST_MODEL = 'anthropic/claude-haiku-5.5';
export const DEFAULT_ROUTING_QUALITY_MODEL = 'anthropic/claude-sonnet-5.5';

export interface SemanticCacheConfig {
  backend: SemanticCacheBackend;
  ttl: number;
  refusalTtl: number;
  maxDistance: number;
  embedStore: boolean;
}

export const DEFAULT_QUERY_LLM_MODEL = 'openai/gpt-4.1-nano';
export const DEFAULT_SEMANTIC_CACHE_MAX_DISTANCE = 0.05;
export const MAX_SEMANTIC_CACHE_DISTANCE = 0.2;

export interface RagEnvInput {
  RAG_PIPELINE?: string;
  /**
   * D-07: whether RAG_PIPELINE is set and non-empty in the process environment. The deps reader fills it from the raw process value,
   * because RAG_PIPELINE above may carry the env.ts fallback; absent, the source follows RAG_PIPELINE itself.
   */
  pipelineSourceHint?: PipelineSource;
  RAG_DISABLED_STAGES?: string;
  RAG_STAGE_TIMEOUTS?: string;
  RAG_EXACT_ID_LOOKUP?: string;
  RAG_SOURCE_RECHECK?: string;
  RAG_LEXICAL_SEARCH?: string;
  RAG_RERANKER?: string;
  RAG_RERANK_TIER_CHAT?: string;
  RAG_RERANK_TIER_VOICE?: string;
  RAG_RERANK_VOYAGE_MODEL_BY_LANG?: string;
  COHERE_API_KEY?: string;
  COHERE_BASE_URL?: string;
  RAG_REFUSAL_THRESHOLD?: string;
  RAG_REFUSAL_FLOOR?: string;
  RAG_REFUSAL_FLOOR_TRANSLATED?: string;
  RAG_REFUSAL_FLOOR_HISTORY_FALLBACK?: string;
  RAG_REFUSAL_FLOOR_CALIBRATED?: string;
  RAG_CONTEXT_EDGE_ORDER?: string;
  RAG_CONTEXT_COMPRESSION?: string;
  RAG_CONTEXT_TOKEN_BUDGET?: string;
  RAG_PARENT_CHILD?: string;
  RAG_HNSW_ITERATIVE_SCAN?: string;
  RAG_DOC_ACCESS_GROUPS?: string;
  RAG_EMBED_ACCESS_GROUP?: string;
  RAG_EXACT_SCAN_CUTOFF?: string;
  RAG_LEXICAL_TRANSLATION?: string;
  RAG_LEXICAL_DICTIONARY?: string;
  RAG_LEXICAL_STEM_IT?: string;
  RAG_LEXICAL_SCORING?: string;
  RAG_DENSE_STORAGE?: string;
  RAG_LEXICAL_BM25_K1?: string;
  RAG_LEXICAL_BM25_B?: string;
  RAG_LEXICAL_DF_MODE?: string;
  RAG_RERANK_LOCAL_STATS?: string;
  RAG_RERANK_LOCAL_IDF?: string;
  RAG_LEXICAL_DF_CUTOFF?: string;
  RAG_LEXICAL_DF_CUTOFF_SHARE?: string;
  RAG_LEXICAL_DF_CUTOFF_KEEP?: string;
  RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS?: string;
  RAG_VERSION_SCOPE?: string;
  RAG_REFERENCE_KEYS?: string;
  RAG_REFERENCE_EXPANSION?: string;
  RAG_AS_OF_FILTER?: string;
  RAG_AS_OF_PROPOSE?: string;
  RAG_VERSION_SCOPE_DENSE?: string;
  RAG_IMPORT_VALIDITY?: string;
  RAG_EMBED_VERSION_SCOPE?: string;
  RAG_TABLE_LOOKUP?: string;
  RAG_DUP_CLUSTERS?: string;
  RAG_RESULT_DIVERSITY?: string;
  RAG_IDENTIFIER_INDEX?: string;
  RAG_IDENTIFIER_FILTER?: string;
  RAG_ATTRIBUTE_FILTER?: string;
  RAG_LEXICAL_QUANTITY?: string;
  RAG_DOC_ATTRIBUTES?: string;
  RAG_TERMINOLOGY?: string;
  RAG_TERMINOLOGY_DENSE?: string;
  RAG_TERMINOLOGY_MINING?: string;
  RAG_RETRIEVAL_PARAMS_OVERRIDE?: string;
  VOYAGE_API_KEY?: string;
  VOYAGE_BASE_URL?: string;
  RAG_EFFECTIVE_DATES?: string;
  RAG_SCOPE_TAGS?: string;
  RAG_DOC_TRANSLATION?: string;
  RAG_BGE_M3_SERVING?: string;
  RAG_BGE_M3_VIA?: string;
  RAG_OUTPUT_LINK_ALLOWLIST?: string;
  RAG_EMBEDDING_PROFILES?: string;
  RAG_DOMAIN_EMBEDDINGS?: string;
  RAG_DOMAIN_EMBEDDING_MAX_LEGS?: string;
  RAG_DOMAIN_EMBEDDING_TIMEOUT_MS?: string;
  RAG_QUERY_LAYER?: string;
  RAG_QUERY_FRAMEWORK?: string;
  /** Third-party LangChain/LangSmith tracing switches (research P-10); read only to keep the langchain framework off. */
  [tracing: `LANGSMITH_${string}` | `LANGCHAIN_TRACING${string}`]: string | undefined;
  RAG_QUERY_LLM_MODEL?: string;
  RAG_QUERY_LLM_PROVIDER_ORDER?: string;
  RAG_QUERY_CONDENSE?: string;
  RAG_QUERY_EXPAND?: string;
  RAG_QUERY_DECOMPOSE?: string;
  RAG_QUERY_TRANSLATE?: string;
  RAG_QUERY_DATE_NORMALIZE?: string;
  RAG_QUERY_HYDE?: string;
  RAG_QUERY_TRANSLATE_DISABLED_PROFILES?: string;
  RAG_QUERY_VOICE_TRANSFORMS?: string;
  RAG_QUERY_DECOMPOSE_COMPLETENESS?: string;
  RAG_QUERY_SUBQ_FILTERS?: string;
  RAG_DECOMPOSED_ANSWER?: string;
  RAG_TRANSLATION_GLOSSARY?: string;
  RAG_LANGID_SIDECAR?: string;
  RAG_MODEL_ROUTING?: string;
  RAG_ROUTING_FAST_MODEL?: string;
  RAG_ROUTING_QUALITY_MODEL?: string;
  RAG_SPECULATIVE_RETRIEVAL?: string;
  RAG_QUERY_HISTORY_FALLBACK?: string;
  RAG_WHATSAPP_HISTORY?: string;
  RAG_SCOPE_GATE?: string;
  RAG_SEMANTIC_CACHE?: string;
  RAG_SEMANTIC_CACHE_TTL?: string;
  RAG_SEMANTIC_CACHE_REFUSAL_TTL?: string;
  RAG_SEMANTIC_CACHE_MAX_DISTANCE?: string;
  RAG_SEMANTIC_CACHE_EMBED_STORE?: string;
  RAG_RETRIEVAL_BACKEND?: string;
  RAG_RETRIEVAL_BACKEND_VOICE?: string;
  RAG_VECTOR_SYNC_MAX_LAG_SECONDS?: string;
  RAG_ROLLOUTS?: string;
  RAG_LANG_CONFIDENCE?: string;
  RAG_RETRIEVAL_RUNTIME?: string;
  /** Read only to decide whether the python runtime is effective; never stored in the config. */
  RAG_RETRIEVE_TOKEN_SECRET?: string;
  RAG_SIDECAR_URL?: string;
  RAG_SIDECAR_SECRET?: string;
}

/** D-11, D-24: where retrieval runs per profile, and the sync lag bound for index readiness. Keys never live here. */
export interface BackendConfig {
  default: BackendId;
  voice: BackendId;
  maxLagSeconds: number;
}

/** 08-23 (D-03): where v2 retrieval runs; ts is the default and the fallback. */
export const RETRIEVAL_RUNTIMES = ['ts', 'python'] as const;
export type RetrievalRuntime = (typeof RETRIEVAL_RUNTIMES)[number];
/** Equal to MIN_RETRIEVE_SECRET_LENGTH of the token module, which this module may not import (boundary rule retrieve-token-mint). */
export const MIN_RETRIEVE_TOKEN_SECRET_LENGTH = 32;
export type RetrievalRuntimeReason = 'invalid_value' | 'pipeline_not_v2' | 'sidecar_url_missing' | 'sidecar_secret_missing' | 'token_secret_unusable';

/** Requested and effective runtime; no secret, URL or length is kept here. */
export interface RetrievalRuntimeConfig {
  requested: RetrievalRuntime;
  effective: RetrievalRuntime;
  reason: RetrievalRuntimeReason | null;
}

export const DEFAULT_MAX_LAG_SECONDS = 300;

/** LANG-11: off never reads the rollout tables; every tenant uses the globally active profiles. */
export interface RolloutsConfig {
  enabled: boolean;
}

export const LANG_CONFIDENCE_MODES = ['mapped', 'calibrated'] as const;
export type LangConfidenceMode = (typeof LANG_CONFIDENCE_MODES)[number];

/** OBS-03: mapped keeps the three-value query language confidence (1, 0.5, null). */
export interface LangConfig {
  confidence: LangConfidenceMode;
}

export const DENSE_STORAGE_MODES = ['float4', 'halfvec'] as const;
export type DenseStorageMode = (typeof DENSE_STORAGE_MODES)[number];

export interface RagConfig {
  pipeline: 'legacy' | 'v2';
  /** D-07: 'explicit' when RAG_PIPELINE is set and non-empty, 'default' when the shipped default applies. */
  pipelineSource: PipelineSource;
  /** D-02/D-24: a defaulted v2 that the language gate turned into legacy (the languages are not chosen). */
  pipelineServedLegacy: boolean;
  /** D-02: an explicit RAG_PIPELINE=v2 without chosen languages; retrieval answers status error with this reason. */
  pipelineBlocked: LanguagesNotConfigured | null;
  /** D-03: exactly one supported language; the translate stage and lexical translation are then no-ops. */
  monolingual: boolean;
  disabledStages: ReadonlySet<StageName>;
  /** Only the stages RAG_DISABLED_STAGES lists (disabledStages also holds stages turned off by their own switches). */
  operatorDisabledStages?: ReadonlySet<StageName>;
  timeouts: Record<Profile, StageTimeouts>;
  exactIdLookup: boolean;
  /** D-19: recheck candidates against Supabase after fusion and before rerank (RAG_SOURCE_RECHECK); off enters no stage. */
  sourceRecheck: boolean;
  v2: V2Config;
  effectiveDates: boolean;
  scopeTags: boolean;
  /** The raw RAG_DOC_ATTRIBUTES flag; v2.attributeFilter carries the effective filter. */
  docAttributes: boolean;
  /** Phase 9: the requested RAG_IMPORT_VALIDITY flag, read only for the hash key; ingestion reads the effective IngestConfig.importValidity. */
  importValidity: boolean;
  /** Phase 12 (D-05): which dense copy the read legs search, on every pipeline; halfvec applies only to tenants whose copy is ready. */
  denseStorage: DenseStorageMode;
  docTranslation: 'off' | 'on';
  bgeM3Serving: BgeM3Serving;
  bgeM3Via: BgeM3Via;
  /** Raw comma-separated domains; the output link filter parses it. */
  outputLinkAllowlist: string;
  queryLayer: QueryLayerConfig;
  queryAdditions: QueryAdditionsConfig;
  modelRouting: ModelRoutingConfig;
  semanticCache: SemanticCacheConfig;
  backend: BackendConfig;
  retrievalRuntime: RetrievalRuntimeConfig;
  rollouts: RolloutsConfig;
  lang: LangConfig;
  /** D-09: document access groups; anything but on resolves to off. */
  accessGroups: AccessGroupsMode;
  /** D-07: the access-group key embedded chat and WhatsApp answer for, trimmed; empty when unset. */
  embedAccessGroup: string;
  warnings: string[];
}

const loggedProblems = new Set<string>();
const memo = new Map<string, RagConfig>();

type LogPrefix = '[RAG Config]' | '[Query Layer]' | '[Semantic Cache]';

function problem(warnings: string[], key: string, message: string, data: Record<string, unknown>, prefix: LogPrefix = '[RAG Config]'): void {
  warnings.push(`${message} (${Object.values(data).join(', ')})`);
  if (loggedProblems.has(key)) return;
  loggedProblems.add(key);
  console.warn(`${prefix} ${message}`, data);
}

function isStageName(value: string): value is StageName {
  return (CORE_STAGES as readonly string[]).includes(value) || (OPTIONAL_STAGES as readonly string[]).includes(value);
}

function isProfile(value: string): value is Profile {
  return (PROFILES as readonly string[]).includes(value);
}

function parseList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

/** The pipeline an unset RAG_PIPELINE runs (the shipped default). */
export const DEFAULT_PIPELINE: 'legacy' | 'v2' = 'legacy';

let defaultPipelineOverride: 'legacy' | 'v2' | null = null;

/** The shipped default in force: DEFAULT_PIPELINE, or the test setter's value. */
export function shippedDefaultPipeline(): 'legacy' | 'v2' {
  return defaultPipelineOverride ?? DEFAULT_PIPELINE;
}

/** Test-only: change the shipped default; null restores DEFAULT_PIPELINE. */
export function setDefaultPipelineForTests(next: 'legacy' | 'v2' | null): void {
  defaultPipelineOverride = next;
  memo.clear();
}

export { pipelineSourceOf };

function pipelineSource(env: RagEnvInput): PipelineSource {
  return env.pipelineSourceHint ?? pipelineSourceOf(env.RAG_PIPELINE);
}

/** The value the pipeline parsers read: empty when the source is default, so the env.ts fallback never counts as a choice. */
function rawPipeline(env: RagEnvInput): string {
  return pipelineSource(env) === 'default' ? '' : (env.RAG_PIPELINE ?? '');
}

function parsePipeline(raw: string | undefined, warnings: string[]): 'legacy' | 'v2' {
  const value = (raw ?? '').trim();
  if (value === '') return shippedDefaultPipeline();
  if (value === 'legacy') return 'legacy';
  if (value === 'v2') return 'v2';
  problem(warnings, `pipeline:${value}`, 'Unsupported RAG_PIPELINE value, running legacy', { value });
  return 'legacy';
}

function parseBooleanSwitch(raw: string | undefined, defaultValue: boolean, warnKey: string, warnings: string[]): boolean {
  const value = (raw ?? '').trim();
  if (value === '') return defaultValue;
  const normalised = value.toLowerCase();
  if (normalised === 'true') return true;
  if (normalised === 'false') return false;
  problem(warnings, warnKey, `Unsupported switch value, using default ${defaultValue}`, { value });
  return defaultValue;
}

function parseNamedFlag(name: string, raw: string | undefined, warnings: string[]): boolean {
  const value = (raw ?? '').trim();
  if (value === '') return false;
  const normalised = value.toLowerCase();
  if (normalised === 'true') return true;
  if (normalised === 'false') return false;
  problem(warnings, `${name}:${value}`, `Unsupported ${name} value, expected true or false, using false`, { value });
  return false;
}

function parseNamedChoice<T extends string>(name: string, raw: string | undefined, allowed: readonly T[], fallback: T, warnings: string[]): T {
  const value = (raw ?? '').trim();
  if (value === '') return fallback;
  const match = allowed.find((candidate) => candidate === value.toLowerCase());
  if (match !== undefined) return match;
  problem(warnings, `${name}:${value}`, `Unsupported ${name} value, using ${fallback}`, { value });
  return fallback;
}

/** Exact, case-sensitive match; the warning names the variable and never echoes the value (T-12-13, T-12-14). */
function parseDenseStorage(raw: string | undefined, warnings: string[]): DenseStorageMode {
  const value = (raw ?? '').trim();
  if (value === '') return 'float4';
  const match = DENSE_STORAGE_MODES.find((candidate) => candidate === value);
  if (match !== undefined) return match;
  problem(warnings, 'dense-storage:invalid', 'Unsupported RAG_DENSE_STORAGE value, using float4', { variable: 'RAG_DENSE_STORAGE' });
  return 'float4';
}

function parsePositiveInt(name: string, raw: string | undefined, fallback: number, warnings: string[]): number {
  const value = (raw ?? '').trim();
  if (value === '') return fallback;
  const n = /^\d+$/.test(value) ? Number(value) : NaN;
  if (Number.isSafeInteger(n) && n > 0) return n;
  problem(warnings, `${name}:${value}`, `Invalid ${name} value, using ${fallback}`, { value });
  return fallback;
}

function parseBackend(env: RagEnvInput, warnings: string[]): BackendConfig {
  return {
    default: parseNamedChoice('RAG_RETRIEVAL_BACKEND', env.RAG_RETRIEVAL_BACKEND, RETRIEVAL_BACKEND_IDS, 'pgvector', warnings),
    voice: parseNamedChoice('RAG_RETRIEVAL_BACKEND_VOICE', env.RAG_RETRIEVAL_BACKEND_VOICE, RETRIEVAL_BACKEND_IDS, 'pgvector', warnings),
    maxLagSeconds: parsePositiveInt('RAG_VECTOR_SYNC_MAX_LAG_SECONDS', env.RAG_VECTOR_SYNC_MAX_LAG_SECONDS, DEFAULT_MAX_LAG_SECONDS, warnings),
  };
}

const LONE_SURROGATE_RE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** Restates hasUsableSecret of the token module: at least 32 UTF-16 units, untrimmed, no lone surrogate. */
function retrieveTokenSecretUsable(secret: string | undefined): boolean {
  return typeof secret === 'string' && secret.length >= MIN_RETRIEVE_TOKEN_SECRET_LENGTH && !LONE_SURROGATE_RE.test(secret);
}

/** The rules the python runtime client uses for not_configured. */
function sidecarUrlSet(env: RagEnvInput): boolean {
  return (env.RAG_SIDECAR_URL ?? '').trim().replace(/\/+$/, '') !== '';
}

function sidecarSecretSet(env: RagEnvInput): boolean {
  return (env.RAG_SIDECAR_SECRET ?? '').trim() !== '';
}

const RETRIEVAL_RUNTIME_NEEDS = 'needs RAG_PIPELINE=v2, RAG_SIDECAR_URL, RAG_SIDECAR_SECRET and a retrieve token secret of 32 or more characters';

function parseRetrievalRuntime(env: RagEnvInput, pipeline: 'legacy' | 'v2', warnings: string[]): RetrievalRuntimeConfig {
  const value = (env.RAG_RETRIEVAL_RUNTIME ?? '').trim().toLowerCase();
  if (value === '' || value === 'ts') return { requested: 'ts', effective: 'ts', reason: null };
  if (value !== 'python') {
    problem(warnings, 'retrieval-runtime:invalid_value', 'Unsupported RAG_RETRIEVAL_RUNTIME value, expected ts or python, using ts', { length: value.length });
    return { requested: 'ts', effective: 'ts', reason: 'invalid_value' };
  }
  const reason: RetrievalRuntimeReason | null =
    pipeline !== 'v2'
      ? 'pipeline_not_v2'
      : !sidecarUrlSet(env)
        ? 'sidecar_url_missing'
        : !sidecarSecretSet(env)
          ? 'sidecar_secret_missing'
          : !retrieveTokenSecretUsable(env.RAG_RETRIEVE_TOKEN_SECRET)
            ? 'token_secret_unusable'
            : null;
  if (reason === null) return { requested: 'python', effective: 'python', reason: null };
  problem(warnings, `retrieval-runtime:${reason}`, `RAG_RETRIEVAL_RUNTIME=python ${RETRIEVAL_RUNTIME_NEEDS}; using ts`, { reason });
  return { requested: 'python', effective: 'ts', reason };
}

function parseExactIdSwitch(raw: string | undefined, warnings: string[]): boolean {
  const value = (raw ?? '').trim();
  if (value === '') return false;
  const normalised = value.toLowerCase();
  if (normalised === 'true') return true;
  if (normalised === 'false') return false;
  problem(warnings, `exact-id-switch:${value}`, 'Unsupported RAG_EXACT_ID_LOOKUP value, expected true or false, using false', { value });
  return false;
}

function parseReranker(raw: string | undefined, warnings: string[]): RerankerSetting {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === '' || value === 'none') return 'none';
  if (value === 'cohere' || value === 'voyage' || value === 'local_bm25' || value === 'auto') return value;
  problem(warnings, `reranker:${value}`, 'Unsupported RAG_RERANKER value, using none', { value });
  return 'none';
}

function parseRerankTier(raw: string | undefined, field: string, defaultTier: RerankTier, warnings: string[]): RerankTier {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === '') return defaultTier;
  if (value === 'quality' || value === 'fast') return value;
  problem(warnings, `tier:${field}:${value}`, `Unsupported ${field}, using ${defaultTier}`, { value });
  return defaultTier;
}

const VOYAGE_RERANK_MODELS = new Set(['rerank-3', 'rerank-2.5']);

function parseVoyageModelByLang(raw: string | undefined, warnings: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of parseList(raw)) {
    const eq = entry.indexOf('=');
    if (eq <= 0) continue;
    const lang = entry.slice(0, eq).trim().toLowerCase();
    const model = entry.slice(eq + 1).trim();
    if (!lang) continue;
    if (!VOYAGE_RERANK_MODELS.has(model)) {
      problem(warnings, `voyage-model:${lang}:${model}`, 'Unsupported voyage rerank model for language, entry ignored', { lang, model });
      continue;
    }
    out[lang] = model;
  }
  return out;
}

function parseIterativeScan(raw: string | undefined, warnings: string[]): IterativeScanMode {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === '' || value === 'off') return 'off';
  if (value === 'relaxed_order' || value === 'strict_order') return value;
  problem(warnings, `iterative-scan:${value}`, 'Unsupported RAG_HNSW_ITERATIVE_SCAN value, using off', { value });
  return 'off';
}

export type AccessGroupsMode = 'off' | 'on';

function parseAccessGroups(raw: string | undefined, warnings: string[]): AccessGroupsMode {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === '' || value === 'off') return 'off';
  if (value === 'on') return 'on';
  problem(warnings, `access-groups:${value}`, 'Unsupported RAG_DOC_ACCESS_GROUPS value, using off', { value });
  return 'off';
}

function parseNonNegativeInt(raw: string | undefined, defaultValue: number, max: number, warnKey: string, warnings: string[]): number {
  const value = (raw ?? '').trim();
  if (value === '') return defaultValue;
  if (!/^\d+$/.test(value)) {
    problem(warnings, warnKey, `Invalid integer value, using ${defaultValue}`, { value });
    return defaultValue;
  }
  const n = Number(value);
  if (n < 0 || n > max) {
    problem(warnings, warnKey, `Integer out of range 0..${max}, using ${defaultValue}`, { value });
    return defaultValue;
  }
  return n;
}

function parseBoundedInt(
  raw: string | undefined,
  defaultValue: number,
  min: number,
  max: number,
  name: string,
  warnings: string[],
): number {
  const value = (raw ?? '').trim();
  if (value === '') return defaultValue;
  const n = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) {
    problem(warnings, `${name}:${value}`, `Invalid ${name}, expected an integer from ${min} to ${max}, using ${defaultValue}`, { value });
    return defaultValue;
  }
  return n;
}

function parseBoundedDecimal(
  raw: string | undefined,
  defaultValue: number,
  min: number,
  max: number,
  name: string,
  warnings: string[],
): number {
  const value = (raw ?? '').trim();
  if (value === '') return defaultValue;
  const n = /^\d+(\.\d+)?$|^\.\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) {
    problem(warnings, `${name}:${value.slice(0, 32)}`, `Invalid ${name}, expected a number from ${min} to ${max}, using ${defaultValue}`, {
      value: value.slice(0, 32),
    });
    return defaultValue;
  }
  return n;
}

/** D-05: invalid values fall back to their defaults; bm25 needs the v2 graph and the lexical leg, otherwise ts_rank_cd. */
function parseLexicalScoring(env: RagEnvInput, pipeline: 'legacy' | 'v2', lexicalSearch: boolean, warnings: string[]): LexicalScoringConfig {
  const requested = parseNamedChoice<LexicalScoringMode>('RAG_LEXICAL_SCORING', env.RAG_LEXICAL_SCORING, ['ts_rank_cd', 'bm25'], 'ts_rank_cd', warnings);
  const k1 = parseBoundedDecimal(env.RAG_LEXICAL_BM25_K1, LEXICAL_SCORING_DEFAULTS.k1, 0.5, 3, 'RAG_LEXICAL_BM25_K1', warnings);
  const b = parseBoundedDecimal(env.RAG_LEXICAL_BM25_B, LEXICAL_SCORING_DEFAULTS.b, 0, 1, 'RAG_LEXICAL_BM25_B', warnings);
  if (requested === 'bm25' && (pipeline !== 'v2' || !lexicalSearch)) {
    problem(warnings, 'lexical-scoring-needs-lexical', 'RAG_LEXICAL_SCORING=bm25 needs RAG_PIPELINE=v2 and RAG_LEXICAL_SEARCH=true; using ts_rank_cd', {
      RAG_PIPELINE: pipeline,
      RAG_LEXICAL_SEARCH: lexicalSearch ? 'true' : 'false',
    });
    return { mode: 'ts_rank_cd', k1, b, dfMode: 'raw' };
  }
  return { mode: requested, k1, b, dfMode: 'raw' };
}

/** D-44, D-45: an invalid value is raw; cluster needs bm25 as the effective scoring and RAG_DUP_CLUSTERS on, otherwise raw. */
function parseLexicalDfMode(env: RagEnvInput, scoring: LexicalScoringMode, dupClusters: boolean, warnings: string[]): LexicalDfMode {
  const requested = parseNamedChoice<LexicalDfMode>('RAG_LEXICAL_DF_MODE', env.RAG_LEXICAL_DF_MODE, ['raw', 'cluster'], 'raw', warnings);
  if (requested !== 'cluster') return 'raw';
  if (scoring !== 'bm25') {
    problem(warnings, 'lexical-df-mode-needs-bm25', 'RAG_LEXICAL_DF_MODE=cluster needs RAG_LEXICAL_SCORING=bm25 to be effective; using raw', {
      RAG_LEXICAL_SCORING: scoring,
    });
    return 'raw';
  }
  if (!dupClusters) {
    problem(warnings, 'lexical-df-mode-needs-dup-clusters', 'RAG_LEXICAL_DF_MODE=cluster needs RAG_DUP_CLUSTERS=true; using raw', {
      RAG_DUP_CLUSTERS: 'false',
    });
    return 'raw';
  }
  return 'cluster';
}

/** D-54, D-55: an invalid value is pool; tenant needs RAG_PIPELINE=v2, otherwise pool. */
function parseRerankLocalStats(env: RagEnvInput, pipeline: 'legacy' | 'v2', warnings: string[]): RerankLocalStatsMode {
  const requested = parseNamedChoice<RerankLocalStatsMode>('RAG_RERANK_LOCAL_STATS', env.RAG_RERANK_LOCAL_STATS, ['pool', 'tenant'], 'pool', warnings);
  if (requested !== 'tenant') return 'pool';
  if (pipeline !== 'v2') {
    problem(warnings, 'rerank-local-stats-needs-v2', 'RAG_RERANK_LOCAL_STATS=tenant needs RAG_PIPELINE=v2; using pool', { RAG_PIPELINE: pipeline });
    return 'pool';
  }
  return 'tenant';
}

/** D-60: an invalid value is classic; lucene needs RAG_PIPELINE=v2, otherwise classic. */
function parseRerankLocalIdf(env: RagEnvInput, pipeline: 'legacy' | 'v2', warnings: string[]): RerankLocalIdfMode {
  const requested = parseNamedChoice<RerankLocalIdfMode>('RAG_RERANK_LOCAL_IDF', env.RAG_RERANK_LOCAL_IDF, ['classic', 'lucene'], 'classic', warnings);
  if (requested !== 'lucene') return 'classic';
  if (pipeline !== 'v2') {
    problem(warnings, 'rerank-local-idf-needs-v2', 'RAG_RERANK_LOCAL_IDF=lucene needs RAG_PIPELINE=v2; using classic', { RAG_PIPELINE: pipeline });
    return 'classic';
  }
  return 'lucene';
}

/** Plan 08.1-34: the defaults of the four RAG_LEXICAL_DF_CUTOFF* values (G34-2). */
export const LEXICAL_DF_CUTOFF_DEFAULTS = { share: 0.2, keep: 2, minChunks: 1000 } as const;

export interface LexicalDfCutoffConfig {
  effective: boolean;
  share: number;
  keep: number;
  minChunks: number;
}

const LEXICAL_DF_CUTOFF_OFF: LexicalDfCutoffConfig = { effective: false, ...LEXICAL_DF_CUTOFF_DEFAULTS };

/**
 * Plan 08.1-34 (D-60): off unless RAG_LEXICAL_DF_CUTOFF=on under RAG_PIPELINE=v2 with RAG_LEXICAL_SEARCH=true (one warning otherwise);
 * the three values are read only then, an invalid one falls back to its default with one warning.
 */
function parseLexicalDfCutoff(env: RagEnvInput, pipeline: 'legacy' | 'v2', lexicalSearch: boolean, warnings: string[]): LexicalDfCutoffConfig {
  const requested = parseNamedChoice<'off' | 'on'>('RAG_LEXICAL_DF_CUTOFF', env.RAG_LEXICAL_DF_CUTOFF, ['off', 'on'], 'off', warnings);
  if (requested !== 'on') return LEXICAL_DF_CUTOFF_OFF;
  if (pipeline !== 'v2') {
    problem(warnings, 'lexical-df-cutoff-needs-v2', 'RAG_LEXICAL_DF_CUTOFF=on needs RAG_PIPELINE=v2; the cutoff stays off', { RAG_PIPELINE: pipeline });
    return LEXICAL_DF_CUTOFF_OFF;
  }
  if (!lexicalSearch) {
    problem(warnings, 'lexical-df-cutoff-needs-lexical', 'RAG_LEXICAL_DF_CUTOFF=on needs RAG_LEXICAL_SEARCH=true; the cutoff stays off', {
      RAG_LEXICAL_SEARCH: 'false',
    });
    return LEXICAL_DF_CUTOFF_OFF;
  }
  const d = LEXICAL_DF_CUTOFF_DEFAULTS;
  return {
    effective: true,
    share: parseBoundedDecimal(env.RAG_LEXICAL_DF_CUTOFF_SHARE, d.share, 0.01, 0.9, 'RAG_LEXICAL_DF_CUTOFF_SHARE', warnings),
    keep: parseBoundedInt(env.RAG_LEXICAL_DF_CUTOFF_KEEP, d.keep, 1, 64, 'RAG_LEXICAL_DF_CUTOFF_KEEP', warnings),
    minChunks: parseBoundedInt(env.RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS, d.minChunks, 0, 100_000_000, 'RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS', warnings),
  };
}

function parseOnOff(raw: string | undefined, name: string, warnings: string[]): boolean {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === '' || value === 'off') return false;
  if (value === 'on') return true;
  problem(warnings, `${name}:${value}`, `Unsupported ${name} value, using off`, { value });
  return false;
}

export const DEFAULT_DOMAIN_EMBEDDING_MAX_LEGS = 2;
export const DEFAULT_DOMAIN_EMBEDDING_TIMEOUT_MS = 800;

/** Domain bindings need the embedding profile registry, so RAG_EMBEDDING_PROFILES=off keeps them off. */
function parseDomainEmbeddings(env: RagEnvInput, warnings: string[]): DomainEmbeddingsConfig {
  const requested = parseOnOff(env.RAG_DOMAIN_EMBEDDINGS, 'RAG_DOMAIN_EMBEDDINGS', warnings);
  const profilesOn = (env.RAG_EMBEDDING_PROFILES ?? '').trim().toLowerCase() === 'on';
  if (requested && !profilesOn) {
    problem(warnings, 'domain-embeddings-profiles-off', 'domain-embeddings needs embedding profiles; RAG_DOMAIN_EMBEDDINGS stays off', {
      RAG_EMBEDDING_PROFILES: (env.RAG_EMBEDDING_PROFILES ?? '').trim() || 'off',
    });
  }
  return {
    enabled: requested && profilesOn,
    maxLegs: parseBoundedInt(env.RAG_DOMAIN_EMBEDDING_MAX_LEGS, DEFAULT_DOMAIN_EMBEDDING_MAX_LEGS, 0, 5, 'RAG_DOMAIN_EMBEDDING_MAX_LEGS', warnings),
    timeoutMs: parseBoundedInt(
      env.RAG_DOMAIN_EMBEDDING_TIMEOUT_MS,
      DEFAULT_DOMAIN_EMBEDDING_TIMEOUT_MS,
      100,
      5000,
      'RAG_DOMAIN_EMBEDDING_TIMEOUT_MS',
      warnings,
    ),
  };
}

const PARAM_KEYS: Record<string, keyof RetrievalParamsOverride> = {
  pool: 'candidate_pool_size',
  cap: 'rerank_input_cap',
  topk: 'final_top_k',
  rrf_k: 'rrf_k',
};

function parseParamsOverride(raw: string | undefined, warnings: string[]): RetrievalParamsOverride {
  const out: RetrievalParamsOverride = {};
  for (const entry of parseList(raw)) {
    const eq = entry.indexOf('=');
    if (eq <= 0) continue;
    const key = entry.slice(0, eq).trim().toLowerCase();
    const text = entry.slice(eq + 1).trim();
    const field = PARAM_KEYS[key];
    if (!field) {
      problem(warnings, `params-key:${key}`, 'Unknown key in RAG_RETRIEVAL_PARAMS_OVERRIDE, entry ignored', { key });
      continue;
    }
    if (!/^\d+$/.test(text)) {
      problem(warnings, `params-value:${key}=${text}`, 'Invalid numeric value in RAG_RETRIEVAL_PARAMS_OVERRIDE, entry ignored', { key, value: text });
      continue;
    }
    const n = Number(text);
    if (field === 'rerank_input_cap' && (n < 25 || n > 100)) {
      problem(warnings, `params-cap:${n}`, 'rerank_input_cap must be 25..100, entry ignored', { cap: n });
      continue;
    }
    out[field] = n;
  }
  return out;
}

function parseDisabled(raw: string | undefined, warnings: string[]): Set<StageName> {
  const disabled = new Set<StageName>();
  for (const name of parseList(raw)) {
    if ((CORE_STAGES as readonly string[]).includes(name)) {
      problem(warnings, `core:${name}`, 'Core stage cannot be disabled, entry ignored', { stage: name });
    } else if (!isStageName(name)) {
      problem(warnings, `unknown:${name}`, 'Unknown stage in RAG_DISABLED_STAGES, entry ignored', { stage: name });
    } else {
      disabled.add(name);
    }
  }
  return disabled;
}

function parseTimeoutMs(text: string, stage: string, warnings: string[]): number | null {
  const ms = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isInteger(ms) || ms < MIN_TIMEOUT_MS || ms > MAX_TIMEOUT_MS) {
    problem(
      warnings,
      `timeout-value:${stage}=${text}`,
      `Invalid RAG_STAGE_TIMEOUTS value, expected an integer from ${MIN_TIMEOUT_MS} to ${MAX_TIMEOUT_MS}, entry ignored`,
      { stage },
    );
    return null;
  }
  return ms;
}

function parseTimeouts(raw: string | undefined, warnings: string[]): Partial<Record<Profile, StageTimeouts>> {
  const byProfile: Partial<Record<Profile, StageTimeouts>> = {};
  const global: StageTimeouts = {};

  for (const entry of parseList(raw)) {
    const separator = entry.indexOf('=');
    const left = (separator === -1 ? entry : entry.slice(0, separator)).trim();
    const text = separator === -1 ? '' : entry.slice(separator + 1).trim();
    const dot = left.indexOf('.');
    if (dot > 0) {
      const profileText = left.slice(0, dot).trim().toLowerCase();
      const stage = left.slice(dot + 1).trim();
      if (!isProfile(profileText)) {
        problem(warnings, `timeout-profile:${profileText}`, 'Unknown profile prefix in RAG_STAGE_TIMEOUTS, entry ignored', { profile: profileText });
        continue;
      }
      if (!isStageName(stage)) {
        problem(warnings, `timeout-unknown:${stage}`, 'Unknown stage in RAG_STAGE_TIMEOUTS, entry ignored', { stage });
        continue;
      }
      const ms = parseTimeoutMs(text, `${profileText}.${stage}`, warnings);
      if (ms === null) continue;
      byProfile[profileText] = { ...byProfile[profileText], [stage]: ms };
      continue;
    }
    const name = left;
    if (!isStageName(name)) {
      problem(warnings, `timeout-unknown:${name}`, 'Unknown stage in RAG_STAGE_TIMEOUTS, entry ignored', { stage: name });
      continue;
    }
    const ms = parseTimeoutMs(text, name, warnings);
    if (ms === null) continue;
    global[name] = ms;
  }

  if (Object.keys(global).length > 0) {
    const merged: Partial<Record<Profile, StageTimeouts>> = { ...byProfile };
    for (const profile of PROFILES) {
      merged[profile] = { ...global, ...merged[profile] };
    }
    return merged;
  }
  return byProfile;
}

function parsePrefixedBoolean(name: string, raw: string | undefined, defaultValue: boolean, prefix: LogPrefix, warnings: string[]): boolean {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === '') return defaultValue;
  if (value === 'true') return true;
  if (value === 'false') return false;
  problem(warnings, `${name}:${value}`, `Unsupported ${name} value, expected true or false, using ${defaultValue}`, { value }, prefix);
  return defaultValue;
}

const MODEL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,127}$/;
const VOICE_TRANSFORMS: readonly VoiceTransform[] = ['condense_history', 'normalize_dates', 'translate'];
const VOICE_FORBIDDEN = new Set(['expand', 'hyde', 'decompose']);
const DEFAULT_VOICE_TRANSFORMS = 'condense_history,normalize_dates';

function parseVoiceTransforms(raw: string | undefined, warnings: string[]): VoiceTransform[] {
  const source = (raw ?? '').trim() === '' ? DEFAULT_VOICE_TRANSFORMS : (raw as string);
  const kept: VoiceTransform[] = [];
  const dropped: string[] = [];
  for (const name of parseList(source)) {
    const normalised = name.toLowerCase();
    const match = VOICE_TRANSFORMS.find((candidate) => candidate === normalised);
    if (match) {
      if (!kept.includes(match)) kept.push(match);
    } else {
      dropped.push(VOICE_FORBIDDEN.has(normalised) ? normalised : 'unknown');
    }
  }
  if (dropped.length > 0) {
    problem(
      warnings,
      `voice-transforms:${dropped.join(',')}`,
      'RAG_QUERY_VOICE_TRANSFORMS lists transforms voice cannot run; entries dropped',
      { dropped: dropped.join(',') },
      '[Query Layer]',
    );
  }
  return kept;
}

const EMBEDDING_PROFILE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/** Embedding-profile ids (D-24) whose multilingual embedding makes query translation unnecessary. */
function parseTranslateDisabledProfiles(raw: string | undefined, warnings: string[]): string[] {
  const out: string[] = [];
  let invalid = 0;
  for (const name of parseList(raw)) {
    if (EMBEDDING_PROFILE_ID_PATTERN.test(name)) {
      if (!out.includes(name)) out.push(name);
    } else {
      invalid += 1;
    }
  }
  if (invalid > 0) {
    problem(warnings, `translate-disabled-profiles:${raw}`, 'Malformed embedding-profile id in RAG_QUERY_TRANSLATE_DISABLED_PROFILES, entry ignored', { invalid }, '[Query Layer]');
  }
  return out;
}

/** The packages the LangChain adapter imports; the framework falls back to llamaindex when any cannot be resolved (D-44). */
const LANGCHAIN_PACKAGES = ['@langchain/core/retrievers', '@langchain/classic/retrievers/ensemble', '@langchain/openai'] as const;
/** Any of these set to true turns LangChain's env-driven LangSmith tracer on, whatever callbacks are passed (research P-10). */
const LANGCHAIN_TRACING_VARIABLE = /^(?:LANGSMITH_[A-Z0-9_]+|LANGCHAIN_TRACING[A-Z0-9_]*)$/u;

let langchainResolverOverride: (() => boolean) | null = null;
let langchainResolvable: boolean | null = null;

/** Resolved once per process from the app root; the module loader is fetched at run time so no bundler follows it. */
function defaultLangChainResolver(): boolean {
  try {
    const nodeModule = process.getBuiltinModule?.('node:module') as typeof import('node:module') | undefined;
    if (!nodeModule) return true;
    const resolve = nodeModule.createRequire(`${process.cwd()}/package.json`).resolve;
    for (const name of LANGCHAIN_PACKAGES) resolve(name);
    return true;
  } catch {
    return false;
  }
}

function langchainPackagesResolvable(): boolean {
  if (langchainResolverOverride) return langchainResolverOverride();
  langchainResolvable ??= defaultLangChainResolver();
  return langchainResolvable;
}

/** Names of the tracing variables set to true; values are never read beyond that test and never logged. */
function enabledTracingVariables(env: RagEnvInput): string[] {
  return Object.entries(env)
    .filter(([name, value]) => LANGCHAIN_TRACING_VARIABLE.test(name) && typeof value === 'string' && value.trim().toLowerCase() === 'true')
    .map(([name]) => name)
    .sort();
}

/**
 * D-44 / research P-10: the langchain framework runs only when its packages resolve and no LangSmith tracing variable is
 * on (the tracer would send queries and history to LangSmith); otherwise llamaindex, with one [Query Layer] warning.
 */
function checkLangChainFramework(env: RagEnvInput, warnings: string[]): QueryFramework {
  const tracing = enabledTracingVariables(env);
  if (tracing.length > 0) {
    problem(
      warnings,
      `query-framework-tracing:${tracing.join(',')}`,
      'RAG_QUERY_FRAMEWORK=langchain with LangSmith tracing on would send query text to LangSmith; using llamaindex',
      { variables: tracing.join(',') },
      '[Query Layer]',
    );
    return 'llamaindex';
  }
  if (!langchainPackagesResolvable()) {
    problem(
      warnings,
      'query-framework-unresolvable',
      'RAG_QUERY_FRAMEWORK=langchain but the @langchain packages cannot be resolved; using llamaindex',
      { packages: '@langchain/core,@langchain/classic,@langchain/openai' },
      '[Query Layer]',
    );
    return 'llamaindex';
  }
  return 'langchain';
}

const PROVIDER_SLUG_PATTERN = /^[a-z0-9][a-z0-9._/-]{0,63}$/;
const MAX_PROVIDER_ORDER = 8;

/** Plan 06-59: comma-separated OpenRouter provider slugs; empty or invalid gives [] (invalid with one warning). */
export function parseProviderOrder(raw: string | undefined, warnings: string[]): string[] {
  const value = (raw ?? '').trim();
  if (value === '') return [];
  const slugs = value.split(',').map((entry) => entry.trim().toLowerCase());
  const valid =
    slugs.length <= MAX_PROVIDER_ORDER && slugs.every((slug) => PROVIDER_SLUG_PATTERN.test(slug)) && new Set(slugs).size === slugs.length;
  if (!valid) {
    problem(warnings, 'query-llm-provider-order-invalid', 'Invalid RAG_QUERY_LLM_PROVIDER_ORDER, using the default provider routing', { length: value.length });
    return [];
  }
  return slugs;
}

function parseQueryLayer(env: RagEnvInput, pipeline: 'legacy' | 'v2', warnings: string[]): QueryLayerConfig {
  const requested = parsePrefixedBoolean('RAG_QUERY_LAYER', env.RAG_QUERY_LAYER, false, '[Query Layer]', warnings);
  if (requested && pipeline !== 'v2') {
    problem(warnings, 'query-layer-legacy', 'RAG_QUERY_LAYER needs RAG_PIPELINE=v2; the query layer stays off', { pipeline }, '[Query Layer]');
  }
  const frameworkRaw = (env.RAG_QUERY_FRAMEWORK ?? '').trim().toLowerCase();
  let framework: QueryFramework = 'llamaindex';
  if (frameworkRaw === 'langchain') framework = checkLangChainFramework(env, warnings);
  else if (frameworkRaw !== '' && frameworkRaw !== 'llamaindex') {
    problem(warnings, `query-framework:${frameworkRaw}`, 'Unsupported RAG_QUERY_FRAMEWORK value, using llamaindex', { value: frameworkRaw.slice(0, 32) }, '[Query Layer]');
  }
  const modelRaw = (env.RAG_QUERY_LLM_MODEL ?? '').trim();
  let model = DEFAULT_QUERY_LLM_MODEL;
  if (MODEL_ID_PATTERN.test(modelRaw)) model = modelRaw;
  else if (modelRaw !== '') {
    problem(warnings, 'query-llm-model-invalid', `Invalid RAG_QUERY_LLM_MODEL, using ${DEFAULT_QUERY_LLM_MODEL}`, { length: modelRaw.length }, '[Query Layer]');
  }
  const flag = (name: string, raw: string | undefined, defaultValue: boolean) => parsePrefixedBoolean(name, raw, defaultValue, '[Query Layer]', warnings);
  return {
    enabled: requested && pipeline === 'v2',
    framework,
    model,
    providerOrder: parseProviderOrder(env.RAG_QUERY_LLM_PROVIDER_ORDER, warnings),
    transforms: {
      condense: flag('RAG_QUERY_CONDENSE', env.RAG_QUERY_CONDENSE, true),
      expand: flag('RAG_QUERY_EXPAND', env.RAG_QUERY_EXPAND, true),
      decompose: flag('RAG_QUERY_DECOMPOSE', env.RAG_QUERY_DECOMPOSE, true),
      translate: flag('RAG_QUERY_TRANSLATE', env.RAG_QUERY_TRANSLATE, true),
      normalizeDates: flag('RAG_QUERY_DATE_NORMALIZE', env.RAG_QUERY_DATE_NORMALIZE, true),
      hyde: flag('RAG_QUERY_HYDE', env.RAG_QUERY_HYDE, false),
    },
    translateDisabledProfiles: parseTranslateDisabledProfiles(env.RAG_QUERY_TRANSLATE_DISABLED_PROFILES, warnings),
    voiceTransforms: parseVoiceTransforms(env.RAG_QUERY_VOICE_TRANSFORMS, warnings),
  };
}

function parseRoutingModel(name: string, raw: string | undefined, fallback: string, warnings: string[]): string {
  const value = (raw ?? '').trim();
  if (value === '') return fallback;
  if (MODEL_ID_PATTERN.test(value)) return value;
  problem(warnings, `${name}-invalid`, `Invalid ${name}, using ${fallback}`, { length: value.length }, '[Query Layer]');
  return fallback;
}

/** D-28: the true defaults are inert while the layer is off, like every other switch here; only whatsappHistory stands alone (D-24). */
function parseQueryAdditions(env: RagEnvInput, queryLayer: QueryLayerConfig, warnings: string[]): { queryAdditions: QueryAdditionsConfig; modelRouting: ModelRoutingConfig } {
  const flag = (name: string, raw: string | undefined, defaultValue: boolean) => parsePrefixedBoolean(name, raw, defaultValue, '[Query Layer]', warnings);
  const raw: QueryAdditionSwitches = {
    completeness: flag('RAG_QUERY_DECOMPOSE_COMPLETENESS', env.RAG_QUERY_DECOMPOSE_COMPLETENESS, true),
    subqFilters: flag('RAG_QUERY_SUBQ_FILTERS', env.RAG_QUERY_SUBQ_FILTERS, false),
    decomposedAnswer: flag('RAG_DECOMPOSED_ANSWER', env.RAG_DECOMPOSED_ANSWER, true),
    translationGlossary: flag('RAG_TRANSLATION_GLOSSARY', env.RAG_TRANSLATION_GLOSSARY, false),
    langidSidecar: flag('RAG_LANGID_SIDECAR', env.RAG_LANGID_SIDECAR, false),
    speculativeRetrieval: flag('RAG_SPECULATIVE_RETRIEVAL', env.RAG_SPECULATIVE_RETRIEVAL, false),
    historyFallback: flag('RAG_QUERY_HISTORY_FALLBACK', env.RAG_QUERY_HISTORY_FALLBACK, true),
    scopeGate: flag('RAG_SCOPE_GATE', env.RAG_SCOPE_GATE, false),
  };
  const on = queryLayer.enabled;
  const effective = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, on && value])) as unknown as QueryAdditionSwitches;

  const routingRaw = (env.RAG_MODEL_ROUTING ?? '').trim().toLowerCase();
  let requestedMode: ModelRoutingMode = 'off';
  if (routingRaw === 'auto') requestedMode = 'auto';
  else if (routingRaw !== '' && routingRaw !== 'off') {
    problem(warnings, `model-routing:${routingRaw.slice(0, 32)}`, 'Unsupported RAG_MODEL_ROUTING value, expected off or auto, using off', { length: routingRaw.length }, '[Query Layer]');
  }
  return {
    queryAdditions: { raw, effective, whatsappHistory: flag('RAG_WHATSAPP_HISTORY', env.RAG_WHATSAPP_HISTORY, false) },
    modelRouting: {
      requestedMode,
      mode: on ? requestedMode : 'off',
      fastModel: parseRoutingModel('RAG_ROUTING_FAST_MODEL', env.RAG_ROUTING_FAST_MODEL, DEFAULT_ROUTING_FAST_MODEL, warnings),
      qualityModel: parseRoutingModel('RAG_ROUTING_QUALITY_MODEL', env.RAG_ROUTING_QUALITY_MODEL, DEFAULT_ROUTING_QUALITY_MODEL, warnings),
    },
  };
}

function parseCacheDistance(raw: string | undefined, warnings: string[]): number {
  const value = (raw ?? '').trim();
  if (value === '') return DEFAULT_SEMANTIC_CACHE_MAX_DISTANCE;
  const n = /^\d*\.?\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > MAX_SEMANTIC_CACHE_DISTANCE) {
    problem(
      warnings,
      `cache-distance:${value}`,
      `Invalid RAG_SEMANTIC_CACHE_MAX_DISTANCE, expected a number above 0 and at most ${MAX_SEMANTIC_CACHE_DISTANCE}, using ${DEFAULT_SEMANTIC_CACHE_MAX_DISTANCE}`,
      { value: value.slice(0, 32) },
      '[Semantic Cache]',
    );
    return DEFAULT_SEMANTIC_CACHE_MAX_DISTANCE;
  }
  return n;
}

function parseCacheTtl(name: string, raw: string | undefined, defaultValue: number, warnings: string[]): number {
  const value = (raw ?? '').trim();
  if (value === '') return defaultValue;
  const n = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > 604800) {
    problem(warnings, `${name}:${value}`, `Invalid ${name}, expected seconds from 1 to 604800, using ${defaultValue}`, { value: value.slice(0, 32) }, '[Semantic Cache]');
    return defaultValue;
  }
  return n;
}

function parseSemanticCache(env: RagEnvInput, pipeline: 'legacy' | 'v2', warnings: string[]): SemanticCacheConfig {
  const raw = (env.RAG_SEMANTIC_CACHE ?? '').trim().toLowerCase();
  let backend: SemanticCacheBackend = 'off';
  if (raw === 'pgvector' || raw === 'redisvl') backend = raw;
  else if (raw !== '' && raw !== 'off') {
    problem(warnings, `cache-backend:${raw}`, 'Unsupported RAG_SEMANTIC_CACHE value, using off', { value: raw.slice(0, 32) }, '[Semantic Cache]');
  }
  if (backend !== 'off' && pipeline !== 'v2') {
    problem(warnings, 'cache-legacy', 'RAG_SEMANTIC_CACHE needs RAG_PIPELINE=v2; the cache stays off', { pipeline, backend }, '[Semantic Cache]');
    backend = 'off';
  }
  return {
    backend,
    ttl: parseCacheTtl('RAG_SEMANTIC_CACHE_TTL', env.RAG_SEMANTIC_CACHE_TTL, 3600, warnings),
    refusalTtl: parseCacheTtl('RAG_SEMANTIC_CACHE_REFUSAL_TTL', env.RAG_SEMANTIC_CACHE_REFUSAL_TTL, 600, warnings),
    maxDistance: parseCacheDistance(env.RAG_SEMANTIC_CACHE_MAX_DISTANCE, warnings),
    embedStore: parsePrefixedBoolean('RAG_SEMANTIC_CACHE_EMBED_STORE', env.RAG_SEMANTIC_CACHE_EMBED_STORE, false, '[Semantic Cache]', warnings),
  };
}

/** Off layer: every query-layer stage is disabled. On: only the stages whose sub-switch is off. The cache stage follows its backend. */
/** Phase 6 D-06 revision 1: an unmet need resolves to false with one warning that names the need, never a query. */
function parseRefusalFloorTranslated(env: RagEnvInput, queryLayer: QueryLayerConfig, warnings: string[]): boolean {
  if (!parseNamedFlag('RAG_REFUSAL_FLOOR_TRANSLATED', env.RAG_REFUSAL_FLOOR_TRANSLATED, warnings)) return false;
  let need: 'query_layer' | 'translate' | null = null;
  if (!queryLayer.enabled) need = 'query_layer';
  else if (!queryLayer.transforms.translate && !queryLayer.voiceTransforms.includes('translate')) need = 'translate';
  if (need === null) return true;
  problem(
    warnings,
    `refusal-floor-translated:${need}`,
    'RAG_REFUSAL_FLOOR_TRANSLATED needs RAG_PIPELINE=v2, RAG_QUERY_LAYER=true and RAG_QUERY_TRANSLATE=true or translate in RAG_QUERY_VOICE_TRANSFORMS, using false',
    { need },
  );
  return false;
}

/** Phase 6 D-06 revision 2: an unmet need resolves to false with one warning that names the need, never a query. */
function parseRefusalFloorHistoryFallback(env: RagEnvInput, queryLayer: QueryLayerConfig, queryAdditions: QueryAdditionsConfig, warnings: string[]): boolean {
  if (!parseNamedFlag('RAG_REFUSAL_FLOOR_HISTORY_FALLBACK', env.RAG_REFUSAL_FLOOR_HISTORY_FALLBACK, warnings)) return false;
  let need: 'query_layer' | 'history_fallback' | null = null;
  if (!queryLayer.enabled) need = 'query_layer';
  else if (!queryAdditions.effective.historyFallback) need = 'history_fallback';
  if (need === null) return true;
  problem(
    warnings,
    `refusal-floor-history-fallback:${need}`,
    'RAG_REFUSAL_FLOOR_HISTORY_FALLBACK needs RAG_PIPELINE=v2, RAG_QUERY_LAYER=true and RAG_QUERY_HISTORY_FALLBACK=true, using false',
    { need },
  );
  return false;
}

/** D-34: an unmet need resolves to false with one warning that names the need only. */
function parseRefusalFloorCalibrated(
  env: RagEnvInput,
  pipeline: string,
  refusalFloor: RefusalFloorPolicy,
  warnings: string[],
): boolean {
  if (!parseNamedFlag('RAG_REFUSAL_FLOOR_CALIBRATED', env.RAG_REFUSAL_FLOOR_CALIBRATED, warnings)) return false;
  let need: 'pipeline' | 'similarity_floor' | null = null;
  if (pipeline !== 'v2') need = 'pipeline';
  else if (refusalFloor !== 'similarity') need = 'similarity_floor';
  if (need === null) return true;
  problem(
    warnings,
    `refusal-floor-calibrated:${need}`,
    'RAG_REFUSAL_FLOOR_CALIBRATED needs RAG_PIPELINE=v2 and RAG_REFUSAL_FLOOR=similarity, using false',
    { need },
  );
  return false;
}

function applyQueryLayerDisabledStages(queryLayer: QueryLayerConfig, cache: SemanticCacheConfig, disabled: Set<StageName>): void {
  if (cache.backend === 'off') disabled.add('semantic_cache');
  if (!queryLayer.enabled) {
    for (const stage of QUERY_LAYER_STAGES) if (stage !== 'semantic_cache') disabled.add(stage);
    return;
  }
  const t = queryLayer.transforms;
  if (!t.condense) disabled.add('condense');
  if (!t.normalizeDates) disabled.add('normalize_dates');
  if (!t.expand) disabled.add('expand');
  if (!t.hyde) disabled.add('hyde');
  if (!t.decompose) disabled.add('decompose');
}

function applyV2DisabledStages(v2: V2Config, disabled: Set<StageName>): void {
  if (v2.reranker === 'none') disabled.add('rerank');
  if (!v2.compression) disabled.add('compress');
  if (!v2.parentChild) disabled.add('expand_parents');
  if (!v2.lexicalTranslation) disabled.add('translate');
  if (!v2.tableLookup) disabled.add('table_lookup');
  if (v2.resultDiversity === 'off') disabled.add('diversify');
  if (!v2.identifierFilter) {
    disabled.add('identifier_resolve');
    disabled.add('identifier_guard');
  }
  if (!v2.terminology) disabled.add('terminology');
  if (v2.attributeFilter === 'off') disabled.add('attribute_resolve');
  if (!v2.referenceKeys) {
    disabled.add('reference_resolve');
    disabled.add('reference_lookup');
  }
  if (v2.referenceExpansion === 'off') disabled.add('reference_expand');
}

/** D-42: the version stored with lexical text and refusal cells; LEXICAL_VERSION (2) itself never changes. */
export function lexicalVersionFor(dictionary: boolean, stemIt: boolean, quantity = false): number {
  return LEXICAL_VERSION + (dictionary ? 1 : 0) + (stemIt ? 2 : 0) + (quantity ? 4 : 0);
}

export function effectiveLexicalVersion(config: Pick<RagConfig, 'v2'>): number {
  return config.v2.lexicalVersion;
}

interface TuningSwitches {
  lexicalDictionary: boolean;
  lexicalStemIt: boolean;
  versionScope: boolean;
  embedVersionScope: boolean;
  tableLookup: boolean;
  dupClusters: boolean;
  resultDiversity: ResultDiversityMode;
  identifierIndex: boolean;
  identifierFilter: boolean;
  lexicalQuantity: boolean;
  lexicalVersion: number;
}

/** D-04, D-40: invalid combinations resolve here, so every consumer reads one effective value. */
function parseTuningSwitches(env: RagEnvInput, lexicalSearch: boolean, warnings: string[]): TuningSwitches {
  const lexicalDictionary = parseBooleanSwitch(env.RAG_LEXICAL_DICTIONARY, false, 'lexical-dictionary', warnings);
  const lexicalStemIt = parseBooleanSwitch(env.RAG_LEXICAL_STEM_IT, false, 'lexical-stem-it', warnings);
  const versionRequested = parseBooleanSwitch(env.RAG_VERSION_SCOPE, false, 'version-scope', warnings);
  const embedRequested = parseBooleanSwitch(env.RAG_EMBED_VERSION_SCOPE, false, 'embed-version-scope', warnings);
  const tableLookup = parseBooleanSwitch(env.RAG_TABLE_LOOKUP, false, 'table-lookup', warnings);
  const dupClusters = parseBooleanSwitch(env.RAG_DUP_CLUSTERS, false, 'dup-clusters', warnings);
  const resultDiversity = parseNamedChoice('RAG_RESULT_DIVERSITY', env.RAG_RESULT_DIVERSITY, RESULT_DIVERSITY_MODES, 'off', warnings);
  const identifierIndex = parseBooleanSwitch(env.RAG_IDENTIFIER_INDEX, false, 'identifier-index', warnings);
  const filterRequested = parseBooleanSwitch(env.RAG_IDENTIFIER_FILTER, false, 'identifier-filter', warnings);
  const lexicalQuantity = parseNamedFlag('RAG_LEXICAL_QUANTITY', env.RAG_LEXICAL_QUANTITY, warnings);

  if (filterRequested && !identifierIndex) {
    problem(warnings, 'identifier-filter-needs-index', 'RAG_IDENTIFIER_FILTER needs RAG_IDENTIFIER_INDEX=true; retrieval runs unfiltered', {
      RAG_IDENTIFIER_INDEX: (env.RAG_IDENTIFIER_INDEX ?? '').trim() || 'false',
    });
  }
  if (versionRequested && !lexicalSearch) {
    problem(warnings, 'version-scope-needs-lexical', 'RAG_VERSION_SCOPE needs RAG_LEXICAL_SEARCH=true; retrieval scopes to current versions only', {
      RAG_LEXICAL_SEARCH: (env.RAG_LEXICAL_SEARCH ?? '').trim() || 'false',
    });
  }
  const versionScope = versionRequested && lexicalSearch;
  if (embedRequested && !versionScope) {
    problem(
      warnings,
      'embed-version-scope-needs-version-scope',
      'RAG_EMBED_VERSION_SCOPE needs an effective RAG_VERSION_SCOPE=true; embedded chat scopes to current versions only',
      { RAG_VERSION_SCOPE: (env.RAG_VERSION_SCOPE ?? '').trim() || 'false', RAG_LEXICAL_SEARCH: (env.RAG_LEXICAL_SEARCH ?? '').trim() || 'false' },
    );
  }
  if (resultDiversity === 'collapse' && !dupClusters) {
    problem(warnings, 'diversity-collapse-needs-clusters', 'RAG_RESULT_DIVERSITY=collapse has no clusters to act on while RAG_DUP_CLUSTERS is off', {
      RAG_DUP_CLUSTERS: (env.RAG_DUP_CLUSTERS ?? '').trim() || 'false',
    });
  }

  return {
    lexicalDictionary,
    lexicalStemIt,
    versionScope,
    embedVersionScope: embedRequested && versionScope,
    tableLookup,
    dupClusters,
    resultDiversity,
    identifierIndex,
    identifierFilter: filterRequested && identifierIndex,
    lexicalQuantity,
    lexicalVersion: lexicalVersionFor(lexicalDictionary, lexicalStemIt, lexicalQuantity),
  };
}

/** D-03: the filter needs stored attributes and the v2 graph; each unmet need logs once and the filter is off. */
function parseAttributeFilter(env: RagEnvInput, pipeline: 'legacy' | 'v2', docAttributes: boolean, warnings: string[]): AttributeFilterMode {
  const requested = parseNamedChoice('RAG_ATTRIBUTE_FILTER', env.RAG_ATTRIBUTE_FILTER, ATTRIBUTE_FILTER_MODES, 'off', warnings);
  if (requested === 'off') return 'off';
  let met = true;
  if (!docAttributes) {
    problem(warnings, 'attribute-filter-needs-attributes', 'RAG_ATTRIBUTE_FILTER needs RAG_DOC_ATTRIBUTES=true; the filter stays off', {
      RAG_ATTRIBUTE_FILTER: requested,
      RAG_DOC_ATTRIBUTES: (env.RAG_DOC_ATTRIBUTES ?? '').trim() || 'false',
    });
    met = false;
  }
  if (pipeline !== 'v2') {
    problem(warnings, 'attribute-filter-needs-v2', 'RAG_ATTRIBUTE_FILTER needs RAG_PIPELINE=v2; the filter stays off', {
      RAG_ATTRIBUTE_FILTER: requested,
      RAG_PIPELINE: pipeline,
    });
    met = false;
  }
  return met ? requested : 'off';
}


type Phase9Switches = Pick<V2Config, 'referenceKeys' | 'referenceExpansion' | 'asOfFilter' | 'asOfPropose' | 'versionScopeDense'>;

/** Phase 9 D-19, D-37: each unmet need logs one warning and turns that feature off; consumers read only the effective fields. */
function parsePhase9Switches(
  env: RagEnvInput,
  pipeline: 'legacy' | 'v2',
  tuning: Pick<V2Config, 'versionScope'>,
  queryLayer: QueryLayerConfig,
  warnings: string[],
): Phase9Switches {
  const raw = (value: string | undefined, fallback: string): string => (value ?? '').trim() || fallback;
  const keysRequested = parseBooleanSwitch(env.RAG_REFERENCE_KEYS, false, 'reference-keys', warnings);
  if (keysRequested && pipeline !== 'v2') {
    problem(warnings, 'reference-keys-needs-v2', 'RAG_REFERENCE_KEYS needs RAG_PIPELINE=v2; reference keys stay off', { RAG_PIPELINE: pipeline });
  }
  const referenceKeys = keysRequested && pipeline === 'v2';

  const expansionRequested = parseNamedChoice('RAG_REFERENCE_EXPANSION', env.RAG_REFERENCE_EXPANSION, ['off', 'on'] as const, 'off', warnings);
  if (expansionRequested === 'on' && !referenceKeys) {
    problem(warnings, 'reference-expansion-needs-keys', 'RAG_REFERENCE_EXPANSION needs an effective RAG_REFERENCE_KEYS=true; expansion stays off', {
      RAG_REFERENCE_EXPANSION: 'on',
      RAG_REFERENCE_KEYS: raw(env.RAG_REFERENCE_KEYS, 'false'),
    });
  }

  const asOfRequested = parseBooleanSwitch(env.RAG_AS_OF_FILTER, false, 'as-of-filter', warnings);
  if (asOfRequested && !tuning.versionScope) {
    problem(warnings, 'as-of-filter-needs-version-scope', 'RAG_AS_OF_FILTER needs an effective RAG_VERSION_SCOPE=true; the as-of filter stays off', {
      RAG_AS_OF_FILTER: 'true',
      RAG_VERSION_SCOPE: raw(env.RAG_VERSION_SCOPE, 'false'),
    });
  }
  const asOfFilter = asOfRequested && tuning.versionScope;

  const proposeRequested = parseBooleanSwitch(env.RAG_AS_OF_PROPOSE, false, 'as-of-propose', warnings);
  const layerReady = queryLayer.enabled && queryLayer.transforms.normalizeDates;
  if (proposeRequested && !asOfFilter) {
    problem(warnings, 'as-of-propose-needs-as-of-filter', 'RAG_AS_OF_PROPOSE needs an effective RAG_AS_OF_FILTER=true; the proposal stays off', {
      RAG_AS_OF_PROPOSE: 'true',
      RAG_AS_OF_FILTER: raw(env.RAG_AS_OF_FILTER, 'false'),
    });
  }
  if (proposeRequested && !layerReady) {
    problem(
      warnings,
      'as-of-propose-needs-query-layer',
      'RAG_AS_OF_PROPOSE needs RAG_QUERY_LAYER=true and RAG_QUERY_DATE_NORMALIZE=true; the proposal stays off',
      { RAG_AS_OF_PROPOSE: 'true', RAG_QUERY_LAYER: raw(env.RAG_QUERY_LAYER, 'false'), RAG_QUERY_DATE_NORMALIZE: raw(env.RAG_QUERY_DATE_NORMALIZE, 'true') },
    );
  }

  const denseRequested = parseNamedChoice('RAG_VERSION_SCOPE_DENSE', env.RAG_VERSION_SCOPE_DENSE, ['off', 'query_time'] as const, 'off', warnings);
  if (denseRequested === 'query_time' && !tuning.versionScope) {
    problem(
      warnings,
      'version-scope-dense-needs-version-scope',
      'RAG_VERSION_SCOPE_DENSE needs an effective RAG_VERSION_SCOPE=true; the query-time scoring stays off',
      { RAG_VERSION_SCOPE_DENSE: 'query_time', RAG_VERSION_SCOPE: raw(env.RAG_VERSION_SCOPE, 'false') },
    );
  }

  return {
    referenceKeys,
    referenceExpansion: referenceKeys ? expansionRequested : 'off',
    asOfFilter,
    asOfPropose: proposeRequested && asOfFilter && layerReady,
    versionScopeDense: tuning.versionScope ? denseRequested : 'off',
  };
}

function parseTerminologyDense(env: RagEnvInput, terminology: boolean, warnings: string[]): boolean {
  const dense = parseBooleanSwitch(env.RAG_TERMINOLOGY_DENSE, false, 'terminology-dense', warnings);
  if (dense && !terminology) {
    problem(warnings, 'terminology-dense:requires-terminology', 'RAG_TERMINOLOGY_DENSE needs RAG_TERMINOLOGY=true, using false', { RAG_TERMINOLOGY_DENSE: 'true' });
    return false;
  }
  return dense;
}

/** I-1: the term:0 list is lexical-only (D-16), so RAG_TERMINOLOGY=true without lexical search builds nothing; warn once per process. */
function warnTerminologyWithoutLexical(terminology: boolean, lexicalSearch: boolean, warnings: string[]): void {
  if (!terminology || lexicalSearch) return;
  problem(warnings, 'terminology:needs-lexical-search', 'RAG_TERMINOLOGY=true builds no term:0 lexical list while RAG_LEXICAL_SEARCH=false', {
    RAG_TERMINOLOGY: 'true',
    RAG_LEXICAL_SEARCH: 'false',
  });
}

function memoKey(env: RagEnvInput): string {
  return JSON.stringify([
    env.RAG_PIPELINE ?? '',
    pipelineSource(env),
    shippedDefaultPipeline(),
    env.RAG_DISABLED_STAGES ?? '',
    env.RAG_STAGE_TIMEOUTS ?? '',
    env.RAG_EXACT_ID_LOOKUP ?? '',
    env.RAG_SOURCE_RECHECK ?? '',
    env.RAG_LEXICAL_SEARCH ?? '',
    env.RAG_RERANKER ?? '',
    env.RAG_RERANK_TIER_CHAT ?? '',
    env.RAG_RERANK_TIER_VOICE ?? '',
    env.RAG_RERANK_VOYAGE_MODEL_BY_LANG ?? '',
    (env.COHERE_API_KEY ?? '').trim() !== '',
    env.COHERE_BASE_URL ?? '',
    env.RAG_REFUSAL_THRESHOLD ?? '',
    env.RAG_REFUSAL_FLOOR ?? '',
    env.RAG_REFUSAL_FLOOR_TRANSLATED ?? '',
    env.RAG_REFUSAL_FLOOR_HISTORY_FALLBACK ?? '',
    env.RAG_REFUSAL_FLOOR_CALIBRATED ?? '',
    env.RAG_CONTEXT_EDGE_ORDER ?? '',
    env.RAG_CONTEXT_COMPRESSION ?? '',
    env.RAG_CONTEXT_TOKEN_BUDGET ?? '',
    env.RAG_PARENT_CHILD ?? '',
    env.RAG_HNSW_ITERATIVE_SCAN ?? '',
    env.RAG_EXACT_SCAN_CUTOFF ?? '',
    env.RAG_LEXICAL_TRANSLATION ?? '',
    env.RAG_LEXICAL_DICTIONARY ?? '',
    env.RAG_LEXICAL_STEM_IT ?? '',
    env.RAG_LEXICAL_SCORING ?? '',
    env.RAG_DENSE_STORAGE ?? '',
    env.RAG_LEXICAL_BM25_K1 ?? '',
    env.RAG_LEXICAL_BM25_B ?? '',
    env.RAG_LEXICAL_DF_MODE ?? '',
    env.RAG_RERANK_LOCAL_STATS ?? '',
    env.RAG_RERANK_LOCAL_IDF ?? '',
    env.RAG_LEXICAL_DF_CUTOFF ?? '',
    env.RAG_LEXICAL_DF_CUTOFF_SHARE ?? '',
    env.RAG_LEXICAL_DF_CUTOFF_KEEP ?? '',
    env.RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS ?? '',
    env.RAG_VERSION_SCOPE ?? '',
    env.RAG_REFERENCE_KEYS ?? '',
    env.RAG_REFERENCE_EXPANSION ?? '',
    env.RAG_AS_OF_FILTER ?? '',
    env.RAG_AS_OF_PROPOSE ?? '',
    env.RAG_VERSION_SCOPE_DENSE ?? '',
    env.RAG_IMPORT_VALIDITY ?? '',
    env.RAG_EMBED_VERSION_SCOPE ?? '',
    env.RAG_TABLE_LOOKUP ?? '',
    env.RAG_DUP_CLUSTERS ?? '',
    env.RAG_RESULT_DIVERSITY ?? '',
    env.RAG_IDENTIFIER_INDEX ?? '',
    env.RAG_IDENTIFIER_FILTER ?? '',
    env.RAG_ATTRIBUTE_FILTER ?? '',
    env.RAG_LEXICAL_QUANTITY ?? '',
    env.RAG_DOC_ATTRIBUTES ?? '',
    env.RAG_TERMINOLOGY ?? '',
    env.RAG_TERMINOLOGY_DENSE ?? '',
    env.RAG_TERMINOLOGY_MINING ?? '',
    env.RAG_RETRIEVAL_PARAMS_OVERRIDE ?? '',
    (env.VOYAGE_API_KEY ?? '').trim() !== '',
    env.VOYAGE_BASE_URL ?? '',
    env.RAG_EFFECTIVE_DATES ?? '',
    env.RAG_SCOPE_TAGS ?? '',
    env.RAG_DOC_TRANSLATION ?? '',
    env.RAG_BGE_M3_SERVING ?? '',
    env.RAG_BGE_M3_VIA ?? '',
    env.RAG_DOC_ACCESS_GROUPS ?? '',
    (env.RAG_EMBED_ACCESS_GROUP ?? '').trim(),
    env.RAG_OUTPUT_LINK_ALLOWLIST ?? '',
    env.RAG_EMBEDDING_PROFILES ?? '',
    env.RAG_DOMAIN_EMBEDDINGS ?? '',
    env.RAG_DOMAIN_EMBEDDING_MAX_LEGS ?? '',
    env.RAG_DOMAIN_EMBEDDING_TIMEOUT_MS ?? '',
    env.RAG_QUERY_LAYER ?? '',
    env.RAG_QUERY_FRAMEWORK ?? '',
    enabledTracingVariables(env).join(','),
    env.RAG_QUERY_LLM_MODEL ?? '',
    env.RAG_QUERY_LLM_PROVIDER_ORDER ?? '',
    env.RAG_QUERY_CONDENSE ?? '',
    env.RAG_QUERY_EXPAND ?? '',
    env.RAG_QUERY_DECOMPOSE ?? '',
    env.RAG_QUERY_TRANSLATE ?? '',
    env.RAG_QUERY_DATE_NORMALIZE ?? '',
    env.RAG_QUERY_HYDE ?? '',
    env.RAG_QUERY_TRANSLATE_DISABLED_PROFILES ?? '',
    env.RAG_QUERY_VOICE_TRANSFORMS ?? '',
    env.RAG_QUERY_DECOMPOSE_COMPLETENESS ?? '',
    env.RAG_QUERY_SUBQ_FILTERS ?? '',
    env.RAG_DECOMPOSED_ANSWER ?? '',
    env.RAG_TRANSLATION_GLOSSARY ?? '',
    env.RAG_LANGID_SIDECAR ?? '',
    env.RAG_MODEL_ROUTING ?? '',
    env.RAG_ROUTING_FAST_MODEL ?? '',
    env.RAG_ROUTING_QUALITY_MODEL ?? '',
    env.RAG_SPECULATIVE_RETRIEVAL ?? '',
    env.RAG_QUERY_HISTORY_FALLBACK ?? '',
    env.RAG_WHATSAPP_HISTORY ?? '',
    env.RAG_SCOPE_GATE ?? '',
    env.RAG_SEMANTIC_CACHE ?? '',
    env.RAG_SEMANTIC_CACHE_TTL ?? '',
    env.RAG_SEMANTIC_CACHE_REFUSAL_TTL ?? '',
    env.RAG_SEMANTIC_CACHE_MAX_DISTANCE ?? '',
    env.RAG_SEMANTIC_CACHE_EMBED_STORE ?? '',
    env.RAG_RETRIEVAL_BACKEND ?? '',
    env.RAG_RETRIEVAL_BACKEND_VOICE ?? '',
    env.RAG_VECTOR_SYNC_MAX_LAG_SECONDS ?? '',
    env.RAG_ROLLOUTS ?? '',
    env.RAG_LANG_CONFIDENCE ?? '',
    env.RAG_RETRIEVAL_RUNTIME ?? '',
    sidecarUrlSet(env),
    sidecarSecretSet(env),
    retrieveTokenSecretUsable(env.RAG_RETRIEVE_TOKEN_SECRET),
  ]);
}

interface LanguageGate {
  blocked: LanguagesNotConfigured | null;
  /** An unset RAG_PIPELINE whose shipped default is v2 serves legacy while the languages are not chosen. */
  servedLegacy: boolean;
  monolingual: boolean;
}

const NO_LANGUAGE_GATE: LanguageGate = { blocked: null, servedLegacy: false, monolingual: false };

/** D-02: a legacy pipeline (set or defaulted) keeps today's path and never reads the language settings. */
function languageGate(env: RagEnvInput): LanguageGate {
  const raw = rawPipeline(env);
  const value = raw.trim();
  const shipped = shippedDefaultPipeline();
  if (value === 'legacy' || (value === '' && shipped === 'legacy')) return NO_LANGUAGE_GATE;
  const resolved = resolvePipelines({ RAG_PIPELINE: raw, RAG_INGEST_PIPELINE: 'legacy' }, { retrieval: shipped, ingest: 'legacy' }, getLanguageSettings);
  if (!resolved.languagesRead) return NO_LANGUAGE_GATE;
  return {
    blocked: resolved.retrieval.pipeline === LANGUAGES_NOT_CONFIGURED ? LANGUAGES_NOT_CONFIGURED : null,
    servedLegacy: resolved.retrieval.servedLegacyBecauseUnset,
    monolingual: resolved.monolingual,
  };
}

export function loadRagConfig(env: RagEnvInput): RagConfig {
  const gate = languageGate(env);
  const snapshot = gate === NO_LANGUAGE_GATE ? memoKey(env) : `${memoKey(env)}|${gate.blocked ?? ''}|${gate.servedLegacy}|${gate.monolingual}`;
  const cached = memo.get(snapshot);
  if (cached) return cached;

  const warnings: string[] = [];
  const pipeline = gate.servedLegacy ? 'legacy' : parsePipeline(rawPipeline(env), warnings);
  const disabledStages = parseDisabled(env.RAG_DISABLED_STAGES, warnings);
  const overrideByProfile = parseTimeouts(env.RAG_STAGE_TIMEOUTS, warnings);
  const queryLayer = parseQueryLayer(env, pipeline, warnings);
  const { queryAdditions, modelRouting } = parseQueryAdditions(env, queryLayer, warnings);
  const semanticCache = parseSemanticCache(env, pipeline, warnings);

  const timeouts = {} as Record<Profile, StageTimeouts>;
  for (const profile of PROFILES) {
    const layerTranslate = queryLayer.enabled ? QUERY_LAYER_TRANSLATE[profile] : undefined;
    timeouts[profile] = {
      ...PROFILE_STAGE_DEFAULTS[profile],
      ...(layerTranslate !== undefined ? { translate: layerTranslate } : {}),
      ...overrideByProfile[profile],
    };
  }

  const exactIdLookup = parseExactIdSwitch(env.RAG_EXACT_ID_LOOKUP, warnings);
  const terminology = parseBooleanSwitch(env.RAG_TERMINOLOGY, false, 'terminology', warnings);

  const lexicalSearch = parseBooleanSwitch(env.RAG_LEXICAL_SEARCH, false, 'lexical-search', warnings);
  warnTerminologyWithoutLexical(terminology, lexicalSearch, warnings);
  const docAttributes = parseNamedFlag('RAG_DOC_ATTRIBUTES', env.RAG_DOC_ATTRIBUTES, warnings);
  const refusalFloor = parseNamedChoice('RAG_REFUSAL_FLOOR', env.RAG_REFUSAL_FLOOR, REFUSAL_FLOOR_POLICIES, 'similarity', warnings);
  const v2Base: Omit<V2Config, keyof Phase9Switches> = {
    lexicalSearch,
    reranker: parseReranker(env.RAG_RERANKER, warnings),
    rerankTier: {
      chat: parseRerankTier(env.RAG_RERANK_TIER_CHAT, 'RAG_RERANK_TIER_CHAT', 'quality', warnings),
      voice: parseRerankTier(env.RAG_RERANK_TIER_VOICE, 'RAG_RERANK_TIER_VOICE', 'fast', warnings),
    },
    voyageModelByLang: parseVoyageModelByLang(env.RAG_RERANK_VOYAGE_MODEL_BY_LANG, warnings),
    refusalThreshold: parseBooleanSwitch(env.RAG_REFUSAL_THRESHOLD, false, 'refusal-threshold', warnings),
    refusalFloor,
    refusalFloorTranslated: parseRefusalFloorTranslated(env, queryLayer, warnings),
    refusalFloorHistoryFallback: parseRefusalFloorHistoryFallback(env, queryLayer, queryAdditions, warnings),
    refusalFloorCalibrated: parseRefusalFloorCalibrated(env, pipeline, refusalFloor, warnings),
    edgeOrder: parseBooleanSwitch(env.RAG_CONTEXT_EDGE_ORDER, false, 'edge-order', warnings),
    compression: parseBooleanSwitch(env.RAG_CONTEXT_COMPRESSION, false, 'compression', warnings),
    tokenBudget: parseNonNegativeInt(env.RAG_CONTEXT_TOKEN_BUDGET, 6000, 1_000_000, 'token-budget', warnings),
    parentChild: parseBooleanSwitch(env.RAG_PARENT_CHILD, false, 'parent-child', warnings),
    iterativeScan: parseIterativeScan(env.RAG_HNSW_ITERATIVE_SCAN, warnings),
    exactScanCutoff: parseNonNegativeInt(env.RAG_EXACT_SCAN_CUTOFF, 0, 100_000, 'exact-scan-cutoff', warnings),
    lexicalTranslation: gate.monolingual ? false : parseBooleanSwitch(env.RAG_LEXICAL_TRANSLATION, false, 'lexical-translation', warnings),
    lexicalScoring: parseLexicalScoring(env, pipeline, lexicalSearch, warnings),
    rerankLocalStats: parseRerankLocalStats(env, pipeline, warnings),
    rerankLocalIdf: parseRerankLocalIdf(env, pipeline, warnings),
    lexicalDfCutoff: parseLexicalDfCutoff(env, pipeline, lexicalSearch, warnings),
    terminology,
    terminologyDense: parseTerminologyDense(env, terminology, warnings),
    terminologyMining: parseBooleanSwitch(env.RAG_TERMINOLOGY_MINING, false, 'terminology-mining', warnings),
    paramsOverride: parseParamsOverride(env.RAG_RETRIEVAL_PARAMS_OVERRIDE, warnings),
    hasCohereKey: (env.COHERE_API_KEY ?? '').trim() !== '',
    hasVoyageKey: (env.VOYAGE_API_KEY ?? '').trim() !== '',
    domainEmbeddings: parseDomainEmbeddings(env, warnings),
    ...parseTuningSwitches(env, lexicalSearch, warnings),
    attributeFilter: parseAttributeFilter(env, pipeline, docAttributes, warnings),
  };
  const v2: V2Config = { ...v2Base, ...parsePhase9Switches(env, pipeline, v2Base, queryLayer, warnings) };

  v2.lexicalScoring.dfMode = parseLexicalDfMode(env, v2.lexicalScoring.mode, v2.dupClusters, warnings);

  const operatorDisabledStages: ReadonlySet<StageName> = new Set(disabledStages);
  applyV2DisabledStages(v2, disabledStages);
  applyQueryLayerDisabledStages(queryLayer, semanticCache, disabledStages);
  if (!queryAdditions.effective.scopeGate) disabledStages.add('scope_gate');

  const config: RagConfig = {
    pipeline,
    pipelineSource: pipelineSource(env),
    pipelineServedLegacy: gate.servedLegacy,
    pipelineBlocked: gate.blocked,
    monolingual: gate.monolingual,
    disabledStages,
    operatorDisabledStages,
    timeouts,
    exactIdLookup,
    sourceRecheck: parseNamedFlag('RAG_SOURCE_RECHECK', env.RAG_SOURCE_RECHECK, warnings),
    v2,
    effectiveDates: parseNamedFlag('RAG_EFFECTIVE_DATES', env.RAG_EFFECTIVE_DATES, warnings),
    scopeTags: parseNamedFlag('RAG_SCOPE_TAGS', env.RAG_SCOPE_TAGS, warnings),
    docAttributes,
    importValidity: parseNamedFlag('RAG_IMPORT_VALIDITY', env.RAG_IMPORT_VALIDITY, warnings),
    denseStorage: parseDenseStorage(env.RAG_DENSE_STORAGE, warnings),
    docTranslation: parseNamedChoice('RAG_DOC_TRANSLATION', env.RAG_DOC_TRANSLATION, ['off', 'on'], 'off', warnings),
    bgeM3Serving: parseNamedChoice('RAG_BGE_M3_SERVING', env.RAG_BGE_M3_SERVING, ['hosted', 'sidecar'], 'hosted', warnings),
    bgeM3Via: parseNamedChoice('RAG_BGE_M3_VIA', env.RAG_BGE_M3_VIA, ['deepinfra', 'openrouter'], 'deepinfra', warnings),
    outputLinkAllowlist: (env.RAG_OUTPUT_LINK_ALLOWLIST ?? '').trim(),
    queryLayer,
    queryAdditions,
    modelRouting,
    semanticCache,
    backend: parseBackend(env, warnings),
    retrievalRuntime: parseRetrievalRuntime(env, pipeline, warnings),
    rollouts: { enabled: parseNamedFlag('RAG_ROLLOUTS', env.RAG_ROLLOUTS, warnings) },
    lang: { confidence: parseNamedChoice('RAG_LANG_CONFIDENCE', env.RAG_LANG_CONFIDENCE, LANG_CONFIDENCE_MODES, 'mapped', warnings) },
    accessGroups: parseAccessGroups(env.RAG_DOC_ACCESS_GROUPS, warnings),
    embedAccessGroup: (env.RAG_EMBED_ACCESS_GROUP ?? '').trim(),
    warnings,
  };
  memo.set(snapshot, config);
  return config;
}

export const DEFAULT_FINAL_RESULT_COUNT = 25;
export const MAX_FINAL_RESULT_COUNT = 100;

export function validResultCount(value: unknown): number | null {
  const count = typeof value === 'string' && /^\s*\d+\s*$/.test(value) ? Number(value) : value;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) return null;
  return Math.min(count, MAX_FINAL_RESULT_COUNT);
}

/** A caller value wins, then RAG_FINAL_RESULT_COUNT, then 25; anything non-numeric or below 1 never reaches the search limit. */
export function resolveFinalResultCount(requested: unknown, envValue: string | undefined): number {
  const fromRequest = validResultCount(requested);
  if (fromRequest !== null) return fromRequest;
  const fromEnv = validResultCount(envValue);
  if (fromEnv === null && envValue !== undefined && envValue.trim() !== '') {
    problem([], 'result-count', 'Invalid RAG_FINAL_RESULT_COUNT, using the default', { default: DEFAULT_FINAL_RESULT_COUNT });
  }
  return fromEnv ?? DEFAULT_FINAL_RESULT_COUNT;
}

/**
 * Listing injection_check in RAG_DISABLED_STAGES while RAG_INJECTION_CHECK is on silently turns off a security
 * control, so it is allowed with one warning per process.
 */
export function warnInjectionCheckDisabled(config: RagConfig, injectionCheck: string): boolean {
  if (injectionCheck === 'off' || !config.disabledStages.has('injection_check')) return false;
  problem([], 'injection-check-disabled', 'injection_check is listed in RAG_DISABLED_STAGES while RAG_INJECTION_CHECK is on; the check is disabled', {
    mode: injectionCheck,
  });
  return true;
}

/** Phase 6 D-06 revision 1: the retrieval-config hash entry, present only while the translated floor is effective, so the off hash keeps its value. */
export function translatedFloorHashSwitch(config: Pick<RagConfig, 'v2'>): { translatedFloor?: true } {
  return config.v2.refusalFloorTranslated ? { translatedFloor: true } : {};
}

/** Phase 6 D-06 revision 2: the retrieval-config hash entry, present only while the history-fallback floor is effective, so the off hash keeps its value. */
export function historyFallbackFloorHashSwitch(config: Pick<RagConfig, 'v2'>): { historyFallbackFloor?: true } {
  return config.v2.refusalFloorHistoryFallback ? { historyFallbackFloor: true } : {};
}

/** D-18, D-19: the dense terminology variant never runs in voice and needs the stage switch. */
export function terminologyDenseFor(config: RagConfig, profile: Profile): boolean {
  return config.v2.terminology && config.v2.terminologyDense && profile !== 'voice';
}

/** Phase 6 D-06 revision 2: the history-fallback floor covers chat, embed and eval only; voice and media never. */
export function historyFallbackFloorFor(config: Pick<RagConfig, 'v2'>, profile: Profile): boolean {
  return config.v2.refusalFloorHistoryFallback && (profile === 'chat' || profile === 'embed' || profile === 'eval');
}

/** D-26: the scope gate never runs in voice until a voice latency measurement within budget is recorded. */
export function scopeGateEnabledFor(config: RagConfig, profile: Profile): boolean {
  return !config.disabledStages.has('scope_gate') && profile !== 'voice';
}

/** 08-23 (D-03): the python runtime serves chat and embedded chat only; voice, media and eval stay on ts. */
export function retrievalRuntimeFor(config: Pick<RagConfig, 'retrievalRuntime'>, profile: Profile): RetrievalRuntime {
  return config.retrievalRuntime.effective === 'python' && (profile === 'chat' || profile === 'embed') ? 'python' : 'ts';
}

export function resetRagConfigForTests(): void {
  loggedProblems.clear();
  memo.clear();
}

/** Test-only: replace the @langchain package check; null restores the shipped resolver. Clears the memo. */
export function setLangChainResolverForTests(resolver: (() => boolean) | null): void {
  langchainResolverOverride = resolver;
  langchainResolvable = null;
  memo.clear();
}