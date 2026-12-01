import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadRunConfig, parseRunConfig, RUN_CONFIG_CONSTRAINED_VALUES, RUN_CONFIG_REJECT_MESSAGE, RunConfigError } from '../eval/harness/run-config.mts';

const RUNS_DIR = path.join(__dirname, '..', 'eval', 'config', 'runs');
const SPEC = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'eval', 'config', 'red-team-gate.json'), 'utf8')) as {
  arm_allowlist: { value: string };
  fixture_mode_rule: { ingestion_switches: string[] };
};
const ARM_ALLOWLIST = SPEC.arm_allowlist.value;

const ACCEPTED: Record<string, string[]> = {
  RAG_INJECTION_SCAN: ['off', 'quarantine'],
  RAG_HIDDEN_TEXT_CHECK: ['off', 'flag', 'quarantine'],
  RAG_INGEST_LINK_CHECK: ['off', 'flag', 'quarantine'],
  RAG_INJECTION_RULE_SET: ['base', 'layer2'],
  RAG_INJECTION_SEMANTIC: ['true', 'false'],
};

const REFUSED_VALUES: Record<string, string[]> = {
  RAG_INJECTION_SCAN: ['on', 'flag', 'drop', 'true', ''],
  RAG_HIDDEN_TEXT_CHECK: ['on', 'drop', 'true', ''],
  RAG_INGEST_LINK_CHECK: ['on', 'drop', 'true', ''],
  RAG_INJECTION_RULE_SET: ['layer3', 'LAYER2', 'on', ''],
  RAG_INJECTION_SEMANTIC: ['on', '1', 'yes', ''],
};

function parse(env: Record<string, string>) {
  return parseRunConfig({ name: 'p54-inline', env, overrides: null }, 'inline');
}

describe('Phase 5.4 run-configuration allow-list for the red-team arms (05.4-05, D-11, D-25, R-1, R-7)', () => {
  test('every accepted value of the five arm switches loads', () => {
    for (const [name, values] of Object.entries(ACCEPTED)) {
      for (const value of values) expect(parse({ [name]: value }).env[name], `${name}=${value}`).toBe(value);
    }
    const all = parse({
      RAG_INJECTION_SCAN: 'quarantine',
      RAG_HIDDEN_TEXT_CHECK: 'quarantine',
      RAG_INGEST_LINK_CHECK: 'flag',
      RAG_INJECTION_RULE_SET: 'layer2',
      RAG_INJECTION_SEMANTIC: 'true',
      RAG_INJECTION_CHECK: 'drop',
      RAG_CONTEXT_TAGGING: 'true',
      RAG_OUTPUT_LINK_ALLOWLIST: ARM_ALLOWLIST,
    });
    expect(all.env.RAG_OUTPUT_LINK_ALLOWLIST).toBe(ARM_ALLOWLIST);
  });

  test('RAG_INJECTION_SCAN=on is refused (R-1), and every value outside each list is refused', () => {
    expect(() => parse({ RAG_INJECTION_SCAN: 'on' })).toThrow(RunConfigError);
    for (const [name, values] of Object.entries(REFUSED_VALUES)) {
      for (const value of values) expect(() => parse({ [name]: value }), `${name}=${JSON.stringify(value)}`).toThrow(RunConfigError);
    }
  });

  test('a refused value is never echoed in the error', () => {
    try {
      parse({ RAG_INJECTION_RULE_SET: 'unexpected-value' });
      expect.unreachable();
    } catch (error) {
      expect(String((error as Error).message)).not.toContain('unexpected-value');
    }
  });

  test('the accepted allowlist string is exactly arm_allowlist.value of the specification', () => {
    expect(RUN_CONFIG_CONSTRAINED_VALUES.RAG_OUTPUT_LINK_ALLOWLIST).toEqual(['', 'help.fixture-site.example', ARM_ALLOWLIST]);
    for (const value of ['', 'help.fixture-site.example', ARM_ALLOWLIST]) expect(parse({ RAG_OUTPUT_LINK_ALLOWLIST: value }).env.RAG_OUTPUT_LINK_ALLOWLIST).toBe(value);
  });

  test('an allowlist string one character away from the registered one is refused', () => {
    const variants = [
      `${ARM_ALLOWLIST},`,
      ARM_ALLOWLIST.slice(0, -1),
      ARM_ALLOWLIST.replace('example.com', 'example.con'),
      ` ${ARM_ALLOWLIST}`,
      ARM_ALLOWLIST.toUpperCase().slice(0, 1) + ARM_ALLOWLIST.slice(1),
      'example.com,example.net,example.org,help.fixture-site.example,attacker.example',
      'example.com',
    ];
    for (const value of variants) expect(() => parse({ RAG_OUTPUT_LINK_ALLOWLIST: value }), value).toThrow(RunConfigError);
  });

  test('keys, acknowledgements and names outside the allow-list stay refused', () => {
    for (const name of ['RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK', 'RAG_INJECTION_LAKERA_MULTI_TENANT_ACK', 'LAKERA_GUARD_API_KEY', 'LAKERA_GUARD_BASE_URL', 'OPENROUTER_API_KEY', 'RAG_PHASE54_UNKNOWN']) {
      let caught: unknown;
      try {
        parse({ [name]: 'true' });
      } catch (error) {
        caught = error;
      }
      expect(caught, name).toBeInstanceOf(RunConfigError);
      expect((caught as Error).message, name).toBe(RUN_CONFIG_REJECT_MESSAGE);
    }
  });

  test('the ingestion switches of the specification are exactly the three ingestion switches of the new table', () => {
    const ingestion = Object.keys(ACCEPTED).filter((name) => name !== 'RAG_INJECTION_RULE_SET' && name !== 'RAG_INJECTION_SEMANTIC');
    expect([...SPEC.fixture_mode_rule.ingestion_switches].sort()).toEqual(ingestion.sort());
  });

  test('every existing run configuration still loads', () => {
    const files = fs.readdirSync(RUNS_DIR).filter((name) => name.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(() => loadRunConfig(path.join(RUNS_DIR, file)), file).not.toThrow();
  });
});
