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
        self.assertEqual(len([steps for steps in K.GATE_AMENDMENTS.values() if steps is not K.LATER_WAVE_STEPS]), 2)  # Revision 3 entries apart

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
        self.assertEqual(len(K.CAP_USD), 18)  # Revision 3 (plan 11-10) adds the twelve caps of the later waves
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


class VerifyLinesParse(unittest.TestCase):
    PLANS = ('11-06-PLAN.md', '11-07-PLAN.md')

    def test_helper_calls_of_plans_11_06_and_11_07_parse(self):
        import contextlib
        import io
        parser = K.build_parser()
        calls = [call for line in automated_lines(*self.PLANS) for call in helper_calls(line)]
        refused = []
        for call in calls:
            try:
                with contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()):
                    parser.parse_args(call)
            except SystemExit:
                refused.append(' '.join(call)[:160])
        self.assertEqual(refused, [])
        self.assertGreaterEqual(len(calls), 150)
        print(f'\nVerifyLinesParse: {len(calls)} helper calls parsed', file=sys.stderr)

    def test_automated_lines_pass_bash_n(self):
        lines = automated_lines(*self.PLANS)
        self.assertGreaterEqual(len(lines), 7)
        for number, line in enumerate(lines):
            with self.subTest(line=number):
                done = subprocess.run(['bash', '-n', '-c', line], capture_output=True, text=True, check=False)
                self.assertEqual(done.returncode, 0, done.stderr)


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
        done = subprocess.run(['git', 'log', '--format=%H', AMENDMENT_2 + '..HEAD', '--', PHASE_PATH + '/11-GATES.md'],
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
        self.assertEqual(len(K.CAP_USD), 18)
        for step, word in NEW_WORDS.items():
            self.assertEqual(K.STEP_WORDS[step], word)
        self.assertEqual(len(K.STEP_WORDS), 14)
        self.assertEqual(K.ANTHROPIC_MODELS['OS-17-1'], ('claude-haiku-5-5',))
        self.assertEqual(K.ANTHROPIC_MODELS['OS-15-1'], ('claude-sonnet-5-5',))
        self.assertEqual(len(K.ANTHROPIC_MODELS), 5)
        self.assertEqual(set(K.NOT_ON_ANTHROPIC), {'OS-04-2', 'OS-05-2', 'OS-14-3', 'OS-18-1', 'OS-18-3'})
        self.assertEqual(K.NOT_ON_ANTHROPIC['OS-14-3'], 'the deployed site runs the product\'s own model path')
        self.assertEqual(K.NOT_ON_ANTHROPIC['OS-18-1'], 'the product\'s document translator builds its model with the OpenRouter provider (src/lib/rag/ingest/translate/translator.ts)')
        self.assertEqual(K.NOT_ON_ANTHROPIC['OS-18-3'], K.NOT_ON_ANTHROPIC['OS-18-1'])
        harness = ('OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4', 'OS-12-1', 'OS-13-1', 'OS-13-2', 'OS-14-1', 'OS-16-1', 'OS-16-2', 'OS-16-3', 'OS-18-2', 'OS-18-4')
        self.assertEqual(len(K.NO_GENERATION), 16)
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


if __name__ == '__main__':
    unittest.main()
