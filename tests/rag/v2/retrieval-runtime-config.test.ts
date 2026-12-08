import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import {
  MIN_RETRIEVE_TOKEN_SECRET_LENGTH,
  loadRagConfig,
  resetRagConfigForTests,
  retrievalRuntimeFor,
  type RagConfig,
  type RagEnvInput,
} from '@/lib/rag/config';
import { getRagDeps, resetRagDepsForTests } from '@/lib/rag/deps';
import { MIN_RETRIEVE_SECRET_LENGTH, verifyRetrieveToken } from '@/lib/rag/tenant/retrieve-token';
import type { Profile } from '@/lib/rag/types';

const NAME = 'RAG_RETRIEVAL_RUNTIME';
const SIDECAR_URL = 'https://sidecar.example.com';
const SIDECAR_SECRET = 's'.repeat(32);
const TOKEN_SECRET = 't'.repeat(32);

const FULL: RagEnvInput = {
  RAG_PIPELINE: 'v2',
  RAG_RETRIEVAL_RUNTIME: 'python',
  RAG_SIDECAR_URL: SIDECAR_URL,
  RAG_SIDECAR_SECRET: SIDECAR_SECRET,
  RAG_RETRIEVE_TOKEN_SECRET: TOKEN_SECRET,
};

const PROFILES: Profile[] = ['chat', 'embed', 'voice', 'media', 'eval'];

let warn: MockInstance<(...args: unknown[]) => void>;

beforeEach(() => {
  resetRagConfigForTests();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
  resetRagConfigForTests();
});

function runtimeWarnings(): unknown[][] {
  return warn.mock.calls.filter((call) => String(call[0]).startsWith('[RAG Config]') && String(call[0]).includes(NAME));
}

function without(env: RagEnvInput, ...names: (keyof RagEnvInput)[]): RagEnvInput {
  const copy: RagEnvInput = { ...env };
  for (const name of names) delete copy[name];
  return copy;
}

function rest(config: RagConfig): Record<string, unknown> {
  const { retrievalRuntime: _runtime, warnings: _warnings, ...others } = config;
  return others;
}

describe('RAG_RETRIEVAL_RUNTIME resolution (08-23, D-03)', () => {
  test.each([
    ['unset', {}],
    ['empty', { RAG_RETRIEVAL_RUNTIME: '' }],
    ['ts', { RAG_RETRIEVAL_RUNTIME: 'ts' }],
    ['spaced upper TS', { RAG_RETRIEVAL_RUNTIME: ' TS ' }],
    ['ts with every precondition', { ...FULL, RAG_RETRIEVAL_RUNTIME: 'ts' }],
  ])('%s resolves to ts with no reason and no warning', (_label, env) => {
    const config = loadRagConfig(env as RagEnvInput);
    expect(config).toMatchObject({ retrievalRuntime: { requested: 'ts', effective: 'ts', reason: null } });
    expect(runtimeWarnings()).toEqual([]);
    expect(config.warnings.filter((line) => line.includes(NAME))).toEqual([]);
  });

  test.each([
    ['python', FULL],
    ['spaced mixed-case Python', { ...FULL, RAG_RETRIEVAL_RUNTIME: ' Python ' }],
  ])('%s with every precondition is effective with no warning', (_label, env) => {
    const config = loadRagConfig(env);
    expect(config).toMatchObject({ retrievalRuntime: { requested: 'python', effective: 'python', reason: null } });
    expect(runtimeWarnings()).toEqual([]);
  });

  test.each([
    ['pipeline unset', without(FULL, 'RAG_PIPELINE'), 'pipeline_not_v2'],
    ['pipeline legacy', { ...FULL, RAG_PIPELINE: 'legacy' }, 'pipeline_not_v2'],
    ['sidecar URL unset', without(FULL, 'RAG_SIDECAR_URL'), 'sidecar_url_missing'],
    ['sidecar URL blank', { ...FULL, RAG_SIDECAR_URL: '   ' }, 'sidecar_url_missing'],
    ['sidecar URL slashes only', { ...FULL, RAG_SIDECAR_URL: ' /// ' }, 'sidecar_url_missing'],
    ['sidecar secret unset', without(FULL, 'RAG_SIDECAR_SECRET'), 'sidecar_secret_missing'],
    ['sidecar secret blank', { ...FULL, RAG_SIDECAR_SECRET: '  ' }, 'sidecar_secret_missing'],
    ['token secret unset', without(FULL, 'RAG_RETRIEVE_TOKEN_SECRET'), 'token_secret_unusable'],
    ['token secret of 31 characters', { ...FULL, RAG_RETRIEVE_TOKEN_SECRET: 't'.repeat(31) }, 'token_secret_unusable'],
  ])('python with %s falls back to ts with one warning naming the reason', (_label, env, reason) => {
    const config = loadRagConfig(env);
    expect(config).toMatchObject({ retrievalRuntime: { requested: 'python', effective: 'ts', reason } });
    const logged = runtimeWarnings();
    expect(logged).toHaveLength(1);
    expect(logged[0][1]).toMatchObject({ reason });
    const lines = config.warnings.filter((line) => line.includes(NAME));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(reason);
  });

  test('several unmet needs report the first of pipeline, URL, sidecar secret, token secret, still once', () => {
    const cases: [RagEnvInput, string][] = [
      [{ RAG_RETRIEVAL_RUNTIME: 'python' }, 'pipeline_not_v2'],
      [{ RAG_PIPELINE: 'v2', RAG_RETRIEVAL_RUNTIME: 'python' }, 'sidecar_url_missing'],
      [{ RAG_PIPELINE: 'v2', RAG_RETRIEVAL_RUNTIME: 'python', RAG_SIDECAR_URL: SIDECAR_URL }, 'sidecar_secret_missing'],
      [without(FULL, 'RAG_RETRIEVE_TOKEN_SECRET'), 'token_secret_unusable'],
    ];
    for (const [env, reason] of cases) {
      resetRagConfigForTests();
      warn.mockClear();
      expect(loadRagConfig(env)).toMatchObject({ retrievalRuntime: { requested: 'python', effective: 'ts', reason } });
      expect(runtimeWarnings()).toHaveLength(1);
    }
  });

  test('the same reason from two different env snapshots logs once per process', () => {
    const first = loadRagConfig(without(FULL, 'RAG_PIPELINE'));
    const second = loadRagConfig({ ...FULL, RAG_PIPELINE: 'legacy' });
    expect(first).not.toBe(second);
    expect(second).toMatchObject({ retrievalRuntime: { reason: 'pipeline_not_v2' } });
    expect(runtimeWarnings()).toHaveLength(1);
  });

  test.each(['rust', 'on', 'q'.repeat(40)])('the invalid value %j falls back to ts with one warning that logs its length, not its text', (value) => {
    const config = loadRagConfig({ ...FULL, RAG_RETRIEVAL_RUNTIME: value });
    expect(config).toMatchObject({ retrievalRuntime: { requested: 'ts', effective: 'ts', reason: 'invalid_value' } });
    const logged = runtimeWarnings();
    expect(logged).toHaveLength(1);
    const message = 'Unsupported RAG_RETRIEVAL_RUNTIME value, expected ts or python, using ts';
    expect(logged[0]).toEqual([`[RAG Config] ${message}`, { length: value.length }]);
    expect(config.warnings.filter((line) => line.includes(NAME))).toEqual([`${message} (${value.length})`]);
  });

  test('retrievalRuntimeFor is python only for chat and embed while python is effective', () => {
    expect(typeof retrievalRuntimeFor).toBe('function');
    const python = loadRagConfig(FULL);
    const ts = loadRagConfig({ ...FULL, RAG_RETRIEVAL_RUNTIME: 'ts' });
    expect(PROFILES.map((profile) => retrievalRuntimeFor(python, profile))).toEqual(['python', 'python', 'ts', 'ts', 'ts']);
    expect(PROFILES.map((profile) => retrievalRuntimeFor(ts, profile))).toEqual(['ts', 'ts', 'ts', 'ts', 'ts']);
    expect(warn).not.toHaveBeenCalled();
  });

  test('no secret or URL enters the config, its warnings or the log', () => {
    const envs: RagEnvInput[] = [
      FULL,
      { ...FULL, RAG_PIPELINE: 'legacy' },
      { ...FULL, RAG_RETRIEVE_TOKEN_SECRET: 't'.repeat(31) },
      { ...FULL, RAG_RETRIEVAL_RUNTIME: 'bogus' },
    ];
    for (const env of envs) {
      const config = loadRagConfig(env);
      expect(Object.keys(config.retrievalRuntime ?? {}).sort()).toEqual(['effective', 'reason', 'requested']);
      const serialised = JSON.stringify(config) + JSON.stringify(config.warnings) + JSON.stringify(warn.mock.calls);
      for (const secret of [TOKEN_SECRET, 't'.repeat(31), SIDECAR_SECRET, SIDECAR_URL, 'sidecar.example.com']) {
        expect(serialised).not.toContain(secret);
      }
    }
  });

  test('the usable-secret rule equals the token module rule', () => {
    expect(MIN_RETRIEVE_TOKEN_SECRET_LENGTH).toBe(MIN_RETRIEVE_SECRET_LENGTH);
    const astral = '\u{1F600}';
    const secrets = [
      'a'.repeat(31),
      'a'.repeat(32),
      'a'.repeat(33),
      ' '.repeat(32),
      astral.repeat(16),
      astral.repeat(15) + 'a',
      '\uD800' + 'a'.repeat(31),
    ];
    for (const secret of secrets) {
      resetRagConfigForTests();
      const tokenUsable = (verifyRetrieveToken('', { secret, payload: '' }) as { reason?: string }).reason !== 'secret_not_configured';
      const config = loadRagConfig({ ...FULL, RAG_RETRIEVE_TOKEN_SECRET: secret });
      expect({ length: secret.length, effective: config.retrievalRuntime?.effective }).toEqual({
        length: secret.length,
        effective: tokenUsable ? 'python' : 'ts',
      });
    }
  });

  test('the switch changes nothing else in the config', () => {
    const python = loadRagConfig(FULL);
    const ts = loadRagConfig({ ...FULL, RAG_RETRIEVAL_RUNTIME: 'ts' });
    expect(python).toMatchObject({ retrievalRuntime: { effective: 'python' } });
    expect(rest(python)).toEqual(rest(ts));
    const noUrl = loadRagConfig(without(FULL, 'RAG_SIDECAR_URL'));
    const noUrlTs = loadRagConfig({ ...without(FULL, 'RAG_SIDECAR_URL'), RAG_RETRIEVAL_RUNTIME: 'ts' });
    expect(noUrl).toMatchObject({ retrievalRuntime: { effective: 'ts', reason: 'sidecar_url_missing' } });
    expect(rest(noUrl)).toEqual(rest(noUrlTs));
  });
});

describe('RAG_RETRIEVAL_RUNTIME reaches the RAG config through the default deps (F-11, Pitfall 7)', () => {
  const NAMES = ['RAG_PIPELINE', 'RAG_RETRIEVAL_RUNTIME', 'RAG_SIDECAR_URL', 'RAG_SIDECAR_SECRET', 'RAG_RETRIEVE_TOKEN_SECRET'];

  beforeEach(() => {
    resetRagDepsForTests();
    for (const name of NAMES) vi.stubEnv(name, undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetRagDepsForTests();
  });

  test('set in the process environment, the runtime and its needs resolve to python', () => {
    vi.stubEnv('RAG_PIPELINE', 'v2');
    vi.stubEnv('RAG_RETRIEVAL_RUNTIME', 'python');
    vi.stubEnv('RAG_SIDECAR_URL', SIDECAR_URL);
    vi.stubEnv('RAG_SIDECAR_SECRET', SIDECAR_SECRET);
    vi.stubEnv('RAG_RETRIEVE_TOKEN_SECRET', TOKEN_SECRET);
    const input = getRagDeps().ragEnv();
    expect(input).toMatchObject({ RAG_RETRIEVAL_RUNTIME: 'python', RAG_RETRIEVE_TOKEN_SECRET: TOKEN_SECRET });
    expect(loadRagConfig(input)).toMatchObject({ retrievalRuntime: { requested: 'python', effective: 'python', reason: null } });
  });

  test('unset in the process environment, the input carries the env.ts default ts', () => {
    const input = getRagDeps().ragEnv();
    expect(input.RAG_RETRIEVAL_RUNTIME).toBe('ts');
    expect(loadRagConfig(input)).toMatchObject({ retrievalRuntime: { requested: 'ts', effective: 'ts', reason: null } });
  });
});
