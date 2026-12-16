import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { buildQueryPlan, planToVariants } from '@/lib/rag/query/plan';
import type { GateResult } from '@/lib/rag/query/rewrite-gate';
import { resetEvalScoreCalibration, setEvalScoreCalibration } from '@/lib/rag/refusal/floor';
import type { RefusalRecord } from '@/lib/rag/refusal/types';
import { resetRerankerFactoryForTests } from '@/lib/rag/rerank/select';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { QueryVariant, StageRecord } from '@/lib/rag/types';
import type { QueryPlan } from '@/lib/rag-eval/contracts.generated';
import { floorSimilarity, historyFallbackFloorCount, IDENTIFIER_MATCH_REASON, runRankStages, type RankStagesInput } from '@/lib/rag/v2/stages/rank';
import { hit } from '../fusion/helpers';
import { installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const gateMock = vi.hoisted(() => ({ record: null as RefusalRecord | null }));

vi.mock('@/lib/rag/refusal/gate', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/refusal/gate')>();
  return {
    ...actual,
    decideRefusal: (input: Parameters<typeof actual.decideRefusal>[0]) => gateMock.record ?? actual.decideRefusal(input),
  };
});

const scope = mintScope('single', null, null);
const FOLLOW_UP = 'And what about during the cold months?';
const PREVIOUS = 'How often is the brolvent quillon gauge serviced?';
const FALLBACK = `${PREVIOUS}\n${FOLLOW_UP}`;
const TRANSLATED_TEXT = 'Synthetic rendering of the cold months question';
const HYDE = 'A synthetic passage that reads like an answer about the gauge.';
const EXPANDED = 'gauge service cold months';

const BASE_ENV = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_QUERY_LAYER: 'true',
  RAG_QUERY_HISTORY_FALLBACK: 'true',
  RAG_QUERY_TRANSLATE: 'true',
};
const ON_ENV = { ...BASE_ENV, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'true' };
const OFF_ENV = { ...BASE_ENV, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'false' };
const LEGACY = { RAG_REFUSAL_FLOOR: 'legacy_rule' };

function gate(transforms: string[]): GateResult {
  return { rewrite: true, transforms, reasons: ['follow_up'], lang: 'en', protectedTokens: [] } as unknown as GateResult;
}

function plan(options: { fallback?: boolean; translated?: boolean; hyde?: boolean; expanded?: boolean } = {}): QueryPlan {
  const fallback = options.fallback ?? true;
  return buildQueryPlan({
    original: FOLLOW_UP,
    gate: gate([
      'condense_history',
      ...(options.translated ? ['translate'] : []),
      ...(options.hyde ? ['hyde'] : []),
      ...(options.expanded ? ['expand'] : []),
    ]),
    framework: 'llamaindex',
    ...(fallback ? { historyFallback: FALLBACK } : {}),
    ...(options.translated ? { translated: [{ text: TRANSLATED_TEXT, language: 'it' as QueryPlan['language'] }] } : {}),
    ...(options.expanded ? { expanded: [EXPANDED] } : {}),
    ...(options.hyde ? { hyde: { text: HYDE, protectedOk: true } } : {}),
  });
}

function row(
  chunkId: string,
  options: {
    ranks?: Record<string, number>;
    similarity: number;
    standalone?: number;
    translated?: number;
    fallback?: number;
    content?: string;
    filename?: string;
  },
): FusedHit {
  const base = hit(chunkId, {
    documentId: `doc-${chunkId}`,
    similarity: options.similarity,
    content: options.content ?? `body ${chunkId}`,
    language: 'en',
  });
  return {
    hit: options.filename ? { ...base, document: { ...base.document, filename: options.filename } } : base,
    score: 0.01,
    ranks: options.ranks ?? { 'dense:0': 1 },
    ...(options.standalone !== undefined ? { standaloneSimilarity: options.standalone } : {}),
    ...(options.translated !== undefined ? { translatedSimilarity: options.translated } : {}),
    ...(options.fallback !== undefined ? { historyFallbackSimilarity: options.fallback } : {}),
  } as FusedHit;
}

function withoutFallback(rows: FusedHit[]): FusedHit[] {
  return rows.map((entry) => {
    const { historyFallbackSimilarity: _dropped, ...rest } = entry;
    return rest;
  });
}

async function rank(env: Record<string, string>, over: Partial<RankStagesInput> & { fusedHits: FusedHit[] }) {
  uninstallDeps();
  installDeps({ ragEnv: () => env });
  resetRagConfigForTests();
  const signal = new AbortController().signal;
  const collector = createTraceCollector({ profile: over.profile ?? 'eval', tenantKey: 's:default' });
  const queryPlan = 'queryPlan' in over ? over.queryPlan : plan();
  const variants: QueryVariant[] | undefined = 'variants' in over ? over.variants : queryPlan ? planToVariants(queryPlan) : undefined;
  const out = await runRankStages({
    input: { scope, query: FOLLOW_UP, profile: over.profile ?? 'eval', signal },
    config: loadRagConfig(env),
    profile: over.profile ?? 'eval',
    embedding: { vector: [0.1], profile: null },
    queryLanguage: 'en',
    referenced: null,
    signal,
    collector,
    ...(queryPlan ? { queryPlan } : {}),
    ...(variants ? { variants } : {}),
    ...over,
  });
  return { out, collector, refusal: refusalStage(collector.stages()) };
}

/** One line per record, so a failing comparison reports on a single line. */
function summary(record: RefusalRecord): string {
  return `${record.decision}|${record.reason}|${record.topScore}`;
}

function refusalStage(stages: StageRecord[]): Omit<StageRecord, 'startedAt' | 'endedAt' | 'latency_ms'> | undefined {
  const stage = stages.find((entry) => entry.name === 'refusal');
  if (!stage) return undefined;
  const { startedAt: _s, endedAt: _e, latency_ms: _l, ...rest } = stage;
  return rest;
}

describe('refusal floor with the history_fallback-variant value (Phase 6 D-06 revision 2)', () => {
  beforeEach(() => {
    gateMock.record = null;
    resetEvalScoreCalibration();
    resetRerankerFactoryForTests();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    gateMock.record = null;
    resetEvalScoreCalibration();
    uninstallDeps();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it('the switch is effective for the env of these tests', () => {
    expect(loadRagConfig(ON_ENV).v2.refusalFloorHistoryFallback).toBe(true);
    expect(loadRagConfig(OFF_ENV).v2.refusalFloorHistoryFallback).toBe(false);
  });

  it('request tracks the fallback: standalone 0.03 and fallback 0.71 above the 0.65 floor answers with topScore 0.71', async () => {
    const { out, refusal } = await rank(ON_ENV, { fusedHits: [row('c0', { similarity: 0.03, standalone: 0.03, fallback: 0.71 })] });
    expect(out.decision.decision).toBe('answer');
    expect(out.decision.reason).toBe('above_similarity_floor');
    expect(out.decision.topScore).toBe(0.71);
    expect(out.decision.threshold).toBe(0.65);
    expect(refusal?.counts?.floor_history_fallback_candidates).toBe(1);
  });

  it('switch off: the same rows refuse with topScore 0.03, the record of today', async () => {
    const hits = [row('c0', { similarity: 0.03, standalone: 0.03, fallback: 0.71 })];
    const off = await rank(OFF_ENV, { fusedHits: hits });
    expect(summary(off.out.decision)).toBe('refuse|below_similarity_floor|0.03');
    const today = await rank(OFF_ENV, { fusedHits: withoutFallback(hits) });
    expect(off.out.decision).toEqual(today.out.decision);
    expect(off.refusal).toEqual(today.refusal);
    expect(off.refusal?.counts ?? {}).not.toHaveProperty('floor_history_fallback_candidates');
  });

  it('the largest value wins: standalone 0.70 over fallback 0.40, and a translated 0.80 under revision 1', async () => {
    const plain = await rank(ON_ENV, { fusedHits: [row('c0', { similarity: 0.7, standalone: 0.7, fallback: 0.4 })] });
    expect(plain.out.decision.topScore).toBe(0.7);
    const both = await rank(
      { ...ON_ENV, RAG_REFUSAL_FLOOR_TRANSLATED: 'true' },
      { fusedHits: [row('c0', { similarity: 0.7, standalone: 0.7, fallback: 0.4, translated: 0.8 })], queryPlan: plan({ translated: true }) },
    );
    expect(both.out.decision.topScore).toBe(0.8);
    const fallbackWins = await rank(
      { ...ON_ENV, RAG_REFUSAL_FLOOR_TRANSLATED: 'true' },
      { fusedHits: [row('c0', { similarity: 0.1, standalone: 0.1, fallback: 0.9, translated: 0.8 })], queryPlan: plan({ translated: true }) },
    );
    expect(fallbackWins.out.decision.topScore).toBe(0.9);
  });

  it('switch effective without a history_fallback variant: record, counts and rows deep-equal the switch-off result', async () => {
    const queryPlan = plan({ fallback: false });
    const hits = [row('c0', { similarity: 0.3, standalone: 0.3, fallback: 0.9 })];
    const on = await rank(ON_ENV, { fusedHits: hits, queryPlan });
    const off = await rank(OFF_ENV, { fusedHits: hits, queryPlan });
    expect(on.out.decision).toEqual(off.out.decision);
    expect(on.refusal).toEqual(off.refusal);
    expect(on.out.preRefusalHits).toEqual(off.out.preRefusalHits);
    expect(on.out.preRefusalHits.every((entry) => !('floorSimilarity' in entry))).toBe(true);
  });

  it('a hit whose only high similarity is under a HyDE or expanded variant still refuses with the switch effective', async () => {
    const queryPlan = plan({ hyde: true, expanded: true });
    const variants = planToVariants(queryPlan);
    const hydeIndex = variants.findIndex((variant) => variant.kind === 'hyde');
    const expandedIndex = variants.findIndex((variant) => variant.kind === 'expanded');
    expect(variants.some((variant) => variant.kind === 'history_fallback')).toBe(true);
    const hits = [
      row('c0', { ranks: { [`dense:${hydeIndex}`]: 1 }, similarity: 0.95, standalone: 0.1 }),
      row('c1', { ranks: { [`dense:${expandedIndex}`]: 1 }, similarity: 0.94, standalone: 0 }),
    ];
    const { out, refusal } = await rank(ON_ENV, { fusedHits: hits, queryPlan, variants });
    expect(summary(out.decision)).toBe('refuse|below_similarity_floor|0.1');
    expect(out.survivors).toEqual([]);
    expect(refusal?.counts?.floor_history_fallback_candidates).toBe(0);
  });

  it('legacy_rule: the candidate similarity is the larger value; terms, image test and pool members are unchanged', async () => {
    const hits = [row('c0', { similarity: 0.5, standalone: 0.2, fallback: 0.71 })];
    const on = await rank({ ...ON_ENV, ...LEGACY }, { fusedHits: hits });
    const off = await rank({ ...OFF_ENV, ...LEGACY }, { fusedHits: withoutFallback(hits) });
    expect(summary(off.out.decision)).toBe('refuse|below_similarity_floor|0.2');
    expect(summary(on.out.decision)).toBe('answer|above_similarity_floor|0.71');
    const pool = (detail: string | undefined) => detail?.match(/pool=\d+/u)?.[0];
    expect(pool(off.refusal?.detail)).toBe('pool=1');
    expect(pool(on.refusal?.detail)).toBe(pool(off.refusal?.detail));
  });

  it('legacy_rule limit: a member at or below the keep floor holding only a term of the previous question still refuses', async () => {
    const hits = [row('c0', { similarity: 0.5, standalone: 0.2, fallback: 0.5, content: 'The brolvent quillon gauge is serviced weekly.' })];
    const on = await rank({ ...ON_ENV, ...LEGACY }, { fusedHits: hits });
    const off = await rank({ ...OFF_ENV, ...LEGACY }, { fusedHits: hits });
    expect(summary(on.out.decision)).toBe('refuse|below_similarity_floor|0.5');
    expect(summary(off.out.decision)).toBe('refuse|below_similarity_floor|0.2');
    expect({ ...on.out.decision, topScore: null }).toEqual({ ...off.out.decision, topScore: null });
  });

  it('legacy_rule limit: a term of the bare follow-up keeps the member in both switch states (query_term_match)', async () => {
    const hits = [row('c0', { similarity: 0.5, standalone: 0.2, fallback: 0.5, content: 'The gauge rests during the cold season.' })];
    const on = await rank({ ...ON_ENV, ...LEGACY }, { fusedHits: hits });
    const off = await rank({ ...OFF_ENV, ...LEGACY }, { fusedHits: hits });
    expect(on.out.decision.reason).toBe('query_term_match');
    expect(off.out.decision.reason).toBe('query_term_match');
  });

  it('legacy_rule limit: a chunk only the history_fallback dense leg returned is not a pool member (empty-pool refusal)', async () => {
    const variants = planToVariants(plan());
    const fallbackIndex = variants.findIndex((variant) => variant.kind === 'history_fallback');
    const hits = [row('c0', { ranks: { [`dense:${fallbackIndex}`]: 1 }, similarity: 0.9, standalone: 0, fallback: 0.9 })];
    const on = await rank({ ...ON_ENV, ...LEGACY }, { fusedHits: hits, variants });
    const off = await rank({ ...OFF_ENV, ...LEGACY }, { fusedHits: hits, variants });
    expect(on.out.decision.decision).toBe('refuse');
    expect(on.out.decision).toEqual(off.out.decision);
    expect(on.refusal?.detail).toEqual(off.refusal?.detail);
  });

  it('calibrated rerank gate: when decideRefusal decides, the record and the stage record are unchanged by the switch', async () => {
    gateMock.record = {
      decision: 'refuse',
      basis: 'rerank_threshold',
      reason: 'below_threshold',
      topScore: 0.1,
      threshold: 0.3,
      cellKey: 'synthetic|cell',
    } as RefusalRecord;
    const hits = [row('c0', { similarity: 0.03, standalone: 0.03, fallback: 0.9 })];
    const on = await rank(ON_ENV, { fusedHits: hits });
    const off = await rank(OFF_ENV, { fusedHits: withoutFallback(hits) });
    expect(on.out.decision).toEqual(gateMock.record);
    expect(on.out.decision).toEqual(off.out.decision);
    expect(on.refusal).toEqual(off.refusal);
  });

  it('identifier match: the record topScore is the larger value and the decision is unchanged', async () => {
    const identifiers = { askedNorms: ['qg7100'], patterns: [], filteredBy: { norms: ['qg7100'], spellings: ['QG-7100'] } };
    const hits = [row('c0', { similarity: 0.2, standalone: 0.2, fallback: 0.6, content: 'Firmware 2.1 supports the QG-7100.' })];
    const on = await rank(ON_ENV, { fusedHits: hits, identifiers });
    const off = await rank(OFF_ENV, { fusedHits: withoutFallback(hits), identifiers });
    expect(summary(off.out.decision)).toBe(`answer|${IDENTIFIER_MATCH_REASON}|0.2`);
    expect(summary(on.out.decision)).toBe(`answer|${IDENTIFIER_MATCH_REASON}|0.6`);
  });

  it('voice profile with the switch effective and a fallback variant: no fallback value is read and no count is recorded', async () => {
    const hits = [row('c0', { similarity: 0.03, standalone: 0.03, fallback: 0.9 })];
    const on = await rank(ON_ENV, { fusedHits: hits, profile: 'voice' });
    const off = await rank(OFF_ENV, { fusedHits: hits, profile: 'voice' });
    expect(on.out.decision.decision).toBe('refuse');
    expect(on.out.decision).toEqual(off.out.decision);
    expect(on.refusal).toEqual(off.refusal);
    expect(on.refusal?.counts ?? {}).not.toHaveProperty('floor_history_fallback_candidates');
    expect(on.out.preRefusalHits.every((entry) => !('floorSimilarity' in entry))).toBe(true);
  });

  it('invariant: floorSimilarity with the fourth parameter false equals its three-parameter result', () => {
    const rows = [
      row('a', { similarity: 0.4 }),
      row('b', { similarity: 0.4, standalone: 0.2 }),
      row('c', { similarity: 0.4, standalone: 0.2, translated: 0.6 }),
      row('d', { similarity: 0.4, standalone: 0.2, fallback: 0.9 }),
      row('e', { similarity: 0.4, standalone: 0.7, translated: 0.6, fallback: 0.9 }),
    ];
    for (const entry of rows) {
      for (const standalone of [false, true]) {
        for (const translated of [false, true]) {
          expect(floorSimilarity(entry, standalone, translated, false)).toBe(floorSimilarity(entry, standalone, translated));
        }
      }
    }
  });

  it('count: floor_history_fallback_candidates equals the rows whose floor value came from the fallback variant', async () => {
    const hits = [
      row('c0', { similarity: 0.03, standalone: 0.03, fallback: 0.71 }),
      row('c1', { ranks: { 'dense:0': 2 }, similarity: 0.6, standalone: 0.6, fallback: 0.2 }),
      row('c2', { ranks: { 'dense:0': 3 }, similarity: 0.4, standalone: 0.4 }),
      row('c3', { ranks: { 'dense:0': 4 }, similarity: 0.1, standalone: 0.1, fallback: 0.3 }),
    ];
    expect(historyFallbackFloorCount(hits, false)).toBe(2);
    const { refusal } = await rank(ON_ENV, { fusedHits: hits });
    expect(refusal?.counts?.floor_history_fallback_candidates).toBe(2);
    const none = await rank(ON_ENV, { fusedHits: hits, queryPlan: plan({ fallback: false }) });
    expect(none.refusal?.counts ?? {}).not.toHaveProperty('floor_history_fallback_candidates');
  });

  it('trace: each candidate carries floorSimilarity only on a request that tracks the fallback', async () => {
    const hits = [
      row('c0', { similarity: 0.03, standalone: 0.03, fallback: 0.71 }),
      row('c1', { ranks: { 'dense:0': 2 }, similarity: 0.6, standalone: 0.6 }),
    ];
    const on = await rank(ON_ENV, { fusedHits: hits });
    expect(on.out.preRefusalHits.map((entry) => entry.floorSimilarity)).toEqual([0.71, 0.6]);
    const off = await rank(OFF_ENV, { fusedHits: hits });
    expect(off.out.preRefusalHits.every((entry) => !('floorSimilarity' in entry))).toBe(true);
  });

  it('no console line and no stage record holds the fallback text or either question', async () => {
    const lines: string[] = [];
    for (const level of ['log', 'warn', 'error', 'info', 'debug'] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        lines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
      });
    }
    const { collector } = await rank(ON_ENV, { fusedHits: [row('c0', { similarity: 0.03, standalone: 0.03, fallback: 0.71 })] });
    const recorded = JSON.stringify({ stages: collector.stages(), lines });
    for (const text of [FALLBACK, PREVIOUS, FOLLOW_UP]) expect(recorded.includes(text)).toBe(false);
  });
});
