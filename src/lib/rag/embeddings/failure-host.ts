import { embedFailureCause, redactSecrets, type EmbedFailureCause } from './failure-cause';
import { openAiEmbeddingsVia } from './openai-client';

/**
 * The safe cause of a failed embedding call for one profile. OpenAI-model profiles and the legacy column are served by openai or
 * openrouter (RAG_OPENAI_EMBEDDINGS_VIA), which the error's own host word does not tell apart; other providers keep the error's host,
 * else the provider id.
 */
export function embedFailureCauseFor(error: unknown, target: { provider: string; legacyColumn?: boolean }): EmbedFailureCause {
  let host: string | null = null;
  if (target.legacyColumn || target.provider === 'openai') {
    try {
      host = openAiEmbeddingsVia();
    } catch {
      host = null;
    }
  }
  const cause = embedFailureCause(error, { host });
  return { ...cause, host: cause.host ?? target.provider };
}

/** The safe cause when no provider could be built for a profile (unknown pair, missing key): names the provider and model, never a key. */
export function providerUnavailableCause(
  error: unknown,
  target: { provider: string; model: string; legacyColumn?: boolean },
): EmbedFailureCause {
  const cause = embedFailureCauseFor(error, target);
  const head = `embedding provider ${target.provider} model ${target.model} unavailable`;
  const message = redactSecrets(cause.message ? `${head}: ${cause.message}` : head);
  return { ...cause, message: message.length > 200 ? `${message.slice(0, 200)}…` : message };
}
