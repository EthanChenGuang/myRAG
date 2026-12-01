/**
 * Current, ready chunk counts for documents the caller has already scoped (tenant and access groups are applied to the documents
 * query; ids in, counts out). One `rag_document_chunk_counts` call per batch of ids (migration 1017) instead of one HEAD count
 * request per document: hundreds of parallel HEAD requests exhaust the PostgREST pool, and a HEAD error carries no body, so
 * postgrest-js reports it as `{ message: '' }` (.planning/debug/documents-chunk-count.md).
 */

export const CHUNK_COUNT_BATCH = 500;
/** Per-document fallback while migration 1017 is not applied: at most this many count requests in flight. */
export const CHUNK_COUNT_FALLBACK_CONCURRENCY = 4;

const MISSING_FUNCTION_CODES = new Set(['PGRST202', '42883']);

interface CountError {
  code?: string;
  message?: string;
}

interface CountQuery extends PromiseLike<{ count: number | null; error: CountError | null; status?: number }> {
  select(columns: string, options: { count: 'exact'; head: true }): CountQuery;
  eq(column: string, value: unknown): CountQuery;
}

interface ChunkCountDb {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: CountError | null }>;
  from(table: 'document_chunks'): CountQuery;
}

export type ChunkCounts = Map<string, number | null>;

async function countOne(db: ChunkCountDb, documentId: string): Promise<{ count: number | null; error: CountError | null; status?: number }> {
  const result = await db
    .from('document_chunks')
    .select('*', { count: 'exact', head: true })
    .eq('document_id', documentId)
    .eq('is_current', true)
    .eq('status', 'ready');
  return { count: result.error ? null : (result.count ?? 0), error: result.error ?? null, status: result.status };
}

async function fallbackCounts(db: ChunkCountDb, ids: string[], counts: ChunkCounts, label: string): Promise<void> {
  let next = 0;
  let failed = 0;
  let firstError: { code?: string; status?: number } | null = null;
  const worker = async () => {
    while (next < ids.length) {
      const documentId = ids[next++];
      const result = await countOne(db, documentId);
      counts.set(documentId, result.count);
      if (result.error) {
        failed += 1;
        firstError ??= { code: result.error.code, status: result.status };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CHUNK_COUNT_FALLBACK_CONCURRENCY, ids.length) }, worker));
  if (failed > 0) console.error(`[${label}] Error counting chunks for ${failed} of ${ids.length} documents:`, firstError);
}

/**
 * Returns a count for every id: a number, or null when it could not be counted. Ids are read as the documents query returned them.
 */
export async function countReadyChunks(db: ChunkCountDb, documentIds: readonly string[], label = 'Documents'): Promise<ChunkCounts> {
  const ids = [...new Set(documentIds.map(String))];
  const counts: ChunkCounts = new Map();
  for (let start = 0; start < ids.length; start += CHUNK_COUNT_BATCH) {
    const batch = ids.slice(start, start + CHUNK_COUNT_BATCH);
    const { data, error } = await db.rpc('rag_document_chunk_counts', { p_document_ids: batch });
    if (error) {
      if (MISSING_FUNCTION_CODES.has(String(error.code ?? ''))) {
        await fallbackCounts(db, ids.slice(start), counts, label);
        return counts;
      }
      console.error(`[${label}] Error counting chunks for ${batch.length} documents:`, { code: error.code, message: error.message });
      for (const documentId of batch) counts.set(documentId, null);
      continue;
    }
    const found = new Map<string, number>();
    for (const row of Array.isArray(data) ? (data as Array<{ document_id: unknown; chunk_count: unknown }>) : []) {
      found.set(String(row.document_id).toLowerCase(), Number(row.chunk_count) || 0);
    }
    for (const documentId of batch) counts.set(documentId, found.get(documentId.toLowerCase()) ?? 0);
  }
  return counts;
}
