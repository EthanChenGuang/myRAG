import type { RpcClient } from '../../backend/supabase-rpc';
import { resolveRetrievalBackend } from '../../backend/factory';
import { backendForRequest } from '../../backend/registry';
import type {
  BackendLegs,
  DenseStorageOutcome,
  LexicalDfOutcome,
  LexicalScoringOutcome,
  LexicalScoringRequest,
  RankedHit,
  RetrievalBackend,
  RetrievalFilters,
  VersionScope,
} from '../../backend/types';
import { denseStorageCounts, type DenseStorageEntry } from '../../backend/dense-storage';
import type { AssemblyDocumentRow, TableRowAttachment } from '../../context/assemble';
import { fetchAssemblyRows } from '../../context/fetch-rows';
import type { RagConfig, StageName } from '../../config';
import { getRagDeps, type RagDeps } from '../../deps';
import { dedupeAndCap, type DedupeCounts, type DedupeResult } from '../../fusion/dedupe';
import { anchorToStandalone } from '../../fusion/anchor';
import { rrf, type FusedHit, type RankedList } from '../../fusion/rrf';
import { getEmbeddingProfileById, LEGACY_PROFILE, type EmbeddingProfile } from '../../embeddings/active-profile';
import {
  createVersionDenseState,
  versionDenseCode,
  versionDenseCounts,
  versionDenseIncomplete,
  withVersionDense,
  type VersionDenseState,
} from '../version-dense';
import { versionDenseParams } from '../version-dense-params';
import {
  embedQueries,
  embedQueriesForEvalProfile,
  embedQuery,
  embedQueryForEvalProfile,
  type QueryEmbedding,
} from '../../embeddings/query-embedding';
import { requireValue, runStage, StageError, stageSpec, type StageSpec } from '../../pipeline';
import { exactIdStage } from '../../retrieval/exact-id';
import { digitLookalikeMatches, identifierSuggestions, resolveQueryIdentifiers, type QueryIdentifiers } from '../../retrieval/identifiers';
import { loadTenantIdentifierPatterns } from '../../identifiers/patterns';
import { tableLookupStage, type TableLookupRow } from '../../retrieval/table-lookup';
import type { LexicalOptions } from '../../lexical/options';
import { createCommonTermReader, selectCommonTermDrops, type CommonTermOutcome, type CommonTermParams, type CommonTermStatsClient } from '../../lexical/common-terms';
import type { LexicalStamp } from '../../lexical/resolve-options';
import { scopeAccessFilter, type ScopeAccessFilter } from '../../tenant/access';
import { scopeKey, type TenantScope } from '../../tenant/scope';
import { runSourceRecheckStage, type SourceRecheckMarker } from '../../retrieval/source-recheck';
import { runAsOfCheckStage } from '../../retrieval/as-of-check';
import { isExternalBackendId, sourceRecheckDecision } from '../../backend/source-recheck';
import { scheduleStaleRepair } from '../../backend/stale-repair';
import type { TraceCollector } from '../../trace/collector';
import type { Profile, QueryVariant, RetrievalBackendSelection, RunRetrievalInput, StageOverrides } from '../../types';
import { getV2StartupVerdict } from '../startup';
import { terminologyParams } from '../../terminology/expand';
import { reserveTerminologyHits } from '../../terminology/reserve';
import { evalTuningOverrides, requestChunkingOverride } from '../overrides';
import { effectiveTuningParams } from '../tuning-params';
import {
  applyVariantFilters,
  createRetrievalPort,
  listsFromLegs,
  variantSearchRequest,
  type RetrievalPortHandle,
  type VariantFilterRetry,
} from '../port';

export { applyVariantFilters, type VariantFilterRetry } from '../port';
import { bindingFailureDetail, hasBindingWork, runBindingLegs, type BindingEmbed, type BindingLegsOutput, type BindingLegsPlan } from './binding-legs';
import {
  hasTranslationWork,
  preferOriginalHits,
  runTranslationLegs,
  translationDetail,
  type TranslationLegsOutput,
  type TranslationLegsPlan,
} from '../translation-legs';
import type { RetrievalParams } from '@/lib/rag-eval/contracts.generated';
import type { SearchDelegate } from '../../query/port-types';
import { AS_OF_APPLIED, AS_OF_IGNORED, effectiveAsOf, effectiveVersionScope } from '../../query/filters';
import type { AttributeSearchInput } from './query';
import type { SpeculativeHandle, SpeculativeSearchOutcome } from '../../query/speculative';
import type { ReferenceResolveOutcome } from '../../references/resolve';
import { lookupReferences, type ReferenceLookupRow } from '../../references/lookup';
import { referenceKeysParams } from '../../references/params';

export interface SearchStagesInput {
  input: RunRetrievalInput;
  scope: TenantScope;
  config: RagConfig;
  profile: Profile;
  params: RetrievalParams;
  embedding: QueryEmbedding;
  signal: AbortSignal;
  collector: TraceCollector;
  stageOverrides?: StageOverrides;
  variants?: QueryVariant[];
  /** Index-aligned with variants; a missing entry falls back to the embedding of the original. */
  variantEmbeddings?: QueryEmbedding[];
  filters?: RetrievalFilters;
  /** Query layer on: record each hit's dense similarity under the standalone variant (condensed, else original). */
  trackStandalone?: boolean;
  /**
   * Phase 6 D-06 revision 1: the query layer ran and RAG_REFUSAL_FLOOR_TRANSLATED is effective; record each hit's best dense
   * similarity under a translated variant. Absent computes nothing.
   */
  trackTranslated?: boolean;
  /**
   * Phase 6 D-06 revision 2: the query layer ran and historyFallbackFloorFor(config, profile) is true; record each hit's best dense
   * similarity under the history_fallback variant. Absent computes nothing.
   */
  trackHistoryFallback?: boolean;
  /** Planned binding legs and their embeds, started before the global embed stage (D-18). */
  bindings?: { plan: BindingLegsPlan; embeds: readonly Promise<BindingEmbed>[] };
  /** A query framework fusing the variant lists through a scope-bound port (D-18); absent means native RRF. */
  searchDelegate?: SearchDelegate;
  /** Planned translation legs (XLG-04, D-30); absent or empty runs none. */
  translations?: TranslationLegsPlan;
  /** D-16: the terminology stage's expansion; non-empty tokens add one lexical-only term:0 list. */
  terminology?: { tokens: readonly string[]; expansionWeight: number; reserveSlots?: number } | null;
  /** D-18: factor on the dense leg weight for a variant of kind terminology; absent reads TerminologyParams.dense_weight. */
  terminologyDenseWeight?: number;
  /** LANG-07 (D-08, D-09): resolved once per request; present only while a lexical option switch is on. */
  lexical?: QueryLexicalOptions;
  /** D-29: the attribute stage's soft list and fallback filters; absent runs neither. */
  attributes?: AttributeSearchInput;
  /** D-05: the access filter runRetrieval computed once; absent reads it from the scope. Set on every backend request. */
  access?: ScopeAccessFilter;
  /** Phase 6.2 D-08, P-10: the query layer's max_searches; set only while the layer runs, and then searchesCounted is reported. */
  maxSearches?: number;
  /** Phase 6.2 D-21: the original's speculative search; adopted for the original variant only when the request is equal. */
  speculative?: SpeculativeHandle;
  /** LANG-11: the candidate chunking profiles of the tenant's rollout arm (server side only); eval overrides win. */
  rolloutChunkingOverride?: Record<string, string>;
  /** LANG-11: `rollout=<id>:<arm>` for the search span; absent while no rollout applies. */
  rolloutDetail?: string;
  /** CAP-08: what reference_resolve found (plan 09-13); absent while RAG_REFERENCE_KEYS is off or the stage did not finish. */
  references?: ReferenceResolveOutcome;
  /** D-37: the query layer's proposed as-of date (plan 09-24); absent when the layer made no proposal. */
  asOfProposal?: string;
}

/**
 * Phase 6.2 D-21, P-29: speculation applies only where the original's request can be rebuilt before the search stage: pgvector,
 * the current versions, no identifier filter and the default lexical scoring. Elsewhere no speculation starts.
 */
export function speculativeSearchApplies(config: RagConfig, input: RunRetrievalInput): boolean {
  const profile = input.profile;
  if (profile !== 'chat' && profile !== 'embed' && profile !== 'eval') return false;
  if (!config.queryAdditions.effective.speculativeRetrieval || config.v2.identifierFilter) return false;
  if (lexicalScoringArg(config).lexicalScoring) return false;
  if (config.v2.lexicalDfCutoff.effective) return false;
  if (effectiveVersionScope(config, profile, input.retrievalFilters?.versionScope, input.channel).scope !== 'current') return false;
  return resolveRetrievalBackend(profile, config, input.stageOverrides?.retrievalOverrides).choice === 'pgvector';
}

/** D-21: the original variant's search request exactly as runRound builds it for the first round, sent before the stage runs. */
export async function runSpeculativeSearch(args: {
  input: RunRetrievalInput;
  scope: TenantScope;
  config: RagConfig;
  params: RetrievalParams;
  access: ScopeAccessFilter;
  lexical?: QueryLexicalOptions;
  variant: QueryVariant;
  embedding: QueryEmbedding;
  filters: RetrievalFilters;
  signal: AbortSignal;
  rolloutChunkingOverride?: Record<string, string>;
}): Promise<SpeculativeSearchOutcome> {
  const { input, config } = args;
  const profile = input.profile;
  const resolved = resolveRetrievalBackend(profile, config, input.stageOverrides?.retrievalOverrides);
  const chunkingOverride = requestChunkingOverride(profile, input.stageOverrides?.retrievalOverrides, args.rolloutChunkingOverride);
  const request = variantSearchRequest({
    scope: args.scope,
    variant: args.variant,
    embedding: args.embedding,
    filters: args.filters,
    pool: args.params.candidate_pool_size,
    lexicalEnabled: config.v2.lexicalSearch && getV2StartupVerdict().icuAvailable,
    signal: args.signal,
    chunkingProfileOverride: chunkingOverride,
    ...(args.lexical?.options ? { lexicalOptions: args.lexical.options } : {}),
    access: args.access,
  });
  return { legs: await resolved.backend.search(request), request };
}

/** The request's query-side lexical options and what they were built from. */
export interface QueryLexicalOptions {
  options: LexicalOptions | undefined;
  stamp: LexicalStamp;
  /** True when the dictionary could not be loaded (resolver failure or lexical_dictionary_unavailable). */
  unavailable: boolean;
}

export const LEXICAL_DICT_UNAVAILABLE = 'dict=unavailable';
const STALE_COUNT_RPC = 'rag_lexical_stale_count';
const STALE_COUNT_TTL_MS = 60_000;
const STALE_COUNT_TIMEOUT_MS = 250;
const staleCounts = new Map<string, { value: number; at: number }>();

export function resetLexicalStaleCountForTests(): void {
  staleCounts.clear();
}

/** A scalar function answers a bare value (PostgREST, bigint as text) or one row keyed by the function name. */
function staleCountValue(data: unknown): number | null {
  const row = Array.isArray(data) ? data[0] : data;
  const raw = row !== null && typeof row === 'object' ? (row as Record<string, unknown>)[STALE_COUNT_RPC] : row;
  if (typeof raw !== 'number' && typeof raw !== 'string') return null;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : null;
}

/** D-09: chunks of the tenant not yet relexed with this dictionary version; null when the count failed or took too long. */
async function lexicalStaleCount(scope: TenantScope, version: string, signal: AbortSignal): Promise<number | null> {
  const tenantKey = scopeKey(scope);
  const key = `${tenantKey}|${version}`;
  const cached = staleCounts.get(key);
  if (cached && Date.now() - cached.at < STALE_COUNT_TTL_MS) return cached.value;
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal.reason);
  signal.addEventListener('abort', onAbort, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const client = requireAdminSearchClient(getRagDeps());
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve(null);
      }, STALE_COUNT_TIMEOUT_MS);
    });
    const call = Promise.resolve(client.rpc(STALE_COUNT_RPC, { p_tenant_key: tenantKey, p_dict_version: version }).abortSignal(controller.signal)).then(
      (response) => (response.error ? null : staleCountValue(response.data)),
      () => null,
    );
    const value = await Promise.race([call, timeout]);
    if (value !== null) staleCounts.set(key, { value, at: Date.now() });
    return value;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

/** D-09: `dict=<version> stale_chunks=<n|unknown>` or `dict=unavailable`; a version string and a count, never a term. */
function lexicalDictionaryDetail(lexical: QueryLexicalOptions, staleCount: number | null): string {
  const version = lexical.stamp.dictVersion;
  if (lexical.unavailable || version === null) return LEXICAL_DICT_UNAVAILABLE;
  return `dict=${version} stale_chunks=${staleCount ?? 'unknown'}`;
}

/** D-16: the expansion list id; no dense/lexical prefix, so nothing that inspects list ids by prefix counts it as a leg. */
export const TERMINOLOGY_LIST_ID = 'term:0';

/** D-29: the soft attribute list id; like term:0 it has no dense/lexical prefix. */
export const ATTRIBUTE_LIST_ID = 'attr:0';
/** D-29: fixed trace codes of the search stage detail for the attribute filter. */
export const ATTRIBUTE_FILTER_FALLBACK = 'attribute_filter_fallback';
export const ATTRIBUTE_SOFT_LEG_FAILED = 'attribute_soft_leg_failed';

function evalEmbeddingProfileId(input: RunRetrievalInput): string | undefined {
  return input.profile === 'eval' ? input.options?.embeddingProfile : undefined;
}

/**
 * Embeds texts for the request's dense legs: the eval embedding profile when set, else the candidate profile of the tenant's LANG-11
 * rollout arm (resolved server side by the pipeline), else the active one.
 */
export async function embedForRetrieval(
  input: RunRetrievalInput,
  texts: string[],
  signal: AbortSignal,
  rolloutProfile?: EmbeddingProfile,
): Promise<QueryEmbedding[]> {
  const profileId = evalEmbeddingProfileId(input);
  if (texts.length === 1) {
    const [text] = texts;
    if (profileId) return [await embedQueryForEvalProfile(text!, signal, await getEmbeddingProfileById(profileId))];
    if (rolloutProfile) return [await embedQueryForEvalProfile(text!, signal, rolloutProfile)];
    return [await embedQuery(text!, signal)];
  }
  if (profileId) return embedQueriesForEvalProfile(texts, signal, await getEmbeddingProfileById(profileId));
  if (rolloutProfile) return embedQueriesForEvalProfile(texts, signal, rolloutProfile);
  return embedQueries(texts, signal);
}

/**
 * The embed step's batch (research A-2): texts with a precomputed vector (the semantic_cache stage's standalone) are left out
 * of the batch and filled in place, so the standalone is never embedded twice.
 */
export async function embedVariantTexts(
  input: RunRetrievalInput,
  texts: string[],
  signal: AbortSignal,
  precomputed?: ReadonlyMap<string, QueryEmbedding>,
  rolloutProfile?: EmbeddingProfile,
): Promise<QueryEmbedding[]> {
  if (!precomputed || precomputed.size === 0) return embedForRetrieval(input, texts, signal, rolloutProfile);
  const missing = [...new Set(texts.filter((text) => !precomputed.has(text)))];
  const fresh = missing.length > 0 ? await embedForRetrieval(input, missing, signal, rolloutProfile) : [];
  const byText = new Map<string, QueryEmbedding>(precomputed);
  missing.forEach((text, index) => byText.set(text, fresh[index]!));
  return texts.map((text) => byText.get(text)!);
}

export const SEARCH_DELEGATE_ERROR = 'search_delegate_error';

/** A search delegate threw or returned something other than a list of chunk ids. */
export class SearchDelegateError extends Error {
  readonly original: unknown;

  constructor(original: unknown) {
    super('[RAG Search] search delegate failed');
    this.name = 'SearchDelegateError';
    this.original = original;
  }
}

function delegateFailureDetail(error: unknown): string | undefined {
  return error instanceof SearchDelegateError ? SEARCH_DELEGATE_ERROR : undefined;
}

/** Keeps a binding leg's backend call inside the search stage budget so a slow leg can never time the stage out. */
const BINDING_STAGE_MARGIN_MS = 10;

export interface SearchStagesOutput {
  fusedHits: FusedHit[];
  dedupeCounts: DedupeCounts;
  /** D-12: the version scope this request read; the context stage and later legs read this one value. */
  versionScope: VersionScope;
  /** D-17: the matched table row per chunk of the table:0 list; absent when the list is empty. */
  tableRows?: ReadonlyMap<string, TableRowAttachment>;
  /** D-31: the identifier_resolve outcome; absent while RAG_IDENTIFIER_FILTER is off or the stage did not run. */
  identifiers?: SearchIdentifiers;
  /** Phase 6.2 P-10: variant searches plus filter retries; present only when maxSearches was given. */
  searchesCounted?: number;
  /** Phase 6.2 D-08: one entry per filtered sub-question variant; absent when no variant carried a filter. */
  filterRetries?: VariantFilterRetry[];
  /** Set only when the source_recheck stage completed (D-46). */
  sourceRecheck?: SourceRecheckMarker;
  /** Plan 09-34: set only when a query-time scoring of this request failed or missed its deadline. */
  versionDenseIncomplete?: true;
}


/** D-31, D-51: what the identifier_resolve stage found, for the rank (guard) and context (suggestion line) stages and the result. */
export interface SearchIdentifiers {
  /** Normalized forms the question names (at most 16). */
  asked: string[];
  found: string[];
  missing: string[];
  /** True when the legs were filtered to documents carrying a found identifier (D-59; the near-miss guard stays per chunk). */
  filtered: boolean;
  /** True when the filtered search found nothing and the unfiltered search ran instead. */
  fallback: boolean;
  /** True when the question names identifiers and none exists in the tenant. */
  notFound: boolean;
  /** At most 3 raw spellings from the caller's tenant; set only when notFound. */
  suggestions: string[];
  /** The tenant's compiled patterns, so the guard reads candidates as ingestion indexed them. */
  patterns: readonly RegExp[];
  /** The question's spellings (after NFKC) of the asked identifiers that resolved; in memory only, never traced (D-34). */
  foundSpellings: string[];
}

/** D-12, D-40: fixed trace codes of the search stage detail. */
export const VERSIONS_IGNORED = 'versions_ignored';
/** D-35, G9-B-4: the as-of codes of the search stage detail (defined once, in query/filters). */
export { AS_OF_APPLIED, AS_OF_IGNORED };

/**
 * D-35: the version values one run of the legs reads. Built from the as-of date by runSearchStages; with no as-of date they equal the
 * request's effective version scope. Plan 09-24 reruns the legs once under the state of another date (or none).
 */
export interface LegVersionState {
  asOf: string | null;
  versions: { scope: VersionScope; ignored: boolean };
  historyScope: Exclude<VersionScope, 'current'> | undefined;
  versionScopeArg: { versionScope?: Exclude<VersionScope, 'current'> };
  anyHistoryScope: Exclude<VersionScope, 'current'> | undefined;
  scopeForVariant: (variant: QueryVariant) => { versionScope?: VersionScope };
}

/** D-27: list ids whose SQL applies no as-of date (the translation legs take only effectiveOn, which sees chunk dates alone). */
export function isAsOfUnfilteredList(listId: string): boolean {
  return listId.startsWith('dense_tr:') || listId.startsWith('lexical_tr:');
}

/** D-27: a fused hit that only unfiltered lists found; dropped when the as-of check does not complete. */
export function asOfUnfilteredHit(row: FusedHit): boolean {
  return Object.keys(row.ranks).every(isAsOfUnfilteredList);
}

/** D-37: under a proposed date list ref:0 holds units looked up for the request's own scope, so it applies no date either. */
function asOfUnfilteredOrReferenceHit(row: FusedHit): boolean {
  return Object.keys(row.ranks).every((listId) => isAsOfUnfilteredList(listId) || listId === REFERENCE_LIST_ID);
}

/** G9-B-5: hits of the lists whose SQL applies the as-of date (every list but the translation legs and ref:0). */
function datedHits(legs: { found: number; translationLists: readonly RankedList[]; referenceList: RankedList | null }): number {
  return legs.found - legs.translationLists.reduce((total, list) => total + list.hits.length, 0) - (legs.referenceList?.hits.length ?? 0);
}
export const SUPERSEDED_DENSE_UNAVAILABLE = 'superseded_dense_unavailable';
export const BACKEND_FIELD_UNSUPPORTED = 'backend_field_unsupported';
/** D-45: the table_lookup stage detail when a narrowing filter makes it stand down. */
export const TABLE_LOOKUP_NARROWED = 'narrowing_filters';
export const TABLE_LIST_ID = 'table:0';
/** CAP-08 (D-40, D-48): the reference list id, its row cap and the reference_lookup stage details. */
export const REFERENCE_LIST_ID = 'ref:0';
export const REFERENCE_LIST_MAX = 10;
export const REFERENCE_LEG_ALONE = 'reference_leg_alone';
export const REFERENCE_LEG_NARROWED = 'reference_leg_narrowed';
/** Phase 6 D-08: the hard cap of searches when a caller gives variant filters without the layer's max_searches. */
export const MAX_SEARCHES_FALLBACK = 8;
/** D-31: fixed codes of the identifier_resolve and search stage details. */
export const IDENTIFIER_FILTER_FALLBACK = 'identifier_filter_fallback';
export const IDENTIFIER_RESOLVE_FAILED = 'identifier_resolve_failed';
/** D-37, G9-B-5: the legs ran under the layer's proposed as-of date; the one rerun without it after an empty dated search. */
export const AS_OF_PROPOSED = 'as_of_proposed';
export const AS_OF_PROPOSAL_FALLBACK = 'as_of_proposal_fallback';

function buildFilters(input: RunRetrievalInput): RetrievalFilters {
  const { versionScope: _versionScope, ...extra } = input.retrievalFilters ?? {};
  return { currentOnly: true, ...extra };
}

/** D-25: the search span's backend fields; ids and counts only. */
export function backendAttributes(selection: RetrievalBackendSelection): Record<string, string | number> {
  return {
    backend: selection.backend,
    tenant_validation_dropped: selection.tenantValidationDropped,
    ...(selection.sourceRecheck ? { stale_index_drop: selection.sourceRecheck.dropped } : {}),
    ...(selection.fallbackReason ? { fallback_reason: selection.fallbackReason } : {}),
  };
}

export const LEXICAL_SCORING_BM25 = 'lexical_scoring_bm25';
export const LEXICAL_STATS_UNAVAILABLE = 'lexical_stats_unavailable';
export const LEXICAL_BM25_FAILED = 'lexical_bm25_failed';
export const LEXICAL_DF_CLUSTER = 'lexical_df_cluster';
export const LEXICAL_DF_CLUSTER_UNAVAILABLE = 'lexical_df_cluster_unavailable';

/** D-28: the request field every backend.search call of a request carries while bm25 is the effective mode; empty for ts_rank_cd. */
export function lexicalScoringArg(config: RagConfig): { lexicalScoring?: LexicalScoringRequest } {
  const scoring = config.v2.lexicalScoring;
  if (scoring.mode !== 'bm25') return {};
  // D-49: dfMode only for an effective cluster mode, so a raw request is today's request.
  return { lexicalScoring: { mode: 'bm25', k1: scoring.k1, b: scoring.b, ...(scoring.dfMode === 'cluster' ? { dfMode: 'cluster' as const } : {}) } };
}

/**
 * The backend as seen by every leg of one request under bm25: each search request gains lexicalScoring (k1 and b from server config
 * only) and the outcome each call reports is collected. searchTranslations and every other member are the backend's own (D-21).
 */
function withLexicalScoring(
  backend: RetrievalBackend,
  scoring: LexicalScoringRequest,
  outcomes: LexicalScoringOutcome[],
  dfOutcomes: LexicalDfOutcome[],
): RetrievalBackend {
  const wrapped = Object.create(backend) as RetrievalBackend;
  Object.defineProperty(wrapped, 'search', {
    value: async (req: Parameters<RetrievalBackend['search']>[0]) => {
      const legs = await backend.search({ ...req, lexicalScoring: scoring });
      if (legs.meta?.lexicalScoring) outcomes.push(legs.meta.lexicalScoring);
      if (legs.meta?.lexicalDfMode) dfOutcomes.push(legs.meta.lexicalDfMode);
      return legs;
    },
  });
  return wrapped;
}

/** D-40: one code per request, the worst outcome of its calls; none when no call had a lexical leg to serve. */
function lexicalScoringCode(outcomes: readonly LexicalScoringOutcome[]): string | undefined {
  if (outcomes.includes('bm25_failed')) return LEXICAL_BM25_FAILED;
  if (outcomes.includes('stats_unavailable')) return LEXICAL_STATS_UNAVAILABLE;
  if (outcomes.includes('bm25')) return LEXICAL_SCORING_BM25;
  return undefined;
}

/** D-49: one DF code per request, the worst of its calls; cluster_unavailable also when the raw call that followed failed (G5). */
function lexicalDfCode(outcomes: readonly LexicalDfOutcome[]): string | undefined {
  if (outcomes.includes('cluster_unavailable')) return LEXICAL_DF_CLUSTER_UNAVAILABLE;
  if (outcomes.includes('cluster')) return LEXICAL_DF_CLUSTER;
  return undefined;
}

/** Plan 08.1-34 (D-60, G34-2): one code per request while RAG_LEXICAL_DF_CUTOFF is effective. */
export const LEXICAL_COMMON_TERMS_DROPPED = 'lexical_common_terms_dropped';
export const LEXICAL_COMMON_TERMS_KEPT = 'lexical_common_terms_kept';
export const LEXICAL_COMMON_TERMS_UNAVAILABLE = 'lexical_common_terms_unavailable';
export const LEXICAL_COMMON_TERMS_SMALL_CORPUS = 'lexical_common_terms_small_corpus';

/** Plan 08.1-34: what the cutoff did over one request's lexical calls; counts only, never a token. */
export interface CommonTermTally {
  outcomes: CommonTermOutcome[];
  seen: number;
  dropped: number;
}

/**
 * Plan 08.1-34 (D-60): the backend as seen by every leg of one request while the cutoff is effective. A request that carries
 * commonTermKeep (a variant's request, never the terminology list) has its lexical tokens cut by the tenant's df shares; the field is
 * removed before the backend sees the request. searchTranslations and every other member are the backend's own.
 */
function withCommonTermCutoff(
  backend: RetrievalBackend,
  read: (lexemes: readonly string[], signal?: AbortSignal) => ReturnType<ReturnType<typeof createCommonTermReader>>,
  params: CommonTermParams,
  tally: CommonTermTally,
): RetrievalBackend {
  const wrapped = Object.create(backend) as RetrievalBackend;
  Object.defineProperty(wrapped, 'search', {
    value: async (req: Parameters<RetrievalBackend['search']>[0]) => {
      if (req.commonTermKeep === undefined) return backend.search(req);
      const { commonTermKeep, ...rest } = req;
      if (rest.lexicalTokens.length === 0 || rest.lexicalLimit <= 0) return backend.search(rest);
      const stats = await read(rest.lexicalTokens, rest.signal);
      const cut = selectCommonTermDrops(rest.lexicalTokens, stats, params, new Set(commonTermKeep));
      tally.outcomes.push(cut.outcome);
      tally.seen += rest.lexicalTokens.length;
      tally.dropped += cut.dropped;
      return backend.search(cut.dropped > 0 ? { ...rest, lexicalTokens: cut.tokens } : rest);
    },
  });
  return wrapped;
}

/** Plan 08.1-34: dropped when any lexical call dropped a token, else the worst of unavailable, small corpus and kept. */
function commonTermCode(tally: CommonTermTally): string | undefined {
  if (tally.outcomes.includes('dropped')) return LEXICAL_COMMON_TERMS_DROPPED;
  if (tally.outcomes.includes('unavailable')) return LEXICAL_COMMON_TERMS_UNAVAILABLE;
  if (tally.outcomes.includes('small_corpus')) return LEXICAL_COMMON_TERMS_SMALL_CORPUS;
  if (tally.outcomes.includes('kept')) return LEXICAL_COMMON_TERMS_KEPT;
  return undefined;
}

export const DENSE_STORAGE_HALFVEC = 'dense_storage_halfvec';
export const DENSE_STORAGE_UNAVAILABLE = 'dense_storage_unavailable';

/**
 * VEC-05: the backend as seen by every leg of one request while RAG_DENSE_STORAGE=halfvec; the requests are unchanged and the storage
 * outcome each call reports is collected (the lexical-scoring wrapper's pattern).
 */
function withDenseStorageOutcomes(backend: RetrievalBackend, entries: DenseStorageEntry[]): RetrievalBackend {
  const wrapped = Object.create(backend) as RetrievalBackend;
  Object.defineProperty(wrapped, 'search', {
    value: async (req: Parameters<RetrievalBackend['search']>[0]) => {
      const legs = await backend.search(req);
      const outcome = legs.meta?.denseStorage;
      if (outcome) entries.push(legs.meta?.denseStorageReason ? { outcome, reason: legs.meta.denseStorageReason } : { outcome });
      return legs;
    },
  });
  return wrapped;
}

/** D-19: one code per request, unavailable winning over halfvec; none when no call reported a storage outcome. Never degrades the stage. */
export function denseStorageCode(outcomes: readonly DenseStorageOutcome[]): string | undefined {
  if (outcomes.includes('unavailable')) return DENSE_STORAGE_UNAVAILABLE;
  if (outcomes.includes('halfvec')) return DENSE_STORAGE_HALFVEC;
  return undefined;
}

function joinDetail(parts: readonly (string | undefined)[]): string | undefined {
  const present = parts.filter((part): part is string => part !== undefined && part.length > 0);
  return present.length > 0 ? present.join(';') : undefined;
}

function nonEmpty(values: readonly unknown[] | undefined): boolean {
  return values !== undefined && values.length > 0;
}

/** Mirrors what the backend sends as filter arguments: an empty list is no filter. */
export function hasNarrowingFilters(filters: RetrievalFilters): boolean {
  const invoice = filters.invoice;
  return (
    filters.dateRange?.from !== undefined ||
    filters.dateRange?.to !== undefined ||
    nonEmpty(filters.sources) ||
    nonEmpty(filters.documentIds) ||
    nonEmpty(filters.docTypes) ||
    nonEmpty(filters.languages) ||
    nonEmpty(filters.scopes) ||
    filters.effectiveOn !== undefined ||
    (invoice !== undefined && Object.values(invoice).some((value) => value !== undefined))
  );
}

function requireAdminSearchClient(deps: RagDeps): RpcClient {
  const admin = deps.adminClient();
  if (!admin) throw new Error('[RAG Search] admin client unavailable');
  return admin as unknown as RpcClient;
}

function legHitsByChunkId(legsByVariant: BackendLegs[]): Map<string, RankedHit> {
  const map = new Map<string, RankedHit>();
  for (const legs of legsByVariant) {
    for (const hit of [...legs.dense, ...legs.lexical]) {
      if (!map.has(hit.chunkId)) map.set(hit.chunkId, hit);
    }
  }
  return map;
}

/** The fields a lookup leg's row shares with a search hit: exact-id and table rows alike. */
interface LookupRow {
  chunk_id: string;
  document_id: string;
  content: string;
  metadata: Record<string, unknown> | null;
}

function hitFromLookupRow(
  row: LookupRow,
  rank: number,
  doc: AssemblyDocumentRow | undefined,
  chunkMeta: Record<string, unknown> | null | undefined,
): RankedHit {
  const metadata = (chunkMeta ?? row.metadata ?? {}) as Record<string, unknown>;
  return {
    rank,
    chunkId: row.chunk_id,
    documentId: row.document_id,
    parentId: null,
    content: row.content,
    metadata,
    chunkIndex: null,
    sectionPath: [],
    chunkKind: typeof metadata.chunk_kind === 'string' ? metadata.chunk_kind : null,
    similarity: 1,
    lexicalScore: null,
    docType: null,
    language: null,
    document: {
      filename: doc?.filename ?? '',
      createdAt: doc?.created_at ?? null,
      metadata: (doc?.metadata ?? {}) as Record<string, unknown>,
      contentPreview: typeof doc?.content === 'string' ? doc.content.slice(0, 200) : '',
    },
  };
}

function sectionPathOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((part): part is string => typeof part === 'string') : [];
}

/**
 * Correction 1 (D-40): a ref:0 hit is built from the lookup row alone and carries no similarity and no lexical score, so the
 * similarity floor, the legacy-rule pool and the standalone floor never read it as evidence. Never hitFromLookupRow (similarity 1).
 */
export function hitFromReferenceRow(row: ReferenceLookupRow, rank: number): RankedHit {
  return {
    rank,
    chunkId: row.chunk_id,
    documentId: row.document_id,
    parentId: row.parent_id,
    content: row.content,
    metadata: row.metadata ?? {},
    chunkIndex: row.chunk_index,
    sectionPath: sectionPathOf(row.section_path),
    chunkKind: row.chunk_kind,
    similarity: null,
    lexicalScore: null,
    docType: row.doc_type,
    language: row.language,
    document: {
      filename: row.document_filename ?? '',
      createdAt: row.document_created_at,
      metadata: row.document_metadata ?? {},
      contentPreview: row.document_content_preview ?? '',
    },
    ...(typeof row.dup_cluster_id === 'string' && row.dup_cluster_id.length > 0 ? { dupClusterId: row.dup_cluster_id } : {}),
    ...(typeof row.is_current === 'boolean' ? { isCurrent: row.is_current } : {}),
    ...(typeof row.document_version === 'number' ? { documentVersion: row.document_version } : {}),
  };
}

/**
 * D-48 question 5: list ref:0 honours the effective-on date and document ids in SQL; any other narrowing filter (a date-range bound,
 * sources, document types, languages, scopes or an invoice field) makes it stand down rather than widen the request.
 */
export function referenceLegStandsDown(filters: RetrievalFilters): boolean {
  const invoice = filters.invoice;
  return (
    filters.dateRange?.from !== undefined ||
    filters.dateRange?.to !== undefined ||
    nonEmpty(filters.sources) ||
    nonEmpty(filters.docTypes) ||
    nonEmpty(filters.languages) ||
    nonEmpty(filters.scopes) ||
    (invoice !== undefined && Object.values(invoice).some((value) => value !== undefined))
  );
}

export interface ReferenceReserveOptions {
  /** N9-2 (ref_reserve_slots) in force; 0 reserves nothing. */
  reserveSlots: number;
  /** The same parent-child dedupe switch the dedupe stage used. */
  byParent: boolean;
  /** Places the terminology reserve already took; they stand last in the input and are kept. */
  alreadyReserved: number;
}

/**
 * D-48 question 1: up to reserveSlots of the best-ranked hits that only ref:0 returned and that fell outside the rerank input replace
 * its lowest entries ahead of the terminology reserve's tail; with that reserve never more than half the input. Reserved hits keep
 * their fused score and stand last in ref:0 order; the length is unchanged. Without a list the input is returned unchanged.
 */
export function reserveReferenceHits(
  result: DedupeResult,
  fused: readonly FusedHit[],
  refHits: readonly RankedHit[] | null | undefined,
  options: ReferenceReserveOptions,
): DedupeResult {
  if (!refHits) return result;
  const limit = Math.max(0, Math.min(options.reserveSlots, Math.floor(result.hits.length / 2) - options.alreadyReserved));
  const inputChunks = new Set(result.hits.map((row) => row.hit.chunkId));
  const inputParents = new Set<string>();
  if (options.byParent) {
    for (const row of result.hits) if (row.hit.parentId !== null) inputParents.add(row.hit.parentId);
  }
  const fusedById = new Map(fused.map((row) => [row.hit.chunkId, row]));
  const reserved: FusedHit[] = [];
  for (const refHit of [...refHits].sort((a, b) => a.rank - b.rank)) {
    if (reserved.length >= limit) break;
    if (inputChunks.has(refHit.chunkId)) continue;
    const parentId = refHit.parentId;
    if (options.byParent && parentId !== null && inputParents.has(parentId)) continue;
    const row = fusedById.get(refHit.chunkId);
    if (!row || Object.keys(row.ranks).some((listId) => listId !== REFERENCE_LIST_ID)) continue;
    reserved.push(row);
    inputChunks.add(refHit.chunkId);
    if (options.byParent && parentId !== null) inputParents.add(parentId);
  }
  const tailStart = result.hits.length - Math.min(options.alreadyReserved, result.hits.length);
  const head = result.hits.slice(0, tailStart);
  const tail = result.hits.slice(tailStart);
  return {
    hits: [...head.slice(0, head.length - reserved.length), ...tail, ...reserved],
    counts: { ...result.counts, ref_reserved: reserved.length },
  };
}

const MATCH_KIND_ORDER: Record<ReferenceLookupRow['match_kind'], number> = { exact: 0, ancestor: 1, descendant: 2 };

/** Plan decisions 2 and 3: reference, match kind, chunk index, chunk id; a chunk once (its first row); at most REFERENCE_LIST_MAX. */
function referenceListRows(rows: readonly ReferenceLookupRow[]): ReferenceLookupRow[] {
  const ordered = [...rows].sort(
    (a, b) =>
      a.ref_index - b.ref_index ||
      MATCH_KIND_ORDER[a.match_kind] - MATCH_KIND_ORDER[b.match_kind] ||
      (a.chunk_index ?? Number.MAX_SAFE_INTEGER) - (b.chunk_index ?? Number.MAX_SAFE_INTEGER) ||
      (a.chunk_id < b.chunk_id ? -1 : a.chunk_id > b.chunk_id ? 1 : 0),
  );
  const seen = new Set<string>();
  const kept: ReferenceLookupRow[] = [];
  for (const row of ordered) {
    if (seen.has(row.chunk_id)) continue;
    seen.add(row.chunk_id);
    kept.push(row);
    if (kept.length >= REFERENCE_LIST_MAX) break;
  }
  return kept;
}

/** D-48: list ref:0; a chunk another list found keeps that list's hit (rank replaced), every other row gets hitFromReferenceRow. */
function referenceRankedList(rows: readonly ReferenceLookupRow[], known: ReadonlyMap<string, RankedHit>, weight: number): RankedList | null {
  const listed = referenceListRows(rows);
  if (listed.length === 0) return null;
  const hits = listed.map((row, index) => {
    const existing = known.get(row.chunk_id);
    return existing ? { ...existing, rank: index + 1 } : hitFromReferenceRow(row, index + 1);
  });
  return { id: REFERENCE_LIST_ID, weight, hits };
}

async function lookupRankedList(
  id: string,
  weight: number,
  rows: LookupRow[],
  legsByVariant: BackendLegs[],
  signal: AbortSignal,
  access: ScopeAccessFilter,
): Promise<RankedList | null> {
  if (rows.length === 0) return null;
  const known = legHitsByChunkId(legsByVariant);
  const missing: LookupRow[] = [];
  const hits: RankedHit[] = [];
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]!;
    const rank = index + 1;
    const existing = known.get(row.chunk_id);
    if (existing) {
      hits.push({ ...existing, rank });
      continue;
    }
    missing.push(row);
    hits.push(hitFromLookupRow(row, rank, undefined, row.metadata));
  }
  if (missing.length > 0) {
    const adminClient = getRagDeps().adminClient();
    if (!adminClient) throw new Error('[RAG Search] admin client unavailable');
    const assembly = await fetchAssemblyRows(
      missing.map((row) => ({
        chunk_id: row.chunk_id,
        document_id: row.document_id,
        content: row.content,
        similarity: 1,
        metadata: row.metadata,
      })),
      { adminClient, signal, access },
    );
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index]!;
      if (known.has(row.chunk_id)) continue;
      const hitIndex = hits.findIndex((entry) => entry.chunkId === row.chunk_id);
      if (hitIndex < 0) continue;
      hits[hitIndex] = hitFromLookupRow(row, index + 1, assembly.documents.get(row.document_id), assembly.chunkMetadata.get(row.chunk_id));
    }
  }
  return { id, weight, hits };
}

/** One hit per matched row, its first qualifying chunk; a chunk two rows share is listed once, with the better row. */
function tableListRows(rows: TableLookupRow[]): { rows: TableLookupRow[]; attachments: Map<string, TableRowAttachment> } {
  const attachments = new Map<string, TableRowAttachment>();
  const kept: TableLookupRow[] = [];
  for (const row of rows) {
    if (attachments.has(row.chunk_id)) continue;
    attachments.set(row.chunk_id, { header: row.header, cells: row.cells });
    kept.push(row);
  }
  return { rows: kept, attachments };
}

/** D-06: the standalone variant is the condensed one when present, else the original; never hyde, expanded or translated. */
export function standaloneVariantIndex(variants: readonly QueryVariant[]): number {
  const condensed = variants.findIndex((variant) => variant.kind === 'condensed');
  return condensed >= 0 ? condensed : variants.findIndex((variant) => variant.kind === 'original');
}

/**
 * Query layer on: the standalone variant's own RRF order (its dense and lexical lists only), interleaved ahead of the fused
 * order, so variant lists never push the standalone query's best hits out of the top ranks. Null leaves the fused order.
 */
function standaloneAnchorOrder(variants: readonly QueryVariant[], legsByVariant: BackendLegs[], params: RetrievalParams): string[] | null {
  const index = standaloneVariantIndex(variants);
  if (index < 0 || variants.length < 2) return null;
  const legs = legsByVariant[index];
  if (!legs) return null;
  return rrf(listsFromLegs(index, legs.dense, legs.lexical, params), params.rrf_k).map((row) => row.hit.chunkId);
}

function withStandaloneSimilarity(
  fused: FusedHit[],
  variants: readonly QueryVariant[],
  legsByVariant: BackendLegs[],
  attributeDense: readonly RankedHit[] = [],
): FusedHit[] {
  const index = standaloneVariantIndex(variants);
  const similarity = new Map<string, number>();
  for (const hit of index >= 0 ? (legsByVariant[index]?.dense ?? []) : []) {
    if (!similarity.has(hit.chunkId)) similarity.set(hit.chunkId, hit.similarity ?? 0);
  }
  // D-29: the attr:0 search ran the standalone variant's vector, so its similarity is that variant's for chunks the main legs lack.
  for (const hit of attributeDense) {
    if (!similarity.has(hit.chunkId)) similarity.set(hit.chunkId, hit.similarity ?? 0);
  }
  return fused.map((row) => ({ ...row, standaloneSimilarity: similarity.get(row.hit.chunkId) ?? 0 }));
}

/**
 * Phase 6 D-06 revision 1: each fused hit's largest dense similarity among the variants of kind translated, from those variants'
 * own dense legs only; no other variant or list feeds it. Rows no translated dense leg found are returned unchanged.
 */
export function withTranslatedSimilarity(fused: FusedHit[], variants: readonly QueryVariant[], legsByVariant: BackendLegs[]): FusedHit[] {
  const best = new Map<string, number>();
  variants.forEach((variant, index) => {
    if (variant.kind !== 'translated') return;
    for (const hit of legsByVariant[index]?.dense ?? []) {
      const similarity = hit.similarity;
      if (typeof similarity !== 'number' || !Number.isFinite(similarity)) continue;
      const known = best.get(hit.chunkId);
      if (known === undefined || similarity > known) best.set(hit.chunkId, similarity);
    }
  });
  if (best.size === 0) return fused;
  return fused.map((row) => {
    const translatedSimilarity = best.get(row.hit.chunkId);
    return translatedSimilarity === undefined ? row : { ...row, translatedSimilarity };
  });
}

/**
 * Phase 6 D-06 revision 2: each fused hit's largest dense similarity under the variants of kind history_fallback, from those
 * variants' own dense legs only; no other variant or list feeds it. Without such a value the input array itself is returned.
 */
export function withHistoryFallbackSimilarity(
  fused: FusedHit[],
  variants: readonly QueryVariant[],
  legsByVariant: BackendLegs[],
): FusedHit[] {
  const best = new Map<string, number>();
  variants.forEach((variant, index) => {
    if (variant.kind !== 'history_fallback') return;
    for (const hit of legsByVariant[index]?.dense ?? []) {
      const similarity = hit.similarity;
      if (typeof similarity !== 'number' || !Number.isFinite(similarity)) continue;
      const known = best.get(hit.chunkId);
      if (known === undefined || similarity > known) best.set(hit.chunkId, similarity);
    }
  });
  if (best.size === 0) return fused;
  return fused.map((row) => {
    const historyFallbackSimilarity = best.get(row.hit.chunkId);
    return historyFallbackSimilarity === undefined ? row : { ...row, historyFallbackSimilarity };
  });
}

export interface DelegatedFusion {
  handle: RetrievalPortHandle;
  order: string[];
}

const DELEGATE_LIST_ID = 'delegate';

/**
 * The delegate's order over the variant legs, scored by native RRF over the same lists. Exact-id and binding legs are
 * not visible to the delegate; when present they are fused natively with the delegate order as one ranked list.
 */
export function delegatedFusion(delegated: DelegatedFusion, extraLists: RankedList[], k: number): FusedHit[] {
  const ordered = delegated.handle.fusedHits(delegated.order);
  if (extraLists.length === 0) return ordered;
  const byId = new Map(ordered.map((row) => [row.hit.chunkId, row]));
  const delegateList: RankedList = {
    id: DELEGATE_LIST_ID,
    weight: 1,
    hits: ordered.map((row, index) => ({ ...row.hit, rank: index + 1 })),
  };
  return rrf([delegateList, ...extraLists], k).map((row) => {
    const extraRanks = Object.fromEntries(Object.entries(row.ranks).filter(([listId]) => listId !== DELEGATE_LIST_ID));
    const known = byId.get(row.hit.chunkId);
    return known ? { hit: known.hit, score: row.score, ranks: { ...known.ranks, ...extraRanks } } : { ...row, ranks: extraRanks };
  });
}

function sliceCap(fused: FusedHit[], cap: number): DedupeResult {
  const hits = fused.slice(0, cap);
  return {
    hits,
    counts: {
      candidates_in: fused.length,
      deduped: 0,
      rerank_input: hits.length,
      capped_from: fused.length,
    },
  };
}

export async function runSearchStages(ctx: SearchStagesInput): Promise<SearchStagesOutput> {
  const { input, scope, config, profile, params, embedding, signal, collector, stageOverrides } = ctx;
  // P-35: a sub-question's version scope counts only where the request's own would (RAG_VERSION_SCOPE, never voice; embed needs its switch).
  const variants = (ctx.variants ?? [{ text: input.query, language: null, kind: 'original' as const }]).map((variant: QueryVariant): QueryVariant => {
    if (variant.versionScope === undefined || !effectiveVersionScope(config, profile, variant.versionScope, input.channel).ignored) return variant;
    const { versionScope: _ignored, ...rest } = variant;
    return rest;
  });
  const spec = (name: StageName, onFail: StageSpec['onFail']) => stageSpec(config, profile, name, onFail, stageOverrides);
  const pool = params.candidate_pool_size;
  const requestFilters = ctx.filters ?? buildFilters(input);
  // D-35: the as-of date honoured for this profile and channel (null otherwise); the ignored code only while RAG_AS_OF_FILTER is effective.
  const asOfDecision = effectiveAsOf(config, profile, input.retrievalFilters, input.channel);
  // D-37: the layer's proposal applies only when the caller asked no as-of date; its legs search effective on D, never today.
  const proposed = ctx.asOfProposal !== undefined && input.retrievalFilters?.asOf === undefined ? ctx.asOfProposal : null;
  const withProposedDate = (base: RetrievalFilters): RetrievalFilters =>
    proposed !== null && base.effectiveOn !== undefined ? { ...base, effectiveOn: proposed } : base;
  const proposedFilters = withProposedDate(requestFilters);
  const asOfIgnored = config.v2.asOfFilter && asOfDecision.code === AS_OF_IGNORED;
  const versionStateFor = (asOf: string | null): LegVersionState => {
    // D-58: the embed channel (set server-side by the embed route) also needs config.v2.embedVersionScope; the rule lives in effectiveVersionScope.
    const versions = effectiveVersionScope(config, profile, input.retrievalFilters?.versionScope, input.channel);
    const asOfScope = asOf !== null ? { from: asOf, to: asOf } : undefined;
    const historyScope = asOfScope ?? (versions.scope === 'current' ? undefined : versions.scope);
    const variantHistoryScope = variants
      .map((variant) => variant.versionScope)
      .find((scope): scope is Exclude<VersionScope, 'current'> => scope !== undefined && scope !== 'current');
    return {
      asOf,
      versions: asOfScope ? { scope: asOfScope, ignored: false } : versions,
      historyScope,
      versionScopeArg: historyScope ? { versionScope: historyScope } : {},
      // Any leg reading superseded versions: the request's own scope, else the first sub-question's (route, trace code, context labels).
      anyHistoryScope: historyScope ?? variantHistoryScope,
      // D-35: under an as-of date every variant, a sub-question with its own scope included, searches the as-of scope.
      scopeForVariant: (variant: QueryVariant): { versionScope?: VersionScope } => {
        const scope = asOfScope ?? variant.versionScope ?? historyScope;
        return scope !== undefined && scope !== 'current' ? { versionScope: scope } : {};
      },
    };
  };
  const versionState = versionStateFor(asOfDecision.asOf ?? proposed);
  const access = ctx.access ?? scopeAccessFilter(scope);
  // D-18, D-34: the terminology variant's dense list weighs dense_weight × the dense leg weight in force, read at run time.
  const terminologyDenseWeight = ctx.terminologyDenseWeight ?? terminologyParams().dense_weight;
  const denseFactor = (index: number): number => (variants[index]?.kind === 'terminology' ? terminologyDenseWeight : 1);
  const lexical = ctx.lexical;
  const lexicalOptionsArg = lexical?.options ? { lexicalOptions: lexical.options } : {};
  const dictionaryDetailOn = config.v2.lexicalDictionary && lexical !== undefined;
  const dictVersion = dictionaryDetailOn && !lexical.unavailable ? lexical.stamp.dictVersion : null;
  // Started before the legs so the count runs beside the search; bounded by STALE_COUNT_TIMEOUT_MS.
  const stalePending: Promise<number | null> = dictVersion ? lexicalStaleCount(scope, dictVersion, signal) : Promise.resolve(null);
  const lexicalDetail = async (): Promise<string | undefined> =>
    dictionaryDetailOn ? lexicalDictionaryDetail(lexical, await stalePending) : undefined;
  const identifiers = config.v2.identifierFilter ? await runIdentifierResolve(ctx) : null;
  const filterIdentifiers = identifiers && identifiers.found.length > 0 ? identifiers.found : undefined;
  const attributes = ctx.attributes ?? null;
  const softVariantIndex = standaloneVariantIndex(variants);
  const proposedFallbackFilters = attributes?.fallbackFilters ? withProposedDate(attributes.fallbackFilters) : null;
  const attributeActive = attributes !== null && (attributes.softIds.length > 0 || proposedFallbackFilters !== null);
  const scoring = lexicalScoringArg(config).lexicalScoring;
  const scoringOutcomes: LexicalScoringOutcome[] = [];
  const dfOutcomes: LexicalDfOutcome[] = [];
  const scoringCode = (): string | undefined => (scoring ? joinDetail([lexicalScoringCode(scoringOutcomes), lexicalDfCode(dfOutcomes)]) : undefined);
  const cutoff = config.v2.lexicalDfCutoff;
  const cutoffTally: CommonTermTally = { outcomes: [], seen: 0, dropped: 0 };
  const cutoffRead = cutoff.effective
    ? createCommonTermReader(getRagDeps().adminClient() as unknown as CommonTermStatsClient, scopeKey(scope))
    : null;
  const cutoffCode = (): string | undefined => (cutoffRead ? commonTermCode(cutoffTally) : undefined);
  // Counts only: the tokens seen and dropped, and the request's one outcome (the eval traces carry counts, not the stage detail).
  const cutoffCounts = (): Record<string, number> => {
    if (!cutoffRead) return {};
    const code = commonTermCode(cutoffTally);
    return {
      common_terms_tokens_seen: cutoffTally.seen,
      common_terms_tokens_dropped: cutoffTally.dropped,
      ...(code ? { [`common_terms_request_${code.slice('lexical_common_terms_'.length)}`]: 1 } : {}),
    };
  };
  const storageOn = config.denseStorage === 'halfvec';
  const storageEntries: DenseStorageEntry[] = [];
  const storageCode = (): string | undefined => (storageOn ? denseStorageCode(storageEntries.map((entry) => entry.outcome)) : undefined);
  // VEC-05: requested, served and per-reason counts on the stage, so the eval trace and the [RAG Trace] line show which storage served.
  const storageCounts = (): Record<string, number> => (storageOn ? denseStorageCounts(storageEntries) : {});
  // Plan 09-34: request-level state of the query-time dense scoring, created by the first leg run that needs it (never otherwise).
  let versionDense: VersionDenseState | null = null;
  type SoftOutcome = { legs: BackendLegs | null; failed: boolean };
  // D-11, D-24: one backend per request; every variant, binding, translation, term and soft call goes through it.
  const resolved = resolveRetrievalBackend(profile, config, stageOverrides?.retrievalOverrides);

  // CAP-08 (D-41): only chat, embed and eval read the resolve outcome; with the switch off it is never read.
  const references = config.v2.referenceKeys && (profile === 'chat' || profile === 'embed' || profile === 'eval') ? ctx.references : undefined;
  const referencesResolved = references !== undefined && references.rows.length > 0;

  // D-31: with found identifiers every leg is first filtered to documents carrying one (D-59); an empty filtered search reruns once without it.
  const runLegs = async (identifiersNorm: string[] | undefined, legCodes: readonly string[], state: LegVersionState) => {
    const { versions, historyScope, versionScopeArg, anyHistoryScope, scopeForVariant } = state;
    // D-37: a run under the proposed date reads its effective-on date; the rerun without it reads the request's own filters.
    const underProposal = proposed !== null && state.asOf === proposed;
    const filters = underProposal ? proposedFilters : requestFilters;
    const fallbackFilters = underProposal ? proposedFallbackFilters : (attributes?.fallbackFilters ?? null);
    const identifierArg = identifiersNorm ? { identifiersNorm } : {};
    // D-29: a resolved reference names referenceKeys, which only pgvector declares; every leg of the request is then served by pgvector.
    const route =
      anyHistoryScope || identifiersNorm || referencesResolved
        ? backendForRequest(
            {
              ...(anyHistoryScope ? { versionScope: anyHistoryScope } : {}),
              ...identifierArg,
              ...(referencesResolved ? { referenceKeys: true as const } : {}),
            },
            resolved.backend,
          )
        : { backend: resolved.backend };
    const searchSpec = spec('search', 'throw');
    const scoringBackend = scoring ? withLexicalScoring(route.backend, scoring, scoringOutcomes, dfOutcomes) : route.backend;
    const lexicalBackend = cutoffRead
      ? withCommonTermCutoff(scoringBackend, cutoffRead, { share: cutoff.share, keep: cutoff.keep, minChunks: cutoff.minChunks }, cutoffTally)
      : scoringBackend;
    const scoredBackend = storageOn ? withDenseStorageOutcomes(lexicalBackend, storageEntries) : lexicalBackend;
    // Plan 09-34: superseded rows the lexical leg found get a query-time cosine only while the switch is effective under a history scope.
    const denseState = config.v2.versionScopeDense === 'query_time' && anyHistoryScope ? (versionDense ??= createVersionDenseState()) : null;
    const backend = denseState
      ? withVersionDense(scoredBackend, {
          state: denseState,
          servingProfile: embedding.profile,
          servingProfileId: embedding.profile?.id ?? LEGACY_PROFILE.id,
          maxTexts: versionDenseParams().maxTextsPerRequest,
          deadlineMs: versionDenseParams().deadlineMs,
          stageBudgetMs: Math.max(1, searchSpec.timeoutMs - BINDING_STAGE_MARGIN_MS),
          client: () => requireAdminSearchClient(getRagDeps()),
        })
      : scoredBackend;
    const denseCode = (): string | undefined => (denseState ? versionDenseCode(denseState) : undefined);
    const selection = (): RetrievalBackendSelection =>
      route.backend === resolved.backend
        ? resolved.selection()
        : { backend: route.backend.id, fallbackReason: null, tenantValidationDropped: 0, degraded: false };
    const externalChoice = resolved.choice !== 'pgvector';
    const versionCodes = [
      versions.ignored ? VERSIONS_IGNORED : undefined,
      asOfIgnored ? AS_OF_IGNORED : undefined,
      state.asOf !== null ? AS_OF_APPLIED : undefined,
      underProposal ? AS_OF_PROPOSED : undefined,
      anyHistoryScope ? SUPERSEDED_DENSE_UNAVAILABLE : undefined,
      route.reason === 'backend_field_unsupported' ? BACKEND_FIELD_UNSUPPORTED : undefined,
      ...legCodes,
      ctx.rolloutDetail,
    ];
    const versionDegraded = route.reason === 'backend_field_unsupported';
    const lexicalEnabled = config.v2.lexicalSearch;
    const verdict = getV2StartupVerdict();
    const icuSkipLexical = lexicalEnabled && !verdict.icuAvailable;
    const chunkingOverride = requestChunkingOverride(profile, stageOverrides?.retrievalOverrides, ctx.rolloutChunkingOverride);
    const bindings = ctx.bindings && hasBindingWork(ctx.bindings.plan) ? ctx.bindings : null;
    const bindingTimeoutMs = Math.max(
      1,
      Math.min(config.v2.domainEmbeddings.timeoutMs, searchSpec.timeoutMs - BINDING_STAGE_MARGIN_MS),
    );

    const runDomainLegs = (stageSignal: AbortSignal, roundFilters: RetrievalFilters): Promise<BindingLegsOutput | null> =>
      bindings
        ? runBindingLegs({
            backend,
            scope,
            filters: roundFilters,
            params,
            plan: bindings.plan,
            embeds: bindings.embeds,
            globalEmbedding: embedding,
            signal: stageSignal,
            timeoutMs: bindingTimeoutMs,
            ...(chunkingOverride ? { chunkingProfileOverride: chunkingOverride } : {}),
            ...identifierArg,
            // D-35: the binding legs read the as-of scope only under an effective as-of date; a plain versions request calls them as before.
            ...(state.asOf !== null ? { versionScope: { from: state.asOf, to: state.asOf } } : {}),
            access,
          })
        : Promise.resolve(null);

    const translations = hasTranslationWork(ctx.translations) ? ctx.translations : null;
    const originalText = variants.find((variant) => variant.kind === 'original')?.text ?? input.query;
    const runTranslations = (stageSignal: AbortSignal, roundFilters: RetrievalFilters): Promise<TranslationLegsOutput | null> =>
      translations
        ? runTranslationLegs({
            backend,
            scope,
            plan: translations,
            queryText: originalText,
            queryEmbedding: embedding,
            embeddingProfileId: embedding.profile?.id ?? LEGACY_PROFILE.id,
            // D-35: the translation legs take no scope, only a date; under an as-of date they search effective on it.
            filters: state.asOf !== null ? { ...roundFilters, effectiveOn: state.asOf } : roundFilters,
            params,
            lexicalEnabled: lexicalEnabled && verdict.icuAvailable,
            signal: stageSignal,
            timeoutMs: Math.max(1, searchSpec.timeoutMs - BINDING_STAGE_MARGIN_MS),
            ...(chunkingOverride ? { chunkingProfileOverride: chunkingOverride } : {}),
          })
        : Promise.resolve(null);

    // D-16: one lexical-only call (no vector, dense limit 0) under the same scope, filters and chunking override as the other legs.
    const termTokens = ctx.terminology && lexicalEnabled && verdict.icuAvailable ? [...ctx.terminology.tokens] : [];
    const runTermLeg = (stageSignal: AbortSignal, roundFilters: RetrievalFilters): Promise<RankedHit[] | null> =>
      termTokens.length > 0
        ? backend
            .search({
              scope,
              embeddingProfileId: embedding.profile?.id ?? LEGACY_PROFILE.id,
              denseVector: null,
              lexicalTokens: termTokens,
              lexicalLanguages: null,
              filters: roundFilters,
              access,
              denseLimit: 0,
              lexicalLimit: pool,
              signal: stageSignal,
              ...(chunkingOverride ? { chunkingProfileOverride: chunkingOverride } : {}),
              ...versionScopeArg,
              ...identifierArg,
            })
            .then((legs) => legs.lexical)
        : Promise.resolve(null);

    // D-29: one extra search for the standalone variant restricted to the soft ids (within the round's document filter); its own
    // vector and tokens, no embed call. A failure degrades the stage and the other legs continue.
    const runSoftLeg = async (stageSignal: AbortSignal, roundFilters: RetrievalFilters): Promise<SoftOutcome | null> => {
      if (!attributes || attributes.softIds.length === 0 || softVariantIndex < 0) return null;
      const allowed = roundFilters.documentIds ? new Set(roundFilters.documentIds) : null;
      const softDocs = allowed ? attributes.softIds.filter((id) => allowed.has(id)) : [...attributes.softIds];
      if (softDocs.length === 0) return null;
      try {
        const softLegs = await backend.search(
          variantSearchRequest({
            scope,
            variant: variants[softVariantIndex]!,
            embedding: ctx.variantEmbeddings?.[softVariantIndex] ?? embedding,
            filters: { ...roundFilters, documentIds: softDocs },
            pool,
            lexicalEnabled: lexicalEnabled && verdict.icuAvailable,
            signal: stageSignal,
            chunkingProfileOverride: chunkingOverride,
            ...versionScopeArg,
            ...identifierArg,
            ...lexicalOptionsArg,
            ...(cutoffRead ? { commonTermGuard: true } : {}),
            access,
          }),
        );
        return { legs: softLegs, failed: false };
      } catch (error) {
        if (stageSignal.aborted) throw error;
        return { legs: null, failed: true };
      }
    };

    // D-08, P-10: retries left within max_searches after the variants; term:0 keeps its own accounting but its call takes a place.
    const retryBudget = (): number =>
      Math.max(0, (ctx.maxSearches ?? MAX_SEARCHES_FALLBACK) - variants.length - (termTokens.length > 0 ? 1 : 0));

    const runDelegatedSearch = async (stageSignal: AbortSignal, delegate: SearchDelegate, roundFilters: RetrievalFilters) => {
      const domainPending = runDomainLegs(stageSignal, roundFilters);
      const translationPending = runTranslations(stageSignal, roundFilters);
      const termPending = runTermLeg(stageSignal, roundFilters);
      const softPending = runSoftLeg(stageSignal, roundFilters);
      // Awaited below; a delegate failure first must not leave the term call's rejection unhandled.
      termPending.catch(() => undefined);
      softPending.catch(() => undefined);
      const handle = createRetrievalPort({
        scope,
        backend,
        variants,
        filters: roundFilters,
        params,
        signal: stageSignal,
        // The embed stage already embedded every variant in one batch; the port reuses those vectors.
        embed: async () => variants.map((_variant, index) => ctx.variantEmbeddings?.[index] ?? embedding),
        lexicalEnabled: lexicalEnabled && verdict.icuAvailable,
        ...(chunkingOverride ? { chunkingProfileOverride: chunkingOverride } : {}),
        ...versionScopeArg,
        ...identifierArg,
        terminologyDenseWeight,
        ...lexicalOptionsArg,
        ...(cutoffRead ? { commonTermGuard: true } : {}),
        access,
        filterRetryBudget: retryBudget(),
      });
      let order: unknown;
      try {
        const legWeights = params.leg_weights ?? { dense: 1, lexical: 1 };
        order = await delegate(handle.port, {
          signal: stageSignal,
          rrfK: params.rrf_k,
          legWeights: { dense: legWeights.dense, lexical: legWeights.lexical },
        });
      } catch (error) {
        throw new SearchDelegateError(error);
      }
      if (!Array.isArray(order) || order.some((id) => typeof id !== 'string')) {
        throw new SearchDelegateError(new TypeError('search delegate must return chunk ids'));
      }
      const legsByVariant = handle.collectedLegs();
      const domain = await domainPending;
      const translation = await translationPending;
      const term = await termPending;
      const soft = await softPending;
      return {
        legsByVariant,
        denseTotal: legsByVariant.reduce((total, legs) => total + legs.dense.length, 0),
        lexicalTotal: legsByVariant.reduce((total, legs) => total + legs.lexical.length, 0),
        domain,
        translation,
        term,
        soft,
        delegated: { handle, order: order as string[] } as DelegatedFusion | null,
        lexicalDetail: await lexicalDetail(),
        filterRetries: handle.filterRetries(),
      };
    };

    const runRound = async (stageSignal: AbortSignal, roundFilters: RetrievalFilters) => {
      if (ctx.searchDelegate) return runDelegatedSearch(stageSignal, ctx.searchDelegate, roundFilters);
      let denseTotal = 0;
      let lexicalTotal = 0;
      const domainPending = runDomainLegs(stageSignal, roundFilters);
      const translationPending = runTranslations(stageSignal, roundFilters);
      const softPending = runSoftLeg(stageSignal, roundFilters);
      softPending.catch(() => undefined);
      // D-21, P-29: only the first round's unfiltered original may take the speculative legs, and only on an equal request.
      const speculativeIndex =
        ctx.speculative && roundFilters === filters && !identifiersNorm && !anyHistoryScope && !scoring && !cutoffRead && route.backend === resolved.backend && !externalChoice
          ? variants.findIndex((variant) => variant.kind === 'original')
          : -1;
      const searchVariant = (variant: QueryVariant, index: number, variantFilters: RetrievalFilters, own = true) => {
        const request = variantSearchRequest({
          scope,
          variant,
          embedding: ctx.variantEmbeddings?.[index] ?? embedding,
          filters: variantFilters,
          pool,
          lexicalEnabled: lexicalEnabled && verdict.icuAvailable,
          signal: stageSignal,
          chunkingProfileOverride: chunkingOverride,
          // P-35: the variant's own version scope; a retry searches the shared filters and the shared scope, never wider.
          ...(own ? scopeForVariant(variant) : versionScopeArg),
          ...identifierArg,
          ...lexicalOptionsArg,
          ...(cutoffRead ? { commonTermGuard: true } : {}),
          access,
        });
        if (ctx.speculative && own && index === speculativeIndex && variantFilters === roundFilters) {
          return ctx.speculative.take(request).then((legs) => legs ?? backend.search(request));
        }
        return backend.search(request);
      };
      // D-08: a filtered sub-question searches its narrowed filter; every other variant the round's shared filters, unchanged.
      const variantFilters = variants.map((variant) => applyVariantFilters(roundFilters, variant));
      const [term, ...legsByVariant] = (await Promise.all([
        runTermLeg(stageSignal, roundFilters),
        ...variants.map((variant, index) => searchVariant(variant, index, variantFilters[index]!)),
      ])) as [RankedHit[] | null, ...BackendLegs[]];
      // D-08, P-10: an empty filtered search is retried once with the shared filters, in variant order, while the searches stay
      // within max_searches; term:0 keeps its own accounting but its call leaves no room above the cap.
      const filterRetries: VariantFilterRetry[] = [];
      let budget = retryBudget();
      const retries: Array<Promise<void>> = [];
      variants.forEach((variant, index) => {
        if (variantFilters[index] === roundFilters) return;
        const entry: VariantFilterRetry = { subQuestionIndex: variant.subQuestionIndex ?? index, retried: false, retrySkippedCap: false };
        filterRetries.push(entry);
        const first = legsByVariant[index]!;
        if (first.dense.length + first.lexical.length > 0) return;
        if (budget <= 0) {
          entry.retrySkippedCap = true;
          return;
        }
        budget -= 1;
        entry.retried = true;
        retries.push(
          searchVariant(variant, index, roundFilters, false).then((legs) => {
            legsByVariant[index] = legs;
          }),
        );
      });
      await Promise.all(retries);
      for (const legs of legsByVariant) {
        denseTotal += legs.dense.length;
        lexicalTotal += legs.lexical.length;
      }
      const domain = await domainPending;
      const translation = await translationPending;
      const soft = await softPending;
      return {
        legsByVariant,
        denseTotal,
        lexicalTotal,
        domain,
        translation,
        term,
        soft,
        delegated: null as DelegatedFusion | null,
        lexicalDetail: await lexicalDetail(),
        filterRetries,
      };
    };

    type RoundResult = Awaited<ReturnType<typeof runRound>>;
    const roundEmpty = (value: RoundResult): boolean =>
      value.denseTotal + value.lexicalTotal === 0 &&
      (value.term?.length ?? 0) === 0 &&
      (value.domain?.lists ?? []).every((list) => list.hits.length === 0) &&
      (value.translation?.lists ?? []).every((list) => list.hits.length === 0);

    // D-29: a hard attribute filter that finds nothing on any leg runs the same legs once more without the automatic ids, inside the
    // same search stage (one record, one timeout); the explicit filter, document ids and scopes stay in force.
    const runBackendSearch = async (stageSignal: AbortSignal) => {
      const first = await runRound(stageSignal, filters);
      if (fallbackFilters && roundEmpty(first)) {
        const second = await runRound(stageSignal, fallbackFilters);
        return { ...second, appliedFilters: fallbackFilters, attributeFallback: true };
      }
      return { ...first, appliedFilters: filters, attributeFallback: false };
    };

    type SearchResult = Awaited<ReturnType<typeof runBackendSearch>>;

    const searchCounts = (value: {
      legsByVariant: BackendLegs[];
      denseTotal: number;
      lexicalTotal: number;
      domain: BindingLegsOutput | null;
      translation: TranslationLegsOutput | null;
      term: RankedHit[] | null;
      soft: SoftOutcome | null;
      attributeFallback: boolean;
    }) => ({
      dense: value.denseTotal,
      lexical: value.lexicalTotal,
      ...(value.domain ? value.domain.counts : {}),
      ...(value.translation ? value.translation.counts : {}),
      ...(value.term ? { term: value.term.length } : {}),
      ...(historyScope ? { superseded: supersededCount(value) } : {}),
      ...(denseState ? versionDenseCounts(denseState) : {}),
      ...(fallbackFilters ? { attribute_filter_applied: 1, attribute_filter_fallback: value.attributeFallback ? 1 : 0 } : {}),
      ...(value.soft?.legs ? { attribute_soft: value.soft.legs.dense.length + value.soft.legs.lexical.length } : {}),
    });

    const attributeFailed = (value: SearchResult): boolean => value.soft?.failed === true;
    const attributeCodes = (value: SearchResult): (string | undefined)[] => [
      value.attributeFallback ? ATTRIBUTE_FILTER_FALLBACK : undefined,
      attributeFailed(value) ? ATTRIBUTE_SOFT_LEG_FAILED : undefined,
    ];
    const extraFailed = (value: SearchResult): boolean =>
      (value.domain !== null && value.domain.failures.length > 0) ||
      (value.translation !== null && value.translation.failures.length > 0) ||
      attributeFailed(value);
    const extraDetail = (value: SearchResult): string | undefined =>
      joinDetail([
        value.domain ? bindingFailureDetail(value.domain.failures) : undefined,
        translationDetail(value.translation),
        value.lexicalDetail,
        ...attributeCodes(value),
      ]);
    const hasVersionCodes = versionCodes.some((code) => code !== undefined);
    // D-11: the fallback reason is a detail code only when a fallback happened, so the default detail is unchanged.
    const backendCodes = (): (string | undefined)[] => [selection().fallbackReason ?? undefined];

    let searchValue: Awaited<ReturnType<typeof runBackendSearch>>['legsByVariant'];
    let domainLists: RankedList[] = [];
    let translationOutput: TranslationLegsOutput | null = null;
    let delegated: DelegatedFusion | null = null;
    let termHits: RankedHit[] | null = null;
    let softLegs: BackendLegs | null = null;
    let appliedFilters: RetrievalFilters = filters;
    let filterRetries: VariantFilterRetry[] = [];
    if (icuSkipLexical) {
      const startedAt = collector.now();
      let searched: SearchResult;
      try {
        searched = await runAgainstSignal(signal, runBackendSearch);
      } catch (error) {
        if (!(error instanceof SearchDelegateError) || signal.aborted) throw error;
        collector.record({
          name: 'search',
          status: 'error',
          reason: 'failed',
          startedAt,
          endedAt: collector.now(),
          detail: SEARCH_DELEGATE_ERROR,
        });
        throw new StageError('search', 'failed', error);
      }
      searchValue = searched.legsByVariant;
      domainLists = searched.domain?.lists ?? [];
      translationOutput = searched.translation;
      delegated = searched.delegated;
      termHits = searched.term;
      softLegs = searched.soft?.legs ?? null;
      appliedFilters = searched.appliedFilters;
      filterRetries = searched.filterRetries;
      collector.record({
        name: 'search',
        status: 'degraded',
        startedAt,
        endedAt: collector.now(),
        detail: joinDetail([
          'lexical_icu_unavailable',
          translationDetail(searched.translation),
          searched.lexicalDetail,
          ...attributeCodes(searched),
          ...versionCodes,
          ...backendCodes(),
          scoringCode(),
          cutoffCode(),
          denseCode(),
          storageCode(),
        ])!,
        counts: { ...searchCounts(searched), ...cutoffCounts(), ...storageCounts() },
        candidatesOut: searched.denseTotal + searched.lexicalTotal,
        attributes: backendAttributes(selection()),
      });
    } else {
      const searched = requireValue(
        await runStage<SearchResult>(
          searchSpec,
          signal,
          (stageSignal) => runBackendSearch(stageSignal),
          collector,
          {
            candidatesOut: (value) => value.denseTotal + value.lexicalTotal,
            counts: cutoffRead || storageOn ? (value: SearchResult) => ({ ...searchCounts(value), ...cutoffCounts(), ...storageCounts() }) : searchCounts,
            attributes: () => backendAttributes(selection()),
            ...(ctx.searchDelegate ? { failureDetail: delegateFailureDetail } : {}),
            ...(bindings || translations || hasVersionCodes || dictionaryDetailOn || attributeActive || externalChoice || scoring || cutoffRead || storageOn
              ? {
                  // D-19, D-30: a dropped binding or translation leg degrades the stage; the original legs and the answer continue.
                  // D-12: a backend that cannot serve the version scope is replaced by pgvector and degrades the stage too.
                  // D-11: an external backend served by pgvector (not ready, error, slow) degrades the stage.
                  // Plan 09-34: a failed or late query-time scoring leaves the legs as returned and degrades the stage.
                  status: (value) =>
                    extraFailed(value) || versionDegraded || selection().degraded || (denseState !== null && versionDenseIncomplete(denseState))
                      ? 'degraded'
                      : 'ok',
                  // VEC-05 (D-19): the dense storage code is a detail only; a float4 fallback never degrades the stage.
                  detail: (value) => joinDetail([extraDetail(value), ...versionCodes, ...backendCodes(), scoringCode(), cutoffCode(), denseCode(), storageCode()]),
                }
              : {}),
          },
        ),
        'search',
      );
      searchValue = searched.legsByVariant;
      domainLists = searched.domain?.lists ?? [];
      translationOutput = searched.translation;
      delegated = searched.delegated;
      termHits = searched.term;
      softLegs = searched.soft?.legs ?? null;
      appliedFilters = searched.appliedFilters;
      filterRetries = searched.filterRetries;
    }
    // Mapped to source chunks before fusion; a chunk the original legs also found keeps the original hit (D-30).
    // D-31: translation hits cannot be filtered in SQL; while filtered only chunks the filtered legs also found are kept.
    const knownHits = legHitsByChunkId(searchValue);
    const translationLists =
      translationOutput && translationOutput.lists.length > 0
        ? preferOriginalHits(translationOutput.lists, knownHits)
            .map((list) => (identifiersNorm ? { ...list, hits: list.hits.filter((hit) => knownHits.has(hit.chunkId)) } : list))
            .filter((list) => !identifiersNorm || list.hits.length > 0)
        : [];

    let exactList: RankedList | null = null;
    if (config.exactIdLookup) {
      // rag_exact_id_documents takes no filter arguments, so while a request narrows the search the leg stands down rather than widen it.
      const exactSpec = spec('exact_id_lookup', 'skip');
      const exact = await runStage(
        hasNarrowingFilters(appliedFilters) ? { ...exactSpec, enabled: false } : exactSpec,
        signal,
        (stageSignal) =>
          exactIdStage(input.query, scope, {
            client: requireAdminSearchClient(getRagDeps()),
            signal: stageSignal,
            access,
            limit: pool,
            ...versionScopeArg,
            ...identifierArg,
          }),
        collector,
        {
          candidatesIn: searchValue.reduce((total, legs) => total + legs.dense.length + legs.lexical.length, 0),
          candidatesOut: (value) => value.rows.length,
          detail: (value) => `tokens=${value.tokenCount}`,
        },
      );
      if (!exact.skipped && exact.value.rows.length > 0) {
        exactList = await lookupRankedList('exact_id', params.leg_weights?.exact_id ?? 1, exact.value.rows, searchValue, signal, access);
      }
    }

    // D-16, D-45: the structured table leg, one deterministic list of matched rows' chunks. It takes no filter arguments either, so a
    // narrowing filter makes it stand down; the version scope is passed through.
    let tableList: RankedList | null = null;
    let tableRows: Map<string, TableRowAttachment> | undefined;
    if (config.v2.tableLookup) {
      const tableSpec = spec('table_lookup', 'skip');
      const candidatesIn = searchValue.reduce((total, legs) => total + legs.dense.length + legs.lexical.length, 0);
      if (tableSpec.enabled && hasNarrowingFilters(appliedFilters)) {
        const at = collector.now();
        collector.record({ name: 'table_lookup', status: 'disabled', reason: 'disabled', startedAt: at, endedAt: at, candidatesIn, detail: TABLE_LOOKUP_NARROWED });
      } else {
        const tuning = effectiveTuningParams(profile, config, evalTuningOverrides(profile, input.stageOverrides?.retrievalOverrides)).tableLookup;
        const table = await runStage(
          tableSpec,
          signal,
          (stageSignal) =>
            tableLookupStage(input.query, scope, tuning, {
              client: requireAdminSearchClient(getRagDeps()),
              signal: stageSignal,
              ...versionScopeArg,
              ...identifierArg,
              access,
            }),
          collector,
          {
            candidatesIn,
            candidatesOut: (value) => value.rows.length,
            detail: (value) => `tokens=${value.tokenCount} rows=${value.rows.length}`,
          },
        );
        if (!table.skipped && table.value.rows.length > 0) {
          const listed = tableListRows(table.value.rows);
          tableList = await lookupRankedList(TABLE_LIST_ID, tuning.weight, listed.rows, searchValue, signal, access);
          if (tableList) tableRows = listed.attachments;
        }
      }
    }

    const found =
      searchValue.reduce((total, legs) => total + legs.dense.length + legs.lexical.length, 0) +
      (termHits?.length ?? 0) +
      domainLists.reduce((total, list) => total + list.hits.length, 0) +
      translationLists.reduce((total, list) => total + list.hits.length, 0) +
      (exactList?.hits.length ?? 0) +
      (tableList?.hits.length ?? 0) +
      (softLegs ? softLegs.dense.length + softLegs.lexical.length : 0);

    // CAP-08 (D-40, D-41, D-48): list ref:0 from the rows reference_resolve holds; chat, embed and eval only, never alone.
    let referenceList: RankedList | null = null;
    if (referencesResolved && references) {
      const refSpec = spec('reference_lookup', 'skip');
      const disabledRecord = (detail: string) => {
        const at = collector.now();
        collector.record({ name: 'reference_lookup', status: 'disabled', reason: 'disabled', startedAt: at, endedAt: at, candidatesIn: found, detail });
      };
      if (!refSpec.enabled) {
        await runStage(refSpec, signal, () => undefined, collector);
      } else if (referenceLegStandsDown(appliedFilters)) {
        disabledRecord(REFERENCE_LEG_NARROWED);
      } else if (found === 0) {
        // An empty identifier-filtered round reruns unfiltered right after; only that round records the leg.
        if (!identifiersNorm) disabledRecord(REFERENCE_LEG_ALONE);
      } else {
        const known = legHitsByChunkId(searchValue);
        for (const list of [...(exactList ? [exactList] : []), ...(tableList ? [tableList] : []), ...domainLists, ...translationLists]) {
          for (const item of list.hits) if (!known.has(item.chunkId)) known.set(item.chunkId, item);
        }
        for (const item of termHits ?? []) if (!known.has(item.chunkId)) known.set(item.chunkId, item);
        for (const item of softLegs ? [...softLegs.dense, ...softLegs.lexical] : []) if (!known.has(item.chunkId)) known.set(item.chunkId, item);
        const weight = referenceKeysParams().refListWeight;
        const appliedIds = nonEmpty(appliedFilters.documentIds) ? new Set(appliedFilters.documentIds) : null;
        const lookup = references.lookup;
        const built = await runStage(
          refSpec,
          signal,
          async (stageSignal) => {
            // D-48 question 5: the one repeated lookup (stated exception to "no second call"): the identifier document filter is in force.
            const rows =
              identifiersNorm && lookup
                ? await lookupReferences({ client: requireAdminSearchClient(getRagDeps()), scope, access, signal: stageSignal, ...lookup, identifiersNorm })
                : references.rows;
            const kept = appliedIds ? rows.filter((row) => appliedIds.has(row.document_id)) : rows;
            return { rows: kept.length, list: referenceRankedList(kept, known, weight) };
          },
          collector,
          {
            candidatesIn: found,
            candidatesOut: (value) => value.list?.hits.length ?? 0,
            counts: (value) => {
              const hits = value.list?.hits ?? [];
              const shared = hits.filter((item) => known.has(item.chunkId)).length;
              return { rows: value.rows, leg_only: hits.length - shared, shared };
            },
          },
        );
        if (!built.skipped) referenceList = built.value.list;
      }
    }

    return {
      searchValue,
      domainLists,
      translationLists,
      delegated,
      termHits,
      exactList,
      tableList,
      tableRows,
      softLegs,
      referenceList,
      found: found + (referenceList?.hits.length ?? 0),
      filterRetries,
      selection,
    };
  };

  let legs = await runLegs(filterIdentifiers, [], versionState);
  let fallback = false;
  if (filterIdentifiers && legs.found === 0) {
    fallback = true;
    legs = await runLegs(undefined, [IDENTIFIER_FILTER_FALLBACK], versionState);
  }
  // G9-B-5: a proposed date whose dated lists found nothing reruns the legs once without it; a caller's own as-of date never does.
  let appliedState = versionState;
  if (proposed !== null && versionState.asOf === proposed && datedHits(legs) === 0) {
    appliedState = versionStateFor(null);
    legs = await runLegs(fallback ? undefined : filterIdentifiers, [...(fallback ? [IDENTIFIER_FILTER_FALLBACK] : []), AS_OF_PROPOSAL_FALLBACK], appliedState);
  }
  const { searchValue, domainLists, translationLists, delegated, termHits, exactList, tableList, tableRows, softLegs, referenceList, filterRetries } = legs;
  const served = legs.selection();

  // D-16: weight = expansion_weight × the lexical leg weight in force, so the list stays a fraction of the lexical leg.
  const termList: RankedList | null =
    termHits && termHits.length > 0 && ctx.terminology
      ? { id: TERMINOLOGY_LIST_ID, weight: ctx.terminology.expansionWeight * (params.leg_weights?.lexical ?? 1), hits: termHits }
      : null;

  // D-29, F-18: the soft search's legs fused into one order and added as one list; a chunk any other list found keeps that hit, so no
  // similarity, lexical score or rerank input the refusal gate reads changes. attr:0-only chunks keep the restricted search's own hit.
  const otherLists = [
    ...(exactList ? [exactList] : []),
    ...(tableList ? [tableList] : []),
    ...(referenceList ? [referenceList] : []),
    ...domainLists,
    ...translationLists,
    ...(termList ? [termList] : []),
  ];
  let attributeList: RankedList | null = null;
  if (softLegs && attributes && softLegs.dense.length + softLegs.lexical.length > 0) {
    const order = rrf(listsFromLegs(0, softLegs.dense, softLegs.lexical, params, 1), params.rrf_k);
    const known = legHitsByChunkId(searchValue);
    for (const list of otherLists) for (const item of list.hits) if (!known.has(item.chunkId)) known.set(item.chunkId, item);
    const [preferred] = preferOriginalHits(
      [{ id: ATTRIBUTE_LIST_ID, weight: attributes.softWeight, hits: order.map((row, index) => ({ ...row.hit, rank: index + 1 })) }],
      known,
    );
    attributeList = preferred ?? null;
  }

  const fused = requireValue(
    await runStage(
      spec('fuse', 'throw'),
      signal,
      () => {
        const extraLists = [...otherLists, ...(attributeList ? [attributeList] : [])];
        let fusedHits: FusedHit[];
        if (delegated) {
          fusedHits = delegatedFusion(delegated, extraLists, params.rrf_k);
        } else {
          const lists = searchValue.flatMap((legs, index) => listsFromLegs(index, legs.dense, legs.lexical, params, denseFactor(index)));
          lists.push(...extraLists);
          fusedHits = rrf(lists, params.rrf_k);
        }
        if (!ctx.trackStandalone) return fusedHits;
        const anchorOrder = standaloneAnchorOrder(variants, searchValue, params);
        const anchored = anchorOrder ? anchorToStandalone(fusedHits, anchorOrder) : fusedHits;
        const standaloneRows = withStandaloneSimilarity(anchored, variants, searchValue, softLegs?.dense ?? []);
        const translatedRows =
          ctx.trackTranslated && config.v2.refusalFloorTranslated
            ? withTranslatedSimilarity(standaloneRows, variants, searchValue)
            : standaloneRows;
        return ctx.trackHistoryFallback ? withHistoryFallbackSimilarity(translatedRows, variants, searchValue) : translatedRows;
      },
      collector,
      // A framework delegate's fusion is marked in the trace; the native fuse record is unchanged.
      { candidatesOut: (value) => value.length, ...(delegated ? { counts: () => ({ delegated: 1 }) } : {}) },
    ),
    'fuse',
  );

  // D-34: bounded rerank-input places for term:0-only hits; absent reserveSlots reads TerminologyParams.reserve_slots.
  const reserveTerms = (result: DedupeResult): DedupeResult =>
    termList && ctx.terminology
      ? reserveTerminologyHits(result, fused, termList.hits, {
          reserveSlots: ctx.terminology.reserveSlots ?? terminologyParams().reserve_slots,
          byParent: config.v2.parentChild,
        })
      : result;
  // D-48 question 1: then up to N9-2 places for ref:0-only hits; without the list the input passes unchanged.
  const reserve = (result: DedupeResult): DedupeResult => {
    const termed = reserveTerms(result);
    return referenceList
      ? reserveReferenceHits(termed, fused, referenceList.hits, {
          reserveSlots: referenceKeysParams().refReserveSlots,
          byParent: config.v2.parentChild,
          alreadyReserved: termed.counts.term_reserved ?? 0,
        })
      : termed;
  };

  const deduped = await runStage(
    spec('dedupe', 'skip'),
    signal,
    () => reserve(dedupeAndCap(fused, { byParent: config.v2.parentChild, cap: params.rerank_input_cap })),
    collector,
    {
      candidatesIn: fused.length,
      candidatesOut: (value) => value.hits.length,
      counts: (value) => ({ ...value.counts }),
    },
  );

  const capped = deduped.skipped ? reserve(sliceCap(fused, params.rerank_input_cap)) : deduped.value;

  // RET-05: on Weaviate and Qdrant the backend's re-validation was the recheck (forced, one query); its drops start a bounded repair
  // after the response. A pgvector-served request follows RAG_SOURCE_RECHECK.
  const decision = sourceRecheckDecision(served.backend, config.sourceRecheck);
  const externalRecheck = decision.run && decision.forced ? served.sourceRecheck : undefined;
  if (isExternalBackendId(resolved.choice)) {
    const stale = resolved.staleChunkIds();
    if (stale.length > 0) scheduleStaleRepair({ target: resolved.choice, scope, chunkIds: stale });
  }

  // D-27, D-47: under an as-of date the as-of check replaces the source recheck, whatever RAG_SOURCE_RECHECK and the backend say.
  const asOfChecked =
    appliedState.asOf !== null
      ? await runAsOfCheckStage({
          spec: spec('source_recheck', 'skip'),
          signal,
          collector,
          scope,
          client: () => requireAdminSearchClient(getRagDeps()),
          items: capped.hits,
          chunkIdOf: (row) => row.hit.chunkId,
          asOf: appliedState.asOf,
          // Under a proposal ref:0 rows were looked up for the request's own scope, so they count as undated too.
          unfiltered: proposed !== null ? asOfUnfilteredOrReferenceHit : asOfUnfilteredHit,
        })
      : null;

  // D-19, D-38: an index row that missed a delete never reaches rerank; a failed recheck keeps the candidates and degrades the result.
  // D-47: under a non-current version scope the recheck keeps the superseded versions that scope admits.
  const recheckScope = recheckVersionScope(appliedState.historyScope, variants.map((variant) => appliedState.scopeForVariant(variant).versionScope));
  const recheck = !asOfChecked && decision.run && !externalRecheck
    ? await runSourceRecheckStage({
        spec: spec('source_recheck', 'skip'),
        signal,
        collector,
        scope,
        client: () => requireAdminSearchClient(getRagDeps()),
        items: capped.hits,
        chunkIdOf: (row) => row.hit.chunkId,
        ...(recheckScope ? { versionScope: recheckScope } : {}),
      })
    : null;

  return {
    fusedHits: asOfChecked ?? (recheck ? recheck.items : capped.hits),
    dedupeCounts: capped.counts,
    ...(asOfChecked ? {} : externalRecheck ? { sourceRecheck: externalRecheck } : recheck?.marker ? { sourceRecheck: recheck.marker } : {}),
    versionScope: appliedState.anyHistoryScope ?? appliedState.versions.scope,
    ...(tableRows ? { tableRows } : {}),
    ...(identifiers ? { identifiers: { ...identifiers, filtered: filterIdentifiers !== undefined && !fallback, fallback } } : {}),
    // P-10: plan variants (history fallback included) and filter retries; term:0 and translation legs keep their own caps.
    ...(ctx.maxSearches !== undefined ? { searchesCounted: variants.length + filterRetries.filter((entry) => entry.retried).length } : {}),
    ...(filterRetries.length > 0 ? { filterRetries } : {}),
    ...(versionDense && versionDenseIncomplete(versionDense) ? { versionDenseIncomplete: true as const } : {}),
  };
}

/**
 * D-47: the version scope the source recheck applies. None when every leg read current versions; the one scope when all history legs share
 * it; 'all' when sub-questions searched different scopes (each leg already applied its own period, the recheck then keeps any readable
 * superseded version).
 */
export function recheckVersionScope(
  historyScope: Exclude<VersionScope, 'current'> | undefined,
  variantScopes: ReadonlyArray<VersionScope | undefined>,
): Exclude<VersionScope, 'current'> | undefined {
  const scopes = [historyScope, ...variantScopes].filter((scope): scope is Exclude<VersionScope, 'current'> => scope !== undefined && scope !== 'current');
  if (scopes.length === 0) return undefined;
  const first = JSON.stringify(scopes[0]);
  return scopes.every((scope) => JSON.stringify(scope) === first) ? scopes[0] : 'all';
}

type ResolvedIdentifiers = Omit<SearchIdentifiers, 'filtered' | 'fallback'>;

interface IdentifierResolveValue {
  ok: boolean;
  resolved: QueryIdentifiers;
  patterns: readonly RegExp[];
  suggestions: string[];
}

/**
 * D-31: the optional identifier_resolve stage. The tenant's patterns and the resolve call use the scope only; a failure skips the filter
 * and degrades the stage with a fixed code. Detail and counts carry numbers only, never an identifier (D-34).
 */
async function runIdentifierResolve(ctx: SearchStagesInput): Promise<ResolvedIdentifiers | null> {
  const { input, scope, config, profile, signal, collector, stageOverrides } = ctx;
  const outcome = await runStage(
    stageSpec(config, profile, 'identifier_resolve', 'skip', stageOverrides),
    signal,
    async (stageSignal): Promise<IdentifierResolveValue> => {
      const { expressions } = await loadTenantIdentifierPatterns(scope, { signal: stageSignal });
      try {
        const client = requireAdminSearchClient(getRagDeps());
        const exact = await resolveQueryIdentifiers(scope, input.query, expressions, { client, signal: stageSignal, access: ctx.access });
        const lookalikes = exact.missing.length > 0 ? await digitLookalikeMatches(scope, exact.missing, { client, signal: stageSignal, access: ctx.access }) : new Map<string, string>();
        const resolved: QueryIdentifiers = {
          asked: exact.asked,
          found: [...new Set([...exact.found, ...lookalikes.values()])],
          missing: exact.missing.filter((norm) => !lookalikes.has(norm)),
        };
        const notFound = resolved.asked.length > 0 && resolved.found.length === 0;
        const suggestions = notFound ? await identifierSuggestions(scope, resolved.missing, { client, signal: stageSignal, access: ctx.access }) : [];
        return { ok: true, resolved, patterns: expressions, suggestions };
      } catch (error) {
        if (stageSignal.aborted) throw error;
        return { ok: false, resolved: { asked: [], found: [], missing: [] }, patterns: expressions, suggestions: [] };
      }
    },
    collector,
    {
      status: (value) => (value.ok ? 'ok' : 'degraded'),
      detail: (value) =>
        value.ok
          ? `asked=${value.resolved.asked.length} found=${value.resolved.found.length} filtered=${value.resolved.found.length > 0}`
          : IDENTIFIER_RESOLVE_FAILED,
      counts: (value) => ({
        asked: value.resolved.asked.length,
        found: value.resolved.found.length,
        missing: value.resolved.missing.length,
        suggestions: value.suggestions.length,
      }),
    },
  );
  if (outcome.skipped || !outcome.value.ok) return null;
  const { resolved, patterns, suggestions } = outcome.value;
  const missing = new Set(resolved.missing);
  return {
    asked: resolved.asked.map((entry) => entry.norm),
    found: resolved.found,
    missing: resolved.missing,
    notFound: resolved.asked.length > 0 && resolved.found.length === 0,
    suggestions,
    patterns,
    foundSpellings: resolved.asked.filter((entry) => !missing.has(entry.norm)).map((entry) => entry.raw),
  };
}

function supersededCount(value: { legsByVariant: BackendLegs[]; term: RankedHit[] | null }): number {
  const ids = new Set<string>();
  for (const legs of value.legsByVariant) for (const hit of [...legs.dense, ...legs.lexical]) if (hit.isCurrent === false) ids.add(hit.chunkId);
  for (const hit of value.term ?? []) if (hit.isCurrent === false) ids.add(hit.chunkId);
  return ids.size;
}

async function runAgainstSignal<T>(parent: AbortSignal, fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(parent.reason);
    if (parent.aborted) {
      onAbort();
      return;
    }
    parent.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(fn(parent))
      .then(resolve, reject)
      .finally(() => parent.removeEventListener('abort', onAbort));
  });
}