/**
 * Plan 04.4-23 (D-59): explain tool for the local_bm25 reranker. Skeleton for the RED commit; the implementation follows.
 */
import type { LocalStatsGroup, RerankScore } from '../../src/lib/rag/rerank/types.ts';

export const CAUSE_CODES = ['negative_idf', 'length_normalization', 'corpus_frequency', 'df_clamp_noise', 'stats_group', 'boundary_only', 'combined', 'other'] as const;
export type CauseCode = (typeof CAUSE_CODES)[number];
export const CHANGES = ['idf_nonneg', 'pool_avgdl', 'pool_corpus', 'no_df_clamp'] as const;
export type Change = (typeof CHANGES)[number];
export type AllZeroClass = 'no_term_overlap' | 'all_negative_idf' | 'mixed';

export interface ExplainInput {
  queryTokensPerDoc: string[][];
  docTokens: string[][];
  statsPerDoc?: readonly LocalStatsGroup[] | null;
}

export interface TermRow {
  term_index: number;
  tf: number;
  df: number;
  n: number;
  idf: number;
  length_norm: number;
  tf_weight: number;
  contribution: number;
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

export interface Counterfactual {
  change: Change;
  rank: number;
  restores: boolean;
}

export interface CauseEvidence {
  rank: number;
  boundary: number;
  counterfactuals: Counterfactual[];
  statsGroup: { ownGroup: boolean; chunkCount: number } | null;
  rawGap: number | null;
  poolMax: number | null;
}

const notImplemented = (): never => {
  throw new Error('not implemented');
};

export function decompose(_input: ExplainInput): { stats: 'pool' | 'tenant'; docs: DocRow[] } {
  return notImplemented();
}
export function counterfactuals(_input: ExplainInput, _goldIndex: number, _boundary: number): Counterfactual[] {
  return notImplemented();
}
export function causeOf(_evidence: CauseEvidence): CauseCode {
  return notImplemented();
}
export function idfFloorIndicated(_cause: CauseCode, _rows: Counterfactual[], _classes: Array<Record<AllZeroClass, number>>): boolean {
  return notImplemented();
}
export function classifyAllZero(_input: ExplainInput): AllZeroClass {
  return notImplemented();
}
export function hasNegativeNormalized(_scores: number[]): boolean {
  return notImplemented();
}
export function censusRow(_args: unknown): {
  count: number;
  matches_04_4_22: boolean;
  classes: Record<AllZeroClass, number>;
} {
  return notImplemented();
}
export function rebuildInput(_args: unknown): ExplainInput {
  return notImplemented();
}
export function checkReproduction(_itemId: string, _raw: number[], _traced: RerankScore[]): number {
  return notImplemented();
}
export function explainItem(_args: unknown): unknown {
  return notImplemented();
}
export function parseCli(_argv: string[]): Record<string, unknown> {
  return notImplemented();
}
