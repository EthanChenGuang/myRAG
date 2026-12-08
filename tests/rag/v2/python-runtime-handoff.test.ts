import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm } from '../../../eval/harness/fake-query-llm.mts';
import { resetRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { loadRagConfig, resetRagConfigForTests, retrievalRuntimeFor } from '@/lib/rag/config';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { runRetrieval } from '@/lib/rag';
import { stageSpec } from '@/lib/rag/pipeline';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { HistoryTurn, Profile, RetrievalResult, StageRecord } from '@/lib/rag/types';
import { pythonRuntimeHopTimeoutMs } from '@/lib/rag/v2/python-core';
import { callPythonRetrieve } from '@/lib/rag/v2/python-runtime-client';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import * as tokens from '@/lib/rag/tenant/retrieve-token';
import { fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps, type FakeRpcCall } from '../helpers/pipeline-fakes';
import {
  FIXTURE_HYBRID_ROWS,
  PYTHON_RUNTIME_ENV,
  STUB_SIDECAR_SECRET,
  STUB_SIDECAR_URL,
  STUB_TOKEN_SECRET,
  stubReply,
  stubSidecar,
  type StubBehaviour,
  type StubSidecar,
} from '../helpers/python-runtime-stub';

// Plan 08-25 Task 1 (PYR-04; D-02, D-23, D-35): the production hand-off in runV2PipelineBody and its fallback to TS v2.

const BASE_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none' } as const;
const scope = mintScope('single', null, null);

let rpcCalls: FakeRpcCall[] = [];
let sidecar: StubSidecar;

function install(env: Record<string, string | undefined>, behaviour: StubBehaviour = { kind: 'reply' }): void {
  resetActiveChunkingProfilesForTests();
  const rpc = fakeRpcClient({ rows: FIXTURE_HYBRID_ROWS as never });
  rpcCalls = rpc.calls;
  sidecar = stubSidecar(behaviour);
  installDeps({ embedder: fakeEmbedder().embedder, searchRpc: rpc.client, ragEnv: () => ({ ...BASE_ENV, ...env }) });
  setRagDepsForTests({ fetch: sidecar.fetch });
  resetRetrievalBackendForTests();
}

async function retrieve(profile: Profile): Promise<RetrievalResult> {
  await verifyV2Startup();
  return runRetrieval({ scope, query: 'neutral sample question', profile, options: {}, signal: new AbortController().signal });
}

const searchCalls = () => rpcCalls.filter((call) => call.fn === 'hybrid_search_chunks').length;
const runtimeRecords = (result: RetrievalResult): StageRecord[] => result.stages.filter((stage) => stage.name === 'python_runtime');

/** The parts of a result a user sees, without trace ids and timings. */
function visible(result: RetrievalResult) {
  return {
    status: result.status,
    reason: result.reason,
    context: result.context,
    candidates: result.candidates.map((candidate) => [candidate.chunk_id, candidate.content]),
    refusal: result.refusal ?? null,
  };
}

/** The TS-only stage list (names and statuses) for comparison with a fallback run. */
const stageShape = (stages: StageRecord[]) => stages.map((stage) => `${stage.name}:${stage.status}`);

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetV2StartupForTests();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRetrievalBackendForTests();
  vi.restoreAllMocks();
});

describe('python runtime hand-off (plan 08-25)', () => {
  it.each(['chat', 'embed'] as const)('%s with a valid reply: one call, python_runtime ok, no TS search, context from the hits', async (profile) => {
    install(PYTHON_RUNTIME_ENV);
    const result = await retrieve(profile);
    expect(sidecar.calls).toHaveLength(1);
    expect(sidecar.calls[0]!.tokenReason).toBeNull();
    expect(sidecar.calls[0]!.claims?.pf).toBe(profile);
    expect(searchCalls()).toBe(0);
    expect(runtimeRecords(result)).toEqual([expect.objectContaining({ status: 'ok' })]);
    expect(result.candidates.map((candidate) => candidate.chunk_id)).toEqual([FIXTURE_HYBRID_ROWS[0]!.chunk_id]);
    expect(result.status).toBe('ok');
    install({});
    const ts = await retrieve(profile);
    expect(visible(result)).toEqual(visible(ts));
  });

  const FAILURES: Array<[string, StubBehaviour]> = [
    ['http_500', { kind: 'status', status: 500 }],
    ['capability_mismatch', { kind: 'status', status: 409, body: { error: 'capability_mismatch' } }],
    ['invalid_reply', { kind: 'body', text: '{"contract_version":1}' }],
    ['invalid_reply', { kind: 'body', text: '' }],
    ['timeout', { kind: 'hang' }],
  ];

  it.each(FAILURES)('a stub answering %s falls back to TS: skipped marker, TS search runs, result equals TS-only', async (reason, behaviour) => {
    install({ ...PYTHON_RUNTIME_ENV, RAG_STAGE_TIMEOUTS: 'chat.search=200' }, behaviour);
    const warn = vi.mocked(console.warn);
    const result = await retrieve('chat');
    expect(sidecar.calls).toHaveLength(1);
    expect(searchCalls()).toBeGreaterThan(0);
    const markers = runtimeRecords(result);
    expect(markers).toHaveLength(1);
    expect(markers[0]).toMatchObject({ status: 'skipped', detail: reason });
    // Python's own stage records are discarded: the trace has exactly one search record, the TS one.
    expect(result.stages.filter((stage) => stage.name === 'search')).toHaveLength(1);
    expect(warn.mock.calls.some((call) => String(call[0]).includes('[Python Runtime]'))).toBe(true);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain('neutral sample question');

    install({ RAG_STAGE_TIMEOUTS: 'chat.search=200' });
    const ts = await retrieve('chat');
    expect(visible(result)).toEqual(visible(ts));
    expect(stageShape(result.stages.filter((stage) => stage.name !== 'python_runtime'))).toEqual(stageShape(ts.stages));
  });

  it('when Python did not rerank (unserved), TS runs the rank stages on the hits Python returned', async () => {
    const vendor = vi.fn(async () => new Response('{}', { status: 503 })) as unknown as typeof fetch;
    const env = { ...PYTHON_RUNTIME_ENV, RAG_RERANKER: 'cohere', COHERE_API_KEY: 'placeholder-key' };
    install(env, { kind: 'unserved' });
    setRagDepsForTests({ fetch: stubSidecar({ kind: 'unserved' }, vendor).fetch });
    const result = await retrieve('chat');
    expect(searchCalls()).toBe(0);
    expect(runtimeRecords(result)).toEqual([expect.objectContaining({ status: 'ok', counts: expect.objectContaining({ rank_ts_rerank_key_missing: 1 }) })]);
    expect(result.stages.filter((stage) => stage.name === 'rerank')).toHaveLength(1);
    expect(result.stages.filter((stage) => stage.name === 'refusal')).toHaveLength(1);
    install({ RAG_RERANKER: 'cohere', COHERE_API_KEY: 'placeholder-key' });
    setRagDepsForTests({ fetch: vendor });
    const ts = await retrieve('chat');
    expect(visible(result)).toEqual(visible(ts));
    expect(stageShape(result.stages.filter((stage) => !['python_runtime', 'search', 'fuse', 'dedupe'].includes(stage.name)))).toEqual(
      stageShape(ts.stages.filter((stage) => !['search', 'fuse', 'dedupe'].includes(stage.name))),
    );
  });

  it('an empty hit list from Python is a valid result with the status TS derives for it', async () => {
    install(PYTHON_RUNTIME_ENV, { kind: 'reply', hits: 'none' });
    const result = await retrieve('chat');
    expect(runtimeRecords(result)).toEqual([expect.objectContaining({ status: 'ok' })]);
    expect(searchCalls()).toBe(0);
    install({});
    rpcCalls.length = 0;
    const emptyRpc = fakeRpcClient({ rows: [] as never });
    installDeps({ embedder: fakeEmbedder().embedder, searchRpc: emptyRpc.client, ragEnv: () => ({ ...BASE_ENV }) });
    const ts = await retrieve('chat');
    expect(result.status).toBe(ts.status);
    expect(result.reason).toBe(ts.reason);
  });

  it('an unsupported request: no call, python_runtime disabled with runtime_unsupported:<code>, TS serves, not degraded', async () => {
    install({ ...PYTHON_RUNTIME_ENV, RAG_EXACT_ID_LOOKUP: 'true' });
    const result = await retrieve('chat');
    expect(sidecar.calls).toHaveLength(0);
    expect(searchCalls()).toBeGreaterThan(0);
    expect(runtimeRecords(result)).toEqual([
      expect.objectContaining({ status: 'disabled', detail: 'runtime_unsupported:exact_id_lookup' }),
    ]);
    expect(result.status).toBe('ok');
  });

  it('a production request carrying a non-rank retrieval override is refused as stage_overrides and served by TS', async () => {
    install(PYTHON_RUNTIME_ENV);
    await verifyV2Startup();
    const result = await runRetrieval({
      scope,
      query: 'neutral sample question',
      profile: 'chat',
      options: {},
      signal: new AbortController().signal,
      stageOverrides: { retrievalOverrides: { backend: 'pgvector' } } as never,
    });
    expect(sidecar.calls).toHaveLength(0);
    expect(runtimeRecords(result)).toEqual([expect.objectContaining({ status: 'disabled', detail: 'runtime_unsupported:stage_overrides' })]);
  });

  it.each(['voice', 'eval'] as const)('profile %s never calls the sidecar and writes no python_runtime record', async (profile) => {
    install(PYTHON_RUNTIME_ENV);
    const mint = vi.spyOn(tokens, 'mintRetrieveToken');
    const result = await retrieve(profile);
    expect(sidecar.calls).toHaveLength(0);
    expect(sidecar.stray).toHaveLength(0);
    expect(mint).not.toHaveBeenCalled();
    expect(runtimeRecords(result)).toHaveLength(0);
  });

  it('media is never admitted by retrievalRuntimeFor', () => {
    install(PYTHON_RUNTIME_ENV);
    const config = loadRagConfig({ ...BASE_ENV, ...PYTHON_RUNTIME_ENV });
    expect(retrievalRuntimeFor(config, 'media')).toBe('ts');
    expect(retrievalRuntimeFor(config, 'chat')).toBe('python');
  });

  it.each([{}, { RAG_RETRIEVAL_RUNTIME: 'ts' }])('switch %o: no call, no record, no token minted', async (env) => {
    install({ ...env, RAG_SIDECAR_URL: STUB_SIDECAR_URL, RAG_SIDECAR_SECRET: STUB_SIDECAR_SECRET, RAG_RETRIEVE_TOKEN_SECRET: STUB_TOKEN_SECRET });
    const mint = vi.spyOn(tokens, 'mintRetrieveToken');
    const result = await retrieve('chat');
    expect(sidecar.calls).toHaveLength(0);
    expect(mint).not.toHaveBeenCalled();
    expect(runtimeRecords(result)).toHaveLength(0);
  });

  it('the hop timeout is below the search timeout of every profile the hand-off serves', () => {
    const config = loadRagConfig({ ...BASE_ENV, ...PYTHON_RUNTIME_ENV });
    for (const profile of ['chat', 'embed'] as const) {
      const search = stageSpec(config, profile, 'search', 'throw', undefined).timeoutMs;
      expect(pythonRuntimeHopTimeoutMs(search)).toBeLessThan(search);
      expect(pythonRuntimeHopTimeoutMs(search)).toBeGreaterThan(0);
    }
    expect(pythonRuntimeHopTimeoutMs(1)).toBe(1);
  });
});

// Plan 06.2-60 (Phase 6 D-06 revision 2): a request whose refusal floor reads the history-fallback value is served by TS with the
// declared code; every other request still reaches Python with an unchanged payload.
describe('the history-fallback floor on the production hand-off (plan 06.2-60)', () => {
  const PREVIOUS_USER = 'Tell me about the neutral sample service.';
  const HISTORY: HistoryTurn[] = [
    { role: 'user', content: PREVIOUS_USER },
    { role: 'assistant', content: 'The neutral sample service routes synthetic requests between modules.' },
  ];
  const FOLLOW_UP = 'What does it log?';
  const LAYER_ENV = {
    RAG_QUERY_LAYER: 'true',
    RAG_QUERY_HISTORY_FALLBACK: 'true',
    RAG_QUERY_EXPAND: 'false',
    RAG_QUERY_DECOMPOSE: 'false',
    RAG_QUERY_TRANSLATE: 'false',
    RAG_QUERY_DATE_NORMALIZE: 'false',
  } as const;
  const FLOOR_ON = { ...LAYER_ENV, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'true' } as const;
  const FLOOR_OFF = { ...LAYER_ENV, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'false' } as const;

  /**
   * The stub sidecar's reply, completed as the real core answers a layer request: one dense mode per variant and, when the request
   * names tracking, every fused hit with its standalone similarity (the stub's fixture hit is found by the dense leg of variant 0).
   * The stub records the call unchanged.
   */
  function trackingAware(inner: typeof fetch): typeof fetch {
    return (async (url: unknown, init?: RequestInit) => {
      const response = await inner(url as never, init);
      const body = JSON.parse(String(init?.body ?? '{}')) as { payload?: string };
      const payload = body.payload ? (JSON.parse(body.payload) as { tracking?: unknown; variants?: unknown[] }) : {};
      if (response.status !== 200) return response;
      const reply = (await response.json()) as {
        fused_hits: Array<{ hit: { similarity: number | null } } & Record<string, unknown>>;
        dense_modes: string[];
      };
      reply.dense_modes = (payload.variants ?? [null]).map(() => 'exact');
      if (payload.tracking) reply.fused_hits = reply.fused_hits.map((row) => ({ ...row, standalone_similarity: row.hit.similarity }));
      return new Response(JSON.stringify(reply), { status: 200 });
    }) as unknown as typeof fetch;
  }

  /** Installs the deps with an in-memory query LLM whose condense of the follow-up fails with error (no network, USD 0). */
  function installLayer(env: Record<string, string | undefined>): void {
    install(env);
    const fake = createFakeQueryLlm({ table: { version: 1, entries: [{ transform: 'condense', query: FOLLOW_UP, fail: 'error' }] } });
    setRagDepsForTests({ fetch: trackingAware(sidecar.fetch), queryLlm: () => fake });
  }

  async function turn(profile: Profile, query: string, history?: HistoryTurn[]): Promise<RetrievalResult> {
    await verifyV2Startup();
    return runRetrieval({ scope, query, profile, options: {}, signal: new AbortController().signal, ...(history ? { history } : {}) });
  }

  /** The decision a user sees: status, refusal decision, candidate ids and the ids kept in the context. */
  function decision(result: RetrievalResult) {
    return {
      status: result.status,
      reason: result.reason,
      refusal: result.refusal ?? null,
      candidates: result.candidates.map((candidate) => candidate.chunk_id),
      kept: result.kept.map((chunk) => chunk.chunk_id),
    };
  }

  const withoutRequestId = (payload: Record<string, unknown>) => {
    const { request_id: _id, ...rest } = payload;
    return rest;
  };

  it.each(['chat', 'embed'] as const)(
    '%s follow-up with a skipped condense: no call, one disabled record runtime_unsupported:refusal_floor_history_fallback, TS serves as TS-only',
    async (profile) => {
      installLayer({ ...PYTHON_RUNTIME_ENV, ...FLOOR_ON });
      const result = await turn(profile, FOLLOW_UP, HISTORY);
      expect(sidecar.calls).toHaveLength(0);
      expect(sidecar.stray).toHaveLength(0);
      expect(searchCalls()).toBeGreaterThan(0);
      expect(runtimeRecords(result)).toEqual([
        expect.objectContaining({ status: 'disabled', detail: 'runtime_unsupported:refusal_floor_history_fallback' }),
      ]);
      expect(result.stages.filter((stage) => stage.name === 'search')).toHaveLength(1);

      installLayer(FLOOR_ON);
      const ts = await turn(profile, FOLLOW_UP, HISTORY);
      expect(runtimeRecords(ts)).toHaveLength(0);
      expect(decision(result)).toEqual(decision(ts));
      expect(visible(result)).toEqual(visible(ts));
      expect(stageShape(result.stages.filter((stage) => stage.name !== 'python_runtime'))).toEqual(stageShape(ts.stages));
    },
  );

  it('narrow: a first-turn question is still handed to Python, its payload equal to the payload with the switch off', async () => {
    installLayer({ ...PYTHON_RUNTIME_ENV, ...FLOOR_ON });
    const on = await turn('chat', 'neutral sample question');
    expect(sidecar.calls).toHaveLength(1);
    expect(runtimeRecords(on)).toEqual([expect.objectContaining({ status: 'ok' })]);
    const onPayload = sidecar.calls[0]!.payload;

    installLayer({ ...PYTHON_RUNTIME_ENV, ...FLOOR_OFF });
    const off = await turn('chat', 'neutral sample question');
    expect(sidecar.calls).toHaveLength(1);
    const offPayload = sidecar.calls[0]!.payload;
    expect(withoutRequestId(onPayload)).toEqual(withoutRequestId(offPayload));
    expect(onPayload.tracking).toEqual(offPayload.tracking);
    expect(visible(on)).toEqual(visible(off));
  });

  it('narrow: the same follow-up with the floor switch off is handed to Python', async () => {
    installLayer({ ...PYTHON_RUNTIME_ENV, ...FLOOR_OFF });
    const result = await turn('chat', FOLLOW_UP, HISTORY);
    expect(sidecar.calls).toHaveLength(1);
    expect(runtimeRecords(result)).toEqual([expect.objectContaining({ status: 'ok' })]);
  });

  it('RAG_QUERY_HISTORY_FALLBACK=false: the floor switch is not effective and the follow-up is handed to Python as today', async () => {
    installLayer({ ...PYTHON_RUNTIME_ENV, ...FLOOR_ON, RAG_QUERY_HISTORY_FALLBACK: 'false' });
    const result = await turn('chat', FOLLOW_UP, HISTORY);
    expect(sidecar.calls).toHaveLength(1);
    expect(searchCalls()).toBe(0);
    expect(runtimeRecords(result)).toEqual([expect.objectContaining({ status: 'ok' })]);
  });

  it('voice: served by TS under its profile rule as today, no call and no python_runtime record', async () => {
    installLayer({ ...PYTHON_RUNTIME_ENV, ...FLOOR_ON });
    const mint = vi.spyOn(tokens, 'mintRetrieveToken');
    const result = await turn('voice', FOLLOW_UP, HISTORY);
    expect(sidecar.calls).toHaveLength(0);
    expect(mint).not.toHaveBeenCalled();
    expect(runtimeRecords(result)).toHaveLength(0);
    const config = loadRagConfig({ ...BASE_ENV, ...PYTHON_RUNTIME_ENV, ...FLOOR_ON });
    expect(retrievalRuntimeFor(config, 'voice')).toBe('ts');
  });
});

describe('hop deadline follows the runStage rule (plan 08-25, boundary)', () => {
  const payload = { request_id: '0'.repeat(32) } as never;

  function clientInput(fetchImpl: typeof fetch, timeoutMs: number) {
    return {
      scope,
      profile: 'chat' as const,
      payload,
      baseUrl: STUB_SIDECAR_URL,
      sidecarSecret: STUB_SIDECAR_SECRET,
      tokenSecret: STUB_TOKEN_SECRET,
      timeoutMs,
      fetch: fetchImpl,
    };
  }

  /** A sidecar that answers a valid reply once the hop's signal has fired (or at once), ignoring the abort itself. */
  const replyWhen = (afterDeadline: boolean) =>
    (async (_url: unknown, init?: RequestInit) => {
      if (afterDeadline) {
        const signal = init!.signal!;
        await new Promise<void>((resolve) => (signal.aborted ? resolve() : signal.addEventListener('abort', () => resolve())));
      }
      return new Response(JSON.stringify(stubReply('0'.repeat(32))), { status: 200 });
    }) as unknown as typeof fetch;

  it('a reply that resolves before the deadline is ok', async () => {
    await expect(callPythonRetrieve(clientInput(replyWhen(false), 1000))).resolves.toMatchObject({ ok: true });
  });

  it('a reply that resolves once the deadline fired is timeout, as runStage treats its own deadline', async () => {
    await expect(callPythonRetrieve(clientInput(replyWhen(true), 20))).resolves.toEqual({ ok: false, reason: 'timeout' });
  });

  it('maps a 409 to capability_mismatch, other statuses to http_<status>', async () => {
    const stub = stubSidecar({ kind: 'status', status: 409, body: { error: 'capability_mismatch' } });
    expect(await callPythonRetrieve(clientInput(stub.fetch, 1000))).toEqual({ ok: false, reason: 'capability_mismatch' });
    stub.behave({ kind: 'status', status: 503 });
    expect(await callPythonRetrieve(clientInput(stub.fetch, 1000))).toEqual({ ok: false, reason: 'http_503' });
  });
});
