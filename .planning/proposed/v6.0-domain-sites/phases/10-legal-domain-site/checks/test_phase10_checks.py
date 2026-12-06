"""Tests of the Phase 10 check helper (plan 10-24, Amendment 1 of 10-GATES.md).

Run from this directory: python3 -I -m unittest test_phase10_checks -v
Every fixture is built in a temporary directory with neutral synthetic text; no private file is read.
"""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SPEC = importlib.util.spec_from_file_location('phase10_checks', os.path.join(HERE, 'phase10_checks.py'))
K = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(K)

GIT_ENV = {**os.environ, 'GIT_AUTHOR_NAME': 'test', 'GIT_AUTHOR_EMAIL': 'test@example.invalid',
           'GIT_COMMITTER_NAME': 'test', 'GIT_COMMITTER_EMAIL': 'test@example.invalid'}


def sh(cwd, *args):
    done = subprocess.run(['git', *args], cwd=cwd, capture_output=True, text=True, env=GIT_ENV)
    if done.returncode != 0:
        raise RuntimeError(done.stderr)
    return done.stdout.strip()


def run_cli(*argv):
    """Run the helper's own command parser; returns (passed, failure lines)."""
    old_argv, old_cwd = sys.argv, os.getcwd()
    K.FAILS.clear()
    sys.argv = ['phase10_checks.py', *argv]
    code = 0
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            K.main()
    except SystemExit as stop:
        code = stop.code if isinstance(stop.code, int) else 1
    finally:
        sys.argv = old_argv
        os.chdir(old_cwd)
    return code == 0, list(K.FAILS)


class Patched(unittest.TestCase):
    """Saves and restores the module globals a test replaces."""
    NAMES = ('GATES', 'CONFIGS', 'HERE', 'GATE_AMENDMENTS')

    def setUp(self):
        self.saved = {name: getattr(K, name, None) for name in self.NAMES}
        self.missing = {name for name in self.NAMES if not hasattr(K, name)}
        self.cwd = os.getcwd()
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name
        K.FAILS.clear()

    def tearDown(self):
        os.chdir(self.cwd)
        for name, saved in self.saved.items():
            if name in self.missing:
                if hasattr(K, name):
                    delattr(K, name)
            else:
                setattr(K, name, saved)
        K.FAILS.clear()
        self.tmp.cleanup()


class GateFixture(Patched):
    """A temporary repository: gates as registered (C0) and an Amendment 1 commit (C1) mapped to OS-06-2."""

    def setUp(self):
        super().setUp()
        repo = self.repo = os.path.join(self.dir, 'repo')
        os.makedirs(os.path.join(repo, 'phase', 'configs'))
        os.makedirs(os.path.join(repo, 'phase', 'checks'))
        sh(repo, 'init', '-q', '-b', 'work')
        self.gates = os.path.join(repo, 'phase', '10-GATES.md')
        with open(self.gates, 'w') as handle:
            handle.write('rules as registered\n')
        for name in ('configs/arm.json', 'checks/keep.txt'):
            with open(os.path.join(repo, 'phase', name), 'w') as handle:
                handle.write('{}\n')
        sh(repo, 'add', '-A')
        sh(repo, 'commit', '-q', '-m', 'gates as registered')
        self.c0 = sh(repo, 'rev-parse', 'HEAD')
        with open(self.gates, 'a') as handle:
            handle.write('Amendment 1: a restated rule\n')
        sh(repo, 'commit', '-q', '-am', 'docs: Amendment 1 to the gates')
        self.c1 = sh(repo, 'rev-parse', 'HEAD')
        sh(repo, 'update-ref', 'refs/remotes/origin/work', self.c1)
        K.GATES = self.gates
        K.CONFIGS = os.path.join(repo, 'phase', 'configs')
        K.HERE = os.path.join(repo, 'phase', 'checks')
        K.GATE_AMENDMENTS = {self.c1: frozenset({'OS-06-2'})}
        self.files = os.path.join(self.dir, 'files')
        os.makedirs(self.files)
        os.chdir(repo)

    def head_file(self, name, commit):
        path = os.path.join(self.files, name)
        with open(path, 'w') as handle:
            handle.write(commit + '\n')
        return path

    def preflight(self, step, commit):
        directory = os.path.join(self.files, 'preflight-' + commit[:7])
        os.makedirs(directory, exist_ok=True)
        with open(os.path.join(directory, f'preflight-{step}.txt'), 'w') as handle:
            handle.write(f'preflight {step} head={commit}\nok preflight\n')
        return directory


class GateAmendments(GateFixture):
    """Plan 10-24: steps closed before the amendment read the gates as registered then; OS-06-2 must hold the amendment."""

    def test_run_head_before_amendment_passes(self):
        passed, fails = run_cli('pushed', '--run-head', self.head_file('old.txt', self.c0))
        self.assertTrue(passed, fails)

    def test_run_head_after_amendment_passes(self):
        passed, fails = run_cli('pushed', '--run-head', self.head_file('new.txt', self.c1))
        self.assertTrue(passed, fails)

    def test_step_head_without_amendment_fails(self):
        passed, fails = run_cli('pushed', '--step-head', 'OS-06-2=' + self.head_file('old.txt', self.c0))
        self.assertFalse(passed)
        self.assertTrue(any('without the registered gates' in line for line in fails), fails)

    def test_step_head_with_amendment_passes(self):
        passed, fails = run_cli('pushed', '--step-head', 'OS-06-2=' + self.head_file('new.txt', self.c1))
        self.assertTrue(passed, fails)

    def test_step_head_of_other_step_reads_registered_gates(self):
        passed, fails = run_cli('pushed', '--step-head', 'OS-06-1=' + self.head_file('old.txt', self.c0))
        self.assertTrue(passed, fails)

    def test_step_head_malformed_fails(self):
        passed, _ = run_cli('pushed', '--step-head', self.head_file('new.txt', self.c1))
        self.assertFalse(passed)

    def test_preflight_closed_step_reads_registered_gates(self):
        self.assertEqual(K.preflight_head(self.preflight('OS-06-1', self.c0), 'OS-06-1'), self.c0)
        self.assertEqual(K.FAILS, [])

    def test_preflight_amended_step_needs_amendment(self):
        K.preflight_head(self.preflight('OS-06-2', self.c0), 'OS-06-2')
        self.assertTrue(any('without the registered gates' in line for line in K.FAILS), K.FAILS)
        K.FAILS.clear()
        self.assertEqual(K.preflight_head(self.preflight('OS-06-2', self.c1), 'OS-06-2'), self.c1)
        self.assertEqual(K.FAILS, [])

    def test_gates_commit(self):
        gates_commit = getattr(K, 'gates_commit', None)
        self.assertIsNotNone(gates_commit, 'gates_commit is missing')
        self.assertEqual(gates_commit(), self.c0)
        self.assertEqual(gates_commit('OS-06-1'), self.c0)
        self.assertEqual(gates_commit('OS-06-2'), self.c1)

    def test_no_amendment_equals_last_commit(self):
        K.GATE_AMENDMENTS = {}
        gates_commit = getattr(K, 'gates_commit', None)
        self.assertIsNotNone(gates_commit, 'gates_commit is missing')
        for step in (None, 'OS-06-1', 'OS-06-2'):
            self.assertEqual(gates_commit(step), K.last_commit(self.gates))
        passed, fails = run_cli('pushed', '--run-head', self.head_file('old.txt', self.c0))
        self.assertFalse(passed)
        passed, fails = run_cli('pushed', '--run-head', self.head_file('new.txt', self.c1))
        self.assertTrue(passed, fails)


AMENDMENT_2_STEPS = frozenset({'OS-13-1', 'OS-16-1', 'OS-16-2'})


class GateAmendmentTwo(GateFixture):
    """Plan 10-25: Amendment 2 (owner decision 48 (b)) names OS-13-1, OS-16-1 and OS-16-2; steps under Amendment 1 keep it."""

    def setUp(self):
        super().setUp()
        with open(self.gates, 'a') as handle:
            handle.write('Amendment 2: another restated rule\n')
        sh(self.repo, 'commit', '-q', '-am', 'docs: gates Amendment 2')
        self.c2 = sh(self.repo, 'rev-parse', 'HEAD')
        sh(self.repo, 'update-ref', 'refs/remotes/origin/work', self.c2)
        K.GATE_AMENDMENTS = {self.c1: frozenset({'OS-06-2'}), self.c2: AMENDMENT_2_STEPS}

    def test_gates_commit_per_amendment(self):
        self.assertEqual(K.gates_commit('OS-06-2'), self.c1)
        for step in sorted(AMENDMENT_2_STEPS):
            self.assertEqual(K.gates_commit(step), self.c2)
        self.assertEqual(K.gates_commit(), self.c0)
        self.assertEqual(K.gates_commit('OS-07-1'), self.c0)
        self.assertEqual(K.gates_commit('OS-06-1'), self.c0)

    def test_os_06_2_preflight_under_amendment_1_still_passes(self):
        self.assertEqual(K.preflight_head(self.preflight('OS-06-2', self.c1), 'OS-06-2'), self.c1)
        self.assertEqual(K.FAILS, [])
        self.assertEqual(K.preflight_head(self.preflight('OS-06-1', self.c0), 'OS-06-1'), self.c0)
        self.assertEqual(K.FAILS, [])

    def test_os_16_1_preflight_needs_amendment_2(self):
        K.preflight_head(self.preflight('OS-16-1', self.c1), 'OS-16-1')
        self.assertTrue(any('without the registered gates' in line for line in K.FAILS), K.FAILS)
        K.FAILS.clear()
        self.assertEqual(K.preflight_head(self.preflight('OS-16-1', self.c2), 'OS-16-1'), self.c2)
        self.assertEqual(K.FAILS, [])

    def test_step_heads_of_os_06_keep_passing(self):
        passed, fails = run_cli('pushed', '--step-head', 'OS-06-2=' + self.head_file('a1.txt', self.c1),
                                '--step-head', 'OS-06-1=' + self.head_file('a0.txt', self.c0))
        self.assertTrue(passed, fails)

    def test_step_head_of_os_13_1_needs_amendment_2(self):
        passed, fails = run_cli('pushed', '--step-head', 'OS-13-1=' + self.head_file('a1.txt', self.c1))
        self.assertFalse(passed)
        passed, fails = run_cli('pushed', '--step-head', 'OS-13-1=' + self.head_file('a2.txt', self.c2))
        self.assertTrue(passed, fails)


# The shipped repository (exec/10-06 + plan/10-decision-48): the newest Amendment 1 commit, the gates as registered, and
# starting heads of OS-06-1 (golden.md: e2ca4dd3) and of OS-06-2 (exec/10-06 commits with Amendment 1, before Amendment 2).
AMENDMENT_1_LAST = 'd0485a331d4d04a9dcf2210be5fd6f2a33db8390'
AMENDMENT_2_FIRST = '36ecae57e7cd68e589f5098f9bd9f8708268134c'
REGISTERED = 'b4d3d73c4554a94526d927aaa7a81cadc18c604b'
OS_06_1_HEAD = 'e2ca4dd37dde149291293b9857f11564fbf9de29'
OS_06_2_HEADS = ('325906e5', '2ee12b15')


def known(commit):
    return subprocess.run(['git', 'cat-file', '-e', commit + '^{commit}'], cwd=HERE, capture_output=True).returncode == 0


@unittest.skipUnless(all(known(c) for c in (AMENDMENT_1_LAST, AMENDMENT_2_FIRST, REGISTERED, OS_06_1_HEAD, *OS_06_2_HEADS)),
                     'history of exec/10-06 and plan/10-decision-48 not present')
class ShippedGates(unittest.TestCase):
    """The real 10-GATES.md history: OS-06 steps keep reading the gates they ran under after Amendment 2 lands."""

    def setUp(self):
        self.cwd = os.getcwd()
        os.chdir(HERE)
        K.FAILS.clear()
        self.tmp = tempfile.TemporaryDirectory()

    def tearDown(self):
        os.chdir(self.cwd)
        K.FAILS.clear()
        self.tmp.cleanup()

    def full(self, short):
        return subprocess.run(['git', 'rev-parse', short + '^{commit}'], cwd=HERE, capture_output=True, text=True).stdout.strip()

    def preflight(self, step, head):
        directory = os.path.join(self.tmp.name, step + head[:7])
        os.makedirs(directory)
        with open(os.path.join(directory, f'preflight-{step}.txt'), 'w') as handle:
            handle.write(f'preflight {step} head={head}\nok preflight\n')
        return directory

    def test_gates_commit_per_step(self):
        self.assertEqual(K.gates_commit('OS-06-2'), AMENDMENT_1_LAST)
        self.assertEqual(K.gates_commit('OS-06-1'), REGISTERED)
        self.assertEqual(K.gates_commit(), REGISTERED)
        for step in sorted(AMENDMENT_2_STEPS):
            self.assertTrue(K.is_ancestor(AMENDMENT_2_FIRST, K.gates_commit(step)), step)
        self.assertEqual(K.FAILS, [])

    def test_os_06_preflights_still_pass(self):
        self.assertEqual(K.preflight_head(self.preflight('OS-06-1', OS_06_1_HEAD), 'OS-06-1'), OS_06_1_HEAD)
        for short in OS_06_2_HEADS:
            head = self.full(short)
            self.assertEqual(K.preflight_head(self.preflight('OS-06-2', head), 'OS-06-2'), head)
        self.assertEqual(K.FAILS, [])

    def test_os_16_preflight_before_amendment_2_fails(self):
        K.preflight_head(self.preflight('OS-16-1', self.full(OS_06_2_HEADS[0])), 'OS-16-1')
        self.assertTrue(any('without the registered gates' in line for line in K.FAILS), K.FAILS)


class StepCaps(unittest.TestCase):
    def test_os_06_2_needs_decision_47(self):
        self.assertEqual(K.STEP_CAPS.get('OS-06-2'), ['47'])
        self.assertEqual(K.STEP_CAPS.get('OS-06-1'), ['12'])

    def test_amendments_name_their_steps(self):
        amendments = getattr(K, 'GATE_AMENDMENTS', None)
        self.assertTrue(amendments, 'GATE_AMENDMENTS is empty or missing')
        amendment_1 = {'2c3be383a5fe3c3cbf6003d78c9695257c305b70', '0a7a03b3f9abf372e139f2244c4393de80bb0c84',
                       '50966838a01a2fe5d089a68f28d0a7bbc9c53b09', AMENDMENT_1_LAST,
                       '8e9ac85633498bf858ee52c98936eaef5cbea644'}
        self.assertIn(AMENDMENT_2_FIRST, amendments)
        for commit, steps in amendments.items():
            self.assertRegex(commit, r'^[0-9a-f]{40}$')
            self.assertEqual(steps, frozenset({'OS-06-2'}) if commit in amendment_1 else AMENDMENT_2_STEPS, commit)
        self.assertTrue(amendment_1 <= set(amendments))


OWNER_LISTS = """# Steps

**List 1. Automatic steps:**

- OS-07-1: automatic step.

**List 2. Owner-started steps:**

- OS-13-1: owner step.
- OS-16-1: owner step.
- OS-16-2: owner step.

Steps in run order.
"""
NO_REVIEWER = 'prompt arm: not run (no reviewer)'


class NoReviewer(Patched):
    """Plan 10-25, task 2: `prompt arm: not run (no reviewer)` counts only beside decision 48 (b); owner-started reads
    --prices and --usage only for started steps. The helper's command parser runs from the top of a temporary repository."""

    def setUp(self):
        super().setUp()
        self.dir = os.path.realpath(self.dir)
        os.makedirs(os.path.join(self.dir, 'phase', 'checks'))
        os.makedirs(os.path.join(self.dir, K.REC))
        sh(self.dir, 'init', '-q', '-b', 'work')
        K.HERE = os.path.join(self.dir, 'phase', 'checks')
        os.chdir(self.dir)
        self.owner_steps = os.path.join(self.dir, 'owner-steps.md')
        with open(self.owner_steps, 'w') as handle:
            handle.write(OWNER_LISTS)

    def readme(self, *lines):
        with open(os.path.join(K.REC, 'README.md'), 'w') as handle:
            handle.write('# Records\n\n' + ''.join(line + '\n' for line in lines))

    def record(self, *lines):
        path = os.path.join(self.dir, 'record.md')
        with open(path, 'w') as handle:
            handle.write('# A record\n\n' + ''.join(line + '\n' for line in lines))
        return path

    def owner_started(self, record, *steps, extra=()):
        return run_cli('owner-started', '--record', record, '--owner-steps', self.owner_steps, *extra, *steps)

    def test_reading_counts_beside_decision_48_b(self):
        self.readme('decision 48: (b) [owner, synthetic fixture]')
        body = K.text(self.record(NO_REVIEWER))
        self.assertEqual(K.not_run(body, 'OS-16-1'), r'prompt arm: not run \((owner decision 32|cap not approved|no reviewer)\)')
        self.assertIsNotNone(K.not_run(body, 'OS-16-2'))
        self.assertTrue(K.reviewer_declined())
        passed, fails = self.owner_started(self.record(NO_REVIEWER), 'OS-16-1', 'OS-16-2')
        self.assertTrue(passed, fails)

    def test_reading_needs_decision_48_b(self):
        for lines in (('decision 48: (a) [owner, synthetic fixture]',), ('decision 48: open',), ('decision 47: (b)',), ()):
            self.readme(*lines)
            body = K.text(self.record(NO_REVIEWER))
            self.assertIsNone(K.not_run(body, 'OS-16-1'), lines)
            self.assertIsNone(K.not_run(body, 'OS-16-2'), lines)
            passed, fails = self.owner_started(self.record(NO_REVIEWER), 'OS-16-1', 'OS-16-2')
            self.assertFalse(passed, lines)
            self.assertTrue(any('owner started OS-16-1' in line for line in fails), fails)

    def test_reading_with_start_line_fails(self):
        self.readme('decision 48: (b) [owner, synthetic fixture]')
        passed, fails = self.owner_started(self.record(NO_REVIEWER, 'owner started OS-16-1: 2026-12-06T10:00'), 'OS-16-1', 'OS-16-2')
        self.assertFalse(passed)
        self.assertTrue(any('recorded as not run' in line for line in fails), fails)

    def test_reading_only_for_the_prompt_arm(self):
        self.readme('decision 48: (b) [owner, synthetic fixture]')
        body = K.text(self.record(NO_REVIEWER))
        self.assertIsNone(K.not_run(body, 'OS-17-1'))
        self.assertIsNone(K.not_run(body, 'OS-11-1'))

    def test_not_run_step_needs_no_price_file(self):
        self.readme('decision 48: (b) [owner, synthetic fixture]')
        missing = os.path.join(self.dir, 'no-such-prices.md')
        usage = os.path.join(self.dir, 'no-such-usage.jsonl')
        preflights = os.path.join(self.dir, 'preflight')
        record = self.record('G14: not met: no real set', 'review station: not started')
        passed, fails = self.owner_started(record, 'OS-13-1', extra=('--preflight-dir', preflights, '--usage', usage, '--prices', missing))
        self.assertTrue(passed, fails)
        passed, fails = self.owner_started(self.record(NO_REVIEWER), 'OS-16-1', 'OS-16-2', extra=('--usage', usage, '--prices', missing))
        self.assertTrue(passed, fails)

    def test_started_step_still_needs_price_file(self):
        missing = os.path.join(self.dir, 'no-such-prices.md')
        record = self.record('owner started OS-13-1: 2026-12-06T10:00')
        passed, fails = self.owner_started(record, 'OS-13-1', extra=('--usage', os.path.join(self.dir, 'u.jsonl'), '--prices', missing))
        self.assertFalse(passed)
        self.assertTrue(any('missing file: ' + missing in line for line in fails), fails)

    def test_owner_decision_32_unchanged(self):
        for lines in (('decision 48: (a) [owner]',), ()):
            self.readme(*lines)
            body = K.text(self.record('prompt arm: not run (owner decision 32)'))
            self.assertIsNotNone(K.not_run(body, 'OS-16-1'))
            self.assertIsNotNone(K.not_run(body, 'OS-16-2'))

    def test_cap_not_approved_unchanged(self):
        body = K.text(self.record('prompt arm: not run (cap not approved)'))
        self.readme('decision 25 (prompt): not approved')
        self.assertIsNotNone(K.not_run(body, 'OS-16-1'))
        self.readme('decision 25 (prompt): approved')
        self.assertIsNone(K.not_run(body, 'OS-16-1'))
        self.readme('decision 25 (prompt): not approved', 'decision 48: (b) [owner]')
        self.assertIsNotNone(K.not_run(body, 'OS-16-1'))


MODEL = 'claude-fable-5-2'


def write(path, body):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(body)
    return path


def jsonl(path, items):
    return write(path, ''.join(json.dumps(item) + '\n' for item in items))


def file_sha(path):
    with open(path, 'rb') as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def salted_id(code, marker, serial, split):
    salt = 0
    while True:
        item_id = f'lg1-{code}-{marker}-{serial:04d}-{salt:x}'
        if K.split_of(item_id) == split:
            return item_id
        salt += 1


class GoldenFixture(Patched):
    """A draft of 12 synthetic items over two types and the machine reader's file of rule G3-5 (Amendment 1)."""
    TYPES = ['rule_lookup'] * 10 + ['decision'] * 2
    CODES = {'rule_lookup': 'rl', 'decision': 'dc'}

    def setUp(self):
        super().setUp()
        self.draft_items = [{'question': f'Neutral synthetic question number {n} about the sample clause?', 'type': kind,
                             'answer': f'Synthetic answer {n}.'} for n, kind in enumerate(self.TYPES)]
        self.keys = [K.question_key(item['question']) for item in self.draft_items]
        self.draft = jsonl(os.path.join(self.dir, 'draft-checked.jsonl'), self.draft_items)
        # Round 1: items 3 and 4 unread, item 5 an error; round 2 resolves item 3 to ok and leaves item 4 unread.
        verdicts = ['ok'] * 12
        verdicts[3] = verdicts[4] = 'unread'
        verdicts[5] = 'error'
        self.lines = [self.line(n, 1, verdict) for n, verdict in enumerate(verdicts)]
        self.lines += [self.line(3, 2, 'ok'), self.line(4, 2, 'unread')]
        self.machine = os.path.join(self.dir, 'review', 'machine-review.jsonl')
        self.record_lines = {'draft file sha256': file_sha(self.draft), 'machine-read items': '12 of 12', 'machine errors': '1',
                             'unread items': '1', 'items approved by a reader': '0', 'G3-5 machine errors': 'none above 10%'}
        self.record = os.path.join(self.dir, 'golden.md')

    def line(self, n, round_, verdict, **extra):
        return {'question_key': self.keys[n], 'type': self.TYPES[n], 'round': round_, 'model': MODEL, 'verdict': verdict, **extra}

    def write_all(self):
        jsonl(self.machine, self.lines)
        write(self.record, '# golden v1\n\n' + ''.join(f'{label}: {value}\n' for label, value in self.record_lines.items()))

    def review(self, *extra):
        self.write_all()
        return run_cli('golden-review', '--machine-read', self.machine, '--draft', self.draft, '--draft-sha-record', self.record,
                       '--record', self.record, *extra)


class MachineReview(GoldenFixture):
    """Task 2: golden-review --machine-read (rule G3-5 as restated by Amendment 1)."""

    def assert_fails(self, needle=None):
        passed, fails = self.review()
        self.assertFalse(passed, 'passed but should fail')
        if needle:
            self.assertTrue(any(needle in line for line in fails), fails)

    def test_passes(self):
        passed, fails = self.review()
        self.assertTrue(passed, fails)

    def test_high_type_named(self):
        self.lines[7]['verdict'] = 'error'
        self.record_lines['machine errors'] = '2'
        self.record_lines['G3-5 machine errors'] = 'high (rule_lookup)'
        passed, fails = self.review()
        self.assertTrue(passed, fails)

    def test_type_from_tag_only_counts_per_type(self):
        for item in self.draft_items:
            item['tags'] = ['source:synthetic', f'type:{item.pop("type")}']
        jsonl(self.draft, self.draft_items)
        self.record_lines['draft file sha256'] = file_sha(self.draft)
        self.lines[7]['verdict'] = 'error'
        self.record_lines['machine errors'] = '2'
        self.record_lines['G3-5 machine errors'] = 'high (rule_lookup)'
        passed, fails = self.review()
        self.assertTrue(passed, fails)

    def test_type_from_tag_only_wrong_reading_fails(self):
        for item in self.draft_items:
            item['tags'] = [f'type:{item.pop("type")}']
        jsonl(self.draft, self.draft_items)
        self.record_lines['draft file sha256'] = file_sha(self.draft)
        self.lines[7]['verdict'] = 'error'
        self.record_lines['machine errors'] = '2'
        self.assert_fails('G3-5 machine errors')

    def test_type_field_wins_over_tag(self):
        for item in self.draft_items:
            item['tags'] = ['type:other']
        jsonl(self.draft, self.draft_items)
        self.record_lines['draft file sha256'] = file_sha(self.draft)
        self.lines[7]['verdict'] = 'error'
        self.record_lines['machine errors'] = '2'
        self.record_lines['G3-5 machine errors'] = 'high (rule_lookup)'
        passed, fails = self.review()
        self.assertTrue(passed, fails)

    def test_type_below_ten_reads_not_named(self):
        self.lines[10]['verdict'] = 'error'
        self.lines[11]['verdict'] = 'error'
        self.record_lines['machine errors'] = '3'
        passed, fails = self.review()
        self.assertTrue(passed, fails)

    def test_wrong_reading_line_fails(self):
        self.lines[7]['verdict'] = 'error'
        self.record_lines['machine errors'] = '2'
        self.assert_fails('G3-5 machine errors')

    def test_round_two_ok_over_error_fails(self):
        self.lines.append(self.line(5, 2, 'ok'))
        self.assert_fails('G3-5')

    def test_round_two_ok_over_ok_fails(self):
        self.lines.append(self.line(0, 2, 'error'))
        self.assert_fails('G3-5')

    def test_round_two_without_round_one_fails(self):
        self.lines = [line for line in self.lines if not (line['question_key'] == self.keys[6] and line['round'] == 1)]
        self.lines.append(self.line(6, 2, 'ok'))
        self.assert_fails('G3-5')

    def test_round_three_fails(self):
        self.lines.append(self.line(4, 3, 'ok'))
        self.assert_fails('G3-5')

    def test_two_lines_in_one_round_fail(self):
        self.lines.append(self.line(0, 1, 'ok'))
        self.assert_fails('G3-5')

    def test_draft_key_without_line_fails(self):
        self.lines = [line for line in self.lines if line['question_key'] != self.keys[8]]
        self.record_lines['machine-read items'] = '11 of 12'
        self.assert_fails('G3-5')

    def test_key_outside_draft_fails(self):
        self.lines.append({**self.line(0, 1, 'ok'), 'question_key': '0123456789abcdef'})
        self.assert_fails('G3-5')

    def test_other_verdict_word_fails(self):
        self.lines[1]['verdict'] = 'approve'
        self.assert_fails('G3-5')

    def test_other_model_fails(self):
        self.lines[2]['model'] = 'another-model'
        self.assert_fails('G3-5')

    def test_record_count_differs_fails(self):
        self.record_lines['unread items'] = '2'
        self.assert_fails('unread items')

    def test_record_without_approval_line_fails(self):
        del self.record_lines['items approved by a reader']
        self.assert_fails('items approved by a reader')

    def test_approved_line_not_zero_fails(self):
        self.record_lines['items approved by a reader'] = '3'
        self.assert_fails('items approved by a reader')

    def test_draft_hash_differs_fails(self):
        self.record_lines['draft file sha256'] = '0' * 64
        self.assert_fails('draft file sha256')

    def test_record_option_required(self):
        self.write_all()
        passed, _ = run_cli('golden-review', '--machine-read', self.machine, '--draft', self.draft, '--draft-sha-record', self.record)
        self.assertFalse(passed)

    def test_exactly_one_mode(self):
        self.write_all()
        returned = write(os.path.join(self.dir, 'returned.csv'), 'review_key,mark\n')
        passed, _ = run_cli('golden-review', '--machine-read', self.machine, '--returned', returned, '--draft', self.draft,
                            '--record', self.record)
        self.assertFalse(passed)
        passed, _ = run_cli('golden-review', '--draft', self.draft, '--record', self.record)
        self.assertFalse(passed)


class MachineFreeze(GoldenFixture):
    """Task 2: golden-freeze --machine-read (rules G3-5 and G3-7 as restated by Amendment 1, D-49)."""

    def setUp(self):
        super().setUp()
        self.final = {0: 'ok', 1: 'ok', 2: 'ok', 3: 'ok', 4: 'unread', 5: 'error', 6: 'ok', 7: 'ok', 8: 'ok', 9: 'ok', 10: 'ok', 11: 'ok'}
        self.frozen = [n for n, verdict in self.final.items() if verdict == 'ok']
        self.items = [self.item(n, serial) for serial, n in enumerate(self.frozen, 1)]

    def item(self, n, serial, marker='m', split=None):
        split = split or ('dev' if serial % 3 else 'test')
        source = self.draft_items[n]
        return {'id': salted_id(self.CODES[source['type']], marker, serial, split), 'question': source['question'],
                'type': source['type'], 'split': split, 'provenance': 'claude_draft', 'review_status': 'approved'}

    def freeze(self, items=None, dev=None, test=None, record_extra=None):
        items = self.items if items is None else items
        whole = jsonl(os.path.join(self.dir, 'golden-v1.jsonl'), items)
        dev_path = jsonl(os.path.join(self.dir, 'dev', 'golden-v1.dev.jsonl'),
                         [i for i in items if i['split'] == 'dev'] if dev is None else dev)
        test_path = jsonl(os.path.join(self.dir, 'test', 'golden-v1.test.jsonl'),
                          [i for i in items if i['split'] == 'test'] if test is None else test)
        with open(dev_path) as d, open(test_path) as t:
            dev_count, test_count = sum(1 for _ in d), sum(1 for _ in t)
        self.record_lines.update({'sha256': file_sha(whole), 'dev file sha256': file_sha(dev_path),
                                  'test file sha256': file_sha(test_path), 'dev items': str(dev_count), 'test items': str(test_count)})
        self.record_lines.update(record_extra or {})
        self.write_all()
        return run_cli('golden-freeze', '--all', whole, '--dev', dev_path, '--test', test_path, '--machine-read', self.machine,
                       '--record', self.record, '--draft', self.draft, '--draft-sha-record', self.record)

    def test_passes(self):
        passed, fails = self.freeze()
        self.assertTrue(passed, fails)

    def test_error_item_frozen_fails(self):
        passed, fails = self.freeze(self.items + [self.item(5, 20)])
        self.assertFalse(passed)
        self.assertTrue(any('G3-5' in line for line in fails), fails)

    def test_unread_item_frozen_fails(self):
        passed, fails = self.freeze(self.items + [self.item(4, 21)])
        self.assertFalse(passed)
        self.assertTrue(any('G3-5' in line for line in fails), fails)

    def test_marker_h_fails(self):
        self.items[0] = self.item(self.frozen[0], 1, marker='h')
        passed, fails = self.freeze()
        self.assertFalse(passed)
        self.assertTrue(any('G3-7' in line for line in fails), fails)

    def test_native_review_fails(self):
        self.items[1]['native_review'] = {'status': 'approved'}
        passed, _ = self.freeze()
        self.assertFalse(passed)

    def test_reader_approval_line_not_zero_fails(self):
        passed, fails = self.freeze(record_extra={'items approved by a reader': '1'})
        self.assertFalse(passed)
        self.assertTrue(any('items approved by a reader' in line for line in fails), fails)

    def test_provenance_changed_fails(self):
        self.items[2]['provenance'] = 'human'
        passed, fails = self.freeze()
        self.assertFalse(passed)
        self.assertTrue(any('D-49' in line for line in fails), fails)

    def test_hash_split_differs_fails(self):
        self.items[3]['split'] = 'test' if self.items[3]['split'] == 'dev' else 'dev'
        passed, fails = self.freeze()
        self.assertFalse(passed)
        self.assertTrue(any('G3-7' in line for line in fails), fails)

    def test_halves_do_not_add_up_fails(self):
        dev = [i for i in self.items if i['split'] == 'dev'][1:]
        passed, _ = self.freeze(dev=dev)
        self.assertFalse(passed)

    def test_recorded_hash_differs_fails(self):
        passed, fails = self.freeze(record_extra={'sha256': '1' * 64})
        self.assertFalse(passed)
        self.assertTrue(any('"sha256"' in line for line in fails), fails)

    def test_recorded_count_differs_fails(self):
        passed, fails = self.freeze(record_extra={'dev items': '99'})
        self.assertFalse(passed)
        self.assertTrue(any('dev items' in line for line in fails), fails)

    def test_exactly_one_mode(self):
        self.freeze()
        returned = write(os.path.join(self.dir, 'returned.csv'), 'review_key,mark\n')
        base = ['golden-freeze', '--all', os.path.join(self.dir, 'golden-v1.jsonl'), '--dev', os.path.join(self.dir, 'dev', 'golden-v1.dev.jsonl'),
                '--test', os.path.join(self.dir, 'test', 'golden-v1.test.jsonl'), '--record', self.record, '--draft', self.draft]
        self.assertFalse(run_cli(*base, '--machine-read', self.machine, '--returned', returned)[0])
        self.assertFalse(run_cli(*base)[0])


class ReviewerMode(GoldenFixture):
    """Regression: the reviewer mode (--returned) behaves as before the amendment."""

    def setUp(self):
        super().setUp()
        self.marks = {self.keys[n]: ('approve' if n < 6 else 'reject') for n in range(12)}
        self.returned = write(os.path.join(self.dir, 'returned.csv'),
                              'review_key,mark,note\n' + ''.join(f'{key},{mark},\n' for key, mark in self.marks.items()))
        self.items = []
        for serial, n in enumerate(range(10), 1):
            approved = self.marks[self.keys[n]] == 'approve'
            split = 'dev' if serial % 3 else 'test'
            source = self.draft_items[n]
            item = {'id': salted_id(self.CODES[source['type']], 'h' if approved else 'm', serial, split), 'question': source['question'],
                    'type': source['type'], 'split': split, 'provenance': 'claude_draft', 'review_status': 'approved'}
            if approved:
                item['native_review'] = {'status': 'approved'}
            self.items.append(item)

    def run_review(self, minimum='5'):
        write(self.record, f'draft file sha256: {file_sha(self.draft)}\n')
        return run_cli('golden-review', '--returned', self.returned, '--min', minimum, '--draft', self.draft, '--draft-sha-record', self.record)

    def run_freeze(self):
        whole = jsonl(os.path.join(self.dir, 'golden-v1.jsonl'), self.items)
        dev = jsonl(os.path.join(self.dir, 'dev.jsonl'), [i for i in self.items if i['split'] == 'dev'])
        test = jsonl(os.path.join(self.dir, 'test.jsonl'), [i for i in self.items if i['split'] == 'test'])
        write(self.record, f'draft file sha256: {file_sha(self.draft)}\nsha256: {file_sha(whole)}\ndev file sha256: {file_sha(dev)}\n'
                           f'test file sha256: {file_sha(test)}\ndev items: {sum(1 for i in self.items if i["split"] == "dev")}\n'
                           f'test items: {sum(1 for i in self.items if i["split"] == "test")}\n')
        return run_cli('golden-freeze', '--all', whole, '--dev', dev, '--test', test, '--returned', self.returned, '--record', self.record,
                       '--min', '5', '--draft', self.draft, '--draft-sha-record', self.record)

    def test_review_passes(self):
        passed, fails = self.run_review()
        self.assertTrue(passed, fails)

    def test_review_too_few_marks_fails(self):
        passed, fails = self.run_review('150')
        self.assertFalse(passed)
        self.assertTrue(any('at least 150' in line for line in fails), fails)

    def test_freeze_passes(self):
        passed, fails = self.run_freeze()
        self.assertTrue(passed, fails)

    def test_freeze_marker_without_approval_fails(self):
        self.items[7]['id'] = salted_id('rl', 'h', 8, self.items[7]['split'])
        passed, fails = self.run_freeze()
        self.assertFalse(passed)
        self.assertTrue(any('D-20' in line for line in fails), fails)


if __name__ == '__main__':
    unittest.main()
