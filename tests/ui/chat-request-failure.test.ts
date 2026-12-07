import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { translations, type Language } from '@/translations';
import type { ExtendedMessage } from '@/types/chat';

const root = path.resolve(__dirname, '../..');
const page = readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');

const loadFailure = () => import('@/lib/chat/request-failure');

const NOTICE = 'I could not produce an answer this time. Please try again or rephrase your question.';
const user: ExtendedMessage = { id: 'u1', role: 'user', content: 'What is the notice period?' };
const thinking: ExtendedMessage = { id: 'thinking', role: 'assistant', content: '' };

function ids() {
  let n = 0;
  return () => `id-${++n}`;
}

describe('a failed chat request settles the searching row', () => {
  it('replaces the searching row with a visible notice when /api/chat fails before any text', async () => {
    const { settleFailedChatRequest } = await loadFailure();
    const next = settleFailedChatRequest([user, thinking], NOTICE, ids());
    expect(next.some((m) => m.id === 'thinking' || m.id === 'streaming'), 'the searching row must go').toBe(false);
    expect(next).toHaveLength(2);
    expect(next[0]).toBe(user);
    expect(next[1]).toMatchObject({ id: 'id-1', role: 'assistant', content: `⚠️ ${NOTICE}` });
  });

  it('keeps text that already streamed and puts the notice after it', async () => {
    const { settleFailedChatRequest } = await loadFailure();
    const streaming: ExtendedMessage = { id: 'streaming', role: 'assistant', content: 'Partial answer' };
    const next = settleFailedChatRequest([user, streaming], NOTICE, ids());
    expect(next.map((m) => m.content)).toEqual(['What is the notice period?', 'Partial answer', `⚠️ ${NOTICE}`]);
    expect(next.map((m) => m.id)).toEqual(['u1', 'id-1', 'id-2']);
  });

  it('drops a blank streaming placeholder instead of keeping an empty bubble', async () => {
    const { settleFailedChatRequest } = await loadFailure();
    const streaming: ExtendedMessage = { id: 'streaming', role: 'assistant', content: [{ type: 'text', text: '' }] };
    const next = settleFailedChatRequest([user, thinking, streaming], NOTICE, ids());
    expect(next.map((m) => m.content)).toEqual(['What is the notice period?', `⚠️ ${NOTICE}`]);
  });

  it('changes nothing when no request placeholder is on screen', async () => {
    const { settleFailedChatRequest } = await loadFailure();
    const answered: ExtendedMessage = { id: 'a1', role: 'assistant', content: 'Thirty days.' };
    const messages = [user, answered];
    expect(settleFailedChatRequest(messages, NOTICE, ids())).toBe(messages);
  });

  it('puts the failed question back into an empty composer so sending it again is one action', async () => {
    const { composerAfterFailure } = await loadFailure();
    expect(composerAfterFailure('', 'What is the notice period?')).toBe('What is the notice period?');
    expect(composerAfterFailure('   ', 'What is the notice period?')).toBe('What is the notice period?');
    expect(composerAfterFailure('a newer question', 'What is the notice period?')).toBe('a newer question');
  });

  it('has the notice text in every UI language', () => {
    for (const lang of Object.keys(translations) as Language[]) {
      const value = (translations[lang] as Record<string, unknown>).emptyReply;
      expect(typeof value, lang).toBe('string');
      expect((value as string).trim().length, lang).toBeGreaterThan(0);
    }
  });
});

describe('page wiring of a failed chat request', () => {
  const submitStart = page.indexOf('const handleSubmit = async (e: ExtendedFormEvent) => {');
  const catchStart = page.indexOf('} catch (error: any) {', submitStart);
  const submitCatch = page.slice(catchStart, page.indexOf('\n  };', catchStart));
  const failureBranch = submitCatch.slice(submitCatch.indexOf('} else {'));

  it('the non-abort branch replaces the searching row with the localized notice', () => {
    expect(catchStart, 'handleSubmit catch not found').toBeGreaterThan(-1);
    expect(failureBranch, 'a failed request must settle the placeholder with the localized notice').toMatch(
      /setMessages\(prevMessages => settleFailedChatRequest\(prevMessages, t\('emptyReply'\), generateMessageId\)\)/,
    );
  });

  it('the non-abort branch puts the failed question back into the composer', () => {
    expect(failureBranch).toMatch(/const failedInput = input;/);
    expect(failureBranch).toMatch(/setInput\(current => composerAfterFailure\(current, failedInput\)\)/);
  });
});
