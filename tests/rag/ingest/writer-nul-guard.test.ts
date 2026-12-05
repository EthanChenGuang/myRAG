import { describe, expect, test } from 'vitest';
import { createIngestWriter } from '@/lib/rag/ingest/writer';
import { mintScope } from '@/lib/rag/tenant/scope';

const NUL = String.fromCharCode(0);
const DOC_ID = '11111111-1111-4111-8111-111111111111';

/** A client that answers like PostgreSQL: any U+0000 in the JSON arguments fails with 22P05, as rag_write_chunks did on finance. */
function recordingDb() {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const db = {
    rpc(fn: string, args: Record<string, unknown>) {
      calls.push({ fn, args });
      const refused = JSON.stringify(args).includes('\\u0000');
      const response = refused
        ? { data: null, error: { code: '22P05', message: 'unsupported Unicode escape sequence' } }
        : { data: [{ chunks_written: 1, chunks_deleted: 0, parents_written: 1, children_written: 1, parents_deleted: 0, children_deleted: 0, rows_written: 1, rows_deleted: 0, document_changed: false }], error: null };
      return { abortSignal: () => Promise.resolve(response) };
    },
  };
  return { db, calls };
}

function writerOf(db: unknown) {
  return createIngestWriter({ db: db as never, scope: mintScope('single', null, null), signal: new AbortController().signal });
}

describe('ingest writer: U+0000 in content never reaches PostgreSQL (22P05)', () => {
  test('writeChunks strips U+0000 from chunk content, lexical text and metadata', async () => {
    const { db, calls } = recordingDb();
    const chunk = { chunk_index: 0, content: `alpha${NUL.repeat(1719)}beta`, lexical_text: `alpha${NUL}beta`, metadata: { section_path: [`h${NUL}1`] } };
    const result = await writerOf(db).writeChunks(DOC_ID, [chunk] as never, { embeddings: [[0.1]], final: true, total: 1 } as never);
    expect(result.chunksWritten).toBe(1);
    expect(JSON.stringify(calls[0]?.args)).not.toContain('\\u0000');
    expect((calls[0]?.args.p_chunks as Array<{ content: string }>)[0]?.content).toBe('alphabeta');
  });

  test('writeProfileChunks, setFields, writeTableRows and writeChunkIdentifiers strip it too', async () => {
    const { db, calls } = recordingDb();
    const writer = writerOf(db);
    await writer.writeProfileChunks(DOC_ID, { profileId: 'p', parents: [{ content: `p${NUL}` }], children: [{ content: `c${NUL}` }], embeddings: [[0.1]] } as never);
    await writer.setFields(DOC_ID, { content: `doc${NUL}text` });
    await writer.writeTableRows!(DOC_ID, 'p', [{ cells: [`v${NUL}`] }] as never);
    await writer.writeChunkIdentifiers!(DOC_ID, [{ chunkId: DOC_ID, raw: `ID${NUL}1`, norm: `id${NUL}1` }] as never);
    expect(calls.map((call) => call.fn)).toEqual(['rag_write_profile_chunks', 'rag_set_document_fields', 'rag_write_table_rows', 'rag_write_chunk_identifiers']);
    for (const call of calls) expect(JSON.stringify(call.args)).not.toContain('\\u0000');
  });
});
