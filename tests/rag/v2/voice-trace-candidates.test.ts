import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetRagConfigForTests } from '@/lib/rag/config';
import { runRetrieval } from '@/lib/rag';
import { resetRerankerFactoryForTests, setRerankerFactoryForTests } from '@/lib/rag/rerank/select';
import { mintScope } from '@/lib/rag/tenant/scope';
import { resetV2StartupForTests } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, fakeReranker, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);

const ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'cohere',
  RAG_REFUSAL_THRESHOLD: 'false',
  COHERE_API_KEY: 'cohere-test-placeholder-key',
};

const backend: RetrievalBackend = {
  id: 'pgvector',
  search: async () =>
    ({
      dense: [
        hit('chunk-1', { similarity: 0.85, content: 'refund policy and warranty terms' }),
        hit('chunk-2', { similarity: 0.8, content: 'refund window is thirty days' }),
      ],
      lexical: [],
    }) satisfies BackendLegs,
  health: async () => ({ ok: true }),
  isReady: async () => true,
};

describe('v2 voice trace candidates (04.4-25 blocker classes_capture_voice_unsupported)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    resetV2StartupForTests();
    const { embedder } = fakeEmbedder({ delayMs: 0 });
    installDeps({ embedder, ragEnv: () => ENV, adminClient: adminWithRpc(fakeRpcClient().client, fakeAssemblyAdmin()) });
    setRetrievalBackendForTests(backend);
    const base = fakeReranker({ model: 'fake-fast-v1', delayMs: 0 });
    setRerankerFactoryForTests(() => base.reranker);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRerankerFactoryForTests();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it('reproduces the gap: rerank ran and voice results exist, but the trace candidates are empty', async () => {
    const result = await runRetrieval({ scope, query: 'refund policy', profile: 'voice', options: { maxResults: 5 }, signal: new AbortController().signal });
    expect(result.stages.find((stage) => stage.name === 'rerank')?.status).toBe('ok');
    expect(result.voice?.results.length ?? 0).toBeGreaterThan(0);
    expect(result.candidates).toEqual([]);
  });

  // Flip to `it` when the voice branch fills the trace candidates (fix held pending the downstream-reader decision).
  it.fails('voice trace candidates carry the reranked list with rerank_score, as the text branch does', async () => {
    const result = await runRetrieval({ scope, query: 'refund policy', profile: 'voice', options: { maxResults: 5 }, signal: new AbortController().signal });
    const voiceIds = (result.voice?.results ?? []).map((row) => row.chunk_id);
    expect(result.candidates.map((candidate) => candidate.chunk_id)).toEqual(voiceIds);
    expect(result.candidates.every((candidate) => typeof candidate.rerank_score === 'number')).toBe(true);
  });
});
