import type { ContextBlock, KeptChunk, RetrievalResult } from '../types';

export interface SourcePageField {
  page?: number;
}

export function sourcePagesByDocument(_blocks: readonly ContextBlock[], _kept: readonly KeptChunk[]): Map<string, number> {
  return new Map();
}

type RetrievalPages = Pick<RetrievalResult, 'kept'> & { blocks?: ContextBlock[] };

export function createSourcePageLookup(
  _getRetrieval: () => RetrievalPages | null | undefined,
): (documentId: string) => SourcePageField {
  return () => ({});
}
