import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';
import type { FakeEdgeCall } from '../eval/harness/fake-edge.mts';
import {
  REPO_ROOT,
  CORPUS_DIR,
  FULL_GOLDEN_PATH,
  PYTHON_RUNTIME,
  itemRequest,
  firstCallDifference,
  without,
} from './helpers/eval-python-arm-shared';
import type { Trace, GoldenLine } from './helpers/eval-python-arm-shared';

// Plan 08-22c Task 5 (PYR-04): hosted rerank served by the sidecar. The Python worker reads the Cohere key and base URL from its own
// settings (rerankEnv); both arms must send the same calls in the same order, with byte-equal /v2/rerank bodies, and give equal traces.
// A second worker started without rerank env answers unserved: TS reranks, and the trace counts rank_ts_rerank_key_missing.
describe('hosted rerank served by Python (plan 08-22c)', () => {
  const HOSTED_ITEM_IDS = ['en-general-001', 'zh-general-001', 'en-no-answer-001'] as const;
  const HOSTED_ENV = {
    RAG_PIPELINE: 'v2',
    RAG_LEXICAL_SEARCH: 'true',
    RAG_RERANKER: 'auto',
    RAG_REFUSAL_THRESHOLD: 'true',
    RAG_REFUSAL_FLOOR: 'similarity',
    COHERE_API_KEY: 'cohere-fixture-placeholder-key-00000000',
  };
  const OPTIONS = { retrieval_overrides: { rerank_model: 'fake-quality-v1' } };
  const hostedItems: Map<string, GoldenLine> = new Map(
    fs
      .readFileSync(FULL_GOLDEN_PATH, 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as GoldenLine)
      .filter((item) => (HOSTED_ITEM_IDS as readonly string[]).includes(item.id))
      .map((item) => [item.id, item] as const),
  );
  let prepared: InProcessEval | undefined;
  let worker: PythonRetrievalWorker | undefined;
  let keyless: PythonRetrievalWorker | undefined;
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
      envOverrides: HOSTED_ENV,
      recordRpcArgs: true,
      recordRerankBodies: true,
    } as never);
    const serviceKey = fixtureProcessEnv(prepared.edge.url).SUPABASE_SERVICE_ROLE_KEY!;
    worker = await python.startPythonRetrievalWorker({
      edgeUrl: prepared.edge.url,
      serviceKey,
      rerankEnv: python.pythonWorkerRerankEnv(process.env),
    } as never);
    keyless = await python.startPythonRetrievalWorker({ edgeUrl: prepared.edge.url, serviceKey });
  }, 120_000);

  afterAll(async () => {
    await keyless?.close();
    await worker?.close();
    await prepared?.close();
  });

  const run = async (itemId: string, served: PythonRetrievalWorker | null) => {
    const session = prepared!;
    const item = hostedItems.get(itemId)!;
    expect(item).toBeDefined();
    const start = session.edge.calls.length;
    const restore = served ? await installPythonRetrieval(served) : null;
    try {
      const response = await session.POST(itemRequest(session, item, itemRequestOptions(OPTIONS as never, item as never)));
      expect(response.status).toBe(200);
      return { calls: session.edge.calls.slice(start), trace: (await response.json()) as Trace };
    } finally {
      restore?.();
    }
  };

  const expectEqualTraces = (ts: { trace: Trace }, py: { trace: Trace }) => {
    expect(py.trace.candidates).toEqual(ts.trace.candidates);
    expect(py.trace.kept).toEqual(ts.trace.kept);
    expect(py.trace.refused).toEqual(ts.trace.refused);
    expect(py.trace.refusal).toEqual(ts.trace.refusal);
    expect(py.trace.context).toEqual(ts.trace.context);
    expect(py.trace.used_documents).toEqual(ts.trace.used_documents);
    expect(py.trace.retrieval_strategy).toEqual(ts.trace.retrieval_strategy);
    expect(without(py.trace.stage_status, PYTHON_RUNTIME)).toEqual(ts.trace.stage_status);
    expect(without(py.trace.stage_counts, PYTHON_RUNTIME)).toEqual(ts.trace.stage_counts ?? {});
  };

  const rerankBodies = (calls: FakeEdgeCall[]) =>
    calls.filter((call) => call.path === '/v2/rerank').map((call) => (call as FakeEdgeCall & { body?: string }).body);

  test.each(HOSTED_ITEM_IDS)('for %s both arms send equal calls and rerank bodies, and Python counts rank_python', async (itemId) => {
    await run(itemId, null);
    const ts = await run(itemId, null);
    const callsBefore = worker!.calls();
    const py = await run(itemId, worker!);
    expect(worker!.calls() - callsBefore).toBe(1);
    expect(ts.trace.stage_status.rerank).toBe('ok');
    const tsBodies = rerankBodies(ts.calls);
    expect(tsBodies).toHaveLength(1);
    expect(typeof tsBodies[0]).toBe('string');
    expect(rerankBodies(py.calls)).toEqual(tsBodies);
    expect(firstCallDifference(ts.calls, py.calls)).toBeNull();
    expectEqualTraces(ts, py);
    expect(py.trace.stage_counts?.[PYTHON_RUNTIME]?.rank_python).toBe(1);
    expect(prepared!.edge.errors).toHaveLength(0);
  });

  test.each(HOSTED_ITEM_IDS)('for %s a worker without rerank env is unserved and TS reranks', async (itemId) => {
    const ts = await run(itemId, null);
    const py = await run(itemId, keyless!);
    expect(rerankBodies(ts.calls)).toHaveLength(1);
    expect(rerankBodies(py.calls)).toHaveLength(1);
    expectEqualTraces(ts, py);
    expect(py.trace.stage_counts?.[PYTHON_RUNTIME]?.rank_ts_rerank_key_missing).toBe(1);
  });
});

describe('pythonWorkerRerankEnv (plan 08-22c)', () => {
  test('passes only the four rerank names, trimmed and non-empty', async () => {
    const { pythonWorkerRerankEnv } = await import('../eval/harness/python-retrieval.mts');
    expect(
      pythonWorkerRerankEnv({
        COHERE_API_KEY: ' cohere-fixture-placeholder-key-00000000 ',
        COHERE_BASE_URL: 'http://127.0.0.1:9',
        VOYAGE_API_KEY: '  ',
        VOYAGE_BASE_URL: undefined,
        OPENAI_API_KEY: 'sk-fixture-placeholder-key-0000000000',
      }),
    ).toEqual({ COHERE_API_KEY: 'cohere-fixture-placeholder-key-00000000', COHERE_BASE_URL: 'http://127.0.0.1:9' });
  });

  test('run-eval starts the session worker with the rerank env of the applied session env', () => {
    const source = fs.readFileSync(path.join(REPO_ROOT, 'eval/harness/run-eval.mts'), 'utf8');
    const start = source.indexOf('python.startPythonRetrievalWorker(');
    expect(start).toBeGreaterThan(source.indexOf('applyFixtureProcessEnv('));
    const end = source.indexOf('});', start);
    expect(end).toBeGreaterThan(start);
    expect(source.slice(start, end)).toContain('rerankEnv: python.pythonWorkerRerankEnv(process.env)');
  });
});
