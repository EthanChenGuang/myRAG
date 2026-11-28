import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { loadRagConfig, resetRagConfigForTests, translatedFloorHashSwitch, type RagConfig, type RagEnvInput } from '@/lib/rag/config';
import { computeRetrievalConfigHash, type RetrievalConfigHashInput } from '@/lib/rag/v2/config-hash';

let warn: MockInstance<(...args: unknown[]) => void>;

beforeEach(() => {
  resetRagConfigForTests();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
  resetRagConfigForTests();
});

const LAYER_ON: RagEnvInput = { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_TRANSLATE: 'true' };
const NAME = 'RAG_REFUSAL_FLOOR_TRANSLATED';

function load(env: RagEnvInput): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

function floorWarnings(): unknown[][] {
  return warn.mock.calls.filter((call) => String(call[0]).startsWith('[RAG Config]') && String(call[0]).includes(NAME));
}

function allWarnings(): string[] {
  return warn.mock.calls.map((call) => JSON.stringify(call));
}

/** The hash input as it was before this switch existed: no floor entry in the switches. */
function preSwitchHashInput(): RetrievalConfigHashInput {
  return {
    backendId: 'pgvector',
    embeddingProfileId: 'openai-3-small-1536',
    lexicalVersion: 1,
    rerankTextVersion: 1,
    params: { candidate_pool_size: 75, final_top_k: 8, rrf_k: 60, schema_version: 1 } as RetrievalConfigHashInput['params'],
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

function literalHashInput(config: RagConfig): RetrievalConfigHashInput {
  const base = preSwitchHashInput();
  return { ...base, switches: { ...base.switches, ...translatedFloorHashSwitch(config) } };
}

const PRE_SWITCH_HASH = computeRetrievalConfigHash(preSwitchHashInput());

describe('RAG_REFUSAL_FLOOR_TRANSLATED (Phase 6 D-06 revision 1)', () => {
  test('unset: the field is false, nothing new is logged and the hash equals the hash of the same env without the key', () => {
    const unset = load(LAYER_ON);
    expect(unset.v2.refusalFloorTranslated).toBe(false);
    expect(floorWarnings()).toHaveLength(0);
    expect(translatedFloorHashSwitch(unset)).toEqual({});
    expect(computeRetrievalConfigHash(literalHashInput(unset))).toBe(PRE_SWITCH_HASH);
  });

  test('false: the field is false, no warning, and the hash is unchanged', () => {
    const base = load(LAYER_ON);
    const baseWarnings = allWarnings();
    warn.mockClear();
    const off = load({ ...LAYER_ON, [NAME]: 'false' });
    expect(off.v2.refusalFloorTranslated).toBe(false);
    expect(allWarnings()).toEqual(baseWarnings);
    expect(computeRetrievalConfigHash(literalHashInput(off))).toBe(PRE_SWITCH_HASH);
    expect(base.v2.refusalFloorTranslated).toBe(false);
  });

  test('true with RAG_PIPELINE=v2, the query layer and translate on: effective, no warning, the hash differs from the off hash', () => {
    const off = load(LAYER_ON);
    warn.mockClear();
    const on = load({ ...LAYER_ON, [NAME]: 'true' });
    expect(on.v2.refusalFloorTranslated).toBe(true);
    expect(floorWarnings()).toHaveLength(0);
    expect(computeRetrievalConfigHash(literalHashInput(on))).not.toBe(computeRetrievalConfigHash(literalHashInput(off)));
  });

  test.each([
    ['RAG_PIPELINE=legacy', { RAG_PIPELINE: 'legacy', RAG_QUERY_TRANSLATE: 'true' }],
    ['the query layer off', { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'false', RAG_QUERY_TRANSLATE: 'true' }],
    ['translate off in chat and not listed for voice', { ...LAYER_ON, RAG_QUERY_TRANSLATE: 'false', RAG_QUERY_VOICE_TRANSFORMS: 'condense_history,normalize_dates' }],
  ] as Array<[string, RagEnvInput]>)('true with %s resolves to false with exactly one [RAG Config] warning', (_label, env) => {
    const config = load({ ...env, [NAME]: 'true' });
    expect(config.v2.refusalFloorTranslated).toBe(false);
    expect(floorWarnings()).toHaveLength(1);
    expect(translatedFloorHashSwitch(config)).toEqual({});
  });

  test('true with translate off in chat and translate listed in RAG_QUERY_VOICE_TRANSFORMS is effective', () => {
    const config = load({ ...LAYER_ON, RAG_QUERY_TRANSLATE: 'false', RAG_QUERY_VOICE_TRANSFORMS: 'condense_history,translate', [NAME]: 'true' });
    expect(config.v2.refusalFloorTranslated).toBe(true);
    expect(floorWarnings()).toHaveLength(0);
  });

  test('an invalid value falls back to false with exactly one warning', () => {
    const config = load({ ...LAYER_ON, [NAME]: 'maybe' });
    expect(config.v2.refusalFloorTranslated).toBe(false);
    expect(floorWarnings()).toHaveLength(1);
  });

  test('the unmet-need warning names the variable and the need, never a query or tenant value', () => {
    load({ RAG_PIPELINE: 'legacy', [NAME]: 'true' });
    const [call] = floorWarnings();
    expect(String(call[0])).toContain(NAME);
    const text = JSON.stringify(call);
    expect(text).not.toMatch(/tenant|s:default/i);
    expect(Object.keys((call[1] ?? {}) as Record<string, unknown>)).toEqual(['need']);
  });

  test('the warning is logged once per process for repeated loads', () => {
    loadRagConfig({ RAG_PIPELINE: 'legacy', [NAME]: 'true' });
    loadRagConfig({ RAG_PIPELINE: 'legacy', [NAME]: 'true', RAG_RERANKER: 'none' });
    expect(floorWarnings()).toHaveLength(1);
  });
});
