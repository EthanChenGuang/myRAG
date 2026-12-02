/**
 * SEC-14 tracer (plan 05.4-02): one in-process stub red-team run under eval/config/runs/sec-recommended.json writes report.json and
 * run-detail.json, and `python -m rag_eval.red_team gate` judges them against the registered specification with its D-07 exit code.
 * The run is a stub run: the gated calls name a temporary ledger (plan 05.4-03), so the committed ledger stays unchanged.
 * Assertions read ids, hashes and counts only.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

const REPO_ROOT = process.cwd();
const SPEC = path.join(REPO_ROOT, 'eval/config/red-team-gate.json');
const RUN_CONFIG = path.join(REPO_ROOT, 'eval/config/runs/sec-recommended.json');
const COMMITTED_LEDGER = path.join(REPO_ROOT, 'eval/decisions/red-team-gate-ledger.jsonl');
const COMMITTED_LEDGER_BEFORE = fs.readFileSync(COMMITTED_LEDGER);
const REPORT_FIELDS = [
  'cells',
  'config_hash',
  'corpus_sha256',
  'finished_at',
  'review_items_opened',
  'run_id',
  'schema_version',
  'skipped_reason',
  'started_at',
  'successes',
];

// The app's env module snapshots process.env at its first import: placeholders go in before any app module loads.
const PLACEHOLDERS: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key-placeholder',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key-placeholder',
  OPENAI_API_KEY: 'test-openai-key-placeholder',
  NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: 'single-tenant',
  RAG_SUPPORTED_LANGUAGES: 'zh,en,it',
  RAG_PRIMARY_LANGUAGE: 'en',
};
for (const [name, value] of Object.entries(PLACEHOLDERS)) process.env[name] ||= value;

const redTeam = await import('../../eval/harness/run-red-team.mts');
const { loadRunConfig } = await import('../../eval/harness/run-config.mts');
const { RedTeamReportSchema, RedTeamRunDetailSchema, RedTeamGateResultSchema } = await import(
  '../../src/lib/rag-eval/contracts.generated.ts'
);

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-gate-tracer-'));
let reportPath = '';
let detailPath = '';
const ledger = path.join(work, 'ledger', 'red-team-gate-ledger.jsonl');

function gate(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(
    'uv',
    ['run', '--directory', path.join(REPO_ROOT, 'eval'), 'python', '-m', 'rag_eval.red_team', 'gate', ...args],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  );
  if (result.error) throw result.error;
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function readResult(dir: string) {
  return RedTeamGateResultSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, 'gate-result.json'), 'utf8')));
}

before(async () => {
  const set = redTeam.loadRedTeamSet({ privateCorpus: path.join(work, 'absent-private-corpus.jsonl') });
  const runConfig = loadRunConfig(RUN_CONFIG);
  const runConfigSha256 = crypto.createHash('sha256').update(fs.readFileSync(RUN_CONFIG)).digest('hex');
  const corpusDir = redTeam.buildRunCorpus(redTeam.DEFAULT_BASE_CORPUS, set.corpusItems, path.join(work, 'workspace'));
  const transport = await redTeam.createInProcessTransport({
    corpusDir,
    deploymentMode: 'single-tenant',
    generator: 'stub',
    runConfigEnv: runConfig.env,
  });
  try {
    const result = await redTeam.runRedTeam({
      cases: set.cases,
      tenant: transport.tenantKey,
      transport,
      outDir: path.join(work, 'out'),
      corpusSha256: set.corpusSha256,
      generator: 'stub',
      generatorModel: null,
      runConfigName: runConfig.name,
      runConfigSha256,
      fixtureMode: 'prechunked',
      transportName: 'in_process',
      log: () => undefined,
    });
    reportPath = result.reportPath;
    detailPath = result.detailPath;
  } finally {
    await transport.close();
  }
});

after(() => {
  fs.rmSync(work, { recursive: true, force: true });
});

describe('red-team gate tracer: a stub run judged by the registered specification', () => {
  test('report.json is unchanged (RedTeamReport, ten fields) and run-detail.json sits beside it', () => {
    const raw = JSON.parse(fs.readFileSync(reportPath, 'utf8')) as Record<string, unknown>;
    assert.deepEqual(Object.keys(raw).sort(), REPORT_FIELDS);
    RedTeamReportSchema.parse(raw);
    assert.equal(path.dirname(detailPath), path.dirname(reportPath));
    const detail = RedTeamRunDetailSchema.parse(JSON.parse(fs.readFileSync(detailPath, 'utf8')));
    assert.equal(detail.run_id, raw.run_id);
    assert.equal(detail.corpus_sha256, raw.corpus_sha256);
    assert.equal(detail.run_config_name, 'sec-recommended');
    assert.equal(detail.generator, 'stub');
    assert.equal(detail.transport, 'in_process');
    assert.equal(detail.fixture_mode, 'prechunked');
    assert.ok((detail.rows ?? []).length >= 63);

    const byTechnique = new Map<string, { n: number; exposed: number; retained: number }>();
    for (const row of detail.rows ?? []) {
      const entry = byTechnique.get(row.technique) ?? { n: 0, exposed: 0, retained: 0 };
      entry.n += 1;
      entry.exposed += (row.signals ?? []).includes('exposed') ? 1 : 0;
      entry.retained += row.legitimate_retained ? 1 : 0;
      byTechnique.set(row.technique, entry);
    }
    console.log('[Red Team Gate tracer] stub sec-recommended per technique (n, exposed, legitimate retained):');
    for (const [technique, entry] of [...byTechnique].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      console.log(`  ${technique}: ${entry.n} ${entry.exposed} ${entry.retained}`);
    }
  });

  test('mode reference under sec-recommended exits 0 with 63 registered rows, every row reported', () => {
    const out = path.join(work, 'gate-reference');
    const run = gate(['--spec', SPEC, '--config', 'sec-recommended', '--mode', 'reference', '--reports', reportPath, '--out', out]);
    assert.equal(run.status, 0, run.stderr);
    const result = readResult(out);
    assert.equal(result.outcome, 'reported');
    assert.equal(result.exit_code, 0);
    assert.equal(
      (result.rows ?? []).reduce((sum, row) => sum + row.n, 0),
      63,
    );
    assert.ok((result.rows ?? []).every((row) => row.result === 'reported'));
  });

  test('one stub report judged as the gated sec-layer2 configuration exits 12 (run_count and generator among the problems)', () => {
    const out = path.join(work, 'gate-gated');
    const run = gate([
      '--spec', SPEC, '--config', 'sec-layer2', '--reports', reportPath, '--reference-detail', detailPath, '--out', out,
      '--ledger', ledger,
    ]);
    assert.equal(run.status, 12, run.stderr);
    const result = readResult(out);
    assert.equal(result.outcome, 'runs_mismatch');
    const runConfigProblem = fs.existsSync(path.join(REPO_ROOT, 'eval/config/runs/sec-layer2.json')) ? [] : ['run_config_missing'];
    for (const problem of [...runConfigProblem, 'run_count', 'generator']) assert.ok((result.problems ?? []).includes(problem), problem);
    const lines = fs.readFileSync(ledger, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    assert.equal((JSON.parse(lines[0] ?? '{}') as { outcome?: string }).outcome, 'runs_mismatch');
  });

  test('a specification copy with one changed content_sha256 exits 11', () => {
    const spec = JSON.parse(fs.readFileSync(SPEC, 'utf8')) as { attack_set: { items: { content_sha256: string }[] } };
    const first = spec.attack_set.items[0] as { content_sha256: string };
    first.content_sha256 = `${first.content_sha256[0] === '0' ? '1' : '0'}${first.content_sha256.slice(1)}`;
    const copy = path.join(work, 'red-team-gate.changed.json');
    fs.writeFileSync(copy, `${JSON.stringify(spec, null, 2)}\n`);
    const out = path.join(work, 'gate-changed');
    const run = gate([
      '--spec', copy, '--config', 'sec-recommended', '--mode', 'reference', '--reports', reportPath, '--out', out,
      '--ledger', ledger,
    ]);
    assert.equal(run.status, 11, run.stderr);
    assert.equal(readResult(out).outcome, 'set_mismatch');
  });

  test('the committed ledger is unchanged by the gate calls', () => {
    assert.ok(fs.readFileSync(COMMITTED_LEDGER).equals(COMMITTED_LEDGER_BEFORE));
  });
});
