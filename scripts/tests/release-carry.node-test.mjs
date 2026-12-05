import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUILT_IN_GUARD,
  CARRY_FILE,
  CARRY_PREFIX,
  CARRY_TOP_LEVEL,
  RULE_PATH,
  classify,
  gitClient,
  isAffecting,
  matches,
  parseRule,
  treeDifference,
} from '../ci/release-carry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RULE_BYTES = fs.readFileSync(path.join(ROOT, RULE_PATH));
const RULE = parseRule(RULE_BYTES);
const GATES_57 = '.planning/phases/05.3-evaluation-gates-and-online-monitoring/05.3-57-GATES.md';
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const TREE_A = '1'.repeat(40);
const TREE_B = '2'.repeat(40);

const ruleObject = (overrides = {}) => ({ ...JSON.parse(RULE_BYTES.toString('utf8')), ...overrides });
const ruleBytes = (overrides = {}) => Buffer.from(JSON.stringify(ruleObject(overrides)));
const entry = (pattern, reason = 'a reason long enough') => ({ pattern, reason });

// ---- Task 1: matcher, rule reader, built-in guard

test('matches: directory prefix form', () => {
  assert.equal(matches('.planning/**', '.planning/STATE.md'), true);
  assert.equal(matches('.planning/**', '.planningx/a'), false);
  assert.equal(matches('.planning/**', '.planning'), false);
});

test('matches: top-level extension form is not recursive', () => {
  assert.equal(matches('*.md', 'README.md'), true);
  assert.equal(matches('*.md', 'docs/a.md'), false);
  assert.equal(matches('*.md', 'eval/fixtures/corpus/en/access-rules.en.md'), false);
  assert.equal(matches('*.md', 'README.mdx'), false);
});

test('matches: exact file form', () => {
  assert.equal(matches('LICENSE', 'LICENSE'), true);
  assert.equal(matches('LICENSE', 'LICENSE.txt'), false);
  assert.equal(matches('LICENSE', 'a/LICENSE'), false);
});

test('matches: a pattern outside the grammar never matches', () => {
  assert.equal(matches('**/*.md', 'docs/a.md'), false);
  assert.equal(matches('docs/*.md', 'docs/a.md'), false);
  assert.equal(matches('a/../b', 'a/../b'), false);
});

test('parseRule returns the committed rule', () => {
  assert.ok(RULE);
  assert.equal(RULE.max_age_days, 7);
  assert.equal(RULE.provenance.source, 'owner_decision');
});

test('parseRule refuses every malformed rule', () => {
  const cases = {
    notJson: Buffer.from('{not json'),
    missingList: (() => {
      const data = ruleObject();
      delete data.non_affecting;
      return Buffer.from(JSON.stringify(data));
    })(),
    badPattern: ruleBytes({ non_affecting: [entry('**/*.md')] }),
    dotSegment: ruleBytes({ non_affecting: [entry('a/../b')] }),
    dotOnly: ruleBytes({ non_affecting: [entry('./a')] }),
    repeated: ruleBytes({ non_affecting: [entry('docs/**'), entry('docs/**')] }),
    zeroN: ruleBytes({ max_age_days: 0, provenance: { source: 'owner_decision' } }),
    bigN: ruleBytes({ max_age_days: 31, provenance: { source: 'owner_decision' } }),
    floatN: ruleBytes({ max_age_days: 7.5, provenance: { source: 'owner_decision' } }),
    stringN: ruleBytes({ max_age_days: '7', provenance: { source: 'owner_decision' } }),
    nullWithOwner: ruleBytes({ max_age_days: null, provenance: { source: 'owner_decision' } }),
    numberWithDefaults: ruleBytes({ max_age_days: 7, provenance: { source: 'defaults' } }),
    noCarryRule: ruleBytes({ fingerprint_files: [{ name: 'noise', path: 'eval/config/noise.json' }] }),
    noSelfGuard: ruleBytes({ always_affecting: [entry('src/**')] }),
    unknownKey: ruleBytes({ extra: 1 }),
    bothLists: ruleBytes({ non_affecting: [entry('src/**')] }),
    noRecorded: ruleBytes({ fingerprint_recorded: ['judge_running'] }),
  };
  for (const [name, bytes] of Object.entries(cases)) {
    assert.equal(parseRule(bytes), null, name);
  }
});

test('parseRule enforces the reason rules and forbids extra keys inside entries', () => {
  const always = ruleObject().always_affecting;
  const withNon = (item) => ruleBytes({ non_affecting: [item] });
  const withAlways = (item) => ruleBytes({ always_affecting: [...always, item] });
  const refused = {
    noReasonNon: withNon({ pattern: 'docs/**' }),
    noReasonAlways: withAlways({ pattern: 'newdir/**' }),
    reasonNotString: withNon({ pattern: 'docs/**', reason: 12345678901 }),
    reason9: withNon(entry('docs/**', 'x'.repeat(9))),
    reason201: withNon(entry('docs/**', 'x'.repeat(201))),
    reasonNewline: withNon(entry('docs/**', 'a reason\nwith break')),
    reasonBacktick: withNon(entry('docs/**', 'a reason `code` here')),
    reasonAngle: withNon(entry('docs/**', 'a reason <b> here')),
    extraNon: withNon({ ...entry('docs/**'), extra: 1 }),
    extraAlways: withAlways({ ...entry('newdir/**'), extra: 1 }),
    extraFingerprint: ruleBytes({
      fingerprint_files: [...ruleObject().fingerprint_files.slice(0, -1), { ...ruleObject().fingerprint_files.at(-1), extra: 1 }],
    }),
    extraProvenance: ruleBytes({ provenance: { source: 'defaults', note: 'x' } }),
  };
  for (const [name, bytes] of Object.entries(refused)) {
    assert.equal(parseRule(bytes), null, name);
  }
  assert.ok(parseRule(withNon(entry('docs/**', 'x'.repeat(10)))));
  assert.ok(parseRule(withNon(entry('docs/**', 'x'.repeat(200)))));
});

test('the Node grammar equals the generated schema pattern', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'rag-sidecar/schemas/ReleaseCarryForwardConfig.schema.json'), 'utf8'));
  const found = [];
  const walk = (node) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') {
      if (typeof node.pattern === 'string') found.push(node.pattern);
      Object.values(node).forEach(walk);
    }
  };
  walk(schema);
  const bodies = [CARRY_TOP_LEVEL, CARRY_PREFIX, CARRY_FILE].map((p) => p.slice(1, -1));
  assert.ok(found.includes(`^(?:${bodies.join('|')})$`));
  assert.ok(found.includes(CARRY_FILE));
});

test('the built-in guard survives an emptied or hostile rule', () => {
  const hostile = {
    always_affecting: [],
    non_affecting: ['eval/**', 'src/**', 'scripts/**', '.github/**', 'config/**', 'rag-sidecar/**'].map((p) => entry(p)),
  };
  for (const p of [
    'eval/config/quality-gates.json',
    'src/lib/rag/index.ts',
    'scripts/ci/check-workflows.py',
    '.github/workflows/pr-smoke.yml',
    'config/rag/model-families.json',
    'rag-sidecar/uv.lock',
    ...BUILT_IN_GUARD.filter((g) => !g.endsWith('/**')),
  ]) {
    assert.equal(isAffecting(p, hostile), true, p);
  }
  assert.ok(Object.isFrozen(BUILT_IN_GUARD));
});

test('unknown paths are affecting under the committed rule', () => {
  assert.equal(isAffecting('new-top-level-dir/x', RULE), true);
  assert.equal(isAffecting('Makefile', RULE), true);
  assert.equal(isAffecting(GATES_57, RULE), true);
});

// ---- Task 2: git client and tree difference

function fakeExec(table) {
  const calls = [];
  const fn = (cmd, args) => {
    calls.push([cmd, ...args]);
    const key = args.join(' ');
    if (!(key in table)) {
      const err = new Error('unexpected');
      err.status = 2;
      throw err;
    }
    const value = table[key];
    if (value && typeof value === 'object' && 'status' in value) {
      const err = new Error('exit');
      err.status = value.status;
      throw err;
    }
    return Buffer.from(value);
  };
  fn.calls = calls;
  return fn;
}

const baseTable = (overrides = {}) => ({
  'rev-parse --is-shallow-repository': 'false\n',
  [`merge-base --is-ancestor --end-of-options ${A} ${B}`]: '',
  [`rev-parse --verify --end-of-options ${A}^{tree}`]: `${TREE_A}\n`,
  [`rev-parse --verify --end-of-options ${B}^{tree}`]: `${TREE_B}\n`,
  [`diff-tree -r --no-renames --name-status -z --end-of-options ${A}^{commit} ${B}^{commit}`]: 'M\0README.md\0',
  ...overrides,
});

test('gitClient refuses a bad sha before calling git', () => {
  const exec = fakeExec({});
  const git = gitClient(exec);
  for (const sha of ['"; rm -rf x', 'main', 'a'.repeat(39), 'A'.repeat(40)]) {
    assert.throws(() => git.treeId(sha), { code: 'bad_sha' });
    assert.throws(() => git.hasCommit(sha), { code: 'bad_sha' });
  }
  assert.throws(() => git.blob(A, '../x'), { code: 'bad_path' });
  assert.equal(exec.calls.length, 0);
});

test('treeDifference parses NUL-separated output and keeps odd names', () => {
  const names = ['::warning::x', 'a\nb', 'with `ticks`'];
  const out = names.map((n) => `A\0${n}\0`).join('');
  const git = gitClient(fakeExec(baseTable({ [`diff-tree -r --no-renames --name-status -z --end-of-options ${A}^{commit} ${B}^{commit}`]: out })));
  const entries = treeDifference(git, A, B);
  assert.deepEqual(
    entries.map((e) => e.path),
    names,
  );
  assert.ok(entries.every((e) => e.status === 'A'));
});

test('treeDifference guards', () => {
  const diffKey = `diff-tree -r --no-renames --name-status -z --end-of-options ${A}^{commit} ${B}^{commit}`;
  const sameTree = baseTable({ [`rev-parse --verify --end-of-options ${B}^{tree}`]: `${TREE_A}\n` });
  assert.throws(() => treeDifference(gitClient(fakeExec(sameTree)), A, B), { code: 'tree_mismatch' });
  const emptyDiff = baseTable({ [diffKey]: '' });
  assert.throws(() => treeDifference(gitClient(fakeExec(emptyDiff)), A, B), { code: 'tree_mismatch' });
  const shallow = baseTable({ 'rev-parse --is-shallow-repository': 'true\n' });
  assert.throws(() => treeDifference(gitClient(fakeExec(shallow)), A, B), { code: 'shallow' });
  const failing = baseTable({ [diffKey]: { status: 128 } });
  assert.throws(() => treeDifference(gitClient(fakeExec(failing)), A, B), { code: 'git_failed' });
  const notAncestor = baseTable({ [`merge-base --is-ancestor --end-of-options ${A} ${B}`]: { status: 1 } });
  assert.throws(() => treeDifference(gitClient(fakeExec(notAncestor)), A, B), { code: 'not_ancestor' });
  const ancestorError = baseTable({ [`merge-base --is-ancestor --end-of-options ${A} ${B}`]: { status: 128 } });
  assert.throws(() => treeDifference(gitClient(fakeExec(ancestorError)), A, B), { code: 'git_failed' });
  const bufferCut = gitClient(() => {
    const err = new Error('maxBuffer');
    err.code = 'ENOBUFS';
    throw err;
  });
  assert.throws(() => treeDifference(bufferCut, A, B), { code: 'git_failed' });
  const same = {
    'rev-parse --is-shallow-repository': 'false\n',
    [`merge-base --is-ancestor --end-of-options ${A} ${A}`]: '',
    [`rev-parse --verify --end-of-options ${A}^{tree}`]: `${TREE_A}\n`,
    [`diff-tree -r --no-renames --name-status -z --end-of-options ${A}^{commit} ${A}^{commit}`]: '',
  };
  assert.deepEqual(treeDifference(gitClient(fakeExec(same)), A, A), []);
});

test('hasCommit answers false for exit 1 and 128 and throws otherwise', () => {
  const key = `cat-file -e --end-of-options ${A}^{commit}`;
  assert.equal(gitClient(fakeExec({ [key]: '' })).hasCommit(A), true);
  assert.equal(gitClient(fakeExec({ [key]: { status: 128 } })).hasCommit(A), false);
  assert.equal(gitClient(fakeExec({ [key]: { status: 1 } })).hasCommit(A), false);
  assert.throws(() => gitClient(fakeExec({ [key]: { status: 2 } })).hasCommit(A), { code: 'git_failed' });
});

test('classify: every status by path, a rename lists both paths, special entries count', () => {
  const entries = [
    { status: 'D', path: 'src/old.ts' },
    { status: 'A', path: 'src/new.ts' },
    { status: 'M', path: 'README.md' },
    { status: 'T', path: 'docs/a.md' },
    { status: 'M', path: 'eval/config/noise.json' },
  ];
  const result = classify(entries, RULE, [{ mode: '120000', path: 'eval/link' }, { mode: '160000', path: 'docs/sub' }]);
  assert.equal(result.total, 5);
  assert.deepEqual(result.affecting, ['eval/config/noise.json', 'eval/link', 'src/new.ts', 'src/old.ts']);
});

const realShallow = () => execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: ROOT }).toString().trim() === 'true';

test('treeDifference against the real repository', (t) => {
  if (realShallow()) {
    if (process.env.GITHUB_ACTIONS === 'true') assert.fail('shallow clone in CI; ts-checks needs fetch-depth 0');
    t.skip('shallow clone');
    return;
  }
  const exec = (cmd, args, opts) => execFileSync(cmd, args, { ...opts, cwd: ROOT });
  const git = gitClient(exec);
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT }).toString().trim();
  const parent = execFileSync('git', ['rev-parse', 'HEAD~1'], { cwd: ROOT }).toString().trim();
  assert.deepEqual(treeDifference(git, head, head), []);
  const expected = execFileSync('git', ['diff-tree', '-r', '--no-renames', '--name-only', '-z', parent, head], { cwd: ROOT })
    .toString()
    .split('\0')
    .filter(Boolean);
  assert.deepEqual(
    treeDifference(git, parent, head).map((e) => e.path),
    expected,
  );
  assert.equal(git.hasCommit(head), true);
  assert.equal(git.hasCommit('0'.repeat(40)), false);
  const tree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { cwd: ROOT }).toString().trim();
  assert.equal(git.hasCommit(tree), false);
  assert.ok(git.blob(head, RULE_PATH).equals(execFileSync('git', ['show', `${head}:${RULE_PATH}`], { cwd: ROOT })));
});

// ---- Task 3: tests on the committed lists

const tracked = () =>
  execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 })
    .toString()
    .split('\0')
    .filter(Boolean);

function bothListViolations(paths, rule) {
  const problems = [];
  for (const p of paths) {
    const non = rule.non_affecting.filter((e) => matches(e.pattern, p));
    const always = rule.always_affecting.filter((e) => matches(e.pattern, p));
    if (non.length === 0 || always.length === 0) continue;
    if (always.some((e) => e.pattern === p) && isAffecting(p, rule)) continue;
    problems.push(`${p}: ${non[0].pattern} and ${always[0].pattern}`);
  }
  return problems;
}

test('no tracked path matches both lists except an exact guard entry', () => {
  assert.deepEqual(bothListViolations(tracked(), RULE), []);
});

test('the registered 05.3-57-GATES.md case', () => {
  const paths = [...tracked(), GATES_57];
  assert.deepEqual(bothListViolations(paths, RULE), []);
  assert.ok(RULE.non_affecting.some((e) => matches(e.pattern, GATES_57)));
  assert.ok(RULE.always_affecting.some((e) => e.pattern === GATES_57));
  assert.equal(isAffecting(GATES_57, RULE), true);
  const without = { ...RULE, always_affecting: RULE.always_affecting.filter((e) => e.pattern !== GATES_57) };
  assert.equal(isAffecting(GATES_57, without), false);
  const overlap = { ...RULE, always_affecting: [...RULE.always_affecting, entry('.planning/phases/**')] };
  assert.notDeepEqual(bothListViolations(tracked(), overlap), []);
});

test('every tracked top-level entry is named by one list', () => {
  const tops = new Set(tracked().map((p) => p.split('/')[0]));
  const missing = [];
  for (const top of tops) {
    const probe = tracked().find((p) => p === top || p.startsWith(`${top}/`));
    const named = [...RULE.non_affecting, ...RULE.always_affecting].some((e) => matches(e.pattern, probe));
    if (!named) missing.push(`${top}: add it to always_affecting unless a reviewed change registers it as non-affecting`);
  }
  assert.deepEqual(missing, []);
});

test('registered example verdicts', () => {
  const affecting = [
    'src/lib/rag/index.ts',
    'eval/config/quality-gates.json',
    'eval/fixtures/golden.jsonl',
    'eval/fixtures/corpus/en/access-rules.en.md',
    'tests/contracts.test.ts',
    'supabase/migrations/0960_x.sql',
    'supabase/README.md',
    'docs.md/x',
    'package-lock.json',
    '.github/workflows/pr-smoke.yml',
    'voice-agent/src/agent.ts',
    'baileys-whatsapp/server.ts',
    'config/rag/model-families.json',
    'scripts/ci/check-workflows.py',
    'vercel.json',
    GATES_57,
    'eval/decisions/05.3-release-gate-carry-forward.md',
    ...BUILT_IN_GUARD.filter((g) => !g.endsWith('/**')),
  ];
  const nonAffecting = [
    'AGENTS.md',
    'README.md',
    'README_RAG_PIPELINE.md',
    '.planning/STATE.md',
    '.planning/OWNER-LIVE-RUNBOOK.md',
    '.claude/CLAUDE.md',
    '.cursor/rules/orchestration.mdc',
    'docs/vendor-data-flow.md',
  ];
  for (const p of affecting) assert.equal(isAffecting(p, RULE), true, p);
  for (const p of nonAffecting) assert.equal(isAffecting(p, RULE), false, p);
});

test('every fingerprint file is tracked and affecting', () => {
  const files = new Set(tracked());
  for (const { path: p } of RULE.fingerprint_files) {
    assert.ok(files.has(p), p);
    assert.equal(isAffecting(p, RULE), true, p);
  }
});

test('the inputs of the recorded fingerprint values are affecting', () => {
  for (const p of [
    'eval/uv.lock',
    'eval/config/judge.json',
    'eval/src/rag_eval/judge/config.py',
    'eval/src/rag_eval/judge_calibration.py',
    'src/lib/env.ts',
    'eval/config/rag-eval-env.json',
    'eval/harness/run-eval.mts',
  ]) {
    assert.equal(isAffecting(p, RULE), true, p);
  }
});

// ---- Plan 05.3-64: the decision (D-70, D-71, D-73 to D-75), stubbed GitHub, git and artifact reader

import {
  CarryError,
  REASONS,
  RESULT_KEYS,
  ageSeconds,
  compareFingerprint,
  decide,
  findAnchor,
  listGateRuns,
  orderCandidates,
  sha256Hex,
  validateAnchor,
  withinAge,
} from '../ci/release-carry.mjs';

const REPO_NAME = 'example-owner/example-repo';
const SERVER = 'https://github.com';
const BOT_USER = { login: 'github-actions[bot]', type: 'Bot' };
const C0 = '0'.repeat(39) + '1';
const ANCHOR_SHA = 'e'.repeat(40);
const MID_SHA = 'd'.repeat(40);
const TARGET_SHA = 'f'.repeat(40);
const FOREIGN_SHA = '9'.repeat(40);
const H = 'a'.repeat(64);
const ANCHOR_RUN = 100;
const CURRENT_RUN = 999;
const NOW = Date.parse('2026-12-02T10:00:00Z');

function baseFiles() {
  const rule = { ...JSON.parse(RULE_BYTES.toString('utf8')), max_age_days: 7, provenance: { source: 'owner_decision' } };
  const files = {
    [RULE_PATH]: JSON.stringify(rule),
    'eval/config/gate-population.json': JSON.stringify({ mode: 'legacy', min_items: 100, provenances: ['production'] }),
    'eval/config/release-gate.json': JSON.stringify({ required_parts: ['nightly_absolute', 'judge_floors', 'ship_check', 'pr_smoke'] }),
    'README.md': 'v0',
    'src/a.ts': 'export {};',
  };
  for (const { path: p } of rule.fingerprint_files) if (!(p in files)) files[p] = `content of ${p}`;
  return files;
}

function fakeGit(history) {
  const index = new Map(history.map((c, i) => [c.sha, i]));
  const filesOf = (sha) => {
    if (!index.has(sha)) throw new CarryError('git_failed');
    return history[index.get(sha)].files;
  };
  const treeId = (sha) => sha256Hex(JSON.stringify(Object.entries(filesOf(sha)).sort()));
  return {
    exists: (sha, p) => p in filesOf(sha),
    blob: (sha, p) => {
      const files = filesOf(sha);
      if (!(p in files)) throw new CarryError('git_failed');
      return Buffer.from(files[p]);
    },
    blobId: (sha, p) => sha256Hex(Buffer.from(filesOf(sha)[p])),
    hasCommit: (sha) => index.has(sha),
    isAncestor: (a, b) => {
      if (!index.has(a) || !index.has(b)) throw new CarryError('git_failed');
      return index.get(a) <= index.get(b);
    },
    distance: (a, b) => index.get(b) - index.get(a),
    isShallow: () => false,
    treeId,
    diffNames: (a, b) => {
      const fa = filesOf(a);
      const fb = filesOf(b);
      const entries = [];
      for (const p of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
        if (!(p in fa)) entries.push({ status: 'A', path: p });
        else if (!(p in fb)) entries.push({ status: 'D', path: p });
        else if (fa[p] !== fb[p]) entries.push({ status: 'M', path: p });
      }
      return entries;
    },
    specialEntries: () => [],
  };
}

function gateRunOf(id, sha, extra = {}) {
  return {
    id,
    path: '.github/workflows/rag-release-gate.yml',
    head_branch: 'main',
    head_sha: TARGET_SHA,
    event: 'workflow_dispatch',
    status: 'completed',
    conclusion: 'success',
    display_title: `rag-release-gate ${sha}`,
    repository: { full_name: REPO_NAME },
    run_attempt: 1,
    run_started_at: '2026-11-30T09:00:00Z',
    created_at: '2026-11-30T09:00:00Z',
    ...extra,
  };
}

function resultFor(sha, files, extra = {}) {
  const rule = JSON.parse(files[RULE_PATH]);
  const fp = {};
  for (const { name, path: p } of rule.fingerprint_files) fp[name] = sha256Hex(Buffer.from(files[p]));
  return {
    sha,
    result: 'passed',
    skip_reason: null,
    parts: [
      { part: 'nightly_absolute', result: 'passed', reason: null },
      { part: 'judge_floors', result: 'passed', reason: null },
      { part: 'ship_check', result: 'not_applicable', reason: 'population_legacy' },
      { part: 'pr_smoke', result: 'passed', reason: null },
    ],
    gate_file_hashes: {},
    changed_gate_files: [],
    source: 'ci',
    actor: 'github-actions[bot]',
    override_reason: null,
    report_hashes: {},
    gate_input_fingerprint: { files: fp, recorded: { judge_running: H, effective_config: H }, golden_set_version: 14 },
    carried_from: null,
    created_at: '2026-11-30T10:00:00Z',
    ...extra,
  };
}

function artifactOf(runId, extra = {}) {
  return { id: runId * 10, name: 'rag-release-gate', expired: false, size_in_bytes: 2048, workflow_run: { id: runId }, created_at: '2026-11-30T10:01:00Z', ...extra };
}

function successStatus(runId, extra = {}) {
  return { context: 'rag-release-gate', state: 'success', description: 'passed', creator: BOT_USER, target_url: `${SERVER}/${REPO_NAME}/actions/runs/${runId}`, ...extra };
}

/** A passing world: the anchor two commits back, a documentation-only difference; each test changes one thing. */
function world() {
  const f0 = baseFiles();
  const f1 = { ...f0, 'README.md': 'v1' };
  const f2 = { ...f1, 'README.md': 'v2', 'docs/new.md': 'doc' };
  const w = {
    history: [
      { sha: C0, files: f0 },
      { sha: ANCHOR_SHA, files: f0 },
      { sha: MID_SHA, files: f1 },
      { sha: TARGET_SHA, files: f2 },
    ],
    runs: [gateRunOf(ANCHOR_RUN, ANCHOR_SHA)],
    jobs: {},
    artifacts: { [ANCHOR_RUN]: [artifactOf(ANCHOR_RUN)] },
    statuses: { [ANCHOR_SHA]: [successStatus(ANCHOR_RUN)] },
    results: {},
    calls: [],
    now: NOW,
    input: { targetSha: TARGET_SHA, repo: REPO_NAME, serverUrl: SERVER, currentRunId: CURRENT_RUN, fullRun: false },
    pageSize: 100,
    totalCount: null,
  };
  w.results[ANCHOR_RUN] = Buffer.from(JSON.stringify(resultFor(ANCHOR_SHA, f0)));
  return w;
}

function depsOf(w) {
  const record = (name) => w.calls.push(name);
  const github = {
    defaultBranch: async () => (record('defaultBranch'), 'main'),
    listWorkflowRuns: async (page) => {
      record('listWorkflowRuns');
      const start = (page - 1) * w.pageSize;
      return { total_count: w.totalCount ?? w.runs.length, workflow_runs: w.runs.slice(start, start + w.pageSize) };
    },
    run: async (id) => (record('run'), w.runs.find((r) => String(r.id) === String(id)) ?? null),
    jobs: async (id) => (record('jobs'), w.jobs[id] ?? [{ name: 'status-pending', conclusion: 'success' }, { name: 'gate', conclusion: 'success' }]),
    artifacts: async (id) => (record('artifacts'), w.artifacts[id] ?? []),
    statuses: async (sha) => (record('statuses'), w.statuses[sha] ?? []),
  };
  return {
    github,
    git: fakeGit(w.history),
    readAnchorResult: async (runId) => {
      record('readAnchorResult');
      if (!(runId in w.results)) throw new Error('no artifact');
      return { bytes: w.results[runId] };
    },
    now: () => w.now,
    deadline: w.now + 60_000,
  };
}

const decideIn = (w) => decide(w.input, depsOf(w));
const setResult = (w, runId, mutate) => {
  const value = JSON.parse(w.results[runId].toString('utf8'));
  mutate(value);
  w.results[runId] = Buffer.from(JSON.stringify(value));
};

test('decide: the passing world carries from the anchor two commits back', async () => {
  const w = world();
  const d = await decideIn(w);
  assert.equal(d.decision, 'carried', JSON.stringify(d));
  assert.equal(d.reason, null);
  assert.equal(d.anchor.sha, ANCHOR_SHA);
  assert.notEqual(d.anchor.sha, TARGET_SHA);
  assert.equal(d.anchor.runId, ANCHOR_RUN);
  assert.equal(d.anchor.createdAt, '2026-11-30T10:00:00Z');
  assert.equal(d.anchor.resultSha256, sha256Hex(w.results[ANCHOR_RUN]));
  assert.equal(d.maxAgeDays, 7);
  assert.equal(d.differingPaths, 2);
  assert.deepEqual(d.affectingPaths, []);
  assert.equal(d.ruleSha256, sha256Hex(Buffer.from(w.history[3].files[RULE_PATH])));
});

test('decide: forced_full_run makes no GitHub call', async () => {
  const w = world();
  w.input.fullRun = true;
  const d = await decideIn(w);
  assert.equal(d.reason, REASONS.forced_full_run);
  assert.equal(d.decision, 'full');
  assert.deepEqual(w.calls, []);
});

test('decide: carry_forward_off for a missing rule, an invalid rule or max_age_days null, without GitHub calls', async () => {
  const cases = {
    missing: (files) => delete files[RULE_PATH],
    invalid: (files) => (files[RULE_PATH] = '{not json'),
    nullN: (files) => (files[RULE_PATH] = JSON.stringify(ruleObject({ max_age_days: null, provenance: { source: 'defaults' } }))),
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const w = world();
    mutate(w.history[3].files);
    const d = await decideIn(w);
    assert.equal(d.reason, REASONS.carry_forward_off, name);
    assert.equal(d.anchor, null, name);
    assert.deepEqual(w.calls, [], name);
  }
});

test('decide: population_real for mode real or an unreadable population file', async () => {
  for (const value of [JSON.stringify({ mode: 'real' }), '{bad', undefined]) {
    const w = world();
    if (value === undefined) delete w.history[3].files['eval/config/gate-population.json'];
    else w.history[3].files['eval/config/gate-population.json'] = value;
    assert.equal((await decideIn(w)).reason, REASONS.population_real, String(value));
  }
});

test('decide: unknown_part for a required part list other than the four names', async () => {
  for (const parts of [
    ['nightly_absolute', 'judge_floors', 'ship_check', 'pr_smoke', 'manual_review'],
    ['nightly_absolute', 'judge_floors', 'ship_check'],
    ['nightly_absolute', 'judge_floors', 'pr_smoke'],
    ['nightly_absolute', 'judge_floors', 'ship_check', 'ship_check'],
  ]) {
    const w = world();
    w.history[3].files['eval/config/release-gate.json'] = JSON.stringify({ required_parts: parts });
    assert.equal((await decideIn(w)).reason, REASONS.unknown_part, parts.join(','));
  }
});

test('decide: a second dispatch on an already gated sha is no_anchor, never carried', async () => {
  const w = world();
  w.input.targetSha = ANCHOR_SHA;
  w.statuses[ANCHOR_SHA] = [
    { context: 'rag-release-gate', state: 'pending', description: 'release gate running', creator: BOT_USER, target_url: `${SERVER}/${REPO_NAME}/actions/runs/${CURRENT_RUN}` },
    successStatus(ANCHOR_RUN),
  ];
  const d = await decideIn(w);
  assert.equal(d.decision, 'full');
  assert.equal(d.reason, REASONS.no_anchor);
  assert.equal(d.anchor, null);
});

test('decide: anchor_too_old at N days plus one second; exactly N days carries', async () => {
  const created = Date.parse('2026-11-30T10:00:00Z');
  const w = world();
  w.now = created + 7 * 86400 * 1000;
  assert.equal((await decideIn(w)).decision, 'carried');
  const old = world();
  old.now = created + (7 * 86400 + 1) * 1000;
  assert.equal((await decideIn(old)).reason, REASONS.anchor_too_old);
});

test('decide: rule_changed when the rule blob differs between anchor and target', async () => {
  const w = world();
  const rule = JSON.parse(w.history[3].files[RULE_PATH]);
  rule.non_affecting = [...rule.non_affecting];
  rule.always_affecting = [...rule.always_affecting, { pattern: 'newdir/**', reason: 'a reason long enough' }];
  w.history[3].files[RULE_PATH] = JSON.stringify(rule);
  assert.equal((await decideIn(w)).reason, REASONS.rule_changed);
});

test('decide: the age check comes before rule_changed and the path check after it', async () => {
  const w = world();
  w.history[3].files[RULE_PATH] = w.history[3].files[RULE_PATH] + ' ';
  w.history[3].files['src/a.ts'] = 'changed';
  w.now = NOW + 30 * 86400 * 1000;
  assert.equal((await decideIn(w)).reason, REASONS.anchor_too_old);
  w.now = NOW;
  assert.equal((await decideIn(w)).reason, REASONS.rule_changed);
});

test('decide: affecting_paths lists the affecting paths; a non-affecting-only difference carries', async () => {
  const w = world();
  w.history[3].files['src/a.ts'] = 'changed';
  w.history[3].files['voice-agent/x.ts'] = 'new';
  const d = await decideIn(w);
  assert.equal(d.reason, REASONS.affecting_paths);
  assert.deepEqual(d.affectingPaths, ['src/a.ts', 'voice-agent/x.ts']);
  assert.equal(d.anchor, null);
});

test('decide: fingerprint_mismatch cases', async () => {
  const cases = {
    unequalValue: (w) => setResult(w, ANCHOR_RUN, (r) => (r.gate_input_fingerprint.files.noise = H)),
    missingName: (w) => setResult(w, ANCHOR_RUN, (r) => delete r.gate_input_fingerprint.files.noise),
    extraName: (w) => setResult(w, ANCHOR_RUN, (r) => (r.gate_input_fingerprint.files.extra = H)),
    missingRecorded: (w) => setResult(w, ANCHOR_RUN, (r) => delete r.gate_input_fingerprint.recorded.judge_running),
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const w = world();
    mutate(w);
    assert.equal((await decideIn(w)).reason, REASONS.fingerprint_mismatch, name);
  }
});

test('decide: a listed file missing at the target is fingerprint_mismatch', async () => {
  const w = world();
  const rule = JSON.parse(w.history[3].files[RULE_PATH]);
  const p = rule.fingerprint_files.find((e) => e.name === 'noise').path;
  for (const c of w.history) delete c.files[p];
  setResult(w, ANCHOR_RUN, (r) => (r.gate_input_fingerprint.files.noise = H));
  assert.equal((await decideIn(w)).reason, REASONS.fingerprint_mismatch);
});

test('decide: an equal fingerprint with a changed guard path is affecting_paths (threat 8)', async () => {
  const w = world();
  w.history[3].files['scripts/ci/post-release-status.mjs'] = 'changed';
  assert.equal((await decideIn(w)).reason, REASONS.affecting_paths);
});

test('decide follows the blobs at the target, not a working tree', async () => {
  const w = world();
  const deps = depsOf(w);
  const workingTree = { [RULE_PATH]: '{}', 'eval/config/gate-population.json': JSON.stringify({ mode: 'real' }) };
  deps.readWorkingTree = () => workingTree;
  assert.equal((await decide(w.input, deps)).decision, 'carried');
});

test('decide: decision_error for throwing stubs, an incomplete listing, a passed deadline and a rejected promise', async () => {
  const cases = {
    gitThrows: (deps) => (deps.git.isShallow = () => { throw new Error('boom'); }),
    githubThrows: (deps) => (deps.github.defaultBranch = async () => { throw new Error('boom'); }),
    listingRejects: (deps) => (deps.github.listWorkflowRuns = () => Promise.reject(new Error('boom'))),
    listingShort: (deps) => (deps.github.listWorkflowRuns = async () => ({ total_count: 5, workflow_runs: [] })),
    deadline: (deps) => (deps.deadline = NOW - 1),
    noNow: (deps) => (deps.now = undefined),
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const w = world();
    const deps = depsOf(w);
    mutate(deps);
    const d = await decide(w.input, deps);
    assert.equal(d.decision, 'full', name);
    assert.equal(d.reason, REASONS.decision_error, name);
    assert.equal(d.anchor, null, name);
  }
});

test('decide: an anchor reader that throws is no_anchor (validation never throws)', async () => {
  const w = world();
  const deps = depsOf(w);
  deps.readAnchorResult = async () => { throw new Error('download failed'); };
  assert.equal((await decide(w.input, deps)).reason, REASONS.no_anchor);
});

test('decide: bad input is decision_error', async () => {
  for (const patch of [{ targetSha: 'main' }, { repo: 'not a repo' }, { currentRunId: 'x' }, { fullRun: 'yes' }]) {
    const w = world();
    Object.assign(w.input, patch);
    assert.equal((await decideIn(w)).reason, REASONS.decision_error, JSON.stringify(patch));
  }
});

test('decide: every full reason has no anchor and carried always has one', async () => {
  const w = world();
  const carried = await decideIn(w);
  assert.ok(carried.anchor);
  const f = world();
  f.history[3].files['src/a.ts'] = 'x';
  assert.equal((await decideIn(f)).anchor, null);
  assert.equal(Object.keys(REASONS).length, 11);
});

// listing and walk (Task 1)

test('listGateRuns reads pages until total_count and refuses a short or malformed listing', async () => {
  const runs = Array.from({ length: 250 }, (_, i) => gateRunOf(i + 1, ANCHOR_SHA));
  const pager = (total, list) => ({ listWorkflowRuns: async (page) => ({ total_count: total, workflow_runs: list.slice((page - 1) * 100, page * 100) }) });
  assert.equal((await listGateRuns(pager(250, runs))).length, 250);
  await assert.rejects(listGateRuns(pager(260, runs)), { code: 'listing_incomplete' });
  const many = Array.from({ length: 1100 }, (_, i) => gateRunOf(i + 1, ANCHOR_SHA));
  await assert.rejects(listGateRuns(pager(1100, many)), { code: 'listing_incomplete' });
  await assert.rejects(listGateRuns({ listWorkflowRuns: async () => ({ total_count: 1 }) }), { code: 'listing_incomplete' });
  await assert.rejects(listGateRuns({ listWorkflowRuns: async () => null }), { code: 'listing_incomplete' });
});

test('orderCandidates: distance, then newest, then highest id; the current run and foreign titles are left out', () => {
  const w = world();
  const git = fakeGit(w.history);
  const runs = [
    gateRunOf(1, C0, { created_at: '2026-11-29T00:00:00Z' }),
    gateRunOf(2, ANCHOR_SHA, { created_at: '2026-11-29T00:00:00Z' }),
    gateRunOf(3, ANCHOR_SHA, { created_at: '2026-11-30T00:00:00Z' }),
    gateRunOf(4, TARGET_SHA),
    gateRunOf(CURRENT_RUN, TARGET_SHA),
    gateRunOf(5, ANCHOR_SHA, { display_title: 'something else' }),
    gateRunOf(6, MID_SHA, { created_at: '2026-11-30T00:00:00Z' }),
    gateRunOf(7, MID_SHA, { created_at: '2026-11-30T00:00:00Z' }),
  ];
  const ordered = orderCandidates(runs, git, TARGET_SHA, CURRENT_RUN).map((e) => e.run.id);
  assert.deepEqual(ordered, [4, 7, 6, 3, 2, 1]);
});

test('orderCandidates: a sha the clone does not hold is dropped without calling isAncestor', () => {
  const w = world();
  const git = fakeGit(w.history);
  let asked = false;
  const original = git.isAncestor;
  git.isAncestor = (a, b) => {
    if (a === FOREIGN_SHA) asked = true;
    return original(a, b);
  };
  const runs = [gateRunOf(1, ANCHOR_SHA), gateRunOf(2, FOREIGN_SHA, { created_at: '2026-12-01T00:00:00Z' })];
  const without = orderCandidates([runs[0]], git, TARGET_SHA, CURRENT_RUN).map((e) => e.run.id);
  const withForeign = orderCandidates(runs, git, TARGET_SHA, CURRENT_RUN).map((e) => e.run.id);
  assert.deepEqual(withForeign, without);
  assert.equal(asked, false);
});

test('orderCandidates: a run on a commit that is not an ancestor is never a candidate', () => {
  const w = world();
  w.history.push({ sha: 'c'.repeat(40), files: w.history[3].files });
  const git = fakeGit(w.history);
  const ordered = orderCandidates([gateRunOf(1, 'c'.repeat(40)), gateRunOf(2, ANCHOR_SHA)], git, TARGET_SHA, CURRENT_RUN);
  assert.deepEqual(ordered.map((e) => e.run.id), [2]);
});

test('findAnchor: a carried run on the target is stepped over to the full run behind it', async () => {
  const w = world();
  w.runs.push(gateRunOf(200, TARGET_SHA, { created_at: '2026-12-01T00:00:00Z' }));
  w.jobs[200] = [{ name: 'decide', conclusion: 'success' }, { name: 'gate', conclusion: 'skipped' }];
  w.artifacts[200] = [{ name: 'rag-release-gate-decision' }];
  const deps = depsOf(w);
  const ordered = orderCandidates(w.runs, deps.git, TARGET_SHA, CURRENT_RUN);
  const found = await findAnchor(ordered, deps.github);
  assert.equal(found.candidate.run.id, ANCHOR_RUN);
  const d = await decide(w.input, deps);
  assert.equal(d.decision, 'carried');
  assert.equal(d.anchor.runId, ANCHOR_RUN);
});

test('findAnchor: a pending run nearer than an older success ends with anchor_not_passed', async () => {
  const w = world();
  w.runs.push(gateRunOf(201, MID_SHA, { status: 'in_progress', conclusion: null }));
  const d = await decideIn(w);
  assert.equal(d.reason, REASONS.anchor_not_passed);
  assert.equal(d.candidate.runId, 201);
});

test('findAnchor: a failed full run nearer than an older success decides alone', async () => {
  const w = world();
  w.runs.push(gateRunOf(202, MID_SHA, { conclusion: 'failure' }));
  w.artifacts[202] = [artifactOf(202)];
  w.results[202] = Buffer.from(JSON.stringify(resultFor(MID_SHA, w.history[2].files, { result: 'failed', parts: [{ part: 'nightly_absolute', result: 'failed', reason: 'false_answer_rate' }] })));
  const d = await decideIn(w);
  assert.equal(d.reason, REASONS.anchor_not_passed);
  assert.equal(d.candidate.runId, 202);
});

test('findAnchor: a skipped gate job with a result artifact, or unreadable jobs, is not stepped over', async () => {
  const w = world();
  w.runs.push(gateRunOf(203, TARGET_SHA));
  w.jobs[203] = [{ name: 'gate', conclusion: 'skipped' }];
  w.artifacts[203] = [artifactOf(203)];
  const deps = depsOf(w);
  let found = await findAnchor(orderCandidates(w.runs, deps.git, TARGET_SHA, CURRENT_RUN), deps.github);
  assert.equal(found.candidate.run.id, 203);
  deps.github.jobs = async () => { throw new Error('boom'); };
  found = await findAnchor(orderCandidates(w.runs, deps.git, TARGET_SHA, CURRENT_RUN), deps.github);
  assert.equal(found.candidate.run.id, 203);
  assert.deepEqual(await findAnchor([], deps.github), { stop: REASONS.no_anchor });
});

test('decide: two runs on one sha, the newer decides', async () => {
  const w = world();
  w.runs.push(gateRunOf(204, ANCHOR_SHA, { created_at: '2026-11-30T12:00:00Z', conclusion: 'failure' }));
  assert.equal((await decideIn(w)).candidate.runId, 204);
});

// validation (Task 2)

async function validateIn(w) {
  const deps = depsOf(w);
  const run = w.runs.find((r) => r.id === ANCHOR_RUN);
  return validateAnchor(run, { repo: REPO_NAME, serverUrl: SERVER, defaultBranch: 'main' }, deps);
}

test('validateAnchor accepts the passing anchor', async () => {
  const v = await validateIn(world());
  assert.equal(v.ok, true);
  assert.equal(v.anchor.runId, ANCHOR_RUN);
});

const NOT_PASSED_CASES = {
  resultFailed: (w) => setResult(w, ANCHOR_RUN, (r) => { r.result = 'failed'; r.parts[0] = { part: 'nightly_absolute', result: 'failed', reason: 'x' }; }),
  resultSkipped: (w) => setResult(w, ANCHOR_RUN, (r) => { r.result = 'skipped'; r.skip_reason = 'judge_keys_missing'; }),
  sourceOverride: (w) => setResult(w, ANCHOR_RUN, (r) => { r.source = 'override'; r.override_reason = 'synthetic emergency reason'; }),
  sourceLocal: (w) => setResult(w, ANCHOR_RUN, (r) => (r.source = 'local_prerelease')),
  conclusionFailureWithFailedResult: (w) => {
    w.runs[0].conclusion = 'failure';
    setResult(w, ANCHOR_RUN, (r) => (r.result = 'failed'));
  },
};
for (const [name, mutate] of Object.entries(NOT_PASSED_CASES)) {
  test(`validateAnchor: anchor_not_passed when ${name}`, async () => {
    const w = world();
    mutate(w);
    const v = await validateIn(w);
    assert.equal(v.ok, false);
    assert.equal(v.reason, REASONS.anchor_not_passed);
  });
}

const NO_ANCHOR_CASES = {
  anotherPath: (w) => (w.runs[0].path = '.github/workflows/spoof.yml'),
  anotherBranch: (w) => (w.runs[0].head_branch = 'feature'),
  anotherRepository: (w) => (w.runs[0].repository = { full_name: 'other-owner/other-repo' }),
  conclusionFailureNothingReadable: (w) => { w.runs[0].conclusion = 'failure'; delete w.results[ANCHOR_RUN]; },
  statusNotSuccess: (w) => (w.statuses[ANCHOR_SHA] = [successStatus(ANCHOR_RUN, { state: 'failure' })]),
  statusFromAnotherRun: (w) => {
    w.runs.push(gateRunOf(300, ANCHOR_SHA, { created_at: '2026-11-29T00:00:00Z' }));
    w.statuses[ANCHOR_SHA] = [successStatus(300)];
  },
  statusWithoutRunUrl: (w) => (w.statuses[ANCHOR_SHA] = [successStatus(ANCHOR_RUN, { target_url: undefined })]),
  statusByAdminUser: (w) => (w.statuses[ANCHOR_SHA] = [successStatus(ANCHOR_RUN, { creator: { login: 'octo-admin', type: 'User' } })]),
  secondAttempt: (w) => (w.runs[0].run_attempt = 2),
  noArtifact: (w) => (w.artifacts[ANCHOR_RUN] = []),
  twoArtifacts: (w) => (w.artifacts[ANCHOR_RUN] = [artifactOf(ANCHOR_RUN), artifactOf(ANCHOR_RUN, { id: 7 })]),
  expiredArtifact: (w) => (w.artifacts[ANCHOR_RUN] = [artifactOf(ANCHOR_RUN, { expired: true })]),
  foreignArtifact: (w) => (w.artifacts[ANCHOR_RUN] = [artifactOf(ANCHOR_RUN, { workflow_run: { id: 5 } })]),
  hugeArtifact: (w) => (w.artifacts[ANCHOR_RUN] = [artifactOf(ANCHOR_RUN, { size_in_bytes: 20 * 1024 * 1024 + 1 })]),
  readerThrows: (w) => delete w.results[ANCHOR_RUN],
  bytesTooLarge: (w) => (w.results[ANCHOR_RUN] = Buffer.alloc(1024 * 1024 + 1, 0x20)),
  notJson: (w) => (w.results[ANCHOR_RUN] = Buffer.from('{not json')),
  unknownKey: (w) => setResult(w, ANCHOR_RUN, (r) => (r.extra = 1)),
  anotherSha: (w) => setResult(w, ANCHOR_RUN, (r) => (r.sha = MID_SHA)),
  carriedBlock: (w) => setResult(w, ANCHOR_RUN, (r) => (r.carried_from = { anchor_sha: C0 })),
  noFingerprint: (w) => setResult(w, ANCHOR_RUN, (r) => (r.gate_input_fingerprint = null)),
  partNotPassed: (w) => setResult(w, ANCHOR_RUN, (r) => (r.parts[1] = { part: 'judge_floors', result: 'skipped', reason: 'x' })),
  dateOnlyCreatedAt: (w) => setResult(w, ANCHOR_RUN, (r) => (r.created_at = '2026-11-30')),
  createdBeforeRunStart: (w) => setResult(w, ANCHOR_RUN, (r) => (r.created_at = '2026-11-30T08:59:59Z')),
  createdLongAfterArtifact: (w) => setResult(w, ANCHOR_RUN, (r) => (r.created_at = '2026-11-30T10:03:01Z')),
};
for (const [name, mutate] of Object.entries(NO_ANCHOR_CASES)) {
  test(`validateAnchor: no_anchor when ${name}`, async () => {
    const w = world();
    mutate(w);
    const v = await validateIn(w);
    assert.equal(v.ok, false);
    assert.equal(v.reason, REASONS.no_anchor);
  });
}

test('validateAnchor: created_at exactly 120 seconds after the artifact is accepted', async () => {
  const w = world();
  setResult(w, ANCHOR_RUN, (r) => (r.created_at = '2026-11-30T10:03:00Z'));
  assert.equal((await validateIn(w)).ok, true);
});

test('ageSeconds counts from the older of the result and the artifact; withinAge boundary; null never carries', () => {
  const anchor = { createdMs: Date.parse('2026-11-30T10:00:00Z'), artifactCreatedMs: Date.parse('2026-11-30T09:59:00Z') };
  assert.equal(ageSeconds(anchor, Date.parse('2026-11-30T10:00:00Z')), 60);
  assert.equal(withinAge(7 * 86400, 7), true);
  assert.equal(withinAge(7 * 86400 + 1, 7), false);
  assert.equal(withinAge(0, null), false);
});

test('decide: a clock more than 120 seconds ahead of now is no_anchor', async () => {
  const w = world();
  w.now = Date.parse('2026-11-30T09:57:59Z');
  w.runs[0].run_started_at = '2026-11-30T09:00:00Z';
  const d = await decideIn(w);
  assert.equal(d.reason, REASONS.no_anchor);
});

test('the result key set equals the committed schema', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'rag-sidecar/schemas/ReleaseGateResult.schema.json'), 'utf8'));
  assert.deepEqual(Object.keys(schema.properties).sort(), [...RESULT_KEYS].sort());
});

test('compareFingerprint is false without a fingerprint', () => {
  const w = world();
  const rule = JSON.parse(w.history[3].files[RULE_PATH]);
  assert.equal(compareFingerprint(rule, null, fakeGit(w.history), TARGET_SHA), false);
});

// ---- Plan 05.3-65: fresh pr-smoke parity, carried result, summary, command line

import os from 'node:os';
import {
  buildCarriedResult,
  decisionRecord,
  prSmokeFromResponse,
  renderSummary,
  reportOnlyWarnings,
} from '../ci/release-carry.mjs';
import { anchorResultReader, githubClient, main as cliMain } from '../ci/release-carry-cli.mjs';
import { statusFromResult } from '../ci/post-release-status.mjs';

const PR_SMOKE_CASES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/tests/fixtures/pr-smoke-cases.json'), 'utf8')).cases;

test('prSmokeFromResponse matches every case of pr-smoke-cases.json (Python parity)', () => {
  let compared = 0;
  for (const c of PR_SMOKE_CASES) {
    const part = prSmokeFromResponse(c.http_status, c.body);
    assert.deepEqual({ result: part.result, reason: part.reason }, c.expected, c.name);
    compared += 1;
  }
  assert.equal(compared, PR_SMOKE_CASES.length);
  assert.equal(new Set(PR_SMOKE_CASES.map((c) => c.name)).size, PR_SMOKE_CASES.length);
});

async function carriedDecision() {
  const w = world();
  return { w, d: await decideIn(w) };
}

const REQUIRED = ['nightly_absolute', 'judge_floors', 'ship_check', 'pr_smoke'];
const SMOKE_PASSED = { part: 'pr_smoke', result: 'passed', reason: null };
const SMOKE_FAILED = { part: 'pr_smoke', result: 'failed', reason: 'pr_smoke_failed' };
const SMOKE_SKIPPED = { part: 'pr_smoke', result: 'skipped', reason: 'pr_smoke_not_completed' };

test('buildCarriedResult: passed, failed and skipped pr_smoke map through statusFromResult', async () => {
  const { d } = await carriedDecision();
  const build = (prSmoke) => buildCarriedResult({ targetSha: TARGET_SHA, decision: d, prSmoke, requiredParts: REQUIRED, nowMs: NOW });
  const passed = build(SMOKE_PASSED);
  assert.equal(passed.result, 'passed');
  assert.equal(passed.created_at, '2026-12-02T10:00:00Z');
  assert.equal(passed.gate_input_fingerprint, null);
  assert.deepEqual(passed.parts.map((p) => p.part), REQUIRED);
  assert.deepEqual(passed.parts.slice(0, 3).map((p) => p.reason), ['carried_forward', 'carried_forward', 'carried_forward']);
  assert.equal(passed.parts[2].result, 'not_applicable');
  assert.deepEqual(passed.carried_from.anchor_parts, d.anchor.parts);
  assert.equal(passed.carried_from.anchor_run_id, ANCHOR_RUN);
  assert.equal(passed.carried_from.max_age_days, 7);
  assert.deepEqual(statusFromResult(passed, TARGET_SHA, { expectCarried: true }), {
    state: 'success',
    description: `carried from ${ANCHOR_SHA.slice(0, 12)} run ${ANCHOR_RUN} 2026-11-30`,
  });
  const failed = build(SMOKE_FAILED);
  assert.equal(failed.result, 'failed');
  assert.deepEqual(statusFromResult(failed, TARGET_SHA, { expectCarried: true }), { state: 'failure', description: 'failed: pr_smoke' });
  const skipped = build(SMOKE_SKIPPED);
  assert.equal(skipped.skip_reason, 'pr_smoke_not_completed');
  assert.deepEqual(statusFromResult(skipped, TARGET_SHA, { expectCarried: true }), { state: 'failure', description: 'skipped: pr_smoke_not_completed' });
});

test('renderSummary: decision, N, anchor link, counts and parts; full names its reason', async () => {
  const { d } = await carriedDecision();
  const text = renderSummary(d, { serverUrl: SERVER, repo: REPO_NAME, targetSha: TARGET_SHA, prSmoke: SMOKE_PASSED });
  assert.match(text, /\*\*carried\*\*/);
  assert.match(text, /N: 7 days/);
  assert.ok(text.includes(`[${ANCHOR_RUN}](${SERVER}/${REPO_NAME}/actions/runs/${ANCHOR_RUN})`));
  assert.match(text, /Differing paths: 2/);
  assert.match(text, /`ship_check`: not_applicable \(population_legacy\)/);
  const off = renderSummary({ decision: 'full', reason: 'carry_forward_off', maxAgeDays: null, affectingPaths: [] }, { targetSha: TARGET_SHA });
  assert.match(off, /\*\*full\*\* \(`carry_forward_off`\)/);
  assert.match(off, /N: off/);
  const failedSmoke = renderSummary(d, { serverUrl: SERVER, repo: REPO_NAME, targetSha: TARGET_SHA, prSmoke: SMOKE_FAILED });
  assert.match(failedSmoke, /pr-smoke is not passed on this commit\. Nothing was spent\. Dispatch again after pr-smoke is green\./);
});

test('renderSummary: affecting paths are capped, cut and cannot leave the code block', () => {
  const planted = ['::error::x', 'a\nb', 'x```y', 'z'.repeat(300), ...Array.from({ length: 30 }, (_, i) => `src/f${i}.ts`)];
  const text = renderSummary({ decision: 'full', reason: 'affecting_paths', maxAgeDays: 7, affectingPaths: planted, differingPaths: 34 });
  const lines = text.split('\n');
  const open = lines.indexOf('```text');
  const close = lines.indexOf('```', open + 1);
  assert.ok(open > 0 && close > open);
  assert.equal(close - open - 1, 20);
  assert.equal(lines.filter((l) => l.startsWith('```')).length, 2);
  for (const l of lines.slice(open + 1, close)) assert.ok(l.length <= 200 && !l.includes('`'));
  assert.ok(lines.slice(0, open).every((l) => !l.startsWith('::')));
  assert.ok(lines.slice(close + 1).every((l) => !l.startsWith('::')));
  assert.ok(text.includes('34 affecting paths in total') || text.includes(`${planted.length} affecting paths in total`));
});

test('reportOnlyWarnings and decisionRecord', async () => {
  const parts = [
    { part: 'nightly_absolute', result: 'passed', reason: 'report_only_ceilings' },
    { part: 'judge_floors', result: 'passed', reason: null },
  ];
  assert.deepEqual(reportOnlyWarnings(parts), ['::warning::nightly_absolute is report-only, not gating: report_only_ceilings']);
  const { d } = await carriedDecision();
  const record = decisionRecord(d, { targetSha: TARGET_SHA, nowMs: NOW });
  assert.equal(record.decision, 'carried');
  assert.equal(record.reason, null);
  assert.equal(record.anchor_run_id, ANCHOR_RUN);
  assert.equal(record.max_age_days, 7);
});

// command line

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'release-carry-cli-'));
}

const CLI_ENV = {
  GITHUB_REPOSITORY: REPO_NAME,
  GATE_SHA: TARGET_SHA,
  GITHUB_RUN_ID: String(CURRENT_RUN),
  GITHUB_SERVER_URL: SERVER,
  GH_TOKEN: 'placeholder-token',
  FULL_RUN: 'false',
};

function cliDeps(w, extra = {}) {
  const base = depsOf(w);
  const lines = [];
  let checkRunCalls = 0;
  const github = {
    ...base.github,
    checkRuns: async () => {
      checkRunCalls += 1;
      return { status: 200, body: { check_runs: [{ id: 1, status: 'completed', conclusion: 'success', completed_at: '2026-12-01T00:00:00Z' }] } };
    },
  };
  return {
    deps: { github, git: base.git, readAnchorResult: base.readAnchorResult, now: () => w.now, log: (l) => lines.push(l), error: (l) => lines.push(l), ...extra },
    lines,
    checkRunCalls: () => checkRunCalls,
  };
}

test('cli decide: a carried decision writes both files, the summary and one log line', async () => {
  const w = world();
  w.history[3].files['docs/::warning::planted.md'] = 'x';
  const dir = tmpDir();
  const summary = path.join(dir, 'summary.md');
  const { deps, lines, checkRunCalls } = cliDeps(w);
  const code = await cliMain(['decide', '--out', dir], { ...CLI_ENV, GITHUB_STEP_SUMMARY: summary }, deps);
  assert.equal(code, 0);
  const record = JSON.parse(fs.readFileSync(path.join(dir, 'decision.json'), 'utf8'));
  assert.equal(record.decision, 'carried');
  const result = JSON.parse(fs.readFileSync(path.join(dir, 'release-gate.json'), 'utf8'));
  assert.equal(result.result, 'passed');
  assert.equal(result.sha, TARGET_SHA);
  assert.equal(checkRunCalls(), 1);
  assert.match(fs.readFileSync(summary, 'utf8'), /\*\*carried\*\*/);
  assert.deepEqual(lines, [`[Release Gate] ${TARGET_SHA.slice(0, 12)} decision: carried from run ${ANCHOR_RUN}`]);
  assert.ok(lines.every((l) => !l.includes('planted')));
});

test('cli decide: a full decision writes decision.json only and removes a stale result', async () => {
  const w = world();
  w.history[3].files['src/a.ts'] = 'changed';
  w.history[3].files['src/planted-path.ts'] = 'x';
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'release-gate.json'), '{"stale":true}');
  const { deps, lines } = cliDeps(w);
  assert.equal(await cliMain(['decide', '--out', dir], CLI_ENV, deps), 0);
  assert.equal(fs.existsSync(path.join(dir, 'release-gate.json')), false);
  const record = JSON.parse(fs.readFileSync(path.join(dir, 'decision.json'), 'utf8'));
  assert.equal(record.reason, 'affecting_paths');
  assert.deepEqual(lines, [`[Release Gate] ${TARGET_SHA.slice(0, 12)} decision: full (affecting_paths)`]);
  assert.ok(lines.every((l) => !l.includes('planted-path')));
});

test('cli decide: FULL_RUN true is forced_full_run without GitHub; other values are decision_error', async () => {
  for (const [value, reason] of [['true', 'forced_full_run'], ['maybe', 'decision_error']]) {
    const w = world();
    const dir = tmpDir();
    const { deps } = cliDeps(w);
    assert.equal(await cliMain(['decide', '--out', dir], { ...CLI_ENV, FULL_RUN: value }, deps), 0);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'decision.json'), 'utf8')).reason, reason, value);
    assert.deepEqual(w.calls, [], value);
  }
});

test('cli decide: bad environment values give decision_error; a missing --out is usage', async () => {
  for (const patch of [{ GATE_SHA: 'main' }, { GITHUB_REPOSITORY: 'x' }, { GITHUB_RUN_ID: '0' }, { GITHUB_SERVER_URL: 'http://github.com' }]) {
    const w = world();
    const dir = tmpDir();
    const { deps } = cliDeps(w);
    assert.equal(await cliMain(['decide', '--out', dir], { ...CLI_ENV, ...patch }, deps), 0);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'decision.json'), 'utf8')).reason, 'decision_error', JSON.stringify(patch));
  }
  assert.equal(await cliMain(['decide'], CLI_ENV, cliDeps(world()).deps), 2);
  assert.equal(await cliMain(['other'], CLI_ENV, cliDeps(world()).deps), 2);
});

test('cli decide: a GitHub stub that never resolves ends at the deadline as decision_error', async () => {
  const w = world();
  const dir = tmpDir();
  const { deps } = cliDeps(w, { deadlineMs: 50, now: () => Date.now() });
  deps.github = { ...deps.github, defaultBranch: () => new Promise(() => {}) };
  w.now = Date.now();
  assert.equal(await cliMain(['decide', '--out', dir], CLI_ENV, deps), 0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'decision.json'), 'utf8')).reason, 'decision_error');
});

test('cli decide: a carried decision with a failing pr-smoke read writes a skipped carried result', async () => {
  const w = world();
  const dir = tmpDir();
  const { deps } = cliDeps(w);
  deps.github = { ...deps.github, checkRuns: async () => { throw new Error('network'); } };
  await cliMain(['decide', '--out', dir], CLI_ENV, deps);
  const result = JSON.parse(fs.readFileSync(path.join(dir, 'release-gate.json'), 'utf8'));
  assert.equal(result.result, 'skipped');
  assert.equal(result.skip_reason, 'pr_smoke_not_completed');
});

test('cli publish: carried only when the record and the result agree for GATE_SHA', async () => {
  const w = world();
  const dir = tmpDir();
  await cliMain(['decide', '--out', dir], CLI_ENV, cliDeps(w).deps);
  const output = path.join(dir, 'out.txt');
  const publish = async (env = {}) => {
    fs.writeFileSync(output, '');
    assert.equal(await cliMain(['publish', dir], { ...CLI_ENV, GITHUB_OUTPUT: output, ...env }, {}), 0);
    return fs.readFileSync(output, 'utf8');
  };
  assert.equal(await publish(), 'decision=carried\n');
  assert.equal(await publish({ GATE_SHA: ANCHOR_SHA }), 'decision=full\n');
  const result = JSON.parse(fs.readFileSync(path.join(dir, 'release-gate.json'), 'utf8'));
  fs.writeFileSync(path.join(dir, 'release-gate.json'), JSON.stringify({ ...result, carried_from: null }));
  assert.equal(await publish(), 'decision=full\n');
  fs.rmSync(path.join(dir, 'release-gate.json'));
  assert.equal(await publish(), 'decision=full\n');
  assert.equal(await cliMain(['publish', dir], CLI_ENV, {}), 2);
});

test('githubClient sends GET only, with a timeout signal, and throws codes without bodies', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith(`/repos/${REPO_NAME}`)) return { status: 200, json: async () => ({ default_branch: 'main' }) };
    if (url.includes('/statuses')) return { status: 500, json: async () => ({ message: 'secret body' }) };
    return { status: 200, json: async () => ({ total_count: 0, workflow_runs: [] }) };
  };
  const gh = githubClient(fetchImpl, 'https://api.github.com', 'placeholder-token', REPO_NAME, { timeoutMs: 1000 });
  await gh.listWorkflowRuns(1);
  await assert.rejects(gh.statuses(ANCHOR_SHA), (err) => err.code === 'github_http' && !String(err.message).includes('secret'));
  await assert.rejects(gh.run('1; rm'), { code: 'bad_run_id' });
  assert.ok(calls.every((c) => c.init.method === 'GET' && c.init.signal instanceof AbortSignal));
  assert.ok(calls.every((c) => c.init.headers.Authorization === 'Bearer placeholder-token'));
  assert.ok(calls.some((c) => c.url.includes('/actions/workflows/rag-release-gate.yml/runs?branch=main&per_page=100&page=1')));
  const checkCalls = [];
  const check = await githubClient(async (url) => (checkCalls.push(url), { status: 404, json: async () => ({}) }), undefined, 't', REPO_NAME).checkRuns(ANCHOR_SHA);
  assert.equal(check.status, 404);
  assert.deepEqual(checkCalls, [`https://api.github.com/repos/${REPO_NAME}/commits/${ANCHOR_SHA}/check-runs?check_name=pr-smoke`]);
});

test('anchorResultReader runs gh with an argument array and accepts only a small regular file', async () => {
  const seen = [];
  const writer = (content, symlink = false) => (cmd, args) => {
    seen.push([cmd, ...args]);
    const dir = args[args.indexOf('-D') + 1];
    const file = path.join(dir, 'release-gate.json');
    if (symlink) fs.symlinkSync('/etc/hostname', file);
    else if (content !== null) fs.writeFileSync(file, content);
  };
  const read = (exec) => anchorResultReader(exec, fs, REPO_NAME, { timeoutMs: 1000 })(ANCHOR_RUN);
  assert.equal((await read(writer('{"a":1}'))).bytes.toString(), '{"a":1}');
  assert.deepEqual(seen[0], ['gh', 'run', 'download', String(ANCHOR_RUN), '-R', REPO_NAME, '-n', 'rag-release-gate', '-D', seen[0][9]]);
  await assert.rejects(read(writer(Buffer.alloc(1024 * 1024 + 1))), { code: 'bad_artifact' });
  await assert.rejects(read(writer(null)), { code: 'download_failed' });
  await assert.rejects(read(writer('x', true)), { code: 'bad_artifact' });
  await assert.rejects(read(() => { throw new Error('gh failed'); }), { code: 'download_failed' });
});

// ---- Plan 05.3-67: the decision record follows the rule file (D-73)

const RECORD_PATH = path.join(ROOT, 'eval/decisions/05.3-release-gate-carry-forward.md');

test('the last rule_sha256 line of the decision record equals the sha256 of the rule file', () => {
  const record = fs.readFileSync(RECORD_PATH, 'utf8');
  const lines = record.split('\n').filter((l) => l.startsWith('rule_sha256: '));
  assert.ok(lines.length > 0, 'no rule_sha256 line in the record');
  assert.equal(lines.at(-1).slice('rule_sha256: '.length).trim(), sha256Hex(RULE_BYTES), 'amend the record in the same pull request as the rule change');
});

test('the non_affecting list of the decision record equals the rule file', () => {
  const record = fs.readFileSync(RECORD_PATH, 'utf8');
  const match = /```[a-z]*\n([\s\S]*?)```/.exec(record);
  assert.ok(match, 'no fenced block in the record');
  const listed = match[1].split('\n').map((l) => l.trim()).filter(Boolean).sort();
  assert.deepEqual(listed, RULE.non_affecting.map((e) => e.pattern).sort());
});
