import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadIngestConfig, resetIngestConfigForTests } from '@/lib/rag/ingest/config';
import { readSecurityConfig, resetSecurityConfigLogForTests } from '@/lib/rag/security/config';
import { securityHashComponent } from '@/lib/rag/v2/config-hash';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { RetrievalBackend } from '@/lib/rag/backend/types';
import { resetActiveChunkingProfilesForTests, setActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import type { Detector } from '@/lib/rag/security/detectors';
import type { RunRetrievalInput } from '@/lib/rag/types';
import { requestRetrievalConfigHash } from '@/lib/rag/v2/result';

// Phase 5.4 D-15, D-27 (plan 05.4-05): the three new variables at their defaults leave the security block of the retrieval config
// hash byte-identical. The literals were recorded at the planning base (ed19df0f9) with the same fixed versions; they never hold the
// content-derived rule-set or detector version, which later plans change (R-8).
const VERSIONS = { rulesVersion: 'rules-v1', detectorsVersion: 'detectors-v1' } as const;

const SEC_RECOMMENDED_BLOCK =
  '{"contextTagging":true,"injectionCheck":"drop","promptGuard":false,"lakera":false,"lakeraMultiTenantAck":false,"lakeraEffective":false,"toolResultGuard":"off","rulesVersion":"rules-v1","detectorsVersion":"detectors-v1"}';

const RECORDED: Record<string, string> = {
  'sec-all-off|single': 'null',
  'sec-all-off|multi': 'null',
  'sec-recommended|single': SEC_RECOMMENDED_BLOCK,
  'sec-recommended|multi': SEC_RECOMMENDED_BLOCK,
};

const NEW_DEFAULTS = {
  RAG_INJECTION_RULE_SET: 'base',
  RAG_INJECTION_SEMANTIC: 'false',
  RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'false',
} as const;

function runEnv(name: string): Record<string, string> {
  return (JSON.parse(fs.readFileSync(`eval/config/runs/${name}.json`, 'utf8')) as { env: Record<string, string> }).env;
}

function block(env: Record<string, string | undefined>, multiTenant: boolean): string {
  return JSON.stringify(securityHashComponent(readSecurityConfig(env), { multiTenant, ...VERSIONS }));
}

function without(value: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));
}

function parsed(env: Record<string, string | undefined>, multiTenant: boolean): Record<string, unknown> | null {
  return securityHashComponent(readSecurityConfig(env), { multiTenant, ...VERSIONS }) as Record<string, unknown> | null;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  resetSecurityConfigLogForTests();
  resetIngestConfigForTests();
});

describe('security hash block with the Phase 5.4 switches (05.4-05)', () => {
  it.each(['sec-all-off', 'sec-recommended'])('%s: the block equals the recorded literal, unset and at the new defaults', (name) => {
    for (const [mode, multiTenant] of [['single', false], ['multi', true]] as const) {
      const env = runEnv(name);
      expect(block(env, multiTenant), `${name} ${mode} unset`).toBe(RECORDED[`${name}|${mode}`]);
      expect(block({ ...env, ...NEW_DEFAULTS }, multiTenant), `${name} ${mode} defaults`).toBe(RECORDED[`${name}|${mode}`]);
      expect(readSecurityConfig({ ...env, ...NEW_DEFAULTS }).anyNonDefault).toBe(readSecurityConfig(env).anyNonDefault);
    }
  });

  it('a one-byte change of an existing input moves the block', () => {
    const env = runEnv('sec-recommended');
    expect(block({ ...env, RAG_INJECTION_CHECK: 'flag' }, false)).not.toBe(RECORDED['sec-recommended|single']);
    expect(JSON.stringify(securityHashComponent(readSecurityConfig(env), { multiTenant: false, ...VERSIONS, rulesVersion: 'rules-v2' }))).not.toBe(
      RECORDED['sec-recommended|single'],
    );
  });

  it('layer2 adds ruleSet and nothing else; base leaves the key absent', () => {
    const env = runEnv('sec-recommended');
    for (const multiTenant of [false, true]) {
      const layer2 = parsed({ ...env, RAG_INJECTION_RULE_SET: 'layer2' }, multiTenant)!;
      expect(layer2.ruleSet).toBe('layer2');
      expect(layer2.matcherDataVersion).toMatch(/^[0-9a-f]{12}$/);
      expect(JSON.stringify(without(layer2, ['ruleSet', 'matcherDataVersion']))).toBe(SEC_RECOMMENDED_BLOCK);
      expect(parsed({ ...env, RAG_INJECTION_RULE_SET: 'base' }, multiTenant)).not.toHaveProperty('ruleSet');
      expect(parsed({ ...env, RAG_INJECTION_RULE_SET: 'base' }, multiTenant)).not.toHaveProperty('matcherDataVersion');
    }
    const alone = parsed({ RAG_INJECTION_RULE_SET: 'layer2' }, false)!;
    expect(alone).not.toBeNull();
    expect(alone.ruleSet).toBe('layer2');
  });

  it('semantic with the injection check on adds semantic; in multi-tenant mode also semanticEffective equal to the acknowledgement', () => {
    const env = { ...runEnv('sec-recommended'), RAG_INJECTION_SEMANTIC: 'true' };
    const single = parsed(env, false)!;
    expect(single.semantic).toBe(true);
    expect(single).not.toHaveProperty('semanticEffective');
    expect(single).not.toHaveProperty('ruleSet');
    expect(parsed(env, true)!).toMatchObject({ semantic: true, semanticEffective: false });
    expect(parsed({ ...env, RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' }, true)!).toMatchObject({ semantic: true, semanticEffective: true });
    expect(JSON.stringify(without(parsed(env, true)!, ['semantic', 'semanticEffective']))).toBe(SEC_RECOMMENDED_BLOCK);
  });

  it('semantic with the injection check off is not effective: the semantic keys are absent', () => {
    for (const multiTenant of [false, true]) {
      const off = parsed({ RAG_INJECTION_SEMANTIC: 'true', RAG_INJECTION_CHECK: 'off', RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' }, multiTenant)!;
      expect(off).not.toBeNull();
      expect(off).not.toHaveProperty('semantic');
      expect(off).not.toHaveProperty('semanticEffective');
    }
  });

  it('the acknowledgement alone gives a block without ruleSet, semantic or semanticEffective, in both modes', () => {
    for (const multiTenant of [false, true]) {
      const config = readSecurityConfig({ RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' });
      expect(config.anyNonDefault).toBe(true);
      expect(config.semantic).toBe(false);
      const result = securityHashComponent(config, { multiTenant, ...VERSIONS }) as Record<string, unknown> | null;
      expect(result).not.toBeNull();
      for (const key of ['ruleSet', 'semantic', 'semanticEffective']) expect(result, key).not.toHaveProperty(key);
    }
  });
});

describe('loadIngestConfig reads RAG_INJECTION_RULE_SET (05.4-05)', () => {
  it('unset, empty and base read base without a warning; layer2 reads layer2', () => {
    for (const raw of [undefined, '', 'base']) {
      const config = loadIngestConfig({ RAG_INJECTION_RULE_SET: raw });
      expect(config.injectionRuleSet).toBe('base');
      expect(config.warnings).toEqual([]);
    }
    expect(loadIngestConfig({ RAG_INJECTION_RULE_SET: 'layer2' }).injectionRuleSet).toBe('layer2');
  });

  it('an unknown value reads base with one warning naming the variable', () => {
    const config = loadIngestConfig({ RAG_INJECTION_RULE_SET: 'layer9' });
    expect(config.injectionRuleSet).toBe('base');
    expect(config.warnings).toHaveLength(1);
    expect(config.warnings[0]).toContain('RAG_INJECTION_RULE_SET');
    loadIngestConfig({ RAG_INJECTION_RULE_SET: 'layer9', RAG_INJECTION_SCAN: 'quarantine' });
    const logged = (console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls.filter((call) => String(call[0]).includes('RAG_INJECTION_RULE_SET'));
    expect(logged).toHaveLength(1);
  });
});

describe('RAG_INJECTION_RULE_SET reads the same at ingest and retrieval (05.4 wave-3 merge fix)', () => {
  it('a mis-cased value falls back to base with a warning in both readers', () => {
    for (const raw of ['LAYER2', 'Layer2', ' layer2X']) {
      const ingest = loadIngestConfig({ RAG_INJECTION_RULE_SET: raw });
      const security = readSecurityConfig({ RAG_INJECTION_RULE_SET: raw });
      expect(ingest.injectionRuleSet).toBe('base');
      expect(security.injectionRuleSet).toBe('base');
      expect(ingest.warnings.some((w) => w.includes('RAG_INJECTION_RULE_SET'))).toBe(true);
      expect(security.warnings.map((w) => w.code)).toContain('invalid_injection_rule_set');
    }
  });

  it('exact layer2 with surrounding spaces reads layer2 in both readers', () => {
    expect(loadIngestConfig({ RAG_INJECTION_RULE_SET: ' layer2 ' }).injectionRuleSet).toBe('layer2');
    expect(readSecurityConfig({ RAG_INJECTION_RULE_SET: ' layer2 ' }).injectionRuleSet).toBe('layer2');
  });
});

// Plan 05.4-15 (D-21): semanticVersion sits in the block exactly when the block holds semantic, so a cached answer cannot outlive a change
// of the semantic detector version while the switch is on. The four literals above are reproduced with VERSIONS and no semanticVersion.
const SEMANTIC_VERSION = 'fake/1/1/sem-v1';

function withSemantic(env: Record<string, string | undefined>, multiTenant: boolean, semanticVersion?: string): Record<string, unknown> | null {
  const options = { multiTenant, ...VERSIONS, ...(semanticVersion !== undefined ? { semanticVersion } : {}) };
  return securityHashComponent(readSecurityConfig(env), options) as Record<string, unknown> | null;
}

describe('semanticVersion in the security hash block (05.4-15)', () => {
  it('the four recorded literals are reproduced with the fixed versions and no semanticVersion', () => {
    for (const name of ['sec-all-off', 'sec-recommended']) {
      for (const [mode, multiTenant] of [['single', false], ['multi', true]] as const) {
        expect(JSON.stringify(withSemantic(runEnv(name), multiTenant)), `${name} ${mode}`).toBe(RECORDED[`${name}|${mode}`]);
      }
    }
  });

  it('the option puts semanticVersion into the block exactly when the block holds semantic', () => {
    const env = { ...runEnv('sec-recommended'), RAG_INJECTION_SEMANTIC: 'true', RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' };
    for (const multiTenant of [false, true]) {
      const on = withSemantic(env, multiTenant, SEMANTIC_VERSION)!;
      expect(on.semantic).toBe(true);
      expect(on.semanticVersion).toBe(SEMANTIC_VERSION);
      expect(withSemantic(env, multiTenant)!).not.toHaveProperty('semanticVersion');
      expect(withSemantic(runEnv('sec-recommended'), multiTenant, SEMANTIC_VERSION)!).not.toHaveProperty('semanticVersion');
      expect(JSON.stringify(withSemantic(runEnv('sec-recommended'), multiTenant, SEMANTIC_VERSION))).toBe(SEC_RECOMMENDED_BLOCK);
      const checkOff = withSemantic({ ...env, RAG_INJECTION_CHECK: 'off', RAG_CONTEXT_TAGGING: 'true' }, multiTenant, SEMANTIC_VERSION)!;
      expect(checkOff).not.toHaveProperty('semantic');
      expect(checkOff).not.toHaveProperty('semanticVersion');
      expect(withSemantic({}, multiTenant, SEMANTIC_VERSION)).toBeNull();
    }
  });

  it('two blocks that differ only in semanticVersion differ', () => {
    const env = { ...runEnv('sec-recommended'), RAG_INJECTION_SEMANTIC: 'true' };
    const x = withSemantic(env, false, SEMANTIC_VERSION)!;
    const y = withSemantic(env, false, 'fake/1/2/sem-v1')!;
    expect(JSON.stringify(x)).not.toBe(JSON.stringify(y));
    expect(JSON.stringify(without(x, ['semanticVersion']))).toBe(JSON.stringify(without(y, ['semanticVersion'])));
  });
});

describe('requestRetrievalConfigHash carries the semantic detector version while the switch is effective (05.4-15)', () => {
  beforeEach(() => {
    resetRagConfigForTests();
    setRetrievalBackendForTests({ id: 'pgvector' } as unknown as RetrievalBackend);
    setActiveChunkingProfilesForTests({ general: 'legacy' });
  });

  afterEach(() => {
    resetRetrievalBackendForTests();
    resetActiveChunkingProfilesForTests();
    resetRagConfigForTests();
    resetRagDepsForTests();
  });

  function semanticDetector(version: string): Detector {
    return {
      id: 'semantic',
      version,
      async classify() {
        throw new Error('the hash never calls the detector');
      },
    };
  }

  function request(env: Record<string, string>) {
    return {
      input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal } as RunRetrievalInput,
      config: loadRagConfig({ RAG_PIPELINE: 'v2' }),
      profile: 'chat' as const,
      embeddingProfileId: 'openai-3-small-1536',
      queryLanguage: 'en',
      security: readSecurityConfig(env),
    };
  }

  it('a detector version change moves the hash only while semantic is on and the check runs', async () => {
    const on = { RAG_INJECTION_CHECK: 'drop', RAG_INJECTION_SEMANTIC: 'true' };
    setRagDepsForTests({ semanticDetector: () => semanticDetector(SEMANTIC_VERSION) });
    const x = await requestRetrievalConfigHash(request(on));
    setRagDepsForTests({ semanticDetector: () => semanticDetector('fake/2/1/sem-v1') });
    const y = await requestRetrievalConfigHash(request(on));
    expect(x).not.toBe(y);
  });

  it('with the switch off, or the check off, the detector is never built', async () => {
    setRagDepsForTests({
      semanticDetector: () => {
        throw new Error('the default path must not build the semantic detector');
      },
    });
    await expect(requestRetrievalConfigHash(request({ RAG_INJECTION_CHECK: 'drop' }))).resolves.toMatch(/^[0-9a-f]{64}$/);
    await expect(requestRetrievalConfigHash(request({ RAG_INJECTION_SEMANTIC: 'true', RAG_CONTEXT_TAGGING: 'true' }))).resolves.toMatch(/^[0-9a-f]{64}$/);
    await expect(requestRetrievalConfigHash(request({}))).resolves.toMatch(/^[0-9a-f]{64}$/);
  });
});
