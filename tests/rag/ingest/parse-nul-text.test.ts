import { describe, expect, test, vi } from 'vitest';
import { applyParseResult } from '@/lib/rag/ingest/stages/parse';

const NUL = String.fromCharCode(0);

vi.mock('@/lib/rag/ingest/artifacts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/artifacts')>();
  return { ...actual, saveArtifact: vi.fn(async () => 'key') };
});

function contextOf() {
  const fields: Array<Record<string, unknown>> = [];
  const ctx = {
    state: { parseJob: null, artifacts: {} },
    work: { parseText: null, chunks: [], chunksWritten: 0 },
    warnings: [] as string[],
    config: { pdfImageChunks: false },
    signal: new AbortController().signal,
    document: { id: 'doc', version: 1, lineageId: 'lin', originalPath: null },
    identity: { tenantKey: 's:default' },
    writer: { setFields: vi.fn(async (_id: string, value: Record<string, unknown>) => void fields.push(value)) },
  };
  return { ctx, fields };
}

describe('parse: U+0000 in parser output (finance md/zh/C-17, 22P05 at rag_write_chunks)', () => {
  test('applyParseResult removes U+0000 from the markdown and the parser chunks and records nul_removed', async () => {
    const { ctx } = contextOf();
    const chunk = { text: `t${NUL}`, contextualized_text: `c${NUL}`, headings: [`h${NUL}`], is_table: false, pages: [1], table_header: null };
    await applyParseResult(ctx as never, {
      result: { markdown: `before${NUL.repeat(1719)}after`, chunks: [chunk], pictures: [], page_count: 1, parser: 'text', parser_version: 'native', partial: false, language: null, text_layer_page_share: null },
      artifacts: [],
      warnings: [],
    } as never);
    const work = ctx.work as unknown as { parseText: string; parseChunks: unknown[] };
    expect(work.parseText).toBe('beforeafter');
    expect(JSON.stringify(work.parseChunks)).not.toContain('\\u0000');
    expect(ctx.warnings).toContain('nul_removed');
  });

  test('text without U+0000 is unchanged and records no warning', async () => {
    const { ctx } = contextOf();
    await applyParseResult(ctx as never, {
      result: { markdown: 'plain text', chunks: [], pictures: [], page_count: 1, parser: 'text', parser_version: 'native', partial: false, language: null, text_layer_page_share: null },
      artifacts: [],
      warnings: [],
    } as never);
    expect((ctx.work as unknown as { parseText: string }).parseText).toBe('plain text');
    expect(ctx.warnings).not.toContain('nul_removed');
  });
});
