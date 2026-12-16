import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runRetrieval } from '@/lib/rag';
import { resetRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { mintScope, type TenantScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

// Migration 1046: the search RPCs carry statement_timeout = '15s', so a search the app has abandoned is cancelled in Postgres with
// SQLSTATE 57014. The app must read that as a knowledge-base failure (status error), never as "no documents" (status empty), so strict
// mode streams "knowledge base temporarily unavailable" and not "information not available" (AGENTS.md section 14).

const TIMEOUT = { message: 'canceling statement due to statement timeout', code: '57014' };

function timingOutRpc(failing: ReadonlySet<string>): { client: RpcClient; calls: string[] } {
  const calls: string[] = [];
  const client: RpcClient = {
    rpc(fn: string): RpcRequest {
      const request: RpcRequest = {
        abortSignal: () => request,
        then(onFulfilled, onRejected) {
          calls.push(fn);
          const response: RpcResponse = failing.has(fn) ? { data: null, error: TIMEOUT } : { data: [], error: null };
          return Promise.resolve(response).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  return { client, calls };
}

async function run(scope: TenantScope, env: Record<string, string>, failing: string[]) {
  resetActiveChunkingProfilesForTests();
  resetRetrievalBackendForTests();
  const rpc = timingOutRpc(new Set(failing));
  installDeps({ embedder: fakeEmbedder().embedder, searchRpc: rpc.client, ragEnv: () => env });
  if (env.RAG_PIPELINE === 'v2') await verifyV2Startup();
  const collector = createTraceCollector({ profile: 'chat', tenantKey: 's:default' });
  const result = await runRetrieval({
    scope,
    query: 'neutral sample question about the gateway',
    profile: 'chat',
    options: { ragMode: 'strict', webSearchEnabled: false },
    signal: new AbortController().signal,
    trace: collector,
  });
  return { result, calls: rpc.calls };
}

describe('a statement timeout (57014) on a search RPC is a knowledge-base failure, never an empty result', () => {
  beforeEach(() => {
    uninstallDeps();
    resetV2StartupForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    vi.restoreAllMocks();
  });

  it('legacy single-tenant: match_document_chunks 57014 -> status error, reason backend_error', async () => {
    const { result, calls } = await run(mintScope('single', null, null), { RAG_PIPELINE: 'legacy' }, ['match_document_chunks']);
    expect(calls).toContain('match_document_chunks');
    expect(result.status).toBe('error');
    expect(result.reason).toBe('backend_error');
    expect(result.usedDocuments).toEqual([]);
  });

  it('legacy multi-tenant: match_documents_by_workspace 57014 -> status error, reason backend_error', async () => {
    const scope = mintScope('org', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222');
    const { result, calls } = await run(scope, { RAG_PIPELINE: 'legacy' }, ['match_documents_by_workspace']);
    expect(calls).toContain('match_documents_by_workspace');
    expect(result.status).toBe('error');
    expect(result.reason).toBe('backend_error');
  });

  it('v2: hybrid_search_chunks 57014 -> status error, reason backend_error', async () => {
    const { result, calls } = await run(
      mintScope('single', null, null),
      { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_RERANKER: 'none', RAG_SUPPORTED_LANGUAGES: 'en', RAG_PRIMARY_LANGUAGE: 'en' },
      ['hybrid_search_chunks'],
    );
    expect(calls).toContain('hybrid_search_chunks');
    expect(result.status).toBe('error');
    expect(result.reason).toBe('backend_error');
    expect(result.usedDocuments).toEqual([]);
  });

  it('control: the same calls answering with no rows stay empty, so only the timeout turns into error', async () => {
    const { result } = await run(
      mintScope('single', null, null),
      { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_RERANKER: 'none', RAG_SUPPORTED_LANGUAGES: 'en', RAG_PRIMARY_LANGUAGE: 'en' },
      [],
    );
    expect(result.status).toBe('empty');
  });
});
