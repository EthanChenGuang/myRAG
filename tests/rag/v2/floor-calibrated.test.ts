import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { runRetrieval } from '@/lib/rag';
import { buildQueryPlan, planToVariants } from '@/lib/rag/query/plan';
import type { GateResult } from '@/lib/rag/query/rewrite-gate';
import type { CalibratedFloorState } from '@/lib/rag/refusal/calibrated-floor';
import { resetEvalScoreCalibration, setEvalScoreCalibration } from '@/lib/rag/refusal/floor';
import { resetRerankerFactoryForTests } from '@/lib/rag/rerank/select';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, StageRecord } from '@/lib/rag/types';
import type { QueryPlan } from '@/lib/rag-eval/contracts.generated';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { runRankStages, type RankStagesInput } from '@/lib/rag/v2/stages/rank';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const resolver = vi.hoisted(() => ({ state: null as CalibratedFloorState | null, calls: 0 }));

vi.mock('@/lib/rag/refusal/calibrated-floor', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/refusal/calibrated-floor')>();
  return {
    ...actual,
    resolveCalibratedFloor: async (...args: Parameters<typeof actual.resolveCalibratedFloor>) => {
      resolver.calls += 1;
      return resolver.state ?? actual.resolveCalibratedFloor(...args);
    },
  };
});

const scope = mintScope('single', null, null);
const QUESTION = 'How often is the synthetic quillon gauge serviced?';
const BASE_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_REFUSAL_THRESHOLD: 'false', RAG_REFUSAL_FLOOR: 'similarity' };
const ON_ENV = { ...BASE_ENV, RAG_REFUSAL_FLOOR_CALIBRATED: 'true' };
const PROFILE_ID = 'openai-3-small-1536';

const STATES: Array<{ name: string; state: CalibratedFloorState; threshold: number; code: string; key: string }> = [
  { name: 'served', state: { kind: 'served', profileId: PROFILE_ID, text: 0.4, translated: null }, threshold: 0.4, code: 'floor_calibrated', key: 'context_threshold_calibrated' },
  { name: 'missing', state: { kind: 'missing', profileId: PROFILE_ID }, threshold: 0.65, code: 'floor_calibration_missing', key: 'context_threshold' },
  {
    name: 'profile_mismatch',
    state: { kind: 'profile_mismatch', profileId: PROFILE_ID },
    threshold: 0.65,
    code: 'floor_calibration_profile_mismatch',
    key: 'context_threshold',
  },
  { name: 'unavailable', state: { kind: 'unavailable' }, threshold: 0.65, code: 'floor_calibration_unavailable', key: 'context_threshold' },
];

function row(chunkId: string, similarity: number, translated?: number): FusedHit {
  return {
    hit: hit(chunkId, { documentId: `doc-${chunkId}`, similarity, content: `body ${chunkId}`, language: 'en' }),
    score: 0.01,
    ranks: { 'dense:0': 1 },
    ...(translated !== undefined ? { standaloneSimilarity: similarity, translatedSimilarity: translated } : {}),
  } as FusedHit;
}

function refusalStage(stages: StageRecord[]): StageRecord {
  const stage = stages.find((entry) => entry.name === 'refusal');
  expect(stage).toBeDefined();
  return stage as StageRecord;
}

async function rank(env: Record<string, string>, over: Partial<RankStagesInput> & { fusedHits: FusedHit[] }, profile: Profile = 'chat') {
  uninstallDeps();
  installDeps({ ragEnv: () => env });
  resetRagConfigForTests();
  const signal = new AbortController().signal;
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const out = await runRankStages({
    input: { scope, query: QUESTION, profile, signal },
    config: loadRagConfig(env),
    profile,
    embedding: { vector: [0.1], profile: null },
    queryLanguage: 'en',
    referenced: null,
    signal,
    collector,
    ...over,
  });
  return { out, refusal: refusalStage(collector.stages()) };
}

function fakeBackend(similarity: number): RetrievalBackend {
  return {
    id: 'pgvector',
    async search() {
      return { dense: [hit('chunk-1', { similarity, documentId: 'doc-1' })], lexical: [] } satisfies BackendLegs;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
}

async function retrieve(env: Record<string, string>, similarity: number) {
  resetActiveChunkingProfilesForTests();
  const { embedder } = fakeEmbedder();
  const rpc = fakeRpcClient();
  installDeps({ embedder, adminClient: adminWithRpc(rpc.client, fakeAssemblyAdmin()), ragEnv: () => env });
  setRetrievalBackendForTests(fakeBackend(similarity));
  await verifyV2Startup();
  return runRetrieval({ scope, query: QUESTION, profile: 'chat', options: { ragMode: 'strict', webSearchEnabled: false }, signal: new AbortController().signal });
}

beforeEach(() => {
  resolver.state = null;
  resolver.calls = 0;
  resetEvalScoreCalibration();
  resetRerankerFactoryForTests();
  resetV2StartupForTests();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRetrievalBackendForTests();
  resetEvalScoreCalibration();
  vi.restoreAllMocks();
});

describe('rank stage under each calibration state (D-34)', () => {
  it.each(STATES)('$name: threshold, decision, detail code and compared key', async ({ state, threshold, code, key }) => {
    const { out, refusal } = await rank(ON_ENV, { fusedHits: [row('a', 0.5)], calibratedFloor: state });
    expect(out.decision.threshold).toBe(threshold);
    expect(out.decision.decision).toBe(threshold < 0.5 ? 'answer' : 'refuse');
    expect(refusal.detail).toContain(` floor_cal=${code}`);
    expect(refusal.attributes).toEqual({ floor_threshold_key: key });
    expect(refusal.status).toBe('ok');
  });

  it('a served state whose only value is the translated one serves a plain request nothing (code missing)', async () => {
    const { out, refusal } = await rank(ON_ENV, {
      fusedHits: [row('a', 0.5)],
      calibratedFloor: { kind: 'served', profileId: PROFILE_ID, text: null, translated: 0.3 },
    });
    expect(out.decision.threshold).toBe(0.65);
    expect(refusal.detail).toContain(' floor_cal=floor_calibration_missing');
  });

  it('an eval fixture floor wins over a served value and records floor_calibration_eval_fixture', async () => {
    setEvalScoreCalibration({ context_threshold: 0.3 });
    const { out, refusal } = await rank(ON_ENV, { fusedHits: [row('a', 0.35)], calibratedFloor: STATES[0]!.state }, 'eval');
    expect(out.decision.threshold).toBe(0.3);
    expect(refusal.detail).toContain(' floor_cal=floor_calibration_eval_fixture');
  });

  it('switch off: no code, no attribute, today threshold even with a served state handed in', async () => {
    const off = await rank(BASE_ENV, { fusedHits: [row('a', 0.5)] });
    const handed = await rank(BASE_ENV, { fusedHits: [row('a', 0.5)], calibratedFloor: STATES[0]!.state });
    for (const run of [off, handed]) {
      expect(run.out.decision.threshold).toBe(0.65);
      expect(run.refusal.detail).not.toContain('floor_cal');
      expect(run.refusal.attributes).toBeUndefined();
    }
    const { startedAt: _a, endedAt: _b, latency_ms: _c, ...first } = off.refusal;
    const { startedAt: _d, endedAt: _e, latency_ms: _f, ...second } = handed.refusal;
    expect(second).toEqual(first);
  });

  it('RAG_REFUSAL_FLOOR=legacy_rule: the flag is false and no code is recorded', async () => {
    const env = { ...ON_ENV, RAG_REFUSAL_FLOOR: 'legacy_rule' };
    resetRagConfigForTests();
    expect(loadRagConfig(env).v2.refusalFloorCalibrated).toBe(false);
    const { refusal } = await rank(env, { fusedHits: [row('a', 0.5)], calibratedFloor: STATES[0]!.state });
    expect(refusal.detail ?? '').not.toContain('floor_cal');
  });

  it('legacy pipeline: the flag is false', () => {
    resetRagConfigForTests();
    expect(loadRagConfig({ ...ON_ENV, RAG_PIPELINE: 'legacy' }).v2.refusalFloorCalibrated).toBe(false);
  });
});

describe('translated floor with a calibrated value (D-34 addendum)', () => {
  const LAYER_ENV = { ...ON_ENV, RAG_QUERY_LAYER: 'true', RAG_QUERY_TRANSLATE: 'true', RAG_REFUSAL_FLOOR_TRANSLATED: 'true' };

  function plan(): QueryPlan {
    return buildQueryPlan({
      original: QUESTION,
      gate: { rewrite: true, transforms: ['translate'], reasons: ['language'], lang: 'en', protectedTokens: [] } as unknown as GateResult,
      framework: 'llamaindex',
      translated: [{ text: 'Synthetic rendering of the gauge question', language: 'it' as QueryPlan['language'] }],
    });
  }

  it.each([
    ['translated calibrated recorded', { kind: 'served', profileId: PROFILE_ID, text: 0.45, translated: 0.3 }, 0.3, 'context_threshold_translated_calibrated'],
    ['only text calibrated recorded', { kind: 'served', profileId: PROFILE_ID, text: 0.45, translated: null }, 0.45, 'context_threshold_calibrated'],
  ] as const)('%s', async (_name, state, threshold, key) => {
    const queryPlan = plan();
    const baseline = await rank({ ...LAYER_ENV, RAG_REFUSAL_FLOOR_CALIBRATED: 'false' }, {
      fusedHits: [row('a', 0.2, 0.5)],
      queryPlan,
      variants: planToVariants(queryPlan),
    });
    const { out, refusal } = await rank(LAYER_ENV, {
      fusedHits: [row('a', 0.2, 0.5)],
      queryPlan,
      variants: planToVariants(queryPlan),
      calibratedFloor: state as CalibratedFloorState,
    });
    expect(out.decision.threshold).toBe(threshold);
    expect(refusal.attributes).toEqual({ floor_threshold_key: key });
    expect(refusal.counts?.floor_translated_candidates).toBe(baseline.refusal.counts?.floor_translated_candidates);
  });
});

describe('runRetrieval under each calibration state is never degraded or error (T-04-113)', () => {
  it.each(STATES)('$name', async ({ state, threshold }) => {
    resolver.state = state;
    const result = await retrieve(ON_ENV, 0.5);
    expect(result.status).not.toBe('degraded');
    expect(result.status).not.toBe('error');
    expect(result.status).toBe(threshold < 0.5 ? 'ok' : 'empty');
    expect(result.refusal?.threshold).toBe(threshold);
    expect(resolver.calls).toBe(1);
  });

  it('switch off: the resolver is never called', async () => {
    const result = await retrieve(BASE_ENV, 0.5);
    expect(result.status).toBe('empty');
    expect(resolver.calls).toBe(0);
  });
});
