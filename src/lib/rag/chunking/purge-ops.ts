import { RetrievalBackendError } from '../backend/supabase-rpc';
import { tenantHash } from '../lexical/stats-cli';
import { callChunkingRpc, count, text, type ChunkingOpOptions, type Row } from './profile-ops';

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

/** Every tenant key that has a document row, in key order, paged with a strict cursor. */
export async function* listChunkingTenants(options: ChunkingOpOptions & { pageSize?: number } = {}): AsyncGenerator<string> {
  const limit = options.pageSize ?? 200;
  let after: string | null = null;
  for (;;) {
    const rows = await callChunkingRpc('rag_chunking_tenants', { p_after: after, p_limit: limit }, options.signal);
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
