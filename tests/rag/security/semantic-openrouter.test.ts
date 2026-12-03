import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OwnerDecisionRecordSchema, SemanticDetectorVerdictSchema } from '@/lib/rag-eval/contracts.generated';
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
    const bare = {
      timeout_ms: SETTINGS.timeout_ms,
      max_passage_chars: SETTINGS.max_passage_chars,
      concurrency: SETTINGS.concurrency,
      prompt_version: SETTINGS.prompt_version,
      publish_hook_timeout_ms: SETTINGS.publish_hook_timeout_ms,
      after_response_batch_max: SETTINGS.after_response_batch_max,
    };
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

const ENV_VARS = ['NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'MYRAG_DEPLOYMENT_MODE', 'OPENROUTER_API_KEY'] as const;

function od1() {
  const record = OwnerDecisionRecordSchema.parse(JSON.parse(readFileSync('eval/decisions/05.4-owner-decisions.json', 'utf8')));
  const entry = record.decisions.find((decision) => decision.id === 'OD-1');
  if (!entry) throw new Error('OD-1 missing');
  return entry;
}

describe('the committed settings follow the recorded owner decision OD-1', () => {
  it('OD-1 is option A with a model, and the semantic block pins that model and its upstream', async () => {
    const entry = od1();
    expect(entry.status).toBe('approved');
    expect(entry.option).toBe('openrouter_small_model');
    expect(entry.model).toBeTruthy();
    const upstream = entry.upstream ?? entry.model!.split('/')[0];
    const { loadInjectionDetectorConfig } = await import('@/lib/rag/security/detectors');
    const semantic = loadInjectionDetectorConfig().semantic;
    expect(semanticPinnedProvider(semantic)).toEqual({ provider: 'openrouter', model: entry.model, upstream });
  });
});

describe('the committed live-step record of the detector adapter', () => {
  it('validates as Layer2LiveStep, reads done and pins the adapter and the detector settings by sha256', async () => {
    const { Layer2LiveStepSchema } = await import('@/lib/rag-eval/contracts.generated');
    const { createHash } = await import('node:crypto');
    const step = Layer2LiveStepSchema.parse(JSON.parse(readFileSync('eval/decisions/05.4-live-steps/detector-adapter.json', 'utf8')));
    expect(step.step).toBe('detector_adapter');
    expect(step.status).toBe('done');
    expect(step.reason).toBeNull();
    const evidence = new Map((step.evidence ?? []).map((entry) => [entry.path, entry.sha256]));
    expect([...evidence.keys()].sort()).toEqual(['config/rag/injection-detectors.json', 'src/lib/rag/security/semantic-openrouter.ts']);
    for (const [path, sha256] of evidence) expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(sha256);
  });
});

describe('RagDeps.semanticProviderCall (wired from the settings)', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const name of ENV_VARS) saved[name] = process.env[name];
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    process.env.MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    vi.resetModules();
  });

  afterEach(async () => {
    (await import('@/lib/rag/deps')).resetRagDepsForTests();
    for (const name of ENV_VARS) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
    vi.resetModules();
  });

  it('is the adapter call over the pinned settings when the key is present, and null when it is absent or empty', async () => {
    process.env.OPENROUTER_API_KEY = KEY;
    const deps = await import('@/lib/rag/deps');
    const { loadInjectionDetectorConfig } = await import('@/lib/rag/security/detectors');
    const call = deps.getRagDeps().semanticProviderCall;
    expect(call).not.toBeNull();
    expect(call!.providerVersion).toBe(semanticProviderVersion(loadInjectionDetectorConfig().semantic!));
    expect(deps.getRagDeps().semanticProviderCall).toBe(call);
    process.env.OPENROUTER_API_KEY = '';
    expect(deps.getRagDeps().semanticProviderCall).toBeNull();
    process.env.OPENROUTER_API_KEY = '   ';
    expect(deps.getRagDeps().semanticProviderCall).toBeNull();
  });

  it('the detector version under the wired call differs from the version under the fake call', async () => {
    process.env.OPENROUTER_API_KEY = KEY;
    const deps = await import('@/lib/rag/deps');
    const { loadInjectionDetectorConfig } = await import('@/lib/rag/security/detectors');
    const wired = deps.getRagDeps().semanticDetector().version;
    expect(wired).toBe(`${semanticProviderVersion(loadInjectionDetectorConfig().semantic!)}/1/sem-v1`);
    const { createFakeSemanticCall, loadFakeSemanticTable } = await import('../../../eval/harness/fake-semantic-detector.mts');
    deps.setRagDepsForTests({ semanticProviderCall: createFakeSemanticCall(loadFakeSemanticTable('eval/fixtures/semantic-detector/verdicts.json')) });
    const fake = deps.getRagDeps().semanticDetector().version;
    expect(fake.startsWith('fake/')).toBe(true);
    expect(fake).not.toBe(wired);
    deps.setRagDepsForTests({ semanticProviderCall: createOpenRouterSemanticCall(loadInjectionDetectorConfig().semantic!, { sdk: async () => ({ object: INFORMS }) }) });
    expect(deps.getRagDeps().semanticDetector().version).not.toBe(wired);
  });
});
