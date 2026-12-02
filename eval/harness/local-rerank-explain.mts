/**
 * Plan 04.4-23 (D-59): why local_bm25 scores a candidate where it does, from the inputs the reranker received.
 *
 *   --mode prechunked|ingest --stats pool|tenant (--items <id,...> | --all-zero) --out <eval/out/...> [--inputs-from <tenant run dir>]
 *       runs the default v2 configuration in process (eval/config/runs/v2-default.json, RAG_RERANK_LOCAL_STATS from --stats) with a
 *       recording wrapper around the admin client's rpc (setRagDepsForTests), rebuilds what the reranker received for every item
 *       (candidate ids in rerank order from the rag_lexical_rerank_stats call, chunk text from the search rows of the same request,
 *       tokens from the exported tokenizer) and checks that the rebuilt scores reproduce the traced rerank scores to 1e-9. A pool run
 *       makes no statistics read, so it takes the candidate ids from a tenant run of the same mode (--inputs-from). One JSON line per
 *       selected item: ids, counts, df, N, lengths, scores and codes; never a query, chunk text or token (terms are query-token indexes).
 *       Plan 04.4-25: --run-config <file under eval/config/runs/ or eval/out/> runs that configuration instead (RAG_RERANK_LOCAL_STATS still
 *       from --stats; an idf other than classic is refused; a voice entry profile is served as the harness serves it), and
 *       --classes-out <file under eval/out/> (with --all-zero) writes the all-zero ids of that run by class: ids and codes only.
 *   --report --runs <dir> --out <dir>
 *       diagnosis.json and diagnosis.md from the four runs <dir>/04.4-23-<mode>-<stats>.
 *
 * The scores are recomputed with the reranker's own exported functions (bm25Scores, bm25ScoresWithStats) and a decomposition asserted
 * equal to them; a single change at a time is applied only to an item that is not all zero (D-61: no count of all-zero items under
 * another idf form exists before plan 04.4-25 registers it). No product file is read for writing; nothing under eval/config/,
 * eval/baselines/ or the 04.4-22 report directory is written.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { lexicalTokens, queryLexicalTokens } from '../../src/lib/rag/lexical/tokenize.ts';
import { bm25Scores, bm25ScoresWithStats } from '../../src/lib/rag/rerank/local-bm25.ts';
import { rerankText } from '../../src/lib/rag/rerank/text.ts';
import type { LocalStatsGroup, RerankScore } from '../../src/lib/rag/rerank/types.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_ROOT = path.join(REPO_ROOT, 'eval/out');
const REPORT_DIR = path.join(REPO_ROOT, 'eval/reports/phase-04.4-local-rerank-diagnosis');
const RUN_CONFIG_DIR = path.join(REPO_ROOT, 'eval/config/runs');
const STATS_RPC = 'rag_lexical_rerank_stats';
export const SCANNED_ITEM = 'en-scanned-001';
/** The 04.4-22 artifacts this plan must leave byte-identical (read for their hashes only). */
export const ARTIFACTS_04_4_22 = [
  'eval/config/phase44-local-rerank-stats-comparison.json',
  'eval/reports/phase-04.4-local-rerank-stats/gate.json',
  'eval/reports/phase-04.4-local-rerank-stats/gate.md',
  'eval/reports/phase-04.4-local-rerank-stats/impact.json',
  'eval/reports/phase-04.4-local-rerank-stats/impact.md',
  'eval/decisions/04.4-local-rerank-stats.md',
] as const;

// The constants of src/lib/rag/rerank/local-bm25.ts; the decomposition tests assert equality with its exported functions.
const K1 = 1.2;
const B = 0.75;
const MIN_GROUP_CHUNKS = 10;
const NEAR_MISS_SHARE = 0.01;
const REPRODUCTION_TOLERANCE = 1e-9;

export const CAUSE_CODES = ['negative_idf', 'length_normalization', 'corpus_frequency', 'df_clamp_noise', 'stats_group', 'boundary_only', 'combined', 'other'] as const;
export type CauseCode = (typeof CAUSE_CODES)[number];
export const CHANGES = ['idf_nonneg', 'pool_avgdl', 'pool_corpus', 'no_df_clamp'] as const;
export type Change = (typeof CHANGES)[number];
export const ALL_ZERO_CLASSES = ['no_term_overlap', 'all_negative_idf', 'mixed'] as const;
export type AllZeroClass = (typeof ALL_ZERO_CLASSES)[number];
const CHANGE_CAUSE: Record<Change, CauseCode> = {
  idf_nonneg: 'negative_idf',
  pool_avgdl: 'length_normalization',
  pool_corpus: 'corpus_frequency',
  no_df_clamp: 'df_clamp_noise',
};

export interface ExplainInput {
  queryTokensPerDoc: string[][];
  docTokens: string[][];
  /** Present: tenant statistics served the request (one group per document). Absent or null: pool statistics. */
  statsPerDoc?: readonly LocalStatsGroup[] | null;
}

export interface TermRow {
  term_index: number;
  tf: number;
  df: number;
  n: number;
  idf: number;
  /** 1 - b + b * length / average length. */
  length_norm: number;
  /** tf (k1 + 1) / (tf + k1 * length_norm). */
  tf_weight: number;
  contribution: number;
  /** Pool: always true. Tenant: whether the group has a df counter for the term (absent: clamped to 1). */
  counter: boolean;
}

export interface DocRow {
  doc_index: number;
  length: number;
  avg_length: number;
  n: number;
  raw: number;
  terms: TermRow[];
}

export interface Decomposition {
  stats: 'pool' | 'tenant';
  docs: DocRow[];
}

export interface Counterfactual {
  change: Change;
  rank: number;
  restores: boolean;
}

export interface CauseEvidence {
  /** The gold chunk's rank in the rerank order under the measured statistics. */
  rank: number;
  /** How many reranked candidates the context takes (the trace's candidate count). */
  boundary: number;
  counterfactuals: Counterfactual[];
  /** The gold chunk's statistics group: whether it is the group of its own chunking profile and language, and its chunk count. */
  statsGroup: { ownGroup: boolean; chunkCount: number } | null;
  /** Raw score of the candidate at the boundary minus the gold chunk's raw score. */
  rawGap: number | null;
  /** Largest raw score of the request (the normalization maximum). */
  poolMax: number | null;
}

interface Basis {
  n: number;
  avg: number;
  df(_term: string): { df: number; counter: boolean };
  idf(_n: number, _df: number): number;
}

const classicIdf = (n: number, df: number): number => Math.log((n - df + 0.5) / (df + 0.5));
/** The non-negative form plan 04.4-24 would build (D-60), applied here to one non-all-zero item only. */
const shiftedIdf = (n: number, df: number): number => Math.log(1 + (n - df + 0.5) / (df + 0.5));

interface PoolContext {
  n: number;
  avg: number;
  df: Map<string, number>;
}

function poolContext(docTokens: string[][]): PoolContext {
  const df = new Map<string, number>();
  for (const tokens of docTokens) {
    const seen = new Set<string>();
    for (const term of tokens) {
      if (seen.has(term)) continue;
      seen.add(term);
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }
  const n = docTokens.length;
  const total = docTokens.reduce((sum, tokens) => sum + tokens.length, 0);
  return { n, avg: total / n || 1, df };
}

function poolBasis(pool: PoolContext): Basis {
  return { n: pool.n, avg: pool.avg, df: (term) => ({ df: pool.df.get(term) ?? 1, counter: true }), idf: classicIdf };
}

function tenantBasis(stats: LocalStatsGroup, pool: PoolContext, change: Change | null): Basis {
  const n = stats.chunkCount;
  const clamped = (term: string) => ({ df: Math.min(Math.max(stats.df.get(term) ?? 0, 1), n), counter: stats.df.has(term) });
  const basis: Basis = { n, avg: stats.totalLength / n || 1, df: clamped, idf: classicIdf };
  if (change === 'idf_nonneg') return { ...basis, idf: shiftedIdf };
  if (change === 'pool_avgdl') return { ...basis, avg: pool.avg };
  if (change === 'pool_corpus') return { ...basis, n: pool.n, df: (term) => ({ df: pool.df.get(term) ?? 1, counter: true }) };
  if (change === 'no_df_clamp') {
    return { ...basis, df: (term) => (stats.df.has(term) ? clamped(term) : { df: 0, counter: false }) };
  }
  return basis;
}

function basisFor(input: ExplainInput, index: number, pool: PoolContext, change: Change | null): Basis {
  const stats = input.statsPerDoc?.[index];
  if (input.statsPerDoc) {
    if (!stats) throw new Error(`[Local Rerank Explain] document ${index} has no statistics group`);
    return tenantBasis(stats, pool, change);
  }
  if (change !== null) throw new Error('[Local Rerank Explain] a single change needs tenant statistics');
  return poolBasis(pool);
}

/** The reranker's raw score of one document, term by term in query order (the same arithmetic as rawBm25ForDoc). */
function docRow(queryTerms: string[], docTerms: string[], index: number, basis: Basis): DocRow {
  const termFreq = new Map<string, number>();
  for (const term of docTerms) termFreq.set(term, (termFreq.get(term) ?? 0) + 1);
  const docLength = docTerms.length;
  let score = 0;
  const terms: TermRow[] = queryTerms.map((term, termIndex) => {
    const tf = termFreq.get(term) ?? 0;
    const { df, counter } = basis.df(term);
    const idf = basis.idf(basis.n, df);
    const lengthNorm = 1 - B + B * (docLength / basis.avg);
    if (tf === 0) return { term_index: termIndex, tf, df, n: basis.n, idf, length_norm: lengthNorm, tf_weight: 0, contribution: 0, counter };
    const weight = (tf * (K1 + 1)) / (tf + K1 * lengthNorm);
    const contribution = idf * weight;
    score += contribution;
    return { term_index: termIndex, tf, df, n: basis.n, idf, length_norm: lengthNorm, tf_weight: weight, contribution, counter };
  });
  return { doc_index: index, length: docLength, avg_length: basis.avg, n: basis.n, raw: score, terms };
}

function rows(input: ExplainInput, change: Change | null): DocRow[] {
  const pool = poolContext(input.docTokens);
  return input.docTokens.map((docTerms, index) => docRow(input.queryTokensPerDoc[index] ?? [], docTerms, index, basisFor(input, index, pool, change)));
}

/** Per document and per query-token index: tf, df, N, idf, the length factor and the contribution; their sum is the raw score. */
export function decompose(input: ExplainInput): Decomposition {
  const docs = rows(input, null);
  const exported = input.statsPerDoc
    ? bm25ScoresWithStats(input.queryTokensPerDoc, input.docTokens, [...input.statsPerDoc])
    : bm25Scores(input.queryTokensPerDoc, input.docTokens);
  const mine = normalizeByMax(docs.map((doc) => doc.raw));
  mine.forEach((value, index) => {
    if (Math.abs(value - (exported[index] ?? Number.NaN)) > 1e-12) {
      throw new Error(`[Local Rerank Explain] decomposition differs from the exported scorer at document ${index}`);
    }
  });
  return { stats: input.statsPerDoc ? 'tenant' : 'pool', docs };
}

/** The reranker's normalization: by the request's largest raw score, all zero when none is positive. */
export function normalizeByMax(raw: number[]): number[] {
  const max = Math.max(...raw, 0);
  if (max === 0) return raw.map(() => 0);
  return raw.map((value) => value / max);
}

/** 1-based rank in the rank stage's order: score descending, ties by input position. */
export function rankOf(scores: number[], index: number): number {
  const order = scores.map((score, position) => ({ score, position })).sort((a, b) => (b.score !== a.score ? b.score - a.score : a.position - b.position));
  return order.findIndex((entry) => entry.position === index) + 1;
}

function rerankOrder(scores: number[]): number[] {
  return scores
    .map((score, position) => ({ score, position }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.position - b.position))
    .map((entry) => entry.position);
}

/**
 * The gold document's rank under each single change of the tenant statistics. Refuses pool inputs (nothing to change) and all-zero
 * inputs: D-61 keeps any count of all-zero items under another idf form out of this plan.
 */
export function counterfactuals(input: ExplainInput, goldIndex: number, boundary: number): Counterfactual[] {
  if (!input.statsPerDoc) throw new Error('[Local Rerank Explain] counterfactuals need tenant statistics');
  const baseline = rows(input, null).map((doc) => doc.raw);
  if (Math.max(...baseline, 0) <= 0) throw new Error('[Local Rerank Explain] counterfactuals refuse an all-zero input (D-61)');
  if (goldIndex < 0 || goldIndex >= input.docTokens.length) throw new Error('[Local Rerank Explain] gold index out of range');
  return CHANGES.map((change) => {
    const rank = rankOf(normalizeByMax(rows(input, change).map((doc) => doc.raw)), goldIndex);
    return { change, rank, restores: rank <= boundary };
  });
}

export function restoringChanges(rows_: readonly Counterfactual[]): Change[] {
  return rows_.filter((row) => row.restores).map((row) => row.change);
}

/**
 * One code of the closed list (D-59). Order: a statistics group that is not the chunk's own (or holds fewer than 10 chunks); a miss by
 * one place with a raw gap below 1% of the request maximum (any perturbation would flip it, so no single change is evidence); then the
 * single changes that restore the gold chunk (two or more: combined); none: other.
 */
export function causeOf(evidence: CauseEvidence): CauseCode {
  if (evidence.rank <= evidence.boundary) throw new Error('[Local Rerank Explain] the gold chunk is inside the boundary; nothing to explain');
  const group = evidence.statsGroup;
  if (group && (!group.ownGroup || group.chunkCount < MIN_GROUP_CHUNKS)) return 'stats_group';
  if (
    evidence.rank === evidence.boundary + 1 &&
    evidence.rawGap !== null &&
    evidence.poolMax !== null &&
    evidence.poolMax > 0 &&
    evidence.rawGap < NEAR_MISS_SHARE * evidence.poolMax
  ) {
    return 'boundary_only';
  }
  const restoring = restoringChanges(evidence.counterfactuals);
  if (restoring.length >= 2) return 'combined';
  if (restoring.length === 1) return CHANGE_CAUSE[restoring[0] as Change];
  return 'other';
}

/** D-60: 04.4-24 builds the idf switch only when the negative idf is the scanned cause (alone or combined) or an all-zero class. */
export function idfFloorIndicated(cause: CauseCode, rows_: readonly Counterfactual[], classes: ReadonlyArray<Record<AllZeroClass, number>>): boolean {
  if (cause === 'negative_idf') return true;
  if (cause === 'combined' && restoringChanges(rows_).includes('idf_nonneg')) return true;
  return classes.some((row) => row.all_negative_idf > 0);
}

/** The class of an all-zero item under its own statistics: no shared term, every shared term with idf at or below zero, or mixed. */
export function classifyAllZero(input: ExplainInput): AllZeroClass {
  const docs = rows(input, null);
  if (Math.max(...docs.map((doc) => doc.raw), 0) > 0) throw new Error('[Local Rerank Explain] classifyAllZero classifies all-zero inputs only');
  const matching = docs.flatMap((doc) => doc.terms.filter((term) => term.tf > 0));
  if (matching.length === 0) return 'no_term_overlap';
  return matching.every((term) => term.idf <= 0) ? 'all_negative_idf' : 'mixed';
}

export function isAllZero(scores: readonly number[]): boolean {
  return scores.length > 0 && scores.every((score) => score === 0);
}

/** A classic score that normalized below zero (a negative raw score beside a positive maximum); report-only. */
export function hasNegativeNormalized(scores: readonly number[]): boolean {
  return scores.some((score) => score < 0);
}

export interface CensusRow {
  fixture_mode: string;
  stats: 'pool' | 'tenant';
  items: number;
  count: number;
  classes: Record<AllZeroClass, number>;
  negative_normalized: number;
  reference_04_4_22: { count: number; items: number } | null;
  matches_04_4_22: boolean | null;
}

export function censusRow(args: {
  fixtureMode: string;
  stats: 'pool' | 'tenant';
  items: number;
  classes: readonly AllZeroClass[];
  negativeNormalized: number;
  reference: { count: number; items: number } | null;
}): CensusRow {
  const classes = Object.fromEntries(ALL_ZERO_CLASSES.map((name) => [name, args.classes.filter((value) => value === name).length])) as Record<AllZeroClass, number>;
  const count = args.classes.length;
  return {
    fixture_mode: args.fixtureMode,
    stats: args.stats,
    items: args.items,
    count,
    classes,
    negative_normalized: args.negativeNormalized,
    reference_04_4_22: args.reference,
    matches_04_4_22: args.reference ? args.reference.count === count && args.reference.items === args.items : null,
  };
}

export interface CapturedDoc {
  chunk_id: string;
  content: string;
  section_path?: readonly string[] | null;
}

export interface StatsRow {
  chunk_id: string;
  chunking_profile_id?: string | null;
  language?: string | null;
  chunk_count: number | string;
  total_len: number | string;
  terms: unknown[];
  dfs: unknown[];
}

/** The groups the reranker received, as createTenantLocalStatsProvider parses the rag_lexical_rerank_stats rows. */
export function statsFromRows(statsRows: readonly StatsRow[], chunkIds: readonly string[]): LocalStatsGroup[] {
  const byId = new Map<string, LocalStatsGroup>();
  for (const row of statsRows) {
    const df = new Map<string, number>();
    row.terms.forEach((term, index) => {
      const count = Number(row.dfs[index]);
      if (typeof term === 'string' && Number.isFinite(count) && count > 0) df.set(term, count);
    });
    byId.set(row.chunk_id, { chunkCount: Number(row.chunk_count) || 0, totalLength: Number(row.total_len) || 0, df });
  }
  return chunkIds.map((id) => {
    const stats = byId.get(id);
    if (!stats) throw new Error(`[Local Rerank Explain] no statistics row for a candidate`);
    return stats;
  });
}

/** The reranker's inputs from captured text: the query tokens for every document, the tokens of each rerank text, the groups. */
export function rebuildInput(args: { query: string; docs: readonly CapturedDoc[]; statsRows: readonly StatsRow[] | null }): ExplainInput {
  const queryTokens = queryLexicalTokens(args.query);
  return {
    queryTokensPerDoc: args.docs.map(() => queryTokens),
    docTokens: args.docs.map((doc) => lexicalTokens(rerankText({ sectionPath: doc.section_path ?? [], content: doc.content }).text)),
    statsPerDoc: args.statsRows ? statsFromRows(args.statsRows, args.docs.map((doc) => doc.chunk_id)) : null,
  };
}

export class RerankCaptureMismatch extends Error {
  readonly code = 'rerank_capture_seam_missing';
}

/** The largest difference between the rebuilt normalized scores and the traced ones; above 1e-9 it is an error naming the item. */
export function checkReproduction(itemId: string, raw: readonly number[], traced: readonly RerankScore[], tolerance = REPRODUCTION_TOLERANCE): number {
  const rebuilt = normalizeByMax([...raw]);
  let max = 0;
  for (const entry of traced) {
    const value = rebuilt[entry.index];
    const diff = value === undefined ? Number.POSITIVE_INFINITY : Math.abs(value - entry.score);
    if (!(diff <= tolerance)) {
      throw new RerankCaptureMismatch(`rerank_capture_seam_missing: item ${itemId} candidate ${entry.index} differs by ${String(diff)}`);
    }
    max = Math.max(max, diff);
  }
  return max;
}

export interface GroupInfo {
  profile: string | null;
  language: string | null;
  chunkCount: number;
  /** Whether the group is the chunk's own chunking profile and language; null when it was not checked. */
  ownGroup: boolean | null;
}

export interface ExplainedDoc {
  chunk_id: string;
  rank: number;
  raw: number;
  normalized: number;
  length: number;
  avg_length: number;
  n: number;
  group: { profile: string | null; language: string | null; chunk_count: number; own_group: boolean | null } | null;
  terms: TermRow[];
}

export interface ItemExplanation {
  item_id: string;
  stats: 'pool' | 'tenant';
  candidates: number;
  boundary: number;
  reproduced: { checked: number; max_abs_diff: number };
  all_zero: boolean;
  class: AllZeroClass | null;
  negative_normalized: boolean;
  query_terms: number;
  gold: Array<{ chunk_id: string; rank: number; raw: number; normalized: number }>;
  gold_rank: number | null;
  decomposition: ExplainedDoc[];
  counterfactuals: Counterfactual[] | null;
  near_miss: { raw_gap: number; pool_max: number } | null;
  cause: CauseCode | null;
}

function explainedDoc(row: DocRow, chunkId: string, rank: number, normalized: number, group: GroupInfo | null | undefined): ExplainedDoc {
  return {
    chunk_id: chunkId,
    rank,
    raw: row.raw,
    normalized,
    length: row.length,
    avg_length: row.avg_length,
    n: row.n,
    group: group ? { profile: group.profile, language: group.language, chunk_count: group.chunkCount, own_group: group.ownGroup } : null,
    terms: row.terms,
  };
}

/**
 * One item: reproduction against the traced scores, the all-zero class, the gold chunk's rank, the decomposition of the gold chunk and
 * of every candidate that outranks it, and (tenant statistics, gold below the boundary, not all zero) the single changes and the cause.
 */
export function explainItem(args: {
  itemId: string;
  chunkIds: readonly string[];
  input: ExplainInput;
  groups?: ReadonlyArray<GroupInfo | null> | null;
  traced: readonly RerankScore[];
  boundary: number;
  goldIndices: readonly number[];
}): ItemExplanation {
  const { input } = args;
  if (args.chunkIds.length !== input.docTokens.length) throw new Error(`[Local Rerank Explain] item ${args.itemId}: ${args.chunkIds.length} ids for ${input.docTokens.length} documents`);
  const decomposition = decompose(input);
  const raw = decomposition.docs.map((doc) => doc.raw);
  const maxDiff = checkReproduction(args.itemId, raw, args.traced);
  const normalized = normalizeByMax(raw);
  const order = rerankOrder(normalized);
  const rankByIndex = new Map(order.map((position, rank) => [position, rank + 1]));
  const allZero = Math.max(...raw, 0) <= 0;
  const gold = args.goldIndices
    .map((index) => ({ chunk_id: args.chunkIds[index] as string, rank: rankByIndex.get(index) as number, raw: raw[index] as number, normalized: normalized[index] as number, index }))
    .sort((a, b) => a.rank - b.rank);
  const best = gold[0];
  const docs: ExplainedDoc[] = [];
  if (best && !allZero) {
    for (const position of order.slice(0, best.rank)) {
      docs.push(explainedDoc(decomposition.docs[position] as DocRow, args.chunkIds[position] as string, rankByIndex.get(position) as number, normalized[position] as number, args.groups?.[position]));
    }
  }
  let rowsCf: Counterfactual[] | null = null;
  let nearMiss: ItemExplanation['near_miss'] = null;
  let cause: CauseCode | null = null;
  if (best && !allZero && input.statsPerDoc && best.rank > args.boundary) {
    rowsCf = counterfactuals(input, best.index, args.boundary);
    const atBoundary = order[args.boundary - 1];
    const poolMax = Math.max(...raw, 0);
    nearMiss = atBoundary === undefined ? null : { raw_gap: (raw[atBoundary] as number) - best.raw, pool_max: poolMax };
    const group = args.groups?.[best.index];
    cause = causeOf({
      rank: best.rank,
      boundary: args.boundary,
      counterfactuals: rowsCf,
      statsGroup: group ? { ownGroup: group.ownGroup !== false, chunkCount: group.chunkCount } : null,
      rawGap: nearMiss?.raw_gap ?? null,
      poolMax,
    });
  }
  return {
    item_id: args.itemId,
    stats: decomposition.stats,
    candidates: args.chunkIds.length,
    boundary: args.boundary,
    reproduced: { checked: args.traced.length, max_abs_diff: maxDiff },
    all_zero: allZero,
    class: allZero ? classifyAllZero(input) : null,
    negative_normalized: hasNegativeNormalized(normalized),
    query_terms: input.queryTokensPerDoc[0]?.length ?? 0,
    gold: gold.map((entry) => ({ chunk_id: entry.chunk_id, rank: entry.rank, raw: entry.raw, normalized: entry.normalized })),
    gold_rank: best?.rank ?? null,
    decomposition: docs,
    counterfactuals: rowsCf,
    near_miss: nearMiss,
    cause,
  };
}

// ---------- classes file (plan 04.4-25)

export const DEFAULT_RUN_CONFIG = 'eval/config/runs/v2-default.json';

export interface ClassesFile {
  schema_version: 1;
  run_config: string;
  fixture_mode: 'prechunked' | 'ingest';
  stats: 'pool' | 'tenant';
  idf: 'classic';
  golden_in_force_sha256: string;
  items_scored: number;
  classes: Record<AllZeroClass, string[]>;
}

/** The classes file of one classic run (the contract the 04.4-25 gate reads): the all-zero item ids by class, sorted. */
export function buildClassesFile(args: {
  runConfig: string;
  fixtureMode: 'prechunked' | 'ingest';
  stats: 'pool' | 'tenant';
  goldenInForceSha256: string;
  itemsScored: number;
  explained: ReadonlyArray<Pick<ItemExplanation, 'item_id' | 'all_zero' | 'class'>>;
}): ClassesFile {
  const classes = Object.fromEntries(ALL_ZERO_CLASSES.map((name) => [name, [] as string[]])) as Record<AllZeroClass, string[]>;
  for (const entry of args.explained) {
    if (!entry.all_zero) continue;
    if (entry.class === null) throw new Error(`[Local Rerank Explain] all-zero item ${entry.item_id} has no class`);
    classes[entry.class].push(entry.item_id);
  }
  for (const name of ALL_ZERO_CLASSES) classes[name].sort();
  return {
    schema_version: 1,
    run_config: args.runConfig,
    fixture_mode: args.fixtureMode,
    stats: args.stats,
    idf: 'classic',
    golden_in_force_sha256: args.goldenInForceSha256,
    items_scored: args.itemsScored,
    classes,
  };
}

/**
 * The run config handed to runEval with a retained session: its env is applied when the session is prepared (runEval refuses an env
 * beside a retained session), and the entry profile and overrides go to the requests as the harness sends them.
 */
export function harnessRunConfig<T extends { env: Record<string, string> }>(config: T): T {
  return { ...config, env: {} };
}

/** --run-config: what the explain tool cannot serve, a statistics value other than --stats, or an idf other than classic is refused. */
function checkRunConfigFile(file: string, stats: 'pool' | 'tenant'): void {
  const shown = path.relative(REPO_ROOT, file);
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`--run-config: run config ${shown} is not readable JSON`);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`--run-config: run config ${shown} must be a JSON object`);
  const body = raw as Record<string, unknown>;
  for (const key of ['chunking_profiles', 'generator_model', 'selected_model']) {
    if (body[key] !== undefined) throw new Error(`--run-config: ${key} is not served by the explain tool (retrieval of the eval and voice entries only)`);
  }
  const env = body.env && typeof body.env === 'object' ? (body.env as Record<string, unknown>) : {};
  if (env.RAG_RERANK_LOCAL_STATS !== undefined && env.RAG_RERANK_LOCAL_STATS !== stats) {
    throw new Error(`--run-config sets RAG_RERANK_LOCAL_STATS to another value than --stats ${stats}; the statistics come from --stats`);
  }
  if (env.RAG_RERANK_LOCAL_IDF !== undefined && env.RAG_RERANK_LOCAL_IDF !== 'classic') {
    throw new Error('--run-config sets RAG_RERANK_LOCAL_IDF to a value other than classic; the classes are taken from classic inputs only');
  }
}

// ---------- CLI

export type CliOptions =
  | {
      command: 'explain';
      mode: 'prechunked' | 'ingest';
      stats: 'pool' | 'tenant';
      items: string[];
      allZero: boolean;
      out: string;
      inputsFrom: string | null;
      runConfig: string | null;
      classesOut: string | null;
    }
  | { command: 'report'; runs: string; out: string };

function underDir(file: string, dir: string): boolean {
  const relative = path.relative(dir, path.resolve(REPO_ROOT, file));
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/** Strict flags: an unknown flag (any other idf form, a still-all-zero count) is refused. */
export function parseCli(argv: string[]): CliOptions {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      mode: { type: 'string' },
      stats: { type: 'string' },
      items: { type: 'string' },
      'all-zero': { type: 'boolean', default: false },
      out: { type: 'string' },
      'inputs-from': { type: 'string' },
      report: { type: 'boolean', default: false },
      runs: { type: 'string' },
      'run-config': { type: 'string' },
      'classes-out': { type: 'string' },
    },
  });
  if (values.report) {
    if (!values.runs || !values.out) throw new Error('--report needs --runs <dir> and --out <dir>');
    const out = path.resolve(REPO_ROOT, values.out);
    if (out !== REPORT_DIR && !underDir(out, OUT_ROOT)) throw new Error('--report --out must be eval/reports/phase-04.4-local-rerank-diagnosis or a directory under eval/out/');
    return { command: 'report', runs: path.resolve(REPO_ROOT, values.runs), out };
  }
  const mode = values.mode;
  if (mode !== 'prechunked' && mode !== 'ingest') throw new Error('--mode must be prechunked or ingest');
  const stats = values.stats;
  if (stats !== 'pool' && stats !== 'tenant') throw new Error('--stats must be pool or tenant');
  const items = (values.items ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  if (items.length === 0 && !values['all-zero']) throw new Error('give --items <id,...> or --all-zero');
  if (!values.out || !underDir(values.out, OUT_ROOT)) throw new Error('--out must be a directory under eval/out/');
  const inputsFrom = values['inputs-from'] ?? null;
  if (stats === 'pool' && !inputsFrom) throw new Error('--stats pool needs --inputs-from <a tenant run of the same mode>: a pool rerank reads no statistics');
  if (inputsFrom && !underDir(inputsFrom, OUT_ROOT)) throw new Error('--inputs-from must be a directory under eval/out/');
  let runConfig: string | null = null;
  if (values['run-config'] !== undefined) {
    const file = path.resolve(REPO_ROOT, values['run-config']);
    if (!underDir(file, RUN_CONFIG_DIR) && !underDir(file, OUT_ROOT)) throw new Error('--run-config must be a run config under eval/config/runs/ or eval/out/');
    checkRunConfigFile(file, stats);
    runConfig = file;
  }
  let classesOut: string | null = null;
  if (values['classes-out'] !== undefined) {
    if (!values['all-zero']) throw new Error('--classes-out needs --all-zero: the classes are those of the all-zero items');
    if (!underDir(values['classes-out'], OUT_ROOT)) throw new Error('--classes-out must be a file under eval/out/');
    classesOut = path.resolve(REPO_ROOT, values['classes-out']);
  }
  return {
    command: 'explain',
    mode,
    stats,
    items,
    allZero: values['all-zero'],
    out: path.resolve(REPO_ROOT, values.out),
    inputsFrom: inputsFrom ? path.resolve(REPO_ROOT, inputsFrom) : null,
    runConfig,
    classesOut,
  };
}

interface RecordedCall {
  item: string | null;
  name: string;
  args: Record<string, unknown>;
  data: unknown;
}

interface GoldenLine {
  id: string;
  question: string;
  category: string;
  tags?: string[] | null;
  review_status?: string;
  gold_evidence?: Array<{ document: string; quote: string }>;
}

interface TraceLine {
  item_id: string;
  candidates?: Array<{ chunk_id: string; rerank_score?: number | null }>;
  /** 04.4-25: voice-entry traces carry the reranked list here; `candidates` stays [] for voice. */
  voice_rank_candidates?: Array<{ chunk_id: string; rerank_score?: number | null }>;
  stage_status?: Record<string, string>;
  query_transforms?: TraceQueryTransform[] | null;
}

interface TraceQueryTransform {
  transform?: string;
  kind?: string;
  status?: string;
  text?: string | null;
}

/** The reranked list of one trace: the voice field on voice-entry traces, else the candidates. */
export function rankedCandidatesOf(trace: Pick<TraceLine, 'candidates' | 'voice_rank_candidates'>) {
  return trace.voice_rank_candidates ?? trace.candidates ?? [];
}

/**
 * 04.4-25: the query the reranker scored. Under the query layer (the voice entry's condense_history) a multi_turn item is reranked on
 * the condensed standalone query, so a condense step with status ok and kind condensed gives its text; otherwise the golden question.
 * The statistics-read term check and the 1e-9 reproduction check still stop a run whose choice is wrong.
 */
export function rerankQueryOf(trace: { query_transforms?: ReadonlyArray<TraceQueryTransform> | null }, question: string): string {
  const condensed = (trace.query_transforms ?? []).find(
    (step) => step.transform === 'condense' && step.status === 'ok' && step.kind === 'condensed' && typeof step.text === 'string' && step.text.trim() !== '',
  );
  return condensed ? (condensed.text as string) : question;
}

/** rag_eval.matching.normalize_text: NFKC, case-folded, whitespace and punctuation removed. */
function normalizeSpanText(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');
}

/** Wraps an rpc request so its answer is recorded under the item being served; every other member passes through. */
function recordingRequest(request: object, name: string, args: Record<string, unknown>, sink: RecordedCall[], item: () => string | null): object {
  return new Proxy(request, {
    get(target, prop) {
      if (prop === 'then') {
        const servedItem = item();
        const then = Reflect.get(target, prop, target) as (..._args: unknown[]) => Promise<unknown>;
        return (resolve: (..._args: unknown[]) => unknown, reject: (..._args: unknown[]) => unknown) =>
          then
            .call(target, (response: { data?: unknown }) => {
              if (servedItem !== null) sink.push({ item: servedItem, name, args, data: response?.data });
              return response;
            }, undefined)
            .then(resolve, reject);
      }
      const value = Reflect.get(target, prop, target);
      if (typeof value !== 'function') return value;
      return (...callArgs: unknown[]) => {
        const result = (value as (..._args: unknown[]) => unknown).apply(target, callArgs);
        return result && typeof (result as { then?: unknown }).then === 'function' ? recordingRequest(result as object, name, args, sink, item) : result;
      };
    },
  });
}

function recordingClient<T extends object>(client: T, sink: RecordedCall[], item: () => string | null): T {
  return new Proxy(client, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === 'rpc' && typeof value === 'function') {
        return (name: string, args: Record<string, unknown>, options?: unknown) =>
          recordingRequest((value as (..._args: unknown[]) => object).call(target, name, args, options), name, args ?? {}, sink, item);
      }
      return typeof value === 'function' ? (value as (..._args: unknown[]) => unknown).bind(target) : value;
    },
  });
}

function readJsonLines<T>(file: string): T[] {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as T);
}

function sha256File(file: string): string {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function goldenManifest(mode: 'prechunked' | 'ingest'): { version: number | null; manifest_sha256: string | null } {
  const file = path.join(REPO_ROOT, mode === 'ingest' ? 'eval/fixtures/ingest/golden-ingest.manifest.json' : 'eval/fixtures/golden.manifest.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as { version?: number; manifest_sha256?: string };
  return { version: data.version ?? null, manifest_sha256: data.manifest_sha256 ?? null };
}

/** Per item: the search rows of the request (chunk id to text, section path and document name) and its statistics call. */
function capturesByItem(calls: readonly RecordedCall[]) {
  const out = new Map<string, { docs: Map<string, CapturedDoc & { document: string | null }>; stats: RecordedCall[] }>();
  for (const call of calls) {
    if (call.item === null) continue;
    let entry = out.get(call.item);
    if (!entry) {
      entry = { docs: new Map(), stats: [] };
      out.set(call.item, entry);
    }
    if (call.name === STATS_RPC) {
      entry.stats.push(call);
      continue;
    }
    if (!Array.isArray(call.data)) continue;
    for (const value of call.data) {
      const row = value as Record<string, unknown>;
      if (typeof row.chunk_id !== 'string' || typeof row.content !== 'string') continue;
      const hasPath = Array.isArray(row.section_path);
      const existing = entry.docs.get(row.chunk_id);
      // A search row (with its section path) wins over a lookup row of the same chunk, as the search hit carries the path.
      if (existing && (existing.section_path !== undefined || !hasPath)) continue;
      entry.docs.set(row.chunk_id, {
        chunk_id: row.chunk_id,
        content: row.content,
        ...(hasPath ? { section_path: (row.section_path as unknown[]).filter((part): part is string => typeof part === 'string') } : {}),
        document: typeof row.document_filename === 'string' ? row.document_filename : (existing?.document ?? null),
      });
    }
  }
  return out;
}

async function runExplain(options: Extract<CliOptions, { command: 'explain' }>): Promise<number> {
  const { mode, stats, out } = options;
  const { prepareInProcessEval, runEval, selectGolden, goldenFilterFor } = await import('./run-eval.mts');
  const { loadRunConfig } = await import('./run-config.mts');
  const { goldenInForceSha256, ingestModeGoldenPaths, mergeGoldenFiles, partitionIngestModeItems } = await import('./ingest-mode.mts');
  const { dropTableSplitItems } = await import('./table-split.mts');
  const { dropTemplatedItems } = await import('./templated-fixtures.mts');
  const { phase33BuildEnv } = await import('./templated-seed.mts');

  fs.mkdirSync(out, { recursive: true });
  const harnessDir = path.join(out, 'harness');
  fs.mkdirSync(harnessDir, { recursive: true });
  const goldenFiles = (mode === 'ingest' ? ingestModeGoldenPaths() : ['eval/fixtures/golden.jsonl']).map((file) => path.join(REPO_ROOT, file));
  const merged = mergeGoldenFiles(goldenFiles, path.join(harnessDir, 'golden.merged.jsonl'));
  const goldenPath =
    mode === 'ingest'
      ? merged
      : dropTemplatedItems(dropTableSplitItems(merged, path.join(harnessDir, 'golden.no-table-split.jsonl')), path.join(harnessDir, 'golden.no-templated.jsonl'));
  const golden = selectGolden(readJsonLines<GoldenLine>(goldenPath) as never[], goldenFilterFor(false)) as unknown as GoldenLine[];
  const byId = new Map(golden.map((item) => [item.id, item]));
  for (const id of options.items) if (!byId.has(id)) throw new Error(`[Local Rerank Explain] unknown item ${id}`);

  // The default v2 configuration of the 04.4-22 spec's arms (or the --run-config file): the run config plus the arm's RAG_RERANK_LOCAL_STATS.
  const runConfigPath = options.runConfig ? path.relative(REPO_ROOT, options.runConfig) : DEFAULT_RUN_CONFIG;
  const loadedConfig = loadRunConfig(path.join(REPO_ROOT, runConfigPath));
  const env: Record<string, string> = { ...loadedConfig.env, RAG_RERANK_LOCAL_STATS: stats };
  const routed = partitionIngestModeItems(golden as never[]);
  const layered: Record<string, string> = { ...phase33BuildEnv(env) };
  for (const name of ['RAG_INGEST_PIPELINE', 'RAG_EMBEDDING_PROFILES']) if (env[name] !== undefined) layered[name] = env[name];
  const session = await prepareInProcessEval({
    corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus'),
    deploymentMode: 'single-tenant',
    fixtureMode: mode,
    fixtureFloorGolden: goldenInForceSha256(mode, REPO_ROOT),
    allowedScopes: [],
    ...(mode === 'ingest' && routed.tableSplit.length > 0 ? { tableSplit: true } : {}),
    ...(mode === 'ingest' && routed.templated.length > 0 ? { templated: true } : {}),
    ...(routed.q62.length > 0 ? { q62: true } : {}),
    ...(routed.dominantLanguage.length > 0 ? { dominantLanguage: true } : {}),
    ...(routed.q62Compare.length > 0 ? { q62Compare: true } : {}),
    ...(mode === 'ingest' && Object.keys(layered).length > 0 ? { ingestBuildEnv: layered } : {}),
    envOverrides: env,
  });

  const calls: RecordedCall[] = [];
  let current: string | null = null;
  const deps = await import('../../src/lib/rag/deps.ts');
  const previous = deps.getRagDeps().adminClient;
  deps.setRagDepsForTests({
    adminClient: () => {
      const client = previous();
      return client ? recordingClient(client, calls, () => current) : client;
    },
  });
  const retained = {
    ...session,
    POST: async (req: Parameters<typeof session.POST>[0]) => {
      const body = (await req.clone().json()) as { item_id?: string };
      current = typeof body.item_id === 'string' ? body.item_id : null;
      return session.POST(req);
    },
  };
  try {
    await runEval({
      goldenPath,
      corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus'),
      outDir: harnessDir,
      deploymentMode: 'single-tenant',
      fixtureMode: mode,
      retainInProcess: retained,
      ...(options.runConfig ? { runConfig: harnessRunConfig(loadedConfig) } : {}),
    });
  } catch (error) {
    deps.setRagDepsForTests({ adminClient: previous });
    await session.close();
    throw error;
  }
  current = null;
  deps.setRagDepsForTests({ adminClient: previous });
  const databases = [session.fixtureDb, session.q62Tenant?.db, session.dominantLanguageTenant?.db, session.q62CompareTenant?.db].filter((db): db is NonNullable<typeof db> => db !== undefined);
  const ownGroupOf = async (chunkId: string): Promise<{ profile: string | null; language: string } | null> => {
    for (const db of databases) {
      const { rows: found } = await db.query<{ profile: string | null; language: string }>(
        "SELECT chunking_profile_id AS profile, COALESCE(language, 'und') AS language FROM public.document_chunks WHERE id = $1",
        [chunkId],
      );
      if (found[0]) return found[0];
    }
    return null;
  };

  try {
    const traces = readJsonLines<TraceLine>(path.join(harnessDir, 'traces.jsonl'));
    const captures = capturesByItem(calls);
    const reused = options.inputsFrom
      ? new Map(readJsonLines<{ item_id: string; chunk_ids: string[] }>(path.join(options.inputsFrom, 'inputs.jsonl')).map((row) => [row.item_id, row.chunk_ids]))
      : null;
    const inputsLines: string[] = [];
    const explainLines: string[] = [];
    const explainedItems: ItemExplanation[] = [];
    let scored = 0;
    let negativeNormalized = 0;
    let reproduced = 0;
    let maxDiff = 0;
    const allZeroIds: string[] = [];
    const unavailable: string[] = [];
    const servedBy: Record<string, number> = {};
    for (const trace of traces) {
      const tracedScores = rankedCandidatesOf(trace).filter((c) => typeof c.rerank_score === 'number');
      if (tracedScores.length === 0) continue;
      scored += 1;
      const scores = tracedScores.map((c) => c.rerank_score as number);
      if (hasNegativeNormalized(scores)) negativeNormalized += 1;
      if (isAllZero(scores)) allZeroIds.push(trace.item_id);
      const item = byId.get(trace.item_id);
      const capture = captures.get(trace.item_id);
      if (!item || !capture) throw new RerankCaptureMismatch(`rerank_capture_seam_missing: item ${trace.item_id} has no capture`);
      if (capture.stats.length > 1) throw new RerankCaptureMismatch(`rerank_capture_seam_missing: item ${trace.item_id} has ${capture.stats.length} statistics reads`);
      const statsCall = capture.stats[0];
      const statsRows = statsCall && Array.isArray(statsCall.data) ? (statsCall.data as StatsRow[]) : null;
      const servedTenant = stats === 'tenant' && statsRows !== null && statsRows.length > 0;
      const chunkIds = statsCall ? (statsCall.args.p_chunk_ids as string[]) : (reused?.get(trace.item_id) ?? null);
      if (!chunkIds) {
        unavailable.push(trace.item_id);
        continue;
      }
      if (stats === 'tenant') inputsLines.push(JSON.stringify({ item_id: trace.item_id, chunk_ids: chunkIds }));
      const rerankQuery = rerankQueryOf(trace, item.question);
      const queryTokens = queryLexicalTokens(rerankQuery);
      if (statsCall && JSON.stringify(statsCall.args.p_terms) !== JSON.stringify([...new Set(queryTokens)])) {
        throw new RerankCaptureMismatch(`rerank_capture_seam_missing: item ${trace.item_id} query terms differ from the statistics read`);
      }
      const docs = chunkIds.map((id) => {
        const doc = capture.docs.get(id);
        if (!doc) throw new RerankCaptureMismatch(`rerank_capture_seam_missing: item ${trace.item_id} candidate ${id} has no captured text`);
        return doc;
      });
      // A tenant-mode request whose read answered nothing was served by the pool (rerank_stats_unavailable); rebuild it so.
      const input = rebuildInput({ query: rerankQuery, docs, statsRows: servedTenant ? statsRows : null });
      servedBy[servedTenant ? 'tenant' : 'pool'] = (servedBy[servedTenant ? 'tenant' : 'pool'] ?? 0) + 1;
      const indexById = new Map(chunkIds.map((id, index) => [id, index]));
      const traced = tracedScores.map((c) => {
        const index = indexById.get(c.chunk_id);
        if (index === undefined) throw new RerankCaptureMismatch(`rerank_capture_seam_missing: item ${trace.item_id} traced candidate outside the rerank input`);
        return { index, score: c.rerank_score as number };
      });
      const selected = options.items.includes(trace.item_id) || (options.allZero && isAllZero(scores));
      if (!selected) {
        maxDiff = Math.max(maxDiff, checkReproduction(trace.item_id, decompose(input).docs.map((doc) => doc.raw), traced));
        reproduced += 1;
        continue;
      }
      const spans = item.gold_evidence ?? [];
      const goldIndices = docs
        .map((doc, index) => ({ doc, index }))
        .filter(({ doc }) => spans.some((span) => (doc.document ?? '').toLowerCase() === span.document.toLowerCase() && normalizeSpanText(doc.content).includes(normalizeSpanText(span.quote))))
        .map(({ index }) => index);
      let groups: Array<GroupInfo | null> | null = null;
      if (servedTenant && statsRows) {
        const rowById = new Map(statsRows.map((row) => [row.chunk_id, row]));
        groups = await Promise.all(
          chunkIds.map(async (id, index) => {
            const row = rowById.get(id);
            if (!row) return null;
            const own = goldIndices.includes(index) ? await ownGroupOf(id) : null;
            return {
              profile: row.chunking_profile_id ?? null,
              language: row.language ?? null,
              chunkCount: Number(row.chunk_count) || 0,
              ownGroup: own ? own.profile === (row.chunking_profile_id ?? null) && own.language === (row.language ?? null) : null,
            };
          }),
        );
      }
      const explained = explainItem({ itemId: trace.item_id, chunkIds, input, groups, traced, boundary: rankedCandidatesOf(trace).length, goldIndices });
      maxDiff = Math.max(maxDiff, explained.reproduced.max_abs_diff);
      reproduced += 1;
      explainLines.push(JSON.stringify({ ...explained, rerank_status: trace.stage_status?.rerank ?? null, served_by: servedTenant ? 'tenant' : 'pool' }));
      explainedItems.push(explained);
    }
    for (const id of options.items) if (unavailable.includes(id)) throw new RerankCaptureMismatch(`rerank_capture_seam_missing: item ${id} has no rerank input ids`);
    if (stats === 'tenant') fs.writeFileSync(path.join(out, 'inputs.jsonl'), inputsLines.length ? `${inputsLines.join('\n')}\n` : '');
    fs.writeFileSync(path.join(out, 'explain.jsonl'), explainLines.length ? `${explainLines.join('\n')}\n` : '');
    const summary = {
      schema_version: 1,
      plan: '04.4-23',
      fixture_mode: mode,
      stats,
      run_config: runConfigPath,
      env: { RAG_RERANK_LOCAL_STATS: stats },
      golden: { ...goldenManifest(mode), in_force_sha256: goldenInForceSha256(mode, REPO_ROOT), items: golden.length },
      items_scored: scored,
      all_zero: allZeroIds.length,
      negative_normalized: negativeNormalized,
      served_by: servedBy,
      reproduced: { items: reproduced, max_abs_diff: maxDiff, tolerance: REPRODUCTION_TOLERANCE },
      inputs_unavailable: unavailable.length,
      inputs_from: options.inputsFrom ? path.relative(REPO_ROOT, options.inputsFrom) : null,
      explained: explainLines.length,
    };
    fs.writeFileSync(path.join(out, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
    if (options.classesOut) {
      const missing = allZeroIds.filter((id) => unavailable.includes(id));
      if (missing.length > 0) throw new RerankCaptureMismatch(`rerank_capture_seam_missing: ${missing.length} all-zero item(s) have no rerank input ids`);
      const classes = buildClassesFile({
        runConfig: runConfigPath,
        fixtureMode: mode,
        stats,
        goldenInForceSha256: goldenInForceSha256(mode, REPO_ROOT),
        itemsScored: scored,
        explained: explainedItems,
      });
      fs.mkdirSync(path.dirname(options.classesOut), { recursive: true });
      fs.writeFileSync(options.classesOut, `${JSON.stringify(classes, null, 2)}\n`);
    }
    console.log('[Local Rerank Explain] done', { mode, stats, items: scored, all_zero: allZeroIds.length, reproduced, explained: explainLines.length, unavailable: unavailable.length });
    return 0;
  } finally {
    await session.close();
  }
}

// ---------- report

interface RunSummary {
  fixture_mode: 'prechunked' | 'ingest';
  stats: 'pool' | 'tenant';
  golden: { version: number | null; manifest_sha256: string | null; items: number };
  items_scored: number;
  all_zero: number;
  negative_normalized: number;
  served_by: Record<string, number>;
  reproduced: { items: number; max_abs_diff: number; tolerance: number };
  inputs_unavailable: number;
}

type ExplainLine = ItemExplanation & { rerank_status: string | null; served_by: string };

const MODES = ['prechunked', 'ingest'] as const;
const STATS = ['pool', 'tenant'] as const;

function reference04422(mode: string): { pool: number; tenant: number; items: number; golden_manifest_sha256: string | null } | null {
  const impact = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/reports/phase-04.4-local-rerank-stats/impact.json'), 'utf8')) as {
    groups: Array<{ representative?: string; modes?: Array<{ fixture_mode: string; all_zero_rerank?: { pool: number; tenant: number; items: number }; golden_manifest_sha256?: string }> }>;
  };
  const group = impact.groups.find((entry) => entry.representative === 'eval/config/runs/v2-default.json');
  const row = group?.modes?.find((entry) => entry.fixture_mode === mode);
  return row?.all_zero_rerank ? { ...row.all_zero_rerank, golden_manifest_sha256: row.golden_manifest_sha256 ?? null } : null;
}

/** The counts the 04.4-22 SUMMARY recorded, on the manifests its gate ran (prechunked set 8, ingest set 10). */
const SUMMARY_04_4_22: Record<string, { pool: number; tenant: number; items: number }> = {
  prechunked: { pool: 22, tenant: 23, items: 454 },
  ingest: { pool: 28, tenant: 41, items: 602 },
};

const fmt = (value: number | null | undefined, digits = 4): string => (value === null || value === undefined || !Number.isFinite(value) ? '—' : value.toFixed(digits));

export function buildReport(runsDir: string): { json: Record<string, unknown>; markdown: string } {
  const runs = new Map<string, { summary: RunSummary; lines: ExplainLine[] }>();
  for (const mode of MODES) {
    for (const stats of STATS) {
      const dir = path.join(runsDir, `04.4-23-${mode}-${stats}`);
      const summary = JSON.parse(fs.readFileSync(path.join(dir, 'summary.json'), 'utf8')) as RunSummary;
      runs.set(`${mode}-${stats}`, { summary, lines: readJsonLines<ExplainLine>(path.join(dir, 'explain.jsonl')) });
    }
  }
  const census = MODES.flatMap((mode) =>
    STATS.map((stats) => {
      const run = runs.get(`${mode}-${stats}`) as { summary: RunSummary; lines: ExplainLine[] };
      const zero = run.lines.filter((line) => line.all_zero);
      if (zero.length !== run.summary.all_zero) throw new Error(`[Local Rerank Explain] ${mode}-${stats}: ${zero.length} explained all-zero items, ${run.summary.all_zero} counted`);
      const ref = reference04422(mode);
      const row = censusRow({
        fixtureMode: mode,
        stats,
        items: run.summary.items_scored,
        classes: zero.map((line) => line.class as AllZeroClass),
        negativeNormalized: run.summary.negative_normalized,
        reference: ref ? { count: ref[stats], items: ref.items } : null,
      });
      return {
        ...row,
        golden: { version: run.summary.golden.version, manifest_sha256: run.summary.golden.manifest_sha256 },
        reference_golden_manifest_sha256: ref?.golden_manifest_sha256 ?? null,
        summary_04_4_22: { count: SUMMARY_04_4_22[mode]?.[stats] ?? null, items: SUMMARY_04_4_22[mode]?.items ?? null },
        reproduced: run.summary.reproduced,
        served_by: run.summary.served_by,
        inputs_unavailable: run.summary.inputs_unavailable,
      };
    }),
  );
  const tenantLine = runs.get('ingest-tenant')?.lines.find((line) => line.item_id === SCANNED_ITEM);
  const poolLine = runs.get('ingest-pool')?.lines.find((line) => line.item_id === SCANNED_ITEM);
  if (!tenantLine || !poolLine) throw new Error(`[Local Rerank Explain] ${SCANNED_ITEM} was not explained in both ingest runs`);
  if (!tenantLine.cause || !tenantLine.counterfactuals) throw new Error(`[Local Rerank Explain] ${SCANNED_ITEM} has no cause under tenant statistics (gold rank ${String(tenantLine.gold_rank)})`);
  const goldChunk = tenantLine.gold[0]?.chunk_id ?? null;
  const poolGold = poolLine.gold.find((entry) => entry.chunk_id === goldChunk) ?? null;
  const restoring = restoringChanges(tenantLine.counterfactuals);
  const classRows = census.map((row) => row.classes);
  const indicated = idfFloorIndicated(tenantLine.cause, tenantLine.counterfactuals, classRows);
  const artifacts = Object.fromEntries(ARTIFACTS_04_4_22.map((file) => [file, sha256File(path.join(REPO_ROOT, file))]));
  const scanned = {
    item_id: SCANNED_ITEM,
    fixture_mode: 'ingest',
    configuration: 'eval/config/runs/v2-default.json',
    gold_chunk_id: goldChunk,
    boundary: tenantLine.boundary,
    candidates: tenantLine.candidates,
    query_terms: tenantLine.query_terms,
    tenant_rank: tenantLine.gold_rank,
    pool_rank: poolGold?.rank ?? null,
    tenant_gold_raw: tenantLine.gold[0]?.raw ?? null,
    pool_gold_raw: poolGold?.raw ?? null,
    near_miss: tenantLine.near_miss,
    stats_group: tenantLine.decomposition.find((doc) => doc.chunk_id === goldChunk)?.group ?? null,
    counterfactuals: tenantLine.counterfactuals,
    restoring_changes: restoring,
    cause: tenantLine.cause,
    reproduced: { tenant: tenantLine.reproduced, pool: poolLine.reproduced },
    decomposition_tenant: tenantLine.decomposition,
    decomposition_pool_gold: poolLine.decomposition.find((doc) => doc.chunk_id === goldChunk) ?? null,
  };
  const json = {
    schema_version: 1,
    plan: '04.4-23',
    decision: 'D-59',
    scanned,
    all_zero: census,
    idf_floor_indicated: indicated,
    artifacts_04_4_22_sha256: artifacts,
    notes: [
      'Diagnosis only: no product file, default, baseline, golden item, threshold or run config changed; rag_eval.phase44_gate was not called.',
      'Runs repeat arms the 04.4-22 spec names (v2-default.json plus RAG_RERANK_LOCAL_STATS) into the ignored eval/out/04.4-23-*; they are not a registration.',
      'No count of all-zero items under another idf form is computed or committed (D-61: gate (c) of plan 04.4-25).',
      'Terms are named by their index in the query token list; no query text, chunk text or token string is recorded.',
    ],
  };
  return { json, markdown: renderMarkdown(json as never) };
}

function renderMarkdown(report: {
  scanned: {
    item_id: string;
    gold_chunk_id: string | null;
    boundary: number;
    candidates: number;
    query_terms: number;
    tenant_rank: number | null;
    pool_rank: number | null;
    near_miss: { raw_gap: number; pool_max: number } | null;
    stats_group: ExplainedDoc['group'];
    counterfactuals: Counterfactual[];
    restoring_changes: Change[];
    cause: CauseCode;
    decomposition_tenant: ExplainedDoc[];
    decomposition_pool_gold: ExplainedDoc | null;
    reproduced: { tenant: { checked: number; max_abs_diff: number }; pool: { checked: number; max_abs_diff: number } };
  };
  all_zero: Array<CensusRow & { golden: { version: number | null }; summary_04_4_22: { count: number | null; items: number | null }; reproduced: { items: number; max_abs_diff: number } }>;
  idf_floor_indicated: boolean;
  artifacts_04_4_22_sha256: Record<string, string>;
}): string {
  const s = report.scanned;
  const lines: string[] = [];
  lines.push('# 04.4-23 Local rerank diagnosis (D-59)', '');
  lines.push(`Cause of \`${s.item_id}\` (ingest, default v2 configuration, tenant statistics): **\`${s.cause}\`**. \`idf_floor_indicated\`: **${String(report.idf_floor_indicated)}**.`, '');
  lines.push('Diagnosis only. No product file, default, baseline, golden item, threshold or run config changed; the 04.4-22 gate was not called and its spec, reports and decision record are byte-identical (hashes below). Ids, counts, df, N, lengths, scores and codes only; terms are query-token indexes.', '');
  lines.push('## The scanned item', '');
  lines.push('| Number | Value |', '| --- | --- |');
  lines.push(`| gold chunk | \`${s.gold_chunk_id ?? '—'}\` |`);
  lines.push(`| rerank candidates | ${s.candidates} |`, `| context boundary (candidates the context takes) | ${s.boundary} |`, `| query terms | ${s.query_terms} |`);
  lines.push(`| gold rank, tenant statistics | ${s.tenant_rank ?? '—'} |`, `| gold rank, pool statistics | ${s.pool_rank ?? '—'} |`);
  lines.push(`| raw gap to the candidate at the boundary (tenant) | ${fmt(s.near_miss?.raw_gap)} |`, `| request maximum raw score (tenant) | ${fmt(s.near_miss?.pool_max)} |`);
  lines.push(`| gold statistics group | ${s.stats_group ? `profile \`${String(s.stats_group.profile)}\`, language \`${String(s.stats_group.language)}\`, ${s.stats_group.chunk_count} chunks, own group ${String(s.stats_group.own_group)}` : '—'} |`);
  lines.push(`| reproduction (max abs diff of normalized scores) | tenant ${s.reproduced.tenant.max_abs_diff.toExponential(2)} over ${s.reproduced.tenant.checked}, pool ${s.reproduced.pool.max_abs_diff.toExponential(2)} over ${s.reproduced.pool.checked} |`, '');
  lines.push('### Single changes (tenant statistics, one factor at a time)', '');
  lines.push('| Change | Gold rank | Inside the boundary |', '| --- | --- | --- |');
  for (const row of s.counterfactuals) lines.push(`| \`${row.change}\` | ${row.rank} | ${row.restores ? 'yes' : 'no'} |`);
  lines.push('', `Restoring changes: ${s.restoring_changes.length ? s.restoring_changes.map((c) => `\`${c}\``).join(', ') : 'none'}.`, '');
  lines.push('### Decomposition under tenant statistics (gold chunk and every candidate that outranks it)', '');
  lines.push('| Rank | Chunk | Raw | Normalized | Length | Avg length | N | Group chunks | Term: tf / df / idf / contribution |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const doc of s.decomposition_tenant) {
    const terms = doc.terms
      .filter((term) => term.tf > 0)
      .map((term) => `t${term.term_index}: ${term.tf} / ${term.df}${term.counter ? '' : '*'} / ${fmt(term.idf, 3)} / ${fmt(term.contribution, 3)}`)
      .join('; ');
    const marker = doc.chunk_id === s.gold_chunk_id ? ' (gold)' : '';
    lines.push(`| ${doc.rank} | \`${doc.chunk_id.slice(0, 8)}\`${marker} | ${fmt(doc.raw)} | ${fmt(doc.normalized)} | ${doc.length} | ${fmt(doc.avg_length, 1)} | ${doc.n} | ${doc.group?.chunk_count ?? '—'} | ${terms || 'no matching term'} |`);
  }
  lines.push('', '`*`: no df counter in the group (clamped to 1).', '');
  if (s.decomposition_pool_gold) {
    const doc = s.decomposition_pool_gold;
    lines.push('### The gold chunk under pool statistics', '');
    lines.push(`Rank ${doc.rank}, raw ${fmt(doc.raw)}, normalized ${fmt(doc.normalized)}, N ${doc.n}, average length ${fmt(doc.avg_length, 1)}; terms: ${doc.terms.filter((t) => t.tf > 0).map((t) => `t${t.term_index}: ${t.tf} / ${t.df} / ${fmt(t.idf, 3)} / ${fmt(t.contribution, 3)}`).join('; ') || 'none'}.`, '');
  }
  lines.push('## All-zero items by class', '');
  lines.push('Items whose reranked candidates all scored 0, default v2 configuration. Every item is in one class: `no_term_overlap` (no query token in any candidate), `all_negative_idf` (every matching term has idf at or below 0), `mixed`. `negative_normalized` (a score below zero beside a positive maximum) is report-only.', '');
  lines.push('| Mode | Statistics | Golden set | All zero | no_term_overlap | all_negative_idf | mixed | negative_normalized | 04.4-22 impact.json | 04.4-22 SUMMARY | Reproduced items |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const row of report.all_zero) {
    lines.push(
      `| ${row.fixture_mode} | ${row.stats} | v${String(row.golden.version)} | ${row.count} of ${row.items} | ${row.classes.no_term_overlap} | ${row.classes.all_negative_idf} | ${row.classes.mixed} | ${row.negative_normalized} | ${row.reference_04_4_22 ? `${row.reference_04_4_22.count} of ${row.reference_04_4_22.items} (${row.matches_04_4_22 ? 'equal' : 'differs'})` : '—'} | ${row.summary_04_4_22.count ?? '—'} of ${row.summary_04_4_22.items ?? '—'} | ${row.reproduced.items} (max diff ${row.reproduced.max_abs_diff.toExponential(2)}) |`,
    );
  }
  lines.push('', 'The 04.4-22 SUMMARY counts were measured on prechunked set 8 and ingest set 10; impact.json on main carries the counts on the current manifests. The golden set has moved since the SUMMARY; a difference to it is reported, not an error.', '');
  lines.push('## 04.4-22 artifacts (sha256, unchanged)', '', '| File | sha256 |', '| --- | --- |');
  for (const [file, hash] of Object.entries(report.artifacts_04_4_22_sha256)) lines.push(`| \`${file}\` | \`${hash}\` |`);
  lines.push('');
  return `${lines.join('\n')}\n`;
}

async function runReport(options: Extract<CliOptions, { command: 'report' }>): Promise<number> {
  const { json, markdown } = buildReport(options.runs);
  fs.mkdirSync(options.out, { recursive: true });
  fs.writeFileSync(path.join(options.out, 'diagnosis.json'), `${JSON.stringify(json, null, 2)}\n`);
  fs.writeFileSync(path.join(options.out, 'diagnosis.md'), markdown);
  console.log('[Local Rerank Explain] report written', { out: path.relative(REPO_ROOT, options.out) });
  return 0;
}

async function main(): Promise<number> {
  const options = parseCli(process.argv.slice(2));
  return options.command === 'report' ? runReport(options) : runExplain(options);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
    .then((code) => process.exit(code))
    .catch((error: unknown) => {
      console.error('[Local Rerank Explain]', error instanceof Error ? error.message : String(error));
      process.exit(error instanceof RerankCaptureMismatch ? 3 : 1);
    });
}
