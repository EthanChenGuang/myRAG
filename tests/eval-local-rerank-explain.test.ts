import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { bm25Scores, bm25ScoresWithStats, createLocalBm25Reranker } from '@/lib/rag/rerank/local-bm25';
import { createTenantLocalStatsProvider } from '@/lib/rag/rerank/local-stats';
import type { LocalStatsGroup } from '@/lib/rag/rerank/types';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import * as explain from '../eval/harness/local-rerank-explain.mts';
import {
  CAUSE_CODES,
  CHANGES,
  DEFAULT_RUN_CONFIG,
  buildClassesFile,
  causeOf,
  censusRow,
  checkReproduction,
  classifyAllZero,
  counterfactuals,
  decompose,
  explainItem,
  harnessRunConfig,
  hasNegativeNormalized,
  idfFloorIndicated,
  parseCli,
  rebuildInput,
  rerankQueryOf,
  type CauseEvidence,
  type Counterfactual,
} from '../eval/harness/local-rerank-explain.mts';

/** Plan 04.4-23 (D-59): the explain tool. Neutral invented words only; no fixture text. */
const fill = (word: string, count: number): string[] => Array.from({ length: count }, () => word);
const group = (chunkCount: number, totalLength: number, df: Record<string, number>): LocalStatsGroup => ({
  chunkCount,
  totalLength,
  df: new Map(Object.entries(df)),
});
const padded = (terms: string[], length = 10): string[] => [...terms, ...fill('loam', length - terms.length)];

function normalized(raw: number[]): number[] {
  const max = Math.max(...raw, 0);
  return max === 0 ? raw.map(() => 0) : raw.map((value) => value / max);
}

/** Scenario A: the gold document (index 0) is pushed below the boundary by a negative idf of its small group. */
function negativeIdfCase() {
  const docTokens = [padded(['quillon']), padded(['quillon']), padded(['vespar']), padded(['quillon']), padded(['quillon']), padded([])];
  const g1 = group(10, 100, { quillon: 8 });
  const g2 = group(1000, 10000, { quillon: 900 });
  const g3 = group(1000, 10000, { vespar: 10 });
  const query = ['quillon', 'vespar'];
  return { queryTokensPerDoc: docTokens.map(() => query), docTokens, statsPerDoc: [g1, g2, g3, g2, g2, g3] };
}

/** Scenario B: a long gold document (index 0) in a group whose average length is far below the pool's. */
function lengthCase() {
  const docTokens = [
    [...fill('vespar', 4), ...fill('loam', 96)],
    padded(['vespar']),
    padded(['vespar']),
    ...Array.from({ length: 5 }, () => fill('loam', 136)),
  ];
  const g = group(1000, 10000, { vespar: 10 });
  return { queryTokensPerDoc: docTokens.map(() => ['vespar']), docTokens, statsPerDoc: docTokens.map(() => g) };
}

/** Scenario C: the gold document (index 4) has no counter for its term, so the df clamp to 1 lowers its idf. */
function clampCase() {
  const docTokens = [padded(['vespar']), padded(['vespar']), fill('loam', 10), fill('loam', 10), fill('vespar', 10), padded(['tarn'])];
  const g = group(1000, 10000, { vespar: 10, tarn: 10 });
  const empty = group(10, 100, {});
  return { queryTokensPerDoc: docTokens.map(() => ['vespar', 'tarn']), docTokens, statsPerDoc: [g, g, g, g, empty, g] };
}

const entry = (change: Counterfactual['change'], restores: boolean): Counterfactual => ({ change, rank: restores ? 1 : 9, restores });
const evidence = (restoring: Array<Counterfactual['change']>, over: Partial<CauseEvidence> = {}): CauseEvidence => ({
  rank: 10,
  boundary: 8,
  counterfactuals: CHANGES.map((change) => entry(change, restoring.includes(change))),
  statsGroup: { ownGroup: true, chunkCount: 200 },
  rawGap: 0.5,
  poolMax: 4,
  ...over,
});

describe('decompose (04.4-23)', () => {
  it('pool statistics: the per-term contributions sum to the raw score the exported bm25Scores normalizes', () => {
    const docTokens = [padded(['vespar', 'vespar', 'tarn']), padded(['tarn']), padded(['quillon', 'vespar'], 14), fill('loam', 6)];
    const queryTokensPerDoc = docTokens.map(() => ['vespar', 'tarn', 'quillon']);
    const result = decompose({ queryTokensPerDoc, docTokens });
    expect(result.stats).toBe('pool');
    const raw = result.docs.map((doc) => doc.terms.reduce((sum, term) => sum + term.contribution, 0));
    result.docs.forEach((doc, index) => expect(Math.abs(doc.raw - (raw[index] as number))).toBeLessThan(1e-12));
    const expected = bm25Scores(queryTokensPerDoc, docTokens);
    normalized(raw).forEach((value, index) => expect(Math.abs(value - (expected[index] as number))).toBeLessThan(1e-12));
  });

  it('tenant statistics: the sum equals the raw score bm25ScoresWithStats normalizes, with tf, df, N, idf and length factor per term index', () => {
    const input = clampCase();
    const result = decompose(input);
    expect(result.stats).toBe('tenant');
    const expected = bm25ScoresWithStats(input.queryTokensPerDoc, input.docTokens, input.statsPerDoc);
    normalized(result.docs.map((doc) => doc.raw)).forEach((value, index) => expect(Math.abs(value - (expected[index] as number))).toBeLessThan(1e-12));
    const gold = result.docs[4];
    expect(gold?.terms.map((term) => term.term_index)).toEqual([0, 1]);
    expect(gold?.terms[0]).toMatchObject({ tf: 10, df: 1, n: 10, counter: false });
    expect(gold?.terms[0]?.idf).toBeCloseTo(Math.log(9.5 / 1.5), 12);
    expect(gold?.terms[0]?.length_norm).toBeCloseTo(1, 12);
    expect(gold?.terms[1]).toMatchObject({ tf: 0, contribution: 0 });
  });

  it('a repeated query token gets its own row per index, as the reranker adds it once per occurrence', () => {
    const docTokens = [padded(['vespar']), padded(['tarn'])];
    const queryTokensPerDoc = docTokens.map(() => ['vespar', 'vespar']);
    const result = decompose({ queryTokensPerDoc, docTokens });
    expect(result.docs[0]?.terms.map((term) => term.term_index)).toEqual([0, 1]);
    expect(result.docs[0]?.raw).toBeCloseTo(2 * (result.docs[0]?.terms[0]?.contribution as number), 12);
  });
});

describe('counterfactuals (04.4-23)', () => {
  it('returns one entry per single change with the gold rank and a boolean restores', () => {
    const rows = counterfactuals(negativeIdfCase(), 0, 2);
    expect(rows.map((row) => row.change).sort()).toEqual(['idf_nonneg', 'no_df_clamp', 'pool_avgdl', 'pool_corpus']);
    for (const row of rows) expect(typeof row.restores).toBe('boolean');
    expect(Object.fromEntries(rows.map((row) => [row.change, row.rank]))).toEqual({ idf_nonneg: 2, pool_avgdl: 3, pool_corpus: 3, no_df_clamp: 3 });
  });

  it('only the pool average length restores the long gold document', () => {
    const rows = counterfactuals(lengthCase(), 0, 2);
    expect(rows.filter((row) => row.restores).map((row) => row.change)).toEqual(['pool_avgdl']);
  });

  it('only removing the df clamp restores the gold document without a counter', () => {
    const rows = counterfactuals(clampCase(), 4, 2);
    expect(rows.filter((row) => row.restores).map((row) => row.change)).toEqual(['no_df_clamp']);
  });

  it('refuses pool-only inputs and all-zero inputs (D-61: no other idf form over all-zero items)', () => {
    const { queryTokensPerDoc, docTokens } = negativeIdfCase();
    expect(() => counterfactuals({ queryTokensPerDoc, docTokens }, 0, 2)).toThrow(/tenant/);
    const zero = { queryTokensPerDoc: [['quillon'], ['quillon']], docTokens: [padded(['quillon']), padded(['quillon'])], statsPerDoc: [group(10, 100, { quillon: 9 }), group(10, 100, { quillon: 9 })] };
    expect(() => counterfactuals(zero, 1, 1)).toThrow(/all-zero/);
  });
});

describe('causeOf (04.4-23)', () => {
  it('maps a single restoring change to its code', () => {
    expect(causeOf(evidence(['idf_nonneg']))).toBe('negative_idf');
    expect(causeOf(evidence(['pool_avgdl']))).toBe('length_normalization');
    expect(causeOf(evidence(['pool_corpus']))).toBe('corpus_frequency');
    expect(causeOf(evidence(['no_df_clamp']))).toBe('df_clamp_noise');
  });

  it('two or more restoring changes are combined, none is other', () => {
    expect(causeOf(evidence(['idf_nonneg', 'pool_corpus']))).toBe('combined');
    expect(causeOf(evidence([]))).toBe('other');
  });

  it('stats_group when the gold chunk is not in its own group or its group holds fewer than 10 chunks', () => {
    expect(causeOf(evidence(['idf_nonneg'], { statsGroup: { ownGroup: false, chunkCount: 200 } }))).toBe('stats_group');
    expect(causeOf(evidence([], { statsGroup: { ownGroup: true, chunkCount: 9 } }))).toBe('stats_group');
  });

  it('boundary_only when the gold misses by one place and the raw gap is below 1% of the pool maximum', () => {
    expect(causeOf(evidence(['idf_nonneg'], { rank: 9, rawGap: 0.03, poolMax: 4 }))).toBe('boundary_only');
    expect(causeOf(evidence([], { rank: 9, rawGap: 0.05, poolMax: 4 }))).toBe('other');
    expect(causeOf(evidence([], { rank: 10, rawGap: 0.001, poolMax: 4 }))).toBe('other');
  });

  it('every code of the closed list is reachable, and a gold inside the boundary has nothing to explain', () => {
    expect([...CAUSE_CODES].sort()).toEqual(
      ['boundary_only', 'combined', 'corpus_frequency', 'df_clamp_noise', 'length_normalization', 'negative_idf', 'other', 'stats_group'],
    );
    expect(() => causeOf(evidence([], { rank: 8 }))).toThrow(/inside the boundary/);
  });

  it('end to end: the recomputed counterfactuals of scenario A give negative_idf and the idf floor is indicated', () => {
    const rows = counterfactuals(negativeIdfCase(), 0, 2);
    const cause = causeOf({ rank: 3, boundary: 2, counterfactuals: rows, statsGroup: { ownGroup: true, chunkCount: 10 }, rawGap: 1, poolMax: 4 });
    expect(cause).toBe('negative_idf');
    expect(idfFloorIndicated(cause, rows, [])).toBe(true);
    expect(idfFloorIndicated('length_normalization', counterfactuals(lengthCase(), 0, 2), [{ no_term_overlap: 3, all_negative_idf: 0, mixed: 1 }])).toBe(false);
    expect(idfFloorIndicated('other', [], [{ no_term_overlap: 0, all_negative_idf: 1, mixed: 0 }])).toBe(true);
  });
});

describe('classifyAllZero (04.4-23)', () => {
  it('no_term_overlap when no query token occurs in any candidate', () => {
    expect(classifyAllZero({ queryTokensPerDoc: [['vespar'], ['vespar']], docTokens: [padded([]), padded(['tarn'])] })).toBe('no_term_overlap');
  });

  it('all_negative_idf with one shared token of df above N/2', () => {
    const docTokens = [padded(['quillon']), padded(['quillon']), padded([])];
    expect(classifyAllZero({ queryTokensPerDoc: docTokens.map(() => ['quillon']), docTokens })).toBe('all_negative_idf');
    const tenant = { queryTokensPerDoc: [['quillon'], ['quillon']], docTokens: [padded(['quillon']), padded([])], statsPerDoc: [group(10, 100, { quillon: 9 }), group(10, 100, { quillon: 9 })] };
    expect(classifyAllZero(tenant)).toBe('all_negative_idf');
  });

  it('mixed when a matching term has a positive idf and the item is still all zero', () => {
    const stats = [group(100, 1000, { quillon: 99, vespar: 40 }), group(100, 1000, { quillon: 99, vespar: 40 })];
    const docTokens = [padded([...fill('quillon', 6), 'vespar']), padded([])];
    const input = { queryTokensPerDoc: docTokens.map(() => ['quillon', 'vespar']), docTokens, statsPerDoc: stats };
    expect(bm25ScoresWithStats(input.queryTokensPerDoc, input.docTokens, input.statsPerDoc).every((score) => score === 0)).toBe(true);
    expect(classifyAllZero(input)).toBe('mixed');
  });

  it('a census row sums its classes to its count and carries no still_all_zero number', () => {
    const row = censusRow({ fixtureMode: 'ingest', stats: 'tenant', items: 10, classes: ['mixed', 'no_term_overlap', 'mixed'], negativeNormalized: 1, reference: { count: 3, items: 10 } });
    expect(row.count).toBe(3);
    expect(row.classes.no_term_overlap + row.classes.all_negative_idf + row.classes.mixed).toBe(row.count);
    expect(row.matches_04_4_22).toBe(true);
    expect(Object.keys(row)).not.toContain('still_all_zero');
    expect(hasNegativeNormalized([1, 0.2, -0.1])).toBe(true);
    expect(hasNegativeNormalized([1, 0])).toBe(false);
  });
});

function fakeClient(rows: Array<Record<string, unknown>>): RpcClient {
  const answer = (fn: string): RpcResponse =>
    fn === 'rag_lexstats_status' ? { data: { state: 'ready', chunk_count: 100 }, error: null } : { data: rows, error: null };
  return {
    rpc(fn) {
      const promise = Promise.resolve(answer(fn));
      const request: RpcRequest = { abortSignal: () => request, then: (resolve, reject) => promise.then(resolve, reject) };
      return request;
    },
  };
}

describe('rebuilt inputs reproduce the reranker (04.4-23)', () => {
  const query = 'vespar tarn quillon';
  const docs = [
    { chunk_id: '00000000-0000-4000-8000-000000000001', content: 'vespar vespar loam tarn', section_path: ['Brask'] },
    { chunk_id: '00000000-0000-4000-8000-000000000002', content: 'tarn loam loam', section_path: [] },
    { chunk_id: '00000000-0000-4000-8000-000000000003', content: 'quillon loam vespar loam loam loam', section_path: ['Brask', 'Orrel'] },
    { chunk_id: '00000000-0000-4000-8000-000000000004', content: 'loam loam', section_path: [] },
  ];
  const statsRows = docs.map((doc, index) => ({
    chunk_id: doc.chunk_id,
    chunking_profile_id: 'legacy',
    language: 'en',
    chunk_count: 40 + index,
    total_len: 400 + 7 * index,
    terms: ['vespar', 'tarn', 'quillon'],
    dfs: [3 + index, 0, 30],
  }));

  it('pool and tenant: the rebuilt scores equal the product reranker output to 1e-9', async () => {
    const reranker = createLocalBm25Reranker();
    const texts = docs.map((doc) => (doc.section_path.length ? `${doc.section_path.join(' > ')}\n${doc.content}` : doc.content));
    const signal = new AbortController().signal;
    const pool = await reranker.rerank(query, texts, { signal });
    const provider = createTenantLocalStatsProvider({ client: fakeClient(statsRows), tenantKey: 's:explain-test', chunkIds: docs.map((doc) => doc.chunk_id) });
    const tenant = await reranker.rerank(query, texts, { signal, localStats: provider });
    expect(tenant.localStats).toBe('tenant');
    const poolInput = rebuildInput({ query, docs, statsRows: null });
    const tenantInput = rebuildInput({ query, docs, statsRows });
    expect(checkReproduction('syn-pool', decompose(poolInput).docs.map((doc) => doc.raw), pool.scores)).toBeLessThan(1e-9);
    expect(checkReproduction('syn-tenant', decompose(tenantInput).docs.map((doc) => doc.raw), tenant.scores)).toBeLessThan(1e-9);
  });

  it('a mismatch is an error naming the item id', () => {
    expect(() => checkReproduction('syn-item-7', [2, 1], [{ index: 0, score: 1 }, { index: 1, score: 0.4 }])).toThrow(/syn-item-7/);
  });
});

describe('output and CLI (04.4-23)', () => {
  it('an item explanation holds ids, codes and numbers only: no token or text reaches the JSON', () => {
    const docs = [
      { chunk_id: '00000000-0000-4000-8000-00000000000a', content: 'zorblatic vespar quintessa loam', section_path: ['Hidden Heading'] },
      { chunk_id: '00000000-0000-4000-8000-00000000000b', content: 'vespar loam loam', section_path: [] },
    ];
    const statsRows = docs.map((doc) => ({ chunk_id: doc.chunk_id, chunking_profile_id: 'legacy', language: 'en', chunk_count: 50, total_len: 500, terms: ['zorblatic', 'vespar'], dfs: [2, 5] }));
    const input = rebuildInput({ query: 'zorblatic vespar', docs, statsRows });
    const out = explainItem({
      itemId: 'syn-out-1',
      chunkIds: docs.map((doc) => doc.chunk_id),
      input,
      groups: statsRows.map((row) => ({ profile: row.chunking_profile_id, language: row.language, chunkCount: row.chunk_count, ownGroup: true })),
      traced: normalized(decompose(input).docs.map((doc) => doc.raw)).map((score, index) => ({ index, score })),
      boundary: 1,
      goldIndices: [1],
    });
    const json = JSON.stringify(out);
    for (const word of ['zorblatic', 'vespar', 'quintessa', 'loam', 'Hidden', 'Heading']) expect(json).not.toContain(word);
    const strings: string[] = [];
    const walk = (value: unknown): void => {
      if (typeof value === 'string') strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') Object.values(value).forEach(walk);
    };
    walk(out);
    expect(strings.length).toBeGreaterThan(0);
    for (const value of strings) expect(value.length).toBeLessThanOrEqual(36);
  });

  it('the CLI rejects any flag that would score the all-zero items with another idf form, and exports no such scorer', () => {
    expect(parseCli(['--mode', 'ingest', '--stats', 'tenant', '--all-zero', '--out', 'eval/out/04.4-23-x'])).toMatchObject({ command: 'explain', mode: 'ingest', stats: 'tenant', allZero: true });
    for (const flag of ['--idf', '--idf-form', '--lucene', '--still-all-zero']) {
      expect(() => parseCli(['--mode', 'ingest', '--stats', 'tenant', '--all-zero', '--out', 'eval/out/04.4-23-x', flag, 'lucene'])).toThrow();
    }
    expect(() => parseCli(['--mode', 'ingest', '--stats', 'pool', '--all-zero', '--out', 'eval/out/04.4-23-x'])).toThrow(/--inputs-from/);
    expect(() => parseCli(['--mode', 'ingest', '--stats', 'tenant', '--all-zero', '--out', 'eval/config/x'])).toThrow(/eval\/out/);
    const functions = Object.entries(explain).filter(([, value]) => typeof value === 'function').map(([name]) => name);
    expect(functions.filter((name) => /lucene|nonneg|floor(ed)?score|stillallzero|alt.*idf/i.test(name.replace(/_/g, '')))).toEqual([]);
  });
});

describe('run config and classes output (04.4-25)', () => {
  const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const scratch = path.join(REPO, 'eval/out', `04.4-25-explain-test-${process.pid}`);
  const base = ['--mode', 'prechunked', '--stats', 'tenant', '--all-zero', '--out', 'eval/out/04.4-25-x'];
  const voiceTenant = 'eval/config/runs/q62-voice-local-stats-tenant.json';
  afterAll(() => fs.rmSync(scratch, { recursive: true, force: true }));
  function writeConfig(name: string, body: Record<string, unknown>): string {
    fs.mkdirSync(scratch, { recursive: true });
    const file = path.join(scratch, name);
    fs.writeFileSync(file, JSON.stringify(body));
    return path.relative(REPO, file);
  }

  it('without --run-config the command keeps the default configuration and writes no classes file', () => {
    const options = parseCli(base);
    expect(options).toMatchObject({ command: 'explain', runConfig: null, classesOut: null });
    expect(DEFAULT_RUN_CONFIG).toBe('eval/config/runs/v2-default.json');
  });

  it('--run-config takes a config under eval/config/runs/ or eval/out/ and nothing else', () => {
    expect(parseCli([...base, '--run-config', voiceTenant])).toMatchObject({ runConfig: path.join(REPO, voiceTenant) });
    const gateConfig = writeConfig('voice-pool-classic-prechunked.json', {
      name: 'voice-pool-classic-prechunked',
      entry_profile: 'voice',
      env: { RAG_PIPELINE: 'v2', RAG_RERANKER: 'auto', COHERE_API_KEY: '', RAG_RERANK_LOCAL_STATS: 'pool', RAG_RERANK_LOCAL_IDF: 'classic' },
      overrides: null,
    });
    expect(parseCli(['--mode', 'prechunked', '--stats', 'pool', '--all-zero', '--out', 'eval/out/04.4-25-y', '--inputs-from', 'eval/out/04.4-25-x', '--run-config', gateConfig])).toMatchObject({
      runConfig: path.join(REPO, gateConfig),
    });
    for (const outside of ['package.json', 'eval/config/phase44-comparison.json', 'eval/baselines/fixture-baseline.json']) {
      expect(() => parseCli([...base, '--run-config', outside])).toThrow(/eval\/config\/runs\/ or eval\/out\//);
    }
    expect(() => parseCli([...base, '--run-config', 'eval/config/runs/no-such-config.json'])).toThrow(/run config/);
  });

  it('refuses a config that names another RAG_RERANK_LOCAL_STATS than --stats or an idf other than classic', () => {
    expect(() => parseCli(['--mode', 'prechunked', '--stats', 'pool', '--all-zero', '--out', 'eval/out/04.4-25-y', '--inputs-from', 'eval/out/04.4-25-x', '--run-config', voiceTenant])).toThrow(
      /RAG_RERANK_LOCAL_STATS/,
    );
    const lucene = writeConfig('lucene.json', { name: 'lucene', env: { RAG_PIPELINE: 'v2', RAG_RERANK_LOCAL_IDF: 'lucene' }, overrides: null });
    expect(() => parseCli([...base, '--run-config', lucene])).toThrow(/RAG_RERANK_LOCAL_IDF.*classic/);
    const odd = writeConfig('odd.json', { name: 'odd', env: { RAG_PIPELINE: 'v2', RAG_RERANK_LOCAL_IDF: 'other' }, overrides: null });
    expect(() => parseCli([...base, '--run-config', odd])).toThrow(/RAG_RERANK_LOCAL_IDF.*classic/);
    const classic = writeConfig('classic.json', { name: 'classic', env: { RAG_PIPELINE: 'v2', RAG_RERANK_LOCAL_IDF: 'classic' }, overrides: null });
    expect(parseCli([...base, '--run-config', classic])).toMatchObject({ runConfig: path.join(REPO, classic) });
    const answered = writeConfig('answered.json', { name: 'answered', env: { RAG_PIPELINE: 'v2' }, overrides: null, generator_model: 'fake/x' });
    expect(() => parseCli([...base, '--run-config', answered])).toThrow(/generator_model/);
  });

  it('--classes-out needs --all-zero and a file under eval/out/', () => {
    expect(parseCli([...base, '--classes-out', 'eval/out/04.4-25-x.classes.json'])).toMatchObject({ classesOut: path.join(REPO, 'eval/out/04.4-25-x.classes.json') });
    expect(() => parseCli(['--mode', 'prechunked', '--stats', 'tenant', '--items', 'en-x-001', '--out', 'eval/out/04.4-25-x', '--classes-out', 'eval/out/c.json'])).toThrow(/--all-zero/);
    expect(() => parseCli([...base, '--classes-out', 'eval/config/c.json'])).toThrow(/eval\/out/);
    for (const flag of ['--idf', '--classes', '--lucene']) expect(() => parseCli([...base, flag, 'lucene'])).toThrow();
  });

  it('a run config is handed to the harness as the harness serves it: entry profile and overrides kept, env applied when the session is prepared', async () => {
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    const voice = loadRunConfig(path.join(REPO, voiceTenant));
    const handed = harnessRunConfig(voice);
    expect(handed).toEqual({ ...voice, env: {} });
    expect(handed.entryProfile).toBe('voice');
    expect(voice.env.RAG_RERANKER).toBe('auto');
  });

  it('the classes file holds ids and codes only, sorted per class', () => {
    const file = buildClassesFile({
      runConfig: 'eval/out/04.4-25-gate/configs/v2-default-tenant-classic-ingest.json',
      fixtureMode: 'ingest',
      stats: 'tenant',
      goldenInForceSha256: 'a'.repeat(64),
      itemsScored: 5,
      explained: [
        { item_id: 'zh-general-009', all_zero: true, class: 'mixed' },
        { item_id: 'en-general-002', all_zero: true, class: 'no_term_overlap' },
        { item_id: 'en-general-001', all_zero: true, class: 'mixed' },
        { item_id: 'it-general-003', all_zero: false, class: null },
      ],
    });
    expect(Object.keys(file).sort()).toEqual(['classes', 'fixture_mode', 'golden_in_force_sha256', 'idf', 'items_scored', 'run_config', 'schema_version', 'stats']);
    expect(file).toMatchObject({ schema_version: 1, idf: 'classic', fixture_mode: 'ingest', stats: 'tenant', items_scored: 5 });
    expect(Object.keys(file.classes).sort()).toEqual(['all_negative_idf', 'mixed', 'no_term_overlap']);
    expect(file.classes).toEqual({ no_term_overlap: ['en-general-002'], all_negative_idf: [], mixed: ['en-general-001', 'zh-general-009'] });
    for (const ids of Object.values(file.classes)) for (const id of ids) expect(typeof id === 'string' && id.length <= 64).toBe(true);
    expect(() =>
      buildClassesFile({ runConfig: 'x', fixtureMode: 'ingest', stats: 'tenant', goldenInForceSha256: 'a'.repeat(64), itemsScored: 1, explained: [{ item_id: 'en-x-001', all_zero: true, class: null }] }),
    ).toThrow(/class/);
  });
});

describe('rerank query of a trace (04.4-25)', () => {
  const question = 'which vespar does the quintessa name';
  it('multi_turn under the query layer: the condensed standalone query is what the reranker scored', () => {
    const trace = { query_transforms: [{ transform: 'condense', kind: 'condensed', status: 'ok', text: 'which vespar does the zorblatic quintessa name', reason: null }] };
    expect(rerankQueryOf(trace, question)).toBe('which vespar does the zorblatic quintessa name');
  });
  it('falls back to the golden question when no condense step ran or it left the query as it was', () => {
    expect(rerankQueryOf({}, question)).toBe(question);
    expect(rerankQueryOf({ query_transforms: [] }, question)).toBe(question);
    expect(rerankQueryOf({ query_transforms: [{ transform: 'condense', kind: 'none', status: 'ok', text: null }] }, question)).toBe(question);
    for (const status of ['timeout', 'error', 'skipped', 'disabled']) {
      expect(rerankQueryOf({ query_transforms: [{ transform: 'condense', kind: 'condensed', status, text: 'other words' }] }, question)).toBe(question);
    }
    expect(rerankQueryOf({ query_transforms: [{ transform: 'normalize_dates', kind: 'date_range', status: 'ok', text: 'other words' }] }, question)).toBe(question);
    expect(rerankQueryOf({ query_transforms: [{ transform: 'condense', kind: 'condensed', status: 'ok', text: '  ' }] }, question)).toBe(question);
  });
});
