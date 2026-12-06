import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm } from '../../../eval/harness/fake-query-llm.mts';
import type { RetrievalParams } from '@/lib/rag-eval/contracts.generated';
import { runRetrieval } from '@/lib/rag';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import type { CacheQuery, SemanticCache } from '@/lib/rag/cache/types';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { resetRagConfigForTests } from '@/lib/rag/config';
import type { CalibratedFloorState } from '@/lib/rag/refusal/calibrated-floor';
import { scopeKey } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { RetrievalCacheContext } from '@/lib/rag/types';
import { calibratedFloorHashBlock, computeRetrievalConfigHash, type RetrievalConfigHashInput } from '@/lib/rag/v2/config-hash';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';
import { SCOPE_SINGLE } from '../cache/fixtures';

const resolver = vi.hoisted(() => ({ state: { kind: 'unavailable' } as CalibratedFloorState, calls: 0 }));

vi.mock('@/lib/rag/refusal/calibrated-floor', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/refusal/calibrated-floor')>();
  return {
    ...actual,
    resolveCalibratedFloor: async () => {
      resolver.calls += 1;
      return resolver.state;
    },
  };
});

/** The literal input of params-hash.test.ts, so the pinned value does not move with committed files. */
function literalHashInput(): RetrievalConfigHashInput {
  return {
    backendId: 'pgvector',
    embeddingProfileId: 'openai-3-small-1536',
    lexicalVersion: 1,
    rerankTextVersion: 1,
    params: {
      candidate_pool_size: 75,
      config_hash: 'a808a46f380d35f92c15bd2fb19d37a13b02c7827372c73e4dd76480714433f7',
      final_top_k: 8,
      leg_weights: { dense: 1, exact_id: 1, lexical: 1 },
      provenance: { source: 'defaults' },
      rerank_input_cap: 75,
      rrf_k: 60,
      schema_version: 1,
      sub_question_coverage: true,
    } as RetrievalParams,
    reranker: { id: 'none', model: 'none' },
    thresholdsConfigHash: null,
    activeChunkingProfiles: { general: 'legacy' },
    switches: {
      lexicalSearch: false,
      refusalThreshold: false,
      edgeOrder: false,
      compression: false,
      tokenBudget: 6000,
      parentChild: false,
      iterativeScan: 'off',
      exactScanCutoff: 0,
      lexicalTranslation: false,
      exactIdLookup: false,
      rerankTierChat: 'quality',
      rerankTierVoice: 'fast',
    },
  };
}

/** Equals PINNED_DEFAULT_HASH in params-hash.test.ts and GOLDEN_NO_BLOCK in config-hash-terminology.test.ts. */
const GOLDEN_NO_BLOCK = 'f0bbcf06e9a792e368b2bcf880adf10f17336aa167a2c9fe5597198df3fc4fac';
const PROFILE_ID = 'openai-3-small-1536';

const STATES: Record<string, CalibratedFloorState> = {
  served: { kind: 'served', profileId: PROFILE_ID, text: 0.4, translated: null },
  served_other: { kind: 'served', profileId: PROFILE_ID, text: 0.45, translated: null },
  served_translated: { kind: 'served', profileId: PROFILE_ID, text: 0.4, translated: 0.3 },
  missing: { kind: 'missing', profileId: PROFILE_ID },
  profile_mismatch: { kind: 'profile_mismatch', profileId: PROFILE_ID },
  unavailable: { kind: 'unavailable' },
};

function hashFor(effective: boolean, state: CalibratedFloorState | undefined): string {
  const block = calibratedFloorHashBlock(effective, state);
  return computeRetrievalConfigHash({ ...literalHashInput(), ...(block ? { calibratedFloor: block } : {}) } as RetrievalConfigHashInput);
}

describe('calibrated_floor block in the retrieval config hash (D-34)', () => {
  it.each(Object.entries(STATES))('switch not effective: no block and the golden hash (%s)', (_name, state) => {
    expect(calibratedFloorHashBlock(false, state)).toBeUndefined();
    expect(hashFor(false, state)).toBe(GOLDEN_NO_BLOCK);
  });

  it('switch effective: the block names the profile and the served values', () => {
    expect(calibratedFloorHashBlock(true, STATES.served)).toEqual({
      profile_id: PROFILE_ID,
      state: 'served',
      context_threshold_calibrated: 0.4,
      context_threshold_translated_calibrated: null,
    });
    expect(calibratedFloorHashBlock(true, STATES.missing)).toEqual({ profile_id: PROFILE_ID, state: 'missing' });
    expect(calibratedFloorHashBlock(true, STATES.unavailable)).toEqual({ profile_id: null, state: 'unavailable' });
  });

  it('every state gives its own hash, and none equals the off hash', () => {
    const hashes = Object.values(STATES).map((state) => hashFor(true, state));
    expect(new Set([GOLDEN_NO_BLOCK, ...hashes]).size).toBe(hashes.length + 1);
  });

  it('effective without a resolution reads as unavailable', () => {
    expect(hashFor(true, undefined)).toBe(hashFor(true, STATES.unavailable));
  });
});

const CONTEXT: RetrievalCacheContext = {
  generatorModel: 'provider/model-a',
  systemPromptHash: 'b'.repeat(64),
  webSearch: false,
  mcpTools: false,
  chatId: null,
};

function recordingCache() {
  const checks: CacheQuery[] = [];
  const cache: SemanticCache = {
    async check(q) {
      checks.push(q);
      return null;
    },
    async store() {},
    async invalidateTenant() {
      return 0;
    },
  };
  return { cache, checks };
}

async function run(cache: SemanticCache, calibrated: string) {
  resetRagConfigForTests();
  resetActiveChunkingProfilesForTests();
  const fake = createFakeQueryLlm({ table: { version: 1, entries: [] } });
  installDeps({
    embedder: async () => [0.1, 0.2, 0.3],
    adminClient: adminWithRpc(fakeRpcClient().client, fakeAssemblyAdmin()),
    queryLlm: () => fake,
    semanticCache: () => cache,
    ragEnv: () => ({
      RAG_PIPELINE: 'v2',
      RAG_LEXICAL_SEARCH: 'false',
      RAG_RERANKER: 'none',
      RAG_REFUSAL_FLOOR: 'similarity',
      RAG_QUERY_LAYER: 'true',
      RAG_SEMANTIC_CACHE: 'pgvector',
      RAG_REFUSAL_FLOOR_CALIBRATED: calibrated,
    }),
  });
  const backend: RetrievalBackend = {
    id: 'pgvector',
    async search() {
      return { dense: [hit('chunk-1', { rank: 1, similarity: 0.5, documentId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', chunkIndex: 0 })], lexical: [] } satisfies BackendLegs;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  setRetrievalBackendForTests(backend);
  await verifyV2Startup();
  return runRetrieval({
    scope: SCOPE_SINGLE,
    query: 'What does the synthetic quillon gauge report?',
    profile: 'chat',
    options: { ragMode: 'strict', webSearchEnabled: false, maxResults: 25 },
    signal: new AbortController().signal,
    trace: createTraceCollector({ profile: 'chat', tenantKey: scopeKey(SCOPE_SINGLE) }),
    cacheContext: CONTEXT,
  });
}

describe('the cache key and the result hash read one resolution per request (D-34, T-04-114)', () => {
  beforeEach(() => {
    uninstallDeps();
    resetV2StartupForTests();
    resolver.calls = 0;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it.each(Object.keys(STATES))('%s: the looked-up key and the result hash are equal, and the resolver runs once', async (name) => {
    resolver.state = STATES[name]!;
    const { cache, checks } = recordingCache();
    const result = await run(cache, 'true');
    expect(checks).toHaveLength(1);
    expect(result.retrievalConfigHash).toBe(checks[0]!.retrievalConfigHash);
    expect(resolver.calls).toBe(1);
  });

  it('served and unavailable requests never share a key; off makes no resolution', async () => {
    const hashes: string[] = [];
    for (const name of ['served', 'unavailable']) {
      resolver.state = STATES[name]!;
      const { cache, checks } = recordingCache();
      await run(cache, 'true');
      hashes.push(checks[0]!.retrievalConfigHash);
    }
    resolver.calls = 0;
    const { cache, checks } = recordingCache();
    const off = await run(cache, 'false');
    hashes.push(checks[0]!.retrievalConfigHash);
    expect(new Set(hashes).size).toBe(3);
    expect(off.retrievalConfigHash).toBe(checks[0]!.retrievalConfigHash);
    expect(resolver.calls).toBe(0);
  });
});
