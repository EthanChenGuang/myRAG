import { versionScopeArg } from '../backend/pgvector';
import { RetrievalBackendError, rpcRows, type RpcClient } from '../backend/supabase-rpc';
import type { VersionScope } from '../backend/types';
import { accessRpcArgs, type ScopeAccessFilter } from '../tenant/access-filter';
import { assertTenantScope, scopeKey, type TenantScope } from '../tenant/scope';

/**
 * CAP-08 (D-26, D-48): the typed client of the 1040 reference lookup. The tenant key comes from the minted scope only, the access
 * arguments from the filter runRetrieval computed; every optional filter is sent only when set, so a request without it sends today's body.
 */

export const REFERENCE_LOOKUP_RPC = 'rag_reference_lookup';

/** One reference as the lookup takes it: the candidate document names (1 to 8) and the unit path in template order. */
export interface ReferenceLookupInput {
  names: string[];
  unit_path: string[];
}

export interface ReferenceLookupRow {
  ref_index: number;
  match_kind: 'exact' | 'ancestor' | 'descendant';
  match_depth: number;
  doc_key: string;
  unit_path: string[];
  chunk_id: string;
  document_id: string;
  content: string;
  metadata: Record<string, unknown> | null;
  chunk_index: number | null;
  doc_type: string | null;
  language: string | null;
  parent_id: string | null;
  section_path: unknown;
  chunk_kind: string | null;
  document_filename: string | null;
  document_created_at: string | null;
  document_metadata: Record<string, unknown> | null;
  document_content_preview: string | null;
  dup_cluster_id: string | null;
  is_current: boolean | null;
  document_version: number | null;
}

/** The filters the lookup honours; plan 09-15 repeats the call once with the identifier document filter added. */
export interface ReferenceLookupFilters {
  versionScope?: VersionScope;
  effectiveOn?: string;
  documentIds?: string[];
  chunkingOverride?: Record<string, string>;
  identifiersNorm?: string[];
}

export interface ReferenceLookupArgs extends ReferenceLookupFilters {
  client: RpcClient;
  scope: TenantScope;
  access: ScopeAccessFilter;
  refs: readonly ReferenceLookupInput[];
  limit: number;
  signal: AbortSignal;
}

const MATCH_KINDS = new Set(['exact', 'ancestor', 'descendant']);

function plainObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toRow(raw: unknown): ReferenceLookupRow {
  const row = plainObject(raw);
  if (!row || typeof row.chunk_id !== 'string' || typeof row.document_id !== 'string') {
    throw new RetrievalBackendError(REFERENCE_LOOKUP_RPC, 'bad_response');
  }
  const refIndex = row.ref_index;
  if (typeof refIndex !== 'number' || !Number.isInteger(refIndex) || refIndex < 0) throw new RetrievalBackendError(REFERENCE_LOOKUP_RPC, 'bad_response');
  if (typeof row.doc_key !== 'string' || !Array.isArray(row.unit_path) || !row.unit_path.every((value) => typeof value === 'string')) {
    throw new RetrievalBackendError(REFERENCE_LOOKUP_RPC, 'bad_response');
  }
  const kind = typeof row.match_kind === 'string' && MATCH_KINDS.has(row.match_kind) ? (row.match_kind as ReferenceLookupRow['match_kind']) : 'exact';
  return {
    ref_index: refIndex,
    match_kind: kind,
    match_depth: numberOrNull(row.match_depth) ?? 0,
    doc_key: row.doc_key,
    unit_path: [...(row.unit_path as string[])],
    chunk_id: row.chunk_id,
    document_id: row.document_id,
    content: typeof row.content === 'string' ? row.content : '',
    metadata: plainObject(row.metadata),
    chunk_index: numberOrNull(row.chunk_index),
    doc_type: stringOrNull(row.doc_type),
    language: stringOrNull(row.language),
    parent_id: stringOrNull(row.parent_id),
    section_path: row.section_path ?? null,
    chunk_kind: stringOrNull(row.chunk_kind),
    document_filename: stringOrNull(row.document_filename),
    document_created_at: stringOrNull(row.document_created_at),
    document_metadata: plainObject(row.document_metadata),
    document_content_preview: stringOrNull(row.document_content_preview),
    dup_cluster_id: stringOrNull(row.dup_cluster_id),
    is_current: typeof row.is_current === 'boolean' ? row.is_current : null,
    document_version: numberOrNull(row.document_version),
  };
}

/** One call for every reference of the request; no reference, no call. */
export async function lookupReferences(args: ReferenceLookupArgs): Promise<ReferenceLookupRow[]> {
  assertTenantScope(args.scope);
  if (args.refs.length === 0) return [];
  const { client, signal } = args;
  signal.throwIfAborted();
  const version = versionScopeArg(args.versionScope);
  const response = await client
    .rpc(REFERENCE_LOOKUP_RPC, {
      p_tenant_key: scopeKey(args.scope).toLowerCase(),
      p_refs: args.refs.map((ref) => ({ names: [...ref.names], unit_path: [...ref.unit_path] })),
      p_limit: args.limit,
      ...(version ? { p_version_scope: version } : {}),
      ...(args.effectiveOn ? { p_effective_on: args.effectiveOn } : {}),
      ...(args.documentIds && args.documentIds.length > 0 ? { p_document_ids: [...args.documentIds] } : {}),
      ...(args.chunkingOverride && Object.keys(args.chunkingOverride).length > 0 ? { p_chunking_override: { ...args.chunkingOverride } } : {}),
      ...(args.identifiersNorm !== undefined ? { p_identifiers_norm: [...args.identifiersNorm] } : {}),
      ...accessRpcArgs(args.access),
    })
    .abortSignal(signal);
  signal.throwIfAborted();
  if (response.error) throw new RetrievalBackendError(REFERENCE_LOOKUP_RPC, response.error.code ?? null);
  return rpcRows(response.data).map(toRow);
}
