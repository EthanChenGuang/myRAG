import { describe, expect, it, vi } from 'vitest';
import { confirmReconcileRun, dismissReconcileRun } from '@/lib/nango/source-sync-admin';

const RUN = '00000000-0000-4000-8000-0000000000a1';
const ACTOR = '00000000-0000-4000-8000-0000000000b1';
const OWNER = '00000000-0000-4000-8000-0000000000c1';
const CONNECTION_ROW = '00000000-0000-4000-8000-0000000000d1';

type Rpc = { fn: string; args: Record<string, unknown> };

function fakeAdmin(options: { connections: Array<Record<string, unknown>>; candidates?: string[] }) {
  const rpcs: Rpc[] = [];
  const client = {
    rpc(fn: string, args: Record<string, unknown>) {
      rpcs.push({ fn, args });
      if (fn === 'rag_source_reconcile_run_decide') {
        return Promise.resolve({
          data: [{ status: 'confirmed', connection_id: CONNECTION_ROW, owner_user_id: OWNER, tenant_key: `u:${OWNER}`, candidate_file_ids: options.candidates ?? ['file-1', 'file-2'] }],
          error: null,
        });
      }
      return Promise.resolve({ data: null, error: null });
    },
    from() {
      const builder = {
        select: () => builder,
        eq: () => builder,
        limit: () => Promise.resolve({ data: options.connections, error: null }),
      };
      return builder;
    },
  };
  return { client, rpcs };
}

describe('confirmReconcileRun and dismissReconcileRun take an injected admin client (D-06.3-23)', () => {
  it('a confirmed run whose connection cannot be read is finished with every candidate failed, never left confirmed (D-06.3-16)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client, rpcs } = fakeAdmin({ connections: [] });
    const result = await confirmReconcileRun({ runId: RUN, actorUserId: ACTOR, admin: client as never });
    expect(result).toEqual({ ok: false, reason: 'unavailable' });
    expect(rpcs.map((call) => call.fn)).toEqual(['rag_source_reconcile_run_decide', 'rag_source_reconcile_run_finish']);
    expect(rpcs[0]!.args).toEqual({ p_actor: ACTOR, p_run_id: RUN, p_decision: 'confirm' });
    expect(rpcs[1]!.args).toEqual({ p_run_id: RUN, p_removed: 0, p_failed: 2 });
  });

  it('a run with no candidates and an unreadable connection still records one failure, so the connection never reads ok', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client, rpcs } = fakeAdmin({ connections: [], candidates: [] });
    await confirmReconcileRun({ runId: RUN, actorUserId: ACTOR, admin: client as never });
    expect(rpcs[1]!.args).toEqual({ p_run_id: RUN, p_removed: 0, p_failed: 1 });
  });

  it('dismiss sends the decision on the injected client', async () => {
    const { client, rpcs } = fakeAdmin({ connections: [] });
    await dismissReconcileRun({ runId: RUN, actorUserId: ACTOR, admin: client as never });
    expect(rpcs[0]).toEqual({ fn: 'rag_source_reconcile_run_decide', args: { p_actor: ACTOR, p_run_id: RUN, p_decision: 'dismiss' } });
  });
});
