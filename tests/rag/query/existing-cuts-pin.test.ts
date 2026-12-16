import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm } from '../../../eval/harness/fake-query-llm.mts';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { resetLanguageSettingsForTests } from '@/lib/rag/lang/settings';
import { needsRewrite } from '@/lib/rag/query/rewrite-gate';
import { runQueryLayer } from '@/lib/rag/query/run-layer';
import { speculativeSearchApplies } from '@/lib/rag/v2/stages/search';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { RunRetrievalInput } from '@/lib/rag/types';
import { uninstallDeps } from '../helpers/pipeline-fakes';

/**
 * Plan 06-59: the latency cuts that need no switch, pinned. Condense runs only with history; a monolingual deployment never
 * translates and reads no language shares; with RAG_SPECULATIVE_RETRIEVAL off no speculative search starts.
 */

const kbShares = vi.hoisted(() => ({ calls: 0 }));
vi.mock('@/lib/rag/query/kb-languages', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/query/kb-languages')>();
  return {
    ...actual,
    getKbLanguageShares: (...args: Parameters<typeof actual.getKbLanguageShares>) => {
      kbShares.calls += 1;
      return actual.getKbLanguageShares(...args);
    },
  };
});

const scope = mintScope('single', null, null);
const FOLLOW_UP = 'What changed in it last year?';
const NOW = new Date('2026-06-15T12:00:00Z');

describe('condense needs history', () => {
  it('a first-turn question never routes condense; the same words with history do', () => {
    expect(needsRewrite(FOLLOW_UP, { hasHistory: false, now: NOW }).transforms).not.toContain('condense_history');
    expect(needsRewrite(FOLLOW_UP, { hasHistory: true, now: NOW }).transforms).toContain('condense_history');
  });
});

describe('a monolingual deployment never translates', () => {
  const saved = { supported: process.env.RAG_SUPPORTED_LANGUAGES, primary: process.env.RAG_PRIMARY_LANGUAGE };

  beforeEach(() => {
    uninstallDeps();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    process.env.RAG_SUPPORTED_LANGUAGES = 'it';
    process.env.RAG_PRIMARY_LANGUAGE = 'it';
    resetLanguageSettingsForTests();
    resetRagConfigForTests();
    kbShares.calls = 0;
  });

  afterEach(() => {
    for (const [name, value] of [['RAG_SUPPORTED_LANGUAGES', saved.supported], ['RAG_PRIMARY_LANGUAGE', saved.primary]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    resetLanguageSettingsForTests();
    resetRagConfigForTests();
    uninstallDeps();
    vi.restoreAllMocks();
  });

  it('records translate as not run and reads no language shares, for an English question too', async () => {
    const fake = createFakeQueryLlm({ table: { version: 1, entries: [] } });
    setRagDepsForTests({ queryLlm: () => fake, now: () => 0 });
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true' });
    expect(config.monolingual).toBe(true);
    const collector = createTraceCollector({ profile: 'chat', tenantKey: 's:default' });
    const signal = new AbortController().signal;
    const out = await runQueryLayer({
      input: { scope, query: 'What does the gateway service log?', profile: 'chat', signal },
      config,
      profile: 'chat',
      signal,
      collector,
      scope,
    });
    expect(kbShares.calls).toBe(0);
    expect(out.handledTranslate).toBe(false);
    expect(fake.calls.filter((call) => call.transform === 'translate')).toEqual([]);
    const translate = collector.stages().find((row) => row.name === 'translate');
    if (translate) expect(translate.status).not.toBe('ok');
  });
});

describe('speculative retrieval stays off by default', () => {
  afterEach(() => resetRagConfigForTests());

  const input = { scope, query: 'gateway logs', profile: 'chat' } as unknown as RunRetrievalInput;

  it('with RAG_SPECULATIVE_RETRIEVAL unset or false no speculative search applies', () => {
    for (const value of [undefined, 'false']) {
      resetRagConfigForTests();
      const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', ...(value ? { RAG_SPECULATIVE_RETRIEVAL: value } : {}) });
      expect(speculativeSearchApplies(config, input)).toBe(false);
    }
  });

  it('with RAG_SPECULATIVE_RETRIEVAL=true and the layer on it applies (arm P)', () => {
    resetRagConfigForTests();
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_SPECULATIVE_RETRIEVAL: 'true' });
    expect(speculativeSearchApplies(config, input)).toBe(true);
  });
});
