import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm, type FakeQueryLlmEntry } from '../../../eval/harness/fake-query-llm.mts';
import { runRetrieval } from '@/lib/rag';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import fs from 'node:fs';
import path from 'node:path';
import type { RpcClient, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { loadRagConfig, PROFILE_STAGE_DEFAULTS, QUERY_LAYER_STAGES, resetRagConfigForTests } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { GROUP_DEADLINE_CAP_MS, KB_SHARES_TIMEOUT_CAP_MS, QUERY_BUDGET_MS } from '@/lib/rag/query/deadline';
import { resetKbLanguageCacheForTests } from '@/lib/rag/query/kb-languages';
import type { QueryLlm, QueryLlmRequest } from '@/lib/rag/query/llm';
import { resetTranslatorForTests } from '@/lib/rag/query/translate';
import { scopeKey, type TenantScope } from '@/lib/rag/tenant/scope';
import { runQueryStages } from '@/lib/rag/v2/stages/query';
// Loaded up front: the v2 query stage imports it dynamically, which fake timers would stall.
import '@/lib/rag/query/run-layer';
import '@/lib/rag/v2/pipeline';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { HistoryTurn, RetrievalResult, StageRecord } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const SLOW_MS = 5000;

const HISTORY: HistoryTurn[] = [
  { role: 'user', content: 'Tell me about the sample gateway service.' },
  { role: 'assistant', content: 'The sample gateway service routes synthetic requests between modules.' },
];

type Transform = 'condense' | 'expand' | 'hyde' | 'decompose';

/**
 * A-12: the group deadline of a request that reached the group without a condense call (elapsed 0, cache off):
 * min(GROUP_DEADLINE_CAP_MS, budget - elapsed). A group transform ends at the smaller of its own timeout and that.
 */
const GROUP_AT_START = Math.min(GROUP_DEADLINE_CAP_MS, QUERY_BUDGET_MS.chat!);
const inGroup = (timeoutMs: number) => Math.min(timeoutMs, GROUP_AT_START);
const CHAT = PROFILE_STAGE_DEFAULTS.chat;

/** One query per transform that the gate routes to it (hyde rides along with expand when RAG_QUERY_HYDE is on). */
const CASES: Record<Transform, { query: string; history?: HistoryTurn[]; timeoutMs: number; plan: string; env?: Record<string, string> }> = {
  condense: { query: 'What changed in it?', history: HISTORY, timeoutMs: CHAT.condense!, plan: 'condense_history' },
  expand: { query: 'gateway logs', timeoutMs: inGroup(CHAT.expand!), plan: 'expand' },
  hyde: { query: 'gateway logs', timeoutMs: inGroup(CHAT.hyde!), plan: 'hyde', env: { RAG_QUERY_HYDE: 'true' } },
  decompose: { query: 'A 和 B 有什么区别？', timeoutMs: inGroup(CHAT.decompose!), plan: 'decompose' },
};

type Dub1 = { by_model: Record<string, { by_transform: Record<string, { p95_ms: number }> }> };
const DUB1 = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'eval/reports/phase-06-live/dub1-query-llm-latency.json'), 'utf8')) as Dub1;
const DUB1_P95 = DUB1.by_model['openai/gpt-4.1-nano']!.by_transform;

function backend(): RetrievalBackend {
  return {
    id: 'pgvector',
    async search() {
      return { dense: [hit('chunk-original', { similarity: 0.8, documentId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })], lexical: [] } satisfies BackendLegs;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
}

/** Installs the fakes, runs the v2 startup check with real timers, then hands the clock to fake timers. */
async function install(entries: FakeQueryLlmEntry[], env: Record<string, string> = {}) {
  resetActiveChunkingProfilesForTests();
  const fake = createFakeQueryLlm({ table: { version: 1, entries } });
  const { embedder } = fakeEmbedder();
  const rpc = fakeRpcClient();
  installDeps({
    embedder,
    adminClient: adminWithRpc(rpc.client, fakeAssemblyAdmin()),
    queryLlm: () => fake,
    ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true', ...env }),
  });
  setRetrievalBackendForTests(backend());
  await verifyV2Startup();
  vi.useFakeTimers({ now: Date.parse('2026-06-15T12:00:00Z') });
  return fake;
}

async function run(query: string, options: { history?: HistoryTurn[]; controller?: AbortController; advanceMs?: number } = {}) {
  const collector = createTraceCollector({ profile: 'chat', tenantKey: 's:default' });
  const controller = options.controller ?? new AbortController();
  const pending = runRetrieval({
    scope,
    query,
    profile: 'chat',
    options: { ragMode: 'balanced', webSearchEnabled: false },
    signal: controller.signal,
    trace: collector,
    ...(options.history ? { history: options.history } : {}),
  });
  await vi.advanceTimersByTimeAsync(options.advanceMs ?? SLOW_MS + 1000);
  const result: RetrievalResult = await pending;
  const stages = collector.stages();
  return { result, stages, stage: (name: string) => stages.find((row) => row.name === name) };
}

function keptOriginal(result: RetrievalResult): boolean {
  return result.candidates.some((candidate) => candidate.chunk_id === 'chunk-original');
}

function layerSpan(stages: StageRecord[]): number {
  const layer = stages.filter((row) => (QUERY_LAYER_STAGES as readonly string[]).includes(row.name) && row.status !== 'disabled');
  const start = Math.min(...layer.map((row) => row.startedAt));
  const end = Math.max(...layer.map((row) => row.endedAt));
  return end - start;
}

describe('query-layer transforms fail soft (D-27, D-28)', () => {
  beforeEach(async () => {
    uninstallDeps();
    resetV2StartupForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    uninstallDeps();
    resetRetrievalBackendForTests();
    vi.restoreAllMocks();
  });

  for (const transform of Object.keys(CASES) as Transform[]) {
    const c = CASES[transform];

    it(`${transform}: a ${SLOW_MS} ms delay is skipped with reason timeout at ${c.timeoutMs} ms and the original results stay`, async () => {
      await install([{ transform, query: c.query, delay_ms: SLOW_MS, output: outputFor(transform) }], c.env);
      const { result, stage } = await run(c.query, { history: c.history });

      expect(stage(transform)).toMatchObject({ status: 'skipped', reason: 'timeout' });
      expect(stage(transform)!.endedAt - stage(transform)!.startedAt).toBe(c.timeoutMs);
      expect(result.queryPlan?.skipped).toContainEqual({ transform: c.plan, reason: 'timeout' });
      expect(result.status).toBe('degraded');
      expect(keptOriginal(result)).toBe(true);
    });

    for (const fail of ['error', 'invalid'] as const) {
      it(`${transform}: a${fail === 'error' ? ' thrown error' : 'n invalid output'} is skipped with reason error`, async () => {
        await install([{ transform, query: c.query, fail }], c.env);
          const { result, stage } = await run(c.query, { history: c.history });

        expect(stage(transform)).toMatchObject({ status: 'skipped', reason: 'failed' });
        expect(result.queryPlan?.skipped).toContainEqual({ transform: c.plan, reason: 'error' });
        expect(result.status).toBe('degraded');
        expect(keptOriginal(result)).toBe(true);
      });
    }
  }

  it('three slow transforms in the parallel group end at their own limit or the group deadline, within the query budget', async () => {
    const query = 'Compare it with the alpha module';
    await install(
      [
        { transform: 'condense', query, delay_ms: 550, output: { standalone: query, unchanged: true, language: null } },
        { transform: 'expand', query, delay_ms: SLOW_MS, output: { queries: ['synthetic expansion'] } },
        { transform: 'hyde', query, delay_ms: SLOW_MS, output: { passage: 'A synthetic passage.' } },
        { transform: 'decompose', query, delay_ms: SLOW_MS, output: { questions: ['synthetic part one', 'synthetic part two'] } },
      ],
      { RAG_QUERY_HYDE: 'true' },
    );
    const { result, stages, stage } = await run(query, { history: HISTORY });

    expect(stage('condense')?.status).toBe('ok');
    for (const name of ['expand', 'hyde', 'decompose']) {
      expect(stage(name)).toMatchObject({ status: 'skipped', reason: 'timeout' });
      // Group deadline: min(cap, budget - 550 elapsed); a transform whose own timeout is shorter ends there.
      const group = Math.min(GROUP_DEADLINE_CAP_MS, QUERY_BUDGET_MS.chat! - 550);
      expect(stage(name)!.endedAt - stage(name)!.startedAt).toBe(Math.min(CHAT[name as Transform]!, group));
    }
    expect(layerSpan(stages)).toBeLessThanOrEqual(QUERY_BUDGET_MS.chat!);
    expect(result.status).toBe('degraded');
    expect(keptOriginal(result)).toBe(true);
  });

  for (const [label, offset, status] of [
    ['1 ms under', -1, 'ok'],
    ['1 ms over', 1, 'skipped'],
  ] as const) {
    it(`A-12 condense: a call ${label} its ${CHAT.condense} ms limit is ${status} and the original is retrieved`, async () => {
      const c = CASES.condense;
      await install([{ transform: 'condense', query: c.query, delay_ms: CHAT.condense! + offset, output: outputFor('condense') }]);
      const { result, stage } = await run(c.query, { history: c.history });

      expect(stage('condense')?.status).toBe(status);
      if (status === 'skipped') expect(stage('condense')?.reason).toBe('timeout');
      expect(keptOriginal(result)).toBe(true);
    });
  }

  it(`A-12 condense: a call at the dub1 p95 (${DUB1_P95.condense!.p95_ms} ms) completes exactly when it is within the limit`, async () => {
    const c = CASES.condense;
    await install([{ transform: 'condense', query: c.query, delay_ms: DUB1_P95.condense!.p95_ms, output: outputFor('condense') }]);
    const { result, stage } = await run(c.query, { history: c.history });

    expect(stage('condense')?.status).toBe(DUB1_P95.condense!.p95_ms <= CHAT.condense! ? 'ok' : 'skipped');
    expect(keptOriginal(result)).toBe(true);
  });

  it('QRY-05 adjacency: a transform timeout equal to the group deadline is recorded once, skipped with reason timeout', async () => {
    const c = CASES.expand;
    await install([{ transform: 'expand', query: c.query, delay_ms: SLOW_MS, output: outputFor('expand') }], {
      RAG_STAGE_TIMEOUTS: `chat.expand=${GROUP_AT_START}`,
    });
    const { result, stages } = await run(c.query);

    const records = stages.filter((row) => row.name === 'expand');
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ status: 'skipped', reason: 'timeout' });
    expect(records[0]!.endedAt - records[0]!.startedAt).toBe(GROUP_AT_START);
    expect(keptOriginal(result)).toBe(true);
  });

  it('QRY-05 empty: a query the gate routes to no LLM transform makes no call and waits on no deadline', async () => {
    const fake = await install([]);
    const { result, stages } = await run('What does the synthetic module report during each processing cycle?');

    expect(fake.calls).toEqual([]);
    expect(layerSpan(stages)).toBe(0);
    expect(keptOriginal(result)).toBe(true);
  });

  it('QRY-02 concurrency: a finished sibling keeps its result while the unfinished one is cut at the group deadline', async () => {
    const query = 'Compare it with the alpha module';
    await install(
      [
        { transform: 'condense', query, delay_ms: 100, output: { standalone: query, unchanged: true, language: null } },
        { transform: 'expand', query, delay_ms: 50, output: { queries: ['synthetic expansion'] } },
        { transform: 'decompose', query, delay_ms: SLOW_MS, output: { questions: ['synthetic part one', 'synthetic part two'] } },
      ],
    );
    const { result, stage } = await run(query, { history: HISTORY });

    expect(stage('condense')?.status).toBe('ok');
    expect(stage('expand')?.status).toBe('ok');
    expect(stage('decompose')).toMatchObject({ status: 'skipped', reason: 'timeout' });
    expect(stage('decompose')!.endedAt - stage('decompose')!.startedAt).toBe(
      Math.min(CHAT.decompose!, GROUP_DEADLINE_CAP_MS, QUERY_BUDGET_MS.chat! - 100),
    );
    expect(keptOriginal(result)).toBe(true);
  });

  it('aborting the request records aborted, not timeout', async () => {
    const c = CASES.expand;
    await install([{ transform: 'expand', query: c.query, delay_ms: SLOW_MS, output: outputFor('expand') }]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException('client went away', 'AbortError')), 100);
    const { result, stage } = await run(c.query, { controller });

    expect(stage('expand')?.status).toBe('aborted');
    expect(stage('expand')?.reason).toBe('aborted');
    expect(result.status).toBe('error');
    expect(result.reason).toBe('aborted');
  });
});

const ORG = '33333333-3333-4333-8333-333333333333';
const QUERY_EN = 'What does the synthetic module report each cycle?';
const QUERY_ZH = '合成模块每个周期报告什么？';

/** Language shares for one tenant, answered after `delayMs` unless the signal aborts first. */
function sharesClient(shares: Record<string, number>, delayMs: number): RpcClient {
  return {
    rpc() {
      let signal: AbortSignal | undefined;
      const request = {
        abortSignal(next: AbortSignal) {
          signal = next;
          return request;
        },
        then(onFulfilled: (value: RpcResponse) => unknown, onRejected?: (reason: unknown) => unknown) {
          const settled = new Promise<RpcResponse>((resolve) => {
            const ok = (): RpcResponse => ({ data: Object.entries(shares).map(([language, share]) => ({ language, share, docs: 1 })), error: null });
            if (delayMs <= 0) return resolve(ok());
            const timer = setTimeout(() => resolve(ok()), delayMs);
            signal?.addEventListener(
              'abort',
              () => {
                clearTimeout(timer);
                resolve({ data: null, error: { code: 'aborted', message: 'aborted' } });
              },
              { once: true },
            );
          });
          return settled.then(onFulfilled, onRejected);
        },
      };
      return request as unknown as ReturnType<RpcClient['rpc']>;
    },
  };
}

async function runTranslate(options: { translateDelayMs?: number; sharesDelayMs?: number; env?: Record<string, string> }) {
  const fake = createFakeQueryLlm({
    table: {
      version: 1,
      entries: [
        {
          transform: 'translate',
          query: QUERY_EN,
          ...(options.translateDelayMs ? { delay_ms: options.translateDelayMs } : {}),
          output: { text: QUERY_ZH, target_language: 'zh', source_language: null },
        },
      ],
    },
  });
  const llm: QueryLlm = { model: fake.model, generate: <T,>(request: QueryLlmRequest<T>) => fake.generate(request) };
  setRagDepsForTests({ queryLlm: () => llm, adminClient: () => sharesClient({ zh: 0.85, en: 0.15 }, options.sharesDelayMs ?? 0) as never });
  resetRagConfigForTests();
  const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true', ...options.env });
  const tenant: TenantScope = mintScope('org', null, ORG);
  vi.useFakeTimers({ now: Date.parse('2026-06-15T12:00:00Z') });
  const collector = createTraceCollector({ profile: 'chat', tenantKey: scopeKey(tenant) });
  const signal = new AbortController().signal;
  const pending = runQueryStages({ input: { scope: tenant, query: QUERY_EN, profile: 'chat', signal }, scope: tenant, config, profile: 'chat', signal, collector });
  await vi.advanceTimersByTimeAsync(SLOW_MS + 1000);
  const out = await pending;
  const records = collector.stages().filter((row) => row.name === 'translate');
  return { out, records, fake, timeoutMs: config.timeouts.chat.translate! };
}

describe('A-12 translate under the layer (injected delays, chat profile)', () => {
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

  const limit = () => inGroup(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' }).timeouts.chat.translate!);

  it('a translate call 1 ms under its effective limit completes', async () => {
    const { out, records } = await runTranslate({ translateDelayMs: limit() - 1 });
    expect(records[0]?.status).toBe('ok');
    expect(out.variants[0]).toMatchObject({ kind: 'original', text: QUERY_EN });
    expect(out.variants.some((variant) => variant.kind === 'translated')).toBe(true);
  });

  it('a translate call 1 ms over its effective limit is skipped with reason timeout and the original stays', async () => {
    const { out, records } = await runTranslate({ translateDelayMs: limit() + 1 });
    expect(records[0]).toMatchObject({ status: 'skipped', reason: 'timeout' });
    expect(out.queryLayer?.plan?.skipped).toContainEqual({ transform: 'translate', reason: 'timeout' });
    expect(out.variants.map((variant) => variant.kind)).toEqual(['original']);
  });

  it(`a translate call at the dub1 p95 (${DUB1_P95.translate!.p95_ms} ms) completes exactly when it is within the effective limit`, async () => {
    const { records } = await runTranslate({ translateDelayMs: DUB1_P95.translate!.p95_ms });
    expect(records[0]?.status).toBe(DUB1_P95.translate!.p95_ms <= limit() ? 'ok' : 'skipped');
  });

  it(`a language-share read slower than ${KB_SHARES_TIMEOUT_CAP_MS} ms is abandoned there: no translate call, the request completes`, async () => {
    const { out, fake } = await runTranslate({ sharesDelayMs: KB_SHARES_TIMEOUT_CAP_MS + 100 });
    expect(fake.calls).toEqual([]);
    expect(out.queryLayer?.plan?.skipped).toContainEqual({ transform: 'translate', reason: 'error' });
    expect(out.variants.map((variant) => variant.kind)).toEqual(['original']);
  });

  it(`a language-share read just under ${KB_SHARES_TIMEOUT_CAP_MS} ms still serves translate`, async () => {
    const { out } = await runTranslate({ sharesDelayMs: KB_SHARES_TIMEOUT_CAP_MS - 1 });
    expect(out.variants.some((variant) => variant.kind === 'translated')).toBe(true);
  });
});

function outputFor(transform: Transform): unknown {
  switch (transform) {
    case 'condense':
      return { standalone: 'What changed in the gateway?', unchanged: false, language: null };
    case 'expand':
      return { queries: ['gateway log files'] };
    case 'hyde':
      return { passage: 'A synthetic passage.' };
    case 'decompose':
      return { questions: ['A 是什么？', 'B 是什么？'] };
  }
}
