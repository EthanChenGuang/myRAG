import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { createPgvectorBackend } from '@/lib/rag/backend/pgvector';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { mintScope } from '@/lib/rag/tenant/scope';
import { rrf, type FusedHit, type RankedList } from '@/lib/rag/fusion/rrf';
import { dedupeAndCap, type DedupeResult } from '@/lib/rag/fusion/dedupe';
import { listsFromLegs } from '@/lib/rag/v2/port';
import type { BackendLegs, BackendSearchRequest, RankedHit, RetrievalBackend } from '@/lib/rag/backend/types';
import type { RetrievalParams } from '@/lib/rag-eval/contracts.generated';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { anchorToStandalone } from '@/lib/rag/fusion/anchor';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { QueryVariant } from '@/lib/rag/types';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { runSearchStages, withTranslatedSimilarity } from '@/lib/rag/v2/stages/search';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

// D-33: shared vectors for rag_sidecar.retrieval.fusion. Inputs are hand-written; `expected` is written only here, with
// UPDATE_PARITY_VECTORS=1, from the TS functions. Scores are compared exactly (D-16): no tolerance anywhere.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const VECTOR_DIR = path.join(ROOT, 'tests', 'fixtures', 'python-parity');
const RECORD = process.env.UPDATE_PARITY_VECTORS === '1';

interface WireHitInput {
  chunk_id: string;
  document_id: string;
  rank: number;
  parent_id: string | null;
  content?: string;
  similarity?: number | null;
}

interface Case<I> {
  name: string;
  input: I;
  expected: unknown;
}

type RrfInput =
  | { op: 'rrf'; lists: Array<{ id: string; weight: number; hits: WireHitInput[] }>; k?: number }
  | {
      op: 'lists_from_legs';
      index: number;
      dense: WireHitInput[];
      lexical: WireHitInput[];
      params: { leg_weight_dense: number; leg_weight_lexical: number };
      dense_factor?: number;
    }
  | {
      op: 'fuse_variants';
      k: number;
      params: { leg_weight_dense: number; leg_weight_lexical: number };
      variants: Array<{ index: number; dense: WireHitInput[]; lexical: WireHitInput[]; dense_factor: number }>;
    };

type DedupeInput =
  | { op: 'dedupe_and_cap'; by_parent: boolean; cap: number; fused: Array<WireHitInput & { score: number }> }
  | { op: 'slice_cap'; cap: number; fused: Array<WireHitInput & { score: number }> };

interface LegsInput {
  rows: Record<string, unknown>[];
}

type FusedRowInput = WireHitInput & { score: number; ranks: Record<string, number> };
type VariantKind = QueryVariant['kind'];

type TrackingInput =
  | { op: 'anchor'; fused: FusedRowInput[]; anchor_order: string[] }
  | { op: 'translated_similarity'; fused: FusedRowInput[]; variants: Array<{ kind: VariantKind; dense: WireHitInput[] }> }
  | {
      op: 'fuse_tracked';
      k: number;
      params: { leg_weight_dense: number; leg_weight_lexical: number };
      track_translated: boolean;
      /** What Python receives for the same request (the TS side derives it from the kinds). */
      tracking: { standalone_index: number | null; translated_indexes: number[] };
      variants: Array<{ kind: VariantKind; dense: WireHitInput[]; lexical: WireHitInput[] }>;
    };

function readCases<I>(file: string): Array<Case<I>> {
  return (JSON.parse(fs.readFileSync(path.join(VECTOR_DIR, file), 'utf8')) as { cases: Array<Case<I>> }).cases;
}

function rankedHit(input: WireHitInput): RankedHit {
  return {
    rank: input.rank,
    chunkId: input.chunk_id,
    documentId: input.document_id,
    parentId: input.parent_id,
    content: input.content ?? '',
    metadata: {},
    chunkIndex: null,
    sectionPath: [],
    chunkKind: null,
    similarity: input.similarity ?? null,
    lexicalScore: null,
    docType: null,
    language: null,
    document: { filename: '', createdAt: null, metadata: {}, contentPreview: '' },
  };
}

function params(input: { leg_weight_dense: number; leg_weight_lexical: number }): RetrievalParams {
  return { leg_weights: { dense: input.leg_weight_dense, lexical: input.leg_weight_lexical, exact_id: 1 } } as unknown as RetrievalParams;
}

function fusedRow(row: FusedHit) {
  return { chunk_id: row.hit.chunkId, rank: row.hit.rank, content: row.hit.content, score: row.score, ranks: { ...row.ranks } };
}

function listRow(list: RankedList) {
  return { id: list.id, weight: list.weight, chunk_ids: list.hits.map((hit) => hit.chunkId) };
}

function dedupeRow(result: DedupeResult) {
  return {
    hits: result.hits.map((row) => ({ chunk_id: row.hit.chunkId, parent_id: row.hit.parentId, rank: row.hit.rank, score: row.score })),
    counts: { ...result.counts },
  };
}

/** The wire form of a RankedHit (rag_sidecar.retrieval.models.Hit, RetrievalCoreHit in v2/python-core.ts). */
function wireHit(hit: RankedHit) {
  return {
    rank: hit.rank,
    chunk_id: hit.chunkId,
    document_id: hit.documentId,
    parent_id: hit.parentId,
    content: hit.content,
    metadata: hit.metadata,
    chunk_index: hit.chunkIndex,
    section_path: hit.sectionPath,
    chunk_kind: hit.chunkKind,
    similarity: hit.similarity,
    lexical_score: hit.lexicalScore,
    doc_type: hit.docType,
    language: hit.language,
    document: {
      filename: hit.document.filename,
      created_at: hit.document.createdAt,
      metadata: hit.document.metadata,
      content_preview: hit.document.contentPreview,
    },
    ...(hit.dupClusterId !== undefined ? { dup_cluster_id: hit.dupClusterId } : {}),
    ...(hit.isCurrent !== undefined ? { is_current: hit.isCurrent } : {}),
    ...(hit.documentVersion !== undefined ? { document_version: hit.documentVersion } : {}),
  };
}

/**
 * sliceCap is module-private in v2/stages/search.ts; its own source text is transpiled and run here so the oracle stays the TS
 * function (it reads nothing outside its arguments).
 */
type SliceCap = (..._args: [FusedHit[], number]) => DedupeResult;

function loadSliceCap(): SliceCap {
  const text = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'rag', 'v2', 'stages', 'search.ts'), 'utf8');
  const match = /function sliceCap\([\s\S]*?\n}\n/.exec(text);
  if (!match) throw new Error('sliceCap not found in src/lib/rag/v2/stages/search.ts');
  const js = ts.transpileModule(`${match[0]}\nmodule.exports = sliceCap;\n`, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: undefined as unknown };
  new Function('module', js)(module);
  return module.exports as SliceCap;
}

const sliceCap = loadSliceCap();

function runRrfCase(input: RrfInput): unknown {
  if (input.op === 'rrf') {
    const lists = input.lists.map((list) => ({ id: list.id, weight: list.weight, hits: list.hits.map(rankedHit) }));
    return (input.k === undefined ? rrf(lists) : rrf(lists, input.k)).map(fusedRow);
  }
  if (input.op === 'lists_from_legs') {
    const lists = listsFromLegs(input.index, input.dense.map(rankedHit), input.lexical.map(rankedHit), params(input.params), input.dense_factor);
    return lists.map(listRow);
  }
  const lists = input.variants.flatMap((variant) =>
    listsFromLegs(variant.index, variant.dense.map(rankedHit), variant.lexical.map(rankedHit), params(input.params), variant.dense_factor),
  );
  return rrf(lists, input.k).map(fusedRow);
}

function runDedupeCase(input: DedupeInput): unknown {
  const fused: FusedHit[] = input.fused.map((row) => ({ hit: rankedHit(row), score: row.score, ranks: {} }));
  if (input.op === 'slice_cap') return dedupeRow(sliceCap(fused, input.cap));
  return dedupeRow(dedupeAndCap(fused, { byParent: input.by_parent, cap: input.cap }));
}

async function runLegsCase(input: LegsInput): Promise<unknown> {
  const rows = input.rows;
  const client: RpcClient = {
    rpc(): RpcRequest {
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          return Promise.resolve<RpcResponse>({ data: rows, error: null }).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  resetRagConfigForTests();
  const config = loadRagConfig({ RAG_PIPELINE: 'v2' });
  const legs = await createPgvectorBackend({ adminClient: () => client, getConfig: () => config, pgvectorVersion: () => null }).search({
    scope: mintScope('single', null, null),
    embeddingProfileId: 'openai-3-small-1536',
    denseVector: [0.1, 0.2, 0.3],
    lexicalTokens: ['term'],
    lexicalLanguages: null,
    access: { mode: 'off' },
    filters: { currentOnly: true },
    denseLimit: 5,
    lexicalLimit: 5,
    signal: new AbortController().signal,
  });
  return { dense: legs.dense.map(wireHit), lexical: legs.lexical.map(wireHit), dense_mode: legs.meta?.denseMode ?? null };
}

/** A fused row of tracking.json: chunk id, score, ranks and the two similarity members when set. */
function trackedRow(row: FusedHit) {
  return {
    chunk_id: row.hit.chunkId,
    score: row.score,
    ranks: { ...row.ranks },
    ...(row.standaloneSimilarity !== undefined ? { standalone_similarity: row.standaloneSimilarity } : {}),
    ...(row.translatedSimilarity !== undefined ? { translated_similarity: row.translatedSimilarity } : {}),
  };
}

function fusedFrom(rows: FusedRowInput[]): FusedHit[] {
  return rows.map((row) => ({ hit: rankedHit(row), score: row.score, ranks: { ...row.ranks } }));
}

function oneHot(index: number, length: number): number[] {
  return Array.from({ length }, (_value, position) => (position === index ? 1 : 0));
}

/** fuse_tracked: runSearchStages itself is the oracle, over a scripted backend that answers each variant's legs by its vector. */
async function runFuseTracked(input: Extract<TrackingInput, { op: 'fuse_tracked' }>): Promise<unknown> {
  const count = input.variants.length;
  const variants: QueryVariant[] = input.variants.map((variant, index) => ({
    text: `neutral sample variant ${index}`,
    language: 'en',
    kind: variant.kind,
    ...(variant.kind === 'sub_question' ? { subQuestionIndex: index } : {}),
  }));
  const backend: RetrievalBackend = {
    id: 'pgvector',
    async search(req: BackendSearchRequest): Promise<BackendLegs> {
      const index = req.denseVector?.indexOf(1) ?? -1;
      const legs = input.variants[index];
      if (!legs) throw new Error(`no scripted legs for vector ${index}`);
      return { dense: legs.dense.map(rankedHit), lexical: legs.lexical.map(rankedHit) };
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  const env = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false' };
  setRetrievalBackendForTests(backend);
  installDeps({ ragEnv: () => env });
  resetV2StartupForTests();
  try {
    await verifyV2Startup();
    resetRagConfigForTests();
    const loaded = loadRagConfig(env);
    const config = input.track_translated ? { ...loaded, v2: { ...loaded.v2, refusalFloorTranslated: true } } : loaded;
    const base = effectiveRetrievalParams('eval', config, null);
    const scope = mintScope('single', null, null);
    const signal = new AbortController().signal;
    const output = await runSearchStages({
      input: { scope, query: variants[0]!.text, profile: 'eval', signal },
      scope,
      config,
      profile: 'eval',
      params: {
        ...base,
        rrf_k: input.k,
        rerank_input_cap: 500,
        leg_weights: { dense: input.params.leg_weight_dense, lexical: input.params.leg_weight_lexical, exact_id: 1 },
      },
      embedding: { vector: oneHot(0, count), profile: null },
      variantEmbeddings: variants.map((_variant, index) => ({ vector: oneHot(index, count), profile: null })),
      variants,
      signal,
      collector: createTraceCollector({ profile: 'eval', tenantKey: 's:default' }),
      trackStandalone: true,
      ...(input.track_translated ? { trackTranslated: true } : {}),
    });
    return output.fusedHits.map(trackedRow);
  } finally {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
  }
}

async function runTrackingCase(input: TrackingInput): Promise<unknown> {
  if (input.op === 'anchor') return anchorToStandalone(fusedFrom(input.fused), input.anchor_order).map(trackedRow);
  if (input.op === 'translated_similarity') {
    const variants: QueryVariant[] = input.variants.map((variant, index) => ({ text: `neutral ${index}`, language: null, kind: variant.kind }));
    const legs: BackendLegs[] = input.variants.map((variant) => ({ dense: variant.dense.map(rankedHit), lexical: [] }));
    return withTranslatedSimilarity(fusedFrom(input.fused), variants, legs).map(trackedRow);
  }
  return runFuseTracked(input);
}

/** The parsed form both runners compare: JSON numbers, no undefined members. */
function parsed(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

beforeEach(() => {
  resetRagConfigForTests();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRagConfigForTests();
});

function parityFile<I>(file: string, run: (..._args: [I]) => unknown): void {
  const cases = readCases<I>(file);
  describe(`python parity: ${file}`, () => {
    const recorded: Array<Case<I>> = [];

    afterAll(() => {
      if (!RECORD) return;
      expect(recorded).toHaveLength(cases.length);
      fs.writeFileSync(path.join(VECTOR_DIR, file), `${JSON.stringify({ cases: recorded }, null, 2)}\n`);
    });

    it('has cases with unique names', () => {
      expect(cases.length).toBeGreaterThan(0);
      expect(new Set(cases.map((testCase) => testCase.name)).size).toBe(cases.length);
    });

    it.each(cases.map((testCase) => [testCase.name, testCase] as const))('%s', async (_name, testCase) => {
      const actual = parsed(await run(testCase.input));
      if (RECORD) {
        recorded.push({ name: testCase.name, input: testCase.input, expected: actual });
        return;
      }
      expect(testCase.expected, `${testCase.name} has no expected value; rerun with UPDATE_PARITY_VECTORS=1`).not.toBeNull();
      expect(actual).toStrictEqual(testCase.expected);
    });
  });
}

parityFile<RrfInput>('rrf.json', runRrfCase);
parityFile<DedupeInput>('dedupe.json', runDedupeCase);
parityFile<LegsInput>('legs.json', runLegsCase);
parityFile<TrackingInput>('tracking.json', runTrackingCase);

describe('python parity: the edge vectors say what they claim', () => {
  const rrfCases = readCases<RrfInput>('rrf.json');
  const expectedOf = (name: string) => rrfCases.find((testCase) => testCase.name === name)?.expected as Array<ReturnType<typeof fusedRow>>;

  it('two lists at rank 4 merge into one entry scoring 0.03125; equal scores of two chunks stay two entries', () => {
    if (RECORD) return;
    const rows = expectedOf('two_lists_tie_rank_4');
    const merged = rows.filter((row) => Object.keys(row.ranks).length === 2);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.score).toBe(0.03125);
    expect(merged[0]!.ranks).toEqual({ 'dense:0': 4, 'lexical:0': 4 });
    expect(merged[0]!.content).toBe('dense copy');
    const top = rows.filter((row) => row.score === rows[1]!.score);
    expect(top.length).toBe(2);
    expect(top[0]!.chunk_id < top[1]!.chunk_id).toBe(true);
  });

  it('the three-list case sums in list-id order, which differs in the last bit from the input order', () => {
    if (RECORD) return;
    const [row] = expectedOf('three_lists_sum_order_last_bit');
    const inputOrder = 0.3 / (60 + 11) + 0.1 / (60 + 7) + 0.1 / (60 + 3);
    expect(row!.score).toBe(0.1 / (60 + 3) + 0.1 / (60 + 7) + 0.3 / (60 + 11));
    expect(row!.score).not.toBe(inputOrder);
  });
});
