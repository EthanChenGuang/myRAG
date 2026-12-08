import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { InProcessEval } from '../eval/harness/run-eval.mts';
import type { PythonRetrievalWorker } from '../eval/harness/python-retrieval.mts';
import type { FakeEdgeCall } from '../eval/harness/fake-edge.mts';
import { comparableCalls } from './helpers/python-parity-calls';

// Phase 8 stage 1 (PYR-01, D-31): one fixture item served once by TS v2 and once with the Python retrieval core behind the eval-only
// seam; the two traces must be equal exactly (D-16), apart from the python_runtime stage marker. Since plan 08-20 (PYR-04) the Python
// arm reaches the core through the real contract: a token minted from the request's scope and POST /v1/retrieve on the production app.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const FULL_GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const V2_ALL_OFF_PATH = path.join(REPO_ROOT, 'eval/config/runs/v2-all-off.json');
// The tracer item, one zh item, one item with a document filter (plan 08-04) and one asking for all versions, which TS ignores
// while RAG_VERSION_SCOPE is off (search detail versions_ignored).
const ARM_ITEM_IDS = ['en-general-001', 'zh-general-001', 'en-selective-filter-001', 'en-general-007'] as const;
const IGNORED_VERSIONS_ITEM_ID = 'en-general-007';
const ROUTE_PATH = '/api/internal/rag/run';
const TRACER_ITEM_ID = 'en-general-001';
const TRACER_QUESTION = 'What is the refund window for annual plans?';
const PYTHON_RUNTIME = 'python_runtime';

interface Trace {
  item_id?: string;
  candidates: unknown[];
  kept: unknown[];
  refused: boolean;
  refusal?: unknown;
  context: string;
  used_documents: unknown[];
  stage_status: Record<string, string>;
  stage_counts?: Record<string, Record<string, number>>;
  retrieval_strategy: string;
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

const RPC_PREFIX = '/rest/v1/rpc/';

function itemRequest(prepared: InProcessEval, item: GoldenLine, options: unknown): NextRequest {
  return new NextRequest(`http://localhost${ROUTE_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
    body: JSON.stringify({
      schema_version: 1,
      query: item.question,
      conversation: item.conversation ?? [],
      rag_mode: 'strict',
      web_search: false,
      options,
      item_id: item.id,
    }),
  });
}

function canonical(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * The first difference between two call sequences: the call index and, for an rpc call, the argument key whose value or position
 * differs; null when both sequences send the same calls in the same order with deep-equal argument bodies in the same key order.
 */
function firstCallDifference(expected: FakeEdgeCall[], actual: FakeEdgeCall[]): string | null {
  const length = Math.max(expected.length, actual.length);
  for (let index = 0; index < length; index += 1) {
    const a = expected[index];
    const b = actual[index];
    if (!a || !b) return `call ${index}: ${a ? a.path : 'none'} (TS) vs ${b ? b.path : 'none'} (Python)`;
    if (a.method !== b.method || a.path !== b.path) return `call ${index}: ${a.method} ${a.path} (TS) vs ${b.method} ${b.path} (Python)`;
    if (!a.path.startsWith(RPC_PREFIX)) continue;
    const aKeys = Object.keys(a.args ?? {});
    const bKeys = Object.keys(b.args ?? {});
    const keyLength = Math.max(aKeys.length, bKeys.length);
    for (let k = 0; k < keyLength; k += 1) {
      if (aKeys[k] !== bKeys[k]) return `call ${index} ${a.path}: argument key ${k} is ${aKeys[k] ?? 'none'} (TS) vs ${bKeys[k] ?? 'none'} (Python)`;
      const key = aKeys[k]!;
      if (canonical(a.args![key]) !== canonical(b.args![key])) return `call ${index} ${a.path}: argument ${key} differs`;
    }
  }
  return null;
}

function without<T>(record: Record<string, T> | undefined, key: string): Record<string, T> {
  const { [key]: _dropped, ...rest } = record ?? {};
  return rest;
}

describe('Python retrieval core arm (stage 1 tracer)', () => {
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
      envOverrides: { RAG_PIPELINE: 'v2' },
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

  test('the Python-served trace equals the TS-served trace of the same item', async () => {
    const session = prepared!;
    const tsResponse = await session.POST(tracerRequest(session));
    expect(tsResponse.status).toBe(200);
    const tsTrace = (await tsResponse.json()) as Trace;

    // Plan 08-20: the Python arm goes through the real contract; record what reaches the worker.
    const realFetch = globalThis.fetch;
    const workerPosts: Array<{ url: string; body: string }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith(worker!.url)) workerPosts.push({ url, body: String(init?.body ?? '') });
      return realFetch(input, init);
    });
    const restore = await installPythonRetrieval(worker!);
    let pyResponse: Response;
    try {
      pyResponse = await session.POST(tracerRequest(session));
    } finally {
      restore();
      fetchSpy.mockRestore();
    }
    expect(pyResponse.status).toBe(200);
    const pyTrace = (await pyResponse.json()) as Trace;

    expect(workerPosts.map((post) => post.url)).toEqual([`${worker!.url}/v1/retrieve`]);
    const sent = JSON.parse(workerPosts[0]!.body) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(['contract_version', 'payload', 'token']);
    expect(typeof sent.token).toBe('string');
    const payload = JSON.parse(sent.payload as string) as Record<string, unknown>;
    for (const field of ['tenant_key', 'access', 'access_keys', 'profile', 'user_id']) expect(payload).not.toHaveProperty(field);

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

  test.each(ARM_ITEM_IDS)('D-06: for %s both arms send the same calls in the same order with the same argument bodies', async (itemId) => {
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

    // A warm-up request fills the per-process caches, so both measured requests read the same rows.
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
    expect(py.trace.stage_status[PYTHON_RUNTIME]).toBe('ok');
    expect(ts.trace.stage_status).not.toHaveProperty(PYTHON_RUNTIME);
    const rpcCalls = ts.calls.filter((call) => call.path.startsWith(RPC_PREFIX));
    expect(rpcCalls.some((call) => call.path === `${RPC_PREFIX}hybrid_search_chunks`)).toBe(true);
    for (const call of rpcCalls) expect(call.args).toBeTypeOf('object');
    expect(firstCallDifference(ts.calls, py.calls)).toBeNull();
    expect(py.trace.candidates).toEqual(ts.trace.candidates);
    expect(py.trace.kept).toEqual(ts.trace.kept);
    expect(py.trace.refused).toEqual(ts.trace.refused);
    expect(py.trace.retrieval_strategy).toEqual(ts.trace.retrieval_strategy);
    expect(without(py.trace.stage_status, PYTHON_RUNTIME)).toEqual(ts.trace.stage_status);
    expect(without(py.trace.stage_counts, PYTHON_RUNTIME)).toEqual(ts.trace.stage_counts ?? {});
    if (itemId === IGNORED_VERSIONS_ITEM_ID) expect(ts.trace.retrieval_strategy).toBe('versions_ignored');
    expect(session.edge.errors).toHaveLength(0);
  });
});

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

describe('comparableCalls (plan 08-21)', () => {
  const call = (path: string, args?: Record<string, unknown>): FakeEdgeCall => ({ method: 'POST', path, ...(args ? { args } : {}) });
  const hybrid = `${RPC_PREFIX}hybrid_search_chunks`;
  const first = { p_tenant_key: 's:default', p_query_embedding: [1, 0] };
  const second = { p_tenant_key: 's:default', p_query_embedding: [2, 0] };

  test('two swapped concurrent search calls compare equal', () => {
    const ts = [call('/v1/embeddings'), call(hybrid, first), call(hybrid, second)];
    const py = [call('/v1/embeddings'), call(hybrid, second), call(hybrid, first)];
    expect(firstCallDifference(ts, py)).not.toBeNull();
    expect(firstCallDifference(comparableCalls(ts), comparableCalls(py))).toBeNull();
  });

  test('a differing key order inside a run is still reported', () => {
    const reordered = { p_query_embedding: [1, 0], p_tenant_key: 's:default' };
    expect(firstCallDifference(comparableCalls([call(hybrid, first), call(hybrid, second)]), comparableCalls([call(hybrid, second), call(hybrid, reordered)]))).not.toBeNull();
  });

  test('a search call that moved across another call is still reported', () => {
    const ts = [call(hybrid, first), call('/rest/v1/rpc/rag_other'), call(hybrid, second)];
    const py = [call(hybrid, second), call('/rest/v1/rpc/rag_other'), call(hybrid, first)];
    expect(firstCallDifference(comparableCalls(ts), comparableCalls(py))).not.toBeNull();
  });

  test('dropReadiness leaves out the readiness read only', () => {
    const readiness = call('/rest/v1/rpc/rag_lexstats_status', { p_tenant_key: 's:default' });
    expect(comparableCalls([readiness, call(hybrid, first)], { dropReadiness: true })).toEqual([call(hybrid, first)]);
    expect(comparableCalls([readiness, call(hybrid, first)])).toHaveLength(2);
  });
});

describe('the same-calls comparison names the first difference', () => {
  const call = (path: string, args?: Record<string, unknown>): FakeEdgeCall => ({ method: 'POST', path, ...(args ? { args } : {}) });
  const hybrid = `${RPC_PREFIX}hybrid_search_chunks`;

  test('equal sequences compare equal; vectors compare as parsed numbers', () => {
    const args = { p_tenant_key: 's:default', p_query_embedding: [0.1, -0.25, 3e-7] };
    expect(firstCallDifference([call('/v1/embeddings'), call(hybrid, args)], [call('/v1/embeddings'), call(hybrid, JSON.parse(JSON.stringify(args)))])).toBeNull();
  });

  test('a differing path, value, key order or length is reported with its call index and argument key', () => {
    const base = { p_tenant_key: 's:default', p_match_count: 20 };
    expect(firstCallDifference([call(hybrid, base)], [call(`${RPC_PREFIX}other`, base)])).toMatch(/^call 0: POST/);
    expect(firstCallDifference([call(hybrid, base)], [call(hybrid, { ...base, p_match_count: 21 })])).toBe(`call 0 ${hybrid}: argument p_match_count differs`);
    expect(firstCallDifference([call(hybrid, base)], [call(hybrid, { p_match_count: 20, p_tenant_key: 's:default' })])).toMatch(/argument key 0 is p_tenant_key \(TS\) vs p_match_count/);
    expect(firstCallDifference([call('/v1/embeddings'), call(hybrid, base)], [call('/v1/embeddings')])).toMatch(/^call 1:/);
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
    expect(accounting).toEqual({ worker_calls: 4, python_traces: 4, search_without_python: 0 });
    const traces = readTraces(result.tracesPath);
    expect(traces).toHaveLength(4);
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
      expect(accounting).toEqual({ worker_calls: 0, python_traces: 0, search_without_python: 4 });
    } finally {
      await session.close();
    }
    expect(depsModule.getRagDeps().retrievalCore).toBeUndefined();
  });
});

// Plan 08-26: the fallback pair. Every retrieve call answers 500, the eval seam falls back to TS as the production hand-off does, and
// the accounting requires zero served calls and one forced failure per searched trace.
describe('the --python-retrieval-fail arm of runEval (plan 08-26)', () => {
  afterAll(() => {
    for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the fallback accounting fails closed', async () => {
    const python = await import('../eval/harness/python-retrieval.mts');
    const skipped = { stage_status: { search: 'ok', python_runtime: 'skipped' } };
    const ok = python.pythonRetrievalFallbackAccounting(0, 2, [skipped, skipped]);
    expect(ok).toEqual({ mode: 'forced_failure', worker_calls: 0, forced_failures: 2, python_traces: 0, skipped_traces: 2, search_without_python: 0 });
    expect(python.pythonRetrievalFallbackAccountingProblem(ok)).toBeNull();
    const served = python.pythonRetrievalFallbackAccounting(1, 1, [skipped, { stage_status: { search: 'ok', python_runtime: 'ok' } }]);
    expect(python.pythonRetrievalFallbackAccountingProblem(served)).toMatch(/served 1 call/);
    expect(python.pythonRetrievalFallbackAccountingProblem(python.pythonRetrievalFallbackAccounting(0, 0, []))).toMatch(/no retrieve call/);
    expect(python.pythonRetrievalFallbackAccountingProblem(python.pythonRetrievalFallbackAccounting(0, 2, [skipped]))).toMatch(/skipped_traces 1 != forced_failures 2/);
    const searchedWithout = python.pythonRetrievalFallbackAccounting(0, 1, [skipped, { stage_status: { search: 'ok' } }]);
    expect(python.pythonRetrievalFallbackAccountingProblem(searchedWithout)).toMatch(/1 trace\(s\) searched without python_runtime/);
  });

  test('--python-retrieval-fail needs --python-retrieval', async () => {
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    await expect(
      runEval({
        goldenPath: armGoldenPath(),
        corpusDir: CORPUS_DIR,
        outDir: makeTmpDir('eval-python-arm-out-'),
        deploymentMode: 'single-tenant',
        runConfig: loadRunConfig(V2_ALL_OFF_PATH),
        pythonRetrievalFail: true,
      }),
    ).rejects.toThrow(/--python-retrieval-fail needs --python-retrieval/);
  });

  test('every item falls back to TS with python_runtime skipped and equals the TS-only run', async () => {
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    const tsDir = makeTmpDir('eval-python-arm-out-');
    const ts = await runEval({
      goldenPath: armGoldenPath(),
      corpusDir: CORPUS_DIR,
      outDir: tsDir,
      deploymentMode: 'single-tenant',
      runConfig: loadRunConfig(V2_ALL_OFF_PATH),
    });
    vi.resetModules();
    const fresh = await import('../eval/harness/run-eval.mts');
    const outDir = makeTmpDir('eval-python-arm-out-');
    const result = await fresh.runEval({
      goldenPath: armGoldenPath(),
      corpusDir: CORPUS_DIR,
      outDir,
      deploymentMode: 'single-tenant',
      runConfig: loadRunConfig(V2_ALL_OFF_PATH),
      pythonRetrieval: true,
      pythonRetrievalFail: true,
    });
    expect(result.edgeErrors).toBe(0);
    const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-retrieval.json'), 'utf8'));
    expect(accounting).toEqual({ mode: 'forced_failure', worker_calls: 0, forced_failures: 4, python_traces: 0, skipped_traces: 4, search_without_python: 0 });
    const traces = readTraces(result.tracesPath);
    const reference = new Map(readTraces(ts.tracesPath).map((trace) => [trace.item_id, trace]));
    expect(traces).toHaveLength(4);
    for (const trace of traces) {
      expect(trace.stage_status[PYTHON_RUNTIME]).toBe('skipped');
      const other = reference.get(trace.item_id);
      expect(other?.stage_status[PYTHON_RUNTIME]).toBeUndefined();
      expect(trace.candidates).toEqual(other?.candidates);
      expect(trace.kept).toEqual(other?.kept);
      expect(trace.context).toEqual(other?.context);
      const { [PYTHON_RUNTIME]: _skipped, ...status } = trace.stage_status;
      expect(status).toEqual(other?.stage_status);
    }
    // Two full eval runs (TS-only, then the forced-failure arm): 77 s on a quiet runner, past 120 s on a loaded one.
  }, 300_000);
});

// WR-02: the worker is a long-lived server in its own process group; a harness that exits, is signalled or is killed must not leave it
// (or its uv parent) running.
describe('the Python worker does not outlive its harness (WR-02)', () => {
  const PARENT_SCRIPT = path.join(REPO_ROOT, 'tests/helpers/python-worker-parent.mts');
  const START_DEADLINE_MS = 60_000;
  const GONE_DEADLINE_MS = 15_000;

  /** The pids of every process serving eval_app on this port (the uv launcher and its python child). */
  function workerPids(port: string): number[] {
    const out = execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' });
    return out
      .split('\n')
      .filter((line) => line.includes('rag_sidecar.retrieval.eval_app') && new RegExp(`--port ${port}(\\s|$)`).test(line))
      .map((line) => Number.parseInt(line.trim(), 10))
      .filter((pid) => Number.isInteger(pid) && pid > 0);
  }

  function firstLine(child: ChildProcess): Promise<string> {
    return new Promise((resolve, reject) => {
      let buffer = '';
      let stderr = '';
      const timer = setTimeout(() => reject(new Error(`no worker URL within ${START_DEADLINE_MS} ms: ${stderr}`)), START_DEADLINE_MS);
      child.stderr?.setEncoding('utf8');
      child.stderr?.on('data', (chunk: string) => {
        stderr = (stderr + chunk).slice(-2_000);
      });
      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (chunk: string) => {
        buffer += chunk;
        const newline = buffer.indexOf('\n');
        if (newline >= 0) {
          clearTimeout(timer);
          resolve(buffer.slice(0, newline).trim());
        }
      });
      child.once('exit', (code, signal) => {
        if (!buffer.includes('\n')) {
          clearTimeout(timer);
          reject(new Error(`harness exited (${code ?? signal}) before printing the worker URL: ${stderr}`));
        }
      });
    });
  }

  function exited(child: ChildProcess): Promise<void> {
    if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
    return new Promise((resolve) => child.once('exit', () => resolve()));
  }

  async function goneWithin(port: string, ms: number): Promise<number[]> {
    const deadline = Date.now() + ms;
    for (;;) {
      const pids = workerPids(port);
      if (pids.length === 0 || Date.now() > deadline) return pids;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  const leftovers: number[] = [];

  afterAll(() => {
    // A failing run must not leak the workers it proved were left behind.
    for (const pid of leftovers) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
  });

  test.each([
    ['process.exit without close()', 'exit', null],
    ['SIGINT', 'hold', 'SIGINT'],
    ['SIGTERM', 'hold', 'SIGTERM'],
    ['SIGKILL', 'hold', 'SIGKILL'],
  ] as const)('a harness ended by %s leaves no worker process', async (_name, mode, signal) => {
    const harness = spawn(process.execPath, ['--import', 'tsx', PARENT_SCRIPT, mode], { cwd: REPO_ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
    try {
      const url = await firstLine(harness);
      const port = new URL(url).port;
      expect(workerPids(port).length).toBeGreaterThan(0);
      if (signal) harness.kill(signal);
      else harness.stdin?.write('exit\n');
      await exited(harness);
      const left = await goneWithin(port, GONE_DEADLINE_MS);
      leftovers.push(...left);
      expect(left).toEqual([]);
      await expect(fetch(`${url}/health`, { signal: AbortSignal.timeout(1_000) })).rejects.toThrow();
    } finally {
      if (harness.exitCode === null && harness.signalCode === null) harness.kill('SIGKILL');
    }
  });
});
