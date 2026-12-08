import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// prod-reverify-1208 N1: 4 of 10 chats (zh, it, temporary attachment) kept "New Chat". The title was written only by the
// browser after the title call returned, so a tab or session closed right after the answer kept the placeholder for good,
// and every follow-up save wrote "New Chat" over a real title. Invented neutral text only.
const h = vi.hoisted(() => {
  const updates: Array<{ values: Record<string, unknown>; filters: Array<[string, unknown]> }> = [];
  const chain = (values: Record<string, unknown>) => {
    const entry = { values, filters: [] as Array<[string, unknown]> };
    updates.push(entry);
    const q: any = {
      eq: (col: string, val: unknown) => { entry.filters.push([col, val]); return q; },
      select: async () => ({ data: h.rows, error: null }),
    };
    return q;
  };
  return { updates, rows: [{ id: 'chat-1' }] as unknown[], smart: vi.fn(async () => 'Synthetic Widget Archive Rules'), chain };
});

vi.mock('@/lib/session-auth', () => ({ requireSessionUser: async () => ({ user: { id: 'user-1' } }) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ from: () => ({ update: h.chain }) }) }));
vi.mock('@/lib/title-generator', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/title-generator')>()),
  generateSmartTitle: h.smart,
}));

const LONG_ANSWER = 'This answer is long enough for the title service to be asked for a title, well past fifty characters.';
const DOC_TEXT = 'Synthetic attachment body. '.repeat(400);
const msgs = [
  {
    role: 'user',
    content: [
      { type: 'document', document: { id: 'd1', name: 'widget-notes.txt', type: 'text/plain', text: DOC_TEXT } },
      { type: 'text', text: 'Riassumi le note sui widget sintetici allegate' },
    ],
  },
  { role: 'assistant', content: LONG_ANSWER },
];

const post = async (body: unknown) => {
  const { POST } = await import('@/app/api/title/route');
  return POST(new Request('http://localhost/api/title', { method: 'POST', body: JSON.stringify(body) }) as never);
};

describe('title route persists the title itself (N1)', () => {
  beforeEach(() => { h.updates.length = 0; h.rows = [{ id: 'chat-1' }]; h.smart.mockClear(); vi.spyOn(console, 'log').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('writes the generated title to the caller\'s chat, replacing only the placeholder', async () => {
    const res = await post({ messages: msgs, chatId: 'chat-1' });
    expect(res.status).toBe(200);
    expect(h.updates).toHaveLength(1);
    expect(h.updates[0].values).toEqual({ title: 'Synthetic Widget Archive Rules' });
    expect(h.updates[0].filters).toEqual(expect.arrayContaining([['id', 'chat-1'], ['user_id', 'user-1'], ['title', 'New Chat']]));
  });

  it('writes a title from the question when the AI title fails', async () => {
    h.smart.mockResolvedValueOnce('New Chat');
    await post({ messages: msgs, chatId: 'chat-1' });
    expect(h.updates).toHaveLength(1);
    expect(h.updates[0].values.title).not.toBe('New Chat');
    expect(String(h.updates[0].values.title)).toMatch(/Riassumi|widget/i);
  });

  it('writes nothing without a chat id (callers that only ask for a title)', async () => {
    await post({ messages: msgs });
    expect(h.updates).toHaveLength(0);
  });
});

describe('client title request (N1)', () => {
  beforeEach(() => { vi.stubGlobal('window', {}); vi.spyOn(console, 'log').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('sends the chat id in a small keepalive request without the attachment body', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ title: 'Synthetic Widget Notes' }) }));
    vi.stubGlobal('fetch', fetchMock);
    const { generateTitle } = await vi.importActual<typeof import('@/lib/title-generator')>('@/lib/title-generator');
    generateTitle(msgs as never[], vi.fn(), { chatId: 'chat-1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.keepalive).toBe(true);
    const body = String(init.body);
    expect(JSON.parse(body).chatId).toBe('chat-1');
    expect(body).toContain('widget-notes.txt');
    expect(body).toContain('Riassumi');
    expect(body).not.toContain('Synthetic attachment body.');
    expect(body.length).toBeLessThan(16_000);
  });
});

describe('a save never writes the placeholder over a real title (N1)', () => {
  it('keeps the stored title while a new AI title is on its way', async () => {
    const { titleToStore } = await vi.importActual<typeof import('@/lib/title-generator')>('@/lib/title-generator');
    expect(titleToStore('New Chat', 'Synthetic Widget Notes')).toBeUndefined();
    expect(titleToStore('New Chat', 'New Chat')).toBe('New Chat');
    expect(titleToStore('New Chat', undefined)).toBe('New Chat');
    expect(titleToStore('Short Question Title', 'Synthetic Widget Notes')).toBe('Short Question Title');
  });
});

describe('an attachment-only turn is titled by its file (N1)', () => {
  it('uses the file name when the turn has no text', async () => {
    const { generateBasicTitle } = await vi.importActual<typeof import('@/lib/title-generator')>('@/lib/title-generator');
    const only = [{ role: 'user', content: [msgs[0].content[0]] }, msgs[1]];
    expect(generateBasicTitle(only as never[])).toBe('widget notes');
  });
});
