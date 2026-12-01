import { describe, expect, test, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { monitor } from '@/lib/rag/ingest/backfill/run';
import { mintScope } from '@/lib/rag/tenant/scope';

const BATCH_ID = '33333333-3333-4333-8333-333333333333';
const SCOPE = mintScope('single', null, null);

type Answer = (args: Record<string, unknown>) => RpcResponse;

function fakeRpc(answers: Record<string, Answer>): { rpc: RpcClient; calls: string[] } {
  const calls: string[] = [];
  const rpc: RpcClient = {
    rpc(fn, args) {
      calls.push(fn);
      const answer = answers[fn];
      const response: RpcResponse = answer ? answer((args ?? {}) as Record<string, unknown>) : { data: null, error: { code: 'PGRST202', message: 'missing' } };
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => Promise.resolve(response).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  return { rpc, calls };
}

const batchRow: Answer = () => ({ data: [{ id: BATCH_ID, tenant_key: 's:default', spent_usd: 0, dry_run_report: {} }], error: null });
/** One ingest job stays queued: the claim functions refuse it because the budget is spent, and nothing is leased. */
const stuckProgress: Answer = () => ({ data: { spent_usd: 0, leased: 0, counts: { ingest: { ready: 3, queued: 1 } } }, error: null });

describe('the backfill monitor stops a batch whose actual cost reached its budget', () => {
  test('returns with the budget state once nothing is leased and the budget is spent, instead of waiting for the queued job', async () => {
    const { rpc } = fakeRpc({
      rag_update_ingestion_batch: batchRow,
      rag_batch_progress: stuckProgress,
      rag_batch_budget_state: () => ({ data: { budget_usd: 0.1, actual_usd: 0.256, status: 'running', exhausted: true }, error: null }),
    });
    const sleep = vi.fn(async () => undefined);
    const progress = await monitor({ id: BATCH_ID, scope: SCOPE }, { rpc, signal: new AbortController().signal, sleep, timeoutMs: 200, budgetStop: true });
    expect(progress.budgetStop).toEqual({ budgetUsd: 0.1, actualUsd: 0.256, exhausted: true });
    expect(sleep).not.toHaveBeenCalled();
  });

  test('keeps waiting while a job is leased, and reads no budget state then', async () => {
    let round = 0;
    const { rpc, calls } = fakeRpc({
      rag_update_ingestion_batch: batchRow,
      rag_batch_progress: () => {
        round += 1;
        return round < 3
          ? { data: { spent_usd: 0, leased: 1, counts: { ingest: { embedding: 1 } } }, error: null }
          : { data: { spent_usd: 0, leased: 0, counts: { ingest: { ready: 1 } } }, error: null };
      },
      rag_batch_budget_state: () => ({ data: { budget_usd: 0.1, actual_usd: 0.2, status: 'running', exhausted: true }, error: null }),
    });
    const progress = await monitor({ id: BATCH_ID, scope: SCOPE }, { rpc, signal: new AbortController().signal, sleep: async () => undefined, budgetStop: true });
    expect(progress.budgetStop).toBeUndefined();
    expect(calls.filter((fn) => fn === 'rag_batch_budget_state')).toEqual([]);
  });

  test('without budgetStop (the sample rounds) the budget state is never read', async () => {
    const { rpc, calls } = fakeRpc({ rag_update_ingestion_batch: batchRow, rag_batch_progress: stuckProgress });
    const progress = await monitor({ id: BATCH_ID, scope: SCOPE }, { rpc, signal: new AbortController().signal, sleep: async () => undefined, timeoutMs: 0 });
    expect(progress.budgetStop).toBeUndefined();
    expect(calls).not.toContain('rag_batch_budget_state');
  });

  test('a database without migration 0428 warns once and monitors as before', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let round = 0;
    const { rpc } = fakeRpc({
      rag_update_ingestion_batch: batchRow,
      rag_batch_progress: () => {
        round += 1;
        return round < 3 ? stuckProgress({}) : { data: { spent_usd: 0, leased: 0, counts: { ingest: { ready: 4 } } }, error: null };
      },
    });
    const progress = await monitor({ id: BATCH_ID, scope: SCOPE }, { rpc, signal: new AbortController().signal, sleep: async () => undefined, budgetStop: true });
    expect(progress.budgetStop).toBeUndefined();
    expect(warn.mock.calls.filter(([line]) => String(line).includes('budget state unavailable'))).toHaveLength(1);
    warn.mockRestore();
  });
});
