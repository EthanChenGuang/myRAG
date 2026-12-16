import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENTRY_POINTS,
  ENVIRONMENTS,
  MODES,
  OFF_INPUT_KINDS,
  REFERENCE_STAGES,
  SIDE_CHANNEL_KEYS,
  UPLOAD_PIPELINES,
  canonical,
  inputHashes,
  phaseMarkersIn,
  runLegChild,
  runObserveChild,
  runUploadChild,
  verifyReference,
  type ProbeEntry,
  type ProbeLeg,
  type ProbeReference,
  type ProbeUploadLeg,
} from './phase9-defaults-probe.mts';

// Phase 9 defaults-equal proof (plan 09-04; CAP-10; D-19, D-28, D-40; rules G9-OFF-2 to G9-OFF-5).
//
// The reference, tests/rag-e2e/defaults-equal-phase9.reference.json, holds what the eval, chat, embed and voice-rag entry points, the
// retrieval configuration hash, the four off inputs (a chat and an embed body with retrievalFilters.asOf, two eval run requests whose
// retrieval_filters carry as_of), a manifest whose rows carry effective_from, effective_to or version_label, and an upload with those
// three form fields returned before this phase, under the default environment and under eval/config/runs/v2-default.json, in both
// deployment modes. It was recorded by tests/rag-e2e/phase9-defaults-probe.mts in a detached worktree of a commit without any file of
// this phase whose fixture inputs equal HEAD's, and it names that commit (recorded_at_commit). It is never recorded at HEAD:
// PHASE9_RECORD_REFERENCE=1 makes this test call the probe's record command, which refuses with tree_has_phase_changes in any tree of
// this phase. When a merge of main changes a fixture input, the inputs test fails with fixture_inputs_changed and the reference is
// recorded again, in a worktree, on the newest commit without a marker of the phase whose inputs equal HEAD's.
//
// A difference found here is a defect of the plan that caused it. Do not drop an entry, an environment, a mode or a field, and do not
// loosen a comparison, to make this test pass.

const REPO_ROOT = process.cwd();
const REFERENCE_PATH = path.join(REPO_ROOT, 'tests/rag-e2e/defaults-equal-phase9.reference.json');
const PROBE_PATH = path.join(REPO_ROOT, 'tests/rag-e2e/phase9-defaults-probe.mts');
const RECORD = process.env.PHASE9_RECORD_REFERENCE === '1';

/** The five switches of the phase (09-GATES.md, switches of the run), with their defaults. */
const PHASE9_SWITCHES = {
  RAG_REFERENCE_KEYS: 'false',
  RAG_REFERENCE_EXPANSION: 'off',
  RAG_AS_OF_FILTER: 'false',
  RAG_AS_OF_PROPOSE: 'false',
  RAG_IMPORT_VALIDITY: 'false',
  RAG_VERSION_SCOPE_DENSE: 'off', // plan 09-34
} as const;
const SWITCH_NAMES = Object.keys(PHASE9_SWITCHES) as Array<keyof typeof PHASE9_SWITCHES>;
// Eval-pin variables added after the reference commit by other work, each pinned to its default; not Phase 9 switches. Each entry names
// its plan in a comment.
const LATER_PIN_ADDITIONS: Readonly<Record<string, string>> = {
  RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'false', // plan 06.2-58
  RAG_DENSE_STORAGE: 'float4', // plan 12-03 (dense storage read switch)
  RAG_LEXICAL_DF_CUTOFF: 'off', // plan 08.1-34 (common-term cutoff)
  RAG_LEXICAL_DF_CUTOFF_KEEP: '2', // plan 08.1-34 (common-term cutoff)
  RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: '1000', // plan 08.1-34 (common-term cutoff)
  RAG_LEXICAL_DF_CUTOFF_SHARE: '0.20', // plan 08.1-34 (common-term cutoff)
  RAG_QUERY_LLM_PROVIDER_ORDER: '', // plan 06-59 (query model provider order)
};

for (const name of SWITCH_NAMES) delete process.env[name];

function readReference(): ProbeReference {
  assert.ok(fs.existsSync(REFERENCE_PATH), 'reference_missing: tests/rag-e2e/defaults-equal-phase9.reference.json');
  return JSON.parse(fs.readFileSync(REFERENCE_PATH, 'utf8')) as ProbeReference;
}

function envWithoutSwitches(): NodeJS.ProcessEnv {
  const child: NodeJS.ProcessEnv = { ...process.env };
  for (const name of SWITCH_NAMES) delete child[name];
  delete child.PHASE9_RECORD_REFERENCE;
  // A child of node:test with this variable set reports TAP on stdout instead of running as a plain script.
  delete child.NODE_TEST_CONTEXT;
  return child;
}

function git(args: string[]): { status: number; stdout: string } {
  const result = spawnSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  return { status: result.status ?? 1, stdout: result.stdout ?? '' };
}

function assertInputsUnchanged(reference: ProbeReference): void {
  const actual = inputHashes(REPO_ROOT);
  const changed = (Object.keys(reference.inputs) as Array<keyof ProbeReference['inputs']>).filter((key) => actual[key] !== reference.inputs[key]);
  if (changed.length > 0) assert.fail(`fixture_inputs_changed: ${changed.join(', ')}`);
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/**
 * Every difference between a leg at HEAD and its reference leg, as `environment/mode entry_point item_id field`, `off_input kind field`,
 * `manifest field` or `retrieval_config_hash`. Names only, never a value.
 */
export function legDifferences(actual: ProbeLeg, expected: ProbeLeg): string[] {
  const at = `${expected.environment}/${expected.mode}`;
  const out: string[] = [];
  if (actual.environment !== expected.environment || actual.mode !== expected.mode) out.push(`${at} leg identity`);
  if (actual.retrieval_config_hash !== expected.retrieval_config_hash) out.push(`${at} retrieval_config_hash`);

  const key = (entry: ProbeEntry) => `${entry.entry_point} ${entry.item_id}`;
  const actualEntries = new Map(actual.entries.map((entry) => [key(entry), entry]));
  const expectedEntries = new Map(expected.entries.map((entry) => [key(entry), entry]));
  for (const [name, want] of expectedEntries) {
    const got = actualEntries.get(name);
    if (!got) {
      out.push(`${at} ${name} missing`);
      continue;
    }
    for (const field of [...new Set([...Object.keys(want), ...Object.keys(got)])].sort()) {
      if (!same((got as unknown as Record<string, unknown>)[field], (want as unknown as Record<string, unknown>)[field])) out.push(`${at} ${name} ${field}`);
    }
  }
  for (const name of actualEntries.keys()) if (!expectedEntries.has(name)) out.push(`${at} ${name} extra`);
  if (out.length === 0 && !same(actual.entries.map(key), expected.entries.map(key))) out.push(`${at} entry order`);

  const actualOff = new Map(actual.off_inputs.map((entry) => [entry.kind, entry]));
  for (const want of expected.off_inputs) {
    const got = actualOff.get(want.kind);
    if (!got) {
      out.push(`${at} off_input ${want.kind} missing`);
      continue;
    }
    for (const field of [...new Set([...Object.keys(want), ...Object.keys(got)])].sort()) {
      if (!same((got as unknown as Record<string, unknown>)[field], (want as unknown as Record<string, unknown>)[field])) out.push(`${at} off_input ${want.kind} ${field}`);
    }
  }
  for (const kind of actualOff.keys()) if (!expected.off_inputs.some((entry) => entry.kind === kind)) out.push(`${at} off_input ${kind} extra`);

  if (actual.manifest === null || expected.manifest === null) {
    if (actual.manifest !== expected.manifest) out.push(`${at} manifest ${actual.manifest === null ? 'missing' : 'extra'}`);
  } else {
    for (const field of ['reasons', 'yielded'] as const) if (!same(actual.manifest[field], expected.manifest[field])) out.push(`${at} manifest ${field}`);
  }
  return out;
}

/** Every difference between an upload leg at HEAD and its reference, as `mode pipeline file field`. */
export function uploadDifferences(actual: ProbeUploadLeg, expected: ProbeUploadLeg): string[] {
  const out: string[] = [];
  if (actual.mode !== expected.mode) out.push(`${expected.mode} upload leg identity`);
  const key = (upload: ProbeUploadLeg['uploads'][number]) => `${upload.pipeline} ${upload.file}`;
  const got = new Map(actual.uploads.map((upload) => [key(upload), upload]));
  for (const want of expected.uploads) {
    const other = got.get(key(want));
    if (!other) {
      out.push(`${expected.mode} upload ${key(want)} missing`);
      continue;
    }
    for (const field of ['http_status', 'success', 'error', 'document'] as const) if (!same(other[field], want[field])) out.push(`${expected.mode} upload ${key(want)} ${field}`);
  }
  for (const name of got.keys()) if (!expected.uploads.some((upload) => key(upload) === name)) out.push(`${expected.mode} upload ${name} extra`);
  if (!same(actual.side_channel, expected.side_channel)) out.push(`${expected.mode} upload side_channel`);
  return out;
}

/** Stages of capability C named in any entry of a leg run with the switches off (D-40, rule G9-OFF-5). */
function referenceStagesIn(leg: ProbeLeg): string[] {
  const found: string[] = [];
  for (const entry of leg.entries) {
    for (const stage of entry.stages) if ((REFERENCE_STAGES as readonly string[]).includes(stage.name)) found.push(`${entry.entry_point} ${entry.item_id} ${stage.name}`);
  }
  return found;
}

function zeroCounts(counts: Record<string, Record<string, number>>, labels: string[]): void {
  assert.deepEqual(Object.keys(counts).sort(), [...labels].sort());
  for (const [label, values] of Object.entries(counts)) {
    assert.deepEqual(Object.keys(values).sort(), [...SIDE_CHANNEL_KEYS].sort(), label);
    for (const [name, value] of Object.entries(values)) assert.equal(value, 0, `${label} ${name}`);
  }
}

describe('defaults equal Phase 9: the five switches and the reference (D-19, rule G9-OFF-2)', () => {
  test('every eval-pin name added since the recorded commit is a switch of the phase at its default or a later pin addition', () => {
    const reference = readReference();
    const pinnedNow = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/config/rag-eval-env.json'), 'utf8')) as Record<string, string>;
    const atBase = git(['show', `${reference.recorded_at_commit}:eval/config/rag-eval-env.json`]);
    assert.equal(atBase.status, 0, 'the eval pin of the recorded commit is not readable');
    const pinnedBase = JSON.parse(atBase.stdout) as Record<string, string>;
    const added = Object.keys(pinnedNow).filter((name) => !(name in pinnedBase));
    for (const name of added) {
      if (name in PHASE9_SWITCHES) assert.equal(pinnedNow[name], PHASE9_SWITCHES[name as keyof typeof PHASE9_SWITCHES], name);
      else if (name in LATER_PIN_ADDITIONS) assert.equal(pinnedNow[name], LATER_PIN_ADDITIONS[name], name);
      else assert.fail(`${name} was added to the eval pin since the recorded commit and is neither a switch of the phase nor a later pin addition`);
    }
    for (const name of Object.keys(pinnedBase)) if (name in PHASE9_SWITCHES) assert.fail(`${name} is in the eval pin of the recorded commit`);
  });

  test('the reference passes verify-reference: shape, order, value lengths, hash shapes, and a recorded tree without this phase', () => {
    const reference = readReference();
    assert.equal(verifyReference(reference), null);
    const run = spawnSync(process.execPath, ['--import', 'tsx', PROBE_PATH, 'verify-reference', REFERENCE_PATH], { cwd: REPO_ROOT, env: envWithoutSwitches(), encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.notEqual(git(['cat-file', '-e', `${reference.recorded_at_commit}:tests/rag-e2e/defaults-equal-phase9.test.mts`]).status, 0, 'the recorded tree holds this test');
  });

  test('the input hashes of the reference equal the three pinned inputs at HEAD (fixture_inputs_changed)', () => {
    assertInputsUnchanged(readReference());
  });

  test('a corpus file changes the corpus hash; the v2-default run config its own hash', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phase9-inputs-'));
    try {
      for (const rel of ['eval/fixtures/golden.jsonl', 'eval/config/runs/v2-default.json']) {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.copyFileSync(path.join(REPO_ROOT, rel), path.join(root, rel));
      }
      fs.cpSync(path.join(REPO_ROOT, 'eval/fixtures/corpus'), path.join(root, 'eval/fixtures/corpus'), { recursive: true });
      const baseline = inputHashes(root);
      assert.deepEqual(baseline, inputHashes(REPO_ROOT));
      fs.writeFileSync(path.join(root, 'eval/fixtures/corpus/en/placeholder-extra.en.md'), 'placeholder\n');
      assert.notEqual(inputHashes(root).corpus_sha256, baseline.corpus_sha256);
      fs.appendFileSync(path.join(root, 'eval/config/runs/v2-default.json'), '\n');
      assert.notEqual(inputHashes(root).v2_default_sha256, baseline.v2_default_sha256);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('record refuses in this tree with tree_has_phase_changes and writes nothing (PHASE9_RECORD_REFERENCE)', () => {
    assert.ok(phaseMarkersIn(REPO_ROOT).length > 0, 'this tree holds no marker of the phase');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase9-record-'));
    const out = path.join(dir, 'reference.json');
    try {
      const run = spawnSync(process.execPath, ['--import', 'tsx', PROBE_PATH, 'record', '--out', out], { cwd: REPO_ROOT, env: envWithoutSwitches(), encoding: 'utf8' });
      assert.notEqual(run.status, 0);
      assert.match(run.stderr, /tree_has_phase_changes/);
      assert.equal(fs.existsSync(out), false);
      if (RECORD) assert.fail('tree_has_phase_changes: the reference is recorded only in a worktree of the phase base, never at HEAD');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('the markers of the phase: a temporary tree with one marker each is refused, an empty one is not', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phase9-markers-'));
    try {
      assert.deepEqual(phaseMarkersIn(root), []);
      const touch = (rel: string, text = '') => {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.writeFileSync(path.join(root, rel), text);
      };
      touch('scripts/init-env.js', 'const names = [];\n');
      touch('rag-sidecar/src/rag_sidecar/contracts/retrieval.py', 'class RetrievalFilters:\n    versions: str\n');
      assert.deepEqual(phaseMarkersIn(root), []);
      touch('supabase/migrations/2000_reference_key_store.sql');
      touch('src/lib/rag/references/index.ts');
      touch('scripts/init-env.js', 'RAG_REFERENCE_KEYS=false\n');
      touch('rag-sidecar/src/rag_sidecar/contracts/retrieval.py', 'class RetrievalFilters:\n    as_of: str\n');
      assert.deepEqual(phaseMarkersIn(root).sort(), [
        'rag-sidecar/src/rag_sidecar/contracts/retrieval.py',
        'scripts/init-env.js',
        'src/lib/rag/references',
        'supabase/migrations/2000_reference_key_store.sql',
      ]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('defaults equal Phase 9: every leg equals the reference recorded on the base commit (rules G9-OFF-2, G9-OFF-3, G9-OFF-5)', () => {
  for (const environment of ENVIRONMENTS) {
    for (const mode of MODES) {
      test(`${environment}/${mode}: entry points, off inputs, manifest and retrieval configuration hash equal the reference`, { timeout: 900_000 }, () => {
        const reference = readReference();
        assertInputsUnchanged(reference);
        const expected = reference.legs.find((leg) => leg.environment === environment && leg.mode === mode);
        assert.ok(expected, `reference leg ${environment}/${mode} missing`);
        const actual = runLegChild(environment, mode, envWithoutSwitches());
        const differences = legDifferences(actual, expected);
        assert.deepEqual(differences, [], `${differences.length} difference(s) from the reference:\n${differences.join('\n')}`);
        assert.deepEqual(referenceStagesIn(actual), []);
        for (const point of ENTRY_POINTS) {
          assert.ok(actual.entries.some((entry) => entry.entry_point === point && entry.item_id.includes('-no-answer-')), `${point}: no no_answer item`);
        }
        assert.deepEqual(actual.off_inputs.map((entry) => entry.kind), [...OFF_INPUT_KINDS]);
        for (const entry of actual.off_inputs) {
          if (entry.kind === 'eval_as_of' || entry.kind === 'eval_as_of_versions') {
            assert.equal(entry.http_status, 400, entry.kind);
            assert.equal(entry.error, 'Invalid request data', entry.kind);
            assert.equal(entry.detail_names_key, true, entry.kind);
            assert.equal(entry.started, false, entry.kind);
          } else if (environment === 'v2-default') {
            assert.equal(entry.http_status, 400, entry.kind);
            assert.equal(entry.started, false, entry.kind);
          }
        }
        if (environment === 'default') {
          assert.ok(actual.manifest, 'manifest check missing');
          assert.equal(actual.manifest.yielded, 1);
          assert.deepEqual(actual.manifest.reasons, ['manifest_schema', 'manifest_schema', 'manifest_schema', 'manifest_schema']);
        }
      });
    }
  }

  test('meta: a changed chunk id, a changed leg hash and a reference stage are each reported by name', () => {
    const reference = readReference();
    const leg = reference.legs[0]!;
    const at = `${leg.environment}/${leg.mode}`;
    const index = leg.entries.findIndex((entry) => (entry.candidates ?? []).length > 0);
    assert.ok(index >= 0, 'no entry with candidates in the first leg');
    const target = leg.entries[index]!;
    const changedChunk = {
      ...leg,
      entries: leg.entries.map((entry, position) =>
        position === index ? { ...entry, candidates: entry.candidates!.map((candidate, rank) => (rank === 0 ? { ...candidate, chunk_id: 'placeholder-chunk' } : candidate)) } : entry,
      ),
    };
    assert.deepEqual(legDifferences(changedChunk, leg), [`${at} ${target.entry_point} ${target.item_id} candidates`]);
    assert.deepEqual(legDifferences({ ...leg, retrieval_config_hash: '0'.repeat(64) }, leg), [`${at} retrieval_config_hash`]);
    const staged = {
      ...leg,
      entries: leg.entries.map((entry, position) =>
        position === 0 ? { ...entry, stages: [...entry.stages, { name: 'reference_resolve', status: 'ok', reason: null, candidates_in: null, candidates_out: null }] } : entry,
      ),
    };
    assert.deepEqual(legDifferences(staged, leg), [`${at} ${leg.entries[0]!.entry_point} ${leg.entries[0]!.item_id} stages`]);
    assert.deepEqual(referenceStagesIn(staged), [`${leg.entries[0]!.entry_point} ${leg.entries[0]!.item_id} reference_resolve`]);
    const offChanged = { ...leg, off_inputs: leg.off_inputs.map((entry) => (entry.kind === 'eval_as_of' ? { ...entry, started: true } : entry)) };
    assert.deepEqual(legDifferences(offChanged, leg), [`${at} off_input eval_as_of started`]);
    const defaultLeg = reference.legs.find((entry) => entry.manifest !== null)!;
    const manifestChanged = { ...defaultLeg, manifest: { ...defaultLeg.manifest!, yielded: defaultLeg.manifest!.yielded + 1 } };
    assert.deepEqual(legDifferences(manifestChanged, defaultLeg), [`${defaultLeg.environment}/${defaultLeg.mode} manifest yielded`]);
  });

  test('the reference: four legs, a no_answer eval entry and a 64-hex retrieval_config_hash each; v2 as-of bodies are 400s', () => {
    const reference = readReference();
    assert.equal(reference.legs.length, 4);
    for (const leg of reference.legs) {
      assert.match(leg.retrieval_config_hash, /^[0-9a-f]{64}$/);
      assert.ok(leg.entries.some((entry) => entry.entry_point === 'eval' && entry.item_id.includes('-no-answer-')), `${leg.environment}/${leg.mode}`);
      for (const entry of leg.off_inputs) {
        if (entry.kind.startsWith('eval_')) assert.deepEqual([entry.http_status, entry.started], [400, false], `${leg.environment}/${leg.mode} ${entry.kind}`);
        else if (leg.environment === 'v2-default') assert.equal(entry.http_status, 400, `${leg.environment}/${leg.mode} ${entry.kind}`);
      }
    }
  });
});

for (const mode of MODES) {
  describe(`defaults equal Phase 9 (${mode}): the upload with the validity form fields and the side channel (rules G9-OFF-3, G9-OFF-4)`, () => {
    test('the upload leg equals the reference, and file A (with the three form fields) is handled as file B (without them)', { timeout: 900_000 }, () => {
      const reference = readReference();
      const expected = reference.upload_legs.find((leg) => leg.mode === mode);
      assert.ok(expected, `reference upload leg ${mode} missing`);
      const actual = runUploadChild(mode, envWithoutSwitches());
      const differences = uploadDifferences(actual, expected);
      assert.deepEqual(differences, [], `${differences.length} difference(s) from the reference:\n${differences.join('\n')}`);
      for (const pipeline of UPLOAD_PIPELINES) {
        const a = actual.uploads.find((upload) => upload.pipeline === pipeline && upload.file === 'a');
        const b = actual.uploads.find((upload) => upload.pipeline === pipeline && upload.file === 'b');
        assert.ok(a && b, pipeline);
        for (const field of ['http_status', 'success', 'error', 'document'] as const) assert.deepEqual(a[field], b[field], `${pipeline} ${field}`);
      }
      zeroCounts(actual.side_channel, UPLOAD_PIPELINES.map((pipeline) => `after_${pipeline}`));
    });

    test('after every step of the default leg the four new tables hold no row and no document has effective_dates_origin import', { timeout: 900_000 }, () => {
      const observation = runObserveChild(mode, envWithoutSwitches());
      assert.equal(observation.mode, mode);
      zeroCounts(observation.counts, ['eval', 'chat', 'embed', 'voice_rag', 'off_inputs', 'manifest']);
    });
  });
}

test('meta: a changed upload document field and a side-channel row are reported by name', () => {
  const reference = readReference();
  const leg = reference.upload_legs[0]!;
  const [first, ...rest] = leg.uploads;
  const changed = { ...leg, uploads: [{ ...first!, http_status: first!.http_status + 1 }, ...rest] };
  assert.deepEqual(uploadDifferences(changed, leg), [`${leg.mode} upload ${first!.pipeline} ${first!.file} http_status`]);
  const counts = Object.fromEntries(Object.entries(leg.side_channel).map(([label, values]) => [label, { ...values, rag_reference_keys: 1 }]));
  assert.deepEqual(uploadDifferences({ ...leg, side_channel: counts }, leg), [`${leg.mode} upload side_channel`]);
});
