import { createHash } from 'node:crypto';
import { logger } from '@/lib/logger';
import { dropHalfvecReady, halfvecReadiness } from '../halfvec/readiness';
import { denseStorageCounts, type DenseStorageEntry } from './dense-storage';
import type { DenseStorageOutcome, DenseStorageReason } from './types';
import { accessRpcArgs, type ScopeAccessFilter } from '../tenant/access-filter';
import { assertTenantScope, scopeKey, workspaceRpcArgs, type TenantScope } from '../tenant/scope';

export interface RpcError {
  message: string;
  code?: string;
}

export interface RpcResponse {
  /** PostgREST answers a SETOF function with an array and any other function with one JSON value: an object, a scalar or null. */
  data: unknown;
  error: RpcError | null;
}

/** The rows of an RPC answer: the array of a SETOF function, the single value of any other function, none for null. */
export function rpcRows(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  return data === null || data === undefined ? [] : [data];
}

export interface RpcRequest extends PromiseLike<RpcResponse> {
  abortSignal(signal: AbortSignal): RpcRequest;
}

export interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): RpcRequest;
}

export interface RawChunk {
  chunk_id: string;
  document_id: string;
  content: string;
  similarity: number;
  metadata: Record<string, unknown> | null;
}

export class RetrievalBackendError extends Error {
  readonly rpc: string;
  readonly code: string | null;

  constructor(rpc: string, code: string | null) {
    super(`[RAG Backend] ${rpc} failed${code ? ` (${code})` : ''}`);
    this.name = 'RetrievalBackendError';
    this.rpc = rpc;
    this.code = code;
  }
}

export type EmbeddingProfileMismatchKind =
  | 'dims'
  | 'model'
  | 'vector'
  | 'provider'
  | 'startup'
  | 'not_active'
  | 'unknown_profile';

export interface EmbeddingProfileMismatchDetail {
  profile?: string | null;
  model?: string | null;
  dims?: number | null;
  actual?: number | string | null;
  /** The startup check already wrote its own MISMATCH line for this cause. */
  alreadyLogged?: boolean;
}

/**
 * The query vector and the profile it must be searched in disagree (length, model, provider) or the database refused the
 * profile. Carries codes and numbers only, never keys or text.
 */
export class EmbeddingProfileMismatchError extends Error {
  readonly kind: EmbeddingProfileMismatchKind;
  readonly profile: string | null;
  readonly model: string | null;
  readonly dims: number | null;
  readonly actual: number | string | null;
  readonly alreadyLogged: boolean;

  constructor(kind: EmbeddingProfileMismatchKind, detail: EmbeddingProfileMismatchDetail = {}) {
    super(`embedding_profile_mismatch: ${kind}`);
    this.name = 'EmbeddingProfileMismatchError';
    this.kind = kind;
    this.profile = detail.profile ?? null;
    this.model = detail.model ?? null;
    this.dims = detail.dims ?? null;
    this.actual = detail.actual ?? null;
    this.alreadyLogged = detail.alreadyLogged ?? false;
  }
}

interface WorkspaceRow {
  id: string;
  document_id: string;
  content: string;
  similarity: number;
  metadata: Record<string, unknown> | null;
}

/** VEC-05: the storage RagConfig.denseStorage asks for; only 'halfvec' changes anything. */
export type LegacyDenseStorage = 'float4' | 'halfvec';

/** The same detail codes as the v2 search stage (src/lib/rag/v2/stages/search.ts). */
export const LEGACY_DENSE_STORAGE_HALFVEC = 'dense_storage_halfvec';
export const LEGACY_DENSE_STORAGE_UNAVAILABLE = 'dense_storage_unavailable';

export interface VectorSearchOptions {
  client: RpcClient;
  signal: AbortSignal;
  access: ScopeAccessFilter;
  /** VEC-05: filled from RagConfig.denseStorage only, never from request input. */
  denseStorage?: LegacyDenseStorage;
  /** Called once per answered legacy dense call while denseStorage is 'halfvec'. */
  onDenseStorage?: (outcome: DenseStorageOutcome, reason?: DenseStorageReason) => void;
}

/** D-19: one detail code for the outcomes of one search stage, unavailable winning; none when no call reported. */
export function legacyDenseStorageCode(outcomes: readonly DenseStorageOutcome[]): string | undefined {
  if (outcomes.includes('unavailable')) return LEGACY_DENSE_STORAGE_UNAVAILABLE;
  if (outcomes.includes('halfvec')) return LEGACY_DENSE_STORAGE_HALFVEC;
  return undefined;
}

/** Collects the storage outcomes of one legacy search stage; the stage appends code() to its detail and adds counts() to its counts. */
export function legacyDenseStorageRecorder(): {
  onDenseStorage: (outcome: DenseStorageOutcome, reason?: DenseStorageReason) => void;
  code: () => string | undefined;
  counts: () => Record<string, number>;
} {
  const entries: DenseStorageEntry[] = [];
  return {
    onDenseStorage: (outcome, reason) => entries.push(reason ? { outcome, reason } : { outcome }),
    code: () => legacyDenseStorageCode(entries.map((entry) => entry.outcome)),
    counts: () => denseStorageCounts(entries),
  };
}

/** match_document_chunks or match_documents_by_workspace refused the halfvec read (D-19); the call runs again once without it. */
class LegacyHalfvecNotReadyError extends Error {
  readonly rpc: string;

  constructor(rpc: string) {
    super('halfvec_not_ready');
    this.name = 'LegacyHalfvecNotReadyError';
    this.rpc = rpc;
  }
}

/** D-34: a log line names a tenant by the first 12 hex characters of its sha256 only. */
function tenantHash(tenantKey: string): string {
  return createHash('sha256').update(tenantKey).digest('hex').slice(0, 12);
}

async function legacyVectorRows(
  scope: TenantScope,
  embedding: number[],
  matchCount: number,
  threshold: number,
  opts: VectorSearchOptions,
  halfvec: boolean,
): Promise<RawChunk[]> {
  const { client, signal } = opts;
  const access = accessRpcArgs(opts.access);
  const storage = halfvec ? { p_dense_storage: 'halfvec' } : {};

  if (scope.kind === 'single') {
    logger.db(`[Enhanced RAG] Using single-tenant search`);
    logger.db(`[Enhanced RAG] RPC params: match_count=${matchCount}, threshold=${threshold}, embedding_length=${embedding.length}`);
    const response = await client
      .rpc('match_document_chunks', {
        query_embedding: embedding,
        match_count: matchCount,
        similarity_threshold: threshold,
        ...access,
        ...storage,
      })
      .abortSignal(signal);
    signal.throwIfAborted();
    if (response.error) {
      if (halfvec && response.error.message.includes('halfvec_not_ready')) throw new LegacyHalfvecNotReadyError('match_document_chunks');
      logger.error('Enhanced RAG', 'Error in single-tenant vector search', { code: response.error.code });
      throw new RetrievalBackendError('match_document_chunks', response.error.code ?? null);
    }
    const chunks = (response.data || []) as RawChunk[];
    logger.db(`[Enhanced RAG] RPC returned ${chunks.length} chunks`);
    return chunks;
  }

  const args = workspaceRpcArgs(scope);
  logger.db(`[Enhanced RAG] Using workspace search (org=${args.p_org_id || 'personal'}, user=${args.p_user_id || 'anon'})`);
  const response = await client
    .rpc('match_documents_by_workspace', {
      ...args,
      p_query_embedding: embedding,
      p_match_count: matchCount,
      p_min_similarity: threshold,
      ...access,
      ...storage,
    })
    .abortSignal(signal);
  signal.throwIfAborted();
  if (response.error) {
    if (halfvec && response.error.message.includes('halfvec_not_ready')) throw new LegacyHalfvecNotReadyError('match_documents_by_workspace');
    logger.error('Enhanced RAG', 'Error in workspace vector search', { code: response.error.code });
    throw new RetrievalBackendError('match_documents_by_workspace', response.error.code ?? null);
  }
  return ((response.data || []) as WorkspaceRow[]).map((chunk) => ({
    chunk_id: chunk.id,
    document_id: chunk.document_id,
    content: chunk.content,
    similarity: chunk.similarity,
    metadata: chunk.metadata,
  }));
}

/**
 * The legacy dense RPCs. With denseStorage 'halfvec' (VEC-05) a tenant whose copy is ready (halfvecReady) gets p_dense_storage
 * 'halfvec' as the last argument; any other tenant gets today's arguments (outcome unavailable, D-19). A halfvec_not_ready refusal drops
 * the cached readiness and runs the call once more with today's arguments (outcome unavailable). Otherwise nothing changes.
 */
export async function vectorSearch(
  scope: TenantScope,
  embedding: number[],
  matchCount: number,
  threshold: number,
  opts: VectorSearchOptions,
): Promise<RawChunk[]> {
  assertTenantScope(scope);
  if (opts.denseStorage !== 'halfvec') return legacyVectorRows(scope, embedding, matchCount, threshold, opts, false);

  const tenantKey = scopeKey(scope);
  const readiness = await halfvecReadiness(opts.client, tenantKey, Date.now(), opts.signal);
  opts.signal.throwIfAborted();
  if (!readiness.ready) {
    const rows = await legacyVectorRows(scope, embedding, matchCount, threshold, opts, false);
    opts.onDenseStorage?.('unavailable', readiness.reason);
    return rows;
  }
  try {
    const rows = await legacyVectorRows(scope, embedding, matchCount, threshold, opts, true);
    opts.onDenseStorage?.('halfvec', 'ready');
    return rows;
  } catch (error) {
    if (!(error instanceof LegacyHalfvecNotReadyError)) throw error;
    // D-19: the copy stopped being ready after the cached read; forget it and serve this call from float4 once.
    dropHalfvecReady(tenantKey);
    logger.warn('Document Search', 'halfvec copy not ready; float4 serves', { tenant: tenantHash(tenantKey), code: LEGACY_DENSE_STORAGE_UNAVAILABLE, rpc: error.rpc });
    const rows = await legacyVectorRows(scope, embedding, matchCount, threshold, opts, false);
    opts.onDenseStorage?.('unavailable', 'refused');
    return rows;
  }
}

export interface ProfileSearchTarget {
  id: string;
  dims: number;
}

interface ProfileRow {
  id: string;
  document_id: string;
  content: string;
  similarity: number;
  metadata: Record<string, unknown> | null;
}

const PROFILE_RPC = 'match_chunks_by_profile';

function mismatchKindOf(message: string): EmbeddingProfileMismatchKind {
  if (message.includes('profile not active')) return 'not_active';
  if (message.includes('unknown profile')) return 'unknown_profile';
  return 'dims';
}

/**
 * Searches one profile's vectors inside one tenant. The tenant key comes from the scope only, never from a caller value, and the SQL
 * function applies it next to the index scan together with the current and ready filters. A refusal that names
 * embedding_profile_mismatch becomes EmbeddingProfileMismatchError.
 */
export async function profileVectorSearch(
  scope: TenantScope,
  embedding: number[],
  profile: ProfileSearchTarget,
  matchCount: number,
  threshold: number,
  opts: { client: RpcClient; signal: AbortSignal; access: ScopeAccessFilter; requireActive?: boolean },
): Promise<RawChunk[]> {
  assertTenantScope(scope);
  const { client, signal, requireActive = true } = opts;
  const response = await client
    .rpc(PROFILE_RPC, {
      p_tenant_key: scopeKey(scope),
      p_profile_id: profile.id,
      p_dims: profile.dims,
      p_query: embedding,
      p_match_count: matchCount,
      p_min_similarity: threshold,
      ...(requireActive === false ? { p_require_active: false } : {}),
      ...accessRpcArgs(opts.access),
    })
    .abortSignal(signal);
  signal.throwIfAborted();
  if (response.error) {
    if (response.error.message.includes('embedding_profile_mismatch')) {
      throw new EmbeddingProfileMismatchError(mismatchKindOf(response.error.message), { profile: profile.id, dims: profile.dims });
    }
    logger.error('Enhanced RAG', 'Error in profile vector search', { code: response.error.code });
    throw new RetrievalBackendError(PROFILE_RPC, response.error.code ?? null);
  }
  return ((response.data || []) as ProfileRow[]).map((chunk) => ({
    chunk_id: chunk.id,
    document_id: chunk.document_id,
    content: chunk.content,
    similarity: chunk.similarity,
    metadata: chunk.metadata,
  }));
}

export interface SearchableEmbedding {
  vector: number[];
  profile: (ProfileSearchTarget & { storage: string }) | null;
}

/**
 * The adapter's choice of RPC: a halfvec profile goes to match_chunks_by_profile (the storage options are not used there), everything
 * else (no profile, or the legacy column) to the two legacy RPCs through vectorSearch.
 */
export function searchByEmbedding(
  scope: TenantScope,
  embedding: SearchableEmbedding,
  matchCount: number,
  threshold: number,
  opts: VectorSearchOptions & { requireActive?: boolean },
): Promise<RawChunk[]> {
  if (embedding.profile && embedding.profile.storage === 'halfvec') {
    return profileVectorSearch(scope, embedding.vector, embedding.profile, matchCount, threshold, opts);
  }
  return vectorSearch(scope, embedding.vector, matchCount, threshold, opts);
}
