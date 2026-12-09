import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { HALFVEC_READY_TTL_MS, dropHalfvecReady, halfvecReady, resetHalfvecReadyForTests } from '@/lib/rag/halfvec/readiness';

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
afterEach(() => resetHalfvecReadyForTests());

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
});
