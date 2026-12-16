// D-47 (debug d47-recheck-version-scope): with RAG_SOURCE_RECHECK=true a non-current version scope keeps the superseded hits it admits.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { BackendLegs, BackendSearchRequest, RetrievalBackend, RetrievalFilterInput } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { Profile } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { recheckVersionScope, runSearchStages } from '@/lib/rag/v2/stages/search';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const RECHECK_RPC = 'rag_source_recheck';
const ON = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true', RAG_SOURCE_RECHECK: 'true' };

function config(env: Record<string, string>): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

interface Harness {
  requests: BackendSearchRequest[];
  rpcCalls: Array<{ fn: string; args: Record<string, unknown> }>;
}

function harness(env: Record<string, string>, options: { capable?: boolean } = {}): Harness {
  const requests: BackendSearchRequest[] = [];
  const rpcCalls: Harness['rpcCalls'] = [];
  const legs: BackendLegs = {
    dense: [hit('current', { rank: 1, similarity: 0.8 })],
    lexical: [hit('current', { rank: 1, lexicalScore: 1 }), hit('older', { rank: 2, lexicalScore: 0.9, isCurrent: false, documentVersion: 1 })],
  };
  const backend: RetrievalBackend = {
    id: options.capable === false ? 'qdrant' : 'pgvector',
    ...(options.capable === false ? {} : { capabilities: { versionScope: true, identifierFilter: true } }),
    search: async (req) => {
      requests.push(req);
      return legs;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  const rpc: RpcClient = {
    rpc(fn, args): RpcRequest {
      rpcCalls.push({ fn, args: (args ?? {}) as Record<string, unknown> });
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          let data: unknown[] = [];
          if (fn === RECHECK_RPC) {
            const mode = (args?.p_version_scope as { mode?: string } | undefined)?.mode;
            const ids = (args?.p_chunk_ids as string[] | undefined) ?? [];
            data = ids.filter((id) => id !== 'older' || mode === 'all' || mode === 'range').map((chunk_id) => ({ chunk_id }));
          }
          return Promise.resolve({ data, error: null } as RpcResponse).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  installDeps({ embedder: fakeEmbedder().embedder, adminClient: adminWithRpc(rpc, fakeAssemblyAdmin()), ragEnv: () => env });
  setRetrievalBackendForTests(backend);
  return { requests, rpcCalls };
}

async function run(env: Record<string, string>, profile: Profile, retrievalFilters?: RetrievalFilterInput, query = 'synthetic question FT-2025-00417') {
  const cfg = config(env);
  await verifyV2Startup();
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const output = await runSearchStages({
    input: { scope, query, profile, signal: new AbortController().signal, ...(retrievalFilters ? { retrievalFilters } : {}) },
    scope,
    config: cfg,
    profile,
    params: effectiveRetrievalParams(profile === 'eval' ? 'eval' : profile, cfg, null),
    embedding: { vector: [0.1, 0.2], profile: null },
    signal: new AbortController().signal,
    collector,
  });
  const recheck = collector.stages().find((row) => row.name === 'source_recheck');
  return { output, recheck };
}

describe('runSearchStages source recheck under a version scope (D-47)', () => {
  beforeEach(() => {
    uninstallDeps();
    resetRagConfigForTests();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRagConfigForTests();
    resetV2StartupForTests();
    vi.restoreAllMocks();
  });

  const recheckCalls = (h: Harness) => h.rpcCalls.filter((call) => call.fn === RECHECK_RPC);
  const ids = (output: { fusedHits: Array<{ hit: { chunkId: string } }> }) => output.fusedHits.map((row) => row.hit.chunkId).sort();

  it('a default request sends the recheck no version scope argument', async () => {
    const h = harness(ON);
    const { output, recheck } = await run(ON, 'chat');
    expect(recheckCalls(h).length).toBeGreaterThan(0);
    for (const call of recheckCalls(h)) expect('p_version_scope' in call.args).toBe(false);
    expect(recheck?.status).toBe('ok');
    expect(ids(output)).toEqual(['current']);
  });

  it('versions all: the recheck receives the scope and keeps the superseded hit', async () => {
    const h = harness(ON);
    const { output, recheck } = await run(ON, 'chat', { versionScope: 'all' });
    for (const call of recheckCalls(h)) expect(call.args.p_version_scope).toEqual({ mode: 'all' });
    expect(recheck?.counts).toMatchObject({ stale_index_drop: 0 });
    expect(ids(output)).toEqual(['current', 'older']);
  });

  it('a date range: the recheck receives the range and keeps the superseded hit', async () => {
    const h = harness(ON);
    const { output } = await run(ON, 'eval', { versionScope: { from: '2026-01-01', to: '2026-06-30' } });
    for (const call of recheckCalls(h)) expect(call.args.p_version_scope).toEqual({ mode: 'range', from: '2026-01-01', to: '2026-06-30' });
    expect(ids(output)).toEqual(['current', 'older']);
  });

  it('a scope that is not honoured (RAG_VERSION_SCOPE off) sends no scope and drops the superseded hit', async () => {
    const env = { ...ON, RAG_VERSION_SCOPE: 'false' };
    const h = harness(env);
    const { output } = await run(env, 'chat', { versionScope: 'all' });
    for (const call of recheckCalls(h)) expect('p_version_scope' in call.args).toBe(false);
    expect(ids(output)).toEqual(['current']);
  });
});

describe('recheckVersionScope (D-47)', () => {
  it('none, one shared scope, or all when sub-questions differ', () => {
    expect(recheckVersionScope(undefined, [undefined, 'current'])).toBeUndefined();
    expect(recheckVersionScope({ from: '2026-01-01' }, [{ from: '2026-01-01' }])).toEqual({ from: '2026-01-01' });
    expect(recheckVersionScope(undefined, [undefined, { to: '2025-12-31' }])).toEqual({ to: '2025-12-31' });
    expect(recheckVersionScope(undefined, [{ to: '2025-12-31' }, { from: '2026-01-01' }])).toBe('all');
  });
});
