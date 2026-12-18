import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm, type FakeQueryLlmEntry } from '../../../eval/harness/fake-query-llm.mts';
import type { RpcClient, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { resetKbLanguageCacheForTests } from '@/lib/rag/query/kb-languages';
import type { QueryLlm, QueryLlmRequest } from '@/lib/rag/query/llm';
import { effectiveQueryParams } from '@/lib/rag/query/query-params';
import { resetTranslatorForTests } from '@/lib/rag/query/translate';
import { mintScope, scopeKey } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { HistoryTurn } from '@/lib/rag/types';
import { runQueryStages } from '@/lib/rag/v2/stages/query';
import { uninstallDeps } from '../helpers/pipeline-fakes';

// A-12: voice keeps the query LLM out. In the shipped configuration (layer on, default RAG_QUERY_VOICE_TRANSFORMS, the agent's
// default VOICE_SERVER_QUERY_REWRITE=false, so no history) the voice profile makes no query-LLM call; its numbers are unchanged.

const ORG = '44444444-4444-4444-8444-444444444444';
const tenant = mintScope('org', null, ORG);
const SLOW_MS = 5000;

const HISTORY: HistoryTurn[] = [
  { role: 'user', content: 'Tell me about the sample gateway service.' },
  { role: 'assistant', content: 'The sample gateway service routes synthetic requests between modules.' },
];

/** Questions that route an LLM transform in chat: follow-up, compound, short keyword, relative date, foreign language. */
const QUESTIONS: Record<string, string> = {
  follow_up: 'What changed in it?',
  compound: 'Compare the alpha module with the beta module and list what each one reports',
  short_keyword: 'gateway logs',
  relative_date: 'What did the sample gateway change last week?',
  other_language: 'What does the synthetic module report each cycle?',
};

const TRANSFORMS = ['condense', 'expand', 'hyde', 'decompose', 'translate'] as const;

function entriesFor(query: string, delayMs = 0): FakeQueryLlmEntry[] {
  const delay = delayMs > 0 ? { delay_ms: delayMs } : {};
  return TRANSFORMS.map((transform) => ({ transform, query, ...delay, output: outputFor(transform, query) }));
}

/** The tenant's documents are all in another language, so a chat request would translate. */
function sharesClient(): RpcClient {
  return {
    rpc() {
      const response: RpcResponse = { data: [{ language: 'zh', share: 1, docs: 1 }], error: null };
      const request = {
        abortSignal: () => request,
        then: (resolve: (value: RpcResponse) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(response).then(resolve, reject),
      };
      return request as unknown as ReturnType<RpcClient['rpc']>;
    },
  };
}

async function runVoice(query: string, options: { history?: HistoryTurn[]; delayMs?: number } = {}) {
  const fake = createFakeQueryLlm({ table: { version: 1, entries: entriesFor(query, options.delayMs) } });
  const llm: QueryLlm = { model: fake.model, generate: <T,>(request: QueryLlmRequest<T>) => fake.generate(request) };
  setRagDepsForTests({ queryLlm: () => llm, adminClient: () => sharesClient() as never });
  resetRagConfigForTests();
  // The shipped switches with the layer on; RAG_QUERY_VOICE_TRANSFORMS is left at its default.
  const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true' });
  vi.useFakeTimers({ now: Date.parse('2026-06-15T12:00:00Z') });
  const collector = createTraceCollector({ profile: 'voice', tenantKey: scopeKey(tenant) });
  const signal = new AbortController().signal;
  const pending = runQueryStages({
    input: { scope: tenant, query, profile: 'voice', signal, ...(options.history ? { history: options.history } : {}) },
    scope: tenant,
    config,
    profile: 'voice',
    signal,
    collector,
  });
  await vi.advanceTimersByTimeAsync(SLOW_MS + 1000);
  const out = await pending;
  const stage = (name: string) => collector.stages().find((row) => row.name === name);
  return { out, fake, stage };
}

describe('A-12: voice makes no query-LLM call in the shipped configuration', () => {
  beforeEach(() => {
    uninstallDeps();
    resetKbLanguageCacheForTests();
    resetTranslatorForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    uninstallDeps();
    resetKbLanguageCacheForTests();
    resetTranslatorForTests();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  for (const [kind, query] of Object.entries(QUESTIONS)) {
    it(`${kind}: no history sent, so the fake LLM's calls list stays empty and the request completes`, async () => {
      const { out, fake } = await runVoice(query);
      expect(fake.calls).toEqual([]);
      expect(out.variants[0]).toMatchObject({ kind: 'original', text: query });
    });
  }

  it('with history sent, condense is called and cut at 300 ms, and the request completes on the original question', async () => {
    const query = QUESTIONS.follow_up!;
    const { out, fake, stage } = await runVoice(query, { history: HISTORY, delayMs: SLOW_MS });
    expect(fake.calls).toEqual([{ transform: 'condense', input: query }]);
    expect(stage('condense')).toMatchObject({ status: 'skipped', reason: 'timeout' });
    expect(stage('condense')!.endedAt - stage('condense')!.startedAt).toBe(300);
    expect(out.variants[0]).toMatchObject({ kind: 'original', text: query });
  });
});

describe('A-12: the voice numbers are unchanged', () => {
  afterEach(() => resetRagConfigForTests());

  it('condense 300 ms, translate under the layer 250 ms, query budget 300 ms', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' });
    expect(config.timeouts.voice.condense).toBe(300);
    expect(config.timeouts.voice.translate).toBe(250);
    expect(effectiveQueryParams('voice').query_budget_ms?.voice).toBe(300);
  });

  it('the budgets file keeps the voice condense stage, query group and total', () => {
    const budgets = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'eval/config/latency-budgets.json'), 'utf8')) as {
      profiles: { voice: { stages: Record<string, number>; groups: { query: { p95_ms: number } }; total_p95_ms: number } };
    };
    expect(budgets.profiles.voice.stages.condense).toBe(300);
    expect(budgets.profiles.voice.groups.query.p95_ms).toBe(300);
    expect(budgets.profiles.voice.total_p95_ms).toBe(800);
  });
});

function outputFor(transform: (typeof TRANSFORMS)[number], query: string): unknown {
  switch (transform) {
    case 'condense':
      return { standalone: 'What changed in the sample gateway service?', unchanged: false, language: null };
    case 'expand':
      return { queries: ['synthetic expansion'] };
    case 'hyde':
      return { passage: 'A synthetic passage.' };
    case 'decompose':
      return { questions: ['synthetic part one', 'synthetic part two'] };
    case 'translate':
      return { text: query, target_language: 'zh', source_language: null };
  }
}
