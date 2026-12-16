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
  goldenLines,
  RPC_PREFIX,
  itemRequest,
  firstCallDifference,
  without,
} from './helpers/eval-python-arm-shared';
import type { Trace } from './helpers/eval-python-arm-shared';

// Plan 08-21 Task 3: the BM25 ladder on the fake edge, with raw and with cluster document frequencies. Each process caches the
// readiness read on its own, so the calls are compared without it; every readiness read must carry the tenant key alone.
const BM25_SESSIONS = [
  {
    name: 'bm25',
    env: { RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_BM25_K1: '1.2', RAG_LEXICAL_BM25_B: '0.75' },
    codes: ['lexical_scoring_bm25'],
  },
  {
    name: 'bm25 with cluster document frequencies',
    env: {
      RAG_LEXICAL_SEARCH: 'true',
      RAG_LEXICAL_SCORING: 'bm25',
      RAG_LEXICAL_BM25_K1: '1.2',
      RAG_LEXICAL_BM25_B: '0.75',
      RAG_DUP_CLUSTERS: 'true',
      RAG_LEXICAL_DF_MODE: 'cluster',
    },
    codes: ['lexical_scoring_bm25', 'lexical_df_cluster'],
  },
] as const;

describe.each(BM25_SESSIONS)('Python retrieval core arm, $name (plan 08-21)', ({ env, codes }) => {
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

  test.each(ARM_ITEM_IDS)('for %s both arms send the same BM25 calls and the traces are equal', async (itemId) => {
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
    expect(ts.calls.some((call) => call.path === `${RPC_PREFIX}rag_bm25_search_chunks`)).toBe(true);
    for (const call of [...ts.calls, ...py.calls].filter((entry) => entry.path === `${RPC_PREFIX}rag_lexstats_status`)) {
      expect(call.args).toEqual({ p_tenant_key: 's:default' });
    }
    expect(firstCallDifference(comparableCalls(ts.calls, { dropReadiness: true }), comparableCalls(py.calls, { dropReadiness: true }))).toBeNull();
    for (const code of codes) expect(ts.trace.retrieval_strategy).toContain(code);
    if (itemId === IGNORED_VERSIONS_ITEM_ID) expect(ts.trace.retrieval_strategy.startsWith('versions_ignored;lexical_scoring_bm25')).toBe(true);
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
