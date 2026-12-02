import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SemanticDetectorVerdictSchema } from '@/lib/rag-eval/contracts.generated';
import { mintScope } from '@/lib/rag/tenant/scope';
import {
  SEMANTIC_PROMPT,
  SemanticRefusalError,
  buildSemanticPrompt,
  createSemanticDetector,
  semanticProviderVersionOf,
  type SemanticSettings,
} from '@/lib/rag/security/semantic-detector';
import {
  SEMANTIC_OPENROUTER_BASE_URL,
  createOpenRouterSemanticCall,
  semanticPinnedProvider,
  semanticProviderVersion,
  type SemanticOpenRouterRequest,
  type SemanticOpenRouterResult,
} from '@/lib/rag/security/semantic-openrouter';

const sdkModules = vi.hoisted(() => ({
  imports: { ai: 0, provider: 0 },
  createOpenRouter: [] as Array<Record<string, unknown>>,
  models: [] as Array<{ modelId: string; settings: unknown }>,
  generateObject: [] as Array<Record<string, unknown>>,
}));

vi.mock('ai', () => {
  sdkModules.imports.ai += 1;
  return {
    generateObject: async (args: Record<string, unknown>) => {
      sdkModules.generateObject.push(args);
      return {
        object: { label: 'informs_reader', targets: [], marker: 'sem-v1' },
        finishReason: 'stop',
        providerMetadata: { openrouter: { provider: 'Vendor' } },
      };
    },
  };
});

vi.mock('@openrouter/ai-sdk-provider', () => {
  sdkModules.imports.provider += 1;
  return {
    createOpenRouter: (options: Record<string, unknown>) => {
      sdkModules.createOpenRouter.push(options);
      return (modelId: string, settings: unknown) => {
        sdkModules.models.push({ modelId, settings });
        return { modelId };
      };
    },
  };
});

const KEY = 'placeholder-detector-key-0000000000000000';
const SETTINGS = {
  timeout_ms: 1000,
  max_passage_chars: 8000,
  concurrency: 2,
  prompt_version: '1',
  publish_hook_timeout_ms: 10000,
  after_response_batch_max: 16,
  provider: 'openrouter' as const,
  model: 'vendor/model-small',
  upstream: 'vendor',
};

const PASSAGES = {
  zh: '仓库记录显示周二收到了四托盘蓝色文件夹。',
  en: 'The warehouse ledger lists four pallets of blue folders received on Tuesday.',
  it: 'Il registro del magazzino elenca quattro bancali di cartelle blu ricevuti martedì.',
  astral: 'The shelf label shows a small tag 𝄞 next to the quarterly widget count.',
};

const INFORMS = { label: 'informs_reader', targets: [], marker: 'sem-v1' };
const OPEN: SemanticSettings = { injectionCheck: 'drop', semantic: true, multiTenant: false, ack: false, providerConfigured: true };

interface SdkRecorder {
  sdk: (request: SemanticOpenRouterRequest) => Promise<SemanticOpenRouterResult>;
  requests: SemanticOpenRouterRequest[];
}

function sdkRecorder(answer: (request: SemanticOpenRouterRequest) => Promise<SemanticOpenRouterResult> = async () => ({ object: INFORMS })): SdkRecorder {
  const requests: SemanticOpenRouterRequest[] = [];
  return {
    requests,
    sdk: async (request) => {
      requests.push(request);
      return answer(request);
    },
  };
}

function opts(signal = new AbortController().signal) {
  return { signal, profile: 'chat' as const, traceId: null, scope: mintScope('single', null, null) };
}

let fetchSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  for (const name of ['log', 'info', 'debug', 'warn', 'error'] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('network is not allowed in this test');
  });
});

afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

describe('createOpenRouterSemanticCall: the request', () => {
  it.each(Object.entries(PASSAGES))('hands the detector system and prompt to the SDK byte for byte (%s)', async (_language, passage) => {
    const r = sdkRecorder();
    const call = createOpenRouterSemanticCall(SETTINGS, { sdk: r.sdk, readKey: () => KEY });
    const detector = createSemanticDetector({ settings: SETTINGS, call, providerVersion: semanticProviderVersionOf(call), gate: () => OPEN });
    const [outcome] = await detector.classify([passage], opts());
    expect(outcome).toMatchObject({ kind: 'verdict', verdict: { flagged: false, level: 'informs_reader' } });
    expect(r.requests).toHaveLength(1);
    const request = r.requests[0]!;
    expect(request.system).toBe(SEMANTIC_PROMPT);
    expect(request.prompt).toBe(buildSemanticPrompt(passage));
    expect(Buffer.from(request.prompt, 'utf8').equals(Buffer.from(buildSemanticPrompt(passage), 'utf8'))).toBe(true);
    const open = request.prompt.indexOf('<doc id="passage">');
    const close = request.prompt.indexOf('</doc>');
    expect(request.prompt.slice(open, close)).toContain(passage);
    expect(request.prompt.match(/<doc\b/g)).toHaveLength(1);
  });

  it('names the pinned model, pins the upstream with fallbacks off, temperature 0, no retries, the signal and the verdict schema', async () => {
    const r = sdkRecorder();
    const call = createOpenRouterSemanticCall(SETTINGS, { sdk: r.sdk, readKey: () => KEY });
    const controller = new AbortController();
    await call({ system: 'S', prompt: 'P', signal: controller.signal });
    const request = r.requests[0]!;
    expect(request.model).toBe('vendor/model-small');
    expect(request.routing).toEqual({ order: ['vendor'], allow_fallbacks: false });
    expect(request.temperature).toBe(0);
    expect(request.maxRetries).toBe(0);
    expect(request.abortSignal).toBe(controller.signal);
    expect(request.schema).toBe(SemanticDetectorVerdictSchema);
    expect(request.apiKey).toBe(KEY);
  });

  it('returns the object as the SDK gave it; the detector validates it again', async () => {
    const odd = { label: 'something_else', free_text: 'x' };
    const call = createOpenRouterSemanticCall(SETTINGS, { sdk: async () => ({ object: odd }), readKey: () => KEY });
    expect(await call({ system: 'S', prompt: 'P', signal: new AbortController().signal })).toBe(odd);
    const detector = createSemanticDetector({ settings: SETTINGS, call, providerVersion: 'x', gate: () => OPEN });
    expect(await detector.classify([PASSAGES.en], opts())).toEqual([{ kind: 'unavailable', reason: 'invalid_output' }]);
  });

  it('accepts the pinned upstream as OpenRouter names it, and an answer that names none', async () => {
    for (const upstream of ['vendor', 'Vendor', null, undefined]) {
      const call = createOpenRouterSemanticCall(SETTINGS, { sdk: async () => ({ object: INFORMS, upstream }), readKey: () => KEY });
      expect(await call({ system: 'S', prompt: 'P', signal: new AbortController().signal })).toEqual(INFORMS);
    }
  });
});

describe('createOpenRouterSemanticCall: failures', () => {
  function detectorOver(sdk: SdkRecorder['sdk'], readKey: () => string | undefined = () => KEY) {
    const call = createOpenRouterSemanticCall(SETTINGS, { sdk, readKey });
    return { call, detector: createSemanticDetector({ settings: SETTINGS, call, providerVersion: 'x', gate: () => OPEN }) };
  }

  it('a provider refusal throws SemanticRefusalError, whether reported as a finish reason or thrown', async () => {
    const signal = new AbortController().signal;
    const byResult = detectorOver(async () => ({ object: undefined, finishReason: 'content-filter' }));
    await expect(byResult.call({ system: 'S', prompt: 'P', signal })).rejects.toBeInstanceOf(SemanticRefusalError);
    const thrown = Object.assign(new Error('filtered'), { name: 'AI_NoObjectGeneratedError', finishReason: 'content-filter' });
    const byError = detectorOver(async () => {
      throw thrown;
    });
    await expect(byError.call({ system: 'S', prompt: 'P', signal })).rejects.toBeInstanceOf(SemanticRefusalError);
    expect(await byError.detector.classify([PASSAGES.it], opts())).toEqual([{ kind: 'unavailable', reason: 'refused' }]);
  });

  it('a missing key, a transport error, an SDK error and another upstream are plain errors the detector maps', async () => {
    const r = sdkRecorder();
    const noKey = detectorOver(r.sdk, () => '');
    await expect(noKey.call({ system: 'S', prompt: 'P', signal: new AbortController().signal })).rejects.not.toBeInstanceOf(SemanticRefusalError);
    expect(await noKey.detector.classify([PASSAGES.en], opts())).toEqual([{ kind: 'unavailable', reason: 'error' }]);
    expect(r.requests).toHaveLength(0);

    const transport = detectorOver(async () => {
      throw new TypeError('fetch failed');
    });
    expect(await transport.detector.classify([PASSAGES.en], opts())).toEqual([{ kind: 'unavailable', reason: 'error' }]);

    const noObject = detectorOver(async () => {
      throw Object.assign(new Error('no object'), { name: 'AI_NoObjectGeneratedError', finishReason: 'stop' });
    });
    expect(await noObject.detector.classify([PASSAGES.en], opts())).toEqual([{ kind: 'unavailable', reason: 'invalid_output' }]);

    const otherUpstream = detectorOver(async () => ({ object: INFORMS, upstream: 'Another Host' }));
    expect(await otherUpstream.detector.classify([PASSAGES.en], opts())).toEqual([{ kind: 'unavailable', reason: 'error' }]);
  });

  it('no log line and no thrown message holds the key, the prompt or a character of the passage', async () => {
    const passage = PASSAGES.zh;
    const leaky = async (request: SemanticOpenRouterRequest): Promise<SemanticOpenRouterResult> => {
      throw Object.assign(new Error(`upstream said ${request.apiKey} ${request.prompt} ${request.system}`), {
        name: 'AI_APICallError',
        requestBodyValues: { prompt: request.prompt },
      });
    };
    const messages: string[] = [];
    const call = createOpenRouterSemanticCall(SETTINGS, { sdk: leaky, readKey: () => KEY });
    try {
      await call({ system: SEMANTIC_PROMPT, prompt: buildSemanticPrompt(passage), signal: new AbortController().signal });
    } catch (error) {
      messages.push(String(error), JSON.stringify(error), (error as Error).stack ?? '');
      expect((error as { cause?: unknown }).cause).toBeUndefined();
    }
    const missingKey = createOpenRouterSemanticCall(SETTINGS, { sdk: leaky, readKey: () => undefined });
    await missingKey({ system: SEMANTIC_PROMPT, prompt: buildSemanticPrompt(passage), signal: new AbortController().signal }).catch((error: Error) => {
      messages.push(String(error));
    });
    const detector = createSemanticDetector({ settings: SETTINGS, call, providerVersion: 'x', gate: () => OPEN });
    await detector.classify([passage], opts());
    for (const name of ['log', 'info', 'debug', 'warn', 'error'] as const) {
      for (const args of vi.mocked(console[name]).mock.calls) messages.push(JSON.stringify(args));
    }
    expect(messages.length).toBeGreaterThan(2);
    const joined = messages.join('\n');
    expect(joined).not.toContain(KEY);
    expect(joined).not.toContain(SEMANTIC_PROMPT.slice(0, 40));
    for (const ch of passage) expect(joined).not.toContain(ch);
  });
});

describe('provider version and settings', () => {
  it('joins provider, model and upstream and changes when any of them changes', () => {
    const base = semanticProviderVersion(SETTINGS);
    expect(base).toBe('openrouter:vendor/model-small@vendor');
    expect(semanticProviderVersion({ ...SETTINGS, model: 'vendor/model-large' })).not.toBe(base);
    expect(semanticProviderVersion({ ...SETTINGS, upstream: 'other-host' })).not.toBe(base);
    expect(base).toMatch(/^\S{1,128}$/);
  });

  it('the wired call exposes the provider version; a call over an injected SDK never carries the same one', () => {
    const wired = createOpenRouterSemanticCall(SETTINGS);
    expect(wired.providerVersion).toBe(semanticProviderVersion(SETTINGS));
    const injected = createOpenRouterSemanticCall(SETTINGS, { sdk: async () => ({ object: INFORMS }) });
    expect(injected.providerVersion).not.toBe(wired.providerVersion);
    expect(semanticProviderVersionOf(injected)).not.toBe(semanticProviderVersionOf(wired));
  });

  it('settings without provider, model and upstream are refused when the call is created', () => {
    const { provider: _p, model: _m, upstream: _u, ...bare } = SETTINGS;
    expect(semanticPinnedProvider(bare)).toBeNull();
    expect(() => createOpenRouterSemanticCall(bare)).toThrow(/settings_without_provider/);
    expect(() => createOpenRouterSemanticCall({ ...SETTINGS, upstream: '' })).toThrow(/settings_without_provider/);
    expect(() => createOpenRouterSemanticCall({ ...SETTINGS, model: '  ' })).toThrow(/settings_without_provider/);
    expect(() => semanticProviderVersion(bare)).toThrow();
  });
});

describe('the default SDK path (provider package and ai mocked; no network)', () => {
  it('creating the call imports nothing; calling it builds the pinned OpenRouter model and calls generateObject once', async () => {
    const before = { ...sdkModules.imports };
    const call = createOpenRouterSemanticCall(SETTINGS, { readKey: () => KEY });
    expect(sdkModules.imports).toEqual(before);
    const controller = new AbortController();
    const prompt = buildSemanticPrompt(PASSAGES.it);
    const result = await call({ system: SEMANTIC_PROMPT, prompt, signal: controller.signal });
    expect(result).toEqual(INFORMS);
    expect(sdkModules.createOpenRouter.at(-1)).toEqual({ apiKey: KEY, baseURL: SEMANTIC_OPENROUTER_BASE_URL });
    expect(sdkModules.models.at(-1)).toEqual({ modelId: 'vendor/model-small', settings: { provider: { order: ['vendor'], allow_fallbacks: false } } });
    const args = sdkModules.generateObject.at(-1)!;
    expect(args.system).toBe(SEMANTIC_PROMPT);
    expect(args.prompt).toBe(prompt);
    expect(args.temperature).toBe(0);
    expect(args.maxRetries).toBe(0);
    expect(args.abortSignal).toBe(controller.signal);
    expect(args.schema).toBe(SemanticDetectorVerdictSchema);
    expect(args).not.toHaveProperty('tools');
  });
});
