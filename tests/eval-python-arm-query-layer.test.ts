import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';
import type { FakeEdgeCall } from '../eval/harness/fake-edge.mts';
import { comparableCalls } from './helpers/python-parity-calls';
import {
  CORPUS_DIR,
  FULL_GOLDEN_PATH,
  PYTHON_RUNTIME,
  RPC_PREFIX,
  itemRequest,
  firstCallDifference,
  without,
} from './helpers/eval-python-arm-shared';
import type { Trace, GoldenLine } from './helpers/eval-python-arm-shared';

// Plan 08-21 Task 2: a query-layer session searches several variants (condensed, expanded, sub-questions, translated) concurrently;
// both arms must send the same calls, compared through comparableCalls because concurrent searches arrive in no defined order.
describe('Python retrieval core arm, query layer on: several variants (plan 08-21)', () => {
  const VARIANT_ITEM_IDS = ['en-multi-turn-001', 'en-compound-005', 'zh-compound-005'] as const;
  const variantItems: Map<string, GoldenLine> = new Map(
    fs
      .readFileSync(FULL_GOLDEN_PATH, 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as GoldenLine)
      .filter((item) => (VARIANT_ITEM_IDS as readonly string[]).includes(item.id))
      .map((item) => [item.id, item] as const),
  );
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
      envOverrides: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' },
      recordRpcArgs: true,
    });
    worker = await python.startPythonRetrievalWorker({
      edgeUrl: prepared.edge.url,
      serviceKey: fixtureProcessEnv(prepared.edge.url).SUPABASE_SERVICE_ROLE_KEY!,
    });
  }, 120_000);

  afterAll(async () => {
    await worker?.close();
    await prepared?.close();
  });

  test.each(VARIANT_ITEM_IDS)('for %s both arms send the same calls and the traces are equal', async (itemId) => {
    const session = prepared!;
    const item = variantItems.get(itemId)!;
    expect(item).toBeDefined();
    const send = () => session.POST(itemRequest(session, item, itemRequestOptions({}, item as never)));
    const slice = async (): Promise<{ calls: FakeEdgeCall[]; trace: Trace & { query_plan?: unknown } }> => {
      const start = session.edge.calls.length;
      const response = await send();
      expect(response.status).toBe(200);
      const trace = (await response.json()) as Trace & { query_plan?: unknown };
      return { calls: session.edge.calls.slice(start), trace };
    };

    await slice();
    const ts = await slice();
    const callsBefore = worker!.calls();
    const restore = await installPythonRetrieval(worker!);
    let py: { calls: FakeEdgeCall[]; trace: Trace & { query_plan?: unknown } };
    try {
      py = await slice();
    } finally {
      restore();
    }

    expect(worker!.calls() - callsBefore).toBe(1);
    expect(ts.calls.filter((call) => call.path === `${RPC_PREFIX}hybrid_search_chunks`).length).toBeGreaterThanOrEqual(2);
    expect(firstCallDifference(comparableCalls(ts.calls), comparableCalls(py.calls))).toBeNull();
    expect(ts.trace.query_plan).toBeDefined();
    expect(py.trace.query_plan).toEqual(ts.trace.query_plan);
    expect(py.trace.candidates).toEqual(ts.trace.candidates);
    expect(py.trace.kept).toEqual(ts.trace.kept);
    expect(py.trace.refused).toEqual(ts.trace.refused);
    expect(py.trace.refusal).toEqual(ts.trace.refusal);
    expect(py.trace.context).toEqual(ts.trace.context);
    expect(py.trace.used_documents).toEqual(ts.trace.used_documents);
    expect(py.trace.retrieval_strategy).toEqual(ts.trace.retrieval_strategy);
    expect(without(py.trace.stage_status, PYTHON_RUNTIME)).toEqual(ts.trace.stage_status);
    expect(without(py.trace.stage_counts, PYTHON_RUNTIME)).toEqual(ts.trace.stage_counts ?? {});
    expect(py.trace.stage_status[PYTHON_RUNTIME]).toBe('ok');
    expect(session.edge.errors).toHaveLength(0);
  });
});
