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
import { loadRunConfig } from '../../../eval/harness/run-config.mts';

// Phase 12 plan 12-03 (D-05, rule G12-OFF-5): the retrieval configuration hash of the default environment and of the v2-default
// run configuration. Both literals were recorded on the plan base 62518b14 (main b7732052 plus the planning-only 12-01 merge)
// before any source change.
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

describe('retrieval config hash with RAG_DENSE_STORAGE (12-03)', () => {
  it('the default environment and v2-default equal the literals recorded on the plan base', async () => {
    expect(await hashFor({})).toBe(PINNED_DEFAULT_HASH);
    expect(await hashFor(V2_DEFAULT_ENV)).toBe(PINNED_V2_DEFAULT_HASH);
  });

  it('float4 set explicitly, or an invalid value, keeps both literals and adds no dense_storage key', async () => {
    for (const value of ['float4', 'HALFVEC', 'half']) {
      expect(await hashFor({ RAG_DENSE_STORAGE: value }), value).toBe(PINNED_DEFAULT_HASH);
      expect(await hashFor({ ...V2_DEFAULT_ENV, RAG_DENSE_STORAGE: value }), value).toBe(PINNED_V2_DEFAULT_HASH);
      expect(tuning(loadRagConfig({ ...V2_DEFAULT_ENV, RAG_DENSE_STORAGE: value })), value).not.toHaveProperty('dense_storage');
    }
  });

  it('halfvec adds exactly the key dense_storage: halfvec and moves the hash, under both pipelines', async () => {
    for (const base of [{}, V2_DEFAULT_ENV]) {
      const before = tuning(loadRagConfig(base));
      const after = tuning(loadRagConfig({ ...base, RAG_DENSE_STORAGE: 'halfvec' }));
      expect(Object.keys(after).filter((k) => !(k in before))).toEqual(['dense_storage']);
      expect(after.dense_storage).toBe('halfvec');
      expect({ ...after, dense_storage: undefined }).toEqual({ ...before, dense_storage: undefined });
    }
    expect(await hashFor({ RAG_DENSE_STORAGE: 'halfvec' })).not.toBe(PINNED_DEFAULT_HASH);
    expect(await hashFor({ ...V2_DEFAULT_ENV, RAG_DENSE_STORAGE: 'halfvec' })).not.toBe(PINNED_V2_DEFAULT_HASH);
  });
});
