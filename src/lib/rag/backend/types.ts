import type { ScopeAccessFilter } from '../tenant/access';
import type { TenantScope } from '../tenant/scope';

export type BackendId = 'pgvector' | 'weaviate' | 'qdrant';

export const RETRIEVAL_BACKEND_IDS: readonly BackendId[] = ['pgvector', 'weaviate', 'qdrant'] as const;

export interface RetrievalFilters {
  readonly currentOnly: true;
  /** includeUndated (D-11, set only by the query layer's merge) also keeps chunks without a doc_date. */
  dateRange?: { from?: string; to?: string; includeUndated?: boolean };
  sources?: string[];
  documentIds?: string[];
  docTypes?: string[];
  languages?: string[];
  invoice?: {
    supplier?: string;
    amountMin?: number;
    amountMax?: number;
    currency?: string;
  };
  /** D-39: sorted dimension:value tags, set only after the tenant vocabulary check (resolveScopesFilter). */
  scopes?: string[];
  /** D-39: also admit documents with no tag in a filtered dimension; present only when true. */
  scopesIncludeUntagged?: true;
  /** D-44: today's UTC date (YYYY-MM-DD) while RAG_EFFECTIVE_DATES is on; never taken from a request. */
  effectiveOn?: string;
}

/** D-12: which document versions a request reads. 'current' (the default) is today's behaviour; a range takes ISO dates. */
export type VersionScope = 'current' | 'all' | { from?: string; to?: string };

/** versionScope is the request's ask; it never reaches RetrievalFilters, and the search stage applies it only when the switch allows (D-12). */
export type RetrievalFilterInput = Omit<RetrievalFilters, 'currentOnly' | 'effectiveOn'> & {
  versionScope?: Exclude<VersionScope, 'current'>;
  /** Explicit attribute values (D-12); the attribute stage resolves them to document ids, backends never receive them. */
  attributes?: Record<string, string[]>;
  /**
   * D-35: the as-of date, set by parseRetrievalFilters together with versionScope { from: asOf, to: asOf } and only while
   * RAG_AS_OF_FILTER is effective; it never reaches RetrievalFilters or a backend request.
   */
  asOf?: string;
};

/** Request fields a backend honours beyond the base contract; a backend that does not declare one is never handed it (backendForRequest). */
export interface BackendCapabilities {
  versionScope?: boolean;
  identifierFilter?: boolean;
  /** D-05: the backend applies BackendSearchRequest.access before ranking. */
  accessFilter?: boolean;
  /** D-29: the backend serves list ref:0 of a resolved reference; only pgvector declares it. */
  referenceKeys?: boolean;
}

export interface RankedHitDocument {
  filename: string;
  createdAt: string | null;
  metadata: Record<string, unknown>;
  contentPreview: string;
}

export interface RankedHit {
  rank: number;
  chunkId: string;
  documentId: string;
  parentId: string | null;
  content: string;
  metadata: Record<string, unknown>;
  chunkIndex: number | null;
  sectionPath: string[];
  chunkKind: string | null;
  similarity: number | null;
  lexicalScore: number | null;
  docType: string | null;
  language: string | null;
  document: RankedHitDocument;
  /** D-48: the chunk's near-duplicate cluster, when the search function returns one. */
  dupClusterId?: string;
  /** False for a superseded version returned under a non-current version scope. */
  isCurrent?: boolean;
  documentVersion?: number;
}

export interface BackendSearchRequest {
  scope: TenantScope;
  embeddingProfileId: string;
  denseVector: number[] | null;
  lexicalTokens: string[];
  lexicalLanguages: string[] | null;
  filters: RetrievalFilters;
  denseLimit: number;
  lexicalLimit: number;
  chunkingProfileOverride?: Record<string, string>;
  /** D-12, D-40: absent or 'current' reads current versions only; filters.currentOnly stays true. */
  versionScope?: VersionScope;
  /** D-31, D-45: normalized identifiers; every leg keeps only chunks that carry one of them. */
  identifiersNorm?: string[];
  /** CAP-08 (D-29): a reference resolved for this request; used for routing only, never sent by a backend's search. */
  referenceKeys?: true;
  /** D-05, A-14: scopeAccessFilter(scope); the backend checks it against the scope and filters every leg by it. */
  access: ScopeAccessFilter;
  /** D-28: set by the search stage on every lexical call while RAG_LEXICAL_SCORING=bm25 is in effect; absent means ts_rank_cd. */
  lexicalScoring?: LexicalScoringRequest;
  /**
   * Plan 08.1-34 (D-60): set by variantSearchRequest only while RAG_LEXICAL_DF_CUTOFF is effective: the lexical forms the common-term
   * cutoff never drops (protected and additive tokens of the variant). The search stage removes it before the backend sees the request.
   */
  commonTermKeep?: string[];
  signal: AbortSignal;
}

/** k1 and b come from server config only (config.v2.lexicalScoring). */
export interface LexicalScoringRequest {
  mode: 'bm25';
  k1: number;
  b: number;
  /** D-49: set only while RAG_LEXICAL_DF_MODE=cluster is effective; absent means raw document frequencies. */
  dfMode?: 'cluster';
}

/** D-49: how a cluster request's BM25 call was served; cluster_unavailable is raw BM25 (statistics not ready or refused). */
export type LexicalDfOutcome = 'cluster' | 'cluster_unavailable';

/** D-25: how a request with lexicalScoring was served; bm25 by the BM25 function, the others by the unchanged ts_rank_cd leg. */
export type LexicalScoringOutcome = 'bm25' | 'stats_unavailable' | 'bm25_failed';

/** VEC-05 (D-19): how a RAG_DENSE_STORAGE=halfvec request on the legacy profile was served; unavailable is today's float4 read. */
export type DenseStorageOutcome = 'halfvec' | 'unavailable';

/** VEC-05: why a halfvec request was served as it was: the readiness read's reason, or refused (the SQL answered halfvec_not_ready). */
export type DenseStorageReason = 'ready' | 'not_ready' | 'rpc_error' | 'rpc_threw' | 'invalid_reply' | 'refused';

export interface BackendLegsMeta {
  denseMode: 'ann' | 'exact' | null;
  /** External backends (D-10): store ids that failed re-validation in this request. */
  tenantValidationDropped?: number;
  /** RET-05, RET-14: the external re-validation is the source recheck; counts only, the trace's stale_index_drop is `dropped`. */
  sourceRecheck?: { checked: number; dropped: number };
  /** The ids behind sourceRecheck, for the factory's per-request union and the stale repair; never traced or logged. */
  sourceRecheckIds?: { checked: readonly string[]; dropped: readonly string[] };
  /** D-13, A-09: the exact-scan cutoff and iterative scan a keys access filter sent; absent when the configured values were sent. */
  accessExactCutoff?: number;
  accessIterativeScan?: 'off' | 'relaxed_order' | 'strict_order';
  /** Present only for a request that carried lexicalScoring and had a lexical leg to serve. */
  lexicalScoring?: LexicalScoringOutcome;
  /** Present only when a dfMode cluster request was served by the BM25 function. */
  lexicalDfMode?: LexicalDfOutcome;
  /** Present only while RAG_DENSE_STORAGE=halfvec on a legacy-profile request with a query vector. */
  denseStorage?: DenseStorageOutcome;
  /** Present with denseStorage. */
  denseStorageReason?: DenseStorageReason;
}

export interface BackendLegs {
  dense: RankedHit[];
  lexical: RankedHit[];
  meta?: BackendLegsMeta;
}

/** One translation leg request (XLG-04, D-30): the query in one language against the tenant's stored translations into it. */
export interface BackendTranslationSearchRequest {
  scope: TenantScope;
  embeddingProfileId: string;
  /** The translation language; the request's query language. */
  language: string;
  denseVector: number[] | null;
  lexicalTokens: string[];
  filters: RetrievalFilters;
  denseLimit: number;
  lexicalLimit: number;
  chunkingProfileOverride?: Record<string, string>;
  signal: AbortSignal;
}

/**
 * A translation hit, already the source chunk: content, metadata and document are the original's, never the translated text.
 * hit.similarity and hit.lexicalScore are the translation's own scores; the leg module clears them before fusion.
 */
export interface TranslationHit {
  leg: 'dense' | 'lexical';
  translationLanguage: string;
  hit: RankedHit;
}

export interface BackendHealth {
  ok: boolean;
  detail?: string;
  pgvectorVersion?: string;
}

export interface RetrievalBackend {
  readonly id: BackendId;
  readonly capabilities?: BackendCapabilities;
  search(req: BackendSearchRequest): Promise<BackendLegs>;
  /** Absent on a backend without chunk translations: no translation leg runs. */
  searchTranslations?(req: BackendTranslationSearchRequest): Promise<TranslationHit[]>;
  health(): Promise<BackendHealth>;
  isReady(scope: TenantScope): Promise<boolean>;
}