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
import { runSearchStages, withHistoryFallbackSimilarity } from '@/lib/rag/v2/stages/search';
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
  RAG_QUERY_HISTORY_FALLBACK: 'true',
  RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'true',
};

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
  6: { dense: [dense('hist-only', 1, 0.92), dense('shared', 2, 0.55)], lexical: [lexical('hist-lex-only', 1)] },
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
  trackHistoryFallback?: boolean;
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
    trackTranslated: true,
    ...(args.trackHistoryFallback === false ? {} : { trackHistoryFallback: true }),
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

function fallbackMap(rows: FusedHit[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows) {
    if ('historyFallbackSimilarity' in row && row.historyFallbackSimilarity !== undefined) out[row.hit.chunkId] = row.historyFallbackSimilarity;
  }
  return out;
}

/** One line ("id=value" sorted by id), so a failing comparison reports on a single line. */
function fallbackText(rows: FusedHit[]): string {
  return Object.entries(fallbackMap(rows))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, value]) => `${id}=${value}`)
    .join(',');
}

const EXPECTED_FALLBACK = 'hist-only=0.92,shared=0.55';

function projection(rows: FusedHit[]) {
  return rows.map((row) => ({
    id: row.hit.chunkId,
    score: row.score,
    ranks: row.ranks,
    standalone: row.standaloneSimilarity,
    translated: row.translatedSimilarity,
    similarity: row.hit.similarity,
  }));
}

function withoutFallback(rows: FusedHit[]): FusedHit[] {
  return rows.map((row) => {
    const { historyFallbackSimilarity: _dropped, ...rest } = row;
    return rest;
  });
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

describe('history_fallback similarity in the fuse stage (Phase 6 D-06 revision 2)', () => {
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

  it('flag set: a chunk in the fallback variant dense leg gets its similarity there', async () => {
    const { output } = await run();
    const rows = byId(output.fusedHits);
    expect(rows.get('hist-only')?.historyFallbackSimilarity).toBe(0.92);
    expect(rows.get('shared')?.historyFallbackSimilarity).toBe(0.55);
    expect(fallbackText(output.fusedHits)).toBe(EXPECTED_FALLBACK);
  });

  it('flag set: a chunk only in the original dense leg, and a lexical-only hit of the fallback variant, have none', async () => {
    const { output } = await run();
    const rows = byId(output.fusedHits);
    expect('historyFallbackSimilarity' in rows.get('orig-only')!).toBe(false);
    expect(rows.get('hist-lex-only')?.ranks).toEqual({ 'lexical:6': 1 });
    expect('historyFallbackSimilarity' in rows.get('hist-lex-only')!).toBe(false);
  });

  it('a chunk found only by a hyde, expanded, sub_question or translated variant has none', async () => {
    const { output } = await run();
    const rows = byId(output.fusedHits);
    for (const id of ['hyde-only', 'exp-only', 'exp-lex', 'sub-only', 'tr-it-only', 'tr-two', 'tr-lex-only']) {
      expect(rows.has(id), id).toBe(true);
      expect('historyFallbackSimilarity' in rows.get(id)!, id).toBe(false);
    }
  });

  it('a chunk found only by the document-translation, term:0 or attr:0 list has none', async () => {
    const { output } = await run({ extras: true });
    const rows = byId(output.fusedHits);
    expect(rows.get('doc-tr-only')?.ranks).toHaveProperty('dense_tr:zh');
    expect(rows.get('term-only')?.ranks).toHaveProperty('term:0');
    expect(rows.get('attr-only')?.ranks).toHaveProperty('attr:0');
    for (const id of ['doc-tr-only', 'term-only', 'attr-only']) expect('historyFallbackSimilarity' in rows.get(id)!, id).toBe(false);
    expect(fallbackText(output.fusedHits)).toBe(EXPECTED_FALLBACK);
  });

  it('flag absent: no row has the property and the fused array deep-equals the flagged run without it', async () => {
    const on = await run({ extras: true });
    const off = await run({ extras: true, trackHistoryFallback: false });
    expect(off.output.fusedHits.length).toBeGreaterThan(0);
    expect(off.output.fusedHits.every((row) => !('historyFallbackSimilarity' in row))).toBe(true);
    expect(off.output.fusedHits).toEqual(withoutFallback(on.output.fusedHits));
  });

  it('order, scores, ranks, standaloneSimilarity and translatedSimilarity are identical with the flag set and absent', async () => {
    const on = await run({ extras: true });
    const off = await run({ extras: true, trackHistoryFallback: false });
    expect(projection(on.output.fusedHits)).toEqual(projection(off.output.fusedHits));
    expect(on.output.dedupeCounts).toEqual(off.output.dedupeCounts);
    expect(on.calls.length).toBe(off.calls.length);
  });

  it('flag set without a fallback variant: no row carries the property', async () => {
    const variants = VARIANTS.filter((variant) => variant.kind !== 'history_fallback');
    const { output } = await run({ variants });
    expect(output.fusedHits.every((row) => !('historyFallbackSimilarity' in row))).toBe(true);
  });

  it('delegated fusion yields the same fallback map as the native path', async () => {
    const native = await run();
    const params = effectiveRetrievalParams('eval', loadRagConfig(ON_ENV), null);
    const delegated = await run({ searchDelegate: rrfDelegate(params.rrf_k) });
    expect(fallbackText(delegated.output.fusedHits)).toBe(fallbackText(native.output.fusedHits));
    expect(fallbackText(native.output.fusedHits)).toBe(EXPECTED_FALLBACK);
  });

  it('the speculative path yields the same fallback map as the sequential path', async () => {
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
    expect(fallbackText(adopted.output.fusedHits)).toBe(EXPECTED_FALLBACK);
    expect(projection(adopted.output.fusedHits)).toEqual(projection(native.output.fusedHits));
  });
});

describe('withHistoryFallbackSimilarity reads the history_fallback variant dense legs only', () => {
  function fusedRow(chunkId: string, ranks: Record<string, number>, similarity: number): FusedHit {
    return { hit: dense(chunkId, 1, similarity), score: 0.01, ranks, standaloneSimilarity: 0 };
  }
  const FALLBACK_PAIR = [VARIANTS[0]!, VARIANTS[6]!];

  it('never takes a value from the exact-id, table or domain lists, nor from the fused hit similarity', () => {
    const fused = [
      fusedRow('exact-only', { exact_id: 1 }, 1),
      fusedRow('table-only', { 'table:0': 1 }, 0.99),
      fusedRow('domain-only', { 'dense_domain:manual': 1 }, 0.98),
      fusedRow('fb-hit', { 'dense:1': 1 }, 0.4),
    ];
    const legs: BackendLegs[] = [{ dense: [], lexical: [] }, { dense: [dense('fb-hit', 1, 0.4)], lexical: [] }];
    const out = withHistoryFallbackSimilarity(fused, FALLBACK_PAIR, legs);
    expect(fallbackText(out)).toBe('fb-hit=0.4');
    expect(out.map((row) => row.hit.chunkId)).toEqual(fused.map((row) => row.hit.chunkId));
  });

  it('returns the input array itself when there is no fallback value', () => {
    const fused = [fusedRow('a', { 'dense:0': 1 }, 0.5)];
    expect(withHistoryFallbackSimilarity(fused, VARIANTS.slice(0, 1), [{ dense: [dense('a', 1, 0.5)], lexical: [] }])).toBe(fused);
    expect(withHistoryFallbackSimilarity(fused, FALLBACK_PAIR, [{ dense: [], lexical: [] }, { dense: [], lexical: [] }])).toBe(fused);
  });

  it('skips a dense hit without a finite similarity', () => {
    const fused = [fusedRow('n', { 'dense:1': 1 }, 0)];
    const legs: BackendLegs[] = [{ dense: [], lexical: [] }, { dense: [hit('n', { rank: 1, similarity: null })], lexical: [] }];
    expect(withHistoryFallbackSimilarity(fused, FALLBACK_PAIR, legs)).toBe(fused);
  });
});
