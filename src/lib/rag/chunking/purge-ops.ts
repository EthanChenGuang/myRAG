import { RetrievalBackendError } from '../backend/supabase-rpc';
import { tenantHash } from '../lexical/stats-cli';
import { ChunkingPurgeRefused, ChunkingRefusal, asRow, callChunkingRpc, callChunkingRpcRaw, count, text, type ChunkingOpOptions, type Row } from './profile-ops';

export { tenantHash };

/** One (profile, doc type, version class) group of the usage report, summed over the tenants read. */
export interface ChunkingUsageGroup {
  profileId: string;
  docType: string;
  versionClass: string;
  documents: number;
  chunks: number;
  chunksWithVector: number;
  chunkEmbeddings: number;
  parents: number;
  oldestCreatedAt: string | null;
  tenants: Set<string>;
}

/** The distinct documents of one version class that have a chunk or a parent. */
export interface ChunkingClassTotal {
  versionClass: string;
  documents: number;
  oldestCreatedAt: string | null;
}

export interface ChunkingTenantTotal {
  tenantKey: string;
  documents: number;
  chunks: number;
  parents: number;
}

export interface ChunkingUsage {
  groups: ChunkingUsageGroup[];
  classes: ChunkingClassTotal[];
  tenants: ChunkingTenantTotal[];
}

export interface ChunkingStorageFact {
  name: string;
  kind: string;
  value: number;
}

export type ChunkingTenantTarget = { tenantKey: string } | { allTenants: true };

/** A raw RPC: set-returning functions give objects, scalar functions give their value. Injected by tests. */
export type ChunkingRpc = (fn: string, args: Record<string, unknown>, signal?: AbortSignal) => Promise<unknown[]>;

async function rowsOf(rpc: ChunkingRpc, fn: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<Row[]> {
  return (await rpc(fn, args, signal)).map(asRow).filter((row): row is Row => row !== null);
}

/** Every tenant key that has a document row, in key order, paged with a strict cursor. */
export async function* listChunkingTenants(options: ChunkingOpOptions & { pageSize?: number; rpc?: ChunkingRpc } = {}): AsyncGenerator<string> {
  const limit = options.pageSize ?? 200;
  const rpc = options.rpc ?? callChunkingRpcRaw;
  let after: string | null = null;
  for (;;) {
    const rows = await rowsOf(rpc, 'rag_chunking_tenants', { p_after: after, p_limit: limit }, options.signal);
    const keys = rows.map((row) => text(row, 'tenant_key')).filter((key): key is string => key !== null);
    for (const key of keys) yield key;
    if (keys.length < limit) return;
    after = keys[keys.length - 1] as string;
  }
}

function earlier(left: string | null, right: string | null): string | null {
  if (left === null) return right;
  if (right === null) return left;
  return left < right ? left : right;
}

/** Walks the usage pages of one tenant or of every listed tenant and sums the groups. Counts, class names and ids only. */
export async function readChunkingUsage(
  target: ChunkingTenantTarget,
  options: ChunkingOpOptions & { pageSize?: number } = {},
): Promise<ChunkingUsage> {
  const pageSize = options.pageSize ?? 25;
  const groups = new Map<string, ChunkingUsageGroup>();
  const classes = new Map<string, ChunkingClassTotal>();
  const tenants: ChunkingTenantTotal[] = [];
  const keys: string[] = [];
  if ('tenantKey' in target) keys.push(target.tenantKey);
  else for await (const key of listChunkingTenants(options)) keys.push(key);

  for (const tenantKey of keys) {
    const total: ChunkingTenantTotal = { tenantKey, documents: 0, chunks: 0, parents: 0 };
    let after: string | null = null;
    for (let guard = 0; guard < 1_000_000; guard += 1) {
      const rows = await callChunkingRpc('rag_chunking_usage_page', { p_tenant_key: tenantKey, p_after: after, p_limit: pageSize }, options.signal);
      const page = rows[0];
      if (!page) throw new RetrievalBackendError('rag_chunking_usage_page', 'empty_response');
      const entries = Array.isArray(page.groups) ? (page.groups as unknown[]) : [];
      for (const raw of entries) {
        if (typeof raw !== 'object' || raw === null) continue;
        const entry = raw as Row;
        const versionClass = text(entry, 'version_class') ?? 'other';
        const profileId = text(entry, 'profile_id');
        if (profileId === null) {
          const current = classes.get(versionClass) ?? { versionClass, documents: 0, oldestCreatedAt: null };
          current.documents += count(entry, 'documents');
          current.oldestCreatedAt = earlier(current.oldestCreatedAt, text(entry, 'oldest_created_at'));
          classes.set(versionClass, current);
          total.documents += count(entry, 'documents');
          continue;
        }
        const docType = text(entry, 'doc_type') ?? '';
        const key = `${profileId}\u0000${docType}\u0000${versionClass}`;
        const group = groups.get(key) ?? {
          profileId,
          docType,
          versionClass,
          documents: 0,
          chunks: 0,
          chunksWithVector: 0,
          chunkEmbeddings: 0,
          parents: 0,
          oldestCreatedAt: null,
          tenants: new Set<string>(),
        };
        group.documents += count(entry, 'documents');
        group.chunks += count(entry, 'chunks');
        group.chunksWithVector += count(entry, 'chunks_with_vector');
        group.chunkEmbeddings += count(entry, 'chunk_embeddings');
        group.parents += count(entry, 'parents');
        group.oldestCreatedAt = earlier(group.oldestCreatedAt, text(entry, 'oldest_created_at'));
        group.tenants.add(tenantKey);
        groups.set(key, group);
        total.chunks += count(entry, 'chunks');
        total.parents += count(entry, 'parents');
      }
      if (page.has_more !== true) break;
      after = text(page, 'next_after');
      if (after === null) throw new RetrievalBackendError('rag_chunking_usage_page', 'malformed_response');
    }
    tenants.push(total);
  }
  return { groups: [...groups.values()], classes: [...classes.values()], tenants };
}

/** The storage facts, or null with the error code when the read fails, so the report can still print the rest. */
export async function readChunkingStorage(
  options: ChunkingOpOptions = {},
): Promise<{ facts: ChunkingStorageFact[] | null; error: string | null }> {
  try {
    const rows = await callChunkingRpc('rag_chunking_storage', {}, options.signal);
    return {
      facts: rows.map((row) => ({ name: text(row, 'name') ?? '', kind: text(row, 'kind') ?? '', value: count(row, 'value') })),
      error: null,
    };
  } catch (error) {
    if (error instanceof RetrievalBackendError) return { facts: null, error: error.code ?? 'unknown' };
    throw error;
  }
}

export interface PurgeCounts {
  documents: number;
  chunks: number;
  chunksWithVector: number;
  chunkEmbeddings: number;
  parents: number;
  tableRows: number;
  savedVectors: number;
}

export type PurgeScope =
  | { scope: 'profile'; profileId: string; docType: string }
  | { scope: 'stale'; classes: string[] };

export type PurgeInput = PurgeScope & { target: ChunkingTenantTarget; batchSize: number; apply: boolean };

export interface TenantPurge {
  tenantKey: string;
  before: PurgeCounts;
  byClass: Record<string, Record<string, number>>;
  scopeCentroids: number;
  deleted: PurgeCounts;
  batches: number;
  lexicalFolded: number;
  remaining: PurgeCounts | null;
  error: 'batch_timeout' | 'database_error' | null;
  errorCode: string | null;
}

export interface PurgeResult {
  tenants: TenantPurge[];
  interrupted: boolean;
}

export type PurgeEvent =
  | { kind: 'batch'; tenantKey: string; index: number; counts: PurgeCounts; ms: number }
  | { kind: 'timeout'; tenantKey: string; index: number }
  | { kind: 'tenant_error'; tenantKey: string; code: string | null }
  | { kind: 'tenant_done'; tenant: TenantPurge };

export function emptyCounts(): PurgeCounts {
  return { documents: 0, chunks: 0, chunksWithVector: 0, chunkEmbeddings: 0, parents: 0, tableRows: 0, savedVectors: 0 };
}

function addCounts(into: PurgeCounts, row: Row): void {
  into.documents += count(row, 'documents');
  into.chunks += count(row, 'chunks');
  into.chunksWithVector += count(row, 'chunks_with_vector');
  into.chunkEmbeddings += count(row, 'chunk_embeddings');
  into.parents += count(row, 'parents');
  into.tableRows += count(row, 'table_rows');
  into.savedVectors += count(row, 'saved_vectors');
}

function rowCounts(row: Row): PurgeCounts {
  const out = emptyCounts();
  addCounts(out, row);
  return out;
}

function mergeByClass(into: Record<string, Record<string, number>>, raw: unknown): void {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return;
  for (const [cls, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue;
    const entry = into[cls] ?? {};
    for (const [key, n] of Object.entries(value as Record<string, unknown>)) entry[key] = (entry[key] ?? 0) + (Number.isFinite(Number(n)) ? Number(n) : 0);
    into[cls] = entry;
  }
}

function batchArgs(input: PurgeScope, tenantKey: string, after: string | null, limit: number, apply: boolean): Record<string, unknown> {
  return {
    p_tenant_key: tenantKey,
    p_scope: input.scope,
    p_profile_id: input.scope === 'profile' ? input.profileId : null,
    p_doc_type: input.scope === 'profile' ? input.docType : null,
    p_classes: input.scope === 'stale' ? input.classes : null,
    p_after: after,
    p_limit: limit,
    p_apply: apply,
  };
}

const MAX_CALLS = 1_000_000;

/** Dry calls from the nil cursor to the end: the counts the apply would delete now. */
async function countPass(
  rpc: ChunkingRpc,
  input: PurgeScope,
  tenantKey: string,
  limit: number,
  signal?: AbortSignal,
): Promise<{ counts: PurgeCounts; byClass: Record<string, Record<string, number>>; scopeCentroids: number }> {
  const counts = emptyCounts();
  const byClass: Record<string, Record<string, number>> = {};
  let scopeCentroids = -1;
  let after: string | null = null;
  for (let call = 0; call < MAX_CALLS; call += 1) {
    const rows = await rowsOf(rpc, 'rag_chunking_purge_batch', batchArgs(input, tenantKey, after, limit, false), signal);
    const row = rows[0];
    if (!row) throw new RetrievalBackendError('rag_chunking_purge_batch', 'empty_response');
    if (scopeCentroids < 0) scopeCentroids = count(row, 'scope_centroids');
    addCounts(counts, row);
    mergeByClass(byClass, row.by_class);
    if (row.has_more !== true) break;
    after = text(row, 'next_after');
    if (after === null) throw new RetrievalBackendError('rag_chunking_purge_batch', 'malformed_response');
  }
  return { counts, byClass, scopeCentroids: Math.max(scopeCentroids, 0) };
}

/** Folds the staged lexical statistics deltas of one tenant: rag_purge_hook_lexical_stats with a NULL lineage until it returns 0. */
export async function foldLexicalStats(tenantKey: string, options: ChunkingOpOptions & { rpc?: ChunkingRpc } = {}): Promise<number> {
  const rpc = options.rpc ?? callChunkingRpcRaw;
  let folded = 0;
  for (let call = 0; call < 50; call += 1) {
    options.signal?.throwIfAborted();
    const rows = await rpc('rag_purge_hook_lexical_stats', { p_tenant_key: tenantKey, p_lineage_id: null, p_document_ids: [] }, options.signal);
    const first = rows[0];
    const value = typeof first === 'object' && first !== null ? Number(Object.values(first)[0]) : Number(first ?? 0);
    const n = Number.isFinite(value) ? value : 0;
    folded += n;
    if (n === 0) break;
  }
  return folded;
}

function codeOf(error: unknown): string | null {
  return error instanceof RetrievalBackendError ? error.code : null;
}

function aborted(signal?: AbortSignal): boolean {
  return signal?.aborted === true;
}

/**
 * The purge loop. For each tenant: a before pass of dry calls; then, with apply, an apply pass that passes next_after forward and checks
 * the signal between calls, the lexical statistics fold, and an after pass whose total is `remaining`. `onReport` runs once after every
 * before pass and before any delete. A refusal stops the run before any delete; an error of one tenant during the apply is collected and
 * the run goes on; a statement timeout (57014) is collected as batch_timeout with the counts of the finished calls kept.
 */
export async function purgeChunkingScope(
  input: PurgeInput,
  options: {
    signal?: AbortSignal;
    rpc?: ChunkingRpc;
    onReport?: (tenants: TenantPurge[]) => void | Promise<void>;
    onEvent?: (event: PurgeEvent) => void;
  } = {},
): Promise<PurgeResult> {
  const rpc = options.rpc ?? callChunkingRpcRaw;
  const signal = options.signal;
  const keys: string[] = [];
  if ('tenantKey' in input.target) keys.push(input.target.tenantKey);
  else for await (const key of listChunkingTenants({ ...(signal ? { signal } : {}), rpc })) keys.push(key);

  const tenants: TenantPurge[] = [];
  for (const tenantKey of keys) {
    const before = await countPass(rpc, input, tenantKey, input.batchSize, signal);
    tenants.push({
      tenantKey,
      before: before.counts,
      byClass: before.byClass,
      scopeCentroids: before.scopeCentroids,
      deleted: emptyCounts(),
      batches: 0,
      lexicalFolded: 0,
      remaining: null,
      error: null,
      errorCode: null,
    });
  }
  await options.onReport?.(tenants);
  if (!input.apply) return { tenants, interrupted: false };

  for (const tenant of tenants) {
    if (aborted(signal)) return { tenants, interrupted: true };
    let after: string | null = null;
    try {
      for (let call = 0; call < MAX_CALLS; call += 1) {
        if (aborted(signal)) return { tenants, interrupted: true };
        const started = Date.now();
        let rows: Row[];
        try {
          rows = await rowsOf(rpc, 'rag_chunking_purge_batch', batchArgs(input, tenant.tenantKey, after, input.batchSize, true), signal);
        } catch (error) {
          if (aborted(signal)) return { tenants, interrupted: true };
          if (codeOf(error) === '57014') {
            tenant.error = 'batch_timeout';
            tenant.errorCode = '57014';
            options.onEvent?.({ kind: 'timeout', tenantKey: tenant.tenantKey, index: tenant.batches + 1 });
            break;
          }
          throw error;
        }
        const row = rows[0];
        if (!row) throw new RetrievalBackendError('rag_chunking_purge_batch', 'empty_response');
        tenant.batches += 1;
        const counts = rowCounts(row);
        addCounts(tenant.deleted, row);
        options.onEvent?.({ kind: 'batch', tenantKey: tenant.tenantKey, index: tenant.batches, counts, ms: Date.now() - started });
        if (row.has_more !== true) break;
        after = text(row, 'next_after');
        if (after === null) throw new RetrievalBackendError('rag_chunking_purge_batch', 'malformed_response');
      }
      if (aborted(signal)) return { tenants, interrupted: true };
      tenant.lexicalFolded = await foldLexicalStats(tenant.tenantKey, { ...(signal ? { signal } : {}), rpc });
      tenant.remaining = (await countPass(rpc, input, tenant.tenantKey, input.batchSize, signal)).counts;
    } catch (error) {
      if (aborted(signal)) return { tenants, interrupted: true };
      if (error instanceof ChunkingRefusal) throw error;
      tenant.error = tenant.error ?? 'database_error';
      tenant.errorCode = codeOf(error);
      options.onEvent?.({ kind: 'tenant_error', tenantKey: tenant.tenantKey, code: tenant.errorCode });
    }
    options.onEvent?.({ kind: 'tenant_done', tenant });
  }
  return { tenants, interrupted: false };
}

/** Resolves the doc type of a profile id from the registry: none is unknown_profile, more than one is ambiguous_profile. */
export function resolvePurgeDocType(profiles: Array<{ id: string; docType: string }>, profileId: string, named: string | null): string {
  if (named !== null) return named;
  const matches = profiles.filter((profile) => profile.id === profileId);
  if (matches.length === 0) throw new ChunkingPurgeRefused('unknown_profile', 'chunking_purge_refused:unknown_profile');
  if (matches.length > 1) {
    throw new ChunkingPurgeRefused('ambiguous_profile', `chunking_purge_refused:ambiguous_profile (the id exists for ${matches.length} doc types; name the doc type)`);
  }
  return (matches[0] as { docType: string }).docType;
}
