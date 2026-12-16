import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { setRagDepsForTests, resetRagDepsForTests } from '@/lib/rag/deps';
import { LEXICAL_VERSION } from '@/lib/rag/lexical/chunk-text';
import { RERANK_TEXT_VERSION } from '@/lib/rag/rerank/types';
import { RetrievalParamsSchema, type RetrievalOverrides, type RetrievalParams } from '@/lib/rag-eval/contracts.generated';
import rawCommitted from '../../../eval/config/retrieval-params.json';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { v2ProfileSettings } from '@/lib/rag/v2/profiles';
import {
  computeRetrievalConfigHash,
  lexicalScoringHashBlock,
  rerankLocalIdfHashBlock,
  lexicalDfCutoffHashBlock,
  rerankLocalStatsHashBlock,
  securityHashComponent,
  type RetrievalConfigHashInput,
} from '@/lib/rag/v2/config-hash';
import { readSecurityConfig } from '@/lib/rag/security/config';
import { requestRetrievalConfigHash } from '@/lib/rag/v2/result';
import { REFERENCE_STATE_NONE, REFERENCE_STATE_SKIPPED } from '@/lib/rag/v2/config-hash';
import { setReferenceKeysParamsForTests } from '@/lib/rag/references/params';
import { effectiveTuningParams, tuningHashComponent } from '@/lib/rag/v2/tuning-params';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { RetrievalBackend } from '@/lib/rag/backend/types';
import type { RunRetrievalInput } from '@/lib/rag/types';
import { describeReranker } from '@/lib/rag/rerank/select';
import {
  getActiveChunkingProfiles,
  refreshActiveChunkingProfiles,
  resetActiveChunkingProfilesForTests,
  setActiveChunkingProfilesForTests,
} from '@/lib/rag/chunking/active';

const COMMITTED = RetrievalParamsSchema.parse(rawCommitted);

/** requestRetrievalConfigHash(requestInput()) on the code before 04.2-06 (base ci/merge-train-24). */
const PINNED_REQUEST_OFF_HASH = '1bbdc29901e372073c7a9d899a9a9fce1198b05c42d234f3958de0dd1fdc5273';
/** 04.4-16: the bm25 request hash as computed before RAG_LEXICAL_DF_MODE existed (raw must keep it, D-44). */
const PINNED_REQUEST_BM25_RAW_HASH = '57054f0f30fdb40fd6b2eafecee216fe8bc68ac63a9424933b0fc731791a9020';

function baseConfig(overrides: Record<string, string> = {}): RagConfig {
  return loadRagConfig({
    RAG_PIPELINE: 'v2',
    RAG_CONTEXT_TOKEN_BUDGET: '7500',
    RAG_CONTEXT_COMPRESSION: 'true',
    RAG_RERANK_TIER_CHAT: 'quality',
    RAG_RERANK_TIER_VOICE: 'fast',
    ...overrides,
  });
}

function baseHashInput(chunking: Record<string, string> | null = { pdf: 'legacy-pdf' }): RetrievalConfigHashInput {
  const config = baseConfig();
  const params = effectiveRetrievalParams('chat', config, null);
  return {
    backendId: 'pgvector',
    embeddingProfileId: 'openai-3-small-1536',
    lexicalVersion: LEXICAL_VERSION,
    rerankTextVersion: RERANK_TEXT_VERSION,
    params,
    reranker: describeReranker(config, 'chat', ''),
    thresholdsConfigHash: 'abcd'.repeat(16),
    activeChunkingProfiles: chunking,
    switches: {
      lexicalSearch: config.v2.lexicalSearch,
      refusalThreshold: config.v2.refusalThreshold,
      edgeOrder: config.v2.edgeOrder,
      compression: config.v2.compression,
      tokenBudget: config.v2.tokenBudget,
      parentChild: config.v2.parentChild,
      iterativeScan: config.v2.iterativeScan,
      exactScanCutoff: config.v2.exactScanCutoff,
      lexicalTranslation: config.v2.lexicalTranslation,
      exactIdLookup: config.exactIdLookup,
      rerankTierChat: config.v2.rerankTier.chat,
      rerankTierVoice: config.v2.rerankTier.voice,
    },
  };
}

describe('effectiveRetrievalParams', () => {
  beforeEach(() => {
    resetRagConfigForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetRagConfigForTests();
  });

  it('returns committed file defaults for chat', () => {
    const params = effectiveRetrievalParams('chat', baseConfig(), null);
    expect(params.candidate_pool_size).toBe(COMMITTED.candidate_pool_size);
    expect(params.rerank_input_cap).toBe(COMMITTED.rerank_input_cap);
    expect(params.final_top_k).toBe(COMMITTED.final_top_k);
  });

  it('applies RAG_RETRIEVAL_PARAMS_OVERRIDE to every profile', () => {
    const config = baseConfig({ RAG_RETRIEVAL_PARAMS_OVERRIDE: 'topk=12' });
    expect(effectiveRetrievalParams('chat', config, null).final_top_k).toBe(12);
    expect(effectiveRetrievalParams('voice', config, null).final_top_k).toBe(12);
    expect(effectiveRetrievalParams('embed', config, null).final_top_k).toBe(12);
  });

  it('applies retrieval_overrides only for eval', () => {
    const config = baseConfig();
    const overrides: RetrievalOverrides = { final_top_k: 5, candidate_pool_size: null, rerank_input_cap: null, rrf_k: null, leg_weights: null, rerank_model: null };
    expect(effectiveRetrievalParams('eval', config, overrides).final_top_k).toBe(5);
    expect(effectiveRetrievalParams('chat', config, overrides).final_top_k).toBe(COMMITTED.final_top_k);
    expect(effectiveRetrievalParams('embed', config, overrides).final_top_k).toBe(COMMITTED.final_top_k);
    expect(effectiveRetrievalParams('voice', config, overrides).final_top_k).toBe(COMMITTED.final_top_k);
  });

  it('rejects rerank_input_cap outside 25..100 and keeps the prior value', () => {
    const config = baseConfig();
    const overrides: RetrievalOverrides = {
      rerank_input_cap: 120,
      candidate_pool_size: null,
      final_top_k: null,
      rrf_k: null,
      leg_weights: null,
      rerank_model: null,
    };
    expect(effectiveRetrievalParams('eval', config, overrides).rerank_input_cap).toBe(COMMITTED.rerank_input_cap);
    const warnSpy = console.warn as ReturnType<typeof vi.spyOn>;
    const configWarns = (call: unknown[]) => String(call[0]).includes('[RAG Config]');
    const warns = warnSpy.mock.calls.filter(configWarns);
    expect(warns.length).toBe(1);
    effectiveRetrievalParams('eval', config, overrides);
    expect(warnSpy.mock.calls.filter(configWarns).length).toBe(1);
  });
});

describe('v2ProfileSettings', () => {
  beforeEach(() => resetRagConfigForTests());
  afterEach(() => resetRagConfigForTests());

  it('sets voice tier, budget, deadline and rerank budget fields', () => {
    const config = baseConfig({ RAG_RERANK_TIER_VOICE: 'fast' });
    const s = v2ProfileSettings('voice', config);
    expect(s.rerankTier).toBe('fast');
    expect(s.tokenBudget).toBe(2000);
    expect(s.compression).toBe(false);
    expect(s.deadlineMs).toBe(800);
    expect(s.rerankReserveMs).toBe(50);
    expect(s.rerankFloorMs).toBe(80);
  });

  it('sets chat tier and budget from config switches', () => {
    const config = baseConfig({ RAG_CONTEXT_TOKEN_BUDGET: '9000', RAG_CONTEXT_COMPRESSION: 'true', RAG_RERANK_TIER_CHAT: 'quality' });
    const s = v2ProfileSettings('chat', config);
    expect(s.rerankTier).toBe('quality');
    expect(s.tokenBudget).toBe(9000);
    expect(s.compression).toBe(true);
    expect(s.deadlineMs).toBeNull();
    expect(s.rerankReserveMs).toBeNull();
    expect(s.rerankFloorMs).toBeNull();
  });

  it('makes embed and eval follow chat settings', () => {
    const config = baseConfig({ RAG_CONTEXT_TOKEN_BUDGET: '6400' });
    const chat = v2ProfileSettings('chat', config);
    expect(v2ProfileSettings('embed', config)).toEqual(chat);
    expect(v2ProfileSettings('eval', config)).toEqual(chat);
  });
});

describe('computeRetrievalConfigHash', () => {
  it('is stable for equivalent inputs regardless of construction order', () => {
    const a = baseHashInput();
    const b: RetrievalConfigHashInput = {
      switches: { ...a.switches },
      params: { ...a.params },
      reranker: { ...a.reranker },
      activeChunkingProfiles: { ...a.activeChunkingProfiles! },
      thresholdsConfigHash: a.thresholdsConfigHash,
      rerankTextVersion: a.rerankTextVersion,
      lexicalVersion: a.lexicalVersion,
      embeddingProfileId: a.embeddingProfileId,
      backendId: a.backendId,
    };
    expect(computeRetrievalConfigHash(a)).toBe(computeRetrievalConfigHash(b));
  });

  it('changes when any single hash part changes', () => {
    const base = computeRetrievalConfigHash(baseHashInput());
    const parts: Array<(input: RetrievalConfigHashInput) => RetrievalConfigHashInput> = [
      (i) => ({ ...i, backendId: 'qdrant' }),
      (i) => ({ ...i, embeddingProfileId: 'voyage-profile' }),
      (i) => ({ ...i, lexicalVersion: i.lexicalVersion + 1 }),
      (i) => ({
        ...i,
        params: { ...i.params, final_top_k: i.params.final_top_k + 1 } as RetrievalParams,
      }),
      (i) => ({ ...i, reranker: { id: 'cohere', model: 'rerank-v5.0-fast' } }),
      (i) => ({ ...i, rerankTextVersion: i.rerankTextVersion + 1 }),
      (i) => ({ ...i, activeChunkingProfiles: { pdf: 'other' } }),
      (i) => ({ ...i, switches: { ...i.switches, lexicalSearch: !i.switches.lexicalSearch } }),
    ];
    for (const mutate of parts) {
      expect(computeRetrievalConfigHash(mutate(baseHashInput()))).not.toBe(base);
    }
  });

  it('counts the thresholds file only while the refusal threshold switch is on', () => {
    const on = (i: RetrievalConfigHashInput): RetrievalConfigHashInput => ({
      ...i,
      switches: { ...i.switches, refusalThreshold: true },
    });
    const off = (i: RetrievalConfigHashInput): RetrievalConfigHashInput => ({
      ...i,
      switches: { ...i.switches, refusalThreshold: false },
    });
    const other = (i: RetrievalConfigHashInput): RetrievalConfigHashInput => ({ ...i, thresholdsConfigHash: 'eeee'.repeat(16) });
    expect(computeRetrievalConfigHash(other(on(baseHashInput())))).not.toBe(computeRetrievalConfigHash(on(baseHashInput())));
    expect(computeRetrievalConfigHash(other(off(baseHashInput())))).toBe(computeRetrievalConfigHash(off(baseHashInput())));
    expect(computeRetrievalConfigHash({ ...off(baseHashInput()), thresholdsConfigHash: null })).toBe(
      computeRetrievalConfigHash(off(baseHashInput())),
    );
  });

  it('hashes unavailable chunking differently from an empty map', () => {
    const empty = computeRetrievalConfigHash(baseHashInput({}));
    const unavailable = computeRetrievalConfigHash(baseHashInput(null));
    expect(empty).not.toBe(unavailable);
  });
});

describe('getActiveChunkingProfiles', () => {
  let now: number;
  const rpc = vi.fn();

  beforeEach(() => {
    now = 1_000_000;
    rpc.mockReset();
    resetRagDepsForTests();
    resetActiveChunkingProfilesForTests();
    setRagDepsForTests({
      now: () => now,
      adminClient: () => ({ rpc }) as unknown as SupabaseClient,
    });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetRagDepsForTests();
    resetActiveChunkingProfilesForTests();
  });

  it('calls the RPC once within 30s then again after TTL', async () => {
    rpc.mockResolvedValue({
      data: [{ doc_type: 'pdf', id: 'legacy-pdf', is_active: true }],
      error: null,
    });
    await getActiveChunkingProfiles();
    await getActiveChunkingProfiles();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('rag_list_chunking_profiles', {});
    now += 30_001;
    await getActiveChunkingProfiles();
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('returns null on RPC error and logs one line with the code only', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST123' } });
    expect(await getActiveChunkingProfiles()).toBeNull();
    const chunkWarnSpy = console.warn as ReturnType<typeof vi.spyOn>;
    const chunkingWarn = (call: unknown[]) => String(call[0]).includes('[RAG Chunking]');
    const warns = chunkWarnSpy.mock.calls.map((call: unknown[]) => call.join(' ')).join('\n');
    expect(warns).toMatch(/\[RAG Chunking\]/);
    expect(warns).toMatch(/PGRST123/);
    expect(warns).not.toMatch(/content|secret/i);
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST123' } });
    await getActiveChunkingProfiles();
    expect(chunkWarnSpy.mock.calls.filter(chunkingWarn).length).toBe(1);
  });

  it('refreshActiveChunkingProfiles forces the next read to hit the RPC', async () => {
    rpc.mockResolvedValue({ data: [{ doc_type: 'pdf', id: 'legacy-pdf', is_active: true }], error: null });
    await getActiveChunkingProfiles();
    rpc.mockResolvedValue({ data: [{ doc_type: 'pdf', id: 'next-pdf', is_active: true }], error: null });
    const refreshed = await refreshActiveChunkingProfiles();
    expect(refreshed).toEqual({ pdf: 'next-pdf' });
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('returns null without an RPC when adminClient is missing', async () => {
    resetRagDepsForTests();
    setRagDepsForTests({ adminClient: () => null });
    expect(await getActiveChunkingProfiles()).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('allows tests to seed the cache without an RPC', async () => {
    setActiveChunkingProfilesForTests({ pdf: 'seeded' });
    const map = await getActiveChunkingProfiles();
    expect(map).toEqual({ pdf: 'seeded' });
    expect(rpc).not.toHaveBeenCalled();
  });
});
describe('eval chunking override in the retrieval config hash', () => {
  it('the eval override replaces the active pointer for its doc type and only for the eval profile', async () => {
    const { hashedChunkingProfiles } = await import('@/lib/rag/v2/overrides');
    const active = { contract_legal: 'legacy', general: 'legacy' };
    const override = { chunkingProfileByDocType: { contract_legal: 'p256-1024-contract_legal' } };
    expect(hashedChunkingProfiles('eval', active, override)).toEqual({ contract_legal: 'p256-1024-contract_legal', general: 'legacy' });
    expect(hashedChunkingProfiles('chat', active, override)).toBe(active);
    expect(hashedChunkingProfiles('eval', active, undefined)).toBe(active);
    expect(hashedChunkingProfiles('eval', null, undefined)).toBeNull();
    expect(hashedChunkingProfiles('eval', null, override)).toEqual({ contract_legal: 'p256-1024-contract_legal' });
    const withOverride = computeRetrievalConfigHash({ ...baseHashInput(), activeChunkingProfiles: hashedChunkingProfiles('eval', active, override) });
    const without = computeRetrievalConfigHash({ ...baseHashInput(), activeChunkingProfiles: hashedChunkingProfiles('eval', active, undefined) });
    expect(withOverride).not.toBe(without);
  });
});

/** A hash input built only from literals, so the pinned value does not move with the committed params file. */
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

/** The hash of literalHashInput() before the security component existed (05.1-14 base). */
const PINNED_DEFAULT_HASH = 'f0bbcf06e9a792e368b2bcf880adf10f17336aa167a2c9fe5597198df3fc4fac';

const SECURITY_DEFAULT = {
  contextTagging: false,
  injectionCheck: 'off',
  promptGuard: false,
  lakera: false,
  lakeraMultiTenantAck: false,
  lakeraEffective: false,
  toolResultGuard: 'off',
  rulesVersion: 'rules-v1',
  detectorsVersion: 'detectors-v1',
} as const;

describe('computeRetrievalConfigHash security component (D-18)', () => {
  it('with no security component the hash equals the pinned pre-5.1 value', () => {
    expect(computeRetrievalConfigHash(literalHashInput())).toBe(PINNED_DEFAULT_HASH);
    expect(computeRetrievalConfigHash({ ...literalHashInput(), security: null })).toBe(PINNED_DEFAULT_HASH);
  });

  it('a security component changes the hash, and each single change gives a distinct hash', () => {
    const variants = [
      { ...SECURITY_DEFAULT, contextTagging: true },
      { ...SECURITY_DEFAULT, injectionCheck: 'flag' },
      { ...SECURITY_DEFAULT, injectionCheck: 'drop' },
      { ...SECURITY_DEFAULT, injectionCheck: 'downweight' },
      { ...SECURITY_DEFAULT, promptGuard: true },
      { ...SECURITY_DEFAULT, lakera: true },
      { ...SECURITY_DEFAULT, lakeraMultiTenantAck: true },
      { ...SECURITY_DEFAULT, lakeraEffective: true },
      { ...SECURITY_DEFAULT, toolResultGuard: 'tag' },
      { ...SECURITY_DEFAULT, rulesVersion: 'rules-v2' },
      { ...SECURITY_DEFAULT, detectorsVersion: 'detectors-v2' },
    ] as const;
    const hashes = variants.map((security) => computeRetrievalConfigHash({ ...literalHashInput(), security }));
    expect(new Set([...hashes, PINNED_DEFAULT_HASH]).size).toBe(variants.length + 1);
  });
});

describe('securityHashComponent (D-18, plan-check W2)', () => {
  const VERSIONS = { rulesVersion: 'rules-v1', detectorsVersion: 'detectors-v1' };
  const hashFor = (env: Record<string, string>, multiTenant: boolean, versions: { rulesVersion: string; detectorsVersion: string } = VERSIONS) =>
    computeRetrievalConfigHash({ ...literalHashInput(), security: securityHashComponent(readSecurityConfig(env), { multiTenant, ...versions }) });
  const LAKERA_ON = { RAG_INJECTION_CHECK: 'drop', RAG_INJECTION_LAKERA: 'true', LAKERA_GUARD_API_KEY: 'placeholder-key' };

  it('is null with every switch at its default, so the hash is the pinned value in both deployment modes', () => {
    expect(securityHashComponent(readSecurityConfig({}), { multiTenant: false })).toBeNull();
    expect(hashFor({}, false)).toBe(PINNED_DEFAULT_HASH);
    expect(hashFor({}, true)).toBe(PINNED_DEFAULT_HASH);
    expect(hashFor({ LAKERA_GUARD_API_KEY: 'placeholder-key', LAKERA_GUARD_BASE_URL: 'https://guard.example.test' }, true)).toBe(PINNED_DEFAULT_HASH);
  });

  it('gives a distinct hash for each single switch change', () => {
    const envs: Array<Record<string, string>> = [
      { RAG_CONTEXT_TAGGING: 'true' },
      { RAG_INJECTION_CHECK: 'flag' },
      { RAG_INJECTION_CHECK: 'drop' },
      { RAG_INJECTION_CHECK: 'downweight' },
      { RAG_INJECTION_PROMPT_GUARD: 'true' },
      { RAG_INJECTION_LAKERA: 'true' },
      { RAG_TOOL_RESULT_GUARD: 'tag' },
      { RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true' },
    ];
    const hashes = envs.map((env) => hashFor(env, false));
    expect(new Set([...hashes, PINNED_DEFAULT_HASH]).size).toBe(envs.length + 1);
  });

  it("multi-tenant: the acknowledgement and the key move Lakera's effective state and the hash", () => {
    const acked = securityHashComponent(readSecurityConfig({ ...LAKERA_ON, RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true' }), { multiTenant: true, ...VERSIONS });
    const unacked = securityHashComponent(readSecurityConfig(LAKERA_ON), { multiTenant: true, ...VERSIONS });
    expect(acked?.lakeraEffective).toBe(true);
    expect(unacked?.lakeraEffective).toBe(false);
    expect(hashFor({ ...LAKERA_ON, RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true' }, true)).not.toBe(hashFor(LAKERA_ON, true));

    const { LAKERA_GUARD_API_KEY: _key, ...noKey } = { ...LAKERA_ON, RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true' };
    expect(securityHashComponent(readSecurityConfig(noKey), { multiTenant: true, ...VERSIONS })?.lakeraEffective).toBe(false);
    expect(hashFor(noKey, true)).not.toBe(hashFor({ ...LAKERA_ON, RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true' }, true));
  });

  it('single-tenant: the acknowledgement does not change the effective state but is still part of the component', () => {
    const acked = securityHashComponent(readSecurityConfig({ ...LAKERA_ON, RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true' }), { multiTenant: false, ...VERSIONS });
    const unacked = securityHashComponent(readSecurityConfig(LAKERA_ON), { multiTenant: false, ...VERSIONS });
    expect(acked?.lakeraEffective).toBe(true);
    expect(unacked?.lakeraEffective).toBe(true);
    expect(acked?.lakeraMultiTenantAck).toBe(true);
    expect(hashFor({ ...LAKERA_ON, RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true' }, false)).not.toBe(hashFor(LAKERA_ON, false));
  });

  it('never carries the key, only its presence through the effective state', () => {
    const component = securityHashComponent(readSecurityConfig(LAKERA_ON), { multiTenant: false, ...VERSIONS });
    expect(JSON.stringify(component)).not.toContain('placeholder-key');
  });

  it('the rules and detector versions move the hash while the check is on and not while every switch is off', () => {
    const on = { RAG_INJECTION_CHECK: 'drop' };
    expect(hashFor(on, false, { ...VERSIONS, rulesVersion: 'rules-v2' })).not.toBe(hashFor(on, false));
    expect(hashFor(on, false, { ...VERSIONS, detectorsVersion: 'detectors-v2' })).not.toBe(hashFor(on, false));
    expect(hashFor({}, false, { ...VERSIONS, rulesVersion: 'rules-v2' })).toBe(PINNED_DEFAULT_HASH);
    expect(hashFor({}, false, { ...VERSIONS, detectorsVersion: 'detectors-v2' })).toBe(PINNED_DEFAULT_HASH);
  });

  it('reads the real rules and detector config versions when none are given', () => {
    const component = securityHashComponent(readSecurityConfig({ RAG_INJECTION_CHECK: 'flag' }), { multiTenant: false });
    expect(component?.rulesVersion).toMatch(/^[0-9a-f]{12}$/);
    expect(component?.detectorsVersion).toMatch(/\S/);
  });
});

describe('computeRetrievalConfigHash binding legs (03.1.1-09)', () => {
  beforeEach(() => {
    resetRagConfigForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetRagConfigForTests();
  });

  it('is unchanged without a planned leg and changes with the binding map or the control leg', () => {
    const base = computeRetrievalConfigHash(baseHashInput());
    expect(computeRetrievalConfigHash({ ...baseHashInput(), embeddingBindings: {} })).toBe(base);
    expect(computeRetrievalConfigHash({ ...baseHashInput(), embeddingBindings: null, domainControlLeg: null })).toBe(base);
    const law = computeRetrievalConfigHash({ ...baseHashInput(), embeddingBindings: { contract_legal: 'voyage-law-2-1024' } });
    const domain = computeRetrievalConfigHash({ ...baseHashInput(), embeddingBindings: { contract_legal: 'voyage-4-large-1024-domain' } });
    const control = computeRetrievalConfigHash({ ...baseHashInput(), domainControlLeg: 'contract_legal' });
    expect(new Set([base, law, domain, control]).size).toBe(4);
  });
});

describe('requestRetrievalConfigHash with every Phase 4.2 switch off (04.2-06, D-34)', () => {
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

  function requestInput(env: Record<string, string> = {}) {
    return {
      input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as RunRetrievalInput,
      config: baseConfig({ RAG_LEXICAL_SEARCH: 'true', ...env }),
      profile: 'chat' as const,
      embeddingProfileId: 'openai-3-small-1536',
      queryLanguage: 'en',
      security: readSecurityConfig({}),
    };
  }

  it('equals the hash pinned before the plan', async () => {
    expect(await requestRetrievalConfigHash(requestInput())).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('explicit off values for every new switch keep the pinned hash', async () => {
    const off = requestInput({
      RAG_LEXICAL_DICTIONARY: 'false',
      RAG_LEXICAL_STEM_IT: 'false',
      RAG_VERSION_SCOPE: 'false',
      RAG_TABLE_LOOKUP: 'false',
      RAG_DUP_CLUSTERS: 'false',
      RAG_RESULT_DIVERSITY: 'off',
      RAG_IDENTIFIER_INDEX: 'false',
      RAG_IDENTIFIER_FILTER: 'false',
    });
    expect(await requestRetrievalConfigHash(off)).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('the access-group settings are not inputs of the hash (04.3-01, D-09)', async () => {
    const withAccess = requestInput({ RAG_DOC_ACCESS_GROUPS: 'on', RAG_EMBED_ACCESS_GROUP: 'group-a' });
    expect(withAccess.config.accessGroups).toBe('on');
    expect(withAccess.config.embedAccessGroup).toBe('group-a');
    expect(await requestRetrievalConfigHash(withAccess)).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('the retrieval runtime settings are not inputs of the hash (08-23, D-08)', async () => {
    const sidecar = { RAG_SIDECAR_URL: 'https://sidecar.example.com', RAG_SIDECAR_SECRET: 's'.repeat(32), RAG_RETRIEVE_TOKEN_SECRET: 't'.repeat(32) };
    const python = requestInput({ RAG_RETRIEVAL_RUNTIME: 'python', ...sidecar });
    expect(python.config).toMatchObject({ retrievalRuntime: { effective: 'python' } });
    expect(await requestRetrievalConfigHash(python)).toBe(PINNED_REQUEST_OFF_HASH);
    const noSidecar = requestInput({ RAG_RETRIEVAL_RUNTIME: 'python' });
    expect(noSidecar.config).toMatchObject({ retrievalRuntime: { effective: 'ts' } });
    expect(await requestRetrievalConfigHash(noSidecar)).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('the revision-4 switches are not inputs of the hash (07-45)', async () => {
    const revision4 = requestInput({ RAG_ROLLOUTS: 'true', RAG_LANG_CONFIDENCE: 'calibrated' });
    expect(revision4.config.rollouts.enabled).toBe(true);
    expect(revision4.config.lang.confidence).toBe('calibrated');
    expect(await requestRetrievalConfigHash(revision4)).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('invalid combinations that resolve to off keep the pinned hash', async () => {
    const filterOnly = requestInput({ RAG_IDENTIFIER_FILTER: 'true' });
    const scopeWithoutLexical = { ...requestInput(), config: baseConfig({ RAG_LEXICAL_SEARCH: 'false', RAG_VERSION_SCOPE: 'true' }) };
    const lexicalOff = { ...requestInput(), config: baseConfig({ RAG_LEXICAL_SEARCH: 'false' }) };
    expect(await requestRetrievalConfigHash(filterOnly)).toBe(PINNED_REQUEST_OFF_HASH);
    expect(await requestRetrievalConfigHash(scopeWithoutLexical)).toBe(await requestRetrievalConfigHash(lexicalOff));
  });

  it('each on-switch gives its own hash', async () => {
    const envs: Record<string, string>[] = [
      { RAG_LEXICAL_DICTIONARY: 'true' },
      { RAG_LEXICAL_STEM_IT: 'true' },
      { RAG_LEXICAL_DICTIONARY: 'true', RAG_LEXICAL_STEM_IT: 'true' },
      { RAG_VERSION_SCOPE: 'true' },
      { RAG_TABLE_LOOKUP: 'true' },
      { RAG_DUP_CLUSTERS: 'true' },
      { RAG_DUP_CLUSTERS: 'true', RAG_RESULT_DIVERSITY: 'collapse' },
      { RAG_DUP_CLUSTERS: 'true', RAG_RESULT_DIVERSITY: 'mmr' },
      { RAG_IDENTIFIER_INDEX: 'true' },
      { RAG_IDENTIFIER_INDEX: 'true', RAG_IDENTIFIER_FILTER: 'true' },
    ];
    const hashes = [PINNED_REQUEST_OFF_HASH];
    for (const env of envs) hashes.push(await requestRetrievalConfigHash(requestInput(env)));
    expect(new Set(hashes).size).toBe(envs.length + 1);
  });

  it('reference block (09-13, D-40, G9-C-3): disabled and none keep the pinned hash', async () => {
    const keysOn = requestInput({ RAG_REFERENCE_KEYS: 'true' });
    expect(keysOn.config.v2.referenceKeys).toBe(true);
    expect(await requestRetrievalConfigHash(keysOn)).toBe(PINNED_REQUEST_OFF_HASH);
    expect(await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: false } })).toBe(PINNED_REQUEST_OFF_HASH);
    expect(await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: true, state: REFERENCE_STATE_NONE } })).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('reference block (09-13, Pitfall 12): each digest and the skipped state give their own hash', async () => {
    const keysOn = requestInput({ RAG_REFERENCE_KEYS: 'true' });
    const digestA = `reference:sha256:${'a'.repeat(64)}`;
    const digestB = `reference:sha256:${'b'.repeat(64)}`;
    const a = await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: true, state: digestA } });
    const b = await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: true, state: digestB } });
    const skipped = await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: true, state: REFERENCE_STATE_SKIPPED } });
    expect(new Set([PINNED_REQUEST_OFF_HASH, a, b, skipped]).size).toBe(4);
    expect(await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: true, state: digestA } })).toBe(a);
  });

  it('reference block (09-13): a change of the numbers-file version changes a digest hash', async () => {
    const keysOn = requestInput({ RAG_REFERENCE_KEYS: 'true' });
    const state = `reference:sha256:${'c'.repeat(64)}`;
    const before = await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: true, state } });
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'config/rag/reference-keys.json'), 'utf8')) as Record<string, unknown>;
    try {
      setReferenceKeysParamsForTests({ ...raw, lookup_rows_per_reference: 11 });
      const after = await requestRetrievalConfigHash({ ...keysOn, reference: { enabled: true, state } });
      expect(after).not.toBe(before);
      expect(await requestRetrievalConfigHash(keysOn)).toBe(PINNED_REQUEST_OFF_HASH);
    } finally {
      setReferenceKeysParamsForTests(null);
    }
  });
});

describe('computeRetrievalConfigHash tuning block (04.2-06, D-34, D-42)', () => {
  beforeEach(() => {
    resetRagConfigForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetRagConfigForTests();
  });

  function tuningFor(env: Record<string, string>, overrides?: Parameters<typeof effectiveTuningParams>[2]) {
    const config = baseConfig({ RAG_LEXICAL_SEARCH: 'true', ...env });
    return tuningHashComponent(config, effectiveTuningParams('eval', config, overrides));
  }

  it('is null with every switch off and with the lexical switches alone', () => {
    expect(tuningFor({})).toBeNull();
    expect(tuningFor({ RAG_LEXICAL_DICTIONARY: 'true', RAG_LEXICAL_STEM_IT: 'true' })).toBeNull();
    expect(tuningFor({ RAG_IDENTIFIER_FILTER: 'true' })).toBeNull();
  });

  it('a null or empty tuning input leaves the pinned hash unchanged', () => {
    expect(computeRetrievalConfigHash({ ...literalHashInput(), tuning: null })).toBe(PINNED_DEFAULT_HASH);
    expect(computeRetrievalConfigHash({ ...literalHashInput(), tuning: {} })).toBe(PINNED_DEFAULT_HASH);
  });

  it('holds only the entries of the switches that are on, with their effective parameters', () => {
    expect(tuningFor({ RAG_TABLE_LOOKUP: 'true' })).toEqual({ table_lookup: { min_cells: 2, limit: 10, weight: 1 } });
    expect(tuningFor({ RAG_DUP_CLUSTERS: 'true', RAG_RESULT_DIVERSITY: 'collapse' })).toEqual({
      dup_clusters: true,
      diversity: { mode: 'collapse' },
    });
    expect(tuningFor({ RAG_RESULT_DIVERSITY: 'mmr' })).toEqual({ diversity: { mode: 'mmr', mmr_lambda: 0.7, mmr_window_factor: 3 } });
    expect(tuningFor({ RAG_VERSION_SCOPE: 'true' })).toEqual({ version_scope: true });
    expect(tuningFor({ RAG_IDENTIFIER_INDEX: 'true' })).toEqual({ identifier_index: true });
    expect(tuningFor({ RAG_IDENTIFIER_INDEX: 'true', RAG_IDENTIFIER_FILTER: 'true' })).toEqual({ identifier_index: true, identifier_filter: true });
  });

  it('min_cells moves the hash only while the table lookup is on', () => {
    const hash = (env: Record<string, string>, minCells: number) =>
      computeRetrievalConfigHash({ ...literalHashInput(), tuning: tuningFor(env, { table_lookup: { min_cells: minCells } }) });
    expect(hash({ RAG_TABLE_LOOKUP: 'true' }, 2)).not.toBe(hash({ RAG_TABLE_LOOKUP: 'true' }, 3));
    expect(hash({}, 2)).toBe(hash({}, 3));
    expect(hash({}, 3)).toBe(PINNED_DEFAULT_HASH);
  });

  it('two mmr lambdas give two hashes', () => {
    const hash = (lambda: number) =>
      computeRetrievalConfigHash({ ...literalHashInput(), tuning: tuningFor({ RAG_RESULT_DIVERSITY: 'mmr' }, { diversity: { mmr_lambda: lambda } }) });
    expect(hash(0.5)).not.toBe(hash(0.7));
  });
});

describe('lexical dictionary version and identifier patterns in the hash (04.2-22, D-34)', () => {
  const STAMP = { dictVersion: 's2.w5', patterns: 'pabcdef012345' };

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

  function requestInput(env: Record<string, string> = {}, lexicalStamp?: typeof STAMP | { dictVersion: string | null; patterns: string | null }) {
    return {
      input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as RunRetrievalInput,
      config: baseConfig({ RAG_LEXICAL_SEARCH: 'true', ...env }),
      profile: 'chat' as const,
      embeddingProfileId: 'openai-3-small-1536',
      queryLanguage: 'en',
      security: readSecurityConfig({}),
      ...(lexicalStamp ? { lexicalStamp } : {}),
    };
  }

  it('with the switches off a stamp keeps the pinned off-hash', async () => {
    expect(await requestRetrievalConfigHash(requestInput({}, STAMP))).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('dictionary on adds the version string; a new version gives a new hash', async () => {
    const config = baseConfig({ RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_DICTIONARY: 'true' });
    expect(tuningHashComponent(config, effectiveTuningParams('chat', config, null), STAMP)).toEqual({ lexical_dictionary_version: 's2.w5' });
    const first = await requestRetrievalConfigHash(requestInput({ RAG_LEXICAL_DICTIONARY: 'true' }, STAMP));
    const second = await requestRetrievalConfigHash(requestInput({ RAG_LEXICAL_DICTIONARY: 'true' }, { ...STAMP, dictVersion: 's2.w6' }));
    const without = await requestRetrievalConfigHash(requestInput({ RAG_LEXICAL_DICTIONARY: 'true' }));
    expect(new Set([first, second, without]).size).toBe(3);
  });

  it('dictionary on without a loaded version records it as unavailable', () => {
    const config = baseConfig({ RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_DICTIONARY: 'true' });
    expect(tuningHashComponent(config, effectiveTuningParams('chat', config, null), { dictVersion: null, patterns: null })).toEqual({
      lexical_dictionary_version: 'lexical_dictionary:unavailable',
    });
  });

  it('identifier index on adds the patterns fingerprint next to identifier_index', async () => {
    const config = baseConfig({ RAG_LEXICAL_SEARCH: 'true', RAG_IDENTIFIER_INDEX: 'true' });
    expect(tuningHashComponent(config, effectiveTuningParams('chat', config, null), STAMP)).toEqual({
      identifier_index: true,
      identifier_patterns: 'pabcdef012345',
    });
    const a = await requestRetrievalConfigHash(requestInput({ RAG_IDENTIFIER_INDEX: 'true' }, STAMP));
    const b = await requestRetrievalConfigHash(requestInput({ RAG_IDENTIFIER_INDEX: 'true' }, { ...STAMP, patterns: 'p000000000000' }));
    expect(a).not.toBe(b);
  });

  it('with a switch off a changed dictionary or pattern set does not change the hash', async () => {
    const stemOnly = (stamp: typeof STAMP) => requestRetrievalConfigHash(requestInput({ RAG_LEXICAL_STEM_IT: 'true' }, stamp));
    expect(await stemOnly(STAMP)).toBe(await stemOnly({ dictVersion: 's9.w9', patterns: 'p999999999999' }));
    expect(await stemOnly(STAMP)).toBe(await requestRetrievalConfigHash(requestInput({ RAG_LEXICAL_STEM_IT: 'true' })));
  });
});

describe('requestRetrievalConfigHash lexical scoring block (04.4-01, D-08)', () => {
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

  function requestFor(env: Record<string, string>) {
    return {
      input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as RunRetrievalInput,
      config: loadRagConfig(env),
      profile: 'chat' as const,
      embeddingProfileId: 'openai-3-small-1536',
      queryLanguage: 'en',
      security: readSecurityConfig({}),
    };
  }

  const runConfigs = (() => {
    const dir = path.join(process.cwd(), 'eval', 'config', 'runs');
    return fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => {
        const parsed = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) as { env?: Record<string, string> };
        return [name, parsed.env ?? {}] as const;
      });
  })();

  it('keeps the pinned off-hash', async () => {
    const env = { RAG_PIPELINE: 'v2', RAG_CONTEXT_TOKEN_BUDGET: '7500', RAG_CONTEXT_COMPRESSION: 'true', RAG_RERANK_TIER_CHAT: 'quality', RAG_RERANK_TIER_VOICE: 'fast', RAG_LEXICAL_SEARCH: 'true' };
    expect(await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'ts_rank_cd', RAG_LEXICAL_BM25_K1: '2.5', RAG_LEXICAL_BM25_B: '0.1' }))).toBe(
      PINNED_REQUEST_OFF_HASH,
    );
  });

  it.each(runConfigs)('run config %s: ts_rank_cd with any k1 and b keeps its hash', async (_name, env) => {
    // A run config may itself select bm25 (v2-lexical-bm25-on.json, 04.4-13); the claim is about ts_rank_cd, so both sides use it.
    const before = await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'ts_rank_cd' }));
    resetRagConfigForTests();
    const after = await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'ts_rank_cd', RAG_LEXICAL_BM25_K1: '2', RAG_LEXICAL_BM25_B: '0.3' }));
    expect(after).toBe(before);
  });

  it('bm25 that resolves to ts_rank_cd keeps the hash', async () => {
    const env = { RAG_PIPELINE: 'v2' };
    expect(await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25' }))).toBe(await requestRetrievalConfigHash(requestFor(env)));
  });

  it('effective bm25 changes the hash, and again for each change of k1 or b', async () => {
    const env = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' };
    const hashes = [
      await requestRetrievalConfigHash(requestFor(env)),
      await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25' })),
      await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_BM25_K1: '1.5' })),
      await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_BM25_B: '0.5' })),
    ];
    expect(new Set(hashes).size).toBe(4);
  });

  it('the hash input block is present only when bm25 is effective', () => {
    expect(typeof lexicalScoringHashBlock).toBe('function');
    expect(lexicalScoringHashBlock(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' }))).toBeNull();
    expect(lexicalScoringHashBlock(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_BM25_K1: '2' }))).toEqual({
      mode: 'bm25',
      k1: 2,
      b: 0.75,
    });
  });

  describe('RAG_LEXICAL_DF_MODE (04.4-16, D-44)', () => {
    const env = { RAG_PIPELINE: 'v2', RAG_CONTEXT_TOKEN_BUDGET: '7500', RAG_CONTEXT_COMPRESSION: 'true', RAG_RERANK_TIER_CHAT: 'quality', RAG_RERANK_TIER_VOICE: 'fast', RAG_LEXICAL_SEARCH: 'true' };

    it('ts_rank_cd keeps the pinned off-hash with any DF mode', async () => {
      for (const mode of ['raw', 'cluster']) {
        resetRagConfigForTests();
        expect(await requestRetrievalConfigHash(requestFor({ ...env, RAG_DUP_CLUSTERS: 'false', RAG_LEXICAL_DF_MODE: mode }))).toBe(PINNED_REQUEST_OFF_HASH);
      }
    });

    it('bm25 with raw, or with cluster that resolves to raw, keeps the bm25 hash pinned before the switch existed', async () => {
      expect(await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25' }))).toBe(PINNED_REQUEST_BM25_RAW_HASH);
      resetRagConfigForTests();
      expect(await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_DF_MODE: 'raw' }))).toBe(PINNED_REQUEST_BM25_RAW_HASH);
      resetRagConfigForTests();
      expect(await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_DF_MODE: 'cluster' }))).toBe(PINNED_REQUEST_BM25_RAW_HASH);
    });

    it('effective cluster changes the hash and adds df_mode to the block', async () => {
      const raw = await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_DUP_CLUSTERS: 'true' }));
      resetRagConfigForTests();
      const cluster = await requestRetrievalConfigHash(requestFor({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_DUP_CLUSTERS: 'true', RAG_LEXICAL_DF_MODE: 'cluster' }));
      expect(cluster).not.toBe(raw);
      expect(lexicalScoringHashBlock(loadRagConfig({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_DUP_CLUSTERS: 'true' }))).toEqual({ mode: 'bm25', k1: 1.2, b: 0.75 });
      expect(lexicalScoringHashBlock(loadRagConfig({ ...env, RAG_LEXICAL_SCORING: 'bm25', RAG_DUP_CLUSTERS: 'true', RAG_LEXICAL_DF_MODE: 'cluster' }))).toEqual({
        mode: 'bm25',
        k1: 1.2,
        b: 0.75,
        df_mode: 'cluster',
      });
    });
  });

  describe('RAG_RERANK_LOCAL_STATS (04.4-20, D-54)', () => {
    const env = { RAG_PIPELINE: 'v2', RAG_CONTEXT_TOKEN_BUDGET: '7500', RAG_CONTEXT_COMPRESSION: 'true', RAG_RERANK_TIER_CHAT: 'quality', RAG_RERANK_TIER_VOICE: 'fast', RAG_LEXICAL_SEARCH: 'true' };

    it('pool, unset or an invalid value keeps the pinned hashes', async () => {
      for (const mode of [undefined, '', 'pool', 'corpus']) {
        resetRagConfigForTests();
        const withMode = mode === undefined ? env : { ...env, RAG_RERANK_LOCAL_STATS: mode };
        expect(await requestRetrievalConfigHash(requestFor(withMode))).toBe(PINNED_REQUEST_OFF_HASH);
        resetRagConfigForTests();
        expect(await requestRetrievalConfigHash(requestFor({ ...withMode, RAG_LEXICAL_SCORING: 'bm25' }))).toBe(PINNED_REQUEST_BM25_RAW_HASH);
      }
      expect(rerankLocalStatsHashBlock(loadRagConfig({ ...env, RAG_RERANK_LOCAL_STATS: 'pool' }))).toEqual({});
    });

    it('tenant under legacy resolves to pool and adds nothing to the hash', () => {
      expect(rerankLocalStatsHashBlock(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_RERANK_LOCAL_STATS: 'tenant' }))).toEqual({});
    });

    it('effective tenant changes the hash and adds rerank_local_stats', async () => {
      resetRagConfigForTests();
      const tenant = await requestRetrievalConfigHash(requestFor({ ...env, RAG_RERANK_LOCAL_STATS: 'tenant' }));
      expect(tenant).not.toBe(PINNED_REQUEST_OFF_HASH);
      expect(rerankLocalStatsHashBlock(loadRagConfig({ ...env, RAG_RERANK_LOCAL_STATS: 'tenant' }))).toEqual({ rerank_local_stats: 'tenant' });
    });
  });

  describe('RAG_RERANK_LOCAL_IDF (04.4-24, D-60)', () => {
    const env = { RAG_PIPELINE: 'v2', RAG_CONTEXT_TOKEN_BUDGET: '7500', RAG_CONTEXT_COMPRESSION: 'true', RAG_RERANK_TIER_CHAT: 'quality', RAG_RERANK_TIER_VOICE: 'fast', RAG_LEXICAL_SEARCH: 'true' };

    it('classic, unset or an invalid value keeps the pinned hashes and adds no key', async () => {
      for (const mode of [undefined, '', 'classic', 'probabilistic']) {
        resetRagConfigForTests();
        const withMode = mode === undefined ? env : { ...env, RAG_RERANK_LOCAL_IDF: mode };
        expect(await requestRetrievalConfigHash(requestFor(withMode))).toBe(PINNED_REQUEST_OFF_HASH);
        resetRagConfigForTests();
        expect(await requestRetrievalConfigHash(requestFor({ ...withMode, RAG_LEXICAL_SCORING: 'bm25' }))).toBe(PINNED_REQUEST_BM25_RAW_HASH);
        expect(rerankLocalIdfHashBlock(loadRagConfig(withMode))).toEqual({});
      }
    });

    it('lucene under legacy resolves to classic and adds nothing to the hash', () => {
      expect(rerankLocalIdfHashBlock(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_RERANK_LOCAL_IDF: 'lucene' }))).toEqual({});
    });

    it('effective lucene changes the hash and adds rerank_local_idf', async () => {
      resetRagConfigForTests();
      const lucene = await requestRetrievalConfigHash(requestFor({ ...env, RAG_RERANK_LOCAL_IDF: 'lucene' }));
      expect(lucene).not.toBe(PINNED_REQUEST_OFF_HASH);
      expect(rerankLocalIdfHashBlock(loadRagConfig({ ...env, RAG_RERANK_LOCAL_IDF: 'lucene' }))).toEqual({ rerank_local_idf: 'lucene' });
      resetRagConfigForTests();
      const tenant = await requestRetrievalConfigHash(requestFor({ ...env, RAG_RERANK_LOCAL_STATS: 'tenant' }));
      resetRagConfigForTests();
      const both = await requestRetrievalConfigHash(requestFor({ ...env, RAG_RERANK_LOCAL_STATS: 'tenant', RAG_RERANK_LOCAL_IDF: 'lucene' }));
      expect(new Set([PINNED_REQUEST_OFF_HASH, lucene, tenant, both]).size).toBe(4);
    });
  });

  describe('RAG_LEXICAL_DF_CUTOFF (08.1-34, D-60)', () => {
    const env = { RAG_PIPELINE: 'v2', RAG_CONTEXT_TOKEN_BUDGET: '7500', RAG_CONTEXT_COMPRESSION: 'true', RAG_RERANK_TIER_CHAT: 'quality', RAG_RERANK_TIER_VOICE: 'fast', RAG_LEXICAL_SEARCH: 'true' };

    it('unset, empty, off or an invalid value keeps the pinned hashes and adds no key', async () => {
      for (const mode of [undefined, '', 'off', 'maybe']) {
        resetRagConfigForTests();
        const withMode = mode === undefined ? env : { ...env, RAG_LEXICAL_DF_CUTOFF: mode, RAG_LEXICAL_DF_CUTOFF_SHARE: '0.5' };
        expect(await requestRetrievalConfigHash(requestFor(withMode))).toBe(PINNED_REQUEST_OFF_HASH);
        resetRagConfigForTests();
        expect(await requestRetrievalConfigHash(requestFor({ ...withMode, RAG_LEXICAL_SCORING: 'bm25' }))).toBe(PINNED_REQUEST_BM25_RAW_HASH);
        expect(lexicalDfCutoffHashBlock(loadRagConfig(withMode))).toEqual({});
      }
    });

    it('on under legacy or without lexical search adds nothing to the hash', () => {
      expect(lexicalDfCutoffHashBlock(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_LEXICAL_DF_CUTOFF: 'on' }))).toEqual({});
      expect(lexicalDfCutoffHashBlock(loadRagConfig({ ...env, RAG_LEXICAL_SEARCH: 'false', RAG_LEXICAL_DF_CUTOFF: 'on' }))).toEqual({});
    });

    it('effective on adds one block, and each of its three values moves the hash', async () => {
      const on = { ...env, RAG_LEXICAL_DF_CUTOFF: 'on' };
      expect(lexicalDfCutoffHashBlock(loadRagConfig(on))).toEqual({ lexical_df_cutoff: { share: 0.2, keep: 2, min_chunks: 1000 } });
      const hashes = [PINNED_REQUEST_OFF_HASH];
      const extras: Record<string, string>[] = [{}, { RAG_LEXICAL_DF_CUTOFF_SHARE: '0.3' }, { RAG_LEXICAL_DF_CUTOFF_KEEP: '3' }, { RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: '10' }];
      for (const extra of extras) {
        resetRagConfigForTests();
        hashes.push(await requestRetrievalConfigHash(requestFor({ ...on, ...extra })));
      }
      expect(new Set(hashes).size).toBe(5);
    });
  });
});

describe('Phase 5.2 answer-rule inputs of the retrieval config hash (05.2-31, D-58, RESEARCH Pitfall 24)', () => {
  const ANSWER_ENV = [
    'RAG_REGISTRY_TEXTS',
    'RAG_PARTIAL_ANSWER_RULE',
    'RAG_CONTEXT_RELEVANCE_RULE',
    'RAG_CITATION_PER_SENTENCE',
    'RAG_CITATIONS',
    'RAG_VERSION_LABELS',
    'RAG_MAX_OUTPUT_TOKENS',
    'RAG_OUTPUT_GUARD',
    'RAG_CLAIM_CHECK',
    'RAG_SECURITY_EVENTS',
  ] as const;
  const processEnv = process.env as Record<string, string | undefined>;
  let savedAnswerEnv: Record<string, string | undefined>;

  beforeEach(() => {
    savedAnswerEnv = Object.fromEntries(ANSWER_ENV.map((name) => [name, processEnv[name]]));
    for (const name of ANSWER_ENV) delete processEnv[name];
    resetRagConfigForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setRetrievalBackendForTests({ id: 'pgvector' } as unknown as RetrievalBackend);
    setActiveChunkingProfilesForTests({ general: 'legacy' });
  });

  afterEach(() => {
    for (const name of ANSWER_ENV) {
      if (savedAnswerEnv[name] === undefined) delete processEnv[name];
      else processEnv[name] = savedAnswerEnv[name];
    }
    vi.restoreAllMocks();
    resetRetrievalBackendForTests();
    resetActiveChunkingProfilesForTests();
    resetRagConfigForTests();
  });

  function requestInput() {
    return {
      input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as RunRetrievalInput,
      config: baseConfig({ RAG_LEXICAL_SEARCH: 'true' }),
      profile: 'chat' as const,
      embeddingProfileId: 'openai-3-small-1536',
      queryLanguage: 'en',
      security: readSecurityConfig({}),
    };
  }

  async function hashWith(env: Record<string, string>): Promise<string> {
    for (const name of ANSWER_ENV) delete processEnv[name];
    Object.assign(processEnv, env);
    return requestRetrievalConfigHash(requestInput());
  }

  it('every switch off, unset or explicit, keeps the pinned off-hash', async () => {
    expect(await hashWith({})).toBe(PINNED_REQUEST_OFF_HASH);
    expect(
      await hashWith({
        RAG_REGISTRY_TEXTS: 'false',
        RAG_PARTIAL_ANSWER_RULE: 'false',
        RAG_CONTEXT_RELEVANCE_RULE: 'false',
        RAG_CITATION_PER_SENTENCE: 'false',
        RAG_VERSION_LABELS: 'false',
        RAG_MAX_OUTPUT_TOKENS: 'off',
        RAG_OUTPUT_GUARD: 'off',
      }),
    ).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('switches that change neither prompt nor output keep the off-hash', async () => {
    expect(await hashWith({ RAG_SECURITY_EVENTS: 'true' })).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('each prompt- or output-affecting switch gives its own hash', async () => {
    const envs: Array<Record<string, string>> = [
      { RAG_REGISTRY_TEXTS: 'true' },
      { RAG_PARTIAL_ANSWER_RULE: 'true' },
      { RAG_CONTEXT_RELEVANCE_RULE: 'true' },
      { RAG_CITATIONS: 'true', RAG_CITATION_PER_SENTENCE: 'true' },
      { RAG_VERSION_LABELS: 'true' },
      { RAG_MAX_OUTPUT_TOKENS: '512' },
      { RAG_MAX_OUTPUT_TOKENS: '768' },
      { RAG_MAX_OUTPUT_TOKENS: 'auto' },
      { RAG_OUTPUT_GUARD: 'flag' },
      { RAG_OUTPUT_GUARD: 'enforce' },
    ];
    const hashes = [PINNED_REQUEST_OFF_HASH];
    for (const env of envs) hashes.push(await hashWith(env));
    expect(new Set(hashes).size).toBe(envs.length + 1);
  });

  it('the guard rule-set and TLD versions move the hash only while the guard is on; the pack version while any part is on', async () => {
    const hashModule = await import('@/lib/rag/v2/config-hash');
    const { readAnswerConfig } = await import('@/lib/rag/generation/answer-config');
    expect(typeof hashModule.answerRulesHashComponent).toBe('function');
    const VERSIONS = { packVersion: 'en:1', guardRulesVersion: 'guard-v1', tldVersion: 'tld-v1', capsVersion: 'caps-v1' };
    const component = (env: Record<string, string>, versions: Partial<typeof VERSIONS> = {}) =>
      hashModule.answerRulesHashComponent(readAnswerConfig(env), { ...VERSIONS, ...versions });
    const hashOf = (answerRules: ReturnType<typeof component>) => computeRetrievalConfigHash({ ...literalHashInput(), answerRules });

    expect(component({})).toBeNull();
    expect(hashOf(component({}))).toBe(PINNED_DEFAULT_HASH);
    const guard = { RAG_OUTPUT_GUARD: 'enforce' };
    expect(hashOf(component(guard, { guardRulesVersion: 'guard-v2' }))).not.toBe(hashOf(component(guard)));
    expect(hashOf(component(guard, { tldVersion: 'tld-v2' }))).not.toBe(hashOf(component(guard)));
    const rule = { RAG_CONTEXT_RELEVANCE_RULE: 'true' };
    expect(hashOf(component(rule, { guardRulesVersion: 'guard-v2' }))).toBe(hashOf(component(rule)));
    expect(hashOf(component(rule, { packVersion: 'en:2' }))).not.toBe(hashOf(component(rule)));
    expect(hashOf(component({}, { packVersion: 'en:2', guardRulesVersion: 'guard-v2' }))).toBe(PINNED_DEFAULT_HASH);
    const auto = { RAG_MAX_OUTPUT_TOKENS: 'auto' };
    expect(hashOf(component(auto, { capsVersion: 'caps-v2' }))).not.toBe(hashOf(component(auto)));
    expect(hashOf(component({ RAG_MAX_OUTPUT_TOKENS: '512' }, { capsVersion: 'caps-v2' }))).toBe(
      hashOf(component({ RAG_MAX_OUTPUT_TOKENS: '512' })),
    );
  });

  it('reads the real rule-set, TLD and registry versions when none are given', async () => {
    const hashModule = await import('@/lib/rag/v2/config-hash');
    const { readAnswerConfig } = await import('@/lib/rag/generation/answer-config');
    const { outputGuardRulesVersion } = await import('@/lib/rag/security/credential-rules');
    const { registryPackVersion } = await import('@/lib/rag/lang/texts');
    const { TLD_SNAPSHOT_VERSION } = await import('@/lib/rag/security/link-targets');
    expect(typeof hashModule.answerRulesHashComponent).toBe('function');
    const component = hashModule.answerRulesHashComponent(readAnswerConfig({ RAG_OUTPUT_GUARD: 'flag' }));
    expect(component).toMatchObject({
      outputGuard: 'flag',
      outputGuardRulesVersion: outputGuardRulesVersion(),
      tldVersion: TLD_SNAPSHOT_VERSION,
      packVersion: registryPackVersion(),
    });
  });
});

describe('Phase 5.2.1 calculation and prompt-budget inputs of the retrieval config hash (05.2.1-13, D-88, D-58)', () => {
  const CALC_ENV = ['RAG_CALC_TOOL', 'RAG_CALC_CHECK', 'RAG_PROMPT_BUDGET', 'RAG_CONTEXT_OVERFLOW'] as const;
  const processEnv = process.env as Record<string, string | undefined>;
  let saved: Record<string, string | undefined>;

  beforeEach(() => {
    saved = Object.fromEntries(CALC_ENV.map((name) => [name, processEnv[name]]));
    for (const name of CALC_ENV) delete processEnv[name];
    resetRagConfigForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setRetrievalBackendForTests({ id: 'pgvector' } as unknown as RetrievalBackend);
    setActiveChunkingProfilesForTests({ general: 'legacy' });
  });

  afterEach(() => {
    for (const name of CALC_ENV) {
      if (saved[name] === undefined) delete processEnv[name];
      else processEnv[name] = saved[name];
    }
    vi.restoreAllMocks();
    resetRetrievalBackendForTests();
    resetActiveChunkingProfilesForTests();
    resetRagConfigForTests();
  });

  async function hashWith(env: Record<string, string>): Promise<string> {
    for (const name of CALC_ENV) delete processEnv[name];
    Object.assign(processEnv, env);
    return requestRetrievalConfigHash({
      input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as RunRetrievalInput,
      config: baseConfig({ RAG_LEXICAL_SEARCH: 'true' }),
      profile: 'chat' as const,
      embeddingProfileId: 'openai-3-small-1536',
      queryLanguage: 'en',
      security: readSecurityConfig({}),
    });
  }

  it('the four switches at their defaults, unset or explicit, keep the pinned off-hash', async () => {
    expect(await hashWith({})).toBe(PINNED_REQUEST_OFF_HASH);
    expect(
      await hashWith({ RAG_CALC_TOOL: 'false', RAG_CALC_CHECK: 'false', RAG_PROMPT_BUDGET: 'false', RAG_CONTEXT_OVERFLOW: 'truncate' }),
    ).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('refine without the budget resolves to truncate and keeps the off-hash', async () => {
    expect(await hashWith({ RAG_CONTEXT_OVERFLOW: 'refine' })).toBe(PINNED_REQUEST_OFF_HASH);
  });

  it('each non-default switch gives its own hash', async () => {
    const envs: Array<Record<string, string>> = [
      { RAG_CALC_TOOL: 'true' },
      { RAG_CALC_CHECK: 'true' },
      { RAG_PROMPT_BUDGET: 'true' },
      { RAG_PROMPT_BUDGET: 'true', RAG_CONTEXT_OVERFLOW: 'refine' },
    ];
    const hashes = [PINNED_REQUEST_OFF_HASH];
    for (const env of envs) hashes.push(await hashWith(env));
    expect(new Set(hashes).size).toBe(envs.length + 1);
  });

  it('the data-file versions move the hash only while a 5.2.1 switch is on', async () => {
    const hashModule = await import('@/lib/rag/v2/config-hash');
    const { readAnswerConfig } = await import('@/lib/rag/generation/answer-config');
    expect(typeof hashModule.calcBudgetHashComponent).toBe('function');
    const VERSIONS = { calcLimitsVersion: 'limits-v1', promptBudgetConfigVersion: 'budget-v1', tokenizerCalibrationVersion: 'cal-v1' };
    const component = (env: Record<string, string>, versions: Partial<typeof VERSIONS> = {}) =>
      hashModule.calcBudgetHashComponent(readAnswerConfig(env), { ...VERSIONS, ...versions });
    const hashOf = (calcBudget: ReturnType<typeof component>) => computeRetrievalConfigHash({ ...literalHashInput(), calcBudget });

    expect(component({})).toBeNull();
    expect(hashOf(component({}))).toBe(PINNED_DEFAULT_HASH);
    expect(hashOf(component({}, { calcLimitsVersion: 'limits-v2', promptBudgetConfigVersion: 'budget-v2' }))).toBe(PINNED_DEFAULT_HASH);
    const onEnvs: Array<Record<string, string>> = [{ RAG_CALC_TOOL: 'true' }, { RAG_PROMPT_BUDGET: 'true' }];
    for (const on of onEnvs) {
      const base = hashOf(component(on));
      expect(hashOf(component(on, { calcLimitsVersion: 'limits-v2' }))).not.toBe(base);
      expect(hashOf(component(on, { promptBudgetConfigVersion: 'budget-v2' }))).not.toBe(base);
      expect(hashOf(component(on, { tokenizerCalibrationVersion: 'cal-v2' }))).not.toBe(base);
    }
  });

  it('reads the real file versions when none are given', async () => {
    const hashModule = await import('@/lib/rag/v2/config-hash');
    const { readAnswerConfig } = await import('@/lib/rag/generation/answer-config');
    const { calcLimitsVersion } = await import('@/lib/rag/calc/limits');
    const { promptBudgetConfigVersion, tokenizerCalibrationVersion } = await import('@/lib/rag/context/prompt-budget-config');
    expect(typeof hashModule.calcBudgetHashComponent).toBe('function');
    expect(hashModule.calcBudgetHashComponent(readAnswerConfig({ RAG_CALC_CHECK: 'true' }))).toEqual({
      calcTool: false,
      calcCheck: true,
      promptBudget: false,
      contextOverflow: 'truncate',
      calcLimitsVersion: calcLimitsVersion(),
      promptBudgetConfigVersion: promptBudgetConfigVersion(),
      tokenizerCalibrationVersion: tokenizerCalibrationVersion(),
    });
  });
});
