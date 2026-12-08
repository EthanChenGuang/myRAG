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

const MATCH_KINDS = new Set(['exact', 'ancestor']);

function plainObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toRow(raw: unknown): CitedUnitRow {
  const row = plainObject(raw);
  if (!row || typeof row.chunk_id !== 'string' || typeof row.document_id !== 'string' || typeof row.citing_chunk_id !== 'string') {
    throw new RetrievalBackendError(REFERENCE_CITED_RPC, 'bad_response');
  }
  if (typeof row.doc_key !== 'string' || !Array.isArray(row.unit_path) || !row.unit_path.every((value) => typeof value === 'string')) {
    throw new RetrievalBackendError(REFERENCE_CITED_RPC, 'bad_response');
  }
  const kind = typeof row.match_kind === 'string' && MATCH_KINDS.has(row.match_kind) ? (row.match_kind as CitedUnitRow['match_kind']) : 'exact';
  return {
    citing_chunk_id: row.citing_chunk_id,
    cite_ordinal: numberOrNull(row.cite_ordinal) ?? 0,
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

/** One call for the citing chunks of the request (1 to 10 ids); none, no call. Optional filters are sent only when set. */
export async function fetchCitedUnits(args: FetchCitedUnitsArgs): Promise<CitedUnitRow[]> {
  assertTenantScope(args.scope);
  if (args.chunkIds.length === 0) return [];
  const { client, signal } = args;
  signal.throwIfAborted();
  const version = versionScopeArg(args.versionScope);
  const response = await client
    .rpc(REFERENCE_CITED_RPC, {
      p_tenant_key: scopeKey(args.scope).toLowerCase(),
      p_chunk_ids: [...args.chunkIds],
      p_limit: args.limit,
      ...(version ? { p_version_scope: version } : {}),
      ...(args.effectiveOn ? { p_effective_on: args.effectiveOn } : {}),
      ...(args.chunkingOverride && Object.keys(args.chunkingOverride).length > 0 ? { p_chunking_override: { ...args.chunkingOverride } } : {}),
      ...accessRpcArgs(args.access),
    })
    .abortSignal(signal);
  signal.throwIfAborted();
  if (response.error) throw new RetrievalBackendError(REFERENCE_CITED_RPC, response.error.code ?? null);
  return rpcRows(response.data).map(toRow);
}

function oneLine(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** D-27, decision 1: the fixed first line of an appended block; it names the citing document and section, never a unit key. */
export function referencedMarkerLine(input: { documentName: string; sectionPath?: readonly string[] | null }): string {
  const name = oneLine(input.documentName) || 'Unknown Document';
  const parts = (input.sectionPath ?? []).map(oneLine).filter((part) => part.length > 0);
  const section = parts.length > 0 ? ` / ${parts.join(' > ')}` : '';
  return `[Referenced context, cited by ${name}${section}]`;
}

/** The text a unit adds to the context: the marker line, then its content. */
export function referencedUnitText(unit: Pick<ReferencedUnit, 'marker' | 'content'>): string {
  return `${unit.marker}\n${unit.content}`;
}

/**
 * Decisions 2 and 3: the units of one packing attempt, in pool order, within `roomTokens` and `maxUnits`. A unit already among the
 * candidates (chunk or duplicate cluster), whose citing chunk was not selected, or that does not fit the room left is skipped and the
 * later ones are still tried (the rule of selectWithinBudget). Pure.
 */
export function selectReferencedUnits(args: SelectReferencedUnitsArgs): SelectedReferencedUnits {
  const units: ReferencedUnit[] = [];
  let usedTokens = 0;
  const room = Math.max(0, args.roomTokens);
  for (const unit of args.pool) {
    if (units.length >= args.maxUnits) break;
    if (args.presentChunkIds.has(unit.chunkId)) continue;
    if (unit.dupClusterId && args.presentClusterIds.has(unit.dupClusterId)) continue;
    if (!args.selectedCitingIds.has(unit.citingChunkId)) continue;
    const tokens = args.countTokens(referencedUnitText(unit));
    if (usedTokens + tokens > room) continue;
    usedTokens += tokens;
    units.push(unit);
  }
  return { units, usedTokens };
}
