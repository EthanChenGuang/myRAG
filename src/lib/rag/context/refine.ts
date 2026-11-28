import type { BudgetMessage } from './prompt-budget';
import type { ContextBlock } from '../types';

export interface RefineRequest {
  messages: BudgetMessage[];
  documents: string;
}

export interface BatchSplit<B> {
  batches: B[][];
  droppedDocuments: number;
}

export function splitIntoBatches<B extends { text: string }>(
  _blocks: readonly B[],
  _batchBudget: number,
  _maxCalls: number,
  _options: { estimate?: (block: B) => number } = {},
): BatchSplit<B> {
  return { batches: [], droppedDocuments: 0 };
}

export interface RefineContextShape {
  tagged: boolean;
  links: string;
}

export function refineContextShape(_context: string): RefineContextShape {
  return { tagged: false, links: '' };
}

export function renderRefineContext(
  _blocks: readonly ContextBlock[],
  _shape: RefineContextShape,
  _drafts: { label: string; texts: readonly string[] } | null,
): string {
  return '';
}

export type PreparedRefine =
  | { kind: 'single' }
  | {
      kind: 'refine';
      batches: ContextBlock[][];
      droppedDocuments: number;
      truncateContext: string;
      render: (blocks: readonly ContextBlock[], drafts: readonly string[], language: string) => string;
    };

export function prepareRefine(_input: {
  context: string;
  blocks: readonly ContextBlock[];
  rankedChunkIds: readonly string[];
  packingBudget: number;
  maxCalls?: number;
}): PreparedRefine {
  return { kind: 'single' };
}

export type RefineOutcome<S> =
  | { mode: 'refine'; calls: number; droppedDocuments: number; drafts: number; stream: S }
  | { mode: 'fallback_truncate'; calls: number; droppedDocuments: number; reason: string };

export interface RefineInput<R extends RefineRequest, S, B> {
  batches: readonly (readonly B[])[];
  question: string;
  buildRequest: (part: { blocks: readonly B[]; drafts: readonly string[] }) => R;
  fits: (request: R) => boolean;
  generateDraft: (request: R, index: number) => Promise<string>;
  streamFinal: (request: R) => Promise<S> | S;
  maxCalls?: number;
}

export async function runRefine<R extends RefineRequest, S, B>(_input: RefineInput<R, S, B>): Promise<RefineOutcome<S>> {
  return { mode: 'fallback_truncate', calls: 0, droppedDocuments: 0, reason: 'not_implemented' };
}
