import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { RpcClient, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import { LEGACY_PROFILE, PROFILE_CACHE_TTL_MS, type EmbeddingProfile } from '@/lib/rag/embeddings/active-profile';
import { resetEmbeddingProvidersForTests, setEmbeddingProvidersForTests } from '@/lib/rag/embeddings/registry';
import {
  CALIBRATED_FLOOR_READ_TIMEOUT_MS,
  FLOOR_CALIBRATED,
  FLOOR_CALIBRATION_EVAL_FIXTURE,
  FLOOR_CALIBRATION_MISSING,
  FLOOR_CALIBRATION_PROFILE_MISMATCH,
  FLOOR_CALIBRATION_UNAVAILABLE,
  calibratedFloorCode,
  resetCalibratedFloorForTests,
  resolveCalibratedFloor,
} from '@/lib/rag/refusal/calibrated-floor';
import { floorsFromCalibration, textFloorKey } from '@/lib/rag/refusal/floor';

type Responder = () => RpcResponse | Promise<RpcResponse>;

function fakeRegistry(respond: Responder): { client: SupabaseClient; listCalls: () => number } {
  let calls = 0;
  const client: RpcClient = {
    rpc(fn) {
      if (fn === 'rag_list_embedding_profiles') calls += 1;
      const request = {
        abortSignal: () => request,
        then: (onFulfilled: (value: RpcResponse) => unknown, onRejected?: (reason: unknown) => unknown) =>
          Promise.resolve(respond()).then(onFulfilled, onRejected),
      };
      return request as ReturnType<RpcClient['rpc']>;
    },
  };
  return { client: client as unknown as SupabaseClient, listCalls: () => calls };
}

function legacyRow(over: Record<string, unknown> = {}, calibration: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: LEGACY_PROFILE.id,
    provider: 'openai',
    model: 'text-embedding-3-small',
    dims: 1536,
    storage: 'legacy_column',
    status: 'active',
    query_instruction: null,
    score_calibration: { context_threshold: 0.65, context_image_threshold: 0.25, ...calibration },
    activated_at: null,
    activated_by: null,
    previous_active_id: null,
    has_evidence: false,
    ...over,
  };
}

let clock = 1_000_000;

function install(respond: Responder) {
  const fake = fakeRegistry(respond);
  setRagDepsForTests({ adminClient: () => fake.client, now: () => clock });
  return fake;
}

const OFF = { vector: [0.1], profile: null };

function profileEmbedding(calibration: Record<string, number>): { vector: number[]; profile: EmbeddingProfile } {
  return {
    vector: [0.1],
    profile: { ...LEGACY_PROFILE, id: 'synthetic-profile-1024', provider: 'voyage', model: 'voyage-4-large', dims: 1024, storage: 'halfvec', scoreCalibration: calibration },
  };
}

beforeEach(() => {
  clock = 1_000_000;
  resetCalibratedFloorForTests();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetRagDepsForTests();
  resetEmbeddingProvidersForTests();
  resetCalibratedFloorForTests();
});

describe('resolveCalibratedFloor, profiles on', () => {
  it('served: reads both keys from the profile on the query embedding and makes no registry call', async () => {
    const fake = install(() => ({ data: [], error: null }));
    const state = await resolveCalibratedFloor(
      profileEmbedding({ context_threshold: 0.6, context_threshold_calibrated: 0.41, context_threshold_translated_calibrated: 0.33 }),
    );
    expect(state).toEqual({ kind: 'served', profileId: 'synthetic-profile-1024', text: 0.41, translated: 0.33 });
    expect(fake.listCalls()).toBe(0);
  });

  it('missing: the profile carries no valid calibrated value', async () => {
    const fake = install(() => ({ data: [], error: null }));
    expect(await resolveCalibratedFloor(profileEmbedding({ context_threshold: 0.6 }))).toEqual({ kind: 'missing', profileId: 'synthetic-profile-1024' });
    expect(fake.listCalls()).toBe(0);
  });
});

describe('resolveCalibratedFloor, profiles off (legacy row)', () => {
  it('served: the legacy row holds a valid calibrated text value', async () => {
    install(() => ({ data: [legacyRow({}, { context_threshold_calibrated: 0.42 })], error: null }));
    expect(await resolveCalibratedFloor(OFF)).toEqual({ kind: 'served', profileId: LEGACY_PROFILE.id, text: 0.42, translated: null });
  });

  it('missing: no row with the legacy id', async () => {
    install(() => ({ data: [legacyRow({ id: 'another-profile', status: 'available' })], error: null }));
    expect(await resolveCalibratedFloor(OFF)).toEqual({ kind: 'missing', profileId: LEGACY_PROFILE.id });
  });

  it.each([[0], [1], [-0.2], [1.5], ['0.4']])('missing: an invalid calibrated value %s', async (value) => {
    install(() => ({ data: [legacyRow({}, { context_threshold_calibrated: value })], error: null }));
    expect(await resolveCalibratedFloor(OFF)).toEqual({ kind: 'missing', profileId: LEGACY_PROFILE.id });
  });

  it('profile_mismatch: the legacy row names another model', async () => {
    install(() => ({ data: [legacyRow({ model: 'text-embedding-3-large' }, { context_threshold_calibrated: 0.42 })], error: null }));
    expect(await resolveCalibratedFloor(OFF)).toEqual({ kind: 'profile_mismatch', profileId: LEGACY_PROFILE.id });
  });

  it('profile_mismatch: the legacy row names other dimensions', async () => {
    install(() => ({ data: [legacyRow({ dims: 3072 }, { context_threshold_calibrated: 0.42 })], error: null }));
    expect(await resolveCalibratedFloor(OFF)).toEqual({ kind: 'profile_mismatch', profileId: LEGACY_PROFILE.id });
  });

  it('profile_mismatch: the configured legacy embedder serves another model than the row', async () => {
    setEmbeddingProvidersForTests({
      'openai:text-embedding-3-small': { id: 'openai', model: 'text-embedding-3-large', maxInputTokens: 8000, supportedDims: [1536], normalize: true },
    } as unknown as Parameters<typeof setEmbeddingProvidersForTests>[0]);
    install(() => ({ data: [legacyRow({}, { context_threshold_calibrated: 0.42 })], error: null }));
    expect(await resolveCalibratedFloor(OFF)).toEqual({ kind: 'profile_mismatch', profileId: LEGACY_PROFILE.id });
  });

  it('unavailable: no admin client', async () => {
    setRagDepsForTests({ adminClient: () => null, now: () => clock });
    await expect(resolveCalibratedFloor(OFF)).resolves.toEqual({ kind: 'unavailable' });
  });

  it('unavailable: the read returns an error, and one [Document Search] warning names the cause', async () => {
    install(() => ({ data: null, error: { message: 'synthetic failure', code: 'XX000' } }));
    await expect(resolveCalibratedFloor(OFF)).resolves.toEqual({ kind: 'unavailable' });
    clock += PROFILE_CACHE_TTL_MS;
    await expect(resolveCalibratedFloor(OFF)).resolves.toEqual({ kind: 'unavailable' });
    const warnings = vi.mocked(console.warn).mock.calls.map((call) => call.map(String).join(' '));
    const ours = warnings.filter((line) => line.includes('[Document Search]'));
    expect(ours).toHaveLength(1);
    expect(ours[0]).toContain('read_failed');
    expect(ours[0]).not.toContain('synthetic failure');
  });

  it('unavailable: a read that outlasts the timeout resolves, never rejects', async () => {
    vi.useFakeTimers();
    install(() => new Promise<RpcResponse>(() => undefined));
    const pending = resolveCalibratedFloor(OFF);
    await vi.advanceTimersByTimeAsync(CALIBRATED_FLOOR_READ_TIMEOUT_MS + 1);
    const settled = await Promise.race([pending, Promise.resolve('still_pending' as const)]);
    expect(settled).toEqual({ kind: 'unavailable' });
    expect(CALIBRATED_FLOOR_READ_TIMEOUT_MS).toBe(1500);
  });

  it('cache window: the registry is read once for 30 s, then again', async () => {
    const fake = install(() => ({ data: [legacyRow({}, { context_threshold_calibrated: 0.42 })], error: null }));
    await resolveCalibratedFloor(OFF);
    clock += PROFILE_CACHE_TTL_MS - 1;
    await resolveCalibratedFloor(OFF);
    expect(fake.listCalls()).toBe(1);
    clock += 1;
    await resolveCalibratedFloor(OFF);
    expect(fake.listCalls()).toBe(2);
  });

  it('cache window: a failed read is cached for the same window', async () => {
    const fake = install(() => ({ data: null, error: { message: 'x' } }));
    await resolveCalibratedFloor(OFF);
    clock += PROFILE_CACHE_TTL_MS - 1;
    await resolveCalibratedFloor(OFF);
    expect(fake.listCalls()).toBe(1);
  });

  it('shared in-flight read: concurrent requests make one registry call', async () => {
    let release: (value: RpcResponse) => void = () => undefined;
    const fake = install(() => new Promise<RpcResponse>((resolve) => (release = resolve)));
    const a = resolveCalibratedFloor(OFF);
    const b = resolveCalibratedFloor(OFF);
    await Promise.resolve();
    release({ data: [legacyRow({}, { context_threshold_calibrated: 0.42 })], error: null });
    expect(await a).toEqual(await b);
    expect(fake.listCalls()).toBe(1);
  });
});

describe('calibratedFloorCode', () => {
  it('maps each state to its fixed code', () => {
    expect(calibratedFloorCode({ kind: 'served', profileId: 'p', text: 0.4, translated: null })).toBe(FLOOR_CALIBRATED);
    expect(calibratedFloorCode({ kind: 'missing', profileId: 'p' })).toBe(FLOOR_CALIBRATION_MISSING);
    expect(calibratedFloorCode({ kind: 'profile_mismatch', profileId: 'p' })).toBe(FLOOR_CALIBRATION_PROFILE_MISMATCH);
    expect(calibratedFloorCode({ kind: 'unavailable' })).toBe(FLOOR_CALIBRATION_UNAVAILABLE);
    expect(FLOOR_CALIBRATION_EVAL_FIXTURE).toBe('floor_calibration_eval_fixture');
  });
});

describe('textFloorKey and floorsFromCalibration key order (D-34)', () => {
  const base = { context_threshold: 0.65, context_threshold_translated: 0.55 };
  it.each([
    ['off, plain', base, {}, 'context_threshold', 0.65],
    ['off, translated', base, { translated: true }, 'context_threshold_translated', 0.55],
    ['off ignores recorded keys', { ...base, context_threshold_calibrated: 0.4 }, {}, 'context_threshold', 0.65],
    ['on, plain, text recorded', { ...base, context_threshold_calibrated: 0.4 }, { calibrated: true }, 'context_threshold_calibrated', 0.4],
    ['on, plain, only translated recorded', { ...base, context_threshold_translated_calibrated: 0.3 }, { calibrated: true }, 'context_threshold', 0.65],
    ['on, plain, nothing recorded', base, { calibrated: true }, 'context_threshold', 0.65],
    [
      'on, translated, both recorded',
      { ...base, context_threshold_calibrated: 0.4, context_threshold_translated_calibrated: 0.3 },
      { calibrated: true, translated: true },
      'context_threshold_translated_calibrated',
      0.3,
    ],
    ['on, translated, only text recorded', { ...base, context_threshold_calibrated: 0.4 }, { calibrated: true, translated: true }, 'context_threshold_calibrated', 0.4],
    [
      'on, translated, only translated recorded',
      { ...base, context_threshold_translated_calibrated: 0.3 },
      { calibrated: true, translated: true },
      'context_threshold_translated_calibrated',
      0.3,
    ],
    ['on, translated, nothing recorded', base, { calibrated: true, translated: true }, 'context_threshold_translated', 0.55],
    ['on, translated, nothing recorded, no translated', { context_threshold: 0.65 }, { calibrated: true, translated: true }, 'context_threshold', 0.65],
    ['on, invalid recorded value', { ...base, context_threshold_calibrated: 1 }, { calibrated: true }, 'context_threshold', 0.65],
  ] as const)('%s', (_name, calibration, options, key, value) => {
    expect(textFloorKey(calibration, options)).toBe(key);
    expect(floorsFromCalibration(calibration, options).text).toBe(value);
  });
});
