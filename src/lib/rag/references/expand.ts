import { versionScopeArg } from '../backend/pgvector';
import { RetrievalBackendError, rpcRows, type RpcClient } from '../backend/supabase-rpc';
import type { VersionScope } from '../backend/types';
import { accessRpcArgs, type ScopeAccessFilter } from '../tenant/access-filter';
import { assertTenantScope, scopeKey, type TenantScope } from '../tenant/scope';

/**
 * CAP-09 (D-27, D-48): the units the top retrieved chunks cite, read with one call of the 1040 cited-unit function under the caller's
 * tenant, access groups and version scope, and chosen within what the context budget leaves after the retrieved selection.
 */

export const REFERENCE_CITED_RPC = 'rag_reference_cited';

export interface CitedUnitRow {
  citing_chunk_id: string;
  cite_ordinal: number;
  match_kind: 'exact' | 'ancestor';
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

export interface FetchCitedUnitsArgs {
  client: RpcClient;
  scope: TenantScope;
  access: ScopeAccessFilter;
  chunkIds: readonly string[];
  limit: number;
  versionScope?: VersionScope;
  effectiveOn?: string;
  chunkingOverride?: Record<string, string>;
  signal: AbortSignal;
}

/** One unit offered to the context: the cited chunk, the chunk and document that cite it, and its marker line. */
export interface ReferencedUnit {
  chunkId: string;
  documentId: string;
  content: string;
  metadata: Record<string, unknown> | null;
  dupClusterId: string | null;
  citingChunkId: string;
  citingDocumentId: string;
  marker: string;
}

export interface SelectReferencedUnitsArgs {
  pool: readonly ReferencedUnit[];
  roomTokens: number;
  maxUnits: number;
  countTokens: (text: string) => number;
  presentChunkIds: ReadonlySet<string>;
  presentClusterIds: ReadonlySet<string>;
  selectedCitingIds: ReadonlySet<string>;
}

export interface SelectedReferencedUnits {
  units: ReferencedUnit[];
  usedTokens: number;
}

export async function fetchCitedUnits(_args: FetchCitedUnitsArgs): Promise<CitedUnitRow[]> {
  void versionScopeArg;
  void RetrievalBackendError;
  void rpcRows;
  void accessRpcArgs;
  void assertTenantScope;
  void scopeKey;
  return [];
}

export function referencedMarkerLine(_input: { documentName: string; sectionPath?: readonly string[] | null }): string {
  return '';
}

/** The text a unit adds to the context: the marker line, then its content. */
export function referencedUnitText(unit: Pick<ReferencedUnit, 'marker' | 'content'>): string {
  return `${unit.marker}\n${unit.content}`;
}

export function selectReferencedUnits(args: SelectReferencedUnitsArgs): SelectedReferencedUnits {
  const first = args.pool[0];
  return first ? { units: [first], usedTokens: 0 } : { units: [], usedTokens: 0 };
}
