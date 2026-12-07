import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// verify-finance-temp-doc-cloud-disabled: a plain-text temporary attachment is read in the route, with no cloud call,
// whatever RAG_PARSER_ALLOW_CLOUD says; types that need the cloud parser keep the 503 while the switch is off.

const USER = '00000000-0000-4000-8000-0000000000c1';

const state = {
  session: null as { id: string } | null,
  llamaCalls: 0,
  inserts: [] as string[],
};

function routeAdmin() {
  return {
    from(table: string) {
      const builder: Record<string, unknown> = {
        eq: () => builder,
        order: () => builder,
        limit: () => builder,
        abortSignal: () => builder,
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        insert() {
          state.inserts.push(table);
          return builder;
        },
        select: () => builder,
        single: () => Promise.resolve({ data: { id: 'doc' }, error: null }),
        then: (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(ok, bad),
      };
      return builder;
    },
    storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), getPublicUrl: () => ({ data: { publicUrl: 'http://127.0.0.1/x' } }) }) },
  };
}

function fakeLlamaFetch() {
  return async (url: string) => {
    state.llamaCalls += 1;
    const json = (body: unknown) => ({ ok: true, status: 200, statusText: 'OK', json: async () => body, text: async () => '' });
    if (String(url).endsWith('/parsing/upload')) return json({ id: 'job-1', status: 'PENDING' });
    if (String(url).endsWith('/result/markdown')) return json({ markdown: 'Cloud parsed text.', metadata: { total_pages: 1 } });
    return json({ status: 'SUCCESS' });
  };
}

async function loadPost(pipeline = 'legacy'): Promise<(req: Request) => Promise<Response>> {
  vi.resetModules();
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key-placeholder');
  vi.stubEnv('LLAMA_CLOUD_API_KEY', 'test-llama-key-placeholder');
  vi.stubEnv('RAG_INGEST_PIPELINE', pipeline);
  vi.doMock('@/lib/deployment-mode', () => ({
    getDeploymentMode: () => 'multi-tenant',
    isMultiTenant: () => true,
    isSingleTenant: () => false,
  }));
  vi.doMock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.session } }) } }),
  }));
  vi.doMock('@/lib/supabase', () => ({ getSupabaseAdmin: () => routeAdmin(), getSupabase: () => ({}) }));
  vi.doMock('@/lib/auth/organization-handler', () => ({ verifyUserOrganizationAccess: async () => ({ hasAccess: false }) }));
  vi.doMock('@supabase/supabase-js', () => ({ createClient: () => routeAdmin() }));
  vi.doMock('node-fetch', () => ({ default: fakeLlamaFetch() }));
  vi.doMock('@/lib/rag', async (importOriginal) => {
    const original = await importOriginal<typeof import('@/lib/rag')>();
    return { ...original, embedText: async () => [0.1, 0.2], embedBatch: async () => [[0.1, 0.2]] };
  });
  const { POST } = await import('@/app/api/process-document/route');
  return POST;
}

function upload(name: string, body: string | Uint8Array, options: { temporary?: boolean; type?: string } = {}): Request {
  const form = new FormData();
  form.append('file', new File([body], name, { type: options.type ?? 'text/plain' }));
  form.append('isTemporary', String(options.temporary ?? true));
  return new Request('http://localhost/api/process-document', { method: 'POST', body: form });
}

function allLogLines(): string[] {
  return [...vi.mocked(console.warn).mock.calls, ...vi.mocked(console.error).mock.calls, ...vi.mocked(console.log).mock.calls].map((call) => JSON.stringify(call));
}

beforeEach(() => {
  state.session = { id: USER };
  state.llamaCalls = 0;
  state.inserts = [];
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
  for (const id of ['@/lib/deployment-mode', '@/lib/supabase/server', '@/lib/supabase', '@/lib/auth/organization-handler', '@supabase/supabase-js', 'node-fetch', '@/lib/rag']) {
    vi.doUnmock(id);
  }
});

describe('process-document: temporary plain-text attachment with cloud parsing off', () => {
  it.each(['legacy', 'unified'])('pipeline %s: a one-line .txt returns its text with no LlamaParse call and nothing stored', async (pipeline) => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost(pipeline);
    const response = await POST(upload('note.txt', 'One line of placeholder text.\n'));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ type: 'txt', name: 'note.txt', text: 'One line of placeholder text.\n', pages: 1 });
    expect(typeof body.id).toBe('string');
    expect(state.llamaCalls).toBe(0);
    expect(state.inserts).toEqual([]);
  });

  it('a Markdown file is returned as written, without a byte order mark', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost();
    const response = await POST(upload('notes.md', '﻿# Title\n\nPlaceholder paragraph.', { type: 'text/markdown' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ type: 'txt', name: 'notes.md', text: '# Title\n\nPlaceholder paragraph.' });
    expect(state.llamaCalls).toBe(0);
  });

  it('a .txt sent with a generic media type is still read locally', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost();
    const response = await POST(upload('plain.txt', 'Placeholder.', { type: 'application/octet-stream' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ text: 'Placeholder.' });
    expect(state.llamaCalls).toBe(0);
  });

  it('U+0000 is removed from the returned text', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost();
    const response = await POST(upload('nul.txt', 'a\u0000b'));
    expect(response.status).toBe(200);
    expect((await response.json()).text).toBe('ab');
  });

  it('an empty or whitespace-only text file answers 422 empty_document', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost();
    const response = await POST(upload('blank.txt', '  \n\t\n'));
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'empty_document' });
    expect(state.llamaCalls).toBe(0);
  });

  it('no log line carries the file name', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost();
    await POST(upload('confidential-name-placeholder.txt', 'Placeholder.'));
    expect(allLogLines().some((line) => line.includes('confidential-name-placeholder'))).toBe(false);
  });

  it('a temporary PDF still answers 503 cloud_parsing_disabled and sends nothing', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost();
    const response = await POST(upload('report.pdf', '%PDF-1.4 placeholder', { type: 'application/pdf' }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'cloud_parsing_disabled' });
    expect(state.llamaCalls).toBe(0);
  });

  it('a knowledge-base (non-temporary) .txt on the legacy writer is unchanged: 503 cloud_parsing_disabled', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'false');
    const POST = await loadPost();
    const response = await POST(upload('note.txt', 'Placeholder.', { temporary: false }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'cloud_parsing_disabled' });
    expect(state.inserts).toEqual([]);
  });
});

describe('process-document: temporary plain-text attachment with cloud parsing on', () => {
  it.each([undefined, 'true'])('RAG_PARSER_ALLOW_CLOUD=%s: a .txt is read locally and LlamaParse is not called', async (value) => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', value ?? '');
    const POST = await loadPost();
    const response = await POST(upload('note.txt', 'Local text.'));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ name: 'note.txt', text: 'Local text.' });
    expect(state.llamaCalls).toBe(0);
  });

  it('a temporary PDF still goes to LlamaParse', async () => {
    vi.stubEnv('RAG_PARSER_ALLOW_CLOUD', 'true');
    const POST = await loadPost();
    const response = await POST(upload('report.pdf', '%PDF-1.4 placeholder', { type: 'application/pdf' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ name: 'report.pdf', text: 'Cloud parsed text.' });
    expect(state.llamaCalls).toBeGreaterThan(0);
  });
});
