import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { messagesAfterStop } from '@/lib/chat/stop-stream';

// verify-prod D1: Stop on a follow-up dropped the partial answer at once (live) or let the full answer arrive as a second
// message later (local), because the request was never aborted and the stopped text was read only from message.content.
const user = { id: 'u2', role: 'user', content: 'second question' };
const first = { id: 'a1', role: 'assistant', content: 'First answer.' };

describe('Stop while streaming (verify-prod D1)', () => {
  it('keeps the partial answer as a final message with a new id', () => {
    const out = messagesAfterStop([first, user, { id: 'streaming', role: 'assistant', content: 'Partial text' }], '', 'final-1');
    expect(out.map((m) => m.id)).toEqual(['a1', 'u2', 'final-1']);
    expect(out[2].content).toBe('Partial text');
  });

  it('uses the streamed text when the streaming entry has no content yet', () => {
    const out = messagesAfterStop([first, user, { id: 'streaming', role: 'assistant', content: '' }], 'Streamed so far', 'final-2');
    expect(out.at(-1)).toMatchObject({ id: 'final-2', role: 'assistant', content: 'Streamed so far' });
  });

  it('drops only the placeholders when nothing was streamed', () => {
    expect(messagesAfterStop([first, user, { id: 'thinking', role: 'assistant', content: '' }], '', 'x')).toEqual([first, user]);
  });

  it('the chat page aborts the request on Stop and skips the end-of-stream finish after a user stop', () => {
    const page = readFileSync('src/app/page.tsx', 'utf8');
    const stop = page.slice(page.indexOf('const handleStop = useCallback'), page.indexOf('const handleStop = useCallback') + 1500);
    expect(stop).toMatch(/userStoppedRef\.current = true/);
    expect(stop).toMatch(/abortControllerRef\.current\?\.abort\(\)/);
    expect(stop).toContain('messagesAfterStop');
    expect(page).toMatch(/if \(userStoppedRef\.current\) return;\s*\n\s*textCommits\.flush\(\);/);
  });
});

describe('Stop marks the kept answer (N5)', () => {
  it('flags the stopped answer so its answer record is not polled', () => {
    const streaming = { id: 'streaming', role: 'assistant', content: 'Partial', metadata: { answerId: 'x' } };
    const out = messagesAfterStop([user, streaming], '', 'final-3');
    expect(out.at(-1)).toMatchObject({ id: 'final-3', metadata: { answerId: 'x', stopped: true } });
  });
});
