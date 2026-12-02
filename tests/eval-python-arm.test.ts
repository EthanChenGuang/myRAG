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
