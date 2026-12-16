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

// WR-04: the D-06 same-calls proof with a personal tenant (multi-tenant mode) and RAG_DOC_ACCESS_GROUPS=on, so the tenant key and the
// access arguments the seam turns into wire fields reach hybrid_search_chunks byte for byte as on the TS path.
describe('Python retrieval core arm, multi-tenant with access groups on (WR-04)', () => {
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
      deploymentMode: 'multi-tenant',
      envOverrides: { RAG_PIPELINE: 'v2', RAG_DOC_ACCESS_GROUPS: 'on' },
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

  test.each(['en-general-001', 'zh-general-001'] as const)('D-06: for %s both arms send the same calls and the traces are equal', async (itemId) => {
    const session = prepared!;
    const item = goldenLines.get(itemId)!.item;
    const options = { ...itemRequestOptions({}, item as never), user_id: session.fixtureUserId };
    const slice = async (): Promise<{ calls: FakeEdgeCall[]; trace: Trace }> => {
      const start = session.edge.calls.length;
      const response = await session.POST(itemRequest(session, item, options));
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
      expect(call.args?.p_tenant_key).toBe(`u:${session.fixtureUserId}`);
      // Access is on: every search carries the caller's access arguments. The fixture user administers its own tenant, so the
      // eval identity resolves to admin_all here; keys is driven at the seam (tests/rag/v2/python-core-seam.test.ts, WR-04).
      expect(call.args?.p_access_keys).toEqual(['all']);
      expect(call.args?.p_access_all).toBe(true);
    }
    expect(firstCallDifference(ts.calls, py.calls)).toBeNull();
    expect(ts.trace.candidates.length).toBeGreaterThan(0);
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
