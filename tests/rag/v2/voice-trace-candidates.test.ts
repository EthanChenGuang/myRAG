import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetRagConfigForTests } from '@/lib/rag/config';
import { runRetrieval } from '@/lib/rag';
import { resetRerankerFactoryForTests, setRerankerFactoryForTests } from '@/lib/rag/rerank/select';
import { mintScope } from '@/lib/rag/tenant/scope';
import { resetV2StartupForTests } from '@/lib/rag/v2/startup';
import { buildRetrievalLogRow } from '@/lib/rag/feedback-loop/retrieval-log';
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

  const run = (evalEntry: boolean) =>
    runRetrieval({
      scope,
      query: 'refund policy',
      profile: 'voice',
      options: { maxResults: 5 },
      signal: new AbortController().signal,
      ...(evalEntry ? { evalEntry: true as const } : {}),
    });

  it('production voice: rerank ran and voice results exist, candidates stay [] and no voiceRankCandidates is built', async () => {
    const result = await run(false);
    expect(result.stages.find((stage) => stage.name === 'rerank')?.status).toBe('ok');
    expect(result.voice?.results.length ?? 0).toBeGreaterThan(0);
    expect(result.candidates).toEqual([]);
    expect('voiceRankCandidates' in result).toBe(false);
  });

  it('eval voice entry: voiceRankCandidates carry the reranked list with rerank_score; candidates stay []', async () => {
    const result = await run(true);
    const voiceIds = (result.voice?.results ?? []).map((row) => row.chunk_id);
    expect(voiceIds.length).toBeGreaterThan(0);
    expect(result.candidates).toEqual([]);
    expect(result.voiceRankCandidates?.map((candidate) => candidate.chunk_id)).toEqual(voiceIds);
    expect(result.voiceRankCandidates?.every((candidate) => typeof candidate.rerank_score === 'number')).toBe(true);
    expect(result.voiceRankCandidates?.every((candidate) => typeof candidate.fused_score === 'number')).toBe(true);
  });

  it('the voice payload, status and reason are identical with and without the eval field', async () => {
    const plain = await run(false);
    const withField = await run(true);
    expect(JSON.stringify(withField.voice)).toBe(JSON.stringify(plain.voice));
    expect(withField.status).toBe(plain.status);
    expect(withField.reason).toBe(plain.reason);
  });

  it('the retrieval log row for voice is unchanged by the eval field', async () => {
    const row = (result: Awaited<ReturnType<typeof run>>) => {
      const { trace_id: _traceId, ...rest } = buildRetrievalLogRow({
        result,
        tenantKey: 's:default',
        stageLatency: {},
        latencyMs: 10,
        logContext: { channel: 'voice' },
        mode: 'masked_query',
        query: 'refund policy',
        languageConfidence: 'mapped',
      });
      return rest;
    };
    const plainRow = row(await run(false));
    const fieldRow = row(await run(true));
    expect(fieldRow).toEqual(plainRow);
    expect(plainRow.candidates).toEqual([]);
    expect(plainRow.candidate_count).toBe(0);
    expect(plainRow.top_score).toBeNull();
  });
});
