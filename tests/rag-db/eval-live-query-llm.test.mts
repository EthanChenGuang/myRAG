import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NextRequest } from 'next/server';
import { MockLanguageModelV3 } from 'ai/test';
import type { LanguageModel } from 'ai';
import { GoldenItemSchema, type GoldenItem } from '../../src/lib/rag-eval/contracts.generated.ts';
import { prepareInProcessEval } from '../../eval/harness/run-eval.mts';
import { loadRunConfig } from '../../eval/harness/run-config.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const LAYER_ON = path.join(REPO_ROOT, 'eval/config/runs/query-layer-llamaindex.json');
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
