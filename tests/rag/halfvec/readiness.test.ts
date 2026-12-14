import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { HALFVEC_READY_TTL_MS, dropHalfvecReady, halfvecReadiness, halfvecReady, resetHalfvecReadyForTests } from '@/lib/rag/halfvec/readiness';

const TENANT = 's:default';

function client(answer: () => Promise<RpcResponse> | RpcResponse) {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const c: RpcClient = {
    rpc(fn, args) {
      let signal: AbortSignal | undefined;
      const request: RpcRequest = {
        abortSignal(next) {
          signal = next;
          return request;
        },
        then(onFulfilled, onRejected) {
          calls.push({ fn, args });
          if (signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError')).then(onFulfilled, onRejected);
          return Promise.resolve().then(answer).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  return { client: c, calls };
}

const row = (status: string, indexValid: boolean): RpcResponse => ({
  data: [{ status, enabled_at: null, converted_at: null, ready_at: null, disabled_at: null, index_valid: indexValid }],
  error: null,
});

beforeEach(() => resetHalfvecReadyForTests());
afterEach(() => {
  resetHalfvecReadyForTests();
  vi.restoreAllMocks();
});

describe('halfvecReady (VEC-05)', () => {
  it('is ready only for status ready with a valid copy index', async () => {
    expect(await halfvecReady(client(() => row('ready', true)).client, TENANT, 0)).toBe(true);
    for (const [status, valid] of [['ready', false], ['converting', true], ['disabled', true], ['absent', true]] as const) {
      resetHalfvecReadyForTests();
      expect(await halfvecReady(client(() => row(status, valid)).client, TENANT, 0)).toBe(false);
    }
  });

  it('sends the tenant key to rag_halfvec_status', async () => {
    const fake = client(() => row('ready', true));
    await halfvecReady(fake.client, TENANT, 0);
    expect(fake.calls).toEqual([{ fn: 'rag_halfvec_status', args: { p_tenant_key: TENANT } }]);
  });

  it.each([
    ['an RPC error', () => ({ data: null, error: { message: 'boom', code: 'XX000' } })],
    ['a missing function', () => ({ data: null, error: { message: 'Could not find the function', code: 'PGRST202' } })],
    ['a rejected call', () => Promise.reject(new Error('network'))],
    ['an empty answer', () => ({ data: [], error: null })],
  ])('reads %s as not ready and caches it', async (_name, answer) => {
    const fake = client(answer as () => Promise<RpcResponse> | RpcResponse);
    expect(await halfvecReady(fake.client, TENANT, 0)).toBe(false);
    expect(await halfvecReady(fake.client, TENANT, 1)).toBe(false);
    expect(fake.calls).toHaveLength(1);
  });

  it('does not cache an aborted read', async () => {
    const controller = new AbortController();
    controller.abort();
    const fake = client(() => row('ready', true));
    expect(await halfvecReady(fake.client, TENANT, 0, controller.signal)).toBe(false);
    expect(await halfvecReady(fake.client, TENANT, 1)).toBe(true);
    expect(fake.calls).toHaveLength(2);
  });

  it('reuses an answer within the TTL, reads again after it, and dropHalfvecReady forces a new read', async () => {
    let status = 'ready';
    const fake = client(() => row(status, true));
    expect(await halfvecReady(fake.client, TENANT, 0)).toBe(true);
    status = 'converting';
    expect(await halfvecReady(fake.client, TENANT, HALFVEC_READY_TTL_MS - 1)).toBe(true);
    expect(fake.calls).toHaveLength(1);
    expect(await halfvecReady(fake.client, TENANT, HALFVEC_READY_TTL_MS)).toBe(false);
    expect(fake.calls).toHaveLength(2);
    status = 'ready';
    dropHalfvecReady(TENANT);
    expect(await halfvecReady(fake.client, TENANT, HALFVEC_READY_TTL_MS + 1)).toBe(true);
    expect(fake.calls).toHaveLength(3);
  });

  // 12-13 S12-4 legal: a failed read served float4 with no log line and no trace mark. It still serves float4, now visibly.
  it.each([
    ['an RPC error', () => ({ data: null, error: { message: 'boom secret text', code: 'PGRST202' } }), 'rpc_error', 'PGRST202'],
    ['a rejected call', () => Promise.reject(Object.assign(new Error('network secret text'), { code: 'ECONNRESET' })), 'rpc_threw', 'ECONNRESET'],
    ['an empty answer', () => ({ data: [], error: null }), 'invalid_reply', null],
  ])('names %s with a reason and logs one [RAG Halfvec] line with codes only', async (_name, answer, reason, errorCode) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fake = client(answer as () => Promise<RpcResponse> | RpcResponse);
    expect(await halfvecReadiness(fake.client, TENANT, 0)).toEqual({ ready: false, reason });
    expect(await halfvecReadiness(fake.client, TENANT, 1)).toEqual({ ready: false, reason });
    expect(warn).toHaveBeenCalledTimes(1);
    const [line, data] = warn.mock.calls[0] as [string, Record<string, unknown>];
    expect(line).toBe('[RAG Halfvec] readiness read failed; float4 serves');
    expect(Object.keys(data).sort()).toEqual(['code', 'error_code', 'tenant']);
    expect(data).toMatchObject({ code: reason, error_code: errorCode });
    expect(data.tenant).toMatch(/^[0-9a-f]{12}$/);
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/secret|s:default/);
  });

  it('logs nothing for a ready or a not-ready answer', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await halfvecReadiness(client(() => row('ready', true)).client, TENANT, 0)).toEqual({ ready: true, reason: 'ready' });
    resetHalfvecReadyForTests();
    expect(await halfvecReadiness(client(() => row('converting', true)).client, TENANT, 0)).toEqual({ ready: false, reason: 'not_ready' });
    expect(warn).not.toHaveBeenCalled();
  });
});
