import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateTitle, titleLanguageSource } from '@/lib/title-generator';

// The title route answers { title: 'New Chat' } whenever the AI title fails (generateSmartTitle's catch-all), and the
// client took that placeholder as the final title, so the chat kept "New Chat" for good. Invented neutral text only.
const LONG_ANSWER = 'This answer is long enough for the title service to be asked for a title, well past fifty characters.';
const msgs = [
  { role: 'user', content: 'How do the quarterly synthetic widget reports get archived?' },
  { role: 'assistant', content: LONG_ANSWER },
] as never[];

describe('title placeholder from the service is never final', () => {
  beforeEach(() => { vi.stubGlobal('window', {}); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'log').mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('falls back to a title from the question when the service answers "New Chat"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ title: 'New Chat' }) })));
    const cb = vi.fn();
    generateTitle(msgs, cb);
    await new Promise((r) => setTimeout(r, 20));
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0][0]).not.toBe('New Chat');
  });
});

describe('title language follows the user, not the retrieved answer', () => {
  it('uses only the user turns', () => {
    const source = titleLanguageSource([
      { role: 'user', content: 'What is the deadline for the synthetic widget request?' },
      { role: 'assistant', content: '根据文档，申请的截止日期是三十天。来源：小部件手册' },
    ] as never[]);
    expect(source).toContain('deadline');
    expect(source).not.toMatch(/[一-鿿]/);
  });
});
