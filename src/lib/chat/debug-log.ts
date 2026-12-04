/**
 * Verbose chat-route diagnostics that print prompt, history or answer text run only in development.
 * Production logs keep counts and ids (CLAUDE.md logging rule: no log spam in the hot path).
 */
export function chatTextDebugEnabled(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv === 'development';
}
