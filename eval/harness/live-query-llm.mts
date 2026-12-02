import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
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

const PRICE_TABLE_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../config/rag/price-table.json');
const PER_MILLION = 'usd_per_million_tokens';

/** The committed price table (config/rag/price-table.json); this plan adds no entry, so a query-LLM estimate reads not_provided. */
export function loadPriceTable(file: string = PRICE_TABLE_PATH): PriceTable {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as PriceTable;
}

/** A number only when both query_llm:<model>:input and :output carry a non-null usd per million tokens; never guessed. */
export function estimateQueryLlmUsd(table: PriceTable, model: string, inputTokens: number, outputTokens: number): number | 'not_provided' {
  const price = (direction: 'input' | 'output'): number | null => {
    const entry = table.entries.find((candidate) => candidate.id === `query_llm:${model}:${direction}`);
    if (!entry || entry.unit !== PER_MILLION || typeof entry.usd !== 'number' || !Number.isFinite(entry.usd)) return null;
    return entry.usd;
  };
  const input = price('input');
  const output = price('output');
  if (input === null || output === null) return 'not_provided';
  return (inputTokens * input + outputTokens * output) / 1_000_000;
}

/** CI set to anything but empty, false or 0 refuses a live run, so no workflow can start one (T-06-112). */
export function liveQueryLlmCiActive(env: Record<string, string | undefined>): boolean {
  const value = (env.CI ?? '').trim().toLowerCase();
  return value !== '' && value !== 'false' && value !== '0';
}

/** 06-46: without NODE_USE_ENV_PROXY=1 Node's fetch ignores the proxy. The notice names variables only, never a value. */
export function liveQueryLlmProxyNotice(env: Record<string, string | undefined>): string | null {
  const proxied = (env.HTTPS_PROXY ?? '').trim() !== '' || (env.https_proxy ?? '').trim() !== '';
  if (!proxied || (env.NODE_USE_ENV_PROXY ?? '').trim() === '1') return null;
  return '[Eval Harness] HTTPS_PROXY is set but NODE_USE_ENV_PROXY is not 1: Node fetch ignores the proxy; run with NODE_USE_ENV_PROXY=1';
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
  let sent = 0;
  let finished = 0;
  let firstErrors = 0;
  let stopReason: LiveQueryLlmStop = null;
  const byTransform: Record<string, LiveQueryLlmTransformUsage> = {};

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
    const totals = (byTransform[entry.transform] ??= { ok: 0, timeout: 0, error: 0, capped: 0, input_tokens: 0, output_tokens: 0 });
    totals[entry.outcome] += 1;
    totals.input_tokens += entry.input_tokens ?? 0;
    totals.output_tokens += entry.output_tokens ?? 0;
    fs.appendFileSync(options.callsPath, `${JSON.stringify(line)}\n`);
  }

  /** Only the first calls count: a host that answers any of them is reachable for the rest of the run. */
  function settle(outcome: LiveQueryLlmOutcome): void {
    finished += 1;
    if (finished > LIVE_QUERY_LLM_ERROR_STREAK_STOP) return;
    if (outcome === 'error') firstErrors += 1;
    if (finished === LIVE_QUERY_LLM_ERROR_STREAK_STOP && firstErrors === LIVE_QUERY_LLM_ERROR_STREAK_STOP) stopReason ??= 'unreachable';
  }

  function usage(priceTable?: PriceTable): LiveQueryLlmUsageBlock {
    const transforms: Record<string, LiveQueryLlmTransformUsage> = {};
    let inputTokens = 0;
    let outputTokens = 0;
    for (const name of Object.keys(byTransform).sort()) {
      transforms[name] = { ...byTransform[name] };
      inputTokens += byTransform[name].input_tokens;
      outputTokens += byTransform[name].output_tokens;
    }
    return {
      model,
      cap: options.callCap,
      calls: sent,
      by_transform: transforms,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      stop: stopReason,
      estimated_usd: estimateQueryLlmUsd(priceTable ?? loadPriceTable(), model, inputTokens, outputTokens),
    };
  }

  return {
    model,
    live: true,
    callCap: options.callCap,
    stop: () => stopReason,
    usage,
    async generate<T>(request: QueryLlmRequest<T>): Promise<T> {
      const targetLanguage = request.targetLanguage ?? null;
      // Fail closed, decided before any await so parallel calls cannot pass the cap together; nothing falls back to the fake.
      if (stopReason !== null || sent >= options.callCap) {
        stopReason ??= 'cap_reached';
        const reason = stopReason;
        record({
          transform: request.transform,
          wall_ms: 0,
          input_tokens: null,
          output_tokens: null,
          outcome: 'capped',
          error_kind: reason,
          target_language: targetLanguage,
        });
        const llm = llmModule ?? (await import('../../src/lib/rag/query/llm.ts'));
        throw new llm.QueryLlmError('unavailable', request.transform);
      }
      sent += 1;
      const llm = await client();
      const started = performance.now();
      try {
        const out = await llm.generate(request);
        const counted = usageByRequest.get(request);
        record({
          transform: request.transform,
          wall_ms: Math.round(performance.now() - started),
          input_tokens: counted?.inputTokens ?? null,
          output_tokens: counted?.outputTokens ?? null,
          outcome: 'ok',
          error_kind: null,
          target_language: targetLanguage,
        });
        settle('ok');
        return out;
      } catch (error) {
        const counted = usageByRequest.get(request);
        const { outcome, errorKind } = errorKindOf(llmModule, error);
        record({
          transform: request.transform,
          wall_ms: Math.round(performance.now() - started),
          input_tokens: counted?.inputTokens ?? null,
          output_tokens: counted?.outputTokens ?? null,
          outcome,
          error_kind: errorKind,
          target_language: targetLanguage,
        });
        settle(outcome);
        throw error;
      }
    },
  };
}
