import type { SupabaseClient } from '@supabase/supabase-js';
import type { RpcClient } from '../backend/supabase-rpc';

/** VEC-05: how long one tenant's halfvec readiness answer is reused before rag_halfvec_status is read again. */
export const HALFVEC_READY_TTL_MS = 60_000;
const MAX_ENTRIES = 1000;

interface ReadyEntry {
  ready: boolean;
  at: number;
}

/** Keyed by the verified scopeKey; values carry booleans only. */
const readyCache = new Map<string, ReadyEntry>();

const STATUS_RPC = 'rag_halfvec_status';

function readyFrom(data: unknown): boolean {
  const row = Array.isArray(data) ? (data.length === 1 ? data[0] : null) : data;
  if (!row || typeof row !== 'object') return false;
  const status = row as { status?: unknown; index_valid?: unknown };
  return status.status === 'ready' && status.index_valid === true;
}

function remember(tenantKey: string, ready: boolean, now: number): void {
  readyCache.delete(tenantKey);
  readyCache.set(tenantKey, { ready, at: now });
  while (readyCache.size > MAX_ENTRIES) {
    const oldest = readyCache.keys().next().value;
    if (oldest === undefined) break;
    readyCache.delete(oldest);
  }
}

/**
 * Whether the tenant's halfvec copy may serve its dense legs (status 'ready' and the copy index valid). Never throws: an error, a
 * missing function or a rejected call reads as not ready and is cached like any other answer. An aborted signal is not cached.
 */
export async function halfvecReady(client: RpcClient, tenantKey: string, now: number = Date.now(), signal?: AbortSignal): Promise<boolean> {
  const cached = readyCache.get(tenantKey);
  if (cached && now - cached.at < HALFVEC_READY_TTL_MS) return cached.ready;
  let ready = false;
  try {
    const request = client.rpc(STATUS_RPC, { p_tenant_key: tenantKey });
    const response = await (signal ? request.abortSignal(signal) : request);
    ready = response.error ? false : readyFrom(response.data);
  } catch {
    if (signal?.aborted) return false;
    ready = false;
  }
  if (signal?.aborted) return false;
  remember(tenantKey, ready, now);
  return ready;
}

/** Forgets one tenant, so the next request reads the status again (after a halfvec_not_ready refusal). */
export function dropHalfvecReady(tenantKey: string): void {
  readyCache.delete(tenantKey);
}

/** Startup only: how many tenants have a ready halfvec copy (a count, never keys); null when it cannot be read. */
export async function countReadyHalfvecTenants(client: SupabaseClient): Promise<number | null> {
  try {
    const { count, error } = await client
      .from('rag_halfvec_state')
      .select('tenant_key', { count: 'exact', head: true })
      .eq('status', 'ready');
    if (error || typeof count !== 'number') return null;
    return count;
  } catch {
    return null;
  }
}

export function resetHalfvecReadyForTests(): void {
  readyCache.clear();
}
