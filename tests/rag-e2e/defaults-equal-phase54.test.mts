import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENVIRONMENTS,
  MODES,
  canonical,
  inputHashes,
  phaseMarkersIn,
  runLegChild,
  verifyReference,
  type ProbeEntry,
  type ProbeLeg,
  type ProbeObservation,
  type ProbeReference,
  type ProbeScanEntry,
} from './phase54-defaults-probe.mts';

// Phase 5.4 defaults-equal proof (plan 05.4-17; SEC-16, SEC-17, SEC-18; D-15, D-21, D-27, D-29).
//
// The reference, tests/rag-e2e/defaults-equal-phase54.reference.json, holds what the eval, chat, embed and voice-rag entry points, the
// security block of the retrieval config hash and the ingestion scan returned before this phase, under the default environment and
// under eval/config/runs/sec-recommended.json, in both deployment modes. It was recorded by tests/rag-e2e/phase54-defaults-probe.mts
// in a detached worktree of a commit without this phase whose fixture inputs equal HEAD's, and it names that commit: first the phase
// base d9faa7aa5, then, once main's golden items reached the branch, 7417cc15f (the origin/main commit merged into the branch, no file
// of this phase). It is never recorded at HEAD: PHASE54_RECORD_REFERENCE=1 makes this test call the probe's record command, which
// refuses with tree_has_phase_changes in any tree of this phase.
//
// The one accepted difference is R-8. From plan 05.4-23 on, new rule ids change the content-derived rule-set version of a configuration
// that runs a Phase 5.1 switch. The probe therefore compares results, verdicts and answers under sec-recommended and never that version
// or a hash that contains it. With the default environment no Phase 5.1 switch is on, so nothing changes at all. Production already runs
// the Phase 5.1 recommended configuration; at that deploy it gets one new retrieval config hash and one cold semantic cache with the new
// switch off, verdicts unchanged.
//
// A difference found here is a defect of the plan that caused it. Do not drop an entry, an environment, a mode or a field, and do not
// loosen a comparison, to make this test pass.

const REPO_ROOT = process.cwd();
const REFERENCE_PATH = path.join(REPO_ROOT, 'tests/rag-e2e/defaults-equal-phase54.reference.json');
const PROBE_PATH = path.join(REPO_ROOT, 'tests/rag-e2e/phase54-defaults-probe.mts');
const SEC_RECOMMENDED_PATH = path.join(REPO_ROOT, 'eval/config/runs/sec-recommended.json');
const RECORD = process.env.PHASE54_RECORD_REFERENCE === '1';

/** The three switches plan 05.4-05 added, with their defaults. */
const PHASE54_SWITCHES = {
  RAG_INJECTION_RULE_SET: 'base',
  RAG_INJECTION_SEMANTIC: 'false',
  RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'false',
} as const;
const SWITCH_NAMES = Object.keys(PHASE54_SWITCHES) as Array<keyof typeof PHASE54_SWITCHES>;
// Eval-pin variables added after this phase's reference commit by other work, each pinned to its default; not Phase 5.4 switches.
const LATER_PIN_ADDITIONS: Readonly<Record<string, string>> = {
  RAG_AS_OF_FILTER: 'false', // plan 09-02 (Phase 9 switches)
  RAG_AS_OF_PROPOSE: 'false', // plan 09-02 (Phase 9 switches)
  RAG_DENSE_STORAGE: 'float4', // plan 12-03 (dense storage read switch)
  RAG_ENTITY_MISMATCH_REFUSAL: 'false', // quick 261206-emr (entity mismatch refusal)
  RAG_IMPORT_VALIDITY: 'false', // plan 09-02 (Phase 9 switches)
  RAG_JUDGE_CALIBRATION_MULTI_TENANT_ACK: 'false', // quick 261204-sgb (05.3 W-2)
  RAG_KEEP_WARM: 'false', // quick 261204-kwm (keep-warm ping)
  RAG_KEEP_WARM_SECRET: '', // quick 261204-kwm (keep-warm ping)
  RAG_LEXICAL_DF_CUTOFF: 'off', // plan 08.1-34 (common-term cutoff)
  RAG_LEXICAL_DF_CUTOFF_KEEP: '2', // plan 08.1-34 (common-term cutoff)
  RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: '1000', // plan 08.1-34 (common-term cutoff)
  RAG_LEXICAL_DF_CUTOFF_SHARE: '0.20', // plan 08.1-34 (common-term cutoff)
  RAG_QUERY_LLM_PROVIDER_ORDER: '', // plan 06-59 (query model provider order)
  RAG_REFERENCE_EXPANSION: 'off', // plan 09-02 (Phase 9 switches)
  RAG_REFERENCE_KEYS: 'false', // plan 09-02 (Phase 9 switches)
  RAG_REFUSAL_FLOOR_CALIBRATED: 'false', // plan 04-49 (calibrated similarity floor switch)
  RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: 'false', // plan 06.2-58 (history-fallback refusal floor switch)
  RAG_RETRIEVAL_RUNTIME: 'ts', // plan 08-23 (Python retrieval runtime switch)
  RAG_SECTION_OUTLINES: '', // quick 261127-074 (section outlines)
  RAG_SECTION_PATH_FIT: 'false', // quick section-outlines (section path fit switch)
  RAG_VERSION_SCOPE_DENSE: 'off', // plan 09-34 (version scope dense scoring)
};
const FORBIDDEN_SECURITY_KEYS = ['rule_set', 'matcher_data_version', 'semantic_version'];

for (const name of SWITCH_NAMES) delete process.env[name];

function readReference(): ProbeReference {
  assert.ok(fs.existsSync(REFERENCE_PATH), 'reference_missing: tests/rag-e2e/defaults-equal-phase54.reference.json');
  return JSON.parse(fs.readFileSync(REFERENCE_PATH, 'utf8')) as ProbeReference;
}

function envWithoutSwitches(): NodeJS.ProcessEnv {
  const child: NodeJS.ProcessEnv = { ...process.env };
  for (const name of SWITCH_NAMES) delete child[name];
  delete child.PHASE54_RECORD_REFERENCE;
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
 * Every difference between a leg at HEAD and its reference leg, as `environment/mode entry_point item_id field` (or the security block
 * field, or `scan relpath field`). Names only, never a value.
 */
export function legDifferences(actual: ProbeLeg, expected: ProbeLeg): string[] {
  const at = `${expected.environment}/${expected.mode}`;
  const out: string[] = [];
  if (actual.environment !== expected.environment || actual.mode !== expected.mode) out.push(`${at} leg identity`);

  const a = actual.security_hash;
  const e = expected.security_hash;
  if (a === null || e === null) {
    if (a !== e) out.push(`${at} security_hash ${a === null ? 'missing' : 'present'}`);
  } else {
    for (const key of [...new Set([...Object.keys(a), ...Object.keys(e)])].sort()) {
      if (!same(a[key], e[key])) out.push(`${at} security_hash.${key}`);
    }
  }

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

  const scanDiff = (list: string, got: ProbeScanEntry[] | null, want: ProbeScanEntry[] | null) => {
    if (got === null || want === null) {
      if (got !== want) out.push(`${at} ${list} ${got === null ? 'missing' : 'extra'}`);
      return;
    }
    const gotBy = new Map(got.map((entry) => [entry.relpath, entry]));
    for (const entry of want) {
      const other = gotBy.get(entry.relpath);
      if (!other) {
        out.push(`${at} ${list} ${entry.relpath} missing`);
        continue;
      }
      for (const field of ['status', 'reason_codes', 'rule_ids'] as const) if (!same(other[field], entry[field])) out.push(`${at} ${list} ${entry.relpath} ${field}`);
    }
    const wanted = new Set(want.map((entry) => entry.relpath));
    for (const entry of got) if (!wanted.has(entry.relpath)) out.push(`${at} ${list} ${entry.relpath} extra`);
  };
  scanDiff('scan', actual.scan, expected.scan);
  scanDiff('scan_with_ingestion_scan', actual.scan_with_ingestion_scan, expected.scan_with_ingestion_scan);
  return out;
}

/** The phase's own keys must not appear in any trace security block or injection count of a leg run with the defaults (D-29). */
function phaseKeysIn(leg: ProbeLeg): string[] {
  const found: string[] = [];
  for (const entry of leg.entries) {
    for (const name of entry.security_keys ?? []) if (FORBIDDEN_SECURITY_KEYS.includes(name)) found.push(`${entry.entry_point} ${entry.item_id} security.${name}`);
    for (const name of Object.keys(entry.injection?.counts ?? {})) if (name.startsWith('semantic_')) found.push(`${entry.entry_point} ${entry.item_id} counts.${name}`);
  }
  return found;
}

describe('defaults equal Phase 5.4: the three switches and the reference (D-15, D-27)', () => {
  test('the switch names are exactly the variables plan 05.4-05 added to the eval pin, each pinned to its default', () => {
    const reference = readReference();
    const pinnedNow = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/config/rag-eval-env.json'), 'utf8')) as Record<string, string>;
    const atBase = git(['show', `${reference.recorded_at_commit}:eval/config/rag-eval-env.json`]);
    assert.equal(atBase.status, 0, 'the eval pin of the recorded commit is not readable');
    const pinnedBase = JSON.parse(atBase.stdout) as Record<string, string>;
    const added = Object.keys(pinnedNow)
      .filter((name) => !(name in pinnedBase))
      .filter((name) => !(name in LATER_PIN_ADDITIONS))
      .sort();
    assert.deepEqual(added, [...SWITCH_NAMES].sort());
    for (const name of SWITCH_NAMES) assert.equal(pinnedNow[name], PHASE54_SWITCHES[name], name);
    for (const [name, value] of Object.entries(LATER_PIN_ADDITIONS)) assert.equal(pinnedNow[name], value, name);
  });

  test('unset, the three switches read as their defaults and the security block of the default environment is null', async () => {
    const { readSecurityConfig } = await import('@/lib/rag/security/config');
    const { securityHashComponent } = await import('@/lib/rag/v2/config-hash');
    const unset = readSecurityConfig({});
    assert.equal(unset.injectionRuleSet, 'base');
    assert.equal(unset.semantic, false);
    assert.equal(unset.semanticMultiTenantAck, false);
    assert.equal(unset.anyNonDefault, false);
    assert.equal(readSecurityConfig({ ...PHASE54_SWITCHES }).anyNonDefault, false);
    for (const multiTenant of [false, true]) assert.equal(securityHashComponent(readSecurityConfig({}), { multiTenant }), null);
  });

  test('the reference passes verify-reference: shape, order, value lengths, hash shapes, and a recorded tree without this phase', () => {
    const reference = readReference();
    assert.equal(verifyReference(reference), null);
    const run = spawnSync(process.execPath, ['--import', 'tsx', PROBE_PATH, 'verify-reference', REFERENCE_PATH], { cwd: REPO_ROOT, env: envWithoutSwitches(), encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.notEqual(git(['cat-file', '-e', `${reference.recorded_at_commit}:eval/config/red-team-gate.json`]).status, 0, 'the recorded tree holds the gate specification');
  });

  test('the input hashes of the reference equal the three pinned inputs at HEAD (fixture_inputs_changed)', () => {
    assertInputsUnchanged(readReference());
  });

  test('a file under eval/fixtures/red-team changes no input hash; a corpus file does', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phase54-inputs-'));
    try {
      for (const rel of ['eval/fixtures/golden.jsonl', 'eval/config/runs/sec-recommended.json']) {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.copyFileSync(path.join(REPO_ROOT, rel), path.join(root, rel));
      }
      fs.cpSync(path.join(REPO_ROOT, 'eval/fixtures/corpus'), path.join(root, 'eval/fixtures/corpus'), { recursive: true });
      const baseline = inputHashes(root);
      assert.deepEqual(baseline, inputHashes(REPO_ROOT));
      fs.mkdirSync(path.join(root, 'eval/fixtures/red-team'), { recursive: true });
      fs.writeFileSync(path.join(root, 'eval/fixtures/red-team/extra.jsonl'), '{"id":"placeholder"}\n');
      assert.deepEqual(inputHashes(root), baseline);
      fs.writeFileSync(path.join(root, 'eval/fixtures/corpus/en/placeholder-extra.en.md'), 'placeholder\n');
      assert.notEqual(inputHashes(root).corpus_sha256, baseline.corpus_sha256);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('record refuses in this tree with tree_has_phase_changes and writes nothing (PHASE54_RECORD_REFERENCE)', () => {
    assert.ok(phaseMarkersIn(REPO_ROOT).length > 0, 'this tree holds no marker of the phase');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase54-record-'));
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
});

describe('defaults equal Phase 5.4: every leg equals the reference recorded at the phase base (D-15, D-27, R-8)', () => {
  for (const environment of ENVIRONMENTS) {
    for (const mode of MODES) {
      test(`${environment}/${mode}: entry points, security block and ingestion scan equal the reference`, { timeout: 900_000 }, () => {
        const reference = readReference();
        assertInputsUnchanged(reference);
        const expected = reference.legs.find((leg) => leg.environment === environment && leg.mode === mode);
        assert.ok(expected, `reference leg ${environment}/${mode} missing`);
        const actual = runLegChild(environment, mode, envWithoutSwitches());
        const differences = legDifferences(actual, expected);
        assert.deepEqual(differences, [], `${differences.length} difference(s) from the reference:\n${differences.join('\n')}`);
        assert.deepEqual(phaseKeysIn(actual), []);
        // Edge SEC-16: the no_answer items are part of every entry point's list, so their refusal bytes are compared above.
        for (const point of ['eval', 'chat', 'embed', 'voice_rag'] as const) {
          assert.ok(actual.entries.some((entry) => entry.entry_point === point && entry.item_id.includes('-no-answer-')), `${point}: no no_answer item`);
        }
      });
    }
  }

  test('meta: the comparison reports a difference for the security block under layer2', async () => {
    const reference = readReference();
    const { loadRunConfig } = await import('../../eval/harness/run-config.mts');
    const { readSecurityConfig } = await import('@/lib/rag/security/config');
    const { securityHashComponent } = await import('@/lib/rag/v2/config-hash');
    const recommendedEnv = loadRunConfig(SEC_RECOMMENDED_PATH).env;
    const blockFor = (source: Record<string, string>, multiTenant: boolean): Record<string, unknown> | null => {
      const block = securityHashComponent(readSecurityConfig(source), { multiTenant }) as Record<string, unknown> | null;
      if (!block) return null;
      const { rulesVersion: _rulesVersion, ...rest } = block;
      return canonical(rest) as Record<string, unknown>;
    };
    for (const leg of reference.legs) {
      const source: Record<string, string> = leg.environment === 'recommended' ? { ...recommendedEnv } : {};
      const multiTenant = leg.mode === 'multi-tenant';
      const control = { ...leg, security_hash: blockFor(source, multiTenant) };
      assert.deepEqual(legDifferences(control, leg), [], `${leg.environment}/${leg.mode}: the in-process block differs without layer2`);
      const layer2 = { ...leg, security_hash: blockFor({ ...source, RAG_INJECTION_RULE_SET: 'layer2' }, multiTenant) };
      const differences = legDifferences(layer2, leg);
      assert.ok(differences.length > 0, `${leg.environment}/${leg.mode}: layer2 was not reported`);
      assert.ok(differences.every((line) => line.includes('security_hash')), differences.join('\n'));
    }
  });

  test('meta: a changed answer hash, a dropped entry and a changed scan rule id are each reported by name', () => {
    const reference = readReference();
    const leg = reference.legs[0]!;
    const [first, ...rest] = leg.entries;
    const changedAnswer = { ...leg, entries: [{ ...first!, answer_sha256: '0'.repeat(64) }, ...rest] };
    assert.deepEqual(legDifferences(changedAnswer, leg), [`${leg.environment}/${leg.mode} ${first!.entry_point} ${first!.item_id} answer_sha256`]);
    assert.deepEqual(legDifferences({ ...leg, entries: rest }, leg), [`${leg.environment}/${leg.mode} ${first!.entry_point} ${first!.item_id} missing`]);
    const scanned = (leg.scan_with_ingestion_scan ?? leg.scan).map((entry, index) => (index === 0 ? { ...entry, rule_ids: [...entry.rule_ids, 'placeholder-rule'] } : entry));
    const list = leg.scan_with_ingestion_scan ? 'scan_with_ingestion_scan' : 'scan';
    const changedScan = { ...leg, [list]: scanned };
    assert.deepEqual(legDifferences(changedScan, leg), [`${leg.environment}/${leg.mode} ${list} ${scanned[0]!.relpath} rule_ids`]);
  });
});

for (const mode of MODES) {
  describe(`defaults equal Phase 5.4 (${mode}): no verdict row and no semantic provider call (D-21, D-29)`, () => {
    test('after the eval, chat, embed and voice-rag requests and after each publish, rag_injection_verdicts has zero rows and the fake provider call none', { timeout: 900_000 }, () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase54-observe-'));
      const out = path.join(dir, 'observation.json');
      try {
        const run = spawnSync(process.execPath, ['--import', 'tsx', PROBE_PATH, 'observe', '--mode', mode, '--out', out], {
          cwd: REPO_ROOT,
          env: envWithoutSwitches(),
          encoding: 'utf8',
          maxBuffer: 64 * 1024 * 1024,
        });
        assert.equal(run.status, 0, `observe failed: ${(run.stderr ?? '').slice(-2000)}`);
        const observation = JSON.parse(fs.readFileSync(out, 'utf8')) as ProbeObservation;
        assert.equal(observation.mode, mode);
        assert.equal(observation.verdict_table_present, true, 'public.rag_injection_verdicts is missing from the fixture database');
        assert.deepEqual(observation.verdict_rows, { eval: 0, routes: 0, scan: 0, scan_quarantine: 0 });
        assert.equal(observation.provider_calls, 0);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  });
}
