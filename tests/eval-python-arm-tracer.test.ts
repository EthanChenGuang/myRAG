import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';
import type { FakeEdgeCall } from '../eval/harness/fake-edge.mts';
import { comparableCalls } from './helpers/python-parity-calls';
import {
  CORPUS_DIR,
  ARM_ITEM_IDS,
  IGNORED_VERSIONS_ITEM_ID,
  PYTHON_RUNTIME,
  tracerRequest,
  goldenLines,
  RPC_PREFIX,
  itemRequest,
  firstCallDifference,
  without,
} from './helpers/eval-python-arm-shared';
import type { Trace } from './helpers/eval-python-arm-shared';

describe('Python retrieval core arm (stage 1 tracer)', () => {
  let prepared: InProcessEval | undefined;
  let worker: PythonRetrievalWorker | undefined;
  let installPythonRetrieval: typeof import('../eval/harness/python-retrieval.mts').installPythonRetrieval;
  let itemRequestOptions: typeof import('../eval/harness/run-eval.mts').itemRequestOptions;

  beforeAll(async () => {
    vi.resetModules();
    const harness = await import('../eval/harness/run-eval.mts');
    const python = await import('../eval/harness/python-retrieval.mts');
    const { fixtureProcessEnv } = await import('../eval/harness/fake-edge.mts');
    installPythonRetrieval = python.installPythonRetrieval;
    itemRequestOptions = harness.itemRequestOptions;
    prepared = await harness.prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: { RAG_PIPELINE: 'v2' },
      recordRpcArgs: true,
    });
    worker = await python.startPythonRetrievalWorker({
      edgeUrl: prepared.edge.url,
      serviceKey: fixtureProcessEnv(prepared.edge.url).SUPABASE_SERVICE_ROLE_KEY!,
    });
  });

  afterAll(async () => {
    await worker?.close();
    await prepared?.close();
  });

  test('the Python-served trace equals the TS-served trace of the same item', async () => {
    const session = prepared!;
    const tsResponse = await session.POST(tracerRequest(session));
    expect(tsResponse.status).toBe(200);
    const tsTrace = (await tsResponse.json()) as Trace;

    // Plan 08-20: the Python arm goes through the real contract; record what reaches the worker.
    const realFetch = globalThis.fetch;
    const workerPosts: Array<{ url: string; body: string }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith(worker!.url)) workerPosts.push({ url, body: String(init?.body ?? '') });
      return realFetch(input, init);
    });
    const restore = await installPythonRetrieval(worker!);
    let pyResponse: Response;
    try {
      pyResponse = await session.POST(tracerRequest(session));
    } finally {
      restore();
      fetchSpy.mockRestore();
    }
    expect(pyResponse.status).toBe(200);
    const pyTrace = (await pyResponse.json()) as Trace;

    expect(workerPosts.map((post) => post.url)).toEqual([`${worker!.url}/v1/retrieve`]);
    const sent = JSON.parse(workerPosts[0]!.body) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(['contract_version', 'payload', 'token']);
    expect(typeof sent.token).toBe('string');
    const payload = JSON.parse(sent.payload as string) as Record<string, unknown>;
    for (const field of ['tenant_key', 'access', 'access_keys', 'profile', 'user_id']) expect(payload).not.toHaveProperty(field);

    expect(tsTrace.candidates.length).toBeGreaterThan(0);
    expect(pyTrace.candidates).toEqual(tsTrace.candidates);
    expect(pyTrace.kept).toEqual(tsTrace.kept);
    expect(pyTrace.refused).toEqual(tsTrace.refused);
    expect(pyTrace.refusal).toEqual(tsTrace.refusal);
    expect(pyTrace.context).toEqual(tsTrace.context);
    expect(pyTrace.used_documents).toEqual(tsTrace.used_documents);
    expect(without(pyTrace.stage_status, PYTHON_RUNTIME)).toEqual(tsTrace.stage_status);
    expect(without(pyTrace.stage_counts, PYTHON_RUNTIME)).toEqual(tsTrace.stage_counts ?? {});

    expect(pyTrace.stage_status[PYTHON_RUNTIME]).toBe('ok');
    expect(tsTrace.stage_status).not.toHaveProperty(PYTHON_RUNTIME);
    expect(worker!.calls()).toBe(1);
    expect(session.edge.errors).toHaveLength(0);
  });

  test.each(ARM_ITEM_IDS)('D-06: for %s both arms send the same calls in the same order with the same argument bodies', async (itemId) => {
    const session = prepared!;
    const item = goldenLines.get(itemId)!.item;
    const send = () => session.POST(itemRequest(session, item, itemRequestOptions({}, item as never)));
    const slice = async (): Promise<{ calls: FakeEdgeCall[]; trace: Trace }> => {
      const start = session.edge.calls.length;
      const response = await send();
      expect(response.status).toBe(200);
      const trace = (await response.json()) as Trace;
      return { calls: session.edge.calls.slice(start), trace };
    };

    // A warm-up request fills the per-process caches, so both measured requests read the same rows.
    await slice();
    const ts = await slice();
    const callsBefore = worker!.calls();
    const restore = await installPythonRetrieval(worker!);
    let py: { calls: FakeEdgeCall[]; trace: Trace };
    try {
      py = await slice();
    } finally {
      restore();
    }

    expect(worker!.calls() - callsBefore).toBe(1);
    expect(py.trace.stage_status[PYTHON_RUNTIME]).toBe('ok');
    expect(ts.trace.stage_status).not.toHaveProperty(PYTHON_RUNTIME);
    const rpcCalls = ts.calls.filter((call) => call.path.startsWith(RPC_PREFIX));
    expect(rpcCalls.some((call) => call.path === `${RPC_PREFIX}hybrid_search_chunks`)).toBe(true);
    for (const call of rpcCalls) expect(call.args).toBeTypeOf('object');
    expect(firstCallDifference(ts.calls, py.calls)).toBeNull();
    expect(py.trace.candidates).toEqual(ts.trace.candidates);
    expect(py.trace.kept).toEqual(ts.trace.kept);
    expect(py.trace.refused).toEqual(ts.trace.refused);
    expect(py.trace.retrieval_strategy).toEqual(ts.trace.retrieval_strategy);
    expect(without(py.trace.stage_status, PYTHON_RUNTIME)).toEqual(ts.trace.stage_status);
    expect(without(py.trace.stage_counts, PYTHON_RUNTIME)).toEqual(ts.trace.stage_counts ?? {});
    if (itemId === IGNORED_VERSIONS_ITEM_ID) expect(ts.trace.retrieval_strategy).toBe('versions_ignored');
    expect(session.edge.errors).toHaveLength(0);
  });
});

describe('comparableCalls (plan 08-21)', () => {
  const call = (path: string, args?: Record<string, unknown>): FakeEdgeCall => ({ method: 'POST', path, ...(args ? { args } : {}) });
  const hybrid = `${RPC_PREFIX}hybrid_search_chunks`;
  const first = { p_tenant_key: 's:default', p_query_embedding: [1, 0] };
  const second = { p_tenant_key: 's:default', p_query_embedding: [2, 0] };

  test('two swapped concurrent search calls compare equal', () => {
    const ts = [call('/v1/embeddings'), call(hybrid, first), call(hybrid, second)];
    const py = [call('/v1/embeddings'), call(hybrid, second), call(hybrid, first)];
    expect(firstCallDifference(ts, py)).not.toBeNull();
    expect(firstCallDifference(comparableCalls(ts), comparableCalls(py))).toBeNull();
  });

  test('a differing key order inside a run is still reported', () => {
    const reordered = { p_query_embedding: [1, 0], p_tenant_key: 's:default' };
    expect(firstCallDifference(comparableCalls([call(hybrid, first), call(hybrid, second)]), comparableCalls([call(hybrid, second), call(hybrid, reordered)]))).not.toBeNull();
  });

  test('a search call that moved across another call is still reported', () => {
    const ts = [call(hybrid, first), call('/rest/v1/rpc/rag_other'), call(hybrid, second)];
    const py = [call(hybrid, second), call('/rest/v1/rpc/rag_other'), call(hybrid, first)];
    expect(firstCallDifference(comparableCalls(ts), comparableCalls(py))).not.toBeNull();
  });

  test('dropReadiness leaves out the readiness read only', () => {
    const readiness = call('/rest/v1/rpc/rag_lexstats_status', { p_tenant_key: 's:default' });
    expect(comparableCalls([readiness, call(hybrid, first)], { dropReadiness: true })).toEqual([call(hybrid, first)]);
    expect(comparableCalls([readiness, call(hybrid, first)])).toHaveLength(2);
  });
});

describe('the same-calls comparison names the first difference', () => {
  const call = (path: string, args?: Record<string, unknown>): FakeEdgeCall => ({ method: 'POST', path, ...(args ? { args } : {}) });
  const hybrid = `${RPC_PREFIX}hybrid_search_chunks`;

  test('equal sequences compare equal; vectors compare as parsed numbers', () => {
    const args = { p_tenant_key: 's:default', p_query_embedding: [0.1, -0.25, 3e-7] };
    expect(firstCallDifference([call('/v1/embeddings'), call(hybrid, args)], [call('/v1/embeddings'), call(hybrid, JSON.parse(JSON.stringify(args)))])).toBeNull();
  });

  test('a differing path, value, key order or length is reported with its call index and argument key', () => {
    const base = { p_tenant_key: 's:default', p_match_count: 20 };
    expect(firstCallDifference([call(hybrid, base)], [call(`${RPC_PREFIX}other`, base)])).toMatch(/^call 0: POST/);
    expect(firstCallDifference([call(hybrid, base)], [call(hybrid, { ...base, p_match_count: 21 })])).toBe(`call 0 ${hybrid}: argument p_match_count differs`);
    expect(firstCallDifference([call(hybrid, base)], [call(hybrid, { p_match_count: 20, p_tenant_key: 's:default' })])).toMatch(/argument key 0 is p_tenant_key \(TS\) vs p_match_count/);
    expect(firstCallDifference([call('/v1/embeddings'), call(hybrid, base)], [call('/v1/embeddings')])).toMatch(/^call 1:/);
  });
});
