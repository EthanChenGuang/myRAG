import { isBlankContent } from '@/lib/chat/blank-message';
import type { ExtendedMessage } from '@/types/chat';

/**
 * After a failed /api/chat request (HTTP error, network failure) the searching row and the streaming placeholder give way
 * to one assistant notice; text that already streamed is kept. Without a placeholder on screen the list is returned as is.
 */
export function settleFailedChatRequest(
  messages: ExtendedMessage[],
  notice: string,
  makeId: () => string,
): ExtendedMessage[] {
  if (!messages.some((message) => message.id === 'thinking' || message.id === 'streaming')) return messages;
  const settled: ExtendedMessage[] = [];
  for (const message of messages) {
    if (message.id === 'thinking') continue;
    if (message.id === 'streaming') {
      if (!isBlankContent(message.content)) settled.push({ ...message, id: makeId() });
      continue;
    }
    settled.push(message);
  }
  settled.push({ id: makeId(), role: 'assistant', content: `⚠️ ${notice}`, createdAt: new Date() });
  return settled;
}

/** The failed question goes back into an empty composer, so sending it again is one action; text typed meanwhile wins. */
export function composerAfterFailure(current: string, failedInput: string): string {
  return current.trim() ? current : failedInput;
}
