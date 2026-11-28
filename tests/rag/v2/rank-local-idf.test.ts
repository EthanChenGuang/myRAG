import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RankedHit } from '@/lib/rag/backend/types';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { logger } from '@/lib/logger';
import { loadRagConfig } from '@/lib/rag/config';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { resetLexstatsCacheForTests } from '@/lib/rag/lexical/stats';
import { LEXICAL_VERSION } from '@/lib/rag/lexical/chunk-text';
import { cellKey, type ThresholdCells } from '@/lib/rag/refusal/gate';
import * as thresholds from '@/lib/rag/refusal/thresholds';
import { LOCAL_BM25_LUCENE_POOL_MODEL, LOCAL_BM25_LUCENE_TENANT_MODEL } from '@/lib/rag/rerank/local-bm25';
import { resetRerankerFactoryForTests, setRerankerFactoryForTests } from '@/lib/rag/rerank/select';
import { RERANK_TEXT_VERSION, type Reranker, type RerankOptions } from '@/lib/rag/rerank/types';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { RERANK_STATS_TENANT, RERANK_STATS_UNAVAILABLE, runRankStages } from '@/lib/rag/v2/stages/rank';
import type { Profile } from '@/lib/rag/types';
import { hit } from '../fusion/helpers';
import { fakeAssemblyAdmin, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

/**
 * 04.4-24 (D-60) at the stage: the rank stage passes RAG_RERANK_LOCAL_IDF=lucene to local_bm25 only, and the trace detail, the stage
 * output and the refusal-cell match name bm25-v4-lucene (pool) or bm25-v4-lucene-tenant (tenant); classic and every other reranker are
 * unchanged. Neutral synthetic text only (D-41).
 */
const scope = mintScope('single', null, null);
const TENANT = 's:default';
const BASE_ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'local_bm25',
  RAG_REFUSAL_THRESHOLD: 'true',
};
const TEXTS = ['amber tile row seven', 'cobalt river gauge', 'north panel marker amber', 'copper harbor lantern', 'meadow row tile amber'];

interface Call {
  fn: string;
  args: Record<string, unknown>;
}

function routingClient(answers: Record<string, () => RpcResponse | Promise<RpcResponse>>): { client: RpcClient; calls: Call[] } {
  const calls: Call[] = [];
  const client: RpcClient = {
    rpc(fn, args) {
      calls.push({ fn, args });
      const settle = async (): Promise<RpcResponse> => (answers[fn] ? answers[fn]() : { data: null, error: { message: `unexpected ${fn}` } });
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => settle().then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  return { client, calls };
}

const READY: RpcResponse = { data: { state: 'ready', chunk_count: 500 }, error: null };

function statsRows(args: Record<string, unknown>): RpcResponse {
  const terms = (args.p_terms as string[] | undefined) ?? [];
  const ids = (args.p_chunk_ids as string[] | undefined) ?? [];
  return {
    data: ids.map((chunkId) => ({
      chunk_id: chunkId,
      language: 'en',
      chunking_profile_id: 'legacy',
      chunk_count: 500,
      total_len: 5000,
      terms,
      dfs: terms.map((_, j) => 300 + j * 7),
    })),
    error: null,
  };
}

function fused(over: (index: number) => Partial<RankedHit> = () => ({})): FusedHit[] {
  return TEXTS.map((content, index) => ({
    hit: hit(`c${index}`, { rank: index + 1, documentId: `d${index}`, similarity: 0.9, content, docType: 'general', language: 'en', ...over(index) }),
    score: 1 / (60 + index + 1),
    ranks: { 'dense:0': index + 1 },
  }));
}

function cellsFor(model: string, threshold: number): ThresholdCells {
  const key = cellKey('local_bm25', model, 'en', 'same');
  return new Map([
    [
      key,
      {
        key,
        provider: 'local_bm25',
        model,
        query_language: 'en',
        pairing: 'same',
        threshold,
        status: 'calibrated',
        source: 'fixture',
        tokenizer_version: LEXICAL_VERSION,
        rerank_text_version: RERANK_TEXT_VERSION,
      },
    ],
  ]);
}

async function run(envOver: Record<string, string>, client: RpcClient | null, profile: Profile = 'chat') {
  const env = { ...BASE_ENV, ...envOver };
  const base = fakeAssemblyAdmin();
  installDeps({
    ragEnv: () => env,
    adminClient: () => {
      if (client === null) return null;
      const admin = base();
      return new Proxy(admin as object, { get: (target, key) => (key === 'rpc' ? client.rpc.bind(client) : Reflect.get(target, key)) }) as never;
    },
  });
  const signal = new AbortController().signal;
  const collector = createTraceCollector({ profile, tenantKey: TENANT });
  const out = await runRankStages({
    input: { scope, query: 'amber tile', profile, signal },
    config: loadRagConfig(env),
    profile,
    embedding: { vector: [0.1], profile: null },
    queryLanguage: 'en',
    fusedHits: fused(),
    referenced: null,
    signal,
    collector,
  });
  return { out, record: collector.stages().find((row) => row.name === 'rerank'), stages: collector.stages() };
}

function hostedFake(seen: RerankOptions[]): Reranker {
  return {
    id: 'cohere',
    model: 'fake-hosted-v1',
    scoreSemantics: 'calibrated',
    supportedLanguages: ['en'],
    async rerank(_query, docs, opts) {
      const rest: Partial<RerankOptions> = { ...opts };
      delete rest.signal;
      seen.push(rest as RerankOptions);
      return { scores: docs.map((_, index) => ({ index, score: 0.9 - index * 0.1 })) };
    },
  };
}

describe('rank stage with RAG_RERANK_LOCAL_IDF (04.4-24)', () => {
  beforeEach(() => {
    resetLexstatsCacheForTests();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRerankerFactoryForTests();
    resetLexstatsCacheForTests();
    vi.restoreAllMocks();
  });

  it('classic, unset or explicit: model bm25-v2, detail without a lucene id, the same scores and order', async () => {
    const unset = await run({}, routingClient({}).client);
    const classic = await run({ RAG_RERANK_LOCAL_IDF: 'classic' }, routingClient({}).client);
    expect(unset.out.rerank.model).toBe('bm25-v2');
    expect(unset.record?.detail).toBe('local_bm25:bm25-v2');
    expect(classic.out.rerank.model).toBe('bm25-v2');
    expect(classic.record?.detail).toBe(unset.record?.detail);
    expect([...classic.out.rerank.scoreByChunk.entries()]).toEqual([...unset.out.rerank.scoreByChunk.entries()]);
    expect(classic.out.survivors.map((row) => row.hit.chunkId)).toEqual(unset.out.survivors.map((row) => row.hit.chunkId));
  });

  it('lucene, pool statistics: model bm25-v4-lucene, no statistics call, the detail names it', async () => {
    const { client, calls } = routingClient({ rag_lexstats_status: () => READY, rag_lexical_rerank_stats: () => statsRows({}) });
    const { out, record } = await run({ RAG_RERANK_LOCAL_IDF: 'lucene' }, client);
    expect(calls).toEqual([]);
    expect(out.rerank.model).toBe(LOCAL_BM25_LUCENE_POOL_MODEL);
    expect(record?.detail).toBe('local_bm25:bm25-v4-lucene');
    expect(record?.status).toBe('ok');
  });

  it('lucene, tenant statistics: model bm25-v4-lucene-tenant, detail rerank_stats_tenant', async () => {
    const { client, calls } = routingClient({ rag_lexstats_status: () => READY, rag_lexical_rerank_stats: () => statsRows(calls.at(-1)!.args) });
    const { out, record } = await run({ RAG_RERANK_LOCAL_IDF: 'lucene', RAG_RERANK_LOCAL_STATS: 'tenant' }, client);
    expect(calls.filter((c) => c.fn === 'rag_lexical_rerank_stats')).toHaveLength(1);
    expect(out.rerank.model).toBe(LOCAL_BM25_LUCENE_TENANT_MODEL);
    expect(record?.detail).toBe(`local_bm25:bm25-v4-lucene-tenant;${RERANK_STATS_TENANT}`);
  });

  it('lucene, tenant statistics unavailable: lucene pool scores under bm25-v4-lucene, detail rerank_stats_unavailable', async () => {
    const pool = await run({ RAG_RERANK_LOCAL_IDF: 'lucene' }, routingClient({}).client);
    const { out, record } = await run(
      { RAG_RERANK_LOCAL_IDF: 'lucene', RAG_RERANK_LOCAL_STATS: 'tenant' },
      routingClient({ rag_lexstats_status: () => READY, rag_lexical_rerank_stats: () => ({ data: null, error: { message: 'boom' } }) }).client,
    );
    expect(out.rerank.model).toBe(LOCAL_BM25_LUCENE_POOL_MODEL);
    expect(record?.detail).toBe(`local_bm25:bm25-v4-lucene;${RERANK_STATS_UNAVAILABLE}`);
    expect([...out.rerank.scoreByChunk.entries()]).toEqual([...pool.out.rerank.scoreByChunk.entries()]);
  });

  it('a refusal cell keyed to bm25-v2 does not apply to a lucene rerank', async () => {
    expect(cellKey('local_bm25', 'bm25-v2', 'en', 'same')).not.toBe(cellKey('local_bm25', LOCAL_BM25_LUCENE_POOL_MODEL, 'en', 'same'));
    vi.spyOn(thresholds, 'loadThresholds').mockReturnValue({ cells: cellsFor('bm25-v2', 0.5), configHash: null });
    const { out } = await run({ RAG_RERANK_LOCAL_IDF: 'lucene' }, routingClient({}).client);
    expect(out.rerank.model).toBe('bm25-v4-lucene');
    expect(out.gate).toMatchObject({ decision: 'not_applied', cellKey: null });
  });

  it('another reranker under lucene: options, scores, model, trace and stage records equal the classic run', async () => {
    const seenClassic: RerankOptions[] = [];
    const seenLucene: RerankOptions[] = [];
    const env = { RAG_RERANKER: 'cohere', COHERE_API_KEY: 'test-placeholder' };
    setRerankerFactoryForTests(() => hostedFake(seenClassic));
    const classic = await run(env, routingClient({}).client);
    setRerankerFactoryForTests(() => hostedFake(seenLucene));
    const lucene = await run({ ...env, RAG_RERANK_LOCAL_IDF: 'lucene' }, routingClient({}).client);
    expect(seenLucene).toEqual(seenClassic);
    expect(seenLucene[0]).not.toHaveProperty('localIdf');
    expect(lucene.out.rerank.model).toBe(classic.out.rerank.model);
    expect([...lucene.out.rerank.scoreByChunk.entries()]).toEqual([...classic.out.rerank.scoreByChunk.entries()]);
    expect(lucene.out.gate).toEqual(classic.out.gate);
    const shape = (rows: typeof classic.stages) => rows.map(({ name, status, reason, detail, candidates_in, candidates_out, counts, rules, versions, attributes }) => ({
        name,
        status,
        reason,
        detail,
        candidates_in,
        candidates_out,
        counts,
        rules,
        versions,
        attributes,
      }));
    expect(shape(lucene.stages)).toEqual(shape(classic.stages));
  });

  it('logs and stage records carry no token, query or chunk text', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);
    const { stages } = await run(
      { RAG_RERANK_LOCAL_IDF: 'lucene', RAG_RERANK_LOCAL_STATS: 'tenant' },
      routingClient({ rag_lexstats_status: () => READY, rag_lexical_rerank_stats: () => ({ data: null, error: { message: 'boom' } }) }).client,
    );
    const logged = [...warn.mock.calls, ...info.mock.calls].map((call) => call.map((part) => (typeof part === 'string' ? part : JSON.stringify(part))).join(' ')).join('\n');
    const recorded = JSON.stringify(stages);
    for (const word of ['amber', 'tile', 'cobalt', 'meadow', TENANT]) {
      expect(logged).not.toContain(word);
      expect(recorded).not.toContain(word);
    }
  });
});
