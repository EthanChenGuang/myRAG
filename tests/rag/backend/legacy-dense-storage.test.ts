import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LEGACY_DENSE_STORAGE_HALFVEC,
  LEGACY_DENSE_STORAGE_UNAVAILABLE,
  legacyDenseStorageCode,
  RetrievalBackendError,
  searchByEmbedding,
  type RpcClient,
  type RpcRequest,
  type RpcResponse,
} from '@/lib/rag/backend/supabase-rpc';
import type { DenseStorageOutcome } from '@/lib/rag/backend/types';
import { resetHalfvecReadyForTests } from '@/lib/rag/halfvec/readiness';
import type { ScopeAccessFilter } from '@/lib/rag/tenant/access-filter';
import { mintScope, type TenantScope } from '@/lib/rag/tenant/scope';
import { DENSE_STORAGE_HALFVEC, DENSE_STORAGE_UNAVAILABLE } from '@/lib/rag/v2/stages/search';

// Phase 12 plan 12-08 (VEC-05, D-19): the legacy dense RPCs with the storage choice, the readiness read, the one retry and the outcome.
const USER = '00000000-0000-4000-8000-0000000000a1';
const ORG = '00000000-0000-4000-8000-0000000000c1';
const VECTOR = [0.1, 0.2, 0.3];

type Handler = (_args: Record<string, unknown>) => RpcResponse;
interface Call {
  fn: string;
  args: Record<string, unknown>;
}

function fakeClient(handlers: Record<string, Handler>) {
  const calls: Call[] = [];
  const client: RpcClient = {
    rpc(fn, args) {
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          calls.push({ fn, args });
          const handler = handlers[fn];
          const answer = handler ? handler(args) : { data: null, error: { message: 'no handler', code: 'PGRST202' } };
          return Promise.resolve(answer).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  return { client, calls };
}

const SINGLE_ROW = { chunk_id: 'c1', document_id: 'd1', content: 'synthetic body', similarity: 0.8, metadata: {} };
const WORKSPACE_ROW = { id: 'c1', document_id: 'd1', content: 'synthetic body', similarity: 0.8, metadata: {} };
const rowsFor = (fn: string): Handler => () => ({ data: [fn === 'match_document_chunks' ? SINGLE_ROW : WORKSPACE_ROW], error: null });
const refuseHalfvec = (fn: string): Handler => (args) =>
  args.p_dense_storage === 'halfvec' ? { data: null, error: { message: 'halfvec_not_ready', code: '55000' } } : rowsFor(fn)(args);
const status = (value: string): Handler => () => ({ data: [{ status: value, index_valid: true }], error: null });

interface ModeCase {
  name: string;
  scope: () => TenantScope;
  rpc: string;
  key: string;
  /** Today's argument keys, in order, for access off. */
  todayKeys: string[];
}

const MODES: ModeCase[] = [
  {
    name: 'single-tenant',
    scope: () => mintScope('single', null, null),
    rpc: 'match_document_chunks',
    key: 's:default',
    todayKeys: ['query_embedding', 'match_count', 'similarity_threshold'],
  },
  {
    name: 'multi-tenant (personal)',
    scope: () => mintScope('personal', USER, null),
    rpc: 'match_documents_by_workspace',
    key: `u:${USER}`,
    todayKeys: ['p_org_id', 'p_user_id', 'p_query_embedding', 'p_match_count', 'p_min_similarity'],
  },
  {
    name: 'multi-tenant (organization)',
    scope: () => mintScope('org', USER, ORG),
    rpc: 'match_documents_by_workspace',
    key: `o:${ORG}`,
    todayKeys: ['p_org_id', 'p_user_id', 'p_query_embedding', 'p_match_count', 'p_min_similarity'],
  },
];

const OFF: ScopeAccessFilter = { mode: 'off' };
const KEYS: ScopeAccessFilter = { mode: 'keys', keys: ['all', 'g:00000000-0000-4000-8000-000000000099'], setHash: 'neutral-set-hash' };

async function search(
  mode: ModeCase,
  handlers: Record<string, Handler>,
  opts: { denseStorage?: 'float4' | 'halfvec'; access?: ScopeAccessFilter; profile?: { id: string; dims: number; storage: string } | null } = {},
) {
  const fake = fakeClient(handlers);
  const outcomes: DenseStorageOutcome[] = [];
  const rows = await searchByEmbedding(mode.scope(), { vector: VECTOR, profile: opts.profile ?? null }, 10, 0.5, {
    client: fake.client,
    signal: new AbortController().signal,
    access: opts.access ?? OFF,
    ...(opts.denseStorage !== undefined ? { denseStorage: opts.denseStorage } : {}),
    onDenseStorage: (outcome) => outcomes.push(outcome),
  });
  return { rows, outcomes, calls: fake.calls };
}

beforeEach(() => {
  resetHalfvecReadyForTests();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetHalfvecReadyForTests();
});

describe('legacy dense storage codes', () => {
  it('are the v2 search stage codes, unavailable winning', () => {
    expect(LEGACY_DENSE_STORAGE_HALFVEC).toBe(DENSE_STORAGE_HALFVEC);
    expect(LEGACY_DENSE_STORAGE_UNAVAILABLE).toBe(DENSE_STORAGE_UNAVAILABLE);
    expect(legacyDenseStorageCode([])).toBeUndefined();
    expect(legacyDenseStorageCode(['halfvec', 'halfvec'])).toBe('dense_storage_halfvec');
    expect(legacyDenseStorageCode(['halfvec', 'unavailable'])).toBe('dense_storage_unavailable');
  });
});

for (const mode of MODES) {
  describe(`legacy dense storage (${mode.name})`, () => {
    it('float4 or absent: today\'s arguments in today\'s order, no readiness read, no outcome', async () => {
      for (const denseStorage of [undefined, 'float4'] as const) {
        for (const access of [OFF, KEYS]) {
          const { calls, outcomes, rows } = await search(mode, { [mode.rpc]: rowsFor(mode.rpc) }, { denseStorage, access });
          expect(calls.map((call) => call.fn)).toEqual([mode.rpc]);
          const expected = access.mode === 'off' ? mode.todayKeys : [...mode.todayKeys, 'p_access_keys', 'p_access_all'];
          expect(Object.keys(calls[0]!.args)).toEqual(expected);
          expect(outcomes).toEqual([]);
          expect(rows.map((row) => row.chunk_id)).toEqual(['c1']);
        }
      }
    });

    it('halfvec and ready: p_dense_storage last, outcome halfvec', async () => {
      for (const access of [OFF, KEYS]) {
        resetHalfvecReadyForTests();
        const { calls, outcomes, rows } = await search(mode, { rag_halfvec_status: status('ready'), [mode.rpc]: rowsFor(mode.rpc) }, { denseStorage: 'halfvec', access });
        expect(calls.map((call) => call.fn)).toEqual(['rag_halfvec_status', mode.rpc]);
        expect(calls[0]!.args).toEqual({ p_tenant_key: mode.key });
        const expected = access.mode === 'off' ? mode.todayKeys : [...mode.todayKeys, 'p_access_keys', 'p_access_all'];
        expect(Object.keys(calls[1]!.args)).toEqual([...expected, 'p_dense_storage']);
        expect(calls[1]!.args.p_dense_storage).toBe('halfvec');
        expect(outcomes).toEqual(['halfvec']);
        expect(rows.map((row) => row.chunk_id)).toEqual(['c1']);
      }
    });

    it('halfvec and not ready: today\'s arguments, outcome unavailable', async () => {
      for (const state of ['converting', 'disabled', 'missing'] as const) {
        resetHalfvecReadyForTests();
        const handlers: Record<string, Handler> = { [mode.rpc]: rowsFor(mode.rpc) };
        if (state !== 'missing') handlers.rag_halfvec_status = status(state);
        const { calls, outcomes } = await search(mode, handlers, { denseStorage: 'halfvec' });
        expect(calls.map((call) => call.fn)).toEqual(['rag_halfvec_status', mode.rpc]);
        expect(Object.keys(calls[1]!.args)).toEqual(mode.todayKeys);
        expect(outcomes).toEqual(['unavailable']);
      }
    });

    it('a halfvec_not_ready answer: one more call without the argument, readiness dropped, outcome unavailable', async () => {
      const handlers = { rag_halfvec_status: status('ready'), [mode.rpc]: refuseHalfvec(mode.rpc) };
      const { calls, outcomes, rows } = await search(mode, handlers, { denseStorage: 'halfvec' });
      expect(calls.map((call) => call.fn)).toEqual(['rag_halfvec_status', mode.rpc, mode.rpc]);
      expect(calls[1]!.args.p_dense_storage).toBe('halfvec');
      expect(Object.keys(calls[2]!.args)).toEqual(mode.todayKeys);
      expect(outcomes).toEqual(['unavailable']);
      expect(rows.map((row) => row.chunk_id)).toEqual(['c1']);
      // The cached readiness was dropped: the next request reads the status again.
      const again = await search(mode, handlers, { denseStorage: 'halfvec' });
      expect(again.calls[0]!.fn).toBe('rag_halfvec_status');
    });

    it('a float4 failure after the retry is a RetrievalBackendError; no outcome is reported', async () => {
      const handlers: Record<string, Handler> = {
        rag_halfvec_status: status('ready'),
        [mode.rpc]: (args) =>
          args.p_dense_storage === 'halfvec'
            ? { data: null, error: { message: 'halfvec_not_ready', code: '55000' } }
            : { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } },
      };
      const outcomes: DenseStorageOutcome[] = [];
      const fake = fakeClient(handlers);
      await expect(
        searchByEmbedding(mode.scope(), { vector: VECTOR, profile: null }, 10, 0.5, {
          client: fake.client,
          signal: new AbortController().signal,
          access: OFF,
          denseStorage: 'halfvec',
          onDenseStorage: (outcome) => outcomes.push(outcome),
        }),
      ).rejects.toBeInstanceOf(RetrievalBackendError);
      expect(fake.calls.map((call) => call.fn)).toEqual(['rag_halfvec_status', mode.rpc, mode.rpc]);
      expect(outcomes).toEqual([]);
    });

    it('a halfvec_not_ready answer at float4 is not retried', async () => {
      const handlers: Record<string, Handler> = {
        [mode.rpc]: () => ({ data: null, error: { message: 'halfvec_not_ready', code: '55000' } }),
      };
      const fake = fakeClient(handlers);
      await expect(
        searchByEmbedding(mode.scope(), { vector: VECTOR, profile: null }, 10, 0.5, { client: fake.client, signal: new AbortController().signal, access: OFF }),
      ).rejects.toBeInstanceOf(RetrievalBackendError);
      expect(fake.calls.map((call) => call.fn)).toEqual([mode.rpc]);
    });

    it('a halfvec profile: match_chunks_by_profile unchanged, no readiness read, no outcome', async () => {
      const profile = { id: 'neutral-halfvec-profile', dims: 3, storage: 'halfvec' };
      const handlers = { match_chunks_by_profile: () => ({ data: [WORKSPACE_ROW], error: null }), rag_halfvec_status: status('ready') };
      const withSwitch = await search(mode, handlers, { denseStorage: 'halfvec', profile });
      const without = await search(mode, handlers, { profile });
      expect(withSwitch.calls.map((call) => call.fn)).toEqual(['match_chunks_by_profile']);
      expect(withSwitch.calls[0]!.args).toEqual(without.calls[0]!.args);
      expect(Object.keys(withSwitch.calls[0]!.args)).not.toContain('p_dense_storage');
      expect(withSwitch.outcomes).toEqual([]);
    });

    it('the legacy-column profile goes to the legacy RPC with the storage choice', async () => {
      const profile = { id: 'openai-3-small-1536', dims: 1536, storage: 'legacy_column' };
      const { calls, outcomes } = await search(mode, { rag_halfvec_status: status('ready'), [mode.rpc]: rowsFor(mode.rpc) }, { denseStorage: 'halfvec', profile });
      expect(calls.map((call) => call.fn)).toEqual(['rag_halfvec_status', mode.rpc]);
      expect(calls[1]!.args.p_dense_storage).toBe('halfvec');
      expect(outcomes).toEqual(['halfvec']);
    });
  });
}
