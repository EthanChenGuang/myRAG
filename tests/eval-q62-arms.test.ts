import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadRunConfig, parseRunConfig, RunConfigError } from '../eval/harness/run-config.mts';

const RUNS = join(__dirname, '..', 'eval', 'config', 'runs');
const load = (name: string) => loadRunConfig(join(RUNS, `q62-${name}.json`));

const BASE = { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_DECOMPOSE: 'false' };

describe('Phase 6.2 comparison arms (06.2-30, D-10)', () => {
  test('single-pass is the layer on with decompose off', () => {
    expect(load('single-pass').env).toEqual(BASE);
  });

  test.each([
    ['decompose', { RAG_QUERY_DECOMPOSE: 'true' }],
    ['completeness', { RAG_QUERY_DECOMPOSE: 'true', RAG_QUERY_DECOMPOSE_COMPLETENESS: 'true' }],
    [
      'subq-filters',
      { RAG_QUERY_DECOMPOSE: 'true', RAG_QUERY_DECOMPOSE_COMPLETENESS: 'true', RAG_QUERY_SUBQ_FILTERS: 'true' },
    ],
    ['glossary', { RAG_TRANSLATION_GLOSSARY: 'true' }],
    ['scope-gate', { RAG_SCOPE_GATE: 'true' }],
    ['speculative', { RAG_SPECULATIVE_RETRIEVAL: 'true' }],
    ['routing', { RAG_MODEL_ROUTING: 'auto' }],
  ])('%s adds only its own switches to the previous arm', (name, extra) => {
    const config = load(name);
    expect(config.name).toBe(`q62-${name}`);
    expect(config.env).toEqual({ ...BASE, ...extra });
    expect(config.overrides).toBeNull();
    expect(config.entryProfile).toBeUndefined();
  });

  test('routing selects auto against single-pass on the fixed D-35 quality model; no other arm selects a model', () => {
    expect(load('routing').selectedModel).toBe('auto');
    expect(load('single-pass').selectedModel).toBe('anthropic/claude-sonnet-5.5');
    for (const name of ['decompose', 'completeness', 'subq-filters', 'glossary', 'scope-gate', 'speculative']) {
      expect(load(name).selectedModel).toBeUndefined();
    }
  });
});

describe('Phase 6 D-06 revision 1 arms (06.2-47)', () => {
  test('floor-translated is single-pass plus RAG_REFUSAL_FLOOR_TRANSLATED and nothing else', () => {
    const reference = load('single-pass');
    const candidate = load('floor-translated');
    expect(candidate.name).toBe('q62-floor-translated');
    expect(candidate.env).toEqual({ ...reference.env, RAG_REFUSAL_FLOOR_TRANSLATED: 'true' });
    expect(candidate.overrides).toEqual(reference.overrides);
    expect(candidate.selectedModel).toBe(reference.selectedModel);
    expect(candidate.entryProfile).toBeUndefined();
  });

  test('voice-translate-floor is voice-translate plus RAG_REFUSAL_FLOOR_TRANSLATED and nothing else', () => {
    const reference = load('voice-translate');
    const candidate = load('voice-translate-floor');
    expect(candidate.name).toBe('q62-voice-translate-floor');
    expect(candidate.entryProfile).toBe('voice');
    expect(candidate.env).toEqual({ ...reference.env, RAG_REFUSAL_FLOOR_TRANSLATED: 'true' });
    expect(candidate.overrides).toEqual(reference.overrides);
    expect(candidate.selectedModel).toBeUndefined();
  });
});

describe('version-scope arms for SC2 and letter b (06.2-49, D-45)', () => {
  const SHARED = {
    RAG_PIPELINE: 'v2',
    RAG_QUERY_LAYER: 'true',
    RAG_VERSION_SCOPE: 'true',
    RAG_LEXICAL_SEARCH: 'true',
    RAG_SCOPE_TAGS: 'true',
  };
  const TABLE: [string, [string, string, string]][] = [
    ['vs-single-pass', ['false', 'false', 'false']],
    ['vs-decompose', ['true', 'false', 'false']],
    ['vs-completeness', ['true', 'true', 'false']],
    ['vs-subq-filters', ['true', 'true', 'true']],
  ];

  test.each(TABLE)('%s carries exactly the eight registered env keys', (name, [decompose, completeness, filters]) => {
    const config = load(name);
    expect(config.name).toBe(`q62-${name}`);
    expect(config.env).toEqual({
      ...SHARED,
      RAG_QUERY_DECOMPOSE: decompose,
      RAG_QUERY_DECOMPOSE_COMPLETENESS: completeness,
      RAG_QUERY_SUBQ_FILTERS: filters,
    });
    expect(Object.keys(config.env)).toHaveLength(8);
    expect(config.overrides).toBeNull();
    expect(config.selectedModel).toBeUndefined();
    expect(config.entryProfile).toBeUndefined();
  });

  test('version scope, lexical search and scope tags are equal in all four arms', () => {
    const configs = TABLE.map(([name]) => load(name).env);
    for (const key of ['RAG_VERSION_SCOPE', 'RAG_LEXICAL_SEARCH', 'RAG_SCOPE_TAGS']) {
      expect(new Set(configs.map((env) => env[key])), key).toEqual(new Set(['true']));
    }
  });
});

describe('follow-up floor arms (06.2-62, 06.2-58-GATES.md section B)', () => {
  const ENV = { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_DECOMPOSE: 'false' };
  const TABLE: [string, string, string | undefined][] = [
    ['fu-condense-ok', 'false', undefined],
    ['fu-skip-off', 'false', 'followup_condense_error'],
    ['fu-skip-on', 'true', 'followup_condense_error'],
    ['fu-inert', 'true', undefined],
  ];

  test.each(TABLE)('%s carries exactly the four registered env keys and its scenario', (name, fallback, scenario) => {
    const config = load(name);
    expect(config.name).toBe(`q62-${name}`);
    expect(config.env).toEqual({ ...ENV, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: fallback });
    expect(Object.keys(config.env)).toHaveLength(4);
    expect(config.overrides).toBeNull();
    expect(config.selectedModel).toBeUndefined();
    expect(config.entryProfile).toBeUndefined();
    expect(config.chunkingProfiles).toBeUndefined();
    expect(config.generatorModel).toBeUndefined();
    expect(config.queryLlmScenario).toBe(scenario);
    if (scenario === undefined) expect(config).not.toHaveProperty('queryLlmScenario');
  });

  test('the four arms differ only in the switch and the scenario', () => {
    const strip = (name: string) => {
      const { name: _name, queryLlmScenario, ...rest } = load(name);
      return { ...rest, env: { ...rest.env, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'x' }, scenario: queryLlmScenario };
    };
    const condenseOk = load('fu-condense-ok');
    const skipOff = load('fu-skip-off');
    const skipOn = load('fu-skip-on');
    const inert = load('fu-inert');
    expect({ ...skipOff, name: 'x' }).toEqual({ ...condenseOk, name: 'x', queryLlmScenario: 'followup_condense_error' });
    expect({ ...skipOn, name: 'x' }).toEqual({ ...skipOff, name: 'x', env: { ...skipOff.env, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'true' } });
    expect({ ...inert, name: 'x' }).toEqual({ ...condenseOk, name: 'x', env: { ...condenseOk.env, RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'true' } });
    const shared = TABLE.map(([name]) => ({ ...strip(name), scenario: undefined }));
    for (const other of shared.slice(1)) expect(other).toEqual(shared[0]);
  });
});

describe('run-config selected_model (D-19, D-20)', () => {
  test('accepts auto or a model id and is absent by default', () => {
    expect(parseRunConfig({ name: 'plain', env: {} }, 'test').selectedModel).toBeUndefined();
    expect(parseRunConfig({ name: 'auto', env: {}, selected_model: 'auto' }, 'test').selectedModel).toBe('auto');
    expect(parseRunConfig({ name: 'explicit', env: {}, selected_model: 'openai/gpt-4.1-mini' }, 'test').selectedModel).toBe(
      'openai/gpt-4.1-mini',
    );
  });

  test('rejects a malformed value and the voice entry', () => {
    expect(() => parseRunConfig({ name: 'bad', env: {}, selected_model: '' }, 'test')).toThrow(RunConfigError);
    expect(() => parseRunConfig({ name: 'bad', env: {}, selected_model: 7 }, 'test')).toThrow(RunConfigError);
    expect(() => parseRunConfig({ name: 'bad', env: {}, selected_model: 'a b' }, 'test')).toThrow(RunConfigError);
    expect(() => parseRunConfig({ name: 'voice', env: {}, entry_profile: 'voice', selected_model: 'auto' }, 'test')).toThrow(
      RunConfigError,
    );
  });
});
