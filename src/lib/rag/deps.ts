import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';
import { getSupabaseAdmin } from '@/lib/supabase';
import { effectiveLexicalVersion, loadRagConfig, pipelineSourceOf, type ModelRoutingConfig, type RagEnvInput } from './config';
import type { RawPipelineEnv } from './lang/resolve';
import { getLanguageSettings } from './lang/settings';
import type { EmbeddingProfile } from './embeddings/active-profile';
import { EmbeddingProfileMismatch } from './embeddings/mrl';
import { embedBatch, embedText } from './embeddings/openai';
import { getEmbeddingProviderFor } from './embeddings/registry';
import { isMultiTenant } from '@/lib/deployment-mode';
import { readSecurityConfig, type SecurityConfig } from './security/config';
import { loadInjectionDetectorConfig, type Detector } from './security/detectors';
import type { PromptGuardClassifier, SemanticVerdictWriter } from './security/injection-check';
import { createLakeraDetector, lakeraSettingsFrom } from './security/lakera';
import { classifyWithPromptGuard } from './security/prompt-guard-client';
import {
  DEFAULT_SEMANTIC_DETECTOR_CONFIG,
  createSemanticDetector,
  semanticProviderVersionOf,
  semanticSettingsFrom,
  type SemanticProviderCall,
} from './security/semantic-detector';
import { createOpenRouterSemanticCall, semanticPinnedProvider, semanticProviderVersion } from './security/semantic-openrouter';
import { createVerdictStore, type VerdictStore } from './security/verdict-store';
import { createSemanticVerdictWriter, type VerdictWriterDeps } from './security/verdict-writer';
import { currentIngestConfig } from './ingest/current-config';
import { createQueryLlm, type QueryLlm } from './query/llm';
import type { RpcClient } from './backend/supabase-rpc';
import { createSemanticCacheBackend, getSemanticCache, type SemanticCacheIo } from './cache/index';
import type { SemanticCache } from './cache/types';
import type { RetrievalCoreDelegate } from './v2/python-core';
import type { QueryTransformerOverride } from './query/transformer';

export interface ProfileQueryEmbedding {
  vector: number[];
  /** The model the provider reports having used, compared with the profile's model on every request. */
  model: string;
}

/** Plan 09-34: document-side vectors and the model the provider reports (null for the legacy embedder, which reports none). */
export interface DocumentEmbedding {
  vectors: number[][];
  model: string | null;
}

/** Plan 09-34: the group size of one provider request, as the ingest embed stage groups a document's chunks. */
const DOCUMENT_EMBED_GROUP = 100;

export interface RagDeps {
  adminClient: () => SupabaseClient | null;
  embedder: (text: string, opts: { signal: AbortSignal }) => Promise<number[]>;
  /** Used for a non-legacy active profile only: the profile's provider embeds the query at the profile's dims. */
  profileEmbedder: (text: string, opts: { signal: AbortSignal; profile: EmbeddingProfile }) => Promise<ProfileQueryEmbedding>;
  /** Optional: embeds several queries in one provider call. Null means the provider offers none and the caller embeds them in parallel. */
  profileBatchEmbedder?: (
    texts: string[],
    opts: { signal: AbortSignal; profile: EmbeddingProfile },
  ) => Promise<ProfileQueryEmbedding[] | null>;
  /** Plan 09-34: the document side of the serving profile, used only by the version-scope dense scoring (never a query-side embedder). */
  documentEmbedder: (texts: string[], opts: { signal: AbortSignal; profile: EmbeddingProfile | null }) => Promise<DocumentEmbedding>;
  now: () => number;
  randomId: () => string;
  ragEnv: () => RagEnvInput;
  /** Phase 5.1 switches, read at call time. */
  securityConfig: () => SecurityConfig;
  /** The Lakera adapter; its own gate re-checks lakeraAllowed with the real deployment mode before every request. */
  lakeraDetector: () => Detector;
  /** The sidecar Prompt Guard client; answers not_configured without RAG_SIDECAR_URL and RAG_SIDECAR_SECRET. */
  promptGuardClassifier: PromptGuardClassifier;
  /**
   * D-24: the semantic detector's provider call: the OpenRouter adapter when the semantic settings name a provider and the OpenRouter
   * key is present, else null. Resolved when the dependencies are read; tests inject a fake.
   */
  semanticProviderCall: SemanticProviderCall | null;
  /** The semantic detector over semanticProviderCall; its gate re-checks semanticAllowed before every call. */
  semanticDetector: () => Detector;
  /** D-21: the semantic verdict store on the service-role client; answers unavailable without one. */
  verdictStore: () => VerdictStore;
  /** D-21: receives the chunk items no stored verdict covered (chat and embed); the default is the after-response writer (one batch in flight). */
  semanticVerdictWriter: SemanticVerdictWriter;
  /** The only way pipeline code reaches the query LLM (D-13); tests and eval inject the deterministic fake. */
  queryLlm: () => QueryLlm;
  fetch: typeof fetch;
  /** The two pipeline variables exactly as the process has them (undefined when unset), for the D-02 startup check. */
  rawPipelineEnv: () => RawPipelineEnv;
  /**
   * D-24: whether the deployment has chosen its supported languages, from the Phase 3.2 reader at call time. A test override of null
   * means no reader, and the resolver then applies no language fallback of its own.
   */
  languagesConfigured: () => boolean | null;
  /** The semantic answer cache for RAG_SEMANTIC_CACHE, wrapped fail-open; null when the cache is off (D-34, D-35). */
  semanticCache: () => SemanticCache | null;
  /** The same backend without the fail-open wrapper, for the admin clear action that must report failures (D-44). */
  semanticCacheAdmin: () => SemanticCache | null;
  /** Phase 8 D-31: eval harness only; absent in production. Serves the search, fuse and dedupe stages of eval requests. */
  retrievalCore?: RetrievalCoreDelegate;
  /**
   * Plan 08-26: eval harness only (--python-retrieval-fail); absent in production. A failed retrievalCore call falls back to the TS
   * search stages as the production hand-off does (python_runtime skipped) instead of failing the request.
   */
  retrievalCoreFallback?: boolean;
  /**
   * Phase 8 stage 3 (PYR-03): eval harness only; absent in production. Builds the query transformer of each eval request
   * (getQueryTransformer); chat, embed, voice and media requests never read it.
   */
  queryTransformerOverride?: QueryTransformerOverride;
}

function semanticCacheIo(deps: RagDeps): SemanticCacheIo {
  return {
    adminClient: () => deps.adminClient() as unknown as RpcClient | null,
    fetch: (input, init) => deps.fetch(input, init),
    sidecarUrl: process.env.RAG_SIDECAR_URL ?? env.RAG_SIDECAR_URL ?? '',
    sidecarSecret: process.env.RAG_SIDECAR_SECRET ?? env.RAG_SIDECAR_SECRET ?? '',
    access: {
      accessRpcArgs: async (scope) => {
        const access = await import('./tenant/access');
        return access.accessRpcArgs(access.scopeAccessFilter(scope));
      },
      visibleDocumentIds: async (scope, documentIds, signal) => {
        const result = await (await import('./access/visibility')).visibleDocumentIds(scope, documentIds, signal ? { signal } : undefined);
        return result.ok ? { ok: true, ids: result.ids } : { ok: false };
      },
    },
  };
}

/** LangSmith/LangChain tracing switches as LangChain itself reads them (process.env); names only matter to the config check. */
const LANGCHAIN_TRACING_NAME = /^(?:LANGSMITH_|LANGCHAIN_TRACING)/u;

// Runs on every ragEnv() read: names are filtered first so only matching values are read (Object.entries on process.env reads them all).
export function langchainTracingEnv(source: Readonly<Record<string, string | undefined>> = process.env): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const name of Object.keys(source)) {
    if (LANGCHAIN_TRACING_NAME.test(name)) out[name] = source[name];
  }
  return out;
}

function readRagEnvInput(): RagEnvInput {
  return {
    ...langchainTracingEnv(),
    RAG_PIPELINE: process.env.RAG_PIPELINE ?? env.RAG_PIPELINE,
    pipelineSourceHint: pipelineSourceOf(getRagDeps().rawPipelineEnv().RAG_PIPELINE),
    RAG_DISABLED_STAGES: process.env.RAG_DISABLED_STAGES ?? env.RAG_DISABLED_STAGES,
    RAG_STAGE_TIMEOUTS: process.env.RAG_STAGE_TIMEOUTS ?? env.RAG_STAGE_TIMEOUTS,
    RAG_EXACT_ID_LOOKUP: process.env.RAG_EXACT_ID_LOOKUP ?? env.RAG_EXACT_ID_LOOKUP,
    RAG_DOC_ACCESS_GROUPS: process.env.RAG_DOC_ACCESS_GROUPS ?? env.RAG_DOC_ACCESS_GROUPS,
    RAG_EMBED_ACCESS_GROUP: process.env.RAG_EMBED_ACCESS_GROUP ?? env.RAG_EMBED_ACCESS_GROUP,
    RAG_SOURCE_RECHECK: process.env.RAG_SOURCE_RECHECK ?? env.RAG_SOURCE_RECHECK,
    RAG_LEXICAL_SEARCH: process.env.RAG_LEXICAL_SEARCH ?? env.RAG_LEXICAL_SEARCH,
    RAG_RERANKER: process.env.RAG_RERANKER ?? env.RAG_RERANKER,
    RAG_RERANK_TIER_CHAT: process.env.RAG_RERANK_TIER_CHAT ?? env.RAG_RERANK_TIER_CHAT,
    RAG_RERANK_TIER_VOICE: process.env.RAG_RERANK_TIER_VOICE ?? env.RAG_RERANK_TIER_VOICE,
    RAG_RERANK_VOYAGE_MODEL_BY_LANG: process.env.RAG_RERANK_VOYAGE_MODEL_BY_LANG ?? env.RAG_RERANK_VOYAGE_MODEL_BY_LANG,
    COHERE_API_KEY: process.env.COHERE_API_KEY ?? env.COHERE_API_KEY,
    COHERE_BASE_URL: process.env.COHERE_BASE_URL ?? env.COHERE_BASE_URL,
    RAG_REFUSAL_THRESHOLD: process.env.RAG_REFUSAL_THRESHOLD ?? env.RAG_REFUSAL_THRESHOLD,
    RAG_REFUSAL_FLOOR: process.env.RAG_REFUSAL_FLOOR,
    RAG_REFUSAL_FLOOR_TRANSLATED: process.env.RAG_REFUSAL_FLOOR_TRANSLATED ?? env.RAG_REFUSAL_FLOOR_TRANSLATED,
    RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: process.env.RAG_REFUSAL_FLOOR_HISTORY_FALLBACK ?? env.RAG_REFUSAL_FLOOR_HISTORY_FALLBACK,
    RAG_REFUSAL_FLOOR_CALIBRATED: process.env.RAG_REFUSAL_FLOOR_CALIBRATED ?? env.RAG_REFUSAL_FLOOR_CALIBRATED,
    RAG_CONTEXT_EDGE_ORDER: process.env.RAG_CONTEXT_EDGE_ORDER ?? env.RAG_CONTEXT_EDGE_ORDER,
    RAG_CONTEXT_COMPRESSION: process.env.RAG_CONTEXT_COMPRESSION ?? env.RAG_CONTEXT_COMPRESSION,
    RAG_CONTEXT_TOKEN_BUDGET: process.env.RAG_CONTEXT_TOKEN_BUDGET ?? env.RAG_CONTEXT_TOKEN_BUDGET,
    RAG_PARENT_CHILD: process.env.RAG_PARENT_CHILD ?? env.RAG_PARENT_CHILD,
    RAG_HNSW_ITERATIVE_SCAN: process.env.RAG_HNSW_ITERATIVE_SCAN ?? env.RAG_HNSW_ITERATIVE_SCAN,
    RAG_EXACT_SCAN_CUTOFF: process.env.RAG_EXACT_SCAN_CUTOFF ?? env.RAG_EXACT_SCAN_CUTOFF,
    RAG_LEXICAL_TRANSLATION: process.env.RAG_LEXICAL_TRANSLATION ?? env.RAG_LEXICAL_TRANSLATION,
    RAG_LEXICAL_DICTIONARY: process.env.RAG_LEXICAL_DICTIONARY ?? env.RAG_LEXICAL_DICTIONARY,
    RAG_LEXICAL_STEM_IT: process.env.RAG_LEXICAL_STEM_IT ?? env.RAG_LEXICAL_STEM_IT,
    RAG_LEXICAL_SCORING: process.env.RAG_LEXICAL_SCORING ?? env.RAG_LEXICAL_SCORING,
    RAG_DENSE_STORAGE: process.env.RAG_DENSE_STORAGE ?? env.RAG_DENSE_STORAGE,
    RAG_LEXICAL_BM25_K1: process.env.RAG_LEXICAL_BM25_K1 ?? env.RAG_LEXICAL_BM25_K1,
    RAG_LEXICAL_BM25_B: process.env.RAG_LEXICAL_BM25_B ?? env.RAG_LEXICAL_BM25_B,
    RAG_LEXICAL_DF_MODE: process.env.RAG_LEXICAL_DF_MODE ?? env.RAG_LEXICAL_DF_MODE,
    RAG_RERANK_LOCAL_STATS: process.env.RAG_RERANK_LOCAL_STATS ?? env.RAG_RERANK_LOCAL_STATS,
    RAG_RERANK_LOCAL_IDF: process.env.RAG_RERANK_LOCAL_IDF ?? env.RAG_RERANK_LOCAL_IDF,
    RAG_LEXICAL_DF_CUTOFF: process.env.RAG_LEXICAL_DF_CUTOFF ?? env.RAG_LEXICAL_DF_CUTOFF,
    RAG_LEXICAL_DF_CUTOFF_SHARE: process.env.RAG_LEXICAL_DF_CUTOFF_SHARE ?? env.RAG_LEXICAL_DF_CUTOFF_SHARE,
    RAG_LEXICAL_DF_CUTOFF_KEEP: process.env.RAG_LEXICAL_DF_CUTOFF_KEEP ?? env.RAG_LEXICAL_DF_CUTOFF_KEEP,
    RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: process.env.RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS ?? env.RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS,
    RAG_TERMINOLOGY: process.env.RAG_TERMINOLOGY,
    RAG_TERMINOLOGY_DENSE: process.env.RAG_TERMINOLOGY_DENSE,
    RAG_TERMINOLOGY_MINING: process.env.RAG_TERMINOLOGY_MINING,
    RAG_VERSION_SCOPE: process.env.RAG_VERSION_SCOPE ?? env.RAG_VERSION_SCOPE,
    RAG_REFERENCE_KEYS: process.env.RAG_REFERENCE_KEYS ?? env.RAG_REFERENCE_KEYS,
    RAG_REFERENCE_EXPANSION: process.env.RAG_REFERENCE_EXPANSION ?? env.RAG_REFERENCE_EXPANSION,
    RAG_AS_OF_FILTER: process.env.RAG_AS_OF_FILTER ?? env.RAG_AS_OF_FILTER,
    RAG_AS_OF_PROPOSE: process.env.RAG_AS_OF_PROPOSE ?? env.RAG_AS_OF_PROPOSE,
    RAG_VERSION_SCOPE_DENSE: process.env.RAG_VERSION_SCOPE_DENSE ?? env.RAG_VERSION_SCOPE_DENSE,
    RAG_IMPORT_VALIDITY: process.env.RAG_IMPORT_VALIDITY ?? env.RAG_IMPORT_VALIDITY,
    RAG_EMBED_VERSION_SCOPE: process.env.RAG_EMBED_VERSION_SCOPE ?? env.RAG_EMBED_VERSION_SCOPE,
    RAG_TABLE_LOOKUP: process.env.RAG_TABLE_LOOKUP ?? env.RAG_TABLE_LOOKUP,
    RAG_DUP_CLUSTERS: process.env.RAG_DUP_CLUSTERS ?? env.RAG_DUP_CLUSTERS,
    RAG_RESULT_DIVERSITY: process.env.RAG_RESULT_DIVERSITY ?? env.RAG_RESULT_DIVERSITY,
    RAG_IDENTIFIER_INDEX: process.env.RAG_IDENTIFIER_INDEX ?? env.RAG_IDENTIFIER_INDEX,
    RAG_IDENTIFIER_FILTER: process.env.RAG_IDENTIFIER_FILTER ?? env.RAG_IDENTIFIER_FILTER,
    RAG_ATTRIBUTE_FILTER: process.env.RAG_ATTRIBUTE_FILTER ?? env.RAG_ATTRIBUTE_FILTER,
    RAG_LEXICAL_QUANTITY: process.env.RAG_LEXICAL_QUANTITY ?? env.RAG_LEXICAL_QUANTITY,
    RAG_DOC_ATTRIBUTES: process.env.RAG_DOC_ATTRIBUTES ?? env.RAG_DOC_ATTRIBUTES,
    RAG_RETRIEVAL_PARAMS_OVERRIDE: process.env.RAG_RETRIEVAL_PARAMS_OVERRIDE ?? env.RAG_RETRIEVAL_PARAMS_OVERRIDE,
    VOYAGE_API_KEY: process.env.VOYAGE_API_KEY ?? env.VOYAGE_API_KEY,
    VOYAGE_BASE_URL: process.env.VOYAGE_BASE_URL ?? env.VOYAGE_BASE_URL,
    RAG_EFFECTIVE_DATES: process.env.RAG_EFFECTIVE_DATES ?? env.RAG_EFFECTIVE_DATES,
    RAG_SCOPE_TAGS: process.env.RAG_SCOPE_TAGS ?? env.RAG_SCOPE_TAGS,
    RAG_DOC_TRANSLATION: process.env.RAG_DOC_TRANSLATION ?? env.RAG_DOC_TRANSLATION,
    RAG_BGE_M3_SERVING: process.env.RAG_BGE_M3_SERVING ?? env.RAG_BGE_M3_SERVING,
    RAG_BGE_M3_VIA: process.env.RAG_BGE_M3_VIA ?? env.RAG_BGE_M3_VIA,
    RAG_OUTPUT_LINK_ALLOWLIST: process.env.RAG_OUTPUT_LINK_ALLOWLIST ?? env.RAG_OUTPUT_LINK_ALLOWLIST,
    RAG_EMBEDDING_PROFILES: process.env.RAG_EMBEDDING_PROFILES ?? env.RAG_EMBEDDING_PROFILES,
    RAG_DOMAIN_EMBEDDINGS: process.env.RAG_DOMAIN_EMBEDDINGS ?? env.RAG_DOMAIN_EMBEDDINGS,
    RAG_DOMAIN_EMBEDDING_MAX_LEGS: process.env.RAG_DOMAIN_EMBEDDING_MAX_LEGS ?? env.RAG_DOMAIN_EMBEDDING_MAX_LEGS,
    RAG_DOMAIN_EMBEDDING_TIMEOUT_MS: process.env.RAG_DOMAIN_EMBEDDING_TIMEOUT_MS ?? env.RAG_DOMAIN_EMBEDDING_TIMEOUT_MS,
    RAG_ROLLOUTS: process.env.RAG_ROLLOUTS ?? env.RAG_ROLLOUTS,
    RAG_LANG_CONFIDENCE: process.env.RAG_LANG_CONFIDENCE ?? env.RAG_LANG_CONFIDENCE,
    RAG_RETRIEVAL_RUNTIME: process.env.RAG_RETRIEVAL_RUNTIME ?? env.RAG_RETRIEVAL_RUNTIME,
    RAG_RETRIEVE_TOKEN_SECRET: process.env.RAG_RETRIEVE_TOKEN_SECRET ?? env.RAG_RETRIEVE_TOKEN_SECRET,
    RAG_SIDECAR_URL: process.env.RAG_SIDECAR_URL ?? env.RAG_SIDECAR_URL,
    RAG_SIDECAR_SECRET: process.env.RAG_SIDECAR_SECRET ?? env.RAG_SIDECAR_SECRET,
    RAG_QUERY_LAYER: process.env.RAG_QUERY_LAYER ?? env.RAG_QUERY_LAYER,
    RAG_QUERY_FRAMEWORK: process.env.RAG_QUERY_FRAMEWORK ?? env.RAG_QUERY_FRAMEWORK,
    RAG_QUERY_LLM_MODEL: process.env.RAG_QUERY_LLM_MODEL ?? env.RAG_QUERY_LLM_MODEL,
    RAG_QUERY_LLM_PROVIDER_ORDER: process.env.RAG_QUERY_LLM_PROVIDER_ORDER ?? env.RAG_QUERY_LLM_PROVIDER_ORDER,
    RAG_QUERY_CONDENSE: process.env.RAG_QUERY_CONDENSE ?? env.RAG_QUERY_CONDENSE,
    RAG_QUERY_EXPAND: process.env.RAG_QUERY_EXPAND ?? env.RAG_QUERY_EXPAND,
    RAG_QUERY_DECOMPOSE: process.env.RAG_QUERY_DECOMPOSE ?? env.RAG_QUERY_DECOMPOSE,
    RAG_QUERY_DECOMPOSE_COMPLETENESS: process.env.RAG_QUERY_DECOMPOSE_COMPLETENESS ?? env.RAG_QUERY_DECOMPOSE_COMPLETENESS,
    RAG_QUERY_SUBQ_FILTERS: process.env.RAG_QUERY_SUBQ_FILTERS ?? env.RAG_QUERY_SUBQ_FILTERS,
    RAG_DECOMPOSED_ANSWER: process.env.RAG_DECOMPOSED_ANSWER ?? env.RAG_DECOMPOSED_ANSWER,
    RAG_TRANSLATION_GLOSSARY: process.env.RAG_TRANSLATION_GLOSSARY ?? env.RAG_TRANSLATION_GLOSSARY,
    RAG_SCOPE_GATE: process.env.RAG_SCOPE_GATE ?? env.RAG_SCOPE_GATE,
    RAG_WHATSAPP_HISTORY: process.env.RAG_WHATSAPP_HISTORY ?? env.RAG_WHATSAPP_HISTORY,
    RAG_QUERY_TRANSLATE: process.env.RAG_QUERY_TRANSLATE ?? env.RAG_QUERY_TRANSLATE,
    RAG_QUERY_DATE_NORMALIZE: process.env.RAG_QUERY_DATE_NORMALIZE ?? env.RAG_QUERY_DATE_NORMALIZE,
    RAG_QUERY_HYDE: process.env.RAG_QUERY_HYDE ?? env.RAG_QUERY_HYDE,
    RAG_QUERY_TRANSLATE_DISABLED_PROFILES: process.env.RAG_QUERY_TRANSLATE_DISABLED_PROFILES ?? env.RAG_QUERY_TRANSLATE_DISABLED_PROFILES,
    RAG_QUERY_VOICE_TRANSFORMS: process.env.RAG_QUERY_VOICE_TRANSFORMS ?? env.RAG_QUERY_VOICE_TRANSFORMS,
    RAG_QUERY_HISTORY_FALLBACK: process.env.RAG_QUERY_HISTORY_FALLBACK ?? env.RAG_QUERY_HISTORY_FALLBACK,
    RAG_SPECULATIVE_RETRIEVAL: process.env.RAG_SPECULATIVE_RETRIEVAL ?? env.RAG_SPECULATIVE_RETRIEVAL,
    RAG_SEMANTIC_CACHE: process.env.RAG_SEMANTIC_CACHE ?? env.RAG_SEMANTIC_CACHE,
    RAG_SEMANTIC_CACHE_TTL: process.env.RAG_SEMANTIC_CACHE_TTL ?? env.RAG_SEMANTIC_CACHE_TTL,
    RAG_SEMANTIC_CACHE_REFUSAL_TTL: process.env.RAG_SEMANTIC_CACHE_REFUSAL_TTL ?? env.RAG_SEMANTIC_CACHE_REFUSAL_TTL,
    RAG_SEMANTIC_CACHE_MAX_DISTANCE: process.env.RAG_SEMANTIC_CACHE_MAX_DISTANCE ?? env.RAG_SEMANTIC_CACHE_MAX_DISTANCE,
    RAG_SEMANTIC_CACHE_EMBED_STORE: process.env.RAG_SEMANTIC_CACHE_EMBED_STORE ?? env.RAG_SEMANTIC_CACHE_EMBED_STORE,
    RAG_RETRIEVAL_BACKEND: process.env.RAG_RETRIEVAL_BACKEND ?? env.RAG_RETRIEVAL_BACKEND,
    RAG_RETRIEVAL_BACKEND_VOICE: process.env.RAG_RETRIEVAL_BACKEND_VOICE ?? env.RAG_RETRIEVAL_BACKEND_VOICE,
    RAG_VECTOR_SYNC_MAX_LAG_SECONDS: process.env.RAG_VECTOR_SYNC_MAX_LAG_SECONDS ?? env.RAG_VECTOR_SYNC_MAX_LAG_SECONDS,
    RAG_LANGID_SIDECAR: process.env.RAG_LANGID_SIDECAR ?? env.RAG_LANGID_SIDECAR,
    RAG_MODEL_ROUTING: process.env.RAG_MODEL_ROUTING ?? env.RAG_MODEL_ROUTING,
    RAG_ROUTING_FAST_MODEL: process.env.RAG_ROUTING_FAST_MODEL ?? env.RAG_ROUTING_FAST_MODEL,
    RAG_ROUTING_QUALITY_MODEL: process.env.RAG_ROUTING_QUALITY_MODEL ?? env.RAG_ROUTING_QUALITY_MODEL,
  };
}

let defaultQueryLlm: QueryLlm | null = null;
let defaultQueryLlmOrder = '';

let defaultVerdictWriter: SemanticVerdictWriter | null = null;

let wiredSemanticCall: { version: string; call: SemanticProviderCall } | null = null;

/** Presence only: the key's value is never kept, logged or returned here. */
function openRouterKeyPresent(): boolean {
  const value = process.env.OPENROUTER_API_KEY ?? env.OPENROUTER_API_KEY;
  return typeof value === 'string' && value.trim() !== '';
}

/** OD-1 option A: the adapter over the pinned settings, built on first read and kept while provider, model and upstream stay the same. */
function defaultSemanticProviderCall(): SemanticProviderCall | null {
  const pinned = semanticPinnedProvider(loadInjectionDetectorConfig().semantic);
  if (!pinned || !openRouterKeyPresent()) return null;
  const version = semanticProviderVersion(pinned);
  if (wiredSemanticCall?.version !== version) wiredSemanticCall = { version, call: createOpenRouterSemanticCall(pinned) };
  return wiredSemanticCall.call;
}

/** Created on first use; its dependencies are read from the registry at call time, so test overrides still apply. */
function defaultSemanticVerdictWriter(): SemanticVerdictWriter {
  if (!defaultVerdictWriter) defaultVerdictWriter = createSemanticVerdictWriter(verdictWriterDeps());
  return defaultVerdictWriter;
}

/** Built on first use for the configured RAG_QUERY_LLM_MODEL; the provider module itself loads on the first call. */
function defaultQueryLlmClient(): QueryLlm {
  const { model, providerOrder } = loadRagConfig(getRagDeps().ragEnv()).queryLayer;
  const orderKey = providerOrder.join(',');
  if (!defaultQueryLlm || defaultQueryLlm.model !== model || defaultQueryLlmOrder !== orderKey) {
    defaultQueryLlm = createQueryLlm({ model, ...(providerOrder.length > 0 ? { providerOrder } : {}) });
    defaultQueryLlmOrder = orderKey;
  }
  return defaultQueryLlm;
}

const defaults: RagDeps = {
  adminClient: () => getSupabaseAdmin() as SupabaseClient | null,
  embedder: embedText,
  profileEmbedder: async (text, { signal, profile }) => {
    const output = await getEmbeddingProviderFor(profile.provider, profile.model).embedQuery(text, { dims: profile.dims, signal });
    const vector = output.vectors[0];
    if (!vector) throw new EmbeddingProfileMismatch('dims', 0, profile.dims);
    return { vector, model: output.model };
  },
  profileBatchEmbedder: async (texts, { signal, profile }) => {
    const provider = getEmbeddingProviderFor(profile.provider, profile.model);
    if (!provider.embedQueries) return null;
    const output = await provider.embedQueries(texts, { dims: profile.dims, signal });
    return output.vectors.map((vector) => ({ vector, model: output.model }));
  },
  // Only the provider the profile names: a sidecar-served profile fails with the provider's own error and never reaches another host.
  documentEmbedder: async (texts, { signal, profile }) => {
    if (profile === null || profile.storage === 'legacy_column') return { vectors: await embedBatch(texts, { signal }), model: null };
    const provider = getEmbeddingProviderFor(profile.provider, profile.model);
    const vectors: number[][] = [];
    let model: string | null = null;
    for (let start = 0; start < texts.length; start += DOCUMENT_EMBED_GROUP) {
      signal.throwIfAborted();
      const output = await provider.embedDocuments(texts.slice(start, start + DOCUMENT_EMBED_GROUP), { dims: profile.dims, signal });
      vectors.push(...output.vectors);
      model ??= output.model;
    }
    return { vectors, model };
  },
  now: () => Date.now(),
  randomId: () => randomUUID(),
  ragEnv: () => readRagEnvInput(),
  securityConfig: () => readSecurityConfig(),
  lakeraDetector: () =>
    createLakeraDetector({
      config: loadInjectionDetectorConfig().lakera,
      fetch: (input, init) => getRagDeps().fetch(input, init),
      gate: () => lakeraSettingsFrom(getRagDeps().securityConfig(), isMultiTenant()),
    }),
  promptGuardClassifier: (items, opts) => classifyWithPromptGuard(items, { ...opts, fetch: getRagDeps().fetch }),
  get semanticProviderCall() {
    return defaultSemanticProviderCall();
  },
  semanticDetector: () => {
    const call = getRagDeps().semanticProviderCall;
    return createSemanticDetector({
      settings: loadInjectionDetectorConfig().semantic ?? DEFAULT_SEMANTIC_DETECTOR_CONFIG,
      call,
      providerVersion: semanticProviderVersionOf(call),
      gate: () => semanticSettingsFrom(getRagDeps().securityConfig(), isMultiTenant(), call !== null),
    });
  },
  verdictStore: () => {
    let db: RpcClient | null = null;
    try {
      db = getRagDeps().adminClient() as unknown as RpcClient | null;
    } catch {
      db = null;
    }
    return createVerdictStore(db);
  },
  semanticVerdictWriter: (input) => defaultSemanticVerdictWriter()(input),
  queryLlm: defaultQueryLlmClient,
  fetch: globalThis.fetch.bind(globalThis),
  rawPipelineEnv: () => ({ RAG_PIPELINE: process.env.RAG_PIPELINE, RAG_INGEST_PIPELINE: process.env.RAG_INGEST_PIPELINE }),
  languagesConfigured: () => getLanguageSettings().configured,
  semanticCache: () => {
    const deps = getRagDeps();
    return getSemanticCache(loadRagConfig(deps.ragEnv()).semanticCache, semanticCacheIo(deps));
  },
  semanticCacheAdmin: () => {
    const deps = getRagDeps();
    return createSemanticCacheBackend(loadRagConfig(deps.ragEnv()).semanticCache, semanticCacheIo(deps))?.backend ?? null;
  },
};

let overrides: Partial<RagDeps> = {};

export function getRagDeps(): RagDeps {
  return { ...defaults, ...overrides };
}

export function setRagDepsForTests(partial: Partial<RagDeps>): void {
  overrides = { ...overrides, ...partial };
}

/** D-21: the verdict writers' dependencies, read from the registry at call time (as lakeraDetector receives closures). */
export function verdictWriterDeps(): VerdictWriterDeps {
  return {
    securityConfig: () => getRagDeps().securityConfig(),
    multiTenant: () => isMultiTenant(),
    providerCall: () => getRagDeps().semanticProviderCall,
    semanticDetector: () => getRagDeps().semanticDetector(),
    verdictStore: () => getRagDeps().verdictStore(),
    semanticCache: () => getRagDeps().semanticCache(),
    settings: () => loadInjectionDetectorConfig().semantic ?? DEFAULT_SEMANTIC_DETECTOR_CONFIG,
    adminClient: () => getRagDeps().adminClient(),
    ingestPipeline: () => currentIngestConfig().pipeline,
  };
}

export function resetRagDepsForTests(): void {
  overrides = {};
  defaultQueryLlm = null;
  defaultQueryLlmOrder = '';
  wiredSemanticCall = null;
}
/** Phase 5.2.1 D-83: RAG_CONTEXT_TOKEN_BUDGET as the pipeline reads it, the document target of the prompt budget. */
export function currentContextTokenBudget(): number {
  return loadRagConfig(getRagDeps().ragEnv()).v2.tokenBudget;
}

/** D-42: the effective lexical version of the configuration this process loads, the value the search stage uses. */
export function currentLexicalVersion(): number {
  return effectiveLexicalVersion(loadRagConfig(getRagDeps().ragEnv()));
}

/** 06.2 G3: effective RAG_MODEL_ROUTING with the two raw routing ids (empty when not set); read by the chat model list. */
export function currentModelRouting(): { mode: 'off' | 'auto'; fastModel: string; qualityModel: string } {
  const fastModel = (process.env.RAG_ROUTING_FAST_MODEL ?? env.RAG_ROUTING_FAST_MODEL ?? '').trim();
  const qualityModel = (process.env.RAG_ROUTING_QUALITY_MODEL ?? env.RAG_ROUTING_QUALITY_MODEL ?? '').trim();
  const { mode } = loadRagConfig({
    ...getRagDeps().ragEnv(),
    RAG_MODEL_ROUTING: process.env.RAG_MODEL_ROUTING ?? env.RAG_MODEL_ROUTING,
    RAG_ROUTING_FAST_MODEL: fastModel,
    RAG_ROUTING_QUALITY_MODEL: qualityModel,
  }).modelRouting;
  return { mode, fastModel, qualityModel };
}

/** 06.2-29: the effective routing block (RAG_MODEL_ROUTING with the D-35 default ids) as the routes resolve a selection with it. */
export function currentModelRoutingConfig(): ModelRoutingConfig {
  return loadRagConfig(getRagDeps().ragEnv()).modelRouting;
}

/** D-29: the effective attribute filter mode ('off' unless RAG_ATTRIBUTE_FILTER, RAG_DOC_ATTRIBUTES and the v2 pipeline allow it). */
export function currentAttributeFilterMode(): 'off' | 'hard' | 'soft' {
  return loadRagConfig(getRagDeps().ragEnv()).v2.attributeFilter;
}

/** D-35: true only while RAG_AS_OF_FILTER is effective (an effective RAG_VERSION_SCOPE under v2). */
export function currentAsOfFilter(): boolean {
  return loadRagConfig(getRagDeps().ragEnv()).v2.asOfFilter;
}
