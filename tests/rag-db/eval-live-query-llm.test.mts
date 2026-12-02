import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { NextRequest } from 'next/server';
import { MockLanguageModelV3 } from 'ai/test';
import type { LanguageModel } from 'ai';
import { GoldenItemSchema, type GoldenItem } from '../../src/lib/rag-eval/contracts.generated.ts';
import {
  clearStaleRunFiles,
  liveQueryLlmConfigRefusal,
  prepareInProcessEval,
  runConfigHashInput,
  runConfigHashOf,
  runEval,
  STALE_RUN_FILES,
  type RunConfigHashParts,
} from '../../eval/harness/run-eval.mts';
import { loadRunConfig, RunConfigError } from '../../eval/harness/run-config.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const LAYER_ON = path.join(REPO_ROOT, 'eval/config/runs/query-layer-llamaindex.json');
const LAYER_OFF = path.join(REPO_ROOT, 'eval/config/runs/query-layer-off.json');
const LANGCHAIN = path.join(REPO_ROOT, 'eval/config/runs/query-layer-langchain.json');
const STUB_KEY = 'sk-or-stub-placeholder-not-a-real-key-000000';
const RECORD_KEYS = ['error_kind', 'input_tokens', 'model', 'outcome', 'output_tokens', 'seq', 'target_language', 'transform', 'wall_ms'];

const tmpDirs: string[] = [];
function makeTmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-live-query-llm-'));
  tmpDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function golden(): GoldenItem[] {
  return fs
    .readFileSync(GOLDEN_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => GoldenItemSchema.parse(JSON.parse(line)));
}

/** Answers by the property names of the request's response schema; never reaches a host. */
function stubAnswer(properties: Record<string, unknown>): unknown {
  if ('standalone' in properties) return { standalone: 'What accuracy does the synthetic instrument have?', unchanged: false, language: null };
  if ('queries' in properties) return { queries: ['synthetic variant question'] };
  if ('questions' in properties) return { questions: ['What is the synthetic weight?', 'What is the synthetic price?'] };
  if ('passage' in properties) return { passage: 'A synthetic passage.' };
  if ('text' in properties) return { target_language: 'en', text: 'synthetic translated question', source_language: null };
  return {};
}

function stubQueryModel(): { model: LanguageModel; calls: () => number } {
  const model = new MockLanguageModelV3({
    doGenerate: async (options) => {
      const format = options.responseFormat as { type: string; schema?: { properties?: Record<string, unknown> } } | undefined;
      const properties = format?.schema?.properties ?? {};
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(stubAnswer(properties)) }],
        finishReason: { unified: 'stop' as const, raw: 'stop' },
        usage: {
          inputTokens: { total: 11, noCache: 11, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 7, text: 7, reasoning: 0 },
        },
        warnings: [],
      };
    },
  });
  return { model: model as unknown as LanguageModel, calls: () => model.doGenerateCalls.length };
}

interface Trace {
  item_id: string;
  query_plan: null | { gate: { transforms: string[] } };
}

describe('live query LLM in an in-process session (A-14)', () => {
  test('the session answers query-LLM calls through createQueryLlm with a stub model and records numbers only', async () => {
    const dir = makeTmpDir();
    const callsPath = path.join(dir, 'query-llm-calls.jsonl');
    fs.writeFileSync(callsPath, '');
    const stub = stubQueryModel();
    const prepared = await prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: loadRunConfig(LAYER_ON).env,
      liveQueryLlm: { callCap: 50, apiKey: STUB_KEY, callsPath, languageModelForTests: () => stub.model },
    });
    const deps = await import('../../src/lib/rag/deps.ts');
    const traces: Trace[] = [];
    try {
      assert.ok(prepared.liveQueryLlm, 'the live client is on the session');
      assert.equal(prepared.fakeQueryLlm, undefined, 'the fake is not built');
      assert.equal(deps.getRagDeps().queryLlm(), prepared.liveQueryLlm, 'the pipeline reads the live client');
      assert.equal(prepared.liveQueryLlm.model, 'openai/gpt-4.1-nano');

      const byId = new Map(golden().map((item) => [item.id, item]));
      for (const id of ['en-multi-turn-001', 'en-compound-005', 'en-general-001']) {
        const item = byId.get(id);
        assert.ok(item, id);
        const req = new NextRequest('http://localhost/api/internal/rag/run', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
          body: JSON.stringify({ schema_version: 1, query: item.question, conversation: item.conversation, rag_mode: 'strict', item_id: item.id }),
        });
        const res = await prepared.POST(req);
        assert.equal(res.status, 200, id);
        traces.push({ ...((await res.json()) as Trace), item_id: id });
      }
    } finally {
      await prepared.close();
    }
    const restored = deps.getRagDeps().queryLlm();
    assert.equal('live' in restored, false, 'close() restores the previous client');
    assert.equal('calls' in restored, false, 'close() leaves no fake behind');

    for (const trace of traces) assert.ok(trace.query_plan, `${trace.item_id} carries a query plan`);
    const gates = new Map(traces.map((trace) => [trace.item_id, trace.query_plan?.gate.transforms ?? []]));
    assert.ok(gates.get('en-multi-turn-001')?.includes('condense_history'), 'the follow-up routes condense');
    assert.ok(gates.get('en-compound-005')?.includes('decompose'), 'the compound question routes decompose');
    assert.deepEqual(gates.get('en-general-001'), [], 'the simple question routes no transform');

    const lines = fs
      .readFileSync(callsPath, 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    assert.equal(lines.length, stub.calls(), 'one record line per model call');
    const ok = lines.filter((line) => line.outcome === 'ok');
    assert.ok(ok.length >= 2, `expected at least two ok calls, got ${ok.length}`);
    for (const line of lines) assert.deepEqual(Object.keys(line).sort(), RECORD_KEYS);
    for (const line of ok) {
      assert.equal(line.input_tokens, 11);
      assert.equal(line.output_tokens, 7);
      assert.equal(line.model, 'openai/gpt-4.1-nano');
      assert.equal(typeof line.wall_ms, 'number');
    }
    assert.ok(new Set(lines.map((line) => line.transform)).has('condense'));
    assert.ok(new Set(lines.map((line) => line.transform)).has('decompose'));
    assert.deepEqual(
      lines.map((line) => line.seq),
      lines.map((_line, index) => index + 1),
    );
    assert.equal(fs.readFileSync(callsPath, 'utf8').includes(STUB_KEY), false, 'the key is never written');
  });
});

function writeGolden(dir: string, ids: string[]): string {
  const byId = new Map(golden().map((item) => [item.id, item]));
  const file = path.join(dir, 'golden.jsonl');
  fs.writeFileSync(file, ids.map((id) => JSON.stringify(byId.get(id))).join('\n') + '\n');
  return file;
}

describe('runEval refusals for the live query LLM', () => {
  const common = () => {
    const dir = makeTmpDir();
    return {
      goldenPath: writeGolden(dir, ['en-general-001']),
      corpusDir: CORPUS_DIR,
      outDir: path.join(dir, 'out'),
      deploymentMode: 'single-tenant' as const,
      runConfig: loadRunConfig(LAYER_ON),
    };
  };

  test('with CI set and no stub model it throws before the session is prepared', async () => {
    const previous = process.env.CI;
    process.env.CI = 'true';
    try {
      const options = common();
      await assert.rejects(runEval({ ...options, liveQueryLlm: { callCap: 5 } }), /CI/);
      assert.equal(fs.existsSync(options.outDir), false, 'nothing was written');
    } finally {
      if (previous === undefined) delete process.env.CI;
      else process.env.CI = previous;
    }
  });

  test('it is refused with --base-url, cache pairs and a retained session', async () => {
    const model = stubQueryModel().model;
    const live = { callCap: 5, languageModelForTests: () => model };
    const runConfig = loadRunConfig(LAYER_ON);
    await assert.rejects(runEval({ ...common(), runConfig: { ...runConfig, env: {} }, baseUrl: 'https://app.example.invalid', liveQueryLlm: live }), RunConfigError);
    await assert.rejects(runEval({ ...common(), cachePairs: true, liveQueryLlm: live }), RunConfigError);
    await assert.rejects(runEval({ ...common(), runConfig: { ...runConfig, env: {} }, retainInProcess: {} as never, liveQueryLlm: live }), RunConfigError);
  });

  test('the effective configuration must turn the layer on under v2 and use the native framework', () => {
    assert.equal(liveQueryLlmConfigRefusal({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_FRAMEWORK: 'llamaindex' }), null);
    assert.equal(liveQueryLlmConfigRefusal({ RAG_PIPELINE: 'v2' }, { queryLayer: true }), null);
    assert.match(liveQueryLlmConfigRefusal({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'false' }) ?? '', /query layer/);
    assert.match(liveQueryLlmConfigRefusal({ RAG_PIPELINE: 'legacy', RAG_QUERY_LAYER: 'true' }) ?? '', /query layer/);
    assert.match(liveQueryLlmConfigRefusal({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_FRAMEWORK: 'langchain' }) ?? '', /langchain/);
  });
});

describe('stale run files in a reused out directory (review WR-04)', () => {
  const NAMED = ['report.json', 'gate.json', 'traces.jsonl', 'query-llm-calls.jsonl', 'query-llm-usage.json'];

  test('clearStaleRunFiles removes only the named files and never a directory or another file', () => {
    assert.deepEqual([...STALE_RUN_FILES], NAMED);
    const dir = makeTmpDir();
    for (const name of NAMED) fs.writeFileSync(path.join(dir, name), 'stale');
    for (const name of ['run.json', 'harness.log', 'report.md', 'gate.md', 'golden.merged.jsonl', 'notes.txt']) fs.writeFileSync(path.join(dir, name), 'keep');
    fs.mkdirSync(path.join(dir, 'baseline'));
    fs.writeFileSync(path.join(dir, 'baseline', 'report.json'), 'keep');
    clearStaleRunFiles(dir);
    for (const name of NAMED) assert.equal(fs.existsSync(path.join(dir, name)), false, `${name} removed`);
    assert.deepEqual(fs.readdirSync(dir).sort(), ['baseline', 'gate.md', 'golden.merged.jsonl', 'harness.log', 'notes.txt', 'report.md', 'run.json']);
    assert.equal(fs.readFileSync(path.join(dir, 'baseline', 'report.json'), 'utf8'), 'keep', 'a nested report stays');

    const odd = makeTmpDir();
    fs.mkdirSync(path.join(odd, 'report.json'));
    fs.writeFileSync(path.join(odd, 'report.json', 'inner.txt'), 'keep');
    clearStaleRunFiles(odd);
    assert.equal(fs.statSync(path.join(odd, 'report.json')).isDirectory(), true, 'a directory of a named file stays');
    assert.equal(fs.existsSync(path.join(odd, 'report.json', 'inner.txt')), true);
    clearStaleRunFiles(path.join(odd, 'missing'));
  });

  test('a run without the live option removes a stale usage and calls file before it starts', async () => {
    const dir = makeTmpDir();
    const outDir = path.join(dir, 'out');
    fs.mkdirSync(outDir);
    for (const name of NAMED) fs.writeFileSync(path.join(outDir, name), 'stale');
    fs.writeFileSync(path.join(outDir, 'notes.txt'), 'keep');
    const previous = process.env.RAG_EVAL_SECRET;
    delete process.env.RAG_EVAL_SECRET;
    try {
      // The --base-url run stops on the missing secret before any request is sent; the out directory is prepared by then.
      await assert.rejects(
        runEval({
          goldenPath: writeGolden(dir, ['en-general-001']),
          corpusDir: CORPUS_DIR,
          outDir,
          deploymentMode: 'single-tenant',
          baseUrl: 'https://app.example.invalid',
        }),
        /RAG_EVAL_SECRET|base/i,
      );
    } finally {
      if (previous !== undefined) process.env.RAG_EVAL_SECRET = previous;
    }
    for (const name of ['report.json', 'gate.json', 'query-llm-calls.jsonl', 'query-llm-usage.json']) {
      assert.equal(fs.existsSync(path.join(outDir, name)), false, `${name} removed`);
    }
    assert.equal(fs.readFileSync(path.join(outDir, 'traces.jsonl'), 'utf8'), '', 'traces start empty');
    assert.equal(fs.readFileSync(path.join(outDir, 'notes.txt'), 'utf8'), 'keep');
  });
});

describe('a live run that reaches its cap (child process, stub model)', () => {
  test('cap 1 stops after the item in flight, writes the usage block with cap_reached and no report', () => {
    const dir = makeTmpDir();
    const outDir = path.join(dir, 'out');
    const resultFile = path.join(dir, 'result.json');
    const goldenPath = writeGolden(dir, ['en-compound-005', 'en-multi-turn-001', 'en-general-001']);
    fs.mkdirSync(outDir);
    fs.writeFileSync(path.join(outDir, 'report.json'), '{"stale": "fixture report of an earlier run"}');
    fs.writeFileSync(path.join(outDir, 'gate.json'), '{"stale": "fixture gate of an earlier run"}');
    const child = spawnSync(process.execPath, ['--import', 'tsx', 'tests/helpers/live-query-llm-run.mts', goldenPath, outDir, '1', resultFile], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 600_000,
      env: { ...process.env, CI: '', OPENROUTER_API_KEY: STUB_KEY },
    });
    assert.equal(child.status, 0, child.stderr.slice(-2000));
    const result = JSON.parse(fs.readFileSync(resultFile, 'utf8')) as { liveQueryLlmStop: string | null };
    assert.equal(result.liveQueryLlmStop, 'cap_reached');
    const usage = JSON.parse(fs.readFileSync(path.join(outDir, 'query-llm-usage.json'), 'utf8')) as Record<string, unknown>;
    assert.equal(usage.stop, 'cap_reached');
    assert.equal(usage.cap, 1);
    assert.equal(usage.calls, 1);
    assert.equal(usage.estimated_usd, 'not_provided');
    const traces = fs.readFileSync(path.join(outDir, 'traces.jsonl'), 'utf8').split('\n').filter((line) => line.trim() !== '');
    assert.ok(traces.length < 3, `the run stopped early (${traces.length} traces)`);
    assert.equal(fs.existsSync(path.join(outDir, 'report.json')), false, 'no report.json, not even an earlier run\'s');
    assert.equal(fs.existsSync(path.join(outDir, 'gate.json')), false, 'no gate.json of an earlier run');
    const lines = fs.readFileSync(path.join(outDir, 'query-llm-calls.jsonl'), 'utf8').split('\n').filter((line) => line.trim() !== '');
    assert.equal(lines.filter((line) => (JSON.parse(line) as { outcome: string }).outcome === 'capped').length >= 1, true);
    for (const file of ['query-llm-calls.jsonl', 'query-llm-usage.json', 'harness.log']) {
      assert.equal(fs.readFileSync(path.join(outDir, file), 'utf8').includes(STUB_KEY), false, `${file} holds no key`);
    }
  });
});

/** Every CLI case refuses before a model could be reached; the dead proxy makes any slip fail closed. */
function smoke(args: string[], env: Record<string, string | undefined> = {}): { status: number | null; stdout: string; stderr: string; outDir: string } {
  const dir = makeTmpDir();
  const outDir = path.join(dir, 'out');
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'eval/harness/run-smoke.mts', ...args, '--out', outDir], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 120_000,
    env: {
      ...process.env,
      CI: '',
      OPENROUTER_API_KEY: '',
      NODE_USE_ENV_PROXY: '1',
      HTTPS_PROXY: 'http://127.0.0.1:9',
      https_proxy: 'http://127.0.0.1:9',
      ...env,
    },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, outDir };
}

describe('npm run test-rag --live-query-llm refusals (exit 2, nothing run)', () => {
  const base = ['--run-config', LAYER_ON, '--live-query-llm', '--live-query-llm-cap', '5'];
  const cases: Array<[string, string[], Record<string, string | undefined>?]> = [
    ['with --base-url', [...base, '--base-url', 'https://app.example.invalid']],
    ['with CI set', base, { CI: 'true' }],
    ['with --baseline', [...base, '--baseline', 'eval/baselines/fixture-baseline.json']],
    ['with --cache-pairs', [...base, '--cache-pairs']],
    ['with --phase52', ['--live-query-llm', '--live-query-llm-cap', '5', '--phase52']],
    ['without --live-query-llm-cap', ['--run-config', LAYER_ON, '--live-query-llm']],
    ['with cap 0', ['--run-config', LAYER_ON, '--live-query-llm', '--live-query-llm-cap', '0']],
    ['with cap 5001', ['--run-config', LAYER_ON, '--live-query-llm', '--live-query-llm-cap', '5001']],
    ['with cap abc', ['--run-config', LAYER_ON, '--live-query-llm', '--live-query-llm-cap', 'abc']],
    ['--live-query-llm-cap without the flag', ['--run-config', LAYER_ON, '--live-query-llm-cap', '10']],
    ['with a run config that leaves the layer off', ['--run-config', LAYER_OFF, '--live-query-llm', '--live-query-llm-cap', '5']],
    ['with RAG_QUERY_FRAMEWORK=langchain', ['--run-config', LANGCHAIN, '--live-query-llm', '--live-query-llm-cap', '5']],
  ];
  for (const [name, args, env] of cases) {
    test(name, () => {
      const result = smoke(args, env);
      assert.equal(result.status, 2, `${name}: ${result.stderr.slice(-1000)}`);
      assert.equal(fs.existsSync(result.outDir), false, `${name}: no out directory`);
      assert.match(result.stderr, /live-query-llm|live query-LLM|query layer|langchain|CI/, name);
    });
  }

  test('the proxy notice is printed once, names NODE_USE_ENV_PROXY=1 and holds no value', () => {
    const proxy = 'http://proxy-user:proxy-secret@proxy.example.invalid:3128';
    const result = smoke(['--run-config', LAYER_OFF, '--live-query-llm', '--live-query-llm-cap', '5'], {
      NODE_USE_ENV_PROXY: undefined,
      HTTPS_PROXY: proxy,
      https_proxy: undefined,
    });
    assert.equal(result.status, 2);
    const output = `${result.stdout}\n${result.stderr}`;
    assert.equal(output.split('NODE_USE_ENV_PROXY=1').length - 1, 1, output);
    assert.equal(output.includes('proxy-secret'), false);
    assert.equal(output.includes('proxy.example.invalid'), false);

    const quiet = smoke(['--run-config', LAYER_OFF, '--live-query-llm', '--live-query-llm-cap', '5']);
    assert.equal(quiet.status, 2);
    assert.equal(`${quiet.stdout}\n${quiet.stderr}`.includes('NODE_USE_ENV_PROXY=1'), false);
  });
});

describe('run_config_hash marks a live query-LLM run (never a baseline)', () => {
  const parts: RunConfigHashParts = {
    effectiveConfigHash: 'e'.repeat(64),
    embedder: { id: 'fixture-ngram', version: '3', source_sha256: 's'.repeat(64) },
    corpusSha256: 'c'.repeat(64),
    goldenSha256: 'g'.repeat(64),
    goldenFilter: { review_statuses: ['approved'], gate_split: 'dev' },
    sqlSha256: { 'setup.sql': 'q'.repeat(64) },
    requestOptions: { max_results: null, organization_id: null, user_id: null, embedding_profile: null },
    deploymentMode: 'single-tenant',
    runConfig: { name: 'query-layer-llamaindex', env: { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' }, overrides: null },
    envOverlay: undefined,
    backendSnapshot: { backend: 'pgvector' },
  };

  test('a run without the option hashes exactly the pre-plan input; a live run adds query_llm with the model', () => {
    const before = {
      effective_config_hash: parts.effectiveConfigHash,
      embedder: parts.embedder,
      corpus_sha256: parts.corpusSha256,
      golden_sha256: parts.goldenSha256,
      golden_filter: parts.goldenFilter,
      sql_sha256: parts.sqlSha256,
      request_options: parts.requestOptions,
      deployment_mode: parts.deploymentMode,
      run_config: parts.runConfig,
    };
    for (const input of [runConfigHashInput(parts), runConfigHashInput({ ...parts, liveQueryLlmModel: null })]) {
      assert.deepEqual(input, before);
      assert.equal('query_llm' in input, false);
    }
    const live = runConfigHashInput({ ...parts, liveQueryLlmModel: 'openai/gpt-4.1-nano' });
    assert.deepEqual(live, { ...before, query_llm: { mode: 'live', model: 'openai/gpt-4.1-nano' } });
    assert.notEqual(runConfigHashOf(live), runConfigHashOf(before));
  });

  test('two live runs that differ only in the model id have different hashes', () => {
    const a = runConfigHashOf(runConfigHashInput({ ...parts, liveQueryLlmModel: 'openai/gpt-4.1-nano' }));
    const b = runConfigHashOf(runConfigHashInput({ ...parts, liveQueryLlmModel: 'openai/gpt-4.1-mini' }));
    assert.notEqual(a, b);
  });
});
