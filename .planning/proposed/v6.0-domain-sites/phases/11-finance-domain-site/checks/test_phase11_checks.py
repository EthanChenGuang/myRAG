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
        self.assertEqual(len([steps for steps in K.GATE_AMENDMENTS.values() if steps is not K.LATER_WAVE_STEPS and steps is not K.REVISION_4_STEPS and steps is not K.REVISION_6_STEPS and steps is not K.REVISION_7_STEPS]), 2)  # Revision 3, 4, 6 and 7 entries apart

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
        self.assertEqual(len(K.CAP_USD), 19)  # Revision 3 (plan 11-10) adds the twelve caps of the later waves, Revision 4 (plan 11-21) index-l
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
        prices = REC_PATH + '/prices.md'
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


# ---------------------------------------------------------------- the machine read of rule G3-5 (task 2 of plan 11-09)

KIND_FIELDS = {'fl': ('general', 'fact_lookup'), 'tv': ('table', 'table_value'), 'cv': ('multi_step_calc', 'computed_value')}


def draft_item(kind, serial):
    category, tag = KIND_FIELDS[kind]
    return {'question': f'Synthetic question {serial} of the invented set, kind {kind}?', 'category': category,
            'tags': [tag], 'language': 'en', 'evidence_language': 'en', 'provenance': 'claude_draft', 'review_status': 'approved'}


def qkey(item):
    return hashlib.sha256(item['question'].encode('utf-8')).hexdigest()[:16]


def read_line(item, verdict='ok', basis=None, kind=None):
    return {'question_key': qkey(item), 'type': kind or K.item_kind(item), 'verdict': verdict,
            'basis': basis or ('read' if verdict in ('ok', 'error') else 'cut')}


def jsonl(path, lines):
    write(path, ''.join(json.dumps(line) + '\n' for line in lines))
    return path


def file_sha(path):
    with open(path, 'rb') as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def rejection(lines):
    seen, wrong = {}, {}
    for line in lines:
        if line['verdict'] in ('ok', 'error'):
            seen[line['type']] = seen.get(line['type'], 0) + 1
            wrong[line['type']] = wrong.get(line['type'], 0) + (line['verdict'] == 'error')
    high = sorted(kind for kind in seen if seen[kind] >= 10 and wrong[kind] / seen[kind] > 0.10)
    return 'high (' + ', '.join(high) + ')' if high else 'none above 10%'


def review_record(read_path, lines, draft_path=None, note=FIXED_NOTE, **override):
    said = {'machine-read items': len(lines), 'machine-read ok': sum(l['verdict'] == 'ok' for l in lines),
            'machine-read error': sum(l['verdict'] == 'error' for l in lines), 'machine-read none': sum(l['verdict'] == 'none' for l in lines),
            'machine-read file sha256': file_sha(read_path), 'G3-5 rejection': rejection(lines)}
    if draft_path:
        said['draft file sha256'] = file_sha(draft_path)
    said.update(override)
    body = ''.join(f'- `{label}: {found}`\n' for label, found in said.items() if found is not None)
    return body + (f'- `{note}`\n' if note else '')


class ReviewCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    def files(self, items, lines, **override):
        draft = jsonl(os.path.join(self.dir, 'draft-checked.jsonl'), items)
        read = jsonl(os.path.join(self.dir, 'machine-read.jsonl'), lines)
        record = os.path.join(self.dir, 'golden.md')
        write(record, review_record(read, lines, draft, **override))
        return draft, read, record

    def review(self, items, lines, *extra, record=True, **override):
        draft, read, path = self.files(items, lines, **override)
        args = ['golden-review', '--machine-read', read, '--draft', draft, '--draft-sha-record', path]
        return run(*(args + (['--record', path] if record else []) + list(extra)))


def small_draft():
    items = [draft_item('fl', n) for n in range(3)] + [draft_item('tv', n) for n in range(3)] + [draft_item('cv', n) for n in range(2)]
    return items, [read_line(item) for item in items]


class MachineReadReview(ReviewCase):
    def test_complete_file_passes_and_prints_the_verdicts(self):
        items, lines = small_draft()
        lines[1] = read_line(items[1], 'error')
        lines[4] = read_line(items[4], 'none', 'expired')
        code, out = self.review(items, lines)
        self.assertEqual(code, 0, out)
        self.assertIn('machine read fl: ok 2, error 1, none 0', out)
        self.assertIn('machine read tv: ok 2, error 0, none 1', out)
        self.assertIn('machine read cv: ok 2, error 0, none 0', out)
        self.assertIn('G3-5 rejection: none above 10%', out)

    def test_missing_item_fails(self):
        items, lines = small_draft()
        code, out = self.review(items, lines[:-1])
        self.assertEqual(code, 1, out)

    def test_extra_key_fails(self):
        items, lines = small_draft()
        code, out = self.review(items, lines + [read_line(draft_item('fl', 99))])
        self.assertEqual(code, 1, out)

    def test_duplicate_key_fails(self):
        items, lines = small_draft()
        code, out = self.review(items, lines + [lines[0]])
        self.assertEqual(code, 1, out)

    def test_bad_verdict_or_basis_fails(self):
        items, lines = small_draft()
        for bad in ({'verdict': 'maybe', 'basis': 'read'}, {'verdict': 'ok', 'basis': 'cut'}, {'verdict': 'none', 'basis': 'read'},
                    {'verdict': 'none', 'basis': 'lost'}):
            with self.subTest(bad=bad):
                changed = [dict(lines[0], **bad)] + lines[1:]
                code, out = self.review(items, changed)
                self.assertEqual(code, 1, out)
        for basis in ('cut', 'refusal', 'format', 'errored', 'expired', 'canceled', 'not sent (cap)'):
            with self.subTest(basis=basis):
                changed = [dict(lines[0], verdict='none', basis=basis)] + lines[1:]
                code, out = self.review(items, changed)
                self.assertEqual(code, 0, out)

    def test_type_must_be_that_of_the_draft_item(self):
        items, lines = small_draft()
        code, out = self.review(items, [dict(lines[0], type='tv')] + lines[1:])
        self.assertEqual(code, 1, out)

    def test_record_lines_must_follow_the_file(self):
        items, lines = small_draft()
        for label in ('machine-read items', 'machine-read ok', 'machine-read error', 'machine-read none'):
            with self.subTest(label=label):
                wrong = {'machine-read items': 9, 'machine-read ok': 7, 'machine-read error': 1, 'machine-read none': 1}[label]
                code, out = self.review(items, lines, **{label: wrong})
                self.assertEqual(code, 1, out)
                self.assertIn(label, out)
        code, out = self.review(items, lines, **{'machine-read file sha256': '0' * 64})
        self.assertEqual(code, 1, out)
        self.assertIn('machine-read file sha256', out)

    def test_rejection_line_is_recomputed_from_the_verdicts(self):
        fl = [draft_item('fl', n) for n in range(10)]
        tv = [draft_item('tv', n) for n in range(9)]
        cv = [draft_item('cv', n) for n in range(10)]
        extra = [draft_item('cv', 50 + n) for n in range(4)]
        lines = ([read_line(item, 'error' if n < 2 else 'ok') for n, item in enumerate(fl)]
                 + [read_line(item, 'error' if n < 5 else 'ok') for n, item in enumerate(tv)]
                 + [read_line(item, 'error' if n < 1 else 'ok') for n, item in enumerate(cv)]
                 + [read_line(item, 'none', 'cut') for item in extra])
        code, out = self.review(fl + tv + cv + extra, lines)
        self.assertEqual(code, 0, out)
        self.assertIn('G3-5 rejection: high (fl)', out)
        code, out = self.review(fl + tv + cv + extra, lines, **{'G3-5 rejection': 'none above 10%'})
        self.assertEqual(code, 1, out)
        self.assertIn('G3-5 rejection', out)

    def test_draft_must_be_the_recorded_one(self):
        items, lines = small_draft()
        code, out = self.review(items, lines, **{'draft file sha256': '1' * 64})
        self.assertEqual(code, 1, out)
        self.assertIn('draft file sha256', out)

    def test_no_reviewer_line_and_no_decision_is_read(self):
        items, lines = small_draft()
        code, out = self.review(items, lines)
        self.assertEqual(code, 0, out)
        with open(os.path.join(self.dir, 'golden.md'), encoding='utf-8') as handle:
            self.assertNotIn('reviewer named', handle.read())

    def test_fixed_line_is_required(self):
        items, lines = small_draft()
        code, out = self.review(items, lines, note=None)
        self.assertEqual(code, 1, out)
        self.assertIn('golden v1 review', out)
        code, out = self.review(items, lines, note=FIXED_NOTE.replace('claude-fable-5-2', 'claude-opus-5-5'))
        self.assertEqual(code, 1, out)

    def test_returned_option_is_gone(self):
        for command in (['golden-review', '--draft', 'd.jsonl'],
                        ['golden-freeze', '--all', 'a', '--dev', 'b', '--test', 'c', '--draft', 'd', '--record', 'r']):
            with self.subTest(command=command[0]):
                code, out = run(*command, '--returned', 'marks.csv')
                self.assertEqual(code, 2, out)


def frozen_id(kind, serial, split):
    salt = 0
    while True:
        candidate = f'fn1-{kind}-enen-m-{serial:04d}-{salt:x}'
        if K.split_of(candidate) == split:
            return candidate
        salt += 1


class MachineReadFreeze(ReviewCase):
    def freeze_files(self, items, lines, frozen, **override):
        draft, read, record = self.files(items, lines)
        whole = jsonl(os.path.join(self.dir, 'golden-v1.jsonl'), frozen)
        dev = jsonl(os.path.join(self.dir, 'dev.jsonl'), [item for item in frozen if item.get('split') == 'dev'])
        test = jsonl(os.path.join(self.dir, 'test.jsonl'), [item for item in frozen if item.get('split') == 'test'])
        said = {'sha256': file_sha(whole), 'dev file sha256': file_sha(dev), 'test file sha256': file_sha(test),
                'dev items': sum(item.get('split') == 'dev' for item in frozen),
                'test items': sum(item.get('split') == 'test' for item in frozen), 'items approved by a reader': 0}
        said.update(override)
        with open(record, 'a', encoding='utf-8') as handle:
            handle.write(''.join(f'- `{label}: {found}`\n' for label, found in said.items() if found is not None))
        return ['golden-freeze', '--all', whole, '--dev', dev, '--test', test, '--machine-read', read, '--draft', draft,
                '--draft-sha-record', record, '--record', record]

    def setup_set(self):
        items = [draft_item('fl', n) for n in range(4)] + [draft_item('tv', n) for n in range(4)] + [draft_item('cv', n) for n in range(4)]
        lines = [read_line(item) for item in items]
        return items, lines

    def freeze_of(self, items, picks):
        frozen = []
        for serial, index in enumerate(picks, 1):
            item = dict(items[index])
            kind = K.item_kind(item)
            item['split'] = 'dev' if serial % 2 else 'test'
            item['id'] = frozen_id(kind, serial, item['split'])
            frozen.append(item)
        return frozen

    def freeze(self, items, lines, frozen, **override):
        return run(*self.freeze_files(items, lines, frozen, **override))

    def test_ok_items_with_marker_m_pass(self):
        items, lines = self.setup_set()
        code, out = self.freeze(items, lines, self.freeze_of(items, range(0, 12, 2)))
        self.assertEqual(code, 0, out)

    def test_item_judged_error_fails(self):
        items, lines = self.setup_set()
        lines[2] = read_line(items[2], 'error')
        code, out = self.freeze(items, lines, self.freeze_of(items, range(0, 12, 2)))
        self.assertEqual(code, 1, out)
        self.assertIn('G3-5', out)
        self.assertIn('error', out)

    def test_item_without_verdict_fails(self):
        items, lines = self.setup_set()
        lines[4] = read_line(items[4], 'none', 'refusal')
        code, out = self.freeze(items, lines, self.freeze_of(items, range(0, 12, 2)))
        self.assertEqual(code, 1, out)
        self.assertIn('G3-5', out)
        self.assertIn('without a verdict', out)

    def test_item_not_in_the_checked_draft_fails(self):
        items, lines = self.setup_set()
        frozen = self.freeze_of(items, range(0, 12, 2))
        frozen[0]['question'] = 'Synthetic question that the draft never held?'
        code, out = self.freeze(items, lines, frozen)
        self.assertEqual(code, 1, out)
        self.assertIn('G3-5', out)
        self.assertIn('no item of the checked draft', out)

    def test_marker_h_fails(self):
        items, lines = self.setup_set()
        frozen = self.freeze_of(items, range(0, 12, 2))
        salt = 0
        while K.split_of(f'fn1-fl-enen-h-0001-{salt:x}') != frozen[0]['split']:
            salt += 1
        frozen[0]['id'] = f'fn1-fl-enen-h-0001-{salt:x}'
        code, out = self.freeze(items, lines, frozen)
        self.assertEqual(code, 1, out)
        self.assertIn('G3-7', out)
        self.assertIn('amendment 2', out.lower())

    def test_approved_by_a_reader_must_read_zero(self):
        items, lines = self.setup_set()
        frozen = self.freeze_of(items, range(0, 12, 2))
        code, out = self.freeze(items, lines, frozen, **{'items approved by a reader': 3})
        self.assertEqual(code, 1, out)
        self.assertIn('items approved by a reader', out)
        code, out = self.freeze(items, lines, frozen, **{'items approved by a reader': None})
        self.assertEqual(code, 1, out)

    def test_machine_read_file_must_be_the_recorded_one(self):
        items, lines = self.setup_set()
        frozen = self.freeze_of(items, range(0, 12, 2))
        args = self.freeze_files(items, lines, frozen)
        jsonl(args[args.index('--machine-read') + 1], lines[:-1] + [read_line(items[-1], 'none', 'cut')])
        code, out = run(*args)
        self.assertEqual(code, 1, out)
        self.assertIn('machine-read file sha256', out)
        args = self.freeze_files(items, lines[:-1], frozen)
        code, out = run(*args)
        self.assertEqual(code, 1, out)

    def test_id_and_half_rules_still_hold(self):
        items, lines = self.setup_set()
        base = self.freeze_of(items, range(0, 12, 2))
        cases = {}
        wrong_split = [dict(item) for item in base]
        wrong_split[0]['split'] = 'test' if wrong_split[0]['split'] == 'dev' else 'dev'
        cases['hash split'] = wrong_split
        wrong_kind = [dict(item) for item in base]
        wrong_kind[0]['category'] = 'table'
        cases['category'] = wrong_kind
        twice = [dict(item) for item in base]
        twice[1]['id'] = twice[0]['id']
        twice[1]['split'] = twice[0]['split']
        cases['id twice'] = twice
        native = [dict(item) for item in base]
        native[0]['native_review'] = 'yes'
        cases['native_review'] = native
        status = [dict(item) for item in base]
        status[0]['review_status'] = 'pending'
        cases['review_status'] = status
        for name, frozen in cases.items():
            with self.subTest(case=name):
                code, out = self.freeze(items, lines, frozen)
                self.assertEqual(code, 1, out)
        args = self.freeze_files(items, lines, base)
        dev = args[args.index('--dev') + 1]
        jsonl(dev, [item for item in base if item['split'] == 'dev'][:-1])
        code, out = run(*args)
        self.assertEqual(code, 1, out)
        self.assertIn('half file', out)


TABLE = '| set | value |\n|-----|-------|\n| all | 0.5 |\n'


class ReviewNote(unittest.TestCase):
    def note(self, body, golden=f'- `{FIXED_NOTE}`\n'):
        with tempfile.TemporaryDirectory() as tmp:
            record, gold = os.path.join(tmp, 'baseline-eval.md'), os.path.join(tmp, 'golden.md')
            write(record, body)
            write(gold, golden)
            return run('review-note', '--record', record, '--golden-record', gold)

    def test_note_under_every_table_passes(self):
        body = f'# eval\n\n{TABLE}{FIXED_NOTE}\nG3-5 rejection: high (tv)\n\ntext\n\n{TABLE}\n- `{FIXED_NOTE}`\n'
        code, out = self.note(body)
        self.assertEqual(code, 0, out)
        self.assertIn('tables with the review note: 2 of 2', out)

    def test_table_without_the_note_fails(self):
        body = f'# eval\n\n{TABLE}{FIXED_NOTE}\n\n{TABLE}\nG3-5 rejection: high (tv)\n{FIXED_NOTE}\n'
        code, out = self.note(body)
        self.assertEqual(code, 1, out)
        self.assertIn('1 of 2', out)

    def test_record_without_a_table_fails(self):
        code, out = self.note(f'# eval\n\n{FIXED_NOTE}\n')
        self.assertEqual(code, 1, out)

    def test_note_text_must_be_the_registered_one(self):
        for said in (FIXED_NOTE.replace('claude-fable-5-2', 'claude-opus-5-5'), FIXED_NOTE.replace(', no human review', '')):
            with self.subTest(said=said):
                code, out = self.note(f'{TABLE}{said}\n')
                self.assertEqual(code, 1, out)

    def test_golden_record_must_carry_the_note(self):
        code, out = self.note(f'{TABLE}{FIXED_NOTE}\n', golden='# golden\n')
        self.assertEqual(code, 1, out)
        self.assertIn('golden v1 review', out)


OPERATORS = {'&&', '||', ';', '|', '>', '<', '>>', '(', ')', '}', '&', ';;', '|&', '2>', '>&'}


def automated_lines(*plans):
    found = []
    for plan in plans:
        with open(os.path.join(os.path.dirname(os.path.dirname(HELPER)), plan), encoding='utf-8') as handle:
            found += re.findall(r'<automated>(.*?)</automated>', handle.read(), re.S)
    return found


def helper_calls(line):
    lexer = shlex.shlex(line, posix=True, punctuation_chars=True)
    lexer.whitespace_split = True
    tokens = list(lexer)
    calls, index = [], 0
    while index < len(tokens):
        if tokens[index] == 'python3' and tokens[index + 1:index + 2] == ['-I'] and tokens[index + 2:index + 3] in (['$K'], ['${K}']):
            end = index + 3
            while end < len(tokens) and tokens[end] not in OPERATORS:
                end += 1
            call = tokens[index + 3:end]
            if call and call[-1] == '2' and end < len(tokens) and tokens[end].startswith('>'):
                call = call[:-1]
            calls.append(call)
            index = end
        else:
            index += 1
    return calls


# ---------------------------------------------------------------- Revision 3 of 11-GATES.md (Amendment 4, plan 11-10, task 1)

REVISION_3_FIRST = 'f0e18bdb924807f53eeb82988baaa20472373085'
LATER_STEPS = {
    'OS-11-1': 'automatic', 'OS-11-2': 'automatic', 'OS-11-3': 'owner', 'OS-11-4': 'automatic',
    'OS-12-1': 'automatic', 'OS-12-2': 'owner', 'OS-13-1': 'automatic', 'OS-13-2': 'automatic',
    'OS-14-1': 'automatic', 'OS-14-2': 'owner', 'OS-14-3': 'owner', 'OS-14-4': 'owner',
    'OS-15-1': 'owner', 'OS-16-1': 'automatic', 'OS-16-2': 'owner', 'OS-16-3': 'automatic',
    'OS-17-1': 'automatic', 'OS-18-1': 'owner', 'OS-18-2': 'automatic', 'OS-18-3': 'owner', 'OS-18-4': 'automatic',
}
NEW_CAPS = {'site-ladder': 1.00, 'site-rerank': 5.00, 'site-embed': 6.00, 'embed-arms': 3.00, 'site-settings': 3.00,
            'terminology-build': 20.00, 'terminology-build-fable': 35.00, 'terminology-arms': 7.00, 'xling-estimate': 3.00,
            'doc-translation': 15.00, 'doc-translation-zh': 15.00, 'doctr-arms': 5.00}
NEW_WORDS = {'OS-11-3': 'start finance rerank arms', 'OS-12-2': 'start finance re-embed', 'OS-14-2': 'redeploy finance',
             'OS-14-3': 'smoke done', 'OS-14-4': 'restore finance', 'OS-15-1': 'start terminology read',
             'OS-16-2': 'start terminology arms', 'OS-18-1': 'start finance translation', 'OS-18-3': 'start finance translation zh'}
HARNESS = 'the harness sends no include_answer in a --base-url run'
REAL_OWNER_STEPS = os.path.join(os.path.dirname(os.path.dirname(HELPER)), '11-OWNER-STEPS.md')
REAL_CONFIGS = os.path.join(os.path.dirname(os.path.dirname(HELPER)), 'configs')
ORG = '0b5c3a52-8d1e-4f6a-9b7c-2d4e6f8a0c1e'
TENANT = 'o:' + ORG
RUN_ID = '7f1e2d3c-4b5a-4968-8776-5a4b3c2d1e0f'
EARLIER_SQL = {
    'embed-bytes': 'f2c3ad2c0d00976d3b69a651e8bd0be246c4efe5e6f7df4a339fac01a5b1dbaa',
    'org-counts': '7129ff0208719e708fd140185dfb0d4fbfe00fc6a5c44878db3954c1d7bcd73c',
    'tenant-documents': 'ea870d348c46a7d63eeaa0dc39bc003f7ae4e8bf482d6d518e8d092c9d6b46ab',
    'migrations': '91ec386f5c092444c2a8983d7b71a44e30b79856ebdab9a54751c0f23f99bb13',
    'catalog': '2c1e3434fa7a0b3960f95c6d5ebe11cbcc8bf3c067cd45aa002e76ee4d92e33d',
    'client-executable': '383d1725b9d2a7f04950445906e846e2781c31dd6347996cd95cddb759440362',
    'operator-account': '0c85f6892d44c7a9a3368f5cf0603e70a29c5437776bb03f4bb924e8e28c5fc2',
    'site-tenants': 'f25a24db9ff2750b75558325e67e1b1b1969a86bfac675b5ac3bd842e9fbcb58',
}
NEW_SQL = {'index-state': ['--tenant', TENANT], 'newer-migrations': [], 'profile-registry': [],
           'profile-vectors': ['--tenant', TENANT, '--profile', 'voyage-4-large-1024'], 'reembed-run': ['--run', RUN_ID],
           'reembed-open': [], 'db-size': [], 'term-layers': [], 'language-shares': ['--tenant', TENANT],
           'translation-counts': ['--tenant', TENANT], 'translation-settings': ['--tenant', TENANT]}
LATER_EGRESS = '''# egress (fixture)
| E-01 | OpenRouter, question embeddings and generation | text of the run |
| E-02 | OpenAI embeddings upstream | text of the run |
| E-04 | Voyage rerank | text of the run |
| E-06 | Anthropic Messages API, direct | text of the run |
'''
LATER_PRICES = '''# prices (fixture)
- price E-02 OpenAI text-embedding-3-small tokens: 0.00000002
- price E-04 Voyage rerank-3 tokens: 0.00000005
- price E-06 Anthropic claude-haiku-5-5 input_tokens: 0.000001
- price E-06 Anthropic claude-sonnet-5-5 batch_input_tokens: 0.0000015
- price E-06 Anthropic claude-opus-5-5 batch_input_tokens: 0.0000025
- price E-06 Anthropic claude-fable-5-2 batch_input_tokens: 0.000002
- price E-01 OpenRouter openai/gpt-4.1-nano usd: 1
- estimate OS-11-1 OpenAI text-embedding-3-small tokens: 48000
- estimate total OS-11-1: $0.00
- estimate OS-17-1 Anthropic claude-haiku-5-5 input_tokens: 100000
- estimate total OS-17-1: $0.10
'''


class LaterFixture:
    """A temporary repository with a bare remote, a copy of the helper, the real owner steps, the phase's egress and price
    files. Commit A registers the gates, B is gate amendment 2, C a Revision 3 commit of the gates; D rewrites the one
    line `GATE_AMENDMENTS = {...}` of the copy to name B for OS-06-2 and OS-07-1 and C for the 21 later-wave steps."""

    def __init__(self, extra=None):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = os.path.join(self.tmp.name, 'repo')
        self.remote = os.path.join(self.tmp.name, 'remote.git')
        phase = os.path.join(self.root, PHASE_PATH)
        self.rec = os.path.join(self.root, REC_PATH)
        self.helper = os.path.join(phase, 'checks', 'phase11_checks.py')
        self.owner_steps = os.path.join(phase, '11-OWNER-STEPS.md')
        subprocess.run(['git', 'init', '-q', '--bare', self.remote], check=True, capture_output=True)
        os.makedirs(os.path.dirname(self.helper))
        self.git('init', '-q', '-b', 'main')
        shutil.copyfile(HELPER, self.helper)
        shutil.copyfile(REAL_OWNER_STEPS, self.owner_steps)
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n')
        write(os.path.join(phase, 'configs', 'arm.json'), '{}\n')
        write(os.path.join(self.rec, 'README.md'), '# decisions (fixture)\n')
        write(os.path.join(self.rec, 'egress.md'), LATER_EGRESS)
        write(os.path.join(self.rec, 'prices.md'), LATER_PRICES)
        for name, body in (extra or {}).items():
            write(os.path.join(self.root, name), body)
        self.a = self.commit('registered gates')
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n\nAmendment 2.\n')
        self.b = self.commit('gate amendment 2')
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n\nAmendment 2.\n\nRevision 3.\n')
        self.c = self.commit('gates revision 3')
        with open(self.helper, encoding='utf-8') as handle:
            lines = handle.read().split('\n')
        for number, line in enumerate(lines):
            if line.startswith('GATE_AMENDMENTS = {'):
                lines[number] = "GATE_AMENDMENTS = {'%s': frozenset({'OS-06-2', 'OS-07-1'}), '%s': LATER_WAVE_STEPS}" % (self.b, self.c)
        with open(self.helper, 'w', encoding='utf-8') as handle:
            handle.write('\n'.join(lines))
        self.d = self.commit('helper names the fixture amendments')
        self.git('remote', 'add', 'origin', self.remote)
        self.git('push', '-q', '-u', 'origin', 'main')

    def git(self, *args, cwd=None):
        done = subprocess.run(['git', *args], cwd=cwd or self.root, capture_output=True, text=True, env=clean_env(), check=True)
        return done.stdout.strip()

    def commit(self, message):
        self.git('add', '-A')
        self.git('commit', '-q', '-m', message)
        return self.git('rev-parse', 'HEAD')

    def push(self, message):
        head = self.commit(message)
        self.git('push', '-q', 'origin', 'main')
        return head

    def record(self, name, body):
        path = os.path.join(self.rec, name)
        write(path, body)
        return path

    def clear(self, *names):
        for name in names:
            path = os.path.join(self.rec, name)
            if os.path.isfile(path):
                os.remove(path)

    def preflight(self, step, head, at='2026-12-08T10:05'):
        folder = os.path.join(self.tmp.name, 'preflight-' + step + '-' + head[:7])
        write(os.path.join(folder, f'preflight-{step}.txt'), f'preflight {step} head={head} at={at}\nok preflight\n')
        return folder

    def run(self, *args, **extra):
        return run(*args, cwd=self.root, env=clean_env(**extra), helper=self.helper)

    def close(self):
        self.tmp.cleanup()


def gates_log(*hashes):
    saved = K.git
    K.git = lambda *args: (0, '\n'.join(hashes))
    return saved


class RevisionThreeEntry(unittest.TestCase):
    def test_every_revision_three_commit_is_named(self):
        root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], cwd=os.path.dirname(HELPER), capture_output=True, text=True, check=True).stdout.strip()
        # Amendment 7: the Revision 3 commits are those on the path from amendment 2 to the last of them (a2252a33); the
        # Revision 4 commits after it are named by RevisionFourEntry, and a side-branch commit of the gates that a merge
        # brought in (d00b0545, before a2252a33) is no commit of either revision.
        done = subprocess.run(['git', 'log', '--format=%H', '--ancestry-path', AMENDMENT_2 + '..' + REVISION_3_LAST, '--', PHASE_PATH + '/11-GATES.md'],
                              cwd=root, capture_output=True, text=True, check=True)
        found = done.stdout.split()
        self.assertTrue(found)
        for commit in found:
            with self.subTest(commit=commit):
                self.assertIs(K.GATE_AMENDMENTS.get(commit), K.LATER_WAVE_STEPS)
        named = sorted(commit for commit, steps in K.GATE_AMENDMENTS.items() if steps is K.LATER_WAVE_STEPS)
        self.assertEqual(named, sorted(found))
        self.assertEqual(found[-1], REVISION_3_FIRST)

    def test_first_revision_three_commit_is_named(self):
        self.assertIs(K.GATE_AMENDMENTS.get(REVISION_3_FIRST), K.LATER_WAVE_STEPS)
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_2), frozenset({'OS-06-2', 'OS-07-1'}))
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_1), frozenset({'OS-04-2'}))

    def test_later_wave_steps_are_the_21_ids(self):
        self.assertEqual(set(K.LATER_WAVE_STEPS), set(LATER_STEPS))
        automatic, owner = K.step_lists(REAL_OWNER_STEPS)
        for step, kind in LATER_STEPS.items():
            with self.subTest(step=step):
                self.assertIn(step, automatic if kind == 'automatic' else owner)

    def test_closed_steps_still_read_their_gates(self):
        one, two = 'a' * 40, 'b' * 40
        saved_table = dict(K.GATE_AMENDMENTS)
        K.GATE_AMENDMENTS.clear()
        K.GATE_AMENDMENTS.update({AMENDMENT_1: frozenset({'OS-04-2'}), AMENDMENT_2: frozenset({'OS-06-2', 'OS-07-1'}),
                                  one: K.LATER_WAVE_STEPS, two: K.LATER_WAVE_STEPS})
        saved = gates_log(one, two, AMENDMENT_2, AMENDMENT_1, REGISTERED_GATES)
        try:
            self.assertEqual(K.gates_commit('OS-06-1'), REGISTERED_GATES)
            self.assertEqual(K.gates_commit(), REGISTERED_GATES)
            self.assertEqual(K.gates_commit('OS-06-2'), AMENDMENT_2)
            self.assertEqual(K.gates_commit('OS-07-1'), AMENDMENT_2)
            self.assertEqual(K.gates_commit('OS-04-2'), AMENDMENT_1)
            self.assertEqual(K.gates_commit('OS-11-1'), one)
            self.assertEqual(K.gates_commit('OS-18-4'), one)
        finally:
            K.git = saved
            K.GATE_AMENDMENTS.clear()
            K.GATE_AMENDMENTS.update(saved_table)

    def test_saved_preflight_in_a_fixture_repository(self):
        fx = LaterFixture()
        try:
            record = fx.record('site-ladder.md', started('OS-07-1', 'start exp2 exp3') + started('OS-11-3', 'start finance rerank arms'))
            code, out = fx.run('owner-started', '--record', record, '--preflight-dir', fx.preflight('OS-07-1', fx.b), 'OS-07-1')
            self.assertEqual(code, 0, out)
            code, out = fx.run('owner-started', '--record', record, '--preflight-dir', fx.preflight('OS-11-3', fx.b), 'OS-11-3')
            self.assertEqual(code, 1, out)
            self.assertIn('started from a checkout without the registered gates', out)
            code, out = fx.run('owner-started', '--record', record, '--preflight-dir', fx.preflight('OS-11-3', fx.c), 'OS-11-3')
            self.assertEqual(code, 0, out)
        finally:
            fx.close()


NOT_RUN_ROWS = [
    # (step, record, reading, files with the cause, files without it)
    ('OS-11-1', 'site-ladder.md', 'site ladder: not run (owner decision 17)', {'site-ladder.md': 'decision 17: reject [owner]\n'}, {}),
    ('OS-11-2', 'site-ladder.md', 'site ladder: not run (cap not approved)', {'site-ladder.md': 'decision 4 (site-ladder): not approved [owner]\n'},
     {'site-ladder.md': 'decision 4 (site-ladder): approved [owner]\n'}),
    ('OS-11-3', 'site-ladder.md', 'hosted rerank arms: not run (no price line)', {'prices-11-11.md': '- price E-02 OpenAI text-embedding-3-small tokens: 0.00000002\n'},
     {'prices-11-11.md': '- price E-04 Voyage rerank-3 tokens: 0.00000005\n'}),
    ('OS-11-4', 'site-ladder.md', 'f4-bm25: not run (owner decision 18 (b))', {'site-ladder.md': 'decision 18: (b)\n'}, {'site-ladder.md': 'decision 18: (a)\n'}),
    ('OS-12-1', 'site-embedding.md', 'candidate vectors: not written (no site ladder)', {'site-ladder.md': 'site ladder: not run (owner decision 17)\n'}, {}),
    ('OS-12-2', 'site-embedding.md', 'candidate vectors: not written (no organisation L)',
     {'site-embedding.md': 'decision 19: (b)\n', 'site-l-index.md': 'finance scorecard: not built (plan 11-21 stopped: x; owner decision 16)\n'},
     {'site-embedding.md': 'decision 19: (b)\n'}),
    ('OS-12-1', 'site-embedding.md', 'candidate vectors: not written (no organisation L)', None,
     {'site-embedding.md': 'decision 19: (b)\n', 'site-l-index.md': 'finance scorecard: not built (plan 11-21 stopped: x; owner decision 16)\n'}),
    ('OS-13-1', 'site-embedding-arms.md', 'embedding arms: not run (no candidate vectors)', {'site-embedding.md': 'candidate vectors: not written (owner decision 19 (c))\n'}, {}),
    ('OS-13-2', 'site-embedding-arms.md', 'binding arm: not run (language scope not expressible)', {'site-embedding.md': 'decision 20: (b)\n'}, {'site-embedding.md': 'decision 20: (a)\n'}),
    ('OS-14-1', 'site-settings.md', 'site settings candidate: not measured (cap not approved)', {'site-settings.md': 'decision 4 (site-settings): not approved\n'}, {}),
    ('OS-14-1', 'site-settings.md', 'site settings candidate: not built (no site ladder)', {'site-ladder.md': 'site ladder: not run (cap not approved)\n'}, {}),
    ('OS-14-2', 'site-settings.md', 'site settings: not changed (owner decision 21 (a))', {'site-settings.md': 'decision 21: (a)\n'}, {'site-settings.md': 'decision 21: (b)\n'}),
    ('OS-14-4', 'site-settings.md', 'site settings: not changed (no candidate)', {'site-settings.md': 'site settings candidate: none\n'}, {}),
    ('OS-15-1', 'terminology.md', 'terminology build: not built (owner decision 23 (c))', {'terminology.md': 'decision 23: (c)\n'}, {'terminology.md': 'decision 23: (a)\n'}),
    ('OS-15-1', 'terminology.md', 'source 2: not built (no anchor kept)', {'terminology.md': 'anchors kept: 0\n'}, {'terminology.md': 'anchors kept: 12\n'}),
    ('OS-16-1', 'terminology-arms.md', 'terminology arms: not run (no organisation L)',
     {'site-l-index.md': 'finance scorecard: not built (plan 11-21 stopped: x; owner decision 16)\n'}, {'site-l-index.md': 'site L index recorded\n'}),
    ('OS-16-2', 'terminology-arms.md', 'terminology arms: not run (cap not approved)', {'terminology-arms.md': 'decision 4 (terminology-arms): not approved\n'}, {}),
    ('OS-16-3', 'terminology-arms.md', 'terminology dense: not run (no kept build)\nlexical dictionary: not run (no kept build)',
     {'terminology-arms.md': 'terminology expansion: not kept\n'}, {'terminology-arms.md': 'terminology expansion: kept\n'}),
    ('OS-17-1', 'xling.md', 'cross-lingual estimate: not run (cap not approved)', {'xling.md': 'decision 4 (xling-estimate): not approved\n'}, {}),
    ('OS-18-1', 'doc-translation.md', 'document translation: not run (owner decision 28)', {'doc-translation.md': 'decision 28: no\n'}, {'doc-translation.md': 'decision 28: yes\n'}),
    ('OS-18-1', 'doc-translation.md', 'document translation: not run (cap not approved)', {'doc-translation.md': 'decision 4 (doc-translation): not approved\n'},
     {'doc-translation.md': 'decision 4 (doc-translation-zh): not approved\ndecision 4 (doc-translation): approved\n'}),
    ('OS-18-2', 'doc-translation.md', 'translation arms: not run (no complete target)', {}, {'doc-translation.md': 'target en: complete\n'}),
    ('OS-18-3', 'doc-translation.md', 'target zh: not run (zh condition not met)', {'doc-translation.md': 'G9-10 zh condition: not met\n'}, {}),
    ('OS-18-4', 'doc-translation.md', 'target zh: not run (owner decision 27 (b))', {'doc-translation.md': 'decision 27: (b)\n'}, {'doc-translation.md': 'decision 27: (a)\n'}),
]
LATER_RECORDS = ('site-ladder.md', 'site-embedding.md', 'site-embedding-arms.md', 'site-settings.md', 'terminology.md',
                 'terminology-arms.md', 'xling.md', 'doc-translation.md', 'site-l-index.md', 'prices-11-11.md')


class LaterWaveTables(unittest.TestCase):
    def test_caps_words_models_exceptions(self):
        for cap, usd in NEW_CAPS.items():
            self.assertEqual(K.CAP_USD[cap], usd)
        self.assertEqual(len(K.CAP_USD), 19)  # Revision 4: index-l
        for step, word in NEW_WORDS.items():
            self.assertEqual(K.STEP_WORDS[step], word)
        self.assertEqual(len(K.STEP_WORDS), 15)  # Revision 4: OS-21-1
        self.assertEqual(K.ANTHROPIC_MODELS['OS-17-1'], ('claude-haiku-5-5',))
        self.assertEqual(K.ANTHROPIC_MODELS['OS-15-1'], ('claude-sonnet-5-5',))
        self.assertEqual(len(K.ANTHROPIC_MODELS), 5)
        self.assertEqual(set(K.NOT_ON_ANTHROPIC), {'OS-04-2', 'OS-05-2', 'OS-14-3', 'OS-18-1', 'OS-18-3'})
        self.assertEqual(K.NOT_ON_ANTHROPIC['OS-14-3'], 'the deployed site runs the product\'s own model path')
        self.assertEqual(K.NOT_ON_ANTHROPIC['OS-18-1'], 'the product\'s document translator builds its model with the OpenRouter provider (src/lib/rag/ingest/translate/translator.ts)')
        self.assertEqual(K.NOT_ON_ANTHROPIC['OS-18-3'], K.NOT_ON_ANTHROPIC['OS-18-1'])
        harness = ('OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4', 'OS-12-1', 'OS-13-1', 'OS-13-2', 'OS-14-1', 'OS-16-1', 'OS-16-2', 'OS-16-3', 'OS-18-2', 'OS-18-4')
        self.assertEqual(len(K.NO_GENERATION), 18)  # Revision 4: OS-21-1, OS-21-2
        for step in harness:
            self.assertEqual(K.NO_GENERATION[step], HARNESS)
        self.assertEqual(K.NO_GENERATION['OS-12-2'], 'a re-embed calls embedding models only')
        self.assertEqual(K.NO_GENERATION['OS-14-2'], 'a deployment calls no model')
        self.assertEqual(K.NO_GENERATION['OS-14-4'], 'a deployment calls no model')
        self.assertEqual(set(K.OWNER_ACTS), {'OS-04-2', 'OS-14-3'})
        self.assertEqual(set(K.CLEANUP_STEPS), {'OS-14-4'})
        self.assertEqual(K.SESSION_VARIABLES, ('SEC_EDGAR_USER_AGENT', 'MYRAG_EVAL_ANTHROPIC_KEY', 'MYRAG_FIN_TRANSLATION_KEY'))
        self.assertEqual(K.STEP_CAPS['OS-11-3'], ['4/site-rerank'])
        self.assertEqual(K.STEP_CAPS['OS-12-2'], ['4/site-embed'])
        self.assertEqual(K.STEP_CAPS['OS-18-3'], ['4/doc-translation-zh'])
        self.assertNotIn('OS-15-1', K.STEP_CAPS)
        self.assertEqual(K.STEP_CAP_BY_DECISION['OS-15-1'], ('25', {'a': '4/terminology-build', 'b': '4/terminology-build-fable'}))

    def test_earlier_registrations_and_thresholds_unchanged(self):
        for cap, usd in {'exp1': 3.00, 'baseline-ingest': 3.00, 'golden-draft': 30.00, 'exp2': 5.00, 'exp3': 5.00, 'golden-machine-review': 35.00}.items():
            self.assertEqual(K.CAP_USD[cap], usd)
        for step, word in {'OS-04-1': 'release finance', 'OS-04-2': 'smoke done', 'OS-06-1': 'start golden draft',
                           'OS-06-2': 'start golden machine review', 'OS-07-1': 'start exp2 exp3'}.items():
            self.assertEqual(K.STEP_WORDS[step], word)
        self.assertEqual(K.ANTHROPIC_MODELS['OS-03-1'], ('claude-haiku-5-5',))
        self.assertEqual(K.ANTHROPIC_MODELS['OS-06-1'], ('claude-sonnet-5-5', 'claude-opus-5-5'))
        self.assertEqual(K.ANTHROPIC_MODELS['OS-06-2'], ('claude-fable-5-2',))
        self.assertEqual(K.STEP_CAPS['OS-07-1'], ['4/exp2', '4/exp3'])
        self.assertEqual(K.CAP_PART, {('OS-07-1', '4/exp3'): r'exp3: not run \(cap not approved\)'})
        for step in ('OS-03-1', 'OS-03-3', 'OS-05-1', 'OS-06-2', 'OS-07-1'):
            self.assertIn(step, K.NOT_RUN)
        self.assertEqual((K.REJECT_MIN, K.REJECT_SHARE), (10, 0.10))
        self.assertEqual((K.SPOT_MIN, K.SPOT_PER_TYPE, K.SPOT_ERROR), (95, 10, 0.10))
        self.assertEqual((K.MIN_CELL, K.MIN_REFUSAL), (30, 15))
        self.assertEqual(K.TOTAL_RANGE, (900, 1000))
        self.assertEqual(K.NO_ANSWER_SHARE, (0.15, 0.22))
        self.assertEqual(K.AUTO_LIMIT, 3.00)
        self.assertEqual(K.RETRY_FACTOR, 4)
        self.assertEqual((K.SIZE_STOP, K.GROUP_FLOOR, K.MIN_TYPE_MISSES), (20_000_000, 8, 10))
        for group, floors in K.HALF_FLOORS.items():
            for name, floor in floors.items():
                self.assertEqual(floor, 15 if name.startswith('refusal_kind_') else 30)

    def route(self, fx, body, *steps):
        record = fx.record('route.md', body)
        return fx.run('anthropic-route', '--record', record, *steps)

    def test_os_15_1_cap_and_reader_follow_decision_25(self):
        fx = LaterFixture()
        try:
            record = os.path.join(fx.tmp.name, 'terminology.md')
            for letter, cap in (('a', 'terminology-build'), ('b', 'terminology-build-fable')):
                write(record, f'decision 25: ({letter})\negress E-06: allowed\n' + started('OS-15-1', 'start terminology read'))
                code, out = fx.run('preflight', '--step', 'OS-15-1', '--record', record, MYRAG_EVAL_ANTHROPIC_KEY='fixture-key-not-real')
                self.assertEqual(code, 1, out)
                self.assertIn(f'decision 4 ({cap})', out)
                other = 'terminology-build-fable' if letter == 'a' else 'terminology-build'
                self.assertNotIn(f'decision 4 ({other})', out)
            line = 'anthropic route (OS-15-1): direct API, claude-sonnet-5-5, claude-opus-5-5\n'
            self.assertEqual(self.route(fx, 'decision 25: (a)\n' + line, 'OS-15-1')[0], 0)
            self.assertEqual(self.route(fx, 'decision 25: (b)\n' + line, 'OS-15-1')[0], 1)
            self.assertEqual(self.route(fx, 'decision 25: (b)\nanthropic route (OS-15-1): direct API, claude-sonnet-5-5, claude-fable-5-2\n', 'OS-15-1')[0], 0)
            head = os.path.join(fx.tmp.name, 'head.txt')
            write(head, fx.d + '\n')

            def spend(cap, lines, letter='b'):
                usage = usage_file(fx.tmp.name, lines)
                table = K.price_table(LATER_PRICES)
                total = sum(l['quantity'] * table[(l['provider'], l['model'], l['unit'])][1] for l in lines)
                rec = fx.record('terminology.md', f'decision 25: ({letter})\negress E-06: allowed\nbuild spend: ${total:.2f}\n')
                return fx.run('spend', '--cap-id', cap, '--usage', usage, '--prices', REC_PATH + '/prices.md', '--record', rec,
                              '--label', 'build spend', '--steps', 'OS-15-1', '--head', head)
            fable = [usage_line('OS-15-1', 'claude-fable-5-2', 'batch_input_tokens', 100000),
                     usage_line('OS-15-1', 'claude-sonnet-5-5', 'batch_input_tokens', 100000)]
            code, out = spend('terminology-build-fable', fable)
            self.assertEqual(code, 0, out)
            code, out = spend('terminology-build-fable', fable + [usage_line('OS-15-1', 'claude-opus-5-5', 'batch_input_tokens', 1000)])
            self.assertEqual(code, 1, out)
            self.assertIn('rule V-16', out)
            code, out = spend('terminology-build', fable)
            self.assertEqual(code, 1, out)
            self.assertIn('decision 25', out)
        finally:
            fx.close()

    def test_no_generation_lines(self):
        fx = LaterFixture()
        try:
            good = (f'no generation call (OS-11-1): {HARNESS}\n'
                    'no generation call (OS-12-2): a re-embed calls embedding models only\n'
                    '- `no generation call (OS-14-2): a deployment calls no model`\n')
            self.assertEqual(self.route(fx, good, 'OS-11-1', 'OS-12-2', 'OS-14-2')[0], 0)
            self.assertEqual(self.route(fx, good.replace('embedding models only', 'models'), 'OS-11-1', 'OS-12-2', 'OS-14-2')[0], 1)
            self.assertEqual(self.route(fx, good.split('\n', 1)[1], 'OS-11-1', 'OS-12-2', 'OS-14-2')[0], 1)
            self.assertEqual(self.route(fx, 'not on Anthropic (OS-14-3): the deployed site runs the product\'s own model path\n', 'OS-14-3')[0], 0)
        finally:
            fx.close()

    def not_run_check(self, fx, step, record_name, body):
        record = fx.record(record_name, body)
        kind = LATER_STEPS[step]
        if kind == 'owner':
            return fx.run('owner-started', '--record', record, step)
        return fx.run('auto-step', '--record', record, step)

    def test_not_run_reading_needs_its_cause(self):
        fx = LaterFixture()
        try:
            for step, record_name, reading, cause, without in NOT_RUN_ROWS:
                with self.subTest(step=step, reading=reading):
                    for files, wanted in ((cause, 0), (without, 1)):
                        if files is None:
                            continue
                        fx.clear(*LATER_RECORDS)
                        for name, body in files.items():
                            if name != record_name:
                                fx.record(name, body)
                        own = files.get(record_name, '')
                        code, out = self.not_run_check(fx, step, record_name, reading + '\n' + own)
                        self.assertEqual(code, wanted, out)
                    if cause is not None:
                        fx.clear(*LATER_RECORDS)
                        for name, body in cause.items():
                            if name != record_name:
                                fx.record(name, body)
                        code, out = self.not_run_check(fx, step, record_name, reading + '\n' + cause.get(record_name, '')
                                                       + f'step {step} started by the session: 2026-12-08T10:00\n' + started(step, NEW_WORDS.get(step, 'x')))
                        self.assertEqual(code, 1, out)
        finally:
            fx.close()

    def test_auto_step_without_preflight_dir(self):
        fx = LaterFixture()
        try:
            record = fx.record('terminology-arms.md', 'terminology arms: not run (cap not approved)\ndecision 4 (terminology-arms): not approved [owner]\n')
            code, out = fx.run('auto-step', '--record', record, 'OS-16-1')
            self.assertEqual(code, 0, out)
            record = fx.record('terminology-arms.md', 'step OS-16-1 started by the session: 2026-12-08T10:00\n')
            code, out = fx.run('auto-step', '--record', record, 'OS-16-1')
            self.assertEqual(code, 1, out)
            self.assertIn('--preflight-dir', out)
        finally:
            fx.close()

    def test_preflight_of_later_steps(self):
        fx = LaterFixture()
        try:
            prices = REC_PATH + '/prices.md'
            record = os.path.join(fx.tmp.name, 'xling.md')
            write(record, 'egress E-06: allowed\ndecision 4 (xling-estimate): approved [owner]\n')
            code, out = fx.run('preflight', '--step', 'OS-17-1', '--record', record, '--prices', prices)
            self.assertEqual(code, 1, out)
            self.assertIn('MYRAG_EVAL_ANTHROPIC_KEY', out)
            code, out = fx.run('preflight', '--step', 'OS-17-1', '--record', record, '--prices', prices,
                               MYRAG_EVAL_ANTHROPIC_KEY='fixture-key-not-real', ANTHROPIC_API_KEY='x')
            self.assertEqual(code, 1, out)
            self.assertIn('ANTHROPIC_API_KEY is set', out)
            code, out = fx.run('preflight', '--step', 'OS-17-1', '--record', record, '--prices', prices, MYRAG_EVAL_ANTHROPIC_KEY='fixture-key-not-real')
            self.assertEqual(code, 0, out)
            ladder = os.path.join(fx.tmp.name, 'site-ladder.md')
            write(ladder, 'decision 17: approve [owner]\ndecision 4 (site-ladder): approved [orchestrator rule of 2026-12-06]\n')
            code, out = fx.run('preflight', '--step', 'OS-11-1', '--record', ladder, '--prices', prices, '--decisions', f'17=approve@{ladder}')
            self.assertEqual(code, 0, out)
            write(ladder, 'decision 17: approve [owner]\n')
            code, out = fx.run('preflight', '--step', 'OS-11-1', '--record', ladder, '--prices', prices, '--decisions', f'17=approve@{ladder}')
            self.assertEqual(code, 1, out)
            self.assertIn('decision 4 (site-ladder)', out)
        finally:
            fx.close()

    def test_env_present_translation_key(self):
        code, out = run('env-present', 'MYRAG_FIN_TRANSLATION_KEY', env=clean_env(MYRAG_FIN_TRANSLATION_KEY='sk-fixture-value-not-real'))
        self.assertEqual(code, 0, out)
        self.assertNotIn('sk-fixture-value-not-real', out)
        self.assertIn('MYRAG_FIN_TRANSLATION_KEY: set', out)
        code, out = run('env-present', 'MYRAG_FIN_TRANSLATION_KEY', env=clean_env())
        self.assertEqual(code, 1, out)

    def test_decision_values_of_section_lw(self):
        with tempfile.TemporaryDirectory() as tmp:
            record = os.path.join(tmp, 'r.md')

            def decide(body, *tokens):
                write(record, body)
                return run('decisions', '--record', record, *tokens)[0]
            self.assertEqual(decide('decision 19: (d)\n', f'19=a|b@{record}'), 1)
            self.assertEqual(decide('decision 19: (d)\n', f'19@{record}'), 1)
            for number in ('19', '21', '23', '27', '29'):
                with self.subTest(number=number):
                    self.assertEqual(decide(f'decision {number}: (c) [owner]\n', f'{number}@{record}'), 0)
            self.assertEqual(decide('decision 17: approved\n', f'17@{record}'), 1)
            self.assertEqual(decide('decision 17: approve [owner]\n', f'17@{record}'), 0)
            self.assertEqual(decide('decision 22: yes\n', f'22@{record}'), 0)
            self.assertEqual(decide('decision 28: maybe\n', f'28@{record}'), 1)
            self.assertEqual(decide('decision 16 (11-07): (a) 2026-12-06T10:00\n', f'16/11-07@{record}'), 0)
            self.assertEqual(decide('decision 4 (site-ladder): approved\n', f'4/site-ladder=approved@{record}'), 0)
            self.assertEqual(decide('decision 4 (site-ladder): not approved\n', f'4/site-ladder@{record}'), 0)

    def test_env_sh_plus(self):
        with tempfile.TemporaryDirectory() as tmp:
            with open(os.path.join(REAL_CONFIGS, 'f2-v2-dense-twin.json'), encoding='utf-8') as handle:
                twin = json.load(handle)['env']
            fixed = {one['name']: one['value'] for one in K.site_variables().get('variables', [])
                     if one.get('kind') == 'fixed' and one['name'].startswith(('RAG_', 'NEXT_PUBLIC_MYRAG_'))}
            decision = os.path.join(tmp, 'README.md')
            write(decision, 'decision 3: en\n')
            pairs = dict(twin, **fixed)
            pairs.update({'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE': 'multi-tenant', 'RAG_PRIMARY_LANGUAGE': 'en',
                          'RAG_EVAL_ENDPOINT_ENABLED': 'true', 'RAG_EVAL_SECRET': '$(cat /dev/null)', 'RAG_EVAL_ALLOWED_SCOPES': 'org:' + ORG})
            env_file = os.path.join(tmp, 'env.sh')

            def env_sh(extra, *flags):
                write(env_file, ''.join(f'export {name}="{said}"\n' for name, said in dict(pairs, **extra).items()))
                return run('env-sh', '--file', env_file, '--arm', os.path.join(REAL_CONFIGS, 'f2-v2-dense-twin.json'), '--decision-file', decision,
                           *flags, '--allow', 'RAG_EVAL_ENDPOINT_ENABLED', 'RAG_EVAL_SECRET', 'RAG_EVAL_ALLOWED_SCOPES')
            plus = ('--plus', os.path.join(REAL_CONFIGS, 'f9t-doctr.delta.json'))
            code, out = env_sh({'RAG_DOC_TRANSLATION': 'on'}, *plus)
            self.assertEqual(code, 0, out)
            code, out = env_sh({'RAG_DOC_TRANSLATION': 'on'})
            self.assertEqual(code, 1, out)
            code, out = env_sh({'RAG_DOC_TRANSLATION': 'on', 'RAG_TERMINOLOGY': 'true'}, *plus)
            self.assertEqual(code, 1, out)
            code, out = env_sh({'RAG_DOC_TRANSLATION': 'on', 'RAG_REFUSAL_FLOOR_TRANSLATED': 'true'}, *plus)
            self.assertEqual(code, 1, out)
            code, out = env_sh({}, *plus)
            self.assertEqual(code, 1, out)


def trace_row(item, query='short?', candidates=None, rerank_tokens=None):
    one = {'item_id': item, 'query': query, 'candidates': candidates or [], 'stage_counts': {}}
    if rerank_tokens is not None:
        one['stage_counts']['rerank'] = {'usage_total_tokens': rerank_tokens}
    return one


def run_dir(root, name, traces):
    folder = os.path.join(root, name)
    write(os.path.join(folder, 'run.json'), json.dumps({'item_count': len(traces)}) + '\n')
    jsonl(os.path.join(folder, 'traces.jsonl'), traces)
    return folder


class SpendLaterBases(unittest.TestCase):
    def setUp(self):
        self.fx = LaterFixture()
        self.head = os.path.join(self.fx.tmp.name, 'head.txt')
        write(self.head, self.fx.d + '\n')

    def tearDown(self):
        self.fx.close()

    def spend(self, cap, steps, lines, record_extra='', more=(), prices=(REC_PATH + '/prices.md',)):
        usage = usage_file(self.fx.tmp.name, lines)
        table = {}
        for path in prices:
            with open(os.path.join(self.fx.root, path), encoding='utf-8') as handle:
                table.update(K.price_table(handle.read()))
        total = sum(l['quantity'] * table.get((l['provider'], l['model'], l['unit']), (None, 0))[1] for l in lines)
        record = self.fx.record('spend.md', 'egress E-01: allowed\negress E-02: allowed\negress E-04: allowed\negress E-06: allowed\n'
                                + record_extra + f'the spend: ${total:.2f}\n')
        flags = []
        for path in prices:
            flags += ['--prices', path]
        return self.fx.run('spend', '--cap-id', cap, '--usage', usage, *flags, '--record', record, '--label', 'the spend',
                           '--steps', *steps, '--head', self.head, *more)

    def computed(self, step, folder, quantity):
        return {'step': step, 'provider': 'OpenAI', 'model': 'text-embedding-3-small', 'unit': 'tokens', 'quantity': quantity,
                'reported_by': 'computed', 'basis': 'query_bytes', 'run': folder}

    def test_query_bytes_recomputed_from_traces(self):
        folder = run_dir(self.fx.tmp.name, 'runs/f2-v2-dense', [trace_row('fn1-fl-enen-m-0001-a1')])
        code, out = self.spend('site-ladder', ['OS-11-1'], [self.computed('OS-11-1', folder, 256)])
        self.assertEqual(code, 0, out)
        code, out = self.spend('site-ladder', ['OS-11-1'], [self.computed('OS-11-1', folder, 300)])
        self.assertEqual(code, 1, out)
        long = 'x' * 400
        folder = run_dir(self.fx.tmp.name, 'runs/f3-lexical', [trace_row('fn1-fl-enen-m-0001-a1', long), trace_row('fn1-fl-enen-m-0002-a2')])
        code, out = self.spend('site-ladder', ['OS-11-1'], [self.computed('OS-11-1', folder, 656)])
        self.assertEqual(code, 0, out)

    def test_runs_under_needs_every_run_line(self):
        root = os.path.join(self.fx.tmp.name, 'runs')
        good = run_dir(root, 'tracer/f2-v2-dense', [trace_row('fn1-fl-enen-m-0001-a1')])
        attempt = run_dir(root, 'tracer/f3-lexical.attempt-1', [trace_row('fn1-fl-enen-m-0001-a1')])
        code, out = self.spend('site-ladder', ['OS-11-1'], [self.computed('OS-11-1', good, 256)], more=('--runs-under', root))
        self.assertEqual(code, 1, out)
        self.assertIn('f3-lexical.attempt-1', out)
        code, out = self.spend('site-ladder', ['OS-11-1'], [self.computed('OS-11-1', good, 256), self.computed('OS-11-1', attempt, 256)],
                               more=('--runs-under', root))
        self.assertEqual(code, 0, out)
        hosted = os.path.join(self.fx.tmp.name, 'hosted')
        folder = run_dir(hosted, 'f5v-voyage-rerank', [trace_row('fn1-fl-enen-m-0001-a1', rerank_tokens=4000)])
        code, out = self.spend('site-rerank', ['OS-11-3'], [self.computed('OS-11-3', folder, 256)], more=('--runs-under', hosted),
                               record_extra=started('OS-11-3', 'start finance rerank arms'))
        self.assertEqual(code, 1, out)
        self.assertIn('response', out)
        rerank = {'step': 'OS-11-3', 'provider': 'Voyage', 'model': 'rerank-3', 'unit': 'tokens', 'quantity': 4000, 'reported_by': 'response', 'run': folder}
        code, out = self.spend('site-rerank', ['OS-11-3'], [self.computed('OS-11-3', folder, 256), rerank], more=('--runs-under', hosted))
        self.assertEqual(code, 0, out)
        code, out = self.spend('site-rerank', ['OS-11-3'], [self.computed('OS-11-3', folder, 256), dict(rerank, quantity=3000)], more=('--runs-under', hosted))
        self.assertEqual(code, 1, out)

    def reembed(self, status='completed', tokens=1000, query=None):
        folder = os.path.join(self.fx.tmp.name, 'reembed')
        request, response = os.path.join(folder, 'request.json'), os.path.join(folder, 'response.json')
        write(request, json.dumps({'query': query or K.SQL['reembed-run'].replace('{run}', RUN_ID)}))
        write(response, json.dumps([{'run_id': RUN_ID, 'profile_id': 'voyage-4-large-1024', 'tenant_key': TENANT, 'status': status,
                                     'chunks_total': 10, 'chunks_done': 10, 'tokens': tokens}]))
        return {'step': 'OS-12-2', 'provider': 'OpenAI', 'model': 'text-embedding-3-small', 'unit': 'tokens', 'quantity': 1000,
                'reported_by': 'computed', 'basis': 'reembed_tokens', 'request': request, 'response': response, 'run': RUN_ID}

    def test_reembed_tokens_from_saved_answer(self):
        extra = started('OS-12-2', 'start finance re-embed')
        code, out = self.spend('site-embed', ['OS-12-2'], [self.reembed()], record_extra=extra)
        self.assertEqual(code, 0, out)
        code, out = self.spend('site-embed', ['OS-12-2'], [self.reembed(status='running')], record_extra=extra)
        self.assertEqual(code, 1, out)
        code, out = self.spend('site-embed', ['OS-12-2'], [self.reembed(tokens=999)], record_extra=extra)
        self.assertEqual(code, 1, out)
        code, out = self.spend('site-embed', ['OS-12-2'], [self.reembed(query='select 1')], record_extra=extra)
        self.assertEqual(code, 1, out)

    def report(self, step='OS-18-1', before=1.5, after=2.0, label='rag-fin-translation', start='2026-12-08T09:59', end='2026-12-08T11:00', tamper=False):
        folder = os.path.join(self.fx.tmp.name, 'report-' + step)
        first, last = os.path.join(folder, 'before.json'), os.path.join(folder, 'after.json')
        write(first, json.dumps({'data': {'label': 'rag-fin-translation', 'usage': before}}))
        write(last, json.dumps({'data': {'label': 'rag-fin-translation', 'usage': after}}))
        line = {'step': step, 'provider': 'OpenRouter', 'model': 'openai/gpt-4.1-nano', 'unit': 'usd', 'quantity': round(after - before, 6),
                'reported_by': 'provider_report', 'source_before': first, 'source_before_sha256': file_sha(first),
                'source_after': last, 'source_after_sha256': file_sha(last), 'key_label': label, 'window_start': start + ':00Z', 'window_end': end + ':00Z'}
        if tamper:
            write(last, json.dumps({'data': {'label': 'rag-fin-translation', 'usage': after + 1}}))
        return line

    def test_provider_report_before_after(self):
        extra = started('OS-18-1', 'start finance translation', '2026-12-08T10:00')
        steps = ['OS-18-1']
        code, out = self.spend('doc-translation', steps, [self.report()], record_extra=extra)
        self.assertEqual(code, 0, out)
        code, out = self.spend('doc-translation', steps, [self.report(tamper=True)], record_extra=extra)
        self.assertEqual(code, 1, out)
        code, out = self.spend('doc-translation', steps, [self.report(label='another-key')], record_extra=extra)
        self.assertEqual(code, 1, out)
        code, out = self.spend('doc-translation', steps, [self.report(start='2026-12-08T10:30')], record_extra=extra)
        self.assertEqual(code, 1, out)
        both = extra + started('OS-18-3', 'start finance translation zh', '2026-12-08T10:10')
        code, out = self.spend('doc-translation', ['OS-18-1', 'OS-18-3'], [self.report(), self.report(step='OS-18-3')], record_extra=both)
        self.assertEqual(code, 1, out)

    def test_repeated_usage_and_prices(self):
        second = os.path.join(self.fx.root, REC_PATH, 'prices-11-13.md')
        write(second, '- price E-04 Voyage voyage-finance-2 tokens: 0.00000012\n')
        self.fx.push('second price file')
        write(self.head, self.fx.git('rev-parse', 'HEAD') + '\n')
        a = {'step': 'OS-12-1', 'provider': 'OpenAI', 'model': 'text-embedding-3-small', 'unit': 'tokens', 'quantity': 1000, 'reported_by': 'response'}
        b = {'step': 'OS-13-1', 'provider': 'Voyage', 'model': 'voyage-finance-2', 'unit': 'tokens', 'quantity': 1000, 'reported_by': 'response'}
        usage_a = os.path.join(self.fx.tmp.name, 'usage-a.jsonl')
        jsonl(usage_a, [a])
        both = (REC_PATH + '/prices.md', REC_PATH + '/prices-11-13.md')
        usage = usage_file(self.fx.tmp.name, [b])
        record = self.fx.record('spend.md', 'egress E-02: allowed\negress E-04: allowed\nthe spend: $0.00\n')
        flags = ['--prices', both[0], '--prices', both[1]]
        code, out = self.fx.run('spend', '--cap-id', 'embed-arms', '--usage', usage_a, '--usage', usage, *flags, '--record', record,
                                '--label', 'the spend', '--steps', 'OS-12-1', 'OS-13-1', '--head', self.head)
        self.assertEqual(code, 0, out)
        code, out = self.fx.run('spend', '--cap-id', 'embed-arms', '--usage', usage_a, '--usage', usage, '--prices', both[0], '--record', record,
                                '--label', 'the spend', '--steps', 'OS-12-1', 'OS-13-1', '--head', self.head)
        self.assertEqual(code, 1, out)
        self.assertIn('no price line', out)


class RegisteredQueries(unittest.TestCase):
    def test_sql_prints_every_new_query(self):
        for name, params in NEW_SQL.items():
            with self.subTest(name=name):
                code, out = run('sql', '--name', name, *params)
                self.assertEqual(code, 0, out)
                printed = out.split('\nok sql')[0].strip()
                self.assertTrue(re.fullmatch(K.sql_pattern(name), printed), printed[:120])
        self.assertEqual(run('sql', '--name', 'index-state')[0], 1)
        self.assertEqual(run('sql', '--name', 'reembed-run', '--run', 'not-a-run')[0], 1)
        self.assertEqual(run('sql', '--name', 'profile-vectors', '--tenant', TENANT, '--profile', 'Bad Profile')[0], 1)
        self.assertEqual(run('sql', '--name', 'profile-vectors', '--tenant', TENANT)[0], 1)
        self.assertEqual(run('sql', '--name', 'newer-migrations', '--tenant', TENANT)[0], 0)

    def test_sql_expect_reads_one_row(self):
        with tempfile.TemporaryDirectory() as tmp:
            request, response = os.path.join(tmp, 'req.json'), os.path.join(tmp, 'res.json')
            for name, params in NEW_SQL.items():
                if name == 'term-layers':
                    continue
                with self.subTest(name=name):
                    printed = run('sql', '--name', name, *params)[1].split('\nok sql')[0].strip()
                    write(request, json.dumps({'query': printed}))
                    write(response, json.dumps([{'x': 1}]))
                    self.assertEqual(run('sql-expect', '--name', name, '--request', request, '--response', response)[0], 0)
                    write(response, json.dumps([{'x': 1}, {'x': 2}]))
                    self.assertEqual(run('sql-expect', '--name', name, '--request', request, '--response', response)[0], 1)
                    write(request, json.dumps({'query': printed + ' and true'}))
                    write(response, json.dumps([{'x': 1}]))
                    self.assertEqual(run('sql-expect', '--name', name, '--request', request, '--response', response)[0], 1)
            printed = run('sql', '--name', 'term-layers')[1].split('\nok sql')[0].strip()
            write(request, json.dumps({'query': printed}))
            write(response, json.dumps([{'layer_key': 'shared'}]))
            self.assertEqual(run('sql-expect', '--name', 'term-layers', '--request', request, '--response', response)[0], 1)

    def test_earlier_queries_unchanged(self):
        for name, digest in EARLIER_SQL.items():
            self.assertEqual(hashlib.sha256(K.SQL[name].encode()).hexdigest(), digest, name)


ARM_HASHES = {
    'f2r-legacy-rule.json': '472109357e6641ec9a1fab2689e022dfa7c5f37ff9d4c741c3f09ec3f0cab17b',
    'f3-lexical.json': '1bd2a61d9298b049c6c7a509f0ffcc7335e9c72cee4e05a352052a48c2b262c2',
    'f4-bm25.json': 'a62ad1bd219d3a160eced4946cfbb9e8d5676f0a3c8f06d9df91d258723bb21f',
    'f5l-local-rerank.json': '099f9a85fbb37a879a0741369c97ce489d0ddaaa0d5f8e4a049eec7259f46c10',
    'f5v-voyage-rerank.json': '3c8e2cffd27106c7117c383e8acbb28a26638830697a4923b4ded735e5fcd038',
    'f5vf-voyage-lite.json': '281bb88d102431b83cf3393a613ff4b4a8eca9906e4b5573ad340cf2ee2c85d5',
    'f5vd-voyage-rerank-dense.json': '442b03d3c45a409cbe8fbc2883ad27bdaa4c208cd1dd3efb4b727c5cbcf8ec31',
    'f6-v2-dense-profiles.json': '65b67c43cb34a950892ef3cdda82f2cfe38c51b9e6f816c4a30d60acd3b4304c',
    'f6-lexical-profiles.json': 'b6521136fd7179500d3f59f6787ad53025cc58ddc4fb956add336676d4356381',
    'f6-bm25-profiles.json': '3b8e1a44129b2603b26a25f0084d6fba199dc6cf34cdf7197e100f4a61698e85',
    'f6-local-rerank-profiles.json': '41b23809d166924556bd2d6b2664ada7c8b419a486363f87b8e1c392466d3b30',
    'f6-voyage-rerank-profiles.json': 'd7d46a855b7bcb41f0b72f1067e9732022fbbb402222c8a1701c4bec538af1d5',
    'f6-voyage-lite-profiles.json': '92d00934f9f92738369ad65de17a1515f96af8016db75a923304c80366444b0e',
    'f6-voyage-rerank-dense-profiles.json': 'b16430789d881c12aa4c5db892259808e6c99a389f006b441b904cd46070f677',
    'f7-v2-dense-bindings.json': 'a78f6c7368df2e06228e449ef17be60649fef3e41f485154da4fab6ba0e01350',
    'f7s-v2-dense-registry-texts.json': '2670fc01cfd1b469ca18919edd5176876082904acafce6c1cf264457bbcf3500',
    'f7s-bm25-voyage-rerank.json': '4db049a5d9bed06bfd1e181cebfb49aa4108b1b6e9e1c8c94b31bc9af26f1a98',
    'f7s-voyage-rerank-cap50.json': '386c1d3c9b709c402543c919151d422138eafce7a83b6dbd6fe5a5b6067ae71e',
    'f7s-voyage-rerank-cap25.json': '1e3e3d275a72da995ac6af2948f513cb2daaca88b3eb9e74a9a2749e12d63967',
    'f7s-voyage-lite-cap50.json': 'd49134ac8086e99b74a259b4f1ec340c09987f8479a064b9a8101febd67d7034',
    'f7s-voyage-lite-cap25.json': '396ef6d7ab928fd0097a04695c782792c88f8c3c34c8dad1c4980c63ea6114f6',
    'f7s-voyage-rerank-dense-cap50.json': '724b30e0fabe236618e80244d66c362724c9659f516b7f86114ffcaa77c27543',
    'f7s-voyage-rerank-dense-cap25.json': '1abf163ce29f0433c714eb8312955353f47d5f374a2acfa514b6864420f7bb3c',
    'f2-v2-dense-twin.json': '013f67a7fdd623088fb8b0d18c9d83da8f321dec99660da0d5ee4f98707f97b3',
    'f3-lexical-twin.json': 'a3350d819eb45c94cad598f317e48af8969b61fd7a93405643a78a26535aa0ea',
    'f4-bm25-twin.json': 'ff7b8751d82a0c5f5f3c3a2484ef64cd45c15304eeb3b337f1209c05cc82b423',
    'f5l-local-rerank-twin.json': '24f83dfa02d2f3a0ea05d10829a67ce56b1f58e736831d462008e71d563a2d28',
    'f5v-voyage-rerank-twin.json': 'b11f4166a541e174edc3bcc4321dc506f77f03f22d186f5495e10e9c48e2898b',
    'f5vf-voyage-lite-twin.json': '6ef84b44b08f75c3c888ac3c79761fc3b6fb5739ccf084837a1acd57a86cfc9c',
    'f5vd-voyage-rerank-dense-twin.json': 'fae37468e927f472ff7c86072a841a7e27a877ec1cfc3b4992163faaeccae260',
    'f6-v2-dense-profiles-twin.json': '9af25f0578eca7e9879da55997900a26e9bbcc78c19812619554ba5d25d31a2d',
    'f6-lexical-profiles-twin.json': 'c9dcdad80d603549d3d6c5b59d25ee7dc9a3d00f49e86eb657d5f3c7e58cb297',
    'f6-bm25-profiles-twin.json': 'a3b7ffb9ab8ba7fe715dcebb2dc23fa5235c5001b9ecc93f5745dc2b9d76ec87',
    'f6-local-rerank-profiles-twin.json': '0d1ee14d0928084c43a8c1e9ec8e3586dd6d2e8d780e5423501d128ed33443c3',
    'f6-voyage-rerank-profiles-twin.json': 'eab4b853b6411d250d20be2cc98d0f26f346c8925a41f17072e2667c219676f4',
    'f6-voyage-lite-profiles-twin.json': 'bae34835de88277946736c99107493e65a87c278602a1afd27ae8002a2ba7f07',
    'f6-voyage-rerank-dense-profiles-twin.json': 'b5424aebe1dd721cd0d9302d07085f658284b5dc9e0ec61beaffda9d092a8557',
    'f7-v2-dense-bindings-twin.json': 'e0e52cef463ed9825463b6f30f04fcabdc3d8d403d4da4c12d2c639e2a699c25',
    'f7s-v2-dense-registry-texts-twin.json': '6f8ac2df87f7731e8b2560fc2ccc95305a62b6b80833f5cac7a0538b538bae67',
    'f7s-bm25-voyage-rerank-twin.json': 'a6c14c1a2db0d16af3f0f1cc6eed21960fdfde60101c923c75744361d7af956c',
    'f7s-voyage-rerank-cap50-twin.json': '77833841ad65d4394d1450c042513bb57f8e4604e503dc0f6273ad62fd816ea0',
    'f7s-voyage-rerank-cap25-twin.json': '8e4d6f58f3df4a2b59a00cd63786c2672f393f3a1204ee058c15b7c749f38aa0',
    'f7s-voyage-lite-cap50-twin.json': '8a4a4c728c3c58f5d5b0458410144a4ee9a78499c1b2e8a99a41607f20444399',
    'f7s-voyage-lite-cap25-twin.json': '8739adf6077e2acdc1de795c449194c9d6988e0f0e0a85757274c3944f22b4a8',
    'f7s-voyage-rerank-dense-cap50-twin.json': 'cfbd4202a53ffee1f4288cc1200a33c64b1a6eeadc9f3533ae1ac5f051d5a78c',
    'f7s-voyage-rerank-dense-cap25-twin.json': '05c5f8cbe6d800a167eb512f5cc7e2ee413e99018e057480ecacbf6f9c80fd17',
}


class ArmFiles(unittest.TestCase):
    def copy(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        target = os.path.join(tmp, 'configs')
        shutil.copytree(REAL_CONFIGS, target)
        return target

    def rewrite(self, folder, name, change, canonical=True):
        path = os.path.join(folder, name)
        with open(path, encoding='utf-8') as handle:
            obj = json.load(handle)
        change(obj)
        write(path, json.dumps(obj, indent=2, sort_keys=True) + '\n' if canonical else json.dumps(obj) + '\n')
        return path

    def check(self, folder):
        return run('arm-files', '--configs', folder)

    def test_registered_files_have_their_hashes(self):
        code, out = self.check(REAL_CONFIGS)
        self.assertEqual(code, 0, out)
        self.assertEqual(len(ARM_HASHES), 46)
        for name, digest in ARM_HASHES.items():
            with self.subTest(name=name):
                self.assertEqual(file_sha(os.path.join(REAL_CONFIGS, name)), digest)

    def readme_hash(self, folder, name):
        """A deviation is checked on its own: the README row is set to the new hash, so only the form rule can fail."""
        readme = os.path.join(folder, 'README.md')
        with open(readme, encoding='utf-8') as handle:
            body = handle.read()
        body = body.replace(ARM_HASHES[name], file_sha(os.path.join(folder, name)))
        write(readme, body)

    def test_twin_with_an_extra_change_fails(self):
        folder = self.copy()
        self.rewrite(folder, 'f3-lexical-twin.json', lambda obj: obj['env'].update({'RAG_PARENT_CHILD': 'true'}))
        self.readme_hash(folder, 'f3-lexical-twin.json')
        code, out = self.check(folder)
        self.assertEqual(code, 1, out)
        self.assertIn('f3-lexical-twin.json', out)

    def test_twin_with_a_missing_change_fails(self):
        folder = self.copy()
        self.rewrite(folder, 'f7s-voyage-lite-cap25-twin.json', lambda obj: obj['overrides'].pop('final_top_k'))
        self.readme_hash(folder, 'f7s-voyage-lite-cap25-twin.json')
        code, out = self.check(folder)
        self.assertEqual(code, 1, out)

    def test_arm_with_a_fourth_key_fails(self):
        folder = self.copy()
        self.rewrite(folder, 'f4-bm25.json', lambda obj: obj.update({'base': 'f3-lexical'}))
        self.readme_hash(folder, 'f4-bm25.json')
        code, out = self.check(folder)
        self.assertEqual(code, 1, out)

    def test_delta_without_base_fails(self):
        folder = self.copy()
        path = self.rewrite(folder, 'f8t-terms.delta.json', lambda obj: obj.pop('base'))
        readme = os.path.join(folder, 'README.md')
        with open(readme, encoding='utf-8') as handle:
            body = handle.read()
        write(readme, body.replace('5545e39b78103725c3410cac1f9a78af2912ff77de04d610577f21927a277a36', file_sha(path)))
        code, out = self.check(folder)
        self.assertEqual(code, 1, out)

    def test_non_canonical_serialisation_fails(self):
        folder = self.copy()
        self.rewrite(folder, 'f5l-local-rerank.json', lambda obj: None, canonical=False)
        self.readme_hash(folder, 'f5l-local-rerank.json')
        code, out = self.check(folder)
        self.assertEqual(code, 1, out)

    def test_unlisted_or_missing_file_fails(self):
        folder = self.copy()
        write(os.path.join(folder, 'f9-extra.json'), json.dumps({'env': {}, 'name': 'f9-extra', 'overrides': {}}, indent=2, sort_keys=True) + '\n')
        self.assertEqual(self.check(folder)[0], 1)
        folder = self.copy()
        os.remove(os.path.join(folder, 'f5vf-voyage-lite.json'))
        self.assertEqual(self.check(folder)[0], 1)
        folder = self.copy()
        self.rewrite(folder, 'f2r-legacy-rule.json', lambda obj: obj['env'].update({'RAG_REFUSAL_FLOOR': 'similarity'}))
        self.assertEqual(self.check(folder)[0], 1)

    def test_site_variables_new_version(self):
        path = os.path.join(REAL_CONFIGS, 'site-variables.json')
        with open(path, encoding='utf-8') as handle:
            table = json.load(handle)
        later = [one for one in table['variables'] if one.get('plan') == '11-14']
        self.assertEqual([one['name'] for one in later], ['RAG_LEXICAL_SEARCH', 'RAG_LEXICAL_SCORING', 'RAG_LEXICAL_BM25_K1', 'RAG_LEXICAL_BM25_B',
                                                          'RAG_RERANKER', 'RAG_RERANK_TIER_CHAT', 'RAG_RERANK_LOCAL_STATS',
                                                          'RAG_RETRIEVAL_PARAMS_OVERRIDE', 'RAG_REGISTRY_TEXTS', 'VOYAGE_API_KEY'])
        self.assertNotIn('RAG_REGISTRY_TEXTS', table['absent'])
        self.assertEqual(len([one for one in table['variables'] if one.get('plan') == '11-01']), 6)
        self.assertEqual(len([one for one in table['variables'] if one.get('plan') == '11-04']), 15)
        self.assertEqual(file_sha(path), '1661ce7ff33a82979a8822c7229784f8e492067ec60e5e8c03d7d6015415826a')
        with open(os.path.join(REAL_CONFIGS, 'README.md'), encoding='utf-8') as handle:
            self.assertIn('1661ce7ff33a82979a8822c7229784f8e492067ec60e5e8c03d7d6015415826a', handle.read())


# ---------------------------------------------------------------- every helper call of the later plans parses (plan 11-10, task 2)

PRELUDE = r'''__next() { local i d; i=$(cat "$__IDX"); echo $((i+1)) > "$__IDX"; d="${__DEC:$i:1}"; return "${d:-0}"; }
python3() { if [ "$1" = "-I" ] && [ "$2" = "$K" ]; then shift 2; for a in "$@"; do printf '%s\037' "$a" >> "$__LOG"; done; printf '\036' >> "$__LOG"; else printf 'x\036' >> "$__OTHER"; fi; __next; }
git() { __next; }
test() { __next; }
'''


def explore_line(line, max_failures=6):
    """Every branch of one automated verify line, with `python3`, `git` and `test` replaced by recorders that return the
    next digit of a decision string (0 after its end): the distinct helper calls found, the count of other `python3` calls."""
    calls, other, queue, seen = set(), 0, [''], set()
    with tempfile.TemporaryDirectory() as tmp:
        log, rest, idx = os.path.join(tmp, 'log'), os.path.join(tmp, 'other'), os.path.join(tmp, 'idx')
        while queue:
            decisions = queue.pop()
            if decisions in seen:
                continue
            seen.add(decisions)
            for path in (log, rest):
                write(path, '')
            write(idx, '0\n')
            script = f'__DEC={shlex.quote(decisions)}; __IDX={shlex.quote(idx)}; __LOG={shlex.quote(log)}; __OTHER={shlex.quote(rest)}\n' + PRELUDE + line
            subprocess.run(['env', '-i', 'PATH=' + os.environ.get('PATH', '/usr/bin:/bin'), 'bash', '-c', script],
                           cwd=tmp, capture_output=True, text=True, check=False, timeout=60)
            with open(log, encoding='utf-8') as handle:
                for record in handle.read().split('\x1e'):
                    if record:
                        calls.add(tuple(record.split('\x1f')[:-1]))
            with open(rest, encoding='utf-8') as handle:
                other += handle.read().count('\x1e')
            with open(idx, encoding='utf-8') as handle:
                made = int(handle.read().strip() or 0)
            if decisions.count('1') >= max_failures:
                continue
            for position in range(len(decisions), made):
                queue.append(decisions + '0' * (position - len(decisions)) + '1')
    return calls, other


def action_calls(plan):
    """Back-ticked spans outside the automated lines that call the helper, cut at the first shell operator after the call,
    every `<...>` placeholder one token; a span whose command word is itself a placeholder names no command."""
    with open(os.path.join(os.path.dirname(os.path.dirname(HELPER)), plan), encoding='utf-8') as handle:
        body = re.sub(r'<automated>.*?</automated>', '', handle.read(), flags=re.S)
    found = []
    for span in re.findall(r'`([^`]+)`', body):
        if 'python3 -I "$K"' not in span:
            continue
        tail = span.split('python3 -I "$K"', 1)[1]
        tail = re.sub(r'<[^<>]*>', 'PLACEHOLDER', tail)
        lexer = shlex.shlex(tail, posix=True, punctuation_chars=True)
        lexer.whitespace_split = True
        tokens = []
        for token in lexer:
            if token in OPERATORS:
                if tokens and tokens[-1].isdigit():  # `2>&1`: the file descriptor belongs to the redirection
                    tokens.pop()
                break
            tokens.append(token)
        if '...' in tokens:
            tokens = elided_call(plan, tokens[:tokens.index('...')])
        elif tokens and tokens[0] != 'PLACEHOLDER' and all(token.startswith('-') or token.isalnum() for token in tokens[1:]) and len(tokens) <= 3:
            # Amendment 7: a span that only names a command (and a selector such as `--rules g10`) stands for the plan's
            # own call of it, as an elided span does; a name the plan never calls is parsed as it stands.
            tokens = elided_call(plan, tokens)
        if tokens and tokens[0] != 'PLACEHOLDER':
            found.append(tokens)
    return found


def elided_call(plan, prefix):
    """A back-ticked call that elides its arguments with `...` ("as in the verify", plan 11-16) stands for the first call of
    the plan's own automated lines that starts with the same command and flags; without one the prefix is parsed alone."""
    lines = []
    for line in automated_lines(plan):
        lexer = shlex.shlex(line, posix=True, punctuation_chars=True)
        lexer.whitespace_split = True
        try:
            lines.append(list(lexer))
        except ValueError:
            continue
    # Amendment 7: a whole prefix first (as before); then a call of the same command that holds every flag of the prefix
    # (`index-state --not-compared profile_vectors ...` against a verify call that sets the flag later on its line).
    for whole in (True, False):
        for tokens in lines:
            for index in range(1, len(tokens) - len(prefix) + 1):
                if tokens[index - 1] not in ('k', '$K') or tokens[index] != prefix[0]:
                    continue
                call = []
                for token in tokens[index:]:
                    if token in OPERATORS:
                        break
                    call.append(token)
                if (tokens[index:index + len(prefix)] == prefix) if whole else all(token in call for token in prefix):
                    return expand_variables(call, tokens)
    return prefix


def expand_variables(call, tokens):
    """A token `$NAME` of a call stands for the words of the assignment `NAME=...` on the same verify line (`Q="--tenant-request
    ... --mode-record $LR"`), as bash expands it there; `$@` of a shell function is dropped; any other token is kept."""
    assigned = {}
    for token in tokens:
        found = re.match(r'^([A-Za-z_][A-Za-z0-9_]*)=(.*)$', token)
        if found:
            assigned[found.group(1)] = found.group(2)
    out = []
    for token in call:
        if token in ('$@', '$*'):  # the arguments of a shell function the verify line defines: none in the call it stands for
            continue
        name = token[1:] if token.startswith('$') else None
        out += assigned[name].split() if name in assigned and ' ' in assigned[name] else [token]
    return out


STUB_PLANS = tuple(f'11-{number}-PLAN.md' for number in range(19, 24))


def front_matter(plan):
    with open(os.path.join(os.path.dirname(os.path.dirname(HELPER)), plan), encoding='utf-8') as handle:
        found = re.match(r'^---\n(.*?)\n---\n', handle.read(), re.S)
    return found.group(1) if found else ''


def stub_plans():
    """The plans of 11-19 to 11-23 that still carry `stub: true`; a stub replaced by its detailed plan is parsed by that
    plan's own registration plan."""
    return tuple(plan for plan in STUB_PLANS if re.search(r'^stub: true\s*$', front_matter(plan), re.M))


class VerifyLinesParse(unittest.TestCase):
    PLANS = ('11-06-PLAN.md', '11-07-PLAN.md')
    LATER_PLANS = tuple(f'11-{number}-PLAN.md' for number in range(11, 19)) + ('11-21-PLAN.md',) + stub_plans()
    MIN_CALLS = 400

    def parse(self, calls):
        import contextlib
        import io
        parser = K.build_parser()
        refused = []
        for call in calls:
            try:
                with contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()):
                    parser.parse_args(list(call))
            except SystemExit as stop:
                if stop.code not in (0, None):  # `--help` exits 0: the parser accepted the call
                    refused.append(' '.join(call)[:160])
        return refused

    def test_helper_calls_of_plans_11_06_and_11_07_parse(self):
        calls = [call for line in automated_lines(*self.PLANS) for call in helper_calls(line)]
        self.assertEqual(self.parse(calls), [])
        self.assertGreaterEqual(len(calls), 150)
        print(f'\nVerifyLinesParse: {len(calls)} helper calls parsed (plans 11-06, 11-07)', file=sys.stderr)

    def test_helper_calls_of_the_later_plans_parse(self):
        total = 0
        for plan in self.LATER_PLANS:
            for number, line in enumerate(automated_lines(plan)):
                with self.subTest(plan=plan, line=number):
                    calls, other = explore_line(line)
                    # Amendment 7: a registration task's own verify (plan 11-21 task 1) compiles the helper and runs this
                    # self-test through python3; its helper calls are still parsed below.
                    if 'checks/test_phase11_checks.py' not in line:
                        self.assertEqual(other, 0, 'a call of another program through python3 was recorded')
                    self.assertEqual(self.parse(sorted(calls)), [])
                    total += len(calls)
        print(f'\nVerifyLinesParse: {total} distinct helper calls parsed in {", ".join(self.LATER_PLANS)}', file=sys.stderr)
        self.assertGreaterEqual(total, self.MIN_CALLS)

    def test_action_calls_of_the_later_plans_parse(self):
        calls = [call for plan in self.LATER_PLANS for call in action_calls(plan)]
        self.assertTrue(calls)
        self.assertEqual(self.parse(calls), [])

    def test_stub_plans_have_no_task(self):
        stubs = stub_plans()
        for plan in stubs:
            with self.subTest(plan=plan):
                with open(os.path.join(os.path.dirname(os.path.dirname(HELPER)), plan), encoding='utf-8') as handle:
                    body = handle.read()
                self.assertRegex(front_matter(plan), r'(?m)^status: proposed\s*$')
                self.assertIsNone(re.search(r'<task[ >]', body), 'a stub holds a task element')
                self.assertEqual(automated_lines(plan), [])
                self.assertEqual(action_calls(plan), [])
        print(f'\nVerifyLinesParse: {len(stubs)} stub plan(s) without a task: {", ".join(stubs) or "none"}', file=sys.stderr)

    def test_automated_lines_pass_bash_n(self):
        lines = automated_lines(*(self.PLANS + self.LATER_PLANS))
        self.assertGreaterEqual(len(lines), 10)
        for number, line in enumerate(lines):
            with self.subTest(line=number):
                done = subprocess.run(['bash', '-n', '-c', line], capture_output=True, text=True, check=False)
                self.assertEqual(done.returncode, 0, done.stderr)


# ---------------------------------------------------------------- group G6: the run route and the ladder (plan 11-10, task 2)

LANGS, SAME_CELLS, PAIR_CELLS, CELLS, POOLED = K.LANGS, K.SAME_CELLS, K.PAIR_CELLS, K.CELLS, K.POOLED


def rows(path):
    with open(path, encoding='utf-8') as handle:
        return [json.loads(line) for line in handle if line.strip()]


DOC_R, DOC_R2, DOC_L, DOC_OTHER = 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001'
ORG_L = '1b5c3a52-8d1e-4f6a-9b7c-2d4e6f8a0c1f'
CELL_CODE = {'zh->zh': 'zhzh', 'en->en': 'enen', 'it->it': 'itit', 'zh->en': 'zhen', 'zh->it': 'zhit', 'en->zh': 'enzh', 'en->it': 'enit', 'it->zh': 'itzh', 'it->en': 'iten'}
CATEGORY = {'fl': 'general', 'tv': 'table', 'cv': 'multi_step_calc', 'xf': 'cross_lingual', 'xt': 'cross_lingual'}


def dev_item(kind, cell, serial):
    if kind.startswith('n'):
        return {'id': f'fn1-{kind}-{cell}-m-{serial:04d}-a{serial:x}', 'split': 'dev', 'category': 'no_answer', 'language': cell,
                'evidence_language': None, 'answerable': False, 'question': f'Invented question {serial}?'}
    question, evidence = cell.split('->')
    return {'id': f'fn1-{kind}-{CELL_CODE[cell]}-m-{serial:04d}-a{serial:x}', 'split': 'dev', 'category': CATEGORY[kind], 'language': question,
            'evidence_language': evidence, 'answerable': True, 'question': f'Invented question {serial}?'}


def tracer_dev():
    """A small invented DEV file that holds every stratum of rule G6-6 (a) at least twice."""
    items, serial = [], 1
    for cell in CELL_CODE:
        kinds = ('fl', 'tv', 'cv') if cell in ('zh->zh', 'en->en', 'it->it') else ('xf', 'xt')
        for kind in kinds:
            for _ in range(2):
                items.append(dev_item(kind, cell, serial))
                serial += 1
    for kind in ('n1', 'n2', 'n3', 'n4'):
        for code in LANGS:
            items.append(dev_item(kind, code, serial))
            serial += 1
    return items


class RunFixture:
    """A temporary repository (LaterFixture) holding the real `configs/`, a README with decision 3, the saved tenant
    answers of R and L, an item file and run directories built from registered files."""

    def __init__(self, items=None):
        extra = {f'{PHASE_PATH}/configs/{name}': open(os.path.join(REAL_CONFIGS, name), encoding='utf-8').read()
                 for name in os.listdir(REAL_CONFIGS)}
        self.fx = LaterFixture(extra=extra)
        write(os.path.join(self.fx.rec, 'README.md'), '# decisions (fixture)\ndecision 3: en [owner]\n')
        self.fx.push('decision 3')
        self.head = self.fx.git('rev-parse', 'HEAD')
        self.dir = os.path.join(self.fx.tmp.name, 'work')
        self.items = items or [dev_item('fl', 'en->en', 1), dev_item('tv', 'en->en', 2), dev_item('cv', 'it->it', 3), dev_item('xf', 'zh->en', 4), dev_item('n1', 'en', 5)]
        self.item_file = jsonl(os.path.join(self.dir, 'items.jsonl'), self.items)
        self.tenant = self.tenant_files('R', TENANT, [DOC_R, DOC_R2])
        self.tenant_l = self.tenant_files('L', 'o:' + ORG_L, [DOC_L])
        self.sites = {one['name']: one['value'] for one in K.site_variables()['variables'] if one.get('kind') == 'fixed' and one['name'].startswith('RAG_')}

    def tenant_files(self, name, tenant, documents):
        request, response = os.path.join(self.dir, f'tenant-{name}.request.json'), os.path.join(self.dir, f'tenant-{name}.response.json')
        write(request, json.dumps({'query': K.SQL['tenant-documents'].replace('{tenant}', tenant)}))
        write(response, json.dumps([{'document_id': one, 'file_sha256': '0' * 64} for one in documents]))
        return request, response

    def config(self, stem):
        with open(os.path.join(REAL_CONFIGS, stem + '.json'), encoding='utf-8') as handle:
            return json.load(handle)

    def candidates(self, document=DOC_R, lexical=False, rerank=False, count=12):
        out = []
        for index in range(1, count + 1):
            one = {'chunk_id': f'chunk-{index}', 'content': f'invented passage {index}', 'document_id': document if index > 1 else document,
                   'rank': index, 'similarity': 0.9 - index / 100, 'rerank_score': (1.0 - index / 100) if rerank else None, 'legs': {'dense:0': index}}
            if lexical:
                one['legs']['lexical:0'] = index
            out.append(one)
        return out

    def trace(self, item, env, document=DOC_R, refused=False, kept=None, **extra):
        rag_env = dict(self.sites, **env)
        rag_env['RAG_PRIMARY_LANGUAGE'] = 'en'
        lexical = env.get('RAG_LEXICAL_SEARCH') == 'true'
        rerank = env.get('RAG_RERANKER', 'none') != 'none'
        candidates = self.candidates(document, lexical, rerank)
        one = {'item_id': item['id'], 'query': item['question'], 'candidates': candidates, 'refused': refused,
               'kept': [{'chunk_id': c['chunk_id']} for c in candidates[:(kept if kept is not None else 5)]], 'answer': None,
               'effective_config': {'deployment_mode': 'multi-tenant', 'rag_env': rag_env, 'generator_model': None,
                                    'rag_prompt_sha256': {name: hashlib.sha256(b'').hexdigest() for name in K.PROMPT_VARIABLES}},
               'config_hash': 'c' * 64, 'retrieval_config_hash': 'r' * 64, 'retrieval_versions': {'lexical': 2, 'rerank_text': 1},
               'stage_status': {'rerank': 'ok'} if rerank else {}, 'stage_counts': {}}
        one.update(extra)
        return one

    def env_sh(self, folder, env):
        pairs = dict(self.sites, **env)
        pairs.update({'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE': 'multi-tenant', 'RAG_PRIMARY_LANGUAGE': 'en', 'RAG_EVAL_ENDPOINT_ENABLED': 'true',
                      'RAG_EVAL_SECRET': '$(cat /dev/null)', 'RAG_EVAL_ALLOWED_SCOPES': 'org:' + ORG})
        write(os.path.join(folder, 'env.sh'), ''.join(f'export {k}="{v}"\n' for k, v in pairs.items()))

    def run_dir(self, root, name, stem=None, items=None, traces=None, options=None, env_extra=None, plus=None, **trace_extra):
        stem = stem or re.sub(r'\.(repeat|served|attempt-[0-9]+)$', '', name)
        config = self.config(stem)
        env = dict(config['env'], **(env_extra or {}))
        overrides = dict(config['overrides'])
        if plus:
            delta = self.config(plus)
            env.update(delta['env'])
            overrides.update(delta['overrides'])
        folder = os.path.join(root, name)
        items = self.items if items is None else items
        traces = traces if traces is not None else [self.trace(item, env, **trace_extra) for item in items]
        write(os.path.join(folder, 'arm.json'), json.dumps(config, indent=2, sort_keys=True) + '\n')
        write(os.path.join(folder, 'run.json'), json.dumps({'run_config': {'name': config['name'], 'overrides': overrides, 'env': {}},
                                                            'item_count': len(traces), 'git_sha': self.head,
                                                            'request_options': dict({'organization_id': ORG}, **(options or {}))}) + '\n')
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        self.env_sh(folder, env)
        write(os.path.join(folder, 'process.log'), 'ready\n')
        return folder

    def run(self, *args):
        return self.fx.run(*args)

    def record(self, name, body):
        return self.fx.record(name, body)

    def close(self):
        self.fx.close()


class RunCase(unittest.TestCase):
    def setUp(self):
        self.rf = RunFixture()
        self.root = os.path.join(self.rf.dir, 'runs')

    def tearDown(self):
        self.rf.close()

    def check(self, *extra, tenant=None, root=None):
        request, response = tenant or self.rf.tenant
        return self.rf.run('run', '--runs-under', root or self.root, '--items', self.rf.item_file, '--tenant-request', request,
                           '--tenant-documents', response, *extra)


class RunCommand(RunCase):
    def test_passes_on_a_complete_fixture(self):
        self.rf.run_dir(self.root, 'f2-v2-dense')
        self.rf.run_dir(self.root, 'f2-v2-dense-twin')
        code, out = self.check('--min-runs', '2')
        self.assertEqual(code, 0, out)
        self.assertIn('f2-v2-dense-twin: 5 items, config cccccccccccc', out)

    def test_fails_fewer_runs_than_min(self):
        self.rf.run_dir(self.root, 'f2-v2-dense')
        self.assertEqual(self.check('--min-runs', '2')[0], 1)

    def test_fails_item_file_hash_or_count(self):
        self.rf.run_dir(self.root, 'f2-v2-dense')
        record = self.rf.record('golden.md', 'dev file sha256: ' + '0' * 64 + '\ndev items: 5\n')
        self.assertEqual(self.check('--items-sha-record', record)[0], 1)
        record = self.rf.record('golden.md', f'dev file sha256: {file_sha(self.rf.item_file)}\ndev items: 6\n')
        self.assertEqual(self.check('--count-record', record)[0], 1)
        record = self.rf.record('golden.md', f'dev file sha256: {file_sha(self.rf.item_file)}\ndev items: 5\n')
        self.assertEqual(self.check('--items-sha-record', record, '--count-record', record)[0], 0)

    def test_fails_empty_item_file(self):
        self.rf.run_dir(self.root, 'f2-v2-dense')
        write(self.rf.item_file, '')
        self.assertEqual(self.check()[0], 1)

    def test_fails_pair_not_in_rag_env(self):
        self.rf.run_dir(self.root, 'f3-lexical', env_extra={'RAG_LEXICAL_SCORING': 'bm25'})
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('G6-2 a', out)

    def test_fails_extra_rag_env_key(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        traces = [dict(t, effective_config=dict(t['effective_config'], rag_env=dict(t['effective_config']['rag_env'], RAG_PARENT_CHILDREN='x')))
                  for t in rows(os.path.join(folder, 'traces.jsonl'))]
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('G6-2 b', out)

    def test_fails_site_constant_value(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        traces = [dict(t, effective_config=dict(t['effective_config'], rag_env=dict(t['effective_config']['rag_env'], RAG_INGEST_ASYNC='off')))
                  for t in rows(os.path.join(folder, 'traces.jsonl'))]
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        self.assertIn('G6-2 b', self.check()[1])

    def test_fails_prompt_digest_not_empty(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        traces = [dict(t, effective_config=dict(t['effective_config'], rag_prompt_sha256=dict(t['effective_config']['rag_prompt_sha256'], RAG_SYSTEM_PROMPT='f' * 64)))
                  for t in rows(os.path.join(folder, 'traces.jsonl'))]
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('G6-2 c', out)

    def test_fails_deployment_mode(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        traces = [dict(t, effective_config=dict(t['effective_config'], deployment_mode='single-tenant')) for t in rows(os.path.join(folder, 'traces.jsonl'))]
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        self.assertIn('G6-2 d', self.check()[1])

    def test_fails_two_config_hashes(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        traces = rows(os.path.join(folder, 'traces.jsonl'))
        traces[0]['retrieval_config_hash'] = 'q' * 64
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        self.assertIn('G6-2 e', self.check()[1])

    def test_fails_run_config_name(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        manifest = json.load(open(os.path.join(folder, 'run.json')))
        manifest['run_config']['name'] = 'f3-lexical'
        write(os.path.join(folder, 'run.json'), json.dumps(manifest))
        self.assertIn('G6-2 f', self.check()[1])

    def test_fails_env_sh(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        with open(os.path.join(folder, 'env.sh'), encoding='utf-8') as handle:
            body = handle.read().replace('export RAG_PARENT_CHILD="false"\n', '')
        write(os.path.join(folder, 'env.sh'), body)
        self.assertEqual(self.check()[0], 1)
        os.remove(os.path.join(folder, 'env.sh'))
        self.assertIn('G6-2 g', self.check()[1])

    def test_fails_run_before_the_file(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense')
        manifest = json.load(open(os.path.join(folder, 'run.json')))
        manifest['git_sha'] = self.rf.fx.a
        write(os.path.join(folder, 'run.json'), json.dumps(manifest))
        self.assertIn('G6-2 h', self.check()[1])

    def test_fails_no_lexical_rank(self):
        folder = self.rf.run_dir(self.root, 'f3-lexical')
        traces = rows(os.path.join(folder, 'traces.jsonl'))
        for trace in traces:
            for one in trace['candidates']:
                one['legs'].pop('lexical:0')
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('lexical:0', out)

    def test_fails_rerank_not_served(self):
        folder = self.rf.run_dir(self.root, 'f5l-local-rerank')
        self.assertEqual(self.check()[0], 0)
        traces = rows(os.path.join(folder, 'traces.jsonl'))
        traces[0]['candidates'][0]['rerank_score'] = 0.0
        jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('95%', out)

    def test_fails_lexical_version(self):
        folder = self.rf.run_dir(self.root, 'f2-v2-dense', retrieval_versions={'lexical': 3, 'rerank_text': 1})
        self.assertEqual(self.check()[0], 1)
        self.assertEqual(self.check('--trace-lexical-version', '3')[0], 0)

    def test_fails_counts_per_category(self):
        other = dev_item('cv', 'en->en', 9)
        items = self.rf.items[:3] + [other] + self.rf.items[4:]
        self.rf.run_dir(self.root, 'f2-v2-dense', items=items)
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('per category', out)

    def test_fails_item_twice(self):
        items = self.rf.items[:4] + [self.rf.items[0]]
        self.rf.run_dir(self.root, 'f2-v2-dense', items=items)
        self.assertIn('run twice', self.check()[1])

    def test_fails_candidate_outside_the_tenant(self):
        self.rf.run_dir(self.root, 'f2-v2-dense', document=DOC_OTHER)
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('tenant-documents', out)

    def test_fails_request_not_registered(self):
        self.rf.run_dir(self.root, 'f2-v2-dense')
        request, response = self.rf.tenant
        write(request, json.dumps({'query': 'select 1'}))
        self.assertIn('registered read query', self.check()[1])

    def test_fails_answer_on_a_trace(self):
        self.rf.run_dir(self.root, 'f2-v2-dense', answer='an invented answer')
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertIn('answer', out)

    def test_fails_scored_rows_differ(self):
        self.rf.run_dir(self.root, 'f2-v2-dense')
        scored = jsonl(os.path.join(self.rf.dir, 'per-item.jsonl'), [{'run': 'f2-v2-dense', 'item_id': item['id']} for item in self.rf.items])
        self.assertEqual(self.check('--scored', scored)[0], 0)
        jsonl(scored, [{'run': 'f2-v2-dense', 'item_id': item['id']} for item in self.rf.items[:4]])
        self.assertEqual(self.check('--scored', scored)[0], 1)

    def test_fails_twin_under_candidates(self):
        self.rf.run_dir(self.root, 'f3-lexical-twin')
        record = self.rf.record('site-ladder.md', 'rank source: candidates\n')
        code, out = self.check('--mode-record', record)
        self.assertEqual(code, 1, out)
        self.assertIn('candidates', out)
        record = self.rf.record('site-ladder.md', 'rank source: twin-kept\n')
        self.assertEqual(self.check('--mode-record', record)[0], 0)

    def test_fails_arm_under_twin_kept(self):
        self.rf.run_dir(self.root, 'f3-lexical')
        self.rf.run_dir(self.root, 'f2-v2-dense.served')
        self.rf.run_dir(self.root, 'f2r-legacy-rule')
        record = self.rf.record('site-ladder.md', 'rank source: twin-kept\n')
        code, out = self.check('--mode-record', record)
        self.assertEqual(code, 1, out)
        self.assertIn('f3-lexical', out)
        self.assertNotIn('f2-v2-dense.served:', out.split('FAIL')[-1])

    def test_fails_directory_name(self):
        self.rf.run_dir(self.root, 'f9-unknown', stem='f2-v2-dense')
        self.assertEqual(self.check()[0], 1)
        folder = self.rf.run_dir(os.path.join(self.root, 'b'), 'f3-lexical')
        write(os.path.join(folder, 'arm.json'), json.dumps(self.rf.config('f2-v2-dense')))
        self.assertIn('arm.json', self.check()[1])

    def test_fails_option_not_registered(self):
        self.rf.run_dir(self.root, 'f6-v2-dense-profiles', options={'embedding_profile': 'voyage-4-large-1024'})
        self.assertEqual(self.check('--request-option', 'embedding_profile=voyage-4-large-1024')[0], 0)
        self.assertEqual(self.check('--request-option', 'embedding_profile=another-profile-1024')[0], 1)
        self.assertEqual(self.check('--request-option', 'other_option=x')[0], 1)

    def test_fails_option_held_without_the_flag(self):
        self.rf.run_dir(self.root, 'f6-v2-dense-profiles', options={'embedding_profile': 'voyage-4-large-1024'})
        self.assertEqual(self.check()[0], 1)
        self.assertEqual(self.check('--request-option', 'embedding_profile=qwen3-8b-1024')[0], 1)

    def test_null_request_options_are_not_held(self):
        """Amendment 10 (2026-12-16): a harness that writes the G7 keys with null values holds no option."""
        self.rf.run_dir(self.root, 'f2-v2-dense', options={'embedding_profile': None, 'embedding_bindings': None, 'domain_control_leg': None})
        code, out = self.check()
        self.assertEqual(code, 0, out)

    def test_non_null_request_option_beside_nulls_still_fails(self):
        self.rf.run_dir(self.root, 'f6-v2-dense-profiles', options={'embedding_profile': 'voyage-4-large-1024', 'embedding_bindings': None, 'domain_control_leg': None})
        self.assertEqual(self.check()[0], 1)
        self.assertEqual(self.check('--request-option', 'embedding_profile=voyage-4-large-1024')[0], 0)

    def test_given_option_against_a_null_value_fails(self):
        self.rf.run_dir(self.root, 'f6-v2-dense-profiles', options={'embedding_profile': None})
        self.assertEqual(self.check('--request-option', 'embedding_profile=voyage-4-large-1024')[0], 1)

    def test_twin_candidates_mode_record_reads_the_twin_file(self):
        """Amendment 11: under rank source twin-candidates the reading run is the twin file's run, as under twin-kept."""
        self.rf.run_dir(self.root, 'f3-lexical-twin')
        self.rf.run_dir(self.root, 'f2-v2-dense.served')
        record = self.rf.record('site-ladder.md', 'rank source: twin-candidates\n')
        code, out = self.check('--mode-record', record)
        self.assertEqual(code, 0, out)
        self.rf.run_dir(os.path.join(self.root, 'b'), 'f3-lexical')
        code, out = self.check('--mode-record', record)
        self.assertEqual(code, 1, out)
        self.assertIn('f3-lexical', out)

    def test_option_from_a_record_line(self):
        record = self.rf.record('site-embedding.md', 'kept profile: none [rule G7-9]\n')
        self.assertEqual(self.check('--request-option', f'embedding_profile=@{record}::kept profile')[0], 0)
        self.rf.run_dir(self.root, 'f6-v2-dense-profiles', options={'embedding_profile': 'voyage-4-large-1024'})
        self.assertEqual(self.check('--request-option', f'embedding_profile=@{record}::kept profile')[0], 1)
        record = self.rf.record('site-embedding.md', 'kept profile: voyage-4-large-1024\n')
        self.assertEqual(self.check('--request-option', f'embedding_profile=@{record}::kept profile')[0], 0)

    def test_passes_base_at_record_label_with_plus(self):
        delta = os.path.join(self.rf.fx.root, PHASE_PATH, 'configs', 'f9t-doctr.delta.json')
        for mode, stem in (('twin-kept', 'f3-lexical-twin'), ('candidates', 'f3-lexical')):
            with self.subTest(mode=mode):
                root = os.path.join(self.root, mode)
                self.rf.run_dir(root, 'f9t-doctr', stem=stem, plus='f9t-doctr.delta')
                record = self.rf.record('site-ladder.md', f'rank source: {mode}\nleader: f3-lexical (rule G6-11 step b)\n')
                code, out = self.check('--base', f'@{record}::leader', '--plus', delta, '--mode-record', record, root=root)
                self.assertEqual(code, 0, out)

    def test_fails_pair_outside_base_and_delta(self):
        delta = os.path.join(self.rf.fx.root, PHASE_PATH, 'configs', 'f9t-doctr.delta.json')
        self.rf.run_dir(self.root, 'f9t-doctr', stem='f3-lexical', plus='f9t-doctr.delta', env_extra={'RAG_PARENT_CHILD': 'true'})
        record = self.rf.record('site-ladder.md', 'rank source: candidates\nleader: f3-lexical (rule G6-11 step b)\n')
        code, out = self.check('--base', f'@{record}::leader', '--plus', delta, '--mode-record', record)
        self.assertEqual(code, 1, out)
        self.assertIn('RAG_PARENT_CHILD', out)

    def test_delta_replaces_a_pair_of_the_same_name(self):
        delta = os.path.join(self.rf.fx.root, PHASE_PATH, 'configs', 'f8t-terms.delta.json')
        self.rf.run_dir(self.root, 'f8t-terms', stem='f2-v2-dense', plus='f8t-terms.delta')
        record = self.rf.record('site-ladder.md', 'rank source: candidates\nleader: f2-v2-dense (no arm kept)\n')
        traces = rows(os.path.join(self.root, 'f8t-terms', 'traces.jsonl'))
        self.assertEqual(traces[0]['effective_config']['rag_env']['RAG_LEXICAL_SEARCH'], 'true')
        code, out = self.check('--base', f'@{record}::leader', '--plus', delta, '--mode-record', record)
        self.assertEqual(code, 0, out)

    def test_runs_on_l_with_the_tenant_answer_of_l(self):
        self.rf.run_dir(self.root, 'f2-v2-dense', document=DOC_L)
        self.assertEqual(self.check(tenant=self.rf.tenant_l)[0], 0)
        self.assertEqual(self.check(tenant=self.rf.tenant)[0], 1)

    def test_attempt_directories_skipped(self):
        self.rf.run_dir(self.root, 'f2-v2-dense')
        self.rf.run_dir(self.root, 'f2-v2-dense.attempt-1', document=DOC_OTHER)
        code, out = self.check('--min-runs', '1')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.check('--min-runs', '2')[0], 1)

    def test_missing_run_directory_counts_as_empty(self):
        self.assertEqual(self.check('--runs-under', os.path.join(self.rf.dir, 'absent'))[0], 0)
        self.assertEqual(self.check('--runs-under', os.path.join(self.rf.dir, 'absent'), '--min-runs', '1')[0], 1)

    def test_runs_found_at_any_depth(self):
        self.rf.run_dir(os.path.join(self.root, 'tracer', 'deep'), 'f2-v2-dense')
        code, out = self.check('--min-runs', '1')
        self.assertEqual(code, 0, out)

    def test_fails_config_differs_from(self):
        off = self.rf.run_dir(os.path.join(self.rf.dir, 'off'), 'f2-v2-dense')
        self.rf.run_dir(self.root, 'f3-lexical')
        self.assertEqual(self.check('--config-differs-from', off)[0], 1)
        folder = os.path.join(self.root, 'f3-lexical')
        jsonl(os.path.join(folder, 'traces.jsonl'), [dict(t, retrieval_config_hash='s' * 64) for t in rows(os.path.join(folder, 'traces.jsonl'))])
        self.assertEqual(self.check('--config-differs-from', off)[0], 0)

    def test_fails_terms_version(self):
        record = self.rf.record('terminology-arms.md', 'layer version (s1): 4\n')
        self.rf.run_dir(self.root, 'f2-v2-dense', stage_status={'terminology': 'ok'}, stage_counts={'terminology': {'workspace_version': 4}})
        self.assertEqual(self.check('--terms-version-record', record, '--terms-version-label', 'layer version (s1)')[0], 0)
        record = self.rf.record('terminology-arms.md', 'layer version (s1): 5\n')
        self.assertEqual(self.check('--terms-version-record', record, '--terms-version-label', 'layer version (s1)')[0], 1)

    def test_fails_bm25_control(self):
        control = self.rf.run_dir(os.path.join(self.rf.dir, 'control'), 'f3-lexical')
        folder = self.rf.run_dir(self.root, 'f4-bm25')
        write(os.path.join(folder, 'process.log'), 'RAG_LEXICAL_SCORING=bm25: tenants with ready lexical statistics: 1\n')
        for name in ('lexstats-before.txt', 'lexstats-after.txt'):
            write(os.path.join(folder, name), 'ready\nexit: 0\n')
        self.assertEqual(self.check()[0], 0)
        self.assertEqual(self.check('--bm25-control', control)[0], 1)

    def test_parser_has_no_registered_refused_kept_max(self):
        parser = K.build_parser()
        run_parser = parser._subparsers._group_actions[0].choices['run']
        flags = {flag for action in run_parser._actions for flag in action.option_strings}
        for flag in ('--registered', '--refused', '--kept-max'):
            self.assertNotIn(flag, flags)
        for flag in ('--base', '--plus', '--mode-record', '--request-option', '--bm25-control', '--tenant-request', '--tenant-documents'):
            self.assertIn(flag, flags)


class RunUsage(RunCase):
    def test_prints_the_usage_lines(self):
        folder = self.rf.run_dir(self.root, 'f5v-voyage-rerank', stage_counts={'rerank': {'usage_total_tokens': 1000}})
        code, out = self.rf.run('run-usage', '--run', folder, '--step', 'OS-11-3', '--embedding', 'OpenAI:text-embedding-3-small', '--rerank', 'Voyage:rerank-3')
        self.assertEqual(code, 0, out)
        lines = [json.loads(one) for one in out.splitlines() if one.startswith('{')]
        self.assertEqual([one['reported_by'] for one in lines], ['computed', 'response'])
        self.assertEqual(lines[0]['quantity'], 256 * 5)
        self.assertEqual(lines[1]['quantity'], 5000)

    def test_fails_unreadable_run(self):
        self.assertEqual(self.rf.run('run-usage', '--run', os.path.join(self.rf.dir, 'none'), '--step', 'OS-11-1', '--embedding', 'OpenAI:x')[0], 1)

    def reembed(self, status='completed', query=None):
        request, response = os.path.join(self.rf.dir, 'r.json'), os.path.join(self.rf.dir, 's.json')
        write(request, json.dumps({'query': query or K.SQL['reembed-run'].replace('{run}', RUN_ID)}))
        write(response, json.dumps([{'run_id': RUN_ID, 'status': status, 'tokens': 777}]))
        return self.rf.run('run-usage', '--step', 'OS-12-2', '--reembed-request', request, '--reembed-response', response, '--embedding', 'Voyage:voyage-4-large')

    def test_reembed_mode(self):
        code, out = self.reembed()
        self.assertEqual(code, 0, out)
        self.assertIn('"basis": "reembed_tokens"', out)
        self.assertEqual(self.reembed(status='running')[0], 1)
        self.assertEqual(self.reembed(query='select 1')[0], 1)


class Bm25Check(RunCase):
    def build(self, ready='1', same=False, items=30, failed=False, exits=('0', '0')):
        many = [dev_item('fl', 'en->en', serial) for serial in range(1, items + 1)]
        control = self.rf.run_dir(os.path.join(self.rf.dir, 'control'), 'f3-lexical', items=many)
        folder = self.rf.run_dir(self.root, 'f4-bm25', items=many)
        if not same:
            traces = rows(os.path.join(folder, 'traces.jsonl'))
            for trace in traces:
                for one in trace['candidates']:
                    one['legs']['lexical:0'] = 20 - one['legs']['lexical:0']
            jsonl(os.path.join(folder, 'traces.jsonl'), traces)
        write(os.path.join(folder, 'process.log'), f'RAG_LEXICAL_SCORING=bm25: tenants with ready lexical statistics: {ready}\n' + ('rag_bm25_search_chunks failed\n' if failed else ''))
        for name, code in zip(('before', 'after'), exits):
            write(os.path.join(folder, f'lexstats-{name}.txt'), f'ready\nexit: {code}\n')
        return self.rf.run('bm25', '--run', folder, '--log', os.path.join(folder, 'process.log'), '--control', control,
                           '--lexstats', os.path.join(folder, 'lexstats-before.txt'), '--lexstats', os.path.join(folder, 'lexstats-after.txt'))

    def test_passes(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)

    def test_fails_statistics_check_not_exit_0(self):
        self.assertEqual(self.build(exits=('0', '1'))[0], 1)

    def test_fails_no_startup_line(self):
        self.assertEqual(self.build(ready='0')[0], 1)

    def test_fails_failed_bm25_call(self):
        self.assertEqual(self.build(failed=True)[0], 1)

    def test_fails_fewer_comparable_items(self):
        self.assertEqual(self.build(items=29)[0], 1)

    def test_fails_ranks_equal_the_control(self):
        self.assertEqual(self.build(same=True)[0], 1)


def index_row(**change):
    row = {'documents': 10, 'chunks': 100, 'chunks_current_ready': 90, 'lexical_min': 2, 'lexical_max': 2, 'legacy_vectors': 90,
           'profile_vectors': 0, 'stats_state': 'none', 'active_profile': 'openai-3-small-1536'}
    row.update(change)
    return row


class IndexState(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    def check(self, before, after, record_extra='', labels=('R before', 'R after'), tenant=TENANT, *extra):
        paths = []
        for name, row in (('before', before), ('after', after)):
            request, response = os.path.join(self.dir, f'{name}.request.json'), os.path.join(self.dir, f'{name}.response.json')
            write(request, json.dumps({'query': K.SQL['index-state'].replace('{tenant}', tenant)}))
            write(response, json.dumps([row]))
            paths += [request, response]
        lines = ''.join(f'{label}: {K.index_line(row)}\n' for label, row in zip(labels, (before, after)))
        record = os.path.join(self.dir, 'site-ladder.md')
        write(record, lines + record_extra)
        return run('index-state', '--before-request', paths[0], '--before-response', paths[1], '--after-request', paths[2],
                   '--after-response', paths[3], '--record', record, *extra)

    def test_passes(self):
        code, out = self.check(index_row(), index_row(), 'G6-5: PASS\n')
        self.assertEqual(code, 0, out)

    def test_fails_request_not_registered(self):
        code, out = self.check(index_row(), index_row(), 'G6-5: PASS\n', ('R before', 'R after'), 'not-a-tenant')
        self.assertEqual(code, 1, out)

    def test_fails_column_changed(self):
        for column in ('chunks', 'documents', 'chunks_current_ready', 'legacy_vectors', 'active_profile', 'profile_vectors'):
            with self.subTest(column=column):
                after = index_row(**{column: 'voyage-4-large-1024' if column == 'active_profile' else 7})
                self.assertEqual(self.check(index_row(), after, 'G6-5: PASS\n')[0], 1)

    def test_fails_two_lexical_versions(self):
        self.assertEqual(self.check(index_row(lexical_max=3), index_row(lexical_max=3), 'G6-5: PASS\n')[0], 1)

    def test_fails_record_line_differs(self):
        code, out = self.check(index_row(), index_row(), 'G6-5: PASS\nR after: 99 chunks, lexical version 2\n')
        self.assertEqual(code, 1, out)

    def test_fails_without_pass_line(self):
        self.assertEqual(self.check(index_row(), index_row())[0], 1)

    def test_stats_state_change_needs_owner_go(self):
        self.assertEqual(self.check(index_row(), index_row(stats_state='ready'), 'G6-5: PASS\n')[0], 1)
        self.assertEqual(self.check(index_row(), index_row(stats_state='ready'), 'G6-5: PASS\nowner go W-11-1: 2026-12-08T10:00\n')[0], 0)

    def test_added_vectors_label(self):
        extra = 'G7-5: PASS\nvectors written (voyage-4-large-1024): 90\n'
        code, out = self.check(index_row(), index_row(profile_vectors=90), extra, ('T before the write', 'T after the write'), TENANT,
                               '--before-label', 'T before the write', '--after-label', 'T after the write', '--pass-label', 'G7-5',
                               '--added-vectors-label', 'vectors written (voyage-4-large-1024)')
        self.assertEqual(code, 0, out)
        code, out = self.check(index_row(), index_row(profile_vectors=91), extra, ('T before the write', 'T after the write'), TENANT,
                               '--before-label', 'T before the write', '--after-label', 'T after the write', '--pass-label', 'G7-5',
                               '--added-vectors-label', 'vectors written (voyage-4-large-1024)')
        self.assertEqual(code, 1, out)

    def test_labels_for_organisation_l(self):
        labels = ('index state of L before the relex', 'index state of L at the end')
        flags = ('--before-label', labels[0], '--after-label', labels[1], '--pass-label', 'G8-16')
        code, out = self.check(index_row(), index_row(), 'G8-16: PASS\n', labels, 'o:' + ORG_L, *flags)
        self.assertEqual(code, 0, out)
        code, out = self.check(index_row(), index_row(stats_state='ready'), 'G8-16: PASS\nowner go W-11-1: 2026-12-08T10:00\n', labels, 'o:' + ORG_L, *flags)
        self.assertEqual(code, 1, out)


class MigrationState(unittest.TestCase):
    def check(self, row, lines=None, query=None):
        with tempfile.TemporaryDirectory() as tmp:
            request, response, record = os.path.join(tmp, 'q.json'), os.path.join(tmp, 'a.json'), os.path.join(tmp, 'r.md')
            write(request, json.dumps({'query': query or K.SQL['newer-migrations']}))
            write(response, json.dumps([row]))
            body = lines if lines is not None else ''.join(f'migration {n}: {"applied" if row[f"m{n}"] else "not applied"}\n' for n in range(1026, 1034))
            write(record, body)
            return run('migration-state', '--request', request, '--response', response, '--record', record)

    def row(self, **change):
        found = {f'm{n}': True for n in range(1026, 1034)}
        found.update(change)
        return found

    def test_passes(self):
        self.assertEqual(self.check(self.row(m1026=False, m1033=False))[0], 0)

    def test_fails_request_not_registered(self):
        self.assertEqual(self.check(self.row(), query='select true')[0], 1)

    def test_fails_missing_line(self):
        self.assertEqual(self.check(self.row(), lines='migration 1026: applied\n')[0], 1)

    def test_fails_line_differs(self):
        body = ''.join(f'migration {n}: applied\n' for n in range(1026, 1034))
        self.assertEqual(self.check(self.row(m1027=False), lines=body)[0], 1)

    def test_fails_1028_to_1031_not_applied(self):
        for number_ in (1028, 1029, 1030, 1031):
            with self.subTest(number=number_):
                self.assertEqual(self.check(self.row(**{f'm{number_}': False}))[0], 1)


class ProbeA(RunCase):
    def probe(self, said, traces=5, empty=False):
        items = [dev_item('fl', 'en->en', serial) for serial in range(1, traces + 1)]
        folder = self.rf.run_dir(self.root, 'f0-default', items=items)
        if empty:
            jsonl(os.path.join(folder, 'traces.jsonl'), [dict(t, candidates=[]) for t in rows(os.path.join(folder, 'traces.jsonl'))])
        record = self.rf.record('site-ladder.md', f'Reference A probe: {said}\n')
        return self.rf.run('probe-a', '--run', folder, '--log', os.path.join(folder, 'process.log'), '--record', record, '--min', '5')

    def test_served(self):
        self.assertEqual(self.probe('served')[0], 0)

    def test_not_servable(self):
        self.assertEqual(self.probe('not servable on R (no candidate)', empty=True)[0], 0)
        self.assertEqual(self.probe('not servable on R (too few traces)', traces=4)[0], 0)

    def test_fails_served_without_its_traces(self):
        self.assertEqual(self.probe('served', traces=4)[0], 1)
        self.assertEqual(self.probe('served', empty=True)[0], 1)

    def test_fails_not_servable_when_served(self):
        self.assertEqual(self.probe('not servable on R (no candidate)')[0], 1)
        self.assertEqual(self.probe('not servable on R', empty=True)[0], 1)


class Subset(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dev = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), tracer_dev())
        self.chosen, complete = K.g6_subset(tracer_dev())
        self.assertTrue(complete)

    def tearDown(self):
        self.tmp.cleanup()

    def check(self, chosen, label_hash=None):
        path = jsonl(os.path.join(self.tmp.name, 'subset-20.jsonl'), chosen)
        record = os.path.join(self.tmp.name, 'site-ladder.md')
        write(record, f'tracer subset sha256: {label_hash or file_sha(path)}\n')
        return run('subset', '--file', path, '--of', self.dev, '--strata', 'g6', '--record', record, '--label', 'tracer subset sha256')

    def test_passes(self):
        self.assertEqual(len(self.chosen), 20)
        self.assertEqual(sum(1 for item in self.chosen if item['answerable']), 15)
        self.assertEqual({item['language'] for item in self.chosen if not item['answerable']}, set(LANGS))
        code, out = self.check(self.chosen)
        self.assertEqual(code, 0, out)

    def test_fails_not_20_lines(self):
        self.assertEqual(self.check(self.chosen[:19])[0], 1)

    def test_fails_line_not_of_the_dev_file(self):
        changed = [dict(self.chosen[0], question='Another invented question?')] + self.chosen[1:]
        self.assertEqual(self.check(changed)[0], 1)

    def test_fails_other_composition(self):
        others = [item for item in tracer_dev() if item not in self.chosen]
        swapped = [next(item for item in others if item['id'].split('-')[1] == self.chosen[0]['id'].split('-')[1] and item['language'] == self.chosen[0]['language'])] + self.chosen[1:]
        self.assertEqual(self.check(swapped)[0], 1)

    def test_fails_hash(self):
        self.assertEqual(self.check(self.chosen, label_hash='0' * 64)[0], 1)


class RankSource(RunCase):
    def tracer(self, served_refused=True, twin_refused=False, twin_kept=10, candidates=12, kept_order=True):
        served = self.rf.run_dir(self.root, 'f2-v2-dense')
        twin = self.rf.run_dir(self.root, 'f2-v2-dense-twin', kept=twin_kept)
        traces = rows(os.path.join(served, 'traces.jsonl'))
        traces[0]['refused'] = served_refused
        traces[0]['kept'] = []
        for trace in traces:
            trace['candidates'] = trace['candidates'][:candidates]
            if not kept_order and not trace['refused']:
                trace['kept'] = list(reversed(trace['kept']))
        jsonl(os.path.join(served, 'traces.jsonl'), traces)
        if twin_refused:
            twins = rows(os.path.join(twin, 'traces.jsonl'))
            twins[0]['refused'] = True
            jsonl(os.path.join(twin, 'traces.jsonl'), twins)
        return served, twin

    def check(self, lines):
        record = self.rf.record('site-ladder.md', lines)
        return self.rf.run('rank-source', '--served', os.path.join(self.root, 'f2-v2-dense'), '--twin', os.path.join(self.root, 'f2-v2-dense-twin'), '--record', record)

    def test_twin_kept(self):
        self.tracer()
        code, out = self.check('refusal-stage switch: removes the refusal decision\ntwin kept depth: full\nrank source: twin-kept\n')
        self.assertEqual(code, 0, out)

    def test_candidates(self):
        self.tracer(twin_refused=True)
        code, out = self.check('refusal-stage switch: does not remove the refusal decision\ntwin kept depth: full\nrank source: candidates\n')
        self.assertEqual(code, 0, out)

    def test_fails_record_line_differs(self):
        self.tracer()
        self.assertEqual(self.check('refusal-stage switch: removes the refusal decision\ntwin kept depth: short\nrank source: twin-kept\n')[0], 1)

    def short_twin(self, twin, count=9):
        twins = rows(os.path.join(twin, 'traces.jsonl'))
        for trace in twins:
            trace['candidates'] = trace['candidates'][:count]
        jsonl(os.path.join(twin, 'traces.jsonl'), twins)

    def test_fails_neither_proof(self):
        _, twin = self.tracer(twin_refused=True, candidates=9)
        self.short_twin(twin)
        self.assertIn('no rank source', self.check('rank source: candidates\n')[1])
        self.tracer(twin_refused=True, kept_order=False)
        self.assertEqual(self.check('refusal-stage switch: does not remove the refusal decision\ntwin kept depth: full\nrank source: candidates\n')[0], 1)

    def test_twin_candidates(self):
        """Amendment 11: the twin refuses as served and the served candidates stop at 8; the twin's 12 candidates hold its kept list."""
        self.tracer(twin_refused=True, candidates=8)
        n = len(self.rf.items)
        lines = ('refusal-stage switch: does not remove the refusal decision\ntwin kept depth: full\nrank source: twin-candidates\n'
                 f'twin and served refusal decisions equal: {n} of {n}\ntwin and served rank lists equal on the served depth: {n} of {n}\n')
        code, out = self.check(lines)
        self.assertEqual(code, 0, out)
        self.assertIn('rank source: twin-candidates', out)

    def test_twin_candidates_needs_its_two_report_lines(self):
        self.tracer(twin_refused=True, candidates=8)
        code, out = self.check('refusal-stage switch: does not remove the refusal decision\ntwin kept depth: full\nrank source: twin-candidates\n')
        self.assertEqual(code, 1, out)
        self.assertIn('twin and served refusal decisions equal', out)

    def test_fails_when_the_twin_candidates_are_short(self):
        served, twin = self.tracer(twin_refused=True, candidates=8)
        twins = rows(os.path.join(twin, 'traces.jsonl'))
        for trace in twins:
            trace['candidates'] = trace['candidates'][:9]
        jsonl(os.path.join(twin, 'traces.jsonl'), twins)
        self.assertIn('no rank source', self.check('rank source: twin-candidates\n')[1])

    def test_rank_list_per_mode(self):
        trace = {'kept': [{'chunk_id': 'k1'}], 'candidates': [{'chunk_id': f'c{i}'} for i in range(1, 13)]}
        twin = os.path.join(self.root, 'f2-v2-dense-twin')
        arm = os.path.join(self.root, 'f2-v2-dense')
        self.assertEqual(K.rank_list(trace, twin, 'twin-kept'), ['k1'])
        self.assertEqual(K.rank_list(trace, twin, 'twin-candidates'), [f'c{i}' for i in range(1, 11)])
        self.assertEqual(K.rank_list(trace, arm, 'candidates'), [f'c{i}' for i in range(1, 11)])
        self.assertEqual(K.rank_list(trace, twin), ['k1'])
        self.assertEqual(K.rank_list(trace, arm), [f'c{i}' for i in range(1, 11)])

    def test_fails_no_refused_trace(self):
        self.tracer(served_refused=False)
        self.assertIn('no trace of the served tracer run is refused', self.check('rank source: candidates\n')[1])


class TracerParity(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.items = [dev_item('fl', 'en->en', serial) for serial in range(1, 16)] + [dev_item('n1', 'en', 16)]
        self.dev = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.items)

    def tearDown(self):
        self.tmp.cleanup()

    def check(self, hits, ranks, said, minimum='13', mode='twin-kept', report=None, join=None):
        run_name = 'f2-v2-dense-twin' if mode == 'twin-kept' else 'f2-v2-dense'
        per_item = jsonl(os.path.join(self.tmp.name, 'per-item.jsonl'), [{'run': run_name, 'arm': 'f2-v2-dense', 'item_id': item['id'], 'answerable': item['answerable'],
                                                                         'hit10': hit, 'refused': False} for item, hit in zip(self.items, hits + [False])])
        rank_file = jsonl(os.path.join(self.tmp.name, 'ranks.jsonl'), [{'item_id': item_id, 'answerable': True, 'gold_rank': rank} for item_id, rank in ranks])
        record = os.path.join(self.tmp.name, 'site-ladder.md')
        write(record, f'rank source: {mode}\ntracer parity: {said}\n' + (f'document-name join: {join}\n' if join else ''))
        extra = ['--report', report] if report else []
        return run('tracer-parity', '--per-item', per_item, '--ranks', rank_file, '--items', self.dev, '--min', minimum, '--record', record, *extra)

    def ranks(self, hits=15):
        return [(item['id'], 3 if index < hits else None) for index, item in enumerate(self.items[:15])]

    def test_passes(self):
        code, out = self.check([True] * 14 + [False], self.ranks(14), '15 of 15')
        self.assertEqual(code, 0, out)

    def test_fails_rank_id_not_of_the_dev_file(self):
        self.assertEqual(self.check([True] * 15, self.ranks() + [('fn1-fl-enen-m-9999-ff', 1)], '15 of 15')[0], 1)

    def test_fails_line_differs(self):
        self.assertEqual(self.check([True] * 15, self.ranks(), '14 of 15')[0], 1)

    def test_fails_fewer_than_min(self):
        self.assertEqual(self.check([True] * 12 + [False] * 3, self.ranks(), '12 of 15')[0], 1)

    def test_fails_no_hit(self):
        self.assertEqual(self.check([False] * 15, self.ranks(0), '15 of 15', minimum='13')[0], 1)

    def test_document_name_join(self):
        report = os.path.join(self.tmp.name, 'report.json')
        write(report, json.dumps({'items': [{'item_id': item['id'], 'recall_at_10': 1.0} for item in self.items[:15]]}))
        self.assertEqual(self.check([True] * 15, self.ranks(), '15 of 15', report=report, join='works (15 of 15)')[0], 0)
        self.assertEqual(self.check([True] * 15, self.ranks(), '15 of 15', report=report, join='broken (0 of 15)')[0], 1)
        write(report, json.dumps({'other': []}))
        self.assertEqual(self.check([True] * 15, self.ranks(), '15 of 15', report=report, join='not read (no report.json)')[0], 0)


class LadderArms(RunCase):
    def build(self, lines, runs=('f2-v2-dense', 'f2r-legacy-rule', 'f3-lexical', 'f5l-local-rerank'), prices='- price E-04 Voyage rerank-3 tokens: 0.00000005\n'):
        root = os.path.join(self.rf.dir, 'ladder')
        for name in runs:
            self.rf.run_dir(root, name)
        record = self.rf.record('site-ladder.md', 'rank source: candidates\n' + lines)
        price_file = self.rf.record('prices-11-11.md', prices)
        return self.rf.run('ladder-arms', '--record', record, '--prices', price_file, '--runs-under', root)

    BASE = ('f4-bm25: not run (owner decision 18 (b))\ndecision 18: (b) [owner]\n'
            'hosted rerank arms: not run (cap not approved)\ndecision 4 (site-rerank): not approved [owner]\n'
            'f5v-voyage-rerank: not run (cap not approved)\nf5vf-voyage-lite: not run (cap not approved)\nf5vd-voyage-rerank-dense: not run (cap not approved)\n')

    def test_passes(self):
        code, out = self.build(self.BASE)
        self.assertEqual(code, 0, out)

    def test_fails_arm_with_neither(self):
        self.assertEqual(self.build(self.BASE.replace('f5vd-voyage-rerank-dense: not run (cap not approved)\n', ''))[0], 1)

    def test_fails_reading_without_its_cause(self):
        self.assertEqual(self.build(self.BASE.replace('decision 18: (b) [owner]\n', 'decision 18: (a) [owner]\n'))[0], 1)
        self.assertEqual(self.build(self.BASE.replace('not approved [owner]', 'approved [owner]'))[0], 1)

    def test_fails_both_run_and_reading(self):
        self.assertEqual(self.build(self.BASE + 'f3-lexical: not run (cap)\n')[0], 1)

    def test_fails_lexical_arms_reading(self):
        lines = 'lexical arms: not run (lexical version of R)\n' + ''.join(f'{arm}: not run (lexical version of R)\n' for arm in K.G6_LEXICAL) + 'f5vd-voyage-rerank-dense: not run (cap)\n'
        self.assertEqual(self.build(lines, runs=('f2-v2-dense', 'f2r-legacy-rule'))[0], 0)
        self.assertEqual(self.build(lines.replace('f4-bm25: not run (lexical version of R)', 'f4-bm25: not run (cap)'), runs=('f2-v2-dense', 'f2r-legacy-rule'))[0], 1)

    def test_no_price_line_needs_its_absence(self):
        lines = self.BASE.replace('(cap not approved)', '(no price line)').replace('decision 4 (site-rerank): not approved [owner]\n', '')
        self.assertEqual(self.build(lines, prices='- price E-02 OpenAI text-embedding-3-small tokens: 0.00000002\n')[0], 0)
        self.assertEqual(self.build(lines)[0], 1)


class LadderNotRun(RunCase):
    def check(self, body):
        return self.rf.run('ladder-not-run', '--record', self.rf.record('site-ladder.md', body))

    def test_passes(self):
        self.assertEqual(self.check('site ladder: not run (owner decision 17)\ndecision 17: reject [owner]\n')[0], 0)
        self.assertEqual(self.check('site ladder: not run (cap not approved)\ndecision 4 (site-ladder): not approved [owner]\n')[0], 0)
        self.assertEqual(self.check('site ladder: not run (owner decision 11)\negress E-01: not allowed\n')[0], 0)

    def test_fails_without_the_line(self):
        self.assertEqual(self.check('decision 17: reject\n')[0], 1)

    def test_fails_reason_without_its_cause(self):
        self.assertEqual(self.check('site ladder: not run (owner decision 17)\ndecision 17: approve\n')[0], 1)
        self.assertEqual(self.check('site ladder: not run (cap not approved)\ndecision 4 (site-ladder): approved\n')[0], 1)
        self.assertEqual(self.check('site ladder: not run (owner decision 11)\negress E-01: allowed\negress E-02: allowed\n')[0], 1)

    def test_fails_beside_a_start_line_or_a_run(self):
        base = 'site ladder: not run (owner decision 17)\ndecision 17: reject\n'
        self.assertEqual(self.check(base + 'step OS-11-1 started by the session: 2026-12-08T10:00\n')[0], 1)
        self.rf.run_dir(os.path.join(self.rf.fx.root, K_PRIV, 'site-ladder', 'runs', 'tracer'), 'f2-v2-dense')
        self.assertEqual(self.check(base)[0], 1)


K_PRIV = 'eval/golden/private/finance'


class Logged(unittest.TestCase):
    def check(self, body, *flags):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, 'out.txt')
            write(path, body)
            return run('logged', '--file', path, *flags)[0]

    def test_passes(self):
        self.assertEqual(self.check('tenants ready: 1\nexit: 0\n', '--need', 'tenants ready', '--absent', 'error'), 0)
        self.assertEqual(self.check('x\nexit: 2\n', '--exit', '0', '--exit', '2'), 0)

    def test_fails_last_line_not_exit(self):
        self.assertEqual(self.check('exit: 0\nmore\n'), 1)

    def test_fails_exit_code(self):
        self.assertEqual(self.check('x\nexit: 1\n'), 1)

    def test_fails_needed_text_missing(self):
        self.assertEqual(self.check('x\nexit: 0\n', '--need', 'tenants ready'), 1)

    def test_fails_absent_text_present(self):
        self.assertEqual(self.check('error here\nexit: 0\n', '--absent', 'error'), 1)


def readings_dev():
    items, serial = [], 1
    for cell, count in (('zh->zh', 35), ('en->en', 35), ('it->it', 35), ('zh->en', 2), ('zh->it', 2), ('en->zh', 2), ('en->it', 2), ('it->zh', 2), ('it->en', 2)):
        for _ in range(count):
            items.append(dev_item('fl' if cell in SAME_CELLS else 'xf', cell, serial))
            serial += 1
    for code in LANGS:
        items.append(dev_item('n1', code, serial))
        serial += 1
    return items


def interval(word):
    return {'better': {'mean': 0.05, 'low': 0.01, 'high': 0.09}, 'worse': {'mean': -0.05, 'low': -0.09, 'high': -0.01},
            'none': {'mean': 0.0, 'low': -0.02, 'high': 0.02}}[word]


class ReadingsCase(unittest.TestCase):
    """A results file, per-item rows and a record built from one spec: per arm its hit rate and its paired words."""
    SPEC = {'f2-v2-dense': (0.50, {}, {}), 'f3-lexical': (0.70, {'all': 'better'}, {}),
            'f5l-local-rerank': (0.75, {'all': 'better'}, {'all': 'none'})}

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dev = readings_dev()
        self.dev_file = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.dev)

    def tearDown(self):
        self.tmp.cleanup()

    def build(self, spec=None, statuses=None, mode='candidates', repeat=True, ties=None, extra_lines='', drop=(), results_change=None, pairs=None):
        spec = spec or self.SPEC
        answerable = [item for item in self.dev if item['answerable']]
        rows_, arms = [], []
        sizes = K.set_sizes({cell: sum(1 for item in answerable if K.item_cell(item) == cell) for cell in CELLS})

        def hits(rate, salt=0):
            return {item['id']: ((index + salt) % 100) < rate * 100 for index, item in enumerate(answerable)}
        for name in K.G6_ARMS:
            status = (statuses or {}).get(name, 'run' if name in spec else 'not run (cap)')
            arm = {'name': name, 'kind': K.G6_ARMS[name][1], 'paid': name in K.G6_HOSTED, 'base': K.G6_ARMS[name][0], 'status': status, 'sets': {}}
            if status == 'run':
                rate, against_ref, against_base = spec[name]
                run_name = name + ('-twin' if mode == 'twin-kept' and name != 'f2r-legacy-rule' else '')
                got = hits(rate)
                for item in self.dev:
                    rows_.append({'run': run_name, 'arm': name, 'item_id': item['id'], 'answerable': item['answerable'], 'hit10': got.get(item['id'], False),
                                  'hit5': False, 'rr': 0.5 if got.get(item['id']) else 0.0, 'refused': False})
                for set_name in POOLED + CELLS:
                    chosen = [item for item in answerable if K.in_set(item, set_name)]
                    found = {'n': sizes[set_name], 'mean': {'recall_at_10': sum(got[item['id']] for item in chosen) / len(chosen)}}
                    found['diff'] = {'recall_at_10': interval(against_ref.get(set_name, 'none'))}
                    found['diff_base'] = {'recall_at_10': interval(against_base.get(set_name, against_ref.get(set_name, 'none')))}
                    arm['sets'][set_name] = found
            arms.append(arm)
        if repeat:
            ref_run = 'f2-v2-dense' + ('-twin' if mode == 'twin-kept' else '')
            rows_ += [dict(row, run=ref_run + '.repeat') for row in rows_ if row['run'] == ref_run]
        results = {'rules': 'g6', 'seed': 20261128, 'resamples': 10000, 'metric': 'recall_at_10', 'rank_source': mode, 'reference': 'f2-v2-dense',
                   'sets': sizes, 'arms': arms, 'pairs': pairs or [],
                   'ties': ties if ties is not None else {'f3-lexical': {'diff': {'recall_at_10': interval('none')}}}}
        if results_change:
            results_change(results)
        results_path = os.path.join(self.tmp.name, 'results.json')
        write(results_path, json.dumps(results))
        per_item = jsonl(os.path.join(self.tmp.name, 'per-item.jsonl'), rows_)
        self.paths = (results_path, per_item)
        record = os.path.join(self.tmp.name, 'site-ladder.md')
        write(record, f'rank source: {mode}\n')
        code, out = run('readings', '--rules', 'g6', '--results', results_path, '--per-item', per_item, '--items', self.dev_file, '--record', record)
        expected = [line for line in out.splitlines() if ': ' in line and not line.startswith(('FAIL', '  ', 'ok '))]
        expected += [line for line in out.splitlines() if line == 'rerank on the BM25 pool: candidate arm for plan 11-14']
        body = f'rank source: {mode}\n' + ''.join(line + '\n' for line in expected if not any(line.startswith(one) for one in drop)) + extra_lines
        write(record, body)
        self.record = record
        return run('readings', '--rules', 'g6', '--results', results_path, '--per-item', per_item, '--items', self.dev_file, '--record', record)

    def line(self, label):
        with open(self.record, encoding='utf-8') as handle:
            found = [line for line in handle.read().splitlines() if line.startswith(label + ':')]
        return found[-1] if found else None


class ReadingsG6(ReadingsCase):
    def test_passes_on_its_own_lines(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('leader'), 'leader: f3-lexical (rule G6-11 step c)')

    def test_leader_rule_steps_b_and_c(self):
        spec = {'f2-v2-dense': (0.50, {}, {}), 'f3-lexical': (0.70, {'all': 'better'}, {}), 'f5l-local-rerank': (0.80, {'all': 'better'}, {'all': 'better'})}
        code, out = self.build(spec, ties={'f3-lexical': {'diff': {'recall_at_10': interval('worse')}}})
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('leader'), 'leader: f5l-local-rerank (rule G6-11 step b)')
        code, out = self.build(spec, ties={'f3-lexical': {'diff': {'recall_at_10': interval('none')}}})
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('leader'), 'leader: f3-lexical (rule G6-11 step c)')
        code, out = self.build({'f2-v2-dense': (0.50, {}, {}), 'f3-lexical': (0.50, {}, {})})
        self.assertEqual(self.line('leader'), 'leader: f2-v2-dense (no arm kept)')

    def test_mixed_arm_not_kept(self):
        spec = {'f2-v2-dense': (0.50, {}, {}), 'f3-lexical': (0.70, {'all': 'better', 'same': 'better', 'cross': 'worse'}, {})}
        dev = self.dev
        self.dev = [dict(item) for item in dev]
        code, out = self.build(spec)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('G6-11 f3-lexical'), None)  # cross holds 12 items: not read, so not mixed
        self.dev = readings_dev() + [dev_item('xf', 'zh->en', 500 + n) for n in range(30)]
        self.dev_file = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.dev)
        code, out = self.build(spec)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('G6-11 f3-lexical'), 'G6-11 f3-lexical: mixed (same better, cross worse)')
        self.assertEqual(self.line('leader'), 'leader: f2-v2-dense (no arm kept)')

    def test_noise_lines(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('items whose hit at 10 changed'), 'items whose hit at 10 changed: 0 of 117')
        self.assertEqual(self.line('run-to-run difference (recall_at_10, all)'), 'run-to-run difference (recall_at_10, all): 0.0000')
        code, out = self.build(repeat=False)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('noise'), 'noise: not measured (second run not accepted)')
        code, out = self.build(drop=('items whose hit at 10 changed',))
        self.assertEqual(code, 1, out)

    def test_parity_full_below_090_fails(self):
        code, out = self.build()
        ref = [row for row in rows(self.paths[1]) if row['run'] == 'f2-v2-dense' and row['answerable']]
        ranks = jsonl(os.path.join(self.tmp.name, 'ranks.jsonl'), [{'item_id': row['item_id'], 'answerable': True, 'gold_rank': 2 if row['hit10'] else None} for row in ref])
        with open(self.record, 'a', encoding='utf-8') as handle:
            handle.write(f'parity with arm 0 (full): {len(ref)} of {len(ref)}\n')
        args = ('readings', '--rules', 'g6', '--results', self.paths[0], '--per-item', self.paths[1], '--items', self.dev_file, '--record', self.record, '--ranks', ranks)
        code, out = run(*args)
        self.assertEqual(code, 0, out)
        jsonl(ranks, [{'item_id': row['item_id'], 'answerable': True, 'gold_rank': None if row['hit10'] else 2} for row in ref])
        code, out = run(*args)
        self.assertEqual(code, 1, out)
        self.assertIn('below 0.90', out)

    def test_cell_below_30_lines(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        with open(self.record, encoding='utf-8') as handle:
            body = handle.read()
        for cell in PAIR_CELLS:
            self.assertIn(f'not read (cell below 30): {cell}', body)
        self.assertIn('not read (cell below 30): cross', body)
        self.assertEqual(self.build(drop=('not read (cell below 30): zh->en',))[0], 1)
        self.assertEqual(self.build(extra_lines='not read (cell below 30): en->en\n')[0], 1)

    def test_fixed_lines_g6_13_g6_14_g6_16_required(self):
        for label in ('G6-13', 'no activation', 'G6-16'):
            with self.subTest(label=label):
                self.assertEqual(self.build(drop=(label + ':',))[0], 1)

    def test_g6_17_candidate_lines(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('lexical rung'), 'lexical rung: f3-lexical')
        self.assertEqual(self.line('rerank base'), 'rerank base: f3-lexical')
        self.assertEqual(self.line('base for embedding arms'), 'base for embedding arms: f2-v2-dense and f3-lexical')
        self.assertEqual(self.line('base for terminology arms'), 'base for terminology arms: f3-lexical')
        self.assertEqual(self.line('reranker candidates'), 'reranker candidates: none')
        spec = dict(self.SPEC, **{'f4-bm25': (0.72, {'all': 'better'}, {'all': 'better'})})
        code, out = self.build(spec)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('lexical rung'), 'lexical rung: f4-bm25')
        self.assertIn('rerank on the BM25 pool: candidate arm for plan 11-14', open(self.record).read())
        self.assertEqual(self.build(spec, drop=('rerank on the BM25 pool',))[0], 1)
        self.assertEqual(self.build(drop=('base for translation arms',))[0], 1)

    def test_seed_resamples_metric_rank_source(self):
        for key, wrong in (('seed', 20261123), ('resamples', 1000), ('metric', 'recall'), ('rank_source', 'twin-kept')):
            with self.subTest(key=key):
                code, out = self.build(results_change=lambda results, k=key, w=wrong: results.update({k: w}))
                self.assertEqual(code, 1, out)

    def test_fails_set_sizes_or_arm_outside_g6_8(self):
        self.assertEqual(self.build(results_change=lambda results: results['sets'].update({'all': 1}))[0], 1)
        self.assertEqual(self.build(results_change=lambda results: results['arms'].append({'name': 'f9-extra', 'status': 'run'}))[0], 1)
        self.assertEqual(self.build(results_change=lambda results: results['arms'][2].update({'status': 'not run (because)'}))[0], 1)

    def test_fails_means_differ_from_rows(self):
        def shift(results):
            results['arms'][2]['sets']['all']['mean']['recall_at_10'] = 0.01
        self.assertEqual(self.build(results_change=shift)[0], 1)

    def test_twin_kept_rows_are_read_from_the_twin_runs(self):
        code, out = self.build(mode='twin-kept')
        self.assertEqual(code, 0, out)


class LineEqualsLabel(unittest.TestCase):
    def check(self, mine, other_body):
        with tempfile.TemporaryDirectory() as tmp:
            record, other = os.path.join(tmp, 'a.md'), os.path.join(tmp, 'b.md')
            write(record, f'base used: {mine}\n')
            write(other, other_body)
            return run('line', '--record', record, '--label', 'base used', '--equals-label', f'{other}::leader')[0]

    def test_passes(self):
        self.assertEqual(self.check('f3-lexical (rule G6-11 step b)', 'leader: f3-lexical (rule G6-11 step b) [site_score.py]\n'), 0)

    def test_fails_value_differs(self):
        self.assertEqual(self.check('f2-v2-dense (no arm kept)', 'leader: f3-lexical (rule G6-11 step b)\n'), 1)

    def test_fails_other_line_missing(self):
        self.assertEqual(self.check('f3-lexical', 'nothing\n'), 1)


class ReviewNoteThen(unittest.TestCase):
    def note(self, body, *extra, then_record=None):
        with tempfile.TemporaryDirectory() as tmp:
            record, golden = os.path.join(tmp, 'site-ladder.md'), os.path.join(tmp, 'golden.md')
            write(record, body)
            write(golden, f'- `{FIXED_NOTE}`\n')
            flags = list(extra)
            if then_record is not None:
                other = os.path.join(tmp, 'terminology.md')
                write(other, then_record)
                flags += ['--then-record', other]
            return run('review-note', '--record', record, '--golden-record', golden, *flags)[0]

    TABLE = '| a | b |\n|---|---|\n| 1 | 2 |\n'

    def test_then_fixed_line(self):
        fixed = 'G3-5 rejection: high (cv, tv, xt)'
        self.assertEqual(self.note(self.TABLE + FIXED_NOTE + '\n' + fixed + '\n', '--then', fixed), 0)
        self.assertEqual(self.note(self.TABLE + FIXED_NOTE + '\n', '--then', fixed), 1)
        self.assertEqual(self.note(self.TABLE + fixed + '\n' + FIXED_NOTE + '\n', '--then', fixed), 1)

    def test_then_label_from_record(self):
        body = self.TABLE + FIXED_NOTE + '\nterminology review: machine read by claude-opus-5-5\n'
        self.assertEqual(self.note(body, '--then-label', 'terminology review', then_record='terminology review: machine read by claude-opus-5-5 [x]\n'), 0)
        self.assertEqual(self.note(body, '--then-label', 'terminology review', then_record='terminology review: machine read by claude-fable-5-2\n'), 1)
        self.assertEqual(self.note(body, '--then-label', 'terminology review'), 1)
        self.assertEqual(self.note(body, '--then', 'x', '--then-label', 'terminology review', then_record='terminology review: y\n'), 1)

    def test_without_then_unchanged(self):
        self.assertEqual(self.note(self.TABLE + FIXED_NOTE + '\n'), 0)
        self.assertEqual(self.note(self.TABLE + 'other\n'), 1)


# ---------------------------------------------------------------- group G7: embedding candidates, the binding, site settings (Amendment 5, plan 11-24, task 1)

MIB = 1024 * 1024
ACTIVE_PROFILE = 'openai-3-small-1536'
REAL_VARIABLES = os.path.join(REAL_CONFIGS, 'site-variables.json')
HEX64 = re.compile(r'\b[0-9a-f]{64}\b')


def identity_run(root, name, lists, kept_lists=None, extra=None, options=None):
    """A run directory whose traces carry the given candidate lists (and kept lists) per item."""
    folder = os.path.join(root, name)
    traces = []
    for item, chunks in lists.items():
        one = {'item_id': item, 'candidates': [{'chunk_id': chunk, 'rank': index + 1} for index, chunk in enumerate(chunks)],
               'kept': [{'chunk_id': chunk} for chunk in (kept_lists or {}).get(item, chunks[:5])], 'stage_status': {'search': 'ok'}}
        one.update((extra or {}).get(item, {}))
        traces.append(one)
    jsonl(os.path.join(folder, 'traces.jsonl'), traces)
    write(os.path.join(folder, 'run.json'), json.dumps({'item_count': len(traces), 'request_options': dict({'organization_id': ORG}, **(options or {}))}) + '\n')
    return folder


def lists_of(count):
    return {f'item-{n:02d}': [f'chunk-{n}-{k}' for k in range(10)] for n in range(count)}


def changed(lists, *names):
    return {item: (list(reversed(chunks)) if item in names else list(chunks)) for item, chunks in lists.items()}


def sha_text(raw):
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


class G7Case(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.tmp.cleanup()

    def path(self, *parts):
        return os.path.join(self.tmp.name, *parts)

    def rec(self, name, body):
        path = self.path(name)
        write(path, body)
        return path

    def saved(self, stem, name, rows_, **params):
        query = K.SQL[name]
        for key, said in params.items():
            query = query.replace('{' + key + '}', said)
        request, response = self.path(stem + '.request.json'), self.path(stem + '.response.json')
        write(request, json.dumps({'query': query}))
        write(response, json.dumps(rows_))
        return request, response

    @staticmethod
    def printed(out):
        return [line for line in out.splitlines() if ': ' in line and not line.startswith(('FAIL', '  ', 'ok '))]


class RunIdentity(G7Case):
    def setUp(self):
        super().setUp()
        self.mode = self.rec('site-ladder.md', 'rank source: candidates\n')
        self.lists = lists_of(4)
        self.ref = identity_run(self.path('ladder'), 'f2-v2-dense', self.lists)

    def check(self, body, *extra):
        return run('run-identity', '--record', self.rec('site-embedding.md', body), *extra)

    def against(self, lists, *extra):
        folder = identity_run(self.path('before'), 'f2-v2-dense', lists)
        return ('--run', folder, '--reference', self.ref, '--mode-record', self.mode) + extra

    def test_passes_max_differ(self):
        args = self.against(changed(self.lists, 'item-00'), '--max-differ', '1', '--label', 'reference run-to-run (before the write)')
        code, out = self.check('reference run-to-run (before the write): 1 of 4 items differ\n', *args)
        self.assertEqual(code, 0, out)
        self.assertIn('reference run-to-run (before the write): 1 of 4 items differ', out)

    def test_max_differ_label_takes_the_larger(self):
        other = self.rec('other.md', 'reference run-to-run (before the write): 2 of 4 items differ [K run-identity]\n')
        args = self.against(changed(self.lists, 'item-00', 'item-01'), '--max-differ', '1', '--max-differ-label',
                            f'{other}::reference run-to-run (before the write)', '--label', 'reference after the write')
        code, out = self.check('reference after the write: 2 of 4 items equal\n', *args)
        self.assertEqual(code, 0, out)
        write(other, 'reference run-to-run (before the write): 0 of 4 items differ\n')
        self.assertEqual(self.check('reference after the write: 2 of 4 items equal\n', *args)[0], 1)
        write(other, 'reference run-to-run (before the write): not measured (no second reference run)\n')
        self.assertEqual(self.check('reference after the write: 2 of 4 items equal\n', *args)[0], 1)

    def test_fails_different_item_sets(self):
        fewer = dict(list(self.lists.items())[:3])
        code, out = self.check('x: 0 of 3 items differ\n', *self.against(fewer, '--max-differ', '3', '--label', 'x'))
        self.assertEqual(code, 1, out)
        self.assertIn('item sets', out)

    def test_fails_more_differing_than_allowed(self):
        args = self.against(changed(self.lists, 'item-00', 'item-01'), '--max-differ', '1', '--label', 'x')
        self.assertEqual(self.check('x: 2 of 4 items differ\n', *args)[0], 1)

    def test_fails_any_difference_under_all(self):
        args = self.against(changed(self.lists, 'item-00'), '--all', '--label', 'G7-2 switch control')
        self.assertEqual(self.check('G7-2 switch control: 3 of 4 items equal\n', *args)[0], 1)
        args = self.against(dict(self.lists), '--all', '--label', 'G7-2 switch control')
        self.assertEqual(self.check('G7-2 switch control: 4 of 4 items equal\n', *args)[0], 0)

    def test_empty_fails_on_search_error(self):
        empty = {item: [] for item in self.lists}
        folder = identity_run(self.path('empty'), 'f6-v2-dense-profiles', empty)
        body = 'G7-2 empty serve (qwen3-8b-1024): 4 of 4 items empty\n'
        args = ('--run', folder, '--empty', '--label', 'G7-2 empty serve (qwen3-8b-1024)')
        self.assertEqual(self.check(body, *args)[0], 0)
        identity_run(self.path('empty'), 'f6-v2-dense-profiles', empty, extra={'item-01': {'stage_status': {'search': 'error'}}})
        code, out = self.check(body, *args)
        self.assertEqual(code, 1, out)
        self.assertIn('error', out)
        identity_run(self.path('empty'), 'f6-v2-dense-profiles', dict(empty, **{'item-02': ['chunk-x']}))
        self.assertEqual(self.check(body, *args)[0], 1)

    def test_fails_wrong_or_missing_line(self):
        args = self.against(changed(self.lists, 'item-00'), '--max-differ', '1', '--label', 'x')
        self.assertEqual(self.check('x: 0 of 4 items differ\n', *args)[0], 1)
        self.assertEqual(self.check('', *args)[0], 1)

    def test_allow_missing_run_reads_not_measured(self):
        args = ('--run', self.path('ladder', 'f2-v2-dense.repeat'), '--reference', self.ref, '--mode-record', self.mode, '--max-differ', '36',
                '--label', 'reference run-to-run (ladder)')
        self.assertEqual(self.check('reference run-to-run (ladder): not measured (no second reference run)\n', *args, '--allow-missing-run')[0], 0)
        self.assertEqual(self.check('reference run-to-run (ladder): 0 of 4 items differ\n', *args, '--allow-missing-run')[0], 1)
        self.assertEqual(self.check('reference run-to-run (ladder): not measured (no second reference run)\n', *args)[0], 1)

    def test_reference_under_picks_the_twin_under_twin_kept(self):
        root = self.path('tracer')
        identity_run(root, 'f2-v2-dense', changed(self.lists, 'item-00', 'item-01'))
        identity_run(root, 'f2-v2-dense-twin', {item: [f'other-{k}' for k in range(12)] for item in self.lists}, kept_lists=self.lists)
        switch = identity_run(self.path('switch'), 'f6-v2-dense-profiles', self.lists)
        body = 'G7-2 switch control: 4 of 4 items equal\n'
        args = ('--run', switch, '--reference-under', root, '--reference-arm', 'f2-v2-dense', '--all', '--label', 'G7-2 switch control')
        twin_mode = self.rec('twin.md', 'rank source: twin-kept\n')
        code, out = self.check(body, *args, '--mode-record', twin_mode)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.check(body, *args, '--mode-record', self.mode)[0], 1)

    def test_fails_without_reference_or_mode_record(self):
        folder = identity_run(self.path('before'), 'f2-v2-dense', self.lists)
        self.assertEqual(self.check('x: 0 of 4 items differ\n', '--run', folder, '--max-differ', '1', '--label', 'x', '--mode-record', self.mode)[0], 1)
        self.assertEqual(self.check('x: 0 of 4 items differ\n', '--run', folder, '--reference', self.ref, '--max-differ', '1', '--label', 'x')[0], 1)


class Registry(G7Case):
    def check(self, row):
        request, response = self.saved('registry', 'profile-registry', [row])
        return run('registry', '--request', request, '--response', response)

    def row(self, **change):
        return dict({'active_profile': ACTIVE_PROFILE, 'backfilling_profiles': 0, 'active_bindings': 0, 'backfilling_bindings': 0}, **change)

    def test_passes(self):
        code, out = self.check(self.row())
        self.assertEqual(code, 0, out)

    def test_fails_request_not_registered(self):
        request, response = self.saved('registry', 'profile-registry', [self.row()])
        write(request, json.dumps({'query': 'select 1'}))
        self.assertEqual(run('registry', '--request', request, '--response', response)[0], 1)

    def test_fails_active_profile(self):
        self.assertEqual(self.check(self.row(active_profile='voyage-4-large-1024'))[0], 1)

    def test_fails_count_not_zero(self):
        for column in ('backfilling_profiles', 'active_bindings', 'backfilling_bindings'):
            with self.subTest(column=column):
                self.assertEqual(self.check(self.row(**{column: 1}))[0], 1)


class Storage(G7Case):
    FIRST, SECOND = 'voyage-4-large-1024', 'qwen3-8b-1024'

    def entry(self, profile, before_bytes, after_bytes=None, missing=100000, written=None):
        stem = profile.split('-')[0]
        one = {'profile': profile, 'dims': 1024}
        one['db_size_request'], one['db_size_response'] = self.saved(stem + '-db-before', 'db-size', [{'bytes': before_bytes}])
        one['vectors_request'], one['vectors_response'] = self.saved(stem + '-vec-before', 'profile-vectors',
                                                                    [{'profile_id': profile, 'vectors': 0, 'chunks_current_ready': missing, 'missing': missing}],
                                                                    tenant=TENANT, profile=profile)
        if after_bytes is not None:
            one['db_size_after_request'], one['db_size_after_response'] = self.saved(stem + '-db-after', 'db-size', [{'bytes': after_bytes}])
            one['vectors_after_request'], one['vectors_after_response'] = self.saved(
                stem + '-vec-after', 'profile-vectors', [{'profile_id': profile, 'vectors': written or missing, 'chunks_current_ready': missing, 'missing': 0}],
                tenant=TENANT, profile=profile)
        return one

    def plan(self, *entries):
        path = self.path('storage.json')
        write(path, json.dumps(list(entries)))
        return path

    def run_twice(self, plan, tenant='R', drop=(), change=None):
        record = self.rec('site-embedding.md', f'measured tenant: {tenant} [owner]\n')
        code, out = run('storage', '--plan', plan, '--record', record)
        lines = [line for line in self.printed(out) if not line.startswith(drop)]
        if change:
            lines = [change(line) for line in lines]
        write(record, f'measured tenant: {tenant} [owner]\n' + ''.join(line + '\n' for line in lines))
        return run('storage', '--plan', plan, '--record', record)

    def written_first(self):
        return self.entry(self.FIRST, 1000 * MIB, 1000 * MIB + 100000 * 9000)

    def test_projection_with_reserve_for_r_and_l(self):
        plan = self.plan(self.entry(self.FIRST, 1000 * MIB))
        code, out = self.run_twice(plan, 'R', drop=(self.FIRST + ':',))
        self.assertIn(f'storage projection ({self.FIRST}): 3281 of 4096', out)
        self.assertEqual(code, 0, out)
        code, out = self.run_twice(plan, 'L', drop=(self.FIRST + ':',))
        self.assertIn(f'storage projection ({self.FIRST}): 1781 of 4096', out)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.run_twice(plan, 'T')[0], 1)

    def test_written_profile_lines_and_factor_on_the_second(self):
        plan = self.plan(self.written_first(), self.entry(self.SECOND, 1000 * MIB + 100000 * 9000))
        code, out = self.run_twice(plan, 'L')
        self.assertEqual(code, 0, out)
        self.assertIn(f'bytes per vector row ({self.FIRST}): 9000', out)
        self.assertIn(f'vectors written ({self.FIRST}): 100000 of 100000', out)
        self.assertIn(f'database size after ({self.FIRST}): 1858', out)
        self.assertIn(f'storage projection ({self.SECOND}): 2931 of 4096', out)

    def test_fails_above_without_its_not_embedded_reading(self):
        plan = self.plan(self.written_first(), self.entry(self.SECOND, 1000 * MIB + 100000 * 9000))
        code, out = self.run_twice(plan, 'R')
        self.assertEqual(code, 0, out)
        self.assertIn(f'{self.SECOND}: not embedded (storage projection above the ceiling)', out)
        self.assertEqual(self.run_twice(plan, 'R', drop=(self.SECOND + ':',))[0], 1)

    def test_written_above_ceiling_fails(self):
        plan = self.plan(self.written_first(), self.entry(self.SECOND, 1000 * MIB + 100000 * 9000, 1000 * MIB + 200000 * 9000))
        code, out = self.run_twice(plan, 'R')
        self.assertEqual(code, 1, out)
        self.assertIn('ceiling', out)

    def test_fails_request_not_registered(self):
        one = self.entry(self.FIRST, 1000 * MIB)
        write(one['db_size_request'], json.dumps({'query': 'select 1 as bytes'}))
        self.assertEqual(self.run_twice(self.plan(one), 'L')[0], 1)

    def test_fails_line_differs(self):
        plan = self.plan(self.written_first())
        self.assertEqual(self.run_twice(plan, 'L', change=lambda line: line.replace(': 9000', ': 8192'))[0], 1)
        self.assertEqual(self.run_twice(plan, 'L', drop=('vectors written',))[0], 1)


class ProfileServed(G7Case):
    def setUp(self):
        super().setUp()
        self.lists = lists_of(20)
        self.control = identity_run(self.path('control'), 'f6-v2-dense-profiles', self.lists,
                                    extra={item: {'retrieval_config_hash': 'a' * 64} for item in self.lists})

    def served(self, differ=10, hash_='b' * 64, options=None, kind='embedding'):
        names = list(self.lists)[:differ]
        name = 'f6-v2-dense-profiles' if kind == 'embedding' else 'f7-v2-dense-bindings'
        default = {'embedding_profile': 'qwen3-8b-1024'} if kind == 'embedding' else {'embedding_bindings': {'financial_report': 'voyage-finance-2-1024'}}
        return identity_run(self.path('served'), name, changed(self.lists, *names), extra={item: {'retrieval_config_hash': hash_} for item in self.lists},
                            options=default if options is None else options)

    def check(self, run_dir_, profile='qwen3-8b-1024', missing=0, body=None, kind='embedding', *extra):
        request, response = self.saved('vectors', 'profile-vectors', [{'profile_id': profile, 'vectors': 100, 'chunks_current_ready': 100, 'missing': missing}],
                                       tenant=TENANT, profile=profile)
        record = self.rec('site-embedding-arms.md', f'profile served ({profile}): proven\n' if body is None else body)
        return run('profile-served', '--kind', kind, '--run', run_dir_, '--reference', self.control, '--profile', profile,
                   '--vectors-request', request, '--vectors-response', response, '--record', record, *extra)

    def test_passes_embedding_and_binding(self):
        code, out = self.check(self.served())
        self.assertEqual(code, 0, out)
        code, out = self.check(self.served(kind='binding'), 'voyage-finance-2-1024', 0, None, 'binding', '--doc-type', 'financial_report')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.check(self.served(kind='binding'), 'voyage-finance-2-1024', 0, None, 'binding')[0], 1)

    def test_fails_option_missing_from_run_json(self):
        self.assertEqual(self.check(self.served(options={}))[0], 1)
        self.assertEqual(self.check(self.served(options={'embedding_profile': 'voyage-4-large-1024'}))[0], 1)

    def test_fails_config_hash_equal_to_the_control(self):
        self.assertEqual(self.check(self.served(hash_='a' * 64))[0], 1)

    def test_fails_fewer_differing_items(self):
        self.assertEqual(self.check(self.served(differ=9))[0], 1)
        self.assertEqual(self.check(self.served(differ=9), 'qwen3-8b-1024', 0, None, 'embedding', '--min-differ', '9')[0], 0)

    def test_fails_missing_vectors(self):
        self.assertEqual(self.check(self.served(), missing=3)[0], 1)

    def test_fails_without_the_proven_line(self):
        self.assertEqual(self.check(self.served(), body='')[0], 1)
        self.assertEqual(self.check(self.served(), body='profile served (qwen3-8b-1024): not proven (profile serving)\n')[0], 1)


class Latency(G7Case):
    FIXED = "rerank latency: preview deployment; not the site's latency"  # Revision 7 (R7-5)
    FORMER = "rerank latency: local process through the session proxy; not the site's latency"

    def make(self, root, name, values, statuses=None):
        traces = [{'item_id': f'item-{n}', 'stage_latency_ms': {'rerank': one}, 'stage_status': {'rerank': (statuses or {}).get(n, 'ok')}} for n, one in enumerate(values)]
        return run_dir(root, name, traces)

    def check(self, body, *roots):
        flags = [flag for root in roots for flag in ('--runs-under', root)]
        return run('latency', *flags, '--stage', 'rerank', '--limit-ms', '600', '--min-share', '0.95', '--record', self.rec('site-settings.md', body))

    def test_passes_with_its_lines(self):
        root = self.path('ladder')
        self.make(root, 'f5l-local-rerank', [100] * 20)
        run_dir(root, 'f2-v2-dense', [{'item_id': 'item-0'}])
        line = 'rerank latency (f5l-local-rerank): p50 100, p95 100, share at or under 600 ms 1.000, not ok 0 of 20; fits the chat rerank timeout (local)'
        code, out = self.check(line + '\n' + self.FIXED + '\n', root)
        self.assertEqual(code, 0, out)
        self.assertNotIn('(f2-v2-dense)', out)

    def test_nearest_rank_share_and_not_ok(self):
        root = self.path('hosted')
        self.make(root, 'f5v-voyage-rerank', [100] * 18 + [700, 900], statuses={19: 'timeout'})
        code, out = self.check('', root)
        self.assertEqual(code, 1, out)
        self.assertIn('rerank latency (f5v-voyage-rerank): p50 100, p95 700, share at or under 600 ms 0.900, not ok 1 of 20; does not fit (local)', out)

    def test_fails_missing_or_differing_line(self):
        root = self.path('ladder')
        self.make(root, 'f5l-local-rerank', [100] * 20)
        self.assertEqual(self.check(self.FIXED + '\n', root)[0], 1)
        wrong = 'rerank latency (f5l-local-rerank): p50 100, p95 100, share at or under 600 ms 1.000, not ok 0 of 20; does not fit (local)'
        self.assertEqual(self.check(wrong + '\n' + self.FIXED + '\n', root)[0], 1)

    def test_fails_without_the_fixed_line(self):
        root = self.path('ladder')
        self.make(root, 'f5l-local-rerank', [100] * 20)
        line = 'rerank latency (f5l-local-rerank): p50 100, p95 100, share at or under 600 ms 1.000, not ok 0 of 20; fits the chat rerank timeout (local)'
        self.assertEqual(self.check(line + '\n', root)[0], 1)

    def test_former_fixed_line_refused(self):
        root = self.path('ladder')
        self.make(root, 'f5l-local-rerank', [100] * 20)
        line = 'rerank latency (f5l-local-rerank): p50 100, p95 100, share at or under 600 ms 1.000, not ok 0 of 20; fits the chat rerank timeout (local)'
        code, out = self.check(line + '\n' + self.FIXED + '\n', root)
        self.assertEqual(code, 0, out)
        self.assertIn(self.FIXED, out)
        self.assertEqual(self.check(line + '\n' + self.FORMER + '\n', root)[0], 1)
        self.assertEqual(self.check(line + '\n' + self.FIXED + '\n' + self.FORMER + '\n', root)[0], 1)


def ladder_results(means, words=None):
    """A results file of rule set g6 holding the means on all and the paired words against the reference."""
    arms = []
    for name, mean in means.items():
        sets = {}
        for set_name in POOLED + CELLS:
            sets[set_name] = {'n': 30, 'mean': {'recall_at_10': mean}, 'diff': {'recall_at_10': interval((words or {}).get(name, {}).get(set_name, 'none'))}}
        arms.append({'name': name, 'status': 'run', 'sets': sets})
    return {'rules': 'g6', 'reference': 'f2-v2-dense', 'arms': arms, 'sets': {set_name: 40 for set_name in POOLED + CELLS}}


class SiteCandidate(G7Case):
    FIXED = 'embedding on the site: not a setting now (activation waits for the scorecard, D-32)'

    def ladder(self, leader='f3-lexical', extra='', means=None, words=None):
        lr = self.rec('site-ladder.md', f'rank source: candidates\nleader: {leader} (rule G6-11 step b)\nlexical rung: f3-lexical\n' + extra)
        results = self.path('ladder-results.json')
        write(results, json.dumps(ladder_results(means or {'f2-v2-dense': 0.5, 'f3-lexical': 0.6}, words)))
        return lr, results

    def derive(self, body, ladder, results=None, drop=(), extra_lines=''):
        record = self.rec('site-settings.md', body)
        flags = ['--ladder-record', ladder[0], '--ladder-results', ladder[1]] + (['--results', results] if results else [])
        code, out = run('site-candidate', '--record', record, '--variables', REAL_VARIABLES, *flags)
        lines = [line for line in self.printed(out) if not line.startswith(drop)]
        write(record, body + self.FIXED + '\n' + ''.join(line + '\n' for line in lines if line != self.FIXED) + extra_lines)
        code, out = run('site-candidate', '--record', record, '--variables', REAL_VARIABLES, *flags)
        return code, out

    def settings_results(self, arms):
        results = {'rules': 'g7s', 'arms': [], 'sets': {set_name: 40 for set_name in POOLED + CELLS}}
        for name, words in arms.items():
            sets = {set_name: {'n': 40, 'mean': {'recall_at_10': 0.6}, 'diff_base': {'recall_at_10': interval(words.get(set_name, 'none'))},
                               'diff': {'recall_at_10': interval('none')}} for set_name in POOLED + CELLS}
            results['arms'].append({'name': name, 'kind': 'settings', 'status': 'run', 'sets': sets})
        path = self.path('results.json')
        write(path, json.dumps(results))
        return path

    def test_passes_on_the_leader(self):
        code, out = self.derive('', self.ladder(), self.settings_results({}))
        self.assertEqual(code, 0, out)
        self.assertIn('site setting RAG_LEXICAL_SEARCH: true', out)
        self.assertIn('site setting RAG_LEXICAL_SCORING: ts_rank_cd', out)
        self.assertIn('site settings candidate: 2 variables', out)

    def test_bm25_setting_needs_ladder_ready_line(self):
        code, out = self.derive('', self.ladder('f4-bm25'), self.settings_results({}))
        self.assertEqual(code, 1, out)
        self.assertIn('lexstats check (R): ready', out)
        code, out = self.derive('', self.ladder('f4-bm25', 'lexstats check (R): ready\n'), self.settings_results({}))
        self.assertEqual(code, 0, out)
        self.assertIn('site setting RAG_LEXICAL_SCORING: bm25', out)

    def test_without_results_reads_not_measured(self):
        self.assertEqual(self.derive('', self.ladder())[0], 1)
        code, out = self.derive('site settings candidate: not measured (cap not approved)\n', self.ladder())
        self.assertEqual(code, 0, out)

    def test_registry_texts_only_with_g7_13_pass(self):
        code, out = self.derive('G7-13: PASS\n', self.ladder(), self.settings_results({}))
        self.assertEqual(code, 0, out)
        self.assertIn('site setting RAG_REGISTRY_TEXTS: true', out)
        code, out = self.derive('G7-13: FAIL\n', self.ladder(), self.settings_results({}))
        self.assertEqual(code, 0, out)
        self.assertNotIn('RAG_REGISTRY_TEXTS', out)

    def test_bm25_pool_arm_takes_the_place_when_it_fits_and_is_better(self):
        latency = 'rerank latency (f7s-bm25-voyage-rerank): p50 100, p95 100, share at or under 600 ms 1.000, not ok 0 of 20; fits the chat rerank timeout (local)\n'
        code, out = self.derive(latency, self.ladder('f3-lexical', 'lexstats check (R): ready\n'), self.settings_results({'f7s-bm25-voyage-rerank': {'all': 'better'}}))
        self.assertEqual(code, 0, out)
        self.assertIn('site setting RAG_RERANKER: voyage', out)
        self.assertIn('site setting VOYAGE_API_KEY: secret, set by the owner', out)

    def test_cap_arm_takes_the_place_of_a_leader_that_does_not_fit(self):
        latency = ('rerank latency (f5v-voyage-rerank): p50 900, p95 900, share at or under 600 ms 0.100, not ok 0 of 20; does not fit (local)\n'
                   'rerank latency (f7s-voyage-rerank-cap50): p50 100, p95 100, share at or under 600 ms 1.000, not ok 0 of 20; fits the chat rerank timeout (local)\n')
        code, out = self.derive(latency, self.ladder('f5v-voyage-rerank'), self.settings_results({'f7s-voyage-rerank-cap50': {}}))
        self.assertEqual(code, 0, out)
        self.assertIn('site setting RAG_RETRIEVAL_PARAMS_OVERRIDE: cap=50', out)
        self.assertIn('site setting RAG_RERANKER: voyage', out)

    def test_reranker_not_proposed_falls_back_to_the_lexical_rung(self):
        latency = 'rerank latency (f5v-voyage-rerank): p50 900, p95 900, share at or under 600 ms 0.100, not ok 0 of 20; does not fit (local)\n'
        ladder = self.ladder('f5v-voyage-rerank', means={'f2-v2-dense': 0.5, 'f3-lexical': 0.6}, words={'f3-lexical': {'all': 'better'}})
        code, out = self.derive(latency, ladder, self.settings_results({}))
        self.assertEqual(code, 0, out)
        self.assertIn('reranker as a site setting: not proposed (latency, local)', out)
        self.assertIn('site setting RAG_LEXICAL_SEARCH: true', out)
        self.assertNotIn('site setting RAG_RERANKER', out)
        self.assertEqual(self.derive(latency, ladder, self.settings_results({}), drop=('reranker as a site setting',))[0], 1)

    def test_fails_a_line_not_given_or_missing(self):
        self.assertEqual(self.derive('', self.ladder(), self.settings_results({}), extra_lines='site setting RAG_RERANK_LOCAL_STATS: pool\n')[0], 1)
        self.assertEqual(self.derive('', self.ladder(), self.settings_results({}), drop=('site setting RAG_LEXICAL_SCORING',))[0], 1)

    def test_fails_wrong_count(self):
        self.assertEqual(self.derive('', self.ladder(), self.settings_results({}), drop=('site settings candidate',),
                                     extra_lines='site settings candidate: 3 variables\n')[0], 1)

    def deployable(self, body):
        return run('site-candidate', '--record', self.rec('site-settings.md', body), '--variables', REAL_VARIABLES, '--deployable', '--no-hosted-reranker')

    def test_deployable_no_hosted_reranker(self):
        hosted = ('site setting RAG_LEXICAL_SEARCH: true\nsite setting RAG_RERANKER: voyage\nsite setting RAG_RERANK_TIER_CHAT: quality\n'
                  'site setting VOYAGE_API_KEY: secret, set by the owner\nsite settings candidate: 4 variables\n')
        self.assertEqual(self.deployable(hosted + 'decision 21: (c) [owner]\ndecision 22: yes [owner]\n')[0], 1)
        self.assertEqual(self.deployable(hosted + 'decision 21: (b) [owner]\n')[0], 0)
        self.assertEqual(self.deployable(hosted + 'decision 21: (c) [owner]\ndecision 22: no [owner]\n')[0], 1)
        self.assertEqual(self.deployable(hosted + 'decision 21: (c) [owner]\ndecision 22: no [owner]\nreranker on the site: not set (owner decision 22)\n')[0], 0)
        self.assertEqual(self.deployable('site setting RAG_LEXICAL_SEARCH: true\nsite settings candidate: 1 variables\ndecision 21: (c)\n')[0], 0)

    def test_fails_name_outside_stage_or_value_outside_values(self):
        self.assertEqual(self.deployable('site setting RAG_RERANKER: cohere\ndecision 21: (b)\n')[0], 1)
        self.assertEqual(self.deployable('site setting RAG_EMBEDDING_PROFILES: on\ndecision 21: (b)\n')[0], 1)
        self.assertEqual(self.deployable('site setting RAG_RETRIEVAL_PARAMS_OVERRIDE: cap=40\ndecision 21: (b)\n')[0], 1)


class Smoke(G7Case):
    STRICT = 'information not available (strict refusal in the question language)'
    ENGLISH = 'information not available (shipped English text)'

    def body(self, **change):
        answers = {('zh', 'in corpus'): 'answered with a source', ('it', 'in corpus'): 'answered with a source', ('en', 'in corpus'): self.ENGLISH,
                   ('zh', 'out of domain'): self.STRICT, ('it', 'out of domain'): self.STRICT, ('en', 'out of domain'): self.ENGLISH}
        for key, said in change.items():
            code, where = key.split('_', 1)
            answers[(code, where.replace('_', ' '))] = said
        return ''.join(f'smoke answer ({code}, {where}): {said} [owner]\n' for (code, where), said in answers.items() if said is not None)

    def check(self, body):
        return run('smoke', '--rule', 'g7-15', '--record', self.rec('site-settings.md', body))

    def test_passes(self):
        code, out = self.check(self.body() + 'G7-15: PASS\nanswered questions with a source: 2 of 3\n')
        self.assertEqual(code, 0, out)

    def test_fails_missing_smoke_line(self):
        self.assertEqual(self.check(self.body(it_out_of_domain=None) + 'G7-15: PASS\nanswered questions with a source: 2 of 3\n')[0], 1)

    def test_fails_g7_15_differs(self):
        body = self.body(en_out_of_domain='answered without a source')
        self.assertEqual(self.check(body + 'G7-15: PASS\nanswered questions with a source: 2 of 3\n')[0], 1)
        self.assertEqual(self.check(body + 'G7-15: FAIL\nanswered questions with a source: 2 of 3\n')[0], 0)
        body = self.body(zh_in_corpus='knowledge base temporarily unavailable')
        self.assertEqual(self.check(body + 'G7-15: FAIL\nanswered questions with a source: 1 of 3\n')[0], 0)

    def test_fails_answered_count_differs(self):
        self.assertEqual(self.check(self.body() + 'G7-15: PASS\nanswered questions with a source: 3 of 3\n')[0], 1)


class FirstState(G7Case):
    def env(self, entries):
        path = self.path(f'env-{len(os.listdir(self.tmp.name))}.json')
        write(path, json.dumps({'envs': entries}))
        return path

    def entries(self, site='https://invented-site.example', updated=1700000000000):
        return [{'key': 'NEXT_PUBLIC_SITE_URL', 'target': ['production', 'preview'], 'type': 'plain', 'value': site, 'id': 'env_a', 'updatedAt': updated},
                {'key': 'SUPABASE_SERVICE_ROLE_KEY', 'target': ['production', 'preview'], 'type': 'sensitive', 'id': 'env_b', 'updatedAt': updated}]

    def lines(self, entries, skip=()):
        have = {one['key']: one for one in entries}
        out = []
        for one in K.site_variables()['variables']:
            name = one['name']
            if name in skip:
                continue
            found = have.get(name)
            if found is None:
                out.append(f'state to restore: {name} absent')
            elif 'value' in found:
                out.append(f'state to restore: {name} {sha_text(found["value"])}')
            else:
                out.append(f'state to restore: {name} unreadable {sha_text(found["id"] + " " + str(found["updatedAt"]))}')
        return ''.join(line + '\n' for line in out)

    def plan_check(self, body, names, *extra):
        return run('first-state', '--plan', '11-14', '--record', self.rec('site-settings.md', body), '--names', names, *extra)

    def test_plan_mode_names_and_equals(self):
        before = self.env(self.entries())
        code, out = self.plan_check(self.lines(self.entries()), before)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.plan_check(self.lines(self.entries()), before, '--equals', self.env(self.entries()))[0], 0)
        self.assertEqual(self.plan_check(self.lines(self.entries()), before, '--equals', self.env(self.entries(site='https://other.example')))[0], 1)
        extra = self.entries() + [{'key': 'RAG_RERANKER', 'target': ['production'], 'type': 'plain', 'value': 'voyage', 'id': 'env_c', 'updatedAt': 1}]
        self.assertEqual(self.plan_check(self.lines(self.entries()), before, '--equals', self.env(extra))[0], 1)

    def test_fails_variable_without_its_line_or_line_differs(self):
        before = self.env(self.entries())
        self.assertEqual(self.plan_check(self.lines(self.entries(), skip=('RAG_RERANKER',)), before)[0], 1)
        self.assertEqual(self.plan_check(self.lines(self.entries(site='https://other.example')), before)[0], 1)

    def test_fails_unreadable_identity_changed(self):
        before = self.env(self.entries())
        code, out = self.plan_check(self.lines(self.entries()), before, '--equals', self.env(self.entries(updated=1700000099999)))
        self.assertEqual(code, 1, out)
        self.assertIn('SUPABASE_SERVICE_ROLE_KEY', out)

    def settings(self, stem, rows_count=1, enabled=True, targets='en,it'):
        return self.saved(stem, 'translation-settings', [{'rows': rows_count, 'enabled': enabled, 'targets': targets}], tenant=TENANT)

    def test_request_mode_end_label(self):
        label, end = 'translation setting of L (first state)', 'translation setting of L at the end'
        request, response = self.settings('ts-first', 0, False, '')
        body = f'{label}: rows 0, enabled false, targets none [registered query]\n'
        code, out = run('first-state', '--record', self.rec('doc-translation.md', body), '--label', label, '--request', request, '--response', response)
        self.assertEqual(code, 0, out)
        request, response = self.settings('ts-end', 0, False, '')
        done = body + f'{end}: rows 0, enabled false, targets none\n'
        code, out = run('first-state', '--record', self.rec('doc-translation.md', done), '--label', label, '--end-label', end, '--request', request, '--response', response)
        self.assertEqual(code, 0, out)
        self.assertEqual(run('first-state', '--record', self.rec('doc-translation.md', body), '--label', label, '--end-label', end,
                             '--request', request, '--response', response)[0], 1)
        request, response = self.settings('ts-end-2', 1, True, 'en')
        self.assertEqual(run('first-state', '--record', self.rec('doc-translation.md', done), '--label', label, '--end-label', end,
                             '--request', request, '--response', response)[0], 1)

    def test_label_twice_fails(self):
        label = 'translation setting of L (first state)'
        request, response = self.settings('ts-first', 0, False, '')
        body = f'{label}: rows 0, enabled false, targets none\n' * 2
        self.assertEqual(run('first-state', '--record', self.rec('doc-translation.md', body), '--label', label, '--request', request, '--response', response)[0], 1)
        twice = self.lines(self.entries()) + 'state to restore: RAG_PIPELINE absent\n'
        self.assertEqual(self.plan_check(twice, self.env(self.entries()))[0], 1)

    def test_modes_exclude_each_other(self):
        request, response = self.settings('ts-first', 0, False, '')
        before = self.env(self.entries())
        code, out = run('first-state', '--plan', '11-14', '--record', self.rec('site-settings.md', self.lines(self.entries())), '--names', before,
                        '--label', 'x', '--request', request, '--response', response)
        self.assertNotEqual(code, 0, out)
        self.assertNotEqual(run('first-state', '--record', self.rec('x.md', ''), '--names', before)[0], 0)

    def test_prints_hashes_never_values(self):
        before = self.env(self.entries())
        body = self.lines(self.entries()).replace(sha_text('https://invented-site.example'), sha_text('https://elsewhere.example'))
        code, out = self.plan_check(body, before)
        self.assertEqual(code, 1, out)
        self.assertIn('NEXT_PUBLIC_SITE_URL', out)
        self.assertRegex(out, HEX64)
        self.assertNotIn('invented-site', out)
        self.assertNotIn('elsewhere', out)
        label = 'translation setting of L (first state)'
        request, response = self.settings('ts-first', 1, True, 'en,it')
        code, out = run('first-state', '--record', self.rec('doc-translation.md', f'{label}: rows 1, enabled false, targets en\n'), '--label', label,
                        '--request', request, '--response', response)
        self.assertEqual(code, 1, out)
        self.assertIn(label, out)
        self.assertRegex(out, HEX64)
        self.assertNotIn('enabled true', out)
        self.assertNotIn('enabled false', out)


class EnvNamesStage1114(G7Case):
    def setUp(self):
        super().setUp()
        self.readme = self.rec('README.md', 'decision 3: en [owner]\n')
        self.base = []
        for one in K.site_variables()['variables']:
            if one.get('plan') not in ('11-01', '11-04') or one.get('optional'):
                continue
            entry = {'key': one['name'], 'target': ['production', 'preview', 'development'], 'id': 'env_' + one['name'], 'updatedAt': 1}
            if one.get('kind') == 'secret':
                entry.update(type='sensitive', target=['production', 'preview'])
            else:
                entry.update(type='plain', value=one.get('value') or ('en' if one.get('kind') == 'decision' else 'recorded-value'))
            self.base.append(entry)

    def plain(self, name, said):
        return {'key': name, 'target': ['production', 'preview'], 'type': 'plain', 'value': said, 'id': 'env_' + name, 'updatedAt': 2}

    def secret(self, name, kind='sensitive'):
        return {'key': name, 'target': ['production', 'preview'], 'type': kind, 'id': 'env_' + name, 'updatedAt': 2}

    def check(self, stage, entries, *extra):
        path = self.path('env.json')
        write(path, json.dumps(entries))
        return run('env-names', '--stage', stage, '--env', path, '--decision-file', self.readme, *extra)

    def test_base_passes_stage_1104(self):
        code, out = self.check('11-04', self.base)
        self.assertEqual(code, 0, out)

    def test_candidate_lines_only(self):
        record = self.rec('site-settings.md', 'site setting RAG_LEXICAL_SEARCH: true\nsite setting RAG_LEXICAL_SCORING: ts_rank_cd\n')
        both = self.base + [self.plain('RAG_LEXICAL_SEARCH', 'true'), self.plain('RAG_LEXICAL_SCORING', 'ts_rank_cd')]
        code, out = self.check('11-14', both, '--candidate-record', record)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.check('11-14', self.base + [self.plain('RAG_LEXICAL_SEARCH', 'true')], '--candidate-record', record)[0], 1)
        self.assertEqual(self.check('11-14', self.base + [self.plain('RAG_LEXICAL_SEARCH', 'true'), self.plain('RAG_LEXICAL_SCORING', 'bm25')], '--candidate-record', record)[0], 1)
        self.assertEqual(self.check('11-14', both + [self.plain('RAG_REGISTRY_TEXTS', 'true')], '--candidate-record', record)[0], 1)
        self.assertEqual(self.check('11-14', both)[0], 1)

    def test_hosted_names_only_with_decisions_21_c_and_22_yes(self):
        lines = 'site setting RAG_RERANKER: voyage\nsite setting RAG_RERANK_TIER_CHAT: quality\nsite setting VOYAGE_API_KEY: secret, set by the owner\n'
        hosted = self.base + [self.plain('RAG_RERANKER', 'voyage'), self.plain('RAG_RERANK_TIER_CHAT', 'quality'), self.secret('VOYAGE_API_KEY')]
        record = self.rec('site-settings.md', lines + 'decision 21: (b) [owner]\n')
        self.assertEqual(self.check('11-14', hosted, '--candidate-record', record)[0], 1)
        self.assertEqual(self.check('11-14', self.base, '--candidate-record', record)[0], 0)
        record = self.rec('site-settings.md', lines + 'decision 21: (c) [owner]\ndecision 22: yes [owner]\nowner confirmed voyage opt-out: yes [owner 2026-12-08T10:00]\n')
        code, out = self.check('11-14', hosted, '--candidate-record', record)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.check('11-14', hosted[:-1] + [self.secret('VOYAGE_API_KEY', 'encrypted')], '--candidate-record', record)[0], 1)

    def test_stage_1104_still_fails_on_a_1114_name(self):
        code, out = self.check('11-04', self.base + [self.plain('RAG_LEXICAL_SEARCH', 'true')])
        self.assertEqual(code, 1, out)
        self.assertIn('RAG_LEXICAL_SEARCH', out)

    def test_allow_owner_key(self):
        keyed = self.base + [self.secret('VOYAGE_API_KEY')]
        self.assertEqual(self.check('11-04', keyed)[0], 1)
        code, out = self.check('11-04', keyed, '--allow', 'VOYAGE_API_KEY')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.check('11-04', self.base + [self.plain('RAG_LEXICAL_SEARCH', 'true')], '--allow', 'RAG_LEXICAL_SEARCH')[0], 1)
        self.assertEqual(self.check('11-04', self.base + [self.secret('VOYAGE_API_KEY', 'encrypted')], '--allow', 'VOYAGE_API_KEY')[0], 1)

    def test_fails_earlier_variable_changed(self):
        record = self.rec('site-settings.md', 'site setting RAG_LEXICAL_SEARCH: true\n')
        changed_ = [dict(one, value='legacy') if one['key'] == 'RAG_PIPELINE' else one for one in self.base] + [self.plain('RAG_LEXICAL_SEARCH', 'true')]
        self.assertEqual(self.check('11-14', changed_, '--candidate-record', record)[0], 1)


def ms_of(minute):
    from datetime import datetime, timezone
    return int(datetime.strptime(minute, '%Y-%m-%dT%H:%M').replace(tzinfo=timezone.utc).timestamp() * 1000)


class VercelStateRedeployed(unittest.TestCase):
    DEPLOY = '1' * 40

    def setUp(self):
        self.fx = LaterFixture()
        self.fx.record('site.md', f'deploy commit: {self.DEPLOY} [git]\nowner started OS-04-1: 2026-12-05T09:00\n')
        self.record = self.fx.record('site-settings.md', 'owner started OS-14-2: 2026-12-08T10:00\nowner started OS-14-4: 2026-12-08T12:00\n')
        self.project = os.path.join(self.fx.tmp.name, 'project.json')
        write(self.project, json.dumps({'name': K.VERCEL_PROJECT, 'previewDeploymentsDisabled': True,
                                        'link': {'type': 'github', 'repo': 'myRAG', 'productionBranch': K.RELEASE_BRANCH}}))

    def tearDown(self):
        self.fx.close()

    def deployment(self, uid, minute, state='READY', branch=None, sha=None, target='production'):
        return {'uid': uid, 'meta': {'githubCommitRef': branch or K.RELEASE_BRANCH, 'githubCommitSha': sha or self.DEPLOY},
                'target': target, 'readyState': state, 'createdAt': ms_of(minute)}

    def check(self, deployments, *extra):
        path = os.path.join(self.fx.tmp.name, 'deployments.json')
        write(path, json.dumps({'deployments': deployments}))
        return self.fx.run('vercel-state', '--stage', 'redeployed', '--project', self.project, '--deployments', path, '--record', self.record, *extra)

    def old(self):
        return self.deployment('dpl_old', '2026-12-05T09:10')

    def test_passes(self):
        code, out = self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05')], '--step', 'OS-14-2')
        self.assertEqual(code, 0, out)
        code, out = self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05'), self.deployment('dpl_back', '2026-12-08T12:05')], '--step', 'OS-14-4')
        self.assertEqual(code, 0, out)

    def test_fails_another_branch_or_commit(self):
        self.assertEqual(self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05', branch='main')], '--step', 'OS-14-2')[0], 1)
        self.assertEqual(self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05', sha='2' * 40)], '--step', 'OS-14-2')[0], 1)

    def test_fails_no_new_ready_production_deployment_after_the_word(self):
        self.assertEqual(self.check([self.old()], '--step', 'OS-14-2')[0], 1)
        self.assertEqual(self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05', state='BUILDING')], '--step', 'OS-14-2')[0], 1)
        self.assertEqual(self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05')], '--step', 'OS-14-4')[0], 1)

    def test_fails_without_a_registered_step(self):
        self.assertNotEqual(self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05')])[0], 0)
        self.assertNotEqual(self.check([self.old(), self.deployment('dpl_new', '2026-12-08T10:05')], '--step', 'OS-14-3')[0], 0)


class ReadingsG7(unittest.TestCase):
    """Results, per-item rows and records of rule sets g7, g7b and g7s built from one spec; the record carries the lines the
    command prints, as the plans write them."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dev = readings_dev()
        self.dev_file = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.dev)
        self.answerable = [item for item in self.dev if item['answerable']]
        self.sizes = K.set_sizes({cell: sum(1 for item in self.answerable if K.item_cell(item) == cell) for cell in CELLS})

    def tearDown(self):
        self.tmp.cleanup()

    def arm(self, name, kind, rate=0.6, ref=None, base=None, status='run', run_path=None, repeat=False, **extra):
        arm = dict({'name': name, 'kind': kind, 'status': status, 'run': run_path or f'runs/{name}/f6-v2-dense-profiles', 'sets': {}}, **extra)
        rows_ = []
        if status == 'run':
            got = {item['id']: (index % 100) < rate * 100 for index, item in enumerate(self.answerable)}
            for item in self.dev:
                rows_.append({'run': arm['run'], 'arm': name, 'item_id': item['id'], 'answerable': item['answerable'], 'hit10': got.get(item['id'], False),
                              'rr': 0.5 if got.get(item['id']) else 0.0, 'refused': False})
            for set_name in POOLED + CELLS:
                chosen = [item for item in self.answerable if K.in_set(item, set_name)]
                arm['sets'][set_name] = {'n': self.sizes[set_name], 'mean': {'recall_at_10': sum(got[item['id']] for item in chosen) / len(chosen)},
                                         'diff': {'recall_at_10': interval((ref or {}).get(set_name, 'none'))},
                                         'diff_base': {'recall_at_10': interval((base or {}).get(set_name, 'none'))}}
            if repeat:
                rows_ += [dict(row, run=row['run'] + '.repeat') for row in list(rows_)]
        return arm, rows_

    def build(self, rules, arms, body, ladder=None, ladder_means=None, top=None, drop=(), extra_lines='', change=None, pairs=None):
        results = dict({'rules': rules, 'seed': 20261128, 'resamples': 10000, 'metric': 'recall_at_10', 'rank_source': 'candidates',
                        'reference': 'runs/after/f2-v2-dense', 'sets': self.sizes, 'arms': [one for one, _ in arms], 'pairs': pairs or [], 'ties': {}}, **(top or {}))
        if change:
            change(results)
        paths = {'results': os.path.join(self.tmp.name, 'results.json'), 'per-item': os.path.join(self.tmp.name, 'per-item.jsonl'),
                 'record': os.path.join(self.tmp.name, 'record.md')}
        write(paths['results'], json.dumps(results))
        jsonl(paths['per-item'], [row for _, rows_ in arms for row in rows_])
        flags = []
        if ladder is not None:
            paths['ladder'] = os.path.join(self.tmp.name, 'site-ladder.md')
            write(paths['ladder'], ladder)
            flags += ['--ladder-record', paths['ladder']]
            if rules == 'g7':
                paths['ladder-results'] = os.path.join(self.tmp.name, 'ladder-results.json')
                write(paths['ladder-results'], json.dumps(ladder_results(ladder_means or {'f5l-local-rerank': 0.7})))
                flags += ['--ladder-results', paths['ladder-results']]
        args = ('readings', '--rules', rules, '--results', paths['results'], '--per-item', paths['per-item'], '--items', self.dev_file, '--record', paths['record'], *flags)
        write(paths['record'], body)
        code, out = run(*args)
        printed = [line for line in out.splitlines() if ': ' in line and not line.startswith(('FAIL', '  ', 'ok '))]
        write(paths['record'], body + ''.join(line + '\n' for line in printed if not line.startswith(drop)) + extra_lines)
        self.out_first = out
        return run(*args)

    LADDER = 'rank source: candidates\nleader: f3-lexical (rule G6-11 step b)\nreranker candidates: f5l-local-rerank\n'

    def g7_arms(self, second_kind='embedding+leader', leader_status='run', combination='run'):
        e_v, rows_v = self.arm('e-voyage-4-large-1024', 'embedding', 0.7, ref={'all': 'better'}, profile='voyage-4-large-1024', repeat=True)
        e_vl, rows_vl = self.arm('e-voyage-4-large-1024+leader', second_kind, 0.7, status=leader_status, profile='voyage-4-large-1024', run_path='runs/e-v-l/f6-lexical-profiles')
        e_q, _ = self.arm('e-qwen3-8b-1024', 'embedding', status='not run (not embedded)', profile='qwen3-8b-1024')
        e_ql, _ = self.arm('e-qwen3-8b-1024+leader', second_kind, status='not run (not embedded)', profile='qwen3-8b-1024')
        comb, rows_c = self.arm('combination', 'combination', 0.75, status=combination, run_path='runs/combination/f6-local-rerank-profiles')
        return [(e_v, rows_v), (e_vl, rows_vl), (e_q, []), (e_ql, []), (comb, rows_c)]

    PAIRS = [{'arm': 'combination', 'other': 'e-voyage-4-large-1024', 'sets': {set_name: {'diff': {'recall_at_10': interval('none')}} for set_name in POOLED + CELLS}}]

    def line(self, out, label):
        found = [one for one in out.splitlines() if one.startswith(label + ':')]
        return found[-1] if found else None

    def test_g7_passes_on_its_own_lines(self):
        code, out = self.build('g7', self.g7_arms(), 'measured tenant: R [owner]\n', self.LADDER, top={'second_reference': 'runs/ladder/f3-lexical'}, pairs=self.PAIRS)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line(out, 'G7-9 kept embedding'), 'G7-9 kept embedding: voyage-4-large-1024')
        self.assertEqual(self.line(out, 'best reranker of the ladder'), 'best reranker of the ladder: f5l-local-rerank')
        self.assertEqual(self.line(out, 'kept arm run-to-run'), 'kept arm run-to-run: 0 of 120 items differ')
        self.assertEqual(self.line(out, 'G7-7 e-voyage-4-large-1024 all'), 'G7-7 e-voyage-4-large-1024 all: shown better')
        self.assertIsNotNone(self.line(out, 'G7-7 e-voyage-4-large-1024 all (leader)'))
        self.assertIsNotNone(self.line(out, 'G7-10 combination all (kept embedding)'))
        self.assertEqual(self.line(out, 'e-qwen3-8b-1024'), 'e-qwen3-8b-1024: not run (not embedded)')

    def test_second_reference_by_measured_tenant_and_leader(self):
        r_body = 'measured tenant: R [owner]\n'
        self.assertEqual(self.build('g7', self.g7_arms(), r_body, self.LADDER, top={'second_reference': 'runs/ladder/f3-lexical'}, pairs=self.PAIRS)[0], 0)
        self.assertEqual(self.build('g7', self.g7_arms(), r_body, self.LADDER, top={'second_reference': 'runs/leader-l/f3-lexical'}, pairs=self.PAIRS)[0], 1)
        l_body = 'measured tenant: L [owner]\n'
        self.assertEqual(self.build('g7', self.g7_arms(), l_body, self.LADDER, top={'second_reference': 'runs/leader-l/f3-lexical'}, pairs=self.PAIRS)[0], 0)
        self.assertEqual(self.build('g7', self.g7_arms(), l_body, self.LADDER, top={'second_reference': 'runs/ladder/f3-lexical'}, pairs=self.PAIRS)[0], 1)
        hosted = self.LADDER.replace('f3-lexical (rule', 'f5v-voyage-rerank (rule')
        arms = self.g7_arms(leader_status='not run (hosted leader: read in the combination)')
        code, out = self.build('g7', arms, l_body, hosted, top={'second_reference': None}, pairs=self.PAIRS)
        self.assertEqual(code, 0, out)
        self.assertIn('leader on L: not run (hosted leader)', out)
        self.assertEqual(self.line(out, 'G7-7 e-voyage-4-large-1024 all (leader)'), 'G7-7 e-voyage-4-large-1024 all (leader): not read (no leader run on L)')
        self.assertEqual(self.build('g7', arms, l_body, hosted, top={'second_reference': 'runs/leader-l/f5v-voyage-rerank'}, pairs=self.PAIRS)[0], 1)
        dense = self.LADDER.replace('f3-lexical (rule G6-11 step b)', 'f2-v2-dense (no arm kept)')
        arms = self.g7_arms(leader_status='not run (leader is f2-v2-dense)')
        self.assertEqual(self.build('g7', arms, r_body, dense, top={'second_reference': 'runs/after/f2-v2-dense'}, pairs=self.PAIRS)[0], 0)
        self.assertEqual(self.build('g7', arms, r_body, dense, top={'second_reference': 'runs/ladder/f3-lexical'}, pairs=self.PAIRS)[0], 1)

    def test_g7_fails_a_missing_line_or_a_fixed_line(self):
        args = ('g7', self.g7_arms(), 'measured tenant: R [owner]\n', self.LADDER)
        top = {'second_reference': 'runs/ladder/f3-lexical'}
        for label in ('G7-9 kept embedding', 'best reranker of the ladder', 'kept arm run-to-run', 'G7-10 combination all', 'not read (cell below 30): cross',
                      'Qwen/Qwen3-Embedding-4B', 'e-qwen3-8b-1024+leader'):
            with self.subTest(label=label):
                self.assertEqual(self.build(*args, top=top, pairs=self.PAIRS, drop=(label,))[0], 1)

    def test_g7_kept_embedding_tie_goes_to_the_lower_price(self):
        e_v, rows_v = self.arm('e-voyage-4-large-1024', 'embedding', 0.7, ref={'all': 'better'}, profile='voyage-4-large-1024', price_per_million=0.18)
        e_q, rows_q = self.arm('e-qwen3-8b-1024', 'embedding', 0.71, ref={'all': 'better'}, profile='qwen3-8b-1024', price_per_million=0.01,
                               run_path='runs/e-q/f6-v2-dense-profiles', repeat=True)
        rest = self.g7_arms(combination='not run (cap)')
        arms = [(e_v, rows_v), rest[1], (e_q, rows_q), rest[3], rest[4]]
        top = {'second_reference': 'runs/ladder/f3-lexical', 'ties': {'e-voyage-4-large-1024': {'diff': {'recall_at_10': interval('none')}}}}
        code, out = self.build('g7', arms, 'measured tenant: R [owner]\n', self.LADDER, top=top)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line(out, 'G7-9 kept embedding'), 'G7-9 kept embedding: qwen3-8b-1024')

    def test_g7_combination_reading_follows_its_cause(self):
        arms = self.g7_arms(combination='not run (no embedding kept)')
        self.assertEqual(self.build('g7', arms, 'measured tenant: R [owner]\n', self.LADDER, top={'second_reference': 'runs/ladder/f3-lexical'})[0], 1)
        ladder = self.LADDER.replace('reranker candidates: f5l-local-rerank', 'reranker candidates: none')
        arms = self.g7_arms(combination='not run (no reranker candidate of the ladder)')
        code, out = self.build('g7', arms, 'measured tenant: R [owner]\n', ladder, top={'second_reference': 'runs/ladder/f3-lexical'})
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line(out, 'best reranker of the ladder'), 'best reranker of the ladder: none')

    def test_g7_fails_seed_sizes_or_an_unregistered_arm(self):
        args = ('g7', self.g7_arms(), 'measured tenant: R [owner]\n', self.LADDER)
        top = {'second_reference': 'runs/ladder/f3-lexical'}
        self.assertEqual(self.build(*args, top=dict(top, seed=20261123), pairs=self.PAIRS)[0], 1)
        self.assertEqual(self.build(*args, top=top, pairs=self.PAIRS, change=lambda results: results['sets'].update({'all': 1}))[0], 1)
        self.assertEqual(self.build(*args, top=top, pairs=self.PAIRS, change=lambda results: results['arms'].append({'name': 'e-other-1024', 'status': 'run'}))[0], 1)
        self.assertEqual(self.build(*args, top=top, pairs=self.PAIRS, change=lambda results: results['arms'][2].update({'status': 'not run (because)'}))[0], 1)

    def binding_arms(self, applicable=('en->en',)):
        control, rows_c = self.arm('b-control', 'control', 0.6, run_path='runs/b/control/f7-v2-dense-bindings')
        bound, rows_b = self.arm('b-binding', 'binding', 0.65, base={'en->en': 'better'}, run_path='runs/b/bound/f7-v2-dense-bindings', repeat=True,
                                 applicable=list(applicable), base_arm='b-control')
        control_k, _ = self.arm('b-control@kept', 'control', status='not run (no embedding kept)')
        bound_k, _ = self.arm('b-binding@kept', 'binding', status='not run (no embedding kept)', applicable=list(applicable))
        return [(control, rows_c), (bound, rows_b), (control_k, []), (bound_k, [])]

    def test_g7b_declared_language_only_en_en(self):
        code, out = self.build('g7b', self.binding_arms(), 'rank source: candidates\n')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line(out, 'G7-11 b-binding en->en'), 'G7-11 b-binding en->en: shown better')
        self.assertEqual(self.line(out, 'G7-11 b-binding all'), 'G7-11 b-binding all: outside the declared language: no difference shown')
        self.assertEqual(self.line(out, 'G7-11 binding candidate'), 'G7-11 binding candidate: kept for a language-scoped binding')
        self.assertEqual(self.line(out, 'binding run-to-run'), 'binding run-to-run: 0 of 120 items differ')
        self.assertEqual(self.build('g7b', self.binding_arms(), 'rank source: candidates\n', extra_lines='G7-11 b-binding all: shown better\n')[0], 1)
        self.assertEqual(self.build('g7b', self.binding_arms(applicable=('en->en', 'it->it')), 'rank source: candidates\n')[0], 1)

    def test_g7b_harm_and_fixed_lines(self):
        code, out = self.build('g7b', self.binding_arms(), 'rank source: candidates\n')
        self.assertEqual(self.line(out, 'G7-11 binding harm'), 'G7-11 binding harm: none')
        for label in ('G7-11 binding harm', 'binding activation', 'binding run-to-run', 'b-binding@kept'):
            with self.subTest(label=label):
                self.assertEqual(self.build('g7b', self.binding_arms(), 'rank source: candidates\n', drop=(label,))[0], 1)

    HOSTED_LADDER = 'rank source: candidates\nleader: f5v-voyage-rerank (rule G6-11 step b)\n'
    SLOW = 'rerank latency (f5v-voyage-rerank): p50 900, p95 900, share at or under 600 ms 0.100, not ok 0 of 20; does not fit (local)\n'
    FAST50 = 'rerank latency (f7s-voyage-rerank-cap50): p50 100, p95 100, share at or under 600 ms 1.000, not ok 0 of 20; fits the chat rerank timeout (local)\n'

    def test_g7s_conditional_arm_needs_its_reading(self):
        cap50, rows_50 = self.arm('f7s-voyage-rerank-cap50', 'settings', 0.6, run_path='runs/arms/f7s-voyage-rerank-cap50')
        code, out = self.build('g7s', [(cap50, rows_50)], self.SLOW + self.FAST50, self.HOSTED_LADDER)
        self.assertEqual(code, 0, out)
        self.assertIn('rerank on the BM25 pool: not run (not named by the ladder)', out)
        self.assertIn('f7s-voyage-rerank-cap25: not run (cap 50 fits)', out)
        self.assertIsNotNone(self.line(out, 'G7-12 f7s-voyage-rerank-cap50 all (leader)'))
        for label in ('rerank on the BM25 pool', 'f7s-voyage-rerank-cap25', 'G7-12 f7s-voyage-rerank-cap50 all'):
            with self.subTest(label=label):
                self.assertEqual(self.build('g7s', [(cap50, rows_50)], self.SLOW + self.FAST50, self.HOSTED_LADDER, drop=(label,))[0], 1)
        self.assertEqual(self.build('g7s', [], self.SLOW, self.HOSTED_LADDER, drop=('rerank cap arms',))[0], 1)
        code, out = self.build('g7s', [], self.SLOW + 'egress E-04: not allowed\nrerank cap arms: not run (owner decision 11)\n', self.HOSTED_LADDER)
        self.assertEqual(code, 0, out)

    def test_g7s_leader_without_a_hosted_reranker_and_bm25_pool_arm(self):
        ladder = 'rank source: candidates\nleader: f3-lexical (rule G6-11 step b)\nrerank on the BM25 pool: candidate arm for plan 11-14\n'
        bm25, rows_b = self.arm('f7s-bm25-voyage-rerank', 'settings', 0.6, run_path='runs/arms/f7s-bm25-voyage-rerank')
        code, out = self.build('g7s', [(bm25, rows_b)], '', ladder)
        self.assertEqual(code, 0, out)
        self.assertIn("rerank cap arms: not run (leader calls no hosted reranker)", out)
        self.assertEqual(self.build('g7s', [], '', ladder, drop=('rerank on the BM25 pool',))[0], 1)
        self.assertEqual(self.build('g7s', [(bm25, rows_b)], '', self.HOSTED_LADDER + self.SLOW.replace('does not fit (local)', 'fits the chat rerank timeout (local)'))[0], 1)

    def test_g7s_requires_the_preview_latency_line_and_refuses_the_former(self):
        # Revision 7 (R7-5, Amendment 9): the fixed line of rule G7-12 names the Preview deployment.
        ladder = 'rank source: candidates\nleader: f3-lexical (rule G6-11 step b)\n'
        code, out = self.build('g7s', [], '', ladder)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line(out, 'rerank latency'), G7_12_LINE)
        self.assertEqual(self.build('g7s', [], '', ladder, drop=('rerank latency:',))[0], 1)
        self.assertEqual(self.build('g7s', [], '', ladder, drop=('rerank latency:',), extra_lines=G7_12_FORMER + '\n')[0], 1)
        self.assertEqual(self.build('g7s', [], '', ladder, extra_lines=G7_12_FORMER + '\n')[0], 1)


# ---------------------------------------------------------------- group G8: terminology (plan 11-25, task 1)

ORG_R8, ORG_L8, ORG_E8 = '11111111-2222-4333-8444-555555555551', '11111111-2222-4333-8444-555555555552', '11111111-2222-4333-8444-555555555553'
TERM_HEADER_LINE = 'canonical,variants,language,kind,mode,enabled,note,source_language,target_language\n'
UUID_RE = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')


def han(term):
    return re.search(r'[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]', term) is not None


def tkey(term):
    """The key rule G8-6 files carry: the first 16 hex of the SHA-256 of the term folded for width, case and accents."""
    import unicodedata
    folded = unicodedata.normalize('NFKC', term).casefold()
    folded = ''.join(char for char in unicodedata.normalize('NFD', folded) if not unicodedata.combining(char))
    return hashlib.sha256(' '.join(unicodedata.normalize('NFC', folded).split()).encode('utf-8')).hexdigest()[:16]


def row_key(canonical, note):
    return hashlib.sha256((canonical + '|' + note).encode('utf-8')).hexdigest()[:16]


def term_csv(rows_):
    out = TERM_HEADER_LINE
    for canonical, variants, note, *extra in rows_:
        cells = [canonical, '|'.join(variants), 'any', 'synonym', 'equivalent', 'true', note, '', '']
        for index, said in (extra[0] if extra else {}).items():
            cells[index] = said
        out += ','.join(cells) + '\n'
    return out


S1_ROWS = [('amber ledger', ['registro ambra'], 'T-07 e1 r0001 abcd1234'),
           ('quartz figure', ['cifra quarzo', 'quartz number'], 'T-07 e2 r0001 abcd1234')]
S2_ROWS = [('velvet margin', ['margine velluto', '丝绒边际'], 'T-03 a1 v1 abcd1234 drafted')]


def term_langs(terms):
    return ['zh' if han(term) else ('it' if term.split()[0] in ('registro', 'cifra', 'margine') else 'en') for term in terms]


class G8Case(G7Case):
    def orgs(self):
        return self.rec('organisations.json', json.dumps({'R': ORG_R8, 'L': ORG_L8, 'E': ORG_E8}))

    def build_files(self, s1=S1_ROWS, s2=S2_ROWS, union=True, sets_change=None, extra_sets=()):
        folder = self.path('build')
        os.makedirs(folder, exist_ok=True)
        sets = []
        files = {'s1-iate.csv': ('s1', s1), 's2-drafted.csv': ('s2', s2)}
        if union:
            files['union.csv'] = ('union', list(s1 or []) + list(s2 or []))
        for name, (build, rows_) in files.items():
            if rows_ is None:
                continue
            write(os.path.join(folder, name), term_csv(rows_))
            for canonical, variants, note, *_ in rows_:
                langs = term_langs([canonical] + list(variants))
                sets.append({'build': build, 'row_key': row_key(canonical, note), 'canonical_language': langs[0], 'variant_languages': langs[1:]})
        sets += list(extra_sets)
        if sets_change:
            sets_change(sets)
        jsonl(os.path.join(folder, 'sets.jsonl'), sets)
        return folder

    def verdicts(self, rows_=S2_ROWS, verdict='ok', skip=()):
        lines = []
        for canonical, variants, _, *__ in rows_:
            for term in variants:
                if term in skip:
                    continue
                lines.append({'anchor_key': tkey(canonical), 'term_key': tkey(term), 'language': term_langs([term])[0], 'verdict': verdict, 'basis': 'read'})
        return jsonl(self.path('read', 'machine-read.jsonl'), lines)

    def two_pass(self, args, base, record_name, change=None, drop=()):
        record = self.rec(record_name, base)
        code, out = run(*args)
        printed = [one for one in self.printed(out) if not one.startswith(drop)]
        body = base + ''.join(one + '\n' for one in printed)
        if change:
            body = change(body)
        write(record, body)
        self.first_out = out
        return run(*args)


class TermsSourcesStage:
    """`terms --stage sources` in a fixture repository (the register is read at its registered path)."""

    @classmethod
    def setUpClass(cls):
        cls.fx = LaterFixture()
        cls.fx.record('resources.md', RESOURCES_BODY)
        cls.fx.push('resources')
        cls.dir = os.path.join(cls.fx.tmp.name, 'terminology')
        cls.src = {}
        for name, body in (('labels.xml', 'invented labels\n'), ('glossary.html', 'invented glossary\n'), ('export.tbx', 'invented export\n')):
            path = os.path.join(cls.dir, 'src', name)
            write(path, body)
            cls.src[name] = file_sha(path)
        cls.anchors = os.path.join(cls.dir, 'build', 'anchors.jsonl')
        jsonl(cls.anchors, [{'anchor_key': 'a' * 16, 'row': 'T-03'}, {'anchor_key': 'b' * 16, 'row': 'T-08'}])
        columns = list(K.MANIFEST_COLUMNS)
        lines = [','.join(columns)]
        for n, (language, split) in enumerate([('en', 'train')] * 4 + [('it', 'train')] * 3 + [('en', 'dev')]):
            row = dict.fromkeys(columns, 'x')
            row.update({'group_id': f'g{n}', 'language': language, 'split': split})
            lines.append(','.join(row[one] for one in columns))
        cls.manifest = os.path.join(cls.fx.tmp.name, 'manifest.csv')
        write(cls.manifest, '\n'.join(lines) + '\n')

    @classmethod
    def tearDownClass(cls):
        cls.fx.close()

    def sources_body(self, **change):
        lines = {'decision 23': '(a) [owner]', 'decision 24': '(a) [owner]', 'IATE': f'file sha256: {self.src["export.tbx"]}',
                 'T-03 file sha256': self.src['labels.xml'], 'T-08 pages sha256': self.src['glossary.html'], 'anchors kept': '2',
                 'TRAIN documents read en': '3', 'TRAIN documents read it': '2', 'documents outside TRAIN read': '0', 'golden or result files read': '0'}
        lines.update(change)
        return ''.join(f'{label}: {said}\n' for label, said in lines.items() if said is not None)

    def sources_check(self, body):
        record = os.path.join(self.fx.tmp.name, 'terminology.md')
        write(record, body)
        return self.fx.run('terms', '--stage', 'sources', '--dir', self.dir, '--manifest', self.manifest, '--record', record)

    def test_sources_passes(self):
        code, out = self.sources_check(self.sources_body())
        self.assertEqual(code, 0, out)

    def test_sources_iate_hash_of_no_file_fails(self):
        self.assertEqual(self.sources_check(self.sources_body(IATE='file sha256: ' + '0' * 64))[0], 1)

    def test_sources_iate_reason_that_does_not_hold_fails(self):
        code, out = self.sources_check(self.sources_body(IATE='not used (owner decision 24 (b))'))
        self.assertEqual(code, 1, out)
        self.assertIn('does not hold by its cause', out)
        self.assertEqual(self.sources_check(self.sources_body(**{'decision 24': '(b) [owner]', 'IATE': 'not used (owner decision 24 (b))'}))[0], 0)

    def test_sources_48_hour_reading_needs_48_hours(self):
        wait = {'IATE': 'not used (export not received within 48 hours)', 'IATE export asked': '2026-12-01T10:00'}
        self.assertEqual(self.sources_check(self.sources_body(**wait, **{'IATE closed': '2026-12-02T10:00'}))[0], 1)
        self.assertEqual(self.sources_check(self.sources_body(**wait, **{'IATE closed': '2026-12-03T10:00'}))[0], 0)

    def test_sources_anchors_kept_differing_fails(self):
        self.assertEqual(self.sources_check(self.sources_body(**{'anchors kept': '3'}))[0], 1)

    def test_sources_anchor_of_another_row_fails(self):
        jsonl(self.anchors, [{'anchor_key': 'a' * 16, 'row': 'T-03'}, {'anchor_key': 'b' * 16, 'row': 'T-05'}])
        try:
            self.assertEqual(self.sources_check(self.sources_body())[0], 1)
        finally:
            jsonl(self.anchors, [{'anchor_key': 'a' * 16, 'row': 'T-03'}, {'anchor_key': 'b' * 16, 'row': 'T-08'}])

    def test_sources_missing_train_line_fails(self):
        self.assertEqual(self.sources_check(self.sources_body(**{'TRAIN documents read en': None, 'TRAIN documents read it': None}))[0], 1)
        self.assertEqual(self.sources_check(self.sources_body(**{'TRAIN documents read it': '9'}))[0], 1)

    def test_sources_zero_line_not_zero_fails(self):
        self.assertEqual(self.sources_check(self.sources_body(**{'golden or result files read': '1'}))[0], 1)

    def test_sources_source_2_reason_that_does_not_hold_fails(self):
        self.assertEqual(self.sources_check(self.sources_body(**{'source 2': 'not built (no anchor kept)'}))[0], 1)
        self.assertEqual(self.sources_check(self.sources_body(**{'source 2': 'not built (owner decision 23 (b))'}))[0], 1)
        self.assertEqual(self.sources_check(self.sources_body(**{'decision 23': '(b) [owner]', 'source 2': 'not built (owner decision 23 (b))'}))[0], 0)

    def test_sources_decision_23_c_needs_its_line(self):
        self.assertEqual(self.sources_check('decision 23: (c) [owner]\n')[0], 1)
        self.assertEqual(self.sources_check('decision 23: (c) [owner]\nterminology build: not built (owner decision 23 (c))\n')[0], 0)


class Terms(TermsSourcesStage, G8Case):
    BASE = 'decision 25: (a) [owner]\n'

    def check(self, change=None, files=None, verdicts=None, base=None, drop=()):
        folder = files if files is not None else self.build_files()
        reads = verdicts if verdicts is not None else self.verdicts()
        args = ('terms', '--stage', 'build', '--dir', folder, '--sets', os.path.join(folder, 'sets.jsonl'), '--verdicts', reads, '--record', self.path('terminology.md'))
        return self.two_pass(args, self.BASE if base is None else base, 'terminology.md', change, drop)

    def test_passes_and_prints_composition_and_cannot_act(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn('sets s1: 2', out)
        self.assertIn('sets s1 with en-it: 2', out)
        self.assertIn('sets s1 with two en terms: 1', out)
        self.assertIn('qualifying forms s1 en: 3', out)
        self.assertIn('expansion s1 zh->en: cannot act (no set with terms in both languages)', out)
        self.assertIn('dense s1 en->it: cannot act (every canonical is English)', out)
        self.assertIn('terminology review: official entries by source marks only; drafted entries machine read by claude-opus-5-5; no human review', out)
        self.assertNotIn('Chinese: no admitted source', out)

    def test_chinese_line_without_a_chinese_term(self):
        code, out = self.check(files=self.build_files(s2=None, union=False), verdicts=self.verdicts([]),
                               base=self.BASE + 'source 2 reviewed: not used (owner decision 23 (b))\n')
        self.assertEqual(code, 0, out)
        self.assertIn('Chinese: no admitted source (rows T-01 and T-04); no build holds a Chinese term', out)

    def fails(self, *texts, **extra):
        code, out = self.check(**extra)
        self.assertEqual(code, 1, out)
        for one in texts:
            self.assertIn(one, out)

    def test_other_header_fails(self):
        folder = self.build_files()
        path = os.path.join(folder, 's1-iate.csv')
        with open(path, encoding='utf-8') as handle:
            body = handle.read()
        write(path, body.replace('canonical,variants', 'term,variants', 1))
        self.fails('header', files=folder)

    def test_more_than_5000_rows_fails(self):
        many = [(f'amber ledger {chr(97 + n % 26)}{n}', [f'registro ambra {n}'], f'T-07 e{n} r1 abcd1234') for n in range(5001)]
        self.fails('more than 5000 rows', files=self.build_files(s1=many, s2=None, union=False), verdicts=self.verdicts([]))

    def test_row_form_fails(self):
        for cell, said in ((3, 'translation'), (2, 'it'), (4, 'replace')):
            with self.subTest(cell=cell):
                rows_ = [S1_ROWS[0] + ({cell: said},), S1_ROWS[1]]
                self.fails('kind `synonym`', files=self.build_files(s1=rows_, union=False))

    def test_translation_column_fails(self):
        self.fails('translation column', files=self.build_files(s1=[S1_ROWS[0] + ({7: 'en'},), S1_ROWS[1]], union=False))

    def test_more_than_16_variants_fails(self):
        rows_ = [('amber ledger', [f'registro ambra {chr(97 + n)}' for n in range(17)], 'T-07 e1 r1 abcd1234')]
        self.fails('more than 16 variants', files=self.build_files(s1=rows_, union=False))

    def test_term_length_fails(self):
        self.fails('2 to 64 characters', files=self.build_files(s1=[('amber ledger', ['r'], 'T-07 e1 r1 abcd1234')], union=False))

    def test_han_term_under_two_characters_fails(self):
        self.fails('Han characters only', files=self.build_files(s2=[('velvet margin', ['丝x'], 'T-03 a1 v1 abcd1234 drafted')], union=False),
                   verdicts=self.verdicts([('velvet margin', ['丝x'], '')]))

    def test_parenthesis_fails(self):
        self.fails('parenthesis', files=self.build_files(s1=[('amber ledger', ['registro (ambra)'], 'T-07 e1 r1 abcd1234')], union=False))

    def test_term_in_two_rows_fails(self):
        rows_ = [('amber ledger', ['registro ambra'], 'T-07 e1 r1 abcd1234'), ('quartz figure', ['registro ambra'], 'T-07 e2 r1 abcd1234')]
        self.fails('two rows', files=self.build_files(s1=rows_, union=False))

    def test_canonical_that_is_a_variant_elsewhere_fails(self):
        rows_ = [('amber ledger', ['registro ambra'], 'T-07 e1 r1 abcd1234'), ('registro ambra', ['quartz figure'], 'T-07 e2 r1 abcd1234')]
        self.fails('stand as a variant', files=self.build_files(s1=rows_, union=False))

    def test_drafted_term_without_ok_fails(self):
        self.fails('without the verdict `ok`', verdicts=self.verdicts(skip=('丝绒边际',)))
        self.fails('without the verdict `ok`', verdicts=self.verdicts(verdict='error'))

    def test_sets_not_describing_the_rows_fails(self):
        self.fails('describe no row', files=self.build_files(extra_sets=[{'build': 's1', 'row_key': '0' * 16, 'canonical_language': 'en', 'variant_languages': []}]))
        self.fails('holds no line', files=self.build_files(sets_change=lambda sets: sets.pop(0)))

    def test_sets_marking_a_han_term_otherwise_fails(self):
        def change(sets):
            sets[2]['variant_languages'] = ['it', 'en']
        self.fails('Han term', files=self.build_files(sets_change=change))

    def test_sets_marking_the_canonical_otherwise_fails(self):
        def change(sets):
            sets[0]['canonical_language'] = 'it'
        self.fails('canonical as another language', files=self.build_files(sets_change=change))

    def test_hash_composition_cannot_act_reviewed_lines_differ_fail(self):
        for old, new in (('build file sha256: union.csv ', 'build file sha256: union.csv 0'), ('sets s1: 2', 'sets s1: 3'),
                         ('source 1 reviewed: importable (source marks only)', 'source 1 reviewed: importable'),
                         ('drafted entries machine read by claude-opus-5-5', 'drafted entries machine read by claude-fable-5-2')):
            with self.subTest(line=old):
                self.fails('differs', change=lambda body, old=old, new=new: body.replace(old, new, 1))

    def test_missing_cannot_act_line_fails(self):
        self.fails('no line "expansion s1 zh->en', drop=('expansion s1 zh->en',))

    def test_stale_cannot_act_line_fails(self):
        self.fails('gives the arm a means', change=lambda body: body + 'expansion s1 en->it: cannot act (no set with terms in both languages)\n')

    def test_no_source_reading_beside_a_row_fails(self):
        self.fails('stands beside a build row', change=lambda body: body + 'terminology build: not built (no source)\n')


RESOURCES_BODY = '''# resources (fixture)

| Row | Resource | eval | train | serve |
|-----|----------|------|-------|-------|
| T-03 | invented labels | admitted | admitted | admitted |
| T-07 | invented export | admitted | admitted | admitted |
| T-08 | invented glossary | admitted | admitted | admitted |
'''


ANCHOR_ROWS = [('velvet margin', ['margine velluto', 'margine soffice', '丝绒边际']), ('amber ledger', [f'registro ambra {chr(97 + n)}' for n in range(10)])]


class TermRead(G8Case):
    def files(self, verdicts=None, drafted_change=None, requests_change=None):
        anchors = [{'anchor_key': tkey(canonical), 'row': 'T-03', 'label': canonical, 'definition': f'an invented definition of {canonical}'} for canonical, _ in ANCHOR_ROWS]
        drafted = [{'anchor_key': tkey(canonical), 'term_key': tkey(term), 'language': term_langs([term])[0], 'term': term}
                   for canonical, variants in ANCHOR_ROWS for term in variants]
        if drafted_change:
            drafted_change(drafted)
        lines = [{'anchor_key': one['anchor_key'], 'term_key': one['term_key'], 'language': one['language'], 'verdict': 'ok', 'basis': 'read'} for one in drafted]
        if verdicts:
            verdicts(lines)
        requests = [{'anchor_key': anchor['anchor_key'], 'variables': {'label': sha_text(anchor['label']), 'definition': sha_text(anchor['definition'])}} for anchor in anchors]
        if requests_change:
            requests_change(requests)
        return (jsonl(self.path('read', 'machine-read.jsonl'), lines), jsonl(self.path('draft', 'drafted.jsonl'), drafted),
                jsonl(self.path('build', 'anchors.jsonl'), anchors), jsonl(self.path('draft', 'requests.jsonl'), requests))

    def check(self, change=None, **extra):
        verdicts, drafted, anchors, requests = self.files(**extra)
        args = ('term-read', '--verdicts', verdicts, '--drafted', drafted, '--anchors', anchors, '--requests', requests,
                '--requests', jsonl(self.path('read', 'requests.jsonl'), []), '--record', self.path('terminology.md'))
        return self.two_pass(args, '', 'terminology.md', change)

    def test_passes(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn('machine-read terms: 13', out)
        self.assertIn('terms kept by occurrence it: 12', out)
        self.assertIn('G8-6 rejection: none above 10%', out)

    def test_one_verdict_per_kept_drafted_term(self):
        code, out = self.check(verdicts=lambda lines: lines.pop())
        self.assertEqual(code, 1, out)
        self.assertIn('one line per kept drafted term', out)
        self.assertEqual(self.check(verdicts=lambda lines: lines.append(dict(lines[0], term_key='f' * 16)))[0], 1)

    def test_key_twice_fails(self):
        code, out = self.check(verdicts=lambda lines: lines.append(dict(lines[0])))
        self.assertEqual(code, 1, out)
        self.assertIn('stands twice', out)

    def test_malformed_line_fails(self):
        self.assertEqual(self.check(verdicts=lambda lines: lines[0].pop('language'))[0], 1)

    def test_none_without_reason_kind_fails(self):
        def change(lines):
            lines[0].update(verdict='none', basis='forgot')
        self.assertEqual(self.check(verdicts=change)[0], 1)

        def registered(lines):
            lines[0].update(verdict='none', basis='refusal')
        self.assertEqual(self.check(verdicts=registered)[0], 0)

    def test_drafted_term_of_an_unknown_anchor_fails(self):
        def change(drafted):
            drafted.append({'anchor_key': 'c' * 16, 'term_key': 'd' * 16, 'language': 'it', 'term': 'x'})
        code, out = self.check(drafted_change=change)
        self.assertEqual(code, 1, out)
        self.assertIn('not in the anchors file', out)

    def test_request_field_that_is_no_field_fails(self):
        def change(requests):
            requests[0]['variables']['label'] = sha_text('an invented text from elsewhere')
        code, out = self.check(requests_change=change)
        self.assertEqual(code, 1, out)
        self.assertIn('compared by hash', out)

    def test_count_and_sha_lines_differ_fail(self):
        for old, new in (('machine-read ok: 13', 'machine-read ok: 12'), ('machine-read file sha256: ', 'machine-read file sha256: 0')):
            with self.subTest(line=old):
                self.assertEqual(self.check(change=lambda body, old=old, new=new: body.replace(old, new))[0], 1)

    def test_g8_6_rejection_above_ten_percent(self):
        def two_errors(lines):
            for one in [line for line in lines if line['language'] == 'it'][:2]:
                one['verdict'] = 'error'
        code, out = self.check(verdicts=two_errors)
        self.assertEqual(code, 0, out)
        self.assertIn('G8-6 rejection: high (it)', out)

        def one_error(lines):
            [line for line in lines if line['language'] == 'it'][0]['verdict'] = 'error'
        self.assertIn('G8-6 rejection: none above 10%', self.check(verdicts=one_error)[1])
        code, out = self.check(verdicts=two_errors, change=lambda body: body.replace('high (it)', 'none above 10%'))
        self.assertEqual(code, 1, out)


class TermCanAct(G8Case):
    def items(self, questions, split='dev'):
        items = []
        for n, (cell, question) in enumerate(questions):
            item = dev_item('fl' if cell in SAME_CELLS else 'xf', cell, n + 1)
            item.update(question=question, split=split)
            items.append(item)
        return jsonl(self.path('dev.jsonl'), items)

    def check(self, questions, change=None, s1=(('amber ledger', ['registro ambra'], 'T-07 e1 r1 abcd1234'), ('café note', ['nota caffè'], 'T-07 e2 r1 abcd1234')),
              s2=(('velvet margin', ['丝绒边际'], 'T-03 a1 v1 abcd1234 drafted'),), split='dev'):
        folder = self.build_files(s1=list(s1), s2=list(s2), union=False)
        args = ('term-can-act', '--build-dir', folder, '--sets', os.path.join(folder, 'sets.jsonl'), '--items', self.items(questions, split), '--record', self.path('terminology-arms.md'))
        return self.two_pass(args, '', 'terminology-arms.md', change)

    QUESTIONS = [('en->en', 'Is the AMBER   Ledger kept?'), ('en->en', 'Are amber ledgers kept?'), ('en->en', 'Is the Cafe Note signed?'),
                 ('zh->zh', '这个丝绒边际是多少？'), ('it->it', 'Il registro ambra è chiuso?'), ('it->it', 'Una nota qualsiasi?')]

    def test_normalised_match_latin_whole_word_han_substring(self):
        code, out = self.check(self.QUESTIONS)
        self.assertEqual(code, 0, out)
        self.assertIn('expected matches s1 en->en: 2 of 3', out)
        self.assertIn('expected matches s2 zh->zh: 1 of 1', out)
        self.assertIn('expected matches s1 it->it: 1 of 2', out)
        self.assertIn('expected qualifying forms s1 en->en: 2 of 3', out)
        self.assertIn('expected matches s1 all: 3 of 6', out)

    def test_item_not_dev_fails(self):
        code, out = self.check(self.QUESTIONS, split='test')
        self.assertEqual(code, 1, out)
        self.assertIn('not of split dev', out)

    def test_line_differs_fails(self):
        self.assertEqual(self.check(self.QUESTIONS, change=lambda body: body.replace('expected matches s1 en->en: 2 of 3', 'expected matches s1 en->en: 3 of 3'))[0], 1)


class TermDryRuns(G8Case):
    def check(self, change=None, request=None, response=None, skip=()):
        folder = self.build_files()
        dry = self.path('dry-runs')
        for name in sorted(os.listdir(folder)):
            if not name.endswith('.csv') or name in skip:
                continue
            with open(os.path.join(folder, name), encoding='utf-8') as handle:
                sent = {'layer': 'workspace', 'organization_id': ORG_L8, 'mode': 'merge', 'format': 'csv', 'dry_run': True, 'csv': handle.read()}
            answer = {'report': {'applied': False, 'create': 2, 'update': 0, 'unchanged': 0, 'delete': 0, 'issues': [{'severity': 'warning', 'code': 'w'}]}}
            if request:
                request(name, sent)
            if response:
                answer = response(name, answer)
            stem = name[:-4]
            write(os.path.join(dry, stem + '.dry-run.request.json'), json.dumps(sent))
            write(os.path.join(dry, stem + '.dry-run.response.json'), json.dumps(answer))
        args = ('term-dry-runs', '--dir', dry, '--build-dir', folder, '--tenants', self.orgs(), '--record', self.path('terminology.md'))
        return self.two_pass(args, '', 'terminology.md', change)

    def test_passes(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn('dry run files: 3', out)
        self.assertIn('dry run issues: 3', out)
        self.assertIn('entries written to the store: 0', out)

    def test_file_without_its_answer_fails(self):
        self.assertEqual(self.check(skip=('union.csv',))[0], 1)

    def test_request_csv_not_the_build_file_fails(self):
        self.assertEqual(self.check(request=lambda name, sent: sent.update(csv=sent['csv'] + 'extra,row\n'))[0], 1)

    def test_request_other_layer_organisation_or_dry_run_fails(self):
        for key, said in (('layer', 'shared'), ('organization_id', ORG_R8), ('dry_run', False)):
            with self.subTest(key=key):
                self.assertEqual(self.check(request=lambda name, sent, key=key, said=said: sent.update({key: said}))[0], 1)

    def test_applied_answer_fails(self):
        def applied(name, answer):
            answer['report']['applied'] = True
            return answer
        self.assertEqual(self.check(response=applied)[0], 1)

    def test_error_issue_fails_also_in_a_422_body(self):
        self.assertEqual(self.check(response=lambda name, answer: {'status': 422, 'issues': [{'severity': 'error', 'code': 'bad_row'}]})[0], 1)

    def test_count_line_differs_fails(self):
        self.assertEqual(self.check(change=lambda body: body.replace('dry run issues: 3', 'dry run issues: 0'))[0], 1)


class TermLayers(G8Case):
    def check(self, layer_rows, *flags, query=None):
        request, response = self.saved('term-layers', 'term-layers', layer_rows)
        if query:
            write(request, json.dumps({'query': query}))
        return run('term-layers', '--request', request, '--response', response, '--tenants', self.orgs(), *(flags or ('--only-l',)))

    def layers(self, l=5, shared=0, r=0, e=0):
        return [{'layer_key': 'o:' + ORG_E8, 'version': 0, 'entries_sha256': K.EMPTY_SHA, 'entries': e},
                {'layer_key': 'o:' + ORG_L8, 'version': 3, 'entries_sha256': 'a' * 64, 'entries': l},
                {'layer_key': 'o:' + ORG_R8, 'version': 0, 'entries_sha256': K.EMPTY_SHA, 'entries': r},
                {'layer_key': 'shared', 'version': 1, 'entries_sha256': 'b' * 64, 'entries': shared}]

    def test_only_l_passes(self):
        code, out = self.check(self.layers())
        self.assertEqual(code, 0, out)

    def test_only_l_fails_on_shared_layer_entries(self):
        code, out = self.check(self.layers(shared=1))
        self.assertEqual(code, 1, out)
        self.assertIn('shared layer, R or E', out)
        for change in ({'r': 2}, {'e': 1}):
            with self.subTest(change=change):
                self.assertEqual(self.check(self.layers(**change))[0], 1)

    def test_expect_empty(self):
        self.assertEqual(self.check(self.layers(l=0), '--expect-empty')[0], 0)
        self.assertEqual(self.check(self.layers(l=1), '--expect-empty')[0], 1)

    def test_request_not_registered_fails(self):
        self.assertEqual(self.check(self.layers(), query='select * from public.rag_term_layers')[0], 1)

    def test_flags_exclude_each_other(self):
        self.assertEqual(self.check(self.layers(), '--only-l', '--expect-empty')[0], 2)

    def test_never_prints_an_id(self):
        for layer_rows, flags in ((self.layers(shared=1, r=2), ('--only-l',)), (self.layers(), ('--expect-empty',)), (self.layers(), ('--only-l',))):
            code, out = self.check(layer_rows, *flags)
            self.assertIsNone(UUID_RE.search(out), out)


class TermApplies(G8Case):
    def pair(self, label, mode, seen, version, counts=(3, 0, 0, 0), org=ORG_L8, expected=None, dry=True, applied=True, apply_counts=None):
        folder = self.path('imports')
        report = dict(zip(('create', 'update', 'unchanged', 'delete'), counts))
        if dry:
            write(os.path.join(folder, label + '.dry-run.request.json'), json.dumps({'layer': 'workspace', 'organization_id': org, 'mode': mode, 'dry_run': True}))
            write(os.path.join(folder, label + '.dry-run.response.json'), json.dumps({'report': dict(report, applied=False, layer_version_seen=seen)}))
        write(os.path.join(folder, label + '.apply.request.json'), json.dumps({'layer': 'workspace', 'organization_id': org, 'mode': mode, 'dry_run': False,
                                                                                'expected_version': seen if expected is None else expected}))
        answer = {'report': dict(dict(zip(('create', 'update', 'unchanged', 'delete'), apply_counts or counts)), applied=applied, layer_version_seen=seen),
                  'layer_version': version, 'entries_sha256': hashlib.sha256(label.encode()).hexdigest()}
        write(os.path.join(folder, label + '.apply.response.json'), json.dumps(answer))
        return folder

    def standard(self, **union_change):
        self.pair('s1.s1-iate', 'replace', 0, 1)
        self.pair('union.s1-iate', 'replace', 1, 2)
        return self.pair('union.s2-drafted', union_change.pop('mode', 'merge'), 2, 3, **union_change)

    def check(self, folder, change=None):
        return self.two_pass(('term-applies', '--dir', folder, '--tenants', self.orgs(), '--record', self.path('terminology-arms.md')), '', 'terminology-arms.md', change)

    def test_passes(self):
        code, out = self.check(self.standard())
        self.assertEqual(code, 0, out)
        self.assertIn('entries after import (union): 6', out)
        self.assertIn('layer version (union): 3', out)
        self.assertIn('layer version (s1): 1', out)

    def test_apply_without_its_dry_run_fails(self):
        code, out = self.check(self.standard(dry=False))
        self.assertEqual(code, 1, out)
        self.assertIn('without its saved dry run', out)

    def test_merge_before_replace_fails(self):
        self.pair('union.s1-iate', 'merge', 1, 2)
        code, out = self.check(self.pair('union.s2-drafted', 'replace', 2, 3))
        self.assertEqual(code, 1, out)
        self.assertIn('`merge` comes before its `replace`', out)

    def test_second_replace_fails(self):
        self.assertIn('second `replace`', self.check(self.standard(mode='replace'))[1])

    def test_other_counts_than_its_dry_run_fail(self):
        self.assertEqual(self.check(self.standard(apply_counts=(2, 0, 1, 0)))[0], 1)

    def test_apply_not_marked_applied_fails(self):
        self.assertEqual(self.check(self.standard(applied=False))[0], 1)

    def test_other_organisation_fails(self):
        self.assertEqual(self.check(self.standard(org=ORG_R8))[0], 1)

    def test_expected_version_not_the_dry_run_one_fails(self):
        self.assertIn('expected_version', self.check(self.standard(expected=1))[1])

    def test_entries_and_version_lines_differ_fail(self):
        for old, new in (('entries after import (union): 6', 'entries after import (union): 5'), ('layer version (union): 3', 'layer version (union): 2')):
            with self.subTest(line=old):
                self.assertEqual(self.check(self.standard(), change=lambda body, old=old, new=new: body.replace(old, new))[0], 1)

    def test_import_that_wrote_nothing_fails(self):
        self.assertEqual(self.check(self.pair('s2.s2-drafted', 'replace', 0, 1, counts=(0, 0, 0, 0)))[0], 1)


class TermIso(G8Case):
    def runs(self, l_matches=(0, 2, 0), e=None, r=None, cold=(12, 30, 18, 9, 21)):
        def trace(matches, status='ok', took=None):
            one = {'item_id': f'item-{matches}', 'stage_counts': {'terminology': {'matches': matches}}, 'stage_status': {'terminology': status}}
            if took is not None:
                one['stage_latency_ms'] = {'terminology': took}
            return one
        jsonl(self.path('iso-l', 'traces.jsonl'), [trace(one) for one in l_matches])
        jsonl(self.path('iso-e', 'traces.jsonl'), e or [trace(0) for _ in range(5)])
        jsonl(self.path('iso-r', 'traces.jsonl'), r or [trace(0) for _ in range(5)])
        for index, took in enumerate(cold, 1):
            jsonl(self.path('cold', str(index), 'traces.jsonl'), [trace(1, took=took)])
        return trace

    def check(self, change=None, **extra):
        self.runs(**extra)
        args = ('term-iso', '--l', self.path('iso-l'), '--e', self.path('iso-e'), '--r', self.path('iso-r'), '--cold', self.path('cold'), '--record', self.path('terminology-arms.md'))
        return self.two_pass(args, '', 'terminology-arms.md', change)

    def test_passes(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn('terminology cold load: 30 ms (p95 of 5)', out)
        self.assertIn('G8-11: PASS', out)
        self.assertIn('G8-11 isolation: PASS', out)

    def test_match_in_e_or_r_fails(self):
        match = {'item_id': 'x', 'stage_counts': {'terminology': {'matches': 1}}, 'stage_status': {'terminology': 'ok'}}
        not_ok = {'item_id': 'y', 'stage_counts': {'terminology': {'matches': 0}}, 'stage_status': {'terminology': 'timeout'}}
        for name, found in (('e', [match]), ('r', [match]), ('r', [not_ok]), ('e', [not_ok])):
            with self.subTest(org=name, trace=found[0]['item_id']):
                code, out = self.check(**{name: found})
                self.assertEqual(code, 1, out)
                self.assertIn('G8-11 isolation', out)

    def test_l_without_a_match_fails(self):
        self.assertEqual(self.check(l_matches=(0, 0))[0], 1)

    def test_cold_load_not_the_largest_fails(self):
        self.assertEqual(self.check(change=lambda body: body.replace('terminology cold load: 30 ms', 'terminology cold load: 21 ms'))[0], 1)

    def test_g8_11_follows_the_cold_load(self):
        code, out = self.check(cold=(12, 60, 18, 9, 21))
        self.assertEqual(code, 0, out)
        self.assertIn('G8-11: above the chat timeout', out)
        self.assertEqual(self.check(cold=(12, 60, 18, 9, 21), change=lambda body: body.replace('G8-11: above the chat timeout', 'G8-11: PASS'))[0], 1)


class LayerState(G8Case):
    def versions(self, name, version, entries):
        return self.rec(name, json.dumps({'workspace': {'version': version, 'entries_sha256': entries}, 'shared': {'version': 1, 'entries_sha256': 'b' * 64}}))

    def check(self, versions, body, *flags, label='layer before'):
        return run('layer-state', '--versions', versions, '--record', self.rec('terminology-arms.md', body), '--label', label, *flags)

    def test_label_against_the_answer(self):
        self.assertEqual(self.check(self.versions('v.json', 4, 'c' * 64), f'layer before: version 4, entries sha256 {"c" * 64}, recorded 2026-12-08T10:00\n')[0], 0)
        self.assertEqual(self.check(self.versions('v.json', 4, 'c' * 64), f'layer before: version 3, entries sha256 {"c" * 64}\n')[0], 1)

    def test_never_written_layer_reads_version_0_and_the_empty_hash(self):
        self.assertEqual(self.check(self.versions('v.json', 0, None), f'layer before: version 0, entries sha256 {K.EMPTY_SHA}\n')[0], 0)

    def test_equals_label(self):
        body = f'layer before dry runs: version 2, entries sha256 {"c" * 64}\nlayer after dry runs: version 2, entries sha256 {"c" * 64}\n'
        self.assertEqual(self.check(self.versions('v.json', 2, 'c' * 64), body, '--equals-label', 'layer before dry runs', label='layer after dry runs')[0], 0)
        body = f'layer before dry runs: version 2, entries sha256 {"d" * 64}\nlayer after dry runs: version 2, entries sha256 {"c" * 64}\n'
        self.assertEqual(self.check(self.versions('v.json', 2, 'c' * 64), body, '--equals-label', 'layer before dry runs', label='layer after dry runs')[0], 1)

    def test_first_before(self):
        line = f'layer before: version 0, entries sha256 {K.EMPTY_SHA}, recorded 2026-12-08T10:00\n'
        versions = self.versions('v.json', 0, None)
        self.assertEqual(self.check(versions, line + 'owner go W-16-1: 2026-12-08T10:05\n', '--first-before', 'W-16')[0], 0)
        self.assertEqual(self.check(versions, line + line + 'owner go W-16-1: 2026-12-08T10:05\n', '--first-before', 'W-16')[0], 1)
        self.assertEqual(self.check(versions, 'owner go W-16-1: 2026-12-08T10:05\n' + line, '--first-before', 'W-16')[0], 1)

    def test_build_label(self):
        imports = self.path('imports')
        write(os.path.join(imports, 's1.s1-iate.apply.response.json'), json.dumps({'layer_version': 1, 'entries_sha256': 'e' * 64}))
        write(os.path.join(imports, 's1.s1-iate-b.apply.response.json'), json.dumps({'layer_version': 2, 'entries_sha256': 'f' * 64}))
        before = f'layer before: version 0, entries sha256 {K.EMPTY_SHA}\n'
        flags = ('--build-label', 'final layer build', '--imports', imports, '--before-label', 'layer before')
        kept = before + 'terminology expansion: kept (s1)\nfinal layer build: s1\n'
        self.assertEqual(self.check(self.versions('v.json', 2, 'f' * 64), kept + f'final layer: version 2, entries sha256 {"f" * 64}\n', *flags, label='final layer')[0], 0)
        self.assertEqual(self.check(self.versions('v.json', 1, 'e' * 64), kept + f'final layer: version 1, entries sha256 {"e" * 64}\n', *flags, label='final layer')[0], 1)
        restored = before + 'terminology expansion: not kept\nfinal layer build: restored\n'
        self.assertEqual(self.check(self.versions('v.json', 3, None if False else K.EMPTY_SHA), restored + f'final layer: version 3, entries sha256 {K.EMPTY_SHA}\n', *flags, label='final layer')[0], 0)
        self.assertEqual(self.check(self.versions('v.json', 3, K.EMPTY_SHA), restored.replace('not kept', 'kept (s1)') + f'final layer: version 3, entries sha256 {K.EMPTY_SHA}\n', *flags, label='final layer')[0], 1)
        self.assertEqual(self.check(self.versions('v.json', 2, 'f' * 64), kept.replace('build: s1', 'build: s2') + f'final layer: version 2, entries sha256 {"f" * 64}\n', *flags, label='final layer')[0], 1)


class ReadingsG8(unittest.TestCase):
    """Results of rule set g8 with traces under a runs root; the record carries the lines the command prints."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dev = readings_dev()
        self.dev_file = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.dev)
        self.answerable = [item for item in self.dev if item['answerable']]
        self.sizes = K.set_sizes({cell: sum(1 for item in self.answerable if K.item_cell(item) == cell) for cell in CELLS})
        self.build_record = os.path.join(self.tmp.name, 'terminology.md')
        write(self.build_record, 'source 1 reviewed: importable (source marks only)\nsource 2 reviewed: importable (machine read)\n')

    def tearDown(self):
        self.tmp.cleanup()

    def arm(self, name, kind, words=None, status='run', fired=1.0, run=None, dense=False, sets_change=None):
        arm = {'name': name, 'kind': kind, 'status': status, 'run': run or 'runs/' + (name.split('@')[1] if kind == 'expansion' and '@' in name else (kind if kind != 'base' else 'base')), 'sets': {}}
        if status != 'run':
            return arm
        for set_name in POOLED + CELLS:
            word = (words or {}).get(set_name, 'none')
            pair = word if isinstance(word, tuple) else (word, word)
            arm['sets'][set_name] = {'n': self.sizes[set_name], 'mean': {'recall_at_10': 0.5, 'mrr': 0.4},
                                     'diff': {'recall_at_10': interval(pair[0]), 'mrr': interval(pair[1])}}
        if sets_change:
            sets_change(arm['sets'])
        traces = []
        for index, item in enumerate(self.dev):
            hit = (index % 100) < fired * 100
            counts = {'terminology': {'matches': 1 if hit else 0}}
            if dense:
                counts['terminology']['dense_variants'] = 1 if hit else 0
            traces.append({'item_id': item['id'], 'stage_counts': counts})
        jsonl(os.path.join(self.tmp.name, arm['run'], 'traces.jsonl'), traces)
        return arm

    def build(self, arms, body='', change=None, drop=(), top=None):
        results = dict({'rules': 'g8', 'seed': 20261128, 'resamples': 10000, 'reference': 'f8b-terms-base', 'sets': self.sizes, 'arms': arms}, **(top or {}))
        results_path = os.path.join(self.tmp.name, 'results.json')
        write(results_path, json.dumps(results))
        record = os.path.join(self.tmp.name, 'terminology-arms.md')
        args = ('readings', '--rules', 'g8', '--results', results_path, '--items', self.dev_file, '--record', record,
                '--build-record', self.build_record, '--runs', os.path.join(self.tmp.name, 'runs'))
        write(record, body)
        code, out = run(*args)
        printed = [one for one in out.splitlines() if ': ' in one and not one.startswith(('FAIL', '  ', 'ok ')) and not one.startswith(drop)]
        text_ = body + ''.join(one + '\n' for one in printed)
        write(record, change(text_) if change else text_)
        self.first = out
        return run(*args)

    def base(self):
        return self.arm('f8b-terms-base', 'base')

    def test_expansion_arms_and_keep_lines(self):
        arms = [self.base(), self.arm('f8t-terms@s1', 'expansion', {'all': 'better'}), self.arm('f8t-terms@s2', 'expansion'),
                self.arm('f8t-terms@union', 'expansion', status='not run (fewer than two kept sources)')]
        code, out = self.build(arms)
        self.assertEqual(code, 0, out)
        self.assertIn('G8-13 f8t-terms@s1 all: recall_at_10 shown better; mrr shown better', out)
        self.assertIn('G8-14 f8t-terms@s1: kept', out)
        self.assertIn('G8-14 f8t-terms@s2: not kept', out)
        self.assertIn('terminology expansion: kept (s1)', out)
        self.assertIn(f'items with a match f8t-terms@s1 all: {self.sizes["all"]} of {self.sizes["all"]}', out)
        self.assertIn('not read (cell below 30): cross', out)
        self.assertIn('refusal as served: not read by plan 11-16 (rule G8-13)', out)

    def test_set_size_differing_from_the_dev_file_fails(self):
        sizes = dict(self.sizes, all=self.sizes['all'] + 1)
        code, out = self.build([self.base(), self.arm('f8t-terms@s1', 'expansion')], top={'sets': sizes})
        self.assertEqual(code, 1, out)
        self.assertIn('set size differs', out)

    def test_arm_that_ran_without_an_interval_fails(self):
        def change(sets):
            sets['all']['diff'].pop('mrr')
        self.assertEqual(self.build([self.base(), self.arm('f8t-terms@s1', 'expansion', sets_change=change)])[0], 1)

    def test_not_run_line_the_keep_lines_do_not_support_fails(self):
        arms = [self.base(), self.arm('f8t-terms@s1', 'expansion', {'all': 'better'}), self.arm('f8t-terms@s2', 'expansion', {'all': 'better'}),
                self.arm('f8t-terms@union', 'expansion', status='not run (fewer than two kept sources)')]
        code, out = self.build(arms)
        self.assertEqual(code, 1, out)
        self.assertIn('keep lines do not support', out)

    def test_source_not_importable_needs_the_build_record(self):
        arms = [self.base(), self.arm('f8t-terms@s1', 'expansion'), self.arm('f8t-terms@s2', 'expansion', status='not run (source not importable)')]
        self.assertEqual(self.build(arms)[0], 1)
        write(self.build_record, 'source 1 reviewed: importable (source marks only)\nsource 2 reviewed: not used (owner decision 23 (b))\n')
        self.assertEqual(self.build(arms)[0], 0)

    def test_missing_or_differing_line_fails(self):
        arms = [self.base(), self.arm('f8t-terms@s1', 'expansion', {'all': 'better'})]
        self.assertEqual(self.build(arms, drop=('G8-14 f8t-terms@s1',))[0], 1)
        self.assertEqual(self.build(arms, change=lambda body: body.replace('terminology expansion: kept (s1)', 'terminology expansion: not kept'))[0], 1)

    def test_cannot_act_no_item_with_a_match(self):
        code, out = self.build([self.base(), self.arm('f8t-terms@s1', 'expansion', fired=0.0)])
        self.assertEqual(code, 0, out)
        self.assertIn('G8-13 f8t-terms@s1 all: cannot act (no item with a match)', out)
        self.assertIn('G8-14 f8t-terms@s1: not kept (not exercised)', out)

    def test_ranks_only_on_a_cell_the_composition_rules_out(self):
        write(self.build_record, 'source 1 reviewed: importable (source marks only)\nexpansion s1 zh->zh: cannot act (no set with two terms of the language)\n')
        code, out = self.build([self.base(), self.arm('f8t-terms@s1', 'expansion', {'zh->zh': 'worse'})])
        self.assertEqual(code, 0, out)
        self.assertIn('G8-13 f8t-terms@s1 zh->zh: cannot act (no set with two terms of the language); ranks only: recall_at_10 shown worse; mrr shown worse', out)
        self.assertIn('G8-14 f8t-terms@s1: not kept', out)

    def test_not_exercised_under_30_fired_items(self):
        code, out = self.build([self.base(), self.arm('f8t-terms@s1', 'expansion', {'all': 'better'}, fired=0.1)])
        self.assertEqual(code, 0, out)
        self.assertIn('; not exercised (', out)

    def test_dense_arm_reads_the_dense_variant(self):
        code, out = self.build([self.arm('f8t-terms@s1', 'base', run='runs/s1'), self.arm('f8d-terms-dense@s1', 'dense', {'cross': 'better', 'all': ('none', 'better')}, dense=True)],
                               top={'reference': 'f8t-terms@s1'})
        self.assertEqual(code, 0, out)
        self.assertIn(f'items with a dense variant all: {self.sizes["all"]} of {self.sizes["all"]}', out)
        self.assertIn('terminology dense: kept', out)

    def test_dictionary_arm_uses_the_expected_count(self):
        arms = [self.arm('f8t-terms@s1', 'base', run='runs/s1'), self.arm('f8x-terms-dictionary@s1', 'dictionary')]
        expected = ''.join(f'expected qualifying forms s1 {one}: 40 of {self.sizes[one]}\n' for one in POOLED + CELLS)
        code, out = self.build(arms, body=expected, top={'reference': 'f8t-terms@s1'})
        self.assertEqual(code, 0, out)
        self.assertIn('lexical dictionary: not kept', out)
        self.assertEqual(self.build(arms, top={'reference': 'f8t-terms@s1'})[0], 1)


# ---------------------------------------------------------------- group G9: translation (plan 11-25, task 2)

KB_LANGUAGES = 'export const TRANSLATE_SHARE_THRESHOLD = 0.2;\nconst MAX_TARGETS = 2;\n'
REWRITE_GATE = ("export const GATE_RULE_IDS = [\n  'R0_TOO_SHORT',\n  'R1_PRONOUN',\n  'R8_LANGUAGE_MISMATCH',\n] as const;\n"
                'const TRANSLATE_MAX_SHARE = 0.2;\n'
                "const TRANSFORM_ORDER: readonly Transform[] = ['condense_history', 'normalize_dates', 'decompose', 'expand', 'translate'];\n")
CODE_KB, CODE_GATE = 'src/lib/rag/query/kb-languages.ts', 'src/lib/rag/query/rewrite-gate.ts'


class G9Git(unittest.TestCase):
    """A fixture repository whose first commit holds the two code files with the registered constants; a later commit on
    main changes the threshold, and a commit on a side branch is no ancestor of HEAD."""

    @classmethod
    def setUpClass(cls):
        cls.fx = LaterFixture(extra={CODE_KB: KB_LANGUAGES, CODE_GATE: REWRITE_GATE})
        cls.good = cls.fx.a
        cls.fx.git('checkout', '-q', '-b', 'side')
        write(os.path.join(cls.fx.root, CODE_KB), KB_LANGUAGES + '// side\n')
        cls.side = cls.fx.commit('side change')
        cls.fx.git('checkout', '-q', 'main')
        write(os.path.join(cls.fx.root, CODE_KB), KB_LANGUAGES.replace('0.2', '0.3'))
        cls.changed = cls.fx.commit('threshold changed')
        write(os.path.join(cls.fx.root, CODE_KB), KB_LANGUAGES.replace('0.3', '0.2'))
        os.remove(os.path.join(cls.fx.root, CODE_GATE))
        cls.missing = cls.fx.commit('gate file removed')
        write(os.path.join(cls.fx.root, CODE_GATE), REWRITE_GATE)
        cls.fx.commit('gate file back')
        cls.work = os.path.join(cls.fx.tmp.name, 'work')

    @classmethod
    def tearDownClass(cls):
        cls.fx.close()

    def path(self, *parts):
        return os.path.join(self.work, *parts)

    def constant(self, commit=None):
        return f'translate share constant: 0.2, at most 2 targets ({commit or self.good})\n'

    def two_pass(self, args, base, record, change=None, drop=()):
        write(record, base)
        code, out = self.fx.run(*args)
        printed = [one for one in G7Case.printed(out) if not one.startswith(drop)]
        body = base + ''.join(one + '\n' for one in printed)
        write(record, change(body) if change else body)
        return self.fx.run(*args)


class TranslateShares(G9Git):
    def check(self, commit=None, change=None, docs=(100, 5, 60, 35, 0), query=None, drop=()):
        request, response = self.path('shares.request.json'), self.path('shares.response.json')
        write(request, json.dumps({'query': query or K.SQL['language-shares'].replace('{tenant}', TENANT)}))
        write(response, json.dumps([dict(zip(('docs_total', 'docs_zh', 'docs_en', 'docs_it', 'docs_other'), docs))]))
        record = self.path('xling.md')
        return self.two_pass(('translate-shares', '--request', request, '--response', response, '--record', record, '--org', 'R'),
                             self.constant(commit), record, change, drop)

    def test_constants_read_at_the_named_commit(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn('share zh (R): 0.050', out)
        self.assertIn('translate fires for (R): zh', out)
        self.assertIn('translate targets zh (R): en, it', out)
        self.assertIn('translate targets en (R): none', out)
        code, out = self.check(commit=self.changed)
        self.assertEqual(code, 1, out)
        self.assertIn('are not 0.2 and 2', out)

    def test_commit_not_ancestor_fails(self):
        code, out = self.check(commit=self.side)
        self.assertEqual(code, 1, out)
        self.assertIn('no ancestor of HEAD', out)

    def test_constant_not_found_fails(self):
        self.assertEqual(self.check(commit=self.missing)[0], 1)

    def test_no_constant_line_fails(self):
        self.assertEqual(self.check(change=lambda body: body.replace('translate share constant', 'share constant'))[0], 1)

    def test_request_not_registered_fails(self):
        self.assertEqual(self.check(query='select count(*) from public.documents')[0], 1)

    def test_share_fires_and_targets_lines_differ_fail(self):
        for old, new in (('share en (R): 0.600', 'share en (R): 0.590'), ('translate fires for (R): zh', 'translate fires for (R): none'),
                         ('translate targets zh (R): en, it', 'translate targets zh (R): en')):
            with self.subTest(line=old):
                self.assertEqual(self.check(change=lambda body, old=old, new=new: body.replace(old, new))[0], 1)

    def test_no_language_fires(self):
        code, out = self.check(docs=(100, 30, 40, 30, 0))
        self.assertEqual(code, 0, out)
        self.assertIn('translate fires for (R): none', out)


class GateCounts(G9Git):
    def lines(self, items, expand=35, r8=0):
        out = []
        for index, item in enumerate(items):
            out.append({'item_id': item['id'], 'rules': {'R0_TOO_SHORT': index < 3, 'R1_PRONOUN': False, 'R8_LANGUAGE_MISMATCH': index < r8},
                        'transforms': {'condense_history': False, 'normalize_dates': index < 2, 'decompose': False, 'expand': index < expand, 'translate': False}})
        return out

    def check(self, change_lines=None, change=None, drop=(), commit=None):
        items = readings_dev()[:40]
        dev = jsonl(self.path('dev.jsonl'), items)
        lines = self.lines(items)
        if change_lines:
            change_lines(lines)
        record = self.path('xling.md')
        return self.two_pass(('gate-counts', '--file', jsonl(self.path('gate-count.jsonl'), lines), '--items', dev, '--record', record),
                             self.constant(commit), record, change, drop)

    def test_passes_with_zero_counts(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn('gate count items: 40 of 40', out)
        self.assertIn('rule R0_TOO_SHORT fired: 3 of 40', out)
        self.assertIn('R8 fired: 0 of 40', out)
        self.assertIn('transform expand planned: 35 of 40', out)
        self.assertIn('translated variants planned: 0 of 40', out)

    def test_not_exercised_below_30(self):
        code, out = self.check()
        self.assertIn('not exercised (2 items): normalize_dates', out)
        self.assertIn('not exercised (0 items): translate', out)
        self.assertNotIn('): expand', out)
        self.assertEqual(self.check(drop=('not exercised (2 items)',))[0], 1)
        code, out = self.check(change=lambda body: body + 'not exercised (35 items): expand\n')
        self.assertEqual(code, 1, out)
        self.assertIn('planned on 35 items', out)

    def test_not_one_line_per_dev_item_fails(self):
        self.assertEqual(self.check(change_lines=lambda lines: lines.pop())[0], 1)
        self.assertEqual(self.check(change_lines=lambda lines: lines.append(dict(lines[0])))[0], 1)

    def test_line_without_a_boolean_fails(self):
        self.assertEqual(self.check(change_lines=lambda lines: lines[0]['rules'].pop('R8_LANGUAGE_MISMATCH'))[0], 1)
        self.assertEqual(self.check(change_lines=lambda lines: lines[0]['transforms'].update(translate='no'))[0], 1)

    def test_count_line_differs_fails(self):
        self.assertEqual(self.check(change=lambda body: body.replace('rule R0_TOO_SHORT fired: 3 of 40', 'rule R0_TOO_SHORT fired: 2 of 40'))[0], 1)

    def test_rule_ids_read_at_the_commit(self):
        self.assertEqual(self.check(commit=self.side)[0], 1)
        self.assertEqual(self.check(commit=self.missing)[0], 1)


class MissRecovery(G9Git):
    def check(self, cross=3, ranks=None, change=None):
        self.fx.record('baseline-eval.md', f'cause cross-lingual miss: {cross}\n')
        misses = jsonl(self.path('misses.jsonl'), [{'item_id': f'i{n}', 'cause': 'cross-lingual miss' if n < 3 else 'table miss'} for n in range(5)])
        ranks = ranks if ranks is not None else [{'arm': 'voyage-4-large', 'item_id': 'i0', 'rank': 4}, {'arm': 'voyage-4-large', 'item_id': 'i1', 'rank': 11},
                                                 {'arm': 'qt-dense', 'item_id': 'i0', 'rank': 1}, {'arm': 'qt-dense', 'item_id': 'i1', 'rank': 10},
                                                 {'arm': 'qt-dense', 'item_id': 'i3', 'rank': 1}]
        record = self.path('xling.md')
        return self.two_pass(('miss-recovery', '--misses', misses, '--ranks', jsonl(self.path('ranks.jsonl'), ranks), '--record', record), '', record, change)

    def test_passes(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn('cross-lingual misses of the baseline: 3', out)
        self.assertIn('cross-lingual misses recovered qt-dense: 2 of 3', out)
        self.assertIn('cross-lingual misses recovered voyage-4-large: 1 of 3', out)

    def test_zero_accepted(self):
        code, out = self.check(ranks=[{'arm': 'voyage-4-large', 'item_id': 'i0', 'rank': None}])
        self.assertEqual(code, 0, out)
        self.assertIn('recovered voyage-4-large: 0 of 3', out)

    def test_miss_count_differs_from_the_baseline_fails(self):
        self.assertEqual(self.check(cross=4)[0], 1)

    def test_recovered_line_differs_fails(self):
        self.assertEqual(self.check(change=lambda body: body.replace('qt-dense: 2 of 3', 'qt-dense: 3 of 3'))[0], 1)

    def test_no_reference_rows_fails(self):
        self.assertEqual(self.check(ranks=[{'arm': 'qt-dense', 'item_id': 'i0', 'rank': 1}])[0], 1)


DRY_RUN = '''[Translation] dry run: model openai/gpt-4.1-nano, embedding profile openai-3-small-1536
  en: 120 chunks, 40000 input tokens, 44000 output tokens, $0.0222
  it: 100 chunks, 30000 input tokens, 33000 output tokens, $0.0166
  total: 220 chunks, estimated $0.0388 (list-price estimate)
exit: 2
'''
TRANSLATION_PRICES = '- price E-01 OpenRouter openai/gpt-4.1-nano input_tokens: 0.0000001\n- price E-01 OpenRouter openai/gpt-4.1-nano output_tokens: 0.0000004\n'


def translation_row(**change):
    row = {}
    for code, (eligible, size, translated, gaps, vectors, pending) in {'zh': (50, 40000, 0, 0, 0, 50), 'en': (120, 300000, 118, 2, 118, 0),
                                                                        'it': (100, 250000, 90, 0, 90, 10)}.items():
        row.update({f'eligible_{code}': eligible, f'eligible_bytes_{code}': size, f'translated_{code}': translated, f'gaps_{code}': gaps,
                    f'vectors_{code}': vectors, f'pending_{code}': pending})
    row.update(change)
    return [row]


class TranslationCounts(G8Case):
    def plan(self, change=None, query=None):
        request, response = self.saved('tc-plan', 'translation-counts', translation_row(translated_en=0, translated_it=0), tenant=TENANT)
        if query:
            write(request, json.dumps({'query': query}))
        return self.two_pass(('translation-counts', '--stage', 'plan', '--request', request, '--response', response, '--record', self.path('doc.md'),
                              '--targets', 'en', 'it'), '', 'doc.md', change)

    def test_plan_lines(self):
        code, out = self.plan()
        self.assertEqual(code, 0, out)
        self.assertIn('eligible en: 120 chunks', out)
        self.assertIn('target en moves: en->it, en->zh', out)
        self.assertIn('zh->en: cannot act (no translation into zh)', out)
        self.assertIn('same-language cells: ranks only', out)
        self.assertIn('translation storage projection en: 2 MB', out)
        self.assertNotIn('en->it: cannot act', out)

    def test_plan_line_differs_or_request_not_registered_fails(self):
        self.assertEqual(self.plan(change=lambda body: body.replace('eligible it: 100 chunks', 'eligible it: 99 chunks'))[0], 1)
        self.assertEqual(self.plan(query='select 1')[0], 1)

    def estimate(self, dry=DRY_RUN, change=None, copy=True, step='OS-18-1', margin=None):
        dry_path, prices = self.rec('dry-run-1.txt', dry), self.rec('prices.md', TRANSLATION_PRICES)
        base = ''.join(f'- `{line.strip()}`\n' for line in dry.splitlines() if line.strip() and not line.startswith('exit:')) if copy else ''
        args = ('translation-counts', '--stage', 'estimate', '--dry-run', dry_path, '--prices', prices, '--record', self.path('doc.md'), '--step', step,
                '--targets', 'en', 'it') + (('--margin', margin) if margin else ())
        return self.two_pass(args, base, 'doc.md', change)

    def test_estimate_lines(self):
        code, out = self.estimate()
        self.assertEqual(code, 0, out)
        self.assertIn('estimate OS-18-1 en: 40000 input tokens, 44000 output tokens', out)
        self.assertIn('estimate OS-18-1: $0.05', out)

    def test_estimate_above_the_cap_fails(self):
        big = DRY_RUN.replace('40000 input tokens, 44000 output tokens', '40000000 input tokens, 44000000 output tokens')
        code, out = self.estimate(dry=big)
        self.assertEqual(code, 1, out)
        self.assertIn('above the cap doc-translation', out)

    def test_dry_run_lines_not_copied_fail(self):
        self.assertEqual(self.estimate(copy=False)[0], 1)
        self.assertEqual(self.estimate(change=lambda body: body.replace('100 chunks', '101 chunks'))[0], 1)

    def test_total_not_the_counts_times_the_margin_fails(self):
        self.assertEqual(self.estimate(change=lambda body: body.replace('estimate OS-18-1: $0.05', 'estimate OS-18-1: $0.04'))[0], 1)
        code, out = self.estimate(margin='2.0')
        self.assertIn('estimate OS-18-1: $0.08', out)

    def done(self, row=None, outputs=None, change=None, flags=(), before=True):
        request, response = self.saved('tc-done', 'translation-counts', row or translation_row(), tenant=TENANT)
        folder = self.path('out-OS-18-1')
        os.makedirs(folder, exist_ok=True)
        for name in os.listdir(folder):
            os.remove(os.path.join(folder, name))
        for name, body in (outputs or {'en.txt': '  en: 118 translated, 2 gaps, 0 remaining\n[Translation] translated 118, gaps 2, remaining 0, estimated $0.0200\nexit: 0\n',
                                       'it.txt': '  it: 90 translated, 0 gaps, 10 remaining\n[Translation] translated 90, gaps 0, remaining 10, estimated $0.0150\nexit: 3\n'}).items():
            write(os.path.join(folder, name), body)
        base = 'translated en before: 0\ntranslated it before: 0\n' if before else ''
        return self.two_pass(('translation-counts', '--stage', 'done', '--request', request, '--response', response, '--record', self.path('doc.md'),
                              '--targets', 'en', 'it', '--outputs', folder) + tuple(flags), base, 'doc.md', change)

    def test_done_lines(self):
        code, out = self.done()
        self.assertEqual(code, 0, out)
        self.assertIn('target en: complete', out)
        self.assertIn('target it: incomplete (10 remaining at the cap)', out)
        self.assertIn('meter OS-18-1: $0.0350 (list-price meter, not the cost)', out)

    def test_vectors_other_than_translated_fails(self):
        self.assertEqual(self.done(row=translation_row(vectors_en=117))[0], 1)

    def test_remaining_or_complete_line_not_following_fails(self):
        self.assertEqual(self.done(change=lambda body: body.replace('remaining it: 10', 'remaining it: 0'))[0], 1)
        self.assertEqual(self.done(change=lambda body: body.replace('target it: incomplete (10 remaining at the cap)', 'target it: complete'))[0], 1)

    def test_outputs_differing_from_the_database_fail(self):
        outputs = {'en.txt': '  en: 100 translated, 2 gaps, 0 remaining\nexit: 0\n', 'it.txt': '  it: 90 translated, 0 gaps, 10 remaining\nexit: 3\n'}
        self.assertEqual(self.done(outputs=outputs)[0], 1)

    def test_output_without_exit_code_fails(self):
        outputs = {'en.txt': '  en: 118 translated, 2 gaps, 0 remaining\n', 'it.txt': '  it: 90 translated, 0 gaps, 10 remaining\nexit: 3\n'}
        code, out = self.done(outputs=outputs)
        self.assertEqual(code, 1, out)
        self.assertIn('no exit code', out)

    def test_meter_not_the_sum_fails(self):
        self.assertEqual(self.done(change=lambda body: body.replace('$0.0350', '$0.0300'))[0], 1)

    def test_none_complete(self):
        self.assertEqual(self.done(flags=('--none-complete',))[0], 1)
        row = translation_row(pending_en=5)
        outputs = {'en.txt': '  en: 118 translated, 2 gaps, 5 remaining\nexit: 3\n', 'it.txt': '  it: 90 translated, 0 gaps, 10 remaining\nexit: 3\n'}
        code, out = self.done(row=row, outputs=outputs, flags=('--none-complete',))
        self.assertEqual(code, 0, out)


class TranslationLegs(G8Case):
    def runs(self, name, traces):
        jsonl(self.path(name, 'f2-v2-dense', 'traces.jsonl'), traces)
        return self.path(name)

    def trace(self, item, legs_top=(), legs_low=()):
        candidates = [{'chunk_id': f'{item}-c{n}', 'legs': dict({'dense:0': n + 1}, **({f'dense_tr:{legs_top[n]}': 1} if n < len(legs_top) else {}))} for n in range(10)]
        candidates += [{'chunk_id': f'{item}-low', 'legs': {f'lexical_tr:{code}': 3 for code in legs_low}}]
        return {'item_id': item, 'candidates': candidates, 'kept': [{'chunk_id': one['chunk_id']} for one in candidates[:10]]}

    def check(self, traces, *flags, change=None):
        args = ('translation-legs', '--run', self.runs('1-on', traces), '--record', self.path('doc.md')) + flags
        return self.two_pass(args, '', 'doc.md', change)

    def test_none_fails_on_a_translation_leg(self):
        self.assertEqual(self.check([self.trace('a'), self.trace('b')], '--none')[0], 0)
        for traces in ([self.trace('a', legs_top=('en',))], [self.trace('a', legs_low=('it',))]):
            with self.subTest(traces=traces[0]['candidates'][0]['legs']):
                code, out = self.check(traces, '--none')
                self.assertEqual(code, 1, out)
                self.assertIn('translation leg on the off side', out)

    def test_targets_pass_with_their_lines(self):
        code, out = self.check([self.trace('a', legs_top=('en', 'it')), self.trace('b', legs_top=('it',), legs_low=('en',)), self.trace('c')], '--targets', 'en', 'it')
        self.assertEqual(code, 0, out)
        self.assertIn('items with a translation leg en: 2', out)
        self.assertIn('items with a translation leg it: 2', out)
        self.assertIn('items with a translation hit in the top 10: 2', out)

    def test_target_without_a_leg_or_a_top_10_hit_fails(self):
        self.assertEqual(self.check([self.trace('a', legs_top=('en',))], '--targets', 'en', 'it')[0], 1)
        self.assertEqual(self.check([self.trace('a', legs_top=('en',), legs_low=('it',))], '--targets', 'en', 'it')[0], 1)

    def test_leg_of_another_language_fails(self):
        code, out = self.check([self.trace('a', legs_top=('en', 'it', 'zh'))], '--targets', 'en', 'it')
        self.assertEqual(code, 1, out)
        self.assertIn('no target', out)

    def test_count_line_differs_fails(self):
        self.assertEqual(self.check([self.trace('a', legs_top=('en', 'it'))], '--targets', 'en', 'it', change=lambda body: body.replace('leg en: 1', 'leg en: 2'))[0], 1)

    def test_flags_exclude_each_other(self):
        self.assertEqual(run('translation-legs', '--run', self.path('x'), '--record', self.path('doc.md'), '--none', '--targets', 'en')[0], 2)


class ReadingsG9(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dev = readings_dev()
        self.dev_file = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.dev)
        answerable = [item for item in self.dev if item['answerable']]
        self.sizes = K.set_sizes({cell: sum(1 for item in answerable if K.item_cell(item) == cell) for cell in CELLS})

    def tearDown(self):
        self.tmp.cleanup()

    def arm(self, name, kind='dense', words=None, status='run', **extra):
        arm = dict({'name': name, 'kind': kind, 'status': status, 'sets': {}}, **extra)
        if status == 'run':
            for set_name in POOLED + CELLS:
                arm['sets'][set_name] = {'n': self.sizes[set_name], 'mean': {'recall_at_10': 0.5}, 'diff': {'recall_at_10': interval((words or {}).get(set_name, 'none'))}}
        return arm

    def build(self, rules, arms, cells=True, change=None, drop=(), reference='ref'):
        results = {'reference': reference, 'sets': self.sizes, 'arms': [self.arm(reference)] + arms}
        path = os.path.join(self.tmp.name, 'results.json')
        write(path, json.dumps(results))
        record = os.path.join(self.tmp.name, 'record.md')
        args = ('readings', '--rules', rules, '--results', path, '--items', self.dev_file, '--record', record) + (('--cells',) if cells else ())
        write(record, '')
        code, out = run(*args)
        printed = [one for one in out.splitlines() if ': ' in one and not one.startswith(('FAIL', '  ', 'ok ')) and not one.startswith(drop)]
        body = ''.join(one + '\n' for one in printed)
        write(record, change(body) if change else body)
        self.first = out
        return run(*args)

    def test_g9e_upper_bound_report_only(self):
        arms = [self.arm('qt-dense', words={'q:zh': 'better'}), self.arm('qt-dense-oracle', report_only=True)]
        code, out = self.build('g9e', arms)
        self.assertEqual(code, 0, out)
        self.assertIn('G9-4 ref: reference', out)
        self.assertIn('G9-4 qt-dense q:zh: shown better', out)
        self.assertIn('G9-4 qt-dense-oracle: upper bound, report only', out)
        self.assertNotIn('worth a database profile', out)
        self.assertEqual(self.build('g9e', arms, drop=('G9-4 qt-dense-oracle: upper',))[0], 1)

    def test_g9e_worth_line_fails(self):
        self.assertEqual(self.build('g9e', [self.arm('qt-dense')], change=lambda body: body + 'G9-4 qt-dense: worth a database profile\n')[0], 1)

    def test_cells_flag_prints_nine_cells(self):
        code, out = self.build('g9e', [self.arm('qt-dense')])
        self.assertEqual(code, 0, out)
        for cell in CELLS:
            self.assertIn(f'G9-4 qt-dense {cell}: ', out)
        self.assertIn('G9-4 qt-dense zh->en: not read (cell below 30)', out)
        code, out = self.build('g9e', [self.arm('qt-dense')], cells=False)
        self.assertNotIn('G9-4 qt-dense zh->zh:', out)
        self.assertEqual(self.build('g9e', [self.arm('qt-dense')], drop=('G9-4 qt-dense en->en',))[0], 1)

    def test_g9t_target_kept_and_zh_condition(self):
        arm = self.arm('f9t-doctr', words={'q:en': 'better'}, targets=['en', 'it'], complete=['en', 'it'])
        code, out = self.build('g9t', [arm])
        self.assertEqual(code, 0, out)
        self.assertIn('G9-9 target en: kept', out)
        self.assertIn('G9-9 target it: not kept', out)
        self.assertIn('G9-10 zh condition: met', out)
        code, out = self.build('g9t', [self.arm('f9t-doctr', words={'cross': 'none'}, targets=['en', 'it'], complete=['en', 'it'])])
        self.assertIn('G9-10 zh condition: not met', out)
        code, out = self.build('g9t', [self.arm('f9t-doctr', words={'q:en': 'better', 'en->en': 'worse'}, targets=['en', 'it'], complete=['en', 'it'])])
        self.assertIn('G9-9 target en: not kept', out)

    def test_g9t_target_incomplete(self):
        code, out = self.build('g9t', [self.arm('f9t-doctr', words={'q:it': 'better'}, targets=['en', 'it'], complete=['en'])])
        self.assertEqual(code, 0, out)
        self.assertIn('G9-9 target it: not run (target incomplete)', out)
        code, out = self.build('g9t', [self.arm('f9t-doctr+zh', status='not run (target incomplete)')])
        self.assertEqual(code, 0, out)
        self.assertEqual(self.build('g9e', [self.arm('qt-dense', status='not run (target incomplete)')])[0], 1)

    def test_g9t_derived_line_wrong_or_missing_fails(self):
        arm = self.arm('f9t-doctr', words={'q:en': 'better'}, targets=['en', 'it'], complete=['en', 'it'])
        self.assertEqual(self.build('g9t', [arm], change=lambda body: body.replace('G9-9 target en: kept', 'G9-9 target en: not kept'))[0], 1)
        self.assertEqual(self.build('g9t', [arm], drop=('G9-10 zh condition',))[0], 1)

    def test_g9t_arm_without_targets_fails(self):
        self.assertEqual(self.build('g9t', [self.arm('f9t-doctr')])[0], 1)


# ---------------------------------------------------------------- Revision 4 of 11-GATES.md: group G10 (Amendment 7, plan 11-21, task 1)

REVISION_3_LAST = 'a2252a33cbf314c5fdaa9a88a89560df6cfe8582'
REVISION_4_FIRST = '55414d05f8d56e47f9a257b648e3497e4ffb9ce7'
REVISION_4 = ('55414d05f8d56e47f9a257b648e3497e4ffb9ce7', 'f43b351d3809bf782de84f9afe3bdafd02a243f8', '82c5cd9b2f4c819510c93524b1b4d07a1763148c')
LATER_SQL_HASHES = {
    'index-state': '0a6bb599c6894b7d3ff355d51f4021d381d299ef57eec34fa06c213c178f8082',
    'newer-migrations': 'b8047f1d8e44cb023c55f144d173be838bba25f0aaff5f878752533ff48063b0',
    'profile-registry': '69e471beb087f9658cc3dcdf64b05062ae5bf621bf35af5cee7931a9476f6c49',
    'profile-vectors': '25cdfca010e136ac07cb24a457de2c71ce6cd16040430a5305cf4ebdef55a5b3',
    'reembed-run': '208bb24b15a3b1b83d364419e26e7bb1af57a060f037895348a3dedf89538a12',
    'reembed-open': '7c80e396450ec6027d43db34e9ca188def558c9c9625632d8c5255acbf4ed297',
    'db-size': '3f3e931ca193aa731896273cca5ba5ab46099526b06ee1a784c75b0beee5a721',
    'term-layers': '690a406e756323591518d69c7234de15125b24c45066f64cc8c2221cde363c2f',
    'language-shares': 'b5eb7541b3bcb91475cd98d172f4482091aa3fd9e98d84073270ad8aff47edb7',
    'translation-counts': 'e2188199240a373f8230f4d1cc7161e7049dd811df351f2e7576f520af5533bb',
    'translation-settings': '4d32762185e554efc6591b121939a2da48093f196eb3176d9db58a68a83ea1ca',
}
ORG_R_ID, ORG_E_ID = '0b5c3a52-8d1e-4f6a-9b7c-2d4e6f8a0c1e', '2b5c3a52-8d1e-4f6a-9b7c-2d4e6f8a0c20'
TENANT_R, TENANT_L = 'o:' + ORG_R_ID, 'o:' + ORG_L
G10_PRICES = '''# prices (fixture)
- price E-02 OpenAI text-embedding-3-small tokens: 0.00000002
- estimate OS-21-1 OpenAI text-embedding-3-small tokens: 99550000
- estimate total OS-21-1: $1.99
- estimate OS-21-2 OpenAI text-embedding-3-small tokens: 888800
- estimate total OS-21-2: $0.02
- estimate OS-17-1 Anthropic claude-haiku-5-5 input_tokens: 100000
- estimate total OS-17-1: $0.10
- price E-06 Anthropic claude-haiku-5-5 input_tokens: 0.000001
'''
G10_PRICES_HIGH = G10_PRICES.replace('tokens: 99550000', 'tokens: 160000000').replace('estimate total OS-21-1: $1.99', 'estimate total OS-21-1: $3.20')


def repo_root():
    return subprocess.run(['git', 'rev-parse', '--show-toplevel'], cwd=os.path.dirname(HELPER), capture_output=True, text=True, check=True).stdout.strip()


class RevisionFourFixture(LaterFixture):
    """LaterFixture (A registered gates, B amendment 2, C Revision 3, D the helper naming B and C), then E a Revision 4
    commit of the gates and F the helper naming B, C and E (E for OS-21-1 and OS-21-2 alone), pushed."""

    def __init__(self, extra=None):
        super().__init__(extra)
        phase = os.path.join(self.root, PHASE_PATH)
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n\nAmendment 2.\n\nRevision 3.\n\nRevision 4.\n')
        self.e = self.commit('gates revision 4')
        with open(self.helper, encoding='utf-8') as handle:
            lines = handle.read().split('\n')
        for number, one in enumerate(lines):
            if one.startswith('GATE_AMENDMENTS = {'):
                lines[number] = ("GATE_AMENDMENTS = {'%s': frozenset({'OS-06-2', 'OS-07-1'}), '%s': LATER_WAVE_STEPS, '%s': REVISION_4_STEPS}"
                                 % (self.b, self.c, self.e))
        with open(self.helper, 'w', encoding='utf-8') as handle:
            handle.write('\n'.join(lines))
        self.f = self.push('helper names the fixture revision 4')


class RevisionFourEntry(unittest.TestCase):
    def test_every_revision_four_commit_is_named(self):
        root = repo_root()
        ref = 'origin/plan/11-21'
        if subprocess.run(['git', 'rev-parse', '--verify', '-q', ref], cwd=root, capture_output=True, check=False).returncode != 0:
            ref = 'HEAD'
        planned = subprocess.run(['git', 'log', '--format=%H', REVISION_3_LAST + '..' + ref, '--', PHASE_PATH + '/11-GATES.md'],
                                 cwd=root, capture_output=True, text=True, check=True).stdout.split()
        # Amendment 9: on the HEAD fallback the log also lists the commits that Revisions 6 and 7 name; they are no Revision 4 commits.
        planned = [one for one in planned if one not in REVISION_6 + REVISION_7 + AMENDMENT_3]  # Amendment 11: and Amendment 3
        self.assertEqual(sorted(planned), sorted(REVISION_4))
        self.assertEqual(planned[-1], REVISION_4_FIRST)
        named = sorted(commit for commit, steps in K.GATE_AMENDMENTS.items() if steps is K.REVISION_4_STEPS)
        self.assertEqual(named, sorted(planned))
        on_branch = subprocess.run(['git', 'log', '--format=%H', REVISION_3_LAST + '..HEAD', '--', PHASE_PATH + '/11-GATES.md'],
                                   cwd=root, capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(sorted(set(on_branch) - set(planned) - set(REVISION_6) - set(REVISION_7) - set(AMENDMENT_3)), [], 'a commit of the gates after a2252a33 belongs to another revision: stop and report')

    def test_revision_four_names_two_steps_and_earlier_entries_stand(self):
        self.assertEqual(K.REVISION_4_STEPS, frozenset({'OS-21-1', 'OS-21-2'}))
        self.assertEqual(len(K.LATER_WAVE_STEPS), 21)
        self.assertFalse(K.REVISION_4_STEPS & K.LATER_WAVE_STEPS)
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_1), frozenset({'OS-04-2'}))
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_2), frozenset({'OS-06-2', 'OS-07-1'}))
        self.assertEqual(len([one for one, steps in K.GATE_AMENDMENTS.items() if steps is K.LATER_WAVE_STEPS]), 5)
        self.assertIs(K.GATE_AMENDMENTS.get(REVISION_3_LAST), K.LATER_WAVE_STEPS)
        self.assertEqual(len(K.GATE_AMENDMENTS), 10 + len(REVISION_6) + len(REVISION_7) + len(AMENDMENT_3))  # Revision 6 and 7 entries
        with open(HELPER, encoding='utf-8') as handle:
            self.assertEqual(sum(1 for one in handle if one.startswith('GATE_AMENDMENTS = {')), 1)

    def test_readme_and_parser(self):
        with open(os.path.join(os.path.dirname(HELPER), 'README.md'), encoding='utf-8') as handle:
            readme = handle.read()
        self.assertRegex(readme, r'(?m)^Amendment 7 \(2026-12-13; Revision 4 of `11-GATES.md`, group G10; plan 11-21')
        self.assertIn('### Organisation L (G10)', readme)
        for name in ('ingest-fingerprint', 'ingest-jobs-failed', '--not-compared', 'org-state', 'l-projection', 'l-ingest', 'org-proof', 'readings --rules g10'):
            self.assertIn(name, readme)
        for one in REVISION_4:
            self.assertIn(one, readme)
        parser = K.build_parser()
        actions = {action.dest: action for action in parser._subparsers._group_actions[0].choices['readings']._actions}
        self.assertIn('g10', actions['rules'].choices)
        index = {action.dest: action for action in parser._subparsers._group_actions[0].choices['index-state']._actions}
        self.assertEqual(tuple(index['not_compared'].choices), ('profile_vectors',))
        self.assertIn('ingest-fingerprint', K.SQL)
        self.assertIn('ingest-jobs-failed', K.SQL)
        self.assertEqual(len(parser._subparsers._group_actions[0].choices), 90)

    def test_gates_commit_per_step(self):
        saved = gates_log(*reversed(REVISION_4), REVISION_3_LAST, AMENDMENT_2, AMENDMENT_1, REGISTERED_GATES)
        try:
            self.assertEqual(K.gates_commit('OS-11-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-15-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-17-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-21-1'), REVISION_4[-1])
            self.assertEqual(K.gates_commit('OS-21-2'), REVISION_4[-1])
            self.assertEqual(K.gates_commit('OS-07-1'), AMENDMENT_2)
            self.assertEqual(K.gates_commit('OS-04-2'), AMENDMENT_1)
            self.assertEqual(K.gates_commit('OS-06-1'), REGISTERED_GATES)
            self.assertEqual(K.gates_commit(), REGISTERED_GATES)
        finally:
            K.git = saved

    def test_saved_preflights_before_revision_four_still_pass(self):
        fx = RevisionFourFixture({REC_PATH + '/prices-11-21.md': G10_PRICES})
        try:
            prices = REC_PATH + '/prices-11-21.md'
            usage = usage_file(fx.tmp.name, [usage_line('OS-17-1', 'claude-haiku-5-5', 'input_tokens', 100000)])
            record = fx.record('xling.md', 'actual OS-17-1: $0.10\n')
            code, out = fx.run('auto-step', '--record', record, '--preflight-dir', fx.preflight('OS-17-1', fx.c), '--prices', prices, '--usage', usage, 'OS-17-1')
            self.assertEqual(code, 0, out)
            code, out = fx.run('auto-step', '--record', record, '--preflight-dir', fx.preflight('OS-17-1', fx.b), '--prices', prices, '--usage', usage, 'OS-17-1')
            self.assertEqual(code, 1, out)
            terms = fx.record('terminology.md', started('OS-15-1', 'start terminology read'))
            code, out = fx.run('owner-started', '--record', terms, '--preflight-dir', fx.preflight('OS-15-1', fx.d), 'OS-15-1')
            self.assertEqual(code, 0, out)
            site_l = fx.record('site-l-index.md', started('OS-21-1', 'start finance index L'))
            code, out = fx.run('owner-started', '--record', site_l, '--preflight-dir', fx.preflight('OS-21-1', fx.d), 'OS-21-1')
            self.assertEqual(code, 1, out)
            self.assertIn('started from a checkout without the registered gates', out)
            code, out = fx.run('owner-started', '--record', site_l, '--preflight-dir', fx.preflight('OS-21-1', fx.f), 'OS-21-1')
            self.assertEqual(code, 0, out)
            for head in (fx.c, fx.d):
                head_file = os.path.join(fx.tmp.name, 'run-head.txt')
                write(head_file, head + '\n')
                code, out = fx.run('pushed', '--run-head', head_file)
                self.assertEqual(code, 0, out)
        finally:
            fx.close()


def site_l_body(extra=''):
    return ('decision 4 (index-l): approved [owner 2026-12-14T09:00]\ndecision 30: (a) [owner 2026-12-14T09:00]\n'
            + started('OS-21-1', 'start finance index L', '2026-12-14T09:01') + extra)


class IndexLTables(unittest.TestCase):
    def test_tables(self):
        self.assertEqual(K.CAP_USD['index-l'], 3.00)
        self.assertEqual(len(K.CAP_USD), 19)
        self.assertEqual(K.STEP_CAPS['OS-21-1'], ['4/index-l'])
        self.assertEqual(K.STEP_CAPS['OS-21-2'], ['4/index-l'])
        self.assertEqual(K.CAP_HOME['index-l'], ('site-l-index.md',))
        self.assertEqual(K.STEP_WORDS['OS-21-1'], 'start finance index L')
        self.assertNotIn('OS-21-2', K.STEP_WORDS)
        self.assertEqual(len(K.STEP_WORDS), 15)
        self.assertEqual(K.NO_GENERATION['OS-21-1'], 'a backfill of Markdown files under the baseline switches calls the embedding model only')
        self.assertEqual(K.NO_GENERATION['OS-21-2'], HARNESS)
        self.assertEqual(len(K.NO_GENERATION), 18)
        self.assertNotIn('OS-21-1', K.ANTHROPIC_MODELS)
        self.assertEqual(K.DECISION_VALUES['30'], ('a', 'b'))
        self.assertEqual(K.G10_OUTCOMES, ('organisation L declined, owner decision 30', 'cap not approved, owner decision 4: index-l', 'G10-2 FAIL', 'G10-3 FAIL'))
        automatic, owner = K.step_lists(REAL_OWNER_STEPS)
        self.assertIn('OS-21-1', owner)
        self.assertIn('OS-21-2', automatic)

    def preflight(self, body, prices=G10_PRICES, step='OS-21-1', **flags):
        fx = RevisionFourFixture({REC_PATH + '/prices-11-21.md': prices, REC_PATH + '/egress.md': LATER_EGRESS})
        try:
            record = fx.record('site-l-index.md', body)
            return fx.run('preflight', '--step', step, '--record', record, '--prices', REC_PATH + '/prices-11-21.md',
                          '--decisions', '30=a@' + record, *flags.get('extra', ()))
        finally:
            fx.close()

    def test_preflight_os_21_1(self):
        code, out = self.preflight(site_l_body())
        self.assertEqual(code, 0, out)
        code, out = self.preflight(site_l_body().replace('decision 4 (index-l): approved', 'decision 4 (index-l): open'))
        self.assertEqual(code, 1, out)
        code, out = self.preflight(site_l_body().replace('decision 4 (index-l): approved [owner 2026-12-14T09:00]\n', ''))
        self.assertEqual(code, 1, out)
        code, out = self.preflight(site_l_body().replace('owner started OS-21-1: 2026-12-14T09:01\n', ''))
        self.assertEqual(code, 1, out)
        self.assertIn('owner started OS-21-1', out)
        code, out = self.preflight(site_l_body().replace('start finance index L', 'start finance index'))
        self.assertEqual(code, 1, out)
        self.assertIn('registered word', out)
        code, out = self.preflight(site_l_body(), G10_PRICES_HIGH)
        self.assertEqual(code, 1, out)
        self.assertIn('estimate above the cap index-l', out)
        code, out = self.preflight(site_l_body().replace('decision 30: (a)', 'decision 30: (c)'))
        self.assertEqual(code, 1, out)

    def test_auto_step_os_21_2(self):
        fx = RevisionFourFixture({REC_PATH + '/prices-11-21.md': G10_PRICES})
        try:
            prices = REC_PATH + '/prices-11-21.md'
            usage = usage_file(fx.tmp.name, [{'step': 'OS-21-2', 'provider': 'OpenAI', 'model': 'text-embedding-3-small', 'unit': 'tokens',
                                              'quantity': 500000, 'reported_by': 'response'}])
            record = fx.record('site-l-index.md', site_l_body('actual OS-21-2: $0.01\n'))
            code, out = fx.run('auto-step', '--record', record, '--preflight-dir', fx.preflight('OS-21-2', fx.f), '--prices', prices, '--usage', usage, 'OS-21-2')
            self.assertEqual(code, 0, out)
            record = fx.record('site-l-index.md', site_l_body('actual OS-21-2: $0.05\n'))
            self.assertEqual(fx.run('auto-step', '--record', record, '--preflight-dir', fx.preflight('OS-21-2', fx.f), '--prices', prices, '--usage', usage, 'OS-21-2')[0], 1)
            record = fx.record('site-l-index.md', site_l_body('actual OS-21-2: $0.01\n'))
            self.assertEqual(fx.run('auto-step', '--record', record, '--preflight-dir', fx.preflight('OS-21-2', fx.d), '--prices', prices, '--usage', usage, 'OS-21-2')[0], 1)
        finally:
            fx.close()

    def test_not_run_readings_follow_their_cause(self):
        fx = RevisionFourFixture()
        try:
            for step, body, holds in (
                    ('OS-21-1', 'decision 30: (b)\nfinance scorecard: not built (organisation L declined, owner decision 30)\n', True),
                    ('OS-21-1', 'decision 30: (a)\nfinance scorecard: not built (organisation L declined, owner decision 30)\n', False),
                    ('OS-21-1', 'decision 4 (index-l): not approved\nfinance scorecard: not built (cap not approved, owner decision 4: index-l)\n', True),
                    ('OS-21-1', 'decision 4 (index-l): approved\nfinance scorecard: not built (cap not approved, owner decision 4: index-l)\n', False),
                    ('OS-21-2', 'G10-2: FAIL (fingerprint)\nfinance scorecard: not built (G10-2 FAIL)\n', True),
                    ('OS-21-1', 'G10-2: FAIL (fingerprint)\nfinance scorecard: not built (G10-2 FAIL)\n', False),
                    ('OS-21-2', 'G10-3: FAIL (all)\nfinance scorecard: not built (G10-3 FAIL)\n', False)):
                with self.subTest(step=step, body=body):
                    fx.record('site-l-index.md', body)
                    self.assertEqual(bool(K.not_run(body, step)), holds)
        finally:
            fx.close()

    def test_route_and_decisions(self):
        fx = RevisionFourFixture()
        try:
            record = fx.record('site-l-index.md', 'no generation call (OS-21-1): a backfill of Markdown files under the baseline switches calls the embedding model only\n'
                               'no generation call (OS-21-2): the harness sends no include_answer in a --base-url run\ndecision 30: (a)\n')
            code, out = fx.run('anthropic-route', '--record', record, 'OS-21-1', 'OS-21-2')
            self.assertEqual(code, 0, out)
            self.assertEqual(fx.run('decisions', '30=a@' + record)[0], 0)
            self.assertEqual(fx.run('decisions', '30=b@' + record)[0], 1)
            record = fx.record('site-l-index.md', 'decision 30: maybe\n')
            self.assertEqual(fx.run('decisions', '30@' + record)[0], 1)
        finally:
            fx.close()


FINGERPRINT_ROW = {'documents': 210, 'fingerprints': 1, 'reference_fingerprints': 1, 'not_in_reference': 0}


class IngestFingerprintQuery(unittest.TestCase):
    def test_sql_prints_both_queries(self):
        code, out = run('sql', '--name', 'ingest-fingerprint', '--tenant', TENANT_L, '--reference', TENANT_R)
        self.assertEqual(code, 0, out)
        printed = out.split('\nok sql')[0].strip()
        self.assertIn('ingest_fingerprint', printed)
        self.assertIn("d.is_current and d.status = 'ready'", printed)
        self.assertTrue(re.fullmatch(K.sql_pattern('ingest-fingerprint'), printed))
        code, out = run('sql', '--name', 'ingest-jobs-failed', '--tenant', TENANT_L)
        self.assertEqual(code, 0, out)
        printed = out.split('\nok sql')[0].strip()
        self.assertIn('public.ingestion_jobs', printed)
        self.assertIn(f"tenant_key = '{TENANT_L}'", printed)
        self.assertEqual(run('sql', '--name', 'ingest-fingerprint', '--tenant', TENANT_L)[0], 1)
        self.assertEqual(run('sql', '--name', 'ingest-fingerprint', '--tenant', TENANT_L, '--reference', TENANT_L)[0], 1)
        self.assertEqual(run('sql', '--name', 'ingest-jobs-failed')[0], 1)

    def test_sql_expect_reads_the_registered_text_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            request, response = os.path.join(tmp, 'req.json'), os.path.join(tmp, 'res.json')
            printed = run('sql', '--name', 'ingest-fingerprint', '--tenant', TENANT_L, '--reference', TENANT_R)[1].split('\nok sql')[0].strip()
            write(request, json.dumps({'query': printed}))
            write(response, json.dumps([FINGERPRINT_ROW]))
            self.assertEqual(run('sql-expect', '--name', 'ingest-fingerprint', '--request', request, '--response', response, '--expect', 'not_in_reference=0')[0], 0)
            write(response, json.dumps([dict(FINGERPRINT_ROW, not_in_reference=1)]))
            self.assertEqual(run('sql-expect', '--name', 'ingest-fingerprint', '--request', request, '--response', response, '--expect', 'not_in_reference=0')[0], 1)
            write(request, json.dumps({'query': printed.replace('not_in_reference', 'not_in_ref')}))
            write(response, json.dumps([FINGERPRINT_ROW]))
            self.assertEqual(run('sql-expect', '--name', 'ingest-fingerprint', '--request', request, '--response', response)[0], 1)
            printed = run('sql', '--name', 'ingest-jobs-failed', '--tenant', TENANT_L)[1].split('\nok sql')[0].strip()
            write(request, json.dumps({'query': printed}))
            write(response, json.dumps([{'failed': 0, 'error_classes': ''}]))
            self.assertEqual(run('sql-expect', '--name', 'ingest-jobs-failed', '--request', request, '--response', response, '--expect', 'failed=0')[0], 0)
            write(response, json.dumps([{'failed': 2, 'error_classes': 'parse_error 2'}]))
            self.assertEqual(run('sql-expect', '--name', 'ingest-jobs-failed', '--request', request, '--response', response, '--min', 'failed=1')[0], 0)
            write(request, json.dumps({'query': printed + ' limit 1'}))
            self.assertEqual(run('sql-expect', '--name', 'ingest-jobs-failed', '--request', request, '--response', response)[0], 1)

    def test_nineteen_earlier_texts_unchanged(self):
        earlier = dict(EARLIER_SQL, **LATER_SQL_HASHES)
        self.assertEqual(len(earlier), 19)
        self.assertEqual(set(K.SQL), set(earlier) | {'ingest-fingerprint', 'ingest-jobs-failed'})
        for name, digest in earlier.items():
            self.assertEqual(hashlib.sha256(K.SQL[name].encode()).hexdigest(), digest, name)


class IndexStateNotCompared(unittest.TestCase):
    setUp, tearDown, check = IndexState.setUp, IndexState.tearDown, IndexState.check
    LABELS = ('R before (11-21)', 'R after (11-21)')
    FLAGS = ('--before-label', 'R before (11-21)', '--after-label', 'R after (11-21)', '--pass-label', 'G10-1')

    def g10(self, before, after, extra=('--not-compared', 'profile_vectors')):
        return self.check(before, after, 'G10-1: PASS\n', self.LABELS, TENANT, *(self.FLAGS + tuple(extra)))

    def test_profile_vectors_shown_not_compared(self):
        code, out = self.g10(index_row(), index_row(profile_vectors=4000))
        self.assertEqual(code, 0, out)
        self.assertIn('profile vectors (not compared, rule G10-1): 0 before, 4000 after', out)
        self.assertEqual(self.g10(index_row(), index_row(profile_vectors=4000), ())[0], 1)

    def test_every_other_column_compared(self):
        for column in ('chunks', 'documents', 'chunks_current_ready', 'legacy_vectors', 'active_profile'):
            with self.subTest(column=column):
                self.assertEqual(self.g10(index_row(), index_row(**{column: 'voyage-4-large-1024' if column == 'active_profile' else 7}))[0], 1)
        code, out = self.check(index_row(), index_row(stats_state='ready'), 'G10-1: PASS\nowner go W-11-1: 2026-12-08T10:00\n', self.LABELS, TENANT,
                               *(self.FLAGS + ('--not-compared', 'profile_vectors')))
        self.assertEqual(code, 1, out)

    def test_other_column_refused(self):
        self.assertEqual(self.g10(index_row(), index_row(), ('--not-compared', 'chunks'))[0], 2)
        self.assertEqual(self.g10(index_row(), index_row(), ('--not-compared', 'profile_vectors', '--added-vectors-label', 'x'))[0], 1)


class G10Case(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    def saved(self, name, query, tenant=TENANT_L, rows_=(), **parts):
        request, response = os.path.join(self.dir, name + '.request.json'), os.path.join(self.dir, name + '.response.json')
        text_ = K.SQL[query].replace('{tenant}', tenant)
        for key, part in parts.items():
            text_ = text_.replace('{' + key + '}', part)
        write(request, json.dumps({'query': text_}))
        write(response, json.dumps(list(rows_)))
        return request, response

    def record(self, body, name='site-l-index.md'):
        path = os.path.join(self.dir, name)
        write(path, body)
        return path


class OrgState(G10Case):
    EMPTY = index_row(documents=0, chunks=0, chunks_current_ready=0, lexical_min=None, lexical_max=None, legacy_vectors=0, profile_vectors=0, stats_state='none')

    def check(self, row, body=None, *flags, label='L before'):
        request, response = self.saved('state', 'index-state', rows_=[row])
        record = self.record(body if body is not None else f'{label}: {K.org_line(row)}\n')
        return run('org-state', '--request', request, '--response', response, '--record', record, '--label', label, *flags)

    def test_empty_organisation(self):
        self.assertEqual(K.org_line(self.EMPTY), '0 chunks, lexical version none, legacy vectors 0, profile vectors 0, statistics none, active profile openai-3-small-1536')
        code, out = self.check(self.EMPTY, None, '--empty')
        self.assertEqual(code, 0, out)
        code, out = self.check(dict(self.EMPTY, chunks=1, lexical_min=2, lexical_max=2), None, '--empty')
        self.assertEqual(code, 1, out)
        self.assertIn('L not empty', out)
        self.assertEqual(self.check(dict(self.EMPTY, documents=1), None, '--empty')[0], 1)

    def test_line_values_and_requirements(self):
        row = index_row()
        self.assertEqual(self.check(row, None, '--lexical-version', '2', '--profile-vectors', '0', label='L ingested')[0], 0)
        self.assertEqual(self.check(row, None, '--lexical-version', '3', label='L ingested')[0], 1)
        self.assertEqual(self.check(index_row(profile_vectors=5), None, '--profile-vectors', '0', label='L after')[0], 1)
        self.assertEqual(self.check(row, 'L ingested: 99 chunks\n', label='L ingested')[0], 1)
        self.assertEqual(self.check(index_row(lexical_max=3), None, label='L ingested')[0], 1)
        self.assertEqual(self.check(row, None, label='R before (11-21)')[0], 0)

    def test_missing_file(self):
        record = self.record('L before: x\n')
        code, out = run('org-state', '--request', os.path.join(self.dir, 'none.json'), '--response', os.path.join(self.dir, 'none2.json'),
                        '--record', record, '--label', 'L before')
        self.assertEqual(code, 1)
        self.assertNotIn('Traceback', out)


class LProjection(G10Case):
    def check(self, size, body):
        request, response = self.saved('db-size', 'db-size', rows_=[{'bytes': size}])
        return run('l-projection', '--request', request, '--response', response, '--record', self.record(body))

    def test_passes_and_fails(self):
        size = 2000 * K.MIB + 100
        good = f'storage projection (L): 2000 MB now, 3150 MB with L, of 4096\n{K.G10_VECTORS_LINE}\n'
        code, out = self.check(size, good)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.check(size, good.replace('3150 MB', '3100 MB'))[0], 1)
        self.assertEqual(self.check(size, good.replace('2000 MB now', '1999 MB now'))[0], 1)
        self.assertEqual(self.check(size, good.split('\n')[0] + '\n')[0], 1)
        big = f'storage projection (L): 3500 MB now, 4650 MB with L, of 4096\n{K.G10_VECTORS_LINE}\n'
        self.assertEqual(self.check(3500 * K.MIB, big)[0], 0)


MANIFEST_HEADER = ','.join(K.MANIFEST_COLUMNS) + '\n'


def manifest_line(serial, group='g1', key=None, rank='1', split='train'):
    digest = hashlib.sha256(f'file {serial}'.encode()).hexdigest()
    return (f'{group},en,annual_report,s{serial},{key or "k" + str(serial)},n{serial},p{serial},2024,{rank},100,0,0,{digest},md/{serial}.md,{split}\n', digest)


class LIngest(G10Case):
    def build(self, fingerprint=None, state=None, drop=0, extra_row=None, doc_type='financial_report', body_change=None, projection='$0.33', rank_type='financial_report'):
        lines, digests = zip(*(manifest_line(serial) for serial in range(1, 11)))
        manifest = os.path.join(self.dir, 'manifest.csv')
        write(manifest, MANIFEST_HEADER + ''.join(lines))
        rank = jsonl(os.path.join(self.dir, 'rank-1.jsonl'), [{'md_path': f'md/{serial}.md', 'doc_type': rank_type} for serial in range(1, 11)])
        docs = [{'document_id': f'bbbbbbbb-0000-4000-8000-{serial:012d}', 'filename': f'{serial}.md', 'file_sha256': digest, 'doc_type': doc_type,
                 'language': 'en', 'version': 1, 'is_current': True, 'status': 'ready'} for serial, digest in enumerate(digests[drop:], 1)]
        if extra_row:
            docs.append(extra_row)
        t_req, t_res = self.saved('tenant-documents', 'tenant-documents', rows_=docs)
        f_req, f_res = self.saved('ingest-fingerprint', 'ingest-fingerprint', rows_=[fingerprint or FINGERPRINT_ROW], reference=TENANT_R)
        s_req, s_res = self.saved('index-state.ingested', 'index-state', rows_=[state or index_row()])
        readme = self.record('decision 12: (a) financial_report\n', 'README.md')
        ready = 10 - drop
        parts = []
        if ready < 10 * 0.99:
            parts.append('completeness')
        if extra_row:
            parts.append('identity')
        if doc_type != 'financial_report' or rank_type != 'financial_report':
            parts.append('doc type')
        if (state or {}).get('lexical_min', 2) != 2:
            parts.append('lexical version')
        if (fingerprint or FINGERPRINT_ROW)['not_in_reference']:
            parts.append('fingerprint')
        if (state or {}).get('profile_vectors', 0):
            parts.append('candidate vectors')
        body = (f'L dry-run projection: {projection}\nL documents: {ready} of 10 manifest files ready\n'
                f'stored documents outside the manifest (L): {1 if extra_row else 0}\nfiles stored twice as current (L): 0\n'
                f'version lineages (L): 0\nversion lineages with two current versions (L): 0\ndoc type (L): financial_report\n'
                f'ingest fingerprint of L equals R: {"no" if "fingerprint" in parts else "yes"}\n'
                f'G10-2: {"PASS" if not parts else "FAIL (" + ", ".join(parts) + ")"}\n')
        if body_change:
            body = body_change(body)
        record = self.record(body)
        return run('l-ingest', '--manifest', manifest, '--rank', rank, '--tenant-request', t_req, '--tenant-documents', t_res,
                   '--fingerprint-request', f_req, '--fingerprint-response', f_res, '--state-request', s_req, '--state-response', s_res,
                   '--record', record, '--decision-file', readme)

    def test_passes(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertIn('G10-2: PASS', out)
        self.assertIn('L documents: 10 of 10 manifest files ready', out)
        self.assertNotIn('bbbbbbbb', out)

    def test_fingerprint_fail_is_recomputed(self):
        code, out = self.build(fingerprint=dict(FINGERPRINT_ROW, not_in_reference=1))
        self.assertEqual(code, 0, out)
        self.assertIn('G10-2: FAIL (fingerprint)', out)
        self.assertIn('ingest fingerprint of L equals R: no', out)
        code, out = self.build(fingerprint=dict(FINGERPRINT_ROW, not_in_reference=1),
                               body_change=lambda body: body.replace('G10-2: FAIL (fingerprint)', 'G10-2: PASS').replace('equals R: no', 'equals R: yes'))
        self.assertEqual(code, 1, out)

    def test_each_part(self):
        for kwargs, part in (({'drop': 1}, 'completeness'), ({'extra_row': {'document_id': 'x', 'filename': 'other.md', 'file_sha256': 'f' * 64, 'doc_type': 'financial_report',
                                                                            'is_current': True, 'status': 'ready'}}, 'identity'),
                             ({'doc_type': 'general'}, 'doc type'), ({'rank_type': 'general'}, 'doc type'),
                             ({'state': index_row(lexical_min=3, lexical_max=3)}, 'lexical version'),
                             ({'state': index_row(profile_vectors=12)}, 'candidate vectors')):
            with self.subTest(part=part):
                code, out = self.build(**kwargs)
                self.assertEqual(code, 0, out)
                self.assertIn(f'G10-2: FAIL ({part})', out)

    def test_record_line_differs(self):
        self.assertEqual(self.build(body_change=lambda body: body.replace('version lineages (L): 0', 'version lineages (L): 2'))[0], 1)
        self.assertEqual(self.build(body_change=lambda body: body.replace('10 of 10', '9 of 10'))[0], 1)

    def test_dry_run_projection(self):
        self.assertEqual(self.build(projection='$3.20')[0], 1)
        self.assertEqual(self.build(body_change=lambda body: body.replace('L dry-run projection: $0.33\n', ''))[0], 1)

    def test_answers_of_two_organisations_refused(self):
        def other(body):
            return body
        lines, _ = zip(*(manifest_line(serial) for serial in range(1, 3)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        request, response = os.path.join(self.dir, 'ingest-fingerprint.request.json'), os.path.join(self.dir, 'ingest-fingerprint.response.json')
        write(request, json.dumps({'query': K.SQL['ingest-fingerprint'].replace('{tenant}', TENANT_R).replace('{reference}', TENANT_L)}))
        args = ['l-ingest', '--manifest', os.path.join(self.dir, 'manifest.csv'), '--rank', os.path.join(self.dir, 'rank-1.jsonl'),
                '--tenant-request', os.path.join(self.dir, 'tenant-documents.request.json'), '--tenant-documents', os.path.join(self.dir, 'tenant-documents.response.json'),
                '--fingerprint-request', request, '--fingerprint-response', response,
                '--state-request', os.path.join(self.dir, 'index-state.ingested.request.json'), '--state-response', os.path.join(self.dir, 'index-state.ingested.response.json'),
                '--record', os.path.join(self.dir, 'site-l-index.md'), '--decision-file', os.path.join(self.dir, 'README.md')]
        self.assertEqual(run(*args)[0], 1)


class OrgProof(G10Case):
    DOCS = ['bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002']

    def build(self, scopes=None, outside=False, empty=False, missing_item=False, second_scope=None, answer_tenant=TENANT_L):
        items = [dev_item('fl', 'en->en', serial) for serial in range(1, 21)]
        items_path = jsonl(os.path.join(self.dir, 'subset-20.jsonl'), items)
        tenants = os.path.join(self.dir, 'organisations.json')
        write(tenants, json.dumps({'R': ORG_R_ID, 'L': ORG_L, 'E': ORG_E_ID}))
        request, response = self.saved('tenant-documents', 'tenant-documents', tenant=answer_tenant,
                                       rows_=[{'document_id': one, 'file_sha256': 'a' * 64, 'status': 'ready', 'is_current': True} for one in self.DOCS])
        root = os.path.join(self.dir, 'tracer')
        for name, scope in (('f2-v2-dense', scopes or TENANT_L), ('f3-lexical', second_scope or scopes or TENANT_L)):
            traces = []
            for index, item in enumerate(items[:-1] if missing_item else items):
                candidates = [] if empty else [{'document_id': self.DOCS[index % 2]}]
                if outside and index == 3:
                    candidates = [{'document_id': DOC_R}]
                traces.append(trace_row(item['id'], candidates=candidates))
            folder = run_dir(root, name, traces)
            write(os.path.join(folder, 'env.sh'), f'export RAG_EVAL_ALLOWED_SCOPES="{scope}"\n')
        record = self.record('wrapper on L: proven (P11_ORG=L, 20 of 20 traces, every candidate a document of L)\n')
        return run('org-proof', '--runs-under', root, '--items', items_path, '--tenants', tenants, '--org', 'L',
                   '--tenant-request', request, '--tenant-documents', response, '--record', record)

    def test_passes(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertIn('wrapper on L: proven (P11_ORG=L, 20 of 20 traces, every candidate a document of L)', out)
        self.assertNotIn(ORG_L, out)

    def test_fails(self):
        for kwargs in ({'outside': True}, {'scopes': f'{TENANT_L},{TENANT_R}'}, {'second_scope': TENANT_R}, {'empty': True},
                       {'missing_item': True}, {'answer_tenant': TENANT_R}):
            with self.subTest(**{key: str(one) for key, one in kwargs.items()}):
                code, out = self.build(**kwargs)
                self.assertEqual(code, 1, out)
                self.assertNotIn(ORG_L, out)
                self.assertNotIn(DOC_R, out)

    def test_org_other_than_l_refused(self):
        self.assertEqual(run('org-proof', '--runs-under', self.dir, '--items', 'x', '--tenants', 'y', '--org', 'R', '--tenant-request', 'a',
                             '--tenant-documents', 'b', '--record', 'c')[0], 2)


def g10_dev():
    """An invented DEV file whose six pooled sets each hold 30 or more answerable items (the cross cells 6 each)."""
    items, serial = [], 1
    for cell in CELLS:
        for _ in range(35 if cell in SAME_CELLS else 6):
            items.append(dev_item('fl' if cell in SAME_CELLS else 'xf', cell, serial))
            serial += 1
    for code in LANGS:
        items.append(dev_item('n1', code, serial))
        serial += 1
    return items


class ReadingsG10(unittest.TestCase):
    """A ladder record, the score files of the equivalence arm (`<arm>@L` against `<arm>@R`), the join table and the two
    saved tenant-documents answers."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dev = g10_dev()
        self.dev_file = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.dev)

    def tearDown(self):
        self.tmp.cleanup()

    def test_small_pooled_set_is_not_read_and_fails(self):
        self.dev = readings_dev()
        self.dev_file = jsonl(os.path.join(self.tmp.name, 'dev.jsonl'), self.dev)
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertIn('G10-3 f3-lexical L vs R cross: not read (cell below 30)', out)
        self.assertIn('G10-3: FAIL (cross)', out)

    def score(self, folder, reference, arm, words, rate_l=0.6, rate_r=0.6):
        answerable = [item for item in self.dev if item['answerable']]
        sizes = K.set_sizes({cell: sum(1 for item in answerable if K.item_cell(item) == cell) for cell in CELLS})
        rows_ = []
        for name, rate in ((reference, rate_r), (arm, rate_l)):
            got = {item['id']: (index % 100) < rate * 100 for index, item in enumerate(answerable)}
            for item in self.dev:
                rows_.append({'run': name.split('@')[0], 'arm': name, 'item_id': item['id'], 'answerable': item['answerable'],
                              'hit10': got.get(item['id'], False), 'rr': 0.5 if got.get(item['id']) else 0.0})
        got_l = {row['item_id']: row['hit10'] for row in rows_ if row['arm'] == arm}
        sets = {}
        for set_name in POOLED + CELLS:
            chosen = [item for item in answerable if K.in_set(item, set_name)]
            sets[set_name] = {'n': sizes[set_name], 'mean': {'recall_at_10': sum(got_l[item['id']] for item in chosen) / len(chosen)},
                              'diff': {'recall_at_10': interval(words.get(set_name, 'none'))}}
        results = {'seed': 20261128, 'resamples': 10000, 'metric': 'recall_at_10', 'reference': reference, 'sets': sizes,
                   'arms': [{'name': reference, 'status': 'run', 'sets': {}}, {'name': arm, 'status': 'run', 'base': reference, 'sets': sets}]}
        os.makedirs(folder, exist_ok=True)
        write(os.path.join(folder, 'results.json'), json.dumps(results))
        jsonl(os.path.join(folder, 'per-item.jsonl'), rows_)
        return os.path.join(folder, 'results.json'), os.path.join(folder, 'per-item.jsonl')

    def build(self, leader='f3-lexical (rule G6-11 step c)', words=None, ladder_extra='decision 18: (a)\n', record_extra='', rung=None,
              join_change=None, change=None, drop=()):
        ladder = os.path.join(self.tmp.name, 'site-ladder.md')
        write(ladder, f'leader: {leader}\n' + ladder_extra)
        arm = K.equivalence_arm(ladder)[0]
        results, per_item = self.score(os.path.join(self.tmp.name, 'score'), arm + '@R', arm + '@L', words or {})
        doc = lambda prefix, serial: {'document_id': f'{prefix}-0000-4000-8000-{serial:012d}', 'file_sha256': hashlib.sha256(str(serial).encode()).hexdigest()}
        first, second = [doc('aaaaaaaa', n) for n in range(1, 4)], [doc('bbbbbbbb', n) for n in range(1, 4)]
        r_answer, l_answer = os.path.join(self.tmp.name, 'r.json'), os.path.join(self.tmp.name, 'l.json')
        write(r_answer, json.dumps(first))
        write(l_answer, json.dumps(second))
        join_rows = first + second
        if join_change:
            join_rows = join_change(join_rows)
        join = os.path.join(self.tmp.name, 'tenant-join.json')
        write(join, json.dumps(join_rows))
        args = ['readings', '--rules', 'g10', '--results', results, '--per-item', per_item, '--items', self.dev_file, '--ladder-record', ladder,
                '--join', join, '--tenant-documents', r_answer, '--tenant-documents', l_answer]
        if rung:
            args += ['--rung-results', rung[0], '--rung-per-item', rung[1]]
        record = os.path.join(self.tmp.name, 'site-l-index.md')
        write(record, record_extra)
        code, out = run(*args, '--record', record)
        expected = [one for one in out.splitlines() if not one.startswith(('FAIL', '  ', 'ok ')) and one]
        body = record_extra + ''.join(one + '\n' for one in expected if not any(one.startswith(prefix) for prefix in drop))
        if change:
            body = change(body)
        write(record, body)
        return run(*args, '--record', record)

    def test_passes_with_no_difference(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertIn('equivalence arm: f3-lexical (leader)', out)
        self.assertIn('G10-3: PASS', out)
        for set_name in POOLED:
            self.assertIn(f'G10-3 f3-lexical L vs R {set_name}: no difference shown', out)
        self.assertIn('re-ingest difference (recall_at_10, all): 0.0000', out)
        self.assertIn('items whose hit at 10 changed (L vs R): 0 of ', out)
        self.assertIn('BM25 rung on L: not run (measured on R, decision 18 (a))', out)
        self.assertIn(K.G10_FIXED, out)

    def test_interval_above_zero_on_all_fails_g10_3(self):
        code, out = self.build(words={'all': 'better'})
        self.assertEqual(code, 0, out)
        self.assertIn('G10-3: FAIL (all)', out)
        self.assertEqual(self.build(words={'all': 'better'}, change=lambda body: body.replace('G10-3: FAIL (all)', 'G10-3: PASS'))[0], 1)
        code, out = self.build(words={'q:it': 'worse', 'same': 'better'})
        self.assertIn('G10-3: FAIL (same, q:it)', out)

    def test_hosted_leader_reads_its_base(self):
        code, out = self.build(leader='f5vd-voyage-rerank-dense (rule G6-11 step b)')
        self.assertEqual(code, 0, out)
        self.assertIn('equivalence arm: f2-v2-dense (base of the hosted leader f5vd-voyage-rerank-dense)', out)
        code, out = self.build(leader='f5v-voyage-rerank (rule G6-11 step b)')
        self.assertIn('equivalence arm: f3-lexical (base of the hosted leader f5v-voyage-rerank)', out)

    def test_join_table_holds_the_two_answers_only(self):
        third = {'document_id': 'cccccccc-0000-4000-8000-000000000001', 'file_sha256': 'c' * 64}
        self.assertEqual(self.build(join_change=lambda rows_: rows_ + [third])[0], 1)
        self.assertEqual(self.build(join_change=lambda rows_: rows_[:-1])[0], 1)

    def test_rung_readings_without_files(self):
        code, out = self.build(ladder_extra='decision 18: (a)\nlexical arms: not run (lexical version of R)\n')
        self.assertIn('BM25 rung on L: not run (lexical arms not run on R)', out)
        code, out = self.build(ladder_extra='decision 18: (b)\n', record_extra='write W-21-1: not made (owner skipped)\n')
        self.assertEqual(code, 0, out)
        self.assertIn('f4-bm25 (L): not run (write W-21-1 not made)', out)
        self.assertIn('lexical rung (L): f3-lexical', out)
        code, out = self.build(ladder_extra='decision 18: (b)\n', record_extra='lexstats check (L): not ready\n')
        self.assertIn('f4-bm25 (L): not run (statistics not ready)', out)
        self.assertEqual(self.build(ladder_extra='decision 18: (b)\n')[0], 1)
        self.assertEqual(self.build(ladder_extra='decision 18: open\n')[0], 1)

    def test_rung_with_files(self):
        rung = self.score(os.path.join(self.tmp.name, 'score-rung'), 'f3-lexical@L', 'f4-bm25@L', {'all': 'worse'})
        code, out = self.build(ladder_extra='decision 18: (b)\n', rung=rung)
        self.assertEqual(code, 0, out)
        self.assertIn('G10-4 f4-bm25 vs f3-lexical (L) all: shown worse', out)
        self.assertIn('lexical rung (L): f3-lexical', out)
        rung = self.score(os.path.join(self.tmp.name, 'score-rung'), 'f3-lexical@L', 'f4-bm25@L', {'all': 'better'})
        code, out = self.build(ladder_extra='decision 18: (b)\n', rung=rung)
        self.assertIn('lexical rung (L): f4-bm25', out)
        self.assertEqual(self.build(ladder_extra='decision 18: (a)\n', rung=rung)[0], 1)

    def test_fixed_line_and_reading_lines_required(self):
        self.assertEqual(self.build(drop=('organisation L after plan 11-21',))[0], 1)
        self.assertEqual(self.build(drop=('re-ingest difference (mrr',))[0], 1)
        self.assertEqual(self.build(drop=('equivalence arm',))[0], 1)

    def test_results_must_follow_the_per_item_rows(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        results = os.path.join(self.tmp.name, 'score', 'results.json')
        with open(results, encoding='utf-8') as handle:
            body = json.load(handle)
        body['seed'] = 1
        write(results, json.dumps(body))
        ladder = os.path.join(self.tmp.name, 'site-ladder.md')
        args = ['readings', '--rules', 'g10', '--results', results, '--per-item', os.path.join(self.tmp.name, 'score', 'per-item.jsonl'), '--items', self.dev_file,
                '--ladder-record', ladder, '--join', os.path.join(self.tmp.name, 'tenant-join.json'), '--tenant-documents', os.path.join(self.tmp.name, 'r.json'),
                '--tenant-documents', os.path.join(self.tmp.name, 'l.json'), '--record', os.path.join(self.tmp.name, 'site-l-index.md')]
        self.assertEqual(run(*args)[0], 1)
        self.assertEqual(run(*args[:-6], '--record', os.path.join(self.tmp.name, 'site-l-index.md'))[0], 1)


# ---------------------------------------------------------------- Revision 6 of 11-GATES.md: the Preview route of plan 11-11 (Amendment 8, plan 11-11, task 0)

REVISION_6_BASE = '49a59238'  # origin/main when Revision 6 was registered
REVISION_6 = ('dcac9c8955dd82504d0c2d87a6b3addb160c8b32',)
G6_16_LINE = 'G6-16: preview deployment, report only; no budget read'
G6_16_FORMER = 'G6-16: local process, report only; no budget read'


class RevisionSixFixture(RevisionFourFixture):
    """RevisionFourFixture (... E a Revision 4 commit of the gates, F the helper naming it), then G a Revision 6 commit
    of the gates and H the helper naming B, C, E and G (G for OS-11-1 to OS-11-4 alone), pushed."""

    def __init__(self, extra=None):
        super().__init__(extra)
        phase = os.path.join(self.root, PHASE_PATH)
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n\nAmendment 2.\n\nRevision 3.\n\nRevision 4.\n\nRevision 6.\n')
        self.g = self.push('gates revision 6')
        with open(self.helper, encoding='utf-8') as handle:
            lines = handle.read().split('\n')
        for number, one in enumerate(lines):
            if one.startswith('GATE_AMENDMENTS = {'):
                lines[number] = ("GATE_AMENDMENTS = {'%s': frozenset({'OS-06-2', 'OS-07-1'}), '%s': LATER_WAVE_STEPS, '%s': REVISION_4_STEPS, '%s': REVISION_6_STEPS}"
                                 % (self.b, self.c, self.e, self.g))
        with open(self.helper, 'w', encoding='utf-8') as handle:
            handle.write('\n'.join(lines))
        self.h = self.push('helper names the fixture revision 6')


class RevisionSixEntry(unittest.TestCase):
    def test_every_revision_six_commit_is_named(self):
        root = repo_root()
        ref = 'origin/plan/11-11-preview'
        if subprocess.run(['git', 'rev-parse', '--verify', '-q', ref], cwd=root, capture_output=True, check=False).returncode != 0:
            ref = 'HEAD'
        planned = subprocess.run(['git', 'log', '--format=%H', REVISION_6_BASE + '..' + ref, '--', PHASE_PATH + '/11-GATES.md'],
                                 cwd=root, capture_output=True, text=True, check=True).stdout.split()
        # Amendment 9: on the HEAD fallback the log also lists the commits that Revision 7 names; they are no Revision 6 commits.
        # Amendment 11: nor are the commits of Amendment 3 of the gates.
        planned = [one for one in planned if one not in REVISION_7 and one not in AMENDMENT_3]
        self.assertEqual(sorted(planned), sorted(REVISION_6))
        named = sorted(commit for commit, steps in K.GATE_AMENDMENTS.items() if steps is K.REVISION_6_STEPS and commit not in AMENDMENT_3)
        self.assertEqual(named, sorted(planned))
        on_branch = subprocess.run(['git', 'log', '--format=%H', REVISION_6_BASE + '..HEAD', '--', PHASE_PATH + '/11-GATES.md'],
                                   cwd=root, capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(sorted(set(on_branch) - set(planned) - set(REVISION_7) - set(AMENDMENT_3)), [], 'a commit of the gates after 49a59238 belongs to another revision: stop and report')

    def test_revision_six_names_four_steps_and_earlier_entries_stand(self):
        self.assertEqual(K.REVISION_6_STEPS, frozenset({'OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4'}))
        self.assertTrue(K.REVISION_6_STEPS <= K.LATER_WAVE_STEPS)
        self.assertEqual(len(K.LATER_WAVE_STEPS), 21)
        self.assertEqual(K.REVISION_4_STEPS, frozenset({'OS-21-1', 'OS-21-2'}))
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_1), frozenset({'OS-04-2'}))
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_2), frozenset({'OS-06-2', 'OS-07-1'}))
        self.assertEqual(len([one for one, steps in K.GATE_AMENDMENTS.items() if steps is K.LATER_WAVE_STEPS]), 5)
        self.assertEqual(sorted(one for one, steps in K.GATE_AMENDMENTS.items() if steps is K.REVISION_4_STEPS), sorted(REVISION_4))
        self.assertEqual(len(K.GATE_AMENDMENTS), 10 + len(REVISION_6) + len(REVISION_7) + len(AMENDMENT_3))
        with open(HELPER, encoding='utf-8') as handle:
            self.assertEqual(sum(1 for one in handle if one.startswith('GATE_AMENDMENTS = {')), 1)

    def test_gates_commit_per_step(self):
        saved = gates_log(*reversed(REVISION_6), *reversed(REVISION_4), REVISION_3_LAST, AMENDMENT_2, AMENDMENT_1, REGISTERED_GATES)
        try:
            for step in ('OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4'):
                with self.subTest(step=step):
                    self.assertEqual(K.gates_commit(step), REVISION_6[-1])
            self.assertEqual(K.gates_commit('OS-12-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-17-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-21-1'), REVISION_4[-1])
            self.assertEqual(K.gates_commit('OS-21-2'), REVISION_4[-1])
            self.assertEqual(K.gates_commit('OS-07-1'), AMENDMENT_2)
            self.assertEqual(K.gates_commit('OS-04-2'), AMENDMENT_1)
            self.assertEqual(K.gates_commit('OS-06-1'), REGISTERED_GATES)
            self.assertEqual(K.gates_commit(), REGISTERED_GATES)
        finally:
            K.git = saved

    def test_g6_16_names_the_preview_deployment(self):
        self.assertEqual(K.G6_FIXED['G6-16'], 'preview deployment, report only; no budget read')
        self.assertNotIn('local process', K.G6_FIXED['G6-16'])

    def test_readme_paragraph(self):
        with open(os.path.join(os.path.dirname(HELPER), 'README.md'), encoding='utf-8') as handle:
            readme = handle.read()
        self.assertRegex(readme, r'(?m)^Amendment 8 \(2026-12-14; Revision 6 of `11-GATES.md`, the Preview route of plan 11-11; plan 11-11, task 0\)')
        for one in REVISION_6:
            self.assertIn(one, readme)

    def test_saved_preflights_before_revision_six_still_pass(self):
        fx = RevisionSixFixture({REC_PATH + '/prices-11-21.md': G10_PRICES})
        try:
            prices = REC_PATH + '/prices-11-21.md'
            usage = usage_file(fx.tmp.name, [usage_line('OS-17-1', 'claude-haiku-5-5', 'input_tokens', 100000)])
            record = fx.record('xling.md', 'actual OS-17-1: $0.10\n')
            code, out = fx.run('auto-step', '--record', record, '--preflight-dir', fx.preflight('OS-17-1', fx.c), '--prices', prices, '--usage', usage, 'OS-17-1')
            self.assertEqual(code, 0, out)
            site_l = fx.record('site-l-index.md', started('OS-21-1', 'start finance index L'))
            code, out = fx.run('owner-started', '--record', site_l, '--preflight-dir', fx.preflight('OS-21-1', fx.f), 'OS-21-1')
            self.assertEqual(code, 0, out)
            ladder = fx.record('site-ladder.md', started('OS-11-3', 'start finance rerank arms'))
            for head in (fx.c, fx.f):
                with self.subTest(head=head):
                    code, out = fx.run('owner-started', '--record', ladder, '--preflight-dir', fx.preflight('OS-11-3', head), 'OS-11-3')
                    self.assertEqual(code, 1, out)
                    self.assertIn('started from a checkout without the registered gates', out)
            code, out = fx.run('owner-started', '--record', ladder, '--preflight-dir', fx.preflight('OS-11-3', fx.h), 'OS-11-3')
            self.assertEqual(code, 0, out)
            for head in (fx.c, fx.d, fx.f, fx.h):
                head_file = os.path.join(fx.tmp.name, 'run-head.txt')
                write(head_file, head + '\n')
                code, out = fx.run('pushed', '--run-head', head_file)
                self.assertEqual(code, 0, out)
        finally:
            fx.close()


class ReadingsG6Preview(ReadingsCase):
    def test_g6_16_preview_line_required_and_former_refused(self):
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.line('G6-16'), G6_16_LINE)
        self.assertEqual(self.build(drop=('G6-16:',))[0], 1)
        code, out = self.build(drop=('G6-16:',), extra_lines=G6_16_FORMER + '\n')
        self.assertEqual(code, 1, out)



# ---------------------------------------------------------------- Revision 7 of 11-GATES.md: the Preview route and the owner desk of plans 11-12 to 11-14, 11-16, 11-18, 11-21 (Amendment 9)

REVISION_7_BASE = '24d8139a4dc3828c16b638e7fd7a551c215caaef'  # origin/plan/11-11-preview when Revision 7 was registered
REVISION_7 = ('43d3dbd9f5be93839a5a334741125fcb637ea2b0',)
REVISION_7_STEP_IDS = frozenset({'OS-12-1', 'OS-12-2', 'OS-13-1', 'OS-13-2', 'OS-14-1', 'OS-14-2', 'OS-14-3', 'OS-14-4', 'OS-16-1', 'OS-16-2',
                                 'OS-16-3', 'OS-18-1', 'OS-18-2', 'OS-18-3', 'OS-18-4', 'OS-21-1', 'OS-21-2'})
G7_12_LINE = "rerank latency: preview deployment; not the site's latency"
G7_12_FORMER = "rerank latency: local process through the session proxy; not the site's latency"


class RevisionSevenFixture(RevisionSixFixture):
    """RevisionSixFixture (... G a Revision 6 commit of the gates, H the helper naming it), then I a Revision 7 commit
    of the gates and J the helper naming B, C, E, G and I (I for the 17 steps of Revision 7 alone), pushed."""

    def __init__(self, extra=None):
        super().__init__(extra)
        phase = os.path.join(self.root, PHASE_PATH)
        write(os.path.join(phase, '11-GATES.md'), '# gates (fixture)\n\nAmendment 2.\n\nRevision 3.\n\nRevision 4.\n\nRevision 6.\n\nRevision 7.\n')
        self.i = self.push('gates revision 7')
        with open(self.helper, encoding='utf-8') as handle:
            lines = handle.read().split('\n')
        for number, one in enumerate(lines):
            if one.startswith('GATE_AMENDMENTS = {'):
                lines[number] = ("GATE_AMENDMENTS = {'%s': frozenset({'OS-06-2', 'OS-07-1'}), '%s': LATER_WAVE_STEPS, '%s': REVISION_4_STEPS, '%s': REVISION_6_STEPS, "
                                 "'%s': REVISION_7_STEPS}" % (self.b, self.c, self.e, self.g, self.i))
        with open(self.helper, 'w', encoding='utf-8') as handle:
            handle.write('\n'.join(lines))
        self.j = self.push('helper names the fixture revision 7')


class RevisionSevenEntry(unittest.TestCase):
    def test_every_revision_seven_commit_is_named(self):
        root = repo_root()
        ref = 'origin/plan/11-finance-preview'
        if subprocess.run(['git', 'rev-parse', '--verify', '-q', ref], cwd=root, capture_output=True, check=False).returncode != 0:
            ref = 'HEAD'
        planned = subprocess.run(['git', 'log', '--format=%H', REVISION_7_BASE + '..' + ref, '--', PHASE_PATH + '/11-GATES.md'],
                                 cwd=root, capture_output=True, text=True, check=True).stdout.split()
        planned = [one for one in planned if one not in AMENDMENT_3]  # Amendment 11: the HEAD fallback also lists Amendment 3
        self.assertEqual(sorted(planned), sorted(REVISION_7))
        named = sorted(commit for commit, steps in K.GATE_AMENDMENTS.items() if steps is K.REVISION_7_STEPS)
        self.assertEqual(named, sorted(planned))
        on_branch = subprocess.run(['git', 'log', '--format=%H', REVISION_7_BASE + '..HEAD', '--', PHASE_PATH + '/11-GATES.md'],
                                   cwd=root, capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(sorted(set(on_branch) - set(planned) - set(AMENDMENT_3)), [], 'a commit of the gates after 24d8139a belongs to another revision: stop and report')

    def test_revision_seven_names_seventeen_steps_and_earlier_entries_stand(self):
        self.assertEqual(K.REVISION_7_STEPS, REVISION_7_STEP_IDS)
        self.assertEqual(len(K.REVISION_7_STEPS), 17)
        self.assertTrue(K.REVISION_7_STEPS <= K.REGISTERED_LATER_STEPS)
        self.assertEqual(len(K.LATER_WAVE_STEPS), 21)
        self.assertEqual(K.REVISION_4_STEPS, frozenset({'OS-21-1', 'OS-21-2'}))
        self.assertEqual(K.REVISION_6_STEPS, frozenset({'OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4'}))
        self.assertFalse(K.REVISION_7_STEPS & K.REVISION_6_STEPS)
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_1), frozenset({'OS-04-2'}))
        self.assertEqual(K.GATE_AMENDMENTS.get(AMENDMENT_2), frozenset({'OS-06-2', 'OS-07-1'}))
        self.assertEqual(len([one for one, steps in K.GATE_AMENDMENTS.items() if steps is K.LATER_WAVE_STEPS]), 5)
        self.assertEqual(sorted(one for one, steps in K.GATE_AMENDMENTS.items() if steps is K.REVISION_4_STEPS), sorted(REVISION_4))
        self.assertEqual(sorted(one for one, steps in K.GATE_AMENDMENTS.items() if steps is K.REVISION_6_STEPS and one not in AMENDMENT_3), sorted(REVISION_6))
        self.assertEqual(len(K.GATE_AMENDMENTS), 10 + len(REVISION_6) + len(REVISION_7) + len(AMENDMENT_3))
        with open(HELPER, encoding='utf-8') as handle:
            self.assertEqual(sum(1 for one in handle if one.startswith('GATE_AMENDMENTS = {')), 1)

    def test_gates_commit_per_step(self):
        saved = gates_log(*reversed(REVISION_7), *reversed(REVISION_6), *reversed(REVISION_4), REVISION_3_LAST, AMENDMENT_2, AMENDMENT_1, REGISTERED_GATES)
        try:
            for step in sorted(REVISION_7_STEP_IDS):
                with self.subTest(step=step):
                    self.assertEqual(K.gates_commit(step), REVISION_7[-1])
            for step in ('OS-11-1', 'OS-11-4'):
                self.assertEqual(K.gates_commit(step), REVISION_6[-1])
            self.assertEqual(K.gates_commit('OS-15-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-17-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-07-1'), AMENDMENT_2)
            self.assertEqual(K.gates_commit('OS-04-2'), AMENDMENT_1)
            self.assertEqual(K.gates_commit('OS-06-1'), REGISTERED_GATES)
            self.assertEqual(K.gates_commit(), REGISTERED_GATES)
        finally:
            K.git = saved

    def test_g7_12_names_the_preview_deployment(self):
        self.assertEqual(K.G7_LATENCY_FIXED, "preview deployment; not the site's latency")
        self.assertEqual(K.G7_LATENCY_FORMER, "local process through the session proxy; not the site's latency")
        self.assertEqual((K.G7_FITS, K.G7_SLOW), ('fits the chat rerank timeout (local)', 'does not fit (local)'))
        with open(HELPER, encoding='utf-8') as handle:
            self.assertIn("'not proposed (latency, local)'", handle.read())
        self.assertEqual(K.G6_FIXED['G6-16'], 'preview deployment, report only; no budget read')

    def test_readme_paragraph(self):
        with open(os.path.join(os.path.dirname(HELPER), 'README.md'), encoding='utf-8') as handle:
            readme = handle.read()
        self.assertRegex(readme, r'(?m)^Amendment 9 \(2026-12-14; Revision 7 of `11-GATES.md`, the Preview route and the owner desk of plans 11-12 to 11-14, 11-16, 11-18 and 11-21\)')
        for one in REVISION_7:
            self.assertIn(one, readme)

    def test_saved_preflights_before_revision_seven_still_pass(self):
        fx = RevisionSevenFixture({REC_PATH + '/prices-11-21.md': G10_PRICES})
        try:
            prices = REC_PATH + '/prices-11-21.md'
            usage = usage_file(fx.tmp.name, [usage_line('OS-17-1', 'claude-haiku-5-5', 'input_tokens', 100000)])
            record = fx.record('xling.md', 'actual OS-17-1: $0.10\n')
            code, out = fx.run('auto-step', '--record', record, '--preflight-dir', fx.preflight('OS-17-1', fx.c), '--prices', prices, '--usage', usage, 'OS-17-1')
            self.assertEqual(code, 0, out)
            ladder = fx.record('site-ladder.md', started('OS-11-3', 'start finance rerank arms'))
            for head in (fx.h, fx.j):
                with self.subTest(head=head):
                    code, out = fx.run('owner-started', '--record', ladder, '--preflight-dir', fx.preflight('OS-11-3', head), 'OS-11-3')
                    self.assertEqual(code, 0, out)
            for step, name, word in (('OS-12-2', 'site-embedding.md', 'start finance re-embed'), ('OS-21-1', 'site-l-index.md', 'start finance index L')):
                body = fx.record(name, started(step, word))
                for head in (fx.c, fx.f, fx.h):
                    with self.subTest(step=step, head=head):
                        code, out = fx.run('owner-started', '--record', body, '--preflight-dir', fx.preflight(step, head), step)
                        self.assertEqual(code, 1, out)
                        self.assertIn('started from a checkout without the registered gates', out)
                code, out = fx.run('owner-started', '--record', body, '--preflight-dir', fx.preflight(step, fx.j), step)
                self.assertEqual(code, 0, out)
            for head in (fx.c, fx.d, fx.f, fx.h, fx.j):
                head_file = os.path.join(fx.tmp.name, 'run-head.txt')
                write(head_file, head + '\n')
                code, out = fx.run('pushed', '--run-head', head_file)
                self.assertEqual(code, 0, out)
        finally:
            fx.close()


AMENDMENT_3_BASE = 'fd349f3df'  # origin/exec/11-11-r6 when Amendment 3 of the gates was written
AMENDMENT_3 = ('924011867c2178ae9a4befeaa5766f2d25ea5c6d',)


class AmendmentThreeEntry(unittest.TestCase):
    def test_every_amendment_three_commit_is_named(self):
        root = repo_root()
        ref = 'origin/plan/11-11-rev-d16'
        if subprocess.run(['git', 'rev-parse', '--verify', '-q', ref], cwd=root, capture_output=True, check=False).returncode != 0:
            ref = 'HEAD'
        planned = subprocess.run(['git', 'log', '--format=%H', AMENDMENT_3_BASE + '..' + ref, '--', PHASE_PATH + '/11-GATES.md'],
                                 cwd=root, capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(sorted(planned), sorted(AMENDMENT_3))
        self.assertTrue(all(K.GATE_AMENDMENTS.get(one) is K.REVISION_6_STEPS for one in AMENDMENT_3))
        on_branch = subprocess.run(['git', 'log', '--format=%H', AMENDMENT_3_BASE + '..HEAD', '--', PHASE_PATH + '/11-GATES.md'],
                                   cwd=root, capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(sorted(set(on_branch) - set(planned)), [], 'a commit of the gates after fd349f3d belongs to another revision: stop and report')

    def test_entries_and_count(self):
        self.assertEqual(len(K.GATE_AMENDMENTS), 10 + len(REVISION_6) + len(REVISION_7) + len(AMENDMENT_3))
        self.assertEqual(sorted(one for one, steps in K.GATE_AMENDMENTS.items() if steps is K.REVISION_6_STEPS), sorted(REVISION_6 + AMENDMENT_3))
        self.assertEqual(K.RANK_SOURCES, ('twin-kept', 'candidates', 'twin-candidates'))
        self.assertEqual(K.TWIN_RANK_SOURCES, ('twin-kept', 'twin-candidates'))
        with open(HELPER, encoding='utf-8') as handle:
            self.assertEqual(sum(1 for one in handle if one.startswith('GATE_AMENDMENTS = {')), 1)

    def test_gates_commit_per_step(self):
        saved = gates_log(*reversed(AMENDMENT_3), *reversed(REVISION_7), *reversed(REVISION_6), *reversed(REVISION_4), REVISION_3_LAST, AMENDMENT_2, AMENDMENT_1, REGISTERED_GATES)
        try:
            for step in ('OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4'):
                with self.subTest(step=step):
                    self.assertEqual(K.gates_commit(step), AMENDMENT_3[-1])
            self.assertEqual(K.gates_commit('OS-12-1'), REVISION_7[-1])
            self.assertEqual(K.gates_commit('OS-17-1'), REVISION_3_LAST)
            self.assertEqual(K.gates_commit('OS-21-1'), REVISION_7[-1])
            self.assertEqual(K.gates_commit(), REGISTERED_GATES)
        finally:
            K.git = saved

    def test_run_gates_commit_passes_over_amendment_three(self):
        """G6-2 (h) for a run: the newest commit of the gates apart from Amendment 3, made after the saved tracer runs."""
        saved = gates_log(*reversed(AMENDMENT_3), *reversed(REVISION_7), *reversed(REVISION_6), REGISTERED_GATES)
        try:
            self.assertEqual(K.run_gates_commit(), REVISION_7[-1])
        finally:
            K.git = saved
        saved = gates_log('f' * 40, *reversed(AMENDMENT_3), *reversed(REVISION_7))
        try:
            self.assertEqual(K.run_gates_commit(), 'f' * 40)
        finally:
            K.git = saved

    def test_readme_paragraphs(self):
        with open(os.path.join(os.path.dirname(HELPER), 'README.md'), encoding='utf-8') as handle:
            readme = handle.read()
        self.assertRegex(readme, r'(?m)^Amendment 10 \(2026-12-16; a defect found by plan 11-11, task 1; rule V-4\)')
        self.assertRegex(readme, r'(?m)^Amendment 11 \(2026-12-16, after a result; owner decision 16 \(a\); Amendment 3 of `11-GATES.md`; plan 11-11, task 0b\)')
        for one in AMENDMENT_3:
            self.assertIn(one, readme)


if __name__ == '__main__':
    unittest.main()
