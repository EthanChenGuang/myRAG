import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { isAbortError, messagesAfterFailedSubmit } from '@/lib/chat/submit-failure';

// verify-prod D3: a dropped /api/chat left the "Searching the knowledge base…" placeholder on screen for good and told the user nothing.
const user = { id: 'u1', role: 'user', content: 'question' };
const thinking = { id: 'thinking', role: 'assistant', content: '' };
const streaming = { id: 'streaming', role: 'assistant', content: 'partial' };

describe('failed chat submit (verify-prod D3)', () => {
  it('removes the thinking and streaming placeholders and keeps the question', () => {
    expect(messagesAfterFailedSubmit([user, thinking])).toEqual([user]);
    expect(messagesAfterFailedSubmit([user, streaming])).toEqual([user]);
  });

  it('tells an abort (Stop) from a failure', () => {
    expect(isAbortError(Object.assign(new Error('x'), { name: 'AbortError' }))).toBe(true);
    expect(isAbortError(new TypeError('Failed to fetch'))).toBe(false);
    expect(isAbortError(new Error('Internal Server Error'))).toBe(false);
    expect(isAbortError(undefined)).toBe(false);
  });

  it('the chat page cleans up on every failed submit, not only on abort, and tells the user', () => {
    const page = readFileSync('src/app/page.tsx', 'utf8');
    const block = page.slice(page.indexOf("console.error('Error in form submit:'") - 600, page.indexOf("console.error('Error in form submit:'") + 600);
    expect(block).toContain('messagesAfterFailedSubmit');
    expect(block).toMatch(/t\('chatSendFailed'\)/);
  });
});
