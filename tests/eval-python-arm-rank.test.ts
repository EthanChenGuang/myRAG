import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';
import type { FakeEdgeCall } from '../eval/harness/fake-edge.mts';
import { CORPUS_DIR, FULL_GOLDEN_PATH, PYTHON_RUNTIME, itemRequest, firstCallDifference, without } from './helpers/eval-python-arm-shared';
import type { Trace, GoldenLine } from './helpers/eval-python-arm-shared';

// Plan 08-22 Task 1b (PYR-04): the rank stages served by Python. On the all-off path (and with a hosted reranker resolved without a key)
// the core writes the rerank record TS resolved and decides the refusal; TS consumes the decision without recomputing it. Both arms
// must give the same candidates, refusal, context and stage records, and the Python trace counts rank_python.
describe.each([
  { name: 'all off', env: {} as Record<string, string>, rerank: 'disabled' },
  { name: 'cohere without a key, threshold on', env: { RAG_RERANKER: 'cohere', COHERE_API_KEY: '', RAG_REFUSAL_THRESHOLD: 'true' }, rerank: 'skipped' },
])('rank stages served by Python (plan 08-22): $name', ({ env, rerank }) => {
  // en-no-answer-001 is answered on the all-off path; en-no-answer-003 is the first no_answer item of golden.jsonl that TS refuses there.
  const RANK_ITEM_IDS = ['en-general-001', 'zh-general-001', 'en-no-answer-003'] as const;
  const REFUSED_ITEM_ID = 'en-no-answer-003';
  const rankItems: Map<string, GoldenLine> = new Map(
    fs
      .readFileSync(FULL_GOLDEN_PATH, 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as GoldenLine)
      .filter((item) => (RANK_ITEM_IDS as readonly string[]).includes(item.id))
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
      envOverrides: { RAG_PIPELINE: 'v2', ...env },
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

  test.each(RANK_ITEM_IDS)('for %s the Python arm ranks and refuses as TS does and counts rank_python', async (itemId) => {
    const session = prepared!;
    const item = rankItems.get(itemId)!;
    expect(item).toBeDefined();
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
    if (itemId === REFUSED_ITEM_ID) expect(ts.trace.refused).toBe(true);
    else expect(ts.trace.candidates.length).toBeGreaterThan(0);
    expect(ts.trace.stage_status.rerank).toBe(rerank);
    for (const call of [...ts.calls, ...py.calls]) expect(call.path).not.toMatch(/rerank/);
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
    expect(py.trace.stage_counts?.[PYTHON_RUNTIME]?.rank_python).toBe(1);
    expect(session.edge.errors).toHaveLength(0);
  });
});
