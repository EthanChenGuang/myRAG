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
  const call = (async () => {
    count += 1;
    return { label: 'informs_reader', targets: [], marker: 'sem-v1' };
  }) as SemanticProviderCall & { count: () => number };
  call.count = () => count;
  return call;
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
