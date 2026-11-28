import { describe, expect, it } from 'vitest';
import { lexicalTokens, queryLexicalTokens } from '@/lib/rag/lexical/tokenize';
import {
  bm25Scores,
  bm25ScoresWithStats,
  createLocalBm25Reranker,
  LOCAL_BM25_LUCENE_POOL_MODEL,
  LOCAL_BM25_LUCENE_TENANT_MODEL,
  LOCAL_BM25_POOL_MODEL,
  LOCAL_BM25_TENANT_MODEL,
} from '@/lib/rag/rerank/local-bm25';
import type { LocalStatsGroup, LocalStatsProvider } from '@/lib/rag/rerank/types';

/**
 * 04.4-24 (D-60): the idf form of local_bm25. classic is ln((N - df + 0.5) / (df + 0.5)) (today); lucene is
 * ln(1 + (N - df + 0.5) / (df + 0.5)), the form rag_bm25_search_chunks uses. Neutral synthetic words only (D-41).
 */
const K1 = 1.2;
const B = 0.75;

const DOCS = [
  'amber tile row seven amber',
  'cobalt river gauge north',
  'north panel marker amber tile',
  'copper harbor lantern meadow row',
  'meadow row tile amber amber amber',
  'panel gauge seven',
];
const QUERY = 'amber tile seven';
const STATS: LocalStatsGroup = { chunkCount: 40, totalLength: 40 * 6, df: new Map([['amber', 5], ['tile', 12], ['seven', 30]]) };

/** Recorded from bm25Scores and bm25ScoresWithStats before this plan changed local-bm25.ts (the classic snapshot). */
const CLASSIC_SNAPSHOT = {
  pool: [0.8296529968454259, 0, 0, 0, 0, 1],
  tenant: [0.6472903762483196, 0, 0.7685907128519746, 0, 1, -0.35704828349228507],
};

const q = () => DOCS.map(() => queryLexicalTokens(QUERY));
const d = () => DOCS.map((doc) => lexicalTokens(doc));
const signal = () => AbortSignal.timeout(5000);

function provider(groupByDoc: Array<string | null>, answer: () => ReadonlyMap<string, LocalStatsGroup> | null): LocalStatsProvider {
  return { groupByDoc, read: async () => answer() };
}

/** An independent reference over supplied statistics with the lucene idf (df clamped to [1, N]). */
function luceneReference(query: string[], doc: string[], n: number, avgdl: number, dfOf: (term: string) => number): number {
  let score = 0;
  for (const term of query) {
    const tf = doc.filter((t) => t === term).length;
    if (tf === 0) continue;
    const df = Math.min(Math.max(dfOf(term), 1), n);
    score += Math.log(1 + (n - df + 0.5) / (df + 0.5)) * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / avgdl)));
  }
  return score;
}

describe('classic idf is bit-equal to the pre-plan scores (D-60)', () => {
  it('bm25Scores: default and explicit classic equal the snapshot', () => {
    expect(bm25Scores(q(), d())).toEqual(CLASSIC_SNAPSHOT.pool);
    expect(bm25Scores(q(), d(), 'classic')).toEqual(CLASSIC_SNAPSHOT.pool);
  });

  it('bm25ScoresWithStats: default and explicit classic equal the snapshot', () => {
    const stats = DOCS.map(() => STATS);
    expect(bm25ScoresWithStats(q(), d(), stats)).toEqual(CLASSIC_SNAPSHOT.tenant);
    expect(bm25ScoresWithStats(q(), d(), stats, 'classic')).toEqual(CLASSIC_SNAPSHOT.tenant);
  });

  it('the reranker without localIdf, or with classic, reports the pre-plan shape and models', async () => {
    const reranker = createLocalBm25Reranker();
    for (const opts of [{}, { localIdf: 'classic' as const }]) {
      const pool = await reranker.rerank(QUERY, DOCS, { signal: signal(), ...opts });
      expect(pool).toEqual({ scores: CLASSIC_SNAPSHOT.pool.map((score, index) => ({ index, score })) });
      const tenant = await reranker.rerank(QUERY, DOCS, { signal: signal(), ...opts, localStats: provider(DOCS.map(() => 'g'), () => new Map([['g', STATS]])) });
      expect(tenant).toEqual({ scores: CLASSIC_SNAPSHOT.tenant.map((score, index) => ({ index, score })), localStats: 'tenant', model: LOCAL_BM25_TENANT_MODEL });
      const fallback = await reranker.rerank(QUERY, DOCS, { signal: signal(), ...opts, localStats: provider(DOCS.map(() => 'g'), () => null) });
      expect(fallback).toEqual({ scores: CLASSIC_SNAPSHOT.pool.map((score, index) => ({ index, score })), localStats: 'pool' });
    }
  });
});

describe('lucene idf in the pool path (D-60)', () => {
  const common = ['amber row', 'amber row tile seven gauge', 'amber row tile seven gauge north panel marker'];

  it('classic today: every candidate holds the only query token, so every score is zero (the defect)', () => {
    const scores = bm25Scores(common.map(() => queryLexicalTokens('amber')), common.map((doc) => lexicalTokens(doc)));
    expect(scores).toEqual([0, 0, 0]);
  });

  it('lucene: no score is zero and the shortest document scores highest', () => {
    const scores = bm25Scores(common.map(() => queryLexicalTokens('amber')), common.map((doc) => lexicalTokens(doc)), 'lucene');
    for (const score of scores) expect(score).toBeGreaterThan(0);
    expect(scores[0]).toBe(1);
    expect(scores[0]).toBeGreaterThan(scores[1] as number);
    expect(scores[1]).toBeGreaterThan(scores[2] as number);
  });

  it('lucene: no candidate shares a query token, so all scores stay zero (nothing to rank)', () => {
    const scores = bm25Scores(common.map(() => queryLexicalTokens('cobalt harbor')), common.map((doc) => lexicalTokens(doc)), 'lucene');
    expect(scores).toEqual([0, 0, 0]);
  });

  it('lucene equals an independent reference over the pool (K1, B and df unchanged)', () => {
    const queries = q();
    const docs = d();
    const df = new Map<string, number>();
    for (const tokens of docs) for (const term of new Set(tokens)) df.set(term, (df.get(term) ?? 0) + 1);
    const avgdl = docs.reduce((sum, tokens) => sum + tokens.length, 0) / docs.length;
    const raw = docs.map((tokens, index) => luceneReference(queries[index] as string[], tokens, docs.length, avgdl, (term) => df.get(term) ?? 1));
    const max = Math.max(...raw);
    const scores = bm25Scores(queries, docs, 'lucene');
    scores.forEach((score, index) => expect(score).toBeCloseTo((raw[index] as number) / max, 12));
  });

  it('lucene on inputs where every classic idf is positive: finite scores in [0, 1] with maximum 1; both orders reported', () => {
    const docs = ['amber tile', 'cobalt river', 'north panel', 'copper harbor', 'meadow row', 'gauge seven', 'lantern marker', 'amber amber row'];
    const queries = docs.map(() => queryLexicalTokens('amber row'));
    const tokens = docs.map((doc) => lexicalTokens(doc));
    const classic = bm25Scores(queries, tokens, 'classic');
    const lucene = bm25Scores(queries, tokens, 'lucene');
    const order = (scores: number[]) => scores.map((score, index) => ({ score, index })).sort((a, b) => b.score - a.score || a.index - b.index).map((e) => e.index);
    expect(order(classic)).toHaveLength(docs.length);
    expect(order(lucene)).toHaveLength(docs.length);
    for (const score of lucene) {
      expect(Number.isFinite(score)).toBe(true);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1);
    }
    expect(Math.max(...lucene)).toBe(1);
  });
});

describe('lucene idf with tenant statistics (D-60)', () => {
  const docs = ['amber row', 'amber row tile seven gauge', 'amber row tile seven gauge north panel marker'];
  const common: LocalStatsGroup = { chunkCount: 100, totalLength: 600, df: new Map([['amber', 80]]) };

  it('classic today: df above N/2 for the only query token gives no positive score', () => {
    const scores = bm25ScoresWithStats(docs.map(() => queryLexicalTokens('amber')), docs.map((doc) => lexicalTokens(doc)), docs.map(() => common));
    expect(scores).toEqual([0, 0, 0]);
  });

  it('lucene: every candidate scores above zero and the shortest highest', () => {
    const scores = bm25ScoresWithStats(
      docs.map(() => queryLexicalTokens('amber')),
      docs.map((doc) => lexicalTokens(doc)),
      docs.map(() => common),
      'lucene',
    );
    for (const score of scores) expect(score).toBeGreaterThan(0);
    expect(scores[0]).toBe(1);
    expect(scores[0]).toBeGreaterThan(scores[1] as number);
    expect(scores[1]).toBeGreaterThan(scores[2] as number);
  });

  it('lucene keeps the df clamp to [1, N]: a term without a counter has df 1, a df above N is N', () => {
    const clamped: LocalStatsGroup = { chunkCount: 50, totalLength: 300, df: new Map([['amber', 999]]) };
    const queries = docs.map(() => queryLexicalTokens('amber tile'));
    const tokens = docs.map((doc) => lexicalTokens(doc));
    const raw = tokens.map((t, i) => luceneReference(queries[i] as string[], t, 50, 6, (term) => clamped.df.get(term) ?? 0));
    const max = Math.max(...raw);
    const scores = bm25ScoresWithStats(queries, tokens, docs.map(() => clamped), 'lucene');
    scores.forEach((score, index) => expect(score).toBeCloseTo((raw[index] as number) / max, 12));
  });
});

describe('the reranker under lucene: model ids and the tenant-to-pool fallback (D-56 rule)', () => {
  const reranker = createLocalBm25Reranker();

  it('pool statistics report bm25-v4-lucene; the reranker id and semantics are unchanged', async () => {
    expect(reranker.id).toBe('local_bm25');
    expect(reranker.model).toBe(LOCAL_BM25_POOL_MODEL);
    expect(reranker.scoreSemantics).toBe('relative');
    const out = await reranker.rerank(QUERY, DOCS, { signal: signal(), localIdf: 'lucene' });
    expect(out.model).toBe(LOCAL_BM25_LUCENE_POOL_MODEL);
    expect(out.model).toBe('bm25-v4-lucene');
    expect(out.localStats).toBeUndefined();
    expect(out.scores.map((s) => s.score)).toEqual(bm25Scores(q(), d(), 'lucene'));
  });

  it('tenant statistics report bm25-v4-lucene-tenant', async () => {
    const out = await reranker.rerank(QUERY, DOCS, {
      signal: signal(),
      localIdf: 'lucene',
      localStats: provider(DOCS.map(() => 'g'), () => new Map([['g', STATS]])),
    });
    expect(out.localStats).toBe('tenant');
    expect(out.model).toBe(LOCAL_BM25_LUCENE_TENANT_MODEL);
    expect(out.model).toBe('bm25-v4-lucene-tenant');
    expect(out.scores.map((s) => s.score)).toEqual(bm25ScoresWithStats(q(), d(), DOCS.map(() => STATS), 'lucene'));
  });

  it('a tenant read that cannot serve falls back to lucene pool statistics under bm25-v4-lucene', async () => {
    for (const p of [provider(DOCS.map(() => 'g'), () => null), provider(DOCS.map((_, i) => (i === 2 ? null : 'g')), () => new Map([['g', STATS]]))]) {
      const out = await reranker.rerank(QUERY, DOCS, { signal: signal(), localIdf: 'lucene', localStats: p });
      expect(out.localStats).toBe('pool');
      expect(out.model).toBe(LOCAL_BM25_LUCENE_POOL_MODEL);
      expect(out.scores.map((s) => s.score)).toEqual(bm25Scores(q(), d(), 'lucene'));
    }
  });
});
