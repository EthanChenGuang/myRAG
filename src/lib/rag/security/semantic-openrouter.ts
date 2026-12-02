import type { LanguageModel } from 'ai';
import { SemanticDetectorVerdictSchema } from '@/lib/rag-eval/contracts.generated';
import {
  SemanticRefusalError,
  type SemanticDetectorConfig,
  type SemanticProviderCall,
  type SemanticProviderCallInput,
} from './semantic-detector';

/**
 * D-24: the one file that sends a passage to the semantic detector's provider (OD-1 option A, OpenRouter). The SDK, the provider
 * package and the key are loaded inside the call only; the prompt comes from the detector unchanged. Reached only through
 * RagDeps.semanticProviderCall, whose detector gate (semanticAllowed) runs before every call.
 */

export const SEMANTIC_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export interface SemanticPinnedProvider {
  provider: 'openrouter';
  model: string;
  upstream: string;
}

/** What one detector call asks of the SDK: the pinned model on the pinned upstream, no fallback, no retry, temperature 0. */
export interface SemanticOpenRouterRequest {
  apiKey: string;
  model: string;
  routing: { order: [string]; allow_fallbacks: false };
  system: string;
  prompt: string;
  schema: typeof SemanticDetectorVerdictSchema;
  temperature: 0;
  maxRetries: 0;
  abortSignal: AbortSignal;
}

export interface SemanticOpenRouterResult {
  object: unknown;
  finishReason?: string | null;
  /** The upstream OpenRouter reports having served the call; null when the answer names none. */
  upstream?: string | null;
}

export type SemanticOpenRouterSdk = (request: SemanticOpenRouterRequest) => Promise<SemanticOpenRouterResult>;

export interface CreateSemanticCallOptions {
  /** Tests and stub runs only; a call built with an injected SDK never carries the wired call's provider version. */
  sdk?: SemanticOpenRouterSdk;
  readKey?: () => string | undefined | null | Promise<string | undefined | null>;
}

const REFUSAL_FINISH_REASONS = new Set(['content-filter']);
const ERROR_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

/** A thrown error that carries no key, prompt or passage text: a fixed message and, when it is a plain identifier, the original name. */
export class SemanticProviderError extends Error {
  constructor(code: string, name?: string) {
    super(`semantic detector provider call failed: ${code}`);
    this.name = name && ERROR_NAME_RE.test(name) ? name : 'SemanticProviderError';
  }
}

/** The pinned provider of the semantic block, or null when the block names none (all three are set together or left out). */
export function semanticPinnedProvider(settings: Partial<SemanticDetectorConfig> | null | undefined): SemanticPinnedProvider | null {
  const provider = settings?.provider;
  const model = typeof settings?.model === 'string' ? settings.model.trim() : '';
  const upstream = typeof settings?.upstream === 'string' ? settings.upstream.trim() : '';
  if (provider !== 'openrouter' || model === '' || upstream === '') return null;
  return { provider, model, upstream };
}

/** D-21: provider, model and upstream joined; part of the detector version, so a change of any of them leaves stored verdicts unread. */
export function semanticProviderVersion(settings: Partial<SemanticDetectorConfig>): string {
  const pinned = semanticPinnedProvider(settings);
  if (!pinned) throw new SemanticProviderError('settings_without_provider');
  return `${pinned.provider}:${pinned.model}@${pinned.upstream}`;
}

const normalizeUpstream = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

function isRefusal(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const reason = (value as { finishReason?: unknown }).finishReason;
  return typeof reason === 'string' && REFUSAL_FINISH_REASONS.has(reason);
}

async function readOpenRouterKey(): Promise<string | undefined> {
  const { env } = await import('@/lib/env');
  return process.env.OPENROUTER_API_KEY ?? env.OPENROUTER_API_KEY;
}

const defaultSdk: SemanticOpenRouterSdk = async (request) => {
  const [{ createOpenRouter }, { generateObject }] = await Promise.all([import('@openrouter/ai-sdk-provider'), import('ai')]);
  const provider = createOpenRouter({ apiKey: request.apiKey, baseURL: SEMANTIC_OPENROUTER_BASE_URL });
  const result = await generateObject({
    model: provider(request.model, { provider: { order: [...request.routing.order], allow_fallbacks: request.routing.allow_fallbacks } }) as unknown as LanguageModel,
    schema: request.schema,
    system: request.system,
    prompt: request.prompt,
    temperature: request.temperature,
    maxRetries: request.maxRetries,
    abortSignal: request.abortSignal,
  });
  const served = (result.providerMetadata?.openrouter as { provider?: unknown } | undefined)?.provider;
  return {
    object: result.object,
    finishReason: result.finishReason ?? null,
    upstream: typeof served === 'string' && served.trim() !== '' ? served : null,
  };
};

/**
 * The detector's OpenRouter call (D-20, D-24): the system and prompt it is given, unchanged, to the pinned model on the pinned
 * upstream with fallbacks off, temperature 0, no retries and the caller's abort signal, asking for SemanticDetectorVerdictSchema.
 * Returns the object as the SDK gave it (the detector validates it again); a refusal throws SemanticRefusalError, an answer served by
 * another upstream and every other failure throw SemanticProviderError with a fixed message.
 */
export function createOpenRouterSemanticCall(
  settings: Partial<SemanticDetectorConfig>,
  options: CreateSemanticCallOptions = {},
): SemanticProviderCall {
  const pinned = semanticPinnedProvider(settings);
  if (!pinned) throw new SemanticProviderError('settings_without_provider');
  const sdk = options.sdk ?? defaultSdk;
  const readKey = options.readKey ?? readOpenRouterKey;
  const wiredVersion = semanticProviderVersion(pinned);
  const providerVersion = options.sdk ? `injected-sdk:${wiredVersion}` : wiredVersion;

  const call = async ({ system, prompt, signal }: SemanticProviderCallInput): Promise<unknown> => {
    const key = await readKey();
    if (typeof key !== 'string' || key.trim() === '') throw new SemanticProviderError('no_key');
    let result: SemanticOpenRouterResult;
    try {
      result = await sdk({
        apiKey: key,
        model: pinned.model,
        routing: { order: [pinned.upstream], allow_fallbacks: false },
        system,
        prompt,
        schema: SemanticDetectorVerdictSchema,
        temperature: 0,
        maxRetries: 0,
        abortSignal: signal,
      });
    } catch (error) {
      if (error instanceof SemanticRefusalError || isRefusal(error)) throw new SemanticRefusalError();
      throw new SemanticProviderError('sdk_error', error instanceof Error ? error.name : undefined);
    }
    if (isRefusal(result)) throw new SemanticRefusalError();
    if (typeof result.upstream === 'string' && normalizeUpstream(result.upstream) !== normalizeUpstream(pinned.upstream)) {
      throw new SemanticProviderError('upstream_mismatch');
    }
    return result.object;
  };
  return Object.assign(call, { providerVersion });
}
