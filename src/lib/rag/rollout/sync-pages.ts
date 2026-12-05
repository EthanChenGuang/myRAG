import { rpcRows } from '@/lib/rag/backend/supabase-rpc';

/** Upper bound on sync pages one action drives; at the default page of 1000 chunk rows that is 10 million rows. */
export const ROLLOUT_SYNC_MAX_PAGES = 10_000;

/** True when a paged rebuild writer (1032) stopped at its budget: one row carries outcome 'more' and a further call continues. */
export function hasMorePage(data: unknown): boolean {
  return rpcRows(data).some((row) => row !== null && typeof row === 'object' && (row as Record<string, unknown>).outcome === 'more');
}

/**
 * 1032: a rebuild_run rollout's start, include/exclude, rollback and cancel apply one page of publishes or restores; this continues with
 * rag_rollout_rebuild_sync_page until no page reports more (other kinds and promoted rollouts answer with no row at once).
 */
export async function drainRolloutRebuildSync(call: (fn: string, args: Record<string, unknown>) => Promise<unknown>, rolloutId: string): Promise<number> {
  for (let page = 1; page <= ROLLOUT_SYNC_MAX_PAGES; page += 1) {
    if (!hasMorePage(await call('rag_rollout_rebuild_sync_page', { p_rollout_id: rolloutId }))) return page;
  }
  throw new Error('rollout_sync_unfinished');
}
