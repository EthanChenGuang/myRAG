import { z } from 'zod/v3';
import type { QueryLlmCallRecord, QueryLlmStats } from './query-llm-stats.mts';

/** RED stub (plan 06-51 Task 1): signatures only; every value is a placeholder. */

export const QUERY_TIMEOUT_RULE = Object.freeze({});

export type QueryTimeoutOption = 'keep_2000' | 'one_step' | 'two_step';
export type QueryTimeoutSelectedBy = 'rule' | 'owner';
type Transform = 'condense' | 'translate' | 'decompose' | 'expand';
type PerTransform<T> = Record<Transform, T>;

export interface LatencyBudgetsFragment {
  stages: PerTransform<number>;
  groups_query: { p50_ms: number; p95_ms: number };
  pre_generation_p95_ms: number;
  total_p95_ms: number;
}

export interface QueryTimeoutOptionBlock {
  query_budget_ms: number;
  group_deadline_cap_ms: number;
  timeouts_ms: PerTransform<number>;
  effective_limit_ms: PerTransform<number>;
  pre_generation_p95_ms: number;
  latency_budgets: LatencyBudgetsFragment;
  completion_share: PerTransform<number> & { condense_then_translate: number };
}

export interface QueryTimeoutProposal {
  model: string;
  region: string;
  measured: PerTransform<{ n: number; ok: number; p50_ms: number; p95_ms: number }>;
  timeouts_ms: PerTransform<number>;
  ceiling_bound: PerTransform<boolean>;
  share_within_ceiling: PerTransform<number | null>;
  group_cap_ms: number;
  options: Record<QueryTimeoutOption, QueryTimeoutOptionBlock>;
  fit: boolean;
  selected: QueryTimeoutOption | null;
  hyde: { timeout_ms: number; measured: false; note: string };
}

export interface RuleStatistics {
  stats: QueryLlmStats;
  stats_sha256: string;
  calls: readonly QueryLlmCallRecord[];
}

export const LatencyBudgetsFragmentSchema = z.any();

export class QueryTimeoutRuleError extends Error {
  code = '';
  exitCode = 0;
  transform: string | null = null;
}

export function transformTimeoutMs(_p95: number, _floor: number): { ms: number; ceiling_bound: boolean } {
  return { ms: 0, ceiling_bound: false };
}

export function completionShare(_calls: readonly QueryLlmCallRecord[], _limitMs: number): number {
  return -1;
}

export function pairShare(
  _condense: readonly QueryLlmCallRecord[],
  _translate: readonly QueryLlmCallRecord[],
  _limits: { condenseLimitMs: number; translateLimitMs: number; queryBudgetMs: number },
): number {
  return -1;
}

function zeros<T>(value: T): PerTransform<T> {
  return { condense: value, translate: value, decompose: value, expand: value };
}

function placeholderOption(): QueryTimeoutOptionBlock {
  return {
    query_budget_ms: 0,
    group_deadline_cap_ms: 0,
    timeouts_ms: zeros(0),
    effective_limit_ms: zeros(0),
    pre_generation_p95_ms: 0,
    latency_budgets: { stages: zeros(0), groups_query: { p50_ms: 0, p95_ms: 0 }, pre_generation_p95_ms: 0, total_p95_ms: 0 },
    completion_share: { ...zeros(-1), condense_then_translate: -1 },
  };
}

export function proposeQueryTimeouts(_statistics: RuleStatistics, _model: string): QueryTimeoutProposal {
  return {
    model: '',
    region: '',
    measured: zeros({ n: 0, ok: 0, p50_ms: 0, p95_ms: 0 }),
    timeouts_ms: zeros(0),
    ceiling_bound: zeros(false),
    share_within_ceiling: zeros(null),
    group_cap_ms: 0,
    options: { keep_2000: placeholderOption(), one_step: placeholderOption(), two_step: placeholderOption() },
    fit: true,
    selected: 'two_step',
    hyde: { timeout_ms: 0, measured: false, note: '' },
  };
}

export function decideQueryTimeouts(_proposal: QueryTimeoutProposal, _option: QueryTimeoutOption, _selectedBy: QueryTimeoutSelectedBy): unknown {
  return {};
}

export function runQueryTimeoutRule(_argv: readonly string[]): number {
  return -1;
}
