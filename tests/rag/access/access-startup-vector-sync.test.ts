import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import type { RpcClient, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { resetRagConfigForTests } from '@/lib/rag/config';
import { resetRagDepsForTests } from '@/lib/rag/deps';
import { resetAccessStartupForTests, verifyAccessGroupsStartup, type AccessStartupDeps } from '@/lib/rag/tenant/access-startup';

// Plan 07-54 (IW-2): with RAG_DOC_ACCESS_GROUPS=on the startup check also asks rag_vector_sync_access_readiness (0748).

interface Call {
  fn: string;
  args: Record<string, unknown>;
}

const RPC = 'rag_vector_sync_access_readiness';
const DRIFT: RpcResponse = {
  data: [{ ready: false, reasons: ['trigger_ignores_access_groups'], objects: ['rag_vector_sync_documents_update'] }],
  error: null,
};
const READY: RpcResponse = { data: [{ ready: true, reasons: [], objects: [] }], error: null };
const MISSING: RpcResponse = { data: null, error: { message: 'Could not find the function', code: 'PGRST202' } };

let calls: Call[];
let flag: boolean;
let warnSpy: MockInstance<typeof console.warn>;
let errorSpy: MockInstance<typeof console.error>;

function client(syncReadiness: RpcResponse): RpcClient {
  return {
    rpc(fn, args) {
      const call = { fn, args };
      calls.push(call);
      const answer = (): RpcResponse => {
        if (fn === 'rag_access_set_enforced') {
          flag = args.p_enforced as boolean;
          return { data: flag, error: null };
        }
        if (fn === 'rag_access_enforced') return { data: flag, error: null };
        if (fn === 'rag_access_readiness') return READY;
        if (fn === 'rag_access_groups_drift') return { data: [], error: null };
        if (fn === RPC) return syncReadiness;
        return { data: null, error: { message: 'unexpected' } };
      };
      const request = {
        abortSignal: () => request,
        then: (ok: (value: RpcResponse) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve().then(answer).then(ok, bad),
      };
      return request as ReturnType<RpcClient['rpc']>;
    },
  };
}

function deps(syncReadiness: RpcResponse, env: Record<string, string>): Partial<AccessStartupDeps> {
  return {
    ragEnv: () => ({ RAG_DOC_ACCESS_GROUPS: 'on', ...env }),
    adminClient: () => client(syncReadiness),
    backendCapabilities: () => ({ accessFilter: true }),
    now: () => 42,
  };
}

const EXTERNAL = { RAG_PIPELINE: 'v2', RAG_RETRIEVAL_BACKEND: 'qdrant' };
const EXTERNAL_VOICE = { RAG_PIPELINE: 'v2', RAG_RETRIEVAL_BACKEND_VOICE: 'weaviate' };

function logged(): string {
  return [...warnSpy.mock.calls, ...errorSpy.mock.calls].map((call) => call.map((arg) => JSON.stringify(arg)).join(' ')).join('\n');
}

beforeEach(() => {
  calls = [];
  flag = false;
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  resetAccessStartupForTests();
});

afterEach(() => {
  vi.restoreAllMocks();
  resetAccessStartupForTests();
  resetRagDepsForTests();
  resetRagConfigForTests();
});

describe('access startup: vector sync access readiness', () => {
  test('external backend, ready: verdict ready', async () => {
    const verdict = await verifyAccessGroupsStartup(deps(READY, EXTERNAL));
    expect(calls.map((c) => c.fn)).toContain(RPC);
    expect(verdict).toMatchObject({ status: 'ready', reasons: [], objects: [] });
  });

  test('external backend (chat or voice), not ready: not_ready with the reason and objects, one log line with codes and names', async () => {
    for (const env of [EXTERNAL, EXTERNAL_VOICE]) {
      resetAccessStartupForTests();
      errorSpy.mockClear();
      const verdict = await verifyAccessGroupsStartup(deps(DRIFT, env));
      expect(verdict.status).toBe('not_ready');
      expect(verdict.reasons).toEqual(['vector_sync_access_not_ready', 'trigger_ignores_access_groups']);
      expect(verdict.objects).toEqual(['rag_vector_sync_documents_update']);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(String(errorSpy.mock.calls[0]![0])).toMatch(/^\[RAG Access\] /);
    }
  });

  test('external backend, function missing: fails closed with vector_sync_readiness_unavailable', async () => {
    const verdict = await verifyAccessGroupsStartup(deps(MISSING, EXTERNAL));
    expect(verdict.status).toBe('not_ready');
    expect(verdict.reasons).toEqual(['vector_sync_readiness_unavailable']);
  });

  test('external backend, any other error or a timeout also fails closed', async () => {
    const verdict = await verifyAccessGroupsStartup(deps({ data: null, error: { message: 'boom', code: 'XX000' } }, EXTERNAL));
    expect(verdict.reasons).toEqual(['vector_sync_readiness_unavailable']);
  });

  test('pgvector only, not ready: one warning, verdict unchanged', async () => {
    const verdict = await verifyAccessGroupsStartup(deps(DRIFT, { RAG_PIPELINE: 'v2' }));
    expect(verdict).toMatchObject({ status: 'ready', reasons: [], objects: [] });
    expect(warnSpy.mock.calls.filter((c) => String(c[0]).includes('vector_sync_access_not_ready'))).toHaveLength(1);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  test('legacy pipeline with an external backend named: the backend is not effective, so one warning and the verdict unchanged', async () => {
    const verdict = await verifyAccessGroupsStartup(deps(DRIFT, { RAG_PIPELINE: 'legacy', RAG_RETRIEVAL_BACKEND: 'qdrant' }));
    expect(verdict).toMatchObject({ status: 'ready', reasons: [] });
    expect(warnSpy.mock.calls.filter((c) => String(c[0]).includes('vector_sync_access_not_ready'))).toHaveLength(1);
  });

  test('pgvector only, function missing: verdict unchanged and no log', async () => {
    const verdict = await verifyAccessGroupsStartup(deps(MISSING, {}));
    expect(verdict).toMatchObject({ status: 'ready', reasons: [] });
    expect(logged()).toBe('');
  });

  test('switch off: the function is never called and the verdict and logs equal today', async () => {
    const verdict = await verifyAccessGroupsStartup({ ...deps(DRIFT, EXTERNAL), ragEnv: () => ({ RAG_DOC_ACCESS_GROUPS: 'off', ...EXTERNAL }) });
    // 04.3 review H3: a switch-off startup only reads the flag; it never writes it.
    expect(calls.map((c) => c.fn)).toEqual(['rag_access_enforced']);
    expect(verdict).toMatchObject({ status: 'off', reasons: [], objects: [], checkedAt: 42 });
    expect(logged()).toBe('');
  });

  test('an injected externalBackendEffective overrides the config', async () => {
    const verdict = await verifyAccessGroupsStartup({ ...deps(DRIFT, {}), externalBackendEffective: () => true });
    expect(verdict.reasons).toContain('vector_sync_access_not_ready');
  });

  test('reason and object values outside [a-z0-9_] are dropped', async () => {
    const odd: RpcResponse = { data: [{ ready: false, reasons: ['column_missing', 'Bad Code!'], objects: ['documents', 'x; drop'] }], error: null };
    const verdict = await verifyAccessGroupsStartup(deps(odd, EXTERNAL));
    expect(verdict.reasons).toEqual(['vector_sync_access_not_ready', 'column_missing']);
    expect(verdict.objects).toEqual(['documents']);
  });
});

describe('external backend build failure', () => {
  test('a backend that fails to build gets its own reason code, not startup_failed, and retrieval stays blocked', async () => {
    const result = await verifyAccessGroupsStartup({
      ...deps(READY, EXTERNAL),
      backendCapabilities: () => {
        throw new Error('qdrant url missing');
      },
    });
    expect(result.status).toBe('not_ready');
    expect(result.reasons).toContain('backend_build_failed');
    expect(result.reasons).not.toContain('startup_failed');
    expect(logged()).not.toContain('qdrant url missing');
  });

  test('a rejected capabilities promise is reported the same way', async () => {
    const result = await verifyAccessGroupsStartup({
      ...deps(READY, EXTERNAL),
      backendCapabilities: () => Promise.reject(new Error('weaviate host missing')),
    });
    expect(result.status).toBe('not_ready');
    expect(result.reasons).toEqual(['backend_build_failed']);
  });
});
