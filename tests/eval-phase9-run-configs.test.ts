import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadRunConfig, parseRunConfig, RunConfigError } from '../eval/harness/run-config.mts';

const RUNS_DIR = path.join(__dirname, '..', 'eval', 'config', 'runs');

const ACCEPTED: Record<string, string[]> = {
  RAG_REFERENCE_KEYS: ['true', 'false'],
  RAG_REFERENCE_EXPANSION: ['off', 'on'],
  RAG_AS_OF_FILTER: ['true', 'false'],
  RAG_AS_OF_PROPOSE: ['true', 'false'],
  RAG_IMPORT_VALIDITY: ['true', 'false'],
};

const REFUSED_VALUES: Record<string, string[]> = {
  RAG_REFERENCE_KEYS: ['on', '1', 'yes', '', 'TRUE'],
  RAG_REFERENCE_EXPANSION: ['true', '1', 'yes', '', 'ON'],
  RAG_AS_OF_FILTER: ['on', '1', 'yes', '', 'True'],
  RAG_AS_OF_PROPOSE: ['on', '1', 'yes', '', 'FALSE'],
  RAG_IMPORT_VALIDITY: ['on', '1', 'yes', '', 'False'],
};

function parse(env: Record<string, string>) {
  return parseRunConfig({ name: 'p9-inline', env, overrides: null }, 'inline');
}

describe('Phase 9 run-configuration allow-list (09-02, PHASE9_SWITCH_VALUES)', () => {
  test('every accepted value of the five switches loads', () => {
    for (const [name, values] of Object.entries(ACCEPTED)) {
      for (const value of values) expect(parse({ [name]: value }).env[name], `${name}=${value}`).toBe(value);
    }
  });

  test('every value outside each list is refused', () => {
    for (const [name, values] of Object.entries(REFUSED_VALUES)) {
      for (const value of values) expect(() => parse({ [name]: value }), `${name}=${JSON.stringify(value)}`).toThrow(RunConfigError);
    }
  });

  test('a refused value is never echoed in the error', () => {
    for (const name of Object.keys(ACCEPTED)) {
      try {
        parse({ [name]: 'unexpected-value' });
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(RunConfigError);
        expect(String((error as Error).message)).not.toContain('unexpected-value');
      }
    }
  });

  test('every cap-*.json run configuration that exists loads', () => {
    for (const file of fs.readdirSync(RUNS_DIR).filter((name) => /^cap-.*\.json$/.test(name))) {
      expect(() => loadRunConfig(path.join(RUNS_DIR, file)), file).not.toThrow();
    }
  });
});
