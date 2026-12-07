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

// Phase 9 plan 09-02 (D-19, rule G9-OFF-5): the retrieval configuration hash of the default environment and of the
// v2-default run configuration. Both literals were recorded on the plan base commit 8609f6dc before any source change.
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

describe('retrieval config hash with the Phase 9 switches (09-02)', () => {
  it('the default environment and v2-default equal the literals recorded on the plan base', async () => {
    expect(await hashFor({})).toBe(PINNED_DEFAULT_HASH);
    expect(await hashFor(V2_DEFAULT_ENV)).toBe(PINNED_V2_DEFAULT_HASH);
  });

  it('RAG_REFERENCE_KEYS=false set explicitly keeps both literals', async () => {
    expect(await hashFor({ RAG_REFERENCE_KEYS: 'false' })).toBe(PINNED_DEFAULT_HASH);
    expect(await hashFor({ ...V2_DEFAULT_ENV, RAG_REFERENCE_KEYS: 'false' })).toBe(PINNED_V2_DEFAULT_HASH);
  });

  it('RAG_REFERENCE_KEYS=true under v2 is effective but adds no static key (rule G9-C-3)', async () => {
    const on = loadRagConfig({ ...V2_DEFAULT_ENV, RAG_REFERENCE_KEYS: 'true' });
    expect(on.v2.referenceKeys).toBe(true);
    expect(tuning(on)).toEqual(tuning(loadRagConfig(V2_DEFAULT_ENV)));
    expect(await hashFor({ ...V2_DEFAULT_ENV, RAG_REFERENCE_KEYS: 'true' })).toBe(PINNED_V2_DEFAULT_HASH);
    expect(await hashFor({ RAG_REFERENCE_KEYS: 'true' })).toBe(PINNED_DEFAULT_HASH);
  });
});
