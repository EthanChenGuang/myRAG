import { sourceLinksEnabled } from '../source-links/config';
import type { ContextBlock, KeptChunk, RetrievalResult } from '../types';

export interface SourcePageField {
  page?: number;
}

function validPage(page: unknown): page is number {
  return typeof page === 'number' && Number.isInteger(page) && page >= 1;
}

/**
 * D-20: the page a document entry opens at, by document id: the page of the block holding the document's
 * best-ranked kept chunk that sits in a paged block, else the first paged block of the document in render order.
 */
export function sourcePagesByDocument(
  blocks: readonly ContextBlock[],
  kept: readonly KeptChunk[],
): Map<string, number> {
  const pageByChunk = new Map<string, number>();
  const firstPageByDocument = new Map<string, number>();
  for (const block of blocks) {
    if (block.isImage || !validPage(block.page)) continue;
    for (const chunkId of block.chunkIds) {
      if (!pageByChunk.has(chunkId)) pageByChunk.set(chunkId, block.page);
    }
    if (!firstPageByDocument.has(block.documentId)) firstPageByDocument.set(block.documentId, block.page);
  }

  const pages = new Map<string, number>();
  const ranked = [...kept].sort((a, b) => a.rank - b.rank);
  for (const chunk of ranked) {
    if (pages.has(chunk.document_id)) continue;
    const page = pageByChunk.get(chunk.chunk_id);
    if (page !== undefined) pages.set(chunk.document_id, page);
  }
  for (const [documentId, page] of firstPageByDocument) {
    if (!pages.has(documentId)) pages.set(documentId, page);
  }
  return pages;
}

type RetrievalPages = Pick<RetrievalResult, 'kept'> & { blocks?: ContextBlock[] };

/** D-20: a per-request lookup of the page field of a document entry; empty for every id while the switch is off. */
export function createSourcePageLookup(
  getRetrieval: () => RetrievalPages | null | undefined,
): (_documentId: string) => SourcePageField {
  let pages: Map<string, number> | null = null;
  return (documentId: string) => {
    if (pages === null) {
      if (!sourceLinksEnabled()) {
        pages = new Map();
      } else {
        const retrieval = getRetrieval();
        pages = retrieval && Array.isArray(retrieval.blocks)
          ? sourcePagesByDocument(retrieval.blocks, Array.isArray(retrieval.kept) ? retrieval.kept : [])
          : new Map();
      }
    }
    const page = pages.get(documentId);
    return page !== undefined ? { page } : {};
  };
}
