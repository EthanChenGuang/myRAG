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
  assert.equal(RULE.max_age_days, null);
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
    nullWithOwner: ruleBytes({ provenance: { source: 'owner_decision' } }),
    numberWithDefaults: ruleBytes({ max_age_days: 7 }),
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
