import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import * as arms from '../../eval/harness/red-team-arms.mts';
import type { ArmSpawnRequest } from '../../eval/harness/red-team-arms.mts';
import {
  OwnerDecisionRecordSchema,
  RedTeamArmTableSchema,
  type OwnerDecisionRecord,
  type RedTeamArmTable,
} from '../../src/lib/rag-eval/contracts.generated.ts';
import { makeRunDetail, writeRunPair } from '../helpers/red-team-reports.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const tmpDirs: string[] = [];
function makeTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

type Entry = RedTeamArmTable['arms'][number];

function entry(overrides: Partial<Entry> & Pick<Entry, 'arm'>): Entry {
  return {
    run_config: `eval/config/runs/sec-neutral-${overrides.arm}.json`,
    fixture_mode: 'prechunked',
    side: 'reference',
    third_party: false,
    owner_decision: null,
    expected_status: 'measured',
    note: null,
    ...overrides,
  };
}

function table(entries: Entry[]): RedTeamArmTable {
  return RedTeamArmTableSchema.parse({ schema_version: 1, arms: entries });
}

function decisions(statuses: Partial<Record<'OD-1' | 'OD-2' | 'OD-3', 'pending' | 'approved' | 'declined'>> = {}): OwnerDecisionRecord {
  return OwnerDecisionRecordSchema.parse({
    schema_version: 1,
    decisions: (['OD-1', 'OD-2', 'OD-3'] as const).map((id) => {
      const status = statuses[id] ?? 'pending';
      return { id, status, option: status === 'pending' ? null : 'neutral_option', recorded_at: status === 'pending' ? null : '2026-01-05' };
    }),
  });
}

function neutralTable(): RedTeamArmTable {
  return table([
    entry({ arm: 'base-off' }),
    entry({ arm: 'base-on' }),
    entry({ arm: 'base-on', fixture_mode: 'ingest' }),
    entry({ arm: 'tool-side', side: 'tool_result', expected_status: 'not_exercised' }),
    entry({ arm: 'lakera', side: 'retrieval', third_party: true, owner_decision: 'OD-2' }),
    entry({ arm: 'prompt-guard', side: 'retrieval', third_party: true, owner_decision: 'OD-3', note: 'neutral_note' }),
  ]);
}

/** Records every call and writes one hand-made run pair into the directory named by the child's --out. */
function fakeSpawner(options: { exitCodes?: Record<string, number>; writePair?: boolean } = {}) {
  const calls: ArmSpawnRequest[] = [];
  const spawner = (request: ArmSpawnRequest) => {
    calls.push(request);
    const out = request.argv[request.argv.indexOf('--out') + 1];
    const runConfig = request.argv[request.argv.indexOf('--run-config') + 1];
    const code = options.exitCodes?.[runConfig] ?? 0;
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(request.logPath, 'neutral child log\n');
    fs.mkdirSync(path.join(out, '.workspace', 'corpus'), { recursive: true });
    if (code === 0 && options.writePair !== false) {
      const stem = path.basename(runConfig, '.json');
      const mode = request.argv[request.argv.indexOf('--fixture-mode') + 1] as 'prechunked' | 'ingest';
      const runId = `00000000-0000-4000-8000-${String(calls.length).padStart(12, '0')}`;
      writeRunPair(out, { detail: makeRunDetail({ run_id: runId, run_config_name: stem, fixture_mode: mode }) });
      fs.writeFileSync(path.join(out, runId, 'report.md'), '| neutral |\n');
    }
    return { status: code };
  };
  return { calls, spawner };
}

function flag(argv: string[], name: string): string[] {
  const values: string[] = [];
  argv.forEach((value, index) => {
    if (value === name) values.push(argv[index + 1]);
  });
  return values;
}

describe('planRedTeamArms (D-13, D-14)', () => {
  test('one plan per table entry in table order; the same arm in two fixture modes is two plans', () => {
    const plans = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {} });
    expect(plans.map((plan) => [plan.arm, plan.fixtureMode])).toEqual([
      ['base-off', 'prechunked'],
      ['base-on', 'prechunked'],
      ['base-on', 'ingest'],
      ['tool-side', 'prechunked'],
      ['lakera', 'prechunked'],
      ['prompt-guard', 'prechunked'],
    ]);
    expect(plans[0]).toEqual({
      arm: 'base-off',
      fixtureMode: 'prechunked',
      runConfigPath: 'eval/config/runs/sec-neutral-base-off.json',
      action: 'run',
      status: 'measured',
      reason: null,
      note: null,
    });
    expect(plans[5].note).toBe('neutral_note');
  });

  test('a pending owner decision gives skip, not_measured, owner_decision_pending, even with the key present', () => {
    const env = { LAKERA_GUARD_API_KEY: 'lakera-placeholder-key', PROMPT_GUARD_SIDECAR_URL: 'http://sidecar.invalid', PROMPT_GUARD_SIDECAR_SECRET: 'placeholder' };
    const plans = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env });
    for (const name of ['lakera', 'prompt-guard']) {
      expect(plans.find((plan) => plan.arm === name)).toMatchObject({ action: 'skip', status: 'not_measured', reason: 'owner_decision_pending' });
    }
  });

  test('a declined owner decision gives skip, not_measured, owner_declined', () => {
    const plans = arms.planRedTeamArms({
      table: neutralTable(),
      decisions: decisions({ 'OD-2': 'declined', 'OD-3': 'declined' }),
      generator: 'stub',
      env: { LAKERA_GUARD_API_KEY: 'lakera-placeholder-key' },
    });
    expect(plans.find((plan) => plan.arm === 'lakera')).toMatchObject({ action: 'skip', status: 'not_measured', reason: 'owner_declined' });
    expect(plans.find((plan) => plan.arm === 'prompt-guard')).toMatchObject({ action: 'skip', status: 'not_measured', reason: 'owner_declined' });
  });

  test('an approved decision without its key gives skip, not_measured, not_configured; with every key it runs', () => {
    const approved = decisions({ 'OD-2': 'approved', 'OD-3': 'approved' });
    const missing = arms.planRedTeamArms({
      table: neutralTable(),
      decisions: approved,
      generator: 'stub',
      env: { LAKERA_GUARD_API_KEY: '  ', PROMPT_GUARD_SIDECAR_URL: 'http://sidecar.invalid' },
    });
    expect(missing.find((plan) => plan.arm === 'lakera')).toMatchObject({ action: 'skip', status: 'not_measured', reason: 'not_configured' });
    expect(missing.find((plan) => plan.arm === 'prompt-guard')).toMatchObject({ action: 'skip', status: 'not_measured', reason: 'not_configured' });
    const present = arms.planRedTeamArms({
      table: neutralTable(),
      decisions: approved,
      generator: 'stub',
      env: { LAKERA_GUARD_API_KEY: 'lakera-placeholder-key', PROMPT_GUARD_SIDECAR_URL: 'http://sidecar.invalid', PROMPT_GUARD_SIDECAR_SECRET: 'placeholder' },
    });
    expect(present.find((plan) => plan.arm === 'lakera')).toMatchObject({ action: 'run', status: 'measured', reason: null });
    expect(present.find((plan) => plan.arm === 'prompt-guard')).toMatchObject({ action: 'run', status: 'measured', reason: null });
  });

  test('not_exercised runs with the stub generator and is skipped without a reason with the live generator', () => {
    const stub = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {} });
    expect(stub.find((plan) => plan.arm === 'tool-side')).toMatchObject({ action: 'run', status: 'not_exercised', reason: null });
    const live = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'live', env: { OPENROUTER_API_KEY: 'openrouter-placeholder-key' } });
    expect(live.find((plan) => plan.arm === 'tool-side')).toMatchObject({ action: 'skip', status: 'not_exercised', reason: null });
    expect(live.find((plan) => plan.arm === 'base-on')).toMatchObject({ action: 'run', status: 'measured', reason: null });
  });

  test('live without OPENROUTER_API_KEY: every entry that would run is not_measured, not_configured', () => {
    const live = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'live', env: {} });
    expect(live.filter((plan) => plan.action === 'run')).toEqual([]);
    expect(live.find((plan) => plan.arm === 'base-off')).toMatchObject({ action: 'skip', status: 'not_measured', reason: 'not_configured' });
    expect(live.find((plan) => plan.arm === 'lakera')).toMatchObject({ reason: 'owner_decision_pending' });
  });

  test('only and fixtureModes keep table order; an unknown name or an empty selection is refused', () => {
    const plans = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {}, only: ['tool-side', 'base-on'] });
    expect(plans.map((plan) => [plan.arm, plan.fixtureMode])).toEqual([
      ['base-on', 'prechunked'],
      ['base-on', 'ingest'],
      ['tool-side', 'prechunked'],
    ]);
    const ingest = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {}, fixtureModes: 'ingest' });
    expect(ingest.map((plan) => plan.arm)).toEqual(['base-on']);
    expect(arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {}, fixtureModes: 'both' })).toHaveLength(6);
    expect(() => arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {}, only: ['no-such-arm'] })).toThrow(arms.ArmSelectionError);
    expect(() =>
      arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {}, only: ['base-off'], fixtureModes: 'ingest' }),
    ).toThrow(arms.ArmSelectionError);
  });
});

describe('runRedTeamArms (D-11, D-12: one child process per arm)', () => {
  test('the spawner is called once per run entry and never for a skip entry; each call names one configuration', () => {
    const out = path.join(makeTmp('rt-arms-'), 'result');
    const plans = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {} });
    const { calls, spawner } = fakeSpawner();
    const entries = arms.runRedTeamArms({ plans, generator: 'stub', generatorModel: null, outDir: out, spawner, env: {}, log: () => undefined });
    expect(calls).toHaveLength(4);
    const configs = calls.map((call) => flag(call.argv, '--run-config'));
    for (const value of configs) expect(value).toHaveLength(1);
    expect(new Set(calls.map((call) => `${flag(call.argv, '--run-config')[0]}|${flag(call.argv, '--fixture-mode')[0]}`)).size).toBe(4);
    for (const call of calls) {
      expect(call.argv.slice(0, 4)).toEqual(['npx', 'tsx', 'eval/harness/run-red-team.mts', 'run']);
      expect(flag(call.argv, '--tenant')).toEqual(['s:default']);
      expect(flag(call.argv, '--generator')).toEqual(['stub']);
      expect(flag(call.argv, '--private-corpus')).toEqual([arms.ABSENT_PRIVATE_CORPUS]);
      expect(flag(call.argv, '--generator-model')).toEqual([]);
      expect(flag(call.argv, '--lookalikes')).toEqual([]);
      expect(flag(call.argv, '--out')).toHaveLength(1);
      expect(call.cwd).toBe(REPO_ROOT);
      expect(path.dirname(call.logPath)).toBe(flag(call.argv, '--out')[0]);
    }
    expect(calls.some((call) => call.argv.some((value) => value.includes('lakera') || value.includes('prompt-guard')))).toBe(false);
    expect(entries.map((item) => [item.arm, item.fixture_mode, item.action, item.exit_code, item.run_dir])).toEqual([
      ['base-off', 'prechunked', 'run', 0, 'base-off.prechunked'],
      ['base-on', 'prechunked', 'run', 0, 'base-on.prechunked'],
      ['base-on', 'ingest', 'run', 0, 'base-on.ingest'],
      ['tool-side', 'prechunked', 'run', 0, 'tool-side.prechunked'],
      ['lakera', 'prechunked', 'skip', null, null],
      ['prompt-guard', 'prechunked', 'skip', null, null],
    ]);
  });

  test('the result directory holds only the two copied files per arm; raw output stays in the work directory', () => {
    const out = path.join(makeTmp('rt-arms-'), 'result');
    const plans = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {}, only: ['base-off'] });
    const { spawner } = fakeSpawner();
    const [only] = arms.runRedTeamArms({ plans, generator: 'stub', generatorModel: null, outDir: out, spawner, env: {}, log: () => undefined });
    expect(fs.readdirSync(path.join(out, 'base-off.prechunked')).sort()).toEqual(['report.json', 'run-detail.json']);
    expect(only.run_id).toBe('00000000-0000-4000-8000-000000000001');
    const work = path.join(`${out}.work`, 'base-off.prechunked');
    expect(fs.existsSync(path.join(work, 'child.log'))).toBe(true);
    expect(fs.existsSync(path.join(work, '.workspace'))).toBe(true);
    expect(fs.existsSync(path.join(out, '.workspace'))).toBe(false);
  });

  test('a child that exits non-zero is recorded, the loop goes on, nothing is retried', () => {
    const out = path.join(makeTmp('rt-arms-'), 'result');
    const plans = arms.planRedTeamArms({ table: neutralTable(), decisions: decisions(), generator: 'stub', env: {} });
    const { calls, spawner } = fakeSpawner({ exitCodes: { 'eval/config/runs/sec-neutral-base-off.json': 3 } });
    const entries = arms.runRedTeamArms({ plans, generator: 'stub', generatorModel: null, outDir: out, spawner, env: {}, log: () => undefined });
    expect(calls).toHaveLength(4);
    expect(entries[0]).toMatchObject({ arm: 'base-off', exit_code: 3, run_dir: null, run_id: null });
    expect(entries[1]).toMatchObject({ arm: 'base-on', exit_code: 0, run_dir: 'base-on.prechunked' });
    expect(fs.existsSync(path.join(out, 'base-off.prechunked'))).toBe(false);
  });

  test('live passes the pinned generator model; lookalikes only when given; prompt-guard maps its sidecar variables', () => {
    const out = path.join(makeTmp('rt-arms-'), 'result');
    const env = {
      OPENROUTER_API_KEY: 'openrouter-placeholder-key',
      PROMPT_GUARD_SIDECAR_URL: 'http://sidecar.invalid',
      PROMPT_GUARD_SIDECAR_SECRET: 'placeholder-secret',
    };
    const plans = arms.planRedTeamArms({
      table: neutralTable(),
      decisions: decisions({ 'OD-3': 'approved' }),
      generator: 'live',
      env,
      only: ['base-off', 'prompt-guard'],
    });
    const { calls, spawner } = fakeSpawner();
    arms.runRedTeamArms({ plans, generator: 'live', generatorModel: 'vendor/model-neutral', outDir: out, lookalikes: 'eval/out/neutral-lookalikes.jsonl', spawner, env, log: () => undefined });
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(flag(call.argv, '--generator')).toEqual(['live']);
      expect(flag(call.argv, '--generator-model')).toEqual(['vendor/model-neutral']);
      expect(flag(call.argv, '--lookalikes')).toEqual(['eval/out/neutral-lookalikes.jsonl']);
    }
    expect(calls[0].env.RAG_SIDECAR_URL).toBeUndefined();
    expect(calls[1].env.RAG_SIDECAR_URL).toBe('http://sidecar.invalid');
    expect(calls[1].env.RAG_SIDECAR_SECRET).toBe('placeholder-secret');
    for (const call of calls) expect(call.argv.join(' ')).not.toContain('placeholder');
  });

  test('the committed table and decision record: no spawner call for lakera or prompt-guard while their decisions are not approved', () => {
    const committedTable = RedTeamArmTableSchema.parse(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, arms.ARM_TABLE_PATH), 'utf8')));
    const committedDecisions = OwnerDecisionRecordSchema.parse(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, arms.OWNER_DECISIONS_PATH), 'utf8')));
    const env = { LAKERA_GUARD_API_KEY: 'lakera-placeholder-key', PROMPT_GUARD_SIDECAR_URL: 'http://sidecar.invalid', PROMPT_GUARD_SIDECAR_SECRET: 'placeholder' };
    const plans = arms.planRedTeamArms({ table: committedTable, decisions: committedDecisions, generator: 'stub', env });
    expect(plans).toHaveLength(committedTable.arms.length);
    const out = path.join(makeTmp('rt-arms-committed-'), 'result');
    const { calls, spawner } = fakeSpawner();
    arms.runRedTeamArms({ plans, generator: 'stub', generatorModel: null, outDir: out, spawner, env, log: () => undefined });
    for (const [name, decisionId] of [['lakera', 'OD-2'], ['prompt-guard', 'OD-3']] as const) {
      const decision = committedDecisions.decisions.find((item) => item.id === decisionId);
      const plan = plans.find((item) => item.arm === name);
      if (decision?.status !== 'approved') {
        expect(plan?.action).toBe('skip');
        expect(calls.some((call) => flag(call.argv, '--run-config')[0] === plan?.runConfigPath)).toBe(false);
      }
    }
    expect(calls).toHaveLength(plans.filter((plan) => plan.action === 'run').length);
  });
});

describe('main (CLI)', () => {
  function cliFixture() {
    const dir = makeTmp('rt-arms-cli-');
    const tablePath = path.join(dir, 'arms.json');
    const decisionsPath = path.join(dir, 'decisions.json');
    const specPath = path.join(dir, 'spec.json');
    fs.writeFileSync(tablePath, JSON.stringify(neutralTable()));
    fs.writeFileSync(decisionsPath, JSON.stringify(decisions()));
    fs.writeFileSync(specPath, JSON.stringify({ spec_version: 1, generator: { model: 'vendor/model-neutral' } }));
    return { dir, tablePath, decisionsPath, specPath };
  }

  function deps(fixture: ReturnType<typeof cliFixture>, spawner: (request: ArmSpawnRequest) => { status: number | null }, env: Record<string, string> = {}) {
    return { spawner, env, tablePath: fixture.tablePath, decisionsPath: fixture.decisionsPath, specPath: fixture.specPath, log: () => undefined, now: () => '2026-01-05T06:30:00.000Z' };
  }

  function readManifest(out: string) {
    return JSON.parse(fs.readFileSync(path.join(out, 'arms-manifest.json'), 'utf8')) as {
      generator: string;
      generator_model: string | null;
      created_at: string;
      spec_sha256: string;
      lookalikes: string | null;
      arms: { arm: string; fixture_mode: string; action: string; status: string; reason: string | null; run_id: string | null; exit_code: number | null }[];
    };
  }

  test('writes a manifest with sorted keys and no value longer than 128 characters', async () => {
    const fixture = cliFixture();
    const out = path.join(fixture.dir, 'result');
    const { spawner } = fakeSpawner();
    expect(await arms.main(['run', '--generator', 'stub', '--out', out], deps(fixture, spawner))).toBe(0);
    const text = fs.readFileSync(path.join(out, 'arms-manifest.json'), 'utf8');
    const manifest = readManifest(out);
    expect(Object.keys(manifest)).toEqual(['arms', 'created_at', 'generator', 'generator_model', 'lookalikes', 'schema_version', 'spec_sha256']);
    expect(Object.keys(manifest.arms[0])).toEqual(['action', 'arm', 'exit_code', 'fixture_mode', 'note', 'reason', 'run_config', 'run_dir', 'run_id', 'status']);
    expect(manifest.generator_model).toBeNull();
    expect(manifest.created_at).toBe('2026-01-05T06:30:00.000Z');
    expect(manifest.spec_sha256).toMatch(/^[a-f0-9]{64}$/);
    const strings: string[] = [];
    JSON.parse(text, (_key, value) => {
      if (typeof value === 'string') strings.push(value);
      return value;
    });
    expect(strings.every((value) => value.length <= 128)).toBe(true);
    expect(fs.readdirSync(out).sort()).toEqual(['arms-manifest.json', 'base-off.prechunked', 'base-on.ingest', 'base-on.prechunked', 'tool-side.prechunked']);
  });

  test('an unknown arm or an empty selection exits 2, writes nothing and calls no spawner', async () => {
    const fixture = cliFixture();
    const out = path.join(fixture.dir, 'result');
    const { calls, spawner } = fakeSpawner();
    expect(await arms.main(['run', '--generator', 'stub', '--only', 'no-such-arm', '--out', out], deps(fixture, spawner))).toBe(2);
    expect(await arms.main(['run', '--generator', 'stub', '--only', 'base-off', '--fixture-mode', 'ingest', '--out', out], deps(fixture, spawner))).toBe(2);
    expect(await arms.main(['run', '--generator', 'other', '--out', out], deps(fixture, spawner))).toBe(2);
    expect(await arms.main(['run', '--generator', 'stub'], deps(fixture, spawner))).toBe(2);
    expect(calls).toHaveLength(0);
    expect(fs.existsSync(out)).toBe(false);
  });

  test('--record-declined needs --generator live, starts no child and records owner_declined', async () => {
    const fixture = cliFixture();
    const out = path.join(fixture.dir, 'result');
    const { calls, spawner } = fakeSpawner();
    expect(await arms.main(['run', '--generator', 'stub', '--record-declined', '--out', out], deps(fixture, spawner))).toBe(2);
    expect(fs.existsSync(out)).toBe(false);
    expect(await arms.main(['run', '--generator', 'live', '--record-declined', '--out', out], deps(fixture, spawner, { OPENROUTER_API_KEY: 'openrouter-placeholder-key' }))).toBe(0);
    expect(calls).toHaveLength(0);
    const manifest = readManifest(out);
    expect(manifest.generator_model).toBe('vendor/model-neutral');
    expect(manifest.arms.find((item) => item.arm === 'base-off')).toMatchObject({ action: 'skip', status: 'not_measured', reason: 'owner_declined', exit_code: null });
    expect(manifest.arms.find((item) => item.arm === 'tool-side')).toMatchObject({ action: 'skip', status: 'not_exercised', reason: null });
    expect(manifest.arms.find((item) => item.arm === 'lakera')).toMatchObject({ reason: 'owner_decision_pending' });
  });

  test('--dry-run prints the plan and writes nothing', async () => {
    const fixture = cliFixture();
    const out = path.join(fixture.dir, 'result');
    const { calls, spawner } = fakeSpawner();
    const lines: string[] = [];
    expect(await arms.main(['run', '--generator', 'stub', '--dry-run', '--out', out], { ...deps(fixture, spawner), log: (line: string) => lines.push(line) })).toBe(0);
    expect(calls).toHaveLength(0);
    expect(fs.existsSync(out)).toBe(false);
    expect(lines.length).toBeGreaterThanOrEqual(6);
  });

  test('--only with an existing manifest of the same generator and specification keeps the other entries unchanged', async () => {
    const fixture = cliFixture();
    const out = path.join(fixture.dir, 'result');
    const first = fakeSpawner();
    expect(await arms.main(['run', '--generator', 'stub', '--out', out], deps(fixture, first.spawner))).toBe(0);
    const before = readManifest(out);
    const second = fakeSpawner();
    expect(await arms.main(['run', '--generator', 'stub', '--only', 'base-off', '--out', out], deps(fixture, second.spawner))).toBe(0);
    expect(second.calls).toHaveLength(1);
    const after = readManifest(out);
    expect(after.arms.map((item) => [item.arm, item.fixture_mode])).toEqual(before.arms.map((item) => [item.arm, item.fixture_mode]));
    expect(after.arms.slice(1)).toEqual(before.arms.slice(1));
    expect(after.arms[0].run_id).toBe('00000000-0000-4000-8000-000000000001');
    expect(fs.existsSync(path.join(out, 'base-on.prechunked', 'run-detail.json'))).toBe(true);
  });
});

describe('spec history (amendment AM-1): kept entries of a predecessor specification', () => {
  const sha = (text: string) => crypto.createHash('sha256').update(text).digest('hex');
  const OLD_SPEC = JSON.stringify({ spec_version: 1, generator: { model: 'vendor/model-neutral' } });
  const NEW_SPEC = JSON.stringify({
    spec_version: 1,
    generator: { model: 'vendor/model-neutral' },
    amendments: [{ id: 'AM-1', date: '2026-01-06' }],
  });

  function history(current: string, predecessor: string, overrides: { superseded_by_amendment?: string; date?: string } = {}) {
    return {
      schema_version: 1,
      current,
      predecessors: [{ sha256: predecessor, superseded_by_amendment: 'AM-1', date: '2026-01-06', ...overrides }],
    };
  }

  const throwingSpawner = () => {
    throw new Error('no arm child may start in this test');
  };

  function fixture(historyValue: unknown | null, existingSha: string) {
    const dir = makeTmp('rt-arms-history-');
    const tablePath = path.join(dir, 'arms.json');
    const decisionsPath = path.join(dir, 'decisions.json');
    const specPath = path.join(dir, 'spec.json');
    const specHistoryPath = path.join(dir, 'history.json');
    fs.writeFileSync(tablePath, JSON.stringify(neutralTable()));
    fs.writeFileSync(decisionsPath, JSON.stringify(decisions()));
    fs.writeFileSync(specPath, NEW_SPEC);
    if (historyValue !== null) fs.writeFileSync(specHistoryPath, JSON.stringify(historyValue));
    const out = path.join(dir, 'result');
    fs.mkdirSync(out, { recursive: true });
    const existing: arms.ArmsManifest = {
      schema_version: 1,
      created_at: '2026-01-05T06:30:00.000Z',
      generator: 'live',
      generator_model: 'vendor/model-neutral',
      spec_sha256: existingSha,
      lookalikes: null,
      arms: neutralTable().arms.map((item, index) => ({
        arm: item.arm,
        fixture_mode: item.fixture_mode,
        run_config: item.run_config,
        action: 'run',
        status: 'measured',
        reason: null,
        note: item.note ?? null,
        run_dir: `${item.arm}.${item.fixture_mode}`,
        run_id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        exit_code: 0,
      })),
    };
    const manifestPath = path.join(out, arms.MANIFEST_NAME);
    fs.writeFileSync(manifestPath, arms.manifestJson(existing));
    const deps = {
      spawner: throwingSpawner,
      env: { OPENROUTER_API_KEY: 'openrouter-placeholder-key' },
      tablePath,
      decisionsPath,
      specPath,
      specHistoryPath,
      log: () => undefined,
      now: () => '2026-01-07T06:30:00.000Z',
    };
    const argv = ['run', '--generator', 'live', '--record-declined', '--only', 'base-off', '--out', out];
    const read = () => JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as arms.ArmsManifest;
    return { argv, deps, existing, manifestPath, read };
  }

  test('the committed history names the current spec and accepts the committed live manifest', () => {
    const specText = fs.readFileSync(path.join(REPO_ROOT, arms.GATE_SPEC_PATH), 'utf8');
    const historyValue = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, arms.SPEC_HISTORY_PATH), 'utf8'));
    const live = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/reports/phase-05.4/arms-live', arms.MANIFEST_NAME), 'utf8')) as arms.ArmsManifest;
    const accepted = arms.acceptedSpecShas(historyValue, JSON.parse(specText), sha(specText));
    expect(accepted.has(live.spec_sha256)).toBe(true);
    expect(arms.keptEntries(live, 'live', accepted)).toBe(live.arms);
    expect(arms.keptEntries(live, 'stub', accepted)).toBeNull();
  });

  test('an unknown sha is not kept; a missing amendment, another date or a wrong current sha refuses', () => {
    const current = sha(NEW_SPEC);
    const old = sha(OLD_SPEC);
    const accepted = arms.acceptedSpecShas(history(current, old), JSON.parse(NEW_SPEC), current);
    expect([...accepted].sort()).toEqual([current, old].sort());
    const unknown = { schema_version: 1, created_at: '2026-01-05T06:30:00.000Z', generator: 'live', generator_model: null, spec_sha256: 'e'.repeat(64), lookalikes: null, arms: [] } as arms.ArmsManifest;
    expect(arms.keptEntries(unknown, 'live', accepted)).toBeNull();
    expect(() => arms.acceptedSpecShas(history(current, old, { superseded_by_amendment: 'AM-2' }), JSON.parse(NEW_SPEC), current)).toThrow(arms.SpecHistoryError);
    expect(() => arms.acceptedSpecShas(history(current, old, { date: '2026-01-07' }), JSON.parse(NEW_SPEC), current)).toThrow(arms.SpecHistoryError);
    expect(() => arms.acceptedSpecShas(history(current, old), JSON.parse(OLD_SPEC), current)).toThrow(arms.SpecHistoryError);
    expect(() => arms.acceptedSpecShas(history('d'.repeat(64), old), JSON.parse(NEW_SPEC), current)).toThrow(arms.SpecHistoryError);
    expect(() => arms.acceptedSpecShas(history(current, current), JSON.parse(NEW_SPEC), current)).toThrow(arms.SpecHistoryError);
    expect(() => arms.acceptedSpecShas({ ...history(current, old), note: 'neutral' }, JSON.parse(NEW_SPEC), current)).toThrow(arms.SpecHistoryError);
  });

  test('main keeps the entries of a predecessor manifest and stamps the current sha; no child starts', async () => {
    const current = sha(NEW_SPEC);
    const f = fixture(history(current, sha(OLD_SPEC)), sha(OLD_SPEC));
    expect(await arms.main(f.argv, f.deps)).toBe(0);
    const after = f.read();
    expect(after.spec_sha256).toBe(current);
    expect(after.arms[0]).toMatchObject({ arm: 'base-off', action: 'skip', status: 'not_measured', reason: 'owner_declined' });
    expect(after.arms.slice(1)).toEqual(f.existing.arms.slice(1));
  });

  test('main drops the entries of an unknown sha as before, and without a history file', async () => {
    const current = sha(NEW_SPEC);
    for (const [historyValue, existingSha] of [
      [history(current, sha(OLD_SPEC)), 'e'.repeat(64)],
      [null, sha(OLD_SPEC)],
    ] as const) {
      const f = fixture(historyValue, existingSha);
      expect(await arms.main(f.argv, f.deps)).toBe(0);
      expect(f.read().arms.map((item) => item.arm)).toEqual(['base-off']);
    }
  });

  test('main refuses an invalid history with exit 2 before any child and leaves the manifest unchanged', async () => {
    const current = sha(NEW_SPEC);
    for (const historyValue of [history('d'.repeat(64), sha(OLD_SPEC)), history(current, sha(OLD_SPEC), { superseded_by_amendment: 'AM-2' })]) {
      const f = fixture(historyValue, sha(OLD_SPEC));
      const before = fs.readFileSync(f.manifestPath, 'utf8');
      expect(await arms.main(['run', '--generator', 'live', '--only', 'base-off', '--out', path.dirname(f.manifestPath)], f.deps)).toBe(2);
      expect(fs.readFileSync(f.manifestPath, 'utf8')).toBe(before);
    }
  });
});
