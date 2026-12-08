import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RetrievalCoreDelegate, RetrievalCoreReply } from '../../src/lib/rag/v2/python-core.ts';
import type { PythonTransformCall, PythonTransformReport } from '../../src/lib/rag/query/python-transformer.ts';
import { buildChildEnv, killTree, resolvePythonLaunch } from './sidecar-worker.mts';

// Phase 8 stage 1 (D-31): one long-lived Python retrieval worker per harness session, bound to 127.0.0.1, reaching the fixture
// database through the fake edge. After the spawn only async spawn and fetch are used: the fake edge answers Python on this event loop.
// Since plan 08-20 (PYR-04) the worker is the production sidecar app with a per-run shared secret and token secret, and retrieval goes
// through the real contract: callPythonRetrieve mints a token from the request's scope and posts to the production retrieve route.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RAG_SIDECAR_SRC = path.join(REPO_ROOT, 'rag-sidecar', 'src');
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost']);
const HEALTH_POLL_MS = 100;
const HEALTH_DEADLINE_MS = 30_000;
const STDERR_TAIL_CHARS = 2_000;
const QUERY_CONDENSE_PATH = '/v1/eval/query/condense';
const QUERY_GROUP_PATH = '/v1/eval/query/group';
const GUARDED_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

/** The accounting file of a --python-retrieval run, written beside traces.jsonl; counts only. */
export const PYTHON_RETRIEVAL_ACCOUNTING_FILE = 'python-retrieval.json';

/** The three counts of the accounting file; the run fails unless worker_calls > 0, worker_calls === python_traces and search_without_python === 0. */
export interface PythonRetrievalAccounting {
  /** retrieve calls the worker answered with 200 and a reply the generated schema accepts. */
  worker_calls: number;
  /** traces whose stage_status.python_runtime is ok. */
  python_traces: number;
  /** traces with a search stage and no python_runtime stage. */
  search_without_python: number;
}

export type PythonRetrievalAccountingField = keyof PythonRetrievalAccounting;

/** Counts the traces of a --python-retrieval run; worker_calls comes from the worker. */
export function pythonRetrievalAccounting(
  workerCalls: number,
  traces: Iterable<{ stage_status?: Record<string, string> | undefined }>,
): PythonRetrievalAccounting {
  let pythonTraces = 0;
  let searchWithoutPython = 0;
  for (const trace of traces) {
    const status = trace.stage_status ?? {};
    if (status.python_runtime === 'ok') pythonTraces += 1;
    if ('search' in status && !('python_runtime' in status)) searchWithoutPython += 1;
  }
  return { worker_calls: workerCalls, python_traces: pythonTraces, search_without_python: searchWithoutPython };
}

/** The reason the accounting fails the run, or null when Python served every searched trace. */
export function pythonRetrievalAccountingProblem(accounting: PythonRetrievalAccounting): string | null {
  if (accounting.worker_calls === 0) return 'the Python worker served no call';
  if (accounting.worker_calls !== accounting.python_traces) {
    return `worker_calls ${accounting.worker_calls} != python_traces ${accounting.python_traces}`;
  }
  if (accounting.search_without_python > 0) return `${accounting.search_without_python} trace(s) searched without python_runtime`;
  return null;
}

/**
 * Plan 08-26: the accounting of a --python-retrieval-fail run (the fallback pair), written to the same file. Every retrieve call is
 * forced to answer 500, so the run fails unless worker_calls === 0, python_traces === 0, forced_failures > 0,
 * skipped_traces === forced_failures and search_without_python === 0: every searched trace was served by TS after one failed call.
 */
export interface PythonRetrievalFallbackAccounting {
  mode: 'forced_failure';
  /** retrieve calls the worker served (must be 0). */
  worker_calls: number;
  /** retrieve calls answered with the forced 500. */
  forced_failures: number;
  /** traces whose stage_status.python_runtime is ok (must be 0). */
  python_traces: number;
  /** traces whose stage_status.python_runtime is skipped. */
  skipped_traces: number;
  /** traces with a search stage and no python_runtime stage. */
  search_without_python: number;
}

/** Counts the traces of a --python-retrieval-fail run; the call counts come from the worker. */
export function pythonRetrievalFallbackAccounting(
  workerCalls: number,
  forcedFailures: number,
  traces: Iterable<{ stage_status?: Record<string, string> | undefined }>,
): PythonRetrievalFallbackAccounting {
  const base = pythonRetrievalAccounting(workerCalls, traces);
  let skipped = 0;
  for (const trace of traces) if (trace.stage_status?.python_runtime === 'skipped') skipped += 1;
  return {
    mode: 'forced_failure',
    worker_calls: base.worker_calls,
    forced_failures: forcedFailures,
    python_traces: base.python_traces,
    skipped_traces: skipped,
    search_without_python: base.search_without_python,
  };
}

/** The reason the fallback accounting fails the run, or null when TS served every searched trace after one forced failure. */
export function pythonRetrievalFallbackAccountingProblem(accounting: PythonRetrievalFallbackAccounting): string | null {
  if (accounting.worker_calls > 0) return `the Python worker served ${accounting.worker_calls} call(s) in a forced-failure run`;
  if (accounting.python_traces > 0) return `${accounting.python_traces} trace(s) carry python_runtime ok in a forced-failure run`;
  if (accounting.forced_failures === 0) return 'no retrieve call reached the forced failure';
  if (accounting.skipped_traces !== accounting.forced_failures) {
    return `skipped_traces ${accounting.skipped_traces} != forced_failures ${accounting.forced_failures}`;
  }
  if (accounting.search_without_python > 0) return `${accounting.search_without_python} trace(s) searched without python_runtime`;
  return null;
}

/** The accounting file of a --python-transforms run (Phase 8 stage 3), written beside traces.jsonl; counts only. */
export const PYTHON_TRANSFORMS_ACCOUNTING_FILE = 'python-transforms.json';

/** The query-layer stages a transformer call serves; a trace where one of them is ok rewrote its query. */
export const REWRITE_STAGES = ['condense', 'expand', 'hyde', 'decompose', 'translate'] as const;

/** The worker-side counts of a --python-transforms run (stage-3 WR-01); the harness takes them before and after the item loop. */
export interface PythonTransformsWorkerCounts {
  /** condense and group calls the worker answered with 200 and the adapter accepted. */
  worker_calls: number;
  /** calls that failed: a non-200 answer, a transport error or timeout (not the caller's own abort), or a reply the adapter refused. */
  worker_failures: number;
  /** inputs this port does not serve (sub-question filters, the translation glossary), refused in TS or by the worker. */
  unsupported: number;
  /** fake-LLM error outcomes (unavailable, aborted, invalid_output, error): ordinary transform skips, recorded, never a failure. */
  transform_errors: number;
}

/**
 * The counts of python-transforms.json; the run fails unless worker_failures === 0, unsupported === 0, worker_calls > 0,
 * python_traces > 0, worker_calls >= python_traces and rewrite_without_python === 0.
 */
export interface PythonTransformsAccounting extends PythonTransformsWorkerCounts {
  /** traces whose stage_status.python_transform is ok. */
  python_traces: number;
  /** traces with a rewrite stage ok. */
  rewrite_traces: number;
  /** traces with a rewrite stage ok and no python_transform ok (served by another transformer). */
  rewrite_without_python: number;
}

/** Counts the traces of a --python-transforms run; the worker counts come from the worker. */
export function pythonTransformsAccounting(
  worker: PythonTransformsWorkerCounts,
  traces: Iterable<{ stage_status?: Record<string, string> | undefined }>,
): PythonTransformsAccounting {
  let pythonTraces = 0;
  let rewriteTraces = 0;
  let rewriteWithoutPython = 0;
  for (const trace of traces) {
    const status = trace.stage_status ?? {};
    const python = status.python_transform === 'ok';
    const rewrote = REWRITE_STAGES.some((stage) => status[stage] === 'ok');
    if (python) pythonTraces += 1;
    if (rewrote) rewriteTraces += 1;
    if (rewrote && !python) rewriteWithoutPython += 1;
  }
  return {
    worker_calls: worker.worker_calls,
    worker_failures: worker.worker_failures,
    unsupported: worker.unsupported,
    transform_errors: worker.transform_errors,
    python_traces: pythonTraces,
    rewrite_traces: rewriteTraces,
    rewrite_without_python: rewriteWithoutPython,
  };
}

/** The worker counts after minus before: one run's share of a session that may serve several runs. */
export function pythonTransformsWorkerDelta(after: PythonTransformsWorkerCounts, before: PythonTransformsWorkerCounts): PythonTransformsWorkerCounts {
  return {
    worker_calls: after.worker_calls - before.worker_calls,
    worker_failures: after.worker_failures - before.worker_failures,
    unsupported: after.unsupported - before.unsupported,
    transform_errors: after.transform_errors - before.transform_errors,
  };
}

/** The reason the accounting fails the run, or null when the worker served every rewrite. */
export function pythonTransformsAccountingProblem(accounting: PythonTransformsAccounting): string | null {
  // WR-01: the Python arm's own failures would otherwise pass as ordinary transform skips.
  if (accounting.worker_failures > 0) return `${accounting.worker_failures} worker failure(s)`;
  if (accounting.unsupported > 0) return `${accounting.unsupported} unsupported input(s)`;
  if (accounting.worker_calls === 0) return 'the Python worker served no transform call';
  if (accounting.python_traces === 0) return 'no trace carries python_transform ok';
  // Each python_transform marker records a call the worker answered, so a trace cannot carry one without a call.
  if (accounting.worker_calls < accounting.python_traces) {
    return `worker_calls ${accounting.worker_calls} < python_traces ${accounting.python_traces}`;
  }
  if (accounting.rewrite_without_python > 0) return `${accounting.rewrite_without_python} trace(s) rewrote without python_transform`;
  return null;
}

export interface PythonRetrievalWorker {
  url: string;
  /** Successful retrieve calls served so far. */
  calls(): number;
  /** Plan 08-26: retrieve calls answered with the forced 500 so far (always 0 unless started with failRetrieve). */
  forcedFailures(): number;
  /** Plan 08-26: started with failRetrieve; installPythonRetrieval then turns on the eval seam's TS fallback. */
  failRetrieve: boolean;
  delegate: RetrievalCoreDelegate;
  /** Phase 8 stage 3: the worker's condense and group transform calls (fake query LLM only). */
  transforms: PythonTransformCall;
  /** Transform calls (condense and group) answered with 200 and accepted by the adapter so far. */
  transformCalls(): number;
  /** Stage-3 WR-01: the accepted calls, the failures, the unsupported inputs and the fake-LLM errors so far. */
  transformCounts(): PythonTransformsWorkerCounts;
  close(): Promise<void>;
}

/** A failed worker call; carries the HTTP status (0 when there is none) and the error code or failure reason only. */
export class PythonRetrievalWorkerError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null) {
    super(status > 0 ? `[Python Retrieval] worker answered ${status}${code ? ` (${code})` : ''}` : `[Python Retrieval] worker call failed (${code ?? 'unknown'})`);
    this.name = 'PythonRetrievalWorkerError';
    this.status = status;
    this.code = code;
  }
}

function assertLoopback(edgeUrl: string): void {
  let host: string;
  try {
    host = new URL(edgeUrl).hostname;
  } catch {
    throw new Error('[Python Retrieval] edge URL is not a URL');
  }
  if (!LOOPBACK_HOSTS.has(host)) throw new Error('[Python Retrieval] edge URL must be a loopback host (127.0.0.1 or localhost)');
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => (port > 0 ? resolve(port) : reject(new Error('[Python Retrieval] no free port'))));
    });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function errorCode(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as { error?: unknown; code?: unknown };
    if (typeof body.code === 'string') return body.code;
    if (typeof body.error === 'string') return body.error;
  } catch {
    // not JSON
  }
  return null;
}

/** Plan 08-22c: the rerank settings the Python worker reads as platform secrets (SidecarSettings); nothing else is passed through. */
export const PYTHON_WORKER_RERANK_ENV_NAMES = ['COHERE_API_KEY', 'COHERE_BASE_URL', 'VOYAGE_API_KEY', 'VOYAGE_BASE_URL'] as const;

/** The four rerank names of `source` whose value is non-empty after trim (trimmed); the worker is started with these only. */
export function pythonWorkerRerankEnv(source: Readonly<Record<string, string | undefined>>): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of PYTHON_WORKER_RERANK_ENV_NAMES) {
    const value = source[name]?.trim();
    if (value) env[name] = value;
  }
  return env;
}

export async function startPythonRetrievalWorker(options: {
  edgeUrl: string;
  serviceKey: string;
  requestTimeoutMs?: number;
  rerankEnv?: Record<string, string>;
  /** Plan 08-25: the shared secret and the token secret, for a test that calls the worker through the production hand-off. */
  secrets?: { sidecar: string; token: string };
  /**
   * Plan 08-26 (--python-retrieval-fail): every retrieve call answers HTTP 500 without reaching the worker, so the fallback pair proves
   * the degraded path; the transform calls are unchanged.
   */
  failRetrieve?: boolean;
}): Promise<PythonRetrievalWorker> {
  assertLoopback(options.edgeUrl);
  const requestTimeoutMs = options.requestTimeoutMs ?? 120_000;
  const port = await freePort();
  // Imported here, not at module load: the app modules read the env once, at first import, after the session applied its own.
  const { callPythonRetrieve, RETRIEVE_TOKEN_SECRET_ENV } = await import('../../src/lib/rag/v2/python-runtime-client.ts');
  const secret = options.secrets?.sidecar ?? crypto.randomBytes(32).toString('hex');
  const tokenSecret = options.secrets?.token ?? crypto.randomBytes(32).toString('hex');
  const childEnv = buildChildEnv({
    // Plan 08-22c: only the four rerank names, whatever the caller passed; the worker's own variables below cannot be overridden.
    ...pythonWorkerRerankEnv(options.rerankEnv ?? {}),
    NEXT_PUBLIC_SUPABASE_URL: options.edgeUrl,
    SUPABASE_SERVICE_ROLE_KEY: options.serviceKey,
    RAG_SIDECAR_SECRET: secret,
    [RETRIEVE_TOKEN_SECRET_ENV]: tokenSecret,
  });
  const launch = resolvePythonLaunch();
  if (!launch.argsPrefix.length) childEnv.PYTHONPATH = RAG_SIDECAR_SRC;
  const child = spawn(
    launch.command,
    [
      ...launch.argsPrefix,
      '-m',
      'uvicorn',
      'rag_sidecar.retrieval.eval_app:create_parent_watched_eval_app',
      '--factory',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--log-level',
      'warning',
      '--no-access-log',
    ],
    // stdin is the parent-death pipe (WR-02): never written; the worker exits when it ends, which also covers a SIGKILLed harness.
    { cwd: launch.cwd, env: childEnv as NodeJS.ProcessEnv, stdio: ['pipe', 'ignore', 'pipe'], detached: true },
  );
  child.stdin?.on('error', () => undefined);

  let stderrTail = '';
  child.stderr?.setEncoding('utf8');
  child.stderr?.on('data', (chunk: string) => {
    stderrTail = (stderrTail + chunk).slice(-STDERR_TAIL_CHARS);
  });
  let exited = false;
  // WR-02: the worker runs in its own process group, so a terminal's Ctrl-C and a crash or process.exit of the harness never reach
  // it; these guards kill the whole group first. They are removed once the worker is closed or gone.
  const onProcessExit = (): void => {
    if (!exited) killTree(child);
  };
  const onSignal = (signal: NodeJS.Signals): void => {
    onProcessExit();
    removeGuards();
    // Nobody else handles the signal: re-raise it, so the harness ends as it would have without the guard.
    if (process.listenerCount(signal) === 0) process.kill(process.pid, signal);
  };
  const removeGuards = (): void => {
    process.off('exit', onProcessExit);
    for (const signal of GUARDED_SIGNALS) process.off(signal, onSignal);
  };
  process.on('exit', onProcessExit);
  for (const signal of GUARDED_SIGNALS) process.on(signal, onSignal);

  const exit = new Promise<void>((resolve) => {
    child.once('exit', () => {
      exited = true;
      removeGuards();
      resolve();
    });
    child.once('error', () => {
      exited = true;
      removeGuards();
      resolve();
    });
  });

  const url = `http://127.0.0.1:${port}`;
  const close = async (): Promise<void> => {
    if (!exited) killTree(child);
    removeGuards();
    await exit;
    child.stdin?.destroy();
  };

  const deadline = Date.now() + HEALTH_DEADLINE_MS;
  for (;;) {
    if (exited) {
      throw new Error(`[Python Retrieval] worker exited before it was healthy (exit ${child.exitCode ?? 'signal'}): ${stderrTail}`);
    }
    try {
      const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) break;
    } catch {
      // not listening yet
    }
    if (Date.now() > deadline) {
      await close();
      throw new Error(`[Python Retrieval] worker not healthy within ${HEALTH_DEADLINE_MS} ms: ${stderrTail}`);
    }
    await sleep(HEALTH_POLL_MS);
  }

  let served = 0;
  let forced = 0;
  const failRetrieve = options.failRetrieve === true;
  const forcedFailureFetch: typeof fetch = async () => {
    forced += 1;
    return new Response(JSON.stringify({ error: 'forced_failure' }), { status: 500, headers: { 'content-type': 'application/json' } });
  };
  // Imported here for the same reason as the client: the app modules read the env once, at first import.
  const { PythonRuntimeHopError } = failRetrieve ? await import('../../src/lib/rag/v2/python-core.ts') : { PythonRuntimeHopError: null };
  // The eval profile measures the chat path; the token's profile claim admits chat and embed only.
  const delegate: RetrievalCoreDelegate = async (request, ctx): Promise<RetrievalCoreReply> => {
    const outcome = await callPythonRetrieve({
      scope: ctx.scope,
      profile: 'chat',
      payload: request,
      baseUrl: url,
      sidecarSecret: secret,
      tokenSecret,
      signal: ctx.signal,
      timeoutMs: requestTimeoutMs,
      ...(failRetrieve ? { fetch: forcedFailureFetch } : {}),
    });
    // The forced failure carries the client's reason code (http_500) to the python_runtime record, as in production.
    if (!outcome.ok && PythonRuntimeHopError) throw new PythonRuntimeHopError(outcome.reason);
    if (!outcome.ok) {
      const status = /^http_(\d+)$/.exec(outcome.reason);
      throw new PythonRetrievalWorkerError(status ? Number(status[1]) : 0, outcome.reason);
    }
    served += 1;
    return outcome.result;
  };

  const transformCounts = { answered: 0, failed: 0, refused: 0, unsupported: 0, transformErrors: 0 };
  const post = async (pathName: string, body: unknown, signal: AbortSignal): Promise<unknown> => {
    let reply: unknown;
    try {
      const response = await fetch(`${url}${pathName}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-sidecar-secret': secret },
        body: JSON.stringify(body),
        signal: AbortSignal.any([signal, AbortSignal.timeout(requestTimeoutMs)]),
      });
      if (response.status !== 200) throw new PythonRetrievalWorkerError(response.status, await errorCode(response));
      reply = await response.json();
    } catch (error) {
      // The caller's own abort (its stage timeout or the request) is the transform's skip, as in the native arm; anything else failed.
      if (!signal.aborted) transformCounts.failed += 1;
      throw error;
    }
    transformCounts.answered += 1;
    return reply;
  };
  const onReport = (event: PythonTransformReport): void => {
    if (event === 'reply_refused') transformCounts.refused += 1;
    else if (event === 'unsupported') transformCounts.unsupported += 1;
    else transformCounts.transformErrors += 1;
  };
  const transforms: PythonTransformCall = {
    condense: (body, signal) => post(QUERY_CONDENSE_PATH, body, signal),
    group: (body, signal) => post(QUERY_GROUP_PATH, body, signal),
    report: onReport,
  };
  // A refused reply was answered with 200 but not served: it moves from the calls to the failures.
  const currentTransformCounts = (): PythonTransformsWorkerCounts => ({
    worker_calls: transformCounts.answered - transformCounts.refused,
    worker_failures: transformCounts.failed + transformCounts.refused,
    unsupported: transformCounts.unsupported,
    transform_errors: transformCounts.transformErrors,
  });

  return {
    url,
    calls: () => served,
    forcedFailures: () => forced,
    failRetrieve,
    delegate,
    transforms,
    transformCalls: () => currentTransformCounts().worker_calls,
    transformCounts: currentTransformCounts,
    close,
  };
}

/** Installs the worker as RagDeps.retrievalCore and returns the restore function (the previous value, normally absent). */
export async function installPythonRetrieval(worker: Pick<PythonRetrievalWorker, 'delegate'> & { failRetrieve?: boolean }): Promise<() => void> {
  const depsModule = await import('../../src/lib/rag/deps.ts');
  const previous = depsModule.getRagDeps().retrievalCore;
  const previousFallback = depsModule.getRagDeps().retrievalCoreFallback;
  depsModule.setRagDepsForTests({ retrievalCore: worker.delegate, retrievalCoreFallback: worker.failRetrieve === true ? true : undefined });
  return () => {
    depsModule.setRagDepsForTests({ retrievalCore: previous, retrievalCoreFallback: previousFallback });
  };
}

/**
 * Phase 8 stage 3 (PYR-03): installs the Python transformer as RagDeps.queryTransformerOverride, so every eval request of the query
 * layer rewrites through the worker (one adapter per request); returns the restore function (the previous value, normally absent).
 */
export async function installPythonTransforms(worker: Pick<PythonRetrievalWorker, 'transforms'>): Promise<() => void> {
  const depsModule = await import('../../src/lib/rag/deps.ts');
  const { createPythonEvalTransformer } = await import('../../src/lib/rag/query/python-transformer.ts');
  const previous = depsModule.getRagDeps().queryTransformerOverride;
  depsModule.setRagDepsForTests({
    queryTransformerOverride: (request) => createPythonEvalTransformer(worker.transforms, request.collector ? { collector: request.collector } : {}),
  });
  return () => {
    depsModule.setRagDepsForTests({ queryTransformerOverride: previous });
  };
}
