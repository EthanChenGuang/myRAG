import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { messagesAfterStop } from '@/lib/chat/stop-stream';
import { shouldLoadChatFromServer } from '@/lib/chat/chat-load-guard';
import { messagesAfterFailedSubmit } from '@/lib/chat/submit-failure';
import { isBlankAssistantMessage } from '@/lib/chat/blank-message';

type Msg = { id: string; role: 'user' | 'assistant'; content: string; metadata?: Record<string, unknown> };

// train 100f live D1 (legal + finance, 2/2 each): Stop before the first token, then a follow-up. The first save (POST 201)
// set currentChatId while the follow-up was in flight; the page's load-current-chat effect then replaced the list with the
// server copy (user, stopped answer), so the follow-up bubble vanished and the PATCH carried user, assistant, assistant.
function runStopThenFollowUp(guarded: boolean) {
  const db: { chats: Map<string, Msg[]>; saves: Array<{ method: 'POST' | 'PATCH'; messages: Msg[] }> } = { chats: new Map(), saves: [] };
  let createdHere: string | null = null;
  let currentChatId: string | null = null;
  const save = (chatId: string | null, messages: Msg[]) => {
    if (chatId) {
      db.chats.set(chatId, messages);
      db.saves.push({ method: 'PATCH', messages });
      return;
    }
    const id = 'chat-1';
    db.chats.set(id, messages);
    db.saves.push({ method: 'POST', messages });
    createdHere = id;
    currentChatId = id;
  };

  // turn 1: send, Stop before any token
  let list: Msg[] = [{ id: 'u1', role: 'user', content: 'first question' }, { id: 'thinking', role: 'assistant', content: '' }];
  list = messagesAfterStop(list, '', 'a1') as Msg[];
  list = messagesAfterFailedSubmit(list); // the aborted fetch's catch
  save(currentChatId, list); // debounced save → POST 201, sets currentChatId

  // turn 2: the follow-up goes out right after the POST answered
  list = [...list, { id: 'u2', role: 'user', content: 'follow-up question' }, { id: 'thinking', role: 'assistant', content: '' }];

  // the load-current-chat effect for the new id resolves while the follow-up is in flight
  const chatIdForLoad = currentChatId as string | null;
  const shouldLoad = guarded ? shouldLoadChatFromServer(chatIdForLoad, createdHere) : Boolean(chatIdForLoad);
  if (shouldLoad && chatIdForLoad) list = [...(db.chats.get(chatIdForLoad) ?? [])];
  const visibleWhileStreaming = list.filter((m) => m.role === 'user').map((m) => m.content);

  // end of stream: placeholders out, final answer in, save to the chat as it is now
  list = [...list.filter((m) => m.id !== 'thinking' && m.id !== 'streaming'), { id: 'a2', role: 'assistant', content: 'Second answer.' }];
  save(currentChatId, list);
  return { db, list, visibleWhileStreaming };
}

describe('Stop before the first token, then a follow-up (train 100f D1)', () => {
  it('keeps the follow-up on screen and persists user, assistant, user, assistant', () => {
    const { db, list, visibleWhileStreaming } = runStopThenFollowUp(true);
    expect(visibleWhileStreaming).toEqual(['first question', 'follow-up question']);
    expect(db.saves.map((s) => s.method)).toEqual(['POST', 'PATCH']);
    expect(db.saves[0].messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    const persisted = db.saves[1].messages;
    expect(persisted.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    expect(persisted[1]).toMatchObject({ content: '', metadata: { stopped: true } });
    expect(isBlankAssistantMessage(persisted[1])).toBe(true);
    expect(persisted[2].content).toBe('follow-up question');
    expect(list.map((m) => m.id)).toEqual(['u1', 'a1', 'u2', 'a2']);
  });

  it('negative control: reloading the chat this page just created reproduces the live failure', () => {
    const { db, visibleWhileStreaming } = runStopThenFollowUp(false);
    expect(visibleWhileStreaming).toEqual(['first question']);
    expect(db.saves[1].messages.map((m) => m.role)).toEqual(['user', 'assistant', 'assistant']);
  });

  it('still loads a chat the page did not create, and never a ghost chat', () => {
    expect(shouldLoadChatFromServer('chat-2', 'chat-1')).toBe(true);
    expect(shouldLoadChatFromServer('chat-2', null)).toBe(true);
    expect(shouldLoadChatFromServer('chat-1', 'chat-1')).toBe(false);
    expect(shouldLoadChatFromServer('ghost-1', null)).toBe(false);
    expect(shouldLoadChatFromServer(null, null)).toBe(false);
  });

  it('the chat page wires the guard: created id recorded, load skipped before its try/finally, final save reads the live id', () => {
    const page = readFileSync('src/app/page.tsx', 'utf8');
    const create = page.slice(page.indexOf('const safeCreateChat = useCallback'), page.indexOf('const safeCreateChatRef'));
    expect(create).toMatch(/createdChatIdRef\.current = chatId;\s*\n\s*setCurrentChat\(chatId\);/);

    const load = page.slice(page.indexOf('const loadCurrentChat = async'), page.indexOf('loadCurrentChat();'));
    const guard = load.indexOf('shouldLoadChatFromServer(currentChatId, createdHere)');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(load.indexOf('try {'));
    expect(load).toMatch(/if \(currentChatId !== createdHere\) createdChatIdRef\.current = null;/);

    const finish = page.slice(page.indexOf("console.log('[Manual onFinish] Creating final message"), page.indexOf("console.log('Manual stream cleanup completed')"));
    expect(finish).toContain('const saveChatId = currentChatIdRef.current;');
    expect(finish).toMatch(/debouncedSave\([^;]*saveChatId, messagesWithFinal\)/);
  });
});
