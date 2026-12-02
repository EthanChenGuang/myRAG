import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetRagConfigForTests } from '@/lib/rag/config';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { getRagDeps, resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import { runRetrieval } from '@/lib/rag';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { Profile } from '@/lib/rag/types';
import type { RetrievalCoreDelegate, RetrievalCoreReply, RetrievalCoreRequest } from '@/lib/rag/v2/python-core';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps, type FakeRpcCall } from '../helpers/pipeline-fakes';

// Phase 8 D-31: the eval-only seam is inert by default and reachable only for profile eval.

const scope = mintScope('single', null, null);
const CHUNK = '00000000-0000-4000-8000-000000000001';
const DOCUMENT = '00000000-0000-4000-8000-0000000000d1';

const FIXED_REPLY: RetrievalCoreReply = {
  fused_hits: [
    {
      hit: {
        rank: 1,
        chunk_id: CHUNK,
        document_id: DOCUMENT,
        parent_id: null,
        content: 'fixture chunk body',
        metadata: {},
        chunk_index: 0,
        section_path: [],
        chunk_kind: null,
        similarity: 0.9,
        lexical_score: null,
        doc_type: null,
        language: 'en',
        document: { filename: 'fixture.md', created_at: null, metadata: {}, content_preview: '' },
      },
      score: 1 / 61,
      ranks: { 'dense:0': 1 },
    },
  ],
  dedupe_counts: { candidates_in: 1, deduped: 0, rerank_input: 1, capped_from: 1 },
  dense_modes: ['exact'],
  stages: [
    { name: 'search', status: 'ok', started_ms: 0, ended_ms: 1, candidates_in: null, candidates_out: 1, counts: { dense: 1, lexical: 0 } },
    { name: 'fuse', status: 'ok', started_ms: 1, ended_ms: 1, candidates_in: null, candidates_out: 1 },
    {
      name: 'dedupe',
      status: 'ok',
      started_ms: 1,
      ended_ms: 2,
      candidates_in: 1,
      candidates_out: 1,
      counts: { candidates_in: 1, deduped: 0, rerank_input: 1, capped_from: 1 },
    },
  ],
  rpc_calls: 1,
};

const HYBRID_ROWS = [
  {
    leg: 'dense',
    rank: 1,
    chunk_id: CHUNK,
    document_id: DOCUMENT,
    content: 'fixture chunk body',
    metadata: null,
    chunk_index: 0,
    similarity: 0.9,
    lexical_score: null,
    doc_type: null,
    language: 'en',
    parent_id: null,
    section_path: null,
    chunk_kind: null,
    document_filename: 'fixture.md',
    document_created_at: null,
    document_metadata: null,
    document_content_preview: null,
    dense_mode: 'exact',
  },
];

let rpcCalls: FakeRpcCall[] = [];
let delegateCalls: RetrievalCoreRequest[] = [];

const fakeDelegate: RetrievalCoreDelegate = async (request) => {
  delegateCalls.push(request);
  return FIXED_REPLY;
};

function install(): void {
  resetActiveChunkingProfilesForTests();
  const rpc = fakeRpcClient({ rows: HYBRID_ROWS as never });
  rpcCalls = rpc.calls;
  installDeps({
    embedder: fakeEmbedder().embedder,
    searchRpc: rpc.client,
    ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none' }),
  });
  resetRetrievalBackendForTests();
}

async function retrieve(profile: Profile) {
  await verifyV2Startup();
  return runRetrieval({ scope, query: 'neutral sample question', profile, options: {}, signal: new AbortController().signal });
}

function hybridCalls(): number {
  return rpcCalls.filter((call) => call.fn === 'hybrid_search_chunks').length;
}

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetV2StartupForTests();
  delegateCalls = [];
  install();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRetrievalBackendForTests();
  vi.restoreAllMocks();
});

describe('Python core seam (Phase 8 D-31)', () => {
  it('without a retrievalCore an eval request reaches hybrid_search_chunks and no delegate is called', async () => {
    expect(getRagDeps().retrievalCore).toBeUndefined();
    const result = await retrieve('eval');
    expect(result.status).not.toBe('error');
    expect(hybridCalls()).toBeGreaterThan(0);
    expect(delegateCalls).toHaveLength(0);
  });

  it.each(['chat', 'embed', 'voice'] as const)('with a retrievalCore installed, profile %s never calls the delegate', async (profile) => {
    setRagDepsForTests({ retrievalCore: fakeDelegate });
    const result = await retrieve(profile);
    expect(result.status).not.toBe('error');
    expect(delegateCalls).toHaveLength(0);
    expect(hybridCalls()).toBeGreaterThan(0);
  });

  it('with a retrievalCore installed, profile eval calls the delegate once and not hybrid_search_chunks', async () => {
    setRagDepsForTests({ retrievalCore: fakeDelegate });
    const result = await retrieve('eval');
    expect(result.status).not.toBe('error');
    expect(delegateCalls).toHaveLength(1);
    expect(delegateCalls[0]!.tenant_key).toBe('s:default');
    expect(hybridCalls()).toBe(0);
    expect(result.stages.map((stage) => stage.name)).toContain('python_runtime');
  });

  it('getRagDeps().retrievalCore is undefined after resetRagDepsForTests()', () => {
    setRagDepsForTests({ retrievalCore: fakeDelegate });
    expect(getRagDeps().retrievalCore).toBe(fakeDelegate);
    resetRagDepsForTests();
    expect(getRagDeps().retrievalCore).toBeUndefined();
  });
});
