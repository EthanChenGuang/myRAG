import { z } from 'zod/v3';

// RED stub (plan 06-48 Task 1): signatures only; the statistics land in the GREEN commit.

export type QueryLlmStatsOutcome = 'ok' | 'timeout' | 'error' | 'capped';

export interface QueryLlmCallRecord {
  seq: number;
  transform: string;
  model: string;
  wall_ms: number;
  input_tokens: number | null;
  output_tokens: number | null;
  outcome: QueryLlmStatsOutcome;
  region?: string | null;
}

export interface StatsLimit {
  transform: string | null;
  ms: number;
}

export interface TransformStats {
  n: number;
  ok: number;
  timeout: number;
  error: number;
  capped: number;
  p50_ms: number | null;
  p95_ms: number | null;
  max_ms: number | null;
  mean_ms: number | null;
  input_tokens: number;
  output_tokens: number;
  share_within: Record<string, number | null>;
}

export interface CallsSummary {
  drop_first: number;
  by_model: Record<string, { by_transform: Record<string, TransformStats> }>;
}

export interface StatsTrace {
  item_id?: string | null;
  query_plan?: unknown;
  stage_status?: Record<string, string>;
  stage_counts?: Record<string, Record<string, number>>;
}

export interface StatsGoldenItem {
  id: string;
  category: string;
  language: string;
}

export interface GroupStats {
  n: number;
  split_share: number | null;
  at_cap_share: number | null;
  mean_fanout: number | null;
}

export interface DecomposeSummary {
  decompose: {
    groups: { compound: GroupStats; non_compound: GroupStats; excluded: GroupStats };
    kept_language_mismatch: number;
    protected_token_lost_items: number;
  };
  expand: { items_ok: number; kept_language_mismatch: number; language_dropped_items: number };
  language: Record<string, { n: number; language_dropped_share: number | null }>;
}

export const QueryLlmStatsSchema = z.object({}).strict();

export function percentileNearestRank(_values: readonly number[], _q: number): number | null {
  return 0;
}

export function parseLimits(_text: string): StatsLimit[] {
  return [];
}

export function parseQueryLlmCalls(_text: string): QueryLlmCallRecord[] {
  return [];
}

const EMPTY_GROUP: GroupStats = { n: -1, split_share: null, at_cap_share: null, mean_fanout: null };

export function summarizeQueryLlmCalls(_records: readonly QueryLlmCallRecord[], _options: { limits: readonly StatsLimit[]; dropFirst: number }): CallsSummary {
  return { drop_first: -1, by_model: {} };
}

export function summarizeDecompose(
  _traces: readonly StatsTrace[],
  _golden: readonly StatsGoldenItem[],
  _options: { compound: readonly string[]; excluded: readonly string[]; maxSubQuestions: number; confidenceThreshold: number },
): DecomposeSummary {
  return {
    decompose: { groups: { compound: EMPTY_GROUP, non_compound: EMPTY_GROUP, excluded: EMPTY_GROUP }, kept_language_mismatch: -1, protected_token_lost_items: -1 },
    expand: { items_ok: -1, kept_language_mismatch: -1, language_dropped_items: -1 },
    language: {},
  };
}

export function runQueryLlmStats(_argv: readonly string[]): number {
  return -1;
}
