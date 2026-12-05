"""Self-test of `phase11_checks.py line` (Amendment 2): run with
`python3 -m pytest <this file>` or `python3 -I <this file>`. Standard library only; temporary records."""
import os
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


if __name__ == '__main__':
    unittest.main()
