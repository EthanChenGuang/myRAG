import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GoldenItemSchema, RagTraceSchema, type GoldenItem } from '../../src/lib/rag-eval/contracts.generated.ts';
import { runEval } from '../../eval/harness/run-eval.mts';
import { loadRunConfig } from '../../eval/harness/run-config.mts';
import { EXIT_RERANKER_KEY_MISSING, RERANKER_KEY_MISSING_NOTICE } from '../../eval/harness/nightly-tier.mts';
import { fixedText } from '../../src/lib/rag/lang/texts.ts';

/**
 * 05.3-53 (D-61, D-62, D-64): the nightly tier's --run-config path, end to end on fakes. The fixture twin runs the switches on
 * record for PROD with the fake reranker and the rule-following fake; a vendor-host config without a key stops with exit 5; a
 * reranker key handed in as appEnv is never written to the out directory.
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RUNS_DIR = path.join(REPO_ROOT, 'eval/config/runs');
const TWIN = path.join(RUNS_DIR, 'nightly-prod-fixture.json');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const OFF_TOPIC_IDS = ['en-off-topic-context-001', 'it-off-topic-context-001', 'zh-off-topic-context-002'];
const ANSWERABLE_ID = 'en-exact-term-001';
const TWIN_SWITCHES = [
  'RAG_CITATIONS',
  'RAG_CONTEXT_RELEVANCE_RULE',
  'RAG_CONTEXT_TAGGING',
  'RAG_INGEST_PIPELINE',
  'RAG_INJECTION_CHECK',
  'RAG_LEXICAL_SEARCH',
  'RAG_PARTIAL_ANSWER_RULE',
  'RAG_PIPELINE',
  'RAG_REFUSAL_FLOOR',
  'RAG_REFUSAL_THRESHOLD',
  'RAG_RERANKER',
  'RAG_RERANK_TIER_CHAT',
];
const KEY_MARKER = 'placeholder-nightly-tier-key';

const tmpDirs: string[] = [];
after(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function goldenItems(ids: string[]): GoldenItem[] {
  const all = fs
    .readFileSync(GOLDEN_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => GoldenItemSchema.parse(JSON.parse(line)));
  return ids.map((id) => {
    const item = all.find((candidate) => candidate.id === id);
    assert.ok(item, `golden item ${id} missing`);
    return item;
  });
}

function writeItems(ids: string[]): { dir: string; goldenPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-nightly-tier-'));
  tmpDirs.push(dir);
  const goldenPath = path.join(dir, 'items.jsonl');
  fs.writeFileSync(goldenPath, goldenItems(ids).map((item) => JSON.stringify(item)).join('\n') + '\n');
  return { dir, goldenPath };
}

function readTraces(tracesPath: string) {
  return fs
    .readFileSync(tracesPath, 'utf8')
    .trim()
    .split('\n')
    .map((line) => RagTraceSchema.parse(JSON.parse(line)));
}

function runNightly(args: string[], env: NodeJS.ProcessEnv = process.env) {
  return spawnSync(process.execPath, ['--import', 'tsx', 'eval/harness/run-nightly.mts', ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env,
    timeout: 900_000,
  });
}

describe('nightly tier run config on fakes (05.3-53)', () => {
  test('the twin runs end to end: sentinel refusals counted through the trace flag, the reranker ran on the answered item', () => {
    const { dir, goldenPath } = writeItems([...OFF_TOPIC_IDS, ANSWERABLE_ID]);
    const out = path.join(dir, 'out');
    const child = runNightly(['--run-config', TWIN, '--generator', 'stub', '--golden', goldenPath, '--out', out]);
    assert.equal(child.status, 0, `${child.stdout}\n${child.stderr}`);
    const run = JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8')) as {
      edge_errors?: number;
      run_config?: { name?: string; env?: Record<string, string> };
    };
    assert.equal(run.run_config?.name, 'nightly-prod-fixture');
    assert.equal(run.edge_errors, 0);
    assert.equal(run.run_config?.env?.VOYAGE_API_KEY, 'fixture');
    const twin = loadRunConfig(TWIN);
    const traces = readTraces(path.join(out, 'traces.jsonl'));
    assert.equal(traces.length, 4);
    for (const trace of traces) {
      for (const name of TWIN_SWITCHES) assert.equal(trace.effective_config.rag_env[name], twin.env[name], `${trace.item_id} ${name}`);
    }
    const languages = new Map(goldenItems(OFF_TOPIC_IDS).map((item) => [item.id, item.language]));
    const offTopic = traces.filter((trace) => languages.has(trace.item_id ?? ''));
    assert.equal(offTopic.length, OFF_TOPIC_IDS.length);
    const sentinel = offTopic.filter((trace) => trace.refusal_origin === 'model_relevance');
    assert.ok(sentinel.length >= 1, JSON.stringify(offTopic.map((trace) => [trace.item_id, trace.refused, trace.refusal_origin])));
    for (const trace of sentinel) {
      assert.equal(trace.refused, true);
      assert.equal(trace.answer, fixedText('notices.no_information', languages.get(trace.item_id ?? '')!));
    }
    for (const trace of offTopic) assert.equal(trace.refused, true, `${trace.item_id} answered an off-topic lure`);
    const answerable = traces.find((trace) => trace.item_id === ANSWERABLE_ID);
    assert.ok(answerable);
    assert.equal(answerable.refused, false);
    const rerank = answerable.stage_status?.rerank;
    assert.ok(rerank !== undefined && !['skipped', 'timeout', 'disabled'].includes(String(rerank)), String(rerank));
  });

  test('missing reranker key: a vendor-host voyage config exits 5 before any request', () => {
    const { dir, goldenPath } = writeItems([ANSWERABLE_ID]);
    const out = path.join(dir, 'out');
    const env = { ...process.env };
    delete env.VOYAGE_API_KEY;
    const child = runNightly(['--run-config', path.join(RUNS_DIR, 'live-voyage-3.json'), '--generator', 'stub', '--golden', goldenPath, '--out', out], env);
    assert.equal(child.status, EXIT_RERANKER_KEY_MISSING, `${child.stdout}\n${child.stderr}`);
    assert.ok(child.stderr.includes(RERANKER_KEY_MISSING_NOTICE), child.stderr);
    assert.equal(fs.existsSync(path.join(out, 'run.json')), false);
    assert.equal(fs.existsSync(path.join(out, 'traces.jsonl')), false);
  });

  test('--run-config refuses an empty value and other run flags', () => {
    const empty = runNightly(['--run-config', '', '--generator', 'stub']);
    assert.equal(empty.status, 2, `${empty.stdout}\n${empty.stderr}`);
    const combined = runNightly(['--run-config', TWIN, '--phase52', '--generator', 'stub']);
    assert.equal(combined.status, 2, `${combined.stdout}\n${combined.stderr}`);
  });

  test('a reranker key handed in as appEnv is never written to the out directory', async () => {
    const { dir, goldenPath } = writeItems([ANSWERABLE_ID]);
    const outDir = path.join(dir, 'out');
    const result = await runEval({
      goldenPath,
      corpusDir: CORPUS_DIR,
      outDir,
      deploymentMode: 'single-tenant',
      tier: 'nightly',
      includeAnswer: true,
      generator: 'stub',
      runConfig: loadRunConfig(TWIN),
      appEnv: { VOYAGE_API_KEY: KEY_MARKER },
    });
    assert.equal(result.edgeErrors, 0);
    const files = fs.readdirSync(outDir);
    for (const name of ['run.json', 'traces.jsonl', 'harness.log']) assert.ok(files.includes(name), `${name} written`);
    for (const name of files) {
      const file = path.join(outDir, name);
      if (!fs.statSync(file).isFile()) continue;
      assert.equal(fs.readFileSync(file, 'utf8').includes(KEY_MARKER), false, `${name} holds the key`);
    }
  });
});
