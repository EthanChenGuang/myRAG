import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { applyFakeQueryLlmScenario, createFakeQueryLlm, loadFakeQueryLlmTable, normalizeFakeQuery, type FakeQueryLlmTable } from '../eval/harness/fake-query-llm.mts';
import { parseRunConfig, RunConfigError } from '../eval/harness/run-config.mts';
import {
  fakeQueryLlmTableFor,
  queryLlmScenarioRefusal,
  runConfigHashInput,
  type RunConfigHashParts,
} from '../eval/harness/run-eval.mts';
import { createFakeLangChainChatModel, type FakeLangChainTable } from '../src/lib/rag/query/langchain/fake.ts';
import { QueryLlmError } from '../src/lib/rag/query/llm.ts';
import { CondensedQuerySchema } from '../src/lib/rag-eval/contracts.generated.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENARIO = 'followup_condense_error';
/** A scenario the base table already holds, so the refusal cases do not depend on the main-set scenario. */
const KNOWN = 'condense_protected_token_lost';
const V2_LAYER_ON = { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' };

const tmpDirs: string[] = [];
afterAll(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function baseHashParts(): RunConfigHashParts {
  return {
    effectiveConfigHash: 'a'.repeat(64),
    embedder: { id: 'fixture', version: '1', source_sha256: 'b'.repeat(64) },
    corpusSha256: 'c'.repeat(64),
    goldenSha256: 'd'.repeat(64),
    goldenFilter: { review_statuses: ['approved'] } as RunConfigHashParts['goldenFilter'],
    sqlSha256: { setup: 'e'.repeat(64) },
    requestOptions: { rag_mode: 'strict' },
    deploymentMode: 'single-tenant',
    runConfig: { name: 'q62-fu-skip-off', env: V2_LAYER_ON, overrides: null },
    envOverlay: undefined,
    backendSnapshot: { backend: 'pgvector' },
  };
}

function goldenConversationItems(): Array<{ id: string; question: string }> {
  return fs
    .readFileSync(path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl'), 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as { id: string; question: string; conversation?: unknown[] })
    .filter((item) => Array.isArray(item.conversation) && item.conversation.length > 0)
    .map(({ id, question }) => ({ id, question }));
}

async function condenseOf(fake: ReturnType<typeof createFakeQueryLlm>, query: string): Promise<unknown> {
  return fake.generate({
    transform: 'condense',
    schema: CondensedQuerySchema,
    system: '',
    prompt: query,
    input: query,
    signal: new AbortController().signal,
  });
}

describe('run-config query_llm_scenario (plan 06.2-62)', () => {
  test('parses a scenario name and keeps a config without the key unchanged', () => {
    const withKey = parseRunConfig({ name: 'arm', env: V2_LAYER_ON, overrides: null, query_llm_scenario: SCENARIO }, 'test');
    expect(withKey.queryLlmScenario).toBe(SCENARIO);
    const without = parseRunConfig({ name: 'arm', env: V2_LAYER_ON, overrides: null }, 'test');
    expect(without).not.toHaveProperty('queryLlmScenario');
    expect(without).toEqual({ name: 'arm', env: V2_LAYER_ON, overrides: null });
  });

  test.each([[''], ['Followup'], ['follow-up'], ['a b'], [3], [null], [['x']], [{}], ['x'.repeat(65)]])(
    'refuses query_llm_scenario %j',
    (value) => {
      expect(() => parseRunConfig({ name: 'arm', env: {}, overrides: null, query_llm_scenario: value }, 'test')).toThrow(RunConfigError);
      expect(() => parseRunConfig({ name: 'arm', env: {}, overrides: null, query_llm_scenario: value }, 'test')).toThrow(/query_llm_scenario/);
    },
  );

  test('the hash input of a run without a scenario is what it was; a scenario adds exactly one member', () => {
    const before = runConfigHashInput(baseHashParts());
    expect(runConfigHashInput({ ...baseHashParts(), queryLlmScenario: null })).toEqual(before);
    expect(runConfigHashInput({ ...baseHashParts(), queryLlmScenario: undefined })).toEqual(before);
    expect(Object.keys(before)).not.toContain('query_llm_scenario');
    const withScenario = runConfigHashInput({ ...baseHashParts(), queryLlmScenario: SCENARIO });
    const { query_llm_scenario: added, ...rest } = withScenario;
    expect(added).toBe(SCENARIO);
    expect(rest).toEqual(before);
  });

  test('without a scenario the session table is the base table', async () => {
    expect(await fakeQueryLlmTableFor(undefined)).toEqual(loadFakeQueryLlmTable());
  });

  test('a named scenario is applied to the table both fakes are built from', async () => {
    const table = await fakeQueryLlmTableFor('condense_protected_token_lost');
    expect(table).toEqual(applyFakeQueryLlmScenario(loadFakeQueryLlmTable(), 'condense_protected_token_lost'));
    await expect(fakeQueryLlmTableFor('no_such_scenario')).rejects.toThrow(/unknown scenario/);
  });

  describe('refused combinations', () => {
    const env = { ...V2_LAYER_ON };

    test('an unknown scenario name', () => {
      expect(queryLlmScenarioRefusal('no_such_scenario', { effectiveEnv: env })).toMatch(/unknown scenario/);
    });

    test('with --base-url', () => {
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: env, baseUrl: 'https://example.invalid' })).toMatch(/--base-url/);
    });

    test('with --live-query-llm', () => {
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: env, liveQueryLlm: true })).toMatch(/--live-query-llm/);
    });

    test('with --python-transforms', () => {
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: env, pythonTransforms: true })).toMatch(/--python-transforms/);
    });

    test('with a retained session prepared without it, and a scenario session serving a run without one', () => {
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: env, retained: {} })).toMatch(/prepared without it/);
      expect(queryLlmScenarioRefusal(undefined, { effectiveEnv: env, retained: { queryLlmScenario: KNOWN } })).toMatch(/scenario only/);
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: env, retained: { queryLlmScenario: KNOWN } })).toBeNull();
    });

    test('with the query layer off in the effective environment', () => {
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'false' } })).toMatch(/query layer/);
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: { RAG_PIPELINE: 'legacy', RAG_QUERY_LAYER: 'true' } })).toMatch(/query layer/);
      expect(queryLlmScenarioRefusal(KNOWN, { effectiveEnv: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'false' }, queryLayer: true })).toBeNull();
    });

    test('no scenario is never refused without a retained scenario session', () => {
      expect(queryLlmScenarioRefusal(undefined, { effectiveEnv: {}, baseUrl: 'https://example.invalid', liveQueryLlm: true, pythonTransforms: true })).toBeNull();
    });

    test('runEval refuses before the first request', async () => {
      const { runEval } = await import('../eval/harness/run-eval.mts');
      const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'q62-scenario-'));
      tmpDirs.push(outDir);
      const common = {
        goldenPath: path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl'),
        corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus'),
        outDir,
        deploymentMode: 'single-tenant' as const,
      };
      const unknown = parseRunConfig({ name: 'arm', env: V2_LAYER_ON, overrides: null, query_llm_scenario: 'no_such_scenario' }, 'test');
      await expect(runEval({ ...common, runConfig: unknown })).rejects.toThrow(/unknown scenario/);
      const layerOff = parseRunConfig({ name: 'arm', env: { RAG_PIPELINE: 'v2' }, overrides: null, query_llm_scenario: KNOWN }, 'test');
      await expect(runEval({ ...common, runConfig: layerOff })).rejects.toThrow(/query layer/);
      const remote = parseRunConfig({ name: 'arm', env: {}, overrides: null, query_llm_scenario: KNOWN }, 'test');
      await expect(runEval({ ...common, runConfig: remote, baseUrl: 'https://example.invalid' })).rejects.toThrow(RunConfigError);
      expect(fs.existsSync(path.join(outDir, 'traces.jsonl'))).toBe(false);
    });
  });
});

export type { FakeQueryLlmTable };
