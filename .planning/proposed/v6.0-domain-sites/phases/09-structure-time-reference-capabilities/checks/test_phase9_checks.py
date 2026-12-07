"""Tests of the Phase 9 check helper (registered with 09-GATES.md, rule V9-1).

Run: python3 -I <phase directory>/checks/test_phase9_checks.py
Every fixture is built in a temporary directory with neutral synthetic values. No private file is read and no
network call is made. The last class reads the real 09-GATES.md and the real Phase 10 helper, read-only.
"""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
SPEC = importlib.util.spec_from_file_location('phase9_checks', os.path.join(HERE, 'phase9_checks.py'))
K = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(K)

REAL = {name: getattr(K, name) for name in ('GATES', 'HERE', 'PHASE10_HELPER', 'LEGAL_REF_SHA8', 'PRODUCTION_REF_SHA256',
                                           'MEDICAL_REF_SHA256', 'DEV_SHA', 'GATE_AMENDMENTS')}
GIT_ENV = {**os.environ, 'GIT_AUTHOR_NAME': 'test', 'GIT_AUTHOR_EMAIL': 'test@example.invalid',
           'GIT_COMMITTER_NAME': 'test', 'GIT_COMMITTER_EMAIL': 'test@example.invalid'}
REC, REC10 = K.REC, K.REC10
RECORD, PRICES, USAGE, NUMBERS, OPERATIONS = K.RECORD, K.PRICES, K.USAGE, K.NUMBERS, K.OPERATIONS
MODEL = 'OpenAI openai/text-embedding-3-small tokens'
GATES_TEXT = '''# gates as registered
| Rule | Criterion |
|------|-----------|
| G9-OFF-1 eval | off equals today |
| G9-MAIN-1 | main set unchanged |
| G9-MAIN-2 (report only) | changed items are counted |
| G9-C-5 expansion | cited unit in the context |
| G9-X-5 unit citation | Not registered in this run |

| Group | Gates |
|-------|-------|
| Off identity (G9-OFF) | yes |
'''
WEIGHT = 'golden v1 human review: none (synthetic)\nG3-5 machine errors: high (synthetic)\n'


def digest(data):
    return hashlib.sha256(data if isinstance(data, bytes) else data.encode('utf-8')).hexdigest()


def sh(cwd, *args):
    done = subprocess.run(['git', '-c', 'commit.gpgsign=false', *args], cwd=cwd, capture_output=True, text=True, env=GIT_ENV)
    if done.returncode != 0:
        raise RuntimeError(done.stderr)
    return done.stdout.strip()


def run_cli(*argv):
    """Run the helper's own command parser; returns (passed, failure lines, printed text)."""
    old_argv, old_cwd = sys.argv, os.getcwd()
    K.FAILS.clear()
    sys.argv = ['phase9_checks.py', *argv]
    code, out = 0, io.StringIO()
    try:
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
            K.main()
    except SystemExit as stop:
        code = stop.code if isinstance(stop.code, int) else 1
    finally:
        sys.argv = old_argv
        os.chdir(old_cwd)
    return code == 0, list(K.FAILS), out.getvalue()


def pair(lo, hi):
    return {'diff': (lo + hi) / 2, 'lo': lo, 'hi': hi}


FLAT, UP, DOWN = pair(-0.01, 0.02), pair(0.01, 0.05), pair(-0.06, -0.01)


class Repo(unittest.TestCase):
    """A temporary repository: C0 without the gates, C1 with the gates and the checks, pushed as origin/work."""

    def setUp(self):
        self.saved = dict(REAL)
        self.cwd = os.getcwd()
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name
        self.repo = os.path.join(self.dir, 'repo')
        os.makedirs(self.repo)
        sh(self.repo, 'init', '-q', '-b', 'work')
        self.write('README.md', 'synthetic\n')
        self.c0 = self.commit('start', push=False)
        self.write('phase/09-GATES.md', GATES_TEXT)
        self.write('phase/checks/keep.txt', 'checks\n')
        self.write(REC10 + '/golden.md', WEIGHT)
        self.c1 = self.commit('gates as registered')
        sh(self.repo, 'update-ref', 'refs/remotes/origin/main', self.c1)
        K.GATES = os.path.join(self.repo, 'phase', '09-GATES.md')
        K.HERE = os.path.join(self.repo, 'phase', 'checks')
        K.GATE_AMENDMENTS = {}
        os.chdir(self.repo)
        K.FAILS.clear()

    def tearDown(self):
        os.chdir(self.cwd)
        for name, saved in self.saved.items():
            setattr(K, name, saved)
        K.FAILS.clear()
        self.tmp.cleanup()

    def path(self, relative):
        return os.path.join(self.repo, relative)

    def write(self, relative, body, mode='w'):
        target = relative if os.path.isabs(relative) else self.path(relative)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, mode) as handle:
            handle.write(body)
        return target

    def commit(self, message, push=True):
        sh(self.repo, 'add', '-A')
        sh(self.repo, 'commit', '-q', '--allow-empty', '-m', message)
        head = sh(self.repo, 'rev-parse', 'HEAD')
        if push:
            sh(self.repo, 'update-ref', 'refs/remotes/origin/work', head)
        return head

    def outside(self, name, body):
        return self.write(os.path.join(self.dir, 'private', name), body)

    def assertFails(self, result, fragment):
        passed, fails, _ = result
        self.assertFalse(passed, 'the check passed')
        self.assertTrue(any(fragment in line for line in fails), fails)

    def assertPasses(self, result):
        self.assertTrue(result[0], result[1])


class RegisteredTest(Repo):
    def test_committed_and_pushed_passes(self):
        self.assertPasses(run_cli('registered'))

    def test_gates_changed_in_the_working_copy_fails(self):
        self.write('phase/09-GATES.md', 'a rule changed\n', 'a')
        self.assertFails(run_cli('registered'), 'differs from HEAD')

    def test_untracked_file_under_checks_fails(self):
        self.write('phase/checks/new.py', 'x = 1\n')
        self.assertFails(run_cli('registered'), 'uncommitted or untracked')

    def test_not_pushed_fails(self):
        self.write('phase/09-GATES.md', 'a rule added before any run\n', 'a')
        self.commit('gates revised', push=False)
        self.assertFails(run_cli('registered'), 'not on origin/work')

    def test_run_head_without_the_gates_fails(self):
        head = self.outside('run-head.txt', self.c0 + '\n')
        self.assertFails(run_cli('registered', '--run-head', head), 'without the registered gates')

    def test_run_head_with_the_gates_passes(self):
        head = self.outside('run-head.txt', self.c1 + '\n')
        self.assertPasses(run_cli('registered', '--run-head', head))

    def test_run_heads_of_a_record(self):
        self.write(RECORD, f'run head measure_a: {self.c1}\nrun head reading_b: {self.c0}\n')
        self.assertFails(run_cli('registered', '--record', RECORD), 'run head reading_b')
        self.write(RECORD, f'run head measure_a: {self.c1}\n')
        self.assertPasses(run_cli('registered', '--record', RECORD))
        self.write(RECORD, 'no head here\n')
        self.assertFails(run_cli('registered', '--record', RECORD), 'no line "run head')

    def test_missing_registration_file_fails(self):
        self.assertFails(run_cli('registered', '--registered', PRICES), 'missing registration file')

    def test_an_amendment_for_another_plan_does_not_reach_an_earlier_run(self):
        self.write('phase/09-GATES.md', 'Amendment: one rule removed\n', 'a')
        amended = self.commit('gates amended')
        head = self.outside('run-head.txt', self.c1 + '\n')
        self.assertFails(run_cli('registered', '--run-head', head, '--plan', '09-25'), 'without the registered gates')
        K.GATE_AMENDMENTS = {amended: frozenset({'09-31'})}
        self.assertPasses(run_cli('registered', '--run-head', head, '--plan', '09-25'))
        self.assertFails(run_cli('registered', '--run-head', head, '--plan', '09-31'), 'without the registered gates')


class TargetTest(Repo):
    LEGAL, OTHER, PRODUCTION, MEDICAL = 'abcdefghijklmnopqrst', 'tsrqponmlkjihgfedcba', 'p' * 20, 'm' * 20

    def setUp(self):
        super().setUp()
        K.LEGAL_REF_SHA8 = digest(self.LEGAL)[:8]
        K.PRODUCTION_REF_SHA256, K.MEDICAL_REF_SHA256 = digest(self.PRODUCTION), digest(self.MEDICAL)
        self.write(REC10 + '/README.md', f'- Supabase project: reference sha256 prefix `{K.LEGAL_REF_SHA8}` (plain reference in the ledger)\n')

    def test_the_legal_reference_passes_and_is_never_printed(self):
        passed, fails, out = run_cli('target', '--ref', self.LEGAL)
        self.assertTrue(passed, fails)
        self.assertIn('target ok sha256 prefix ' + K.LEGAL_REF_SHA8, out)
        self.assertNotIn(self.LEGAL, out)

    def test_reference_from_a_file_and_from_the_environment(self):
        self.assertPasses(run_cli('target', '--ref-file', self.outside('ref.txt', self.LEGAL + '\n')))
        os.environ['PHASE9_TEST_REF'] = self.LEGAL
        try:
            self.assertPasses(run_cli('target', '--ref-env', 'PHASE9_TEST_REF'))
        finally:
            del os.environ['PHASE9_TEST_REF']

    def test_production_is_refused(self):
        self.assertFails(run_cli('target', '--ref', self.PRODUCTION), 'production project')

    def test_medical_is_refused(self):
        self.assertFails(run_cli('target', '--ref', self.MEDICAL), 'medical project')

    def test_another_project_is_refused(self):
        self.assertFails(run_cli('target', '--ref', self.OTHER), 'not the legal pre-launch project')

    def test_a_malformed_or_missing_reference_fails(self):
        self.assertFails(run_cli('target', '--ref', 'https://example.invalid'), 'not a project reference')
        self.assertFails(run_cli('target'), 'not a project reference')

    def test_the_record_of_plan_10_01_must_name_the_registered_prefix(self):
        self.write(REC10 + '/README.md', 'reference sha256 prefix `00000000`\n')
        self.assertFails(run_cli('target', '--ref', self.LEGAL), 'differs from the registered one')
        self.write(REC10 + '/README.md', 'no prefix here\n')
        self.assertFails(run_cli('target', '--ref', self.LEGAL), 'no "reference sha256 prefix"')


class ExportTest(Repo):
    def setUp(self):
        super().setUp()
        self.export = os.path.join(self.dir, 'export')
        self.write(os.path.join(self.export, 'chunks.jsonl.gz'), 'one\n')
        self.write(os.path.join(self.export, 'exp2', 'ranks.jsonl'), 'two\n')
        self.manifest({'files': [{'name': 'chunks.jsonl.gz', 'sha256': digest('one\n')}, {'name': 'exp2/ranks.jsonl', 'sha256': digest('two\n')}]})

    def manifest(self, body):
        self.write(os.path.join(self.export, 'MANIFEST.json'), json.dumps(body))

    def test_every_file_equals_its_entry(self):
        self.assertPasses(run_cli('export', '--dir', self.export, '--require', 'exp2/ranks.jsonl'))

    def test_a_mapping_manifest_and_a_prefixed_name_pass(self):
        self.manifest({'legal-eval/10-07/chunks.jsonl.gz': digest('one\n'), 'exp2/ranks.jsonl': {'sha256': digest('two\n')}})
        self.assertPasses(run_cli('export', '--dir', self.export))

    def key_manifest(self):
        for part in ('exp2', 'exp3', 'preflight'):
            self.write(os.path.join(self.export, part, 'run-head.txt.gz'), part + ' head\n')
        entries = [{'key': 'legal-eval/10-07/chunks.jsonl.gz', 'sha256': digest('one\n'), 'bytes': 4, 'source': 's'},
                   {'key': 'legal-eval/10-07/exp2/ranks.jsonl', 'sha256': digest('two\n'), 'bytes': 4, 'source': 's', 'parts': 1}]
        entries += [{'key': f'legal-eval/10-07/{part}/run-head.txt.gz', 'sha256': digest(part + ' head\n'), 'bytes': 1, 'source': 's'}
                    for part in ('exp2', 'exp3', 'preflight')]
        self.manifest(entries)

    def test_a_key_manifest_with_repeated_basenames_passes(self):
        self.key_manifest()
        self.assertPasses(run_cli('export', '--dir', self.export, '--require', 'exp3/run-head.txt.gz'))

    def test_a_key_manifest_matches_on_the_relative_path_not_the_basename(self):
        self.key_manifest()
        self.write(os.path.join(self.export, 'exp3', 'run-head.txt.gz'), 'exp2 head\n')
        self.assertFails(run_cli('export', '--dir', self.export), 'exp3/run-head.txt.gz: SHA-256 differs from the manifest')

    def test_the_legacy_name_path_and_file_forms_still_pass(self):
        self.manifest([{'path': 'chunks.jsonl.gz', 'sha256': digest('one\n')}, {'file': 'exp2/ranks.jsonl', 'sha256': digest('two\n')}])
        self.assertPasses(run_cli('export', '--dir', self.export))

    def test_a_changed_file_fails(self):
        self.write(os.path.join(self.export, 'chunks.jsonl.gz'), 'changed\n')
        self.assertFails(run_cli('export', '--dir', self.export), 'SHA-256 differs from the manifest')

    def test_a_file_the_manifest_does_not_name_fails(self):
        self.write(os.path.join(self.export, 'extra.bin'), 'x')
        self.assertFails(run_cli('export', '--dir', self.export), 'not named by the manifest')
        self.assertPasses(run_cli('export', '--dir', self.export, '--ignore', 'extra.bin'))

    def test_a_required_file_that_is_missing_fails(self):
        self.assertFails(run_cli('export', '--dir', self.export, '--require', 'exp2/cache-arm0-q.npz'), 'required and not downloaded')

    def test_an_empty_manifest_or_directory_fails(self):
        self.manifest({'files': []})
        self.assertFails(run_cli('export', '--dir', self.export), 'no entry with a file name')
        self.assertFails(run_cli('export', '--dir', os.path.join(self.dir, 'nothing'), '--manifest', os.path.join(self.export, 'MANIFEST.json')), 'no downloaded file')


class InputsTest(Repo):
    STUB = ('import os, sys\nsys.stderr.write("FAIL " + sys.argv[1] + "\\n")\n'
            'sys.exit(1 if any(os.path.basename(one).startswith("bad-") for one in sys.argv[1:]) else 0)\n')

    def setUp(self):
        super().setUp()
        K.PHASE10_HELPER = self.outside('phase10_stub.py', self.STUB)
        self.dev = self.outside('dev.jsonl', '{"id": "synthetic", "split": "dev"}\n')
        K.DEV_SHA = digest('{"id": "synthetic", "split": "dev"}\n')
        self.ranks, self.misses = self.outside('ranks.jsonl', '{}\n'), self.outside('misses.jsonl', '{}\n')

    def test_frozen_inputs_pass(self):
        self.assertPasses(run_cli('inputs', '--dev', self.dev, '--ranks', self.ranks, '--misses', self.misses))

    def test_another_dev_file_fails(self):
        other = self.outside('other.jsonl', '{"id": "other", "split": "dev"}\n')
        self.assertFails(run_cli('inputs', '--dev', other, '--ranks', self.ranks, '--misses', self.misses), 'not the frozen DEV half')

    def test_a_failed_phase_10_check_fails(self):
        bad = self.outside('bad-ranks.jsonl', '{}\n')
        self.assertFails(run_cli('inputs', '--dev', self.dev, '--ranks', bad, '--misses', self.misses), 'phase10_checks.py miss-causes')

    def test_a_missing_phase_10_helper_fails(self):
        K.PHASE10_HELPER = os.path.join(self.dir, 'absent.py')
        self.assertFails(run_cli('inputs', '--dev', self.dev, '--ranks', self.ranks, '--misses', self.misses), 'missing file')


class PatternsTest(Repo):
    def setUp(self):
        super().setUp()
        self.headings = self.outside('rules.json', '{"entries": []}\n')
        self.inline = self.outside('inline-markers.json', '{"entries": [1]}\n')
        self.args = ['section heading patterns sha256=' + self.headings, 'inline marker patterns sha256=' + self.inline]
        self.record(digest('{"entries": []}\n'), digest('{"entries": [1]}\n'))

    def record(self, first, second):
        self.write(RECORD, f'section heading patterns sha256: {first}\ninline marker patterns sha256: {second}\n')

    def test_hashes_pushed_before_any_count_pass(self):
        self.commit('record header')
        self.assertPasses(run_cli('patterns', *self.args))

    def test_an_unpushed_record_fails_before_the_counts(self):
        self.assertFails(run_cli('patterns', *self.args), 'differs from HEAD')
        self.commit('record header', push=False)
        self.assertFails(run_cli('patterns', *self.args), 'not on origin/work')

    def test_a_numbers_file_before_the_push_fails(self):
        self.commit('record header')
        self.write(NUMBERS, '{}\n')
        self.assertFails(run_cli('patterns', *self.args), 'exists and is not committed')

    def test_a_changed_pattern_file_fails(self):
        self.commit('record header')
        self.outside('inline-markers.json', '{"entries": [1, 2]}\n')
        self.assertFails(run_cli('patterns', *self.args), 'SHA-256 differs from "inline marker patterns sha256"')

    def test_after_the_counts_the_order_is_read_from_git(self):
        self.commit('record header')
        self.write(NUMBERS, '{}\n')
        self.commit('numbers')
        self.assertPasses(run_cli('patterns', *self.args))
        self.assertPasses(run_cli('patterns', '--label', 'section heading patterns sha256', '--label', 'inline marker patterns sha256'))

    def test_a_hash_changed_after_the_counts_fails(self):
        self.commit('record header')
        self.write(NUMBERS, '{}\n')
        self.commit('numbers')
        self.outside('inline-markers.json', '{"entries": [9]}\n')
        self.record(digest('{"entries": []}\n'), digest('{"entries": [9]}\n'))
        self.commit('patterns fitted afterwards')
        self.assertFails(run_cli('patterns', *self.args), 'changed after them')

    def test_numbers_committed_with_the_first_record_fail(self):
        self.write(NUMBERS, '{}\n')
        self.commit('record and numbers at once')
        self.assertFails(run_cli('patterns', *self.args), 'did not exist before the first numbers')

    def test_a_line_that_is_no_hash_fails(self):
        self.record('pending', digest('{"entries": [1]}\n'))
        self.commit('record header')
        self.assertFails(run_cli('patterns', *self.args), 'is not a SHA-256')


class PaidStep(Repo):
    """Record, price file and decision lines as they stand before step S25-1."""
    READY = ('target check: passed 2026-12-07T09:00 (sha256 prefix synthetic)\npackages verified: orchestrator, 2026-12-07T09:05\n'
             'G9A-1: PASS\nsection heading patterns sha256: ' + 'a' * 64 + '\ninline marker patterns sha256: ' + 'b' * 64 + '\n'
             'G9A-2: PASS (97 of 100)\nembedding access: held\negress E-01: allowed\negress E-02: allowed\n')

    def setUp(self):
        super().setUp()
        self.write(REC10 + '/README.md', 'decision 32 (i) E-01: yes [owner]\ndecision 32 (i) E-02: yes [owner]\n')
        self.write(RECORD, self.READY)
        self.prices(10000000, '0.21')
        self.start = self.commit('record and price file')

    def prices(self, count, total, price='0.00000002'):
        self.write(PRICES, f'price E-02 {MODEL}: {price}\n- `estimate S25-1 {MODEL}: {count}` (simulation, local count)\n- `estimate total S25-1: ${total}`\n')

    def usage(self, *quantities, **extra):
        body = ''.join(json.dumps({'step': 'S25-1', 'provider': 'OpenAI', 'model': 'openai/text-embedding-3-small', 'unit': 'tokens',
                                   'quantity': quantity, 'reported_by': 'response', **extra}) + '\n' for quantity in quantities)
        self.write(USAGE, body)

    def after(self, actual, extra=''):
        self.write(RECORD, self.READY + f'preflight S25-1: ok head={self.start} at=2026-12-07T10:00\nactual S25-1: ${actual}\n' + extra)


class PreflightTest(PaidStep):
    def test_a_ready_step_passes_and_prints_its_head(self):
        passed, fails, out = run_cli('preflight', '--step', 'S25-1')
        self.assertTrue(passed, fails)
        self.assertIn(f'preflight S25-1 head={self.start} at=', out)
        self.assertTrue(out.strip().endswith('ok preflight'))

    def test_only_the_automatic_step_has_a_preflight(self):
        self.assertFails(run_cli('preflight', '--step', 'S33-1'), 'not the automatic paid step')

    def test_an_estimate_at_the_cap_starts_nothing(self):
        self.prices(100000000, '2.10')
        self.commit('estimate above the cap')
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'reaches the cap of $2.00')

    def test_spend_so_far_counts_against_the_cap(self):
        self.usage(90000000)
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'already spent reaches the cap')

    def test_a_total_that_is_not_count_times_price_times_the_factor_fails(self):
        self.prices(50000000, '1.00')
        self.commit('total without the factor')
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'inconsistent')

    def test_a_count_without_a_price_line_fails(self):
        self.write(PRICES, f'- `estimate S25-1 {MODEL}: 10` (no price line)\n- `estimate total S25-1: $0.01`\n')
        self.commit('no price line')
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'unpriced')

    def test_an_unpushed_price_file_fails(self):
        self.prices(11000000, '0.23')
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'differs from HEAD')
        self.commit('new estimate', push=False)
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'not on origin/work')

    def test_each_record_line_is_needed(self):
        for label in ('target check', 'packages verified', 'G9A-1', 'inline marker patterns sha256', 'G9A-2', 'embedding access', 'egress E-02'):
            self.write(RECORD, ''.join(line + '\n' for line in self.READY.splitlines() if not line.startswith(label + ':')))
            self.assertFails(run_cli('preflight', '--step', 'S25-1'), f'the line "{label}: ..."')

    def test_an_egress_decision_that_does_not_read_yes_fails(self):
        self.write(REC10 + '/README.md', 'decision 32 (i) E-01: yes [owner]\ndecision 32 (i) E-02: no [owner]\n')
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'does not cover the use')

    def test_an_open_wait_or_stop_holds_the_step(self):
        self.write(RECORD, self.READY + 'waiting for the owner: embedding access\n')
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'has no later line "answered: embedding access')
        self.write(RECORD, self.READY + 'waiting for the owner: embedding access\nanswered: embedding access (owner, 2026-12-07T09:30)\n')
        self.assertPasses(run_cli('preflight', '--step', 'S25-1'))
        self.write(RECORD, self.READY + 'plan 09-25 stopped: inputs\n')
        self.assertFails(run_cli('preflight', '--step', 'S25-1'), 'plan 09-25 stopped: inputs')


class SpendTest(PaidStep):
    def test_actual_equal_to_the_usage_passes(self):
        self.usage(5000000, 4500000)
        self.after('0.19')
        self.assertPasses(run_cli('spend'))

    def test_an_actual_line_that_differs_fails(self):
        self.usage(9500000)
        self.after('0.10')
        self.assertFails(run_cli('spend'), 'differs from the recomputed $0.19')

    def test_spend_above_the_cap_fails(self):
        self.usage(110000000)
        self.after('2.20', 'over estimate S25-1: $2.20\n')
        self.assertFails(run_cli('spend'), 'above the cap of $2.00')

    def test_spend_above_the_estimate_needs_its_line(self):
        self.usage(20000000)
        self.after('0.40')
        self.assertFails(run_cli('spend'), 'over estimate S25-1')
        self.after('0.40', 'over estimate S25-1: $0.40\n')
        self.assertPasses(run_cli('spend'))

    def test_a_usage_line_without_a_price_or_a_response_fails(self):
        self.usage(9500000)
        self.write(USAGE, json.dumps({'step': 'S25-1', 'provider': 'Other', 'model': 'other/model', 'unit': 'tokens', 'quantity': 5, 'reported_by': 'response'}) + '\n', 'a')
        self.after('0.19')
        self.assertFails(run_cli('spend'), 'no price line in the price file of the starting commit')
        self.usage(9500000, reported_by='computed')
        self.assertFails(run_cli('spend'), 'reported_by is not "response"')

    def test_a_usage_line_with_text_fails(self):
        self.usage(9500000, note='a sentence of a document')
        self.after('0.19')
        self.assertFails(run_cli('spend'), 'carries a key outside')

    def test_prices_are_read_from_the_starting_commit(self):
        self.usage(9500000)
        self.after('0.19')
        self.prices(10000000, '0.11', price='0.00000001')
        self.commit('price line edited after the start')
        self.assertPasses(run_cli('spend'))

    def test_a_step_without_a_saved_preflight_fails(self):
        self.usage(9500000)
        self.write(RECORD, self.READY + 'actual S25-1: $0.19\n')
        self.assertFails(run_cli('spend'), 'no line "preflight S25-1: ok head=')

    def test_a_step_that_sent_nothing(self):
        self.write(RECORD, self.READY + 'actual S25-1: $0.00\n')
        self.assertFails(run_cli('spend'), 'not run (nothing to send)')
        self.write(RECORD, self.READY + 'paid step S25-1: not run (nothing to send)\nactual S25-1: $0.00\n')
        self.assertPasses(run_cli('spend'))
        self.write(RECORD, self.READY + 'paid step S25-1: not run (nothing to send)\nactual S25-1: $0.10\n')
        self.assertFails(run_cli('spend'), 'is not $0.00')
        self.write(RECORD, self.READY + 'paid step S25-1: not run (owner: no embedding access)\nactual S25-1: $0.00\n')
        self.assertPasses(run_cli('spend'))

    def test_a_missing_actual_line_fails(self):
        self.usage(9500000)
        self.write(RECORD, self.READY)
        self.assertFails(run_cli('spend'), 'no line "actual S25-1')


class ReadingATest(Repo):
    TYPES = {'rule_lookup': 60, 'norm_reference': 27, 'multi_unit': 30, 'point_in_time': 26, 'definition': 30, 'decision': 30,
             'paraphrase': 30}
    DECLINED = 'paid step S25-1: not run (owner: not-now)\n'

    def numbers(self, **changes):
        part = {
            'pattern_order': {'sections': 100, 'ordered': 97}, 'later_pieces_l1': 40, 'later_pieces_l2': 90, 'simulation_run': 1,
            'primary': {'n': 233, 'control_misses': 30, 'gained': 5, 'lost': 1,
                        'overall': {'Recall@10': UP, 'unit@10': FLAT, 'doc@1': FLAT},
                        'slices': {'type:' + name: {'n': size, 'Recall@10': FLAT, 'unit@10': FLAT, 'doc@1': FLAT}
                                   for name, size in self.TYPES.items()}},
            'l2': {'Recall@10': FLAT, 'unit@10': FLAT},
            'citation_need': {'s6_current': 0.1234, 'dev_gold_multi_unit': 0.2},
        }
        for dotted, new in changes.items():
            node, keys = part, dotted.split('__')
            for key in keys[:-1]:
                node = node[key]
            node[keys[-1]] = new
        self.write(NUMBERS, json.dumps({'schema': 1, 'a': part}))

    def record(self, outcome, order='PASS (97 of 100)', l2='no difference shown', need='0.123, 0.200', extra=''):
        self.write(RECORD, WEIGHT + f'G9A-2: {order}\nA: {outcome}\nlead-in variant L2: {l2}\nA-citation need: {need}\n' + extra)

    def check(self, outcome, **record):
        self.record(outcome, **record)
        return run_cli('reading-a')

    def test_confirmed(self):
        self.numbers()
        self.assertPasses(self.check('confirmed'))
        self.assertFails(self.check('not confirmed by the measurement'), 'which give "A: confirmed"')

    def test_not_shown_better_is_not_confirmed(self):
        self.numbers(**{'primary__overall': {'Recall@10': FLAT, 'unit@10': FLAT, 'doc@1': FLAT}})
        self.assertPasses(self.check('not confirmed by the measurement'))
        self.assertFails(self.check('confirmed'), 'which give "A: not confirmed by the measurement"')

    def test_better_on_unit_at_10_alone_is_enough_for_rule_a(self):
        self.numbers(**{'primary__overall': {'Recall@10': FLAT, 'unit@10': UP, 'doc@1': FLAT}})
        self.assertPasses(self.check('confirmed'))

    def test_net_conversions_below_ten_percent_of_the_misses(self):
        self.numbers(primary__gained=3, primary__lost=1)
        self.assertPasses(self.check('not confirmed by the measurement'))
        self.numbers(primary__gained=4, primary__lost=1)
        self.assertPasses(self.check('confirmed'))
        self.numbers(primary__control_misses=31, primary__gained=4, primary__lost=1)
        self.assertPasses(self.check('not confirmed by the measurement'))

    def test_shown_worse_on_a_type_slice_of_thirty_items(self):
        worse = {'n': 30, 'Recall@10': FLAT, 'unit@10': FLAT, 'doc@1': DOWN}
        self.numbers(**{'primary__slices__type:definition': worse})
        self.assertPasses(self.check('not confirmed by the measurement'))
        self.numbers(**{'primary__slices__type:norm_reference': dict(worse, n=27), 'primary__slices__tier:a': dict(worse, n=200)})
        self.assertPasses(self.check('confirmed'))

    def test_the_seven_type_slices_must_be_there(self):
        flat = {'n': 60, 'Recall@10': FLAT, 'unit@10': FLAT, 'doc@1': FLAT}
        self.numbers(**{'primary__slices': {name: dict(flat, n=size) for name, size in self.TYPES.items()}})
        self.assertFails(self.check('confirmed'), 'slices "type:<name>"')
        self.numbers(**{'primary__slices__type:paraphrase': dict(flat, n=29)})
        self.assertFails(self.check('confirmed'), 'add up to 233')
        self.numbers(**{'primary__slices': {'type:rule_lookup': dict(flat, n=233)}})
        self.assertFails(self.check('confirmed'), 'needs its 7 slices')

    def test_shown_worse_overall(self):
        self.numbers(**{'primary__overall': {'Recall@10': UP, 'unit@10': FLAT, 'doc@1': DOWN}})
        self.assertPasses(self.check('not confirmed by the measurement'))

    def test_patterns_that_do_not_fit_are_not_read(self):
        self.numbers(**{'pattern_order': {'sections': 100, 'ordered': 94}, 'l2': None})
        wanted = 'not read (inline patterns do not fit the corpus)'
        self.assertPasses(self.check(wanted, order='FAIL (94 of 100)', l2='not read (no call was made)'))
        self.assertFails(self.check('confirmed', order='FAIL (94 of 100)', l2='not read (no call was made)'), wanted)
        self.assertFails(self.check(wanted, order='PASS (94 of 100)', l2='not read (no call was made)'), 'G9A-2')
        self.numbers(**{'pattern_order': {'sections': 0, 'ordered': 0}, 'l2': None})
        self.assertPasses(self.check(wanted, order='FAIL (0 of 0)', l2='not read (no call was made)'))
        self.numbers(**{'pattern_order': {'sections': 100, 'ordered': 95}})
        self.assertPasses(self.check('confirmed', order='PASS (95 of 100)'))

    def test_no_later_piece_with_a_lead_in(self):
        self.numbers(later_pieces_l1=0, l2=None)
        wanted = 'not confirmed by the measurement (no later piece carries a lead-in)'
        self.assertPasses(self.check(wanted, l2='not read (no call was made)'))
        self.assertFails(self.check('not confirmed by the measurement', l2='not read (no call was made)'), wanted)

    def test_a_simulation_that_did_not_run_is_not_read(self):
        self.numbers(simulation_run=0, primary=None, l2=None)
        wanted = 'not read (simulation not run)'
        self.assertPasses(self.check(wanted, l2='not read (no call was made)', extra=self.DECLINED))
        self.assertFails(self.check('not confirmed by the measurement', l2='not read (no call was made)', extra=self.DECLINED), wanted)
        self.assertFails(self.check(wanted, l2='not read (no call was made)'), 'needs the line "paid step S25-1: not run (owner: <answer>)"')
        self.numbers(simulation_run=2)
        self.assertFails(self.check('confirmed'), 'neither 0 nor 1')

    def test_a_declined_step_cannot_stand_beside_a_simulation(self):
        self.numbers()
        self.assertFails(self.check('confirmed', extra=self.DECLINED), 'numbers of a simulation that ran')
        self.numbers(later_pieces_l1=0, l2=None)
        wanted = 'not confirmed by the measurement (no later piece carries a lead-in)'
        self.assertPasses(self.check(wanted, l2='not read (no call was made)', extra=self.DECLINED))

    def test_the_l2_line_follows_its_pair(self):
        self.numbers(**{'l2': {'Recall@10': FLAT, 'unit@10': UP}})
        self.assertPasses(self.check('confirmed', l2='shown better'))
        self.assertFails(self.check('confirmed', l2='no difference shown'), 'lead-in variant L2')
        self.numbers(**{'l2': {'Recall@10': DOWN, 'unit@10': UP}})
        self.assertPasses(self.check('confirmed', l2='no difference shown'))
        self.numbers(l2=None)
        self.assertFails(self.check('confirmed', l2='not read (no call was made)'), 'the L2 pair is missing')

    def test_the_need_figure_equals_the_numbers(self):
        self.numbers()
        self.assertFails(self.check('confirmed', need='0.500, 0.200'), 'A-citation need')

    def test_the_two_weight_lines_are_copied(self):
        self.numbers()
        self.write(RECORD, 'G9A-2: PASS (97 of 100)\nA: confirmed\nlead-in variant L2: no difference shown\nA-citation need: 0.123, 0.200\n')
        self.assertFails(run_cli('reading-a'), 'golden v1 human review')

    def test_numbers_that_do_not_fit_fail(self):
        self.numbers(primary__n=200)
        self.assertFails(self.check('confirmed'), '233 expected')
        self.numbers(primary__control_misses=230, primary__gained=1, primary__lost=4)
        self.assertFails(self.check('confirmed'), 'do not fit the control misses')
        self.numbers(**{'primary__overall': {'Recall@10': pair(0.2, 0.1), 'unit@10': FLAT, 'doc@1': FLAT}})
        self.assertFails(self.check('confirmed'), 'lower bound above its upper bound')
        self.write(NUMBERS, '{"schema": 1}')
        self.assertFails(self.check('confirmed'), 'no part "a"')


class ReadingsTest(Repo):
    def numbers(self, b=None, c=None, p=None):
        part_b = {'n': 26, 'asked_in_candidates': 24, 'multi_version_sets': 1, 'asked_superseded': 20, 'undated_versions': 3,
                  'rows': {'R1': {'version@1_hits': 21, 'Recall@10': 0.7, 'unit@10': 0.8, 'MRR': 0.5}},
                  'r4_minus_r3': {'Recall@10': FLAT, 'unit@10': FLAT, 'MRR': UP},
                  'unrestricted': {'arm0_version@1': 0.1154, 'bm25_version@1': 0.4615, 'arm0_Recall@10': 0.673, 'bm25_Recall@10': 0.7115}}
        part_c = {'n': 27, 'resolved': 25, 'arm0': {'ref_exact@1': 0.7407, 'Recall@10': 0.8889},
                  'leg': {'ref_exact@1': 0.8519, 'Recall@10': 0.8889}, 'paired': {'ref_exact@1': UP, 'Recall@10': FLAT}}
        part_b.update(b or {})
        part_c.update(c or {})
        self.write(NUMBERS, json.dumps({'schema': 1, 'b': part_b, 'c': part_c, 'p': p or {'agree': 9, 'false': 4}}))

    def reading_b(self, name, in_set='24 of 26', history='no difference shown', reproduced='yes'):
        self.write(RECORD, WEIGHT + f'as_of: {name}\nasked version in the candidate set: {in_set}\nhistory vectors: {history}\n'
                   f'R9-B registered values reproduced: {reproduced}\n')
        return run_cli('reading-b')

    def reading_c(self, exact='shown better', recall='no difference shown', resolved='25 of 27', reproduced='yes', closing=True):
        self.write(RECORD, WEIGHT + f'references resolved: {resolved}\nreference leg ref_exact@1: {exact}\nreference leg Recall@10: {recall}\n'
                   f'R9-C registered values reproduced: {reproduced}\n' + ('R9-C: report only; no gain is promised (D-11)\n' if closing else ''))
        return run_cli('reading-c')

    def test_b_effective_at_twenty_one_of_twenty_six(self):
        self.numbers()
        self.assertPasses(self.reading_b('effective (21 of 26)'))
        self.assertFails(self.reading_b('limited by retrieval'), 'which gives "effective"')

    def test_b_limited_by_retrieval(self):
        self.numbers(b={'rows': {'R1': {'version@1_hits': 20}}})
        self.assertPasses(self.reading_b('limited by retrieval'))
        self.assertFails(self.reading_b('effective'), 'which gives "limited by retrieval"')

    def test_b_limited_by_dates(self):
        self.numbers(b={'asked_in_candidates': 20, 'rows': {'R1': {'version@1_hits': 20}}})
        self.assertPasses(self.reading_b('limited by dates', in_set='20 of 26'))
        self.assertFails(self.reading_b('limited by retrieval', in_set='20 of 26'), 'which gives "limited by dates"')

    def test_b_history_vectors_follow_the_interval(self):
        self.numbers(b={'r4_minus_r3': {'Recall@10': UP}})
        self.assertPasses(self.reading_b('effective', history='shown better'))
        self.assertFails(self.reading_b('effective', history='no difference shown'), 'history vectors')
        self.numbers(b={'r4_minus_r3': None})
        self.assertPasses(self.reading_b('effective', history='not read (superseded vectors missing)'))

    def test_b_counts_must_fit(self):
        self.numbers(b={'n': 25})
        self.assertFails(self.reading_b('effective'), '26 expected')
        self.numbers(b={'asked_in_candidates': 20})
        self.assertFails(self.reading_b('limited by dates', in_set='20 of 26'), 'do not fit each other')
        self.numbers()
        self.assertFails(self.reading_b('effective', in_set='26 of 26'), 'asked version in the candidate set')

    def test_b_and_c_reproduction_lines(self):
        self.numbers(b={'unrestricted': {'arm0_version@1': 0.2, 'bm25_version@1': 0.4615, 'arm0_Recall@10': 0.673, 'bm25_Recall@10': 0.7115}},
                     c={'arm0': {'ref_exact@1': 0.7, 'Recall@10': 0.8889}})
        self.assertPasses(self.reading_b('effective', reproduced='no (arm 0 version@1 0.200)'))
        self.assertFails(self.reading_b('effective', reproduced='yes'), 'registered values reproduced')
        self.assertPasses(self.reading_c(reproduced='no'))
        self.assertFails(self.reading_c(reproduced='yes'), 'registered values reproduced')

    def test_c_words_follow_the_intervals(self):
        self.numbers()
        self.assertPasses(self.reading_c())
        self.assertFails(self.reading_c(exact='no difference shown'), 'reference leg ref_exact@1')
        self.assertFails(self.reading_c(recall='shown better'), 'reference leg Recall@10')
        self.assertFails(self.reading_c(resolved='27 of 27'), 'references resolved')
        self.assertFails(self.reading_c(closing=False), 'no gain is promised')
        self.numbers(c={'n': 26})
        self.assertFails(self.reading_c(), '27 items expected')

    def test_p_lines_equal_the_numbers(self):
        self.numbers()
        self.write(RECORD, 'proposal agreement: 9 of 26\nfalse proposals: 4 of 267\n')
        self.assertPasses(run_cli('reading-p'))
        self.write(RECORD, 'proposal agreement: 10 of 26\nfalse proposals: 4 of 267\n')
        self.assertFails(run_cli('reading-p'), 'proposal agreement')
        self.numbers(p={'agree': 27, 'false': 4})
        self.assertFails(run_cli('reading-p'), 'outside their item counts')


class OwnerStepsTest(Repo):
    def test_an_owner_started_step_needs_its_line(self):
        self.write(RECORD, 'owner started S33-1: 2026-12-10T08:00\nstep S33-4: not needed (no sidecar serves the site)\n')
        self.assertPasses(run_cli('owner-steps', '--record', RECORD, '--steps', 'S33-1', 'S33-4'))
        self.assertFails(run_cli('owner-steps', '--record', RECORD, '--steps', 'S33-1', 'S33-5'), 'no line "owner started S33-5')
        self.write(RECORD, 'owner started S33-1: 2026-12-10T08:00\nowner-start breach S33-1\n')
        self.assertFails(run_cli('owner-steps', '--record', RECORD, '--steps', 'S33-1'), 'owner-start breach')
        self.assertFails(run_cli('owner-steps', '--record', RECORD, '--steps', 'OS-07-1'), 'not a step id')

    def test_a_write_run_follows_report_go_write(self):
        self.write(RECORD, 'owner go W-33-1: 2026-12-10T09:10\n')
        self.write(OPERATIONS, '2026-12-10T09:00 report W-33-1 1 rule set, 12 aliases\n2026-12-10T09:12 write W-33-1 rag:references import --apply, exit 0\n')
        self.assertPasses(run_cli('owner-steps', '--record', RECORD, '--writes', 'W-33-1'))

    def test_a_write_before_the_go_fails(self):
        self.write(RECORD, 'owner go W-33-1: 2026-12-10T09:10\n')
        self.write(OPERATIONS, '2026-12-10T09:00 report W-33-1 counts\n2026-12-10T09:05 write W-33-1 command, exit 0\n')
        self.assertFails(run_cli('owner-steps', '--record', RECORD, '--writes', 'W-33-1'), 'one before the owner')

    def test_a_write_run_without_go_or_report_fails(self):
        self.write(RECORD, 'nothing\n')
        self.write(OPERATIONS, '2026-12-10T09:00 report W-33-1 counts\n')
        self.assertFails(run_cli('owner-steps', '--record', RECORD, '--writes', 'W-33-1'), 'no line "owner go W-33-1')
        self.write(RECORD, 'owner go W-33-1: 2026-12-10T08:00\n')
        self.assertFails(run_cli('owner-steps', '--record', RECORD, '--writes', 'W-33-1'), 'no report line at or before')

    def test_a_write_run_that_was_not_made(self):
        self.write(RECORD, 'write W-33-2: not made (owner: not-now)\n')
        self.write(OPERATIONS, '2026-12-10T09:00 report W-33-2 counts\n')
        self.assertPasses(run_cli('owner-steps', '--record', RECORD, '--writes', 'W-33-2'))
        self.write(RECORD, 'write W-33-2: not made (owner: not-now)\nowner go W-33-2: 2026-12-10T09:10\n')
        self.assertFails(run_cli('owner-steps', '--record', RECORD, '--writes', 'W-33-2'), 'recorded as not made')


class NoTextTest(Repo):
    def test_only_the_allowed_paths_changed(self):
        self.write(RECORD, 'A: confirmed\n')
        self.write(NUMBERS, json.dumps({'schema': 1, 'a': {'primary': {'n': 233, 'overall': {'Recall@10': FLAT}}, 'l2': None}}))
        self.commit('record')
        self.assertPasses(run_cli('no-text'))

    def test_a_product_path_fails(self):
        self.write('src/lib/rag/x.ts', 'export {}\n')
        self.commit('product file')
        self.assertFails(run_cli('no-text'), 'src/lib/rag/x.ts: changed')
        self.assertPasses(run_cli('no-text', '--allow', 'src/', '--allow', REC + '/'))

    def test_a_tracked_private_file_fails(self):
        self.write('eval/golden/private/legal/phase9/chunks.jsonl', '{}\n')
        self.commit('private file')
        self.assertFails(run_cli('no-text'), 'eval/golden/private is tracked')

    def test_text_in_the_numbers_or_usage_file_fails(self):
        self.write(NUMBERS, json.dumps({'schema': 1, 'a': {'note': 'a sentence of a question'}}))
        self.assertFails(run_cli('no-text'), 'a leaf that is not a number')
        self.write(NUMBERS, json.dumps({'schema': 1, 'a': {'a key that reads like a sentence of text?': 1}}))
        self.assertFails(run_cli('no-text'), 'not a registered key form')
        self.write(NUMBERS, '{"schema": 1}')
        self.write(USAGE, json.dumps({'step': 'S25-1', 'quantity': 1, 'text': 'a sentence'}) + '\n')
        self.assertFails(run_cli('no-text'), 'carries a key outside')

    def test_an_unknown_base_fails(self):
        self.assertFails(run_cli('no-text', '--base', 'origin/absent'), 'cannot compare HEAD')


class RecordLinesTest(Repo):
    def test_ops_rows_equal_the_logged_calls(self):
        calls = self.outside('calls.jsonl', '{"n": 1}\n{"n": 2}\n')
        self.write(OPERATIONS, '| UTC time | Method | Endpoint kind | Purpose | HTTP status |\n|---|---|---|---|---|\n'
                   '| 2026-12-07T09:00:01Z | GET | storage: object | 09-25 download of the export manifest | 200 |\n'
                   '| 2026-12-07T09:00:09Z | GET | storage: object | 09-25 download of one export file | 200 |\n'
                   '| 2026-12-11T09:00:09Z | GET | management: query | 09-33 applied migrations (read) | 200 |\n')
        self.write(RECORD, 'operations lines: 2 of 2\n')
        self.assertPasses(run_cli('ops-rows', '--calls', calls, '--prefix', '09-25'))
        self.write(RECORD, 'operations lines: 3 of 3\n')
        self.assertFails(run_cli('ops-rows', '--calls', calls, '--prefix', '09-25'), '"2 of 2" expected')
        self.assertFails(run_cli('ops-rows', '--calls', calls, '--prefix', '09-33'), '1 rows whose purpose starts with "09-33", 2 logged calls')
        self.assertFails(run_cli('ops-rows', '--calls', self.outside('none.jsonl', ''), '--prefix', '09-40'), 'above zero expected')

    def test_line(self):
        self.write(RECORD, 'upload: not made (no owner go)\nbackup note: dump sha256 ' + 'c' * 64 + '\n')
        self.assertPasses(run_cli('line', '--record', RECORD, '--label', 'upload', '--equals', 'not made (no owner go)'))
        self.assertPasses(run_cli('line', '--record', RECORD, '--label', 'upload', '--one-of', 'made', 'not made'))
        self.assertPasses(run_cli('line', '--record', RECORD, '--label', 'backup note', '--match', '^dump sha256 [0-9a-f]{64}$'))
        self.assertFails(run_cli('line', '--record', RECORD, '--label', 'upload', '--equals', 'made'), '"made" expected')
        self.assertFails(run_cli('line', '--record', RECORD, '--label', 'backup note', '--match', '^none'), 'does not match')
        self.assertFails(run_cli('line', '--record', RECORD, '--label', 'absent'), 'no line "absent: ..."')
        self.assertFails(run_cli('line', '--record', REC + '/absent.md', '--label', 'upload'), 'missing file')

    def test_exits(self):
        self.write(RECORD, 'waiting for the owner: embedding access\nanswered: embedding access (owner, 2026-12-07T09:30)\n'
                   'plan 09-25 stopped: inputs\nplan 09-25 resumed after: inputs (orchestrator, standing authority)\n')
        self.assertPasses(run_cli('exits', RECORD))
        self.write(RECORD, 'answered: embedding access (owner)\nwaiting for the owner: embedding access\n')
        self.assertFails(run_cli('exits', RECORD), 'has no later line "answered')
        self.write(RECORD, 'plan 09-25 stopped: inputs\nplan 09-31 resumed after: inputs\n')
        self.assertFails(run_cli('exits', RECORD), 'has no later line "plan 09-25 resumed after')

    def test_proof(self):
        lines = {'G9-OFF-1': 'PASS (gate.json)', 'G9-MAIN-1': 'PASS', 'G9-C-5': 'PASS', 'G9-MAIN-2': 'reported (4 items)',
                 'R9-LAT': 'reported', 'R9-CTL': 'reported (21 stripped)'}
        body = lambda found: ''.join(f'{rule}: {said}\n' for rule, said in found.items())
        self.write(K.PROOF, body(lines))
        self.assertPasses(run_cli('proof'))
        self.write(K.PROOF, body(dict(lines, **{'G9-C-5': 'FAIL (2 items outside the budget)'})))
        self.assertFails(run_cli('proof'), '"G9-C-5" reads "FAIL')
        self.write(K.PROOF, body({rule: said for rule, said in lines.items() if rule != 'G9-MAIN-2'}))
        self.assertFails(run_cli('proof'), 'no line "G9-MAIN-2: ..."')
        self.write(K.PROOF, body({rule: said for rule, said in lines.items() if rule != 'G9-C-5'}))
        self.assertFails(run_cli('proof'), '"G9-C-5" reads "None"')
        self.write('phase/09-GATES.md', GATES_TEXT.replace('| G9-C-5 expansion | cited unit in the context |\n', ''))
        self.assertPasses(run_cli('proof'))

    def test_gate_rows_are_read_from_the_gates_file(self):
        self.assertEqual(K.gate_rules(GATES_TEXT), (['G9-OFF-1', 'G9-MAIN-1', 'G9-C-5'], ['G9-MAIN-2']))


class RegisteredFilesTest(unittest.TestCase):
    """The helper against the files it is registered with: the real gates file and the real Phase 10 helper."""
    GATING = (['G9-OFF-%d' % n for n in range(1, 7)] + ['G9-MAIN-1'] + ['G9-B-%d' % n for n in range(1, 6)]
              + ['G9-C-%d' % n for n in range(1, 6)] + ['G9-X-%d' % n for n in range(1, 5)])
    WORDS = (
        'A: confirmed', 'A: not confirmed by the measurement', 'A: not confirmed by the measurement (no later piece carries a lead-in)',
        'A: not read (inline patterns do not fit the corpus)', 'lead-in variant L2: shown better', 'not read (no call was made)',
        'A-citation need:', 'as_of: effective', 'as_of: limited by dates', 'as_of: limited by retrieval',
        'history vectors: shown better', 'history vectors: no difference shown', 'history vectors: shown worse',
        'history vectors: not read (superseded vectors missing)', 'asked version in the candidate set:',
        'R9-B registered values reproduced:', 'R9-C registered values reproduced:', 'references resolved:',
        'reference leg ref_exact@1:', 'reference leg Recall@10:', 'R9-C: report only; no gain is promised (D-11)',
        'proposal agreement:', 'false proposals:', 'operations lines:', 'target check: passed', 'packages verified:',
        'section heading patterns sha256:', 'inline marker patterns sha256:', 'embedding access: held', 'egress E-01: allowed',
        'egress E-02: allowed', 'preflight S25-1: ok head=', 'estimate S25-1', 'estimate total S25-1:', 'actual S25-1:',
        'over estimate S25-1:', 'paid step S25-1: not run (nothing to send)', 'paid step S25-1: not run (owner:',
        'A: not read (simulation not run)', 'type:<name>', 'G9A-2: FAIL (0 of 0)', 'run head', 'owner started', 'owner go',
        'owner-start breach', 'waiting for the owner:', 'answered:', 'stopped:', 'resumed after:', 'not made (',
        'waiting for the owner: A simulation above the cap', 'waiting for the owner: embedding access',
        'golden v1 human review:', 'G3-5 machine errors:', 'USD 2.00', 'USD 3.00', '1.05', '128', '20261128', '10,000',
        'phase9_checks.py', 'readings.json', 'usage-09-25.jsonl', 'prices-09-25.md', 'measurements.md', 'proof.md',
    )

    def setUp(self):
        with open(REAL['GATES'], encoding='utf-8') as handle:
            self.gates = handle.read()

    def test_the_gate_rows_of_the_registered_file(self):
        gating, report = K.gate_rules(self.gates)
        self.assertEqual(gating, self.GATING)
        self.assertEqual(report, ['G9-MAIN-2'])
        for rule in K.PROOF_READINGS:
            self.assertIn(rule, self.gates)

    def test_every_line_and_number_the_helper_reads_is_registered(self):
        missing = [one for one in self.WORDS if one not in self.gates]
        self.assertEqual(missing, [])

    def test_the_registered_constants(self):
        self.assertEqual(K.LEGAL_REF_SHA8, 'aa0159ea')
        self.assertIn(K.LEGAL_REF_SHA8, self.gates)
        self.assertIn(K.DEV_SHA, self.gates)
        for value in (K.PRODUCTION_REF_SHA256, K.MEDICAL_REF_SHA256):
            self.assertRegex(value, '^[0-9a-f]{64}$')
            self.assertFalse(value.startswith(K.LEGAL_REF_SHA8))
        self.assertNotEqual(K.PRODUCTION_REF_SHA256, K.MEDICAL_REF_SHA256)
        self.assertEqual((K.CAP_USD, K.ESTIMATE_FACTOR, K.PAID_STEP, K.PAID_PLAN), (2.00, 1.05, 'S25-1', '09-25'))
        self.assertLess(K.CAP_USD, K.AUTO_LIMIT_USD)
        self.assertEqual((K.ANSWERABLE, K.B_ITEMS, K.C_ITEMS, K.P_OTHER_ITEMS), (233, 26, 27, 267))
        self.assertEqual(K.TYPE_SLICES, 7)
        self.assertIn('the seven type slices', self.gates)
        self.assertEqual((K.PATTERN_ORDER_PERCENT, K.NET_PERCENT, K.SLICE_MIN, K.B_MIN_HITS_PERCENT, K.B_MIN_IN_SET), (95, 10, 30, 80, 21))
        self.assertEqual(K.GATE_AMENDMENTS, {})
        for registered in list(K.B_REGISTERED.values()) + list(K.C_REGISTERED.values()):
            self.assertIn(f'{registered:.3f}', self.gates)

    def test_every_command_is_named_in_the_gates_file(self):
        commands = K.build_parser()._subparsers._group_actions[0].choices
        self.assertEqual([name for name in commands if f'`{name}`' not in self.gates], [])

    @unittest.skipUnless(os.path.isfile(REAL['PHASE10_HELPER']), 'the Phase 10 helper is not in this checkout')
    def test_the_phase_10_commands_inputs_calls_exist(self):
        for command, flags in (('items', ('--file', '--split', '--sha-record', '--sha-label', '--count-record', '--count-label')),
                               ('miss-causes', ('--ranks', '--misses', '--record'))):
            done = subprocess.run([sys.executable, '-I', REAL['PHASE10_HELPER'], command, '--help'], capture_output=True, text=True)
            self.assertEqual(done.returncode, 0, done.stderr)
            for flag in flags:
                self.assertIn(flag, done.stdout)

    def test_the_helper_names_no_plain_project_reference(self):
        with open(os.path.join(REAL['HERE'], 'phase9_checks.py'), encoding='utf-8') as handle:
            body = handle.read()
        for candidate in set(re.findall(r"'([a-z]{20})'", body)):
            self.assertNotIn(hashlib.sha256(candidate.encode()).hexdigest(), (K.PRODUCTION_REF_SHA256, K.MEDICAL_REF_SHA256))
            self.assertFalse(hashlib.sha256(candidate.encode()).hexdigest().startswith(K.LEGAL_REF_SHA8))


if __name__ == '__main__':
    unittest.main()
