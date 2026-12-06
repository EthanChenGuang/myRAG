import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateTitle } from '@/lib/title-generator';

// The sidebar shows a spinner for a chat titled "New Chat" until the title callback fires. When no AI title is coming
// (short answer, title service error, no title in the reply, network failure) the callback must still fire once, with
// a title built from the question, or the spinner turns forever.
const LONG_ANSWER = 'This answer is long enough for the title service to be asked for a title, well past fifty characters.';
const msgs = (answer: string) => [
  { role: 'user', content: 'How do the quarterly synthetic widget reports get archived?' },
  { role: 'assistant', content: answer },
] as never[];

async function settle(fetchImpl: () => Promise<unknown>, answer = LONG_ANSWER) {
  vi.stubGlobal('fetch', vi.fn(fetchImpl));
  const cb = vi.fn();
  generateTitle(msgs(answer), cb);
  await new Promise((r) => setTimeout(r, 20));
  return cb;
}

describe('title generation always settles', () => {
  beforeEach(() => { vi.stubGlobal('window', {}); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'log').mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('uses the AI title when the service answers', async () => {
    const cb = await settle(async () => ({ ok: true, json: async () => ({ title: 'Widget Report Archiving' }) }));
    expect(cb).toHaveBeenCalledWith('Widget Report Archiving');
  });

  it('falls back to a title from the question when the service fails', async () => {
    const cb = await settle(async () => ({ ok: false, status: 500, json: async () => ({ error: 'down' }) }));
    expect(cb).toHaveBeenCalledTimes(1);
    expect(String(cb.mock.calls[0][0]).length).toBeGreaterThan(0);
  });

  it('falls back when the request itself fails', async () => {
    const cb = await settle(async () => { throw new Error('network'); });
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('settles a chat whose answer is too short to ask the service', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const cb = vi.fn();
    generateTitle(msgs('Short.'), cb);
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
