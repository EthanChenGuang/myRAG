import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';
import type { FakeEdgeCall } from '../eval/harness/fake-edge.mts';
import {
  CORPUS_DIR,
  PYTHON_RUNTIME,
  goldenLines,
  RPC_PREFIX,
  itemRequest,
  firstCallDifference,
  without,
} from './helpers/eval-python-arm-shared';
import type { Trace } from './helpers/eval-python-arm-shared';

// Plan 08-21 Task 1: the lexical ts_rank_cd leg. TS computes the tokens and sends them per variant (D-33); Python serves the leg
// through the same hybrid_search_chunks call.
describe('Python retrieval core arm, lexical search on (plan 08-21)', () => {
  const LEXICAL_ITEM_IDS = ['en-general-001', 'zh-general-001', 'en-selective-filter-001'] as const;
  let prepared: InProcessEval | undefined;
  let worker: PythonRetrievalWorker | undefined;
  let installPythonRetrieval: typeof import('../eval/harness/python-retrieval.mts').installPythonRetrieval;
  let itemRequestOptions: typeof import('../eval/harness/run-eval.mts').itemRequestOptions;
  const lexicalCounts: number[] = [];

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
      envOverrides: { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' },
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

  test.each(LEXICAL_ITEM_IDS)('for %s both arms send the same lexical calls and the traces are equal', async (itemId) => {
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
    const hybrid = ts.calls.filter((call) => call.path === `${RPC_PREFIX}hybrid_search_chunks`);
    expect(hybrid.length).toBeGreaterThan(0);
    for (const call of hybrid) {
      expect((call.args?.p_lexical_tokens as unknown[]).length).toBeGreaterThan(0);
      expect(call.args?.p_lexical_limit as number).toBeGreaterThan(0);
    }
    expect(firstCallDifference(ts.calls, py.calls)).toBeNull();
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
    lexicalCounts.push(ts.trace.stage_counts?.search?.lexical ?? 0);
  });

  test('at least one item found lexical rows on the TS arm, so the comparison is not over empty lexical legs', () => {
    expect(lexicalCounts).toHaveLength(LEXICAL_ITEM_IDS.length);
    expect(lexicalCounts.some((count) => count > 0)).toBe(true);
  });
});
