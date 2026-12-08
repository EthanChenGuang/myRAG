import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import {
  historyFallbackFloorFor,
  historyFallbackFloorHashSwitch,
  loadRagConfig,
  resetRagConfigForTests,
  type RagConfig,
  type RagEnvInput,
} from '@/lib/rag/config';
import type { Profile } from '@/lib/rag/types';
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

const LAYER_ON: RagEnvInput = { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' };
const NAME = 'RAG_REFUSAL_FLOOR_HISTORY_FALLBACK';
const PROFILES: Profile[] = ['chat', 'embed', 'voice', 'media', 'eval'];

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

/** The hash input as it was before this switch existed: no history-fallback floor entry in the switches. */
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
  return { ...base, switches: { ...base.switches, ...historyFallbackFloorHashSwitch(config) } };
}

const PRE_SWITCH_HASH = computeRetrievalConfigHash(preSwitchHashInput());

describe('RAG_REFUSAL_FLOOR_HISTORY_FALLBACK (Phase 6 D-06 revision 2)', () => {
  test('unset: the field is false, nothing new is logged and the hash equals the hash of the same env without the key', () => {
    const unset = load(LAYER_ON);
    expect(unset.v2.refusalFloorHistoryFallback).toBe(false);
    expect(floorWarnings()).toHaveLength(0);
    expect(historyFallbackFloorHashSwitch(unset)).toEqual({});
    expect(computeRetrievalConfigHash(literalHashInput(unset))).toBe(PRE_SWITCH_HASH);
  });

  test('false: the field is false, no new warning, and the hash is unchanged', () => {
    load(LAYER_ON);
    const baseWarnings = allWarnings();
    warn.mockClear();
    const off = load({ ...LAYER_ON, [NAME]: 'false' });
    expect(off.v2.refusalFloorHistoryFallback).toBe(false);
    expect(allWarnings()).toEqual(baseWarnings);
    expect(computeRetrievalConfigHash(literalHashInput(off))).toBe(PRE_SWITCH_HASH);
  });

  test('true with RAG_PIPELINE=v2, the query layer on and the history fallback at its default: effective, no warning, the hash differs', () => {
    const off = load(LAYER_ON);
    warn.mockClear();
    const on = load({ ...LAYER_ON, [NAME]: 'true' });
    expect(on.v2.refusalFloorHistoryFallback).toBe(true);
    expect(floorWarnings()).toHaveLength(0);
    expect(literalHashInput(on).switches).toMatchObject({ historyFallbackFloor: true });
    expect(computeRetrievalConfigHash(literalHashInput(on))).not.toBe(computeRetrievalConfigHash(literalHashInput(off)));
  });

  test.each([
    ['RAG_PIPELINE=legacy', { RAG_PIPELINE: 'legacy', RAG_QUERY_LAYER: 'true' }, 'query_layer'],
    ['the query layer off', { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'false' }, 'query_layer'],
    ['RAG_QUERY_HISTORY_FALLBACK=false', { ...LAYER_ON, RAG_QUERY_HISTORY_FALLBACK: 'false' }, 'history_fallback'],
  ] as Array<[string, RagEnvInput, string]>)('true with %s resolves to false with exactly one [RAG Config] warning', (_label, env, need) => {
    const config = load({ ...env, [NAME]: 'true' });
    expect(config.v2.refusalFloorHistoryFallback).toBe(false);
    const warnings = floorWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0][1]).toEqual({ need });
    expect(historyFallbackFloorHashSwitch(config)).toEqual({});
  });

  test('an invalid value falls back to false with exactly one warning', () => {
    const config = load({ ...LAYER_ON, [NAME]: 'maybe' });
    expect(config.v2.refusalFloorHistoryFallback).toBe(false);
    expect(floorWarnings()).toHaveLength(1);
  });

  test('the unmet-need warning names the variable and the need, never a query, tenant or setting value', () => {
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

  test('two loads that differ only in this variable do not share a memo entry', () => {
    const off = loadRagConfig({ ...LAYER_ON });
    const on = loadRagConfig({ ...LAYER_ON, [NAME]: 'true' });
    expect(off).not.toBe(on);
    expect(off.v2.refusalFloorHistoryFallback).toBe(false);
    expect(on.v2.refusalFloorHistoryFallback).toBe(true);
  });
});

describe('historyFallbackFloorFor (profile rule)', () => {
  test('effective: true for chat, embed and eval; false for voice and media', () => {
    const config = load({ ...LAYER_ON, [NAME]: 'true' });
    expect(historyFallbackFloorFor(config, 'chat')).toBe(true);
    expect(historyFallbackFloorFor(config, 'embed')).toBe(true);
    expect(historyFallbackFloorFor(config, 'eval')).toBe(true);
    expect(historyFallbackFloorFor(config, 'voice')).toBe(false);
    expect(historyFallbackFloorFor(config, 'media')).toBe(false);
  });

  test.each([
    ['unset', LAYER_ON],
    ['false', { ...LAYER_ON, [NAME]: 'false' }],
    ['true without the layer', { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'false', [NAME]: 'true' }],
    ['true without the history fallback', { ...LAYER_ON, RAG_QUERY_HISTORY_FALLBACK: 'false', [NAME]: 'true' }],
  ] as Array<[string, RagEnvInput]>)('switch not effective (%s): false for every profile', (_label, env) => {
    const config = load(env);
    for (const profile of PROFILES) expect(historyFallbackFloorFor(config, profile)).toBe(false);
  });
});
