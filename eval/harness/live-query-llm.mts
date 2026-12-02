import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
// Types only at load: the client module reads the app env, which the harness pins first, so it is imported on the first call.
import type { CreateQueryLlmOptions, QueryLlm, QueryLlmRequest, QueryLlmTransform, QueryLlmUsage } from '../../src/lib/rag/query/llm.ts';

type LlmModule = typeof import('../../src/lib/rag/query/llm.ts');

/** Per-call record of a live query-LLM run, one JSON line per call; numbers and fixed words only (T-06-96). */
export const LIVE_QUERY_LLM_CALLS_FILE = 'query-llm-calls.jsonl';
/** Usage block of a live query-LLM run; record-reports refuses a report directory that holds it. */
export const LIVE_QUERY_LLM_USAGE_FILE = 'query-llm-usage.json';
/** The key a live run sends when the process has none: the network proxy supplies the credential (live_rerank_probe.py). */
export const LIVE_QUERY_LLM_PLACEHOLDER_KEY = 'proxy-injected';

/** The first this many calls all ending in error stop the run as unreachable (live_rerank_probe.py precedent). */
export const LIVE_QUERY_LLM_ERROR_STREAK_STOP = 10;

export type LiveQueryLlmOutcome = 'ok' | 'timeout' | 'error' | 'capped';
export type LiveQueryLlmStop = null | 'cap_reached' | 'unreachable';

export interface LiveQueryLlmTransformUsage {
  ok: number;
  timeout: number;
  error: number;
  capped: number;
  input_tokens: number;
  output_tokens: number;
}

export interface LiveQueryLlmUsageBlock {
  model: string;
  cap: number;
  calls: number;
  by_transform: Record<string, LiveQueryLlmTransformUsage>;
  input_tokens: number;
  output_tokens: number;
  stop: LiveQueryLlmStop;
  estimated_usd: number | 'not_provided';
}

export interface PriceTable {
  entries: Array<{ id: string; unit?: string; usd: number | null }>;
}

export function estimateQueryLlmUsd(_table: PriceTable, _model: string, _inputTokens: number, _outputTokens: number): number | 'not_provided' {
  return 'not_provided';
}

export function liveQueryLlmCiActive(_env: Record<string, string | undefined>): boolean {
  return false;
}

export function liveQueryLlmProxyNotice(_env: Record<string, string | undefined>): string | null {
  return null;
}

export interface LiveQueryLlmCallRecord {
  seq: number;
  transform: QueryLlmTransform;
  model: string;
  wall_ms: number;
  input_tokens: number | null;
  output_tokens: number | null;
  outcome: LiveQueryLlmOutcome;
  error_kind: string | null;
  target_language: string | null;
}

export interface LiveQueryLlmOptions {
  model: string;
  /** Held in memory only; it reaches createQueryLlm through its apiKey option and is never logged or written. */
  apiKey: string;
  callCap: number;
  callsPath: string;
  /** Test seam: a stub language model, so no test reaches a model host. */
  languageModel?: CreateQueryLlmOptions['languageModel'];
}

export interface LiveQueryLlm extends QueryLlm {
  readonly live: true;
  readonly callCap: number;
  stop(): LiveQueryLlmStop;
  usage(priceTable?: PriceTable): LiveQueryLlmUsageBlock;
}

function errorKindOf(llm: LlmModule | null, error: unknown): { outcome: LiveQueryLlmOutcome; errorKind: string } {
  if (llm && error instanceof llm.QueryLlmError) {
    return error.kind === 'aborted' ? { outcome: 'timeout', errorKind: 'aborted' } : { outcome: 'error', errorKind: error.kind };
  }
  return { outcome: 'error', errorKind: 'error' };
}

/** The app's own createQueryLlm (OpenRouter, temperature 0, no retries, data_collection deny) with a per-call record (A-14). */
export function createLiveQueryLlm(options: LiveQueryLlmOptions): LiveQueryLlm {
  const model = options.model.trim();
  if (model === '') throw new Error('[Live Query LLM] a model id is required');
  const usageByRequest = new WeakMap<object, QueryLlmUsage>();
  const apiKey = options.apiKey;
  let llmModule: LlmModule | null = null;
  let inner: Promise<QueryLlm> | null = null;
  function client(): Promise<QueryLlm> {
    inner ??= import('../../src/lib/rag/query/llm.ts').then((llm) => {
      llmModule = llm;
      return llm.createQueryLlm({
        model,
        apiKey: () => apiKey,
        onUsage: (usage, request) => {
          usageByRequest.set(request, usage);
        },
        ...(options.languageModel ? { languageModel: options.languageModel } : {}),
      });
    });
    return inner;
  }
  let seq = 0;

  function record(entry: Omit<LiveQueryLlmCallRecord, 'seq' | 'model'>): void {
    seq += 1;
    const line: LiveQueryLlmCallRecord = {
      seq,
      transform: entry.transform,
      model,
      wall_ms: entry.wall_ms,
      input_tokens: entry.input_tokens,
      output_tokens: entry.output_tokens,
      outcome: entry.outcome,
      error_kind: entry.error_kind,
      target_language: entry.target_language,
    };
    fs.appendFileSync(options.callsPath, `${JSON.stringify(line)}\n`);
  }

  return {
    model,
    live: true,
    callCap: options.callCap,
    stop: () => null,
    usage: () => ({ model, cap: options.callCap, calls: 0, by_transform: {}, input_tokens: 0, output_tokens: 0, stop: null, estimated_usd: 'not_provided' }),
    async generate<T>(request: QueryLlmRequest<T>): Promise<T> {
      const started = performance.now();
      const targetLanguage = request.targetLanguage ?? null;
      try {
        const out = await (await client()).generate(request);
        const usage = usageByRequest.get(request);
        record({
          transform: request.transform,
          wall_ms: Math.round(performance.now() - started),
          input_tokens: usage?.inputTokens ?? null,
          output_tokens: usage?.outputTokens ?? null,
          outcome: 'ok',
          error_kind: null,
          target_language: targetLanguage,
        });
        return out;
      } catch (error) {
        const usage = usageByRequest.get(request);
        const { outcome, errorKind } = errorKindOf(llmModule, error);
        record({
          transform: request.transform,
          wall_ms: Math.round(performance.now() - started),
          input_tokens: usage?.inputTokens ?? null,
          output_tokens: usage?.outputTokens ?? null,
          outcome,
          error_kind: errorKind,
          target_language: targetLanguage,
        });
        throw error;
      }
    },
  };
}
