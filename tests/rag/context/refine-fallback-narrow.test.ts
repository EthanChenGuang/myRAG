import { describe, expect, it } from 'vitest';
import { createCitationSession, type ContextBlock } from '@/lib/rag';
import { narrowToFirstBatch, type PreparedRefine } from '@/lib/rag/context/refine';

function block(n: number, overrides: Partial<ContextBlock> = {}): ContextBlock {
  return {
    documentId: `doc-${n}`,
    documentName: `note-${n}.txt`,
    documentVersion: null,
    chunkIds: [`chunk-${n}`],
    page: null,
    sectionPath: null,
    title: `note-${n}.txt`,
    text: `Sample passage ${n}.`,
    isImage: false,
    alias: `S${n}`,
    ...overrides,
  };
}

const BLOCKS = [block(1), block(2), block(3), block(4), block(5, { alias: null, isImage: true, documentId: 'doc-img' })];
const PREPARED: Extract<PreparedRefine, { kind: 'refine' }> = {
  kind: 'refine',
  batches: [[BLOCKS[2], BLOCKS[0]], [BLOCKS[1]], [BLOCKS[3]]],
  droppedDocuments: 0,
  truncateContext: '',
  faithful: true,
  render: () => '',
};

describe('05.2.1 WR-06: on a refine fallback the turn state covers the first batch only', () => {
  it('keeps the first batch aliases and documents, image blocks and image documents', () => {
    const used = [
      { id: 'doc-1', name: 'a', filename: 'a' },
      { id: 'doc-2', name: 'b', filename: 'b' },
      { id: 'doc-3', name: 'c', filename: 'c' },
      { id: 'doc-img', name: 'i', filename: 'i', image_url: 'https://example.invalid/i.png' },
    ];
    const narrowed = narrowToFirstBatch(PREPARED, { blocks: BLOCKS, usedDocuments: used });
    expect([...narrowed.aliases].sort()).toEqual(['S1', 'S3']);
    expect(narrowed.blocks.map((b) => b.alias ?? 'img')).toEqual(['S1', 'S3', 'img']);
    expect(narrowed.usedDocuments.map((d) => d.id)).toEqual(['doc-1', 'doc-3', 'doc-img']);
  });

  it('a citation session restricted to the first batch never validates an alias outside it', async () => {
    const session = createCitationSession({
      capabilities: { citations: true },
      ragMode: 'strict',
      modelId: 'meta-llama/llama-3.3-70b-instruct',
      language: 'en',
      config: { citations: true },
    });
    session.attach({ blocks: BLOCKS });
    expect([...session.aliases()].sort()).toEqual(['S1', 'S2', 'S3', 'S4']);
    session.restrictAliases(new Set(['S1', 'S3']));
    expect([...session.aliases()].sort()).toEqual(['S1', 'S3']);
    await session.ingestFullText('One [S1]. Two [S2]. Three [S3].');
    const records = session.fullRecords();
    expect(records?.citations.map((c) => c.alias).sort()).toEqual(['S1', 'S3']);
    expect(records?.invalidCitations).toBe(1);
  });
});
