import { Worker, type WorkerOptions } from 'node:worker_threads';

/**
 * Time-boxed execution of admin identifier patterns (D-52, F-14). JavaScript has no regex timeout, so every match of an admin pattern
 * runs here, in a worker thread that is terminated at the outer deadline. The worker source is inline (`eval: true`), so the bundler
 * never has to resolve a worker file; the measured match time inside the worker is what the 50 ms probe rule compares.
 * With `captureGroups` (D-39) each kept span also carries the named groups that matched, values cut to 200 code units, 16 names.
 */

export interface WorkerPattern {
  /** Echoed back on each span; a saved pattern id or a fixed label. */
  id: string;
  source: string;
  /** Compile flags (`gu` or `giu`). */
  flags: string;
}

export interface WorkerSpan {
  patternId: string;
  inputIndex: number;
  /** UTF-16 offsets into the input. */
  start: number;
  end: number;
  /** Named groups that matched; only with `captureGroups`. */
  groups?: Record<string, string>;
}

export interface RunPatternRequest {
  patterns: readonly WorkerPattern[];
  inputs: readonly string[];
  /** Spans kept per pattern and input (default 5000); counting continues past it. */
  maxSpans?: number;
  /** Return the named groups of each kept span. */
  captureGroups?: boolean;
}

export type RunPatternResult =
  | {
      kind: 'ok';
      /** Wall time of the matching loop, measured inside the worker. */
      elapsedMs: number;
      spans: WorkerSpan[];
      /** Matches per pattern id, counted past maxSpans. */
      counts: Record<string, number>;
      /** Per pattern id: true when at least one match contains a letter or a digit. */
      alphanumeric: Record<string, boolean>;
    }
  | { kind: 'timeout' }
  | { kind: 'error'; error: 'invalid_regex' | 'worker_failed' | 'aborted' };

export interface RunPatternOptions {
  /** Outer kill switch in milliseconds; covers worker start-up (default 1000). */
  deadlineMs?: number;
  signal?: AbortSignal;
  /** `query` (question-time calls) has two workers of its own, so an ingestion backlog cannot starve a question. */
  lane?: PatternWorkerLane;
}

export type PatternWorkerLane = 'default' | 'query';

/** What a started worker must offer; the real one is `node:worker_threads`' Worker. */
export interface PatternWorkerHandle {
  once(event: string, listener: (...args: never[]) => void): unknown;
  terminate(): Promise<unknown>;
}

export type PatternWorkerFactory = (source: string, options: WorkerOptions) => PatternWorkerHandle;

const DEFAULT_DEADLINE_MS = 1000;
const MAX_CONCURRENT_WORKERS = 4;
const MAX_QUERY_LANE_WORKERS = 2;

const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const { performance } = require('node:perf_hooks');
const alnum = /[\\p{L}\\p{N}]/u;
let compiled;
try {
  compiled = workerData.patterns.map((p) => ({ id: p.id, re: new RegExp(p.source, p.flags) }));
} catch (error) {
  parentPort.postMessage({ kind: 'error', error: 'invalid_regex' });
  compiled = null;
}
if (compiled) {
  const spans = [];
  const counts = {};
  const alphanumeric = {};
  const started = performance.now();
  for (const p of compiled) {
    counts[p.id] = 0;
    alphanumeric[p.id] = false;
    for (let i = 0; i < workerData.inputs.length; i += 1) {
      const input = workerData.inputs[i];
      let kept = 0;
      for (const m of input.matchAll(p.re)) {
        if (m[0].length === 0) continue;
        counts[p.id] += 1;
        if (!alphanumeric[p.id] && alnum.test(m[0])) alphanumeric[p.id] = true;
        if (kept < workerData.maxSpans) {
          const span = { patternId: p.id, inputIndex: i, start: m.index, end: m.index + m[0].length };
          if (workerData.captureGroups === true && m.groups) {
            const groups = {};
            let named = 0;
            for (const name of Object.keys(m.groups)) {
              const value = m.groups[name];
              if (typeof value !== 'string') continue;
              if (named >= 16) break;
              let end = value.length;
              if (end > 200) {
                const last = value.charCodeAt(199);
                end = last >= 0xd800 && last <= 0xdbff ? 199 : 200;
              }
              groups[name] = value.slice(0, end);
              named += 1;
            }
            span.groups = groups;
          }
          spans.push(span);
          kept += 1;
        }
      }
    }
  }
  const elapsedMs = performance.now() - started;
  parentPort.postMessage({ kind: 'ok', elapsedMs, spans, counts, alphanumeric });
}
`;

const realFactory: PatternWorkerFactory = (source, options) => new Worker(source, options);
let workerFactory: PatternWorkerFactory = realFactory;

interface Lane {
  max: number;
  active: number;
  waiting: Array<(granted: boolean) => void>;
}

const lanes: Record<PatternWorkerLane, Lane> = {
  default: { max: MAX_CONCURRENT_WORKERS, active: 0, waiting: [] },
  query: { max: MAX_QUERY_LANE_WORKERS, active: 0, waiting: [] },
};

/** Takes a slot of the lane; resolves false, without a slot, when the signal aborts while the caller waits. */
function acquire(lane: Lane, signal: AbortSignal | undefined): Promise<boolean> {
  if (lane.active < lane.max) {
    lane.active += 1;
    return Promise.resolve(true);
  }
  return new Promise<boolean>((resolve) => {
    const onAbort = () => {
      const at = lane.waiting.indexOf(grant);
      if (at !== -1) lane.waiting.splice(at, 1);
      resolve(false);
    };
    const grant = (granted: boolean) => {
      signal?.removeEventListener('abort', onAbort);
      resolve(granted);
    };
    lane.waiting.push(grant);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Hands the slot to the next waiter of the same lane, or frees it. */
function release(lane: Lane): void {
  const next = lane.waiting.shift();
  if (next) next(true);
  else lane.active -= 1;
}

/** Test hook: the factory used to start a worker; null restores `node:worker_threads`' Worker. */
export function setPatternWorkerFactoryForTests(factory: PatternWorkerFactory | null): void {
  workerFactory = factory ?? realFactory;
}

/** Test hook: active and waiting calls per lane. */
export function patternWorkerQueueState(): Record<PatternWorkerLane, { active: number; waiting: number }> {
  return {
    default: { active: lanes.default.active, waiting: lanes.default.waiting.length },
    query: { active: lanes.query.active, waiting: lanes.query.waiting.length },
  };
}

/** Runs the patterns over the inputs in a fresh worker; the worker is terminated on completion, at the deadline or on abort. */
export async function runPatternInWorker(request: RunPatternRequest, options: RunPatternOptions = {}): Promise<RunPatternResult> {
  if (options.signal?.aborted) return { kind: 'error', error: 'aborted' };
  const lane = lanes[options.lane === 'query' ? 'query' : 'default'];
  if (!(await acquire(lane, options.signal))) return { kind: 'error', error: 'aborted' };
  if (options.signal?.aborted) {
    release(lane);
    return { kind: 'error', error: 'aborted' };
  }
  try {
    return await new Promise<RunPatternResult>((resolve) => {
      let settled = false;
      const workerData: Record<string, unknown> = {
        patterns: request.patterns.map((p) => ({ id: p.id, source: p.source, flags: p.flags })),
        inputs: [...request.inputs],
        maxSpans: request.maxSpans ?? 5000,
      };
      if (request.captureGroups === true) workerData.captureGroups = true;
      const worker = workerFactory(WORKER_SOURCE, {
        eval: true,
        workerData,
        resourceLimits: { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16, stackSizeMb: 4 },
        stdout: true,
        stderr: true,
      });
      const finish = (result: RunPatternResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', onAbort);
        void worker.terminate().then(
          () => resolve(result),
          () => resolve(result),
        );
      };
      const onAbort = () => finish({ kind: 'error', error: 'aborted' });
      const timer = setTimeout(() => finish({ kind: 'timeout' }), options.deadlineMs ?? DEFAULT_DEADLINE_MS);
      options.signal?.addEventListener('abort', onAbort, { once: true });
      worker.once('message', (message: RunPatternResult) => finish(message));
      worker.once('error', () => finish({ kind: 'error', error: 'worker_failed' }));
      worker.once('exit', () => finish({ kind: 'error', error: 'worker_failed' }));
    });
  } finally {
    release(lane);
  }
}

