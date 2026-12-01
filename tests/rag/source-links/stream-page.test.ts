import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContextBlock, KeptChunk, RetrievalResult } from '@/lib/rag/types';
import { chatRequest, installChatPipeline, readSse, retrievalWith } from '../../helpers/chat-route-fakes';

/**
 * Phase 5.5 D-20: with NEXT_PUBLIC_RAG_SOURCE_LINKS=true, each document entry of the three chat source payload sites (the
 * query_documents tool result, the persisted metadata part and the stream metadata chunk) carries the page of the block that
 * holds the document's best-ranked kept chunk; a document without a paged block carries no page key. With the switch false
 * no entry has the key. Same decorated retrieval as stream-off-identity.test.ts. Synthetic text only.
 */
const h = await vi.hoisted(async () => {
  const fakes = await import('../../helpers/chat-route-fakes');
  return {
    ...fakes.createChatRouteHarness(),
    decorate: null as null | ((_result: RetrievalResult) => RetrievalResult),
  };
});

vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  streamText: h.capture.streamText,
}));
vi.mock('@/lib/document-processor', () => ({ getQueryEmbedding: vi.fn(async () => []) }));
vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabaseAdmin: () => h.supabase.client,
  searchSimilarChunks: vi.fn(async () => []),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.ssr }));
vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: () => (modelId: string) => ({ specificationVersion: 'v3', provider: 'fake', modelId }),
}));
vi.mock('exa-js', () => ({ default: h.exa.Exa }));
vi.mock('@/lib/rag', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag')>();
  return {
    ...actual,
    runRetrieval: async (...args: Parameters<typeof actual.runRetrieval>): Promise<RetrievalResult> => {
      const result = await actual.runRetrieval(...args);
      return h.decorate ? h.decorate(result) : result;
    },
  };
});

const IMAGE_URL = 'https://example.com/fixtures/lumen-figure.png';

const block = (documentId: string, documentName: string, chunkIds: string[], page: number | null, text: string): ContextBlock => ({
  documentId,
  documentName,
  documentVersion: null,
  chunkIds,
  page,
  sectionPath: null,
  title: documentName,
  text,
  isImage: false,
  alias: null,
});

const kept = (chunk_id: string, document_id: string, document_name: string, content: string, rank: number): KeptChunk => ({
  chunk_id,
  document_id,
  document_name,
  content,
  similarity: 0.9 - rank / 100,
  rank,
  kept_by: 'similarity',
});

const TEXT_A3 = 'The lumen dial turns three notches before it rests.';
const TEXT_A7 = 'The lumen dial glows after the seventh notch.';
const TEXT_B = 'The quill panel holds two quiet levers.';

function withPages(result: RetrievalResult): RetrievalResult {
  return {
    ...result,
    blocks: [
      block('doc-a', 'Doc alpha.pdf', ['chunk-a7'], 7, TEXT_A7),
      block('doc-a', 'Doc alpha.pdf', ['chunk-a3'], 3, TEXT_A3),
      block('doc-b', 'Doc beta.md', ['chunk-b1'], null, TEXT_B),
    ],
    kept: [
      kept('chunk-a7', 'doc-a', 'Doc alpha.pdf', TEXT_A7, 1),
      kept('chunk-b1', 'doc-b', 'Doc beta.md', TEXT_B, 2),
      kept('chunk-a3', 'doc-a', 'Doc alpha.pdf', TEXT_A3, 3),
    ],
  };
}

function withImage(result: RetrievalResult): RetrievalResult {
  const paged = withPages(result);
  return {
    ...paged,
    usedDocuments: paged.usedDocuments.map((doc) => (doc.id === 'doc-a' ? { ...doc, image_url: IMAGE_URL } : doc)),
    sourceImages: [{ name: 'Doc alpha.pdf', size: 0, type: 'image/jpeg', url: IMAGE_URL }],
  };
}

function seed() {
  h.supabase.store.documents = [
    { id: 'doc-a', filename: 'Doc alpha.pdf', created_at: '2026-01-01T00:00:00.000Z', content: 'Lumen dial notes', metadata: {} },
    { id: 'doc-b', filename: 'Doc beta.md', created_at: '2026-02-01T00:00:00.000Z', content: 'Quill panel notes', metadata: {} },
  ];
  h.supabase.store.document_chunks = [
    { id: 'chunk-a7', document_id: 'doc-a', metadata: { page_start: 7 } },
    { id: 'chunk-a3', document_id: 'doc-a', metadata: { page_start: 3 } },
    { id: 'chunk-b1', document_id: 'doc-b', metadata: null },
  ];
  const chunk = (chunk_id: string, document_id: string, content: string, similarity: number, metadata: Record<string, unknown> | null) => ({
    chunk_id,
    document_id,
    content,
    similarity,
    metadata,
    temporal_score: 0,
    financial_score: 0,
    final_score: similarity,
    match_reason: 'similarity',
  });
  h.retrieval.mockResolvedValue(
    retrievalWith([
      chunk('chunk-a7', 'doc-a', TEXT_A7, 0.93, { page_start: 7 }),
      chunk('chunk-b1', 'doc-b', TEXT_B, 0.91, null),
      chunk('chunk-a3', 'doc-a', TEXT_A3, 0.9, { page_start: 3 }),
    ]),
  );
}

type Entry = Record<string, unknown>;

async function run() {
  vi.resetModules();
  await installChatPipeline(h);
  const { POST } = await import('@/app/api/chat/route');
  const response = await POST(
    chatRequest({
      messages: [{ role: 'user', content: 'lumen dial notch quill panel levers' }],
      data: { ragMode: 'strict', settings: { webSearch: false } },
    }),
  );
  const body = await readSse(response);
  const toolResults: Array<Record<string, any>> = [];
  await h.capture.calls[0].onStepFinish({ text: '', toolCalls: [], toolResults });
  const documents = toolResults.find((part) => part.toolName === 'query_documents')?.output.documents as Entry[] | undefined;
  const metadata = toolResults.find((part) => part.type === 'metadata')?.usedDocuments as Entry[] | undefined;
  const streamed = body
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as Record<string, any>)
    .map((chunk) => (chunk.type === 'metadata' ? chunk : chunk.data && chunk.data.type === 'metadata' ? chunk.data : null))
    .find((chunk) => chunk !== null);
  return { documents, metadata, stream: streamed ? (streamed.usedDocuments as Entry[]) : undefined, body };
}

const hasPage = (entry: Entry) => Object.prototype.hasOwnProperty.call(entry, 'page');
const byId = (entries: Entry[] | undefined, id: string) => (entries ?? []).filter((entry) => entry.id === id);

const previous = process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;

for (const value of ['true', 'false'] as const) {
  describe(`chat route source payloads with NEXT_PUBLIC_RAG_SOURCE_LINKS=${value} (Phase 5.5 D-20)`, () => {
    beforeAll(() => {
      process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS = value;
    });

    afterAll(() => {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;
      else process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS = previous;
    });

    beforeEach(() => {
      h.capture.reset();
      h.retrieval.mockReset();
      h.decorate = null;
      vi.spyOn(console, 'log').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(console, 'error').mockImplementation(() => {});
      seed();
    });

    afterEach(() => {
      h.decorate = null;
      vi.restoreAllMocks();
    });

    it('sites 1 and 2 (query_documents tool result, persisted metadata part)', async () => {
      h.decorate = withPages;
      const { documents, metadata } = await run();
      for (const entries of [documents, metadata]) {
        const a = byId(entries, 'doc-a');
        const b = byId(entries, 'doc-b');
        expect(a.length).toBe(1);
        expect(b.length).toBe(1);
        if (value === 'true') expect(a.map((entry) => entry.page)).toEqual([7]);
        else expect(a.some(hasPage)).toBe(false);
        expect(b.some(hasPage)).toBe(false);
      }
    });

    it('site 3 (stream metadata chunk, written when a used document has an image)', async () => {
      h.decorate = withImage;
      const { documents, metadata, stream, body } = await run();
      expect(body).toContain(IMAGE_URL);
      for (const entries of [documents, metadata, stream]) {
        const a = byId(entries, 'doc-a');
        const b = byId(entries, 'doc-b');
        expect(a.length).toBe(1);
        expect(b.length).toBe(1);
        if (value === 'true') expect(a.map((entry) => entry.page)).toEqual([7]);
        else expect(a.some(hasPage)).toBe(false);
        expect(b.some(hasPage)).toBe(false);
      }
    });
  });
}
