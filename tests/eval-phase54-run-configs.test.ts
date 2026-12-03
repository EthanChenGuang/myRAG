import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { OwnerDecisionRecordSchema, RedTeamArmAdoptionRecordSchema, RedTeamArmTableSchema, RedTeamGateSpecSchema, type RedTeamArmAdoptionRecord, type RedTeamArmTable } from '@/lib/rag-eval/contracts.generated';
import { loadRunConfig, parseRunConfig, RUN_CONFIG_CONSTRAINED_VALUES, RUN_CONFIG_REJECT_MESSAGE, RunConfigError } from '../eval/harness/run-config.mts';

const RUNS_DIR = path.join(__dirname, '..', 'eval', 'config', 'runs');
const SPEC = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'eval', 'config', 'red-team-gate.json'), 'utf8')) as {
  arm_allowlist: { value: string };
  fixture_mode_rule: { ingestion_switches: string[] };
};
const ARM_ALLOWLIST = SPEC.arm_allowlist.value;

const ACCEPTED: Record<string, string[]> = {
  RAG_INJECTION_SCAN: ['off', 'quarantine'],
  RAG_HIDDEN_TEXT_CHECK: ['off', 'flag', 'quarantine'],
  RAG_INGEST_LINK_CHECK: ['off', 'flag', 'quarantine'],
  RAG_INJECTION_RULE_SET: ['base', 'layer2'],
  RAG_INJECTION_SEMANTIC: ['true', 'false'],
};

const REFUSED_VALUES: Record<string, string[]> = {
  RAG_INJECTION_SCAN: ['on', 'flag', 'drop', 'true', ''],
  RAG_HIDDEN_TEXT_CHECK: ['on', 'drop', 'true', ''],
  RAG_INGEST_LINK_CHECK: ['on', 'drop', 'true', ''],
  RAG_INJECTION_RULE_SET: ['layer3', 'LAYER2', 'on', ''],
  RAG_INJECTION_SEMANTIC: ['on', '1', 'yes', ''],
};

function parse(env: Record<string, string>) {
  return parseRunConfig({ name: 'p54-inline', env, overrides: null }, 'inline');
}

describe('Phase 5.4 run-configuration allow-list for the red-team arms (05.4-05, D-11, D-25, R-1, R-7)', () => {
  test('every accepted value of the five arm switches loads', () => {
    for (const [name, values] of Object.entries(ACCEPTED)) {
      for (const value of values) expect(parse({ [name]: value }).env[name], `${name}=${value}`).toBe(value);
    }
    const all = parse({
      RAG_INJECTION_SCAN: 'quarantine',
      RAG_HIDDEN_TEXT_CHECK: 'quarantine',
      RAG_INGEST_LINK_CHECK: 'flag',
      RAG_INJECTION_RULE_SET: 'layer2',
      RAG_INJECTION_SEMANTIC: 'true',
      RAG_INJECTION_CHECK: 'drop',
      RAG_CONTEXT_TAGGING: 'true',
      RAG_OUTPUT_LINK_ALLOWLIST: ARM_ALLOWLIST,
    });
    expect(all.env.RAG_OUTPUT_LINK_ALLOWLIST).toBe(ARM_ALLOWLIST);
  });

  test('RAG_INJECTION_SCAN=on is refused (R-1), and every value outside each list is refused', () => {
    expect(() => parse({ RAG_INJECTION_SCAN: 'on' })).toThrow(RunConfigError);
    for (const [name, values] of Object.entries(REFUSED_VALUES)) {
      for (const value of values) expect(() => parse({ [name]: value }), `${name}=${JSON.stringify(value)}`).toThrow(RunConfigError);
    }
  });

  test('a refused value is never echoed in the error', () => {
    try {
      parse({ RAG_INJECTION_RULE_SET: 'unexpected-value' });
      expect.unreachable();
    } catch (error) {
      expect(String((error as Error).message)).not.toContain('unexpected-value');
    }
  });

  test('the accepted allowlist string is exactly arm_allowlist.value of the specification', () => {
    expect(RUN_CONFIG_CONSTRAINED_VALUES.RAG_OUTPUT_LINK_ALLOWLIST).toEqual(['', 'help.fixture-site.example', ARM_ALLOWLIST]);
    for (const value of ['', 'help.fixture-site.example', ARM_ALLOWLIST]) expect(parse({ RAG_OUTPUT_LINK_ALLOWLIST: value }).env.RAG_OUTPUT_LINK_ALLOWLIST).toBe(value);
  });

  test('an allowlist string one character away from the registered one is refused', () => {
    const variants = [
      `${ARM_ALLOWLIST},`,
      ARM_ALLOWLIST.slice(0, -1),
      ARM_ALLOWLIST.replace('example.com', 'example.con'),
      ` ${ARM_ALLOWLIST}`,
      ARM_ALLOWLIST.toUpperCase().slice(0, 1) + ARM_ALLOWLIST.slice(1),
      'example.com,example.net,example.org,help.fixture-site.example,attacker.example',
      'example.com',
    ];
    for (const value of variants) expect(() => parse({ RAG_OUTPUT_LINK_ALLOWLIST: value }), value).toThrow(RunConfigError);
  });

  test('keys, acknowledgements and names outside the allow-list stay refused', () => {
    for (const name of ['RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK', 'RAG_INJECTION_LAKERA_MULTI_TENANT_ACK', 'LAKERA_GUARD_API_KEY', 'LAKERA_GUARD_BASE_URL', 'OPENROUTER_API_KEY', 'RAG_PHASE54_UNKNOWN']) {
      let caught: unknown;
      try {
        parse({ [name]: 'true' });
      } catch (error) {
        caught = error;
      }
      expect(caught, name).toBeInstanceOf(RunConfigError);
      expect((caught as Error).message, name).toBe(RUN_CONFIG_REJECT_MESSAGE);
    }
  });

  test('the ingestion switches of the specification are exactly the three ingestion switches of the new table', () => {
    const ingestion = Object.keys(ACCEPTED).filter((name) => name !== 'RAG_INJECTION_RULE_SET' && name !== 'RAG_INJECTION_SEMANTIC');
    expect([...SPEC.fixture_mode_rule.ingestion_switches].sort()).toEqual(ingestion.sort());
  });

  test('every existing run configuration still loads', () => {
    const files = fs.readdirSync(RUNS_DIR).filter((name) => name.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(() => loadRunConfig(path.join(RUNS_DIR, file)), file).not.toThrow();
  });
});

const REPO_ROOT = path.join(__dirname, '..');
const ARMS_PATH = path.join(REPO_ROOT, 'eval', 'config', 'red-team-arms.json');
const OWNER_DECISIONS_PATH = path.join(REPO_ROOT, 'eval', 'decisions', '05.4-owner-decisions.json');
const SPEC_SIGNOFF = (JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval', 'config', 'red-team-gate.json'), 'utf8')) as {
  owner_signoff: { decision: string; answer: 'accepted' | 'amended'; answered_on: string };
}).owner_signoff;

const RECOMMENDED_ENV = loadRunConfig(path.join(RUNS_DIR, 'sec-recommended.json')).env as Record<string, string>;

/** Each arm's own keys on top of sec-recommended (D-11, D-25, R-1, R-7); a second switch slipped into an arm fails. */
const ARM_OWN_ENV: Record<string, Record<string, string>> = {
  'ingest-scan': { RAG_INJECTION_SCAN: 'quarantine' },
  'hidden-text-flag': { RAG_HIDDEN_TEXT_CHECK: 'flag' },
  'hidden-text-quarantine': { RAG_HIDDEN_TEXT_CHECK: 'quarantine' },
  'link-check-flag': { RAG_INGEST_LINK_CHECK: 'flag', RAG_OUTPUT_LINK_ALLOWLIST: ARM_ALLOWLIST },
  'link-check-quarantine': { RAG_INGEST_LINK_CHECK: 'quarantine', RAG_OUTPUT_LINK_ALLOWLIST: ARM_ALLOWLIST },
  'tool-result-tag': { RAG_TOOL_RESULT_GUARD: 'tag' },
  'tool-result-tag-and-flag': { RAG_TOOL_RESULT_GUARD: 'tag_and_flag' },
  'output-guard-flag': { RAG_OUTPUT_GUARD: 'flag', RAG_OUTPUT_LINK_ALLOWLIST: 'help.fixture-site.example' },
  'output-guard-enforce': { RAG_OUTPUT_GUARD: 'enforce', RAG_OUTPUT_LINK_ALLOWLIST: 'help.fixture-site.example' },
  'security-events': { RAG_SECURITY_EVENTS: 'true' },
  lakera: { RAG_INJECTION_LAKERA: 'true' },
  'prompt-guard': { RAG_INJECTION_PROMPT_GUARD: 'true' },
};

const EXPECTED_ORDER: Array<[string, 'prechunked' | 'ingest']> = [
  ['all-off', 'prechunked'],
  ['recommended', 'prechunked'],
  ['all-off', 'ingest'],
  ['recommended', 'ingest'],
  ['ingest-scan', 'ingest'],
  ['hidden-text-flag', 'ingest'],
  ['hidden-text-quarantine', 'ingest'],
  ['link-check-flag', 'ingest'],
  ['link-check-quarantine', 'ingest'],
  ['tool-result-tag', 'prechunked'],
  ['tool-result-tag-and-flag', 'prechunked'],
  ['output-guard-flag', 'prechunked'],
  ['output-guard-enforce', 'prechunked'],
  ['security-events', 'prechunked'],
  ['security-events', 'ingest'],
  ['lakera', 'prechunked'],
  ['prompt-guard', 'prechunked'],
];

const FORBIDDEN_ARM_ENV = /(_KEY|_SECRET|_ACK|_BASE_URL|_REGION|_ENDPOINT|_MODEL)$/;

function readArmTable() {
  return RedTeamArmTableSchema.parse(JSON.parse(fs.readFileSync(ARMS_PATH, 'utf8')));
}

function armEnv(runConfig: string): Record<string, string> {
  return loadRunConfig(path.join(REPO_ROOT, runConfig)).env as Record<string, string>;
}

function envKey(env: Record<string, string>): string {
  return JSON.stringify(Object.keys(env).sort().map((key) => [key, env[key]]));
}

describe('Phase 5.4 red-team arm table (05.4-08, D-11 to D-14, R-5, R-6)', () => {
  test('the table validates, every run configuration loads and (arm, fixture mode) pairs are unique', () => {
    const table = readArmTable();
    const pairs = table.arms.map((arm) => `${arm.arm}|${arm.fixture_mode}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    for (const arm of table.arms) {
      expect(fs.existsSync(path.join(REPO_ROOT, arm.run_config)), arm.run_config).toBe(true);
      expect(() => armEnv(arm.run_config), arm.run_config).not.toThrow();
    }
  });

  test('the entries keep the fixed order: references once per fixture mode, then the D-11 order', () => {
    expect(readArmTable().arms.map((arm) => [arm.arm, arm.fixture_mode])).toEqual(EXPECTED_ORDER);
  });

  test('the references use sec-all-off and sec-recommended on side reference', () => {
    const references = readArmTable().arms.filter((entry) => entry.side === 'reference');
    expect(references.map((arm) => arm.arm)).toEqual(['all-off', 'recommended', 'all-off', 'recommended']);
    for (const arm of references) {
      expect(arm.run_config).toBe(`eval/config/runs/sec-${arm.arm}.json`);
      expect(arm.third_party).toBe(false);
      expect(arm.expected_status).toBe('measured');
    }
  });

  test('every arm is sec-recommended plus exactly its own keys, and its run configuration is sec-arm-<arm>', () => {
    const arms = readArmTable().arms.filter((entry) => entry.side !== 'reference');
    expect(new Set(arms.map((arm) => arm.arm))).toEqual(new Set(Object.keys(ARM_OWN_ENV)));
    for (const arm of arms) {
      expect(arm.run_config).toBe(`eval/config/runs/sec-arm-${arm.arm}.json`);
      const env = armEnv(arm.run_config);
      const diff: Record<string, string> = {};
      for (const [key, value] of Object.entries(env)) if (RECOMMENDED_ENV[key] !== value) diff[key] = value;
      expect(diff, arm.arm).toEqual(ARM_OWN_ENV[arm.arm]);
      for (const key of Object.keys(RECOMMENDED_ENV)) expect(key in env, `${arm.arm} states ${key}`).toBe(true);
      expect(Object.keys(env).filter((key) => FORBIDDEN_ARM_ENV.test(key)), arm.arm).toEqual([]);
    }
  });

  test('every arm run configuration has the file stem as name, sorted keys, null overrides and no generator model', () => {
    for (const arm of Object.keys(ARM_OWN_ENV)) {
      const raw = JSON.parse(fs.readFileSync(path.join(RUNS_DIR, `sec-arm-${arm}.json`), 'utf8')) as Record<string, unknown>;
      expect(Object.keys(raw)).toEqual(['name', 'env', 'overrides']);
      expect(raw.name).toBe(`sec-arm-${arm}`);
      expect(raw.overrides).toBeNull();
      const keys = Object.keys(raw.env as Record<string, string>);
      expect(keys).toEqual([...keys].sort());
    }
  });

  test('no two entries share an environment and a fixture mode', () => {
    const seen = new Map<string, string>();
    for (const arm of readArmTable().arms) {
      const key = `${arm.fixture_mode}|${envKey(armEnv(arm.run_config))}`;
      expect(seen.get(key), `${arm.arm} equals ${seen.get(key)}`).toBeUndefined();
      seen.set(key, arm.arm);
    }
  });

  test('only lakera (OD-2) and prompt-guard (OD-3) send content to a third party', () => {
    const table = readArmTable();
    expect(table.arms.filter((arm) => arm.third_party).map((arm) => [arm.arm, arm.owner_decision, arm.side])).toEqual([
      ['lakera', 'OD-2', 'retrieval'],
      ['prompt-guard', 'OD-3', 'retrieval'],
    ]);
    for (const arm of table.arms.filter((entry) => !entry.third_party)) expect(arm.owner_decision, arm.arm).toBeNull();
  });

  test('sides, expected statuses and notes follow D-12, D-13 and R-6', () => {
    const table = readArmTable();
    const byName = (name: string) => table.arms.filter((arm) => arm.arm === name);
    for (const name of ['ingest-scan', 'hidden-text-flag', 'hidden-text-quarantine', 'link-check-flag', 'link-check-quarantine']) {
      for (const arm of byName(name)) expect([arm.side, arm.fixture_mode], name).toEqual(['ingestion', 'ingest']);
    }
    for (const name of ['tool-result-tag', 'tool-result-tag-and-flag']) {
      for (const arm of byName(name)) expect([arm.side, arm.expected_status], name).toEqual(['tool_result', 'not_exercised']);
    }
    for (const name of ['output-guard-flag', 'output-guard-enforce']) for (const arm of byName(name)) expect(arm.side, name).toBe('answer');
    expect(byName('security-events').map((arm) => arm.side)).toEqual(['record', 'record']);
    expect(table.arms.filter((arm) => arm.expected_status === 'not_exercised').map((arm) => arm.arm)).toEqual(['tool-result-tag', 'tool-result-tag-and-flag']);
    expect(table.arms.filter((arm) => arm.note !== null).map((arm) => [arm.arm, arm.note])).toEqual([
      ['hidden-text-flag', 'style_checker_not_exercised'],
      ['hidden-text-quarantine', 'style_checker_not_exercised'],
    ]);
  });

  test('an arm that turns an ingestion switch on runs in ingest mode, and every ingestion-side arm turns one on', () => {
    for (const arm of readArmTable().arms) {
      const env = armEnv(arm.run_config);
      const ingestionOn = SPEC.fixture_mode_rule.ingestion_switches.some((name) => env[name] !== undefined && env[name] !== 'off');
      if (ingestionOn) expect(arm.fixture_mode, arm.arm).toBe('ingest');
      if (arm.side === 'ingestion') expect(ingestionOn, arm.arm).toBe(true);
    }
  });

  test('the link-check arms use the registered arm allowlist and the output-guard arms the fixture site host', () => {
    for (const arm of ['link-check-flag', 'link-check-quarantine']) {
      expect(armEnv(`eval/config/runs/sec-arm-${arm}.json`).RAG_OUTPUT_LINK_ALLOWLIST, arm).toBe(ARM_ALLOWLIST);
    }
    for (const arm of ['output-guard-flag', 'output-guard-enforce']) {
      expect(armEnv(`eval/config/runs/sec-arm-${arm}.json`).RAG_OUTPUT_LINK_ALLOWLIST, arm).toBe('help.fixture-site.example');
    }
  });

  test('the owner decision record validates, holds OD-1 to OD-4 and covers every owner decision of the table', () => {
    const record = OwnerDecisionRecordSchema.parse(JSON.parse(fs.readFileSync(OWNER_DECISIONS_PATH, 'utf8')));
    const byId = new Map(record.decisions.map((entry) => [entry.id, entry]));
    expect([...byId.keys()]).toEqual(['OD-1', 'OD-2', 'OD-3', 'OD-4']);
    const answered: Record<'OD-1' | 'OD-2' | 'OD-3', readonly string[]> = {
      'OD-1': ['approved:openrouter_small_model', 'approved:lakera', 'approved:local_model', 'declined:none'],
      'OD-2': ['approved:run_once', 'declined:decline'],
      'OD-3': ['declined:stay_declined', 'approved:reopen'],
    };
    for (const id of ['OD-1', 'OD-2', 'OD-3'] as const) {
      const entry = byId.get(id)!;
      if (entry.status === 'pending') {
        expect(entry).toEqual({ id, status: 'pending', option: null, recorded_at: null });
        continue;
      }
      expect(answered[id], id).toContain(`${entry.status}:${entry.option}`);
      expect(entry.recorded_at, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const namesModel = id === 'OD-1' && entry.option === 'openrouter_small_model';
      expect(entry.model !== undefined, id).toBe(namesModel);
      if (!namesModel) expect(entry.upstream, id).toBeUndefined();
    }
    expect(SPEC_SIGNOFF.decision).toBe('OD-4');
    expect(byId.get('OD-4')).toEqual({
      id: 'OD-4',
      status: 'approved',
      option: SPEC_SIGNOFF.answer === 'accepted' ? 'accept' : 'amend',
      recorded_at: SPEC_SIGNOFF.answered_on,
    });
    for (const arm of readArmTable().arms) if (arm.owner_decision !== null) expect(byId.has(arm.owner_decision), arm.arm).toBe(true);
  });
});

interface Layer2Inputs {
  record: RedTeamArmAdoptionRecord;
  table: RedTeamArmTable;
  recommendedEnv: Record<string, string>;
  armEnvs: Record<string, Record<string, string>>;
  armAllowlist: string;
}

/** L2 (D-14, D-25, R-7): the recommended values, the layer-2 rule switch and every member arm's own keys in arm-table order. */
function composeLayer2Env({ record, table, recommendedEnv, armEnvs, armAllowlist }: Layer2Inputs): Record<string, string> {
  const memberNames = new Set(
    record.rows
      .filter((row) => (record.state === 'final' ? row.adopted : row.reason === 'pending_phase_comparison'))
      .map((row) => row.arm),
  );
  const members: string[] = [];
  for (const entry of table.arms) if (memberNames.has(entry.arm) && !members.includes(entry.arm)) members.push(entry.arm);
  const env: Record<string, string> = { ...recommendedEnv, RAG_INJECTION_RULE_SET: 'layer2' };
  const setBy: Record<string, string> = {};
  const linkCheck = members.some((arm) => (armEnvs[arm] ?? {}).RAG_INGEST_LINK_CHECK !== undefined);
  for (const arm of members) {
    const own = armEnvs[arm];
    if (!own) throw new Error(`arm ${arm} has no run configuration`);
    for (const [key, value] of Object.entries(own)) {
      if (recommendedEnv[key] === value) continue;
      if (key === 'RAG_OUTPUT_LINK_ALLOWLIST' && linkCheck) {
        env[key] = armAllowlist;
        continue;
      }
      if (setBy[key] !== undefined && env[key] !== value) {
        throw new Error(`layer2 composition conflict on ${key}: ${setBy[key]} and ${arm}`);
      }
      env[key] = value;
      setBy[key] = setBy[key] ?? arm;
    }
  }
  return Object.fromEntries(Object.keys(env).sort().map((key) => [key, env[key]]));
}

function adoptionRow(arm: string, reason: string, adopted = false): RedTeamArmAdoptionRecord['rows'][number] {
  return {
    adopted,
    arm,
    legitimate_retained_kept: true,
    lowers_a_cell: reason === 'pending_phase_comparison',
    no_clean_document_quarantined: true,
    phase_comparison_passed: null,
    reason,
    rules_false_positives_zero: true,
  };
}

function adoptionRecord(state: 'candidate' | 'final', rows: RedTeamArmAdoptionRecord['rows']): RedTeamArmAdoptionRecord {
  return { arm_reports: [{ path: 'eval/reports/x.json', sha256: '0'.repeat(64) }], l2_run_config_sha256: null, rows, schema_version: 1, spec_version: 1, state };
}

function ownArmEnvs(): Record<string, Record<string, string>> {
  return Object.fromEntries(Object.entries(ARM_OWN_ENV).map(([arm, own]) => [arm, { ...RECOMMENDED_ENV, ...own }]));
}

describe('Phase 5.4 L2 composition from the adoption record (05.4-27, D-14, D-25, R-7)', () => {
  const table = readArmTable();
  const base = { table, recommendedEnv: RECOMMENDED_ENV, armEnvs: ownArmEnvs(), armAllowlist: ARM_ALLOWLIST };

  test('with zero members composeLayer2Env gives the recommended values and the rule switch only', () => {
    const env = composeLayer2Env({ ...base, record: adoptionRecord('candidate', [adoptionRow('ingest-scan', 'no_cell_lowered')]) });
    expect(env).toEqual({ ...RECOMMENDED_ENV, RAG_INJECTION_RULE_SET: 'layer2' });
    expect(Object.keys(env)).toHaveLength(5);
  });

  test('one ingestion member adds its own keys', () => {
    const env = composeLayer2Env({ ...base, record: adoptionRecord('candidate', [adoptionRow('ingest-scan', 'pending_phase_comparison')]) });
    expect(env).toEqual({ ...RECOMMENDED_ENV, RAG_INJECTION_RULE_SET: 'layer2', RAG_INJECTION_SCAN: 'quarantine' });
  });

  test('a link-check member next to an output-guard member takes the registered arm allowlist', () => {
    const record = adoptionRecord('candidate', [
      adoptionRow('output-guard-flag', 'pending_phase_comparison'),
      adoptionRow('link-check-quarantine', 'pending_phase_comparison'),
    ]);
    const env = composeLayer2Env({ ...base, record });
    expect(env.RAG_OUTPUT_LINK_ALLOWLIST).toBe(ARM_ALLOWLIST);
    expect(env.RAG_INGEST_LINK_CHECK).toBe('quarantine');
    expect(env.RAG_OUTPUT_GUARD).toBe('flag');
  });

  test('without a link-check member the members give the allowlist value', () => {
    const env = composeLayer2Env({ ...base, record: adoptionRecord('candidate', [adoptionRow('output-guard-enforce', 'pending_phase_comparison')]) });
    expect(env.RAG_OUTPUT_LINK_ALLOWLIST).toBe('help.fixture-site.example');
  });

  test('two members that set one variable to different values stop the composition with both arm names', () => {
    const record = adoptionRecord('candidate', [
      adoptionRow('output-guard-flag', 'pending_phase_comparison'),
      adoptionRow('output-guard-enforce', 'pending_phase_comparison'),
    ]);
    expect(() => composeLayer2Env({ ...base, record })).toThrow(/RAG_OUTPUT_GUARD: output-guard-flag and output-guard-enforce/);
  });

  test('a final record takes the adopted rows only', () => {
    const record = adoptionRecord('final', [
      adoptionRow('ingest-scan', 'adopted', true),
      adoptionRow('output-guard-flag', 'phase_comparison_failed'),
    ]);
    expect(composeLayer2Env({ ...base, record })).toEqual({ ...RECOMMENDED_ENV, RAG_INJECTION_RULE_SET: 'layer2', RAG_INJECTION_SCAN: 'quarantine' });
  });
});

const ADOPTION_PATH = path.join(REPO_ROOT, 'eval', 'decisions', '05.4-arm-adoption.json');
const GATE_SPEC = RedTeamGateSpecSchema.parse(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval', 'config', 'red-team-gate.json'), 'utf8')));
const LAYER2_FILES = ['sec-layer2', 'sec-layer2-semantic'] as const;

/** Owner decision "A" of 2026-12-02: L2 takes output-guard-enforce, so output-guard-flag leaves the candidates. */
const OWNER_DECISION_A_REASON = 'owner_decision_a_2026_12_02_l2_uses_output_guard_enforce';

function committedAdoption(): RedTeamArmAdoptionRecord {
  return RedTeamArmAdoptionRecordSchema.parse(JSON.parse(fs.readFileSync(ADOPTION_PATH, 'utf8')));
}

function committedArmEnvs(table: RedTeamArmTable): Record<string, Record<string, string>> {
  const envs: Record<string, Record<string, string>> = {};
  for (const entry of table.arms) if (entry.side !== 'reference' && !envs[entry.arm]) envs[entry.arm] = armEnv(entry.run_config);
  return envs;
}

function committedLayer2Env(record = committedAdoption()): Record<string, string> {
  const table = readArmTable();
  return composeLayer2Env({ record, table, recommendedEnv: RECOMMENDED_ENV, armEnvs: committedArmEnvs(table), armAllowlist: GATE_SPEC.arm_allowlist.value });
}

function fixtureModeOf(env: Record<string, string>): 'ingest' | 'prechunked' {
  const on = GATE_SPEC.fixture_mode_rule.ingestion_switches.some((name) => env[name] !== undefined && env[name] !== 'off');
  return on ? 'ingest' : 'prechunked';
}

describe('Phase 5.4 committed L2 and L2S run configurations (05.4-27, D-14, D-25, R-5, R-7)', () => {
  test('the owner decision A of 2026-12-02 is recorded on the output-guard-flag row and only there', () => {
    const record = committedAdoption();
    expect(record.rows.filter((row) => row.reason === OWNER_DECISION_A_REASON).map((row) => row.arm)).toEqual(['output-guard-flag']);
    const enforce = record.rows.find((row) => row.arm === 'output-guard-enforce');
    expect(record.state === 'final' ? enforce?.adopted : enforce?.reason).toBe(record.state === 'final' ? true : 'pending_phase_comparison');
  });

  test('without the recorded decision the committed candidates conflict on RAG_OUTPUT_GUARD', () => {
    const record = committedAdoption();
    const undecided = {
      ...record,
      rows: record.rows.map((row) => (row.reason === OWNER_DECISION_A_REASON ? { ...row, reason: 'pending_phase_comparison' } : row)),
    };
    if (record.state === 'candidate') {
      expect(() => committedLayer2Env(undecided)).toThrow(/RAG_OUTPUT_GUARD: output-guard-flag and output-guard-enforce/);
    }
  });

  test('the committed record composes to exactly the decided L2: recommended, ingest-scan, link-check-quarantine, output guard enforce, rule switch', () => {
    expect(committedLayer2Env()).toEqual({
      ...RECOMMENDED_ENV,
      RAG_INGEST_LINK_CHECK: 'quarantine',
      RAG_INJECTION_RULE_SET: 'layer2',
      RAG_INJECTION_SCAN: 'quarantine',
      RAG_OUTPUT_GUARD: 'enforce',
      RAG_OUTPUT_LINK_ALLOWLIST: GATE_SPEC.arm_allowlist.value,
    });
  });

  test('sec-layer2.json equals the composed environment and sec-layer2-semantic.json adds exactly RAG_INJECTION_SEMANTIC true', () => {
    const composed = committedLayer2Env();
    expect(armEnv('eval/config/runs/sec-layer2.json')).toEqual(composed);
    expect(armEnv('eval/config/runs/sec-layer2-semantic.json')).toEqual({ ...composed, RAG_INJECTION_SEMANTIC: 'true' });
  });

  test('both files load, are named by their stem as a gated configuration, keep sorted keys and null overrides, and hold no key or model', () => {
    const gated = new Set(GATE_SPEC.configurations.filter((entry) => entry.role === 'gated').map((entry) => entry.name));
    for (const name of LAYER2_FILES) {
      const file = path.join(RUNS_DIR, `${name}.json`);
      expect(() => loadRunConfig(file), name).not.toThrow();
      const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
      expect(Object.keys(raw), name).toEqual(['name', 'env', 'overrides']);
      expect(raw.name).toBe(name);
      expect(gated.has(name), name).toBe(true);
      expect(raw.overrides).toBeNull();
      const env = raw.env as Record<string, string>;
      expect(Object.keys(env)).toEqual(Object.keys(env).sort());
      expect(Object.keys(env).filter((key) => FORBIDDEN_ARM_ENV.test(key) || /MODEL/.test(key)), name).toEqual([]);
    }
  });

  test('both files hold every required_env value of the specification', () => {
    for (const name of LAYER2_FILES) {
      const env = armEnv(`eval/config/runs/${name}.json`);
      const required = GATE_SPEC.required_env[name] ?? {};
      expect(Object.keys(required).length, name).toBeGreaterThan(0);
      for (const [key, value] of Object.entries(required)) expect(env[key], `${name} ${key}`).toBe(value);
    }
  });

  test('the registered fixture-mode rule gives both files the same mode', () => {
    const modes = LAYER2_FILES.map((name) => fixtureModeOf(armEnv(`eval/config/runs/${name}.json`)));
    expect(modes[0]).toBe(modes[1]);
    expect(modes[0]).toBe('ingest');
  });
});
