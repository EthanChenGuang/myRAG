import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSourcePageLookup, sourcePagesByDocument } from '@/lib/rag';
import type { ContextBlock, KeptChunk } from '@/lib/rag/types';

const block = (documentId: string, chunkIds: string[], page: number | null, isImage = false): ContextBlock => ({
  documentId,
  documentName: `${documentId}.pdf`,
  documentVersion: null,
  chunkIds,
  page,
  sectionPath: null,
  title: documentId,
  text: 'A neutral synthetic sentence about the lumen dial.',
  isImage,
  alias: null,
});

const kept = (chunk_id: string, document_id: string, rank: number): KeptChunk => ({
  chunk_id,
  document_id,
  document_name: `${document_id}.pdf`,
  content: 'A neutral synthetic sentence about the quill panel.',
  similarity: 0.9,
  rank,
  kept_by: 'similarity',
});

const previous = process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;
afterEach(() => {
  if (previous === undefined) delete process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;
  else process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS = previous;
});

describe('sourcePagesByDocument (Phase 5.5 D-20)', () => {
  it('takes the page of the block that holds the best-ranked kept chunk', () => {
    const pages = sourcePagesByDocument(
      [block('doc-a', ['c3'], 3), block('doc-a', ['c7'], 7)],
      [kept('c3', 'doc-a', 2), kept('c7', 'doc-a', 1)],
    );
    expect(pages.get('doc-a')).toBe(7);
  });

  it('skips a best-ranked chunk whose block has no page', () => {
    const pages = sourcePagesByDocument(
      [block('doc-a', ['c1'], null), block('doc-a', ['c2'], 4)],
      [kept('c1', 'doc-a', 1), kept('c2', 'doc-a', 2)],
    );
    expect(pages.get('doc-a')).toBe(4);
  });

  it('leaves out a document without a paged block', () => {
    const pages = sourcePagesByDocument([block('doc-b', ['b1'], null)], [kept('b1', 'doc-b', 1)]);
    expect(pages.has('doc-b')).toBe(false);
    expect(pages.size).toBe(0);
  });

  it('ignores image blocks and pages that are not integers of at least 1', () => {
    const pages = sourcePagesByDocument(
      [
        block('doc-a', ['c1'], 5, true),
        block('doc-a', ['c2'], 0),
        block('doc-a', ['c3'], -2),
        block('doc-a', ['c4'], 2.5),
        block('doc-b', ['b1'], 9, true),
      ],
      [kept('c1', 'doc-a', 1), kept('c2', 'doc-a', 2), kept('c3', 'doc-a', 3), kept('c4', 'doc-a', 4), kept('b1', 'doc-b', 5)],
    );
    expect(pages.size).toBe(0);
  });

  it('with no kept chunks, uses the first paged block of the document in block order', () => {
    const pages = sourcePagesByDocument(
      [block('doc-a', ['c1'], null), block('doc-a', ['c2'], 6), block('doc-a', ['c3'], 2)],
      [],
    );
    expect(pages.get('doc-a')).toBe(6);
  });
});

describe('createSourcePageLookup (Phase 5.5 D-20)', () => {
  const retrieval = {
    blocks: [block('doc-a', ['c7'], 7), block('doc-b', ['b1'], null)],
    kept: [kept('c7', 'doc-a', 1), kept('b1', 'doc-b', 2)],
  };

  it('with the switch off answers an empty object and never reads the retrieval', () => {
    delete process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;
    const getRetrieval = vi.fn(() => retrieval);
    const lookup = createSourcePageLookup(getRetrieval);
    expect(lookup('doc-a')).toEqual({});
    expect(lookup('doc-b')).toEqual({});
    expect(getRetrieval).not.toHaveBeenCalled();
  });

  it('with the switch on reads the retrieval once, on first use, and answers { page } or an empty object', () => {
    process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS = 'true';
    const getRetrieval = vi.fn(() => retrieval);
    const lookup = createSourcePageLookup(getRetrieval);
    expect(getRetrieval).not.toHaveBeenCalled();
    expect(lookup('doc-a')).toEqual({ page: 7 });
    expect(lookup('doc-b')).toEqual({});
    expect(lookup('doc-a')).toEqual({ page: 7 });
    expect(getRetrieval).toHaveBeenCalledTimes(1);
  });

  it('answers an empty object for a null retrieval or one without blocks', () => {
    process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS = 'true';
    expect(createSourcePageLookup(() => null)('doc-a')).toEqual({});
    expect(createSourcePageLookup(() => ({ kept: retrieval.kept }))('doc-a')).toEqual({});
  });
});
