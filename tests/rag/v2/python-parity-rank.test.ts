import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { resetRagDepsForTests } from '@/lib/rag/deps';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { decideRefusal, type ThresholdCell } from '@/lib/rag/refusal/gate';
import { resetEvalScoreCalibration, setEvalScoreCalibration, similarityFloor } from '@/lib/rag/refusal/floor';
import type { RefusalRecord } from '@/lib/rag/refusal/types';
import { resetRerankerFactoryForTests, setAutoNoKeyFallbackForTests } from '@/lib/rag/rerank/select';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, QueryVariant } from '@/lib/rag/types';
import { toRankedHit, type RetrievalCoreHit } from '@/lib/rag/v2/python-core';
import {
  floorSimilarity,
  hitHasImage,
  pythonRankPlan,
  runRankStages,
  translatedFloorCount,
  type RankPlanInput,
} from '@/lib/rag/v2/stages/rank';
import { installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

// Plan 08-22 Task 2 (D-06, D-23): shared vectors for rag_sidecar.retrieval.refusal, jsnum.to_fixed and core.run_rank. Inputs are
// hand-written; `expected` is written only here, with UPDATE_PARITY_VECTORS=1, from decideRefusal, similarityFloor, floorSimilarity,
// translatedFloorCount, hitHasImage, pythonRankPlan + runRankStages and Number.prototype.toFixed.
// rag-sidecar/tests/test_retrieval_rank.py runs the same file against the Python port.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const VECTOR_FILE = path.join(ROOT, 'tests', 'fixtures', 'python-parity', 'rank.json');
const RECORD = process.env.UPDATE_PARITY_VECTORS === '1';
const NEG_ZERO = '__NEGATIVE_ZERO__';

type Json = unknown;
interface Case { name: string; input: Record<string, Json>; expected: Json | null }
type Section = 'refusal_gate' | 'similarity_floor' | 'floor_similarity' | 'has_image' | 'rank_stage' | 'to_fixed';
type VectorFile = Record<Section, Case[]>;

const vectors = JSON.parse(fs.readFileSync(VECTOR_FILE, 'utf8')) as VectorFile;
const recorded: Partial<VectorFile> = {};

function wireRecord(record: RefusalRecord) {
  return {
    decision: record.decision,
    basis: record.basis,
    reason: record.reason,
    top_score: record.topScore,
    threshold: record.threshold,
    cell_key: record.cellKey,
  };
}

function check(section: Section, testCase: Case, actual: Json): void {
  if (RECORD) {
    (recorded[section] ??= []).push({ name: testCase.name, input: testCase.input, expected: actual });
    return;
  }
  expect(testCase.expected, `${testCase.name} has no expected value; rerun with UPDATE_PARITY_VECTORS=1`).not.toBeNull();
  expect(JSON.parse(JSON.stringify(actual))).toStrictEqual(testCase.expected);
}

interface HitSpec {
  chunk_id: string;
  similarity: number | null;
  standalone_similarity?: number | null;
  translated_similarity?: number;
  metadata?: Record<string, unknown>;
  filename?: string;
  language?: string | null;
}

/** The wire fused hit a spec stands for; test_retrieval_rank.py builds the same dict. */
function wireHit(spec: HitSpec, index: number) {
  const hit: RetrievalCoreHit = {
    rank: index + 1,
    chunk_id: spec.chunk_id,
    document_id: `d${index}`,
    parent_id: null,
    content: `body ${index}`,
    metadata: spec.metadata ?? {},
    chunk_index: 0,
    section_path: [],
    chunk_kind: null,
    similarity: spec.similarity,
    lexical_score: null,
    doc_type: null,
    language: spec.language ?? null,
    document: { filename: spec.filename ?? 'fixture.md', created_at: null, metadata: {}, content_preview: '' },
  } as RetrievalCoreHit;
  return { hit, score: 1 / (60 + index + 1), ranks: { 'dense:0': index + 1 } };
}

function fusedHit(spec: HitSpec, index: number): FusedHit {
  const wire = wireHit(spec, index);
  return {
    hit: toRankedHit(wire.hit),
    score: wire.score,
    ranks: wire.ranks,
    ...(spec.standalone_similarity !== undefined ? { standaloneSimilarity: spec.standalone_similarity ?? undefined } : {}),
    ...(spec.translated_similarity !== undefined ? { translatedSimilarity: spec.translated_similarity } : {}),
  } as FusedHit;
}

let env: Record<string, string> = {};

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetRerankerFactoryForTests();
  resetEvalScoreCalibration();
  env = {};
  installDeps({ ragEnv: () => env });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRerankerFactoryForTests();
  resetEvalScoreCalibration();
  resetRagDepsForTests();
  resetRagConfigForTests();
  vi.restoreAllMocks();
});

afterAll(() => {
  if (!RECORD) return;
  const out: Record<string, Case[]> = {};
  for (const section of Object.keys(vectors) as Section[]) out[section] = recorded[section] ?? [];
  const text = `${JSON.stringify(out, null, 2)}\n`.replaceAll(`"${NEG_ZERO}"`, '-0.0');
  fs.writeFileSync(VECTOR_FILE, text);
});

describe('refusal_gate: decideRefusal', () => {
  it.each(vectors.refusal_gate.map((c) => [c.name, c] as const))('%s', (_name, testCase) => {
    const i = testCase.input as {
      enabled: boolean;
      profile: Profile;
      reranker: { id: string; model: string; score_semantics: string } | null;
      rerank_status: string;
      reranked: Array<{ score: number | null; language: string | null }>;
      query_language: string | null;
      cells: ThresholdCell[];
      versions: { lexical: number; rerank_text: number };
      rag_mode: string | null;
    };
    const record = decideRefusal({
      enabled: i.enabled,
      profile: i.profile,
      reranker: i.reranker ? ({ id: i.reranker.id, model: i.reranker.model, scoreSemantics: i.reranker.score_semantics } as never) : null,
      rerankStatus: i.rerank_status,
      reranked: i.reranked as never,
      queryLanguage: i.query_language as never,
      cells: new Map(i.cells.map((cell) => [cell.key, cell])),
      versions: { lexical: i.versions.lexical, rerankText: i.versions.rerank_text },
      ...(i.rag_mode !== null ? { ragMode: i.rag_mode as never } : {}),
    });
    check('refusal_gate', testCase, wireRecord(record));
  });
});

describe('similarity_floor: similarityFloor', () => {
  it.each(vectors.similarity_floor.map((c) => [c.name, c] as const))('%s', (_name, testCase) => {
    const i = testCase.input as { candidates: Array<{ similarity: number | null; has_image: boolean }>; floors: { text: number; image: number } };
    const record = similarityFloor({
      candidates: i.candidates.map((c) => ({ similarity: c.similarity, hasImage: c.has_image })) as never,
      floors: i.floors,
    });
    check('similarity_floor', testCase, wireRecord(record));
  });
});

describe('floor_similarity: floorSimilarity and translatedFloorCount', () => {
  it.each(vectors.floor_similarity.map((c) => [c.name, c] as const))('%s', (_name, testCase) => {
    const i = testCase.input as {
      op: 'floor' | 'count';
      similarity?: number | null;
      standalone_similarity?: number | null;
      translated_similarity?: number;
      standalone?: boolean;
      translated?: boolean;
      rows?: Array<{ standalone_similarity?: number | null; translated_similarity?: number }>;
    };
    if (i.op === 'count') {
      const rows = (i.rows ?? []).map((row, index) => fusedHit({ chunk_id: `c${index}`, similarity: null, ...row }, index));
      check('floor_similarity', testCase, { value: translatedFloorCount(rows) });
      return;
    }
    const row = fusedHit(
      {
        chunk_id: 'c0',
        similarity: i.similarity ?? null,
        ...(i.standalone_similarity !== undefined ? { standalone_similarity: i.standalone_similarity } : {}),
        ...(i.translated_similarity !== undefined ? { translated_similarity: i.translated_similarity } : {}),
      },
      0,
    );
    check('floor_similarity', testCase, { value: floorSimilarity(row, i.standalone === true, i.translated === true) });
  });
});

describe('has_image: hitHasImage', () => {
  it.each(vectors.has_image.map((c) => [c.name, c] as const))('%s', (_name, testCase) => {
    const i = testCase.input as { metadata: Record<string, unknown>; filename: string };
    const row = fusedHit({ chunk_id: 'c0', similarity: null, metadata: i.metadata, filename: i.filename }, 0);
    check('has_image', testCase, hitHasImage(row.hit));
  });
});

describe('to_fixed: Number.prototype.toFixed', () => {
  it.each(vectors.to_fixed.map((c) => [c.name, c] as const))('%s', (_name, testCase) => {
    const i = testCase.input as { value: number; digits: number };
    const input = Object.is(i.value, -0) ? { ...i, value: NEG_ZERO } : i;
    check('to_fixed', { ...testCase, input }, i.value.toFixed(i.digits));
  });
});

const scope = mintScope('single', null, null);

function untimed(record: { name: string; status: string; reason?: string; candidates_in: number | null; candidates_out: number | null; detail?: string; counts?: Record<string, number> }) {
  return {
    name: record.name,
    status: record.status,
    reason: record.reason ?? null,
    candidates_in: record.candidates_in,
    candidates_out: record.candidates_out,
    detail: record.detail ?? null,
    counts: record.counts ?? null,
  };
}

describe('rank_stage: pythonRankPlan and runRankStages', () => {
  it.each(vectors.rank_stage.map((c) => [c.name, c] as const))('%s', async (_name, testCase) => {
    const i = testCase.input as {
      env: Record<string, string>;
      profile: Profile;
      rag_mode: string | null;
      query_language: string | null;
      query_plan: unknown;
      variants: QueryVariant[] | null;
      calibration: Record<string, number> | null;
      options: Record<string, unknown>;
      test_hooks: { auto_no_key_fallback?: 'local_bm25' | 'none' } | null;
      hits: HitSpec[];
      coverage: { enabled: boolean; topK: number } | null;
    };
    env = { ...i.env };
    if (i.test_hooks?.auto_no_key_fallback) setAutoNoKeyFallbackForTests(i.test_hooks.auto_no_key_fallback);
    setEvalScoreCalibration(i.calibration);
    const base: RankPlanInput = {
      input: {
        scope,
        query: 'neutral sample question',
        profile: i.profile,
        signal: new AbortController().signal,
        options: { ...i.options, ...(i.rag_mode !== null ? { ragMode: i.rag_mode } : {}) },
      },
      config: loadRagConfig(env),
      profile: i.profile,
      embedding: { vector: [0.1], profile: null },
      queryLanguage: i.query_language,
      ...(i.query_plan ? { queryPlan: i.query_plan as never } : {}),
      ...(i.variants ? { variants: i.variants } : {}),
      ...(i.coverage ? { coverage: i.coverage } : {}),
    } as RankPlanInput;
    const decision = pythonRankPlan(base);
    const collector = createTraceCollector({ profile: i.profile, tenantKey: 's:default' });
    const out = await runRankStages({
      ...base,
      fusedHits: i.hits.map(fusedHit),
      referenced: null,
      signal: new AbortController().signal,
      collector,
    } as never);
    const stages = collector
      .stages()
      .filter((stage) => stage.name === 'rerank' || stage.name === 'refusal')
      .map((stage) => untimed(stage as never));
    check('rank_stage', testCase, {
      decision:
        decision.kind === 'python'
          ? {
              kind: 'python',
              plan: decision.plan.wire,
              rerank_output: decision.plan.rerankOutput,
              floor_key: decision.plan.floorKey,
              translated_floor: decision.plan.translatedFloor,
            }
          : { kind: 'ts', code: decision.code },
      stages,
      refusal: { decision: wireRecord(out.decision), gate: wireRecord(out.gate) },
      survivors: out.survivors.map((row) => row.hit.chunkId),
    });
  });
});
