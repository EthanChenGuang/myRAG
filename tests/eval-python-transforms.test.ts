import fs from 'node:fs';
import os from 'node:os';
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
const QUERY_LAYER_RUN_CONFIG = path.join(REPO_ROOT, 'eval/config/runs/query-layer-llamaindex.json');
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

  async function post(body: Record<string, unknown>): Promise<Trace> {
    const session = prepared!;
    const response = await session.POST(
      new NextRequest(`http://localhost${ROUTE_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-rag-eval-secret': session.secret },
        body: JSON.stringify({ schema_version: 1, rag_mode: 'strict', web_search: false, ...body }),
      }),
    );
    expect(response.status).toBe(200);
    return (await response.json()) as Trace;
  }

  async function serve(itemId: string, extraOptions: Record<string, unknown> = {}): Promise<Trace> {
    const item = golden.get(itemId)!;
    return post({
      query: item.question,
      conversation: item.conversation ?? [],
      options: { ...itemRequestOptions({}, item as never), ...extraOptions },
      item_id: item.id,
    });
  }

  async function bothArms(itemId: string, extraOptions: Record<string, unknown> = {}): Promise<{ ts: Trace; py: Trace; workerCalls: number }> {
    // A warm-up request fills the per-process caches, so both measured requests read the same rows.
    await serve(itemId, extraOptions);
    const ts = await serve(itemId, extraOptions);
    const before = worker!.transformCalls();
    const restore = await installPythonTransforms(worker!);
    let py: Trace;
    try {
      py = await serve(itemId, extraOptions);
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

  test('stage-3 WR-02: max_sub_questions 0, which QueryParams allows, gives the native plan in the Python arm', async () => {
    const { ts, py } = await bothArms('en-compound-005', { query_params: { max_sub_questions: 0 } });
    expectEqualArms(ts, py);
    // Natively decompose still runs and is capped to nothing.
    expect(ts.stage_status.decompose).toBe('ok');
    expect((ts.query_plan!.variants ?? []).map((variant) => variant.kind)).not.toContain('sub_question');
    expect(prepared!.edge.errors).toHaveLength(0);
  });

  test('stage-3 WR-03: a slow HyDE never times out expand under its own stage timeout; expand is ok in both arms', async () => {
    // The reviewer's scenario: stage_timeouts_ms.expand 600 and the fixture HyDE delay probe (delay_ms 2000, no HyDE timeout).
    const body = {
      query: 'synthetic hyde delay probe',
      conversation: [],
      options: { query_transforms: { hyde: true }, stage_timeouts_ms: { expand: 600 } },
    };
    await post(body);
    const ts = await post(body);
    const restore = await installPythonTransforms(worker!);
    let py: Trace;
    try {
      py = await post(body);
    } finally {
      restore();
    }
    expect(ts.stage_status).toMatchObject({ expand: 'ok', hyde: 'ok' });
    expectEqualArms(ts, py);
    expect(prepared!.edge.errors).toHaveLength(0);
  }, 60_000);

  test('without the installed override the trace carries no marker and the worker serves nothing', async () => {
    const before = worker!.transformCalls();
    const trace = await serve(TRACER_ITEM_ID);
    expect(trace.stage_status).not.toHaveProperty(PYTHON_TRANSFORM);
    expect(worker!.transformCalls()).toBe(before);
  });
});

// Plan 08-15 Task 3: the --python-transforms arm of runEval. Three items: a follow-up condensed by the worker, a compound question
// decomposed in one group call, and an item the gate does not rewrite (no worker call, no marker).
const RUN_ITEM_IDS = [TRACER_ITEM_ID, 'en-compound-005', 'en-general-001'] as const;

describe('the --python-transforms arm of runEval (plan 08-15)', () => {
  const tmpDirs: string[] = [];
  const makeTmpDir = (prefix: string) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tmpDirs.push(dir);
    return dir;
  };
  const runGoldenPath = () => {
    const raw = new Map(
      fs
        .readFileSync(GOLDEN_PATH, 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => [(JSON.parse(line) as GoldenLine).id, line] as const),
    );
    const file = path.join(makeTmpDir('eval-python-transforms-golden-'), 'arm.jsonl');
    fs.writeFileSync(file, RUN_ITEM_IDS.map((id) => `${raw.get(id)!}\n`).join(''));
    return file;
  };
  const readTraces = (tracesPath: string) =>
    fs
      .readFileSync(tracesPath, 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as Trace & { item_id: string });

  afterAll(() => {
    for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the worker serves every rewrite and the accounting file records it', async () => {
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    const outDir = makeTmpDir('eval-python-transforms-out-');
    const result = await runEval({
      goldenPath: runGoldenPath(),
      corpusDir: CORPUS_DIR,
      outDir,
      deploymentMode: 'single-tenant',
      runConfig: loadRunConfig(QUERY_LAYER_RUN_CONFIG),
      pythonTransforms: true,
    });
    expect(result.edgeErrors).toBe(0);
    const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-transforms.json'), 'utf8'));
    expect(accounting).toEqual({
      worker_calls: 2,
      worker_failures: 0,
      unsupported: 0,
      transform_errors: 0,
      python_traces: 2,
      rewrite_traces: 2,
      rewrite_without_python: 0,
    });
    const byId = new Map(readTraces(result.tracesPath).map((trace) => [trace.item_id, trace] as const));
    expect([...byId.keys()].sort()).toEqual([...RUN_ITEM_IDS].sort());
    expect(byId.get(TRACER_ITEM_ID)!.stage_status).toMatchObject({ condense: 'ok', [PYTHON_TRANSFORM]: 'ok' });
    expect(byId.get('en-compound-005')!.stage_status).toMatchObject({ decompose: 'ok', [PYTHON_TRANSFORM]: 'ok' });
    expect(byId.get('en-general-001')!.stage_status).not.toHaveProperty(PYTHON_TRANSFORM);
  }, 240_000);

  test('a session whose override was removed before the loop makes runEval reject with the accounting mismatch', async () => {
    vi.resetModules();
    const harness = await import('../eval/harness/run-eval.mts');
    const session = await harness.prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' },
      queryLayer: true,
      pythonTransforms: true,
    });
    // Imported after the session applied its env: the app modules read the env once, at first import.
    const depsModule = await import('../src/lib/rag/deps.ts');
    try {
      expect(depsModule.getRagDeps().queryTransformerOverride).toBeTypeOf('function');
      depsModule.setRagDepsForTests({ queryTransformerOverride: undefined });
      const outDir = makeTmpDir('eval-python-transforms-out-');
      await expect(
        harness.runEval({
          goldenPath: runGoldenPath(),
          corpusDir: CORPUS_DIR,
          outDir,
          deploymentMode: 'single-tenant',
          retainInProcess: session,
          pythonTransforms: true,
        }),
      ).rejects.toThrow(/python transforms accounting mismatch: the Python worker served no transform call/);
      const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-transforms.json'), 'utf8'));
      expect(accounting).toEqual({
        worker_calls: 0,
        worker_failures: 0,
        unsupported: 0,
        transform_errors: 0,
        python_traces: 0,
        rewrite_traces: 2,
        rewrite_without_python: 2,
      });
    } finally {
      await session.close();
    }
    expect(depsModule.getRagDeps().queryTransformerOverride).toBeUndefined();
  }, 240_000);

  test('the accounting fails a run the worker did not serve, a rewrite without the marker, a worker failure or an unsupported input', async () => {
    const { pythonTransformsAccounting, pythonTransformsAccountingProblem } = await import('../eval/harness/python-retrieval.mts');
    const rewrote = { stage_status: { condense: 'ok', [PYTHON_TRANSFORM]: 'ok' } };
    const native = { stage_status: { expand: 'ok' } };
    const plain = { stage_status: { search: 'ok', expand_parents: 'ok' } };
    const worker = (calls: number, extra: Partial<Record<'worker_failures' | 'unsupported' | 'transform_errors', number>> = {}) => ({
      worker_calls: calls,
      worker_failures: 0,
      unsupported: 0,
      transform_errors: 0,
      ...extra,
    });
    expect(pythonTransformsAccountingProblem(pythonTransformsAccounting(worker(2), [rewrote, plain]))).toBeNull();
    expect(pythonTransformsAccountingProblem(pythonTransformsAccounting(worker(0), [plain]))).toMatch(/served no transform call/);
    expect(pythonTransformsAccountingProblem(pythonTransformsAccounting(worker(3), [plain]))).toMatch(/no trace carries python_transform/);
    expect(pythonTransformsAccountingProblem(pythonTransformsAccounting(worker(1), [rewrote, rewrote]))).toMatch(/worker_calls 1 < python_traces 2/);
    expect(pythonTransformsAccountingProblem(pythonTransformsAccounting(worker(2), [rewrote, native]))).toMatch(/1 trace\(s\) rewrote without python_transform/);
    // WR-01: a failed worker call or a refused input fails the run, even when every rewrite carries the marker.
    expect(pythonTransformsAccountingProblem(pythonTransformsAccounting(worker(2, { worker_failures: 1 }), [rewrote]))).toMatch(/1 worker failure\(s\)/);
    expect(pythonTransformsAccountingProblem(pythonTransformsAccounting(worker(2, { unsupported: 2 }), [rewrote]))).toMatch(/2 unsupported input\(s\)/);
    // A fake-LLM transform error is an ordinary skip, recorded but not a failure.
    const withLlmError = pythonTransformsAccounting(worker(2, { transform_errors: 3 }), [rewrote]);
    expect(withLlmError.transform_errors).toBe(3);
    expect(pythonTransformsAccountingProblem(withLlmError)).toBeNull();
  });
});

// Stage-3 review WR-01: the Python arm's own failures (a worker 500, a reply the adapter refuses, an input this port does not serve)
// must fail the run instead of passing as ordinary transform skips.
describe('the --python-transforms accounting fails closed (stage-3 WR-01)', () => {
  const tmpDirs: string[] = [];
  const makeTmpDir = (prefix: string) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tmpDirs.push(dir);
    return dir;
  };
  const goldenFile = () => {
    const raw = new Map(
      fs
        .readFileSync(GOLDEN_PATH, 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => [(JSON.parse(line) as GoldenLine).id, line] as const),
    );
    const file = path.join(makeTmpDir('eval-python-transforms-wr01-golden-'), 'arm.jsonl');
    fs.writeFileSync(file, RUN_ITEM_IDS.map((id) => `${raw.get(id)!}\n`).join(''));
    return file;
  };
  const readAccounting = (outDir: string) => JSON.parse(fs.readFileSync(path.join(outDir, 'python-transforms.json'), 'utf8'));

  afterAll(() => {
    vi.restoreAllMocks();
    for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a worker 500 and a reply the adapter refuses each fail the run', async () => {
    vi.resetModules();
    const harness = await import('../eval/harness/run-eval.mts');
    const session = await harness.prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' },
      queryLayer: true,
      pythonTransforms: true,
    });
    const realFetch = globalThis.fetch;
    // Only the worker's group route is replaced; condense, the fake edge and everything else reach the real servers.
    const replaceGroup = (reply: () => Response) =>
      vi.spyOn(globalThis, 'fetch').mockImplementation((input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        return url.endsWith('/v1/eval/query/group') ? Promise.resolve(reply()) : realFetch(input, init);
      });
    const run = (outDir: string) =>
      harness.runEval({ goldenPath: goldenFile(), corpusDir: CORPUS_DIR, outDir, deploymentMode: 'single-tenant', retainInProcess: session, pythonTransforms: true });
    try {
      const status500 = makeTmpDir('eval-python-transforms-wr01-500-');
      const spy500 = replaceGroup(() => new Response(JSON.stringify({ error: 'internal' }), { status: 500, headers: { 'content-type': 'application/json' } }));
      try {
        await expect(run(status500)).rejects.toThrow(/python transforms accounting mismatch: 1 worker failure\(s\)/);
      } finally {
        spy500.mockRestore();
      }
      expect(readAccounting(status500)).toMatchObject({ worker_calls: 1, worker_failures: 1, unsupported: 0, transform_errors: 0, python_traces: 1 });

      const refusedDir = makeTmpDir('eval-python-transforms-wr01-refused-');
      const spyRefused = replaceGroup(() => new Response(JSON.stringify({}), { status: 200, headers: { 'content-type': 'application/json' } }));
      try {
        await expect(run(refusedDir)).rejects.toThrow(/python transforms accounting mismatch: 1 worker failure\(s\)/);
      } finally {
        spyRefused.mockRestore();
      }
      // The refused 200 is not counted as a served call.
      expect(readAccounting(refusedDir)).toMatchObject({ worker_calls: 1, worker_failures: 1, unsupported: 0, python_traces: 1 });

      // The same session with the real worker passes again.
      const okDir = makeTmpDir('eval-python-transforms-wr01-ok-');
      await run(okDir);
      expect(readAccounting(okDir)).toMatchObject({ worker_calls: 2, worker_failures: 0, unsupported: 0, python_traces: 2, rewrite_without_python: 0 });
    } finally {
      await session.close();
    }
  }, 240_000);

  test('an input this port does not serve (sub-question filters) fails the run', async () => {
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    const configFile = path.join(makeTmpDir('eval-python-transforms-wr01-config-'), 'subq-filters.json');
    fs.writeFileSync(
      configFile,
      `${JSON.stringify({ name: 'wr01-subq-filters', env: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_SUBQ_FILTERS: 'true' }, overrides: null })}\n`,
    );
    const outDir = makeTmpDir('eval-python-transforms-wr01-unsupported-');
    await expect(
      runEval({ goldenPath: goldenFile(), corpusDir: CORPUS_DIR, outDir, deploymentMode: 'single-tenant', runConfig: loadRunConfig(configFile), pythonTransforms: true }),
    ).rejects.toThrow(/python transforms accounting mismatch: \d+ unsupported input\(s\)/);
    const accounting = readAccounting(outDir);
    expect(accounting.unsupported).toBeGreaterThanOrEqual(1);
    expect(accounting.worker_failures).toBe(0);
  }, 240_000);
});
