import { RetrievalBackendError, rpcRows, type RpcClient } from '../backend/supabase-rpc';
import { runStage, type StageSpec } from '../pipeline';
import { accessRpcArgs, scopeAccessFilter } from '../tenant/access';
import { assertTenantScope, scopeKey, type TenantScope } from '../tenant/scope';
import type { TraceCollector } from '../trace/collector';

export interface AsOfCheckResult {
  kept: ReadonlySet<string>;
  checked: number;
  dropped: number;
}

export interface AsOfCheckOptions {
  client: RpcClient;
  signal: AbortSignal;
}

/** The SQL function's limit per call; a larger candidate set is sent in consecutive batches. */
export const AS_OF_CHECK_MAX_IDS = 500;
const RPC_NAME = 'rag_as_of_valid_chunks';

/**
 * D-27, D-35: the ids among chunkIds whose chunk and document are in the scope's tenant, ready, visible to the scope's access set, of the
 * current or a readable superseded version, and valid on asOf (migration 1041). The tenant key is the scope's and nothing else.
 */
export async function asOfValidChunks(
  scope: TenantScope,
  chunkIds: readonly string[],
  asOf: string,
  options: AsOfCheckOptions,
): Promise<AsOfCheckResult> {
  assertTenantScope(scope);
  const unique = [...new Set(chunkIds)];
  const kept = new Set<string>();
  if (unique.length === 0) return { kept, checked: 0, dropped: 0 };
  const { client, signal } = options;
  const tenantKey = scopeKey(scope).toLowerCase();
  const access = accessRpcArgs(scopeAccessFilter(scope));
  for (let start = 0; start < unique.length; start += AS_OF_CHECK_MAX_IDS) {
    signal.throwIfAborted();
    const response = await client
      .rpc(RPC_NAME, { p_tenant_key: tenantKey, p_chunk_ids: unique.slice(start, start + AS_OF_CHECK_MAX_IDS), p_as_of: asOf, ...access })
      .abortSignal(signal);
    signal.throwIfAborted();
    if (response.error) throw new RetrievalBackendError(RPC_NAME, response.error.code ?? null);
    for (const row of rpcRows(response.data)) {
      const id = typeof row === 'object' && row !== null ? (row as { chunk_id?: unknown }).chunk_id : undefined;
      if (typeof id === 'string') kept.add(id);
    }
  }
  return { kept, checked: unique.length, dropped: unique.filter((id) => !kept.has(id)).length };
}

export interface AsOfCheckStageInput<T> {
  spec: StageSpec;
  signal: AbortSignal;
  collector: TraceCollector;
  scope: TenantScope;
  client: () => RpcClient;
  items: readonly T[];
  chunkIdOf: (item: T) => string;
  asOf: string;
  /** True when every list that found the item applies no date in SQL (the translation lists); such items are dropped when the check does not complete. */
  unfiltered: (item: T) => boolean;
}

function failureDetail(unchecked: number) {
  return (error: unknown): string => {
    const code = error instanceof RetrievalBackendError ? (error.code ?? 'unknown') : 'unknown';
    return `unchecked=${unchecked};error=${code}`;
  };
}

/**
 * The as-of check, run under the source_recheck stage name in place of the source recheck while an as-of date is effective. Its drops
 * are counted as as_of_drop, never as stale_index_drop, and it returns no recheck marker. When the stage is disabled, skipped, times out
 * or fails (D-27), every item only an unfiltered list found is dropped and every other item is kept; the stage record says why.
 */
export async function runAsOfCheckStage<T>(input: AsOfCheckStageInput<T>): Promise<T[]> {
  const { spec, signal, collector, scope, items, chunkIdOf, asOf, unfiltered } = input;
  const outcome = await runStage(
    spec,
    signal,
    (stageSignal) => asOfValidChunks(scope, items.map(chunkIdOf), asOf, { client: input.client(), signal: stageSignal }),
    collector,
    {
      candidatesIn: items.length,
      candidatesOut: (value) => items.filter((item) => value.kept.has(chunkIdOf(item))).length,
      counts: (value) => ({ as_of_drop: value.dropped, checked: value.checked }),
      detail: () => `as_of=${asOf}`,
      failureDetail: failureDetail(items.length),
    },
  );
  if (outcome.skipped) return items.filter((item) => !unfiltered(item));
  const { kept, checked, dropped } = outcome.value;
  if (dropped > 0) console.info('[Document Search] As-of check dropped candidates', { dropped, checked });
  return items.filter((item) => kept.has(chunkIdOf(item)));
}
