const WAITING_PART_TYPES = new Set(['text', 'document_reference', 'source_images']);

/** True while an assistant answer has no text yet and holds only sources or source images; tool calls, approvals and media end the wait. */
export function isAwaitingAnswerText(content: unknown): boolean {
  if (content === null || content === undefined) return true;
  if (typeof content === 'string') return content.trim().length === 0;
  if (!Array.isArray(content)) return false;
  return content.every((part) => {
    if (!part || typeof part !== 'object') return false;
    const { type, text } = part as { type?: unknown; text?: unknown };
    if (typeof type !== 'string' || !WAITING_PART_TYPES.has(type)) return false;
    return type !== 'text' || typeof text !== 'string' || text.trim().length === 0;
  });
}
