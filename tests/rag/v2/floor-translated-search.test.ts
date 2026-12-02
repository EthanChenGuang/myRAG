import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { BackendLegs, BackendSearchRequest, RankedHit, RetrievalBackend, TranslationHit } from '@/lib/rag/backend/types';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import type { RetrievalPort, SearchDelegate } from '@/lib/rag/query/port-types';
import type { SpeculativeHandle } from '@/lib/rag/query/speculative';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { QueryVariant } from '@/lib/rag/types';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import * as searchModule from '@/lib/rag/v2/stages/search';
import { runSearchStages } from '@/lib/rag/v2/stages/search';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);

const VARIANTS: QueryVariant[] = [
  { text: 'How does the sample relay report its status?', language: 'en', kind: 'original' },
  { text: 'Synthetic rendering of the relay status question, first form', language: 'it', kind: 'translated' },
  { text: 'Synthetic rendering of the relay status question, second form', language: 'zh', kind: 'translated' },
  { text: 'A synthetic passage that reads like an answer about the relay.', language: 'en', kind: 'hyde', legs: 'dense' },
  { text: 'relay status report signal', language: 'en', kind: 'expanded', legs: 'both' },
  { text: 'Synthetic sub question about the relay', language: 'en', kind: 'sub_question', legs: 'both', subQuestionIndex: 0 },
  { text: 'Synthetic earlier question about the relay', language: 'en', kind: 'history_fallback', legs: 'both' },
];

const ON_ENV = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'true',
  RAG_QUERY_LAYER: 'true',
  RAG_QUERY_TRANSLATE: 'true',
  RAG_REFUSAL_FLOOR_TRANSLATED: 'true',
};
const OFF_ENV = { ...ON_ENV, RAG_REFUSAL_FLOOR_TRANSLATED: 'false' };

const TERM_TOKEN = 'relaylexeme';
const ATTR_DOC = 'doc-attr';

function vectorFor(index: number): number[] {
  return Array.from({ length: 8 }, (_unused, position) => (position === index ? 1 : 0));
}

function dense(chunkId: string, rank: number, similarity: number): RankedHit {
  return hit(chunkId, { rank, similarity, documentId: `doc-${chunkId}`, language: 'en' });
}

function lexical(chunkId: string, rank: number): RankedHit {
  return hit(chunkId, { rank, lexicalScore: 1, documentId: `doc-${chunkId}`, language: 'en' });
}

/** Per variant index: the dense and lexical legs the fake backend answers. */
const LEGS: Record<number, BackendLegs> = {
  0: { dense: [dense('orig-only', 1, 0.2), dense('shared', 2, 0.1)], lexical: [lexical('orig-lex', 1)] },
  1: { dense: [dense('shared', 1, 0.71), dense('tr-it-only', 2, 0.6), dense('tr-two', 3, 0.5)], lexical: [lexical('tr-lex-only', 1)] },
  2: { dense: [dense('tr-two', 1, 0.66)], lexical: [] },
  3: { dense: [dense('hyde-only', 1, 0.95)], lexical: [] },
  4: { dense: [dense('exp-only', 1, 0.94)], lexical: [lexical('exp-lex', 1)] },
  5: { dense: [dense('sub-only', 1, 0.93)], lexical: [] },
  6: { dense: [dense('hist-only', 1, 0.92)], lexical: [] },
};

function variantIndexOf(req: BackendSearchRequest): number {
  return req.denseVector?.indexOf(1) ?? -1;
}

function legsFor(req: BackendSearchRequest): BackendLegs {
  if (req.denseVector === null) return { dense: [], lexical: [{ ...lexical('term-only', 1), similarity: 0.99 }] };
  if (JSON.stringify(req.filters.documentIds ?? null) === JSON.stringify([ATTR_DOC])) {
    return { dense: [hit('attr-only', { rank: 1, similarity: 0.98, documentId: ATTR_DOC, language: 'en' })], lexical: [] };
  }
  const legs = LEGS[variantIndexOf(req)] ?? { dense: [], lexical: [] };
  return { dense: legs.dense, lexical: req.lexicalTokens.length > 0 ? legs.lexical : [] };
}

function backend(calls: BackendSearchRequest[]): RetrievalBackend {
  return {
    id: 'pgvector',
    async search(req) {
      calls.push(req);
      return legsFor(req);
    },
    async searchTranslations(): Promise<TranslationHit[]> {
      return [{ leg: 'dense', translationLanguage: 'zh', hit: dense('doc-tr-only', 1, 0.97) }];
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
}

interface RunArgs {
  env?: Record<string, string>;
  trackTranslated?: boolean;
  variants?: QueryVariant[];
  extras?: boolean;
  searchDelegate?: SearchDelegate;
  speculative?: SpeculativeHandle;
}

async function run(args: RunArgs = {}) {
  const env = args.env ?? ON_ENV;
  const variants = args.variants ?? VARIANTS;
  const calls: BackendSearchRequest[] = [];
  setRetrievalBackendForTests(backend(calls));
  installDeps({ ragEnv: () => env });
  await verifyV2Startup();
  resetRagConfigForTests();
  const config = loadRagConfig(env);
  const signal = new AbortController().signal;
  const output = await runSearchStages({
    input: { scope, query: variants[0]!.text, profile: 'eval', signal },
    scope,
    config,
    profile: 'eval',
    params: effectiveRetrievalParams('eval', config, null),
    embedding: { vector: vectorFor(0), profile: null },
    variantEmbeddings: variants.map((variant) => ({ vector: vectorFor(VARIANTS.indexOf(variant)), profile: null })),
    variants,
    signal,
    collector: createTraceCollector({ profile: 'eval', tenantKey: 's:default' }),
    trackStandalone: true,
    ...(args.trackTranslated === false ? {} : { trackTranslated: true }),
    ...(args.extras
      ? {
          terminology: { tokens: [TERM_TOKEN], expansionWeight: 0.5 },
          attributes: { mode: 'soft' as const, softIds: [ATTR_DOC], softWeight: 0.5, fallbackFilters: null },
          translations: { languages: ['zh'], stale: [], failures: [] },
        }
      : {}),
    ...(args.searchDelegate ? { searchDelegate: args.searchDelegate } : {}),
    ...(args.speculative ? { speculative: args.speculative } : {}),
  } as Parameters<typeof runSearchStages>[0]);
  return { output, calls };
}

function byId(rows: FusedHit[]): Map<string, FusedHit> {
  return new Map(rows.map((row) => [row.hit.chunkId, row]));
}

function translatedMap(rows: FusedHit[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows) {
    const value = (row as FusedHit & { translatedSimilarity?: number }).translatedSimilarity;
    if ('translatedSimilarity' in row && value !== undefined) out[row.hit.chunkId] = value;
  }
  return out;
}

/** One line ("id=value" sorted by id), so a failing comparison reports on a single line. */
function translatedText(rows: FusedHit[]): string {
  return Object.entries(translatedMap(rows))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, value]) => `${id}=${value}`)
    .join(',');
}

const EXPECTED_TRANSLATED = 'shared=0.71,tr-it-only=0.6,tr-two=0.66';

function projection(rows: FusedHit[]) {
  return rows.map((row) => ({ id: row.hit.chunkId, score: row.score, ranks: row.ranks, standalone: row.standaloneSimilarity, similarity: row.hit.similarity }));
}

/** A pure TypeScript stand-in for a framework ensemble: one retriever per variant and leg, RRF with equal weights. */
function rrfDelegate(k: number): SearchDelegate {
  return async (port: RetrievalPort) => {
    const lists = await Promise.all(
      port.variants.flatMap((variant) => [
        async () => (await port.searchVariant(variant.index)).dense,
        async () => (await port.searchVariant(variant.index)).lexical,
      ]).map((retriever) => retriever()),
    );
    const scores = new Map<string, number>();
    for (const ids of lists) ids.forEach((id, index) => scores.set(id, (scores.get(id) ?? 0) + 1 / (k + index + 1)));
    return [...scores.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => id);
  };
}

describe('best translated-variant similarity in the fuse stage (Phase 6 D-06 revision 1)', () => {
  beforeEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it('switch effective: a chunk in a translated dense leg gets that similarity, the larger of two translated legs', async () => {
    const { output } = await run();
    const rows = byId(output.fusedHits);
    expect(rows.get('shared')?.translatedSimilarity).toBe(0.71);
    expect(rows.get('tr-it-only')?.translatedSimilarity).toBe(0.6);
    expect(rows.get('tr-two')?.translatedSimilarity).toBe(0.66);
  });

  it('switch effective: a chunk only in the original dense leg has no translatedSimilarity', async () => {
    const { output } = await run();
    const row = byId(output.fusedHits).get('orig-only');
    expect(row).toBeDefined();
    expect('translatedSimilarity' in row!).toBe(false);
  });

  it('a chunk found only by a hyde, expanded, sub_question or history_fallback variant has no translatedSimilarity', async () => {
    const { output } = await run();
    const rows = byId(output.fusedHits);
    for (const id of ['hyde-only', 'exp-only', 'exp-lex', 'sub-only', 'hist-only']) {
      expect(rows.has(id), id).toBe(true);
      expect('translatedSimilarity' in rows.get(id)!, id).toBe(false);
    }
    expect(translatedText(output.fusedHits)).toBe(EXPECTED_TRANSLATED);
  });

  it('a chunk found only by the document-translation, term:0 or attr:0 list has no translatedSimilarity', async () => {
    const { output } = await run({ extras: true });
    const rows = byId(output.fusedHits);
    expect(rows.get('doc-tr-only')?.ranks).toHaveProperty('dense_tr:zh');
    expect(rows.get('term-only')?.ranks).toHaveProperty('term:0');
    expect(rows.get('attr-only')?.ranks).toHaveProperty('attr:0');
    for (const id of ['doc-tr-only', 'term-only', 'attr-only']) expect('translatedSimilarity' in rows.get(id)!, id).toBe(false);
    expect(translatedText(output.fusedHits)).toBe(EXPECTED_TRANSLATED);
  });

  it('a lexical-only hit of a translated variant has no translatedSimilarity', async () => {
    const { output } = await run();
    const row = byId(output.fusedHits).get('tr-lex-only');
    expect(row?.ranks).toEqual({ 'lexical:1': 1 });
    expect('translatedSimilarity' in row!).toBe(false);
  });

  it('switch off: no fused hit carries the property and the output equals a run without the flag', async () => {
    const off = await run({ env: OFF_ENV, extras: true });
    expect(off.output.fusedHits.length).toBeGreaterThan(0);
    expect(off.output.fusedHits.every((row) => !('translatedSimilarity' in row))).toBe(true);
    const unflagged = await run({ env: OFF_ENV, extras: true, trackTranslated: false });
    expect(off.output).toEqual(unflagged.output);
  });

  it('switch effective but no flag from the pipeline: nothing is computed', async () => {
    const { output } = await run({ trackTranslated: false });
    expect(output.fusedHits.every((row) => !('translatedSimilarity' in row))).toBe(true);
  });

  it('switch effective without a translated variant: no fused hit carries the property', async () => {
    const variants = VARIANTS.filter((variant) => variant.kind !== 'translated');
    const { output } = await run({ variants });
    expect(output.fusedHits.every((row) => !('translatedSimilarity' in row))).toBe(true);
  });

  it('order, scores, ranks, similarity and standaloneSimilarity are identical with the switch on and off', async () => {
    const on = await run({ extras: true });
    const off = await run({ env: OFF_ENV, extras: true });
    expect(translatedText(on.output.fusedHits)).toBe(EXPECTED_TRANSLATED);
    expect(projection(on.output.fusedHits)).toEqual(projection(off.output.fusedHits));
    expect(on.output.dedupeCounts).toEqual(off.output.dedupeCounts);
    expect(on.calls.length).toBe(off.calls.length);
  });

  it('delegated fusion yields the same translatedSimilarity map as the native path', async () => {
    const native = await run();
    const params = effectiveRetrievalParams('eval', loadRagConfig(ON_ENV), null);
    const delegated = await run({ searchDelegate: rrfDelegate(params.rrf_k) });
    expect(translatedText(delegated.output.fusedHits)).toBe(translatedText(native.output.fusedHits));
    expect(translatedText(native.output.fusedHits)).toBe(EXPECTED_TRANSLATED);
  });

  it('the speculative path yields the same translatedSimilarity map as the sequential path', async () => {
    const native = await run();
    const take = vi.fn(async (req: BackendSearchRequest) => legsFor(req));
    const speculative = {
      text: VARIANTS[0]!.text,
      filters: {},
      startedAt: 0,
      embedding: Promise.resolve(null),
      promise: Promise.resolve(null),
      abort: () => undefined,
      markTransformsEnded: () => undefined,
      take,
    } as unknown as SpeculativeHandle;
    const adopted = await run({ speculative });
    expect(take).toHaveBeenCalledTimes(1);
    expect(variantIndexOf(take.mock.calls[0]![0])).toBe(0);
    expect(adopted.calls.some((call) => variantIndexOf(call) === 0)).toBe(false);
    expect(translatedText(adopted.output.fusedHits)).toBe(translatedText(native.output.fusedHits));
    expect(translatedText(adopted.output.fusedHits)).toBe(EXPECTED_TRANSLATED);
    expect(projection(adopted.output.fusedHits)).toEqual(projection(native.output.fusedHits));
  });
});

type TranslatedHelper = (fused: FusedHit[], variants: readonly QueryVariant[], legsByVariant: BackendLegs[]) => FusedHit[];

describe('withTranslatedSimilarity reads the translated variants dense legs only', () => {
  const helper = (searchModule as unknown as Record<string, unknown>).withTranslatedSimilarity as TranslatedHelper | undefined;

  function fusedRow(chunkId: string, ranks: Record<string, number>, similarity: number): FusedHit {
    return { hit: dense(chunkId, 1, similarity), score: 0.01, ranks, standaloneSimilarity: 0 };
  }

  it('is exported', () => {
    expect(helper).toBeTypeOf('function');
  });

  it('never takes a value from the exact-id, table or domain lists, nor from the fused hit similarity', () => {
    expect(helper).toBeTypeOf('function');
    const fused = [
      fusedRow('exact-only', { exact_id: 1 }, 1),
      fusedRow('table-only', { 'table:0': 1 }, 0.99),
      fusedRow('domain-only', { 'dense_domain:manual': 1 }, 0.98),
      fusedRow('tr-hit', { 'dense:1': 1 }, 0.4),
    ];
    const variants = VARIANTS.slice(0, 2);
    const legs: BackendLegs[] = [{ dense: [], lexical: [] }, { dense: [dense('tr-hit', 1, 0.4)], lexical: [] }];
    const out = helper!(fused, variants, legs);
    expect(translatedText(out)).toBe('tr-hit=0.4');
    expect(out.map((row) => row.hit.chunkId)).toEqual(fused.map((row) => row.hit.chunkId));
  });

  it('returns the rows unchanged when the plan holds no translated variant', () => {
    expect(helper).toBeTypeOf('function');
    const fused = [fusedRow('a', { 'dense:0': 1 }, 0.5)];
    const out = helper!(fused, VARIANTS.slice(0, 1), [{ dense: [dense('a', 1, 0.5)], lexical: [] }]);
    expect(out).toEqual(fused);
    expect('translatedSimilarity' in out[0]!).toBe(false);
  });

  it('skips a dense hit without a finite similarity', () => {
    expect(helper).toBeTypeOf('function');
    const fused = [fusedRow('n', { 'dense:1': 1 }, 0)];
    const legs: BackendLegs[] = [{ dense: [], lexical: [] }, { dense: [hit('n', { rank: 1, similarity: null })], lexical: [] }];
    const out = helper!(fused, VARIANTS.slice(0, 2), legs);
    expect('translatedSimilarity' in out[0]!).toBe(false);
  });
});
