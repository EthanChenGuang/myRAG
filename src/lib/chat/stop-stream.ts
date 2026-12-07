type StopMessage = { id?: string; role?: string; content?: unknown };

const hasContent = (content: unknown): boolean =>
  typeof content === 'string' ? content.length > 0 : Array.isArray(content) ? content.length > 0 : Boolean(content);

/**
 * After Stop: the in-flight answer becomes a final message with a new id (so later stream cleanup cannot remove it). Its content is
 * the streaming entry's content, or the text streamed so far when the entry was not committed yet. Nothing streamed: only the
 * placeholders go.
 */
export function messagesAfterStop<T extends StopMessage>(messages: T[], streamedText: string, finalId: string): T[] {
  const streaming = messages.find((message) => message.id === 'streaming');
  const kept = messages.filter((message) => message.id !== 'thinking' && message.id !== 'streaming');
  const content = streaming && hasContent(streaming.content) ? streaming.content : streamedText;
  if (!hasContent(content)) return kept;
  const base = (streaming ?? { role: 'assistant' }) as T;
  return [...kept, { ...base, id: finalId, role: 'assistant', content } as T];
}
