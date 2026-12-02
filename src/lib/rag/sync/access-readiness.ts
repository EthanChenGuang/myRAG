import { rpcRows, RetrievalBackendError, type RpcClient, type RpcResponse } from '@/lib/rag/backend/supabase-rpc';

export const VECTOR_SYNC_ACCESS_READINESS_RPC = 'rag_vector_sync_access_readiness';
export const VECTOR_SYNC_ACCESS_REPAIR = 're-run supabase/migrations/0742_vector_sync_access_groups.sql';

/** IW-2 (0748): whether the vector sync still carries document access groups; reason codes and object names only. */
export interface VectorSyncAccessReadiness {
  state: 'ready' | 'not_ready' | 'unavailable';
  reasons: string[];
  objects: string[];
}

/** undefined_function from Postgres, function not in the schema cache from PostgREST: a database without 0748. */
const MISSING_FUNCTION_CODES = new Set(['42883', 'PGRST202']);

function names(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && /^[a-z0-9_]{1,63}$/.test(item)) : [];
}

/** Maps one RPC answer; null for any other error or a malformed row, so each caller decides how to fail. */
export function parseVectorSyncAccessReadiness(response: RpcResponse): VectorSyncAccessReadiness | null {
  if (response.error) {
    return MISSING_FUNCTION_CODES.has(response.error.code ?? '') ? { state: 'unavailable', reasons: [], objects: [] } : null;
  }
  const [row] = rpcRows(response.data) as Array<Record<string, unknown> | undefined>;
  if (typeof row !== 'object' || row === null || typeof row.ready !== 'boolean') return null;
  return { state: row.ready ? 'ready' : 'not_ready', reasons: names(row.reasons), objects: names(row.objects) };
}

export async function readVectorSyncAccessReadiness(rpc: RpcClient): Promise<VectorSyncAccessReadiness> {
  const response = await rpc.rpc(VECTOR_SYNC_ACCESS_READINESS_RPC, {}).abortSignal(new AbortController().signal);
  const parsed = parseVectorSyncAccessReadiness(response);
  if (!parsed) throw new RetrievalBackendError(VECTOR_SYNC_ACCESS_READINESS_RPC, response.error?.code ?? null);
  return parsed;
}

/** The `status` line: `ready`, `not available`, or `not ready: <codes> (<objects>); <repair>`. */
export function vectorSyncAccessLine(readiness: VectorSyncAccessReadiness): string {
  if (readiness.state === 'ready') return '[Vector Sync] access groups: ready';
  if (readiness.state === 'unavailable') return '[Vector Sync] access groups: not available';
  const reasons = [...new Set(readiness.reasons)].join(', ') || 'unknown';
  const objects = readiness.objects.length > 0 ? ` (${[...new Set(readiness.objects)].join(', ')})` : '';
  return `[Vector Sync] access groups: not ready: ${reasons}${objects}; ${VECTOR_SYNC_ACCESS_REPAIR}`;
}
