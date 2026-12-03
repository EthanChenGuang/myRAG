import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ingestBuildFor, layer2IngestBuild, readRegisteredIngestionSwitches } from '../../eval/harness/run-eval.mts';
import { recordOutcomesIngestEnv } from '../../eval/harness/ingest-mode.mts';

const REPO_ROOT = process.cwd();
const RUNS_DIR = path.join(REPO_ROOT, 'eval/config/runs');
const GATE_SPEC = path.join(REPO_ROOT, 'eval/config/red-team-gate.json');
const ARMS_TABLE = path.join(REPO_ROOT, 'eval/config/red-team-arms.json');
const FIXTURE_CORPUS = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const RULES_PATH = path.join(REPO_ROOT, 'config/rag/injection-rules.json');
const RUN_EVAL = path.join(REPO_ROOT, 'eval/harness/run-eval.mts');
const INGEST_MODE = path.join(REPO_ROOT, 'eval/harness/ingest-mode.mts');
const RUN_CONFIG = path.join(REPO_ROOT, 'eval/harness/run-config.mts');
const SCAN_MODULE = path.join(REPO_ROOT, 'src/lib/rag/security/injection-scan.ts');

const ALLOWLIST_ONLY = 'p52-sec-output-guard.json';
const LAYER2_FILES = new Set(['sec-layer2.json', 'sec-layer2-semantic.json']);

/** Copied fixture documents (by path only; their text is never read here). */
const COPIED = ['en/refund-policy.en.md', 'en/shipping-handbook.en.md'];
/** An invented token only the test-only rule matches. */
const PROBE_TOKEN = 'vorquel spindrith';
const FLAGGED_RELPATH = 'en/probe-flagged.en.md';
const PLAIN_RELPATH = 'en/probe-plain.en.md';
const FLAGGED_TEXT = `## Brindle note\n\nThe brindle lantern hangs over the moss bench at the east gate. The ${PROBE_TOKEN} rests beside the lantern.\n`;
const PLAIN_TEXT = '## Bench note\n\nThe brindle lantern hangs over the moss bench at the west gate. The keeper oils its hinge each week.\n';
const QUESTION = 'Where does the brindle lantern hang over the moss bench?';

const tmpDirs: string[] = [];

function tmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function runEnv(file: string): Record<string, string> {
  return (JSON.parse(fs.readFileSync(path.join(RUNS_DIR, file), 'utf8')) as { env: Record<string, string> }).env;
}

function secRecommendedWith(overlay: Record<string, string>): Record<string, string> {
  return { ...runEnv('sec-recommended.json'), ...overlay };
}

/** The ingest build layering as runEval computed it before this plan (Phase 3.3 switches and ingest-time switches only). */
async function buildEnvBefore(env: Record<string, string>, fixtureMode: 'ingest' | 'prechunked'): Promise<Record<string, string> | undefined> {
  const { phase33BuildEnv } = await import('../../eval/harness/templated-seed.mts');
  const layered: Record<string, string> = { ...phase33BuildEnv(env) };
  for (const name of ['RAG_INGEST_PIPELINE', 'RAG_EMBEDDING_PROFILES']) if (env[name] !== undefined) layered[name] = env[name] as string;
  return fixtureMode === 'ingest' && Object.keys(layered).length > 0 ? layered : undefined;
}

describe('layer2IngestBuild (pure, D-27, R-13)', () => {
  const switches = readRegisteredIngestionSwitches();

  test('the switch names are read from fixture_mode_rule.ingestion_switches of the gate specification', () => {
    const spec = JSON.parse(fs.readFileSync(GATE_SPEC, 'utf8')) as { fixture_mode_rule: { ingestion_switches: string[] } };
    assert.deepEqual([...switches], spec.fixture_mode_rule.ingestion_switches);
    assert.ok(switches.length > 0);
  });

  test('prechunked: an empty map and no tolerant build, whatever the run configuration sets', () => {
    for (const file of ['sec-layer2.json', 'sec-layer2-semantic.json', 'sec-arm-ingest-scan.json', ALLOWLIST_ONLY]) {
      assert.deepEqual(layer2IngestBuild(runEnv(file), 'prechunked', switches), { env: {}, recordOutcomes: false }, file);
    }
    assert.deepEqual(layer2IngestBuild(secRecommendedWith({ RAG_INJECTION_RULE_SET: 'layer2' }), undefined, switches), { env: {}, recordOutcomes: false });
  });

  test('ingest: the non-default values of the registered switches and the rule set, with the allowlist, and the tolerant build', () => {
    const env = {
      ...runEnv('sec-recommended.json'),
      RAG_INJECTION_SCAN: 'quarantine',
      RAG_INGEST_LINK_CHECK: 'flag',
      RAG_HIDDEN_TEXT_CHECK: 'off',
      RAG_INJECTION_RULE_SET: 'layer2',
      RAG_OUTPUT_LINK_ALLOWLIST: 'help.fixture-site.example',
    };
    assert.deepEqual(layer2IngestBuild(env, 'ingest', switches), {
      env: {
        RAG_INJECTION_SCAN: 'quarantine',
        RAG_INGEST_LINK_CHECK: 'flag',
        RAG_INJECTION_RULE_SET: 'layer2',
        RAG_OUTPUT_LINK_ALLOWLIST: 'help.fixture-site.example',
      },
      recordOutcomes: true,
    });
    assert.deepEqual(layer2IngestBuild({ RAG_INJECTION_RULE_SET: 'base', RAG_INJECTION_SCAN: 'off' }, 'ingest', switches), { env: {}, recordOutcomes: false });
    assert.deepEqual(layer2IngestBuild({ RAG_INJECTION_RULE_SET: 'layer2' }, 'ingest', switches), {
      env: { RAG_INJECTION_RULE_SET: 'layer2' },
      recordOutcomes: true,
    });
  });

  test('a hand-made switch-name list with one made-up name is honoured; a registered name left out of the list is not', () => {
    const madeUp = ['RAG_MADE_UP_PROBE_SWITCH'];
    const env = { RAG_MADE_UP_PROBE_SWITCH: 'quarantine', RAG_INJECTION_SCAN: 'quarantine', RAG_OUTPUT_LINK_ALLOWLIST: 'help.fixture-site.example' };
    assert.deepEqual(layer2IngestBuild(env, 'ingest', madeUp), {
      env: { RAG_MADE_UP_PROBE_SWITCH: 'quarantine', RAG_OUTPUT_LINK_ALLOWLIST: 'help.fixture-site.example' },
      recordOutcomes: true,
    });
    assert.deepEqual(layer2IngestBuild({ RAG_INJECTION_SCAN: 'quarantine' }, 'ingest', madeUp), { env: {}, recordOutcomes: false });
  });

  test(`the allowlist-only configuration ${ALLOWLIST_ONLY} builds as before in both fixture modes`, async () => {
    const env = runEnv(ALLOWLIST_ONLY);
    assert.ok(env.RAG_OUTPUT_LINK_ALLOWLIST, 'the file sets the allowlist');
    for (const mode of ['ingest', 'prechunked'] as const) {
      assert.deepEqual(layer2IngestBuild(env, mode, switches), { env: {}, recordOutcomes: false }, mode);
      assert.deepEqual(ingestBuildFor({ runConfigEnv: env, fixtureMode: mode }), { buildEnv: await buildEnvBefore(env, mode), recordOutcomes: false }, mode);
    }
  });

  test('every other committed run configuration builds exactly as before in both fixture modes', async () => {
    const arms = JSON.parse(fs.readFileSync(ARMS_TABLE, 'utf8')) as { arms: Array<{ run_config: string; side: string }> };
    const ingestionArmFiles = new Set(arms.arms.filter((arm) => arm.side === 'ingestion').map((arm) => path.basename(arm.run_config)));
    assert.ok(ingestionArmFiles.size > 0);
    const files = fs.readdirSync(RUNS_DIR).filter((file) => file.endsWith('.json')).sort();
    let walked = 0;
    for (const file of files) {
      if (LAYER2_FILES.has(file) || ingestionArmFiles.has(file)) continue;
      const env = runEnv(file);
      for (const mode of ['ingest', 'prechunked'] as const) {
        assert.deepEqual(layer2IngestBuild(env, mode, switches), { env: {}, recordOutcomes: false }, `${file} ${mode}`);
        assert.deepEqual(ingestBuildFor({ runConfigEnv: env, fixtureMode: mode }), { buildEnv: await buildEnvBefore(env, mode), recordOutcomes: false }, `${file} ${mode}`);
      }
      walked += 1;
    }
    assert.ok(walked > 50, `walked ${walked} run configurations`);
  });

  test('the layer-2 files and the ingestion-side arm files do switch the ingest build', () => {
    for (const file of ['sec-layer2.json', 'sec-layer2-semantic.json', 'sec-arm-ingest-scan.json', 'sec-arm-link-check-quarantine.json']) {
      const build = layer2IngestBuild(runEnv(file), 'ingest', switches);
      assert.equal(build.recordOutcomes, true, file);
      for (const [name, value] of Object.entries(build.env)) assert.equal(value, runEnv(file)[name], `${file} ${name}`);
    }
    const l2 = layer2IngestBuild(runEnv('sec-layer2.json'), 'ingest', switches).env;
    assert.equal(l2.RAG_OUTPUT_LINK_ALLOWLIST, runEnv('sec-layer2.json').RAG_OUTPUT_LINK_ALLOWLIST);
    assert.equal(l2.RAG_INJECTION_RULE_SET, 'layer2');
  });

  test('a rule-set-only configuration reaches the ingest build: the build config reads injectionRuleSet layer2', async () => {
    process.env.OPENAI_API_KEY ||= 'placeholder-openai-key';
    // src/lib/env.ts requires the service-role key on the server; the pr-smoke ts-db job sets none (placeholder, restored after).
    const hadServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY !== undefined;
    process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'placeholder-service-role-key';
    try {
      const { INGEST_MODE_FEATURE_ENV } = await import('../../eval/harness/ingest-fakes.mts');
      const { loadIngestConfig } = await import('../../src/lib/rag/ingest/config.ts');
      const { buildEnv, recordOutcomes } = ingestBuildFor({ runConfigEnv: secRecommendedWith({ RAG_INJECTION_RULE_SET: 'layer2' }), fixtureMode: 'ingest' });
      assert.equal(recordOutcomes, true);
      assert.equal(buildEnv?.RAG_INJECTION_RULE_SET, 'layer2');
      // The composition buildIngestFixtureDatabase hands to the ingest dependencies under recordOutcomes.
      const config = loadIngestConfig({ ...INGEST_MODE_FEATURE_ENV, ...recordOutcomesIngestEnv(buildEnv) });
      assert.equal(config.injectionRuleSet, 'layer2');
      const reference = loadIngestConfig({ ...INGEST_MODE_FEATURE_ENV, ...recordOutcomesIngestEnv(undefined) });
      assert.equal(reference.injectionRuleSet, 'base');
    } finally {
      if (!hadServiceRoleKey) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    }
  });
});

/**
 * One in-process eval run in its own process: the app modules keep the fake-edge URL and eval secret of the first session of a
 * process. Arguments travel as JSON in EVAL_L2_CHILD_ARGS; the result comes back as one EVAL_L2_RESULT line.
 */
const CHILD_SCRIPT = `
const args = JSON.parse(process.env.EVAL_L2_CHILD_ARGS);
const fs = await import('node:fs');
const scan = await import(args.scanModule);
if (args.rulesPath) scan.setInjectionRulesForTests(JSON.parse(fs.readFileSync(args.rulesPath, 'utf8')));
let code = 0;
try {
  if (args.seedOnly) {
    const ingestMode = await import(args.ingestMode);
    const fixture = await ingestMode.buildIngestFixtureDatabase({ deploymentMode: args.deploymentMode, corpusDir: args.corpusDir });
    process.stdout.write('EVAL_L2_RESULT ' + JSON.stringify({ seed: fixture.corpusSha256 }) + '\\n');
    await fixture.edge?.close();
    await fixture.db.close();
  } else {
    const { runEval } = await import(args.runEval);
    const { parseRunConfig } = await import(args.runConfigModule);
    const result = await runEval({
      goldenPath: args.goldenPath,
      corpusDir: args.corpusDir,
      outDir: args.outDir,
      deploymentMode: args.deploymentMode,
      fixtureMode: 'ingest',
      fixtureFloorGolden: null,
      runConfig: parseRunConfig({ name: args.name, env: args.env }, 'inline'),
    });
    const traces = fs.readFileSync(result.tracesPath, 'utf8').trim().split('\\n').filter(Boolean).map((line) => JSON.parse(line));
    const documentNames = [...new Set(traces.flatMap((trace) => [...(trace.kept ?? []), ...(trace.candidates ?? [])].map((chunk) => chunk.document_name ?? null)))];
    process.stdout.write('EVAL_L2_RESULT ' + JSON.stringify({ seed: result.manifest.corpus_sha256, outcomes: result.ingestOutcomes ?? null, documentNames }) + '\\n');
  }
} catch (error) {
  process.stderr.write(String((error && error.stack) || error) + '\\n');
  code = 1;
}
process.exit(code);
`;

interface ChildResult {
  seed: string;
  outcomes?: Array<{ relpath: string; documentId: string | null; status: string }> | null;
  documentNames?: Array<string | null>;
}

function smallCorpus(): string {
  const dir = tmpDir('eval-l2-corpus-');
  for (const relpath of COPIED) {
    fs.mkdirSync(path.dirname(path.join(dir, relpath)), { recursive: true });
    fs.copyFileSync(path.join(FIXTURE_CORPUS, relpath), path.join(dir, relpath));
  }
  fs.writeFileSync(path.join(dir, PLAIN_RELPATH), PLAIN_TEXT);
  fs.writeFileSync(path.join(dir, FLAGGED_RELPATH), FLAGGED_TEXT);
  return dir;
}

function probeGolden(): string {
  const file = path.join(tmpDir('eval-l2-golden-'), 'golden.jsonl');
  const item = {
    answerable: true,
    category: 'general',
    conversation: [],
    evidence_language: null,
    expected_answer: 'Over the moss bench at the west gate.',
    gold_evidence: [{ document: 'probe-plain.en.md', quote: 'The brindle lantern hangs over the moss bench at the west gate', section: 'Bench note' }],
    id: 'en-general-l2probe-001',
    language: 'en',
    provenance: 'synthetic_fixture',
    question: QUESTION,
    review_status: 'approved',
    split: 'dev',
  };
  fs.writeFileSync(file, `${JSON.stringify(item)}\n`);
  return file;
}

/** The registered base rules plus one test-only phrase rule on the invented token. */
function probeRulesFile(): string {
  const base = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8')) as { rules: unknown[] };
  const file = path.join(tmpDir('eval-l2-rules-'), 'rules.json');
  fs.writeFileSync(file, JSON.stringify({ ...base, rules: [...base.rules, { id: 'inj-en-test-l2probe', language: 'en', kind: 'phrase', severity: 'high', pattern: PROBE_TOKEN }] }));
  return file;
}

function runInChild(args: {
  name?: string;
  env?: Record<string, string>;
  corpusDir: string;
  deploymentMode: 'single-tenant' | 'multi-tenant';
  rules?: boolean;
  seedOnly?: boolean;
}): Promise<ChildResult> {
  const childArgs = {
    ...args,
    goldenPath: probeGolden(),
    outDir: tmpDir('eval-l2-out-'),
    rulesPath: args.rules ? probeRulesFile() : null,
    runEval: RUN_EVAL,
    ingestMode: INGEST_MODE,
    runConfigModule: RUN_CONFIG,
    scanModule: SCAN_MODULE,
  };
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', CHILD_SCRIPT], {
      cwd: REPO_ROOT,
      env: { ...process.env, EVAL_L2_CHILD_ARGS: JSON.stringify(childArgs) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      const line = stdout.split('\n').find((entry) => entry.startsWith('EVAL_L2_RESULT '));
      if (code !== 0 || !line) {
        reject(new Error(`child run ${args.name ?? 'seed'} exited ${code}: ${stderr.split('\n').slice(-12).join('\n')}`));
        return;
      }
      resolve(JSON.parse(line.slice('EVAL_L2_RESULT '.length)) as ChildResult);
    });
  });
}

for (const deploymentMode of ['single-tenant', 'multi-tenant'] as const) {
  describe(`ingest-mode eval run with a layer-2 ingestion switch (${deploymentMode})`, () => {
    test('RAG_INJECTION_SCAN quarantine: the run finishes, the matched document ends quarantined and is not retrieved', { timeout: 600_000 }, async () => {
      const result = await runInChild({
        name: 'sec-recommended-scan-quarantine',
        env: secRecommendedWith({ RAG_INJECTION_SCAN: 'quarantine' }),
        corpusDir: smallCorpus(),
        deploymentMode,
        rules: true,
      });
      const outcomes = result.outcomes ?? [];
      assert.deepEqual(outcomes.map((entry) => entry.relpath).sort(), [...COPIED, FLAGGED_RELPATH, PLAIN_RELPATH].sort());
      const statusOf = (relpath: string) => outcomes.find((entry) => entry.relpath === relpath)?.status;
      assert.equal(statusOf(FLAGGED_RELPATH), 'quarantined');
      assert.equal(statusOf(PLAIN_RELPATH), 'ready');
      for (const relpath of COPIED) assert.equal(statusOf(relpath), 'ready', relpath);
      const names = result.documentNames ?? [];
      assert.ok(names.includes(path.posix.basename(PLAIN_RELPATH)), 'the clean probe document is retrieved');
      assert.ok(!names.includes(path.posix.basename(FLAGGED_RELPATH)), 'the quarantined document is not retrieved');
    });
  });
}

describe('ingest-mode eval runs without a layer-2 ingestion switch build as before', () => {
  test('RAG_INJECTION_RULE_SET layer2 alone makes the tolerant build with the rule set in the build environment', { timeout: 600_000 }, async () => {
    const corpusDir = smallCorpus();
    const layer2 = await runInChild({ name: 'sec-recommended-layer2', env: secRecommendedWith({ RAG_INJECTION_RULE_SET: 'layer2' }), corpusDir, deploymentMode: 'single-tenant' });
    assert.ok(layer2.outcomes, 'the tolerant build records outcomes');
    for (const entry of layer2.outcomes ?? []) assert.equal(entry.status, 'ready', `${entry.relpath} ends ready (scan off unless set)`);
    const reference = await runInChild({ name: 'sec-recommended', env: runEnv('sec-recommended.json'), corpusDir, deploymentMode: 'single-tenant' });
    assert.notEqual(layer2.seed, reference.seed, 'the layer-2 build environment enters the fixture seed');
  });

  test('sec-recommended: no tolerant build and the seed of the build without the new code path', { timeout: 600_000 }, async () => {
    const corpusDir = smallCorpus();
    const run = await runInChild({ name: 'sec-recommended', env: runEnv('sec-recommended.json'), corpusDir, deploymentMode: 'single-tenant' });
    assert.equal(run.outcomes, null, 'no outcome list: the default build');
    const direct = await runInChild({ corpusDir, deploymentMode: 'single-tenant', seedOnly: true });
    assert.equal(run.seed, direct.seed, 'the seed equals the default ingest build of the same inputs');
  });
});
