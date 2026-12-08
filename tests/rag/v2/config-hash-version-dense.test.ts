import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { RetrievalBackend } from '@/lib/rag/backend/types';
import { resetActiveChunkingProfilesForTests, setActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { readSecurityConfig } from '@/lib/rag/security/config';
import type { RunRetrievalInput } from '@/lib/rag/types';
import { requestRetrievalConfigHash } from '@/lib/rag/v2/result';
import { effectiveTuningParams, tuningHashComponent } from '@/lib/rag/v2/tuning-params';
import { loadRunConfig, parseRunConfig, RunConfigError } from '../../../eval/harness/run-config.mts';

// Plan 09-34 (D-19, rules G9-OFF-5, G34-1): the two literals plan 09-02 recorded on its base commit 8609f6dc, unchanged; this
// plan's base b6ed554c computes them too. RAG_VERSION_SCOPE_DENSE unset or off must keep both.
const PINNED_DEFAULT_HASH = '40b3f317edd3805aa344009529b7558d92792da67e286466818009b31f09669a';
const PINNED_V2_DEFAULT_HASH = '39c77afeca472ea11faa3496ca6e6b9a814d102236e62df35072256375153c20';

const V2_DEFAULT_ENV = loadRunConfig(path.join(process.cwd(), 'eval/config/runs/v2-default.json')).env;

async function hashFor(env: Record<string, string>): Promise<string> {
  return requestRetrievalConfigHash({
    input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as RunRetrievalInput,
    config: loadRagConfig(env),
    profile: 'chat',
    embeddingProfileId: 'openai-3-small-1536',
    queryLanguage: 'en',
    security: readSecurityConfig({}),
  });
}

function tuning(config: RagConfig): Record<string, unknown> {
  return (tuningHashComponent(config, effectiveTuningParams('chat', config, null)) ?? {}) as Record<string, unknown>;
}

beforeEach(() => {
  resetRagConfigForTests();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  setRetrievalBackendForTests({ id: 'pgvector' } as unknown as RetrievalBackend);
  setActiveChunkingProfilesForTests({ general: 'legacy' });
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRetrievalBackendForTests();
  resetActiveChunkingProfilesForTests();
  resetRagConfigForTests();
});

describe('retrieval config hash with RAG_VERSION_SCOPE_DENSE (09-34)', () => {
  const VERSION = { ...V2_DEFAULT_ENV, RAG_VERSION_SCOPE: 'true' };

  it('unset and off keep both literals', async () => {
    expect(await hashFor({})).toBe(PINNED_DEFAULT_HASH);
    expect(await hashFor(V2_DEFAULT_ENV)).toBe(PINNED_V2_DEFAULT_HASH);
    expect(await hashFor({ RAG_VERSION_SCOPE_DENSE: 'off' })).toBe(PINNED_DEFAULT_HASH);
    expect(await hashFor({ ...V2_DEFAULT_ENV, RAG_VERSION_SCOPE_DENSE: 'off' })).toBe(PINNED_V2_DEFAULT_HASH);
  });

  it('query_time with an effective version scope adds exactly one tuning key', () => {
    const before = tuning(loadRagConfig(VERSION));
    const after = tuning(loadRagConfig({ ...VERSION, RAG_VERSION_SCOPE_DENSE: 'query_time' }));
    expect(Object.keys(after).filter((k) => !(k in before))).toEqual(['version_scope_dense']);
    expect(after.version_scope_dense).toBe('query_time');
    expect({ ...after, version_scope_dense: undefined }).toEqual({ ...before, version_scope_dense: undefined });
  });

  it('query_time with its prerequisite unmet adds no key and keeps the v2-default literal', async () => {
    expect(tuning(loadRagConfig({ ...V2_DEFAULT_ENV, RAG_VERSION_SCOPE_DENSE: 'query_time' }))).toEqual(tuning(loadRagConfig(V2_DEFAULT_ENV)));
    expect(await hashFor({ ...V2_DEFAULT_ENV, RAG_VERSION_SCOPE_DENSE: 'query_time' })).toBe(PINNED_V2_DEFAULT_HASH);
  });

  it('an effective query_time configuration hashes apart from the same configuration with the switch off', async () => {
    const off = await hashFor({ ...VERSION, RAG_VERSION_SCOPE_DENSE: 'off' });
    const on = await hashFor({ ...VERSION, RAG_VERSION_SCOPE_DENSE: 'query_time' });
    expect(off).toBe(await hashFor(VERSION));
    expect(on).not.toBe(off);
  });
});

describe('run configurations may name RAG_VERSION_SCOPE_DENSE (09-34, PHASE9_SWITCH_VALUES)', () => {
  const parse = (value: string) => parseRunConfig({ name: 'version-dense-inline', env: { RAG_VERSION_SCOPE_DENSE: value }, overrides: null }, 'inline');

  it.each(['off', 'query_time'])('%s is accepted', (value) => {
    expect(() => parse(value)).not.toThrow();
    expect(parse(value).env.RAG_VERSION_SCOPE_DENSE).toBe(value);
  });

  it.each(['on', 'true', '1', '', 'QUERY_TIME'])('%j is refused', (value) => {
    expect(() => parse(value)).toThrow(RunConfigError);
  });

  it('a refused value is never echoed in the error', () => {
    expect(() => parse('unexpected-value')).toThrow(RunConfigError);
    try {
      parse('unexpected-value');
    } catch (error) {
      expect(String((error as Error).message)).not.toContain('unexpected-value');
    }
  });
});
