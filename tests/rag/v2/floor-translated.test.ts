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
import { IDENTIFIER_MATCH_REASON, runRankStages, type RankStagesInput } from '@/lib/rag/v2/stages/rank';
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
const ORIGINAL = 'How does the sample relay report its status?';
const TRANSLATED_TEXT = 'Synthetic rendering of the relay status question';
const HYDE = 'A synthetic passage that reads like an answer about the relay.';
const EXPANDED = 'relay status report signal';

const BASE_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_REFUSAL_THRESHOLD: 'false', RAG_QUERY_LAYER: 'true', RAG_QUERY_TRANSLATE: 'true' };
const ON_ENV = { ...BASE_ENV, RAG_REFUSAL_FLOOR_TRANSLATED: 'true' };
const OFF_ENV = { ...BASE_ENV, RAG_REFUSAL_FLOOR_TRANSLATED: 'false' };

function gate(transforms: string[]): GateResult {
  return { rewrite: true, transforms, reasons: ['language'], lang: 'en', protectedTokens: [] } as unknown as GateResult;
}

function plan(options: { translated?: boolean; hyde?: boolean; expanded?: boolean } = {}): QueryPlan {
  const translated = options.translated ?? true;
  return buildQueryPlan({
    original: ORIGINAL,
    gate: gate([...(translated ? ['translate'] : []), ...(options.hyde ? ['hyde'] : []), ...(options.expanded ? ['expand'] : [])]),
    framework: 'llamaindex',
    ...(translated ? { translated: [{ text: TRANSLATED_TEXT, language: 'it' as QueryPlan['language'] }] } : {}),
    ...(options.expanded ? { expanded: [EXPANDED] } : {}),
    ...(options.hyde ? { hyde: { text: HYDE, protectedOk: true } } : {}),
  });
}

function row(
  chunkId: string,
  options: { ranks?: Record<string, number>; similarity: number; standalone?: number; translated?: number; content?: string },
): FusedHit {
  return {
    hit: hit(chunkId, {
      documentId: `doc-${chunkId}`,
      similarity: options.similarity,
      content: options.content ?? `body ${chunkId}`,
      language: 'en',
    }),
    score: 0.01,
    ranks: options.ranks ?? { 'dense:0': 1 },
    ...(options.standalone !== undefined ? { standaloneSimilarity: options.standalone } : {}),
    ...(options.translated !== undefined ? { translatedSimilarity: options.translated } : {}),
  } as FusedHit;
}

function withoutTranslated(rows: FusedHit[]): FusedHit[] {
  return rows.map((entry) => {
    const { translatedSimilarity: _dropped, ...rest } = entry as FusedHit & { translatedSimilarity?: number };
    return rest;
  });
}

async function rank(env: Record<string, string>, over: Partial<RankStagesInput> & { fusedHits: FusedHit[] }) {
  uninstallDeps();
  installDeps({ ragEnv: () => env });
  resetRagConfigForTests();
  const signal = new AbortController().signal;
  const collector = createTraceCollector({ profile: 'eval', tenantKey: 's:default' });
  const queryPlan = 'queryPlan' in over ? over.queryPlan : plan();
  const variants: QueryVariant[] | undefined = 'variants' in over ? over.variants : queryPlan ? planToVariants(queryPlan) : undefined;
  const out = await runRankStages({
    input: { scope, query: ORIGINAL, profile: 'eval', signal },
    config: loadRagConfig(env),
    profile: 'eval',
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

describe('refusal floor with the translated-variant value (Phase 6 D-06 revision 1)', () => {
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

  it('switch effective: standalone 0.03 and translated 0.71 above the 0.65 floor answers with topScore 0.71', async () => {
    const { out } = await rank(ON_ENV, { fusedHits: [row('c0', { similarity: 0.03, standalone: 0.03, translated: 0.71 })] });
    expect(out.decision.decision).toBe('answer');
    expect(out.decision.reason).toBe('above_similarity_floor');
    expect(out.decision.topScore).toBe(0.71);
    expect(out.decision.threshold).toBe(0.65);
  });

  it('switch off: the same hit refuses with topScore 0.03, the record of today', async () => {
    const hits = [row('c0', { similarity: 0.03, standalone: 0.03, translated: 0.71 })];
    const off = await rank(OFF_ENV, { fusedHits: hits });
    expect(summary(off.out.decision)).toBe('refuse|below_similarity_floor|0.03');
    const today = await rank(OFF_ENV, { fusedHits: withoutTranslated(hits) });
    expect(off.out.decision).toEqual(today.out.decision);
    expect(off.refusal).toEqual(today.refusal);
  });

  it('switch effective: the larger value wins when the standalone similarity is higher', async () => {
    const { out } = await rank(ON_ENV, { fusedHits: [row('c0', { similarity: 0.7, standalone: 0.7, translated: 0.4 })] });
    expect(out.decision.topScore).toBe(0.7);
  });

  it('switch effective without a translated variant in the plan: the record equals the switch-off record', async () => {
    setEvalScoreCalibration({ context_threshold: 0.65, context_threshold_translated: 0.5 });
    const queryPlan = plan({ translated: false });
    const hits = [row('c0', { similarity: 0.55, standalone: 0.55 })];
    const on = await rank(ON_ENV, { fusedHits: hits, queryPlan });
    const off = await rank(OFF_ENV, { fusedHits: hits, queryPlan });
    expect(on.out.decision.threshold).toBe(0.65);
    expect(on.out.decision).toEqual(off.out.decision);
  });

  it('switch effective with the query layer off for the request (no plan): the floor reads the hit similarity as today', async () => {
    const hits = [row('c0', { similarity: 0.3, translated: 0.9 })];
    const on = await rank(ON_ENV, { fusedHits: hits, queryPlan: null, variants: undefined });
    const off = await rank(OFF_ENV, { fusedHits: withoutTranslated(hits), queryPlan: null, variants: undefined });
    expect(summary(on.out.decision)).toBe('refuse|below_similarity_floor|0.3');
    expect(on.out.decision).toEqual(off.out.decision);
    expect(on.refusal).toEqual(off.refusal);
  });

  it('a hit whose only high similarity comes from a HyDE or expanded variant still refuses', async () => {
    const queryPlan = plan({ hyde: true, expanded: true });
    const variants = planToVariants(queryPlan);
    const hydeIndex = variants.findIndex((variant) => variant.kind === 'hyde');
    const expandedIndex = variants.findIndex((variant) => variant.kind === 'expanded');
    const hits = [
      row('c0', { ranks: { [`dense:${hydeIndex}`]: 1 }, similarity: 0.95, standalone: 0.1 }),
      row('c1', { ranks: { [`dense:${expandedIndex}`]: 1 }, similarity: 0.94, standalone: 0 }),
    ];
    const { out } = await rank(ON_ENV, { fusedHits: hits, queryPlan, variants });
    expect(summary(out.decision)).toBe('refuse|below_similarity_floor|0.1');
    expect(out.survivors).toEqual([]);
  });

  it('legacy_rule: the candidate similarity is the larger value; pool members are unchanged', async () => {
    const env = { RAG_REFUSAL_FLOOR: 'legacy_rule' };
    const hits = [row('c0', { similarity: 0.5, standalone: 0.3, translated: 0.71 })];
    const on = await rank({ ...ON_ENV, ...env }, { fusedHits: hits });
    const off = await rank({ ...OFF_ENV, ...env }, { fusedHits: withoutTranslated(hits) });
    expect(summary(off.out.decision)).toBe('refuse|below_similarity_floor|0.3');
    expect(summary(on.out.decision)).toBe('answer|above_similarity_floor|0.71');
    const pool = (detail: string | undefined) => detail?.match(/pool=\d+/u)?.[0];
    expect(pool(off.refusal?.detail)).toBe('pool=1');
    expect(pool(on.refusal?.detail)).toBe(pool(off.refusal?.detail));
  });

  it('identifier match: the record topScore is the larger value and the decision is unchanged', async () => {
    const identifiers = { askedNorms: ['xr5100'], patterns: [], filteredBy: { norms: ['xr5100'], spellings: ['XR-5100'] } };
    const hits = [row('c0', { similarity: 0.2, standalone: 0.2, translated: 0.6, content: 'Firmware 2.1 supports the XR-5100.' })];
    const on = await rank(ON_ENV, { fusedHits: hits, identifiers });
    const off = await rank(OFF_ENV, { fusedHits: withoutTranslated(hits), identifiers });
    expect(summary(off.out.decision)).toBe(`answer|${IDENTIFIER_MATCH_REASON}|0.2`);
    expect(summary(on.out.decision)).toBe(`answer|${IDENTIFIER_MATCH_REASON}|0.6`);
  });

  it('threshold: a valid context_threshold_translated is the floor with a translated variant and the switch effective', async () => {
    setEvalScoreCalibration({ context_threshold: 0.65, context_threshold_translated: 0.5 });
    const { out } = await rank(ON_ENV, { fusedHits: [row('c0', { similarity: 0.03, standalone: 0.03, translated: 0.55 })] });
    expect(out.decision.threshold).toBe(0.5);
    expect(out.decision.decision).toBe('answer');
  });

  it('threshold: an invalid or absent context_threshold_translated falls back to context_threshold', async () => {
    const hits = [row('c0', { similarity: 0.03, standalone: 0.03, translated: 0.55 })];
    const calibrations: Record<string, number>[] = [
      { context_threshold: 0.65, context_threshold_translated: 1.5 },
      { context_threshold: 0.65, context_threshold_translated: 0 },
      { context_threshold: 0.65 },
    ];
    for (const calibration of calibrations) {
      setEvalScoreCalibration(calibration);
      const { out } = await rank(ON_ENV, { fusedHits: hits });
      expect(out.decision.threshold).toBe(0.65);
      expect(out.decision.decision).toBe('refuse');
    }
  });

  it('threshold: with the switch off the floor is context_threshold whatever the translated key holds', async () => {
    setEvalScoreCalibration({ context_threshold: 0.65, context_threshold_translated: 0.5 });
    const { out } = await rank(OFF_ENV, { fusedHits: [row('c0', { similarity: 0.55, standalone: 0.55, translated: 0.55 })] });
    expect(out.decision.threshold).toBe(0.65);
    expect(out.decision.decision).toBe('refuse');
  });

  it('the calibrated rerank gate: when decideRefusal decides, the record and the stage record are unchanged by the switch', async () => {
    gateMock.record = { decision: 'refuse', basis: 'rerank_threshold', reason: 'below_threshold', topScore: 0.1, threshold: 0.3, cellKey: 'synthetic|cell' } as RefusalRecord;
    const hits = [row('c0', { similarity: 0.03, standalone: 0.03, translated: 0.71 })];
    const on = await rank(ON_ENV, { fusedHits: hits });
    const off = await rank(OFF_ENV, { fusedHits: withoutTranslated(hits) });
    expect(on.out.decision).toEqual(gateMock.record);
    expect(on.out.decision).toEqual(off.out.decision);
    expect(on.refusal).toEqual(off.refusal);
  });

  it('refusal stage record, switch effective: counts floor_translated_candidates and names the threshold key', async () => {
    setEvalScoreCalibration({ context_threshold: 0.65, context_threshold_translated: 0.5 });
    const hits = [
      row('c0', { similarity: 0.03, standalone: 0.03, translated: 0.71 }),
      row('c1', { ranks: { 'dense:0': 2 }, similarity: 0.6, standalone: 0.6, translated: 0.2 }),
      row('c2', { ranks: { 'dense:0': 3 }, similarity: 0.4, standalone: 0.4 }),
    ];
    const { refusal } = await rank(ON_ENV, { fusedHits: hits });
    expect(refusal?.counts?.floor_translated_candidates).toBe(1);
    expect(refusal?.attributes?.floor_threshold_key).toBe('context_threshold_translated');
    const noKey = await rank(ON_ENV, { fusedHits: hits, queryPlan: plan({ translated: false }) });
    expect(noKey.refusal?.attributes?.floor_threshold_key).toBe('context_threshold');
  });

  it('refusal stage record, switch off: deep-equals the record of today, with no new count or attribute', async () => {
    const hits = [row('c0', { similarity: 0.03, standalone: 0.03, translated: 0.71 })];
    const off = await rank(OFF_ENV, { fusedHits: hits });
    const today = await rank(OFF_ENV, { fusedHits: withoutTranslated(hits) });
    expect(off.refusal).toEqual(today.refusal);
    expect(off.refusal?.counts ?? {}).not.toHaveProperty('floor_translated_candidates');
    expect('attributes' in (off.refusal ?? {})).toBe(false);
  });
});
