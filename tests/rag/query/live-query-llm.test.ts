import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { MockLanguageModelV3 } from 'ai/test';
import type { LanguageModelV3GenerateResult } from '@ai-sdk/provider';
import { CondensedQuerySchema, SubQuestionsSchema } from '@/lib/rag-eval/contracts.generated';

vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: vi.fn(() => {
    throw new Error('a test must never build the OpenRouter provider');
  }),
}));

import { QueryLlmError, type QueryLlmRequest } from '@/lib/rag/query/llm';
import {
  createLiveQueryLlm,
  estimateQueryLlmUsd,
  LIVE_QUERY_LLM_ERROR_STREAK_STOP,
  liveQueryLlmCiActive,
  liveQueryLlmProxyNotice,
  type PriceTable,
} from '../../../eval/harness/live-query-llm.mts';

const MODEL = 'openai/gpt-4.1-nano';
const STUB_KEY = 'sk-or-stub-placeholder-not-a-real-key-000000';
const MARKER = 'MARKER-7f3a';
const RECORD_KEYS = ['error_kind', 'input_tokens', 'model', 'outcome', 'output_tokens', 'seq', 'target_language', 'transform', 'wall_ms'];

function jsonResult(value: unknown): LanguageModelV3GenerateResult {
  return {
    content: [{ type: 'text', text: JSON.stringify(value) }],
    finishReason: { unified: 'stop', raw: 'stop' },
    usage: {
      inputTokens: { total: 11, noCache: 11, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 7, text: 7, reasoning: 0 },
    },
    warnings: [],
  } as unknown as LanguageModelV3GenerateResult;
}

function condenseRequest(text = 'synthetic follow-up question'): QueryLlmRequest<unknown> {
  return {
    transform: 'condense',
    schema: CondensedQuerySchema as never,
    system: `system ${text}`,
    prompt: `prompt ${text}`,
    input: text,
    signal: new AbortController().signal,
  };
}

function okModel(value: unknown = { standalone: 'synthetic standalone question', unchanged: false, language: null }) {
  return new MockLanguageModelV3({ doGenerate: jsonResult(value) });
}

function failingModel() {
  return new MockLanguageModelV3({
    doGenerate: async () => {
      throw Object.assign(new Error('upstream unreachable'), { statusCode: 503 });
    },
  });
}

let dir: string;
let callsPath: string;
let spies: MockInstance[];

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'live-query-llm-'));
  callsPath = path.join(dir, 'query-llm-calls.jsonl');
  fs.writeFileSync(callsPath, '');
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
});

afterEach(() => {
  for (const spy of spies) spy.mockRestore();
  fs.rmSync(dir, { recursive: true, force: true });
});

function records(): Array<Record<string, unknown>> {
  return fs
    .readFileSync(callsPath, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

function consoleText(): string {
  return JSON.stringify(spies.map((spy) => spy.mock.calls));
}

describe('createLiveQueryLlm call cap', () => {
  test('cap 3: three calls are sent, the fourth is refused unsent with a capped record, and the stop is cap_reached', async () => {
    const model = okModel();
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 3, callsPath, languageModel: () => model });
    for (let i = 0; i < 3; i += 1) await llm.generate(condenseRequest());
    expect(llm.stop()).toBeNull();
    const refused = await llm.generate(condenseRequest()).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(QueryLlmError);
    expect(model.doGenerateCalls).toHaveLength(3);
    expect(llm.stop()).toBe('cap_reached');
    await expect(llm.generate(condenseRequest())).rejects.toBeInstanceOf(QueryLlmError);
    expect(model.doGenerateCalls).toHaveLength(3);

    const lines = records();
    expect(lines).toHaveLength(5);
    expect(lines.map((line) => line.outcome)).toEqual(['ok', 'ok', 'ok', 'capped', 'capped']);
    expect(lines[3]).toMatchObject({ input_tokens: null, output_tokens: null, transform: 'condense', model: MODEL });
    for (const line of lines) expect(Object.keys(line).sort()).toEqual(RECORD_KEYS);
    expect(lines.map((line) => line.seq)).toEqual([1, 2, 3, 4, 5]);
  });

  test('parallel calls never exceed the cap', async () => {
    const model = okModel();
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 2, callsPath, languageModel: () => model });
    const settled = await Promise.allSettled([1, 2, 3, 4].map(() => llm.generate(condenseRequest())));
    expect(settled.filter((entry) => entry.status === 'fulfilled')).toHaveLength(2);
    expect(model.doGenerateCalls).toHaveLength(2);
    expect(llm.stop()).toBe('cap_reached');
  });
});

describe('createLiveQueryLlm error streak', () => {
  test(`${LIVE_QUERY_LLM_ERROR_STREAK_STOP} failed calls stop the run as unreachable and the next call is not sent`, async () => {
    expect(LIVE_QUERY_LLM_ERROR_STREAK_STOP).toBe(10);
    const model = failingModel();
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 100, callsPath, languageModel: () => model });
    for (let i = 0; i < 10; i += 1) await expect(llm.generate(condenseRequest())).rejects.toMatchObject({ kind: 'error' });
    expect(llm.stop()).toBe('unreachable');
    await expect(llm.generate(condenseRequest())).rejects.toBeInstanceOf(QueryLlmError);
    expect(model.doGenerateCalls).toHaveLength(10);
    const lines = records();
    expect(lines.slice(0, 10).every((line) => line.outcome === 'error' && line.error_kind === 'error')).toBe(true);
    expect(lines[10].outcome).toBe('capped');
  });

  test('nine failures followed by one success never stop', async () => {
    let failures = 9;
    const model = new MockLanguageModelV3({
      doGenerate: async () => {
        if (failures > 0) {
          failures -= 1;
          throw new Error('upstream error');
        }
        return jsonResult({ standalone: 'synthetic standalone question', unchanged: false, language: null });
      },
    });
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 100, callsPath, languageModel: () => model });
    for (let i = 0; i < 9; i += 1) await expect(llm.generate(condenseRequest())).rejects.toBeInstanceOf(QueryLlmError);
    await llm.generate(condenseRequest());
    failures = 20;
    for (let i = 0; i < 15; i += 1) await expect(llm.generate(condenseRequest())).rejects.toBeInstanceOf(QueryLlmError);
    expect(llm.stop()).toBeNull();
    expect(model.doGenerateCalls).toHaveLength(25);
  });

  test('an aborted call is recorded as timeout and does not count toward the streak', async () => {
    const model = okModel();
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 100, callsPath, languageModel: () => model });
    const controller = new AbortController();
    controller.abort();
    for (let i = 0; i < 10; i += 1) {
      await expect(llm.generate({ ...condenseRequest(), signal: controller.signal })).rejects.toMatchObject({ kind: 'aborted' });
    }
    expect(llm.stop()).toBeNull();
    expect(records().every((line) => line.outcome === 'timeout' && line.error_kind === 'aborted')).toBe(true);
  });
});

describe('createLiveQueryLlm record content (T-06-96)', () => {
  test('no query, prompt, system, output text or key reaches the calls file, the usage block or the console', async () => {
    const model = okModel({ standalone: `${MARKER} synthetic standalone question`, unchanged: false, language: null });
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 1, callsPath, languageModel: () => model });
    const out = await llm.generate(condenseRequest(`${MARKER} synthetic question`));
    expect(JSON.stringify(out)).toContain(MARKER);
    await llm.generate(condenseRequest(`${MARKER} second question`)).catch(() => undefined);
    const failing = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 5, callsPath, languageModel: () => failingModel() });
    await failing.generate(condenseRequest(`${MARKER} third question`)).catch(() => undefined);

    const written = fs.readFileSync(callsPath, 'utf8');
    const usage = JSON.stringify([llm.usage(), failing.usage()]);
    for (const text of [written, usage, consoleText()]) {
      expect(text).not.toContain(MARKER);
      expect(text).not.toContain(STUB_KEY);
    }
  });

  test('translate records carry the target language code', async () => {
    const model = okModel({ target_language: 'it', text: 'synthetic translated question', source_language: null });
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 5, callsPath, languageModel: () => model });
    await llm.generate({ ...condenseRequest(), transform: 'translate', schema: (await import('@/lib/rag-eval/contracts.generated')).QueryTranslationSchema as never, targetLanguage: 'it' });
    expect(records()[0]).toMatchObject({ transform: 'translate', target_language: 'it', outcome: 'ok' });
  });

  test('an invalid output is recorded as error with its kind; the observer reports successful calls only, so its tokens are null', async () => {
    const model = okModel({ questions: ['a', 'b', 'c', 'd', 'e'] });
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 5, callsPath, languageModel: () => model });
    await expect(llm.generate({ ...condenseRequest(), transform: 'decompose', schema: SubQuestionsSchema as never })).rejects.toMatchObject({
      kind: 'invalid_output',
    });
    expect(records()[0]).toMatchObject({ transform: 'decompose', outcome: 'error', error_kind: 'invalid_output', input_tokens: null, output_tokens: null });
  });
});

describe('usage block', () => {
  const PRICED: PriceTable = {
    entries: [
      { id: `query_llm:${MODEL}:input`, unit: 'usd_per_million_tokens', usd: 0.1 },
      { id: `query_llm:${MODEL}:output`, unit: 'usd_per_million_tokens', usd: 0.4 },
    ],
  };

  test('counts sent calls, per-transform outcomes and token sums; estimated_usd is not_provided with the committed table', async () => {
    const model = okModel();
    const llm = createLiveQueryLlm({ model: MODEL, apiKey: STUB_KEY, callCap: 3, callsPath, languageModel: () => model });
    for (let i = 0; i < 3; i += 1) await llm.generate(condenseRequest());
    await llm.generate(condenseRequest()).catch(() => undefined);
    await llm.generate(condenseRequest()).catch(() => undefined);
    const usage = llm.usage();
    expect(usage).toEqual({
      model: MODEL,
      cap: 3,
      calls: 3,
      by_transform: { condense: { ok: 3, timeout: 0, error: 0, capped: 2, input_tokens: 33, output_tokens: 21 } },
      input_tokens: 33,
      output_tokens: 21,
      stop: 'cap_reached',
      estimated_usd: 'not_provided',
    });
    const priced = llm.usage(PRICED);
    expect(typeof priced.estimated_usd).toBe('number');
    expect(priced.estimated_usd as number).toBeCloseTo((33 * 0.1 + 21 * 0.4) / 1_000_000, 12);
  });

  test('a price needs both ids with a non-null usd per million tokens', () => {
    expect(estimateQueryLlmUsd(PRICED, MODEL, 1_000_000, 1_000_000)).toBeCloseTo(0.5, 12);
    expect(estimateQueryLlmUsd({ entries: [PRICED.entries[0]] }, MODEL, 10, 10)).toBe('not_provided');
    expect(estimateQueryLlmUsd({ entries: [PRICED.entries[0], { ...PRICED.entries[1], usd: null }] }, MODEL, 10, 10)).toBe('not_provided');
    expect(estimateQueryLlmUsd({ entries: [PRICED.entries[0], { ...PRICED.entries[1], unit: 'usd_per_call' }] }, MODEL, 10, 10)).toBe('not_provided');
    expect(estimateQueryLlmUsd(PRICED, 'other/model', 10, 10)).toBe('not_provided');
    const committed = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'config/rag/price-table.json'), 'utf8')) as PriceTable;
    expect(estimateQueryLlmUsd(committed, MODEL, 10, 10)).toBe('not_provided');
  });
});

describe('environment checks', () => {
  test('CI refuses a live run unless it is empty, false or 0', () => {
    expect(liveQueryLlmCiActive({ CI: 'true' })).toBe(true);
    expect(liveQueryLlmCiActive({ CI: '1' })).toBe(true);
    expect(liveQueryLlmCiActive({ CI: 'yes' })).toBe(true);
    expect(liveQueryLlmCiActive({ CI: 'false' })).toBe(false);
    expect(liveQueryLlmCiActive({ CI: '0' })).toBe(false);
    expect(liveQueryLlmCiActive({ CI: '' })).toBe(false);
    expect(liveQueryLlmCiActive({})).toBe(false);
  });

  test('the proxy notice names NODE_USE_ENV_PROXY=1 and never a value', () => {
    const proxy = 'http://proxy-user:proxy-secret@proxy.example.invalid:3128';
    for (const env of [{ HTTPS_PROXY: proxy }, { https_proxy: proxy }]) {
      const notice = liveQueryLlmProxyNotice(env);
      expect(notice).toContain('NODE_USE_ENV_PROXY=1');
      expect(notice).not.toContain('proxy-secret');
      expect(notice).not.toContain('proxy.example.invalid');
    }
    expect(liveQueryLlmProxyNotice({ HTTPS_PROXY: proxy, NODE_USE_ENV_PROXY: '1' })).toBeNull();
    expect(liveQueryLlmProxyNotice({})).toBeNull();
  });
});
