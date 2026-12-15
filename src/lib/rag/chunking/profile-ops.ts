import { ChunkingDecisionSchema } from '@/lib/rag-eval/contracts.generated';
import { RetrievalBackendError, rpcRows, type RpcClient } from '../backend/supabase-rpc';
import { getRagDeps } from '../deps';
import { refreshActiveChunkingProfiles } from './active';

export interface ChunkingOpOptions {
  signal?: AbortSignal;
}

export interface ChunkingProfileRecord {
  id: string;
  docType: string;
  childTokens: number;
  parentMode: string;
  parentTokens: number | null;
  status: string;
  preset: string;
  previousActiveId: string | null;
  isActive: boolean;
  createdAt: string | null;
  activatedAt: string | null;
  activatedBy: string | null;
}

export interface ChunkingCoverageRow {
  docType: string;
  profileId: string;
  isActive: boolean;
  currentReadyDocuments: number;
  documentsWithChildren: number;
  missingDocuments: number;
}

export interface ChunkingProfileState {
  docType: string;
  profileId: string;
  openGaps: number;
  evidence: 'none' | 'passed' | 'failed';
}

export interface CreateChunkingProfileInput {
  id: string;
  docType: string;
  childTokens: number;
  parentMode: 'none' | 'structure' | 'fixed';
  parentTokens: number | null;
  preset: '128/512' | '256/1024' | '256/2048' | 'custom';
}

/** A gate of a registry or purge function said no. `kind` names the function family, `reason` is the gate's own word and `detail` is the
 * message the function raised (counts only). */
export class ChunkingRefusal extends Error {
  readonly kind: 'activation' | 'retire' | 'purge';
  readonly reason: string;
  readonly detail: string;

  constructor(kind: 'activation' | 'retire' | 'purge', reason: string, detail: string) {
    super(`[RAG Chunking] ${kind} refused: ${reason}`);
    this.name = 'ChunkingRefusal';
    this.kind = kind;
    this.reason = reason;
    this.detail = detail;
  }
}

/** A gate of the activation or rollback function said no. `reason` is the gate's own word; `detail` is the message the function raised (counts only). */
export class ChunkingActivationRefused extends ChunkingRefusal {
  constructor(reason: string, detail: string) {
    super('activation', reason, detail);
    this.name = 'ChunkingActivationRefused';
  }
}

/** A gate of the retire or hold function said no. */
export class ChunkingRetireRefused extends ChunkingRefusal {
  constructor(reason: string, detail: string) {
    super('retire', reason, detail);
    this.name = 'ChunkingRetireRefused';
  }
}

/** A gate of the purge function said no. */
export class ChunkingPurgeRefused extends ChunkingRefusal {
  constructor(reason: string, detail: string) {
    super('purge', reason, detail);
    this.name = 'ChunkingPurgeRefused';
  }
}

/** The input was rejected before any database call. */
export class ChunkingInputError extends Error {
  readonly issues: string[];

  constructor(message: string, issues: string[] = []) {
    super(`[RAG Chunking] ${message}`);
    this.name = 'ChunkingInputError';
    this.issues = issues;
  }
}

const REFUSAL = /^chunking_(activation|retire|purge)_refused:([a-z_]+)/;

export type Row = Record<string, unknown>;

export function asRow(value: unknown): Row | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Row) : null;
}

export function text(row: Row, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' ? value : null;
}

export function count(row: Row, key: string): number {
  const value = Number(row[key]);
  return Number.isFinite(value) ? value : 0;
}

/** The one RPC helper of the chunking operations, raw: service-role call, abort between calls, refusal prefixes mapped to their classes. */
export async function callChunkingRpcRaw(fn: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<unknown[]> {
  const admin = getRagDeps().adminClient();
  if (!admin) throw new RetrievalBackendError(fn, 'admin_unavailable');
  let request = (admin as unknown as RpcClient).rpc(fn, args);
  if (signal) request = request.abortSignal(signal);
  const response = await request;
  signal?.throwIfAborted();
  if (response.error) {
    const refusal = REFUSAL.exec(response.error.message);
    if (refusal) {
      const reason = refusal[2] as string;
      if (refusal[1] === 'retire') throw new ChunkingRetireRefused(reason, response.error.message);
      if (refusal[1] === 'purge') throw new ChunkingPurgeRefused(reason, response.error.message);
      throw new ChunkingActivationRefused(reason, response.error.message);
    }
    throw new RetrievalBackendError(fn, response.error.code ?? null);
  }
  return rpcRows(response.data);
}

/** The RPC helper for set-returning functions: the rows of callChunkingRpcRaw that are objects. */
export async function callChunkingRpc(fn: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<Row[]> {
  return (await callChunkingRpcRaw(fn, args, signal)).map(asRow).filter((row): row is Row => row !== null);
}

export function firstRow(rows: Row[], fn: string): Row {
  const row = rows[0];
  if (!row) throw new RetrievalBackendError(fn, 'empty_response');
  return row;
}

/** Every chunking profile, legacy included, as the registry lists it. */
export async function listChunkingProfiles(options: ChunkingOpOptions = {}): Promise<ChunkingProfileRecord[]> {
  const rows = await callChunkingRpc('rag_list_chunking_profiles', {}, options.signal);
  return rows.map((row) => ({
    id: text(row, 'id') ?? '',
    docType: text(row, 'doc_type') ?? '',
    childTokens: count(row, 'child_tokens'),
    parentMode: text(row, 'parent_mode') ?? 'none',
    parentTokens: row.parent_tokens === null || row.parent_tokens === undefined ? null : count(row, 'parent_tokens'),
    status: text(row, 'status') ?? '',
    preset: text(row, 'preset') ?? 'custom',
    previousActiveId: text(row, 'previous_active_id'),
    isActive: row.is_active === true,
    createdAt: text(row, 'created_at'),
    activatedAt: text(row, 'activated_at'),
    activatedBy: text(row, 'activated_by'),
  }));
}

/** Per doc type and profile: the current ready documents, those with children in the profile and those missing. Counts only. */
export async function getChunkingCoverage(options: ChunkingOpOptions = {}): Promise<ChunkingCoverageRow[]> {
  const rows = await callChunkingRpc('rag_chunking_coverage', {}, options.signal);
  return rows.map((row) => ({
    docType: text(row, 'doc_type') ?? '',
    profileId: text(row, 'profile_id') ?? '',
    isActive: row.is_active === true,
    currentReadyDocuments: count(row, 'current_ready_documents'),
    documentsWithChildren: count(row, 'documents_with_children'),
    missingDocuments: count(row, 'missing_documents'),
  }));
}

/** Per profile: the open gaps of its latest build run and whether the recorded decision passed. */
export async function getChunkingProfileState(options: ChunkingOpOptions = {}): Promise<ChunkingProfileState[]> {
  const rows = await callChunkingRpc('rag_chunking_profile_state', {}, options.signal);
  return rows.map((row) => {
    const evidence = text(row, 'evidence');
    return {
      docType: text(row, 'doc_type') ?? '',
      profileId: text(row, 'profile_id') ?? '',
      openGaps: count(row, 'open_gaps'),
      evidence: evidence === 'passed' || evidence === 'failed' ? evidence : 'none',
    };
  });
}

export async function createChunkingProfile(
  input: CreateChunkingProfileInput,
  options: ChunkingOpOptions = {},
): Promise<{ profileId: string; docType: string; status: string }> {
  const rows = await callChunkingRpc(
    'rag_create_chunking_profile',
    {
      p_id: input.id,
      p_doc_type: input.docType,
      p_child_tokens: input.childTokens,
      p_parent_mode: input.parentMode,
      p_parent_tokens: input.parentTokens,
      p_preset: input.preset,
    },
    options.signal,
  );
  const row = firstRow(rows, 'rag_create_chunking_profile');
  return { profileId: text(row, 'profile_id') ?? input.id, docType: text(row, 'doc_type') ?? input.docType, status: text(row, 'status') ?? 'building' };
}

/** Stores a ChunkingDecision as the profile's eval evidence. The decision is checked against the generated schema before any call. */
export async function recordChunkingDecision(decision: unknown, options: ChunkingOpOptions = {}): Promise<{ profileId: string; docType: string }> {
  const parsed = ChunkingDecisionSchema.safeParse(decision);
  if (!parsed.success) {
    throw new ChunkingInputError(
      'the decision does not match the ChunkingDecision schema',
      parsed.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }
  const rows = await callChunkingRpc('rag_record_chunking_decision', { p_profile_id: parsed.data.profile_id, p_decision: parsed.data }, options.signal);
  const row = firstRow(rows, 'rag_record_chunking_decision');
  return { profileId: text(row, 'profile_id') ?? parsed.data.profile_id, docType: text(row, 'doc_type') ?? parsed.data.doc_type };
}

/**
 * Flips the pointer of the profile's doc type through the gate. A gate that says no raises ChunkingActivationRefused with its reason; a
 * success refreshes the cached pointer. `docType` is needed when the id exists for more than one doc type, and always for `legacy`.
 */
export async function activateChunkingProfile(
  profileId: string,
  options: ChunkingOpOptions & { docType?: string; actor?: string | null } = {},
): Promise<{ activated: string; previous: string | null; docType: string; changed: boolean }> {
  await assertDenseProfileIndexes(profileId, options);
  const rows = await callChunkingRpc(
    'rag_activate_chunking_profile',
    { p_profile_id: profileId, p_actor: options.actor ?? null, p_doc_type: options.docType ?? null },
    options.signal,
  );
  const row = firstRow(rows, 'rag_activate_chunking_profile');
  const activated = text(row, 'activated_profile');
  const docType = text(row, 'doc_type');
  if (!activated || !docType) throw new RetrievalBackendError('rag_activate_chunking_profile', 'malformed_response');
  await refreshActiveChunkingProfiles();
  options.signal?.throwIfAborted();
  return { activated, previous: text(row, 'previous_profile'), docType, changed: row.changed === true };
}

/** Restores the previous profile of the doc type (legacy when there is none) and refreshes the cached pointer. */
export async function rollbackChunkingProfile(
  docType: string,
  options: ChunkingOpOptions & { actor?: string | null } = {},
): Promise<{ restored: string; rolledBack: string; docType: string }> {
  const rows = await callChunkingRpc('rag_rollback_chunking_profile', { p_doc_type: docType, p_actor: options.actor ?? null }, options.signal);
  const row = firstRow(rows, 'rag_rollback_chunking_profile');
  const restored = text(row, 'restored_profile');
  const rolledBack = text(row, 'rolled_back_profile');
  if (!restored || !rolledBack) throw new RetrievalBackendError('rag_rollback_chunking_profile', 'malformed_response');
  await refreshActiveChunkingProfiles();
  options.signal?.throwIfAborted();
  return { restored, rolledBack, docType: text(row, 'doc_type') ?? docType };
}

export interface ChunkingRetireCheck {
  profileId: string;
  docType: string;
  status: string;
  blockers: string[];
  warnings: string[];
  runningBuildRuns: number;
  decision: 'none' | 'passed' | 'failed';
  held: boolean;
  retiredAt: string | null;
}

function textArray(row: Row, key: string): string[] {
  const value = row[key];
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

/** The retire report of one profile: status, blockers in their fixed order, warnings, running build runs, decision and hold. Reads only. */
export async function getChunkingRetireCheck(
  profileId: string,
  options: ChunkingOpOptions & { docType?: string | null } = {},
): Promise<ChunkingRetireCheck> {
  const rows = await callChunkingRpc('rag_chunking_retire_check', { p_profile_id: profileId, p_doc_type: options.docType ?? null }, options.signal);
  const row = firstRow(rows, 'rag_chunking_retire_check');
  const id = text(row, 'profile_id');
  const docType = text(row, 'doc_type');
  const status = text(row, 'status');
  if (!id || !docType || !status) throw new RetrievalBackendError('rag_chunking_retire_check', 'malformed_response');
  const decision = text(row, 'decision');
  return {
    profileId: id,
    docType,
    status,
    blockers: textArray(row, 'blockers'),
    warnings: textArray(row, 'warnings'),
    runningBuildRuns: count(row, 'running_build_runs'),
    decision: decision === 'passed' || decision === 'failed' ? decision : 'none',
    held: row.held === true,
    retiredAt: text(row, 'retired_at'),
  };
}

/**
 * Sets the registry status `retired` (deployment-wide). A gate that says no raises ChunkingRetireRefused; a success refreshes the cached
 * registry, because the publish dual write reads it. Deletes no row.
 */
export async function retireChunkingProfile(
  profileId: string,
  options: ChunkingOpOptions & { docType?: string | null; actor?: string | null } = {},
): Promise<{ retired: string; docType: string; changed: boolean; buildRunsCancelled: number }> {
  const rows = await callChunkingRpc(
    'rag_retire_chunking_profile',
    { p_profile_id: profileId, p_actor: options.actor ?? null, p_doc_type: options.docType ?? null },
    options.signal,
  );
  const row = firstRow(rows, 'rag_retire_chunking_profile');
  const retired = text(row, 'retired_profile');
  const docType = text(row, 'doc_type');
  if (!retired || !docType || typeof row.changed !== 'boolean') throw new RetrievalBackendError('rag_retire_chunking_profile', 'malformed_response');
  await refreshActiveChunkingProfiles();
  options.signal?.throwIfAborted();
  return { retired, docType, changed: row.changed, buildRunsCancelled: count(row, 'build_runs_cancelled') };
}

/** Sets (a reason) or releases (null) the operator hold of a profile. The reason is stored and never returned. */
export async function setChunkingHold(
  profileId: string,
  options: ChunkingOpOptions & { docType?: string | null; reason: string | null },
): Promise<{ profileId: string; docType: string; held: boolean; changed: boolean }> {
  const rows = await callChunkingRpc(
    'rag_chunking_set_hold',
    { p_profile_id: profileId, p_doc_type: options.docType ?? null, p_reason: options.reason },
    options.signal,
  );
  const row = firstRow(rows, 'rag_chunking_set_hold');
  const id = text(row, 'profile_id');
  const docType = text(row, 'doc_type');
  if (!id || !docType || typeof row.held !== 'boolean') throw new RetrievalBackendError('rag_chunking_set_hold', 'malformed_response');
  return { profileId: id, docType, held: row.held, changed: row.changed === true };
}

export interface DenseProfileIndex {
  profileId: string;
  indexName: string;
  present: boolean;
  valid: boolean;
  scopeOn: boolean;
  createSql: string;
  dropSql: string;
}

/**
 * The partial HNSW index of every chunking profile (migration 1051): present, valid, whether the dense profile scope is on, and the
 * CREATE/DROP INDEX CONCURRENTLY statements the owner runs from psql. Null when the database has no 1051 (function missing).
 */
export async function listDenseProfileIndexes(options: ChunkingOpOptions = {}): Promise<DenseProfileIndex[] | null> {
  let rows: Row[];
  try {
    rows = await callChunkingRpc('rag_dense_profile_indexes', {}, options.signal);
  } catch (error) {
    if (error instanceof RetrievalBackendError && (error.code === 'PGRST202' || error.code === '42883')) return null;
    throw error;
  }
  return rows.map((row) => ({
    profileId: text(row, 'profile_id') ?? '',
    indexName: text(row, 'index_name') ?? '',
    present: row.index_present === true,
    valid: row.index_valid === true,
    scopeOn: row.scope_on === true,
    createSql: text(row, 'create_sql') ?? '',
    dropSql: text(row, 'drop_sql') ?? '',
  }));
}

/** The profiles whose partial HNSW index must be valid before `profileId` serves: itself, and legacy when it is not legacy (the legacy
 * fallback rows are searched beside it). */
export function denseIndexProfilesFor(profileId: string): string[] {
  return profileId === 'legacy' ? ['legacy'] : [profileId, 'legacy'];
}

export interface HalfvecProfileIndex extends DenseProfileIndex {
  copyInUse: boolean;
}

/**
 * The partial HNSW index of every chunking profile on the half-precision copy rag_chunk_halfvec (migration 1052), with whether any tenant
 * writes the copy (a converting or ready halfvec state). Null when the database has no 1052 (function missing).
 */
export async function listHalfvecProfileIndexes(options: ChunkingOpOptions = {}): Promise<HalfvecProfileIndex[] | null> {
  let rows: Row[];
  try {
    rows = await callChunkingRpc('rag_halfvec_profile_indexes', {}, options.signal);
  } catch (error) {
    if (error instanceof RetrievalBackendError && (error.code === 'PGRST202' || error.code === '42883')) return null;
    throw error;
  }
  return rows.map((row) => ({
    profileId: text(row, 'profile_id') ?? '',
    indexName: text(row, 'index_name') ?? '',
    present: row.index_present === true,
    valid: row.index_valid === true,
    scopeOn: row.scope_on === true,
    copyInUse: row.copy_in_use === true,
    createSql: text(row, 'create_sql') ?? '',
    dropSql: text(row, 'drop_sql') ?? '',
  }));
}

/**
 * With dense_profile_scope on (1051), activation is refused with `dense_profile_index_missing` until every partial index the profile's
 * searches read is valid, and, on a halfvec site (a tenant converting or ready on the copy, 1052), with `halfvec_profile_index_missing`
 * until the same profiles' copy partial indexes are valid. Shared by the CLI, the admin route and rollout promote. A database without
 * 1051 (or 1052) has no switch (or no copy index): nothing is checked.
 */
export async function assertDenseProfileIndexes(profileId: string, options: ChunkingOpOptions = {}): Promise<void> {
  const indexes = await listDenseProfileIndexes(options);
  if (indexes === null || !indexes.some((row) => row.scopeOn)) return;
  const wanted = denseIndexProfilesFor(profileId);
  const missing = wanted.filter((id) => !indexes.some((row) => row.profileId === id && row.valid));
  if (missing.length > 0) {
    throw new ChunkingActivationRefused('dense_profile_index_missing', `chunking_activation_refused:dense_profile_index_missing (${missing.join(', ')})`);
  }
  const copies = await listHalfvecProfileIndexes(options);
  if (copies === null || !copies.some((row) => row.copyInUse)) return;
  const copyMissing = wanted.filter((id) => !copies.some((row) => row.profileId === id && row.valid));
  if (copyMissing.length > 0) {
    throw new ChunkingActivationRefused('halfvec_profile_index_missing', `chunking_activation_refused:halfvec_profile_index_missing (${copyMissing.join(', ')})`);
  }
}
