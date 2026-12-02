import { afterEach, describe, expect, test, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { runAndMonitor } from '@/lib/rag/ingest/backfill/orchestrate';
import { MONITOR_READ_RETRY_DELAYS_MS, monitor } from '@/lib/rag/ingest/backfill/run';
import type { RunnerHandle } from '@/lib/rag/ingest/backfill/runners';
import { mintScope } from '@/lib/rag/tenant/scope';

const BATCH_ID = '44444444-4444-4444-8444-444444444444';
const SCOPE = mintScope('single', null, null);
const BATCH = { id: BATCH_ID, scope: SCOPE };

type Answer = () => RpcResponse;

function fakeRpc(answers: Record<string, Answer>): { rpc: RpcClient; calls: string[] } {
  const calls: string[] = [];
  const rpc: RpcClient = {
    rpc(fn) {
      calls.push(fn);
      const answer = answers[fn];
      const response: RpcResponse = answer ? answer() : { data: null, error: { code: 'PGRST202', message: 'missing' } };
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
const schemaCacheError: RpcResponse = { data: null, error: { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.' } };
const done: RpcResponse = { data: { spent_usd: 0, leased: 0, counts: { ingest: { ready: 2 } } }, error: null };

function progressSequence(responses: RpcResponse[]): Answer {
  let i = 0;
  return () => responses[Math.min(i++, responses.length - 1)];
}

afterEach(() => vi.restoreAllMocks());

describe('the backfill monitor retries a transient rag_batch_progress failure', () => {
  test('two transient failures are retried with backoff and monitoring carries on', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rpc, calls } = fakeRpc({ rag_update_ingestion_batch: batchRow, rag_batch_progress: progressSequence([schemaCacheError, schemaCacheError, done]) });
    const sleep = vi.fn(async () => undefined);
    const progress = await monitor(BATCH, { rpc, signal: new AbortController().signal, sleep });
    expect(progress.counts.ingest).toEqual({ ready: 2 });
    expect(calls.filter((fn) => fn === 'rag_batch_progress')).toHaveLength(3);
    expect(sleep.mock.calls.map((c) => (c as unknown[])[0])).toEqual([1_000, 2_000]);
    expect(warn).toHaveBeenCalledTimes(2);
    const [line, fields] = warn.mock.calls[0] as [string, Record<string, unknown>];
    expect(line).toMatch(/^\[Ingest\] rag_batch_progress read failed; retrying$/);
    expect(fields).toEqual({ batchId: BATCH_ID, errorClass: 'rpc_PGRST002', attempt: 1, of: 5 });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('schema cache');
  });

  test('gives up after five attempts with a clear error naming the error class', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rpc, calls } = fakeRpc({ rag_update_ingestion_batch: batchRow, rag_batch_progress: () => schemaCacheError });
    const sleep = vi.fn(async () => undefined);
    await expect(monitor(BATCH, { rpc, signal: new AbortController().signal, sleep })).rejects.toThrow(
      '[Backfill] rag_batch_progress failed after 5 attempts (rpc_PGRST002)',
    );
    expect(calls.filter((fn) => fn === 'rag_batch_progress')).toHaveLength(5);
    expect(sleep.mock.calls.map((c) => (c as unknown[])[0])).toEqual([...MONITOR_READ_RETRY_DELAYS_MS]);
  });

  test('a permanent error (refused grant) is not retried', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rpc, calls } = fakeRpc({
      rag_update_ingestion_batch: batchRow,
      rag_batch_progress: () => ({ data: null, error: { code: '42501', message: 'permission denied' } }),
    });
    await expect(monitor(BATCH, { rpc, signal: new AbortController().signal, sleep: async () => undefined })).rejects.toThrow('after 1 attempt (rpc_42501)');
    expect(calls.filter((fn) => fn === 'rag_batch_progress')).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  test('an abort during the backoff stops at once, without further reads', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const controller = new AbortController();
    const { rpc, calls } = fakeRpc({ rag_update_ingestion_batch: batchRow, rag_batch_progress: () => schemaCacheError });
    const sleep = vi.fn(async (_ms: number, signal: AbortSignal) => {
      controller.abort(new Error('interrupted'));
      signal.throwIfAborted();
    });
    await expect(monitor(BATCH, { rpc, signal: controller.signal, sleep })).rejects.toThrow('interrupted');
    expect(calls.filter((fn) => fn === 'rag_batch_progress')).toHaveLength(1);
  });
});

describe('a monitoring failure does not stop a running Ray runner', () => {
  function rayHandle(): { handle: RunnerHandle; stop: ReturnType<typeof vi.fn>; exit: (code: number) => void } {
    let exit: (code: number) => void = () => undefined;
    const doneP = new Promise<{ exitCode: number | null }>((resolve) => {
      exit = (code) => resolve({ exitCode: code });
    });
    const stop = vi.fn();
    return { handle: { runner: 'ray', done: doneP, stop }, stop, exit: (code) => exit(code) };
  }

  test('waits for the runner to exit before rethrowing, and only then stops it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rpc } = fakeRpc({ rag_update_ingestion_batch: batchRow, rag_batch_progress: () => schemaCacheError });
    const ray = rayHandle();
    const err: string[] = [];
    let settled = false;
    const run = runAndMonitor({
      rpc,
      batch: BATCH,
      runner: 'ray',
      deps: {
        rpc,
        signal: new AbortController().signal,
        io: { out: () => undefined, err: (line) => err.push(line) },
        startRunner: () => ray.handle,
        monitorIntervalMs: 10,
        monitorReadRetryDelaysMs: [0, 0, 0, 0],
      },
    }).finally(() => {
      settled = true;
    });
    const outcome = expect(run).rejects.toThrow('rag_batch_progress failed after 5 attempts');
    await new Promise((r) => setTimeout(r, 50));
    expect(settled).toBe(false);
    expect(ray.stop).not.toHaveBeenCalled();
    expect(err.join('\n')).toContain('the Ray runner keeps running until it exits');
    ray.exit(0);
    await outcome;
  });

  test('Ctrl-C while waiting stops the runner as before', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rpc } = fakeRpc({ rag_update_ingestion_batch: batchRow, rag_batch_progress: () => schemaCacheError });
    const ray = rayHandle();
    const controller = new AbortController();
    const run = runAndMonitor({
      rpc,
      batch: BATCH,
      runner: 'ray',
      deps: {
        rpc,
        signal: controller.signal,
        io: { out: () => undefined, err: () => undefined },
        startRunner: () => ray.handle,
        monitorReadRetryDelaysMs: [0, 0, 0, 0],
      },
    });
    const outcome = expect(run).rejects.toThrow();
    await new Promise((r) => setTimeout(r, 50));
    controller.abort(new Error('interrupted'));
    await outcome;
    expect(ray.stop).toHaveBeenCalled();
  });
});
