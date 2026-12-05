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


class GateAmendments(Patched):
    """Task 1: steps closed before the amendment read the gates as registered then; OS-06-2 must hold the amendment."""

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


class StepCaps(unittest.TestCase):
    def test_os_06_2_needs_decision_47(self):
        self.assertEqual(K.STEP_CAPS.get('OS-06-2'), ['47'])
        self.assertEqual(K.STEP_CAPS.get('OS-06-1'), ['12'])

    def test_amendment_names_only_os_06_2(self):
        amendments = getattr(K, 'GATE_AMENDMENTS', None)
        self.assertTrue(amendments, 'GATE_AMENDMENTS is empty or missing')
        for commit, steps in amendments.items():
            self.assertRegex(commit, r'^[0-9a-f]{40}$')
            self.assertEqual(steps, frozenset({'OS-06-2'}))


if __name__ == '__main__':
    unittest.main()
