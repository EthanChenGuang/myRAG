import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatRequest, installChatPipeline, readSse, retrievalWith } from '../../helpers/chat-route-fakes';

const MODE = 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE';

const h = await vi.hoisted(async () => {
  const fakes = await import('../../helpers/chat-route-fakes');
  return { ...fakes.createChatRouteHarness(), runSpy: vi.fn() };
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
vi.mock('@supabase/supabase-js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@supabase/supabase-js')>()),
  createClient: () => h.supabase.client,
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.ssr }));
vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: () => (modelId: string) => ({ specificationVersion: 'v3', provider: 'fake', modelId }),
}));
vi.mock('exa-js', () => ({ default: h.exa.Exa }));

const QUESTION = 'What is the keyword in the attached note?';
const KEYWORD = 'ZEBRA-PLACEHOLDER-4711';
const TEMP_ID = 'temp-doc-1';
const savedMode = process.env[MODE];

async function loadRoute() {
  process.env[MODE] = 'single-tenant';
  vi.resetModules();
  vi.doMock('@/lib/rag', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/rag')>();
    return {
      ...actual,
      runRetrieval: (input: Parameters<typeof actual.runRetrieval>[0]) => {
        h.runSpy(input);
        return actual.runRetrieval(input);
      },
    };
  });
  await installChatPipeline(h);
  return import('@/app/api/chat/route');
}

function post(route: Awaited<ReturnType<typeof loadRoute>>, content: unknown) {
  return route.POST(
    chatRequest({
      messages: [{ role: 'user', content }],
      data: { ragMode: 'strict', settings: { webSearch: false } },
    }),
  );
}

const tempPart = { type: 'document', document: { id: TEMP_ID, name: 'note.txt', text: `Line one.\nThe keyword is ${KEYWORD}.` } };

describe('temporary document in the chat route (N2)', () => {
  beforeEach(() => {
    h.capture.reset();
    h.runSpy.mockReset();
    h.retrieval.mockReset();
    h.retrieval.mockResolvedValue(retrievalWith([]));
    h.supabase.store.reset();
    h.supabase.store.documents = [];
    h.supabase.store.document_chunks = [];
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.doUnmock('@/lib/rag');
    if (savedMode === undefined) delete process.env[MODE];
    else process.env[MODE] = savedMode;
  });

  it('sends the attachment text to the model and does not refuse in strict mode when the knowledge base is empty', async () => {
    const body = await readSse(await post(await loadRoute(), [{ type: 'text', text: QUESTION }, tempPart]));

    expect(body).not.toContain('Information Not Available');
    expect(h.capture.streamText).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(h.capture.calls[0])).toContain(KEYWORD);
  });

  it('does not ask retrieval to restrict to the attachment id', async () => {
    await readSse(await post(await loadRoute(), [{ type: 'text', text: QUESTION }, tempPart]));

    expect(h.runSpy).toHaveBeenCalled();
    const refs = h.runSpy.mock.calls[0][0].documentRefs as { documentParts: Array<{ id: string }> };
    expect(refs.documentParts.map((part) => part.id)).not.toContain(TEMP_ID);
  });

  it('keeps knowledge-base mentions (empty text) as document references', async () => {
    const mention = { type: 'document', document: { id: 'doc-kb-1', name: 'kb.md', text: '' } };
    await readSse(await post(await loadRoute(), [{ type: 'text', text: QUESTION }, mention]));

    const refs = h.runSpy.mock.calls[0][0].documentRefs as { documentParts: Array<{ id: string }> };
    expect(refs.documentParts.map((part) => part.id)).toContain('doc-kb-1');
  });

  it('still refuses in strict mode without an attachment (default unchanged)', async () => {
    const body = await readSse(await post(await loadRoute(), QUESTION));

    expect(body).toContain('Information Not Available');
    expect(h.capture.streamText).not.toHaveBeenCalled();
  });
});
