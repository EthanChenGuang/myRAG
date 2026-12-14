import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { RpcClient } from '../backend/supabase-rpc';
import type { DenseStorageReason } from '../backend/types';

/** VEC-05: how long one tenant's halfvec readiness answer is reused before rag_halfvec_status is read again. */
export const HALFVEC_READY_TTL_MS = 60_000;
const MAX_ENTRIES = 1000;

/**
 * Why a readiness read answered as it did: ready, not_ready (the status or the copy index says so), or a failed read: rpc_error (the
 * call answered an error), rpc_threw (the call rejected) or invalid_reply (no single status row).
 */
export type HalfvecReadyReason = Exclude<DenseStorageReason, 'refused'>;

export interface HalfvecReadiness {
  ready: boolean;
  reason: HalfvecReadyReason;
}

interface ReadyEntry extends HalfvecReadiness {
  at: number;
}

/** Keyed by the verified scopeKey; values carry booleans only. */
const readyCache = new Map<string, ReadyEntry>();

const STATUS_RPC = 'rag_halfvec_status';

function readinessFrom(data: unknown): HalfvecReadiness {
  const row = Array.isArray(data) ? (data.length === 1 ? data[0] : null) : data;
  if (!row || typeof row !== 'object') return { ready: false, reason: 'invalid_reply' };
  const status = row as { status?: unknown; index_valid?: unknown };
  return status.status === 'ready' && status.index_valid === true ? { ready: true, reason: 'ready' } : { ready: false, reason: 'not_ready' };
}

function tenantHash(tenantKey: string): string {
  return createHash('sha256').update(tenantKey).digest('hex').slice(0, 12);
}

/** One line per failed read (at most one per tenant and TTL): a reason code and the error code only, never its message. */
function warnFailedRead(tenantKey: string, reason: HalfvecReadyReason, errorCode: string | null): void {
  console.warn('[RAG Halfvec] readiness read failed; float4 serves', { tenant: tenantHash(tenantKey), code: reason, error_code: errorCode });
}

function remember(tenantKey: string, readiness: HalfvecReadiness, now: number): void {
  readyCache.delete(tenantKey);
  readyCache.set(tenantKey, { ...readiness, at: now });
  while (readyCache.size > MAX_ENTRIES) {
    const oldest = readyCache.keys().next().value;
    if (oldest === undefined) break;
    readyCache.delete(oldest);
  }
}

/**
 * Whether the tenant's halfvec copy may serve its dense legs (status 'ready' and the copy index valid), with the reason. Never throws: an
 * error, a missing function or a rejected call reads as not ready, is logged once with its codes and is cached like any other answer. An
 * aborted signal is not cached.
 */
export async function halfvecReadiness(
  client: RpcClient,
  tenantKey: string,
  now: number = Date.now(),
  signal?: AbortSignal,
): Promise<HalfvecReadiness> {
  const cached = readyCache.get(tenantKey);
  if (cached && now - cached.at < HALFVEC_READY_TTL_MS) return { ready: cached.ready, reason: cached.reason };
  let readiness: HalfvecReadiness;
  let errorCode: string | null = null;
  try {
    const request = client.rpc(STATUS_RPC, { p_tenant_key: tenantKey });
    const response = await (signal ? request.abortSignal(signal) : request);
    if (response.error) {
      readiness = { ready: false, reason: 'rpc_error' };
      errorCode = typeof response.error.code === 'string' ? response.error.code : null;
    } else {
      readiness = readinessFrom(response.data);
    }
  } catch (error) {
    if (signal?.aborted) return { ready: false, reason: 'rpc_threw' };
    readiness = { ready: false, reason: 'rpc_threw' };
    const code = (error as { code?: unknown } | null)?.code;
    errorCode = typeof code === 'string' ? code : null;
  }
  if (signal?.aborted) return { ready: false, reason: readiness.reason };
  if (readiness.reason !== 'ready' && readiness.reason !== 'not_ready') warnFailedRead(tenantKey, readiness.reason, errorCode);
  remember(tenantKey, readiness, now);
  return readiness;
}

/** halfvecReadiness without the reason. */
export async function halfvecReady(client: RpcClient, tenantKey: string, now: number = Date.now(), signal?: AbortSignal): Promise<boolean> {
  return (await halfvecReadiness(client, tenantKey, now, signal)).ready;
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
