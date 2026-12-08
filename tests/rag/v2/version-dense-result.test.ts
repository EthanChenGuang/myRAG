import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runRetrieval } from '@/lib/rag';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetActiveChunkingProfilesForTests, setActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { resetRagConfigForTests } from '@/lib/rag/config';
import type { DocumentEmbedding } from '@/lib/rag/deps';
import { mintScope } from '@/lib/rag/tenant/scope';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { setVersionDenseParamsForTests } from '@/lib/rag/v2/version-dense-params';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

/**
 * Plan 09-34 (D-28, AGENTS.md section 14): a refusal decided while the query-time scoring failed or was late reads degraded with reason
 * version_dense_incomplete, never empty; a complete scoring leaves the floor exactly as it is. Through runRetrieval with a fake backend.
 */
const scope = mintScope('single', null, null);
const ON = { RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true', RAG_VERSION_SCOPE_DENSE: 'query_time' };
const CURRENT_DOC = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OLDER_DOC = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** The cosine the fake document vector gives with the fake query vector, by construction below. */
type Embedding = { fail?: true; delayMs?: number; similarity?: number };

function installV2(env: Record<string, string>, embedding: Embedding, currentSimilarity = 0.4) {
  resetActiveChunkingProfilesForTests();
  setActiveChunkingProfilesForTests({ general: 'legacy' });
  const base = fakeEmbedder().embedder;
  // The query vector is kept so the fake document vector can be built at a chosen cosine with it.
  const embedder = async (text: string, opts: { signal: AbortSignal }) => {
    lastQuery = await base(text, opts);
    return lastQuery;
  };
  // rag_document_versions answers both documents, so the context stage labels them (D-13); every other RPC answers no rows.
  const rpc: RpcClient = {
    rpc(fn): RpcRequest {
      const data =
        fn === 'rag_document_versions'
          ? [
              { document_id: CURRENT_DOC, version: 2, is_current: true, effective_from: null, effective_to: null },
              { document_id: OLDER_DOC, version: 1, is_current: false, effective_from: null, effective_to: null },
            ]
          : [];
      const response = { data, error: null } as RpcResponse;
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => Promise.resolve(response).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  const backend: RetrievalBackend = {
    id: 'pgvector',
    capabilities: { versionScope: true, identifierFilter: true },
    async search() {
      return {
        dense: [hit('current-chunk', { similarity: currentSimilarity, documentId: CURRENT_DOC })],
        lexical: [hit('older-chunk', { rank: 1, lexicalScore: 1, isCurrent: false, documentVersion: 1, documentId: OLDER_DOC, content: 'quillet older text' })],
      } satisfies BackendLegs;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  installDeps({
    embedder,
    adminClient: adminWithRpc(rpc, fakeAssemblyAdmin()),
    ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_RERANKER: 'none', ...env }),
    // A vector at the asked cosine with whatever query vector the search carries.
    documentEmbedder: async (texts, { signal }): Promise<DocumentEmbedding> => {
      if (embedding.delayMs) await new Promise((resolve) => setTimeout(resolve, embedding.delayMs));
      signal.throwIfAborted();
      if (embedding.fail) throw new Error('synthetic embedder failure');
      return { vectors: texts.map(() => queryVectorAt(embedding.similarity ?? 0.9)), model: null };
    },
  });
  setRetrievalBackendForTests(backend);
}

let lastQuery: number[] = [];
function queryVectorAt(similarity: number): number[] {
  // Unit query q; return s*q + sqrt(1-s^2)*o with o orthogonal to q, so cosine(q, v) = s.
  const norm = Math.hypot(...lastQuery);
  const q = lastQuery.map((x) => x / norm);
  const o = q.map((_, i) => (i === 0 ? -q[1]! : i === 1 ? q[0]! : 0));
  const oNorm = Math.hypot(...o);
  return q.map((x, i) => similarity * x + Math.sqrt(1 - similarity * similarity) * (o[i]! / oNorm));
}

async function retrieve(env: Record<string, string>, embedding: Embedding, currentSimilarity = 0.4) {
  installV2(env, embedding, currentSimilarity);
  await verifyV2Startup();
  return runRetrieval({
    scope,
    query: 'quillet threshold',
    profile: 'chat',
    options: { ragMode: 'strict', webSearchEnabled: false },
    retrievalFilters: { versionScope: 'all' },
    signal: new AbortController().signal,
  });
}

const searchOf = (result: Awaited<ReturnType<typeof retrieve>>) => result.stages.find((stage) => stage.name === 'search');

describe('the result rule for an incomplete query-time scoring (plan 09-34, D-28)', () => {
  beforeEach(() => {
    uninstallDeps();
    resetRagConfigForTests();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    setVersionDenseParamsForTests(null);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
        vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRagConfigForTests();
    resetV2StartupForTests();
    setVersionDenseParamsForTests(null);
    vi.restoreAllMocks();
  });

  it('the control: a working embedder below the floor reads search ok and empty below_similarity_floor', async () => {
    const result = await retrieve(ON, { similarity: 0.3 });
    expect(searchOf(result)?.status).toBe('ok');
    expect(result.status).toBe('empty');
    expect(result.reason).toBe('below_similarity_floor');
  });

  it('the embedder rejects: degraded with version_dense_incomplete, no used document, no candidate, the refusal record refuse', async () => {
    const result = await retrieve(ON, { fail: true });
    expect(searchOf(result)?.status).toBe('degraded');
    expect(result.status).toBe('degraded');
    expect(result.reason).toBe('version_dense_incomplete');
    expect(result.usedDocuments).toHaveLength(0);
    expect(result.candidates).toHaveLength(0);
    expect(result.refusal?.decision).toBe('refuse');
  });

  it('the embedder is slower than the deadline: the same', async () => {
    setVersionDenseParamsForTests({ schema_version: 1, max_texts_per_request: 150, deadline_ms: 100 });
    const result = await retrieve(ON, { delayMs: 400 });
    expect(searchOf(result)?.detail?.split(';')).toContain('version_dense_deadline');
    expect(result.status).toBe('degraded');
    expect(result.reason).toBe('version_dense_incomplete');
    expect(result.usedDocuments).toHaveLength(0);
    expect(result.candidates).toHaveLength(0);
  });

  it('the scoring completes and the superseded row is above the floor: ok with its document used', async () => {
    const result = await retrieve(ON, { similarity: 0.9 });
    expect(result.status).toBe('ok');
    expect(result.usedDocuments.some((doc) => doc.id === OLDER_DOC)).toBe(true);
  });

  it('RAG_REFUSAL_FLOOR=legacy_rule: the scored row above 0.65 answers; the same request with the switch off refuses', async () => {
    const on = await retrieve({ ...ON, RAG_REFUSAL_FLOOR: 'legacy_rule' }, { similarity: 0.9 });
    expect(on.status).toBe('ok');
    const off = await retrieve({ ...ON, RAG_REFUSAL_FLOOR: 'legacy_rule', RAG_VERSION_SCOPE_DENSE: 'off' }, { similarity: 0.9 });
    expect(off.status).toBe('empty');
  });

  it('the embedder rejects while another candidate is above the floor: degraded with a used document and another reason', async () => {
    const result = await retrieve(ON, { fail: true }, 0.9);
    expect(result.status).toBe('degraded');
    expect(result.usedDocuments.length).toBeGreaterThan(0);
    expect(result.reason).not.toBe('version_dense_incomplete');
  });
});
