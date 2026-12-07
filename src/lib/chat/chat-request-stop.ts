/** The page's in-flight /api/chat request: its fetch and its stream read share this controller's signal. */
export interface ChatRequestRef {
  current: AbortController | null;
}

/**
 * Stop generating: aborts the in-flight chat request and forgets it, so the fetch is cancelled while the knowledge base is
 * searched and the stream read rejects while the answer streams. Returns whether a request was in flight.
 */
export function abortChatRequest(ref: ChatRequestRef): boolean {
  const controller = ref.current;
  ref.current = null;
  if (!controller) return false;
  if (!controller.signal.aborted) controller.abort();
  return true;
}
