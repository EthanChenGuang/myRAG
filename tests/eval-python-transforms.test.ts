import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';

// Phase 8 stage 3 (PYR-03, D-19, D-04): one multi-turn fixture item served once with the native transformer and once with the
// Python transformer behind the TS QueryTransformer contract (eval-only seam), query layer on, fake query LLM on both sides. The
// query plan, candidates, kept chunks and context must be equal exactly; the Python arm carries the python_transform marker.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const ROUTE_PATH = '/api/internal/rag/run';
const PYTHON_TRANSFORM = 'python_transform';
const REWRITE_STAGES = ['condense', 'expand', 'hyde', 'decompose', 'translate'] as const;
// The tracer: a follow-up the fake model condenses (one condense call).
const TRACER_ITEM_ID = 'en-multi-turn-001';
// More multi-turn items in each fixture language.
const MULTI_TURN_IDS = ['zh-multi-turn-001', 'it-multi-turn-001', 'en-multi-turn-005'] as const;
// Compound questions the fake model splits: decompose runs in the parallel group (one group call).
const COMPOUND_IDS = ['en-compound-005', 'it-compound-006', 'zh-compound-005'] as const;

interface Trace {
  query_plan?: { standalone: string; variants?: Array<{ kind: string }> } & Record<string, unknown>;
  candidates: unknown[];
  kept: unknown[];
  context: string;
  refused: boolean;
  used_documents: unknown[];
  stage_status: Record<string, string>;
  stage_counts?: Record<string, Record<string, number>>;
}

interface GoldenLine {
  id: string;
  question: string;
  conversation?: unknown[];
}

const golden: Map<string, GoldenLine> = new Map(
  fs
    .readFileSync(GOLDEN_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as GoldenLine)
    .map((item) => [item.id, item] as const),
);

function without<T>(record: Record<string, T> | undefined, key: string): Record<string, T> {
  const { [key]: _dropped, ...rest } = record ?? {};
  return rest;
}

describe('Python transformer arm (stage 3 tracer)', () => {
  let prepared: InProcessEval | undefined;
  let worker: PythonRetrievalWorker | undefined;
  let installPythonTransforms: typeof import('../eval/harness/python-retrieval.mts').installPythonTransforms;
  let itemRequestOptions: typeof import('../eval/harness/run-eval.mts').itemRequestOptions;

  beforeAll(async () => {
    vi.resetModules();
    const harness = await import('../eval/harness/run-eval.mts');
    const python = await import('../eval/harness/python-retrieval.mts');
    const { fixtureProcessEnv } = await import('../eval/harness/fake-edge.mts');
    installPythonTransforms = python.installPythonTransforms;
    itemRequestOptions = harness.itemRequestOptions;
    prepared = await harness.prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' },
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

  async function serve(itemId: string): Promise<Trace> {
    const session = prepared!;
    const item = golden.get(itemId)!;
    const response = await session.POST(
      new NextRequest(`http://localhost${ROUTE_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-rag-eval-secret': session.secret },
        body: JSON.stringify({
          schema_version: 1,
          query: item.question,
          conversation: item.conversation ?? [],
          rag_mode: 'strict',
          web_search: false,
          options: itemRequestOptions({}, item as never),
          item_id: item.id,
        }),
      }),
    );
    expect(response.status).toBe(200);
    return (await response.json()) as Trace;
  }

  async function bothArms(itemId: string): Promise<{ ts: Trace; py: Trace; workerCalls: number }> {
    // A warm-up request fills the per-process caches, so both measured requests read the same rows.
    await serve(itemId);
    const ts = await serve(itemId);
    const before = worker!.transformCalls();
    const restore = await installPythonTransforms(worker!);
    let py: Trace;
    try {
      py = await serve(itemId);
    } finally {
      restore();
    }
    return { ts, py, workerCalls: worker!.transformCalls() - before };
  }

  function expectEqualArms(ts: Trace, py: Trace): void {
    expect(ts.query_plan).toBeDefined();
    expect(py.query_plan).toEqual(ts.query_plan);
    expect(py.candidates).toEqual(ts.candidates);
    expect(py.kept).toEqual(ts.kept);
    expect(py.context).toEqual(ts.context);
    expect(py.refused).toEqual(ts.refused);
    expect(py.used_documents).toEqual(ts.used_documents);
    expect(without(py.stage_status, PYTHON_TRANSFORM)).toEqual(ts.stage_status);
    expect(without(py.stage_counts, PYTHON_TRANSFORM)).toEqual(ts.stage_counts ?? {});
    expect(py.stage_status[PYTHON_TRANSFORM]).toBe('ok');
    expect(ts.stage_status).not.toHaveProperty(PYTHON_TRANSFORM);
  }

  test('the Python-rewritten trace of a multi-turn item equals the native one', async () => {
    const { ts, py, workerCalls } = await bothArms(TRACER_ITEM_ID);
    expectEqualArms(ts, py);
    // The follow-up was condensed by the worker: one condense call, no parallel transform routed for it.
    expect((ts.query_plan!.variants ?? []).map((variant) => variant.kind)).toContain('condensed');
    expect(ts.stage_status.condense).toBe('ok');
    expect(workerCalls).toBe(1);
    expect(py.stage_counts?.[PYTHON_TRANSFORM]).toEqual({ condense: 1 });
    expect(prepared!.edge.errors).toHaveLength(0);
  });

  test.each(MULTI_TURN_IDS)('%s: the Python arm equals the native arm', async (itemId) => {
    const { ts, py, workerCalls } = await bothArms(itemId);
    expectEqualArms(ts, py);
    expect(REWRITE_STAGES.some((stage) => ts.stage_status[stage] === 'ok')).toBe(true);
    expect(workerCalls).toBeGreaterThanOrEqual(1);
    expect(prepared!.edge.errors).toHaveLength(0);
  });

  test.each(COMPOUND_IDS)('%s: the parallel group runs in one worker call and equals the native arm', async (itemId) => {
    const { ts, py, workerCalls } = await bothArms(itemId);
    expectEqualArms(ts, py);
    expect((ts.query_plan!.variants ?? []).map((variant) => variant.kind)).toContain('sub_question');
    expect(ts.stage_status.decompose).toBe('ok');
    expect(workerCalls).toBe(1);
    expect(py.stage_counts?.[PYTHON_TRANSFORM]?.group_transforms).toBeGreaterThanOrEqual(1);
    expect(prepared!.edge.errors).toHaveLength(0);
  });

  test('without the installed override the trace carries no marker and the worker serves nothing', async () => {
    const before = worker!.transformCalls();
    const trace = await serve(TRACER_ITEM_ID);
    expect(trace.stage_status).not.toHaveProperty(PYTHON_TRANSFORM);
    expect(worker!.transformCalls()).toBe(before);
  });
});
