/** Stop (AbortController) ends a request on purpose; anything else is a failure the user must hear about. */
export function isAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError';
}

/** After a failed or aborted submit no request is in flight, so the "thinking" and "streaming" placeholders must go. */
export function messagesAfterFailedSubmit<T extends { id?: string }>(messages: T[]): T[] {
  return messages.filter((message) => message.id !== 'thinking' && message.id !== 'streaming');
}
