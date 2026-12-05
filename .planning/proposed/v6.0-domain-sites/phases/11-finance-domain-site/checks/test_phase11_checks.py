"""Self-test of `phase11_checks.py`: `line` (Amendment 2) and gate amendment 2 (Amendment 3, plan 11-09). Run with
`python3 -m pytest <this file>` or `python3 -I <this file>`. Standard library only; temporary records and temporary git
repositories; no fixture file is committed and every item is invented."""
import hashlib
import importlib.util
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest

HELPER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'phase11_checks.py')
LABEL = 'sec contact in files'
REGISTERED = r'^none \([0-9]+ files read\)$'


def line(value, *extra, label=LABEL):
    with tempfile.TemporaryDirectory() as tmp:
        record = os.path.join(tmp, 'corpus.md')
        with open(record, 'w', encoding='utf-8') as handle:
            handle.write(f'# record\n\n{label}: {value}\n')
        done = subprocess.run([sys.executable, '-I', HELPER, 'line', '--record', record, '--label', label, *extra],
                              capture_output=True, text=True, check=False)
    return done.returncode, done.stderr


class RegisteredNoneForm(unittest.TestCase):
    def test_registered_form_passes(self):
        self.assertEqual(line('none (42 files read)', '--match', REGISTERED)[0], 0)

    def test_registered_form_with_provenance_passes(self):
        self.assertEqual(line('none (7 files read) [measure.py, 2026-12-04]', '--match', REGISTERED)[0], 0)

    def test_value_not_matching_pattern_fails(self):
        code, err = line('none (some files read)', '--match', REGISTERED)
        self.assertEqual(code, 1)
        self.assertIn('does not match', err)


class PlaceholdersStillUnanswered(unittest.TestCase):
    def test_bare_placeholders_fail_without_match(self):
        for said in ['none', 'none yet', 'TBD', 'tbd', 'open', 'pending', 'n/a', '?', '-', 'later', '(open)']:
            with self.subTest(said=said):
                code, err = line(said)
                self.assertEqual(code, 1)
                self.assertIn('which is no value', err)

    def test_bare_placeholders_fail_against_registered_pattern(self):
        for said in ['none', 'none yet', 'TBD']:
            with self.subTest(said=said):
                code, err = line(said, '--match', REGISTERED)
                self.assertEqual(code, 1)
                self.assertIn('which is no value', err)

    def test_bare_placeholder_fails_even_when_a_loose_pattern_admits_it(self):
        for said in ['none', 'none yet', 'TBD', 'none.', '(none)']:
            with self.subTest(said=said):
                code, err = line(said, '--match', r'^(none|tbd)')
                self.assertEqual(code, 1)
                self.assertIn('which is no value', err)

    def test_none_form_without_match_still_fails(self):
        code, err = line('none (42 files read)')
        self.assertEqual(code, 1)
        self.assertIn('which is no value', err)

    def test_none_form_with_other_checks_still_fails(self):
        code, err = line('none (42 files read)', '--equals', 'none (42 files read)')
        self.assertEqual(code, 1)
        self.assertIn('which is no value', err)


class AllowOpenUnchanged(unittest.TestCase):
    def test_allow_open_accepts_placeholders(self):
        for said in ['none', 'TBD', 'open (D-40)']:
            with self.subTest(said=said):
                self.assertEqual(line(said, '--allow-open')[0], 0)

    def test_allow_open_with_equals(self):
        self.assertEqual(line('open (D-40)', '--equals', 'open (D-40)', '--allow-open', label='scorecard slice design')[0], 0)
        self.assertEqual(line('open (D-41)', '--equals', 'open (D-40)', '--allow-open', label='scorecard slice design')[0], 1)

    def test_allow_open_with_registered_match(self):
        self.assertEqual(line('none (3 files read)', '--match', REGISTERED, '--allow-open')[0], 0)
        self.assertEqual(line('none', '--match', REGISTERED, '--allow-open')[0], 1)


class OtherBehaviourUnchanged(unittest.TestCase):
    def test_ordinary_values(self):
        self.assertEqual(line('12', '--min', '10')[0], 0)
        self.assertEqual(line('9', '--min', '10')[0], 1)
        self.assertEqual(line('$1.50', '--max-usd', '3')[0], 0)
        self.assertEqual(line('not read (owner decision 9 (a))', '--match', r'^not read \(owner decision 9 \(a\)\)$')[0], 0)

    def test_missing_line_fails(self):
        self.assertEqual(line('x', label='other label')[0], 0)
        with tempfile.TemporaryDirectory() as tmp:
            record = os.path.join(tmp, 'r.md')
            with open(record, 'w', encoding='utf-8') as handle:
                handle.write('nothing\n')
            done = subprocess.run([sys.executable, '-I', HELPER, 'line', '--record', record, '--label', LABEL,
                                   '--match', REGISTERED], capture_output=True, text=True, check=False)
        self.assertEqual(done.returncode, 1)


# ---------------------------------------------------------------- gate amendment 2 (Amendment 3, plan 11-09)

AMENDMENT_1 = 'f005cc91748c9b3ca95f677a4a33713d2c31265d'
AMENDMENT_2 = '50ec1f8d379bac35d0dfe555b791bb75ba9e5b49'
REGISTERED_GATES = '9875ce98ade4873d4c52ad7c9efd26c190d1f65b'
PHASE_PATH = '.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site'
REC_PATH = 'eval/reports/phase-11-live'
GIT_ENV = {'GIT_AUTHOR_NAME': 'fixture', 'GIT_AUTHOR_EMAIL': 'fixture@example.invalid',
           'GIT_COMMITTER_NAME': 'fixture', 'GIT_COMMITTER_EMAIL': 'fixture@example.invalid'}
FIXED_NOTE = 'golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)'


def load_helper():
    spec = importlib.util.spec_from_file_location('phase11_checks_under_test', HELPER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


K = load_helper()


def clean_env(**extra):
    env = {name: said for name, said in os.environ.items() if not name.startswith(('ANTHROPIC', 'MYRAG_EVAL', 'FT_ANTHROPIC', 'GIT_'))}
    env.update(GIT_ENV)
    env.update(extra)
    return env


def run(*args, cwd=None, env=None, helper=HELPER):
    done = subprocess.run([sys.executable, '-I', helper, *args], capture_output=True, text=True, check=False,
                          cwd=cwd, env=env or clean_env())
    return done.returncode, done.stdout + done.stderr


def write(path, body):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(body)


OWNER_STEPS_BODY = '''# owner steps (fixture)

**List 1. Automatic steps:**
- OS-03-1: fixture
- OS-05-1: fixture

**List 2. Owner-started steps:**
- OS-04-1: fixture
- OS-04-2: fixture
- OS-06-1: fixture
- OS-06-2: fixture
- OS-07-1: fixture

## after the lists
'''

PRICES_BODY = '''# prices (fixture)
- price E-06 Anthropic claude-fable-5-2 batch_input_tokens: 0.000002
- price E-06 Anthropic claude-fable-5-2 batch_output_tokens: 0.00001
- price E-06 Anthropic claude-opus-5-5 batch_input_tokens: 0.0000025
- price E-06 Anthropic claude-sonnet-5-5 batch_input_tokens: 0.0000015
'''

EGRESS_BODY = '''# egress (fixture)
| E-06 | Anthropic Messages API, direct | text of the run |
'''


class Fixture:
    """A temporary repository with a bare remote: a copy of the helper at its own path, small gates and owner steps, a
    `configs/` file and the records of the phase. Commit A registers the gates, commit B amends them, commit C rewrites
    the one line `GATE_AMENDMENTS = {...}` of the copy to name B for OS-06-2 and OS-07-1."""

    def __init__(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = os.path.join(self.tmp.name, 'repo')
        self.remote = os.path.join(self.tmp.name, 'remote.git')
        phase = os.path.join(self.root, PHASE_PATH)
        self.rec = os.path.join(self.root, REC_PATH)
        self.helper = os.path.join(phase, 'checks', 'phase11_checks.py')
        self.git('init', '-q', '--bare', self.remote, cwd=self.tmp.name)
        os.makedirs(self.root)
        self.git('init', '-q', '-b', 'main')
        os.makedirs(os.path.dirname(self.helper))
        shutil.copyfile(HELPER, self.helper)
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n')
        write(os.path.join(phase, '11-OWNER-STEPS.md'), OWNER_STEPS_BODY)
        write(os.path.join(phase, 'configs', 'arm.json'), '{}\n')
        write(os.path.join(self.rec, 'README.md'), '# decisions (fixture)\n')
        write(os.path.join(self.rec, 'prices.md'), PRICES_BODY)
        write(os.path.join(self.rec, 'egress.md'), EGRESS_BODY)
        self.a = self.commit('registered gates')
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n\nAmendment 2.\n')
        self.b = self.commit('gate amendment 2')
        with open(self.helper, encoding='utf-8') as handle:
            lines = handle.read().split('\n')
        rewritten = 0
        for number, line in enumerate(lines):
            if line.startswith('GATE_AMENDMENTS = {'):
                lines[number] = "GATE_AMENDMENTS = {'%s': frozenset({'OS-06-2', 'OS-07-1'})}" % self.b
                rewritten += 1
        self.rewritten = rewritten
        with open(self.helper, 'w', encoding='utf-8') as handle:
            handle.write('\n'.join(lines))
        self.c = self.commit('helper names the fixture amendment')
        self.git('remote', 'add', 'origin', self.remote)
        self.git('push', '-q', '-u', 'origin', 'main')

    def git(self, *args, cwd=None):
        done = subprocess.run(['git', *args], cwd=cwd or self.root, capture_output=True, text=True, env=clean_env(), check=True)
        return done.stdout.strip()

    def commit(self, message):
        self.git('add', '-A')
        self.git('commit', '-q', '-m', message)
        return self.git('rev-parse', 'HEAD')

    def path(self, *parts):
        return os.path.join(self.root, *parts)

    def record(self, name, body):
        path = os.path.join(self.rec, name)
        write(path, body)
        return path

    def preflight(self, step, head, at='2026-12-06T10:05'):
        folder = os.path.join(self.tmp.name, 'preflight-' + step + '-' + head[:7])
        write(os.path.join(folder, f'preflight-{step}.txt'), f'preflight {step} head={head} at={at}\nok preflight\n')
        return folder

    def run(self, *args, **extra):
        return run(*args, cwd=self.root, env=clean_env(**extra), helper=self.helper)

    def close(self):
        self.tmp.cleanup()


def started(step, word, at='2026-12-06T10:00'):
    return f'owner started {step}: {at}\nowner word {step}: {word}\n'


class GateAmendmentTwo(unittest.TestCase):
    LOG = '\n'.join([AMENDMENT_2, AMENDMENT_1, REGISTERED_GATES])

    def gates_commit(self, step=None):
        saved = K.git
        K.git = lambda *args: (0, self.LOG)
        try:
            return K.gates_commit(step) if step else K.gates_commit()
        finally:
            K.git = saved

    def test_amendment_two_entry_names_os_06_2_and_os_07_1(self):
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_2), frozenset({'OS-06-2', 'OS-07-1'}))
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_1), frozenset({'OS-04-2'}))
        self.assertEqual(len(K.GATE_AMENDMENTS), 2)

    def test_closed_steps_read_the_gates_before_both_amendments(self):
        for step in ('OS-06-1', 'OS-05-1', None):
            with self.subTest(step=step):
                self.assertEqual(self.gates_commit(step), REGISTERED_GATES)

    def test_os_06_2_and_os_07_1_must_hold_amendment_two(self):
        for step in ('OS-06-2', 'OS-07-1'):
            with self.subTest(step=step):
                self.assertEqual(self.gates_commit(step), AMENDMENT_2)

    def test_os_04_2_still_reads_amendment_one(self):
        self.assertEqual(self.gates_commit('OS-04-2'), AMENDMENT_1)

    def test_saved_preflights_in_a_repository_with_the_amendment(self):
        fx = Fixture()
        try:
            self.assertEqual(fx.rewritten, 1)
            record = fx.record('golden.md', started('OS-06-1', 'start golden draft') + started('OS-06-2', 'start golden machine review'))
            code, out = fx.run('owner-started', '--record', record, '--preflight-dir', fx.preflight('OS-06-1', fx.a), 'OS-06-1')
            self.assertEqual(code, 0, out)
            code, out = fx.run('owner-started', '--record', record, '--preflight-dir', fx.preflight('OS-06-2', fx.a), 'OS-06-2')
            self.assertEqual(code, 1, out)
            self.assertIn('started from a checkout without the registered gates', out)
            code, out = fx.run('owner-started', '--record', record, '--preflight-dir', fx.preflight('OS-06-2', fx.c), 'OS-06-2')
            self.assertEqual(code, 0, out)
            head_file = os.path.join(fx.tmp.name, 'run-head.txt')
            write(head_file, fx.a + '\n')
            code, out = fx.run('pushed', '--run-head', head_file)
            self.assertEqual(code, 0, out)
        finally:
            fx.close()


def usage_file(folder, lines):
    path = os.path.join(folder, 'usage.jsonl')
    write(path, ''.join(json.dumps(line) + '\n' for line in lines))
    return path


def usage_line(step, model, unit, quantity):
    return {'step': step, 'provider': 'Anthropic', 'model': model, 'unit': unit, 'quantity': quantity, 'reported_by': 'response'}


class StepOs062Registration(unittest.TestCase):
    def test_word_cap_and_model_are_registered(self):
        self.assertEqual(K.STEP_WORDS.get('OS-06-2'), 'start golden machine review')
        self.assertEqual(K.STEP_CAPS.get('OS-06-2'), ['4/golden-machine-review'])
        self.assertEqual(K.CAP_USD.get('golden-machine-review'), 35.00)
        self.assertEqual(K.ANTHROPIC_MODELS.get('OS-06-2'), ('claude-fable-5-2',))

    def test_earlier_registrations_and_thresholds_unchanged(self):
        for cap, usd in {'exp1': 3.00, 'baseline-ingest': 3.00, 'golden-draft': 30.00, 'exp2': 5.00, 'exp3': 5.00}.items():
            self.assertEqual(K.CAP_USD[cap], usd)
        self.assertEqual(len(K.CAP_USD), 6)
        self.assertEqual(K.STEP_WORDS['OS-04-1'], 'release finance')
        self.assertEqual(K.STEP_WORDS['OS-04-2'], 'smoke done')
        self.assertEqual(K.STEP_WORDS['OS-06-1'], 'start golden draft')
        self.assertEqual(K.STEP_WORDS['OS-07-1'], 'start exp2 exp3')
        self.assertEqual(K.ANTHROPIC_MODELS['OS-03-1'], ('claude-haiku-5-5',))
        self.assertEqual(K.ANTHROPIC_MODELS['OS-06-1'], ('claude-sonnet-5-5', 'claude-opus-5-5'))
        self.assertEqual((K.REJECT_MIN, K.REJECT_SHARE), (10, 0.10))
        self.assertEqual((K.SPOT_MIN, K.SPOT_PER_TYPE, K.SPOT_ERROR), (95, 10, 0.10))
        self.assertEqual((K.MIN_CELL, K.MIN_REFUSAL), (30, 15))
        self.assertEqual(K.TOTAL_RANGE, (900, 1000))
        self.assertEqual(K.NO_ANSWER_SHARE, (0.15, 0.22))
        self.assertEqual(K.AUTO_LIMIT, 3.00)
        for group, floors in K.HALF_FLOORS.items():
            for name, floor in floors.items():
                with self.subTest(group=group, name=name):
                    self.assertEqual(floor, 15 if name.startswith('refusal_kind_') else 30)
        self.assertEqual(sorted(K.HALF_FLOORS['refusal']), [f'refusal_kind_{k}' for k in '1234'])

    def route(self, body):
        with tempfile.TemporaryDirectory() as tmp:
            record = os.path.join(tmp, 'golden.md')
            write(record, body)
            return run('anthropic-route', '--record', record, 'OS-06-2')

    def test_anthropic_route_line_of_os_06_2(self):
        self.assertEqual(self.route('- `anthropic route (OS-06-2): direct API, claude-fable-5-2`\n')[0], 0)
        self.assertEqual(self.route('anthropic route (OS-06-2): direct API, claude-opus-5-5\n')[0], 1)
        self.assertEqual(self.route('nothing\n')[0], 1)

    def owner_started(self, word):
        with tempfile.TemporaryDirectory() as tmp:
            record, steps = os.path.join(tmp, 'golden.md'), os.path.join(tmp, 'steps.md')
            write(record, started('OS-06-2', word, '2026-12-06T10:00'))
            write(steps, OWNER_STEPS_BODY)
            return run('owner-started', '--record', record, '--owner-steps', steps, 'OS-06-2')

    def test_owner_started_reads_the_word_of_os_06_2(self):
        code, out = self.owner_started('start golden machine review')
        self.assertEqual(code, 0, out)
        code, out = self.owner_started('start golden draft')
        self.assertEqual(code, 1, out)
        self.assertIn('registered word', out)

    def spend(self, fx, cap, step, lines, label='machine review spend'):
        head = os.path.join(fx.tmp.name, 'head.txt')
        write(head, fx.c + '\n')
        usage = usage_file(fx.tmp.name, lines)
        prices = fx.path(REC_PATH, 'prices.md')
        table = K.price_table(PRICES_BODY)
        total = sum(line['quantity'] * table[(line['provider'], line['model'], line['unit'])][1] for line in lines if (line['provider'], line['model'], line['unit']) in table)
        record = fx.record('golden.md', f'egress E-06: allowed\n{label}: ${total:.2f}\n')
        return fx.run('spend', '--cap-id', cap, '--usage', usage, '--prices', prices, '--record', record, '--label', label,
                      '--steps', step, '--head', head)

    def test_spend_accepts_fable_batch_units_for_os_06_2_only(self):
        fx = Fixture()
        try:
            fable = [usage_line('OS-06-2', 'claude-fable-5-2', 'batch_input_tokens', 1_000_000),
                     usage_line('OS-06-2', 'claude-fable-5-2', 'batch_output_tokens', 100_000)]
            code, out = self.spend(fx, 'golden-machine-review', 'OS-06-2', fable)
            self.assertEqual(code, 0, out)
            code, out = self.spend(fx, 'golden-machine-review', 'OS-06-2', fable + [usage_line('OS-06-2', 'claude-opus-5-5', 'batch_input_tokens', 1000)])
            self.assertEqual(code, 1, out)
            self.assertIn('rule V-16', out)
            code, out = self.spend(fx, 'golden-draft', 'OS-06-1', [usage_line('OS-06-1', 'claude-fable-5-2', 'batch_input_tokens', 1000)], label='golden spend')
            self.assertEqual(code, 1, out)
            self.assertIn('rule V-16', out)
        finally:
            fx.close()

    def test_spend_fails_above_the_cap_of_35(self):
        fx = Fixture()
        try:
            above = [usage_line('OS-06-2', 'claude-fable-5-2', 'batch_input_tokens', 10_000_000),
                     usage_line('OS-06-2', 'claude-fable-5-2', 'batch_output_tokens', 2_000_000)]
            code, out = self.spend(fx, 'golden-machine-review', 'OS-06-2', above)
            self.assertEqual(code, 1, out)
            self.assertIn('above the cap', out)
            under = [dict(line, quantity=line['quantity'] // 2) for line in above]
            code, out = self.spend(fx, 'golden-machine-review', 'OS-06-2', under)
            self.assertEqual(code, 0, out)
        finally:
            fx.close()

    def preflight(self, fx, step, record_body, readme_body='# decisions (fixture)\n'):
        write(fx.path(REC_PATH, 'README.md'), readme_body)
        record = os.path.join(fx.tmp.name, 'golden.md')
        write(record, record_body)
        return fx.run('preflight', '--step', step, '--record', record, MYRAG_EVAL_ANTHROPIC_KEY='fixture-key-not-real')

    def test_cap_line_is_read_from_the_plan_record_when_the_readme_has_none(self):
        fx = Fixture()
        try:
            base = 'egress E-06: allowed\n' + started('OS-06-2', 'start golden machine review')
            approved = 'decision 4 (golden-machine-review): approved [owner 2026-12-05T21:46, typed in the session of plan 11-06]\n'
            code, out = self.preflight(fx, 'OS-06-2', base + approved)
            self.assertEqual(code, 0, out)
            self.assertIn('preflight OS-06-2 head=', out)
            code, out = self.preflight(fx, 'OS-06-2', base)
            self.assertEqual(code, 1, out)
            self.assertIn('decision 4 (golden-machine-review)', out)
            draft = 'egress E-06: allowed\n' + started('OS-06-1', 'start golden draft') + 'decision 4 (golden-draft): approved\n'
            code, out = self.preflight(fx, 'OS-06-1', draft, '# decisions\ndecision 4 (golden-draft): not approved\n')
            self.assertEqual(code, 1, out)
            self.assertIn('decision 4 (golden-draft)', out)
        finally:
            fx.close()

    def test_cap_not_run_reading_needs_a_refusal_in_the_record(self):
        fx = Fixture()
        try:
            outcome = 'finance scorecard: not built (cap not approved, owner decision 4: golden-machine-review)\n'
            record = fx.record('golden.md', outcome + 'decision 4 (golden-machine-review): not approved [owner 2026-12-05T21:50]\n')
            code, out = fx.run('owner-started', '--record', record, 'OS-06-2')
            self.assertEqual(code, 0, out)
            record = fx.record('golden.md', outcome + 'decision 4 (golden-machine-review): approved [owner 2026-12-05T21:46]\n')
            code, out = fx.run('owner-started', '--record', record, 'OS-06-2')
            self.assertEqual(code, 1, out)
            self.assertIn('owner started OS-06-2', out)
        finally:
            fx.close()


if __name__ == '__main__':
    unittest.main()
