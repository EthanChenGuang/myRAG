import { describe, expect, it } from 'vitest';
import { embedFailureCause, formatEmbedFailureCause, redactSecrets } from '@/lib/rag/embeddings/failure-cause';
import { EmbeddingProviderError, toProviderError } from '@/lib/rag/embeddings/types';

const KEY = 'sk-proj-0123456789abcdef0123456789abcdef';

/** Shaped like an OpenAI SDK APIError. */
function apiError(status: number, code: string, text: string): Error {
  return Object.assign(new Error(`${status} ${text}`), { status, code, error: { code, message: text } });
}

describe('embedding failure cause', () => {
  const signal = new AbortController().signal;

  it('keeps the status, vendor code and host of a 401 through toProviderError, with the key redacted', () => {
    const wrapped = toProviderError(apiError(401, 'invalid_api_key', `API key expired: ${KEY}`), 'openai', signal);
    expect(wrapped).toBeInstanceOf(EmbeddingProviderError);
    expect((wrapped as Error).message).toBe('[Embedding Profile] openai request failed (status 401)');
    const cause = embedFailureCause(wrapped, { host: 'openrouter' });
    expect(cause).toMatchObject({ host: 'openrouter', status: 401, code: 'invalid_api_key' });
    expect(cause.message).toContain('API key expired');
    expect(JSON.stringify(cause)).not.toContain('0123456789abcdef');
  });

  it('reads a 429 code from the vendor body when the error has none of its own', () => {
    const error = Object.assign(new Error('429 quota'), { status: 429, error: { error: { code: 'credit_balance_exhausted' } } });
    const cause = embedFailureCause(toProviderError(error, 'voyage', signal));
    expect(cause).toMatchObject({ host: 'voyage', status: 429, code: 'credit_balance_exhausted', message: '429 quota' });
    expect(formatEmbedFailureCause(cause)).toBe('host=voyage status=429 code=credit_balance_exhausted message="429 quota"');
  });

  it('describes a non-HTTP error by its message only', () => {
    const cause = embedFailureCause(new Error('[RAG Config] RAG_OPENAI_EMBEDDINGS_VIA=openrouter needs OPENROUTER_API_KEY'), { host: 'openrouter' });
    expect(cause).toEqual({ host: 'openrouter', status: null, code: null, message: '[RAG Config] RAG_OPENAI_EMBEDDINGS_VIA=openrouter needs OPENROUTER_API_KEY' });
    expect(embedFailureCause('boom')).toEqual({ host: null, status: null, code: null, message: null });
    expect(formatEmbedFailureCause(embedFailureCause('boom'))).toBe('no detail');
  });

  it('redacts sk- keys, bearer tokens, key=value pairs and long opaque tokens, and cuts long messages', () => {
    expect(redactSecrets(`bad key ${KEY}`)).toBe('bad key sk-[redacted]');
    expect(redactSecrets('Authorization: Bearer abc.def-ghi')).toBe('Authorization: Bearer [redacted]');
    expect(redactSecrets('api_key=hunter2 and token: "xyz"')).toBe('api_key=[redacted] and token: "[redacted]"');
    expect(redactSecrets('id pa-AbCdEfGhIjKl and 0123456789abcdef0123456789abcdef')).toBe('id pa-[redacted] and [redacted]');
    const long = embedFailureCause(new Error('x '.repeat(400)));
    expect(long.message?.length).toBeLessThanOrEqual(201);
  });
});

describe('provider unavailable cause (rechunk assertProviderFits)', () => {
  it('names the provider and model, keeps a 401 status and never carries a key', async () => {
    const { providerUnavailableCause } = await import('@/lib/rag/embeddings/failure-host');
    const error = Object.assign(new Error(`401 Incorrect API key provided: ${KEY} (Bearer ${KEY})`), { status: 401, code: 'invalid_api_key' });
    const cause = providerUnavailableCause(error, { provider: 'voyage', model: 'voyage-3-large' });
    expect(cause.status).toBe(401);
    expect(cause.code).toBe('invalid_api_key');
    expect(cause.message).toMatch(/^embedding provider voyage model voyage-3-large unavailable: 401/);
    const line = formatEmbedFailureCause(cause);
    expect(line).toContain('status=401');
    expect(line).not.toMatch(/sk-(?!\[redacted\])\S+/);
    expect(line).not.toContain('0123456789abcdef');
    expect((cause.message ?? '').length).toBeLessThanOrEqual(201);
  });
});
