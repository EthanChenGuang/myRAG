#!/usr/bin/env python3
"""Phase 11 (Finance) check commands. Registered with 11-GATES.md (rule V-4); plans call them and never edit them.
Plans 11-01 to 11-08 never edit this file; plan 11-09 changed it for gate amendment 2 (README, "Amendment 3"); plan 11-10
changed it and `configs/` for Revision 3 of 11-GATES.md (the later waves) before any of their runs (README, "Amendment 4").

The finance copy of Legal's `phase10_checks.py` (11-CONTEXT A-12), cut to what plans 11-01 to 11-08 call, with the
finance constants and the finance commands. Read-only: record files, private run files, saved answers and git. Every
command exits 0 only when each of its checks held; otherwise it prints `FAIL <command>` with the failed checks and exits
1. Standard library only. No command writes a file or opens a network connection. Call it as
`python3 -I <this file> <command> ...`. Paths are relative to the repository root unless absolute.

Record lines. A record line is `<label>: <value>`, alone on its line; a leading list dash and back-ticks are allowed, and
the last line of a label counts. An owner's answer comes first and its provenance after it in square brackets. Times in
`owner started`, `owner go`, `decision 16` and `after outcome` lines are UTC as `YYYY-MM-DDTHH:MM`.

Owner decisions (rule V-12) are read by value: tokens `<number>[/<part>][=<value>|<value>...][@<record>]`. A one-letter
value stands for the option `(<letter>)`. `open`, `pending`, `later`, `?` and an empty value are not answers. A decision
with parts is one line per part: caps as `decision 4 (<cap id>): approved`, egress rows as `decision 11 (<row id>): yes`.

Usage lines read by `spend`, `auto-step`, `owner-started` and `preflight` (rule V-5), one JSON object per line: `step`,
`provider`, `model`, `unit`, `quantity`, `reported_by`. `reported_by` is one of three words.
`response`: the provider's API response reported the quantity; a script writes one such line per call.
`computed`: no response of the calling code carries the quantity, so it is recomputed from files, as an upper bound,
by its `basis`: `sql_bytes` (`request`, `response`, `source_sha256`: the registered read query `embed-bytes`, the bytes of
the stored embedding texts of one organisation), `file_bytes` (`files`: four times the byte size of the files of ingest
jobs that did not end `ready`) and `jsonl_bytes` (`source`, `source_sha256`, `field`: the UTF-8 bytes of one field over a
JSON Lines file).
`provider_report`: the provider's own usage report, saved by the owner; the line names the file as `source` with its
`source_sha256`, the `key_label` and the UTC window `window_start` to `window_end`. No step of plans 11-01 to 11-08 needs
one; the kind is kept for later waves.
Prices are never read from a usage line: they come from the lines `price <row id> <provider> <model> <unit>: <usd per
unit>` of the plan's price file as it stood in the starting commit of each run.

Saved answers (rule V-15). A reading that rests on a call (the Management API, the Vercel connector, a script of the
plan) is checked on the saved, unedited answer of that call, never on a line a session wrote about it. A registered read
query is printed by `sql --name <name>`; the saved request must hold exactly that text.

Session environment (11-CONTEXT A-17, A-18; rule V-16). Two values reach a session only through its environment and are
written nowhere: the Anthropic key `MYRAG_EVAL_ANTHROPIC_KEY` and the SEC contact `SEC_EDGAR_USER_AGENT`. `env-present`
and the `preflight` of a step that generates on the direct Anthropic API read them by presence; no command prints,
stores or compares a value with a record, and `env-present --absent-from` names a file that holds the contact by its
path only. A generation usage line (units `input_tokens`, `output_tokens`, `batch_input_tokens`, `batch_output_tokens`)
belongs to a step registered for the direct Anthropic API, with one of its registered models, or to a registered
exception; `anthropic-route` reads the record line of either.
"""
import argparse
import csv
import hashlib
import json
import os
import re
import subprocess
import sys
from decimal import Decimal, InvalidOperation, getcontext

HERE = os.path.dirname(os.path.abspath(__file__))
PHASE = os.path.dirname(HERE)
GATES = os.path.join(PHASE, '11-GATES.md')
CONFIGS = os.path.join(PHASE, 'configs')
OWNER_STEPS = os.path.join(PHASE, '11-OWNER-STEPS.md')
REC = 'eval/reports/phase-11-live'
PRIV = 'eval/golden/private/finance'
# Rule V-1 (11-CONTEXT D-01): the three references no plan of this phase reads or writes. Production and the medical
# project by their plain reference; the legal project by the first 8 hexadecimal characters of the SHA-256 of its
# reference, because its plain reference is not in git (11-CONTEXT A-12).
PRODUCTION_REF = 'ppvywaxrycaxrtrrditl'
MEDICAL_REF = 'fsgaeysipkukqoocgzbx'
LEGAL_REF_SHA8 = 'aa0159ea'
PROJECT_REF = re.compile(r'^[a-z]{20}$')
SUPABASE_PROJECT, VERCEL_PROJECT = 'myrag-finance', 'rag-fin'
RELEASE_BRANCH = 'finance-site-release'
SITE_URL = 'https://rag-fin.laoxiang.app'
# The Ignored Build Step of 11-CONTEXT D-08, set and read back, never relied on (A-01).
BUILD_RULE = 'if [ "$VERCEL_GIT_COMMIT_REF" = "finance-site-release" ]; then exit 1; else exit 0; fi'
# The deployment mode every process against the finance project carries (rule V-13).
DEPLOYMENT_MODE = 'multi-tenant'
# Languages, cells and the minimum sizes of 11-GATES.md "Common definitions".
LANGS = ('zh', 'en', 'it')
SAME_CELLS = tuple(f'{code}->{code}' for code in LANGS)
PAIR_CELLS = tuple(f'{a}->{b}' for a in LANGS for b in LANGS if a != b)
CELLS = SAME_CELLS + PAIR_CELLS
POOLED = ('all', 'same', 'cross') + tuple('q:' + code for code in LANGS)
MIN_CELL, MIN_REFUSAL = 30, 15
# Rule G3-7: `fn1-<type>-<cell>-<marker>-<serial>-<salt>`.
ID_RULE = re.compile(r'^fn1-(fl|tv|cv|xf|xt|n[1-4])-(zhzh|enen|itit|zhen|zhit|enzh|enit|itzh|iten|zh|en|it)-([hm])-[0-9]{4}-[0-9a-f]+$')
TYPE_CATEGORY = {'fl': 'general', 'tv': 'table', 'cv': 'multi_step_calc', 'xf': 'cross_lingual', 'xt': 'cross_lingual',
                 'n1': 'no_answer', 'n2': 'no_answer', 'n3': 'no_answer', 'n4': 'no_answer'}
TYPE_TAG = {'fl': 'fact_lookup', 'tv': 'table_value', 'cv': 'computed_value', 'xf': 'fact_lookup', 'xt': 'table_value',
            'n1': 'refusal_kind_1', 'n2': 'refusal_kind_2', 'n3': 'refusal_kind_3', 'n4': 'refusal_kind_4'}
# Rule G3-3: the floors of each half (DEV and TEST) of golden v1.
HALF_FLOORS = {'category': {'general': 30, 'table': 30, 'multi_step_calc': 30, 'cross_lingual': 30, 'no_answer': 30},
               'cell': {cell: 30 for cell in CELLS}, 'refusal': {f'refusal_kind_{k}': 15 for k in '1234'}}
TOTAL_RANGE, NO_ANSWER_SHARE = (900, 1000), (0.15, 0.22)
# Rule G5-6: the public sets whose identifier lists plan 11-08 writes, with the least number of examples each part must
# have been read from (nine tenths of the sizes the authors publish; the sizes as fetched are recorded by plan 11-08).
PUBLIC_FLOORS = {('finqa', 'dev'): 800, ('finqa', 'test'): 1000, ('convfinqa', 'dev'): 380, ('docfinqa', 'dev'): 700,
                 ('docfinqa', 'test'): 830, ('reserve', 'reserve'): 135}
PUBLIC_OPTIONAL = {('tatqa', 'dev'), ('tatqa', 'test'), ('vidore-fin', 'test')}
RESERVE = ('reserve', 'reserve')
PUBLIC_KEY = re.compile(r'^[A-Z0-9][A-Z0-9.&-]*/(19|20)[0-9]{2}$')
UNANSWERED = re.compile(r'^(|\(?(open|pending|tbd|todo|unanswered|not answered|not decided|undecided|asked later|later|none|n/a|\?+|-+)\b.*|\?+|-+)$', re.I)
# A placeholder standing alone (`none`, `none yet`, `TBD.`, `(open)`): never an answer, even where a `line --match`
# pattern would admit it. A longer value that matches the line's own pattern is a registered answer form (Amendment 2).
PLACEHOLDER = re.compile(r'^\(?(open|pending|tbd|todo|unanswered|not answered|not decided|undecided|asked later|later|none|n/a)'
                         r'( yet)?\)?[.!]?$|^(|\?+|-+)$', re.IGNORECASE)
# Rule V-5: owner decision 4 is recorded once per cap, `decision 4 (<cap id>): approved` or `not approved`. Gate
# amendment 2 adds the sixth cap, `golden-machine-review` (step OS-06-2); its line stands in the plan's record (rule V-12).
CAP_USD = {'exp1': 3.00, 'baseline-ingest': 3.00, 'golden-draft': 30.00, 'exp2': 5.00, 'exp3': 5.00, 'golden-machine-review': 35.00}
# The cap decisions each paid step spends under; the preflight of the step requires each to read `approved`.
STEP_CAPS = {
    'OS-03-1': ['4/exp1'], 'OS-03-2': ['4/exp1'], 'OS-03-3': ['4/exp1'],
    'OS-05-1': ['4/baseline-ingest'], 'OS-05-2': ['4/baseline-ingest'],
    'OS-06-1': ['4/golden-draft'], 'OS-06-2': ['4/golden-machine-review'], 'OS-07-1': ['4/exp2', '4/exp3'],
}
# A cap of a step whose refusal leaves only a part of the step unrun: the step starts for its other cap when the record
# carries the registered reading of that part and the owner's answer is `not approved` (rule V-5).
CAP_PART = {('OS-07-1', '4/exp3'): r'exp3: not run \(cap not approved\)'}
# Rule V-16 (11-CONTEXT A-18): an LLM generation step runs on the direct Anthropic API with the key of
# MYRAG_EVAL_ANTHROPIC_KEY. The steps that generate, each with the models registered for it; the units of a generation
# usage line (the `batch_` units are Message Batches, at half the listed price); and the steps that run through the
# application's own model path, each with the registered reason it is not on Anthropic. Gate amendment 2: step OS-06-2,
# the machine read of rule G3-5, on `claude-fable-5-2` only.
ANTHROPIC_PROVIDER, ANTHROPIC_ROW, ANTHROPIC_BASE = 'Anthropic', 'E-06', 'https://api.anthropic.com'
ANTHROPIC_KEY_VARIABLE = 'MYRAG_EVAL_ANTHROPIC_KEY'
ANTHROPIC_REFUSED = ('ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'FT_ANTHROPIC_API_KEY')
ANTHROPIC_MODELS = {'OS-03-1': ('claude-haiku-5-5',), 'OS-06-1': ('claude-sonnet-5-5', 'claude-opus-5-5'),
                    'OS-06-2': ('claude-fable-5-2',)}
GENERATION_UNITS = ('input_tokens', 'output_tokens', 'batch_input_tokens', 'batch_output_tokens')
NOT_ON_ANTHROPIC = {
    'OS-04-2': 'the deployed site runs the product\'s own model path; on the empty knowledge base the strict refusal is produced before generation',
    'OS-05-2': 'the eval route of the product builds its answer model with the OpenRouter provider; the direct Claude path is the Phase 5 switch RAG_CLAUDE_CITATIONS, which the baseline does not set',
}
# 11-CONTEXT A-17: values a session receives in its environment at run time and never writes anywhere.
SEC_CONTACT_VARIABLE = 'SEC_EDGAR_USER_AGENT'
SESSION_VARIABLES = (SEC_CONTACT_VARIABLE, ANTHROPIC_KEY_VARIABLE)
# Rule V-7 (11-CONTEXT D-12): the word the owner types to start each owner-started step, or the reply that ends it.
# Gate amendment 2 adds the word of step OS-06-2.
STEP_WORDS = {'OS-04-1': 'release finance', 'OS-04-2': 'smoke done', 'OS-06-1': 'start golden draft',
              'OS-06-2': 'start golden machine review', 'OS-07-1': 'start exp2 exp3'}

# Revision 3 of 11-GATES.md (section LW; plan 11-10): the 21 steps of plans 11-11 to 11-18, registered before any of them
# ran. Their caps, words, routes and not-run readings are added beside the tables above; no earlier entry moves.
LATER_WAVE_STEPS = frozenset({'OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4', 'OS-12-1', 'OS-12-2', 'OS-13-1', 'OS-13-2',
                              'OS-14-1', 'OS-14-2', 'OS-14-3', 'OS-14-4', 'OS-15-1', 'OS-16-1', 'OS-16-2', 'OS-16-3',
                              'OS-17-1', 'OS-18-1', 'OS-18-2', 'OS-18-3', 'OS-18-4'})
CAP_USD.update({'site-ladder': 1.00, 'site-rerank': 5.00, 'site-embed': 6.00, 'embed-arms': 3.00, 'site-settings': 3.00,
                'terminology-build': 20.00, 'terminology-build-fable': 35.00, 'terminology-arms': 7.00, 'xling-estimate': 3.00,
                'doc-translation': 15.00, 'doc-translation-zh': 15.00, 'doctr-arms': 5.00})
STEP_CAPS.update({
    'OS-11-1': ['4/site-ladder'], 'OS-11-2': ['4/site-ladder'], 'OS-11-3': ['4/site-rerank'], 'OS-11-4': ['4/site-ladder'],
    'OS-12-1': ['4/embed-arms'], 'OS-12-2': ['4/site-embed'], 'OS-13-1': ['4/embed-arms'], 'OS-13-2': ['4/embed-arms'],
    'OS-14-1': ['4/site-settings'], 'OS-16-1': ['4/terminology-arms'], 'OS-16-2': ['4/terminology-arms'], 'OS-16-3': ['4/terminology-arms'],
    'OS-17-1': ['4/xling-estimate'], 'OS-18-1': ['4/doc-translation'], 'OS-18-2': ['4/doctr-arms'], 'OS-18-3': ['4/doc-translation-zh'],
    'OS-18-4': ['4/doctr-arms'],
})
# Decision 25 picks the cap of OS-15-1 and its reader (rule G8-6): the line stands in the step's record.
STEP_CAP_BY_DECISION = {'OS-15-1': ('25', {'a': '4/terminology-build', 'b': '4/terminology-build-fable'})}
STEP_READER_BY_DECISION = {'OS-15-1': ('25', {'a': 'claude-opus-5-5', 'b': 'claude-fable-5-2'})}
# The record each later cap line stands in (section LW, "Caps of the later waves"); a step's own record is read first.
CAP_HOME = {'site-ladder': ('site-ladder.md',), 'site-rerank': ('site-ladder.md',), 'site-embed': ('site-embedding.md',),
            'embed-arms': ('site-embedding-arms.md', 'site-embedding.md'), 'site-settings': ('site-settings.md',),
            'terminology-build': ('terminology.md',), 'terminology-build-fable': ('terminology.md',),
            'terminology-arms': ('terminology-arms.md',), 'xling-estimate': ('xling.md',), 'doc-translation': ('doc-translation.md',),
            'doc-translation-zh': ('doc-translation.md',), 'doctr-arms': ('doc-translation.md',)}
STEP_WORDS.update({'OS-11-3': 'start finance rerank arms', 'OS-12-2': 'start finance re-embed', 'OS-14-2': 'redeploy finance',
                   'OS-14-3': 'smoke done', 'OS-14-4': 'restore finance', 'OS-15-1': 'start terminology read',
                   'OS-16-2': 'start terminology arms', 'OS-18-1': 'start finance translation', 'OS-18-3': 'start finance translation zh'})
# Rule V-16 as Revision 3 restates it: OS-15-1 drafts on Sonnet and reads with the reader of decision 25; OS-17-1 runs on
# Haiku; three exceptions run through the application; sixteen steps call no generation model.
ANTHROPIC_MODELS.update({'OS-15-1': ('claude-sonnet-5-5',), 'OS-17-1': ('claude-haiku-5-5',)})
NOT_ON_ANTHROPIC.update({
    'OS-14-3': 'the deployed site runs the product\'s own model path',
    'OS-18-1': 'the product\'s document translator builds its model with the OpenRouter provider (src/lib/rag/ingest/translate/translator.ts)',
    'OS-18-3': 'the product\'s document translator builds its model with the OpenRouter provider (src/lib/rag/ingest/translate/translator.ts)',
})
HARNESS_LINE = 'the harness sends no include_answer in a --base-url run'
NO_GENERATION = {step: HARNESS_LINE for step in ('OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4', 'OS-12-1', 'OS-13-1', 'OS-13-2', 'OS-14-1',
                                                 'OS-16-1', 'OS-16-2', 'OS-16-3', 'OS-18-2', 'OS-18-4')}
NO_GENERATION.update({'OS-12-2': 'a re-embed calls embedding models only', 'OS-14-2': 'a deployment calls no model',
                      'OS-14-4': 'a deployment calls no model'})
# 11-CONTEXT and rule G9-8 (decision 29 (a)): the dedicated translation key, read by presence only.
TRANSLATION_KEY_VARIABLE = 'MYRAG_FIN_TRANSLATION_KEY'
SESSION_VARIABLES = SESSION_VARIABLES + (TRANSLATION_KEY_VARIABLE,)
TRANSLATION_KEY_LABEL = 'rag-fin-translation'
# Section LW (ledger R3-18): the values the helper knows for decisions 17 to 29; an answer that starts with none of its
# set is not an answer the gates register. Decisions 1 to 16 are read as before.
DECISION_VALUES = {'17': ('approve', 'change', 'reject'), '18': ('a', 'b'), '19': ('a', 'b', 'c'), '20': ('a', 'b'),
                   '21': ('a', 'b', 'c'), '22': ('yes', 'no'), '23': ('a', 'b', 'c'), '24': ('a', 'b'), '25': ('a', 'b'),
                   '26': ('a', 'b'), '27': ('a', 'b', 'c'), '28': ('yes', 'no'), '29': ('a', 'b', 'c')}
FAILS = []


def fail(message):
    FAILS.append(message)


def finish(name):
    if FAILS:
        print('FAIL ' + name, file=sys.stderr)
        for line in FAILS:
            print('  ' + line, file=sys.stderr)
        sys.exit(1)
    # `sql` prints text that is redirected into a file, so its closing word goes to the error stream.
    print('ok ' + name, file=sys.stderr if name == 'sql' else sys.stdout)


def git(*args):
    done = subprocess.run(['git', *args], capture_output=True, text=True)
    return done.returncode, done.stdout.strip()


def text(path):
    try:
        with open(path, encoding='utf-8-sig') as handle:
            return handle.read()
    except OSError:
        fail('missing file: ' + path)
        return ''


def sha(path):
    try:
        with open(path, 'rb') as handle:
            return hashlib.sha256(handle.read()).hexdigest()
    except OSError:
        fail('missing file: ' + path)
        return ''


def rows(path):
    out = []
    for number, line in enumerate(text(path).splitlines(), 1):
        if not line.strip():
            continue
        try:
            out.append(json.loads(line))
        except ValueError:
            fail(f'{path}: line {number} is not JSON')
    return out


def value(record, label, need=True):
    """The last record line `<label>: <value>` (a leading list dash and back-ticks are allowed)."""
    found = re.findall(r'^(?:[-*] )?`?' + re.escape(label) + r': (.*?)`?\s*$', text(record), re.M)
    if not found:
        if need:
            fail(f'{record}: no line "{label}: ..."')
        return None
    return found[-1]


def integer(record, label):
    raw = value(record, label)
    match = re.match(r'^([0-9]+)\b', raw or '')
    if raw is not None and not match:
        fail(f'{record}: "{label}" is not a number: {raw}')
    return int(match.group(1)) if match else None


def last_commit(*paths):
    code, out = git('log', '-1', '--format=%H', '--', *paths)
    if code != 0 or not out:
        fail('not committed: ' + ', '.join(paths))
        return None
    return out


# Gate amendments after a result (11-GATES.md, "Amendment <n>"): the commit that amended the gates and the steps that are
# run again under it. Such a step must start from a checkout that holds the amendment. A step that closed before it, and
# a run-head file, are read against the gates as registered when they ran: the last commit of 11-GATES.md that is not an
# amendment. An entry is added only at an owner's decision, in a commit that names the amendment's hash: decision 16 (a)
# for amendment 1 (step OS-04-2 asked again); the owner's decisions of 2026-12-05 for amendment 2 (11-CONTEXT A-20; the
# machine read OS-06-2, and OS-07-1, which reads the set frozen under it and the note of `review-note`).
# Revision 3 (plan 11-10) registered the later waves before any of their runs: every commit of 11-GATES.md after
# 50ec1f8d (f0e18bdb the oldest) names the 21 steps of LATER_WAVE_STEPS, so a later-wave step starts from a checkout that
# holds the newest of them; the steps that closed before it keep the gates they ran under.
# One line, which the self-test rewrites in its fixture repository.
GATE_AMENDMENTS = {'f005cc91748c9b3ca95f677a4a33713d2c31265d': frozenset({'OS-04-2'}), '50ec1f8d379bac35d0dfe555b791bb75ba9e5b49': frozenset({'OS-06-2', 'OS-07-1'}), 'f0e18bdb924807f53eeb82988baaa20472373085': LATER_WAVE_STEPS, '66b9814bdcda2efae65b8b7c9802785541ec8551': LATER_WAVE_STEPS, '6017b101bc27e91302ab65b38383aa11d0e5e08c': LATER_WAVE_STEPS, '83e5783e0abbad9e2834b0691cd1d8f1baade2a8': LATER_WAVE_STEPS, 'a2252a33cbf314c5fdaa9a88a89560df6cfe8582': LATER_WAVE_STEPS}


def gates_commit(step=None):
    """The commit of 11-GATES.md a start of `step` must hold (rule V-4): the newest one, passing over the amendments
    that do not name the step."""
    code, out = git('log', '--format=%H', '--', GATES)
    for commit in out.split() if code == 0 else []:
        if commit in GATE_AMENDMENTS and step not in GATE_AMENDMENTS[commit]:
            continue
        return commit
    fail('not committed: ' + GATES)
    return None


def is_ancestor(old, new):
    return bool(old) and bool(new) and git('merge-base', '--is-ancestor', old, new)[0] == 0


def registered_paths():
    return [GATES, CONFIGS, HERE, OWNER_STEPS]


def commit_of(path):
    """The starting commit a file names: a bare hash (run-head file), a `head=<hash>` line (preflight output) or the `git_sha` of a run.json."""
    body = text(path)
    try:
        found = json.loads(body).get('git_sha')
        if isinstance(found, str) and found.strip():
            return found.strip()
    except (ValueError, AttributeError):
        pass
    match = re.search(r'\bhead=([0-9a-f]{40})\b', body) or re.match(r'^\s*([0-9a-f]{40})\s*$', body)
    if not match:
        fail(f'{path}: holds no starting commit')
        return None
    return match.group(1)


def check_pushed(registered, run_heads):
    paths = registered_paths() + list(registered or [])
    for extra in registered or []:
        if not os.path.isfile(extra):
            fail('missing registration file: ' + extra)
    commit = last_commit(*paths)
    code, branch = git('rev-parse', '--abbrev-ref', 'HEAD')
    remote = 'refs/remotes/origin/' + branch
    if code != 0 or branch == 'HEAD':
        fail('no named branch is checked out')
    elif git('rev-parse', '--verify', '-q', remote)[0] != 0:
        fail(f'no remote-tracking ref origin/{branch}: push the branch (or fetch it) before the run')
    elif not is_ancestor(commit, remote):
        fail(f'registration commit {commit} is not on origin/{branch} as last pushed or fetched: push (or fetch) before the run')
    if git('diff', '--quiet', 'HEAD', '--', *paths)[0] != 0:
        fail('11-GATES.md, 11-OWNER-STEPS.md, configs/, checks/ or a registration file differs from HEAD')
    if git('status', '--porcelain', '--', *paths)[1]:
        fail('uncommitted or untracked file under 11-GATES.md, 11-OWNER-STEPS.md, configs/, checks/ or a registration file')
    for head_file in run_heads or []:
        if not is_ancestor(gates_commit(), commit_of(head_file)):
            fail(f'{head_file}: the run started from a checkout without the registered gates')


def cmd_pushed(args):
    check_pushed(args.registered, args.run_head)


def step_lists(owner_steps):
    """The two lists of 11-OWNER-STEPS.md Part 3: automatic steps (List 1) and owner-started steps (List 2)."""
    body = text(owner_steps)
    first, second = re.search(r'^\*\*List 1\.', body, re.M), re.search(r'^\*\*List 2\.', body, re.M)
    if not first or not second or second.start() < first.start():
        fail(f'{owner_steps}: Part 3 does not hold "**List 1." followed by "**List 2."')
        return set(), set()
    bullets = lambda part: set(re.findall(r'^- (OS-[0-9]{2}-[0-9]):', part, re.M))
    after = body[second.end():].split('\n', 1)[-1]
    tail = re.split(r'^(?![-\s]).+$', after, maxsplit=1, flags=re.M)[0]
    return bullets(body[first.end():second.start()]), bullets(tail)


def check_listed(step, kind, owner_steps):
    """A step is automatic only when List 1 names it and owner-started only when List 2 names it (rule V-7)."""
    automatic, owner = step_lists(owner_steps)
    wanted = automatic if kind == 'automatic' else owner
    if step not in wanted:
        where = 'List 1 (automatic steps)' if kind == 'automatic' else 'List 2 (owner-started steps)'
        fail(f'step {step} is not in {where} of {owner_steps}, Part 3')
    return automatic, owner


# Registered readings of 11-GATES.md that mean a step was never started. Per step: alternatives; every line of one
# alternative must stand in the record. A step with such a reading needs no preflight, estimate, start line or usage.
ENDS_PHASE = r'finance scorecard: not built \((cap not approved, owner decision 4: %s|vendor not allowed, owner decision 11: E-0[1-6])\)'
NOT_RUN = {
    'OS-03-1': [[r'first experiment: not run \((cap not approved|owner decision 11)\)']],
    'OS-03-2': [[r'first experiment: not run \((cap not approved|owner decision 11)\)']],
    'OS-03-3': [[r'first experiment: not run \((cap not approved|owner decision 11)\)'],
                [r'rerank leg: not run \((cap|owner decision 11|no admitted reranker)\)']],
    'OS-05-1': [[ENDS_PHASE % 'baseline-ingest']],
    'OS-05-2': [[ENDS_PHASE % 'baseline-ingest']],
    'OS-06-1': [[ENDS_PHASE % 'golden-draft']],
    # Gate amendment 2: the machine read ends with the phase when either cap of plan 11-06 is refused.
    'OS-06-2': [[ENDS_PHASE % '(?:golden-draft|golden-machine-review)']],
    'OS-07-1': [[ENDS_PHASE % 'exp2']],
}


LINE = r'^(?:[-*] )?`?'


def has_line(body, pattern):
    return re.search(LINE + pattern, body, re.M) is not None


def plan_caps(step):
    """Every cap of decision 4 that a step of the same plan spends under.

    A cap that is not approved ends the arm for every step of its plan, also for a step that spends under another cap
    or under none, so the reading is read against the caps of the whole plan."""
    found = {token for name, tokens in STEP_CAPS.items() if name[:5] == step[:5] for token in tokens if token.startswith('4/')}
    found |= {token for name, (_, by) in STEP_CAP_BY_DECISION.items() if name[:5] == step[:5] for token in by.values()}
    return sorted(found)


def step_caps(step, body):
    """The cap decisions a step spends under. OS-15-1's cap follows decision 25 in its record (None while unanswered)."""
    if step in STEP_CAP_BY_DECISION:
        number, by = STEP_CAP_BY_DECISION[step]
        answer = decision_answer(body, number)
        letter = next((one for one in by if answer and answer_reads(answer, [one])), None)
        return [by[letter]] if letter else None
    return STEP_CAPS.get(step, [])


def step_models(step, body):
    """The models rule V-16 registers for a step; OS-15-1 adds the reader decision 25 names in its record."""
    models = ANTHROPIC_MODELS.get(step, ())
    if step in STEP_READER_BY_DECISION:
        number, by = STEP_READER_BY_DECISION[step]
        answer = decision_answer(body, number)
        models = models + tuple(by[one] for one in by if answer and answer_reads(answer, [one]))
    return models


# ---------------------------------------------------------------- Revision 3: registered not-run readings and their causes
# Each later-wave reading counts only while its cause holds in the files Table 2 of plan 11-10 names (section LW of
# 11-GATES.md, "Registered exits of the later waves"), and never beside a start line or a passed preflight of the step.


def rec_body(name):
    path = os.path.join(REC, name)
    return text(path) if os.path.isfile(path) else ''


def later_answer(body, number, part, homes):
    """The answer of a decision line: the step's own record first, then the records it stands in, then the README."""
    for one in [body] + [rec_body(home) for home in homes] + [rec_body('README.md')]:
        answer = decision_answer(one, number, part)
        if answer is not None:
            return answer
    return None


def later_reads(body, number, value, homes=()):
    """True when decision `number` is answered with `value`, read through the value set of section LW."""
    answer = later_answer(body, number, None, homes)
    if answer is None or UNANSWERED.match(answer):
        return False
    if number in DECISION_VALUES and not answer_reads(answer, DECISION_VALUES[number]):
        return False
    return answer_reads(answer, [value])


def cap_not_approved(body, cap):
    answer = later_answer(body, '4', cap, CAP_HOME.get(cap, ()))
    return answer is not None and not UNANSWERED.match(answer) and not answer_reads(answer, ['approved'])


def row_not_yes(body, row):
    answer = later_answer(body, '11', row, ())
    return answer is not None and not UNANSWERED.match(answer) and not answer_reads(answer, ['yes'])


def any_line(body, pattern, *names):
    return any(has_line(one, pattern) for one in [body] + [rec_body(name) for name in names])


def no_ladder(body):
    ladder = rec_body('site-ladder.md')
    return has_line(ladder, r'site ladder: not run \(') or has_line(ladder, OUTCOME)


def no_organisation_l(body):
    return has_line(rec_body('site-l-index.md'), OUTCOME)


def leader_hosted():
    said = plain(value(os.path.join(REC, 'site-ladder.md'), 'leader', need=False) or '')
    return said.startswith(('f5v', 'f7s-bm25-voyage'))


def binding_cap(body):
    """`binding arm: not run (cap)`: the spend line of `embed-arms` plus the step's bound above $3.00."""
    spent = re.findall(LINE + r'embed-arms spend: \$([0-9]+\.[0-9]{2})', '\n'.join([body, rec_body('site-embedding-arms.md'), rec_body('site-embedding.md')]), re.M)
    bound = re.findall(LINE + r'estimate total OS-13-2: \$([0-9]+\.[0-9]{2})', '\n'.join([body, rec_body('prices-11-13.md')]), re.M)
    return bool(spent and bound) and float(spent[-1]) + float(bound[-1]) > CAP_USD['embed-arms'] + 1e-9


def resource_not_admitted(body):
    path = os.path.join(REC, 'resources.md')
    found = register_rows(path) if os.path.isfile(path) else {}
    for row in ('T-03', 'T-08'):
        cells = found.get(row, [])
        if len(cells) != 1 or not str(cells[0].get('serve', '')).startswith('admitted'):
            return True
    return False


def decision_25_cap_refused(body):
    by = STEP_CAP_BY_DECISION['OS-15-1'][1]
    caps = [by[one][2:] for one in by if later_reads(body, '25', one, ('terminology.md',))] or [token[2:] for token in by.values()]
    return any(cap_not_approved(body, cap) for cap in caps)


def complete_target(body):
    return any_line(body, r'target [a-z]{2}: complete\b', 'doc-translation.md')


LATER_CAUSES = {
    ('site ladder: not run', 'cap not approved'): lambda b: cap_not_approved(b, 'site-ladder'),
    ('site ladder: not run', 'owner decision 17'): lambda b: later_reads(b, '17', 'reject', ('site-ladder.md',)),
    ('site ladder: not run', 'owner decision 11'): lambda b: row_not_yes(b, 'E-01') or row_not_yes(b, 'E-02'),
    ('hosted rerank arms: not run', 'cap not approved'): lambda b: cap_not_approved(b, 'site-rerank'),
    ('hosted rerank arms: not run', 'owner decision 11'): lambda b: row_not_yes(b, 'E-04'),
    ('hosted rerank arms: not run', 'no price line'): lambda b: not re.search(LINE + r'price E-04 \S+ rerank-3(?:-lite)? ', rec_body('prices-11-11.md'), re.M),
    ('f4-bm25: not run', 'owner decision 18 (b)'): lambda b: later_reads(b, '18', 'b', ('site-ladder.md',)),
    ('f4-bm25: not run', 'write W-11-1 not made'): lambda b: any_line(b, r'write W-11-1: not made \(', 'site-ladder.md'),
    ('f4-bm25: not run', 'statistics not ready'): lambda b: any_line(b, r'lexstats check \(R\): not ready', 'site-ladder.md'),
    ('f4-bm25: not run', 'lexical version of R'): lambda b: any_line(b, r'lexical arms: not run \(lexical version of R\)', 'site-ladder.md'),
    ('candidate vectors: not written', 'owner decision 19 (c)'): lambda b: later_reads(b, '19', 'c', ('site-embedding.md',)),
    ('candidate vectors: not written', 'cap not approved'): lambda b: cap_not_approved(b, 'embed-arms') or cap_not_approved(b, 'site-embed'),
    ('candidate vectors: not written', 'no site ladder'): no_ladder,
    ('candidate vectors: not written', 'no organisation L'): lambda b: later_reads(b, '19', 'b', ('site-embedding.md',)) and no_organisation_l(b),
    ('embedding arms: not run', 'no candidate vectors'): lambda b: any_line(b, r'candidate vectors: not written \(', 'site-embedding.md'),
    ('embedding arms: not run', 'cap not approved'): lambda b: cap_not_approved(b, 'embed-arms'),
    ('binding arm: not run', 'language scope not expressible'): lambda b: later_reads(b, '20', 'b', ('site-embedding.md', 'site-embedding-arms.md')),
    ('binding arm: not run', 'not embedded'): lambda b: any_line(b, r'voyage-finance-2-1024: not embedded \(', 'site-embedding.md'),
    ('binding arm: not run', 'not proven'): lambda b: any_line(b, r'voyage-finance-2-1024: not proven \(profile serving\)', 'site-embedding-arms.md'),
    ('binding arm: not run', 'owner decision 11'): lambda b: row_not_yes(b, 'E-04'),
    ('binding arm: not run', 'cap'): binding_cap,
    ('site settings candidate: not built', 'no site ladder'): no_ladder,
    ('site settings candidate: not measured', 'cap not approved'): lambda b: cap_not_approved(b, 'site-settings'),
    ('site settings: not changed', 'owner decision 21 (a)'): lambda b: later_reads(b, '21', 'a', ('site-settings.md',)),
    ('site settings: not changed', 'no candidate'): lambda b: any_line(b, r'site settings candidate: none\b', 'site-settings.md'),
    ('terminology build: not built', 'owner decision 23 (c)'): lambda b: later_reads(b, '23', 'c', ('terminology.md',)),
    ('source 2: not built', 'owner decision 23 (b)'): lambda b: later_reads(b, '23', 'b', ('terminology.md',)),
    ('source 2: not built', 'resource not admitted'): resource_not_admitted,
    ('source 2: not built', 'cap not approved'): decision_25_cap_refused,
    ('source 2: not built', 'owner decision 11'): lambda b: row_not_yes(b, 'E-06'),
    ('source 2: not built', 'no anchor kept'): lambda b: any_line(b, r'anchors kept: 0\b', 'terminology.md'),
    ('terminology arms: not run', 'no importable source'): lambda b: not any_line(b, r'source [0-9]+ reviewed: importable', 'terminology.md'),
    ('terminology arms: not run', 'owner decision 23 (c)'): lambda b: later_reads(b, '23', 'c', ('terminology.md', 'terminology-arms.md')),
    ('terminology arms: not run', 'no organisation L'): no_organisation_l,
    ('terminology arms: not run', 'no site route'): lambda b: no_ladder(b) or not has_line(rec_body('site-ladder.md'), r'leader: '),
    ('terminology arms: not run', 'cap not approved'): lambda b: cap_not_approved(b, 'terminology-arms'),
    ('terminology arms: not run', 'owner decision 11'): lambda b: row_not_yes(b, 'E-01') or row_not_yes(b, 'E-02') or (leader_hosted() and row_not_yes(b, 'E-04')),
    ('terminology arms: not run', 'BM25 serving not proven'): lambda b: any_line(b, r'lexstats check \(L\): not ready', 'terminology-arms.md'),
    ('cross-lingual estimate: not run', 'cap not approved'): lambda b: cap_not_approved(b, 'xling-estimate'),
    ('cross-lingual estimate: not run', 'owner decision 11'): lambda b: any(row_not_yes(b, row) for row in ('E-01', 'E-02', 'E-06')),
    ('document translation: not run', 'owner decision 27 (c)'): lambda b: later_reads(b, '27', 'c', ('doc-translation.md',)),
    ('document translation: not run', 'owner decision 28'): lambda b: later_reads(b, '28', 'no', ('doc-translation.md',)),
    ('document translation: not run', 'no vendor-side cost source, owner decision 29 (c)'): lambda b: later_reads(b, '29', 'c', ('doc-translation.md',)),
    ('document translation: not run', 'cap not approved'): lambda b: cap_not_approved(b, 'doc-translation') or cap_not_approved(b, 'doctr-arms'),
    ('document translation: not run', 'no organisation L'): no_organisation_l,
    ('document translation: not run', 'vendor wording for generation not verified'): lambda b: any_line(b, r'egress wording for generation \(E-02\): not verified', 'doc-translation.md'),
    ('translation arms: not run', 'no complete target'): lambda b: not complete_target(b),
    ('target zh: not run', 'owner decision 27 (b)'): lambda b: later_reads(b, '27', 'b', ('doc-translation.md',)),
    ('target zh: not run', 'zh condition not met'): lambda b: any_line(b, r'G9-10 zh condition: not met', 'doc-translation.md'),
    ('target zh: not run', 'cap not approved'): lambda b: cap_not_approved(b, 'doc-translation-zh'),
    ('target zh: not run', 'no complete target'): lambda b: not complete_target(b),
}
# The caps a `cap not approved` reason of each reading may rest on (a refusal of another cap of the plan does not count).
NOT_RUN_CAPS = {'site ladder: not run': ('site-ladder',), 'hosted rerank arms: not run': ('site-rerank',),
                'candidate vectors: not written': ('embed-arms', 'site-embed'), 'embedding arms: not run': ('embed-arms',),
                'site settings candidate: not measured': ('site-settings',), 'source 2: not built': ('terminology-build', 'terminology-build-fable'),
                'terminology arms: not run': ('terminology-arms',), 'cross-lingual estimate: not run': ('xling-estimate',),
                'document translation: not run': ('doc-translation', 'doctr-arms'), 'target zh: not run': ('doc-translation-zh',)}


def reasons_of(prefix):
    return tuple(reason for one, reason in LATER_CAUSES if one == prefix)


_LADDER, _F4 = ('site ladder: not run', None), ('f4-bm25: not run', None)
_VECTORS = ('candidate vectors: not written', None)
LATER_NOT_RUN = {
    'OS-11-1': [[_LADDER]], 'OS-11-2': [[_LADDER]],
    'OS-11-3': [[_LADDER], [('hosted rerank arms: not run', None)]],
    'OS-11-4': [[_LADDER], [_F4]],
    'OS-12-1': [[('candidate vectors: not written', ('owner decision 19 (c)', 'cap not approved', 'no site ladder'))]],
    'OS-12-2': [[_VECTORS]],
    'OS-13-1': [[('embedding arms: not run', None)]],
    'OS-13-2': [[('embedding arms: not run', None)], [('binding arm: not run', None)]],
    'OS-14-1': [[('site settings candidate: not built', None)], [('site settings candidate: not measured', None)]],
    'OS-14-2': [[('site settings: not changed', None)]], 'OS-14-3': [[('site settings: not changed', None)]],
    'OS-14-4': [[('site settings: not changed', None)]],
    'OS-15-1': [[('terminology build: not built', None)],
                [('source 2: not built', ('owner decision 23 (b)', 'resource not admitted', 'cap not approved', 'owner decision 11', 'no anchor kept'))]],
    'OS-16-1': [[('terminology arms: not run', None)]], 'OS-16-2': [[('terminology arms: not run', None)]],
    'OS-16-3': [[('terminology arms: not run', None)], [('terminology dense: not run', ()), ('lexical dictionary: not run', ())]],
    'OS-17-1': [[('cross-lingual estimate: not run', None)]],
    'OS-18-1': [[('document translation: not run', None)]],
    'OS-18-2': [[('document translation: not run', None)], [('translation arms: not run', None)]],
    'OS-18-3': [[('target zh: not run', None)]], 'OS-18-4': [[('target zh: not run', None)]],
}


def reading_reason(body, prefix):
    """The reason of the last line `<prefix> (<reason>)` of a record, or None."""
    found = re.findall(LINE + re.escape(prefix) + r' (\(.*)$', body, re.M)
    if not found:
        return None
    said = found[-1].split(' [')[0].strip().rstrip('`').strip()
    return said[1:-1] if said.startswith('(') and said.endswith(')') else None


def later_not_run(body, step):
    """A later-wave reading whose cause holds (Table 2 of plan 11-10), or None."""
    for alternative in LATER_NOT_RUN.get(step, []):
        if len(alternative) == 2 and alternative[0][1] == () and alternative[1][1] == ():
            # OS-16-3: both readings stand while the expansion arm reads `not kept` (rule G8-14).
            if all(reading_reason(body, prefix) for prefix, _ in alternative) and any_line(body, r'terminology expansion: not kept\b', 'terminology-arms.md'):
                return alternative[0][0]
            continue
        prefix, allowed = alternative[0]
        reason = reading_reason(body, prefix)
        if reason is None or reason not in (allowed if allowed is not None else reasons_of(prefix)):
            continue
        cause = LATER_CAUSES.get((prefix, reason))
        if cause and cause(body):
            return f'{prefix} ({reason})'
    return None


def cap_answer(readme, record, number, part):
    """The answer to a decision line: the README's line; for a line the README does not hold, the step's own record
    (rule V-12 since gate amendment 2: the cap `golden-machine-review` is recorded in `golden.md`). A README line wins."""
    answer = decision_answer(readme, number, part)
    return answer if answer is not None else decision_answer(record or '', number, part)


def cap_refused(step, said='', record=''):
    """True when the owner's answer to decision 4 does not approve a cap (and is an answer, not `open`).

    The cap is the one the reading itself names (`... owner decision 4: <cap id>`), else any cap of the step's plan. The
    answer is read from the README and, for a cap it holds no line of, from the record body given."""
    body = text(REC + '/README.md') if os.path.isfile(REC + '/README.md') else ''
    named = re.search(r'owner decision 4: ([a-z0-9-]+)', said)
    for token in (['4/' + named.group(1)] if named else plan_caps(step)):
        number, _, part = token.partition('/')
        answer = cap_answer(body, record, number, part or None)
        if answer is not None and not UNANSWERED.match(answer) and not answer_reads(answer, ['approved']):
            return True
    return False


def not_run(body, step, preflight_dir=None):
    """The registered reading that says the step never started, or None.

    A reading that gives `cap not approved` as its reason counts only while the README line of that cap is an answer
    other than `approved`: the line cannot be written to pass over an approved step. "That cap" is the cap the line
    names, else any cap of the step's plan (`plan_caps`). A later-wave step (Revision 3) reads LATER_NOT_RUN by its causes."""
    if step in LATER_NOT_RUN:
        return later_not_run(body, step)
    for alternative in NOT_RUN.get(step, []):
        if all(has_line(body, pattern) for pattern in alternative):
            said = re.search(LINE + alternative[0], body, re.M).group(0)
            if 'cap not approved' in said and not cap_refused(step, said, body):
                continue
            return alternative[0]
    return None


ISO_MINUTE = r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}'


def owner_line(body, step):
    """The owner's start line; its time is written in UTC as `YYYY-MM-DDTHH:MM` (seconds and a closing `Z` are allowed)."""
    return has_line(body, r'owner started ' + re.escape(step) + r': ' + ISO_MINUTE)


# Rule V-8. A cleanup step only undoes what other steps of its own plan opened; it is never a start, so its preflight is
# not held by a phase outcome line. Plans 11-01 to 11-08 hold no cleanup step; Revision 3 registers OS-14-4.
CLEANUP_STEPS = {'OS-14-4'}


def started_line(body, step):
    """A start line of the step in a record: the owner's (`owner started <step id>: <UTC time>`) or the session's
    (`step <step id> started by the session: <UTC time>`)."""
    return owner_line(body, step) or has_line(body, r'step ' + re.escape(step) + r' started by the session: ' + ISO_MINUTE)


def step_opened(bodies, step, preflight_dir):
    """May the step have started? True with a start line in one of the records, or with a saved preflight
    output of the step that ends `ok preflight` (the first command of every step; nothing of a step is sent without it,
    so a step without either was never started). Deliberately wider than "the step ran": a preflight that passed is
    enough, because what the step opens (a deployment, a station, a pod, a local stack) comes right after it."""
    if any(started_line(body, step) for body in bodies):
        return True
    path = os.path.join(preflight_dir, f'preflight-{step}.txt')
    if not os.path.isfile(path):
        return False
    with open(path, encoding='utf-8-sig', errors='replace') as handle:
        said = [line.strip() for line in handle.read().splitlines() if line.strip()]
    return bool(said) and said[-1] == 'ok preflight'


REFUSED_WRITE = 'token lacks the permission'


def write_ids(prefix, record, log):
    """every write id of one plan (`W-<plan>-<n>`) that a line the check reads names, in the record (go lines,
    `not made` lines and the id a superseded run points to) and in the operations file (report and write lines), each with
    the line prefix this helper accepts everywhere (a list dash, a back-tick)."""
    mark, tail = re.escape(prefix) + r'-[0-9]{1,2}', r'(?![0-9A-Za-z-])'
    found = re.findall(LINE + r'(?:owner go|write) (' + mark + r')' + tail, record, re.M)
    found += re.findall(r'report superseded by (' + mark + r')' + tail, record)
    found += re.findall(LINE + ISO_MINUTE + r'\S* (?:report|write) (' + mark + r')' + tail, log, re.M)
    return sorted(set(found), key=lambda one: int(one.rsplit('-', 1)[1]))


def cmd_owner_go(args):
    """Rule V-10 (owner decision 14 (a)): every write run has the owner's go, given after a report.

    Record line `owner go <write id>: <UTC time, YYYY-MM-DDTHH:MM>`. The plan's operations file holds, per write run, lines
    `<UTC time> report <write id> ...` (the dry run or the read whose counts the owner was shown) and
    `<UTC time> write <write id> ...` (each write call). A report must precede the go and no write may precede it. A write
    run that is not made is recorded `write <write id>: not made (<reason>)` and then has no write line.

    a go covers one report. A write run whose report no longer holds when the write is due (the repeated dry
    run shows other counts), or that stopped part-way, gets no second go: what remains is a new write run with its own id,
    report and go. The first then reads `write <write id>: not made (report superseded by <new write id>)` when it wrote
    nothing; that line may stand beside its go line, never beside a write line, and the new id must have its own lines.

    A call that the project refused after the go wrote nothing: the run reads `write <write id>: not made (token lacks
    the permission)`. That line too may stand beside the go line (the report still precedes the go), never beside a
    write line: the refused call is a row of the operations table, not a `write` line.

    `--all W-<plan>` adds every write id of that plan found in the record or in the operations file, so a spare
    id (a write run made again) cannot be left out of the check. Rule V-8: a write run whose go is at or after the
    first `after outcome:` line of a record that carries a phase outcome line needs the owner's line `after outcome: run
    <plan ids> <UTC time>` naming its plan, written at or before that go; a go before that first line is a go before the
    outcome.

    Rule V-8. A write run that undoes a state its own plan created (a state put back after the owner
    ended the plan) is reported as `<UTC time> report <write id> cleanup ...`. It is no start in the sense of
    rule V-8, so an outcome line does not hold it; everything else is asked of it as of any write run: its report,
    one go of the owner after the report, its write lines after the go.

    The word `cleanup` alone opens nothing. The write run passes the outcome line only when
    a record of its own plan carries that plan's own outcome line `finance scorecard: not built (plan <plan id> stopped:
    ...; owner decision 16)` beside the timed answer `decision 16 (<plan id>): (b) <UTC time>`, and its go is at or after
    that answer (`ended_by_owner`). A report that reads `cleanup` without this is the report of an ordinary write run,
    and the outcome lines of the phase hold it as they hold any other."""
    record, log = text(args.record), text(args.operations)
    wanted = list(args.writes or [])
    if args.all:
        if not re.fullmatch(r'W-[0-9]{2}', args.all):
            fail(f'--all takes the write-run prefix of one plan (W-<plan>), not {args.all}')
        else:
            wanted += write_ids(args.all, record, log)
    if not wanted:
        fail(f'no write run to check: no write id was given, and {args.record} and {args.operations} name none')
    for write in sorted(set(wanted), key=wanted.index):
        if not re.fullmatch(r'W-[0-9]{2}-[0-9]{1,2}', write):
            fail(f'{write} is not a write id (W-<plan>-<n>)')
            continue
        mark = re.escape(write)
        times = lambda kind: sorted(re.findall(r'^(?:[-*] )?`?(' + ISO_MINUTE + r')\S* ' + kind + ' ' + mark + r'(?![0-9A-Za-z-])', log, re.M))
        reports, writes = times('report'), times('write')
        go = re.findall(LINE + r'owner go ' + mark + r': (' + ISO_MINUTE + ')', record, re.M)
        if len(go) > 1:
            fail(f'{args.record}: write run {write} has {len(go)} go lines: one go covers one report; a new report is a new write run with its own id')
        unmade = re.findall(LINE + r'write ' + mark + r': not made \(([^)\n]*)\)', record, re.M)
        if unmade:
            successor = re.fullmatch(r'report superseded by (W-[0-9]{2}-[0-9]{1,2})', unmade[-1])
            refused = unmade[-1] == REFUSED_WRITE
            if writes or (go and not successor and not refused):
                fail(f'{args.record}: write run {write} is recorded as not made, yet it has a go line or a write line in {args.operations}')
            if go and refused and (not reports or reports[0] > go[-1]):
                fail(f'{args.operations}: no line "<UTC time> report {write} ..." at or before the go of {go[-1]}: the report comes first')
            if successor:
                new = re.escape(successor.group(1))
                if successor.group(1) == write or successor.group(1)[:4] != write[:4]:
                    fail(f'{args.record}: write run {write} names {successor.group(1)} as the write run that superseded it; that is another write run of the same plan')
                elif not re.search(LINE + r'(owner go ' + new + r': ' + ISO_MINUTE + r'|write ' + new + r': not made \()', record, re.M):
                    fail(f'{args.record}: write run {write} was superseded by {successor.group(1)}, which has neither a go line nor a line "not made"')
            continue
        if not go:
            fail(f'{args.record}: no line "owner go {write}: <UTC time, YYYY-MM-DDTHH:MM>": the owner gives the go for each write run (rule V-10)')
            continue
        said = re.findall(r'^(?:[-*] )?`?' + ISO_MINUTE + r'\S* report ' + mark + r'(?![0-9A-Za-z-])[ \t]+([^\s:,]+)', log, re.M)
        ended = ended_by_owner('11-' + write[2:4], [record] + [body for _, body in phase_records(args.rec)])
        cleanup = bool(said) and all(word == 'cleanup' for word in said) and ended is not None and go[-1] >= ended
        for path, why in ([] if cleanup else outcome_gate('11-' + write[2:4], go[-1], args.rec)):
            fail(f'{path} {why}: write run {write}, with its go of {go[-1]}, needs the owner\'s line "after outcome: run <plan ids> <UTC time>" naming plan 11-{write[2:4]} in that record, written at or before the go (rule V-8)')
        if not reports or reports[0] > go[-1]:
            fail(f'{args.operations}: no line "<UTC time> report {write} ..." at or before the go of {go[-1]}: the report comes first')
        if not writes:
            fail(f'{args.operations}: no line "<UTC time> write {write} ...": a go without its write is recorded "write {write}: not made (<reason>)"')
        elif writes[0] < go[-1]:
            fail(f'{args.operations}: a write of {write} at {writes[0]} precedes the owner\'s go of {go[-1]}')


PLAN_ID = r'11-[0-9]{2}'
OUTCOME = r'finance scorecard: not built \('


def ended_by_owner(plan, bodies):
    """Rule V-10: the UTC minute at which the owner ended `plan` by decision 16 (b), or None.

    Read from a record that carries the plan's own outcome line `finance scorecard: not built (plan <plan id> stopped: ...;
    owner decision 16)` and, in the same record, the timed answer `decision 16 (<plan id>): (b) <UTC time>`. The outcome
    line of another plan, or of this plan for another cause, is no end of this plan by the owner."""
    mark = LINE + OUTCOME + r'plan ' + re.escape(plan) + r' stopped: [^\n]*; owner decision 16\)'
    answer = LINE + r'decision 16 \(' + re.escape(plan) + r'\): \(b\) (' + ISO_MINUTE + r')\b'
    times = [at for body in bodies if re.search(mark, body, re.M) for at in re.findall(answer, body, re.M)]
    return max(times) if times else None


def check_stop_answers(record_path):
    """Rule V-8, exit D: owner decision 16 is recorded before a stopped plan goes on or ends the phase.

    The continuation run writes the owner's relayed answer into the record of the plan that stopped, as
    `decision 16 (<plan id>): (a) <UTC time, YYYY-MM-DDTHH:MM>` or `decision 16 (<plan id>): (b) <UTC time>`. A line
    `plan <id> resumed after: ... (owner decision 16 (a))` needs an (a) line of that plan for every such line; an outcome
    line `finance scorecard: not built (plan <id> stopped: ...; owner decision 16)` needs a (b) line; and a stop line
    `plan <id> stopped: ...` that still stands without that outcome line is a plan that waits: nothing goes on."""
    body = text(record_path)
    answers = re.findall(LINE + r'decision 16 \((' + PLAN_ID + r')\): \(([ab])\)(.*?)`?\s*$', body, re.M)
    for plan, letter, rest in answers:
        if not re.match(r' ' + ISO_MINUTE + r'\b', rest):
            fail(f'{record_path}: the line "decision 16 ({plan}): ({letter})" carries no UTC time (YYYY-MM-DDTHH:MM): the owner\'s answer is recorded with its time')
    timed = lambda plan, letter: sum(1 for p, l, rest in answers if p == plan and l == letter and re.match(r' ' + ISO_MINUTE + r'\b', rest))
    resumed = re.findall(LINE + r'plan (' + PLAN_ID + r') resumed after: ', body, re.M)
    for plan in sorted(set(resumed)):
        if timed(plan, 'a') < resumed.count(plan):
            fail(f'{record_path}: {resumed.count(plan)} line(s) "plan {plan} resumed after: ..." beside {timed(plan, "a")} line(s) "decision 16 ({plan}): (a) <UTC time>": no session answers decision 16 (rule V-8)')
    ended = set(re.findall(LINE + OUTCOME + r'plan (' + PLAN_ID + r') stopped: [^\n]*; owner decision 16\)', body, re.M))
    for plan in sorted(ended):
        if timed(plan, 'b') < 1:
            fail(f'{record_path}: the outcome line of plan {plan} names owner decision 16, and no line "decision 16 ({plan}): (b) <UTC time>" records the owner\'s answer (rule V-8)')
    for plan in sorted(set(re.findall(LINE + r'plan (' + PLAN_ID + r') stopped: ', body, re.M)) - ended):
        fail(f'{record_path}: the line "plan {plan} stopped: ..." stands: the plan waits for owner decision 16, and the continuation run turns the line into "plan {plan} resumed after: ..." or writes the outcome line (rule V-8)')
    # Rule V-8: the task that writes a phase outcome line writes the question to the owner beside it, with its time.
    if has_line(body, OUTCOME) and not after_lines(body):
        fail(f'{record_path}: a phase outcome line stands without the line "after outcome: asked <UTC time, YYYY-MM-DDTHH:MM>": the task that writes an outcome line puts the question of rule V-8 (which of the still possible plans may run) and records it with its time')


AFTER = r'after outcome: (asked|none|run(?: ' + PLAN_ID + r')+) (' + ISO_MINUTE + r')\b'


def after_lines(body):
    """Rule V-8: the lines `after outcome: asked|none|run <plan ids> <UTC time>` of one record, in file order.

    The task that writes a phase outcome line writes `after outcome: asked <UTC time>` under it: the question is put to the
    owner and nothing more starts. A later session writes the owner's relayed answer as `after outcome: run <plan ids> <UTC
    time>` or `after outcome: none <UTC time>`. The first line carries the time of the outcome; the last one counts for a
    step that is about to start. Returns (word, time) pairs."""
    return re.findall(LINE + AFTER, body, re.M)


def phase_records(rec):
    for name in sorted(os.listdir(rec)) if os.path.isdir(rec) else []:
        path = os.path.join(rec, name)
        if name.endswith('.md') and os.path.isfile(path):
            yield path, text(path)


def outcome_gate(plan, when, rec=REC):
    """Rule V-8 for something that started at the UTC minute `when` (a write run: the time of its go).

    Returns the records whose phase outcome line stood by then without the owner's line that lets `plan` go on, each
    with the reason. A start before the first `after outcome:` line of a record is a start before that outcome."""
    blocked = []
    for path, body in phase_records(rec):
        if not has_line(body, OUTCOME):
            continue
        said = after_lines(body)
        if not said:
            blocked.append((path, 'carries a phase outcome line without its line "after outcome: asked <UTC time>"'))
        elif when >= said[0][1]:
            word = [one for one, at in said if at <= when][-1]
            if plan not in word.split():
                blocked.append((path, f'carries a phase outcome line, and its last line up to {when} reads "after outcome: {word}"'))
    return blocked


def outcome_records(plan, rec=REC):
    """Rule V-8: the records whose phase outcome line does not yet let a paid step of `plan` start.

    After a line `finance scorecard: not built (...)` stands in a record of the phase, a paid or live step starts only when
    that same record carries the owner's line `after outcome: run <plan ids> <UTC time, YYYY-MM-DDTHH:MM>` naming the
    step's plan (`after outcome: none <UTC time>`: nothing more runs). The last such line of the record counts."""
    blocked = []
    for path, body in phase_records(rec):
        if not has_line(body, OUTCOME):
            continue
        said = after_lines(body)
        # `after outcome: asked <UTC time>` (the question is put, no answer yet) blocks like `none`.
        if not said or plan not in said[-1][0].split():
            blocked.append(path)
    return blocked


def cmd_stop_answers(args):
    for record in args.record:
        if os.path.isfile(record) or not args.allow_missing:
            check_stop_answers(record)
    if args.plan:
        if not re.fullmatch(PLAN_ID, args.plan):
            fail(f'{args.plan} is not a plan id (11-<nn>)')
        for path in outcome_records(args.plan, args.rec):
            fail(f'{path} carries a phase outcome line; no paid or live step of plan {args.plan} starts without the owner\'s line "after outcome: run <plan ids> <UTC time>" naming it in that record (rule V-8)')
    if args.ended:
        # Rule V-8: the leading branch of every task verify of a plan. It passes only when a
        # record of the plan carries the plan's own outcome line of decision 16, and the checks above found the owner's
        # answer `decision 16 (<plan id>): (b) <UTC time>` and the line `after outcome: ...` beside it.
        if not re.fullmatch(PLAN_ID, args.ended):
            fail(f'{args.ended} is not a plan id (11-<nn>)')
        mark = LINE + OUTCOME + r'plan ' + re.escape(args.ended) + r' stopped: [^\n]*; owner decision 16\)'
        if not any(os.path.isfile(record) and re.search(mark, text(record), re.M) for record in args.record):
            fail(f'no record given carries the outcome line "finance scorecard: not built (plan {args.ended} stopped: ...; owner decision 16)": the plan was not ended by owner decision 16 (b)')
        # Rule V-8: an ended plan still undoes or closes what it created. The leading
        # branch of the plan's last task verify names what shows such a state (`--unless-step`: a step that may have
        # started; `--unless-label`: a record line) and passes only without it; with a state the verify asks for the
        # lines of the cleanup (`--closed-label`), and the plan is not complete before they stand.
        bodies = [text(record) for record in args.record if os.path.isfile(record)]
        for step in args.unless_step or []:
            if not re.fullmatch(r'OS-[0-9]{2}-[0-9]', step):
                fail(f'{step} is not a step id (OS-<plan>-<n>)')
            elif step[3:5] != args.ended[3:5]:
                fail(f'step {step} is no step of plan {args.ended}: a plan cleans up what its own steps opened')
            elif step_opened(bodies, step, args.preflight_dir):
                fail(f'step {step} of plan {args.ended} may have started (its start line stands, or its saved preflight under {args.preflight_dir} passed): the plan was ended by owner decision 16 (b), and what that step opened is still undone or closed before the plan ends (rule V-8); this verify then asks for the lines of the cleanup')
        for label in args.unless_label or []:
            if any(has_line(body, label) for body in bodies):
                fail(f'a record line "{label}" stands: the plan was ended by owner decision 16 (b), and the state that line shows is still undone or closed before the plan ends (rule V-8); this verify then asks for the lines of the cleanup')
        for label in args.closed_label or []:
            if not any(has_line(body, label) for body in bodies):
                fail(f'no record line "{label}": the plan was ended by owner decision 16 (b) after it created a state on the site, on a paid resource or on a machine that holds a key, and the cleanup of that state is not on record (rule V-8: cleanup is never a start; the plan is not complete before it)')
    elif args.unless_step or args.unless_label or args.closed_label:
        fail('--unless-step, --unless-label and --closed-label qualify --ended')


def step_actual(body, step):
    found = re.findall(LINE + r'actual ' + re.escape(step) + r': \$([0-9]+\.[0-9]{2})', body, re.M)
    return float(found[-1]) if found else None


def usage_amount(usage, table, step):
    """The cost of one step recomputed from its usage lines and the price table; (amount, lines with a positive quantity)."""
    mine = [line for line in usage if line.get('step') == step and isinstance(line.get('quantity'), (int, float)) and not isinstance(line.get('quantity'), bool)]
    amount = sum(line['quantity'] * table.get((line.get('provider'), line.get('model'), line.get('unit')), (None, 0.0))[1] for line in mine)
    return amount, sum(1 for line in mine if line['quantity'] > 0)


def usage_rows(paths):
    """The lines of the usage files that exist. A step that never started leaves no usage file, and a missing
    file holds no line, as `spend` reads it; a step that ran without a usage line still fails where its cost is checked."""
    return [line for path in paths or [] if os.path.isfile(path) for line in rows(path)]


def utc_minute():
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M')


def anthropic_route_problem(environ=None):
    """Rule V-16: the conditions of the repository's own guard (`eval/src/rag_eval/golden_review/credentials.py`,
    `resolve_anthropic_key`), read from the environment by presence only. Returns None, or a reason that names a
    variable and never a value."""
    env = os.environ if environ is None else environ
    found = [name for name in ANTHROPIC_REFUSED if name in env]
    if found:
        return f'{found[0]} is set (another Anthropic variable set)'
    if 'ANTHROPIC_BASE_URL' in env and env['ANTHROPIC_BASE_URL'] not in (ANTHROPIC_BASE, ANTHROPIC_BASE + '/'):
        return 'ANTHROPIC_BASE_URL names another address (base address)'
    key = env.get(ANTHROPIC_KEY_VARIABLE) or ''
    if not key.strip():
        return f'{ANTHROPIC_KEY_VARIABLE} is not set or empty (key not set)'
    if not all('!' <= char <= '~' for char in key):
        return f'{ANTHROPIC_KEY_VARIABLE} holds whitespace or a character a request header cannot carry (key not set)'
    return None


def cmd_env_present(args):
    """A value the session receives in its environment at run time (11-CONTEXT A-17, A-18) is present. Presence only:
    the value is never printed or written anywhere. With `--absent-from`, the files under the named paths are read and
    a file that holds the value (or the address inside it) fails the check by its path, never by the value."""
    for name in args.names:
        if name not in SESSION_VARIABLES:
            fail(f'{name} is no registered session variable ({", ".join(SESSION_VARIABLES)})')
        elif name == ANTHROPIC_KEY_VARIABLE:
            problem = anthropic_route_problem()
            if problem:
                fail(f'{problem}: record "waiting for the owner: <step id> (Anthropic route: <reason>)" (rule V-16)')
            else:
                print(f'{name}: set')
        elif name == TRANSLATION_KEY_VARIABLE:
            said = os.environ.get(name) or ''
            if not said.strip() or not all('!' <= char <= '~' for char in said):
                fail(f'{name} is not set, or holds whitespace or a character a request header cannot carry: record "waiting for the owner: OS-18-1 (cost source: key not set)" (decision 29 (a))')
            else:
                print(f'{name}: set')
        else:
            said = os.environ.get(name) or ''
            if not said.strip() or '@' not in said or not all(' ' <= char <= '~' for char in said):
                fail(f'{name} is not set, or does not hold one printable line with a name and an email address: record "waiting for the owner: SEC contact ({name} not set)" (decision 5 (a))')
            else:
                print(f'{name}: set')
    if args.absent_from and not FAILS:
        for name in args.names:
            said = (os.environ.get(name) or '').strip()
            needles = {said.lower().encode()} | {token.strip('<>()[],;:"\'').lower().encode() for token in said.split() if '@' in token}
            needles = sorted(needle for needle in needles if len(needle) >= 6)
            if not needles:
                fail(f'{name}: the value is too short to be searched in files')
                continue
            read, hits = 0, []
            for top in args.absent_from:
                if os.path.isfile(top):
                    files = [top]
                elif os.path.isdir(top):
                    files = []
                    for folder, folders, names in os.walk(top):
                        folders[:] = sorted(entry for entry in folders if entry not in SKIPPED_FOLDERS)
                        files.extend(os.path.join(folder, entry) for entry in sorted(names))
                else:
                    fail(f'{top} does not exist: nothing was read')
                    continue
                for path in files:
                    if not os.path.isfile(path) or os.path.islink(path):
                        continue
                    read += 1
                    if holds_any(path, needles):
                        hits.append(path)
            if hits:
                fail(f'{name}: the value stands in {len(hits)} file(s): {", ".join(hits[:5])} (rule G5-9: it is sent to sec.gov hosts and written nowhere)')
            elif not FAILS:
                print(f'{name}: in no file ({read} files read)')


SKIPPED_FOLDERS = ('.git', 'node_modules', 'venv', '.venv', '__pycache__')


def holds_any(path, needles, block=1 << 20):
    """True when the file holds one of the byte strings, compared in lower case; read in blocks, never whole."""
    keep = max(len(needle) for needle in needles) - 1
    tail = b''
    try:
        with open(path, 'rb') as handle:
            while True:
                chunk = handle.read(block)
                if not chunk:
                    return False
                window = tail + chunk.lower()
                if any(needle in window for needle in needles):
                    return True
                tail = window[-keep:] if keep else b''
    except OSError:
        return False


def cmd_anthropic_route(args):
    """Rule V-16, the record line of a step: `anthropic route (<step>): direct API, <models>` for a step that generates
    on the direct Anthropic API, `not on Anthropic (<step>): <registered reason>` for a step that runs through the
    application's own model path, and (Revision 3) `no generation call (<step>): <registered reason>` for a step that calls
    no generation model. OS-15-1's reader is read from decision 25 in the record."""
    body = text(args.record)
    for step in args.steps:
        if step in ANTHROPIC_MODELS:
            models = step_models(step, body)
            if step in STEP_READER_BY_DECISION and len(models) == len(ANTHROPIC_MODELS[step]):
                fail(f'{args.record}: step {step} reads its reader from decision {STEP_READER_BY_DECISION[step][0]}, which has no answer of its set there')
                continue
            label, wanted = f'anthropic route ({step})', 'direct API, ' + ', '.join(models)
        elif step in NOT_ON_ANTHROPIC:
            label, wanted = f'not on Anthropic ({step})', NOT_ON_ANTHROPIC[step]
        elif step in NO_GENERATION:
            label, wanted = f'no generation call ({step})', NO_GENERATION[step]
        else:
            fail(f'step {step} is no step rule V-16 registers ({", ".join(sorted(ANTHROPIC_MODELS) + sorted(NOT_ON_ANTHROPIC) + sorted(NO_GENERATION))})')
            continue
        said = value(args.record, label)
        if said is not None and plain(said) != wanted:
            fail(f'{args.record}: "{label}: {plain(said)[:60]}" is not the registered line "{wanted}"')


def cmd_preflight(args):
    """The first command of every paid or live step (rules V-6, V-7, V-11): every check that must hold before anything is sent."""
    record = text(args.record) if os.path.isfile(args.record) else ''
    check_pushed(list(args.registered or []) + ([args.prices] if args.prices else []), [])
    if args.prices and not price_table(text(args.prices)):
        fail(f'{args.prices}: no line "price <row id> <provider> <model> <unit>: <usd per unit>"')
    if args.decisions:
        check_decisions(args.decision_file, args.decisions)
    # Rule V-5: a step that spends under a cap starts only when the owner's answer approves that cap. A cap whose refusal
    # leaves one part of the step unrun (CAP_PART) may read `not approved` when the record carries that part's reading.
    # A cap line is read from the README and, for a cap the README holds no line of, from the step's record (rule V-12).
    decided = text(args.decision_file) if os.path.isfile(args.decision_file) else ''
    caps = step_caps(args.step, record)
    if caps is None:
        fail(f'{args.record}: step {args.step} spends under the cap decision {STEP_CAP_BY_DECISION[args.step][0]} names, and that decision has no answer of its set there (rule V-5)')
    for token in caps or []:
        number, _, part = token.partition('/')
        answer = cap_answer(decided, record, number, part or None)
        refused = answer is not None and not UNANSWERED.match(answer) and not answer_reads(answer, ['approved'])
        reading = CAP_PART.get((args.step, token))
        if reading and refused and has_line(record, reading):
            continue
        source = args.record if decision_answer(decided, number, part or None) is None and decision_answer(record, number, part or None) is not None else args.decision_file
        check_decisions(source, [token + '=approved'])
    # Rule V-14: no run checkout holds an environment file.
    env_files = sorted(name for name in os.listdir('.') if name.startswith('.env'))
    if env_files:
        fail(f'the checkout holds {", ".join(env_files)}: no step is started from a checkout with an environment file (rule V-14)')
    if args.egress:
        check_egress(args.record, args.egress_file, args.egress_decision_file or args.decision_file, args.egress, args.must_allow)
    # Rule V-16: a step that generates on the direct Anthropic API starts only with the key of the one registered
    # variable, the provider's own address, no other Anthropic variable set, and vendor row E-06 recorded as allowed.
    if args.step in ANTHROPIC_MODELS:
        problem = anthropic_route_problem()
        if problem:
            fail(f'step {args.step} runs on the direct Anthropic API (rule V-16): {problem}; nothing is sent and no other route is taken (record "waiting for the owner: {args.step} (Anthropic route: <reason>)")')
        if not has_line(record, r'egress ' + ANTHROPIC_ROW + r': allowed`?\s*$'):
            fail(f'{args.record}: no line "egress {ANTHROPIC_ROW}: allowed": step {args.step} sends text to Anthropic (rules V-11, V-16)')
    automatic, owner = step_lists(args.owner_steps)
    if args.step not in automatic | owner:
        fail(f'step {args.step} is in neither list of {args.owner_steps}, Part 3')
    if has_line(record, r'owner-start breach ' + re.escape(args.step) + r'\b'):
        fail(f'{args.record}: step {args.step} carries an owner-start breach')
    if not_run(record, args.step):
        fail(f'{args.record}: step {args.step} is recorded as not run; it is not started')
    # Rule V-8: a plan that stopped goes on only with the owner's recorded answer to decision 16, and after a phase
    # outcome line in any record of the phase a paid or live step starts only with the owner's line that names its plan.
    if record:
        check_stop_answers(args.record)
    for path in ([] if args.step in CLEANUP_STEPS else outcome_records('11-' + args.step[3:5])):
        fail(f'{path} carries a phase outcome line; step {args.step} is not started without the owner\'s line "after outcome: run <plan ids> <UTC time>" naming plan 11-{args.step[3:5]} in that record (rule V-8)')
    # Rule V-7, before the send: an owner-started step starts only after the owner's word (step OS-04-2 is the owner's own
    # act on the site: its preflight comes first).
    if args.step in owner and args.step not in OWNER_ACTS:
        if not owner_line(record, args.step):
            fail(f'{args.record}: no line "owner started {args.step}: <UTC time, YYYY-MM-DDTHH:MM>": the owner starts this step (rule V-7); nothing is sent')
        check_word(record, args.record, args.step)
    # Rule V-7, before the send: after an automatic step of the plan cost USD 3.00 or more, every later paid step waits for the owner.
    usage = usage_rows(args.usage)
    table = price_table(text(args.prices)) if args.prices else {}
    waits = None
    for prior in args.prior or []:
        if not_run(record, prior):
            continue
        said = step_actual(record, prior)
        if said is None:
            fail(f'{args.record}: no line "actual {prior}: $<amount>": the cost of the earlier step is recorded before the next step is sent')
            continue
        amount, positive = usage_amount(usage, table, prior)
        if args.usage and (abs(said - amount) > 0.011 or not positive):
            fail(f'{args.record}: "actual {prior}: ${said:.2f}" differs from the usage file, which gives ${amount:.2f} over {positive} line(s) with a quantity')
        if prior in automatic and (max(said, amount) >= AUTO_LIMIT or has_line(record, r'auto step over estimate ' + re.escape(prior) + r': \$')):
            waits = prior
    if args.step in automatic:
        if not args.prices:
            fail(f'step {args.step} is an automatic step: its preflight needs the price file with its estimate lines')
        state, amount = step_estimate(text(args.prices), args.step) if args.prices else ('missing', None)
        if state in ('missing', 'unpriced', 'inconsistent'):
            fail(f'step {args.step}: no usable estimate in {args.prices} ({state}): the estimate lines are written, committed and pushed before the preflight')
        elif (state == 'uncertain' or amount >= AUTO_LIMIT or waits) and not owner_line(record, args.step):
            why = f'the automatic step {waits} cost USD 3.00 or more' if waits else ('its estimate is uncertain' if state == 'uncertain' else f'its estimate is ${amount:.2f}')
            fail(f'step {args.step} waits for the owner ({why}): no line "owner started {args.step}: <UTC time>" (rule V-7); nothing is sent')
    if args.step == 'OS-04-1':
        # Rules GS-7 (11-CONTEXT A-02) and GS-6 (D-13): the release push waits for Legal's first deployment, and the pair
        # of commits is in the record, committed and on the remote before it.
        check_legal_finished(args.record)
        check_schema_pair(args.record, 'before-push')
    code, head = git('rev-parse', 'HEAD')
    if code != 0:
        fail('the starting commit cannot be read')
    if not FAILS:
        print(f'preflight {args.step} head={head} at={utc_minute()}')


def count_lines(path):
    return sum(1 for line in text(path).splitlines() if line.strip())


def decision_answer(body, number, part=None):
    """The last answer of a decision line `decision <number>: <answer>` or, for a part, `decision <number> (<part>): <answer>`; None without a line."""
    label = re.escape(number) + (r' \(' + re.escape(part) + r'\)' if part else '')
    found = re.findall(r'^(?:[-*] )?`?decision ' + label + r': (.*)$', body, re.M)
    return found[-1].strip().strip('`').strip() if found else None


def answer_reads(answer, wanted):
    """True when the answer starts with one of the wanted values; a one-letter value means the option `(<letter>)`."""
    for one in wanted:
        lead = '(' + one + ')' if re.fullmatch(r'[a-z]', one) else one
        if answer.startswith(lead) and not re.match(r'[0-9A-Za-z-]', answer[len(lead):len(lead) + 1] or ' '):
            return True
    return False


def check_decisions(record, tokens, listed=False, later=None):
    """Tokens `<number>[/<part>][=<value>|<value>...][@<record file>]` (rule V-12).

    Without `=` the decision must be answered (a line that is not `open`, `pending` and the like). With `=` its answer must
    start with one of the values, where a one-letter value stands for the option `(<letter>)`: a step that only some
    answers allow names them. `/<part>` reads the line of one part (`decision 4 (<cap id>): ...`); `@<record file>` reads
    the record of the plan that asked the decision instead of the README. With `listed` a token only needs its line (the
    question was put and recorded; `open` is accepted): the check of the plan that records the decisions.

    `later` (`--later <record>`): a decision whose first answer was a wait (decision 9 (b)) is answered again in the
    record of the plan that waited, because the README is not written after plan 11-01. When that record carries a
    line of the decision, its last line there is the answer; otherwise the README's line is."""
    for token in tokens:
        spec, _, where = token.partition('@')
        spec, _, values = spec.partition('=')
        number, _, part = spec.partition('/')
        name = f'decision {number}' + (f' ({part})' if part else '')
        answer = decision_answer(text(where or record), number, part or None)
        if later and not where and os.path.isfile(later):
            newer = decision_answer(text(later), number, part or None)
            answer = newer if newer is not None else answer
        if answer is None:
            fail(f'{name} has no line in {where or record}')
        elif listed:
            continue
        elif UNANSWERED.match(answer):
            fail(f'{name} is open: the owner has not answered it')
        elif not part and number in DECISION_VALUES and not answer_reads(answer, DECISION_VALUES[number]):
            fail(f'{name} reads "{answer[:60]}", which starts with no value section LW registers for it ({", ".join(DECISION_VALUES[number])})')
        elif values and not answer_reads(answer, values.split('|')):
            fail(f'{name} reads "{answer[:60]}"; only {" or ".join(values.split("|"))} lets this step go on')


def cmd_decisions(args):
    check_decisions(args.record, args.numbers, args.listed, args.later)


def check_egress(record_path, egress_file, decision_file, rows_wanted, must_allow):
    """Rule V-11: the egress lines of a record, recomputed from the register row and the owner's answer per row."""
    register, decisions, record = text(egress_file).splitlines(), text(decision_file), text(record_path)
    blocked = False
    for row in rows_wanted:
        lines = [line for line in register if line.startswith(f'| {row} |')]
        verified = len(lines) == 1 and 'not verified' not in lines[0] and 'host not chosen' not in lines[0]
        answered = re.search(r'^(?:[-*] )?`?decision 11 \(' + re.escape(row) + r'\): yes\b', decisions, re.M) is not None
        allowed = verified and answered
        blocked = blocked or not allowed
        if f'egress {row}: {"allowed" if allowed else "not allowed"}' not in record:
            fail(f'{record_path}: needs the line "egress {row}: {"allowed" if allowed else "not allowed"}" (rule V-11)')
        if row in (must_allow or []) and not allowed:
            fail(f'vendor row {row} is not verified or not allowed for evaluation text: stop and report (rule V-11)')
    if blocked and 'not run (owner decision 11)' not in record and 'vendor not allowed, owner decision 11' not in record:
        fail(f'{record_path}: a vendor is not allowed, so an arm must read "not run (owner decision 11)"')


def cmd_egress(args):
    check_egress(args.record, args.egress_file, args.decision_file, args.rows, args.must_allow)


def cmd_items(args):
    items = rows(args.file)
    if len(items) < args.min:
        fail(f'{args.file}: {len(items)} items, at least {args.min} expected')
    if args.split and any(item.get('split') != args.split for item in items):
        fail(f'{args.file}: an item is not of split {args.split}')
    if args.sha_record and value(args.sha_record, args.sha_label) != sha(args.file):
        fail(f'{args.file}: hash differs from "{args.sha_label}"')
    if args.count_record and integer(args.count_record, args.count_label) != len(items):
        fail(f'{args.file}: {len(items)} items, "{args.count_label}" says otherwise')


def cmd_nofn(args):
    raw = value(args.record, args.label)
    match = re.match(r'^([0-9]+)()\b' if args.plain else r'^([0-9]+) of ([0-9]+)\b', raw or '')
    if raw is not None and (not match or (not args.plain and match.group(1) != match.group(2)) or int(match.group(1)) < args.min):
        fail(f'{args.record}: "{args.label}: {raw}" must read N of N with N at least {args.min}')
        return
    if raw is None:
        return
    wanted = []
    if args.expect is not None:
        wanted.append(('the registered count', args.expect))
    if args.expect_record:
        wanted.append((f'"{args.expect_label}" in {args.expect_record}', integer(args.expect_record, args.expect_label)))
    if args.expect_lines:
        wanted.append(('the lines of ' + args.expect_lines, count_lines(args.expect_lines)))
    if args.need_expected and not wanted:
        fail('nofn was called without an independent expected count')
    for name, number in wanted:
        if number is None or number < 1 or int(match.group(1)) != number:
            fail(f'{args.record}: "{args.label}: {raw}" differs from {name} ({number})')


def cmd_atleast(args):
    if args.sum:
        # A count written once per batch (`<label>: <n> ...`, one line each): the floor applies to all batches together.
        found = re.findall(LINE + re.escape(args.label) + r': ([0-9]+)\b', text(args.record), re.M)
        number = sum(int(one) for one in found) if found else None
        if number is None:
            fail(f'{args.record}: no line "{args.label}: <n>"')
    else:
        number = integer(args.record, args.label)
    if number is not None and number < args.min:
        fail(f'{args.record}: "{args.label}" is {number}{" over " + str(len(found)) + " line(s)" if args.sum else ""}, at least {args.min} expected')


def cmd_jsonl(args):
    if count_lines(args.file) < args.min:
        fail(f'{args.file}: fewer than {args.min} lines')


def cmd_sha(args):
    if value(args.record, args.label) != sha(args.file):
        fail(f'{args.file}: hash differs from "{args.label}" in {args.record}')


def public_list(path):
    """The identifier list of rule G5-6: the lists `sets` and `entries` of the JSON file plan 11-08 writes."""
    try:
        body = json.loads(text(path) or '{}')
    except ValueError:
        body = {}
        fail(path + ' is not JSON')
    sets, entries = (body.get('sets'), body.get('entries')) if isinstance(body, dict) else (None, None)
    if not isinstance(sets, list) or not isinstance(entries, list):
        fail(f'{path}: an object with the lists `sets` and `entries` is expected (rule G5-6)')
        return [], []
    return sets, entries


def cmd_public_ids(args):
    """Rules G5-5 and G5-6: the shape of the list, the examples each part was read from, the cross-set rule, the hash."""
    sets, entries = public_list(args.file)
    known = set(PUBLIC_FLOORS) | PUBLIC_OPTIONAL
    read, sources = {}, set()
    for one in sets:
        pair = (one.get('set'), one.get('fetched_part')) if isinstance(one, dict) else None
        examples = one.get('examples') if isinstance(one, dict) else None
        # one object per set and part; the reserve is read from more than one source file (FinanceBench, FinDER) and
        # has one object per file, each with its own address and hash; its floor is read on their sum.
        twice = pair in read and (pair != RESERVE or one.get('source') in sources)
        if pair not in known or not isinstance(examples, int) or isinstance(examples, bool) or twice \
                or not re.fullmatch(r'[0-9a-f]{64}', str(one.get('sha256'))) or not str(one.get('source', '')).startswith('https://'):
            fail(f'a `sets` object has another shape, set or part, or stands twice: {str(one)[:80]}')
            continue
        sources.add(one.get('source'))
        read[pair] = read.get(pair, 0) + examples
    counted, final, seen = {}, {}, set()
    for entry in entries:
        if not isinstance(entry, dict) or set(entry) != {'set', 'part', 'fetched_part', 'key', 'kind'} \
                or (entry['set'], entry['fetched_part']) not in known or entry['kind'] not in ('ticker', 'name') \
                or not PUBLIC_KEY.match(str(entry['key'])) or entry['part'] not in ('dev', 'test', 'reserve'):
            fail('an entry has another shape, set, part, kind or key (rule G5-6: `<ISSUER>/<year>`)')
            break
        ident = (entry['set'], entry['fetched_part'], entry['key'])
        if ident in seen:
            fail(f'the identifier {entry["key"]} stands twice in {entry["set"]} {entry["fetched_part"]}')
            break
        seen.add(ident)
        pair = (entry['set'], entry['fetched_part'])
        counted[pair] = counted.get(pair, 0) + 1
        final.setdefault((entry['kind'], entry['key']), set()).add(entry['part'])
        if entry['fetched_part'] in ('test', 'reserve') and entry['part'] != entry['fetched_part']:
            fail('a test or reserve identifier changed its part')
        if entry['fetched_part'] == 'dev' and entry['part'] not in ('dev', 'test'):
            fail('a dev identifier has a part other than dev or test')
    for pair, floor in PUBLIC_FLOORS.items():
        if read.get(pair, 0) < floor:
            fail(f'list {pair[0]} {pair[1]}: read from {read.get(pair, 0)} examples, at least {floor} expected (G5-6)')
        if not counted.get(pair):
            fail(f'list {pair[0]} {pair[1]}: no identifier (G5-6)')
    for pair in sorted(set(counted) - set(read)):
        fail(f'entries of {pair[0]} {pair[1]}, which `sets` does not list')
    if any('test' in parts and 'dev' in parts for parts in final.values()):
        fail('an identifier is test in one set and dev in another (G5-5)')
    if args.sha_record and value(args.sha_record, args.sha_label) != sha(args.file):
        fail(f'the list hash differs from "{args.sha_label}"')
    if args.moved_record:
        moved = sum(1 for entry in entries if isinstance(entry, dict) and entry.get('fetched_part') == 'dev' and entry.get('part') == 'test')
        if integer(args.moved_record, args.moved_label) != moved:
            fail(f'{args.moved_record}: "{args.moved_label}" differs from the {moved} entries the list moved from dev to test (G5-5)')
    for pair in sorted(read):
        print(f'identifiers {pair[0]} {pair[1]}: {counted.get(pair, 0)} (from {read[pair]} examples)')
        if args.count_record and integer(args.count_record, f'identifiers {pair[0]} {pair[1]}') != counted.get(pair, 0):
            fail(f'{args.count_record}: "identifiers {pair[0]} {pair[1]}" differs from the list, which holds {counted.get(pair, 0)}')


MANIFEST_COLUMNS = ('group_id', 'language', 'doc_kind', 'source_id', 'source_key', 'name_key', 'pair_key', 'fiscal_year', 'version_rank',
                    'tokens', 'tables', 'tables_no_header', 'sha256_md', 'md_path', 'split')
DOC_KINDS = ('annual_report', 'authority_report', 'guideline', 'legislation', 'standard_material')


def manifest_rows(path):
    """The corpus manifest of plan 11-02 (rule G5-11) with the columns the checks read."""
    found = csv_rows(path)
    missing = [name for name in MANIFEST_COLUMNS if name not in (found[0] if found else {})]
    if missing:
        fail(f'{path}: the manifest is empty or lacks the column(s) {", ".join(missing)}')
        return []
    return found


def lineages(manifest):
    """Rule G5-11 (11-CONTEXT D-31): the versions of one document in one language are the manifest rows that agree on
    `group_id`, `language` and `source_key`; `version_rank` 1 is the oldest."""
    found = {}
    for row in manifest:
        found.setdefault((row['group_id'], row['language'], row['source_key']), []).append(row)
    return found


def group_splits(manifest):
    splits = {}
    for row in manifest:
        splits.setdefault(row['group_id'], set()).add(row['split'])
    if not manifest or any(len(found) != 1 for found in splits.values()):
        fail('the manifest is empty or a group is in two splits (rule G5-11)')
    if {s for found in splits.values() for s in found} != {'train', 'dev', 'test'}:
        fail('a split is empty, or a split has another name than train, dev, test')
    return splits


def cmd_overlap(args):
    """Rule G5-10: the never-TRAIN marks, recomputed from the manifest and the public identifier lists."""
    manifest = manifest_rows(args.manifest)
    _, public = public_list(args.public)
    try:
        marks = (json.loads(text(args.overlap) or '{}')).get('marks') or []
    except (ValueError, AttributeError):
        marks = []
        fail(args.overlap + ' is not a JSON object with the list `marks`')
    splits = group_splits(manifest)
    parts = {'ticker': {}, 'name': {}}
    for entry in public:
        if isinstance(entry, dict) and entry.get('kind') in parts:
            parts[entry['kind']].setdefault(str(entry.get('key')), set()).add(entry.get('part'))
    issuer = lambda key: str(key).split('/')[0]
    keyed = [row for row in manifest if PUBLIC_KEY.match(row['source_key'] or '')]
    if not parts['ticker']:
        fail('the public lists hold no ticker key: the key normalisation cannot be trusted (G5-10)')
    # Under decisions 5 (b) and 10 (c) the corpus holds no company annual report, so no row can carry an issuer key.
    if not keyed and any(row['doc_kind'] == 'annual_report' for row in manifest):
        fail('the manifest holds annual reports and no source_key of the form <ISSUER>/<year>: the key normalisation matches nothing (G5-10)')
    if args.min_shared_issuers < 1:
        # Only owner decision 5 (b) (no request to sec.gov, so no English company report) lets the comparison run without a shared issuer.
        check_decisions(args.decision_file, ['5=b'])
    shared = {issuer(row['source_key']) for row in keyed} & {issuer(key) for key in parts['ticker']}
    shared |= {issuer(row['name_key']) for row in manifest if PUBLIC_KEY.match(row['name_key'] or '')} & {issuer(key) for key in parts['name']}
    if len(shared) < args.min_shared_issuers:
        fail(f'{len(shared)} issuer(s) of the manifest are known to a public list, at least {args.min_shared_issuers} needed: without one the comparison is not exercised (G5-10)')
    marked = {mark.get('group_id') for mark in marks}
    test_marked = {mark.get('group_id') for mark in marks if mark.get('part') == 'test'}
    on_list = set()
    for row in manifest:
        found = set(parts['ticker'].get(row['source_key'], set())) | set(parts['name'].get(row['name_key'] or '', set()))
        if not found:
            continue
        on_list.add(row['group_id'])
        if row['group_id'] not in marked:
            fail(f'group {row["group_id"]} is on a public list and carries no mark (G5-10)')
        if 'test' in found and row['group_id'] not in test_marked:
            fail(f'group {row["group_id"]} is in a public-test part and is not marked test (G5-10)')
    for group in sorted(str(one) for one in marked - on_list):
        fail(f'group {group} carries a mark, and none of its documents is on a public list (G5-10)')
    for group in marked:
        if 'train' in splits.get(group, set()):
            fail(f'never-TRAIN group {group} has split train (G5-10)')
    for group in test_marked:
        if splits.get(group) != {'test'}:
            fail(f'public-test group {group} is not in TEST (G5-10)')
    if args.record and integer(args.record, 'never-TRAIN groups') != len(marked):
        fail(f'{args.record}: "never-TRAIN groups" differs from the marks file, which marks {len(marked)}')
    print(f'never-TRAIN groups: {len(marked)}; issuers known to a public list: {len(shared)}; groups on a public list: {len(on_list)}')


# Rule G3-5 since gate amendment 2 (11-CONTEXT A-20): no human marks. Every item of the checked draft is read once by
# `claude-fable-5-2` (step OS-06-2); the machine-read file holds one line per draft item with `question_key`, `type`,
# `verdict` (`ok`, `error`, or `none` when no reply gave one) and `basis` (`read` for `ok` and `error`; for `none` the
# reason kind). The fixed line below stands in `golden.md` and under every table that reads golden v1 (group G4).
REVIEW_LABEL = 'golden v1 review'
REVIEW_NOTE = 'machine read by claude-fable-5-2, no human review (Amendment 2)'
VERDICTS = ('ok', 'error', 'none')
NONE_BASES = ('cut', 'refusal', 'format', 'errored', 'expired', 'canceled', 'not sent (cap)')


def question_key(question):
    return hashlib.sha256(str(question).encode('utf-8')).hexdigest()[:16]


def machine_read(args):
    """Rule G3-5 (gate amendment 2): the machine-read file against the checked draft (`--draft`, one or more files; with
    `--draft-sha-record` the first must be the recorded one). Returns ({key: line}, {key: draft item}). A failing line is
    named by its line number and key, never by item text."""
    drafted = {}
    for path in args.draft:
        for item in rows(path):
            drafted.setdefault(question_key(item.get('question', '')), item)
    if args.draft_sha_record and value(args.draft_sha_record, args.draft_sha_label) != sha(args.draft[0]):
        fail(f'the draft file is not the one recorded as "{args.draft_sha_label}" (G3-5)')
    read = {}
    for number, line in enumerate(rows(args.machine_read), 1):
        key = line.get('question_key') if isinstance(line, dict) else None
        name = f'{args.machine_read}: line {number}' + (f' (key {key})' if isinstance(key, str) else '')
        if not isinstance(key, str) or not key:
            fail(f'{name}: no `question_key` (G3-5)')
            continue
        if key in read:
            fail(f'{name}: the key stands twice; one line per item of the checked draft (G3-5)')
            continue
        verdict, basis, kind = line.get('verdict'), line.get('basis'), line.get('type')
        if verdict not in VERDICTS:
            fail(f'{name}: the verdict is not `ok`, `error` or `none` (G3-5)')
        elif verdict in ('ok', 'error') and basis != 'read':
            fail(f'{name}: a verdict `{verdict}` carries the basis `read` (G3-5)')
        elif verdict == 'none' and basis not in NONE_BASES:
            fail(f'{name}: a verdict `none` carries one of the bases {", ".join(NONE_BASES)} (G3-5)')
        item = drafted.get(key)
        if item is None:
            fail(f'{name}: the key is that of no item of the checked draft (G3-5)')
        elif kind not in TYPE_TAG or item_kind(item) != kind:
            fail(f'{name}: the type is not the type code {item_kind(item)} of its draft item (G3-5)')
        read[key] = line
    missing = len(set(drafted) - set(read))
    if missing:
        fail(f'{missing} item(s) of the checked draft have no line in {args.machine_read}: the file holds exactly one line per draft item (G3-5)')
    return read, drafted


def check_review_note(record):
    """Rule G3-5 and the preamble of group G4: the record carries `golden v1 review: <REVIEW_NOTE>`."""
    said = value(record, REVIEW_LABEL)
    if said is not None and plain(said) != REVIEW_NOTE:
        fail(f'{record}: "{REVIEW_LABEL}: {plain(said)[:80]}" is not the registered line "{REVIEW_LABEL}: {REVIEW_NOTE}" (G3-5)')


def cmd_golden_review(args):
    """Rule G3-5 (gate amendment 2): the machine-read file covers the checked draft, line for line; the record lines and
    the rejection reading follow it. Reads no `reviewer named` line and no owner decision."""
    read, _ = machine_read(args)
    counts, bases = {}, {}
    for line in read.values():
        kind, verdict = str(line.get('type')), line.get('verdict')
        if verdict not in VERDICTS:
            continue
        counts.setdefault(kind, dict.fromkeys(VERDICTS, 0))[verdict] += 1
        if verdict == 'none':
            bases[line.get('basis')] = bases.get(line.get('basis'), 0) + 1
    totals = {verdict: sum(found[verdict] for found in counts.values()) for verdict in VERDICTS}
    for kind in sorted(counts):
        print(f'machine read {kind}: ok {counts[kind]["ok"]}, error {counts[kind]["error"]}, none {counts[kind]["none"]}')
    said = {'machine-read items': len(read), 'machine-read ok': totals['ok'], 'machine-read error': totals['error'],
            'machine-read none': totals['none']}
    for label, found in said.items():
        print(f'{label}: {found}')
    digest = sha(args.machine_read)
    print(f'machine-read file sha256: {digest}')
    for basis in NONE_BASES:
        if bases.get(basis):
            print(f'machine-read none ({basis}): {bases[basis]}')
    # Rule G3-5, rejection rate: per type over its verdicts `ok` and `error` (`none` counts on neither side); a type with
    # at least REJECT_MIN of them and more than REJECT_SHARE `error` is named. A reading: it stops nothing.
    judged = {kind: found['ok'] + found['error'] for kind, found in counts.items()}
    high = sorted(kind for kind in counts if judged[kind] >= REJECT_MIN and counts[kind]['error'] / judged[kind] > REJECT_SHARE)
    wanted = 'high (' + ', '.join(high) + ')' if high else 'none above 10%'
    print(f'G3-5 rejection: {wanted}')
    if args.record:
        for label, found in said.items():
            if integer(args.record, label) not in (None, found):
                fail(f'{args.record}: "{label}" differs from the machine-read file, which gives {found} (G3-5)')
        if value(args.record, 'machine-read file sha256') not in (None, digest):
            fail(f'{args.record}: "machine-read file sha256" is not the hash of {args.machine_read} (G3-5)')
        check_review_note(args.record)
        if plain(value(args.record, 'G3-5 rejection') or '') != wanted:
            fail(f'{args.record}: "G3-5 rejection" does not follow the machine-read file, which gives "{wanted}"')


REJECT_MIN, REJECT_SHARE = 10, 0.10


def item_kind(item):
    """The type code of an item (table of group G3) from its category and its type tag; None when they are no registered pair."""
    tags = item.get('tags') or []
    return next((kind for kind in TYPE_TAG if TYPE_CATEGORY[kind] == item.get('category') and TYPE_TAG[kind] in tags), None)


def cmd_golden_source(args):
    """Rules G3-1 and G3-2, recomputed from the item file, the manifest and the corpus files: every gold span names one
    manifest file (by its `md_path` or by the file name of it), that file's group has the item's own split and is never
    TRAIN, and the quote stands verbatim in the file. No item text is printed."""
    manifest, items = manifest_rows(args.manifest), rows(args.file)
    if not manifest or not items:
        fail(f'{args.file} holds no item, or the manifest is empty')
        return
    by_path, by_name = {}, {}
    for row in manifest:
        by_path[row['md_path']] = row
        by_name.setdefault(os.path.basename(row['md_path']), []).append(row)
    texts, spans, splits, quotes = {}, 0, [], []
    for item in items:
        name = item.get('id') or question_key(item.get('question', ''))
        evidence = item.get('gold_evidence') or []
        if item.get('answerable') and not evidence:
            quotes.append(f'item {name}: an answerable item carries no gold evidence')
        for span in evidence:
            spans += 1
            said = str(span.get('document', '')) if isinstance(span, dict) else ''
            found = [by_path[said]] if said in by_path else by_name.get(said, [])
            if len(found) != 1:
                splits.append(f'item {name}: its gold document is {"no" if not found else "more than one"} file of the manifest')
                continue
            row = found[0]
            if row['split'] == 'train' or row['split'] != item.get('split'):
                splits.append(f'item {name} (split {item.get("split")}): a gold document of a {row["split"]} group')
            path = os.path.join(args.root, row['md_path'])
            if path not in texts:
                try:
                    with open(path, encoding='utf-8', errors='replace') as handle:
                        texts[path] = handle.read()
                except OSError:
                    texts[path] = None
                    fail(f'missing file: {path} (restore or rebuild the corpus first)')
            if texts[path] is not None and (not span.get('quote') or str(span['quote']) not in texts[path]):
                quotes.append(f'item {name}: a gold quote is not found verbatim in its file')
    print(f'items: {len(items)}; gold spans: {spans}')
    reading_agrees(args.record, 'G3-1', splits[:10] + ([f'and {len(splits) - 10} more'] if len(splits) > 10 else []))
    reading_agrees(args.record, 'G3-2', quotes[:10] + ([f'and {len(quotes) - 10} more'] if len(quotes) > 10 else []))
    if splits or quotes:
        fail('G3-1 or G3-2 reads FAIL: plan 11-06 does not close on it (rule V-8, exit D)')


SPOT_MIN, SPOT_PER_TYPE, SPOT_ERROR = 95, 10, 0.10


def cmd_golden_spot(args):
    """Rule G3-4, recomputed from the spot-check file: one line per item read by the second model, with `question_key`,
    `type` (a type code of group G3), `round` (1: the first sample; 2: the sample of a redrafted type) and `verdict`
    (`ok` or `error`). A type is read on its last round; a type above 10% errors is named in `G3-4: FAIL (<types>)`."""
    per, seen = {}, set()
    for line in rows(args.file):
        kind, stage, verdict, key = line.get('type'), line.get('round'), line.get('verdict'), line.get('question_key')
        if kind not in TYPE_TAG or stage not in (1, 2) or isinstance(stage, bool) or verdict not in ('ok', 'error') or not key or (key, stage) in seen:
            fail(f'{args.file}: a line has another shape (question_key, type, round 1 or 2, verdict ok or error), or an item stands twice in one round')
            return
        seen.add((key, stage))
        per.setdefault(kind, {}).setdefault(stage, []).append(verdict)
    first = sum(len(found.get(1, [])) for found in per.values())
    if first < SPOT_MIN:
        fail(f'{args.file}: {first} items in the first sample, at least {SPOT_MIN} expected (G3-4)')
    high = []
    for kind in TYPE_TAG:
        found = per.get(kind, {})
        if len(found.get(1, [])) < SPOT_PER_TYPE or (2 in found and len(found[2]) < SPOT_PER_TYPE):
            fail(f'type {kind}: a sample of fewer than {SPOT_PER_TYPE} items (G3-4)')
            continue
        last = found[max(found)]
        print(f'spot check {kind}: round {max(found)}, {last.count("error")} of {len(last)} in error')
        if last.count('error') / len(last) > SPOT_ERROR + 1e-9:
            high.append(kind)
    wanted = 'FAIL (' + ', '.join(high) + ')' if high else 'PASS'
    print('G3-4: ' + wanted)
    if plain(value(args.record, 'G3-4') or '') != wanted:
        fail(f'{args.record}: "G3-4" does not follow the spot-check file, which gives "{wanted}"')


def cmd_ops_rows(args):
    """Rule V-9, recomputed: the rows a plan wrote into the operations table equal the calls its own code logged
    (`calls.jsonl`: one line per call with `at`, `method`, `endpoint_kind`, `purpose`, `status`), and the count line of
    the operations file says that number. `--prefix`: only the rows and calls whose purpose starts with it (a file
    shared by several plans)."""
    table = []
    for line in text(args.operations).splitlines():
        cells = [cell.strip().strip('`') for cell in line.strip().strip('|').split('|')] if line.strip().startswith('|') else []
        if len(cells) >= 5 and re.match(ISO_MINUTE, cells[0]):
            table.append(cells)
    mine = [cells for cells in table if not args.prefix or cells[3].startswith(args.prefix)]
    calls = rows(args.calls)
    for call in calls:
        if any(call.get(field) in (None, '') for field in ('at', 'method', 'endpoint_kind', 'purpose', 'status')) \
                or (args.prefix and not str(call['purpose']).startswith(args.prefix)):
            fail(f'{args.calls}: a line lacks at, method, endpoint_kind, purpose or status' + (f', or its purpose does not start with {args.prefix}' if args.prefix else ''))
            break
    if not calls or len(mine) != len(calls):
        fail(f'{args.operations}: {len(mine)} table row(s)' + (f' with a purpose that starts with {args.prefix}' if args.prefix else '') + f', {len(calls)} call(s) in {args.calls}: every call is one row, and a plan that called has at least one (V-9)')
    said = plain(value(args.operations, args.label) or '')
    if said != f'{len(calls)} of {len(calls)}':
        fail(f'{args.operations}: "{args.label}: {said}" is not "{len(calls)} of {len(calls)}"')
    print(f'{args.label}: {len(mine)} row(s), {len(calls)} call(s)')


def split_of(item_id):
    """The tool split of an item id, as `rag_eval.split.assign_split` computes it (rule G3-7)."""
    return 'dev' if int(hashlib.sha256(item_id.encode()).hexdigest()[:8], 16) % 100 < 70 else 'test'


def id_parts(item):
    """Rule G3-7: (type, cell code, marker) of a frozen id, or None; the id must agree with the item's own fields."""
    match = ID_RULE.match(str(item.get('id', '')))
    if not match:
        return None
    kind, cell, marker = match.groups()
    langs = item.get('language'), item.get('evidence_language') or item.get('language')
    wanted = str(langs[0]) if kind.startswith('n') else str(langs[0]) + str(langs[1])
    crossed = kind in ('xf', 'xt')
    if cell != wanted or item.get('category') != TYPE_CATEGORY[kind] or TYPE_TAG[kind] not in (item.get('tags') or []) \
            or (crossed != (langs[0] != langs[1])):
        return None
    return kind, cell, marker


def cmd_golden_freeze(args):
    """Rules G3-5 to G3-7 at the freeze (gate amendment 2): ids, halves, hashes and counts; every frozen item is an item
    of the checked draft that the machine read judged `ok`, every id carries the marker `m`, and no reader approved one."""
    read, _ = machine_read(args)
    if value(args.record, 'machine-read file sha256') not in (None, sha(args.machine_read)):
        fail(f'{args.record}: "machine-read file sha256" is not the hash of {args.machine_read} (G3-5)')
    items, dev, test = rows(args.all), rows(args.dev), rows(args.test)
    if not dev or not test or len(dev) + len(test) != len(items):
        fail('a half file is empty or the halves do not add up to the whole file')
    if [i.get('id') for i in dev] != [i.get('id') for i in items if i.get('split') == 'dev'] or [i.get('id') for i in test] != [i.get('id') for i in items if i.get('split') == 'test']:
        fail('a half file does not hold exactly the items of its split')
    if len({i.get('id') for i in items}) != len(items):
        fail('an item id stands twice')
    for item in items:
        line = read.get(question_key(item.get('question', '')))
        name = item.get('id')
        if line is None:
            fail(f'item {name}: no item of the checked draft has its question, so the machine read gave it no verdict; only an item judged `ok` is frozen (G3-5)')
        elif line.get('verdict') == 'error':
            fail(f'item {name}: the machine read judged it `error`; it is dropped at the freeze, never frozen and never rewritten (G3-5)')
        elif line.get('verdict') != 'ok':
            fail(f'item {name}: without a verdict of the machine read (basis {line.get("basis")}); an item that was not read is dropped at the freeze (G3-5)')
        parts = id_parts(item)
        if not parts or split_of(item['id']) != item.get('split'):
            fail(f'item {name}: the id does not follow rule G3-7, does not agree with the item\'s category, tag and languages, or its hash split is not its split')
            continue
        if parts[2] != 'm':
            fail(f'item {name}: the marker is `{parts[2]}`; no reader approved an item of golden v1, so every frozen id carries `m` (G3-7 as read since gate amendment 2)')
        if item.get('native_review') is not None:
            fail(f'item {name}: `native_review` is set; golden v1 carries the review in the id marker only (G3-8)')
        if item.get('provenance') not in ('claude_draft', 'paraphrased') or item.get('review_status') != 'approved':
            fail(f'item {name}: provenance changed or item not approved (G3-7)')
    for label, path in (('sha256', args.all), ('dev file sha256', args.dev), ('test file sha256', args.test)):
        if value(args.record, label) != sha(path):
            fail(f'"{label}" differs from the file')
    if integer(args.record, 'dev items') != len(dev) or integer(args.record, 'test items') != len(test):
        fail('"dev items" or "test items" differs from the half files')
    approved = integer(args.record, 'items approved by a reader')
    if approved not in (None, 0):
        fail(f'"items approved by a reader" reads {approved}; it reads 0, because no reader approves an item of golden v1 (G3-7, gate amendment 2)')


def cmd_review_note(args):
    """The preamble of group G4 (gate amendment 2): the golden record carries the fixed line, the record holds at least
    one table (a run of lines that start with `|`), and the first non-empty line after every table is the fixed line."""
    check_review_note(args.golden_record)
    lines = text(args.record).splitlines()
    fixed = re.compile(LINE + re.escape(f'{REVIEW_LABEL}: {REVIEW_NOTE}') + r'`?\s*$')
    tables = noted = index = 0
    while index < len(lines):
        if not lines[index].lstrip().startswith('|'):
            index += 1
            continue
        while index < len(lines) and lines[index].lstrip().startswith('|'):
            index += 1
        tables += 1
        after = next((line for line in lines[index:] if line.strip()), '')
        noted += bool(fixed.match(after))
    print(f'tables with the review note: {noted} of {tables}')
    if not tables:
        fail(f'{args.record}: holds no table; a record that reads golden v1 is checked on its tables, never passed on zero (G4)')
    elif noted != tables:
        fail(f'{args.record}: tables with the review note: {noted} of {tables}; the first line after every table is "{REVIEW_LABEL}: {REVIEW_NOTE}" (G4, rule G3-5)')


PRICE = re.compile(r'^(?:[-*] )?`?price (E-[0-9]+) (\S+) (\S+) (\S+): \$?([0-9][0-9.eE+-]*)`?\s*$', re.M)


def price_table(body):
    """Price lines `price <row id> <provider> <model> <unit>: <usd per unit>`, keyed by provider, model and unit."""
    table = {}
    for row, provider, model, unit, usd in PRICE.findall(body):
        try:
            price = float(usd)
        except ValueError:
            fail(f'price line of {provider} {model}: "{usd}" is not a number')
            continue
        if price <= 0:
            fail(f'price line of {provider} {model}: a price of zero or less (a call that costs nothing has no usage line)')
        if table.get((provider, model, unit), (row, price)) != (row, price):
            fail(f'two different price lines for {provider} {model} {unit}')
        table[(provider, model, unit)] = (row, price)
    return table


TENANT = r'(?:s:default|[uo]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'
UUID = r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
# Registered read queries (rule V-15). `sql` prints the exact text to send; the saved request must hold exactly it.
RAG_FUNCTION = "from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'rag\\_%'"
PUBLIC_TABLE = "from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'"
SQL = {
    # Rule V-5, basis `sql_bytes`: the bytes of the embedding texts an ingest stored for one organisation, times one plus
    # the retries of each document's ingest job. The embedding text of the baseline is the section path and the stored
    # content (`financial_report@1` and `general@1` have no header line; overlap and a repeated table header are part of
    # the stored content), and a token of the baseline embedding model covers at least one byte, so this is an upper bound.
    'embed-bytes': "select count(*) as chunks, coalesce(sum(b.bytes), 0) as stored_bytes, coalesce(sum(b.bytes * (1 + coalesce(j.retries, 0))), 0) as embedding_bytes_bound, "
                   "(select count(*) from public.ingestion_jobs n where n.tenant_key = '{tenant}' and n.kind = 'ingest' and n.status not in ('ready', 'skipped_duplicate')) as jobs_not_ready "
                   "from (select c.document_id, octet_length(c.content) + octet_length(array_to_string(c.section_path, ' > ')) + 8 as bytes from public.document_chunks c "
                   "where c.tenant_key = '{tenant}' and c.chunking_profile_id = 'legacy') b "
                   "left join (select i.document_id, max(i.retries) as retries from public.ingestion_jobs i where i.tenant_key = '{tenant}' and i.kind = 'ingest' group by i.document_id) j "
                   "on j.document_id = b.document_id",
    # Rules G2-5 and G4-1: what one organisation holds, and what lies outside it.
    'org-counts': "select (select count(*) from public.documents d where d.tenant_key = '{tenant}') as documents, "
                  "(select count(*) from public.documents d where d.tenant_key = '{tenant}' and d.is_current and d.status = 'ready') as current_ready_documents, "
                  "(select count(*) from public.document_chunks c where c.tenant_key = '{tenant}') as chunks, "
                  "(select count(*) from public.documents d where d.tenant_key <> '{tenant}') as documents_elsewhere, "
                  "(select count(*) from public.document_chunks c where c.tenant_key <> '{tenant}') as chunks_elsewhere",
    # Rules G2-3, G2-4 and G2-6: every stored version of one organisation with the hash of its file and its doc type.
    'tenant-documents': "select d.id as document_id, d.filename, d.file_sha256, d.doc_type, d.language, d.version, d.is_current, d.status "
                        "from public.documents d where d.tenant_key = '{tenant}'",
    # Rule GS-4: the migrations the first pass recorded.
    'migrations': "select count(*) as applied, count(*) filter (where m.name like 'finance\\_%') as finance_named from supabase_migrations.schema_migrations m",
    # Rule GS-5: the catalog facts of the site database.
    'catalog': "select (select count(*) " + RAG_FUNCTION + ") as rag_functions, "
               "(select count(*) " + RAG_FUNCTION + " and not (coalesce(p.proconfig, '{}'::text[]) @> array['search_path=\"\"'])) as rag_functions_without_empty_search_path, "
               "(select count(*) " + PUBLIC_TABLE + ") as public_tables, "
               "(select count(*) " + PUBLIC_TABLE + " and not c.relrowsecurity) as public_tables_without_rls, "
               "(select n.nspname from pg_catalog.pg_extension e join pg_catalog.pg_namespace n on n.oid = e.extnamespace where e.extname = 'vector') as vector_schema, "
               "(select count(*) from storage.buckets b where b.id in ('rag-originals', 'eval-artifacts') and not b.public) as private_buckets",
    # Rule GS-5: the functions of the grant tests' scope that a client role may execute (compared with the allow-list by `grants`).
    'client-executable': "select p.oid::regprocedure::text as signature, has_function_privilege('anon', p.oid, 'EXECUTE') as anon, "
                         "has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated "
                         "from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' "
                         "and (p.prosecdef or p.proname like 'rag\\_%' or p.proname = 'match_chunks_by_profile' or 'p_access_keys' = any(coalesce(p.proargnames, '{}'::text[]))) "
                         "and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE')) "
                         "and not exists (select 1 from pg_catalog.pg_depend x where x.classid = 'pg_catalog.pg_proc'::regclass and x.objid = p.oid and x.deptype = 'e') "
                         "order by 1",
    # Rule V-10: the operator account is an account of its own (another user than the owner, with another mailbox).
    'operator-account': "select (select count(*) from auth.users u where u.id = '{user}') as operator_rows, "
                        "(select count(*) from auth.users u where u.id = '{owner}') as owner_rows, "
                        "(select count(*) from auth.users a, auth.users b where a.id = '{user}' and b.id = '{owner}' and "
                        "split_part(split_part(lower(a.email), '@', 1), '+', 1) = split_part(split_part(lower(b.email), '@', 1), '+', 1) and "
                        "split_part(lower(a.email), '@', 2) = split_part(lower(b.email), '@', 2)) as same_mailbox",
    # Rule GS-9: the three organisations R, L and E and the operator account's rows on them.
    'site-tenants': "select (select count(*) from public.organizations o where o.id in ('{org_r}', '{org_l}', '{org_e}')) as organisations, "
                    "(select count(*) from public.organization_members m where m.user_id = '{user}' and m.organization_id in ('{org_r}', '{org_l}', '{org_e}') and m.role in ('owner', 'admin')) as operator_memberships, "
                    "(select count(*) from public.admin_users a where a.id = '{user}') as operator_admin_rows",
}


def _proc_src(name, needle):
    return (f"exists (select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace "
            f"where n.nspname = 'public' and p.proname = '{name}' and strpos(p.prosrc, '{needle}') > 0)")


def _translation_columns(code):
    eligible = f"public.rag_translation_eligible_chunks('{{tenant}}', '{code}')"
    return (f"(select count(*) from {eligible} e) as eligible_{code}, "
            f"(select coalesce(sum(octet_length(c.content)), 0) from {eligible} e join public.document_chunks c on c.id = e.chunk_id) as eligible_bytes_{code}, "
            f"(select count(*) from public.chunk_translations t where t.tenant_key = '{{tenant}}' and t.language = '{code}') as translated_{code}, "
            f"(select count(*) from public.chunk_translation_gaps g where g.tenant_key = '{{tenant}}' and g.language = '{code}') as gaps_{code}, "
            f"(select count(*) from public.chunk_translation_embeddings v join public.chunk_translations t on t.id = v.translation_id "
            f"where v.tenant_key = '{{tenant}}' and t.language = '{code}') as vectors_{code}, "
            f"public.rag_translation_pending_count('{{tenant}}', '{code}', null) as pending_{code}")


# Revision 3 (section LW, rule V-15): eleven read queries of the later waves. Catalog and row reads only.
SQL.update({
    # Rules G6-5, G6-15, G7-5, G7-16: one organisation's index state (0401 lexical_version, 0308 chunk_embeddings,
    # 0900 rag_lexical_stats_state, 0307 embedding_profiles).
    'index-state': "select (select count(*) from public.documents d where d.tenant_key = '{tenant}') as documents, "
                   "(select count(*) from public.document_chunks c where c.tenant_key = '{tenant}') as chunks, "
                   "(select count(*) from public.document_chunks c where c.tenant_key = '{tenant}' and c.is_current and c.status = 'ready') as chunks_current_ready, "
                   "(select min(c.lexical_version) from public.document_chunks c where c.tenant_key = '{tenant}') as lexical_min, "
                   "(select max(c.lexical_version) from public.document_chunks c where c.tenant_key = '{tenant}') as lexical_max, "
                   "(select count(*) from public.document_chunks c where c.tenant_key = '{tenant}' and c.embedding is not null) as legacy_vectors, "
                   "(select count(*) from public.chunk_embeddings e where e.tenant_key = '{tenant}') as profile_vectors, "
                   "coalesce((select s.status from public.rag_lexical_stats_state s where s.tenant_key = '{tenant}'), 'none') as stats_state, "
                   "(select p.id from public.embedding_profiles p where p.status = 'active' order by p.id limit 1) as active_profile",
    # Rule G6-15: one catalog fact each file 1026 to 1033 leaves (README, "Amendment 4"). 1026: the marker
    # live-profile-filter in hybrid_search_chunks (1033 re-creates 1026's index, so the index is not 1026's fact).
    'newer-migrations': "select " + _proc_src('hybrid_search_chunks', 'live-profile-filter') + " as m1026, "
                        "exists (select 1 from information_schema.columns k where k.table_schema = 'public' and k.table_name = 'chunking_profiles' and k.column_name = 'retired_at') as m1027, "
                        + _proc_src('rag_retry_ingestion_job', 'd.is_current IS NOT TRUE') + " as m1028, "
                        + _proc_src('rag_set_document_fields', 'invalid_status_transition') + " as m1029, "
                        + _proc_src('rag_retry_ingestion_job', 'document_deleted') + " as m1030, "
                        "exists (select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' "
                        "and p.proname = 'rag_set_document_fields' and coalesce(p.proconfig, '{}'::text[]) @> array['statement_timeout=60s']) as m1031, "
                        "exists (select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rag_rollout_rebuild_sync_page') as m1032, "
                        "exists (select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' "
                        "and c.relname = 'document_chunks' and coalesce(c.reloptions, '{}'::text[]) @> array['fillfactor=50']) as m1033",
    # Rules G7-2 and G7-5: the profile registry (0307 embedding_profiles, 0440 embedding_profile_bindings).
    'profile-registry': "select (select p.id from public.embedding_profiles p where p.status = 'active' order by p.id limit 1) as active_profile, "
                        "(select count(*) from public.embedding_profiles p where p.status = 'backfilling') as backfilling_profiles, "
                        "(select count(*) from public.embedding_profile_bindings b where b.status = 'active') as active_bindings, "
                        "(select count(*) from public.embedding_profile_bindings b where b.status = 'backfilling') as backfilling_bindings",
    # Rules G7-4 and G7-6: one profile's vectors of one organisation (0308); a scoped profile counts over the doc types of
    # its bindings (0440).
    'profile-vectors': "select '{profile}' as profile_id, "
                       "(select count(*) from public.chunk_embeddings e where e.tenant_key = '{tenant}' and e.profile_id = '{profile}') as vectors, "
                       "(select count(*) from public.document_chunks c where c.tenant_key = '{tenant}' and c.is_current and c.status = 'ready' "
                       "and (not exists (select 1 from public.embedding_profile_bindings b where b.profile_id = '{profile}') "
                       "or c.doc_type in (select b.doc_type from public.embedding_profile_bindings b where b.profile_id = '{profile}'))) as chunks_current_ready, "
                       "(select count(*) from public.document_chunks c where c.tenant_key = '{tenant}' and c.is_current and c.status = 'ready' "
                       "and (not exists (select 1 from public.embedding_profile_bindings b where b.profile_id = '{profile}') "
                       "or c.doc_type in (select b.doc_type from public.embedding_profile_bindings b where b.profile_id = '{profile}')) "
                       "and not exists (select 1 from public.chunk_embeddings e where e.chunk_id = c.id and e.profile_id = '{profile}')) as missing",
    # Rules G7-3 and V-5 (basis reembed_tokens): one re-embed run row (0308 embedding_backfill_runs).
    'reembed-run': "select r.id as run_id, r.profile_id, r.tenant_key, r.status, r.chunks_total, r.chunks_done, r.tokens "
                   "from public.embedding_backfill_runs r where r.id = '{run}'",
    # Rule G7-12: no re-embed run is running.
    'reembed-open': "select count(*) as running from public.embedding_backfill_runs r where r.status = 'running'",
    # Rule G7-4 and plan 11-18: the database size.
    'db-size': "select pg_database_size(current_database()) as bytes",
    # Rules G8-8 and G8-10: one row per terminology layer (0471), read by its own command.
    'term-layers': "select l.layer_key, l.version, l.entries_sha256, coalesce(e.entries, 0) as entries from public.rag_term_layers l "
                   "left join (select t.layer_key, count(*) as entries from public.rag_term_entries t group by t.layer_key) e on e.layer_key = l.layer_key "
                   "order by l.layer_key",
    # Rules G9-1 and G9-6: the select of rag_tenant_language_shares (0601).
    'language-shares': "select count(*) as docs_total, count(*) filter (where d.language = 'zh') as docs_zh, "
                       "count(*) filter (where d.language = 'en') as docs_en, count(*) filter (where d.language = 'it') as docs_it, "
                       "count(*) filter (where d.language not in ('zh', 'en', 'it')) as docs_other "
                       "from public.documents d where d.tenant_key = '{tenant}' and d.is_current and d.status = 'ready' and d.language is not null",
    # Rules G9-7 and G9-8: per target the predicates of rag_translation_eligible_chunks and rag_translation_pending_count
    # (0820) and the rows of chunk_translations, chunk_translation_gaps and chunk_translation_embeddings (0810, 0820).
    'translation-counts': "select " + ', '.join(_translation_columns(code) for code in LANGS),
    # Rule G9-7: the organisation's translation setting (0810 rag_translation_settings), targets in registry order.
    'translation-settings': "select count(*) as rows, coalesce(bool_or(s.enabled), false) as enabled, "
                            "coalesce((select string_agg(x.code, ',' order by array_position(array['zh', 'en', 'it'], x.code)) from "
                            "(select distinct unnest(s2.target_languages) as code from public.rag_translation_settings s2 where s2.tenant_key = '{tenant}') x), '') as targets "
                            "from public.rag_translation_settings s where s.tenant_key = '{tenant}'",
})
# A query that answers one row per layer is read by its own command, never by `sql-expect`.
MULTI_ROW_SQL = ('term-layers',)
PROFILE_ID = r'[a-z0-9][a-z0-9.-]{0,62}'
SQL_PARTS = {'tenant': TENANT, 'user': UUID, 'owner': UUID, 'org_r': UUID, 'org_l': UUID, 'org_e': UUID, 'profile': PROFILE_ID, 'run': UUID}


def sql_pattern(name):
    pattern, seen = re.escape(SQL[name]), set()
    for key, part in SQL_PARTS.items():
        marker = re.escape('{' + key + '}')
        while marker in pattern:
            pattern = pattern.replace(marker, f'(?P={key})' if key in seen else f'(?P<{key}>{part})', 1)
            seen.add(key)
    return pattern


def sql_rows(name, request_path, response_path):
    """A registered read query: the saved request body must hold exactly the registered text; returns (parameters, rows)."""
    try:
        sent = json.loads(text(request_path) or '{}')
        query = ' '.join(str(sent.get('query') if isinstance(sent, dict) else '').split()).rstrip(';').strip()
    except ValueError:
        query = ''
    match = re.fullmatch(sql_pattern(name), query)
    if not match:
        fail(f'{request_path}: the saved request does not hold the registered read query "{name}" (rule V-15; `sql --name {name}` prints it)')
        return {}, []
    try:
        got = json.loads(text(response_path) or '[]')
    except ValueError:
        got = None
    if isinstance(got, dict):
        got = got.get('result') if isinstance(got.get('result'), list) else got.get('rows')
    if not isinstance(got, list) or not all(isinstance(row, dict) for row in got):
        fail(f'{response_path}: the saved response is not a list of rows')
        return match.groupdict(), []
    return match.groupdict(), got


def number(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def cmd_sql(args):
    """Prints the exact text of a registered read query (rule V-15); it sends nothing."""
    values = {'tenant': args.tenant or '', 'user': args.user or '', 'owner': args.owner or '',
              'org_r': args.org_r or '', 'org_l': args.org_l or '', 'org_e': args.org_e or '',
              'profile': args.profile or '', 'run': args.run or ''}
    query = SQL[args.name]
    for key, part in values.items():
        query = query.replace('{' + key + '}', part)
    if not re.fullmatch(sql_pattern(args.name), query):
        fail(f'query {args.name} needs its parameters in their registered form (--tenant <tenant key>, --user <user id>, --owner <user id>, --org-r, --org-l, --org-e <organisation id>, --profile <profile id>, --run <run id>)')
        return
    if args.name == 'site-tenants' and len({args.org_r, args.org_l, args.org_e}) != 3:
        fail('query site-tenants needs three different organisation ids')
        return
    print(query)


def same_value(found, wanted):
    """A column of a saved answer against an expected value: as whole numbers when the expected value is one, else as text."""
    if re.fullmatch(r'-?[0-9]+', str(wanted)):
        return number(found) == int(wanted)
    return str(found) == str(wanted)


def cmd_sql_expect(args):
    """A registered read query whose saved response is one row with the expected values (rule V-15).

    `--expect column=value` (a whole number or a text), `--min column=n`, `--lines column=<file>` (the column equals the
    number of non-empty lines of a file), `--equals-label column=<record label>` (the column equals the whole number of a
    record line). Without any of them the check is that the saved request is the registered query and its answer one
    row (a read made before a write run, whose counts are a state and not a requirement)."""
    if args.name in MULTI_ROW_SQL:
        fail(f'query {args.name} answers several rows and is read by its own command, not by sql-expect')
        return
    found, got = sql_rows(args.name, args.request, args.response)
    row = got[0] if len(got) == 1 else None
    if row is None:
        fail(f'{args.response}: one row is expected, {len(got)} returned')
        return
    for pair in args.expect or []:
        column, _, wanted = pair.partition('=')
        if column not in row or not same_value(row.get(column), wanted):
            fail(f'{args.response}: {column} is {row.get(column)!r}, {wanted} expected')
    for pair in args.min or []:
        column, _, wanted = pair.partition('=')
        if number(row.get(column)) is None or number(row.get(column)) < int(wanted):
            fail(f'{args.response}: {column} is {row.get(column)!r}, at least {wanted} expected')
    for pair in args.lines or []:
        column, _, path = pair.partition('=')
        if number(row.get(column)) != count_lines(path):
            fail(f'{args.response}: {column} is {row.get(column)!r}; {path} holds {count_lines(path)} lines')
    for pair in args.equals_label or []:
        column, _, label = pair.partition('=')
        if not args.record or number(row.get(column)) is None or number(row.get(column)) != integer(args.record, label):
            fail(f'{args.response}: {column} is {row.get(column)!r}, which differs from "{label}" in {args.record}')
    if args.name == 'operator-account' and found.get('user') == found.get('owner'):
        fail('the operator account is the owner\'s own account: owner decision 14 (a) names a separate account')
    if args.label and not has_line(text(args.record or ''), re.escape(args.label)):
        fail(f'{args.record}: no line "{args.label}"')


RETRY_FACTOR = 4


def computed_quantity(line):
    """The quantity of a `computed` usage line, recomputed from the files it names (rule V-5): (quantity or None, ingest jobs not ready)."""
    basis = line.get('basis')
    if basis == 'jsonl_bytes':
        if sha(line.get('source', '')) != line.get('source_sha256') or not line.get('field'):
            fail('a jsonl_bytes line does not name its source file with its SHA-256 and a field')
            return None, 0
        return sum(len(str(row.get(line['field']) or '').encode('utf-8')) for row in rows(line['source'])), 0
    if basis == 'sql_bytes':
        if sha(line.get('response', '')) != line.get('source_sha256'):
            fail('a sql_bytes line does not name the saved response of its read query with its SHA-256')
            return None, 0
        _, got = sql_rows('embed-bytes', line.get('request', ''), line['response'])
        bound = number(got[0].get('embedding_bytes_bound')) if len(got) == 1 else None
        if bound is None or number(got[0].get('chunks')) in (None, 0):
            fail(f'{line.get("response")}: the read query returned no chunk or no bound')
            return None, 0
        return bound, number(got[0].get('jobs_not_ready')) or 0
    if basis == 'file_bytes':
        files = line.get('files') or []
        if not files or not all(isinstance(path, str) and os.path.isfile(path) for path in files) or len(set(files)) != len(files):
            fail('a file_bytes line does not list existing, distinct files')
            return None, 0
        return RETRY_FACTOR * sum(os.path.getsize(path) for path in files), -len(files)
    if basis == 'query_bytes':
        # Rule G6-18 (Revision 3): the UTF-8 bytes of the question of every trace of one run, at least 256 each.
        folder = line.get('run')
        if not isinstance(folder, str) or not os.path.isfile(os.path.join(folder, 'traces.jsonl')):
            fail('a query_bytes line does not name a run directory with traces (`run`)')
            return None, 0
        return query_bytes(folder), 0
    if basis == 'reembed_tokens':
        # Rule G7-3 (Revision 3): the `tokens` of a completed re-embed run row in the saved answer of `reembed-run`.
        found, got = sql_rows('reembed-run', line.get('request', ''), line.get('response', ''))
        row = got[0] if len(got) == 1 else {}
        if found.get('run') != line.get('run') or str(row.get('run_id')) != str(line.get('run')):
            fail('a reembed_tokens line does not name the run of its saved reembed-run request and answer')
            return None, 0
        if row.get('status') != 'completed':
            fail(f'a reembed_tokens line names run {line.get("run")}, which reads {row.get("status")!r}, not completed')
            return None, 0
        return number(row.get('tokens')), 0
    fail(f'a computed usage line has no registered basis: {basis!r}')
    return None, 0


QUERY_FLOOR = 256


def query_bytes(folder):
    return sum(max(QUERY_FLOOR, len(str(trace.get('query') or '').encode('utf-8'))) for trace in rows(os.path.join(folder, 'traces.jsonl')))


def rerank_tokens(folder):
    total = 0
    for trace in rows(os.path.join(folder, 'traces.jsonl')):
        said = ((trace.get('stage_counts') or {}).get('rerank') or {}).get('usage_total_tokens')
        total += said if isinstance(said, int) and not isinstance(said, bool) else 0
    return total


def run_dirs_under(roots, attempts=True):
    """Run directories (a directory that holds `run.json`) at any depth below each root; `.attempt-N` ones only with `attempts`."""
    found = []
    for root in roots or []:
        for folder, folders, names in os.walk(root):
            folders.sort()
            if 'run.json' in names and (attempts or not re.search(r'\.attempt-[0-9]+$', folder)):
                found.append(folder)
    return found


def report_usage(path):
    """The usage figure of a saved answer of the vendor's key endpoint (`data.usage`, or `usage`) and its key label."""
    try:
        said = json.loads(text(path) or '{}')
    except ValueError:
        return None, None
    data = said.get('data') if isinstance(said, dict) and isinstance(said.get('data'), dict) else said
    usage = data.get('usage') if isinstance(data, dict) else None
    label = data.get('label') if isinstance(data, dict) else None
    return (usage if isinstance(usage, (int, float)) and not isinstance(usage, bool) else None), label


def stamp(value):
    from datetime import datetime
    try:
        return datetime.fromisoformat(str(value).replace('Z', '+00:00'))
    except ValueError:
        return None


def other_reports(usage_path, root):
    """provider_report lines of every other usage file under the private root (rule V-5: one report, one key window, one step)."""
    found, mine = [], os.path.realpath(usage_path)
    for base, _, names in os.walk(root):
        for name in names:
            path = os.path.join(base, name)
            if name.startswith('usage') and name.endswith('.jsonl') and os.path.realpath(path) != mine:
                for raw in text(path).splitlines():
                    try:
                        line = json.loads(raw)
                    except ValueError:
                        continue
                    if isinstance(line, dict) and line.get('reported_by') == 'provider_report':
                        found.append((path, line))
    return found


def cmd_spend(args):
    """Spend recomputed from provider-reported or registered computed quantities and the price table recorded before the first call (rule V-5).

    Revision 3: `--usage` and `--prices` may be given more than once (cap `embed-arms` is spent by two plans); the bases
    `query_bytes` and `reembed_tokens`; a rerank `response` line naming its `run` is recounted from the traces; the
    `provider_report` of rule G9-8 in its before-and-after form; `--runs-under` needs the lines of every run directory."""
    if (args.cap is None) == (args.cap_id is None):
        fail('spend takes the cap as --cap-id <cap id of rule V-5> or as --cap <usd>, one of them')
        return
    if args.cap_id is not None and args.cap_id not in CAP_USD:
        fail(f'{args.cap_id} is no cap id of rule V-5 ({", ".join(CAP_USD)})')
        return
    cap = CAP_USD[args.cap_id] if args.cap_id is not None else args.cap
    usages, price_files = list(args.usage or []), list(args.prices or [])
    lines = [line for path in usages if os.path.isfile(path) for line in rows(path)]
    table = {}
    for path in price_files:
        for key, entry in price_table(text(path)).items():
            if table.get(key, entry) != entry:
                fail(f'two price files give different prices for {key[0]} {key[1]} {key[2]}')
            table[key] = entry
    record = text(args.record)
    steps = list(args.steps or [])
    ran = [step for step in steps if not not_run(record, step)]
    for step in steps:
        if step in STEP_CAP_BY_DECISION and args.cap_id is not None:
            wanted = step_caps(step, record)
            if wanted is None or '4/' + args.cap_id not in wanted:
                fail(f'step {step} spends under the cap decision {STEP_CAP_BY_DECISION[step][0]} names in {args.record} ({", ".join(token[2:] for token in wanted or []) or "no answer"}), not {args.cap_id}')
    head_files = list(args.head or [])
    if args.preflight_dir:
        head_files += [os.path.join(args.preflight_dir, f'preflight-{step}.txt') for step in ran]
    heads = [commit_of(path) for path in head_files]
    at_head = []
    for head in heads:
        seen = {}
        for path in price_files:
            code, body = git('show', f'{head}:{path}')
            if code != 0:
                fail(f'{path} is not in the starting commit {str(head)[:12]}: the price table was not recorded before that run')
            else:
                seen.update(price_table(body))
        at_head.append(seen)
    if lines and not heads:
        fail('spend needs the starting commit of each run (--head or --preflight-dir with --steps): the price table must be shown to precede the first call')
    register = text(args.egress_file).splitlines() if lines else []
    allowed = '\n'.join(text(path) for path in (args.egress_record or [args.record])) if lines else ''
    total, by_step, seen_kinds, failed_files, seen_models = 0.0, {}, set(), {}, set()
    others = []
    if any(line.get('reported_by') == 'provider_report' for line in lines):
        for path in usages:
            others += [pair for pair in other_reports(path, args.usage_root) if os.path.realpath(pair[0]) not in {os.path.realpath(one) for one in usages}]
    runs_seen, reports = {}, []
    for line in lines:
        key = (line.get('provider'), line.get('model'), line.get('unit'))
        quantity = line.get('quantity')
        if not all(isinstance(part, str) and part for part in key) or isinstance(quantity, bool) or not isinstance(quantity, (int, float)) or quantity < 0:
            fail('a usage line lacks its provider, model, unit or a quantity')
            break
        step, kind = line.get('step'), line.get('reported_by')
        if not isinstance(step, str) or not re.fullmatch(r'OS-[0-9]{2}-[0-9]', step):
            fail('a usage line names no step (rule V-5: every usage line names the step that spent it)')
            break
        if steps and step not in steps:
            fail(f'a usage line names step {step}, which is not a step of this check ({", ".join(steps)})')
        if not_run(record, step):
            fail(f'a usage line names step {step}, which the record registers as not run')
        if kind == 'response':
            if isinstance(line.get('run'), str):
                again = rerank_tokens(line['run'])
                if again != quantity:
                    fail(f'a rerank response line of {line["run"]} carries {quantity}; its traces give {again} (stage_counts.rerank.usage_total_tokens)')
                runs_seen.setdefault(os.path.realpath(line['run']), set()).add('response')
        elif kind == 'computed':
            again, not_ready = computed_quantity(line)
            if again is None or again != quantity:
                fail(f'a computed line of {key[0]} ({line.get("basis")}) carries {quantity}; the files it names give {again}')
            failed_files[step] = failed_files.get(step, 0) + not_ready
            if line.get('basis') == 'query_bytes' and isinstance(line.get('run'), str):
                runs_seen.setdefault(os.path.realpath(line['run']), set()).add('computed')
        elif kind == 'provider_report':
            start, end = stamp(line.get('window_start')), stamp(line.get('window_end'))
            if 'source_before' in line or 'source_after' in line:
                # Rule G9-8 (Revision 3): two saved answers of the vendor's key endpoint; the quantity is after less before.
                hashed = all(line.get(part) and sha(line[part]) == line.get(part + '_sha256') for part in ('source_before', 'source_after'))
                if not hashed:
                    fail(f'a provider_report line of {key[0]} does not name its two saved key answers with their SHA-256')
                else:
                    before, label_before = report_usage(line['source_before'])
                    after, label_after = report_usage(line['source_after'])
                    if before is None or after is None or abs((after - before) - quantity) > 1e-6:
                        fail(f'a provider_report line of {key[0]} carries {quantity}; its saved answers give {None if before is None or after is None else round(after - before, 6)}')
                    if any(label not in (None, line.get('key_label')) for label in (label_before, label_after)):
                        fail(f'a provider_report line of {key[0]}: the saved answers name another key than {line.get("key_label")}')
            elif not line.get('source') or sha(line['source']) != line.get('source_sha256'):
                fail(f'a provider_report line of {key[0]} does not name the saved report file with its SHA-256')
            if not line.get('key_label') or not start or not end or start > end:
                fail(f'a provider_report line of {key[0]} does not name its key (`key_label`) and its UTC window (`window_start`, `window_end`)')
            if key[2] == 'usd' and line.get('key_label') != TRANSLATION_KEY_LABEL:
                fail(f'a provider_report line in usd names the key {line.get("key_label")!r}; rule G9-8 registers {TRANSLATION_KEY_LABEL}')
            begun = re.findall(LINE + r'(?:owner started ' + re.escape(step) + r'|step ' + re.escape(step) + r' started by the session): (' + ISO_MINUTE + ')', record, re.M)
            if key[2] == 'usd' and start and end and (not begun or not (start <= stamp(begun[-1] + ':00+00:00') <= end)):
                fail(f'the window of the provider report of step {step} does not cover its start in {args.record}')
            reports.append((step, line.get('key_label'), start, end))
            for path, other in others:
                if other.get('source_sha256') and other.get('source_sha256') == line.get('source_sha256'):
                    fail(f'the provider report {line.get("source")} is also counted by {path}: one report is counted toward one cap (rule V-5)')
                else:
                    a, b = stamp(other.get('window_start')), stamp(other.get('window_end'))
                    if other.get('key_label') == line.get('key_label') and start and end and a and b and start <= b and a <= end:
                        fail(f'the window of key {line.get("key_label")} overlaps a provider report counted by {path} (rule V-5)')
        else:
            fail('a usage line does not carry a quantity the provider reported or a registered computed one (reported_by must be response, computed or provider_report)')
            break
        # Rule V-16: a generation usage line belongs to a step registered for the direct Anthropic API, with one of its
        # registered models, or to a step registered as an exception; a step registered for Anthropic generates nowhere else.
        if key[2] in GENERATION_UNITS:
            if step in ANTHROPIC_MODELS:
                models = step_models(step, record)
                if key[0] != ANTHROPIC_PROVIDER or key[1] not in models:
                    fail(f'a generation usage line of step {step} names {key[0]} {key[1]}: rule V-16 registers Anthropic with {", ".join(models)} for it, on no other route')
            elif step in NO_GENERATION:
                fail(f'a generation usage line names step {step}, which calls no generation model (rule V-16: {NO_GENERATION[step]})')
            elif step not in NOT_ON_ANTHROPIC:
                fail(f'a generation usage line names step {step}, which rule V-16 registers neither for the direct Anthropic API nor as an exception')
        seen_kinds.add((step, kind, key[0]))
        seen_models.add((step, kind, key[0].lower(), key[1]))
        if quantity > 0:
            by_step[step] = by_step.get(step, 0) + 1
        if key not in table:
            fail(f'no price line for {key[0]} {key[1]} {key[2]} in {", ".join(price_files)}')
            continue
        row, price = table[key]
        if 'usd_per_unit' in line and line['usd_per_unit'] != price:
            fail(f'a usage line of {key[0]} {key[1]} carries a price that differs from the price table')
        for head, seen in zip(heads, at_head):
            if seen.get(key) != (row, price):
                fail(f'the price of {key[0]} {key[1]} {key[2]} is not in the price table of the starting commit {str(head)[:12]}')
        if f'egress {row}: allowed' not in allowed:
            fail(f'a usage line of {key[0]} belongs to vendor row {row}, which is not recorded as allowed (rule V-11)')
        entry = [one for one in register if one.startswith(f'| {row} |')]
        if len(entry) != 1 or key[0].lower() not in entry[0].lower():
            fail(f'vendor row {row} of {args.egress_file} does not name the provider {key[0]}')
        total += quantity * price
    for index, (step, label, start, end) in enumerate(reports):
        for other_step, other_label, a, b in reports[index + 1:]:
            if other_step != step and label == other_label and start and end and a and b and start <= b and a <= end:
                fail(f'steps {step} and {other_step} count provider reports of key {label} over overlapping windows: one window, one step (rule V-5)')
    for folder in run_dirs_under(args.runs_under):
        if not rows(os.path.join(folder, 'traces.jsonl')):
            continue
        said = runs_seen.get(os.path.realpath(folder), set())
        if 'computed' not in said:
            fail(f'run directory {folder} holds traces and has no computed query_bytes line (rule G6-18)')
        if rerank_tokens(folder) > 0 and 'response' not in said:
            fail(f'run directory {folder} carries rerank usage in its traces and has no rerank response line (rule G6-18)')
    for step, left in failed_files.items():
        if left != 0:
            fail(f'step {step}: the read query counts ingest jobs that did not end ready, and the file_bytes line does not list exactly their files (rule V-5)')
    for need in args.need or []:
        # `<step>:<kind>[:<provider>[:<model>]]`: a cost the plan names for the step, down to the model where one report covers two.
        parts = need.split(':', 3) + ['', '', '']
        step, kind, provider, model = parts[0], parts[1], parts[2], parts[3]
        if not_run(record, step):
            continue
        if not any(s == step and k == kind and (not provider or p == provider.lower()) and (not model or m == model) for s, k, p, m in seen_models):
            fail(f'no {kind} usage line of step {step}' + (f' for provider {provider}' if provider else '') + (f', model {model}' if model else '') + ': a cost the step incurred has no usage line')
    free = False
    if not lines:
        said_zero = value(args.record, args.label, need=False) == '$0.00'
        if steps and not ran and said_zero:
            free = True
        elif args.allow_none and said_zero:
            # An empty usage file is accepted only when the results list no paid arm as run (rule V-5).
            try:
                arms = json.loads(text(args.paid_results) or '{}').get('arms') if args.paid_results else None
            except (ValueError, AttributeError):
                arms = None
            shaped = isinstance(arms, list) and arms and all(isinstance(arm, dict) and arm.get('paid') in (True, False) and str(arm.get('status', '')).startswith(('run', 'not run', 'not applicable')) for arm in arms)
            if not shaped or any(arm['paid'] and str(arm['status']).startswith('run') for arm in arms):
                fail(f'{args.paid_results}: a paid arm is listed as run, or the arm list cannot be read, so an empty usage file is not accepted (--allow-none needs --paid-results)')
            free = True
        else:
            fail(', '.join(usages) + ' has no usage line')
    if not free:
        for step in ran:
            if not by_step.get(step):
                fail(f'step {step} ran and has no usage line with a quantity: a step that ran did not cost nothing (rule V-5)')
    if total > cap + 1e-9:
        fail(f'recomputed spend ${total:.2f} is above the cap ${cap:.2f}')
    raw = value(args.record, args.label)
    match = re.match(r'^\$([0-9]+\.[0-9]{2})', raw or '')
    if raw is not None and (not match or abs(float(match.group(1)) - total) > 0.011):
        fail(f'"{args.label}: {raw}" differs from the recomputed ${total:.2f}')
    if args.shared_cap is not None:
        others_sum = 0.0
        for pair in args.shared or []:
            other_record, _, label = pair.partition('::')
            found = re.match(r'^\$([0-9]+\.[0-9]{2})', value(other_record, label) or '')
            if not found:
                fail(f'{other_record}: "{label}" is not an amount')
            others_sum += float(found.group(1)) if found else 0.0
        if total + others_sum > args.shared_cap + 1e-9:
            fail(f'${total:.2f} with the ${others_sum:.2f} already recorded is above the shared cap ${args.shared_cap:.2f}')


def cmd_isolation(args):
    lines = rows(args.file)
    full = {str(line.get('probe')): line for line in lines if line.get('org') == args.full}
    empty = {str(line.get('probe')): line for line in lines if line.get('org') == args.empty}
    if len(full) < args.min or set(full) != set(empty):
        fail(f'{args.file}: {len(full)} probes on {args.full} and {len(empty)} on {args.empty}; the same {args.min} or more are needed on both')
    for probe in sorted(set(full) & set(empty)):
        hits = full[probe].get('sources')
        if not isinstance(hits, int) or isinstance(hits, bool) or hits < 1 or full[probe].get('outcome') != args.full_outcome:
            fail(f'probe {probe}: organisation {args.full} did not return a source ("{args.full_outcome}"): no positive control')
        if empty[probe].get('sources') != 0 or isinstance(empty[probe].get('sources'), bool) or empty[probe].get('outcome') != args.empty_outcome:
            fail(f'probe {probe}: organisation {args.empty} did not end as "{args.empty_outcome}" with no source (an error is not an empty retrieval)')


def preflight_said(preflight_dir, step):
    """The saved preflight output of a step, when it ends with `ok preflight`: (starting commit, UTC minute or None); else (None, None)."""
    path = os.path.join(preflight_dir, f'preflight-{step}.txt')
    said = [line.strip() for line in text(path).splitlines() if line.strip()]
    head = re.search(r'^preflight ' + re.escape(step) + r' head=([0-9a-f]{40})(?: at=(' + ISO_MINUTE + r'))?$', '\n'.join(said), re.M)
    if not head or said[-1] != 'ok preflight' or any(line.startswith('FAIL') for line in said):
        fail(f'{path}: no passed preflight of step {step} (the registration, decision and egress checks precede every send)')
        return None, None
    if not is_ancestor(gates_commit(step), head.group(1)):
        fail(f'{path}: step {step} started from a checkout without the registered gates')
    return head.group(1), head.group(2)


def preflight_head(preflight_dir, step):
    return preflight_said(preflight_dir, step)[0]


# Rule V-7: steps the owner performs with the owner's own account (the session only prepares and reads); for them the
# preflight precedes the owner's time. For every other owner-started step the owner's word precedes the preflight.
OWNER_ACTS = {'OS-04-2', 'OS-14-3'}  # Revision 3: the owner's smoke of OS-14-3


def check_word(body, record_path, step):
    """Rule V-7 (11-CONTEXT D-12): the record keeps the word the owner typed, and it is the registered word of the step."""
    wanted = STEP_WORDS.get(step)
    if wanted is None:
        return
    said = re.findall(LINE + r'owner word ' + re.escape(step) + r': (.*?)`?\s*$', body, re.M)
    if not said:
        fail(f'{record_path}: no line "owner word {step}: {wanted}": the record keeps the word the owner typed (rule V-7)')
    elif said[-1].split(' [')[0].strip().strip('"\'') != wanted:
        fail(f'{record_path}: "owner word {step}: {said[-1][:40]}" is not the registered word "{wanted}" (rule V-7)')


def cmd_owner_started(args):
    body = text(args.record)
    usage = usage_rows(args.usage)
    table = price_table(text(args.prices)) if args.prices else {}
    if args.usage and not args.prices:
        fail('owner-started --usage needs --prices')
    for step in args.steps:
        mark = re.escape(step)
        check_listed(step, 'owner', args.owner_steps)
        if has_line(body, r'owner-start breach ' + mark + r'\b'):
            fail(f'{args.record}: step {step} carries an owner-start breach; its result is not accepted (rule V-7)')
        reading = not_run(body, step, args.preflight_dir)
        if reading:
            # A registered not-run reading: the step has no start line and no preflight, and a start line beside it is a contradiction.
            if owner_line(body, step):
                fail(f'{args.record}: step {step} is recorded as not run and carries an "owner started" line')
            elif step in LATER_WAVE_STEPS and step_opened([body], step, args.preflight_dir or os.path.join(PRIV, 'preflight')):
                fail(f'{args.record}: step {step} is recorded as not run beside a start line or a passed preflight of the step (Revision 3)')
            continue
        if not owner_line(body, step):
            fail(f'{args.record}: no line "owner started {step}: <UTC time, YYYY-MM-DDTHH:MM>" (rule V-7: the owner starts this step)')
        check_word(body, args.record, step)
        if args.preflight_dir:
            _, at = preflight_said(args.preflight_dir, step)
            started = re.findall(LINE + r'owner started ' + mark + r': (' + ISO_MINUTE + ')', body, re.M)
            if at and started and step in OWNER_ACTS and at > started[-1]:
                fail(f'{args.record}: the owner acted at {started[-1]}, before the preflight of step {step} at {at}: the checks precede the step (rule V-6)')
            if at and started and step not in OWNER_ACTS and at < started[-1]:
                fail(f'{args.record}: the preflight of step {step} ran at {at}, before the owner\'s word at {started[-1]}: the session started an owner-started step (rule V-7; record "owner-start breach {step}")')
        if args.usage and args.prices:
            # An `actual` line of an owner-started step is checked like that of an automatic one.
            amount, positive = usage_amount(usage, table, step)
            said = step_actual(body, step)
            if positive and (said is None or abs(said - amount) > 0.011):
                fail(f'{args.record}: the line "actual {step}: $<amount>" is missing or differs from the recomputed ${amount:.2f}')
            if not positive and said not in (None, 0.0):
                fail(f'{args.record}: "actual {step}: ${said:.2f}" stands without a usage line of the step')


ESTIMATE = re.compile(r'^(?:[-*] )?`?estimate (OS-[0-9]{2}-[0-9]) (\S+) (\S+) (\S+): ([0-9][0-9.eE+]*)\b', re.M)
AUTO_LIMIT = 3.00


def step_estimate(body, step):
    """The estimate of one step from the lines of a price file: component lines `estimate <step id> <provider> <model> <unit>: <count>`,
    the line `estimate total <step id>: $<amount>`, or `estimate <step id>: uncertain`. Returns (state, amount)."""
    table = price_table(body)
    parts = [(provider, model, unit, float(count)) for found, provider, model, unit, count in ESTIMATE.findall(body) if found == step]
    total = re.findall(r'^(?:[-*] )?`?estimate total ' + re.escape(step) + r': \$([0-9]+\.[0-9]{2})', body, re.M)
    if re.search(r'^(?:[-*] )?`?estimate ' + re.escape(step) + r': uncertain\b', body, re.M):
        return 'uncertain', None
    if not parts or not total:
        return 'missing', None
    amount = 0.0
    for provider, model, unit, count in parts:
        if (provider, model, unit) not in table:
            return 'unpriced', None
        amount += count * table[(provider, model, unit)][1]
    if abs(amount - float(total[-1])) > 0.011:
        return 'inconsistent', amount
    return 'estimated', amount


def cmd_auto_step(args):
    """Rule V-7: a step estimated under USD 3.00 runs without the owner; the estimate precedes the run and the actual cost follows it."""
    record = text(args.record)
    flagged = False
    usage = usage_rows(args.usage)
    if args.usage and any(not line.get('step') for line in usage):
        fail('a usage line names no step: the actual cost of each step cannot be recomputed')
    table = price_table(text(args.prices)) if args.prices else {}
    for step in args.steps:
        mark = re.escape(step)
        check_listed(step, 'automatic', args.owner_steps)
        if has_line(record, r'owner-start breach ' + mark + r'\b'):
            fail(f'{args.record}: step {step} carries an owner-start breach')
        if not_run(record, step):
            if any(line.get('step') == step for line in usage):
                fail(f'{args.record}: step {step} is recorded as not run, yet the usage file holds a line for it')
            if step in LATER_WAVE_STEPS and step_opened([record], step, args.preflight_dir or os.path.join(PRIV, 'preflight')):
                fail(f'{args.record}: step {step} is recorded as not run beside a start line or a passed preflight of the step (Revision 3)')
            continue
        # Rule V-7 (Revision 3, R-6): a step without a registered not-run reading is checked on its preflight and its estimate.
        if not args.preflight_dir or not args.prices:
            fail(f'step {step} has no registered not-run reading: auto-step needs --preflight-dir and --prices for it')
            continue
        head = preflight_head(args.preflight_dir, step)
        if not head:
            continue
        code, body = git('show', f'{head}:{args.prices}')
        state, amount = step_estimate(body if code == 0 else '', step)
        owner = owner_line(record, step)
        automatic = state == 'estimated' and amount < AUTO_LIMIT and not flagged
        if state in ('missing', 'unpriced', 'inconsistent'):
            fail(f'step {step}: no usable estimate in {args.prices} at its starting commit {head[:12]} ({state}): the estimate is written, committed and pushed before the run')
        elif not automatic and not owner:
            why = 'an earlier automatic step of this plan cost USD 3.00 or more' if flagged else ('its estimate is uncertain' if state == 'uncertain' else f'its estimate is ${amount:.2f}')
            fail(f'step {step} needs the owner\'s yes ({why}): no line "owner started {step}: <UTC time>" (rule V-7)')
        if args.usage:
            actual, positive = usage_amount(usage, table, step)
            said = step_actual(record, step)
            if not positive:
                fail(f'step {step} ran and the usage file holds no line with a quantity for it: its actual cost cannot be $0.00 for want of a usage line')
            if said is None or abs(said - actual) > 0.011:
                fail(f'{args.record}: the line "actual {step}: $<amount>" is missing or differs from the recomputed ${actual:.2f}')
            over = actual >= AUTO_LIMIT and automatic
            if over and not has_line(record, r'auto step over estimate ' + mark + r': \$'):
                fail(f'{args.record}: step {step} ran automatically and cost ${actual:.2f}; the line "auto step over estimate {step}: $<amount>" is required, and the later paid steps of the plan are owner-started')
            flagged = flagged or over
        flagged = flagged or has_line(record, r'auto step over estimate ' + mark + r': \$')


def csv_rows(path):
    try:
        with open(path, encoding='utf-8-sig', newline='') as handle:
            return list(csv.DictReader(handle))
    except OSError:
        fail('missing file: ' + path)
        return []


def reading_agrees(record, label, problems):
    """A PASS or FAIL line of a record must follow what the files give; a registered FAIL can be recorded and passes this check."""
    wanted = 'FAIL' if problems else 'PASS'
    raw = value(record, label) or ''
    print(f'{label}: {wanted}' + ''.join(f'\n  {line}' for line in problems))
    if not raw.startswith(wanted):
        fail(f'{record}: "{label}: {raw}" does not follow the files, which give {wanted}')


def cmd_exp1_subset(args):
    """Rule G5-14: every group of the first experiment's chunk subset and behind its questions is TRAIN and carries no never-TRAIN mark."""
    splits = {row['group_id']: row.get('split') for row in csv_rows(args.manifest)}
    marked = {mark['group_id'] for mark in (json.loads(text(args.overlap) or '{}')).get('marks') or []}
    chunks, questions = rows(args.subset), rows(args.questions) if args.questions else []
    groups = {chunk.get('group_id') for chunk in chunks}
    asked = {group for question in questions for group in question.get('group_ids') or []}
    if not chunks or (args.questions and not asked):
        fail('the subset or the question file names no group')
    bad = sorted(str(group) for group in groups | asked if splits.get(group) != 'train' or group in marked)
    if bad:
        fail(f'{len(bad)} group(s) of the subset or behind a question are not TRAIN or carry a never-TRAIN mark (G5-14), e.g. {bad[0]}')
    if integer(args.record, 'subset groups') != len(groups):
        fail('"subset groups" differs from the subset file')
    for code in LANGS:
        held = sum(1 for chunk in chunks if chunk.get('language') == code)
        if integer(args.record, 'subset chunks ' + code) != held:
            fail(f'"subset chunks {code}" differs from the subset file, which holds {held}')
    print(f'subset groups: {len(groups)}; groups behind questions: {len(asked)}; all TRAIN, none marked')


# ---------------------------------------------------------------- generic readers of records and saved files


def plain(raw):
    """A record value without the provenance that follows it in square brackets."""
    return (raw or '').split(' [')[0].strip().strip('`').strip()


def cmd_line(args):
    """One record line read by its registered form: a bare closing line (`--bare`; provenance in square brackets may follow it), or `<label>: <value>` with the value
    checked (`--equals`, `--one-of`, `--match`, `--min`, `--max` for a whole number, `--min-usd`, `--max-usd` for an amount
    written `$<n>.<nn>`). A value's provenance in square brackets is not compared. A value that reads as unanswered
    (`none ...`, `open`, `TBD`) fails unless `--allow-open` is given or the value matches the line's own `--match` pattern
    and is more than a placeholder standing alone (Amendment 2)."""
    if args.bare:
        if not has_line(text(args.record), re.escape(args.label) + r'(?: \[[^\n]*\])?`?\s*$'):
            fail(f'{args.record}: no line "{args.label}"')
        return
    raw = value(args.record, args.label)
    if raw is None:
        return
    said = plain(raw)
    registered = bool(args.match) and re.search(args.match, said) is not None and not PLACEHOLDER.match(said)
    if UNANSWERED.match(said) and not args.allow_open and not registered:
        fail(f'{args.record}: "{args.label}" reads "{said}", which is no value')
    if args.equals is not None and said != args.equals:
        fail(f'{args.record}: "{args.label}: {said[:60]}" is not "{args.equals}"')
    if args.one_of and said not in args.one_of:
        fail(f'{args.record}: "{args.label}: {said[:60]}" is none of: {", ".join(args.one_of)}')
    if args.match and not re.search(args.match, said):
        fail(f'{args.record}: "{args.label}: {said[:60]}" does not match {args.match}')
    if args.min is not None or args.max is not None:
        found = re.match(r'^(-?[0-9]+)\b', said)
        if not found or (args.min is not None and int(found.group(1)) < args.min) or (args.max is not None and int(found.group(1)) > args.max):
            fail(f'{args.record}: "{args.label}: {said[:40]}" is not a whole number in the asked range')
    if args.min_usd is not None or args.max_usd is not None:
        # an amount as the records write it: `$<dollars>.<two decimals>`
        found = re.fullmatch(r'\$([0-9]+\.[0-9]{2})', said)
        amount = float(found.group(1)) if found else None
        if amount is None or (args.min_usd is not None and amount < args.min_usd - 1e-9) or (args.max_usd is not None and amount > args.max_usd + 1e-9):
            fail(f'{args.record}: "{args.label}: {said[:40]}" is not an amount `$<n>.<nn>` in the asked range')


def cmd_count(args):
    """Lines of a saved JSON Lines file whose fields have the given values (`--where field=value`), counted against a
    registered number (`--equals`), a floor (`--min`), a record line (`--equals-label <record>::<label>`) or all lines
    (`--all`: every line of the file matches, and the file is not empty)."""
    lines = rows(args.file)
    wanted = [pair.partition('=')[::2] for pair in args.where or []]
    hits = sum(1 for line in lines if all(json.dumps(line.get(field)) == json.dumps(json_value(want)) for field, want in wanted))
    if args.all and (not lines or hits != len(lines)):
        fail(f'{args.file}: {hits} of {len(lines)} lines match; all of them must, and the file must not be empty')
    if args.equals is not None and hits != args.equals:
        fail(f'{args.file}: {hits} matching lines, {args.equals} expected')
    if args.min is not None and hits < args.min:
        fail(f'{args.file}: {hits} matching lines, at least {args.min} expected')
    if args.equals_label:
        record, _, label = args.equals_label.partition('::')
        if integer(record, label) != hits:
            fail(f'{record}: "{label}" differs from the {hits} matching lines of {args.file}')
    if args.equals is None and args.min is None and not args.equals_label and not args.all:
        fail('count needs --equals, --min, --equals-label or --all')
    print(f'{hits} of {len(lines)} lines match')


def json_value(raw):
    try:
        return json.loads(raw)
    except ValueError:
        return raw


def remote_ref(branch):
    code, out = git('rev-parse', '--verify', '-q', 'refs/remotes/origin/' + branch)
    return out if code == 0 else None


def cmd_on_branch(args):
    """A path stands on a remote-tracking branch as the last push or fetch left it (no network call)."""
    if not remote_ref(args.branch):
        fail(f'no remote-tracking ref origin/{args.branch}: the action ends with its push or fetch')
        return
    for path in args.paths:
        if git('cat-file', '-e', f'refs/remotes/origin/{args.branch}:{path}')[0] != 0:
            fail(f'{path} is not on origin/{args.branch} as last pushed or fetched')


def cmd_branch_at(args):
    """A remote-tracking branch points at the commit a record line names (the placeholder push of rule GS-3, the release push of GS-8).

    `--or <record> <label>`: the branch may instead point at the commit that second line names, when the first commit is
    an ancestor of it (the placeholder after the release push: the branch then stands at the deploy commit of `site.md`).
    `--on <branch>`: the commit the first line names is a commit of `origin/<branch>` (the placeholder is a commit of `main`)."""
    found = remote_ref(args.branch)
    said = plain(value(args.record, args.label))
    if not found:
        fail(f'no remote-tracking ref origin/{args.branch}: the action ends with its push or fetch')
        return
    if not re.fullmatch(r'[0-9a-f]{7,40}', said):
        fail(f'{args.record}: "{args.label}: {said[:40]}" is not a commit hash')
        return
    if not found.startswith(said):
        later = ''
        if args.later and os.path.isfile(args.later[0]):
            later = plain(value(args.later[0], args.later[1], need=False) or '')
        if not (re.fullmatch(r'[0-9a-f]{40}', later) and found == later and is_ancestor(said, found)):
            other = f', nor the commit of "{args.later[1]}" in {args.later[0]} with the first as its ancestor' if args.later else ''
            fail(f'{args.record}: "{args.label}: {said[:40]}" is not the commit origin/{args.branch} points at ({found[:12]}){other}')
    if args.on:
        base = remote_ref(args.on)
        if not base:
            fail(f'no remote-tracking ref origin/{args.on}: the action ends with its fetch')
        elif not is_ancestor(said, base):
            fail(f'{args.record}: "{args.label}: {said[:40]}" is not a commit of origin/{args.on}')


SECRET_NAME = re.compile(r'KEY|SECRET|TOKEN|PASSWORD')


# Rule V-13 as Revision 3 restates it: (2) names set in a local process only as a registered pair of an arm, twin or
# delta file; (4) names no process of plans 11-11 to 11-18 sets.
V13_FILE_ONLY = ('RAG_EMBEDDING_PROFILES', 'RAG_DOMAIN_EMBEDDINGS', 'RAG_REGISTRY_TEXTS', 'RAG_TERMINOLOGY', 'RAG_TERMINOLOGY_DENSE',
                 'RAG_LEXICAL_DICTIONARY', 'RAG_DOC_TRANSLATION', 'RAG_DOC_TRANSLATION_MODEL')
V13_NEVER = ('RAG_QUERY_TRANSLATE', 'RAG_REFUSAL_FLOOR_TRANSLATED', 'RAG_TERMINOLOGY_MINING', 'RAG_DOMAIN_EXPERT_REVIEW',
             'RAG_SYSTEM_PROMPT', 'RAG_PRE_CONTEXT', 'RAG_POST_CONTEXT')


def cmd_env_sh(args):
    """Rule V-14: the environment file of a local stack holds commands and switch values, never a secret; its `RAG_*`
    switches are those of the registered arm file, the site constants, or values the record names. Revision 3 (R-17):
    `--plus <delta file>` joins the delta's pairs to the arm's (a delta pair replaces the arm's pair of the same name); a
    name of rule V-13 (2) passes only when the arm, twin or delta file carries it, a name of V-13 (4) never."""
    try:
        arm = json.loads(text(args.arm) or '{}').get('env') or {}
    except (ValueError, AttributeError):
        arm = {}
        fail(args.arm + ' is not an arm file')
    if args.plus:
        try:
            delta = json.loads(text(args.plus) or '{}')
            arm = dict(arm, **(delta.get('env') or {})) if 'base' in delta else arm
            if 'base' not in delta:
                fail(args.plus + ' is not a delta file (it has no `base`)')
        except (ValueError, AttributeError):
            fail(args.plus + ' is not a delta file')
    site = site_variables()
    fixed = dict(arm)
    fixed.update({one['name']: one['value'] for one in site.get('variables', []) if one.get('kind') == 'fixed' and one['name'].startswith(('RAG_', 'NEXT_PUBLIC_MYRAG_'))})
    seen = {}
    for raw in text(args.file).splitlines():
        found = re.match(r'^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)=(.*)$', raw)
        if not found:
            continue
        name, said = found.group(1), found.group(2).strip()
        bare = said.strip('"\'')
        seen[name] = bare
        if SECRET_NAME.search(name) and not said.lstrip('"').startswith('$('):
            fail(f'{args.file}: {name} is given a literal value; a secret is fetched by a command, never written (rule V-14)')
        elif name in fixed and bare != fixed[name]:
            fail(f'{args.file}: {name}={bare} differs from the registered value {fixed[name]} (rule V-14)')
    for name in sorted(fixed):
        if name.startswith('RAG_') and name not in seen:
            fail(f'{args.file}: the registered pair {name}={fixed[name]} is not set (every pair of the arm file is set explicitly)')
    if seen.get('NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE') != DEPLOYMENT_MODE:
        fail(f'{args.file}: NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE={DEPLOYMENT_MODE} is not set (rule V-14)')
    for name in site.get('absent', []):
        if name in seen and name not in fixed and name not in (args.allow or []):
            fail(f'{args.file}: {name} is set; the baseline does not set it (rule V-14)')
    for name in V13_FILE_ONLY:
        if name in seen and name not in arm:
            fail(f'{args.file}: {name} is set; rule V-13 (2) allows it only as a pair of the arm, twin or delta file of this process')
    for name in V13_NEVER:
        if name in seen:
            fail(f'{args.file}: {name} is set; rule V-13 (4) lets no process of plans 11-11 to 11-18 set it')
    primary = primary_language(args.decision_file)
    if primary and seen.get('RAG_PRIMARY_LANGUAGE') != primary:
        fail(f'{args.file}: RAG_PRIMARY_LANGUAGE is {seen.get("RAG_PRIMARY_LANGUAGE")!r}; owner decision 3 reads {primary}')


CANONICAL = lambda obj: json.dumps(obj, indent=2, sort_keys=True) + '\n'
TWIN_PAIR = ('RAG_DISABLED_STAGES', 'refusal')


def registered_now(readme):
    """The rows of the table "Registered now" of configs/README.md: file name and SHA-256."""
    body = text(readme)
    part = body.split('## Registered now', 1)[-1].split('\n## ', 1)[0] if '## Registered now' in body else ''
    return dict(re.findall(r'^\| `([^`]+)` \| `([0-9a-f]{64})` \|', part, re.M))


def cmd_arm_files(args):
    """Rules V-4 and G6-1 (R-15): every file of the README's "Registered now" table has its SHA-256 and no other file
    stands; an arm file has exactly `env`, `name`, `overrides`; a twin is its arm plus `RAG_DISABLED_STAGES=refusal`, the
    name with `-twin` and `final_top_k: 10` joined to the arm's overrides, and nothing else; a delta file has exactly
    `base`, `env`, `name`, `overrides`; every arm, twin and delta file is serialised as json.dumps(indent=2, sort_keys=True)
    plus one newline."""
    listed = registered_now(os.path.join(args.configs, 'README.md'))
    if not listed:
        fail(f'{args.configs}/README.md: no row in the table "Registered now"')
        return
    present = sorted(name for name in os.listdir(args.configs) if name.endswith('.json')) if os.path.isdir(args.configs) else []
    for name in sorted(set(present) - set(listed)):
        fail(f'{args.configs}/{name}: not listed in the table "Registered now" of the README')
    loaded = {}
    for name, digest in sorted(listed.items()):
        path = os.path.join(args.configs, name)
        if not os.path.isfile(path):
            fail(f'{path}: listed in the README and missing')
            continue
        if sha(path) != digest:
            fail(f'{path}: SHA-256 differs from its README row')
        if name in ('site-variables.json', 'f0-default.json'):
            continue
        raw = text(path)
        try:
            obj = json.loads(raw)
        except ValueError:
            fail(f'{path}: not JSON')
            continue
        if raw != CANONICAL(obj):
            fail(f'{path}: not in the registered serialisation (json.dumps indent 2, sorted keys, one closing newline)')
        keys = ['base', 'env', 'name', 'overrides'] if name.endswith('.delta.json') else ['env', 'name', 'overrides']
        if not isinstance(obj, dict) or sorted(obj) != keys:
            fail(f'{path}: keys {sorted(obj) if isinstance(obj, dict) else "?"}, the registered form has exactly {", ".join(keys)}')
            continue
        stem = name[:-len('.delta.json')] if name.endswith('.delta.json') else name[:-len('.json')]
        if obj.get('name') != stem or not isinstance(obj.get('env'), dict) or not isinstance(obj.get('overrides'), dict):
            fail(f'{path}: its `name` is not {stem}, or `env` or `overrides` is not an object')
            continue
        loaded[stem] = obj
    for stem, obj in sorted(loaded.items()):
        if not stem.endswith('-twin'):
            continue
        arm = loaded.get(stem[:-len('-twin')])
        if arm is None:
            fail(f'{stem}.json: its arm file {stem[:-5]}.json is not registered')
            continue
        wanted = {'env': dict(arm['env'], **{TWIN_PAIR[0]: TWIN_PAIR[1]}), 'name': stem, 'overrides': dict(arm['overrides'], final_top_k=10)}
        if arm['env'].get(TWIN_PAIR[0]) is not None or obj != wanted:
            fail(f'{stem}.json differs from its arm {stem[:-5]}.json by more or less than the three changes of rule G6-1')
    print(f'registered files: {len(listed)}; twins checked: {sum(1 for stem in loaded if stem.endswith("-twin"))}')


def primary_language(decision_file):
    """Owner decision 3: the primary language, one of the three registry codes."""
    answer = plain(decision_answer(text(decision_file), '3') or '')
    code = answer.split()[0].strip('`').rstrip('.,;') if answer else ''
    if code not in LANGS:
        fail(f'decision 3 in {decision_file} reads "{answer[:40]}": the primary language is one of {", ".join(LANGS)}')
        return None
    return code


def site_variables():
    """The registered variable table of the `rag-fin` deployment (`configs/site-variables.json`)."""
    path = os.path.join(CONFIGS, 'site-variables.json')
    try:
        found = json.loads(text(path) or '{}')
    except ValueError:
        found = {}
        fail(path + ' is not JSON')
    if not isinstance(found.get('variables'), list) or not isinstance(found.get('absent'), list):
        fail(path + ': the lists `variables` and `absent` are expected')
        return {'variables': [], 'absent': []}
    return found


# ---------------------------------------------------------------- group GS: projects, deployment, schema


def ref_hash(ref):
    return hashlib.sha256(ref.encode('utf-8')).hexdigest()


def read_ref(args):
    ref = args.ref
    if not ref and args.ref_file:
        ref = text(args.ref_file).strip()
    if not ref or not PROJECT_REF.match(ref):
        fail('the target reference is missing or is not a project reference (20 lower-case letters); give --ref or --ref-file')
        return None
    return ref


def check_target(ref, record, first=False):
    """Rule V-1: the target is the finance project recorded by plan 11-01 and none of the three forbidden projects."""
    digest = ref_hash(ref)
    if ref == PRODUCTION_REF:
        fail('the target is the production project: no plan of this phase reads or writes it (rule V-1)')
    if ref == MEDICAL_REF:
        fail('the target is the medical project: no plan of this phase reads or writes it (rule V-1)')
    if digest.startswith(LEGAL_REF_SHA8):
        fail('the target is the legal project (sha256 prefix aa0159ea): no plan of this phase reads or writes it (rule V-1)')
    if first:
        return digest
    said = plain(value(record, 'finance reference sha256 prefix'))
    if not re.fullmatch(r'[0-9a-f]{8,64}', said or ''):
        fail(f'{record}: "finance reference sha256 prefix" is not 8 to 64 hexadecimal characters')
    elif not digest.startswith(said):
        fail(f'the target is not the finance project recorded by plan 11-01 (its sha256 prefix is {digest[:8]}, the record reads {said[:8]}) (rule V-1)')
    return digest


def json_file(path):
    try:
        return json.loads(text(path) or 'null')
    except ValueError:
        fail(path + ' is not JSON')
        return None


def walk(node):
    """Every dict inside a JSON value."""
    if isinstance(node, dict):
        yield node
        for child in node.values():
            yield from walk(child)
    elif isinstance(node, list):
        for child in node:
            yield from walk(child)


def cmd_target(args):
    """Rule V-1, before a call to the Management API or the deployment: the target reference by value and by hash.

    `--first` (plan 11-01, before the record line exists) checks the three forbidden references only. `--projects` reads a
    saved project list of the Management API: production is not listed, the finance project is listed as healthy in
    eu-west-1, and every other listed project is the medical or the legal one. `--operations` reads operations files:
    no plain reference stands in them. The reference itself is never printed."""
    ref = read_ref(args)
    if not ref:
        return
    digest = check_target(ref, args.record, args.first)
    if args.projects:
        listed = [node for node in walk(json_file(args.projects)) if PROJECT_REF.match(str(node.get('id') or node.get('ref') or '')) and ('region' in node or 'status' in node)]
        refs = {str(node.get('id') or node.get('ref')): node for node in listed}
        if not refs:
            fail(f'{args.projects}: the saved answer lists no project')
        if PRODUCTION_REF in refs:
            fail('the token lists the production project: it is too wide (rule GS-2; record "waiting for the owner: token too wide")')
        mine = refs.get(ref)
        if mine is None:
            fail(f'{args.projects}: the saved answer does not list the finance project')
        else:
            if mine.get('status') != 'ACTIVE_HEALTHY':
                fail(f'the finance project reads status {mine.get("status")!r}, ACTIVE_HEALTHY expected (GS-2)')
            if mine.get('region') != 'eu-west-1':
                fail(f'the finance project reads region {mine.get("region")!r}, eu-west-1 expected (GS-2)')
            if mine.get('name') != SUPABASE_PROJECT:
                fail(f'the finance project is named {mine.get("name")!r}, {SUPABASE_PROJECT} expected (GS-1)')
        for other in sorted(refs):
            if other not in (ref, MEDICAL_REF) and not ref_hash(other).startswith(LEGAL_REF_SHA8):
                fail(f'the token lists a project that is none of medical, legal and finance (sha256 prefix {ref_hash(other)[:8]}) (rule GS-2; record "waiting for the owner: token too wide")')
    for path in args.operations or []:
        body = text(path)
        for plain_ref, name in ((PRODUCTION_REF, 'production'), (MEDICAL_REF, 'medical'), (ref, 'finance')):
            if plain_ref in body:
                fail(f'{path}: the plain reference of the {name} project stands in the file; a reference is written as its sha256 prefix (rule V-9)')
    if not FAILS:
        print(f'target ok sha256 prefix {digest[:8]}')


def fact(found, record, name, keys):
    """One fact of a saved project answer: the value of the first of `keys` found anywhere in it, else the owner's
    confirmation line `owner confirmed <name>: <value>` of the record (rule GS-3: a field the route does not return)."""
    for node in walk(found):
        for key in keys:
            if key in node:
                return node[key], 'answer'
    said = value(record, 'owner confirmed ' + name, need=False) if record and os.path.isfile(record) else None
    if said is not None:
        # only the provenance at the end of the line is taken off: the registered build command itself holds ` [ `
        return re.sub(r'\s\[[^\[\]]*\]\s*$', '', said).strip().strip('`').strip(), 'owner'
    fail(f'the saved answer carries none of {", ".join(keys)}, and the record has no line "owner confirmed {name}: <value>" (rule GS-3)')
    return None, None


def deployments_of(path):
    """The deployments of a saved deployment list answer: (branch, commit, target, state, created in ms, aliases)."""
    found = json_file(path)
    listed = found if isinstance(found, list) else next((node[key] for node in walk(found) for key in ('deployments', 'items') if isinstance(node.get(key), list)), None)
    if listed is None:
        fail(f'{path}: the saved answer holds no deployment list')
        return None
    out = []
    for one in listed:
        if not isinstance(one, dict):
            continue
        meta = one.get('meta') if isinstance(one.get('meta'), dict) else {}
        source = one.get('gitSource') if isinstance(one.get('gitSource'), dict) else {}
        out.append({'branch': meta.get('githubCommitRef') or source.get('ref') or one.get('branch') or one.get('ref'),
                    'sha': meta.get('githubCommitSha') or source.get('sha') or one.get('sha') or one.get('commit'),
                    'target': one.get('target'), 'state': one.get('readyState') or one.get('state'),
                    'created': one.get('createdAt') or one.get('created'), 'id': one.get('uid') or one.get('id'),
                    'aliases': [str(name) for key in ('alias', 'aliases') for name in (one.get(key) if isinstance(one.get(key), list) else [])],
                    'assigned': one.get('aliasAssigned')})
    return out


def minute_ms(minute):
    from datetime import datetime, timezone
    return datetime.strptime(minute, '%Y-%m-%dT%H:%M').replace(tzinfo=timezone.utc).timestamp() * 1000


ATTEMPT = r'(?:earlier attempt \(' + ISO_MINUTE + r'\): )?'
FAILED_BUILD = ('ERROR', 'CANCELED')


def failed_builds(deployments, body, deploy, starts):
    """Rule GS-8: the failed release builds of a saved deployment list. A production build of the deploy commit on the
    release branch that ended ERROR or CANCELED may stand in the list when the record names it (`release build failed:
    <deployment id> <state> <UTC time>`, also behind `earlier attempt (<UTC time>): `), it carries no alias, and it was
    not created before the owner's first word. Returns the deployments that are such builds."""
    said = re.findall(LINE + ATTEMPT + r'release build failed: (\S+) (ERROR|CANCELED) ' + ISO_MINUTE, body, re.M)
    found = [one for one in deployments if one['branch'] == RELEASE_BRANCH and one['sha'] == deploy and one['state'] in FAILED_BUILD]
    for one in found:
        if (str(one['id']), one['state']) not in said:
            fail(f'the failed build {one["id"]} ({one["state"]}) of the release commit has no record line "release build failed: {one["id"]} {one["state"]} <UTC time>" (GS-8)')
        if one['assigned'] or one['aliases']:
            fail(f'the failed build {one["id"]} carries an alias ({", ".join(one["aliases"][:3]) or "aliasAssigned"}): a failed build serves no address (GS-8)')
        if starts and isinstance(one['created'], (int, float)) and one['created'] < minute_ms(min(starts)):
            fail(f'the failed build {one["id"]} was created before the owner\'s first word of {min(starts)} (rule V-7)')
    if len(said) != len(found):
        fail(f'the record names {len(said)} failed release build(s), the saved deployment list holds {len(found)} (GS-8)')
    return found


def cmd_vercel_state(args):
    """Rules GS-3 and GS-8 (11-CONTEXT A-01), from saved, unedited connector answers.

    Stage `created` (plan 11-01): previews off, the Ignored Build Step set, no git link, no deployment.
    Stage `linked` (plan 11-04, after the owner's link, before the push): git link with the production branch, previews
    off, still no deployment. Stage `released` (after the push): every deployment comes from the release branch at the
    deploy commit, one of them is a READY production deployment, and none was created before the owner's word.

    `previewDeploymentsDisabled` is read from the saved project answer or from a saved answer given with `--settings`
    (the answer of the call that set the field; a `--settings` file that does not exist is passed over); no dashboard
    page is known to show it, so no line confirms it. The
    Ignored Build Step is recorded, never relied on (`vercel.json` overrides it), and is read at stage `created` only.
    A failed release build (rule GS-8) may stand in the list of stages `linked` and `released` when the record names it."""
    project = json_file(args.project)
    if project is None:
        return
    record = args.record
    body = text(record) if os.path.isfile(record) else ''
    answers = [project] + [json_file(path) for path in args.settings or [] if os.path.isfile(path)]
    previews = next((node['previewDeploymentsDisabled'] for one in answers for node in walk(one) if 'previewDeploymentsDisabled' in node), None)
    if previews is None:
        fail('no saved answer carries previewDeploymentsDisabled: neither the project read nor a --settings answer (the saved answer of the call that set it); the field has no dashboard page and is not confirmed by a line (GS-3)')
    elif str(previews).lower() != 'true':
        fail(f'preview deployments are not disabled (the saved answer reads {previews!r}) (GS-3)')
    if args.stage == 'created':
        rule, how = fact(project, record, 'ignored build step', ['commandForIgnoringBuildStep'])
        if rule is not None and ' '.join(str(rule).split()) != BUILD_RULE:
            fail(f'the Ignored Build Step is not the registered command (read from the {how}) (GS-3)')
    names = [str(node.get('name')) for node in walk(project) if 'name' in node]
    if VERCEL_PROJECT not in names:
        fail(f'{args.project}: the saved answer does not name the project {VERCEL_PROJECT}')
    link = next((node['link'] for node in walk(project) if 'link' in node), 'absent')
    deployments = deployments_of(args.deployments)
    if deployments is None:
        return
    deploy = plain(value(record, 'deploy commit', need=False) or '') if body else ''
    starts = re.findall(LINE + ATTEMPT + r'owner started OS-04-1: (' + ISO_MINUTE + ')', body, re.M)
    failed = failed_builds(deployments, body, deploy, starts) if args.stage != 'created' else []
    if args.stage in ('created', 'linked'):
        early = [one for one in deployments if one not in failed]
        if early:
            said = '; '.join(f'{one["branch"]} {one["state"]} {one["target"]}' for one in early[:5])
            fail(f'{len(early)} deployment(s) exist before the release: {said} (rule GS-3; record the stop "deployment before the release")')
    if args.stage == 'created':
        if isinstance(link, dict) and link:
            fail('the project has a git link; plan 11-01 creates it without one (GS-3)')
        confirmed = value(record, 'owner confirmed git link', need=False) if os.path.isfile(record) else None
        if confirmed is not None and plain(confirmed) != 'none':
            fail(f'{record}: "owner confirmed git link" reads "{plain(confirmed)}"; no link exists before plan 11-04 (GS-3)')
    else:
        branch = link.get('productionBranch') if isinstance(link, dict) else None
        if branch is None:
            branch = plain(value(record, 'owner confirmed production branch'))
            if not isinstance(link, dict) or not link:
                linked = plain(value(record, 'owner confirmed git link'))
                if not linked.endswith('/myRAG'):
                    fail(f'{record}: "owner confirmed git link: {linked[:40]}" does not name the repository myRAG (GS-8)')
        elif not str(link.get('repo') or '').endswith('myRAG'):
            fail(f'the git link names the repository {link.get("repo")!r}, myRAG expected (GS-8)')
        if branch != RELEASE_BRANCH:
            fail(f'the production branch reads {branch!r}, {RELEASE_BRANCH} expected (GS-8)')
    if args.stage == 'released':
        if not re.fullmatch(r'[0-9a-f]{40}', deploy or ''):
            fail(f'{record}: "deploy commit" is not a full commit hash')
        if not deployments:
            fail('no deployment exists after the release push (GS-8)')
        started = re.findall(LINE + r'owner started OS-04-1: (' + ISO_MINUTE + ')', body, re.M)
        ready = 0
        for one in deployments:
            if one in failed:
                continue
            if one['branch'] != RELEASE_BRANCH or one['sha'] != deploy:
                fail(f'a deployment comes from branch {one["branch"]!r} at {str(one["sha"])[:12]} (state {one["state"]}, target {one["target"]}): not the release commit (rule GS-8; record the stop "deployment from another branch")')
            elif one['target'] == 'production' and one['state'] == 'READY':
                ready += 1
            if started and isinstance(one['created'], (int, float)) and one['created'] < minute_ms(started[-1]):
                fail(f'a deployment was created before the owner\'s word of {started[-1]} (rule V-7)')
        if deployments and not ready:
            fail('no READY production deployment of the release commit (rule GS-8; record the stop "deployment not READY")')
        if any(not isinstance(one['created'], (int, float)) for one in deployments):
            print('note: a deployment carries no creation time; its order against the owner\'s word is not read')
    print(f'stage {args.stage}: {len(deployments)} deployment(s), {len(failed)} of them recorded failed release build(s)')


IGNORE_LABEL = 'vercel.json ignoreCommand at the deploy commit'
IGNORE_FORMS = ('fixed exit 1', 'script keyed on SITE_RELEASE_BRANCH')


def cmd_ignore_command(args):
    """Rule GS-8 (11-CONTEXT A-15): the form of `ignoreCommand` in `vercel.json` at the deploy commit, against the record
    line. `fixed exit 1`: the command is `exit 1`. `script keyed on SITE_RELEASE_BRANCH`: the command, or a script
    file of that commit it names, reads the variable. Any other form (or no `ignoreCommand`) fails."""
    commit = plain(value(args.record, 'deploy commit'))
    if not re.fullmatch(r'[0-9a-f]{40}', commit or ''):
        fail(f'{args.record}: "deploy commit" is not a full commit hash')
        return
    code, body = git('show', f'{commit}:vercel.json')
    try:
        found = json.loads(body) if code == 0 else None
    except ValueError:
        found = None
    if not isinstance(found, dict):
        fail(f'vercel.json cannot be read as JSON at the deploy commit {commit[:12]}')
        return
    command = found.get('ignoreCommand')
    form = 'none'
    if isinstance(command, str) and ' '.join(command.split()) == 'exit 1':
        form = IGNORE_FORMS[0]
    elif isinstance(command, str):
        texts = [command]
        for name in re.findall(r'[\w./-]+\.(?:sh|mjs|cjs|js|ts)\b', command):
            code, script = git('show', f'{commit}:{name[2:] if name.startswith("./") else name}')
            if code == 0:
                texts.append(script)
        form = IGNORE_FORMS[1] if any('SITE_RELEASE_BRANCH' in one for one in texts) else 'another form'
    if form not in IGNORE_FORMS:
        fail(f'vercel.json at the deploy commit carries {form} of ignoreCommand: neither `exit 1` nor a script keyed on SITE_RELEASE_BRANCH (record the stop "vercel.json ignoreCommand")')
        return
    said = plain(value(args.record, IGNORE_LABEL) or '')
    if said != form:
        fail(f'{args.record}: "{IGNORE_LABEL}: {said[:60]}" differs from the form read at the deploy commit: {form}')
    print(f'{IGNORE_LABEL}: {form}')


def cmd_env_names(args):
    """Rules GS-3 and GS-8: the variables of `rag-fin` against the registered table, from a saved names-only answer.

    Every name the stage needs is present on Production (and has its registered type and, where the saved answer shows a
    value, its registered value); every name the baseline must not carry is absent; and no other name is set (stage
    `11-01`: the names of plan 11-01 only; stage `11-04`: those and the names of plan 11-04)."""
    site = site_variables()
    found = json_file(args.env)
    listed = found if isinstance(found, list) else next((node[key] for node in walk(found) for key in ('envs', 'env', 'variables') if isinstance(node.get(key), list)), None)
    if listed is None:
        fail(f'{args.env}: the saved answer holds no variable list')
        return
    have = {}
    for one in listed:
        if isinstance(one, dict) and one.get('key'):
            targets = one.get('target') if isinstance(one.get('target'), list) else [one.get('target')]
            have.setdefault(one['key'], []).append((set(str(t) for t in targets if t), one.get('type'), one.get('value')))
    stages = ('11-01',) if args.stage == '11-01' else ('11-01', '11-04')
    primary = primary_language(args.decision_file) if args.stage == '11-04' else None
    for one in site['variables']:
        if one.get('plan') not in stages:
            continue
        name, entries = one['name'], have.get(one['name'], [])
        if not entries:
            if not one.get('optional'):
                fail(f'{args.env}: the variable {name} is missing (record "waiting for the owner: Vercel variable {name}" when the owner sets it)')
            continue
        targets = set().union(*(found_targets for found_targets, _, _ in entries))
        if 'production' not in targets or (one.get('preview', True) and 'preview' not in targets):
            fail(f'{args.env}: {name} is not on Production' + (' and Preview' if one.get('preview', True) else ''))
        kinds = {str(kind) for _, kind, _ in entries}
        if one.get('kind') == 'secret' and not kinds <= {'sensitive'}:
            fail(f'{args.env}: {name} is a secret and is not stored as Sensitive')
        if one.get('kind') == 'secret' and 'development' in targets:
            fail(f'{args.env}: the secret {name} is on Development')
        wanted = one.get('value') if one.get('kind') == 'fixed' else (primary if one.get('kind') == 'decision' else None)
        for _, _, said in entries:
            if wanted is not None and isinstance(said, str) and said and said != wanted and one.get('kind') != 'secret':
                fail(f'{args.env}: {name} reads another value than the registered {wanted}')
    for name in site['absent']:
        if name in have:
            fail(f'{args.env}: the variable {name} is set; the baseline deployment does not carry it (GS-8)')
    # The set is exact: a name the registered table does not list for this stage is not on the project
    # (a provider key belongs to plan 11-04, not to plan 11-01).
    known = {one['name'] for one in site['variables'] if one.get('plan') in stages} | set(site['absent'])
    for name in sorted(set(have) - known):
        fail(f'{args.env}: the variable {name} is set and configs/site-variables.json does not list it for stage {args.stage} (record "waiting for the owner: Vercel variable {name}" until it is removed)')
    print(f'{len(have)} variable names read')


def check_legal_finished(record):
    """Rule GS-7 (11-CONTEXT A-02, A-16): Legal's first deployment is finished. True when `10-04-SUMMARY.md` stands on
    `origin/main` or `origin/exec/10-04` as last fetched, or the site record of plan 11-04 carries the line its session
    wrote from the orchestrator's relay."""
    names = ('.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-04-SUMMARY.md', '.planning/phases/10-legal-domain-site/10-04-SUMMARY.md')
    for branch in ('main', 'exec/10-04'):
        for name in names:
            if git('cat-file', '-e', f'refs/remotes/origin/{branch}:{name}')[0] == 0:
                return f'10-04-SUMMARY.md on origin/{branch}'
    body = text(record) if os.path.isfile(record) else ''
    said = re.findall(LINE + r'legal first deployment finished: (' + ISO_MINUTE + r')\S*, relayed by the orchestrator', body, re.M)
    if said:
        return f'relayed by the orchestrator at {said[-1]}'
    fail(f'Legal\'s first deployment is not recorded as finished: no 10-04-SUMMARY.md on origin/main or origin/exec/10-04 as last fetched, and no line "legal first deployment finished: <UTC time>, relayed by the orchestrator" in {record} (rule GS-7); the release push waits')
    return None


def cmd_legal_finished(args):
    found = check_legal_finished(args.record)
    if found:
        print('legal first deployment finished: ' + found)


FOLDED = r'030[1-9]|031\d|0320|035[1-9]|040[1-9]|041[0-3]|042[0-5]|044[0-2]|047[1-3]|050[12]|053[1-7]|060[1-3]|065[1-4]|070[1-7]'
FOLDED_MIGRATION = re.compile(r'^supabase/migrations/(' + FOLDED + r')_[a-z0-9_]+(\.(single|multi)-tenant)?\.sql$')


def apply_counts(commit):
    """Rule GS-4: the calls of the first pass and of the re-apply, counted from the tree of the schema commit.

    The multi-tenant list is every `supabase/migrations/*.sql` that is not a single-tenant file (the rule of
    `scripts/setup-database.sh --list-migrations multi-tenant`); the folded set is the pattern of
    `tests/rag-db/schema-equality.test.mts`, which must still stand in that file at the schema commit."""
    code, out = git('ls-tree', '-r', '--name-only', commit, 'supabase/migrations/')
    if code != 0 or not out:
        fail(f'the schema commit {commit[:12]} is not in this repository or holds no migration')
        return None
    listed = [name for name in out.splitlines() if re.fullmatch(r'supabase/migrations/[^/]+\.sql', name) and not name.endswith('.single-tenant.sql')]
    code, test = git('show', f'{commit}:tests/rag-db/schema-equality.test.mts')
    if code != 0 or FOLDED not in test:
        fail(f'the folded-migration pattern of tests/rag-db/schema-equality.test.mts at {commit[:12]} is not the one registered in this helper: the pattern is changed here by a new commit before the run (rule V-4)')
        return None
    unfolded = [name for name in listed if not FOLDED_MIGRATION.match(name)]
    if not any(name.startswith('supabase/migrations/0410_') for name in listed):
        fail('the schema commit holds no migration 0410, whose closing run both passes need')
    return {'listed': len(listed), 'not folded': len(unfolded), 'first-apply calls': len(unfolded) + 2, 're-apply calls': len(unfolded) + 1}


def check_schema_pair(record, stage):
    """Rule GS-6 (11-CONTEXT D-13): the commit whose `supabase/` files were applied is the commit that is deployed."""
    schema, deploy = plain(value(record, 'schema commit')), plain(value(record, 'deploy commit'))
    if not re.fullmatch(r'[0-9a-f]{40}', schema or '') or not re.fullmatch(r'[0-9a-f]{40}', deploy or ''):
        fail(f'{record}: "schema commit" and "deploy commit" are full commit hashes (40 hexadecimal characters)')
        return None, None
    if schema != deploy:
        code, names = git('diff', '--name-only', schema, deploy, '--', 'supabase/')
        differing = names.splitlines() if code == 0 else None
        said = 'they cannot both be read in this repository' if differing is None else f'{len(differing)} path(s) under supabase/ differ' + (f', e.g. {differing[0]}' if differing else '')
        fail(f'the deploy commit is not the schema commit ({said}): the site runs the commit its schema came from; the record lists the paths and the plan stops (GS-6)')
    if stage == 'before-push':
        code, committed = git('show', 'HEAD:' + record)
        if code != 0 or f'schema commit: {schema}' not in committed.replace('`', '') or f'deploy commit: {deploy}' not in committed.replace('`', ''):
            fail(f'{record}: the pair is not committed (HEAD does not hold both lines): the pair is committed before the push (GS-6)')
        placeholder = remote_ref(RELEASE_BRANCH)
        if not placeholder:
            fail(f'no remote-tracking ref origin/{RELEASE_BRANCH}: the placeholder branch of plan 11-01 is fetched first')
        elif placeholder != deploy and not is_ancestor(placeholder, deploy):
            fail(f'origin/{RELEASE_BRANCH} is not an ancestor of the deploy commit: the release push would not be a fast-forward')
    if stage == 'after-push' and remote_ref(RELEASE_BRANCH) != deploy:
        fail(f'origin/{RELEASE_BRANCH} as last pushed or fetched is not the deploy commit (GS-6)')
    return schema, deploy


def cmd_schema_pair(args):
    """Rules GS-4 and GS-6. `--stage applied` (after the schema): the applied-migration counts of the registered query
    `migrations` equal the counts computed at the schema commit. `--stage before-push` and `after-push`: the D-13 pair."""
    if args.stage == 'applied':
        schema = plain(value(args.record, 'schema commit'))
        if not re.fullmatch(r'[0-9a-f]{40}', schema or ''):
            fail(f'{args.record}: "schema commit" is a full commit hash')
            return
    else:
        schema, _ = check_schema_pair(args.record, args.stage)
        if not schema:
            return
    counts = apply_counts(schema)
    if not counts:
        return
    for label in ('first-apply calls', 're-apply calls'):
        if integer(args.record, label) != counts[label]:
            fail(f'{args.record}: "{label}" differs from the {counts[label]} computed at the schema commit (GS-4)')
    if args.request or args.response or args.stage == 'applied':
        _, got = sql_rows('migrations', args.request or '', args.response or '')
        row = got[0] if len(got) == 1 else {}
        if number(row.get('applied')) != counts['first-apply calls'] or number(row.get('finance_named')) != counts['first-apply calls']:
            fail(f'the database records {row.get("applied")!r} migrations, {row.get("finance_named")!r} of them named finance_*; {counts["first-apply calls"]} of each are expected (GS-4)')
    print('; '.join(f'{name}: {amount}' for name, amount in counts.items()))


def normal_signature(signature):
    return re.sub(r'\s+', ' ', re.sub(r'\s*,\s*', ',', str(signature).lower().replace('"', '').replace('public.', ''))).strip()


def cmd_grants(args):
    """Rule GS-5: every function a client role may execute is on the allow-list of the repository's own grant tests at
    the schema commit, with its `anon` flag (registered query `client-executable`)."""
    schema = plain(value(args.record, 'schema commit'))
    code, source = git('show', f'{schema}:tests/helpers/security-definer-allow-list.ts')
    allow = dict(re.findall(r"^\s*'([^']+)':\s*\{\s*anon:\s*(true|false)", source if code == 0 else '', re.M))
    if code != 0 or not allow:
        fail(f'the allow-list of tests/helpers/security-definer-allow-list.ts cannot be read at the schema commit {str(schema)[:12]}')
        return
    _, got = sql_rows('client-executable', args.request, args.response)
    unexpected = []
    for row in got:
        key = normal_signature(row.get('signature'))
        if key not in allow or (row.get('anon') is True and allow[key] != 'true'):
            unexpected.append(key)
    if not got:
        fail(f'{args.response}: the read query returned no function: the allow-listed functions must be among its rows (no positive control)')
    for key in unexpected[:10]:
        fail(f'client-executable function outside the allow-list, or executable by anon without its flag: {key} (GS-5)')
    if integer(args.record, 'client-executable functions') != len(got):
        fail(f'{args.record}: "client-executable functions" differs from the {len(got)} rows of the saved answer')
    if integer(args.record, 'unexpected client-executable functions') != len(unexpected):
        fail(f'{args.record}: "unexpected client-executable functions" differs from the recomputed {len(unexpected)}')


def cmd_auth_urls(args):
    """Rule GS-9: the saved answer of the auth configuration read names the public address as Site URL and among the redirect URLs.

    When the token cannot read the Auth configuration there is no such answer (the file is absent, or it carries no
    `site_url`): the reading is then the two lines of `--record`, `write W-04-1: not made (token lacks the permission)`
    and the owner's confirmation `owner confirmed auth URLs: <the public address> [owner <UTC time>, words "..."]`."""
    found = json_file(args.response) if os.path.isfile(args.response) else None
    if not any('site_url' in node for node in walk(found)):
        if not args.record:
            fail(f'{args.response}: no saved answer with `site_url`; the fallback needs --record <site record> (GS-9)')
            return
        body = text(args.record)
        if not has_line(body, r'write W-04-1: not made \(' + re.escape(REFUSED_WRITE) + r'\)'):
            fail(f'{args.response} holds no readable Auth configuration, and {args.record} has no line "write W-04-1: not made ({REFUSED_WRITE})": the owner\'s confirmation stands in only when the token cannot read the configuration (GS-9)')
        said = value(args.record, 'owner confirmed auth URLs', need=False)
        if said is None or plain(said) != SITE_URL or ' [' not in said:
            fail(f'{args.record}: no line "owner confirmed auth URLs: {SITE_URL} [owner <UTC time>, words "..."]" (GS-9; the owner set the Site URL and the redirect URLs in the dashboard)')
        else:
            print('auth URLs: confirmed by the owner (the token cannot read the Auth configuration)')
        return
    site = next((node['site_url'] for node in walk(found) if 'site_url' in node), None)
    allow = next((node['uri_allow_list'] for node in walk(found) if 'uri_allow_list' in node), None)
    listed = [one.strip() for one in (allow.split(',') if isinstance(allow, str) else (allow or []))]
    if str(site).rstrip('/') != SITE_URL:
        fail(f'the Site URL reads {site!r}, {SITE_URL} expected (GS-9)')
    if SITE_URL + '/**' not in listed:
        fail(f'the redirect URLs do not hold {SITE_URL}/** (GS-9)')
    if not any(re.fullmatch(r'https://[a-z0-9-]+\.vercel\.app/\*\*', one) for one in listed):
        fail('the redirect URLs hold no entry for the project\'s own .vercel.app host (GS-9)')


# ---------------------------------------------------------------- group G5: corpus of plan 11-02


def group_stratum(group_rows):
    kinds = sorted({row['doc_kind'] for row in group_rows}, key=lambda kind: (-sum(1 for row in group_rows if row['doc_kind'] == kind), kind))
    return '+'.join(sorted({row['language'] for row in group_rows})) + ' ' + kinds[0]


def cmd_split_check(args):
    """Rule G5-11: groups, splits and strata of the manifest, recomputed."""
    manifest = manifest_rows(args.manifest)
    if not manifest:
        return
    splits = group_splits(manifest)
    for column in ('sha256_md', 'md_path'):
        if len({row[column] for row in manifest}) != len(manifest):
            fail(f'the manifest holds the same {column} twice')
    bad = sorted({row['language'] for row in manifest} - set(LANGS)) + sorted({row['doc_kind'] for row in manifest} - set(DOC_KINDS))
    if bad:
        fail(f'the manifest holds a language or document kind outside the registered lists: {", ".join(bad)}')
    groups = {}
    for row in manifest:
        groups.setdefault(row['group_id'], []).append(row)
    sizes = {name: sum(1 for found in splits.values() if found == {name}) for name in ('train', 'dev', 'test')}
    problems = []
    share = {name: sizes[name] / len(groups) for name in sizes}
    if not 0.50 <= share['train'] <= 0.70 or not 0.12 <= share['dev'] <= 0.28 or not 0.12 <= share['test'] <= 0.28:
        problems.append(f'group shares train {share["train"]:.2f}, dev {share["dev"]:.2f}, test {share["test"]:.2f} are outside 0.50 to 0.70 and 0.12 to 0.28')
    strata = {}
    for group, found in groups.items():
        strata.setdefault(group_stratum(found), {'train': 0, 'dev': 0, 'test': 0})[next(iter(splits[group]))] += 1
    for name in sorted(strata):
        held = strata[name]
        print(f'stratum {name}: {held["train"]}/{held["dev"]}/{held["test"]}')
        if sum(held.values()) >= 5 and not all(held.values()):
            problems.append(f'stratum {name} has {sum(held.values())} groups and an empty split ({held["train"]}/{held["dev"]}/{held["test"]})')
    for name in ('train', 'dev', 'test'):
        if integer(args.record, 'groups ' + name) != sizes[name]:
            fail(f'{args.record}: "groups {name}" differs from the manifest, which gives {sizes[name]}')
    # Lineages (D-31): every row names its document; the ranks of one lineage run from 1 without a gap or a repeat,
    # and its rows are one document (one name key, one fiscal year).
    several = 0
    for (group, language, key), found in sorted(lineages(manifest).items()):
        ranks = sorted(row['version_rank'].strip() for row in found)
        if not key.strip():
            problems.append(f'a row of group {group} has no source_key: its lineage cannot be read')
        elif ranks != [str(n) for n in range(1, len(found) + 1)]:
            problems.append(f'lineage {key} ({language}) has the version ranks {", ".join(ranks)}: 1 to {len(found)} expected, each once')
        elif len({(row['name_key'], row['fiscal_year']) for row in found}) != 1:
            problems.append(f'lineage {key} ({language}) holds rows of more than one name key or fiscal year')
        several += len(found) > 1
    print(f'lineages with more than one version: {several}')
    reading_agrees(args.record, 'G5-11', problems)
    if problems:
        fail('G5-11 reads FAIL: plan 11-02 does not close on it (rule V-8, exit D)')


def cmd_pairing(args):
    """Rule G5-11 (11-CONTEXT D-20, A-04): official language versions of one document share a pair key, a group and so a split."""
    manifest = manifest_rows(args.manifest)
    pairs = {}
    for row in manifest:
        if row['pair_key']:
            pairs.setdefault(row['pair_key'], []).append(row)
    by_languages = {}
    for key, found in sorted(pairs.items()):
        languages = sorted({row['language'] for row in found})
        if len(found) < 2 or len(languages) < 2:
            fail(f'pair key {key} stands on {len(found)} row(s) in {len(languages)} language(s): a pair is two official language versions')
        if len({row['group_id'] for row in found}) != 1:
            fail(f'pair key {key}: its versions are in different groups, so they can fall into different splits (G5-11)')
        by_languages['-'.join(languages)] = by_languages.get('-'.join(languages), 0) + 1
    if integer(args.record, 'paired documents') != len(pairs):
        fail(f'{args.record}: "paired documents" differs from the {len(pairs)} pair keys of the manifest')
    for name, amount in sorted(by_languages.items()):
        print(f'pairs {name}: {amount}')
        if integer(args.record, 'pairs ' + name) != amount:
            fail(f'{args.record}: "pairs {name}" differs from the manifest, which gives {amount}')


SIZE_STOP = 20_000_000
GROUP_FLOOR = 8


def cmd_lang_shares(args):
    """Rule G5-12 (11-CONTEXT D-22, A-05, D-17): tokens and documents per language, the 20% reading and the group floors."""
    manifest = manifest_rows(args.manifest)
    if not manifest:
        return
    splits = group_splits(manifest)
    total_tokens = sum(int(row['tokens'] or 0) for row in manifest)
    if integer(args.record, 'corpus tokens') != total_tokens:
        fail(f'{args.record}: "corpus tokens" differs from the manifest, which gives {total_tokens}')
    if total_tokens > SIZE_STOP:
        fail(f'the corpus holds {total_tokens} tokens, above 20 M: the plan stops after the manifest and reports (record "waiting for the owner: corpus above 20 M tokens (D-22)")')
    decided = text(args.decision_file) if os.path.isfile(args.decision_file) else ''
    # Decision 9 (b) is a wait; the owner's later answer is a line `decision 9: ...` of the record itself (rule G5-12).
    nine = decision_answer(text(args.record), '9') or decision_answer(decided, '9') or ''
    low = []
    for code in LANGS:
        mine = [row for row in manifest if row['language'] == code]
        tokens = sum(int(row['tokens'] or 0) for row in mine)
        for label, amount in (('documents ' + code, len(mine)), ('tokens ' + code, tokens)):
            if integer(args.record, label) != amount:
                fail(f'{args.record}: "{label}" differs from the manifest, which gives {amount}')
        if len(mine) / len(manifest) <= 0.20:
            low.append(code)
        thin = False
        for name in ('train', 'dev', 'test'):
            held = len({row['group_id'] for row in mine if splits.get(row['group_id']) == {name}})
            if integer(args.record, f'groups {code} {name}') != held:
                fail(f'{args.record}: "groups {code} {name}" differs from the manifest, which gives {held}')
            thin = thin or (name != 'train' and held < args.group_floor)
        by_decision = has_line(text(args.record), r'language ' + code + r': thin \(owner decision 9\)')
        accepted = has_line(text(args.record), r'language ' + code + r': thin \(owner accepted ' + ISO_MINUTE + r'\)')
        if thin and by_decision and not (code == 'zh' and answer_reads(nine, ['a', 'c'])):
            fail(f'{args.record}: "language {code}: thin (owner decision 9)" stands, and decision 9 does not read (a) or (c) for Chinese')
        elif thin and not by_decision and not accepted:
            fail(f'language {code} has fewer than {args.group_floor} groups in DEV or in TEST: it is reported to the owner before the split is written (record "waiting for the owner: language {code} below the group floor (D-17)"; afterwards "language {code}: thin (owner accepted <UTC time>)")')
        elif not thin and (by_decision or accepted):
            fail(f'{args.record}: language {code} is recorded as thin, and the manifest gives it at least {args.group_floor} groups in DEV and in TEST')
    wanted = ', '.join(low) if low else 'none'
    if plain(value(args.record, 'languages at or below 20% of documents')) != wanted:
        fail(f'{args.record}: "languages at or below 20% of documents" differs from the manifest, which gives "{wanted}"')
    print(f'corpus tokens: {total_tokens}; languages at or below 20% of documents: {wanted}')


FENCE = re.compile(r'^ {0,3}(```|~~~)')
SEPARATOR = re.compile(r'^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$')


def md_tables(lines):
    """Tables of a Markdown text by the product's own rule (`src/lib/rag/ingest/chunkers/markdown-tables.ts`,
    `splitTableBlocks`): (tables with a header row and a separator row, runs of pipe rows without a header)."""
    is_separator = lambda line: '|' in line and SEPARATOR.match(line) is not None
    with_header = without_header = 0
    fence, i = None, 0
    while i < len(lines):
        line = lines[i]
        marker = FENCE.match(line)
        if marker:
            fence = marker.group(1) if fence is None else (None if fence == marker.group(1) else fence)
            i += 1
            continue
        if fence is not None:
            i += 1
            continue
        if '|' in line and not is_separator(line) and i + 1 < len(lines) and is_separator(lines[i + 1]):
            with_header += 1
            i += 2
            while i < len(lines) and lines[i].strip() != '' and '|' in lines[i]:
                i += 1
            continue
        if line.strip().startswith('|'):
            without_header += 1
            while i < len(lines) and lines[i].strip().startswith('|'):
                i += 1
            continue
        i += 1
    return with_header, without_header


def cmd_md_tables(args):
    """Rule G5-13 (11-CONTEXT A-06): every Markdown file of the manifest is the hashed file, and its tables, counted by the
    product's own rule, are the counts the manifest carries."""
    manifest = manifest_rows(args.manifest)
    kept = bare = 0
    for row in manifest:
        path = os.path.join(args.root, row['md_path'])
        if not os.path.isfile(path):
            fail(f'missing file: {path} (restore or rebuild the corpus first, then compare)')
            continue
        with open(path, 'rb') as handle:
            raw = handle.read()
        if hashlib.sha256(raw).hexdigest() != row['sha256_md']:
            fail(f'{row["md_path"]}: the file is not the one the manifest hashes')
            continue
        found = md_tables(raw.decode('utf-8', errors='replace').splitlines())
        if (str(found[0]), str(found[1])) != (row['tables'].strip(), row['tables_no_header'].strip()):
            fail(f'{row["md_path"]}: the manifest counts {row["tables"]} tables and {row["tables_no_header"]} without a header; the product\'s rule finds {found[0]} and {found[1]}')
        kept, bare = kept + found[0], bare + found[1]
    if not manifest:
        return
    if integer(args.record, 'tables kept') != kept or integer(args.record, 'tables without a header row') != bare:
        fail(f'{args.record}: "tables kept" or "tables without a header row" differs from the files, which give {kept} and {bare}')
    print(f'tables kept: {kept}; tables without a header row: {bare}; files: {len(manifest)}')


# ---------------------------------------------------------------- groups G1 and G4: cells and readings


def cmd_exp1_cells(args):
    """Rule G1-1: questions asked and kept per cell, recomputed from the question file, with the floors' readings."""
    questions = rows(args.questions)
    asked, kept = {}, {}
    for one in questions:
        answerable, cell = one.get('answerable'), str(one.get('cell'))
        if answerable is True:
            good = cell in CELLS and cell == f'{one.get("question_language")}->{one.get("passage_language")}'
        else:
            good = answerable is False and cell in tuple('na:' + code for code in LANGS) and cell == f'na:{one.get("question_language")}'
        if not good or one.get('kept') not in (True, False):
            fail(f'question {one.get("id")}: its cell does not follow its languages, or it carries no `kept`')
            continue
        asked[cell] = asked.get(cell, 0) + 1
        if one['kept']:
            kept[cell] = kept.get(cell, 0) + 1
            if one.get('language_check') != 'pass' or (answerable and one.get('quote_check') != 'pass'):
                fail(f'question {one.get("id")} is kept without a passed language check or quote check (G1-1)')
    record = text(args.record)
    for cell in CELLS + tuple('na:' + code for code in LANGS):
        refusal = cell.startswith('na:')
        name = 'no-answer ' + cell[3:] if refusal else cell
        label = name if refusal else 'cell ' + cell
        said = plain(value(args.record, label))
        if said != f'asked {asked.get(cell, 0)}, kept {kept.get(cell, 0)}':
            fail(f'{args.record}: "{label}: {said}" differs from the question file, which gives "asked {asked.get(cell, 0)}, kept {kept.get(cell, 0)}"')
        floor, least = (25, MIN_REFUSAL) if refusal else (50, MIN_CELL)
        for wanted, pattern in ((kept.get(cell, 0) < floor, r'underpowered: ' + re.escape(name)),
                                (kept.get(cell, 0) < least, rf'not read \(cell below {least}\): ' + re.escape(name))):
            if wanted != has_line(record, pattern + r'`?\s*$'):
                fail(f'{args.record}: the line "{pattern}" ' + ('is missing' if wanted else 'stands') + f' although {name} keeps {kept.get(cell, 0)} question(s) (G1-1)')
    if integer(args.record, 'questions asked') != len(questions):
        fail(f'{args.record}: "questions asked" differs from the {len(questions)} lines of the question file')


def item_cell(item):
    return f'{item.get("language")}->{item.get("evidence_language") or item.get("language")}'


def set_sizes(cells):
    """The sizes of the pooled sets from the sizes of the nine cells."""
    sizes = {cell: cells.get(cell, 0) for cell in CELLS}
    sizes['all'] = sum(sizes[cell] for cell in CELLS)
    sizes['same'] = sum(sizes[cell] for cell in SAME_CELLS)
    sizes['cross'] = sum(sizes[cell] for cell in PAIR_CELLS)
    for code in LANGS:
        sizes['q:' + code] = sum(sizes[cell] for cell in CELLS if cell.startswith(code + '->'))
    return sizes


def reading_word(found, metric='recall_at_10'):
    """Common definitions of 11-GATES.md: `shown better`, `shown worse` or `no difference shown` from a paired interval."""
    diff = ((found or {}).get('diff') or {}).get(metric) or {}
    low, high = diff.get('low'), diff.get('high')
    if not all(isinstance(one, (int, float)) and not isinstance(one, bool) for one in (low, high)) or low > high:
        return None
    return 'shown better' if low > 0 else ('shown worse' if high < 0 else 'no difference shown')


RULE_OF = {'g1': {'dense': 'G1-4', 'lexical': 'G1-7', 'fusion': 'G1-7', 'rerank': 'G1-8'},
           'g4': {'dense': 'G4-3', 'lexical': 'G4-2', 'fusion': 'G4-4', 'rerank': 'G4-5'}}
NOT_RUN_ARM = ('not run (cap)', 'not run (owner decision 11)', 'not run (cap not approved)', 'not run (dropped by G1-6)', 'not run (no admitted reranker)',
               'not run (no price line)', 'not run (local model not loadable)', 'not run (verdict not admitted)', 'not run (host not reachable)')


def cmd_readings(args):
    """Rules G1-4 to G1-8 (`--rules g1`) and G4-2 to G4-5 (`--rules g4`): the reading lines of a record, recomputed from
    the results file of the experiment script and the sizes of its sets. The expected lines are printed."""
    results = json_file(args.results)
    arms, reference = (results or {}).get('arms'), (results or {}).get('reference')
    if not isinstance(arms, list) or not arms or not isinstance(reference, str):
        fail(f'{args.results}: the results file names no reference and no arm')
        return
    if args.questions:
        counted = {}
        for one in rows(args.questions):
            if one.get('answerable') is True and one.get('kept') is True:
                counted[str(one.get('cell'))] = counted.get(str(one.get('cell')), 0) + 1
    else:
        counted = {}
        for item in rows(args.items):
            if item.get('answerable') is True:
                counted[item_cell(item)] = counted.get(item_cell(item), 0) + 1
    sizes = set_sizes(counted)
    if (results.get('sets') or {}) != sizes:
        differing = sorted(name for name in sizes if (results.get('sets') or {}).get(name) != sizes[name])
        fail(f'{args.results}: the sizes of its sets differ from the {"question" if args.questions else "item"} file (e.g. {differing[0] if differing else "an extra set"}): the readings are not of these {"questions" if args.questions else "items"}')
    expected = [(f'not read (cell below {MIN_CELL})', name) for name in sorted(sizes) if sizes[name] < MIN_CELL]
    lines = []
    for label, name in expected:
        lines.append((label, name, True))
    seen = set()
    for arm in arms:
        name, kind, status = str(arm.get('name')), arm.get('kind'), str(arm.get('status'))
        rule = RULE_OF[args.rules].get(kind)
        if not rule or name in seen:
            fail(f'{args.results}: arm {name} has no registered kind (dense, lexical, fusion, rerank) or stands twice')
            continue
        seen.add(name)
        only = arm.get('applicable')
        if name == reference:
            lines.append((f'{rule} {name}', 'reference', False))
            continue
        if not status.startswith('run'):
            if status not in NOT_RUN_ARM:
                fail(f'{args.results}: arm {name} has the status "{status}", which is no registered reading')
            if status == 'not run (host not reachable)' and not has_line(text(args.record), r'host skipped by the owner: \S+ \[owner ' + ISO_MINUTE):
                fail(f'{args.record}: arm {name} reads "{status}" and no line "host skipped by the owner: <host> [owner <UTC time>, words "..."]" stands: only the owner\'s reply `skip <host>` leaves a host out (rule G1-4)')
            lines.append((f'{rule} {name}', status, False))
            continue
        words = {}
        for set_name in POOLED + tuple(only or ()):
            if isinstance(only, list) and set_name not in only:
                word = 'not applicable'
            elif sizes.get(set_name, 0) < MIN_CELL:
                word = f'not read (cell below {MIN_CELL})'
            else:
                found = (arm.get('sets') or {}).get(set_name) or {}
                word = reading_word(found)
                if word is None or found.get('n') != sizes[set_name]:
                    fail(f'{args.results}: arm {name}, set {set_name}: no interval, or its n is not the size of the set')
                    continue
            words[set_name] = word
            lines.append((f'{rule} {name} {set_name}', word, False))
        if kind != 'dense':
            continue
        if args.rules == 'g1':
            if isinstance(only, list):
                lines.append((f'G1-5 {name}', 'not applicable', False))
                lines.append((f'G1-6 {name}', 'binding candidate dropped' if words.get('en->en') == 'shown worse' else 'binding candidate', False))
            else:
                uneven = [code for code in LANGS if words.get('q:' + code) == 'shown worse']
                lines.append((f'G1-5 {name}', 'uneven: ' + ', '.join(uneven) if uneven else 'even', False))
                lines.append((f'G1-6 {name}', 'dropped' if words.get('all') == 'shown worse' and words.get('cross') == 'shown worse' else 'kept', False))
        else:
            worse = [set_name for set_name, found in (arm.get('sets') or {}).items()
                     if isinstance(found, dict) and isinstance(found.get('n'), int) and found['n'] >= MIN_CELL and reading_word(found) == 'shown worse']
            better = words.get('all') == 'shown better' or words.get('cross') == 'shown better'
            lines.append((f'G4-3 {name}', 'worth a database profile' if better and not worse else 'not worth a database profile', False))
    if args.exp1:
        # Rule G4-3: a dense candidate reads `not run (dropped by G1-6)` exactly when the record of the first
        # experiment dropped it (`G1-6 <arm>: dropped` or `binding candidate dropped`); no other arm carries that reading.
        first = text(args.exp1)
        dropped = {name for name, word in dict(re.findall(LINE + r'G1-6 (\S+): ([^\[\n`]*?)`?\s*(?:\[[^\n]*)?$', first, re.M)).items()
                   if word.strip() in ('dropped', 'binding candidate dropped')}
        said_dropped = {str(arm.get('name')) for arm in arms if str(arm.get('status')) == 'not run (dropped by G1-6)'}
        for name in sorted(dropped - said_dropped):
            fail(f'{args.exp1} drops the arm {name} by rule G1-6, and {args.results} does not list it as "not run (dropped by G1-6)"')
        for name in sorted(said_dropped - dropped):
            fail(f'{args.results}: arm {name} reads "not run (dropped by G1-6)", and {args.exp1} has no line that drops it')
    record = text(args.record)
    for label, said, bare in lines:
        print(f'{label}: {said}')
        if bare:
            if not has_line(record, re.escape(label) + ': ' + re.escape(said) + r'`?\s*$'):
                fail(f'{args.record}: no line "{label}: {said}"')
        else:
            found = value(args.record, label, need=False)
            if found is None or not (found == said or found.startswith(said + ' ') or found.startswith(said + ';')):
                fail(f'{args.record}: "{label}: {found}" does not follow the results, which give "{said}"')
    for stale in re.findall(LINE + rf'not read \(cell below {MIN_CELL}\): (\S+)`?\s*$', record, re.M):
        if sizes.get(stale, MIN_CELL) >= MIN_CELL and not stale.startswith('no-answer'):
            fail(f'{args.record}: "not read (cell below {MIN_CELL}): {stale}" stands, and the set holds {sizes.get(stale)} items')


# ---------------------------------------------------------------- group G3: golden set composition and contract


def digits(said):
    return re.sub(r'\D', '', str(said)).lstrip('0')


def calc_value(operation, operands):
    """Rule G3-8: the fixed operations of a computed-value item, in decimal arithmetic."""
    getcontext().prec = 50
    values = [Decimal(str(one)) for one in operands]
    if operation == 'sum':
        return sum(values, Decimal(0))
    if operation == 'difference' and len(values) >= 2:
        return values[0] - sum(values[1:], Decimal(0))
    if operation == 'product':
        out = Decimal(1)
        for one in values:
            out *= one
        return out
    if operation == 'mean' and values:
        return sum(values, Decimal(0)) / len(values)
    if len(values) == 2 and operation in ('ratio', 'percent', 'percent_change') and values[1 if operation != 'percent_change' else 0] != 0:
        if operation == 'ratio':
            return values[0] / values[1]
        if operation == 'percent':
            return values[0] / values[1] * 100
        return (values[1] - values[0]) / values[0] * 100
    raise InvalidOperation(f'operation {operation!r} with {len(values)} operand(s)')


def cmd_golden_cells(args):
    """Rules G3-3 (composition per half against the registered floors) and G3-8 (contract fields of a finance item),
    recomputed from a draft or frozen file. `--stage draft` reads the floors only and the record line `G3-3 draft`;
    `--stage freeze` also the totals, and the record line `G3-3`."""
    items = rows(args.file)
    calcs = {line.get('question_key'): line for line in rows(args.calc)} if args.calc else {}
    problems = []
    for item in items:
        name = item.get('id') or question_key(item.get('question', ''))
        tags = [tag for tag in item.get('tags') or [] if tag in set(TYPE_TAG.values())]
        category, crossed = item.get('category'), item.get('language') != (item.get('evidence_language') or item.get('language'))
        if item.get('language') not in LANGS or (item.get('evidence_language') or item.get('language')) not in LANGS or item.get('split') not in ('dev', 'test'):
            fail(f'item {name}: its language, evidence language or split is outside the registered values (G3-8)')
        if len(tags) != 1 or category not in set(TYPE_CATEGORY.values()) or not any(TYPE_CATEGORY[kind] == category and TYPE_TAG[kind] == tags[0] for kind in TYPE_TAG):
            fail(f'item {name}: its category and its type tag are no registered pair (G3-8)')
        if (category == 'cross_lingual') != crossed:
            fail(f'item {name}: an item whose evidence is in another language than its question has category cross_lingual, and no other item has (G3-8)')
        if (category == 'no_answer') == bool(item.get('answerable')) or (category == 'no_answer' and item.get('gold_evidence')):
            fail(f'item {name}: answerable and category no_answer disagree, or a no-answer item carries evidence (G3-8)')
        if item.get('native_review') is not None:
            fail(f'item {name}: `native_review` is set; golden v1 carries the review in the id marker only (G3-8)')
        if (category == 'multi_step_calc') != (item.get('calc') is not None):
            fail(f'item {name}: `calc` stands exactly on multi_step_calc items (G3-8)')
        elif category == 'multi_step_calc' and (item['calc'].get('paraphrase_group') if isinstance(item['calc'], dict) else None) != 'cvg-' + question_key(item.get('question', '')):
            # The contract requires the field; golden v1 has no paraphrases, so every item is its own group.
            fail(f'item {name}: `calc.paraphrase_group` is not `cvg-<question key>` of its own question (G3-8)')
        elif category == 'multi_step_calc' and args.calc:
            side = calcs.get(question_key(item.get('question', '')))
            quotes = ' '.join(str(span.get('quote', '')) for span in item.get('gold_evidence') or [])
            try:
                operands = side['operands']
                got = calc_value(side['operation'], [one['value'] for one in operands])
                off = abs(got - Decimal(str(item['calc']['expected_value'])))
                if off > Decimal(str(item['calc'].get('tolerance', '0'))) + Decimal('1e-9'):
                    fail(f'item {name}: the expected value differs from the value computed from its operands (G3-8)')
                for one in operands:
                    if str(one['source_text']) not in quotes or digits(one['source_text']) != digits(one['value']):
                        fail(f'item {name}: an operand is not in a gold quote in the source\'s own notation (G3-8)')
            except (TypeError, KeyError, ValueError, InvalidOperation, ArithmeticError):
                fail(f'item {name}: no usable line in the operand file, so its expected value cannot be recomputed (G3-8)')
    for half in ('dev', 'test'):
        part = [item for item in items if item.get('split') == half]
        held = {'category': {}, 'cell': {}, 'refusal': {}}
        for item in part:
            held['category'][item.get('category')] = held['category'].get(item.get('category'), 0) + 1
            if item.get('answerable'):
                held['cell'][item_cell(item)] = held['cell'].get(item_cell(item), 0) + 1
            for tag in item.get('tags') or []:
                if tag in HALF_FLOORS['refusal']:
                    held['refusal'][tag] = held['refusal'].get(tag, 0) + 1
        for group, floors in HALF_FLOORS.items():
            for name, floor in floors.items():
                print(f'{half} {group} {name}: {held[group].get(name, 0)}')
                if held[group].get(name, 0) < floor:
                    problems.append(f'{half} {group} {name}: {held[group].get(name, 0)} of {floor}')
        share = held['category'].get('no_answer', 0) / len(part) if part else 0.0
        if args.stage == 'freeze' and not NO_ANSWER_SHARE[0] <= share <= NO_ANSWER_SHARE[1]:
            problems.append(f'{half} no-answer share {share:.3f} outside {NO_ANSWER_SHARE[0]} to {NO_ANSWER_SHARE[1]}')
    if args.stage == 'freeze' and not TOTAL_RANGE[0] <= len(items) <= TOTAL_RANGE[1]:
        problems.append(f'{len(items)} items, outside {TOTAL_RANGE[0]} to {TOTAL_RANGE[1]}')
    if not items:
        fail(args.file + ' holds no item')
    # The draft and the freeze each have their own line: `G3-3 draft` is the reading of the floors on the draft with its
    # surplus, `G3-3` the reading that counts, on the frozen file. Neither is read in place of the other.
    reading_agrees(args.record, 'G3-3 draft' if args.stage == 'draft' else 'G3-3', problems)
    if args.count_label and integer(args.record, args.count_label) != len(items):
        fail(f'{args.record}: "{args.count_label}" differs from the {len(items)} items of {args.file}')


# ---------------------------------------------------------------- group G2: baseline ingest


def registered_doc_type(decision_file):
    """Owner decision 12 (11-CONTEXT A-06): (a) the forced doc type `financial_report`, (b) no forced type (`general`)."""
    answer = decision_answer(text(decision_file), '12') or ''
    if answer_reads(answer, ['a']):
        return 'financial_report'
    if answer_reads(answer, ['b']):
        return 'general'
    fail(f'decision 12 in {decision_file} is not answered with (a) or (b)')
    return None


def cmd_doc_type(args):
    """Rule G2-6: every backfill manifest line carries the registered doc type, and so does every stored document."""
    wanted = registered_doc_type(args.decision_file)
    lines = [line for path in args.manifest for line in rows(path)]
    if not lines:
        fail('the backfill manifests hold no line')
    if wanted == 'financial_report':
        off = sum(1 for line in lines if line.get('doc_type') != wanted)
    else:
        off = sum(1 for line in lines if line.get('doc_type') not in (None, '', 'general')) if wanted else 0
    if off:
        fail(f'{off} of {len(lines)} backfill manifest lines do not carry doc type {wanted} (G2-6)')
    if args.response:
        _, got = sql_rows('tenant-documents', args.request or '', args.response)
        stored = [row for row in got if row.get('status') == 'ready']
        if not stored:
            fail(f'{args.response}: no stored document is ready: no positive control')
        wrong = sum(1 for row in stored if row.get('doc_type') != wanted)
        if wrong:
            fail(f'{wrong} of {len(stored)} stored documents do not carry doc type {wanted} (G2-6)')
    if args.record and wanted and plain(value(args.record, 'doc type')) != wanted:
        fail(f'{args.record}: "doc type" is not {wanted}')


def cmd_ingest_check(args):
    """Rules G2-3 and G2-4: completeness, identity and version lineages (D-31) of the baseline ingest, recomputed from the
    manifest and the saved answer of the registered query `tenant-documents`."""
    manifest = manifest_rows(args.manifest)
    _, got = sql_rows('tenant-documents', args.request, args.response)
    hashes = {row['sha256_md'] for row in manifest}
    ready = [row for row in got if row.get('status') == 'ready']
    stored = {row.get('file_sha256') for row in ready}
    if not manifest or not ready:
        fail('the manifest is empty or the saved answer holds no ready document')
        return
    done = len(hashes & stored)
    rate = done / len(hashes)
    foreign = sorted(str(row.get('filename')) for row in got if row.get('file_sha256') not in hashes)
    current = [row.get('file_sha256') for row in ready if row.get('is_current') is True]
    doubled = len(current) - len(set(current))
    # D-31: an amended filing is a version of its lineage, never a second document. Of the stored files of one lineage
    # at most one is current, and it is the newest of them.
    is_current = {row.get('file_sha256') for row in ready if row.get('is_current') is True}
    versioned = [found for found in lineages(manifest).values() if len(found) > 1]
    two_current = stale = 0
    for found in versioned:
        held = sorted((int(row['version_rank']), row['sha256_md']) for row in found if row['sha256_md'] in stored and row['version_rank'].strip().isdigit())
        current = [rank for rank, digest in held if digest in is_current]
        two_current += len(current) > 1
        stale += len(current) == 1 and bool(held) and current[0] != held[-1][0]
    for label, amount in (('manifest files', len(hashes)), ('files ready', done), ('stored documents outside the manifest', len(foreign)), ('files stored twice as current', doubled),
                          ('version lineages', len(versioned)), ('version lineages with two current versions', two_current)):
        if integer(args.record, label) != amount:
            fail(f'{args.record}: "{label}" differs from the recomputed {amount}')
    reading_agrees(args.record, 'G2-3', [] if rate >= 0.99 else [f'{done} of {len(hashes)} manifest files are ready ({rate:.4f}), at least 0.99 needed'])
    reading_agrees(args.record, 'G2-4', ([f'{len(foreign)} stored document(s) are not a manifest file'] if foreign else []) + ([f'{doubled} manifest file(s) are stored twice as current'] if doubled else [])
                   + ([f'{two_current} version lineage(s) are stored with two current versions (D-31)'] if two_current else [])
                   + ([f'{stale} version lineage(s) have an older version as the current one (D-31)'] if stale else []))
    if rate < 0.99 or foreign or doubled or two_current or stale:
        fail('G2-3 or G2-4 reads FAIL: plan 11-05 does not close on it (rule V-8, exit D)')


# Rule G4-7: the causes of an arm-0 miss at rank 10, in the registered order, first match wins.
CAUSES = ('value split across chunks', 'wrong period or version', 'cross-lingual miss', 'table miss', 'not retrieved at 50', 'retrieved below 10')
# Rule G4-8: the later-wave arm family each cause speaks for.
PRIORITY = {'S': 'value split across chunks', 'P': 'wrong period or version', 'X': 'cross-lingual miss', 'T': 'table miss'}
MIN_TYPE_MISSES = 10


def cause_of(miss):
    """Rule G4-7: the registered order, first match wins."""
    rank = miss.get('gold_rank')
    if miss.get('quote_in_single_chunk') is False:
        return CAUSES[0]
    if miss.get('same_group_other_document_in_top10') is True and miss.get('gold_document_in_top10') is False:
        return CAUSES[1]
    if miss.get('cross_lingual') is True:
        return CAUSES[2]
    if miss.get('evidence_in_table') is True:
        return CAUSES[3]
    if rank is None or rank > 50:
        return CAUSES[4]
    return CAUSES[5]


def cmd_miss_causes(args):
    """Rules G4-7 and G4-8, recomputed from the arm-0 ranks and the per-miss facts the scripts saved."""
    ranks = {str(line.get('item_id')): line for line in rows(args.ranks)}
    misses = {str(line.get('item_id')): line for line in rows(args.misses)}
    expected = {item for item, line in ranks.items() if line.get('answerable') is not False and (line.get('gold_rank') is None or line['gold_rank'] > 10)}
    if not ranks or expected != set(misses):
        fail(f'the miss file holds {len(misses)} items, the arm-0 ranks give {len(expected)} misses at rank 10 (G4-7)')
    counts, by_type, by_cell = {name: 0 for name in CAUSES}, {}, {}
    for item, miss in misses.items():
        facts = ('quote_in_single_chunk', 'same_group_other_document_in_top10', 'gold_document_in_top10', 'cross_lingual', 'evidence_in_table')
        if any(not isinstance(miss.get(name), bool) for name in facts) or not miss.get('type') or not miss.get('cell'):
            fail(f'item {item}: the miss line lacks one of the five facts of rule G4-7, its type or its cell')
            continue
        cause = cause_of(dict(miss, gold_rank=(ranks.get(item) or miss).get('gold_rank')))
        if miss.get('cause') != cause:
            fail(f'item {item}: cause "{miss.get("cause")}" recorded, the registered order gives "{cause}" (G4-7)')
        counts[cause] += 1
        by_type.setdefault(miss['type'], {}).setdefault(cause, 0)
        by_type[miss['type']][cause] += 1
        by_cell[miss['cell']] = by_cell.get(miss['cell'], 0) + 1
    if integer(args.record, 'arm-0 misses at rank 10') != len(misses) or sum(counts.values()) != len(misses):
        fail('"arm-0 misses at rank 10" differs from the miss file, or the causes do not add up to it')
    for name in CAUSES:
        if integer(args.record, 'cause ' + name) != counts[name]:
            fail(f'"cause {name}" differs from the recomputed count {counts[name]}')
    for cell in CELLS:
        if integer(args.record, 'misses ' + cell) != by_cell.get(cell, 0):
            fail(f'"misses {cell}" differs from the recomputed count {by_cell.get(cell, 0)}')
    for letter, name in PRIORITY.items():
        share = counts[name] / len(misses) if misses else 0.0
        typed = any(sum(found.values()) >= MIN_TYPE_MISSES and found.get(name, 0) / sum(found.values()) >= 0.30 for found in by_type.values())
        wanted = 'confirmed' if misses and (share >= 0.10 or typed) else 'not confirmed by the baseline'
        if (value(args.record, 'priority ' + letter) or '').split(' (')[0].strip() != wanted:
            fail(f'"priority {letter}" does not follow rule G4-8, which gives "{wanted}"')


def register_rows(path):
    """Every table row of a register file by its id (first cell), with its cells by the header of its table."""
    found, header = {}, None
    for line in text(path).splitlines():
        if not line.startswith('|'):
            header = None
            continue
        cells = [cell.strip() for cell in line.strip().strip('|').split('|')]
        if header is None:
            header = [cell.lower() for cell in cells]
            continue
        if all(re.fullmatch(r':?-{3,}:?', cell) for cell in cells):
            continue
        if re.fullmatch(r'[A-Z]-[0-9]{2}', cells[0]):
            found.setdefault(cells[0], []).append(dict(zip(header, cells)))
    return found


def cmd_register(args):
    """Rule G5-2: the register rows a plan needs read `admitted` for the use it makes of them, before the resource is opened.

    Without `--use` the last cell of the row is read. With `--count-label` the rows whose id starts with one of
    `--prefix` are counted against a record line."""
    found = register_rows(args.file)
    for row in args.rows:
        if len(found.get(row, [])) != 1:
            fail(f'{args.file}: register row {row} is missing or doubled')
            continue
        cells = found[row][0]
        if args.use and args.use not in cells:
            fail(f'{args.file}: the table of row {row} has no column "{args.use}"')
            continue
        verdict = cells[args.use] if args.use else list(cells.values())[-1]
        if not verdict.startswith(args.verdict):
            fail(f'{args.file}: the verdict of row {row}' + (f' for use {args.use}' if args.use else '') + f' reads "{verdict[:60]}", not "{args.verdict}": the resource is not opened (G5-2)')
    if args.count_label:
        counted = sum(1 for row in found if not args.prefix or row[0] in args.prefix)
        doubled = sorted(row for row, lines in found.items() if len(lines) > 1)
        if doubled:
            fail(f'{args.file}: row id(s) doubled: {", ".join(doubled)}')
        if integer(args.count_record or args.file, args.count_label) != counted or counted < 1:
            fail(f'"{args.count_label}" differs from the {counted} rows of {args.file}' + (f' with prefix {", ".join(args.prefix)}' if args.prefix else ''))
    if not args.rows and not args.count_label:
        fail('register was given no row and no --count-label')


def build_parser():
    """The command-line parser: one sub-command per check. Also used to check the verify lines of the plans for syntax."""
    parser = argparse.ArgumentParser(description='Phase 11 (Finance) check commands: read-only, no network, standard library. '
                                     'Each command prints `ok <command>` and exits 0, or prints `FAIL <command>` with the failed checks and exits 1.',
                                     epilog='Rules: 11-GATES.md. Arguments, inputs and callers of each command: checks/README.md.')
    sub = parser.add_subparsers(dest='command', required=True, metavar='<command>')

    def command(name, function, about, *options):
        one = sub.add_parser(name, help=about.replace('%', '%%'), description=about)
        one.set_defaults(function=function)
        for flags, extra in options:
            one.add_argument(*flags, **extra)

    path = lambda *flags, **extra: (flags, extra)
    readme = REC + '/README.md'
    command('pushed', cmd_pushed, 'registration proof: gates, owner steps, configs/, checks/ and registration files committed, unchanged and on origin/<branch> (V-4)',
            path('--run-head', action='append'), path('--registered', action='append'))
    command('decisions', cmd_decisions, 'owner decisions by value: <number>[/<part>][=<value>|...][@<record>] (V-12)',
            path('--record', default=readme), path('--listed', action='store_true'), path('--later'), path('numbers', nargs='+'))
    command('line', cmd_line, 'one record line in its registered form (a bare closing line, or a value checked)',
            path('--record', required=True), path('--label', required=True), path('--bare', action='store_true'), path('--equals'),
            path('--one-of', nargs='+'), path('--match'), path('--min', type=int), path('--max', type=int),
            path('--min-usd', type=float), path('--max-usd', type=float), path('--allow-open', action='store_true'))
    command('count', cmd_count, 'matching lines of a saved JSON Lines file against a registered number, a floor or a record line',
            path('--file', required=True), path('--where', action='append'), path('--equals', type=int), path('--min', type=int),
            path('--equals-label'), path('--all', action='store_true'))
    command('stop-answers', cmd_stop_answers, 'stops, owner decision 16 and phase outcome lines (V-8); --ended <plan> passes an ended plan',
            path('--record', action='append', required=True), path('--plan'), path('--rec', default=REC),
            path('--allow-missing', action='store_true'), path('--ended'), path('--unless-step', action='append'),
            path('--unless-label', action='append'), path('--closed-label', action='append'), path('--preflight-dir', default=PRIV + '/preflight'))
    command('target', cmd_target, 'target check: the finance reference by value and by hash, never one of the three forbidden projects (V-1, GS-2)',
            path('--ref'), path('--ref-file', default=PRIV + '/site/project-ref.txt'), path('--record', default=readme), path('--first', action='store_true'),
            path('--projects'), path('--operations', action='append'))
    command('vercel-state', cmd_vercel_state, 'build control of rag-fin from saved connector answers: stage created, linked or released (GS-3, GS-8)',
            path('--stage', required=True, choices=('created', 'linked', 'released')), path('--project', required=True),
            path('--deployments', required=True), path('--record', required=True), path('--settings', action='append'))
    command('ignore-command', cmd_ignore_command, 'the form of ignoreCommand in vercel.json at the deploy commit against its record line (GS-8, A-15)',
            path('--record', default=REC + '/site.md'))
    command('env-names', cmd_env_names, 'variables of rag-fin against configs/site-variables.json, from a saved names-only answer (GS-3, GS-8)',
            path('--stage', required=True, choices=('11-01', '11-04')), path('--env', required=True), path('--decision-file', default=readme))
    command('legal-finished', cmd_legal_finished, 'the condition of 11-CONTEXT A-02 before the release push (GS-7)', path('--record', default=REC + '/site.md'))
    command('schema-pair', cmd_schema_pair, 'applied-migration counts at the schema commit, and the D-13 pair of schema and deploy commit (GS-4, GS-6)',
            path('--stage', required=True, choices=('applied', 'before-push', 'after-push')), path('--record', default=REC + '/site.md'),
            path('--request'), path('--response'))
    command('grants', cmd_grants, 'client-executable functions against the allow-list of the grant tests at the schema commit (GS-5)',
            path('--request', required=True), path('--response', required=True), path('--record', default=REC + '/site.md'))
    command('auth-urls', cmd_auth_urls, 'Site URL and redirect URLs of the saved auth configuration answer, or the owner\'s confirmation when the token cannot read it (GS-9)',
            path('--response', required=True), path('--record'))
    command('owner-go', cmd_owner_go, 'write runs: report, then the owner\'s go, then the writes; one go per write run (V-10)',
            path('--record', required=True), path('--operations', required=True), path('--all'), path('--rec', default=REC), path('writes', nargs='*'))
    command('on-branch', cmd_on_branch, 'paths stand on a remote-tracking branch as last pushed or fetched', path('--branch', required=True), path('paths', nargs='+'))
    command('branch-at', cmd_branch_at, 'a remote-tracking branch points at the commit a record line names',
            path('--branch', required=True), path('--record', required=True), path('--label', required=True),
            path('--or', dest='later', nargs=2, metavar=('RECORD', 'LABEL')), path('--on'))
    command('register', cmd_register, 'register rows read `admitted` for a use; row count against a record line (G5-2)',
            path('--file', default=REC + '/resources.md'), path('--verdict', default='admitted'), path('--use', choices=('eval', 'train', 'serve')),
            path('--count-label'), path('--count-record'), path('--prefix', nargs='*'), path('rows', nargs='*'))
    command('public-ids', cmd_public_ids, 'public identifier lists: shape, examples read, cross-set rule, hash, counts (G5-5, G5-6)',
            path('--file', required=True), path('--sha-record'), path('--sha-label', default='public-ids.json sha256'),
            path('--moved-record'), path('--moved-label', default='identifiers moved to test by the cross-set rule'), path('--count-record'))
    command('egress', cmd_egress, 'egress lines of a record against the register rows and owner decision 11 (V-11)',
            path('--record', required=True), path('--egress-file', default=REC + '/egress.md'),
            path('--decision-file', default=readme), path('--must-allow', nargs='*'), path('rows', nargs='+'))
    command('overlap', cmd_overlap, 'never-TRAIN marks recomputed from the manifest and the public lists (G5-10)',
            path('--manifest', required=True), path('--public', required=True), path('--overlap', required=True), path('--record'),
            path('--min-shared-issuers', type=int, default=1), path('--decision-file', default=readme))
    command('split-check', cmd_split_check, 'groups, splits and strata of the corpus manifest (G5-11)', path('--manifest', required=True), path('--record', required=True))
    command('pairing', cmd_pairing, 'official language versions share a pair key, a group and a split (G5-11)', path('--manifest', required=True), path('--record', required=True))
    command('lang-shares', cmd_lang_shares, 'tokens, documents and groups per language; the 20% reading; the size stop (G5-12)',
            path('--manifest', required=True), path('--record', required=True), path('--decision-file', default=readme), path('--group-floor', type=int, default=GROUP_FLOOR))
    command('md-tables', cmd_md_tables, 'corpus files against the manifest hashes, and their tables by the product\'s own rule (G5-13)',
            path('--manifest', required=True), path('--root', required=True), path('--record', required=True))
    command('sha', cmd_sha, 'a record label equals the SHA-256 of a file', path('--file', required=True), path('--record', required=True), path('--label', required=True))
    command('jsonl', cmd_jsonl, 'a JSON Lines file holds at least --min lines', path('--file', required=True), path('--min', type=int, default=1))
    command('items', cmd_items, 'a golden file: least count, split, hash and count against record lines',
            path('--file', required=True), path('--min', type=int, default=1), path('--split'),
            path('--sha-record'), path('--sha-label'), path('--count-record'), path('--count-label'))
    command('nofn', cmd_nofn, 'a count line "N of N" beside an independent expected count, never zero (V-15)',
            path('--record', required=True), path('--label', required=True), path('--min', type=int, default=1),
            path('--expect', type=int), path('--expect-record'), path('--expect-label'), path('--expect-lines'),
            path('--need-expected', action='store_true'), path('--plain', action='store_true'))
    command('atleast', cmd_atleast, 'a record number is at least --min', path('--record', required=True), path('--label', required=True),
            path('--min', type=int, default=1), path('--sum', action='store_true'))
    command('preflight', cmd_preflight, 'the first command of every paid or live step: every check that must hold before anything is sent (V-6)',
            path('--step', required=True), path('--record', required=True), path('--registered', action='append'),
            path('--prices'), path('--decisions', nargs='*'), path('--egress', nargs='*'), path('--must-allow', nargs='*'),
            path('--egress-file', default=REC + '/egress.md'), path('--decision-file', default=readme),
            path('--egress-decision-file'), path('--owner-steps', default=OWNER_STEPS), path('--prior', nargs='*'), path('--usage', action='append'))
    command('auto-step', cmd_auto_step, 'an automatic step: passed preflight, estimate in the starting commit, actual equal to the usage; or a registered not-run reading with its cause (V-7)',
            path('--record', required=True), path('--preflight-dir'), path('--prices'),
            path('--usage', action='append'), path('--owner-steps', default=OWNER_STEPS), path('steps', nargs='+'))
    command('owner-started', cmd_owner_started, 'an owner-started step: start line, registered word, passed preflight after the word (V-7)',
            path('--record', required=True), path('--owner-steps', default=OWNER_STEPS),
            path('--preflight-dir'), path('--usage', action='append'), path('--prices'), path('steps', nargs='+'))
    command('spend', cmd_spend, 'spend of a cap recomputed from usage lines and the price file of the starting commit (V-5)',
            path('--usage', required=True, action='append'), path('--cap-id'), path('--cap', type=float), path('--record', required=True), path('--label', required=True),
            path('--allow-none', action='store_true'), path('--prices', required=True, action='append'), path('--head', action='append'),
            path('--egress-record', action='append'), path('--egress-file', default=REC + '/egress.md'),
            path('--shared-cap', type=float), path('--shared', action='append'),
            path('--steps', nargs='*'), path('--need', action='append'), path('--preflight-dir'), path('--paid-results'), path('--usage-root', default=PRIV),
            path('--runs-under', action='append'))
    command('exp1-subset', cmd_exp1_subset, 'the subset and the questions of the first experiment are TRAIN and unmarked (G5-14)',
            path('--subset', required=True), path('--questions'), path('--manifest', required=True),
            path('--overlap', required=True), path('--record', required=True))
    command('exp1-cells', cmd_exp1_cells, 'questions asked and kept per cell, with the floor readings (G1-1)', path('--questions', required=True), path('--record', required=True))
    command('readings', cmd_readings, 'reading lines recomputed from a results file and the sizes of its sets (G1-4 to G1-8, G4-2 to G4-5)',
            path('--rules', required=True, choices=('g1', 'g4')), path('--results', required=True), path('--questions'), path('--items'),
            path('--record', required=True), path('--exp1'))
    command('sql', cmd_sql, 'prints the exact text of a registered read query; sends nothing (V-15)',
            path('--name', required=True, choices=sorted(SQL)), path('--tenant'), path('--user'), path('--owner'),
            path('--org-r'), path('--org-l'), path('--org-e'), path('--profile'), path('--run'))
    command('sql-expect', cmd_sql_expect, 'a saved registered-query answer: one row with the expected values (V-15)',
            path('--name', required=True, choices=sorted(SQL)), path('--request', required=True), path('--response', required=True),
            path('--expect', action='append'), path('--min', action='append'), path('--lines', action='append'), path('--equals-label', action='append'),
            path('--record'), path('--label'))
    command('env-sh', cmd_env_sh, 'the environment file of a local stack: registered switches, no literal secret (V-14); --plus joins a delta file (R-17)',
            path('--file', required=True), path('--arm', default=os.path.join(CONFIGS, 'f2-v2-dense.json')), path('--decision-file', default=readme),
            path('--allow', nargs='*'), path('--plus'))
    command('arm-files', cmd_arm_files, 'configs/: listed hashes, the registered form of arm, twin and delta files, twin = arm + the three changes of G6-1 (V-4, R-15)',
            path('--configs', default=CONFIGS))
    command('doc-type', cmd_doc_type, 'backfill manifests and stored documents carry the registered doc type (G2-6)',
            path('--manifest', nargs='+', required=True), path('--request'), path('--response'), path('--record'), path('--decision-file', default=readme))
    command('ingest-check', cmd_ingest_check, 'completeness and identity of the baseline ingest against the manifest (G2-3, G2-4)',
            path('--manifest', required=True), path('--request', required=True), path('--response', required=True), path('--record', required=True))
    command('isolation', cmd_isolation, 'the same probes hit in the full organisation and end empty, not in error, in the empty one (G2-5)',
            path('--file', required=True), path('--full', default='R'), path('--empty', default='E'),
            path('--min', type=int, default=5), path('--full-outcome', default='ok'), path('--empty-outcome', default='empty'))
    draft = (path('--draft', action='append', required=True), path('--draft-sha-record'), path('--draft-sha-label', default='draft file sha256'),
             path('--machine-read', required=True))
    command('golden-cells', cmd_golden_cells, 'composition per half against the floors, and the contract fields of a finance item (G3-3, G3-8)',
            path('--file', required=True), path('--record', required=True), path('--stage', required=True, choices=('draft', 'freeze')),
            path('--calc'), path('--count-label'))
    command('golden-source', cmd_golden_source, 'gold documents of the item\'s own half and gold quotes verbatim in their files, recomputed (G3-1, G3-2)',
            path('--file', required=True), path('--manifest', required=True), path('--root', required=True), path('--record', required=True))
    command('golden-spot', cmd_golden_spot, 'the machine spot check per type on its last round, recomputed from the spot-check file (G3-4)',
            path('--file', required=True), path('--record', required=True))
    command('anthropic-route', cmd_anthropic_route, 'the record line of a step under rule V-16: on the direct Anthropic API with its registered models, or a registered exception',
            path('--record', required=True), path('steps', nargs='+'))
    command('env-present', cmd_env_present, 'a registered session variable is set in the environment (presence only; the value is never printed); with --absent-from, no file under the paths holds it (A-17, V-16, G5-9)',
            path('names', nargs='+'), path('--absent-from', nargs='+', default=[]))
    command('ops-rows', cmd_ops_rows, 'the rows of the operations table equal the calls the plan\'s code logged, and the count line says so (V-9)',
            path('--operations', required=True), path('--calls', required=True), path('--label', required=True), path('--prefix'))
    command('golden-review', cmd_golden_review, 'the machine-read file holds one well-formed line per item of the checked draft; its record lines, the fixed line and the rejection reading (G3-5, gate amendment 2)',
            path('--record'), *draft)
    command('golden-freeze', cmd_golden_freeze, 'ids, halves, hashes and counts at the freeze; every frozen item judged ok by the machine read, marker m, no reader approval (G3-5 to G3-7, gate amendment 2)',
            path('--all', required=True), path('--dev', required=True), path('--test', required=True),
            path('--record', required=True), *draft)
    command('review-note', cmd_review_note, 'the fixed line golden v1 review in the golden record and directly under every table of the record (G4, gate amendment 2)',
            path('--record', required=True), path('--golden-record', required=True))
    command('miss-causes', cmd_miss_causes, 'failure causes in the registered order, per cell, and the priorities (G4-7, G4-8)',
            path('--ranks', required=True), path('--misses', required=True), path('--record', required=True))
    return parser


def main():
    args = build_parser().parse_args()
    code, top = git('-C', HERE, 'rev-parse', '--show-toplevel')
    if code != 0:
        print('FAIL: not inside the repository', file=sys.stderr)
        sys.exit(1)
    os.chdir(top)
    try:
        args.function(args)
    except Exception as error:  # any error is a failed check, never a pass and never a bare traceback
        fail(f'{type(error).__name__}: {str(error)[:300]}')
    finish(args.command)


if __name__ == '__main__':
    main()
