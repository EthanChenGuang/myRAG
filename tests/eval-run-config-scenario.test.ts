import { spawnSync } from 'node:child_process';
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

describe('main-set scenario, base table and registered spec (plan 06.2-62 Task 2)', () => {
  const GAP_BASE = '9f70d6d2574a99d036e39444493d2d2a2a1f8810';
  const table = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/fixtures/query-llm/transforms.json'), 'utf8')) as FakeQueryLlmTable;

  test('followup_condense_error holds one error condense entry per main-set conversation item, in golden order, and nothing else', () => {
    const entries = table.scenarios?.[SCENARIO]?.entries ?? [];
    const items = goldenConversationItems();
    expect(items).toHaveLength(33);
    // Plan 06.2-63 appends one entry per follow-up set item after the main-set entries; those are checked in tests/eval-followup-items.test.ts.
    const mainEntries = entries.filter((entry) => !String(entry.item_id ?? '').startsWith('fu-'));
    expect(entries.slice(0, mainEntries.length)).toEqual(mainEntries);
    expect(mainEntries).toEqual(items.map((item) => ({ transform: 'condense', item_id: item.id, query: item.question, fail: 'error' })));
    expect(table.scenarios?.[SCENARIO]?.description).toEqual(expect.any(String));
  });

  test('every base entry and every other scenario is byte-equal to the gap base', () => {
    const shown = spawnSync('git', ['show', `${GAP_BASE}:eval/fixtures/query-llm/transforms.json`], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (shown.status !== 0) throw new Error(`git show failed: ${shown.stderr}`);
    const base = JSON.parse(shown.stdout) as FakeQueryLlmTable;
    // Plan 06.2-63 adds base condense entries for the follow-up set (item ids fu-*); every other entry stays byte-equal.
    expect(JSON.stringify(table.entries.filter((entry) => !String(entry.item_id ?? '').startsWith('fu-')))).toBe(JSON.stringify(base.entries));
    const { [SCENARIO]: added, ...others } = table.scenarios ?? {};
    expect(added).toBeDefined();
    expect(JSON.stringify(others)).toBe(JSON.stringify(base.scenarios));
    expect(table.defaults).toEqual(base.defaults);
  });

  test('the main-set error scenario fails condense for a scenario item in both fakes and leaves other entries on the base table', async () => {
    const table = await fakeQueryLlmTableFor(SCENARIO);
    const native = createFakeQueryLlm({ table });
    const item = goldenConversationItems()[0]!;
    await expect(condenseOf(native, item.question)).rejects.toBeInstanceOf(QueryLlmError);
    await expect(condenseOf(native, item.question)).rejects.toMatchObject({ kind: 'error' });

    const base = loadFakeQueryLlmTable();
    const outside = base.entries.find((entry) => entry.transform === 'condense' && !goldenConversationItems().some((it) => normalizeFakeQuery(it.question) === normalizeFakeQuery(entry.query)));
    if (outside) await expect(condenseOf(native, outside.query)).resolves.toEqual(outside.output);
    const expand = base.entries.find((entry) => entry.transform === 'expand' && entry.output !== undefined && !entry.fail && !entry.delay_ms)!;
    expect(native.rawOutput('expand', expand.query)).toEqual(expand.output);

    const baseFake = createFakeQueryLlm({ table: base });
    const baseEntry = base.entries.find((entry) => entry.transform === 'condense' && normalizeFakeQuery(entry.query) === normalizeFakeQuery(item.question));
    if (baseEntry?.output) await expect(condenseOf(baseFake, item.question)).resolves.toEqual(baseEntry.output);

    const langchain = createFakeLangChainChatModel({ table: table as unknown as FakeLangChainTable }) as unknown as {
      answer(transform: string, mode: string, messages: Array<{ content: unknown }>, config: object): Promise<unknown>;
    };
    await expect(langchain.answer('condense', 'structured', [{ content: item.question }], {})).rejects.toThrow(/fake chat model error/);
  });


  test('the registered gate spec holds what section C and subsection F.1 state', () => {
    const spec = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/config/q62-followup-gate.json'), 'utf8'));
    expect(spec.registration).toBe('.planning/phases/06.2-query-layer-additions/06.2-58-GATES.md');
    expect(spec.description).toMatch(/06\.2-58-GATES\.md/);
    expect(spec.description).toMatch(/never edited after the first arm run/);
    expect(spec.arms).toEqual([
      { name: 'condense-ok', run_config: 'eval/config/runs/q62-fu-condense-ok.json' },
      { name: 'skip-off', run_config: 'eval/config/runs/q62-fu-skip-off.json' },
      { name: 'skip-on', run_config: 'eval/config/runs/q62-fu-skip-on.json' },
      { name: 'inert', run_config: 'eval/config/runs/q62-fu-inert.json' },
    ]);
    for (const arm of spec.arms) expect(fs.existsSync(path.join(REPO_ROOT, arm.run_config))).toBe(true);
    expect(spec.populations.map((p: { name: string; golden: string }) => [p.name, p.golden])).toEqual([
      ['main', 'eval/fixtures/golden.jsonl'],
      ['followup', 'eval/fixtures/followup/golden.jsonl'],
    ]);
    expect(spec.tags).toEqual({ follow_up: 'follow_up', near_topic: 'near_topic', far_topic: 'far_topic' });
    expect(spec.min_gate_n).toBe(10);
    expect(spec.gate_split).toBe('dev');
    expect(spec.noise).toBe('eval/config/noise.json');
    expect(spec.reference_arm).toBe('skip-off');
    expect(spec.scenario).toBe(SCENARIO);
    expect(spec.rules).toEqual({ validity: ['V1', 'V2', 'V3', 'V4'], gates: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6'] });
    expect(spec.g6).toEqual({
      test_files: [
        'tests/rag/v2/python-core-seam.test.ts',
        'tests/rag/v2/python-capabilities.test.ts',
        'tests/rag/v2/python-capabilities-coverage.test.ts',
        'tests/rag/v2/python-runtime-handoff.test.ts',
      ],
      parity_spec: 'eval/config/phase8-stage4-comparison.json',
    });
    expect(spec.g5_default_runs.map((run: { name: string; fixture_mode: string; run_config: string | null }) => [run.name, run.fixture_mode, run.run_config])).toEqual([
      ['smoke-prechunked', 'prechunked', null],
      ['smoke-ingest', 'ingest', null],
      ['voice-baseline', 'prechunked', 'eval/config/runs/q62-voice-no-translate.json'],
    ]);

    const registration = fs.readFileSync(path.join(REPO_ROOT, spec.registration), 'utf8');
    const f1 = registration.slice(registration.indexOf('### F.1 Measured'), registration.indexOf('## G. Outcome-blind'));
    const listed = /Pre-measured slice A[^:]*:([^\n]*)/.exec(f1)?.[1] ?? '';
    const premeasured = [...listed.matchAll(/`([a-z]{2}-[a-z-]+-\d{3})`/g)].map((match) => match[1]);
    expect(premeasured.length).toBeGreaterThanOrEqual(10);
    expect(spec.slice_a_premeasured).toEqual(premeasured);

    const keys: string[] = [];
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) (keys.push(key), walk(inner));
    };
    walk(spec);
    expect(keys.filter((key) => /band|floor/i.test(key))).toEqual([]);
  });
});

