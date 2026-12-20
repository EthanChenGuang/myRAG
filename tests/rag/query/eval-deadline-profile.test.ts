import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm } from '../../../eval/harness/fake-query-llm.mts';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { GROUP_DEADLINE_CAP_MS } from '@/lib/rag/query/deadline';
import type { QueryLlm, QueryLlmRequest } from '@/lib/rag/query/llm';
import { evalProfileDeadlineMs, runQueryLayer } from '@/lib/rag/query/run-layer';
import { stageSpec } from '@/lib/rag/pipeline';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, StageOverrides } from '@/lib/rag/types';
import { uninstallDeps } from '../helpers/pipeline-fakes';

/** Plan 06-59: the eval-only query_deadline_profile seam; absent, an eval run has no group deadline (D-27). */

const scope = mintScope('single', null, null);
const SHORT_EN = 'gateway logs';

function installDelayed(delayMs: number) {
  const fake = createFakeQueryLlm({
    table: { version: 1, entries: [{ transform: 'expand', query: SHORT_EN, output: { queries: ['synthetic expansion one', 'synthetic expansion two'] } }] },
  });
  const llm: QueryLlm = {
    model: fake.model,
    generate<T>(request: QueryLlmRequest<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => {
          fake.generate(request).then(resolve, reject);
        }, delayMs);
        request.signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        });
      });
    },
  };
  setRagDepsForTests({ queryLlm: () => llm, now: () => 0 });
}

async function run(profile: Profile, stageOverrides?: StageOverrides) {
  resetRagConfigForTests();
  const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true' });
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const signal = new AbortController().signal;
  const started = Date.now();
  await runQueryLayer({
    input: { scope, query: SHORT_EN, profile, signal, ...(stageOverrides ? { stageOverrides } : {}) },
    config,
    profile,
    signal,
    collector,
    ...(stageOverrides ? { stageOverrides } : {}),
  });
  return { expand: collector.stages().find((row) => row.name === 'expand'), elapsed: Date.now() - started };
}

function deadlineOverrides(groupMs: number, budgetMs: number, extra: StageOverrides = {}): StageOverrides {
  return {
    ...extra,
    queryLayer: { enabled: true, deadlineProfile: 'chat', queryParams: { group_deadline_ms: groupMs, query_budget_ms: { chat: budgetMs } } },
  };
}

describe('evalProfileDeadlineMs', () => {
  it('is min(group, budget - cache - elapsed), floored at 0, without the code cap', () => {
    expect(evalProfileDeadlineMs({ budgetMs: 2400, groupMs: 2000, elapsedMs: 0, cacheTimeoutMs: 150 })).toBe(2000);
    expect(evalProfileDeadlineMs({ budgetMs: 1200, groupMs: 1050, elapsedMs: 0, cacheTimeoutMs: 150 })).toBe(1050);
    expect(evalProfileDeadlineMs({ budgetMs: 1200, groupMs: 1050, elapsedMs: 300, cacheTimeoutMs: 150 })).toBe(750);
    expect(evalProfileDeadlineMs({ budgetMs: 1200, groupMs: 1050, elapsedMs: 1100, cacheTimeoutMs: 150 })).toBe(0);
    expect(evalProfileDeadlineMs({ budgetMs: undefined, groupMs: 1050, elapsedMs: 0, cacheTimeoutMs: 150 })).toBeNull();
    expect(evalProfileDeadlineMs({ budgetMs: 3000, groupMs: 2500, elapsedMs: 0, cacheTimeoutMs: 0 })).toBeGreaterThan(GROUP_DEADLINE_CAP_MS);
  });

  it('an eval stage_timeouts_ms.translate bounds the layer translate; chat ignores it', () => {
    resetRagConfigForTests();
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' });
    expect(stageSpec(config, 'eval', 'translate', 'skip', { timeouts: { translate: 1200 } }).timeoutMs).toBe(1200);
    expect(stageSpec(config, 'chat', 'translate', 'skip', { timeouts: { translate: 1200 } }).timeoutMs).toBe(1050);
  });

  it('leaves the shipped cap at the A-12 value, 1050 ms', () => {
    expect(GROUP_DEADLINE_CAP_MS).toBe(1050);
  });
});

describe('runQueryLayer with query_deadline_profile (eval only)', () => {
  beforeEach(() => {
    uninstallDeps();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it('without the option an eval run has no group deadline: a slow expand still finishes', async () => {
    installDelayed(120);
    const { expand } = await run('eval', { queryLayer: { enabled: true, queryParams: { group_deadline_ms: 30 } } });
    expect(expand?.status).toBe('ok');
  });

  it('with the option the request group deadline bounds the group', async () => {
    installDelayed(400);
    const { expand, elapsed } = await run('eval', deadlineOverrides(40, 1200));
    expect(expand?.status).toBe('skipped');
    expect(expand?.reason).toBe('timeout');
    expect(elapsed).toBeLessThan(380);
  });

  it('with the option the budget minus the chat cache timeout bounds the group', async () => {
    installDelayed(400);
    const { expand } = await run('eval', deadlineOverrides(2000, 200));
    expect(expand?.status).toBe('skipped');
    expect(expand?.reason).toBe('timeout');
  });

  it('the code cap is not applied, so a call slower than the cap can finish', async () => {
    installDelayed(GROUP_DEADLINE_CAP_MS + 50);
    const { expand } = await run('eval', deadlineOverrides(2500, 3000));
    expect(expand?.status).toBe('ok');
  });

  it('chat ignores the request overrides and keeps its capped deadline', async () => {
    installDelayed(GROUP_DEADLINE_CAP_MS + 50);
    const { expand } = await run('chat', deadlineOverrides(2500, 3000));
    expect(expand?.status).toBe('skipped');
    expect(expand?.reason).toBe('timeout');
  });
});

describe('run-config request_options and include_answer (plan 06-59 harness gap)', () => {
  it('the rewrite A/B runner files parse with their request options and no env', async () => {
    const { loadRunConfig } = await import('../../../eval/harness/run-config.mts');
    const k = loadRunConfig('eval/config/rewrite-ab/harness/k.json');
    expect(k.env).toEqual({});
    expect(k.includeAnswer).toBe(true);
    expect(k.requestOptions?.query_deadline_profile).toBe('chat');
    expect(k.requestOptions?.query_params).toEqual({ group_deadline_ms: 1050, query_budget_ms: { chat: 1200 } });
    expect(loadRunConfig('eval/config/rewrite-ab/harness/off.json').requestOptions).toEqual({ query_layer: false });
  });

  it('refuses other option keys, a deadline profile without its numbers and include_answer other than true', async () => {
    const { parseRunConfig, RunConfigError } = await import('../../../eval/harness/run-config.mts');
    const bad = [
      { name: 'x', request_options: { max_results: 5 } },
      { name: 'x', request_options: {} },
      { name: 'x', request_options: { query_deadline_profile: 'chat', query_params: { group_deadline_ms: 1050 } } },
      { name: 'x', include_answer: false },
    ];
    for (const raw of bad) expect(() => parseRunConfig(raw, 'test')).toThrow(RunConfigError);
    const plain = parseRunConfig({ name: 'x' }, 'test');
    expect(plain).not.toHaveProperty('requestOptions');
    expect(plain).not.toHaveProperty('includeAnswer');
  });
});
