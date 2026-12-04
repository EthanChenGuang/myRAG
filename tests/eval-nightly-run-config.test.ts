import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadRunConfig, type RunConfig } from '../eval/harness/run-config.mts';
import { fixtureProcessEnv } from '../eval/harness/fake-edge.mts';
import { EXIT_RERANKER_KEY_MISSING, planNightlyTierKey, VOYAGE_VENDOR_HOST } from '../eval/harness/nightly-tier.mts';

const REPO_ROOT = process.cwd();
const RUNS = path.join(REPO_ROOT, 'eval/config/runs');
const TWIN = path.join(RUNS, 'nightly-prod-fixture.json');
const VENDOR = loadRunConfig(path.join(RUNS, 'live-voyage-3.json'));

describe('nightly tier key plan (05.3-53, D-62)', () => {
  test('a config naming the voyage reranker on the vendor host takes the key from the given env only', () => {
    expect(VENDOR.env.VOYAGE_BASE_URL).toBe(VOYAGE_VENDOR_HOST);
    expect(planNightlyTierKey(VENDOR, { VOYAGE_API_KEY: 'placeholder' })).toEqual({
      needsKey: true,
      missing: false,
      appEnv: { VOYAGE_API_KEY: 'placeholder' },
    });
    expect(EXIT_RERANKER_KEY_MISSING).toBe(5);
  });

  test('an unset, blank, fixture-placeholder or proxy-placeholder key is missing', () => {
    const fixtureKey = fixtureProcessEnv('').VOYAGE_API_KEY;
    for (const env of [{}, { VOYAGE_API_KEY: '' }, { VOYAGE_API_KEY: '   ' }, { VOYAGE_API_KEY: fixtureKey }, { VOYAGE_API_KEY: 'proxy-injected' }]) {
      expect(planNightlyTierKey(VENDOR, env)).toEqual({ needsKey: true, missing: true, appEnv: {} });
    }
  });

  test('the fixture twin needs no key and never carries one', () => {
    const twin = loadRunConfig(TWIN);
    expect(planNightlyTierKey(twin, { VOYAGE_API_KEY: 'placeholder' })).toEqual({ needsKey: false, missing: false, appEnv: {} });
    expect(planNightlyTierKey({ ...VENDOR, env: { ...VENDOR.env, RAG_RERANKER: 'cohere' } } as RunConfig, { VOYAGE_API_KEY: 'placeholder' }).needsKey).toBe(false);
    expect(JSON.stringify(twin)).not.toContain('placeholder');
    expect(fs.readFileSync(TWIN, 'utf8')).not.toContain('placeholder');
  });

  test('the twin carries the recorded PROD switches with the fake reranker and the rule-following fake', () => {
    const twin = loadRunConfig(TWIN);
    expect(twin.name).toBe('nightly-prod-fixture');
    expect(twin.env).toEqual({
      COHERE_API_KEY: '',
      RAG_CONTEXT_RELEVANCE_RULE: 'true',
      RAG_CONTEXT_TAGGING: 'true',
      RAG_INJECTION_CHECK: 'drop',
      RAG_LEXICAL_SEARCH: 'true',
      RAG_PARTIAL_ANSWER_RULE: 'true',
      RAG_PIPELINE: 'v2',
      RAG_RERANKER: 'voyage',
      VOYAGE_API_KEY: 'fixture',
    });
    expect(twin.overrides).toEqual({
      candidate_pool_size: null,
      final_top_k: null,
      leg_weights: null,
      rerank_input_cap: null,
      rerank_model: 'fake-quality-v1',
      rrf_k: null,
    });
    expect(twin.generatorModel).toBe('fake/rule-following-v1');
  });
});
