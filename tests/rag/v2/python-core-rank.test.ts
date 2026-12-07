import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { runRetrieval } from '@/lib/rag';
import { resetEvalScoreCalibration, setEvalScoreCalibration } from '@/lib/rag/refusal/floor';
import { resetRerankerFactoryForTests, setAutoNoKeyFallbackForTests } from '@/lib/rag/rerank/select';
import { RERANK_TEXT_VERSION } from '@/lib/rag/rerank/types';
import { resetRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, QueryVariant } from '@/lib/rag/types';
import {
  PythonCoreReplyError,
  type RetrievalCoreDelegate,
  type RetrievalCoreReply,
  type RetrievalCoreRequest,
} from '@/lib/rag/v2/python-core';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import {
  GATE_LANGUAGES,
  PYTHON_RANK_TS_CODES,
  pythonRankPlan,
  runRankStages,
  type PythonRankDecision,
  type RankPlanInput,
} from '@/lib/rag/v2/stages/rank';
import { hit } from '../fusion/helpers';
import { fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

// Plan 08-22 (PYR-04, D-23): TS resolves the rank stages of an eval request before the Python call, sends the plan, records what
// Python served and consumes its refusal decision without recomputing it.

const scope = mintScope('single', null, null);
const COHERE_KEY = 'cohere-test-placeholder-key';
const BASE_ENV: Record<string, string> = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false' };

let env: Record<string, string> = { ...BASE_ENV };

function useEnv(over: Record<string, string> = {}): void {
  env = { ...BASE_ENV, ...over };
}

function planInput(over: Partial<RankPlanInput> = {}, profile: Profile = 'eval', options: Record<string, unknown> = {}): RankPlanInput {
  return {
    input: { scope, query: 'neutral sample question', profile, signal: new AbortController().signal, options },
    config: loadRagConfig(env),
    profile,
    embedding: { vector: [0.1], profile: null },
    queryLanguage: 'en',
    ...over,
  };
}

function decide(over: Partial<RankPlanInput> = {}, profile: Profile = 'eval', options: Record<string, unknown> = {}): PythonRankDecision {
  return pythonRankPlan(planInput(over, profile, options));
}

function served(decision: PythonRankDecision) {
  expect(decision.kind).toBe('python');
  if (decision.kind !== 'python') throw new Error('not served');
  return decision.plan;
}

const SUB_QUESTION_PLAN = { standalone: 'neutral sample question', sub_questions: ['first part', 'second part'] } as never;
const SUB_QUESTION_VARIANTS: QueryVariant[] = [
  { text: 'neutral sample question', language: 'en', kind: 'original' },
  { text: 'first part', language: 'en', kind: 'sub_question', subQuestionIndex: 0 } as QueryVariant,
];

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetRerankerFactoryForTests();
  resetEvalScoreCalibration();
  useEnv();
  installDeps({ ragEnv: () => env });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRerankerFactoryForTests();
  resetEvalScoreCalibration();
  resetRagDepsForTests();
  vi.restoreAllMocks();
});

describe('pythonRankPlan: the decline codes, in order (plan 08-22)', () => {
  it('the closed list is the Design order', () => {
    expect(PYTHON_RANK_TS_CODES).toEqual([
      'eval_degrade',
      'refusal_legacy_rule',
      'refusal_floor_calibrated',
      'refusal_stage_disabled',
      'subq_coverage',
      'rerank_unresolved',
      'rerank_local',
      'rerank_budget',
    ]);
  });

  it('the degrade control wins over every other code', () => {
    useEnv({ RAG_REFUSAL_FLOOR: 'legacy_rule', RAG_DISABLED_STAGES: 'refusal' });
    expect(decide({}, 'eval', { degrade: 'drop_top_candidate' })).toEqual({ kind: 'ts', code: 'eval_degrade' });
  });

  it('legacy_rule before a disabled refusal stage', () => {
    useEnv({ RAG_REFUSAL_FLOOR: 'legacy_rule', RAG_DISABLED_STAGES: 'refusal' });
    expect(decide()).toEqual({ kind: 'ts', code: 'refusal_legacy_rule' });
  });

  it('a disabled refusal stage', () => {
    useEnv({ RAG_DISABLED_STAGES: 'refusal' });
    expect(decide()).toEqual({ kind: 'ts', code: 'refusal_stage_disabled' });
  });

  it('sub-question coverage with diversity off is declined, with diversity on it is served', () => {
    const over = { queryPlan: SUB_QUESTION_PLAN, variants: SUB_QUESTION_VARIANTS, coverage: { enabled: true, topK: 8 } };
    expect(decide(over)).toEqual({ kind: 'ts', code: 'subq_coverage' });
    useEnv({ RAG_RESULT_DIVERSITY: 'mmr' });
    expect(decide(over).kind).toBe('python');
  });

  it('a Voyage base URL without /v1 is rerank_unresolved', () => {
    useEnv({ RAG_RERANKER: 'voyage', VOYAGE_API_KEY: 'voyage-test-placeholder-key', VOYAGE_BASE_URL: 'https://voyage.example.test' });
    expect(decide()).toEqual({ kind: 'ts', code: 'rerank_unresolved' });
  });

  it('auto without a Cohere key falls back to local BM25: rerank_local', () => {
    useEnv({ RAG_RERANKER: 'auto' });
    expect(decide()).toEqual({ kind: 'ts', code: 'rerank_local' });
  });

  it('a hosted reranker with a key is a call (plan 08-22c); on voice (a deadline) rerank_budget', () => {
    useEnv({ RAG_RERANKER: 'cohere', COHERE_API_KEY: COHERE_KEY });
    expect(decide().kind).toBe('python');
    expect(decide({}, 'voice')).toEqual({ kind: 'ts', code: 'rerank_budget' });
  });
});

describe('pythonRankPlan: served plans (plan 08-22)', () => {
  it('all off: a disabled record, TS output provider none', () => {
    const plan = served(decide());
    expect(plan.wire.rerank).toEqual({ action: 'record', status: 'disabled', reason: 'disabled', detail: null, reranker: null });
    expect(plan.rerankOutput).toEqual({ status: 'disabled', provider: 'none', model: null });
  });

  it('a disabled rerank stage with cohere configured keeps the configured provider and resolves nothing', () => {
    useEnv({ RAG_RERANKER: 'cohere', RAG_DISABLED_STAGES: 'rerank' });
    const warn = vi.mocked(console.warn);
    const plan = served(decide());
    expect(plan.wire.rerank).toEqual({ action: 'record', status: 'disabled', reason: 'disabled', detail: null, reranker: null });
    expect(plan.rerankOutput).toEqual({ status: 'disabled', provider: 'cohere', model: null });
    expect(warn).not.toHaveBeenCalled();
  });

  it('the auto-none hook: detail auto:none', () => {
    useEnv({ RAG_RERANKER: 'auto' });
    setAutoNoKeyFallbackForTests('none');
    const plan = served(decide());
    expect(plan.wire.rerank.detail).toBe('auto:none');
    expect(plan.rerankOutput.provider).toBe('none');
  });

  it('cohere without a key: a skipped record with its reranker and detail missing_key', () => {
    useEnv({ RAG_RERANKER: 'cohere', COHERE_API_KEY: '' });
    const plan = served(decide());
    expect(plan.wire.rerank).toEqual({
      action: 'record',
      status: 'skipped',
      reason: 'failed',
      detail: 'missing_key',
      reranker: { id: 'cohere', model: 'rerank-v5.0-pro' },
    });
    expect(plan.rerankOutput).toEqual({ status: 'skipped', provider: 'cohere', model: 'rerank-v5.0-pro' });
  });

  it('the refusal plan for eval and for chat; legacy floors when no calibration applies', () => {
    useEnv({ RAG_REFUSAL_THRESHOLD: 'true' });
    const evalPlan = served(decide({}, 'eval', { ragMode: 'balanced' })).wire.refusal;
    const chatPlan = served(decide({}, 'chat')).wire.refusal;
    expect(evalPlan).toMatchObject({
      threshold_enabled: true,
      fixture_cells_allowed: true,
      query_language: 'en',
      gate_languages: [...GATE_LANGUAGES],
      rag_mode: 'balanced',
      lexical_version: loadRagConfig(env).v2.lexicalVersion,
      rerank_text_version: RERANK_TEXT_VERSION,
      cells: [],
      // LEGACY_PROFILE.scoreCalibration: no eval calibration and no embedding profile.
      floor_text: 0.65,
      floor_image: 0.25,
      floor_standalone: false,
      floor_translated: false,
    });
    expect(chatPlan.fixture_cells_allowed).toBe(false);
    expect(chatPlan.rag_mode).toBeNull();
    expect(chatPlan.timeout_ms).toBeGreaterThan(0);
  });

  it('the eval calibration sets the floors; the translated key when a translated variant exists', () => {
    setEvalScoreCalibration({ context_threshold: 0.3, context_image_threshold: 0.4, context_threshold_translated: 0.2 });
    expect(served(decide()).wire.refusal).toMatchObject({ floor_text: 0.3, floor_image: 0.4 });

    useEnv({ RAG_QUERY_LAYER: 'true', RAG_QUERY_TRANSLATE: 'true', RAG_REFUSAL_FLOOR_TRANSLATED: 'true' });
    expect(loadRagConfig(env).v2.refusalFloorTranslated).toBe(true);
    const variants: QueryVariant[] = [
      { text: 'neutral sample question', language: 'en', kind: 'original' },
      { text: 'domanda neutra', language: 'it', kind: 'translated' },
    ];
    const plan = served(decide({ queryPlan: { standalone: 'neutral sample question' } as never, variants }));
    expect(plan.wire.refusal).toMatchObject({ floor_text: 0.2, floor_standalone: true, floor_translated: true });
    expect(plan.floorKey).toBe('context_threshold_translated');
    expect(plan.translatedFloor).toBe(true);
    const untranslated = served(decide({ queryPlan: { standalone: 'neutral sample question' } as never, variants: [variants[0]!] }));
    expect(untranslated.floorKey).toBe('context_threshold');
    expect(untranslated.wire.refusal.floor_text).toBe(0.3);
  });
});

// --- runRankStages consumes a served reply without recomputing it ------------------------------------------------------------

function fusedHits(similarities: Array<number | null>): FusedHit[] {
  return similarities.map((similarity, index) => ({
    hit: hit(`c${index}`, { rank: index + 1, documentId: `d${index}`, similarity, content: `body ${index}` }),
    score: 1 / (60 + index + 1),
    ranks: { 'dense:0': index + 1 },
  }));
}

function untimedStages(collector: ReturnType<typeof createTraceCollector>) {
  return collector.stages().map(({ startedAt: _s, endedAt: _e, latency_ms: _l, ...rest }) => rest);
}

describe('runRankStages with pythonRank (plan 08-22)', () => {
  it.each([
    ['answer', [0.9, 0.4], {}],
    ['refuse', [0.5, 0.4], {}],
    ['no candidates', [], {}],
    ['missing key, threshold on', [0.9], { RAG_RERANKER: 'cohere', COHERE_API_KEY: '', RAG_REFUSAL_THRESHOLD: 'true' }],
  ] as const)('%s: the same output as the TS stages, and no rerank or refusal record of its own', async (_name, similarities, over) => {
    useEnv(over as Record<string, string>);
    const base = planInput();
    const decision = pythonRankPlan(base);
    const plan = served(decision);
    const run = (collector: ReturnType<typeof createTraceCollector>, pythonRank?: Parameters<typeof runRankStages>[0]['pythonRank']) =>
      runRankStages({
        ...base,
        fusedHits: fusedHits([...similarities]),
        referenced: null,
        signal: new AbortController().signal,
        collector,
        ...(pythonRank ? { pythonRank } : {}),
      });
    const tsCollector = createTraceCollector({ profile: 'eval', tenantKey: 's:default' });
    const ts = await run(tsCollector);
    const toWire = (record: typeof ts.decision) => ({
      decision: record.decision,
      basis: record.basis,
      reason: record.reason,
      top_score: record.topScore,
      threshold: record.threshold,
      cell_key: record.cellKey,
    });
    const pyCollector = createTraceCollector({ profile: 'eval', tenantKey: 's:default' });
    const py = await run(pyCollector, {
      plan,
      result: { rerank: { status: plan.rerankOutput.status as 'skipped' | 'disabled' }, refusal: { decision: toWire(ts.decision), gate: toWire(ts.gate) } },
    });
    expect(py.decision).toEqual(ts.decision);
    expect(py.gate).toEqual(ts.gate);
    expect(py.survivors).toEqual(ts.survivors);
    expect(py.preRefusalHits).toEqual(ts.preRefusalHits);
    expect(py.rerank).toEqual(ts.rerank);
    const pyNames = pyCollector.stages().map((stage) => stage.name);
    expect(pyNames).not.toContain('rerank');
    expect(pyNames).not.toContain('refusal');
    expect(untimedStages(pyCollector)).toEqual(untimedStages(tsCollector).filter((stage) => stage.name !== 'rerank' && stage.name !== 'refusal'));
  });

  it('a served plan never carries the degrade control', async () => {
    const base = planInput({}, 'eval', { degrade: 'drop_top_candidate' });
    const plan = served(decide());
    await expect(
      runRankStages({
        ...base,
        fusedHits: fusedHits([0.9]),
        referenced: null,
        signal: new AbortController().signal,
        collector: createTraceCollector({ profile: 'eval', tenantKey: 's:default' }),
        pythonRank: { plan, result: { rerank: { status: 'disabled' }, refusal: { decision: NOT_APPLIED, gate: NOT_APPLIED } } },
      }),
    ).rejects.toThrow('degrade');
  });
});

const NOT_APPLIED = { decision: 'not_applied', basis: 'none', reason: 'switch_off', top_score: null, threshold: null, cell_key: null } as const;

// --- the seam: what it sends, records and rejects -----------------------------------------------------------------------------

const CHUNK = '00000000-0000-4000-8000-000000000001';
const DOCUMENT = '00000000-0000-4000-8000-0000000000d1';
const HYBRID_ROWS = [
  {
    leg: 'dense',
    rank: 1,
    chunk_id: CHUNK,
    document_id: DOCUMENT,
    content: 'fixture chunk body',
    metadata: null,
    chunk_index: 0,
    similarity: 0.9,
    lexical_score: null,
    doc_type: null,
    language: 'en',
    parent_id: null,
    section_path: null,
    chunk_kind: null,
    document_filename: 'fixture.md',
    document_created_at: null,
    document_metadata: null,
    document_content_preview: null,
    dense_mode: 'exact',
  },
];

function baseReply(request: RetrievalCoreRequest): RetrievalCoreReply {
  return {
    contract_version: 1,
    request_id: request.request_id,
    fused_hits: [
      {
        hit: {
          rank: 1,
          chunk_id: CHUNK,
          document_id: DOCUMENT,
          parent_id: null,
          content: 'fixture chunk body',
          metadata: {},
          chunk_index: 0,
          section_path: [],
          chunk_kind: null,
          similarity: 0.9,
          lexical_score: null,
          doc_type: null,
          language: 'en',
          document: { filename: 'fixture.md', created_at: null, metadata: {}, content_preview: '' },
        },
        score: 1 / 61,
        ranks: { 'dense:0': 1 },
      },
    ],
    dedupe_counts: { candidates_in: 1, deduped: 0, rerank_input: 1, capped_from: 1 },
    dense_modes: request.variants.map(() => 'exact' as const),
    stages: [
      { name: 'search', status: 'ok', started_ms: 0, ended_ms: 1, candidates_in: null, candidates_out: 1, counts: { dense: 1, lexical: 0 } },
      { name: 'fuse', status: 'ok', started_ms: 1, ended_ms: 1, candidates_in: null, candidates_out: 1 },
      {
        name: 'dedupe',
        status: 'ok',
        started_ms: 1,
        ended_ms: 2,
        candidates_in: 1,
        candidates_out: 1,
        counts: { candidates_in: 1, deduped: 0, rerank_input: 1, capped_from: 1 },
      },
    ],
    rpc_calls: 1,
  };
}

/** What the core answers for a record plan over the one hit (similarity 0.9), as run_rank writes it. */
function rankedReply(request: RetrievalCoreRequest): RetrievalCoreReply {
  const reply = baseReply(request);
  if (!request.rank) return reply;
  const rank = request.rank as typeof request.rank & { rerank: Extract<NonNullable<RetrievalCoreRequest['rank']>['rerank'], { action: 'record' }> };
  const floor = rank.refusal.floor_text;
  const answer = 0.9 > floor;
  const decision = {
    decision: answer ? 'answer' : 'refuse',
    basis: answer ? 'none' : 'similarity_floor',
    reason: answer ? 'above_similarity_floor' : 'below_similarity_floor',
    top_score: 0.9,
    threshold: floor,
    cell_key: null,
  } as const;
  const gateReason = !rank.refusal.threshold_enabled ? 'switch_off' : rank.rerank.reranker ? 'reranker_unavailable' : 'reranker_disabled';
  const gate = { ...NOT_APPLIED, reason: gateReason };
  return {
    ...reply,
    stages: [
      ...reply.stages,
      {
        name: 'rerank',
        status: rank.rerank.status,
        reason: rank.rerank.reason,
        started_ms: 2,
        ended_ms: 2,
        candidates_in: 1,
        candidates_out: null,
        ...(rank.rerank.detail ? { detail: rank.rerank.detail } : {}),
      },
      {
        name: 'refusal',
        status: 'ok',
        started_ms: 2,
        ended_ms: 3,
        candidates_in: 1,
        candidates_out: null,
        counts: { [answer ? 'answered' : 'refused']: 1, ...(rank.refusal.floor_translated ? { floor_translated_candidates: 0 } : {}) },
        detail: answer ? 'above_similarity_floor' : 'similarity_floor',
      },
    ],
    rank: { rerank: { status: rank.rerank.status }, refusal: { decision, gate } },
  };
}

let requests: RetrievalCoreRequest[] = [];

function delegateWith(adjust: (reply: RetrievalCoreReply) => unknown = (reply) => reply): RetrievalCoreDelegate {
  return async (request) => {
    requests.push(structuredClone(request));
    return adjust(rankedReply(request)) as RetrievalCoreReply;
  };
}

async function retrieveEval(delegate: RetrievalCoreDelegate) {
  uninstallDeps();
  resetActiveChunkingProfilesForTests();
  resetV2StartupForTests();
  installDeps({ embedder: fakeEmbedder().embedder, searchRpc: fakeRpcClient({ rows: HYBRID_ROWS as never }).client, ragEnv: () => env });
  resetRetrievalBackendForTests();
  setRagDepsForTests({ retrievalCore: delegate });
  await verifyV2Startup();
  return runRetrieval({ scope, query: 'neutral sample question', profile: 'eval', options: {}, signal: new AbortController().signal });
}

describe('the seam with a rank plan (plan 08-22)', () => {
  beforeEach(() => {
    requests = [];
    useEnv({ RAG_RERANKER: 'none' });
  });

  it('a served decision sends rank, records the five Python stages once and counts rank_python', async () => {
    const result = await retrieveEval(delegateWith());
    expect(requests).toHaveLength(1);
    expect(requests[0]!.rank?.rerank).toEqual({ action: 'record', status: 'disabled', reason: 'disabled', detail: null, reranker: null });
    const names = result.stages.map((stage) => stage.name);
    expect(names.slice(names.indexOf('search'), names.indexOf('python_runtime') + 1)).toEqual([
      'search',
      'fuse',
      'dedupe',
      'rerank',
      'refusal',
      'python_runtime',
    ]);
    expect(names.filter((name) => name === 'refusal')).toHaveLength(1);
    expect(names.filter((name) => name === 'rerank')).toHaveLength(1);
    expect(result.stages.find((stage) => stage.name === 'python_runtime')?.counts).toEqual({ rpc_calls: 1, rank_python: 1 });
    expect(result.stages.find((stage) => stage.name === 'refusal')?.attributes).toBeUndefined();
  });

  it('a declined decision sends no rank and counts rank_ts_<code>', async () => {
    useEnv({ RAG_RERANKER: 'none', RAG_REFUSAL_FLOOR: 'legacy_rule' });
    const result = await retrieveEval(delegateWith());
    expect(requests[0]!.rank ?? null).toBeNull();
    expect(result.stages.find((stage) => stage.name === 'python_runtime')?.counts).toEqual({
      rpc_calls: 1,
      rank_ts_refusal_legacy_rule: 1,
    });
  });

  it('the refusal record names the floor key while the translated floor decided', async () => {
    useEnv({ RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true', RAG_QUERY_TRANSLATE: 'true', RAG_REFUSAL_FLOOR_TRANSLATED: 'true' });
    // The query layer may resolve its own plan; only a request whose plan carries floor_translated is held to the rule.
    const result = await retrieveEval(
      delegateWith((reply) => {
        if (reply.fused_hits.length > 0 && reply.rank && requests.at(-1)?.tracking) {
          return { ...reply, fused_hits: reply.fused_hits.map((row) => ({ ...row, standalone_similarity: 0.9 })) };
        }
        return reply;
      }),
    );
    const sent = requests.at(-1);
    const refusal = result.stages.find((stage) => stage.name === 'refusal');
    if (sent?.rank?.refusal.floor_translated) expect(refusal?.attributes).toEqual({ floor_threshold_key: 'context_threshold' });
    else expect(refusal?.attributes).toBeUndefined();
  });

  const stageAt = (reply: RetrievalCoreReply, index: number, patch: Record<string, unknown>) => ({
    ...reply,
    stages: reply.stages.map((stage, at) => (at === index ? { ...stage, ...patch } : stage)),
  });

  it.each([
    ['no rank member', (reply: RetrievalCoreReply) => ({ ...reply, rank: undefined }), 'reply.rank:missing'],
    ['three stages only', (reply: RetrievalCoreReply) => ({ ...reply, stages: reply.stages.slice(0, 3) }), 'reply.stages:order'],
    [
      'a rerank status other than the plan',
      (reply: RetrievalCoreReply) => ({ ...reply, rank: { ...reply.rank!, rerank: { status: 'skipped' as const } } }),
      'reply.rank.rerank.status:plan',
    ],
    ['a rerank detail the plan did not give', (reply: RetrievalCoreReply) => stageAt(reply, 3, { detail: 'auto:none' }), 'reply.stages.3.detail:unexpected'],
    ['refusal counts of another decision', (reply: RetrievalCoreReply) => stageAt(reply, 4, { counts: { refused: 1 } }), 'reply.stages.4.counts:decision'],
    [
      'floor_translated_candidates without the translated floor',
      (reply: RetrievalCoreReply) => stageAt(reply, 4, { counts: { answered: 1, floor_translated_candidates: 0 } }),
      'reply.stages.4.counts:decision',
    ],
    ['a refusal detail other than basis or reason', (reply: RetrievalCoreReply) => stageAt(reply, 4, { detail: 'similarity_floor' }), 'reply.stages.4.detail:unexpected'],
    ['a detail on fuse', (reply: RetrievalCoreReply) => stageAt(reply, 1, { detail: 'auto:none' }), 'reply.stages.1.detail:unexpected'],
    [
      'a gate decision the final record does not repeat',
      (reply: RetrievalCoreReply) => ({
        ...reply,
        rank: { ...reply.rank!, refusal: { ...reply.rank!.refusal!, gate: { ...reply.rank!.refusal!.decision, decision: 'refuse' as const, basis: 'rerank_threshold' as const } } },
      }),
      'reply.rank.refusal:gate',
    ],
  ])('a served reply with %s is rejected', async (_name, mutate, code) => {
    const error = await retrieveEval(delegateWith(mutate)).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(PythonCoreReplyError);
    expect((error as Error).message).toContain(code);
  });

  it('a reply with a rank member to a request without one is rejected', async () => {
    useEnv({ RAG_RERANKER: 'none', RAG_REFUSAL_FLOOR: 'legacy_rule' });
    const withRank = delegateWith((reply) => ({ ...reply, rank: { rerank: { status: 'disabled' }, refusal: { decision: NOT_APPLIED, gate: NOT_APPLIED } } }));
    const error = await retrieveEval(withRank).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(PythonCoreReplyError);
    expect((error as Error).message).toContain('reply.rank:unexpected');
  });
});

// --- plan 08-22c (Task 5): a hosted rerank call served by the sidecar ---------------------------------------------------------

const COHERE_FIXTURE_ENV = {
  RAG_RERANKER: 'cohere',
  COHERE_API_KEY: COHERE_KEY,
  COHERE_BASE_URL: 'http://127.0.0.1:9',
  RAG_REFUSAL_THRESHOLD: 'true',
};
const FAKE_MODEL = { rerankModel: 'fake-quality-v1' };

/** What the core answers for a call plan over the one hit: the vendor scored it `score`; the gate and floor as run_core decides. */
function callReply(request: RetrievalCoreRequest, score = 0.9, usage: Record<string, number> | undefined = { search_units: 1 }): RetrievalCoreReply {
  const reply = baseReply(request);
  const rank = request.rank!;
  const action = rank.rerank as { action: 'call'; detail: string };
  const decision = { decision: 'answer', basis: 'none', reason: 'above_similarity_floor', top_score: 0.9, threshold: rank.refusal.floor_text, cell_key: null } as const;
  const gate = { ...NOT_APPLIED, reason: 'cell_uncalibrated' };
  return {
    ...reply,
    stages: [
      ...reply.stages,
      { name: 'rerank', status: 'ok', started_ms: 2, ended_ms: 2, candidates_in: 1, candidates_out: 1, counts: { rerank_input: 1, capped_from: 1 }, detail: action.detail },
      { name: 'refusal', status: 'ok', started_ms: 2, ended_ms: 3, candidates_in: 1, candidates_out: null, counts: { answered: 1 }, detail: 'above_similarity_floor' },
    ],
    rank: { rerank: { status: 'ok', scores: [score], order: [0], ...(usage ? { usage } : {}) }, refusal: { decision, gate } },
  } as RetrievalCoreReply;
}

function callDelegate(adjust: (reply: RetrievalCoreReply, request: RetrievalCoreRequest) => unknown = (reply) => reply): RetrievalCoreDelegate {
  return async (request) => {
    requests.push(structuredClone(request));
    return adjust(callReply(request), request) as RetrievalCoreReply;
  };
}

async function retrieveEvalWith(delegate: RetrievalCoreDelegate, stageOverrides?: Record<string, unknown>, fetchCalls?: string[]) {
  uninstallDeps();
  resetActiveChunkingProfilesForTests();
  resetV2StartupForTests();
  installDeps({
    embedder: fakeEmbedder().embedder,
    searchRpc: fakeRpcClient({ rows: HYBRID_ROWS as never }).client,
    ragEnv: () => env,
    fetch: (async (url: unknown, init?: RequestInit) => {
      fetchCalls?.push(String(init?.body ?? ''));
      void url;
      return new Response(JSON.stringify({ id: 'fixture-response-id-placeholder', results: [{ index: 0, relevance_score: 0.9 }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch,
  });
  resetRetrievalBackendForTests();
  setRagDepsForTests({ retrievalCore: delegate });
  await verifyV2Startup();
  return runRetrieval({
    scope,
    query: 'neutral sample question',
    profile: 'eval',
    options: { ragMode: 'strict' },
    signal: new AbortController().signal,
    ...(stageOverrides ? { stageOverrides } : {}),
  } as never);
}

describe('pythonRankPlan: a hosted call action (plan 08-22c)', () => {
  it('rerank_hosted is no longer a decline code', () => {
    expect(PYTHON_RANK_TS_CODES).not.toContain('rerank_hosted');
  });

  it('a resolved Cohere reranker is a call with its model, query, timeout, detail and the cells of its model and language', () => {
    useEnv(COHERE_FIXTURE_ENV);
    const plan = served(decide({ stageOverrides: { retrievalOverrides: FAKE_MODEL } }, 'eval', { ragMode: 'strict' }));
    expect(plan.wire.rerank).toMatchObject({
      action: 'call',
      provider: 'cohere',
      model: 'fake-quality-v1',
      query: 'neutral sample question',
      want_spans: false,
      detail: 'cohere:fake-quality-v1',
    });
    const cells = plan.wire.refusal.cells ?? [];
    expect(cells.length).toBeGreaterThan(0);
    for (const cell of cells) expect(cell.key.startsWith('cohere|fake-quality-v1|en|')).toBe(true);
    expect(new Set(cells.map((cell) => cell.key)).size).toBe(cells.length);
  });

  it('auto resolving Cohere writes the auto detail; the standalone query under the layer; spans under compression', () => {
    useEnv({ ...COHERE_FIXTURE_ENV, RAG_RERANKER: 'auto', RAG_CONTEXT_COMPRESSION: 'true' });
    const plan = served(decide({ stageOverrides: { retrievalOverrides: FAKE_MODEL }, queryPlan: { standalone: 'standalone form' } as never }));
    expect(plan.wire.rerank).toMatchObject({ action: 'call', detail: 'auto:cohere', query: 'standalone form', want_spans: true });
  });

  it('no cells when the query language is unknown', () => {
    useEnv(COHERE_FIXTURE_ENV);
    const plan = served(decide({ queryLanguage: null, stageOverrides: { retrievalOverrides: FAKE_MODEL } }));
    expect(plan.wire.refusal.cells).toEqual([]);
  });

  it('voice keeps rerank_budget', () => {
    useEnv(COHERE_FIXTURE_ENV);
    expect(decide({}, 'voice')).toEqual({ kind: 'ts', code: 'rerank_budget' });
  });
});

describe('the seam with a call action (plan 08-22c)', () => {
  beforeEach(() => {
    requests = [];
    useEnv(COHERE_FIXTURE_ENV);
  });

  it('the rank overrides reach the seam; the call is served, usage merges into the rerank counts and rank_python is counted', async () => {
    const fetched: string[] = [];
    const result = await retrieveEvalWith(callDelegate(), { retrievalOverrides: FAKE_MODEL }, fetched);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.rank?.rerank).toMatchObject({ action: 'call', provider: 'cohere', model: 'fake-quality-v1' });
    expect(fetched).toEqual([]);
    const rerank = result.stages.find((stage) => stage.name === 'rerank');
    expect(rerank?.status).toBe('ok');
    expect(rerank?.counts).toEqual({ rerank_input: 1, capped_from: 1, usage_search_units: 1 });
    expect(rerank?.detail).toBe('cohere:fake-quality-v1');
    expect(result.stages.find((stage) => stage.name === 'python_runtime')?.counts).toEqual({ rpc_calls: 1, rank_python: 1 });
  });

  it('any other retrieval override is still refused stage_overrides', async () => {
    const error = await retrieveEvalWith(callDelegate(), { retrievalOverrides: { ...FAKE_MODEL, rerankInputCap: 30 } }).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(String((error as Error | null)?.message ?? error)).toContain('stage_overrides');
    expect(requests).toHaveLength(0);
  });

  it.each(['rerank_key_missing', 'rerank_unconfigured'] as const)('an unserved reply (%s) counts rank_ts_<code> and TS reranks', async (code) => {
    const fetched: string[] = [];
    const result = await retrieveEvalWith(
      callDelegate((reply) => ({ ...reply, stages: reply.stages.slice(0, 3), rank: { unserved: code } })),
      { retrievalOverrides: FAKE_MODEL },
      fetched,
    );
    expect(fetched).toHaveLength(1);
    expect(result.stages.find((stage) => stage.name === 'python_runtime')?.counts).toEqual({ rpc_calls: 1, [`rank_ts_${code}`]: 1 });
    expect(result.stages.filter((stage) => stage.name === 'rerank')).toHaveLength(1);
    expect(result.stages.find((stage) => stage.name === 'rerank')?.status).toBe('ok');
  });

  it.each([
    [
      'an order that is not the score order',
      (reply: RetrievalCoreReply) => ({ ...reply, fused_hits: [...reply.fused_hits, { ...reply.fused_hits[0]!, hit: { ...reply.fused_hits[0]!.hit, chunk_id: '00000000-0000-4000-8000-000000000002' } }], rank: { ...reply.rank!, rerank: { status: 'ok' as const, scores: [0.1, 0.9], order: [0, 1] } } }),
      'reply.rank.rerank.order:mismatch',
    ],
    ['scores of another length', (reply: RetrievalCoreReply) => ({ ...reply, rank: { ...reply.rank!, rerank: { status: 'ok' as const, scores: [0.9, 0.1], order: [0, 1] } } }), 'reply.rank.rerank'],
    ['spans the plan did not ask for', (reply: RetrievalCoreReply) => ({ ...reply, rank: { ...reply.rank!, rerank: { ...reply.rank!.rerank!, spans: [null] } } }), 'reply.rank.rerank.spans:unexpected'],
    ['a skipped status the stage record does not repeat', (reply: RetrievalCoreReply) => ({ ...reply, rank: { ...reply.rank!, rerank: { status: 'skipped' as const } } }), 'reply.stages.3.status:plan'],
    [
      'a skipped call carrying scores',
      (reply: RetrievalCoreReply) => ({
        ...stageAt(reply, 3, { status: 'skipped', reason: 'failed', candidates_out: null, counts: undefined, detail: undefined }),
        rank: { ...reply.rank!, rerank: { status: 'skipped' as const, scores: [0.9], order: [0] } },
      }),
      'reply.rank.rerank:skipped',
    ],
    ['an unserved reply with five stages', (reply: RetrievalCoreReply) => ({ ...reply, rank: { unserved: 'rerank_key_missing' as const } }), 'reply.stages:order'],
    ['an ok call without a detail', (reply: RetrievalCoreReply) => stageAt(reply, 3, { detail: undefined }), 'reply.stages.3.detail:unexpected'],
  ])('a call reply with %s is rejected', async (_name, mutate, code) => {
    const error = await retrieveEvalWith(callDelegate(mutate as never), { retrievalOverrides: FAKE_MODEL }).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(PythonCoreReplyError);
    expect((error as Error).message).toContain(code);
  });
});

function stageAt(reply: RetrievalCoreReply, index: number, patch: Record<string, unknown>) {
  return { ...reply, stages: reply.stages.map((stage, at) => (at === index ? { ...stage, ...patch } : stage)) };
}
