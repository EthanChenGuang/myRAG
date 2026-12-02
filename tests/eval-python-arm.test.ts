import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';

// Phase 8 stage 1 (PYR-01, D-31): one fixture item served once by TS v2 and once with the Python retrieval core behind the eval-only
// seam; the two traces must be equal exactly (D-16), apart from the python_runtime stage marker.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const FULL_GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const V2_ALL_OFF_PATH = path.join(REPO_ROOT, 'eval/config/runs/v2-all-off.json');
// The tracer item, one zh item and one item with a document filter (plan 08-04).
const ARM_ITEM_IDS = ['en-general-001', 'zh-general-001', 'en-selective-filter-001'] as const;
const ROUTE_PATH = '/api/internal/rag/run';
const TRACER_ITEM_ID = 'en-general-001';
const TRACER_QUESTION = 'What is the refund window for annual plans?';
const PYTHON_RUNTIME = 'python_runtime';

interface Trace {
  candidates: unknown[];
  kept: unknown[];
  refused: boolean;
  refusal?: unknown;
  context: string;
  used_documents: unknown[];
  stage_status: Record<string, string>;
  stage_counts?: Record<string, Record<string, number>>;
}

function tracerRequest(prepared: InProcessEval): NextRequest {
  return new NextRequest(`http://localhost${ROUTE_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
    body: JSON.stringify({
      schema_version: 1,
      query: TRACER_QUESTION,
      rag_mode: 'strict',
      web_search: false,
      options: {},
      item_id: TRACER_ITEM_ID,
    }),
  });
}

interface GoldenLine {
  id: string;
  question: string;
  conversation?: unknown[];
  retrieval_filters?: Record<string, unknown>;
}

const goldenLines: Map<string, { raw: string; item: GoldenLine }> = new Map(
  fs
    .readFileSync(FULL_GOLDEN_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const item = JSON.parse(line) as GoldenLine;
      return [item.id, { raw: line, item }] as const;
    })
    .filter(([id]) => (ARM_ITEM_IDS as readonly string[]).includes(id)),
);

const tmpDirs: string[] = [];

function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

function armGoldenPath(): string {
  const file = path.join(makeTmpDir('eval-python-arm-golden-'), 'arm.jsonl');
  fs.writeFileSync(file, ARM_ITEM_IDS.map((id) => `${goldenLines.get(id)!.raw}\n`).join(''));
  return file;
}

function readTraces(tracesPath: string): Trace[] {
  return fs
    .readFileSync(tracesPath, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Trace);
}

function without<T>(record: Record<string, T> | undefined, key: string): Record<string, T> {
  const { [key]: _dropped, ...rest } = record ?? {};
  return rest;
}

describe('Python retrieval core arm (stage 1 tracer)', () => {
  let prepared: InProcessEval | undefined;
  let worker: PythonRetrievalWorker | undefined;
  let installPythonRetrieval: typeof import('../eval/harness/python-retrieval.mts').installPythonRetrieval;

  beforeAll(async () => {
    vi.resetModules();
    const harness = await import('../eval/harness/run-eval.mts');
    const python = await import('../eval/harness/python-retrieval.mts');
    const { fixtureProcessEnv } = await import('../eval/harness/fake-edge.mts');
    installPythonRetrieval = python.installPythonRetrieval;
    prepared = await harness.prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: { RAG_PIPELINE: 'v2' },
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

    const restore = await installPythonRetrieval(worker!);
    let pyResponse: Response;
    try {
      pyResponse = await session.POST(tracerRequest(session));
    } finally {
      restore();
    }
    expect(pyResponse.status).toBe(200);
    const pyTrace = (await pyResponse.json()) as Trace;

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
});

describe('the --python-retrieval arm of runEval (plan 08-04)', () => {
  afterAll(() => {
    for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('every item is served by the Python core and the accounting file records it', async () => {
    expect([...goldenLines.keys()].sort()).toEqual([...ARM_ITEM_IDS].sort());
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    const outDir = makeTmpDir('eval-python-arm-out-');
    const result = await runEval({
      goldenPath: armGoldenPath(),
      corpusDir: CORPUS_DIR,
      outDir,
      deploymentMode: 'single-tenant',
      runConfig: loadRunConfig(V2_ALL_OFF_PATH),
      pythonRetrieval: true,
    });
    expect(result.edgeErrors).toBe(0);
    const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-retrieval.json'), 'utf8'));
    expect(accounting).toEqual({ worker_calls: 3, python_traces: 3, search_without_python: 0 });
    const traces = readTraces(result.tracesPath);
    expect(traces).toHaveLength(3);
    for (const trace of traces) expect(trace.stage_status[PYTHON_RUNTIME]).toBe('ok');
  });

  test('a session whose delegate was removed before the loop makes runEval reject with the accounting mismatch', async () => {
    vi.resetModules();
    const harness = await import('../eval/harness/run-eval.mts');
    const session = await harness.prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: { RAG_PIPELINE: 'v2' },
      pythonRetrieval: true,
    });
    // Imported after the session applied its env: the app modules read the env once, at first import.
    const depsModule = await import('../src/lib/rag/deps.ts');
    try {
      expect(depsModule.getRagDeps().retrievalCore).toBeTypeOf('function');
      depsModule.setRagDepsForTests({ retrievalCore: undefined });
      const outDir = makeTmpDir('eval-python-arm-out-');
      await expect(
        harness.runEval({
          goldenPath: armGoldenPath(),
          corpusDir: CORPUS_DIR,
          outDir,
          deploymentMode: 'single-tenant',
          retainInProcess: session,
          pythonRetrieval: true,
        }),
      ).rejects.toThrow(/python retrieval accounting mismatch: the Python worker served no call/);
      const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-retrieval.json'), 'utf8'));
      expect(accounting).toEqual({ worker_calls: 0, python_traces: 0, search_without_python: 3 });
    } finally {
      await session.close();
    }
    expect(depsModule.getRagDeps().retrievalCore).toBeUndefined();
  });
});
