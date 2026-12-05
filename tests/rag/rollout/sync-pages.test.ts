import { describe, expect, it } from 'vitest';
import { drainRolloutRebuildSync, hasMorePage } from '@/lib/rag/rollout/sync-pages';

// 1032: a rebuild rollout applies one page per action; the caller continues with rag_rollout_rebuild_sync_page until no page says more.
describe('rollout rebuild sync pages', () => {
  it('reads the more row and nothing else', () => {
    expect(hasMorePage([{ document_id: null, tenant_key: null, outcome: 'more' }])).toBe(true);
    expect(hasMorePage([{ document_id: 'x', tenant_key: 's:default', outcome: 'published' }])).toBe(false);
    expect(hasMorePage([])).toBe(false);
    expect(hasMorePage(null)).toBe(false);
  });

  it('calls the sync page until a page answers without more', async () => {
    const pages: unknown[] = [[{ outcome: 'published' }, { outcome: 'more' }], [{ outcome: 'restored' }, { outcome: 'more' }], [{ outcome: 'published' }]];
    const calls: Array<[string, Record<string, unknown>]> = [];
    const count = await drainRolloutRebuildSync(async (fn, args) => {
      calls.push([fn, args]);
      return pages.shift() ?? [];
    }, '00000000-0000-4000-8000-0000000000r1');
    expect(count).toBe(3);
    expect(calls).toEqual(Array.from({ length: 3 }, () => ['rag_rollout_rebuild_sync_page', { p_rollout_id: '00000000-0000-4000-8000-0000000000r1' }]));
  });

  it('stops after one call for another kind (no row)', async () => {
    let n = 0;
    expect(await drainRolloutRebuildSync(async () => (n += 1, []), 'id')).toBe(1);
    expect(n).toBe(1);
  });

  it('passes a refusal through', async () => {
    await expect(drainRolloutRebuildSync(async () => Promise.reject(new Error('rollout_refused: not_found')), 'id')).rejects.toThrow(/not_found/);
  });
});
