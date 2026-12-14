import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod/v3';
import { MockLanguageModelV3 } from 'ai/test';
import { loadRagConfig, parseProviderOrder, resetRagConfigForTests } from '@/lib/rag/config';
import { effectiveQueryParams } from '@/lib/rag/query/query-params';
import { queryLayerHashComponent } from '@/lib/rag/query/hash-part';
import { createQueryLlm, queryLlmProviderPreferences } from '@/lib/rag/query/llm';

/** Plan 06-59: RAG_QUERY_LLM_PROVIDER_ORDER; empty keeps today's latency-sorted request byte for byte. */

const TODAY = { require_parameters: true, data_collection: 'deny', sort: 'latency' };

describe('query LLM provider preferences', () => {
  it('empty order is today\'s block, key for key and in the same order', () => {
    expect(JSON.stringify(queryLlmProviderPreferences())).toBe(JSON.stringify(TODAY));
    expect(JSON.stringify(queryLlmProviderPreferences([]))).toBe(JSON.stringify(TODAY));
  });

  it('a list pins the providers in order with no fallback, no sort, and keeps deny and require_parameters', () => {
    const block = queryLlmProviderPreferences(['openai', 'azure']);
    expect(block).toEqual({ require_parameters: true, data_collection: 'deny', order: ['openai', 'azure'], allow_fallbacks: false });
    expect(block).not.toHaveProperty('sort');
  });

  it('createQueryLlm hands the order to the model builder; absent gives an empty order', async () => {
    const seen: Array<readonly string[]> = [];
    const model = new MockLanguageModelV3({
      doGenerate: async () => ({
        content: [{ type: 'text', text: JSON.stringify({ queries: ['a'] }) }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
        warnings: [],
      }),
    });
    const schema = z.object({ queries: z.array(z.string()) });
    const signal = new AbortController().signal;
    for (const providerOrder of [undefined, ['openai']]) {
      const llm = createQueryLlm({
        apiKey: () => 'placeholder',
        ...(providerOrder ? { providerOrder } : {}),
        languageModel: (_id, _key, order) => {
          seen.push(order);
          return model;
        },
      });
      await llm.generate({ transform: 'expand', schema, system: 's', prompt: 'p', input: 'p', signal }).catch(() => undefined);
    }
    expect(seen).toEqual([[], ['openai']]);
  });
});

describe('RAG_QUERY_LLM_PROVIDER_ORDER parsing and hash', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    resetRagConfigForTests();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    resetRagConfigForTests();
  });

  it('empty or unset is []', () => {
    expect(parseProviderOrder(undefined, [])).toEqual([]);
    expect(parseProviderOrder('  ', [])).toEqual([]);
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' }).queryLayer.providerOrder).toEqual([]);
  });

  it('a list of slugs is kept in order, lower-cased and trimmed', () => {
    expect(parseProviderOrder('OpenAI, azure', [])).toEqual(['openai', 'azure']);
    expect(loadRagConfig({ RAG_QUERY_LLM_PROVIDER_ORDER: 'openai' }).queryLayer.providerOrder).toEqual(['openai']);
  });

  it('an invalid value falls back to [] with one [RAG Config] warning', () => {
    const warn = vi.mocked(console.warn);
    warn.mockClear();
    for (const bad of ['open ai', 'a,,b', 'x,x', 'a,b,c,d,e,f,g,h,i', 'bad;slug']) {
      const warnings: string[] = [];
      expect(parseProviderOrder(bad, warnings)).toEqual([]);
      expect(warnings).toHaveLength(1);
    }
    const prefixed = warn.mock.calls.filter((call) => String(call[0]).startsWith('[RAG Config] Invalid RAG_QUERY_LLM_PROVIDER_ORDER'));
    expect(prefixed.length).toBeLessThanOrEqual(1);
  });

  it('the retrieval config hash part gains providerOrder only for a non-empty value', () => {
    const params = effectiveQueryParams('chat');
    const off = queryLayerHashComponent(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' }).queryLayer, params);
    expect(off).not.toHaveProperty('providerOrder');
    expect(off).not.toHaveProperty('deadlineProfile');
    resetRagConfigForTests();
    const on = queryLayerHashComponent(
      loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_LLM_PROVIDER_ORDER: 'openai' }).queryLayer,
      params,
    );
    expect(on.providerOrder).toEqual(['openai']);
    const { providerOrder: _p, ...rest } = on;
    expect(rest).toEqual(off);
  });
});
