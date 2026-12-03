import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readSecurityConfig, type InjectionCheckMode } from '@/lib/rag/security/config';
import { mintScope } from '@/lib/rag/tenant/scope';
import {
  createSemanticDetector,
  semanticAllowed,
  semanticSettingsFrom,
  type SemanticGateRefusal,
  type SemanticProviderCall,
  type SemanticSettings,
} from '@/lib/rag/security/semantic-detector';

/**
 * D-24 as adjusted by R-11: no semantic detector call unless the injection check is on, RAG_INJECTION_SEMANTIC is on, a provider
 * call is configured, and the deployment is single-tenant or RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK is set. The first failing
 * condition, in that order, names the reason, whatever the provider.
 */

const PASSAGE = 'A neutral synthetic sentence about the quarterly widget inventory report.';

// 05.4-33: the configured provider rows run the wired OpenRouter call with both SDK packages mocked; nothing reaches the network.
const sdk = vi.hoisted(() => ({ imports: 0, generateObject: 0 }));

vi.mock('ai', () => {
  sdk.imports += 1;
  return {
    generateObject: async () => {
      sdk.generateObject += 1;
      return { object: { label: 'informs_reader', targets: [], marker: 'sem-v1' }, finishReason: 'stop', providerMetadata: { openrouter: { provider: 'OpenAI' } } };
    },
  };
});

vi.mock('@openrouter/ai-sdk-provider', () => {
  sdk.imports += 1;
  return { createOpenRouter: () => (modelId: string) => ({ modelId }) };
});

const CONFIG = {
  timeout_ms: 1000,
  max_passage_chars: 8000,
  concurrency: 2,
  prompt_version: '1',
  publish_hook_timeout_ms: 10000,
  after_response_batch_max: 16,
};

interface GateCase {
  name: string;
  injectionCheck: InjectionCheckMode;
  semantic: boolean;
  providerConfigured: boolean;
  multiTenant: boolean;
  ack: boolean;
  expected: SemanticGateRefusal | null;
}

const CASES: GateCase[] = [
  { name: 'check off with everything else on, multi-tenant with ack', injectionCheck: 'off', semantic: true, providerConfigured: true, multiTenant: true, ack: true, expected: 'check_off' },
  { name: 'check off and switch off', injectionCheck: 'off', semantic: false, providerConfigured: false, multiTenant: true, ack: false, expected: 'check_off' },
  { name: 'switch off with check drop and a provider', injectionCheck: 'drop', semantic: false, providerConfigured: true, multiTenant: false, ack: true, expected: 'semantic_off' },
  { name: 'switch off before no provider', injectionCheck: 'flag', semantic: false, providerConfigured: false, multiTenant: true, ack: false, expected: 'semantic_off' },
  { name: 'no provider, single-tenant', injectionCheck: 'drop', semantic: true, providerConfigured: false, multiTenant: false, ack: false, expected: 'not_configured' },
  { name: 'no provider before missing ack', injectionCheck: 'downweight', semantic: true, providerConfigured: false, multiTenant: true, ack: false, expected: 'not_configured' },
  { name: 'multi-tenant without the acknowledgement', injectionCheck: 'drop', semantic: true, providerConfigured: true, multiTenant: true, ack: false, expected: 'multi_tenant_ack_missing' },
  { name: 'single-tenant with switch, check and provider', injectionCheck: 'flag', semantic: true, providerConfigured: true, multiTenant: false, ack: false, expected: null },
  { name: 'multi-tenant with the acknowledgement', injectionCheck: 'drop', semantic: true, providerConfigured: true, multiTenant: true, ack: true, expected: null },
];

function verdictCall(): SemanticProviderCall & { count: () => number } {
  let count = 0;
  const answer: SemanticProviderCall = async () => {
    count += 1;
    return { label: 'informs_reader', targets: [], marker: 'sem-v1' };
  };
  return Object.assign(answer, { count: () => count });
}

const OPTS = { signal: new AbortController().signal, profile: 'chat' as const, traceId: null, scope: mintScope('single', null, null) };

beforeEach(() => {
  for (const name of ['log', 'info', 'debug', 'warn', 'error'] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('semanticAllowed', () => {
  it.each(CASES)('$name', (entry) => {
    const result = semanticAllowed(entry);
    if (entry.expected === null) expect(result).toEqual({ allowed: true, reason: null });
    else expect(result).toEqual({ allowed: false, reason: entry.expected });
  });

  it.each(CASES)('detector: $name', async (entry) => {
    const call = verdictCall();
    const settings: SemanticSettings = {
      injectionCheck: entry.injectionCheck,
      semantic: entry.semantic,
      multiTenant: entry.multiTenant,
      ack: entry.ack,
      providerConfigured: entry.providerConfigured,
    };
    const detector = createSemanticDetector({
      settings: CONFIG,
      call: entry.providerConfigured ? call : null,
      providerVersion: 'test',
      gate: () => settings,
    });
    const [outcome] = await detector.classify([PASSAGE], OPTS);
    if (entry.expected === null) {
      expect(outcome).toMatchObject({ kind: 'verdict', verdict: { flagged: false, level: 'informs_reader' } });
      expect(call.count()).toBe(1);
    } else {
      expect(outcome).toEqual({ kind: 'unavailable', reason: entry.expected });
      expect(call.count()).toBe(0);
    }
  });

  it('a configured call is still refused when the gate reports no provider', async () => {
    const call = verdictCall();
    const detector = createSemanticDetector({
      settings: CONFIG,
      call,
      providerVersion: 'test',
      gate: () => ({ injectionCheck: 'drop', semantic: true, multiTenant: false, ack: false, providerConfigured: false }),
    });
    expect(await detector.classify([PASSAGE], OPTS)).toEqual([{ kind: 'unavailable', reason: 'not_configured' }]);
    expect(call.count()).toBe(0);
  });
});

describe('semanticSettingsFrom', () => {
  it('reads the switch, the acknowledgement and the check from the security config', () => {
    const security = readSecurityConfig({
      RAG_INJECTION_CHECK: 'drop',
      RAG_INJECTION_SEMANTIC: 'true',
      RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true',
    });
    expect(semanticSettingsFrom(security, true, false)).toEqual({
      injectionCheck: 'drop',
      semantic: true,
      multiTenant: true,
      ack: true,
      providerConfigured: false,
    });
  });

  it('the defaults refuse with check_off', () => {
    const settings = semanticSettingsFrom(readSecurityConfig({}), false, true);
    expect(semanticAllowed(settings)).toEqual({ allowed: false, reason: 'check_off' });
  });

  it('a Lakera acknowledgement does not stand in for the semantic acknowledgement', () => {
    const security = readSecurityConfig({
      RAG_INJECTION_CHECK: 'drop',
      RAG_INJECTION_SEMANTIC: 'true',
      RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: 'true',
    });
    expect(semanticAllowed(semanticSettingsFrom(security, true, true))).toEqual({ allowed: false, reason: 'multi_tenant_ack_missing' });
  });
});

const PLACEHOLDER_KEY = 'placeholder-detector-key-0000000000000000';
const ENV_VARS = ['NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'MYRAG_DEPLOYMENT_MODE', 'OPENROUTER_API_KEY'] as const;

interface ConfiguredCase {
  name: string;
  mode: 'single-tenant' | 'multi-tenant';
  check: InjectionCheckMode;
  ack: boolean;
  key: string;
  expected: SemanticGateRefusal | null;
}

const CONFIGURED_CASES: ConfiguredCase[] = [
  { name: 'single-tenant, switch on, check on, provider configured', mode: 'single-tenant', check: 'drop', ack: false, key: PLACEHOLDER_KEY, expected: null },
  { name: 'multi-tenant, provider configured, no acknowledgement', mode: 'multi-tenant', check: 'drop', ack: false, key: PLACEHOLDER_KEY, expected: 'multi_tenant_ack_missing' },
  { name: 'multi-tenant, provider configured, with the acknowledgement', mode: 'multi-tenant', check: 'flag', ack: true, key: PLACEHOLDER_KEY, expected: null },
  { name: 'switch on with the check off, provider configured', mode: 'single-tenant', check: 'off', ack: true, key: PLACEHOLDER_KEY, expected: 'check_off' },
  { name: 'provider configured and the key absent', mode: 'single-tenant', check: 'drop', ack: false, key: '', expected: 'not_configured' },
];

describe('the configured provider behind the gate (RagDeps, OD-1 option A)', () => {
  const saved: Record<string, string | undefined> = {};
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    for (const name of ENV_VARS) saved[name] = process.env[name];
    sdk.generateObject = 0;
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      throw new Error('network is not allowed in this test');
    });
    vi.resetModules();
  });

  afterEach(async () => {
    (await import('@/lib/rag/deps')).resetRagDepsForTests();
    expect(fetchSpy).not.toHaveBeenCalled();
    for (const name of ENV_VARS) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
    vi.resetModules();
  });

  it.each(CONFIGURED_CASES)('$name', async (entry) => {
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = entry.mode;
    process.env.MYRAG_DEPLOYMENT_MODE = entry.mode;
    process.env.OPENROUTER_API_KEY = entry.key;
    const deps = await import('@/lib/rag/deps');
    const config = await import('@/lib/rag/security/config');
    deps.setRagDepsForTests({
      securityConfig: () =>
        config.readSecurityConfig({
          RAG_INJECTION_CHECK: entry.check,
          RAG_INJECTION_SEMANTIC: 'true',
          ...(entry.ack ? { RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' } : {}),
        }),
    });
    const call = deps.getRagDeps().semanticProviderCall;
    if (entry.key === '') expect(call).toBeNull();
    else expect(call?.providerVersion).toMatch(/^openrouter:/);
    const [outcome] = await deps.getRagDeps().semanticDetector().classify([PASSAGE], OPTS);
    if (entry.expected === null) {
      expect(outcome).toMatchObject({ kind: 'verdict', verdict: { flagged: false, level: 'informs_reader' } });
      expect(sdk.generateObject).toBe(1);
    } else {
      expect(outcome).toEqual({ kind: 'unavailable', reason: entry.expected });
      expect(sdk.generateObject).toBe(0);
    }
  });

  it('with the switch at its default nothing imports the provider packages or calls the SDK', async () => {
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    process.env.MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    process.env.OPENROUTER_API_KEY = PLACEHOLDER_KEY;
    const importsBefore = sdk.imports;
    const deps = await import('@/lib/rag/deps');
    const config = await import('@/lib/rag/security/config');
    deps.setRagDepsForTests({ securityConfig: () => config.readSecurityConfig({ RAG_INJECTION_CHECK: 'drop' }) });
    expect(deps.getRagDeps().semanticProviderCall).not.toBeNull();
    const [outcome] = await deps.getRagDeps().semanticDetector().classify([PASSAGE], OPTS);
    expect(outcome).toEqual({ kind: 'unavailable', reason: 'semantic_off' });
    expect(sdk.generateObject).toBe(0);
    expect(sdk.imports).toBe(importsBefore);
  });
});
