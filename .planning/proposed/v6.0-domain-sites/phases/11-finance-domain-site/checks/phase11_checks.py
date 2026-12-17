#!/usr/bin/env python3
"""Phase 11 (Finance) check commands. Registered with 11-GATES.md (rule V-4); plans call them and never edit them.
Plans 11-01 to 11-08 never edit this file; plan 11-09 changed it for gate amendment 2 (README, "Amendment 3"); plan 11-10
changed it and `configs/` for Revision 3 of 11-GATES.md (the later waves) before any of their runs (README, "Amendment 4");
plan 11-24 added group G7 of Revision 3 (README, "Amendment 5"); plan 11-25 added groups G8 and G9 (README, "Amendment 6").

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
import math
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

# Revision 4 of 11-GATES.md (group G10, organisation L; plan 11-21, Amendment 7): two steps, one cap, one word, decision
# 30, and the four phase outcomes plan 11-21 may write. They stand beside the tables above; no earlier entry moves, and
# LATER_WAVE_STEPS keeps its 21 ids. Wherever the helper treats a later-wave step by kind (start lines beside a not-run
# reading, the cap line read from the step's own record), the two steps are treated the same (REGISTERED_LATER_STEPS).
REVISION_4_STEPS = frozenset({'OS-21-1', 'OS-21-2'})
REGISTERED_LATER_STEPS = LATER_WAVE_STEPS | REVISION_4_STEPS
# Revision 6 of 11-GATES.md (section G6-R6; plan 11-11, Amendment 8): the four steps of plan 11-11 run through the
# Preview deployment of rag-fin. They stay later-wave steps (a subset of LATER_WAVE_STEPS); their caps, words and
# readings are unchanged.
REVISION_6_STEPS = frozenset({'OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4'})
# Revision 7 of 11-GATES.md (section G6-R7; Amendment 9): the 17 steps of plans 11-12, 11-13, 11-14, 11-16, 11-18 and 11-21
# run through the Preview deployment of rag-fin and the owner desk. They stay registered later steps (a subset of
# REGISTERED_LATER_STEPS); their caps, words and readings are unchanged.
REVISION_7_STEPS = frozenset({'OS-12-1', 'OS-12-2', 'OS-13-1', 'OS-13-2', 'OS-14-1', 'OS-14-2', 'OS-14-3', 'OS-14-4', 'OS-16-1', 'OS-16-2',
                              'OS-16-3', 'OS-18-1', 'OS-18-2', 'OS-18-3', 'OS-18-4', 'OS-21-1', 'OS-21-2'})
CAP_USD.update({'index-l': 3.00})
STEP_CAPS.update({'OS-21-1': ['4/index-l'], 'OS-21-2': ['4/index-l']})
CAP_HOME.update({'index-l': ('site-l-index.md',)})
STEP_WORDS.update({'OS-21-1': 'start finance index L'})
NO_GENERATION.update({'OS-21-1': 'a backfill of Markdown files under the baseline switches calls the embedding model only',
                      'OS-21-2': HARNESS_LINE})
DECISION_VALUES.update({'30': ('a', 'b')})
G10_OUTCOMES = ('organisation L declined, owner decision 30', 'cap not approved, owner decision 4: index-l', 'G10-2 FAIL', 'G10-3 FAIL')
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
# Revision 4 (plan 11-21, Amendment 7) registered group G10 before any of its runs: every commit of 11-GATES.md after
# a2252a33 on origin/plan/11-21 (55414d05 the oldest) names OS-21-1 and OS-21-2 alone, so every step that started before
# it keeps its saved preflight, and OS-21-1 and OS-21-2 start from a checkout that holds the newest of them.
# Revision 6 (plan 11-11, Amendment 8) moved the runs of plan 11-11 to the Preview deployment of rag-fin before any of
# them ran: every commit of 11-GATES.md on origin/plan/11-11-preview that is not on origin/main at 49a59238 (dcac9c89
# alone) names OS-11-1 to OS-11-4 alone, so every step that started before it keeps its saved preflight, and the four
# steps of plan 11-11 start from a checkout that holds the newest of them.
# Revision 7 (Amendment 9) moved the runs of plans 11-12, 11-13, 11-14, 11-16, 11-18 and 11-21 to the Preview deployment
# of rag-fin and their database commands to the owner desk before any of them ran: every commit of 11-GATES.md on
# origin/plan/11-finance-preview that is not on origin/plan/11-11-preview at 24d8139a (43d3dbd9 alone) names the 17
# steps of REVISION_7_STEPS alone, so every step that started before it keeps its saved preflight, and those 17 steps
# start from a checkout that holds the newest of them.
# Amendment 3 of the gates (plan 11-11, decision 16 (a), helper Amendments 10 and 11) registered a third rank source after
# the tracer of OS-11-1 stopped on G6-6: every commit of 11-GATES.md on origin/plan/11-11-rev-d16 that is not on
# origin/exec/11-11-r6 at fd349f3d (92401186 alone) names OS-11-1 to OS-11-4 alone, so every other step keeps the gates it
# read, and the four steps of plan 11-11 start from a checkout that holds it.
# One line, which the self-test rewrites in its fixture repository.
GATE_AMENDMENTS = {'f005cc91748c9b3ca95f677a4a33713d2c31265d': frozenset({'OS-04-2'}), '50ec1f8d379bac35d0dfe555b791bb75ba9e5b49': frozenset({'OS-06-2', 'OS-07-1'}), 'f0e18bdb924807f53eeb82988baaa20472373085': LATER_WAVE_STEPS, '66b9814bdcda2efae65b8b7c9802785541ec8551': LATER_WAVE_STEPS, '6017b101bc27e91302ab65b38383aa11d0e5e08c': LATER_WAVE_STEPS, '83e5783e0abbad9e2834b0691cd1d8f1baade2a8': LATER_WAVE_STEPS, 'a2252a33cbf314c5fdaa9a88a89560df6cfe8582': LATER_WAVE_STEPS, '55414d05f8d56e47f9a257b648e3497e4ffb9ce7': REVISION_4_STEPS, 'f43b351d3809bf782de84f9afe3bdafd02a243f8': REVISION_4_STEPS, '82c5cd9b2f4c819510c93524b1b4d07a1763148c': REVISION_4_STEPS, 'dcac9c8955dd82504d0c2d87a6b3addb160c8b32': REVISION_6_STEPS, '43d3dbd9f5be93839a5a334741125fcb637ea2b0': REVISION_7_STEPS, '924011867c2178ae9a4befeaa5766f2d25ea5c6d': REVISION_6_STEPS}


# Amendment 11: Amendment 3 of the gates was made after the two saved tracer runs of OS-11-1, which are read again and not
# run again, so rule G6-2 (h) reads a run against the newest commit of the gates apart from it.
AFTER_RUN_GATES = frozenset({'924011867c2178ae9a4befeaa5766f2d25ea5c6d'})


def run_gates_commit():
    """Rule G6-2 (h): the commit of 11-GATES.md a run must hold, the newest one apart from AFTER_RUN_GATES."""
    code, out = git('log', '--format=%H', '--', GATES)
    for commit in out.split() if code == 0 else []:
        if commit not in AFTER_RUN_GATES:
            return commit
    fail('not committed: ' + GATES)
    return None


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
# Revision 4 (group G10): a step of plan 11-21 never started when the record carries one of the plan's phase outcomes that
# precede it, and that outcome's cause holds there (decision 30 (b); the cap line `index-l` not approved; `G10-2: FAIL`
# before step OS-21-2). `G10-3 FAIL` follows step OS-21-2 and is no not-run reading of either step.
_G10_PREFIX = 'finance scorecard: not built'
LATER_CAUSES.update({
    (_G10_PREFIX, G10_OUTCOMES[0]): lambda b: later_reads(b, '30', 'b', ('site-l-index.md',)),
    (_G10_PREFIX, G10_OUTCOMES[1]): lambda b: cap_not_approved(b, 'index-l'),
    (_G10_PREFIX, G10_OUTCOMES[2]): lambda b: any_line(b, r'G10-2: FAIL \(', 'site-l-index.md'),
})
LATER_NOT_RUN.update({'OS-21-1': [[(_G10_PREFIX, G10_OUTCOMES[:2])]], 'OS-21-2': [[(_G10_PREFIX, G10_OUTCOMES[:3])]]})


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
    if args.step in REVISION_4_STEPS:
        # Rule G10-7 (Revision 4): both steps spend under the cap index-l; an estimate at or above the cap starts nothing
        # (`waiting for the owner: OS-21-1 (estimate above the cap index-l)`); the planning estimate precedes the preflight.
        state, amount = step_estimate(text(args.prices), args.step) if args.prices else ('missing', None)
        if state != 'estimated':
            fail(f'step {args.step}: no usable estimate in {args.prices or "(no --prices)"} ({state}); rule G10-7 reads it against the cap index-l')
        elif amount >= CAP_USD['index-l']:
            fail(f'step {args.step}: its estimate ${amount:.2f} is at or above the cap index-l ${CAP_USD["index-l"]:.2f}: waiting for the owner: {args.step} (estimate above the cap index-l) (rule G10-7)')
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
    # R-4 (Revision 3): `--then '<fixed line>'` or `--then-label L --then-record R2`: the next non-empty line after the
    # review line under every table equals that line.
    then = None
    if args.then is not None and args.then_label:
        fail('review-note takes --then or --then-label with --then-record, not both')
        return
    if args.then is not None:
        then = args.then
    elif args.then_label:
        if not args.then_record:
            fail('--then-label needs --then-record')
            return
        found = value(args.then_record, args.then_label)
        if found is None:
            return
        then = f'{args.then_label}: {plain(found)}'
    follow = re.compile(LINE + re.escape(then) + r'`?\s*(?:\[[^\n]*)?$') if then is not None else None
    tables = noted = index = 0
    while index < len(lines):
        if not lines[index].lstrip().startswith('|'):
            index += 1
            continue
        while index < len(lines) and lines[index].lstrip().startswith('|'):
            index += 1
        tables += 1
        rest = [line for line in lines[index:] if line.strip()]
        after = rest[0] if rest else ''
        good = bool(fixed.match(after))
        if follow is not None:
            good = good and len(rest) > 1 and bool(follow.match(rest[1]))
        noted += good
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
# Revision 4 (group G10, rule V-15): two read queries of plan 11-21. Row reads only; the texts above are unchanged.
_CURRENT_READY = "d.is_current and d.status = 'ready'"
SQL.update({
    # Rule G10-2 (f): the ingest fingerprints of one organisation's current, ready documents against a reference
    # organisation's (0801 documents.ingest_fingerprint); a missing value is one value of its own.
    'ingest-fingerprint': "select (select count(*) from public.documents d where d.tenant_key = '{tenant}' and " + _CURRENT_READY + ") as documents, "
                          "(select count(distinct coalesce(d.ingest_fingerprint, '')) from public.documents d where d.tenant_key = '{tenant}' and " + _CURRENT_READY + ") as fingerprints, "
                          "(select count(distinct coalesce(d.ingest_fingerprint, '')) from public.documents d where d.tenant_key = '{reference}' and " + _CURRENT_READY + ") as reference_fingerprints, "
                          "(select count(*) from public.documents d where d.tenant_key = '{tenant}' and " + _CURRENT_READY + " and not exists "
                          "(select 1 from public.documents r where r.tenant_key = '{reference}' and r.is_current and r.status = 'ready' "
                          "and r.ingest_fingerprint is not distinct from d.ingest_fingerprint)) as not_in_reference",
    # Write run W-21-2 on: the failed ingest jobs of one organisation (0351 ingestion_jobs), by error class in name order.
    'ingest-jobs-failed': "select count(*) as failed, coalesce((select string_agg(x.error_class || ' ' || x.jobs, ', ' order by x.error_class) from "
                          "(select coalesce(f.error_class, 'none') as error_class, count(*) as jobs from public.ingestion_jobs f "
                          "where f.tenant_key = '{tenant}' and f.kind = 'ingest' and f.status = 'failed' group by 1) x), '') as error_classes "
                          "from public.ingestion_jobs j where j.tenant_key = '{tenant}' and j.kind = 'ingest' and j.status = 'failed'",
})
# A query that answers one row per layer is read by its own command, never by `sql-expect`.
MULTI_ROW_SQL = ('term-layers',)
PROFILE_ID = r'[a-z0-9][a-z0-9.-]{0,62}'
SQL_PARTS = {'tenant': TENANT, 'user': UUID, 'owner': UUID, 'org_r': UUID, 'org_l': UUID, 'org_e': UUID, 'profile': PROFILE_ID, 'run': UUID,
             'reference': TENANT}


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
              'profile': args.profile or '', 'run': args.run or '', 'reference': args.reference or ''}
    if args.name == 'ingest-fingerprint' and args.tenant == args.reference:
        fail('query ingest-fingerprint reads one organisation against another: --tenant and --reference differ')
        return
    query = SQL[args.name]
    for key, part in values.items():
        query = query.replace('{' + key + '}', part)
    if not re.fullmatch(sql_pattern(args.name), query):
        fail(f'query {args.name} needs its parameters in their registered form (--tenant <tenant key>, --user <user id>, --owner <user id>, --org-r, --org-l, --org-e <organisation id>, --profile <profile id>, --run <run id>, --reference <tenant key>)')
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
            elif step in REGISTERED_LATER_STEPS and step_opened([body], step, args.preflight_dir or os.path.join(PRIV, 'preflight')):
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
            if step in REGISTERED_LATER_STEPS and step_opened([record], step, args.preflight_dir or os.path.join(PRIV, 'preflight')):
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
    if args.equals_label:
        # R-13 (Revision 3): the value equals the line of another record, `<record>::<label>`.
        other, _, other_label = args.equals_label.partition('::')
        wanted = plain(value(other, other_label) or '')
        if not wanted or said != wanted:
            fail(f'{args.record}: "{args.label}: {said[:60]}" differs from "{other_label}: {wanted[:60]}" in {other}')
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
    if (args.stage == 'redeployed') != bool(args.step):
        fail('--step OS-14-2|OS-14-4 is given with --stage redeployed, and only there (R-12)')
        return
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
    site = REC + '/site.md'
    site_body = text(site) if args.stage == 'redeployed' and os.path.isfile(site) else body
    deploy = plain(value(site if args.stage == 'redeployed' else record, 'deploy commit', need=False) or '') if site_body else ''
    starts = re.findall(LINE + ATTEMPT + r'owner started OS-04-1: (' + ISO_MINUTE + ')', site_body, re.M)
    failed = failed_builds(deployments, site_body, deploy, starts) if args.stage != 'created' else []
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
    if args.stage == 'redeployed':
        # R-12 (plan 11-24): every deployment comes from the release branch at the deploy commit of REC/site.md, and one
        # READY production deployment of it was created after the owner's minute of the step (OS-14-2 or OS-14-4).
        if not re.fullmatch(r'[0-9a-f]{40}', deploy or ''):
            fail(f'{site}: "deploy commit" is not a full commit hash')
        word = re.findall(LINE + r'owner started ' + re.escape(args.step) + r': (' + ISO_MINUTE + ')', body, re.M)
        if not word:
            fail(f'{record}: no line "owner started {args.step}: <UTC minute>"')
        fresh = 0
        for one in deployments:
            if one in failed:
                continue
            if one['branch'] != RELEASE_BRANCH or one['sha'] != deploy:
                fail(f'a deployment comes from branch {one["branch"]!r} at {str(one["sha"])[:12]} (state {one["state"]}, target {one["target"]}): not the deploy commit of site.md (G7-15; record the stop "deployment from another branch")')
            elif word and one['target'] == 'production' and one['state'] == 'READY' and isinstance(one['created'], (int, float)) and one['created'] >= minute_ms(word[-1]):
                fresh += 1
        if not fresh:
            fail(f'no READY production deployment of the deploy commit was created after the owner\'s word of {args.step} (G7-15; record the stop "deployment not READY")')
        print(f'stage redeployed ({args.step}): {fresh} new READY production deployment(s) of the deploy commit')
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
    primary = primary_language(args.decision_file) if args.stage in ('11-04', '11-14') else None
    # R-11 (plan 11-24): stage `11-14` is stage `11-04` plus exactly the deployable candidate lines of the record; `--allow`
    # lets an owner-set secret of stage `11-14` stand on the list of stage `11-04` (the key pasted before the state was read).
    owner_secrets = {one['name'] for one in site['variables'] if one.get('plan') == '11-14' and one.get('kind') == 'secret' and one.get('set_by') == 'owner'}
    extra = {}
    if args.allow and args.stage != '11-04':
        fail('--allow is given with --stage 11-04 only')
    for name in args.allow or []:
        if name not in owner_secrets:
            fail(f'--allow {name}: only an owner-set secret of stage 11-14 is allowed on the list of stage 11-04')
        elif name in have:
            extra[name] = 'secret'
    if args.stage == '11-14':
        if not args.candidate_record:
            fail('--stage 11-14 needs --candidate-record')
            return
        entries = {one['name']: one for one in site['variables'] if one.get('plan') == '11-14'}
        body = text(args.candidate_record)
        answer21, answer22 = decision_answer(body, '21'), decision_answer(body, '22')
        hosted_ok = (answer21 is not None and answer_reads(answer21, ['c']) and answer22 is not None and answer_reads(answer22, ['yes'])
                     and has_line(body, r'owner confirmed voyage opt-out: yes'))
        for name, said in sorted(setting_lines(body).items()):
            problem = setting_problem(name, said, entries)
            if problem:
                fail(f'{args.candidate_record}: {problem}')
            elif hosted_ok or not hosted_setting(name, said, entries):
                extra[name] = 'secret' if entries[name].get('kind') == 'secret' else said
        for name, said in sorted(extra.items()):
            found = have.get(name, [])
            if not found:
                fail(f'{args.env}: the deployable candidate variable {name} is missing')
                continue
            targets = set().union(*(found_targets for found_targets, _, _ in found))
            if 'production' not in targets or 'preview' not in targets:
                fail(f'{args.env}: {name} is not on Production and Preview')
            if said != 'secret' and any(isinstance(shown, str) and shown and shown != said for _, _, shown in found):
                fail(f'{args.env}: {name} reads another value than its candidate line')
    for name, said in sorted(extra.items()):
        if said == 'secret' and not {str(kind) for _, kind, _ in have.get(name, [])} <= {'sensitive'}:
            fail(f'{args.env}: {name} is a secret and is not stored as Sensitive')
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
    known = {one['name'] for one in site['variables'] if one.get('plan') in stages} | set(site['absent']) | set(extra)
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


G9_RULE = {'g9e': 'G9-4', 'g9t': 'G9-9'}


def g9_arm_lines(args, arm, name, words, sizes):
    """Rules G9-4, G9-9 and G9-10 (R-9): the derived lines of one arm of rule set g9e or g9t."""
    out = []
    if args.rules == 'g9e':
        if arm.get('report_only') is True:
            out.append((f'G9-4 {name}', 'upper bound, report only', False))
        return out
    targets, complete = arm.get('targets'), arm.get('complete')
    if not isinstance(targets, list) or not targets or not isinstance(complete, list) or any(code not in LANGS for code in targets + complete):
        fail(f'{args.results}: arm {name} carries no `targets` and `complete` lists of registry codes (G9-9)')
        return out
    for code in targets:
        if code not in complete:
            out.append((f'G9-9 target {code}', 'not run (target incomplete)', False))
            continue
        own = ['q:' + code] + [cell for cell in CELLS if cell.startswith(code + '->') and cell != f'{code}->{code}']
        readable = [one for one in own if sizes.get(one, 0) >= MIN_CELL]
        better = any(words.get(one) == 'shown better' for one in readable)
        worse = any(words.get(one) == 'shown worse' for one in readable + ([f'{code}->{code}'] if sizes.get(f'{code}->{code}', 0) >= MIN_CELL else []))
        out.append((f'G9-9 target {code}', 'kept' if better and not worse else 'not kept', False))
    if sorted(targets) == ['en', 'it']:
        met = any(words.get(one) == 'shown better' for one in ('cross', 'q:en', 'q:it'))
        out.append(('G9-10 zh condition', 'met' if met else 'not met', False))
    return out


def cmd_readings(args):
    """Rules G1-4 to G1-8 (`--rules g1`) and G4-2 to G4-5 (`--rules g4`): the reading lines of a record, recomputed from
    the results file of the experiment script and the sizes of its sets. The expected lines are printed. `--rules g6`
    (Revision 3): the readings of rules G6-9 to G6-11, G6-13, G6-14, G6-16 and G6-17 from `results.json`, `per-item.jsonl`
    and the DEV file. `--rules g7|g7b|g7s` (plan 11-24): the readings of rules G7-7 to G7-12 (`readings_g7_family`).
    Plan 11-25 (R-9): `--rules g8` the readings of rules G8-13 to G8-16 (`readings_g8`); `--rules g9e` every kind maps to
    `G9-4`, with `G9-4 <arm>: upper bound, report only` for an arm with `report_only: true` and no `worth a database profile`
    line; `--rules g9t` every kind maps to `G9-9`, with `G9-9 target <code>` (rule G9-9) and `G9-10 zh condition` for an arm
    with targets `en`, `it`; `--cells` also prints and requires the line of each of the nine cells. Amendment 7 (Revision 4):
    `--rules g10` the readings of rules G10-3, G10-4 and G10-8 (`readings_g10`)."""
    if args.rules == 'g8':
        readings_g8(args)
        return
    if args.rules == 'g6':
        readings_g6(args)
        return
    if args.rules in ('g7', 'g7b', 'g7s'):
        readings_g7_family(args)
        return
    if args.rules == 'g10':
        readings_g10(args)
        return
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
        rule = (G9_RULE[args.rules] if kind else None) if args.rules in G9_RULE else RULE_OF[args.rules].get(kind)
        if not rule or name in seen:
            fail(f'{args.results}: arm {name} has no registered kind (dense, lexical, fusion, rerank) or stands twice')
            continue
        seen.add(name)
        only = arm.get('applicable')
        if name == reference:
            lines.append((f'{rule} {name}', 'reference', False))
            continue
        if not status.startswith('run'):
            if status not in (NOT_RUN_ARM_G9T if args.rules == 'g9t' else NOT_RUN_ARM):
                fail(f'{args.results}: arm {name} has the status "{status}", which is no registered reading')
            if status == 'not run (host not reachable)' and not has_line(text(args.record), r'host skipped by the owner: \S+ \[owner ' + ISO_MINUTE):
                fail(f'{args.record}: arm {name} reads "{status}" and no line "host skipped by the owner: <host> [owner <UTC time>, words "..."]" stands: only the owner\'s reply `skip <host>` leaves a host out (rule G1-4)')
            lines.append((f'{rule} {name}', status, False))
            continue
        words = {}
        for set_name in POOLED + tuple(one for one in (CELLS if getattr(args, 'cells', False) else ()) if one not in (only or ())) + tuple(only or ()):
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
        if args.rules in G9_RULE:
            lines += g9_arm_lines(args, arm, name, words, sizes)
            continue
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
    if args.rules == 'g9e' and has_line(record, r'G9-4 \S+: (?:not )?worth a database profile'):
        fail(f'{args.record}: a line "G9-4 <arm>: worth a database profile" stands; rule G9-4 selects nothing on the site')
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


def doc_type_problems(wanted, lines, got=None, response=''):
    """Rule G2-6 (shared with rule G10-2 (d)): the manifest lines and the stored ready documents that do not carry the
    registered doc type, as messages."""
    problems = []
    if not lines:
        problems.append('the backfill manifests hold no line')
    if wanted == 'financial_report':
        off = sum(1 for line in lines if line.get('doc_type') != wanted)
    else:
        off = sum(1 for line in lines if line.get('doc_type') not in (None, '', 'general')) if wanted else 0
    if off:
        problems.append(f'{off} of {len(lines)} backfill manifest lines do not carry doc type {wanted} (G2-6)')
    if got is not None:
        stored = [row for row in got if row.get('status') == 'ready']
        if not stored:
            problems.append(f'{response}: no stored document is ready: no positive control')
        wrong = sum(1 for row in stored if row.get('doc_type') != wanted)
        if wrong:
            problems.append(f'{wrong} of {len(stored)} stored documents do not carry doc type {wanted} (G2-6)')
    return problems


def cmd_doc_type(args):
    """Rule G2-6: every backfill manifest line carries the registered doc type, and so does every stored document."""
    wanted = registered_doc_type(args.decision_file)
    lines = [line for path in args.manifest for line in rows(path)]
    got = sql_rows('tenant-documents', args.request or '', args.response)[1] if args.response else None
    for problem in doc_type_problems(wanted, lines, got, args.response):
        fail(problem)
    if args.record and wanted and plain(value(args.record, 'doc type')) != wanted:
        fail(f'{args.record}: "doc type" is not {wanted}')


def ingest_counts(manifest, got):
    """Rules G2-3 and G2-4 (shared with rule G10-2 (c)): completeness, identity and version lineages (D-31) of one
    organisation's stored documents against the corpus manifest. None when the manifest or the answer is empty."""
    hashes = {row['sha256_md'] for row in manifest}
    ready = [row for row in got if row.get('status') == 'ready']
    stored = {row.get('file_sha256') for row in ready}
    if not manifest or not ready:
        return None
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
    return {'files': len(hashes), 'ready': done, 'rate': rate, 'foreign': foreign, 'doubled': doubled, 'versioned': len(versioned),
            'two_current': two_current, 'stale': stale}


def cmd_ingest_check(args):
    """Rules G2-3 and G2-4: completeness, identity and version lineages (D-31) of the baseline ingest, recomputed from the
    manifest and the saved answer of the registered query `tenant-documents`."""
    manifest = manifest_rows(args.manifest)
    _, got = sql_rows('tenant-documents', args.request, args.response)
    counts = ingest_counts(manifest, got)
    if counts is None:
        fail('the manifest is empty or the saved answer holds no ready document')
        return
    files, done, rate, foreign, doubled = counts['files'], counts['ready'], counts['rate'], counts['foreign'], counts['doubled']
    two_current, stale = counts['two_current'], counts['stale']
    for label, amount in (('manifest files', files), ('files ready', done), ('stored documents outside the manifest', len(foreign)), ('files stored twice as current', doubled),
                          ('version lineages', counts['versioned']), ('version lineages with two current versions', two_current)):
        if integer(args.record, label) != amount:
            fail(f'{args.record}: "{label}" differs from the recomputed {amount}')
    reading_agrees(args.record, 'G2-3', [] if rate >= 0.99 else [f'{done} of {files} manifest files are ready ({rate:.4f}), at least 0.99 needed'])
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


# ---------------------------------------------------------------- Revision 3, group G6: the run route, the tracer and the ladder on R (plan 11-11)

EMPTY_SHA = hashlib.sha256(b'').hexdigest()
PROMPT_VARIABLES = ('RAG_SYSTEM_PROMPT', 'RAG_PRE_CONTEXT', 'RAG_POST_CONTEXT')
RECORDED_IN_TRACE = ('RAG_APP_INTERNAL_URL',)
# Rule G6-1: `<arm>[-twin][.repeat|.served|.attempt-N]`; the arm is the name without the twin suffix and the role.
RUN_NAME = re.compile(r'^(?P<arm>[a-z0-9][a-z0-9-]*?)(?P<twin>-twin)?(?:\.(?P<role>repeat|served|attempt-[0-9]+))?$')
# Rule G6-8: the arms of the ladder in table order, with their base and kind; f0-default is probed only (G6-7).
G6_ARMS = {'f2-v2-dense': (None, 'dense'), 'f2r-legacy-rule': ('f2-v2-dense', 'served'), 'f3-lexical': ('f2-v2-dense', 'lexical'),
           'f4-bm25': ('f3-lexical', 'lexical'), 'f5l-local-rerank': ('f3-lexical', 'rerank'), 'f5v-voyage-rerank': ('f3-lexical', 'rerank'),
           'f5vf-voyage-lite': ('f3-lexical', 'rerank'), 'f5vd-voyage-rerank-dense': ('f2-v2-dense', 'rerank')}
G6_REFERENCE = 'f2-v2-dense'
G6_HOSTED = ('f5v-voyage-rerank', 'f5vf-voyage-lite', 'f5vd-voyage-rerank-dense')
G6_HOSTED_MODEL = {'f5v-voyage-rerank': 'rerank-3', 'f5vf-voyage-lite': 'rerank-3-lite', 'f5vd-voyage-rerank-dense': 'rerank-3'}
G6_LEXICAL = ('f3-lexical', 'f4-bm25', 'f5l-local-rerank', 'f5v-voyage-rerank', 'f5vf-voyage-lite')
G6_EXTRA_PAIRS = (('f5vf-voyage-lite', 'f5v-voyage-rerank'), ('f5v-voyage-rerank', 'f5vd-voyage-rerank-dense'))
G6_SEED, G6_RESAMPLES, G6_METRIC = 20261128, 10_000, 'recall_at_10'
G6_FIXED = {'G6-13': 'reported only; no threshold proposed (D-32)',
            'no activation': 'no profile, binding, chunking profile, default or site variable was changed (D-32)',
            'G6-16': 'preview deployment, report only; no budget read'}  # Revision 6 (G6-R6)
G6_READINGS = ('not run (lexical version of R)', 'not run (owner decision 18 (b))', 'not run (write W-11-1 not made)', 'not run (statistics not ready)',
               'not proven (BM25 serving)', 'not run (host not reachable)', 'not run (cap)', 'not run (cap not approved)', 'not run (owner decision 11)',
               'not run (no price line)')
PARITY_FULL = 0.90
RERANK_SHARE = 0.95
SITE_LEXICAL_VERSION = 2
# Rule G7 (item 2): the request options a run may carry; a value `@<record>::<label>` is read from that line.
REQUEST_OPTIONS = {'embedding_profile': ('voyage-4-large-1024', 'qwen3-8b-1024'),
                   'embedding_bindings': ('financial_report:voyage-finance-2-1024',), 'domain_control_leg': ('financial_report',)}


def json_or_none(path):
    try:
        with open(path, encoding='utf-8') as handle:
            return json.load(handle)
    except (OSError, ValueError):
        return None


def config_file(name):
    """A registered file of configs/ by its stem (`f3-lexical`, `f3-lexical-twin`, `f9t-doctr.delta`)."""
    return json_or_none(os.path.join(CONFIGS, name + '.json'))


def site_constants():
    """Rule V-13: the fixed `RAG_*` values of the site table and the primary language of owner decision 3."""
    found = {one['name']: one.get('value') for one in site_variables().get('variables', []) if one.get('kind') == 'fixed' and one['name'].startswith('RAG_')}
    readme = REC + '/README.md'
    answer = plain(decision_answer(text(readme), '3') or '') if os.path.isfile(readme) else ''
    code = answer.split()[0].strip('`').rstrip('.,;') if answer else ''
    found['RAG_PRIMARY_LANGUAGE'] = code if code in LANGS else None
    return found


def item_type(item_id):
    match = ID_RULE.match(str(item_id or ''))
    return match.group(1) if match else None


def traces_of(folder):
    path = os.path.join(folder, 'traces.jsonl')
    return rows(path) if os.path.isfile(path) else []


def find_runs(direct, roots):
    """Run directories named directly and found at any depth below the roots; `.attempt-N` directories are skipped and a
    named directory that does not exist counts as empty."""
    runs = [folder for folder in direct or [] if os.path.isfile(os.path.join(folder, 'run.json'))]
    runs += [folder for folder in run_dirs_under(roots, attempts=False)]
    return sorted(set(os.path.normpath(folder) for folder in runs))


def label_value(spec):
    """`@<record>::<label>` read from that record line (provenance dropped); None for any other form."""
    if not spec.startswith('@') or '::' not in spec:
        return None
    record, _, label = spec[1:].partition('::')
    return plain(value(record, label) or '')


RANK_SOURCES = ('twin-kept', 'candidates', 'twin-candidates')
TWIN_RANK_SOURCES = ('twin-kept', 'twin-candidates')


def rank_source(record):
    said = plain(value(record, 'rank source', need=False) or '')
    return said.split()[0] if said else None


def tenant_documents(request, response):
    found, got = sql_rows('tenant-documents', request, response)
    return found.get('tenant'), {str(row.get('document_id')) for row in got if row.get('document_id')}, got


def g6_check_run(folder, expected, args, items_by_id, documents, mode, base_env=None, base_overrides=None, base_name=None, base_path=None):
    """Rules G6-2 to G6-4 on one run directory. Returns (traces, config hash) or (None, None)."""
    name = os.path.basename(folder)
    match = RUN_NAME.match(name)
    manifest = json_or_none(os.path.join(folder, 'run.json'))
    traces = traces_of(folder)
    if not isinstance(manifest, dict) or not traces:
        fail(f'{name}: no run.json or no trace in {folder}')
        return None, None
    used = json_or_none(os.path.join(folder, 'arm.json'))
    if base_env is not None:
        wanted_env, wanted_overrides, file_name, file_path = base_env, base_overrides, base_name, base_path
    else:
        if not match or (match.group('arm') not in G6_ARMS and config_file(match.group('arm')) is None and match.group('arm') != 'f0-default'):
            fail(f'{name}: the directory name names no registered arm (<arm>[-twin][.repeat|.served|.attempt-N], rule G6-1)')
            return None, None
        stem = match.group('arm') + (match.group('twin') or '')
        registered = config_file(stem)
        if registered is None:
            fail(f'{name}: configs/{stem}.json is not a registered file')
            return None, None
        if used != registered:
            fail(f'{name}: arm.json is not the registered file configs/{stem}.json (rule G6-1)')
        wanted_env, wanted_overrides, file_name, file_path = registered.get('env') or {}, registered.get('overrides') or {}, registered.get('name'), os.path.join(CONFIGS, stem + '.json')
        if args.plus:
            delta = json_or_none(args.plus) or {}
            wanted_env = dict(wanted_env, **(delta.get('env') or {}))
            wanted_overrides = dict(wanted_overrides, **(delta.get('overrides') or {}))
        if mode and match.group('role') not in ('served',) and match.group('arm') not in ('f2r-legacy-rule', 'f0-default'):
            if mode == 'candidates' and match.group('twin'):
                fail(f'{name}: a twin file was run as a reading run under "rank source: candidates" (rule G6-6 c)')
            if mode in TWIN_RANK_SOURCES and not match.group('twin') and match.group('arm') in G6_ARMS:
                fail(f'{name}: the arm file was run as a reading run under "rank source: {mode}"; the reading run uses its twin file (rule G6-6 c)')
    effective = traces[0].get('effective_config') or {}
    env, digests = effective.get('rag_env') or {}, effective.get('rag_prompt_sha256') or {}
    constants = site_constants()
    for key, wanted in sorted(wanted_env.items()):
        if env.get(key) != wanted:
            fail(f'{name}: the trace has {key}={env.get(key)!r}, the registered file {wanted!r} (G6-2 a)')
    for key in sorted(set(env) - set(wanted_env)):
        if key in constants:
            if constants[key] is not None and env[key] != constants[key]:
                fail(f'{name}: site constant {key}={env[key]!r}, rule V-13 fixes {constants[key]!r} (G6-2 b)')
        elif key not in RECORDED_IN_TRACE:
            fail(f'{name}: the trace carries {key}, which neither the registered file nor rule V-13 gives (G6-2 b)')
    for key in PROMPT_VARIABLES:
        if digests.get(key) != EMPTY_SHA:
            fail(f'{name}: the digest of {key} is not that of the empty string (G6-2 c)')
    if effective.get('deployment_mode') != DEPLOYMENT_MODE:
        fail(f'{name}: deployment mode {effective.get("deployment_mode")!r}, the finance project runs {DEPLOYMENT_MODE!r} (G6-2 d)')
    hashes = {trace.get('config_hash') for trace in traces}
    retrieval = {trace.get('retrieval_config_hash') for trace in traces}
    if len(hashes) != 1 or len(retrieval) != 1:
        fail(f'{name}: {len(hashes)} config hashes and {len(retrieval)} retrieval config hashes; one of each (G6-2 e)')
    recorded = manifest.get('run_config') or {}
    loose = lambda mapping: {k: v for k, v in (mapping or {}).items() if v is not None}
    names = {file_name} | ({(json_or_none(args.plus) or {}).get('name')} if args.plus else set())
    if recorded.get('name') not in names or loose(recorded.get('overrides')) != loose(wanted_overrides):
        fail(f'{name}: run.json names another run config or other overrides than the registered file (G6-2 f)')
    if os.path.isfile(os.path.join(folder, 'env.sh')) and file_path:
        from types import SimpleNamespace
        cmd_env_sh(SimpleNamespace(file=os.path.join(folder, 'env.sh'), arm=file_path, decision_file=REC + '/README.md', plus=args.plus,
                                   allow=['RAG_EVAL_ENDPOINT_ENABLED', 'RAG_EVAL_SECRET', 'RAG_EVAL_ALLOWED_SCOPES']))
    elif file_path:
        fail(f'{name}: no env.sh in the run directory (G6-2 g)')
    for path in [GATES] + ([file_path] if file_path else []) + ([args.plus] if args.plus else []):
        if not is_ancestor(run_gates_commit() if path == GATES else last_commit(path), manifest.get('git_sha')):
            fail(f'{name}: the run started from a commit without {os.path.basename(path)} (G6-2 h)')
        if git('diff', '--quiet', 'HEAD', '--', path)[0] != 0:
            fail(f'{name}: {os.path.basename(path)} differs from HEAD (G6-2 h)')
    # Rule G6-3: the stage the arm adds is served.
    with_candidates = [trace for trace in traces if trace.get('candidates')]
    if wanted_env.get('RAG_LEXICAL_SEARCH') == 'true':
        if not any('lexical:0' in (one.get('legs') or {}) for trace in with_candidates for one in trace['candidates']):
            fail(f'{name}: no candidate carries a lexical:0 rank; the lexical leg did not serve (G6-3)')
    if wanted_env.get('RAG_RERANKER', 'none') != 'none':
        served = 0
        for trace in with_candidates:
            scores = [one.get('rerank_score') for one in trace['candidates']]
            if (trace.get('stage_status') or {}).get('rerank') == 'ok' and all(isinstance(one, (int, float)) for one in scores) and all(a >= b for a, b in zip(scores, scores[1:])):
                served += 1
        if not with_candidates or served < RERANK_SHARE * len(with_candidates):
            fail(f'{name}: the reranker served with non-increasing scores on {served} of {len(with_candidates)} requests with candidates; at least 95% (G6-3)')
    lexical = args.trace_lexical_version if args.trace_lexical_version is not None else SITE_LEXICAL_VERSION
    shown = sorted({str((trace.get('retrieval_versions') or {}).get('lexical')) for trace in traces})
    if shown != [str(lexical)]:
        fail(f'{name}: the traces show lexical version(s) {", ".join(shown)}, {lexical} expected (G6-3)')
    # Rule G6-4: counts and tenant.
    ids = [str(trace.get('item_id')) for trace in traces]
    if len(set(ids)) != len(ids):
        fail(f'{name}: an item is run twice')
    if manifest.get('item_count') != len(traces) or (expected is not None and len(traces) != expected):
        fail(f'{name}: {len(traces)} traces, run.json counts {manifest.get("item_count")}, the item file holds {expected} (G6-4)')
    if set(ids) != set(items_by_id):
        fail(f'{name}: the traced items are not the items of the item file (G6-4)')
    count = lambda pairs, key: sorted({k: sum(1 for one in pairs if key(one) == k) for k in {key(one) for one in pairs}}.items())
    category = lambda item_id: (items_by_id.get(item_id) or {}).get('category') or TYPE_CATEGORY.get(item_type(item_id))
    if count(ids, category) != count(list(items_by_id), category) or count(ids, item_type) != count(list(items_by_id), item_type):
        fail(f'{name}: the counts per category or per type differ between the item file and the traces (G6-4)')
    if args.scored:
        scored = [str(row.get('item_id')) for row in rows(args.scored) if os.path.basename(str(row.get('run', '')).rstrip('/')) == name]
        if sorted(scored) != sorted(ids) or count(scored, category) != count(ids, category):
            fail(f'{name}: the scored rows of this run ({len(scored)}) are not its traced items, overall, per category and per type (G6-4)')
    outside = sorted({str(one.get('document_id')) for trace in traces for one in trace.get('candidates') or []} - documents)
    if outside:
        fail(f'{name}: {len(outside)} candidate document(s) are not documents of the organisation in the saved tenant-documents answer, e.g. {outside[0]} (G6-4)')
    if any(trace.get('answer') not in (None, '') for trace in traces) or any((trace.get('effective_config') or {}).get('generator_model') is not None for trace in traces):
        fail(f'{name}: a trace carries an answer or a generator model; the site arms send no include_answer (G6-4)')
    return traces, sorted(hashes)[0] if hashes and None not in hashes else None


def cmd_run(args):
    """Rules G6-1 to G6-4 (R-2): every run directory named or found is an accepted run of its registered file on the item
    file and the organisation of the saved tenant answer. Items 2 to 4 add the request options, the BM25 control, a delta
    on the reading-run file of a base (`--base "@<record>::<label>" --plus <delta>`), the off side, and the terminology
    layer version. Prints `<run>: <n> items, config <12 hex>` per run."""
    runs = find_runs(args.run, args.runs_under)
    if len(runs) < args.min_runs:
        fail(f'{len(runs)} run(s) found, at least {args.min_runs} expected')
    items = rows(args.items) if os.path.isfile(args.items) else []
    if not items:
        fail(f'the item file is empty or missing: {args.items}')
    items_by_id = {str(item.get('id')): item for item in items}
    if args.items_sha_record and value(args.items_sha_record, args.items_sha_label) != sha(args.items):
        fail(f'the item file hash differs from "{args.items_sha_label}" in {args.items_sha_record}')
    if args.count_record and integer(args.count_record, args.count_label) != len(items):
        fail(f'the item file holds {len(items)} items; "{args.count_label}" in {args.count_record} says otherwise')
    _, documents, _ = tenant_documents(args.tenant_request, args.tenant_documents)
    mode = rank_source(args.mode_record) if args.mode_record else None
    if args.mode_record and mode not in RANK_SOURCES:
        fail(f'{args.mode_record}: no line "rank source: twin-kept|candidates|twin-candidates"')
    base_env = base_overrides = base_name = base_path = None
    if args.base:
        said = label_value(args.base)
        word = said.split()[0] if said else ''
        stem = word + ('-twin' if mode in TWIN_RANK_SOURCES and config_file(word + '-twin') else '')
        base = config_file(stem) if word else None
        if base is None:
            fail(f'--base {args.base}: its value names no registered file of configs/ ({word or "empty"})')
        else:
            delta = json_or_none(args.plus) if args.plus else {}
            if args.plus and (not isinstance(delta, dict) or 'base' not in delta):
                fail(f'{args.plus} is not a registered delta file')
                delta = {}
            base_env = dict(base.get('env') or {}, **(delta.get('env') or {}))
            base_overrides = dict(base.get('overrides') or {}, **(delta.get('overrides') or {}))
            base_name = base.get('name')
            base_path = os.path.join(CONFIGS, stem + '.json')
            for folder in runs:
                used = json_or_none(os.path.join(folder, 'arm.json'))
                if used not in (base, {'arm': stem, 'plus': os.path.basename(args.plus or '')}):
                    fail(f'{os.path.basename(folder)}: arm.json names neither configs/{stem}.json nor it with the delta (rule G6-1)')
    options = {}
    for spec in args.request_option or []:
        name, _, said = spec.partition('=')
        said = label_value(said) if said.startswith('@') else said
        if name not in REQUEST_OPTIONS:
            fail(f'--request-option {name}: not an option rule G7 registers')
            continue
        options[name] = said
    nothing = any(said == 'none' for said in options.values())
    if nothing:
        if runs:
            fail(f'a request option reads "none" in its record, and {len(runs)} run(s) stand under the roots')
        return
    for name, said in options.items():
        if said not in REQUEST_OPTIONS[name]:
            fail(f'--request-option {name}={said}: not a registered value ({", ".join(REQUEST_OPTIONS[name])})')
    control_hash = (traces_of(args.config_differs_from)[:1] or [{}])[0].get('retrieval_config_hash') if args.config_differs_from else None
    if args.config_differs_from and not control_hash:
        fail(f'{args.config_differs_from}: the off-side run has no retrieval configuration hash')
    version = integer(args.terms_version_record, args.terms_version_label) if args.terms_version_record else None
    for folder in runs:
        name = os.path.basename(folder)
        traces, config = g6_check_run(folder, len(items) or None, args, items_by_id, documents, mode, base_env, base_overrides, base_name, base_path)
        if traces is None:
            continue
        manifest = json_or_none(os.path.join(folder, 'run.json')) or {}
        held = {k: v for k, v in (manifest.get('request_options') or {}).items() if k in REQUEST_OPTIONS and v is not None}
        held = {k: ('financial_report:' + str(v.get('financial_report')) if k == 'embedding_bindings' and isinstance(v, dict) else str(v)) for k, v in held.items()}
        if held != options:
            fail(f'{name}: run.json carries the request options {sorted(held)} beside the organisation, {sorted(options)} given (rule G7)')
        if control_hash and traces[0].get('retrieval_config_hash') in (None, control_hash):
            fail(f'{name}: the retrieval configuration hash equals the off side\'s; the added switch did not reach retrieval')
        if version is not None:
            first = traces[0]
            seen = ((first.get('stage_counts') or {}).get('terminology') or {}).get('workspace_version')
            if (first.get('stage_status') or {}).get('terminology') != 'ok' or seen != version:
                fail(f'{name}: the first trace shows terminology layer version {seen!r}, the record {version!r}, or the stage did not run')
        if args.bm25_control:
            env = ((traces[0].get('effective_config') or {}).get('rag_env') or {})
            if env.get('RAG_LEXICAL_SCORING') == 'bm25':
                bm25_check(folder, os.path.join(folder, 'process.log'), args.bm25_control,
                           [os.path.join(folder, 'lexstats-before.txt'), os.path.join(folder, 'lexstats-after.txt')], 30, 5)
        print(f'{name}: {len(traces)} items, config {str(config or "")[:12]}')


def lexical_ranks(folder):
    out = {}
    for trace in traces_of(folder):
        out[str(trace.get('item_id'))] = {one.get('chunk_id'): one['legs']['lexical:0'] for one in trace.get('candidates') or [] if 'lexical:0' in (one.get('legs') or {})}
    return out


def bm25_check(folder, log_path, control, stats_paths, min_items, min_chunks):
    """The BM25 check of rule G6-3: (a) the statistics check exits 0 before and after; (b) the startup line and no failed
    BM25 call; (c) the lexical ranks differ from the ts_rank_cd control on at least half of 30 or more comparable items."""
    if len(stats_paths or []) < 2:
        fail('the statistics check before and after the run is needed (BM25 check a)')
    for path in stats_paths or []:
        said = [line.strip() for line in text(path).splitlines() if line.strip()]
        if not said or said[-1] != 'exit: 0':
            fail(f'{path}: the lexical statistics check did not end "exit: 0" (BM25 check a)')
    log = text(log_path)
    ready = re.findall(r'RAG_LEXICAL_SCORING=bm25: tenants with ready lexical statistics: ([0-9]+)', log)
    if not ready or int(ready[-1]) < 1:
        fail(f'{log_path}: no startup line of BM25 scoring with at least one ready tenant (BM25 check b)')
    if 'rag_bm25_search_chunks failed' in log:
        fail(f'{log_path}: a failed BM25 call (BM25 check b)')
    if control:
        bm25, twin = lexical_ranks(folder), lexical_ranks(control)
        both = [one for one in bm25 if one in twin and len(bm25[one]) >= min_chunks and len(twin[one]) >= min_chunks]
        different = sum(1 for one in both if bm25[one] != twin[one])
        print(f'lexical ranking differs from the ts_rank_cd control: {different} of {len(both)}')
        if len(both) < min_items:
            fail(f'only {len(both)} comparable items, {min_items} needed (BM25 check c)')
        elif different * 2 < len(both):
            fail('the lexical ranks equal the ts_rank_cd control on more than half of the comparable items (BM25 check c)')


def cmd_bm25(args):
    """The BM25 check of rule G6-3, parts (a) to (c), on one run of `f4-bm25` (and its `ts_rank_cd` control)."""
    if not traces_of(args.run):
        fail(f'no trace in {args.run}')
    bm25_check(args.run, args.log, args.control, args.lexstats, args.min_items, args.min_chunks)


def cmd_run_usage(args):
    """Prints the usage lines of one run (rule G6-18): a `computed` line, basis `query_bytes`, for its question embeddings
    and, with `--rerank`, a `response` line with the rerank tokens its traces carry; or (item 2) the `computed` line, basis
    `reembed_tokens`, of a completed re-embed run. It writes nothing."""
    pair = lambda said: tuple(said.split(':', 1)) if said and ':' in said and all(said.split(':', 1)) else None
    embedding = pair(args.embedding)
    if not re.fullmatch(r'OS-[0-9]{2}-[0-9]', args.step or '') or not embedding:
        fail('run-usage needs --step <step id> and --embedding <provider>:<model>')
        return
    named = {'arm': args.arm} if args.arm else {}
    out = []
    if args.reembed_request or args.reembed_response:
        found, got = sql_rows('reembed-run', args.reembed_request, args.reembed_response)
        row = got[0] if len(got) == 1 else {}
        if row.get('status') != 'completed' or number(row.get('tokens')) is None:
            fail(f'{args.reembed_response}: the re-embed run is not completed or carries no token count')
            return
        out.append({'step': args.step, 'provider': embedding[0], 'model': embedding[1], 'unit': 'tokens', 'quantity': number(row.get('tokens')),
                    'reported_by': 'computed', 'basis': 'reembed_tokens', 'request': args.reembed_request, 'response': args.reembed_response, 'run': found.get('run')})
    else:
        if not args.run or not traces_of(args.run):
            fail(f'{args.run}: no readable trace')
            return
        folder = os.path.normpath(args.run)
        out.append({'step': args.step, 'provider': embedding[0], 'model': embedding[1], 'unit': 'tokens', 'quantity': query_bytes(folder),
                    'reported_by': 'computed', 'basis': 'query_bytes', 'run': folder, **named})
        if args.rerank:
            who = pair(args.rerank)
            if not who:
                fail('--rerank takes <provider>:<model>')
                return
            out.append({'step': args.step, 'provider': who[0], 'model': who[1], 'unit': 'tokens', 'quantity': rerank_tokens(folder),
                        'reported_by': 'response', 'run': folder, **named})
    for line in out:
        print(json.dumps(line, sort_keys=True))


INDEX_COLUMNS = ('documents', 'chunks', 'chunks_current_ready', 'lexical_min', 'lexical_max', 'legacy_vectors', 'active_profile')


def index_line(row):
    return (f'{row.get("chunks")} chunks, lexical version {row.get("lexical_min")}, legacy vectors {row.get("legacy_vectors")}, '
            f'profile vectors {row.get("profile_vectors")}, statistics {row.get("stats_state")}, active profile {row.get("active_profile")}')


def cmd_index_state(args):
    """Rules G6-5 and G6-14 (R-1): the registered query `index-state` read before and after: the same organisation, every
    column equal but the statistics state (and the profile vectors by `--added-vectors-label`), one lexical version; the
    record lines carry the answers' values; the statistics state changes only with the default labels and `owner go W-11-1`.
    Revision 4, rule G10-1: `--not-compared profile_vectors` prints that column of both reads and does not compare it; every
    other column, the statistics state among them, must agree (R before and after plan 11-21)."""
    if args.not_compared and args.added_vectors_label:
        fail('--not-compared profile_vectors and --added-vectors-label exclude each other (rule G10-1 does not compare the column)')
        return
    read = []
    for label, request, response in ((args.before_label, args.before_request, args.before_response), (args.after_label, args.after_request, args.after_response)):
        found, got = sql_rows('index-state', request, response)
        row = got[0] if len(got) == 1 else None
        if row is None:
            fail(f'{response}: one row is expected, {len(got)} returned')
            return
        if number(row.get('lexical_min')) is None or row.get('lexical_min') != row.get('lexical_max'):
            fail(f'{response}: the chunks of the organisation carry more than one lexical version, or none')
        wanted = index_line(row)
        said = plain(value(args.record, label) or '')
        print(f'{label}: {wanted}')
        if said != wanted:
            fail(f'{args.record}: "{label}: {said}" does not carry the answer\'s values "{wanted}"')
        read.append((found.get('tenant'), row))
    (tenant_a, before), (tenant_b, after) = read
    if tenant_a != tenant_b:
        fail('the two reads name two organisations')
    for column in INDEX_COLUMNS:
        if str(before.get(column)) != str(after.get(column)):
            fail(f'{column} changed between the two reads ({before.get(column)} to {after.get(column)})')
    if args.not_compared:
        print(f'profile vectors (not compared, rule G10-1): {before.get("profile_vectors")} before, {after.get("profile_vectors")} after')
        if before.get('stats_state') != after.get('stats_state'):
            fail(f'the statistics state changed ({before.get("stats_state")} to {after.get("stats_state")}): rule G10-1 compares it')
        said = plain(value(args.record, args.pass_label) or '')
        if said != 'PASS':
            fail(f'{args.record}: no line "{args.pass_label}: PASS"')
        return
    added = 0
    if args.added_vectors_label:
        added = integer(args.record, args.added_vectors_label)
    if number(after.get('profile_vectors')) is None or number(before.get('profile_vectors')) is None or number(after.get('profile_vectors')) - number(before.get('profile_vectors')) != (added or 0):
        fail(f'profile_vectors changed by {None if number(after.get("profile_vectors")) is None else number(after.get("profile_vectors")) - (number(before.get("profile_vectors")) or 0)}, {added or 0} expected')
    if before.get('stats_state') != after.get('stats_state'):
        defaults = (args.before_label, args.after_label, args.pass_label) == ('R before', 'R after', 'G6-5')
        if not defaults or not has_line(text(args.record), r'owner go W-11-1: ' + ISO_MINUTE):
            fail(f'the statistics state changed ({before.get("stats_state")} to {after.get("stats_state")}) without the line "owner go W-11-1" of rule G6-5')
    said = plain(value(args.record, args.pass_label) or '')
    if said != 'PASS':
        fail(f'{args.record}: no line "{args.pass_label}: PASS"')


MIGRATION_FILES = tuple(range(1026, 1034))
MIGRATIONS_REQUIRED = (1028, 1029, 1030, 1031)


def cmd_migration_state(args):
    """Rule G6-15: the record carries `migration <n>: applied|not applied` for 1026 to 1033 as the saved answer of
    `newer-migrations` gives them, and 1028 to 1031 read applied."""
    _, got = sql_rows('newer-migrations', args.request, args.response)
    row = got[0] if len(got) == 1 else None
    if row is None:
        fail(f'{args.response}: one row is expected, {len(got)} returned')
        return
    for number_ in MIGRATION_FILES:
        found = row.get(f'm{number_}')
        if not isinstance(found, bool):
            fail(f'{args.response}: m{number_} is not a boolean')
            continue
        wanted = 'applied' if found else 'not applied'
        print(f'migration {number_}: {wanted}')
        if plain(value(args.record, f'migration {number_}') or '') != wanted:
            fail(f'{args.record}: the line "migration {number_}" does not read "{wanted}"')
        if number_ in MIGRATIONS_REQUIRED and not found:
            fail(f'migration {number_} is not applied; 1028 to 1031 must be (rule G6-15: plan 11-11 stopped: migration state)')


def cmd_probe_a(args):
    """Rule G6-7: `Reference A probe: served` needs at least --min traces, each with a candidate; anything else reads
    `not servable on R (<reason kind>)`."""
    traces = traces_of(args.run)
    served = len(traces) >= args.min and all(trace.get('candidates') for trace in traces)
    said = plain(value(args.record, 'Reference A probe') or '')
    if served and said != 'served':
        fail(f'{args.record}: "Reference A probe: {said}"; the traces give "served" (G6-7)')
    if not served and not re.fullmatch(r'not servable on R \([^)\n]+\)', said):
        fail(f'{args.record}: "Reference A probe: {said}"; the traces give "not servable on R (<reason kind>)" (G6-7)')
    if args.log and not os.path.isfile(args.log):
        fail(f'{args.log}: the process log of the probe is missing')


def g6_subset(items):
    """Rule G6-6 (a): the 20 tracer items, chosen by random.Random(20261128) from each stratum sorted by id, in order."""
    import random
    rng = random.Random(G6_SEED)
    pool = sorted(items, key=lambda item: str(item.get('id')))
    taken = []

    def pick(test):
        left = [item for item in pool if item not in taken and test(item)]
        if left:
            taken.append(rng.choice(left))
        return bool(left)
    kind = lambda item: item_type(item.get('id'))
    complete = True
    for cell in SAME_CELLS:
        complete &= pick(lambda item, c=cell: kind(item) == 'fl' and item_cell(item) == c)
    for cell in ('en->en', 'it->it'):
        for code in ('tv', 'cv'):
            complete &= pick(lambda item, c=cell, t=code: kind(item) == t and item_cell(item) == c)
    for code in ('tv', 'cv'):
        complete &= pick(lambda item, t=code: kind(item) == t)
    for cell in PAIR_CELLS:
        complete &= pick(lambda item, c=cell: item.get('answerable') is True and item_cell(item) == c)
    for code in ('n1', 'n2', 'n3', 'n4'):
        complete &= pick(lambda item, t=code: kind(item) == t)
    covered = {item.get('language') for item in taken if str(kind(item)).startswith('n')}
    missing = [code for code in LANGS if code not in covered]
    complete &= pick(lambda item: str(kind(item)).startswith('n') and (not missing or item.get('language') in missing))
    return taken, complete


def cmd_subset(args):
    """Rule G6-6 (a): the tracer subset holds 20 lines of the DEV file, exactly the composition the seed gives, and the
    record carries its hash."""
    if args.strata != 'g6':
        fail('subset knows the strata g6 only')
        return
    dev_lines = {line.strip() for line in text(args.of).splitlines() if line.strip()}
    lines = [line.strip() for line in text(args.file).splitlines() if line.strip()]
    if len(lines) != 20:
        fail(f'{args.file}: {len(lines)} lines, 20 expected')
    if any(line not in dev_lines for line in lines):
        fail(f'{args.file}: a line is not a line of the DEV file')
    wanted, complete = g6_subset(rows(args.of))
    if not complete or sorted(str(item.get('id')) for item in wanted) != sorted(str(json.loads(line).get('id')) for line in lines if line.startswith('{')):
        fail(f'{args.file}: the items are not the composition rule G6-6 (a) gives with random.Random({G6_SEED})')
    if value(args.record, args.label) != sha(args.file):
        fail(f'{args.record}: "{args.label}" is not the SHA-256 of {args.file}')
    print(f'tracer subset: {len(lines)} items, {sum(1 for item in wanted if item.get("answerable") is True)} answerable')


def kept_ids(trace):
    return [one.get('chunk_id') for one in trace.get('kept') or []]


def cmd_rank_source(args):
    """Rule G6-6 (c): the refusal-stage switch, the kept depth of the twin and the rank source, from the two tracer runs."""
    served, twin = traces_of(args.served), traces_of(args.twin)
    if not served or not twin:
        fail('both tracer runs need traces')
        return
    refused = any(trace.get('refused') for trace in served)
    removes = refused and not any(trace.get('refused') for trace in twin)
    full = all(len(kept_ids(trace)) == min(10, len(trace.get('candidates') or [])) for trace in twin)
    candidate_proof = all(
        len(trace.get('candidates') or []) >= 10
        and all(one.get('chunk_id') and str(one.get('content') or '').strip() and one.get('rank') == index for index, one in enumerate(trace['candidates'], 1))
        for trace in served)
    for trace in served:
        if trace.get('refused'):
            continue
        first = [one.get('chunk_id') for one in (trace.get('candidates') or [])[:8]]
        kept = kept_ids(trace)
        if any(one not in first for one in kept) or [one for one in first if one in kept] != kept:
            candidate_proof = False
    twin_candidate_proof = all(
        len(trace.get('candidates') or []) >= 10
        and all(one.get('chunk_id') and str(one.get('content') or '').strip() and one.get('rank') == index for index, one in enumerate(trace['candidates'], 1))
        for trace in twin)
    for trace in twin:
        if trace.get('refused'):
            continue
        first = [one.get('chunk_id') for one in (trace.get('candidates') or [])[:10]]
        kept = kept_ids(trace)
        if any(one not in first for one in kept) or [one for one in first if one in kept] != kept:
            twin_candidate_proof = False
    lines = {'refusal-stage switch': 'removes the refusal decision' if removes else 'does not remove the refusal decision',
             'twin kept depth': 'full' if full else 'short'}
    if not refused:
        fail('no trace of the served tracer run is refused: G6-6: FAIL (no rank source)')
    elif removes and full:
        lines['rank source'] = 'twin-kept'
    elif candidate_proof:
        lines['rank source'] = 'candidates'
    elif twin_candidate_proof:
        # Amendment 11 (Amendment 3 of the gates): the candidate list of the twin run, the ranked list before any refusal decision.
        lines['rank source'] = 'twin-candidates'
        by_served = {str(trace.get('item_id')): trace for trace in served}
        pairs = [(by_served[str(trace.get('item_id'))], trace) for trace in twin if str(trace.get('item_id')) in by_served]
        same_refusal = sum(1 for one, two in pairs if bool(one.get('refused')) == bool(two.get('refused')))
        head = lambda trace: [one.get('chunk_id') for one in (trace.get('candidates') or [])[:8]]
        same_list = sum(1 for one, two in pairs if head(one) == head(two))
        lines['twin and served refusal decisions equal'] = f'{same_refusal} of {len(pairs)}'
        lines['twin and served rank lists equal on the served depth'] = f'{same_list} of {len(pairs)}'
    else:
        fail('none of the twin proof, the candidate proof and the twin-candidate proof holds: G6-6: FAIL (no rank source)')
    for label, wanted in lines.items():
        print(f'{label}: {wanted}')
        if plain(value(args.record, label) or '') != wanted:
            fail(f'{args.record}: "{label}" does not read "{wanted}" (rule G6-6 c)')


def gold_ranks(path, dev_ids):
    found = {}
    for row in rows(path):
        item = str(row.get('item_id'))
        if item not in dev_ids:
            fail(f'{path}: item {item} is not an item of the DEV file')
        found[item] = row
    return found


def agree(rows_, ranks):
    """Items whose hit at 10 agrees with arm 0's saved rank (gold_rank at most 10), over answerable rows."""
    answerable = [row for row in rows_ if row.get('answerable') is True]
    same = sum(1 for row in answerable if bool(row.get('hit10')) == (isinstance((ranks.get(str(row.get('item_id'))) or {}).get('gold_rank'), int) and ranks[str(row['item_id'])]['gold_rank'] <= 10))
    return same, len(answerable)


def reference_run(mode):
    return G6_REFERENCE + ('-twin' if mode in TWIN_RANK_SOURCES else '')


def cmd_tracer_parity(args):
    """Rule G6-6 (e) and (f): the tracer's reference run agrees with arm 0 of plan 11-07 on at least --min answerable items
    and at least one hits; the document-name join is read from report.json when given."""
    dev = rows(args.items)
    dev_ids = {str(item.get('id')) for item in dev}
    ranks = gold_ranks(args.ranks, dev_ids)
    mode = rank_source(args.record)
    name = reference_run(mode)
    mine = [row for row in rows(args.per_item) if os.path.basename(str(row.get('run', '')).rstrip('/')) == name]
    if not mine:
        fail(f'{args.per_item}: no row of the reference tracer run {name}')
    missing = sorted(str(row.get('item_id')) for row in mine if row.get('answerable') is True and str(row.get('item_id')) not in ranks)
    if missing:
        fail(f'{args.ranks}: no saved rank for {len(missing)} answerable tracer item(s), e.g. {missing[0]}')
    same, total = agree(mine, ranks)
    wanted = f'{same} of {total}'
    print(f'tracer parity: {wanted}')
    if plain(value(args.record, 'tracer parity') or '') != wanted:
        fail(f'{args.record}: "tracer parity" does not read "{wanted}"')
    if same < args.min:
        fail(f'tracer parity {wanted}: fewer than {args.min} agree (G6-6 e)')
    if not any(row.get('hit10') for row in mine if row.get('answerable') is True):
        fail('no answerable tracer item hits at 10 (G6-6 e: a broken gold join reads as recall 0)')
    if args.report:
        report = json_or_none(args.report)
        listed = (report or {}).get('items') if isinstance(report, dict) else None
        if not isinstance(listed, list):
            join = 'not read (no report.json)'
        else:
            hits = {str(one.get('item_id') or one.get('id')): (one.get('recall_at_10') or 0) > 0 for one in listed if isinstance(one, dict)}
            read = [row for row in mine if row.get('answerable') is True and not row.get('refused') and str(row.get('item_id')) in hits]
            match = sum(1 for row in read if bool(row.get('hit10')) == hits[str(row['item_id'])])
            join = f'{"works" if read and match >= PARITY_FULL * len(read) else "broken"} ({match} of {len(read)})'
        print(f'document-name join: {join}')
        if plain(value(args.record, 'document-name join') or '') != join:
            fail(f'{args.record}: "document-name join" does not read "{join}"')


def arm_reading(body, arm):
    said = plain(value_in(body, arm) or '')
    return said or None


def value_in(body, label):
    found = re.findall(LINE + re.escape(label) + r': (.*?)`?\s*$', body, re.M)
    return found[-1] if found else None


def reading_run_dir(roots, arm, mode):
    stem = arm + ('-twin' if mode in TWIN_RANK_SOURCES and arm not in ('f2r-legacy-rule',) else '')
    for folder in run_dirs_under(roots, attempts=False):
        if os.path.basename(folder) == stem and traces_of(folder):
            return folder
    return None


def g6_reason_holds(body, arm, reason, prices):
    """The cause a G6-8 reading names, read from the record and the price file."""
    if reason == 'lexical version of R':
        return has_line(body, r'lexical arms: not run \(lexical version of R\)')
    if reason == 'owner decision 18 (b)':
        answer = decision_answer(body, '18')
        return answer is not None and answer_reads(answer, ['b'])
    if reason == 'write W-11-1 not made':
        return has_line(body, r'write W-11-1: not made \(')
    if reason == 'statistics not ready':
        return has_line(body, r'lexstats check \(R\): not ready')
    if reason == 'cap not approved':
        answer = decision_answer(body, '4', 'site-rerank')
        return arm in G6_HOSTED and answer is not None and not UNANSWERED.match(answer) and not answer_reads(answer, ['approved'])
    if reason == 'owner decision 11':
        return arm in G6_HOSTED and has_line(body, r'egress E-04: not allowed')
    if reason == 'no price line':
        return arm in G6_HOSTED and not re.search(LINE + r'price E-04 \S+ ' + re.escape(G6_HOSTED_MODEL[arm]) + ' ', text(prices), re.M)
    if reason == 'host not reachable':
        return arm in G6_HOSTED and has_line(body, r'host skipped by the owner: api\.voyageai\.com \[owner ' + ISO_MINUTE)
    if reason == 'cap':
        return True
    return False


def cmd_ladder_arms(args):
    """Rule G6-8: every arm of the ladder has an accepted reading run under the directories or its registered reading,
    never both, and every reading rests on its cause in the record (decision 18, the write run W-11-1, the statistics
    check, the egress and cap lines, the price file, the owner's `skip`)."""
    body = text(args.record)
    mode = rank_source(args.record)
    if mode not in RANK_SOURCES and not has_line(body, r'lexical arms: not run'):
        fail(f'{args.record}: no line "rank source: twin-kept|candidates|twin-candidates"')
    group = reading_reason(body, 'hosted rerank arms: not run')
    for arm in G6_ARMS:
        ran = reading_run_dir(args.runs_under, arm, mode)
        said = arm_reading(body, arm)
        reason = None
        if said and re.fullmatch(r'not (run|proven) \(.+\)', said):
            reason = said.split('(', 1)[1][:-1]
        if ran and said and said.startswith('not run'):
            fail(f'{arm}: both a reading run and the reading "{said}" stand (G6-8)')
        elif not ran and not said:
            fail(f'{arm}: neither an accepted reading run under the directories nor a registered reading (G6-8)')
        elif said and said.startswith('not proven') and (arm != 'f4-bm25' or said != 'not proven (BM25 serving)'):
            fail(f'{arm}: "{said}" is no registered reading of G6-3')
        elif said and said.startswith('not run'):
            if 'not run (' + str(reason) + ')' not in G6_READINGS:
                fail(f'{arm}: "{said}" is no registered reading of rule G6-8')
            elif not g6_reason_holds(body, arm, reason, args.prices):
                fail(f'{arm}: "{said}": the record or the price file does not carry its cause (G6-8)')
            if arm in G6_HOSTED and group and reason != group:
                fail(f'{arm}: "{said}" beside "hosted rerank arms: not run ({group})"; each hosted arm carries the same reason')
        if arm in G6_LEXICAL and has_line(body, r'lexical arms: not run \(lexical version of R\)') and said != 'not run (lexical version of R)':
            fail(f'{arm}: the lexical arms did not run (lexical version of R), and this arm does not read so')
        print(f'{arm}: ' + ('run' if ran and not (said or '').startswith('not run') else said or '?'))


def cmd_ladder_not_run(args):
    """Rule G6 (section LW): the whole ladder did not run: `site ladder: not run (<reason>)` with its cause, and nothing
    of the ladder beside it (no start line, no usage line, no run directory)."""
    body = text(args.record)
    reason = reading_reason(body, 'site ladder: not run')
    if reason is None:
        fail(f'{args.record}: no line "site ladder: not run (<reason>)"')
        return
    if reason == 'cap not approved':
        answer = decision_answer(body, '4', 'site-ladder')
        holds = answer is not None and not UNANSWERED.match(answer) and not answer_reads(answer, ['approved'])
    elif reason == 'owner decision 17':
        answer = decision_answer(body, '17')
        holds = answer is not None and answer_reads(answer, ['reject'])
    elif reason == 'owner decision 11':
        holds = has_line(body, r'egress E-0[12]: not allowed')
    else:
        fail(f'{args.record}: "site ladder: not run ({reason})" is no registered reason')
        return
    if not holds:
        fail(f'{args.record}: "site ladder: not run ({reason})" stands without its cause')
    for step in ('OS-11-1', 'OS-11-2', 'OS-11-3', 'OS-11-4'):
        if started_line(body, step):
            fail(f'{args.record}: a start line of {step} stands beside "site ladder: not run"')
    root = os.path.join(PRIV, 'site-ladder')
    for name in ('usage-site-ladder.jsonl', 'usage-site-rerank.jsonl'):
        if usage_rows([os.path.join(root, name)]):
            fail(f'{root}/{name} holds a usage line beside "site ladder: not run"')
    if run_dirs_under([os.path.join(root, 'runs')]):
        fail(f'{root}/runs holds a run directory beside "site ladder: not run"')


def cmd_logged(args):
    """A saved command output (R-8): its last line reads `exit: <code>` with an accepted code (`--exit`, default 0); each
    `--need` text stands in it and no `--absent` text does."""
    for path in args.file:
        lines = [line.rstrip() for line in text(path).splitlines() if line.strip()]
        code = re.fullmatch(r'exit: (-?[0-9]+)', lines[-1].strip()) if lines else None
        if not code:
            fail(f'{path}: its last line is not "exit: <code>"')
            continue
        if int(code.group(1)) not in (args.exit or [0]):
            fail(f'{path}: the command ended with exit {code.group(1)}, expected {" or ".join(str(one) for one in args.exit or [0])}')
        body = '\n'.join(lines)
        for need in args.need or []:
            if need not in body:
                fail(f'{path}: the needed text "{need[:60]}" does not stand in it')
        for absent in args.absent or []:
            if absent in body:
                fail(f'{path}: the text "{absent[:60]}" stands in it')


def g6_word(found, field):
    return reading_word({'diff': {G6_METRIC: (((found or {}).get(field) or {}).get(G6_METRIC) or {})}})


def env_pairs_added(arm):
    base = (config_file(G6_REFERENCE) or {}).get('env') or {}
    env = (config_file(arm) or {}).get('env') or {}
    return sum(1 for key in set(env) | set(base) if env.get(key) != base.get(key))


def g6_readings(args, results, record):
    """The lines of rules G6-9 to G6-11, G6-13, G6-14, G6-16 and G6-17 recomputed from the results, the per-item rows and the DEV file."""
    lines = []
    dev = rows(args.items)
    counted = {}
    for item in dev:
        if item.get('answerable') is True:
            counted[item_cell(item)] = counted.get(item_cell(item), 0) + 1
    sizes = set_sizes(counted)
    if (results.get('sets') or {}) != sizes:
        fail(f'{args.results}: the sizes of its sets differ from the answerable items of the DEV file')
    for key, wanted in (('seed', G6_SEED), ('resamples', G6_RESAMPLES), ('metric', G6_METRIC)):
        if results.get(key) != wanted:
            fail(f'{args.results}: {key} is {results.get(key)!r}; rule G6-9 registers {wanted!r}')
    mode = rank_source(args.record)
    if results.get('rank_source') != mode:
        fail(f'{args.results}: rank_source {results.get("rank_source")!r}, the record reads {mode!r}')
    if results.get('reference') != G6_REFERENCE:
        fail(f'{args.results}: the reference is not {G6_REFERENCE}')
    per_item = rows(args.per_item)
    dev_ids = sorted(str(item.get('id')) for item in dev)
    items = {str(item.get('id')): item for item in dev}
    arms, seen = {}, set()
    for arm in results.get('arms') or []:
        name, status = str(arm.get('name')), str(arm.get('status'))
        if name not in G6_ARMS or name in seen:
            fail(f'{args.results}: arm {name} is no arm of rule G6-8, or stands twice')
            continue
        seen.add(name)
        if status != 'run' and status not in G6_READINGS:
            fail(f'{args.results}: arm {name} reads "{status}", which is no registered reading')
        arms[name] = arm
    for label, name in [(f'not read (cell below {MIN_CELL})', one) for one in sorted(sizes) if sizes[one] < MIN_CELL]:
        lines.append((label, name, True))
    words, means = {}, {}
    for name, arm in arms.items():
        status = str(arm.get('status'))
        run_name = arm.get('run') or (name + '-twin' if mode in TWIN_RANK_SOURCES and name != 'f2r-legacy-rule' else name)
        if status == 'run':
            mine = [row for row in per_item if row.get('arm') == name and os.path.basename(str(row.get('run', '')).rstrip('/')) == os.path.basename(str(run_name))]
            if sorted(str(row.get('item_id')) for row in mine) != dev_ids:
                fail(f'{args.per_item}: the rows of arm {name} are not the DEV items')
            for set_name in POOLED + CELLS:
                chosen = [row for row in mine if row.get('answerable') is True and in_set(items.get(str(row.get('item_id'))) or {}, set_name)]
                found = ((arm.get('sets') or {}).get(set_name) or {}).get('mean') or {}
                if chosen and abs(sum(1 for row in chosen if row.get('hit10')) / len(chosen) - (found.get(G6_METRIC) if isinstance(found.get(G6_METRIC), (int, float)) else -1)) > 1e-6:
                    fail(f'{args.results}: arm {name}, set {set_name}: the mean differs from the per-item rows')
            means[name] = ((arm.get('sets') or {}).get('all') or {}).get('mean', {}).get(G6_METRIC)
        if name == G6_REFERENCE:
            lines.append((f'G6-9 {name}', 'reference', False))
            continue
        if status != 'run':
            lines.append((f'G6-9 {name}', status, False))
            continue
        if name == 'f2r-legacy-rule':
            continue
        words[name] = {}
        base = G6_ARMS[name][0]
        for set_name in POOLED + CELLS:
            found = (arm.get('sets') or {}).get(set_name) or {}
            if sizes.get(set_name, 0) < MIN_CELL:
                word = word_base = f'not read (cell below {MIN_CELL})'
            else:
                word, word_base = g6_word(found, 'diff'), g6_word(found, 'diff_base')
                if word is None or found.get('n') != sizes[set_name] or (base != G6_REFERENCE and word_base is None):
                    fail(f'{args.results}: arm {name}, set {set_name}: no interval, or its n is not the size of the set')
                    continue
            words[name][set_name] = word
            words[name]['base:' + set_name] = word_base
            if set_name in POOLED:
                lines.append((f'G6-9 {name} {set_name}', word, False))
                if base != G6_REFERENCE:
                    lines.append((f'G6-9 {name} vs {base} {set_name}', word_base, False))
    for first, second in G6_EXTRA_PAIRS:
        if first in words and second in words:
            pair = next((one for one in results.get('pairs') or [] if one.get('arm') == first and one.get('other') == second), None)
            for set_name in POOLED:
                word = f'not read (cell below {MIN_CELL})' if sizes.get(set_name, 0) < MIN_CELL else g6_word(((pair or {}).get('sets') or {}).get(set_name), 'diff')
                if word is None:
                    fail(f'{args.results}: the pair {first} vs {second}, set {set_name}: no interval')
                    continue
                lines.append((f'G6-9 {first} vs {second} {set_name}', word, False))
    # Rule G6-10: the reference twice.
    first_run = reference_run(mode)
    one = {str(row.get('item_id')): row for row in per_item if os.path.basename(str(row.get('run', ''))) == first_run and row.get('answerable') is True}
    two = {str(row.get('item_id')): row for row in per_item if os.path.basename(str(row.get('run', ''))) == first_run + '.repeat' and row.get('answerable') is True}
    if two and set(two) == set(one):
        diff = lambda field: sum(float(two[k].get(field) or 0) - float(one[k].get(field) or 0) for k in one) / len(one)
        lines.append(('run-to-run difference (recall_at_10, all)', f'{diff("hit10"):.4f}', False))
        lines.append(('run-to-run difference (mrr, all)', f'{diff("rr"):.4f}', False))
        lines.append(('items whose hit at 10 changed', f'{sum(1 for k in one if bool(one[k].get("hit10")) != bool(two[k].get("hit10")))} of {len(one)}', False))
    else:
        lines.append(('noise', 'not measured (second run not accepted)', False))
    # Rule G6-11: the leader.
    big_cells = [cell for cell in CELLS if sizes.get(cell, 0) >= MIN_CELL]
    kept = []
    f4_proven = not has_line(record, r'f4-bm25: not proven')
    for name in G6_ARMS:
        if name not in words or (name == 'f4-bm25' and not f4_proven):
            continue
        said = words[name]
        if said.get('same') == 'shown better' and said.get('cross') == 'shown worse':
            lines.append((f'G6-11 {name}', 'mixed (same better, cross worse)', False))
            continue
        if said.get('all') == 'shown better' and not any(said.get(set_name) == 'shown worse' for set_name in POOLED + tuple(big_cells)):
            kept.append(name)
    if kept:
        top = max(kept, key=lambda name: (means.get(name) or 0, -list(G6_ARMS).index(name)))
        ties = results.get('ties') or {}
        tied = [top] + [name for name in kept if name != top and g6_word((ties.get(name) or {}), 'diff') == 'no difference shown']
        leader = sorted(tied, key=lambda name: (bool((arms[name] or {}).get('paid')), env_pairs_added(name), list(G6_ARMS).index(name)))[0]
        lines.append(('leader', f'{leader} (rule G6-11 step {"c" if len(tied) > 1 else "b"})', False))
    else:
        leader = G6_REFERENCE
        lines.append(('leader', f'{G6_REFERENCE} (no arm kept)', False))
    # Rule G6-17: candidates for the later items.
    f4_ok = 'f4-bm25' in words and f4_proven and words['f4-bm25'].get('base:all') != 'shown worse'
    rung = 'f4-bm25' if f4_ok else ('f3-lexical' if 'f3-lexical' in words else 'none')
    lines.append(('lexical rung', rung, False))
    lines.append(('rerank base', 'f3-lexical' if 'f3-lexical' in words else 'none', False))
    lines.append(('base for embedding arms', f'{G6_REFERENCE} and {leader}', False))
    lines.append(('base for terminology arms', leader, False))
    lines.append(('base for translation arms', leader, False))
    candidates = [name for name in G6_ARMS if G6_ARMS[name][1] == 'rerank' and name in words and words[name].get('base:all' if G6_ARMS[name][0] != G6_REFERENCE else 'all') == 'shown better']
    lines.append(('reranker candidates', ', '.join(candidates) or 'none', False))
    bm25_better = 'f4-bm25' in words and (words['f4-bm25'].get('base:all') == 'shown better' or words['f4-bm25'].get('base:same') == 'shown better')
    if bm25_better:
        lines.append(('rerank on the BM25 pool: candidate arm for plan 11-14', None, True))
    for label, wanted in G6_FIXED.items():
        lines.append((label, wanted, False))
    if args.ranks:
        ranks = gold_ranks(args.ranks, set(dev_ids))
        mine = [row for row in per_item if os.path.basename(str(row.get('run', ''))) == first_run]
        same, total = agree(mine, ranks)
        lines.append(('parity with arm 0 (full)', f'{same} of {total}', False))
        if not total or same < PARITY_FULL * total:
            fail(f'parity with arm 0 (full): {same} of {total}, below {PARITY_FULL:.2f} (G6-6 e)')
    return lines, sizes, bm25_better


def in_set(item, set_name):
    cell = item_cell(item)
    if set_name in CELLS:
        return cell == set_name
    if set_name == 'all':
        return cell in CELLS
    if set_name == 'same':
        return cell in SAME_CELLS
    if set_name == 'cross':
        return cell in PAIR_CELLS
    return cell.startswith(set_name[2:] + '->')


def readings_g6(args):
    results = json_file(args.results)
    if not isinstance(results, dict) or results.get('rules') != 'g6':
        fail(f'{args.results}: not a results file of rule set g6')
        return
    record = text(args.record)
    lines, sizes, bm25_better = g6_readings(args, results, record)
    for label, said, bare in lines:
        print(f'{label}: {said}' if said is not None else label)
        if bare and said is None:
            if not has_line(record, re.escape(label) + r'`?\s*(?:\[[^\n]*)?$'):
                fail(f'{args.record}: no line "{label}"')
        elif bare:
            if not has_line(record, re.escape(label) + ': ' + re.escape(said) + r'`?\s*$'):
                fail(f'{args.record}: no line "{label}: {said}"')
        else:
            found = value(args.record, label, need=False)
            if found is None or not (found == said or found.startswith(said + ' ') or found.startswith(said + ';')):
                fail(f'{args.record}: "{label}: {found}" does not follow the results, which give "{said}"')
    if not bm25_better and has_line(record, r'rerank on the BM25 pool: candidate arm for plan 11-14'):
        fail(f'{args.record}: "rerank on the BM25 pool: candidate arm for plan 11-14" stands, and f4-bm25 is not shown better than f3-lexical on all or same')
    for stale in re.findall(LINE + rf'not read \(cell below {MIN_CELL}\): (\S+)`?\s*$', record, re.M):
        if sizes.get(stale, MIN_CELL) >= MIN_CELL and not stale.startswith('no-answer'):
            fail(f'{args.record}: "not read (cell below {MIN_CELL}): {stale}" stands, and the set holds {sizes.get(stale)} items')


# ---------------------------------------------------------------- group G7: embedding candidates, the binding, site settings (Amendment 5, plan 11-24)

MIB = 1024 * 1024
G7_PROFILES = REQUEST_OPTIONS['embedding_profile']
G7_ACTIVE_PROFILE = 'openai-3-small-1536'
# Rule G7-4: the ceiling, the bytes of a row at 1024 dimensions, the factor from the second profile on, the reserve for L.
G7_CEILING_MB, G7_ROW_BYTES, G7_ROW_FACTOR = 4096, 8192, 1.25
G7_RESERVE_MB = {'R': 1500, 'L': 0}
# Revision 7 (R7-5, Amendment 9): the fixed line of rule G7-12 names the Preview deployment; the former line is refused.
# The registered words "(local)" of G7_FITS, G7_SLOW and "not proposed (latency, local)" are kept as registered.
G7_LATENCY_FIXED = "preview deployment; not the site's latency"
G7_LATENCY_FORMER = "local process through the session proxy; not the site's latency"
G7_FITS, G7_SLOW = 'fits the chat rerank timeout (local)', 'does not fit (local)'
G7_EMBED_FIXED = 'not a setting now (activation waits for the scorecard, D-32)'
G7_SMOKE_SOURCE = 'answered with a source'
G7_SMOKE_STRICT = {'zh': 'information not available (strict refusal in the question language)',
                   'it': 'information not available (strict refusal in the question language)',
                   'en': 'information not available (shipped English text)'}
G7_SMOKE_PLACES = ('in corpus', 'out of domain')
# Rules G7-7, G7-10, G7-11 and G7-12: the arms, their registered readings and the fixed lines.
G7_ARMS = tuple(one for profile in G7_PROFILES for one in (f'e-{profile}', f'e-{profile}+leader')) + ('combination',)
G7_EMBED_READINGS = ('not run (not embedded)', 'not run (not proven)', 'not run (owner decision 11)', 'not run (no price line)', 'not run (cap)',
                     'not run (host not reachable)')
G7_LEADER_READINGS = G7_EMBED_READINGS + ('not run (leader is f2-v2-dense)', 'not run (hosted leader: read in the combination)')
G7_COMBINATION_READINGS = ('not run (no embedding kept)', 'not run (no reranker candidate of the ladder)', 'not run (cap)') + tuple(
    f'not run (equals e-{profile}+leader)' for profile in G7_PROFILES)
G7_FIXED = {'Qwen/Qwen3-Embedding-4B': 'not run (not in the catalog)', 'voyage-4-large-2048': 'not run (registered dimension 1024)',
            'qwen3-8b-2048': 'not run (registered dimension 1024)'}
G7B_ARMS = {'b-control': ('control', None), 'b-binding': ('binding', 'b-control'), 'b-control@kept': ('control', None),
            'b-binding@kept': ('binding', 'b-control@kept')}
G7B_READINGS = ('not run (language scope not expressible)', 'not run (not embedded)', 'not run (not proven)', 'not run (owner decision 11)', 'not run (cap)')
G7B_KEPT_READING = 'not run (no embedding kept)'
G7B_DECLARED = 'en->en'
G7B_FIXED = ('binding activation', 'not possible now (no language scope; activation evidence needs real items)')
G7S_BM25_ARM = 'f7s-bm25-voyage-rerank'
G7S_CAP_NAME = {'f5v-voyage-rerank': 'voyage-rerank', 'f5vf-voyage-lite': 'voyage-lite', 'f5vd-voyage-rerank-dense': 'voyage-rerank-dense'}
G7S_BM25_READINGS = ('not proven', 'owner decision 11', 'cap', 'cap not approved')
G7S_CAP_READINGS = ('owner decision 11', 'cap', 'cap not approved')
FIRST_STATE_PLANS = ('11-14',)
FIRST_STATE_LINE = 'state to restore'


def rank_list(trace, folder, mode=None):
    """Rule G6-6 (c): the first 10 chunk ids of the kept list of a twin run, of the candidate list of any other run; under the
    record's mode `twin-candidates` (Amendment 11) the candidate list of every run, the twin run's included."""
    if mode == 'twin-candidates':
        listed = trace.get('candidates')
    else:
        match = RUN_NAME.match(os.path.basename(os.path.normpath(folder)))
        listed = trace.get('kept') if match and match.group('twin') else trace.get('candidates')
    return [one.get('chunk_id') for one in listed or [] if isinstance(one, dict)][:10]


def rank_lists(folder, mode=None):
    return {str(trace.get('item_id')): rank_list(trace, folder, mode) for trace in traces_of(folder)}


def recorded(record, label):
    return plain(value(record, label, need=False) or '') if os.path.isfile(record) else ''


def require_line(record, label, wanted):
    """The record line `<label>: <wanted>`; a message names the label and the expected value only (counts and words)."""
    if recorded(record, label) != wanted:
        fail(f'{record}: no line "{label}: {wanted}" (the recomputed value)')


def one_row(name, request, response):
    found, got = sql_rows(name, request or '', response or '')
    if len(got) != 1:
        if found:
            fail(f'{response}: one row is expected, {len(got)} returned')
        return found, None
    return found, got[0]


def label_count(spec):
    """`RECORD::LABEL`: the count d of the line `<label>: <d> of <n> items differ`; None for a line without such a count."""
    record, _, label = spec.partition('::')
    match = re.match(r'([0-9]+) of [0-9]+ items differ\b', recorded(record, label))
    return int(match.group(1)) if match else None


def cmd_run_identity(args):
    """Rules G7-2, G7-5 and G7-13: the rank lists of a run against a reference, item by item (equal when their first 10 chunk
    ids are the same in the same order). `--reference-under ROOT --reference-arm ARM` reads the reading run of ARM under ROOT
    (`ARM-twin` under `rank source: twin-kept` when it stands). `--max-differ N` allows N differing items, or the count of
    the labelled line of `--max-differ-label` when that is larger; `--all` allows none; `--empty` requires every trace empty
    and none with a search stage `error`. `--allow-missing-run` passes a run that does not exist with the line
    `<label>: not measured (no second reference run)`."""
    if not os.path.exists(args.run) and args.allow_missing_run:
        wanted = 'not measured (no second reference run)'
        print(f'{args.label}: {wanted}')
        require_line(args.record, args.label, wanted)
        return
    traces = traces_of(args.run)
    if not traces:
        fail(f'{args.run}: no run directory with traces')
        return
    mine = rank_lists(args.run, rank_source(args.mode_record) if args.mode_record and os.path.isfile(args.mode_record) else None)
    total = len(mine)
    if args.empty:
        full = sum(1 for trace in traces if trace.get('candidates'))
        erred = sum(1 for trace in traces if (trace.get('stage_status') or {}).get('search') == 'error')
        if full:
            fail(f'{full} of {total} traces carry a candidate; an empty profile serves none (G7-2 iii)')
        if erred:
            fail(f'{erred} of {total} traces read the search stage error: an unembedded question is no proof of an empty profile (G7-2 iii)')
        wanted = f'{total - full} of {total} items empty'
        print(f'{args.label}: {wanted}')
        require_line(args.record, args.label, wanted)
        return
    if not args.mode_record or not (args.reference or (args.reference_under and args.reference_arm)):
        fail('a reference (--reference, or --reference-under with --reference-arm) and --mode-record are needed except with --empty')
        return
    mode = rank_source(args.mode_record)
    if mode not in RANK_SOURCES:
        fail(f'{args.mode_record}: no line "rank source: twin-kept|candidates|twin-candidates"')
        return
    reference = args.reference
    if not reference:
        twin = os.path.join(args.reference_under, args.reference_arm + '-twin')
        reference = twin if mode in TWIN_RANK_SOURCES and os.path.isdir(twin) else os.path.join(args.reference_under, args.reference_arm)
    other = rank_lists(reference, mode)
    if not other:
        fail(f'{reference}: the reference holds no trace')
        return
    if set(mine) != set(other):
        fail(f'the run and the reference hold different item sets ({len(mine)} and {len(other)} items, {len(set(mine) ^ set(other))} not in both)')
        return
    differ = sum(1 for item in mine if mine[item] != other[item])
    if args.all:
        allowed = 0
    elif args.max_differ is not None:
        counted = label_count(args.max_differ_label) if args.max_differ_label else None
        allowed = max(args.max_differ, counted) if counted is not None else args.max_differ
    else:
        fail('one of --all, --max-differ or --empty is needed')
        return
    wanted = f'{total - differ} of {total} items equal' if args.all or args.max_differ_label else f'{differ} of {total} items differ'
    print(f'{args.label}: {wanted}')
    if differ > allowed:
        fail(f'{differ} of {total} rank lists differ from the reference; at most {allowed} allowed')
    require_line(args.record, args.label, wanted)


def cmd_registry(args):
    """Rule G7-16: the saved `profile-registry` answer reads the active profile openai-3-small-1536 and 0 profiles
    backfilling, 0 bindings active, 0 bindings backfilling."""
    _, row = one_row('profile-registry', args.request, args.response)
    if row is None:
        return
    if row.get('active_profile') != G7_ACTIVE_PROFILE:
        fail(f'{args.response}: active_profile is not {G7_ACTIVE_PROFILE} (G7-16)')
    for column in ('backfilling_profiles', 'active_bindings', 'backfilling_bindings'):
        if number(row.get(column)) != 0:
            fail(f'{args.response}: {column} is {row.get(column)!r}, 0 expected (G7-16)')
    print(f'registry: active {row.get("active_profile")}, {row.get("backfilling_profiles")} backfilling, {row.get("active_bindings")} active bindings, '
          f'{row.get("backfilling_bindings")} backfilling bindings')


def cmd_storage(args):
    """Rule G7-4: per profile, in write order, the projection = database size before it + its missing rows x the bytes a row
    (8,192 at 1024 dimensions; from the second profile on the larger of that and 1.25 x the largest measured bytes a row)
    + the reserve for L (1,500 MB under `measured tenant: R`, 0 under `L`), against the ceiling of 4,096 MB. Recomputes the
    lines `storage projection`, `database size after`, `bytes per vector row` and `vectors written`; a profile above the
    ceiling was not written and carries `<profile>: not embedded (storage projection above the ceiling)`."""
    plan = json_file(args.plan)
    entries = plan.get('profiles') if isinstance(plan, dict) else plan
    if not isinstance(entries, list) or not entries:
        fail(f'{args.plan}: no list of profiles')
        return
    tenant = (recorded(args.record, 'measured tenant').split() or [''])[0]
    if tenant not in G7_RESERVE_MB:
        fail(f'{args.record}: no line "measured tenant: R|L" (rule G7-1)')
        return
    reserve, measured = G7_RESERVE_MB[tenant] * MIB, []
    for entry in entries:
        profile = str((entry or {}).get('profile'))
        dims = number((entry or {}).get('dims'))
        if not re.fullmatch(PROFILE_ID, profile) or not dims:
            fail(f'{args.plan}: an entry without a profile id or its dimension')
            continue
        _, size = one_row('db-size', entry.get('db_size_request'), entry.get('db_size_response'))
        found, vectors = one_row('profile-vectors', entry.get('vectors_request'), entry.get('vectors_response'))
        if size is None or vectors is None:
            continue
        if found.get('profile') != profile or vectors.get('profile_id') != profile:
            fail(f'{entry.get("vectors_response")}: the saved profile-vectors answer is not the one of {profile}')
            continue
        before, missing = number(size.get('bytes')), number(vectors.get('missing'))
        if before is None or missing is None:
            fail(f'{profile}: the saved answers carry no bytes or no missing count')
            continue
        base = G7_ROW_BYTES * dims / 1024
        per_row = max(base, G7_ROW_FACTOR * max(measured)) if measured else base
        projection = before + missing * per_row + reserve
        above = projection > G7_CEILING_MB * MIB
        lines = [(f'storage projection ({profile})', f'{round(projection / MIB)} of {G7_CEILING_MB}')]
        written = bool(entry.get('db_size_after_request') or entry.get('vectors_after_request'))
        if written:
            _, size_after = one_row('db-size', entry.get('db_size_after_request'), entry.get('db_size_after_response'))
            found_after, vectors_after = one_row('profile-vectors', entry.get('vectors_after_request'), entry.get('vectors_after_response'))
            if size_after is None or vectors_after is None or found_after.get('profile') != profile:
                fail(f'{profile}: the saved answers after the write are not the registered pair of that profile')
                continue
            after, added = number(size_after.get('bytes')), (number(vectors_after.get('vectors')) or 0) - (number(vectors.get('vectors')) or 0)
            if after is None or added <= 0:
                fail(f'{profile}: written, and the saved answers show no database size or no added vector')
                continue
            row_bytes = round((after - before) / added)
            measured.append(row_bytes)
            lines += [(f'database size after ({profile})', str(round(after / MIB))), (f'bytes per vector row ({profile})', str(row_bytes)),
                      (f'vectors written ({profile})', f'{added} of {missing}')]
            if above:
                fail(f'{profile}: written though its projection is above the ceiling of {G7_CEILING_MB} MB (G7-4)')
        elif above:
            lines.append((profile, 'not embedded (storage projection above the ceiling)'))
        for label, wanted in lines:
            print(f'{label}: {wanted}')
            require_line(args.record, label, wanted)


def cmd_profile_served(args):
    """Rule G7-6: on the 20 tracer items, the option stands in run.json, every trace's retrieval configuration hash differs
    from the control's, at least --min-differ items differ from the control, the saved profile-vectors answer shows no
    missing vector, and the record reads `profile served (<profile>): proven`."""
    options = (json_or_none(os.path.join(args.run, 'run.json')) or {}).get('request_options') or {}
    if args.kind == 'binding':
        if not args.doc_type:
            fail('--kind binding needs --doc-type')
            return
        held = options.get('embedding_bindings')
        holds = (isinstance(held, dict) and held.get(args.doc_type) == args.profile) or held == f'{args.doc_type}:{args.profile}'
    else:
        holds = str(options.get('embedding_profile')) == args.profile
    if not holds:
        fail(f'{args.run}: run.json.request_options does not hold the {args.kind} option of {args.profile} (G7-6)')
    traces, control = traces_of(args.run), traces_of(args.reference)
    if not traces or not control:
        fail('the tracer and its control both need traces')
        return
    control_hash = control[0].get('retrieval_config_hash')
    same = sum(1 for trace in traces if trace.get('retrieval_config_hash') in (None, control_hash))
    if same:
        fail(f'{same} of {len(traces)} traces carry the retrieval configuration hash of the control, or none (G7-6)')
    mode = rank_source(args.mode_record) if getattr(args, 'mode_record', None) else None
    mine, other = rank_lists(args.run, mode), rank_lists(args.reference, mode)
    if set(mine) != set(other):
        fail('the tracer and its control hold different item sets')
        return
    differ = sum(1 for item in mine if mine[item] != other[item])
    if differ < args.min_differ:
        fail(f'{differ} of {len(mine)} items differ from the control, at least {args.min_differ} needed (G7-6)')
    found, row = one_row('profile-vectors', args.vectors_request, args.vectors_response)
    if row is not None and (found.get('profile') != args.profile or number(row.get('missing')) != 0):
        fail(f'{args.vectors_response}: not the answer of {args.profile}, or {row.get("missing")!r} vectors missing (G7-6)')
    print(f'profile served ({args.profile}): {differ} of {len(mine)} items differ from the control')
    require_line(args.record, f'profile served ({args.profile})', 'proven')


def nearest_rank(values, share):
    ordered = sorted(values)
    return ordered[max(0, math.ceil(share * len(ordered)) - 1)]


def latency_word(body, arm):
    """`fits` or `does not fit` from the record line `rerank latency (<arm>)` (or of its twin run); None without one."""
    for name in (arm, arm + '-twin'):
        said = plain(value_in(body, f'rerank latency ({name})') or '')
        if said:
            return 'fits' if said.endswith(G7_FITS) else ('does not fit' if said.endswith(G7_SLOW) else None)
    return None


def cmd_latency(args):
    """Rule G7-12: per run that carries the stage, p50 and p95 of `stage_latency_ms.<stage>` (nearest rank), the share at or
    under --limit-ms, the count of statuses other than `ok`; `fits the chat rerank timeout (local)` when the share is at
    least --min-share. With --record every line and the fixed line stand in the record."""
    lines, seen = [], set()
    for folder in find_runs([], args.runs_under):
        carriers = [trace for trace in traces_of(folder) if args.stage in (trace.get('stage_latency_ms') or {}) or args.stage in (trace.get('stage_status') or {})]
        if not carriers:
            continue
        name = os.path.basename(folder)
        if name in seen:
            fail(f'two runs named {name} under the roots carry the stage; each line names one run')
            continue
        seen.add(name)
        times = [(trace.get('stage_latency_ms') or {}).get(args.stage) for trace in carriers]
        numbers = [float(one) for one in times if isinstance(one, (int, float)) and not isinstance(one, bool)]
        if not numbers:
            fail(f'{name}: no trace carries a number for stage_latency_ms.{args.stage}')
            continue
        share = sum(1 for one in numbers if one <= args.limit_ms) / len(carriers)
        not_ok = sum(1 for trace in carriers if (trace.get('stage_status') or {}).get(args.stage) != 'ok')
        said = (f'p50 {nearest_rank(numbers, 0.5):.0f}, p95 {nearest_rank(numbers, 0.95):.0f}, share at or under {args.limit_ms:g} ms {share:.3f}, '
                f'not ok {not_ok} of {len(carriers)}; ' + (G7_FITS if share >= args.min_share else G7_SLOW))
        lines.append((f'{args.stage} latency ({name})', said))
    lines.append((f'{args.stage} latency', G7_LATENCY_FIXED))
    for label, said in lines:
        print(f'{label}: {said}')
        if args.record:
            require_line(args.record, label, said)
    if args.record and has_line(text(args.record), re.escape(f'{args.stage} latency: {G7_LATENCY_FORMER}') + r'`?\s*$'):
        fail(f'{args.record}: the former line "{args.stage} latency: {G7_LATENCY_FORMER}" stands; Revision 7 (R7-5) names the Preview deployment')


def site_entries(path):
    found = json_file(path) or {}
    return {one['name']: one for one in found.get('variables') or [] if isinstance(one, dict) and one.get('plan') == '11-14'}


def setting_problem(name, said, entries):
    """Why a `site setting <NAME>: <value>` line is not a stage `11-14` entry, or None. Names the variable only."""
    entry = entries.get(name)
    if entry is None:
        return f'site setting {name}: not a variable of stage 11-14 of configs/site-variables.json'
    if entry.get('kind') == 'secret':
        return None if said == 'secret, set by the owner' else f'site setting {name}: a secret reads "secret, set by the owner"'
    if 'values' in entry and said not in entry['values']:
        return f'site setting {name}: the value is none of the registered values'
    if 'pattern' in entry and not re.fullmatch(entry['pattern'], said):
        return f'site setting {name}: the value does not match the registered pattern'
    return None


def hosted_setting(name, said, entries):
    entry = entries.get(name) or {}
    return bool(entry.get('hosted_only')) or said in (entry.get('hosted') or [])


def setting_lines(body):
    return {name: plain(said) for name, said in re.findall(LINE + r'site setting ([A-Z0-9_]+): (.*?)`?\s*$', body, re.M)}


def arm_word(results, arm, set_name, field):
    found = next((one for one in (results or {}).get('arms') or [] if one.get('name') == arm and one.get('status') == 'run'), None)
    return g6_word(((found or {}).get('sets') or {}).get(set_name), field) if found else None


def read_sets(sizes):
    return [set_name for set_name in POOLED + CELLS if (sizes or {}).get(set_name, 0) >= MIN_CELL]


def better_none_worse(results, arm, field):
    sets = read_sets((results or {}).get('sets'))
    return arm_word(results, arm, 'all', field) == 'shown better' and not any(arm_word(results, arm, one, field) == 'shown worse' for one in sets)


def cmd_site_candidate(args):
    """Rule G7-14: the site settings candidate. With the ladder's record and results (and this plan's results when the cap
    `site-settings` was approved) the `site setting <NAME>: <value>` lines are recomputed: the leader, or the BM25-pool
    arm when it fits and is shown better, a hosted reranker only when it fits the chat timeout (else its first cap arm that
    fits and is shown worse on no read set, else the lexical rung or none), `RAG_REGISTRY_TEXTS` only with `G7-13: PASS`,
    `VOYAGE_API_KEY` with a Voyage reranker, `bm25` only with the ladder's `lexstats check (R): ready`; every name a stage
    `11-14` entry. `--deployable --no-hosted-reranker` passes when what the owner's answers allow to deploy holds no
    hosted name."""
    entries = site_entries(args.variables)
    body = text(args.record)
    lines = setting_lines(body)
    for name, said in sorted(lines.items()):
        problem = setting_problem(name, said, entries)
        if problem:
            fail(problem)
    if args.deployable or args.no_hosted_reranker:
        if not (args.deployable and args.no_hosted_reranker):
            fail('--deployable and --no-hosted-reranker are given together')
            return
        hosted = sorted(name for name, said in lines.items() if hosted_setting(name, said, entries))
        answer21, answer22 = decision_answer(body, '21'), decision_answer(body, '22')
        allowed = (not hosted or (answer21 is not None and answer_reads(answer21, ['b']))
                   or (answer22 is not None and answer_reads(answer22, ['no']) and has_line(body, re.escape('reranker on the site: not set (owner decision 22)'))))
        print(f'deployable candidate: {len(lines)} variables, {len(hosted)} hosted name(s)' + (', left out by the owner\'s answers' if hosted and allowed else ''))
        if not allowed:
            fail(f'the deployable candidate holds hosted names ({", ".join(hosted)}) and neither decision 21 (b) nor decision 22 no with its line stands')
        return
    if not args.ladder_record or not args.ladder_results:
        fail('--ladder-record and --ladder-results are needed without --deployable')
        return
    ladder, ladder_results = text(args.ladder_record), json_file(args.ladder_results)
    results = json_file(args.results) if args.results else None
    if not args.results and not has_line(body, re.escape('site settings candidate: not measured (cap not approved)')):
        fail(f'{args.record}: without --results the record reads "site settings candidate: not measured (cap not approved)" (G7-14)')
    leader = (plain(value(args.ladder_record, 'leader', need=False) or '').split() or [''])[0]
    if config_file(leader) is None:
        fail(f'{args.ladder_record}: the line "leader" names no registered arm file')
        return
    arm, cap, notes = leader, None, []
    hosted_values = (entries.get('RAG_RERANKER') or {}).get('hosted') or []
    is_hosted = lambda name: ((config_file(name) or {}).get('env') or {}).get('RAG_RERANKER') in hosted_values
    if results and latency_word(body, G7S_BM25_ARM) == 'fits' and better_none_worse(results, G7S_BM25_ARM, 'diff_base'):
        arm = G7S_BM25_ARM
    if is_hosted(arm) and latency_word(body, arm) != 'fits':
        arm = None
        for size in (50, 25):
            name = f'f7s-{G7S_CAP_NAME.get(leader, "")}-cap{size}'
            if results and latency_word(body, name) == 'fits' and arm_word(results, name, 'all', 'diff_base') is not None and not any(
                    arm_word(results, name, one, 'diff_base') == 'shown worse' for one in read_sets(results.get('sets'))):
                arm, cap = leader, size
                break
        if arm is None:
            notes.append(('reranker as a site setting', 'not proposed (latency, local)'))
            rung = (plain(value(args.ladder_record, 'lexical rung', need=False) or '').split() or [''])[0]
            arm = rung if config_file(rung) and better_none_worse(ladder_results, rung, 'diff') else G6_REFERENCE
    env = (config_file(arm) or {}).get('env') or {}
    reference = (config_file(G6_REFERENCE) or {}).get('env') or {}
    wanted = {name: env[name] for name in sorted(env) if env.get(name) != reference.get(name)}
    if cap:
        wanted['RAG_RETRIEVAL_PARAMS_OVERRIDE'] = f'cap={cap}'
    if recorded(args.record, 'G7-13') == 'PASS':
        wanted['RAG_REGISTRY_TEXTS'] = 'true'
    if wanted.get('RAG_RERANKER') == 'voyage':
        wanted['VOYAGE_API_KEY'] = 'secret, set by the owner'
    if wanted.get('RAG_LEXICAL_SCORING') == 'bm25' and not has_line(ladder, r'lexstats check \(R\): ready'):
        fail(f'{args.ladder_record}: a candidate with RAG_LEXICAL_SCORING bm25 needs the ladder\'s line "lexstats check (R): ready" (G7-14 (6))')
    for name, said in wanted.items():
        problem = setting_problem(name, said, entries)
        if problem:
            fail(problem)
        print(f'site setting {name}: {said}')
    for name in sorted(set(lines) - set(wanted)):
        fail(f'{args.record}: "site setting {name}" is a line rule G7-14 does not give')
    for name in sorted(set(wanted) - set(lines)):
        fail(f'{args.record}: the line "site setting {name}" is missing')
    for name in sorted(set(wanted) & set(lines)):
        if wanted[name] != lines[name]:
            fail(f'{args.record}: "site setting {name}" differs from the value rule G7-14 gives')
    for label, said in notes + [('embedding on the site', G7_EMBED_FIXED)]:
        print(f'{label}: {said}')
        require_line(args.record, label, said)
    if not notes and has_line(body, re.escape('reranker as a site setting: not proposed')):
        fail(f'{args.record}: "reranker as a site setting: not proposed" stands, and a measured arm qualifies')
    count = f'{len(wanted)} variables'
    print(f'site settings candidate: {count}')
    said = re.findall(LINE + r'site settings candidate: ([0-9]+ variables)', body, re.M)
    if said != [count]:
        fail(f'{args.record}: the count line "site settings candidate: <n> variables" stands {len(said)} time(s) or differs from {count}')


def cmd_smoke(args):
    """Rule G7-15: the six lines `smoke answer (<zh|it|en>, <in corpus|out of domain>)`; `G7-15: PASS` when the three out of
    domain lines read the strict refusal (the question language for zh and it, the shipped English text for en) and every
    in corpus line reads `answered with a source` or that strict refusal; `answered questions with a source: <n> of 3`."""
    passed, sourced = True, 0
    for code in ('zh', 'it', 'en'):
        for place in G7_SMOKE_PLACES:
            label = f'smoke answer ({code}, {place})'
            said = recorded(args.record, label)
            if not said:
                fail(f'{args.record}: no line "{label}"')
                passed = False
                continue
            if place == 'in corpus':
                sourced += said == G7_SMOKE_SOURCE
                passed &= said in (G7_SMOKE_SOURCE, G7_SMOKE_STRICT[code])
            else:
                passed &= said == G7_SMOKE_STRICT[code]
    for label, wanted in (('G7-15', 'PASS' if passed else 'FAIL'), ('answered questions with a source', f'{sourced} of 3')):
        print(f'{label}: {wanted}')
        require_line(args.record, label, wanted)


def env_list(path):
    found = json_file(path)
    listed = found if isinstance(found, list) else next((node[key] for node in walk(found) for key in ('envs', 'env', 'variables') if isinstance(node.get(key), list)), None)
    if listed is None:
        fail(f'{path}: the saved answer holds no variable list')
        return None
    have = {}
    for one in listed:
        if isinstance(one, dict) and one.get('key'):
            targets = one.get('target') if isinstance(one.get('target'), list) else [one.get('target')]
            keep = have.get(one['key'])
            if keep is None or ('production' in targets and 'production' not in (keep.get('target') or [])):
                have[one['key']] = dict(one, target=targets)
    return have


def state_of(entry):
    """`(kind, sha256)` of one variable in a saved list: `value` with the SHA-256 of a readable value, `unreadable` with
    the SHA-256 of its identity (`<id> <updatedAt>`), or `absent`."""
    if entry is None:
        return ('absent', None)
    said = entry.get('value')
    if isinstance(said, str) and said and str(entry.get('type')) != 'sensitive':
        return ('value', hashlib.sha256(said.encode('utf-8')).hexdigest())
    return ('unreadable', hashlib.sha256(f'{entry.get("id")} {entry.get("updatedAt")}'.encode('utf-8')).hexdigest())


def state_word(state):
    kind, digest = state
    return 'absent' if kind == 'absent' else (digest if kind == 'value' else f'unreadable {digest}')


def settings_state(row):
    targets = str(row.get('targets') or '')
    return f'rows {row.get("rows")}, enabled {str(row.get("enabled")).lower()}, targets {targets or "none"}'


def cmd_first_state(args):
    """R-3, two modes. `--plan 11-14 --record R --names F [--equals F2]` (rule G7-15): one line `state to restore: <NAME>
    <SHA-256 of its value | unreadable SHA-256 of its identity | absent>` per variable of configs/site-variables.json, each
    equal to the saved list; with --equals the list after the restore holds the same state. `--record R --label L --request
    F --response F [--end-label L2]` (rule G9-11): the label stands once and reads the saved `translation-settings` answer
    (`rows <n>, enabled <true|false>, targets <codes|none>`); with --end-label the answer read at the end equals the first
    state and the end line reads it. A message names variables, labels and SHA-256 digests, never a value."""
    plan_mode = args.plan is not None or args.names is not None or args.equals is not None
    read_mode = any(one is not None for one in (args.label, args.request, args.response, args.end_label))
    if plan_mode == read_mode:
        fail('first-state takes either --plan with --names [--equals] or --label with --request and --response [--end-label], never both')
        return
    body = text(args.record)
    if read_mode:
        if not (args.label and args.request and args.response):
            fail('--label, --request and --response are given together')
            return
        _, row = one_row('translation-settings', args.request, args.response)
        if row is None:
            return
        state = settings_state(row)
        digest = hashlib.sha256(state.encode('utf-8')).hexdigest()
        said = [plain(one) for one in re.findall(LINE + re.escape(args.label) + r': (.*?)`?\s*$', body, re.M)]
        if len(said) != 1:
            fail(f'{args.record}: {len(said)} lines "{args.label}: ..."; the first state is recorded once')
            return
        if args.end_label:
            if said[0] != state:
                fail(f'"{args.label}": the setting read at the end (sha256 {digest}) differs from the first state (sha256 {hashlib.sha256(said[0].encode()).hexdigest()})')
            if recorded(args.record, args.end_label) != state:
                fail(f'{args.record}: "{args.end_label}" is missing or does not read the end answer (sha256 {digest})')
        elif said[0] != state:
            fail(f'{args.record}: "{args.label}" does not read the saved answer (sha256 of its state {digest})')
        print(f'{args.end_label or args.label}: sha256 {digest}')
        return
    if args.plan not in FIRST_STATE_PLANS or not args.names:
        fail(f'--plan names a plan with a registered first state ({", ".join(FIRST_STATE_PLANS)}) and --names a saved list')
        return
    first = env_list(args.names)
    if first is None:
        return
    lines = re.findall(LINE + re.escape(FIRST_STATE_LINE) + r': (\S+) ?(.*?)`?\s*$', body, re.M)
    names = [name for name, _ in lines]
    for name in sorted({one for one in names if names.count(one) > 1}):
        fail(f'{args.record}: "{FIRST_STATE_LINE}: {name}" stands more than once; the state is written once')
    said = {name: plain(rest) for name, rest in lines}
    table = [one['name'] for one in site_variables()['variables']]
    for name in table:
        if name not in said:
            fail(f'{args.record}: the variable {name} of the table has no line "{FIRST_STATE_LINE}: {name} ..."')
    for name in sorted(set(said) | (set(first) & set(table))):
        wanted = state_word(state_of(first.get(name)))
        if name not in said:
            fail(f'{args.record}: the variable {name} of the saved list has no line "{FIRST_STATE_LINE}"')
        elif said[name] != wanted:
            fail(f'{args.record}: "{FIRST_STATE_LINE}: {name}" differs from the saved list, which gives {state_of(first.get(name))[0]} {state_of(first.get(name))[1] or ""}'.rstrip())
    print(f'{FIRST_STATE_LINE}: {len(said)} variables, {sum(1 for one in said.values() if one.startswith("unreadable"))} unreadable')
    if args.equals:
        after = env_list(args.equals)
        if after is None:
            return
        for name in sorted(set(said) | set(after)):
            was, now = state_of(first.get(name)), state_of(after.get(name))
            if name not in said:
                fail(f'{args.equals}: the variable {name} stands after the restore and not in the state recorded first')
            elif was != now:
                fail(f'{args.equals}: {name} after the restore reads {now[0]} {now[1] or ""}, the state recorded first {was[0]} {was[1] or ""}'.rstrip())


def compare_lines(record_path, lines):
    """Prints the recomputed lines and requires each in the record (a bare line, or `<label>: <value>`)."""
    record = text(record_path)
    for label, said, bare in lines:
        print(f'{label}: {said}' if said is not None else label)
        if bare and said is None:
            if not has_line(record, re.escape(label) + r'`?\s*(?:\[[^\n]*)?$'):
                fail(f'{record_path}: no line "{label}"')
        elif bare:
            if not has_line(record, re.escape(label) + ': ' + re.escape(said) + r'`?\s*$'):
                fail(f'{record_path}: no line "{label}: {said}"')
        else:
            found = value(record_path, label, need=False)
            if found is None or not (found == said or found.startswith(said + ' ') or found.startswith(said + ';')):
                fail(f'{record_path}: "{label}" does not follow the results, which give "{said}"')


def arm_rows(per_item, name, repeat=False):
    def is_repeat(row):
        return os.path.basename(str(row.get('run', '')).rstrip('/')).endswith('.repeat')
    return [row for row in per_item if row.get('arm') in (name, name + '.repeat') and is_repeat(row) == repeat
            and not os.path.basename(str(row.get('run', '')).rstrip('/')).endswith('.served')]


def run_to_run(per_item, name, total):
    one = {str(row.get('item_id')): row for row in arm_rows(per_item, name)}
    two = {str(row.get('item_id')): row for row in arm_rows(per_item, name, repeat=True)}
    if not two or set(one) != set(two):
        return None
    key = lambda row: (row.get('top10'), bool(row.get('hit10')), float(row.get('rr') or 0)) if 'top10' in row else (bool(row.get('hit10')), float(row.get('rr') or 0))
    differ = sum(1 for item in one if key(one[item]) != key(two[item]))
    answerable = [item for item in one if one[item].get('answerable') is True]
    mean = lambda field: sum(float(two[k].get(field) or 0) - float(one[k].get(field) or 0) for k in answerable) / len(answerable) if answerable else 0.0
    return f'{differ} of {total} items differ', mean('hit10'), mean('rr')


def g7_common(args, results):
    """The checks every rule set of group G7 shares with item 1's: set sizes, seed, resamples, metric, rank source, rows."""
    dev = rows(args.items)
    counted = {}
    for item in dev:
        if item.get('answerable') is True:
            counted[item_cell(item)] = counted.get(item_cell(item), 0) + 1
    sizes = set_sizes(counted)
    if (results.get('sets') or {}) != sizes:
        fail(f'{args.results}: the sizes of its sets differ from the answerable items of the DEV file')
    for key, wanted in (('seed', G6_SEED), ('resamples', G6_RESAMPLES), ('metric', G6_METRIC)):
        if results.get(key) != wanted:
            fail(f'{args.results}: {key} is {results.get(key)!r}; rule G6-9 registers {wanted!r}')
    source = args.ladder_record if args.ladder_record else args.record
    mode = rank_source(source) if os.path.isfile(source) and value(source, 'rank source', need=False) else None
    if results.get('rank_source') not in RANK_SOURCES or (mode and results.get('rank_source') != mode):
        fail(f'{args.results}: rank_source {results.get("rank_source")!r}; the record reads {mode!r}')
    if not os.path.basename(str(results.get('reference') or '')).startswith(G6_REFERENCE):
        fail(f'{args.results}: the reference is not a run of {G6_REFERENCE}')
    per_item = rows(args.per_item)
    items = {str(item.get('id')): item for item in dev}
    return dev, sizes, per_item, items


def g7_arm_checks(args, arm, per_item, items):
    name = str(arm.get('name'))
    mine = arm_rows(per_item, name)
    if sorted(str(row.get('item_id')) for row in mine) != sorted(items):
        fail(f'{args.per_item}: the rows of arm {name} are not the DEV items')
        return
    for set_name in POOLED + CELLS:
        chosen = [row for row in mine if row.get('answerable') is True and in_set(items.get(str(row.get('item_id'))) or {}, set_name)]
        found = (((arm.get('sets') or {}).get(set_name) or {}).get('mean') or {}).get(G6_METRIC)
        if chosen and (not isinstance(found, (int, float)) or abs(sum(1 for row in chosen if row.get('hit10')) / len(chosen) - found) > 1e-6):
            fail(f'{args.results}: arm {name}, set {set_name}: the mean differs from the per-item rows')


def set_word(arm, set_name, field, sizes):
    if sizes.get(set_name, 0) < MIN_CELL:
        return f'not read (cell below {MIN_CELL})'
    return g6_word((arm.get('sets') or {}).get(set_name), field)


def g7_word_lines(args, lines, label, arm, sets, field, sizes, suffix='', prefix=''):
    for set_name in sets:
        word = set_word(arm, set_name, field, sizes)
        if word is None:
            fail(f'{args.results}: arm {arm.get("name")}, set {set_name}: no interval for {field}')
            continue
        lines.append((f'{label} {set_name}{suffix}', prefix + word, False))


def first_word(record, label):
    return (plain(value(record, label, need=False) or '').split() or [''])[0] if record and os.path.isfile(record) else ''


def best_reranker(args):
    said = plain(value(args.ladder_record, 'reranker candidates', need=False) or '')
    names = [] if said in ('', 'none') else [one.strip() for one in said.split(',') if one.strip()]
    found = json_file(args.ladder_results) or {}
    means = {str(arm.get('name')): (((arm.get('sets') or {}).get('all') or {}).get('mean') or {}).get(G6_METRIC) for arm in found.get('arms') or []}
    usable = [name for name in names if isinstance(means.get(name), (int, float))]
    if len(usable) != len(names):
        fail(f'{args.ladder_results}: a reranker candidate of the ladder has no mean on all')
    order = list(G6_ARMS)
    return max(usable, key=lambda name: (means[name], -order.index(name) if name in order else 0)) if usable else 'none'


def readings_g7(args, results):
    dev, sizes, per_item, items = g7_common(args, results)
    lines, body = [], text(args.record)
    if not args.ladder_record or not args.ladder_results:
        fail('--rules g7 needs --ladder-record and --ladder-results')
        return lines
    leader = first_word(args.ladder_record, 'leader')
    tenant = first_word(args.record, 'measured tenant')
    mode = rank_source(args.ladder_record)
    if leader not in G6_ARMS or tenant not in ('R', 'L'):
        fail(f'the ladder\'s "leader" ({leader or "missing"}) or the record\'s "measured tenant" ({tenant or "missing"}) is not registered')
        return lines
    stem = leader + ('-twin' if mode in TWIN_RANK_SOURCES else '')
    second = results.get('second_reference')
    hosted_on_l = tenant == 'L' and leader in G6_HOSTED
    parts = os.path.normpath(str(second)).split(os.sep) if isinstance(second, str) else []
    if leader == G6_REFERENCE:
        right = second == results.get('reference')
    elif hosted_on_l:
        right = second is None
    elif tenant == 'R':
        right = parts[-1:] == [stem] and 'leader-l' not in parts
    else:
        right = parts[-2:] == ['leader-l', stem]
    if not right:
        fail(f'{args.results}: second_reference is not the one the measured tenant ({tenant}) and the leader ({leader}) give (G7-7)')
    if hosted_on_l:
        lines.append(('leader on L', 'not run (hosted leader)', False))
    arms = {}
    for arm in results.get('arms') or []:
        name, status = str(arm.get('name')), str(arm.get('status'))
        if name not in G7_ARMS or name in arms:
            fail(f'{args.results}: arm {name} is no arm of rules G7-7 and G7-10, or stands twice')
            continue
        allowed = G7_COMBINATION_READINGS if name == 'combination' else (G7_LEADER_READINGS if name.endswith('+leader') else G7_EMBED_READINGS)
        if status != 'run' and status not in allowed:
            fail(f'{args.results}: arm {name} reads "{status}", which is no registered reading')
            continue
        arms[name] = arm
    for name in G7_ARMS:
        if name not in arms:
            fail(f'{args.results}: arm {name} stands neither as a run nor with a registered reading')
    for name in [one for one in G7_ARMS if one.endswith('+leader') and one in arms]:
        status = str(arms[name].get('status'))
        if (leader == G6_REFERENCE or leader in G6_HOSTED) and status == 'run':
            fail(f'{name}: it ran, and rule G7-7 runs it only for a leader of f3-lexical, f4-bm25 or f5l-local-rerank')
        if status == 'not run (leader is f2-v2-dense)' and leader != G6_REFERENCE:
            fail(f'{name}: "not run (leader is f2-v2-dense)" and the leader is {leader}')
        if status == 'not run (hosted leader: read in the combination)' and leader not in G6_HOSTED:
            fail(f'{name}: "not run (hosted leader: read in the combination)" and the leader calls no hosted reranker')
    for set_name in sorted(one for one in sizes if sizes[one] < MIN_CELL):
        lines.append((f'not read (cell below {MIN_CELL})', set_name, True))
    for name in G7_ARMS[:-1]:
        arm = arms.get(name)
        if arm is None:
            continue
        if arm.get('status') != 'run':
            lines.append((name, arm.get('status'), False))
            continue
        g7_arm_checks(args, arm, per_item, items)
        g7_word_lines(args, lines, f'G7-7 {name}', arm, POOLED, 'diff', sizes)
        if hosted_on_l:
            lines += [(f'G7-7 {name} {set_name} (leader)', 'not read (no leader run on L)', False) for set_name in POOLED]
        else:
            g7_word_lines(args, lines, f'G7-7 {name}', arm, POOLED, 'diff_base', sizes, ' (leader)')
    big = read_sets(sizes)
    kept = []
    for profile in G7_PROFILES:
        arm = arms.get(f'e-{profile}')
        if arm and arm.get('status') == 'run' and set_word(arm, 'all', 'diff', sizes) == 'shown better' and not any(
                set_word(arm, one, 'diff', sizes) == 'shown worse' for one in big):
            kept.append(profile)
    mean = lambda profile: ((((arms[f'e-{profile}'].get('sets') or {}).get('all') or {}).get('mean') or {}).get(G6_METRIC) or 0)
    choice = 'none'
    if kept:
        top = max(kept, key=lambda profile: (mean(profile), -G7_PROFILES.index(profile)))
        ties = results.get('ties') or {}
        tied = [top] + [one for one in kept if one != top and g6_word(ties.get(f'e-{one}') or {}, 'diff') == 'no difference shown']
        price = lambda profile: arms[f'e-{profile}'].get('price_per_million')
        choice = sorted(tied, key=lambda one: (price(one) if isinstance(price(one), (int, float)) else float('inf'), G7_PROFILES.index(one)))[0]
    lines.append(('G7-9 kept embedding', choice, False))
    if choice == 'none':
        lines.append(('kept arm run-to-run', 'not measured (no embedding kept)', False))
    else:
        noise = run_to_run(per_item, f'e-{choice}', len(dev))
        if noise is None:
            fail(f'{args.per_item}: no rows of the second run (.repeat) of the kept arm e-{choice} over the same items (G7-9)')
        else:
            lines += [('kept arm run-to-run', noise[0], False), ('kept arm run-to-run difference (recall_at_10, all)', f'{noise[1]:.4f}', False),
                      ('kept arm run-to-run difference (mrr, all)', f'{noise[2]:.4f}', False)]
    best = best_reranker(args)
    lines.append(('best reranker of the ladder', best, False))
    combination = arms.get('combination')
    if combination is not None:
        status = str(combination.get('status'))
        if status == 'run':
            if choice == 'none' or best == 'none':
                fail('combination: it ran without a kept embedding or without a reranker candidate of the ladder (G7-10)')
            g7_arm_checks(args, combination, per_item, items)
            g7_word_lines(args, lines, 'G7-10 combination', combination, POOLED, 'diff_base', sizes)
            pair = next((one for one in results.get('pairs') or [] if one.get('arm') == 'combination' and one.get('other') == f'e-{choice}'), None)
            if pair is None:
                fail(f'{args.results}: no extra pair of the combination against e-{choice} (G7-10)')
            else:
                g7_word_lines(args, lines, 'G7-10 combination', pair, POOLED, 'diff', sizes, ' (kept embedding)')
        else:
            if status == 'not run (no embedding kept)' and choice != 'none':
                fail('combination: "not run (no embedding kept)" and an embedding is kept')
            if status == 'not run (no reranker candidate of the ladder)' and best != 'none':
                fail('combination: "not run (no reranker candidate of the ladder)" and the ladder names one')
            lines.append(('combination', status, False))
    lines += [(label, said, False) for label, said in G7_FIXED.items()]
    return lines


def readings_g7b(args, results):
    dev, sizes, per_item, items = g7_common(args, results)
    lines, arms = [], {}
    for arm in results.get('arms') or []:
        name, status = str(arm.get('name')), str(arm.get('status'))
        if name not in G7B_ARMS or name in arms:
            fail(f'{args.results}: arm {name} is no arm of rule G7-11, or stands twice')
            continue
        allowed = G7B_READINGS + ((G7B_KEPT_READING,) if name.endswith('@kept') else ())
        if status != 'run' and status not in allowed:
            fail(f'{args.results}: arm {name} reads "{status}", which is no registered reading')
            continue
        if G7B_ARMS[name][0] == 'binding' and arm.get('applicable') != [G7B_DECLARED]:
            fail(f'{args.results}: binding arm {name} carries applicable {arm.get("applicable")!r}; ["{G7B_DECLARED}"] is registered (G7-11)')
        arms[name] = arm
    for name in G7B_ARMS:
        if name not in arms:
            fail(f'{args.results}: arm {name} stands neither as a run nor with a registered reading')
    for set_name in sorted(one for one in sizes if sizes[one] < MIN_CELL):
        lines.append((f'not read (cell below {MIN_CELL})', set_name, True))
    outside = [one for one in read_sets(sizes) if one != G7B_DECLARED]
    harm, ran = [], []
    for name in ('b-control', 'b-binding', 'b-control@kept', 'b-binding@kept'):
        arm = arms.get(name)
        if arm is None:
            continue
        status = str(arm.get('status'))
        if status != 'run':
            if name == 'b-binding':
                lines.append(('binding arm', status, False))
            elif name.endswith('@kept') and G7B_ARMS[name][0] == 'binding':
                lines.append((name, status, False))
            continue
        g7_arm_checks(args, arm, per_item, items)
        if G7B_ARMS[name][0] != 'binding':
            continue
        ran.append(name)
        g7_word_lines(args, lines, f'G7-11 {name}', arm, [G7B_DECLARED], 'diff_base', sizes)
        g7_word_lines(args, lines, f'G7-11 {name}', arm, outside, 'diff_base', sizes, prefix='outside the declared language: ')
        harm += [one for one in read_sets(sizes) if set_word(arm, one, 'diff_base', sizes) == 'shown worse' and one not in harm]
    if 'b-binding' in ran:
        lines.append(('G7-11 binding harm', ', '.join(one for one in POOLED + CELLS if one in harm) or 'none', False))
        best = arms['b-binding@kept'] if 'b-binding@kept' in ran else arms['b-binding']
        kept = set_word(best, G7B_DECLARED, 'diff_base', sizes) == 'shown better'
        lines.append(('G7-11 binding candidate', 'kept for a language-scoped binding' if kept else 'not kept', False))
        noise = run_to_run(per_item, 'b-binding', len(dev))
        if noise is None:
            fail(f'{args.per_item}: no rows of the second run (.repeat) of b-binding over the same items (G7-11)')
        else:
            lines.append(('binding run-to-run', noise[0], False))
    lines.append(G7B_FIXED + (False,))
    for name, set_name, said in re.findall(LINE + r'G7-11 (b-binding(?:@kept)?) (\S+): (.*?)`?\s*$', text(args.record), re.M):
        if set_name != G7B_DECLARED and not said.startswith('outside the declared language: '):
            fail(f'{args.record}: a declared-language line of {name} for {set_name}; the binding declares {G7B_DECLARED} only (G7-11)')
    return lines


def g7s_reason(body, prefix, allowed, record):
    reason = reading_reason(body, prefix)
    if reason not in allowed:
        fail(f'{record}: no line "{prefix} (<{" | ".join(allowed)}>)" with a registered reason')
        return None
    if reason == 'owner decision 11' and not has_line(body, r'egress E-04: not allowed'):
        fail(f'{record}: "{prefix} (owner decision 11)" without the line "egress E-04: not allowed"')
    if reason == 'cap not approved':
        answer = decision_answer(body, '4', 'site-settings')
        if answer is None or UNANSWERED.match(answer) or answer_reads(answer, ['approved']):
            fail(f'{record}: "{prefix} (cap not approved)" without the refused decision 4 (site-settings)')
    return reason


def readings_g7s(args, results):
    dev, sizes, per_item, items = g7_common(args, results)
    lines, body = [], text(args.record)
    if not args.ladder_record:
        fail('--rules g7s needs --ladder-record')
        return lines
    ladder = text(args.ladder_record)
    lines.append(('rerank latency', G7_LATENCY_FIXED, False))  # Revision 7 (R7-5)
    if has_line(body, re.escape('rerank latency: ' + G7_LATENCY_FORMER) + r'`?\s*$'):
        fail(f'{args.record}: the former line "rerank latency: {G7_LATENCY_FORMER}" stands; Revision 7 (R7-5) names the Preview deployment')
    leader = first_word(args.ladder_record, 'leader')
    caps = [f'f7s-{G7S_CAP_NAME[leader]}-cap{size}' for size in (50, 25)] if leader in G7S_CAP_NAME else []
    arms = {}
    for arm in results.get('arms') or []:
        name = str(arm.get('name'))
        if name not in [G7S_BM25_ARM] + caps or name in arms:
            fail(f'{args.results}: arm {name} is no conditional arm of rule G7-12 for the leader {leader or "missing"}, or stands twice')
            continue
        arms[name] = arm
    ran = lambda name: name in arms and arms[name].get('status') == 'run'
    named = has_line(ladder, r'rerank on the BM25 pool: candidate arm for plan 11-14')
    if not named:
        if ran(G7S_BM25_ARM):
            fail(f'{G7S_BM25_ARM} ran, and the ladder does not name the BM25-pool arm (G7-12)')
        lines.append(('rerank on the BM25 pool', 'not run (not named by the ladder)', False))
    elif not ran(G7S_BM25_ARM):
        reason = g7s_reason(body, 'rerank on the BM25 pool: not run', G7S_BM25_READINGS, args.record)
        if reason:
            lines.append(('rerank on the BM25 pool', f'not run ({reason})', False))
    if leader not in G6_HOSTED:
        if any(ran(one) for one in caps):
            fail('a cap arm ran, and the leader calls no hosted reranker (G7-12)')
        lines.append(('rerank cap arms', 'not run (leader calls no hosted reranker)', False))
    else:
        fit = latency_word(body, leader)
        if fit is None:
            fail(f'{args.record}: no line "rerank latency ({leader})" for the leader\'s ladder run (G7-12)')
        elif fit == 'fits':
            if any(ran(one) for one in caps):
                fail('a cap arm ran, and the leader\'s reranker fits the chat timeout (G7-12)')
            lines.append(('rerank cap arms', "not run (the leader's reranker fits the chat timeout)", False))
        elif not ran(caps[0]):
            if ran(caps[1]):
                fail(f'{caps[1]} ran without {caps[0]} (G7-12)')
            reason = g7s_reason(body, 'rerank cap arms: not run', G7S_CAP_READINGS, args.record)
            if reason:
                lines.append(('rerank cap arms', f'not run ({reason})', False))
        else:
            fifty = latency_word(body, caps[0])
            if fifty is None:
                fail(f'{args.record}: no line "rerank latency ({caps[0]})" (G7-12)')
            elif fifty == 'fits':
                if ran(caps[1]):
                    fail(f'{caps[1]} ran, and {caps[0]} fits the chat timeout (G7-12)')
                lines.append((caps[1], 'not run (cap 50 fits)', False))
            elif not ran(caps[1]):
                lines.append((caps[1], 'not run (cap)', False))
    for name in [G7S_BM25_ARM] + caps:
        if ran(name):
            g7_arm_checks(args, arms[name], per_item, items)
            g7_word_lines(args, lines, f'G7-12 {name}', arms[name], POOLED, 'diff_base', sizes, ' (leader)')
        elif name in arms:
            want = [said for label, said, _ in lines if label in (name, 'rerank cap arms' if name in caps else 'rerank on the BM25 pool')]
            if want and arms[name].get('status') not in want:
                fail(f'{args.results}: arm {name} reads "{arms[name].get("status")}", the record "{want[0]}"')
    return lines


def readings_g7_family(args):
    """Rule sets g7, g7b and g7s (R-9): the reading lines of rules G7-7 to G7-12 recomputed from results.json, per-item.jsonl,
    the DEV file, the record and (g7, g7s) the ladder's record and results; the expected lines are printed."""
    results = json_file(args.results)
    if not isinstance(results, dict) or results.get('rules') != args.rules:
        fail(f'{args.results}: not a results file of rule set {args.rules}')
        return
    lines = {'g7': readings_g7, 'g7b': readings_g7b, 'g7s': readings_g7s}[args.rules](args, results)
    compare_lines(args.record, lines)
    body = text(args.record)
    for stale in re.findall(LINE + rf'not read \(cell below {MIN_CELL}\): (\S+)`?\s*$', body, re.M):
        sizes = results.get('sets') or {}
        if sizes.get(stale, MIN_CELL) >= MIN_CELL and not stale.startswith('no-answer'):
            fail(f'{args.record}: "not read (cell below {MIN_CELL}): {stale}" stands, and the set holds {sizes.get(stale)} items')


# ---------------------------------------------------------------- group G8: terminology (Amendment 6, plan 11-25)

TERM_HEADER = 'canonical,variants,language,kind,mode,enabled,note,source_language,target_language'.split(',')
# Rule G8-4: the build files and the build each one is.
TERM_FILES = {'s1-iate.csv': 's1', 's2-drafted.csv': 's2', 'union.csv': 'union'}
TERM_BUILDS = ('s1', 's2', 'union')
TERM_PAIRS = (('zh', 'en'), ('zh', 'it'), ('en', 'it'))
TERM_MAX_ROWS, TERM_MAX_BYTES, TERM_MAX_VARIANTS, TERM_MAX_ANCHORS = 5000, 1_000_000, 16, 1000
TERM_BRACKETS = re.compile(r'[()\[\]{}（）【】［］｛｝]')
HAN = re.compile(r'[㐀-䶿一-鿿豈-﫿]')
# Rule G8-6: the reader decision 25 names, and the fixed line `terminology review` per used source.
TERM_REVIEW = {('s1', 's2'): 'official entries by source marks only; drafted entries machine read by {model}; no human review',
               ('s2',): 'drafted entries machine read by {model}; no human review',
               ('s1',): 'official entries by source marks only; no human review'}
TERM_ANCHOR_ROWS = ('T-03', 'T-08')
G8_NOT_RUN = ('not run (source not importable)', 'not run (import wrote nothing)', 'not run (fewer than two kept sources)', 'not run (cap)')
G8_KINDS = ('expansion', 'dense', 'dictionary')
G8_METRICS = ('recall_at_10', 'mrr')
CHAT_STAGE_TIMEOUT_MS = 50


def dig(body, dotted):
    for part in dotted.split('.'):
        if not isinstance(body, dict) or part not in body:
            return None
        body = body[part]
    return body


def term_cell(raw):
    """A cell of the nine-column import file without the one leading quote rule G8-4 adds before `=`, `+`, `-` or `@`."""
    raw = raw.strip()
    return raw[1:] if raw[:2] in ("'=", "'+", "'-", "'@") else raw


def term_norm(raw):
    """Normalised form of rules G8-3 (4) and G8-7: width folding, lower-casing and accent folding, white space collapsed."""
    import unicodedata
    folded = unicodedata.normalize('NFKC', raw).casefold()
    folded = ''.join(char for char in unicodedata.normalize('NFD', folded) if not unicodedata.combining(char))
    return ' '.join(unicodedata.normalize('NFC', folded).split())


def term_key(raw):
    """The key of a term in the drafted, machine-read and request files: the first 16 hex of the SHA-256 of its normalised form."""
    return hashlib.sha256(term_norm(raw).encode('utf-8')).hexdigest()[:16]


def term_row_key(canonical, note):
    """Rule G8-4: the first 16 hex characters of the SHA-256 of the canonical cell, a vertical bar and the note cell."""
    return hashlib.sha256((canonical + '|' + note).encode('utf-8')).hexdigest()[:16]


def is_han(term):
    return HAN.search(term) is not None


def qualifying(term):
    """Rule G8-7 (1): two or more Han characters, or a Latin form with white space or an apostrophe."""
    return len(HAN.findall(term)) >= 2 if is_han(term) else bool(re.search(r"\s|'|’", term.strip()))


def term_matches(question, term):
    """Rule G8-7 (2): a Latin term as a whole-word sequence, a Han term as a substring, both after normalisation."""
    said, form = term_norm(question), term_norm(term)
    if not form:
        return False
    if is_han(form):
        return form in said
    return re.search(r'(?<!\w)' + re.escape(form) + r'(?!\w)', said) is not None


def term_files(folder):
    """The build files of rule G8-4 that stand in a folder, as {build: path}."""
    found = {}
    for name, build in TERM_FILES.items():
        path = os.path.join(folder, name)
        if os.path.isfile(path):
            found[build] = path
    return found


def term_file_rows(path):
    try:
        with open(path, encoding='utf-8-sig', newline='') as handle:
            return list(csv.reader(handle))
    except (OSError, csv.Error, UnicodeDecodeError):
        fail(f'{path}: not a readable CSV file')
        return []


def term_sets_file(path):
    """`sets.jsonl` (rule G8-4): per row `build`, `row_key`, `canonical_language` and `variant_languages`, no text."""
    return {(str(line.get('build')), str(line.get('row_key'))): line for line in rows(path) if isinstance(line, dict)}


def term_build(build_dir, sets_path, check=True):
    """The rows of every build with the language of each term from `sets.jsonl`: {build: [(row_key, [(term, language)], note)]}.
    With `check` the file limits and row forms of rules G8-2 to G8-4 are checked."""
    sets = term_sets_file(sets_path)
    built, described = {}, set()
    for build, path in term_files(build_dir).items():
        name = os.path.basename(path)
        content = term_file_rows(path)
        if check and (not content or content[0] != TERM_HEADER):
            fail(f'{name}: the header is not the nine-column import header (G8-4)')
        if check and (len(content) - 1 > TERM_MAX_ROWS or os.path.getsize(path) > TERM_MAX_BYTES):
            fail(f'{name}: more than {TERM_MAX_ROWS} rows or more than 1 MB (G8-3 (9))')
        seen, canonicals, variants_of = {}, set(), set()
        out = []
        for number, row in enumerate(content[1:], 2):
            where = f'{name}: row {number}'
            if len(row) != 9:
                fail(f'{where} does not hold nine columns (G8-4)')
                continue
            canonical, variants = term_cell(row[0]), [term_cell(one) for one in row[1].split('|') if one.strip()]
            if check and (row[3].strip(), row[2].strip(), row[4].strip(), row[5].strip().lower()) != ('synonym', 'any', 'equivalent', 'true'):
                fail(f'{where}: not kind `synonym`, language `any`, mode `equivalent`, enabled (G8-2)')
            if check and (row[7].strip() or row[8].strip()):
                fail(f'{where}: a translation column is not empty (G8-2)')
            if check and len(variants) > TERM_MAX_VARIANTS:
                fail(f'{where}: more than {TERM_MAX_VARIANTS} variants (G8-3 (9))')
            for term in [canonical] + variants:
                if not check:
                    break
                if not 2 <= len(term) <= 64:
                    fail(f'{where}: a term outside 2 to 64 characters (G8-3 (1))')
                elif TERM_BRACKETS.search(term):
                    fail(f'{where}: a term holds a parenthesis or bracket (G8-3 (1))')
                elif is_han(term) and (len(HAN.findall(term)) < 2 or HAN.sub('', term).strip()):
                    fail(f'{where}: a Chinese term that is not Han characters only, at least two (G8-3 (1))')
                normal = term_norm(term)
                if normal in seen and seen[normal] != number:
                    fail(f'{where}: a term stands in two rows of the file (G8-3 (6))')
                seen.setdefault(normal, number)
            canonicals.add(term_norm(canonical))
            variants_of.update(term_norm(one) for one in variants)
            key = term_row_key(row[0].strip(), row[6].strip())
            described.add((build, key))
            line = sets.get((build, key))
            if line is None:
                if check:
                    fail(f'{where}: `sets.jsonl` holds no line for row key {key} of build {build} (G8-4)')
                languages = ['zh' if is_han(term) else 'en' for term in [canonical] + variants]
            else:
                langs = line.get('variant_languages')
                if not isinstance(langs, list) or len(langs) != len(variants):
                    fail(f'{where}: `sets.jsonl` does not give one language per variant (G8-4)')
                    langs = ['zh' if is_han(term) else 'en' for term in variants]
                languages = [str(line.get('canonical_language'))] + [str(one) for one in langs]
                if check and languages[0] != 'en':
                    fail(f'{where}: `sets.jsonl` marks the canonical as another language than `en` (G8-2)')
                if check and any(is_han(term) and code != 'zh' for term, code in zip([canonical] + variants, languages)):
                    fail(f'{where}: `sets.jsonl` marks a Han term as another language than `zh` (G8-4)')
            out.append((key, list(zip([canonical] + variants, languages)), row[6]))
        if check and canonicals & variants_of:
            fail(f'{name}: {len(canonicals & variants_of)} canonical(s) stand as a variant of another row (G8-3 (7))')
        built[build] = out
    if check:
        extra = sorted(set(sets) - described)
        if extra:
            fail(f'{sets_path}: {len(extra)} line(s) describe no row of the build files (G8-4)')
    return built


def term_composition(built):
    """Rule G8-7 (1): the composition lines per build and the `cannot act` lines per arm kind, build and cell."""
    lines, can = [], {}
    for build in TERM_BUILDS:
        if build not in built:
            continue
        sets = [[code for _, code in terms] for _, terms, _ in built[build]]
        forms = [[(term, code) for term, code in terms if qualifying(term)] for _, terms, _ in built[build]]
        lines.append((f'sets {build}', str(len(sets))))
        for code in LANGS:
            lines.append((f'terms {build} {code}', str(sum(langs.count(code) for langs in sets))))
        both = {}
        for a, b in TERM_PAIRS:
            both[(a, b)] = both[(b, a)] = sum(1 for langs in sets if a in langs and b in langs)
            lines.append((f'sets {build} with {a}-{b}', str(both[(a, b)])))
        two = {code: sum(1 for langs in sets if langs.count(code) >= 2) for code in LANGS}
        for code in LANGS:
            lines.append((f'sets {build} with two {code} terms', str(two[code])))
        for code in LANGS:
            lines.append((f'qualifying forms {build} {code}', str(sum(1 for found in forms for _, one in found if one == code))))
        for cell in CELLS:
            question, evidence = cell.split('->')
            if question == evidence:
                expansion = None if two[question] else 'no set with two terms of the language'
                dictionary = None if any(sum(1 for _, one in found if one == question) >= 1 for found in forms) else 'no set with a qualifying form in both languages'
            else:
                expansion = None if both[(question, evidence)] else 'no set with terms in both languages'
                dictionary = None if any({question, evidence} <= {one for _, one in found} for found in forms) else 'no set with a qualifying form in both languages'
            if evidence != 'en':
                dense = 'every canonical is English'
            elif question == 'en' and not two['en']:
                dense = "the question language is the canonical's"
            else:
                dense = None
            for kind, reason in (('expansion', expansion), ('dense', dense), ('dictionary', dictionary)):
                if reason:
                    can[(kind, build, cell)] = reason
                    lines.append((f'{kind} {build} {cell}', f'cannot act ({reason})'))
    if built and not any(code == 'zh' for rows_ in built.values() for _, terms, _ in rows_ for _, code in terms):
        lines.append(('Chinese', 'no admitted source (rows T-01 and T-04); no build holds a Chinese term'))
    return lines, can


def require_lines(record_path, lines):
    """Each recomputed line must stand in the record with exactly that value; printed first."""
    for label, said in lines:
        print(f'{label}: {said}')
        found = value(record_path, label, need=False)
        if found is None or plain(found) != said:
            fail(f'{record_path}: "{label}" differs from the recomputed "{said}"' if found is not None else f'{record_path}: no line "{label}: {said}"')


def stale_cannot_act(record_path, can, builds):
    """A `<kind> <build> <cell>: cannot act (...)` line the composition does not give."""
    for kind, build, cell in re.findall(LINE + r'(expansion|dense|dictionary) (s1|s2|union) (\S+): cannot act \(', text(record_path), re.M):
        if build in builds and (kind, build, cell) not in can:
            fail(f'{record_path}: "{kind} {build} {cell}: cannot act" stands, and the composition of the build gives the arm a means on that cell (G8-7)')


def reader_model(record_path):
    answer = decision_answer(text(record_path), '25')
    number, by = STEP_READER_BY_DECISION['OS-15-1']
    return next((by[one] for one in by if answer and answer_reads(answer, [one])), None)


def cmd_terms(args):
    """Rules G8-1 to G8-7. `--stage sources`: the source lines of the build record against their decisions (23, 24),
    register rows (use `serve`), file hashes and causes; the anchors and the leakage lines (G8-5). `--stage build`: the
    file limits and row forms (G8-2 to G8-4), `sets.jsonl`, the drafted terms judged `ok` (G8-6), the hash, composition
    and `cannot act` lines (G8-7 (1)), the `reviewed` lines and the fixed line `terminology review`. Prints the lines."""
    if args.stage == 'sources':
        terms_sources(args)
    else:
        terms_build(args)


def terms_sources(args):
    record, body = args.record, text(args.record)
    d23, d24 = decision_answer(body, '23'), decision_answer(body, '24')
    register = register_rows(os.path.join(REC, 'resources.md'))

    def admitted(row):
        cells = register.get(row) or []
        return len(cells) == 1 and str(cells[0].get('serve', '')).startswith('admitted')
    src = os.path.join(args.dir, 'src')
    hashes = {sha(os.path.join(src, name)) for name in (os.listdir(src) if os.path.isdir(src) else []) if os.path.isfile(os.path.join(src, name))}
    built = plain(value(record, 'terminology build', need=False) or '')
    if d23 and answer_reads(d23, ['c']):
        if built != 'not built (owner decision 23 (c))':
            fail(f'{record}: decision 23 reads (c) and the line "terminology build: not built (owner decision 23 (c))" does not stand (G8-1)')
        print('terminology build: not built (owner decision 23 (c))')
        return
    if d23 is None or UNANSWERED.match(d23):
        fail(f'{record}: decision 23 is not answered (G8-1)')
    iate = plain(value(record, 'IATE', need=False) or '')
    if iate.startswith('file sha256: '):
        if (d24 and answer_reads(d24, ['b'])) or not admitted('T-07'):
            fail(f'{record}: the IATE file was taken although decision 24 reads (b) or row T-07 is not admitted for serve (G8-1)')
        if iate[len('file sha256: '):].split()[0:1] and iate[len('file sha256: '):].split()[0] not in hashes:
            fail(f'{record}: the line "IATE: file sha256: ..." names the hash of no file under {src} (G8-1)')
    elif iate.startswith('not used ('):
        reason = iate[len('not used ('):-1] if iate.endswith(')') else ''
        asked, closed = value(record, 'IATE export asked', need=False), value(record, 'IATE closed', need=False)
        holds = {'owner decision 24 (b)': bool(d24 and answer_reads(d24, ['b'])),
                 "owner's reply no export": closed is not None,
                 'export not received within 48 hours': bool(asked and re.match(ISO_MINUTE, plain(asked)) and closed and re.match(ISO_MINUTE, plain(closed))
                                                             and minute_ms(plain(closed)[:16]) - minute_ms(plain(asked)[:16]) >= 48 * 3600 * 1000),
                 'resource not admitted': not admitted('T-07')}
        if reason not in holds:
            fail(f'{record}: "IATE: not used ({reason})" is no registered reason (G8-1)')
        elif not holds[reason]:
            fail(f'{record}: "IATE: not used ({reason})" does not hold by its cause (decision 24, the IATE minutes, register row T-07) (G8-1)')
    else:
        fail(f'{record}: the line "IATE: ..." reads neither "file sha256: <hash>" nor "not used (<reason>)" (G8-1)')
    source2 = plain(value(record, 'source 2', need=False) or '')
    anchors = rows(os.path.join(args.dir, 'build', 'anchors.jsonl')) if os.path.isfile(os.path.join(args.dir, 'build', 'anchors.jsonl')) else []
    if source2.startswith('not built ('):
        reason = source2[len('not built ('):-1] if source2.endswith(')') else ''
        egress = re.search(LINE + r'egress E-06: (allowed|not allowed)', body, re.M)
        caps = [decision_answer(body, '4', cap) for cap in ('terminology-build', 'terminology-build-fable')]
        holds = {'owner decision 23 (b)': bool(d23 and answer_reads(d23, ['b'])),
                 'resource not admitted': not (admitted('T-03') and admitted('T-08')),
                 'cap not approved': not any(answer and answer.startswith('approved') for answer in caps),
                 'owner decision 11': bool(egress and egress.group(1) == 'not allowed'),
                 'no anchor kept': not anchors, 'no term judged ok': bool(anchors)}
        if reason not in holds:
            fail(f'{record}: "source 2: not built ({reason})" is no registered reason (G8-1)')
        elif not holds[reason]:
            fail(f'{record}: "source 2: not built ({reason})" does not hold by its cause (decision 23, the register rows, the cap line, the egress line, the anchors file) (G8-1)')
    elif d23 and answer_reads(d23, ['b']):
        fail(f'{record}: decision 23 reads (b) and the line "source 2: not built (owner decision 23 (b))" does not stand (G8-1)')
    else:
        for row, label in (('T-03', 'T-03 file sha256'), ('T-08', 'T-08 pages sha256')):
            if not admitted(row):
                fail(f'{record}: source 2 is built and register row {row} is not admitted for serve (G8-1)')
            said = plain(value(record, label, need=False) or '')
            if said not in hashes:
                fail(f'{record}: "{label}" names the hash of no file under {src} (G8-1)')
        kept = integer(record, 'anchors kept')
        if kept is not None and (kept != len(anchors) or kept > TERM_MAX_ANCHORS):
            fail(f'{record}: "anchors kept: {kept}" differs from the {len(anchors)} lines of the anchors file, or is above {TERM_MAX_ANCHORS} (G8-3 (9))')
        if any(str(anchor.get('row')) not in TERM_ANCHOR_ROWS for anchor in anchors):
            fail(f'{args.dir}/build/anchors.jsonl: an anchor of another row than T-03 or T-08 (G8-1)')
        print(f'anchors kept: {len(anchors)}')
    train = {}
    for row in manifest_rows(args.manifest):
        if row.get('split') == 'train':
            train[row.get('language')] = train.get(row.get('language'), 0) + 1
    read = re.findall(LINE + r'TRAIN documents read (zh|en|it): ([0-9]+)', body, re.M)
    if not read:
        fail(f'{record}: no line "TRAIN documents read <code>: <n>" (G8-5)')
    for code, count in read:
        if int(count) == 0 or int(count) > train.get(code, 0):
            fail(f'{record}: "TRAIN documents read {code}: {count}" is zero or above the {train.get(code, 0)} TRAIN documents of the manifest (G8-5)')
    for label in ('documents outside TRAIN read', 'golden or result files read'):
        if plain(value(record, label, need=False) or '') != '0':
            fail(f'{record}: "{label}" is not 0 (G8-5)')


def terms_build(args):
    record = args.record
    built = term_build(args.dir, args.sets)
    verdicts = {}
    for line in rows(args.verdicts) if os.path.isfile(args.verdicts) else []:
        verdicts.setdefault(str(line.get('term_key')), set()).add(line.get('verdict'))
    for build, rows_ in built.items():
        for key, terms, note in rows_:
            if build == 's2' or (build == 'union' and 'drafted' in note.split()):
                if any(verdicts.get(term_key(term)) != {'ok'} for term, _ in terms[1:]):
                    fail(f'{os.path.basename(term_files(args.dir)[build])}: row key {key} holds a drafted term without the verdict `ok` (G8-6)')
    body = text(record)
    for path in term_files(args.dir).values():
        name, digest = os.path.basename(path), sha(path)
        print(f'build file sha256: {name} {digest}')
        said = re.findall(LINE + r'build file sha256: ' + re.escape(name) + r' (\S+?)`?\s*$', body, re.M)
        if said[-1:] != [digest]:
            fail(f'{record}: "build file sha256: {name}" differs from the hash of the file, or is missing (G8-4)')
    composition, can = term_composition(built)
    lines = list(composition)
    used = tuple(build for build in ('s1', 's2') if built.get(build))
    model = reader_model(record) or '<model>'
    lines.append(('source 1 reviewed', 'importable (source marks only)') if 's1' in used else None)
    lines.append(('source 2 reviewed', 'importable (machine read)') if 's2' in used else None)
    lines = [one for one in lines if one]
    if used:
        lines.append(('terminology review', TERM_REVIEW[used].format(model=model)))
    require_lines(record, lines)
    for number in ('1', '2'):
        said = plain(value(record, f'source {number} reviewed', need=False) or '')
        if f's{number}' not in used and not said.startswith('not used ('):
            fail(f'{record}: source {number} has no build file and "source {number} reviewed" does not read "not used (<reason>)" (G8-6)')
    none_line = has_line(text(record), re.escape('terminology build: not built (no source)'))
    if none_line == bool(used):
        fail(f'{record}: the reading "terminology build: not built (no source)" ' + ('stands beside a build row' if used else 'is missing, and no build holds a row') + ' (G8-1)')
    stale_cannot_act(record, can, built)


def kept_drafted(path):
    return [line for line in rows(path) if isinstance(line, dict) and line.get('kept') is not False]


def cmd_term_read(args):
    """Rule G8-6 (with G8-5): the machine-read file holds one well-formed line per kept drafted term; every request of step
    OS-15-1 is built from the anchors file and the kept drafted terms (compared by hash); the count lines, the file hash and
    `G8-6 rejection` are recomputed. The counterpart of Legal's `term-review`, in the pattern of `golden-review`."""
    anchors = {str(line.get('anchor_key')): line for line in rows(args.anchors) if isinstance(line, dict)}
    drafted = kept_drafted(args.drafted)
    wanted = {}
    for line in drafted:
        key = (str(line.get('anchor_key')), str(line.get('term_key')))
        wanted[key] = line
        if key[0] not in anchors:
            fail(f'{args.drafted}: a drafted term of anchor {key[0]}, which is not in the anchors file (G8-6)')
    read, counts = {}, {}
    for number, line in enumerate(rows(args.verdicts), 1):
        name = f'{args.verdicts}: line {number}'
        if not isinstance(line, dict) or not all(isinstance(line.get(field), str) and line.get(field) for field in ('anchor_key', 'term_key', 'language', 'verdict')):
            fail(f'{name}: not a well-formed line (`anchor_key`, `term_key`, `language`, `verdict`, `basis`) (G8-6)')
            continue
        key = (line['anchor_key'], line['term_key'])
        if key in read:
            fail(f'{name}: the key stands twice; one line per kept drafted term (G8-6)')
            continue
        verdict, basis = line['verdict'], line.get('basis')
        if verdict not in VERDICTS:
            fail(f'{name}: the verdict is not `ok`, `error` or `none` (G8-6)')
        elif verdict in ('ok', 'error') and basis != 'read':
            fail(f'{name}: a verdict `{verdict}` carries the basis `read` (G8-6)')
        elif verdict == 'none' and basis not in NONE_BASES:
            fail(f'{name}: a verdict `none` without a registered reason kind ({", ".join(NONE_BASES)}) (G8-6)')
        if key not in wanted:
            fail(f'{name}: the key is that of no kept drafted term (G8-6)')
        elif str(wanted[key].get('language')) != line['language']:
            fail(f'{name}: the language is not that of its drafted term (G8-6)')
        read[key] = line
        if verdict in VERDICTS:
            counts.setdefault(line['language'], dict.fromkeys(VERDICTS, 0))[verdict] += 1
    if set(wanted) - set(read):
        fail(f'{len(set(wanted) - set(read))} kept drafted term(s) have no line in {args.verdicts}: one line per kept drafted term (G8-6)')
    allowed = {}
    for key, anchor in anchors.items():
        allowed[key] = {hashlib.sha256(str(one).encode('utf-8')).hexdigest() for one in anchor.values() if isinstance(one, (str, int))}
    for line in drafted:
        allowed.setdefault(str(line.get('anchor_key')), set()).update(hashlib.sha256(str(one).encode('utf-8')).hexdigest() for one in line.values() if isinstance(one, (str, int)))
    for path in args.requests:
        for number, line in enumerate(rows(path), 1):
            fields = line.get('variables') if isinstance(line, dict) else None
            mine = allowed.get(str(line.get('anchor_key'))) if isinstance(line, dict) else None
            if not isinstance(fields, dict) or mine is None or any(digest not in mine for digest in fields.values()):
                fail(f'{path}: request line {number} carries a variable field that is no field of the anchors file or of the kept drafted terms (compared by hash) (G8-5)')
    totals = {verdict: sum(found[verdict] for found in counts.values()) for verdict in VERDICTS}
    lines = [('drafted anchors', str(len({key for key, _ in wanted})))]
    for code in LANGS:
        lines.append((f'terms kept by occurrence {code}', str(sum(1 for line in drafted if line.get('language') == code))))
    lines += [('machine-read terms', str(len(read))), ('machine-read ok', str(totals['ok'])), ('machine-read error', str(totals['error'])),
              ('machine-read none', str(totals['none'])), ('machine-read file sha256', sha(args.verdicts))]
    judged = {code: found['ok'] + found['error'] for code, found in counts.items()}
    high = [code for code in LANGS if code in counts and judged[code] >= REJECT_MIN and counts[code]['error'] / judged[code] > REJECT_SHARE]
    lines.append(('G8-6 rejection', 'high (' + ', '.join(high) + ')' if high else 'none above 10%'))
    require_lines(args.record, lines)


def term_set_members(dev, set_name):
    return [item for item in dev if item.get('answerable') is True and in_set(item, set_name)]


def cmd_term_can_act(args):
    """Rule G8-7 (2): per build and per cell and pooled set, the DEV items whose question holds a term of the build and those
    that hold a qualifying form, by the helper's own normalised match. Prints the expected lines."""
    dev = rows(args.items)
    if any(item.get('split') != 'dev' for item in dev):
        fail(f'{args.items}: an item is not of split dev (G8-7)')
    built = term_build(args.build_dir, args.sets, check=False)
    lines = []
    for build in TERM_BUILDS:
        if build not in built:
            continue
        terms = sorted({term for _, found, _ in built[build] for term, _ in found})
        forms = [term for term in terms if qualifying(term)]
        hit = {str(item.get('id')): any(term_matches(str(item.get('question', '')), term) for term in terms) for item in dev}
        hit_form = {str(item.get('id')): any(term_matches(str(item.get('question', '')), term) for term in forms) for item in dev}
        for set_name in POOLED + CELLS:
            chosen = term_set_members(dev, set_name)
            lines.append((f'expected matches {build} {set_name}', f'{sum(hit[str(item.get("id"))] for item in chosen)} of {len(chosen)}'))
            lines.append((f'expected qualifying forms {build} {set_name}', f'{sum(hit_form[str(item.get("id"))] for item in chosen)} of {len(chosen)}'))
    if not lines:
        fail(f'{args.build_dir}: no build file (G8-7)')
    require_lines(args.record, lines)


def organisations(path):
    """`PRIV/site/organisations.json`: the ids of R, L and E, as {"R": <uuid>, "L": <uuid>, "E": <uuid>}."""
    body = json_file(path)
    if isinstance(body, dict) and isinstance(body.get('organisations'), dict):
        body = body['organisations']
    if not isinstance(body, dict) or not all(re.fullmatch(UUID, str(body.get(name, ''))) for name in ('R', 'L', 'E')):
        fail(f'{path}: not the organisations file (ids of R, L and E)')
        return {}
    return {name: str(body[name]) for name in ('R', 'L', 'E')}


def report_of(body):
    """The import report of a saved answer; an HTTP 422 body is read as a report with its issues and nothing applied."""
    if isinstance(body, dict) and isinstance(body.get('report'), dict):
        return body['report']
    if isinstance(body, dict) and (body.get('status') == 422 or 'issues' in body):
        return {'applied': False, 'issues': body.get('issues') or [], 'http_422': True}
    return None


def cmd_term_dry_runs(args):
    """Rule G8-8: every file of an importable source and the union has its saved dry-run request and answer under its name
    (`<file stem>.dry-run.request.json`, `.response.json`); each request sends that build file to layer `workspace` of L with
    `dry_run` true; no answer is applied or carries an issue of severity `error`; the count lines follow the answers."""
    orgs = organisations(args.tenants)
    files, answers, issues, written = term_files(args.build_dir), 0, 0, 0
    if not files:
        fail(f'{args.build_dir}: no build file (G8-8)')
    for build, path in sorted(files.items()):
        stem = os.path.basename(path)[:-len('.csv')]
        request_path, response_path = os.path.join(args.dir, stem + '.dry-run.request.json'), os.path.join(args.dir, stem + '.dry-run.response.json')
        if not os.path.isfile(request_path) or not os.path.isfile(response_path):
            fail(f'{args.dir}: no saved dry-run request and answer for {os.path.basename(path)} (G8-8)')
            continue
        sent = json_file(request_path) or {}
        with open(path, encoding='utf-8-sig') as handle:
            same = isinstance(sent, dict) and sent.get('csv') == handle.read()
        if not same:
            fail(f'{request_path}: the `csv` sent is not the build file {os.path.basename(path)} (G8-8)')
        if not isinstance(sent, dict) or sent.get('layer') != 'workspace' or sent.get('organization_id') != orgs.get('L') or sent.get('dry_run') is not True:
            fail(f'{request_path}: the request names another layer than `workspace`, another organisation than L, or `dry_run` other than true (G8-8)')
        report = report_of(json_file(response_path))
        if report is None:
            fail(f'{response_path}: not a saved answer of the import route (G8-8)')
            continue
        answers += 1
        found = [one for one in report.get('issues') or [] if isinstance(one, dict)]
        issues += len(found)
        if report.get('applied') is not False:
            fail(f'{response_path}: the answer is applied (G8-8)')
            written += sum(number(report.get(key)) or 0 for key in ('create', 'update'))
        if any(one.get('severity') == 'error' for one in found):
            fail(f'{response_path}: the answer carries an issue of severity `error` (G8-8)')
    require_lines(args.record, [('dry run files', str(answers)), ('dry run issues', str(issues)), ('entries written to the store', str(written))])


def cmd_term_layers(args):
    """Rules G8-8 and G8-10: the saved answer of the registered query `term-layers`. `--expect-empty`: no layer holds an
    entry. `--only-l`: only the layer of L may hold entries (never the shared layer, R or E). Never prints an id."""
    orgs = organisations(args.tenants)
    _, got = sql_rows('term-layers', args.request, args.response)
    outside = 0
    for row in got:
        entries = number(row.get('entries'))
        if entries is None:
            fail(f'{args.response}: a row without a whole number of entries')
            continue
        mine = str(row.get('layer_key')) == 'o:' + orgs.get('L', '-')
        if entries > 0 and (args.expect_empty or not mine):
            outside += 1
    print(f'term layers: {len(got)} row(s); layers with entries ' + ('(any): ' if args.expect_empty else 'outside L: ') + str(outside))
    if outside:
        fail(f'{args.response}: {outside} layer(s) ' + ('hold an entry, and no layer may (G8-8)' if args.expect_empty else 'other than the layer of L hold an entry: the shared layer, R or E was written (G8-10)'))


def cmd_term_applies(args):
    """Rule G8-10: each apply of plan 11-16 follows its saved dry run with the same counts, is applied, names layer
    `workspace` of L, sends the version its dry run saw as `expected_version`, and within one build comes after one
    `replace` by `merge`; the lines `entries after import (<build>)` and `layer version (<build>)` follow the answers."""
    orgs = organisations(args.tenants)
    names = sorted(os.listdir(args.dir)) if os.path.isdir(args.dir) else []
    applies = [name for name in names if name.endswith('.apply.response.json')]
    if not applies:
        fail(f'{args.dir}: no saved apply answer (`<build>.<file>.apply.response.json`) (G8-10)')
    builds = {}
    counts = lambda report: [number(report.get(key)) for key in ('create', 'update', 'unchanged', 'delete')]
    for name in applies:
        label = name[:-len('.apply.response.json')]
        applied = json_file(os.path.join(args.dir, name))
        dry_path = os.path.join(args.dir, label + '.dry-run.response.json')
        if not os.path.isfile(dry_path):
            fail(f'{args.dir}/{label}: an apply without its saved dry run (G8-10)')
            continue
        dry = json_file(dry_path)
        a, b = report_of(applied), report_of(dry)
        if not isinstance(a, dict) or not isinstance(b, dict):
            fail(f'{args.dir}/{label}: the apply answer or its dry-run answer holds no report (G8-10)')
            continue
        if a.get('applied') is not True or number(dig(applied, 'layer_version')) is None or not dig(applied, 'entries_sha256'):
            fail(f'{args.dir}/{label}: the apply is not marked applied with its layer version and entries hash (G8-10)')
        if counts(a) != counts(b) or None in counts(a):
            fail(f'{args.dir}/{label}: the apply reports other create, update, unchanged, delete than its dry run (G8-10)')
        requests = [json_file(os.path.join(args.dir, label + suffix)) for suffix in ('.dry-run.request.json', '.apply.request.json')
                    if os.path.isfile(os.path.join(args.dir, label + suffix))]
        if len(requests) != 2 or any(not isinstance(one, dict) or one.get('layer') != 'workspace' or one.get('organization_id') != orgs.get('L') for one in requests):
            fail(f'{args.dir}/{label}: a saved request is missing or names another layer than `workspace` or another organisation than L (G8-10)')
            continue
        seen = number(b.get('layer_version_seen'))
        if number(requests[1].get('expected_version')) is None or number(requests[1].get('expected_version')) != seen:
            fail(f'{args.dir}/{label}: the apply sent an `expected_version` that is not the version its dry run saw (G8-10)')
        builds.setdefault(label.split('.')[0], []).append((number(a.get('layer_version_seen')) if number(a.get('layer_version_seen')) is not None else seen,
                                                         str(requests[1].get('mode')), label, a, applied))
    for build, seen in sorted(builds.items()):
        ordered = sorted(seen, key=lambda one: (one[0] if one[0] is not None else -1))
        modes = [mode for _, mode, _, _, _ in ordered]
        if modes and modes[0] != 'replace':
            fail(f'build `{build}`: a `merge` comes before its `replace`, or the first file is not applied by `replace` (G8-10)')
        if modes.count('replace') > 1:
            fail(f'build `{build}`: a second `replace` (G8-10)')
        entries = sum(sum(number(report.get(key)) or 0 for key in ('create', 'update', 'unchanged')) for _, _, _, report, _ in ordered)
        version = number(dig(ordered[-1][4], 'layer_version'))
        if entries <= 0:
            fail(f'build `{build}`: the imports wrote no entry (G8-10)')
        require_lines(args.record, [(f'entries after import ({build})', str(entries)), (f'layer version ({build})', str(version))])
    print(f'{len(applies)} apply answer(s) over {len(builds)} build(s)')


def cmd_term_iso(args):
    """Rule G8-11: L shows a terminology match; E and R show none, each with the stage `ok`; the cold load is the largest
    of the five cold requests' `stage_latency_ms.terminology` and the lines `terminology cold load`, `G8-11` and
    `G8-11 isolation` follow. Legal's `term-iso`, with R added."""
    matches = lambda trace: ((trace.get('stage_counts') or {}).get('terminology') or {}).get('matches')
    if not any((number(matches(trace)) or 0) >= 1 for trace in traces_of(args.l)):
        fail('no request from organisation L shows a terminology match: the empty readings of E and R prove nothing (G8-11)')
    for name, folder in (('E', args.e), ('R', args.r)):
        found = traces_of(folder)
        if not found or any(matches(trace) != 0 or (trace.get('stage_status') or {}).get('terminology') != 'ok' for trace in found):
            fail(f'a request from organisation {name} shows a terminology match, or its terminology stage is not `ok` (G8-11 isolation)')
    times = []
    for index in range(1, 6):
        found = traces_of(os.path.join(args.cold, str(index)))
        took = ((found[0].get('stage_latency_ms') or {}).get('terminology')) if found else None
        if not found or isinstance(took, bool) or not isinstance(took, (int, float)) or (found[0].get('stage_status') or {}).get('terminology') != 'ok':
            fail(f'{args.cold}/{index}: no trace with a terminology stage `ok` and its duration (G8-11)')
        else:
            times.append(float(took))
    lines = [('G8-11 isolation', 'PASS')]
    if len(times) == 5:
        worst = max(times)
        lines = [('terminology cold load', f'{worst:g} ms (p95 of 5)'), ('G8-11', 'PASS' if worst < CHAT_STAGE_TIMEOUT_MS else 'above the chat timeout')] + lines
    require_lines(args.record, lines)


def cmd_layer_state(args):
    """Rules G8-8, G8-10 and G8-17: a layer line of the record against the saved answer of the versions route (layer
    `workspace`; a layer never written reads version 0 and the SHA-256 of the empty string). `--equals-label`: the same
    entries hash as that line. `--first-before W-NN`: the label stands once, before the first `owner go W-NN-<n>`.
    `--build-label`: the final layer is the build the keep line selects (`union`, `s1`, `s2`), with the hash the last apply
    of that build returned, or `restored`, with the hash of `--before-label`. Legal's `layer-state`."""
    body = json_file(args.versions)
    layer = dig(body, 'workspace')
    if isinstance(layer, dict) and layer.get('entries_sha256') is None and number(layer.get('version')) == 0:
        layer = dict(layer, entries_sha256=EMPTY_SHA)
    if not isinstance(layer, dict) or number(layer.get('version')) is None or not re.fullmatch(r'[0-9a-f]{64}', str(layer.get('entries_sha256') or '')):
        fail(f'{args.versions}: not a saved answer of the versions route with the layer `workspace` (version and entries hash)')
        return
    wanted = f'version {number(layer["version"])}, entries sha256 {layer["entries_sha256"]}'
    said = plain(value(args.record, args.label) or '')
    print(f'{args.label}: {wanted}')
    if not (said == wanted or said.startswith(wanted + ' ') or said.startswith(wanted + ',')):
        fail(f'{args.record}: "{args.label}" differs from the saved answer of the versions route, which gives "{wanted}"')
    if args.equals_label:
        other = re.search(r'entries sha256 ([0-9a-f]{64})', value(args.record, args.equals_label) or '')
        if not other or other.group(1) != layer['entries_sha256']:
            fail(f'{args.record}: "{args.label}" does not carry the entries hash of "{args.equals_label}" (G8-8)')
    record = text(args.record)
    if args.first_before:
        at = [found.start() for found in re.finditer(LINE + re.escape(args.label) + ': ', record, re.M)]
        go = re.search(LINE + r'owner go ' + re.escape(args.first_before) + r'-[0-9]+: (' + ISO_MINUTE + ')', record, re.M)
        when = re.search(r'recorded (' + ISO_MINUTE + ')', said)
        if len(at) != 1:
            fail(f'{args.record}: "{args.label}" stands {len(at)} times; the first state is recorded once (G8-10)')
        elif go and (at[0] > go.start() or (when and when.group(1) > go.group(1))):
            fail(f'{args.record}: "{args.label}" is recorded after the first "owner go {args.first_before}-<n>" (G8-10)')
    if args.build_label:
        build = (plain(value(args.record, args.build_label) or '').split() or [''])[0]
        expansion = plain(value(args.record, 'terminology expansion', need=False) or '')
        if build not in ('union', 's1', 's2', 'restored'):
            fail(f'{args.record}: "{args.build_label}" names none of union, s1, s2 or restored (G8-17)')
        elif build == 'restored':
            before = re.search(r'entries sha256 ([0-9a-f]{64})', value(args.record, args.before_label or 'layer before') or '')
            if expansion != 'not kept':
                fail(f'{args.record}: the layer is recorded as restored although "terminology expansion" does not read "not kept" (G8-17)')
            if not before or before.group(1) != layer['entries_sha256']:
                fail(f'{args.record}: the restored layer does not carry the entries hash of "{args.before_label or "layer before"}" (G8-17)')
        else:
            if expansion != f'kept ({build})':
                fail(f'{args.record}: the final layer is build {build}, which the line "terminology expansion" does not select (G8-17)')
            applied = []
            for name in sorted(os.listdir(args.imports)) if args.imports and os.path.isdir(args.imports) else []:
                if name.startswith(build + '.') and name.endswith('.apply.response.json'):
                    answer = json_file(os.path.join(args.imports, name))
                    if isinstance(answer, dict) and number(answer.get('layer_version')) is not None:
                        applied.append((number(answer['layer_version']), str(answer.get('entries_sha256'))))
            if not applied:
                fail(f'{args.imports}: no saved apply answer of build `{build}` (G8-17)')
            elif max(applied)[1] != layer['entries_sha256']:
                fail(f'the final layer does not carry the entries hash the last apply of build `{build}` returned (G8-17)')


def g8_fired(trace, kind):
    counts = (trace.get('stage_counts') or {}).get('terminology') or {}
    if kind == 'dense':
        found = counts.get('dense_variants', counts.get('dense_variant'))
        return bool(found) and found is not False
    return (number(counts.get('matches')) or 0) >= 1


def g8_expected(records, build, set_name):
    """The expected count of rule G8-7 (2) for a dictionary arm, from the arms record or the build record."""
    for record in records:
        found = re.match(r'^([0-9]+) of [0-9]+$', plain(value(record, f'expected qualifying forms {build} {set_name}', need=False) or '')) if record and os.path.isfile(record) else None
        if found:
            return int(found.group(1))
    return None


def readings_g8(args):
    """Rules G8-13 to G8-16 (R-9): per arm and set the readings of `recall_at_10` and `mrr` with the fired counts from the
    traces under `--runs` (`stage_counts.terminology.matches`; the dense variant for a dense arm; the expected count of the
    record for a dictionary arm), the keep lines of rule G8-14 and the lines `terminology expansion`, `terminology dense`,
    `lexical dictionary`. `cannot act (<reason>)` and `not exercised (<n> items)` join the registered readings."""
    results = json_file(args.results)
    if not isinstance(results, dict) or results.get('rules') != 'g8' or not isinstance(results.get('arms'), list):
        fail(f'{args.results}: not a results file of rule set g8')
        return
    if not args.build_record or not args.runs:
        fail('--rules g8 needs --build-record and --runs')
        return
    dev = rows(args.items)
    counted = {}
    for item in dev:
        if item.get('answerable') is True:
            counted[item_cell(item)] = counted.get(item_cell(item), 0) + 1
    sizes = set_sizes(counted)
    if (results.get('sets') or {}) != sizes:
        fail(f'{args.results}: a set size differs from the answerable items of the DEV file')
    for key, wanted in (('seed', G6_SEED), ('resamples', G6_RESAMPLES)):
        if results.get(key) != wanted:
            fail(f'{args.results}: {key} is {results.get(key)!r}; the paired difference registers {wanted!r}')
    record, build_record = args.record, args.build_record
    body, build_body = text(record), text(build_record)
    lines, keep, means = [], {}, {}
    for set_name in POOLED + CELLS:
        if sizes.get(set_name, 0) < MIN_CELL:
            lines.append((f'not read (cell below {MIN_CELL})', set_name, True))
    for arm in results['arms']:
        name, kind, status = str(arm.get('name')), str(arm.get('kind')), str(arm.get('status'))
        if name == results.get('reference') or kind == 'base':
            lines.append((f'G8-13 {name}', 'reference', False))
            continue
        if kind not in G8_KINDS or '@' not in name:
            fail(f'{args.results}: arm {name} is not `<arm>@<build>` of a registered kind (expansion, dense, dictionary)')
            continue
        build = name.split('@', 1)[1]
        if status != 'run':
            reason = status[len('not run ('):-1] if status.startswith('not run (') else None
            if status not in G8_NOT_RUN:
                fail(f'{args.results}: arm {name} reads "{status}", which is no registered reading (G8-13)')
            elif reason == 'source not importable':
                sources = ['1', '2'] if build == 'union' else [build[1:]]
                if not any(plain(value(build_record, f'source {one} reviewed', need=False) or '').startswith('not used') for one in sources):
                    fail(f'{build_record}: arm {name} reads "{status}", and the build record does not read its source as not used (G8-13)')
            elif reason == 'fewer than two kept sources':
                if build != 'union' or sum(1 for one in ('s1', 's2') if keep.get(f'{name.split("@")[0]}@{one}') == 'kept') >= 2:
                    fail(f'{args.results}: arm {name} reads "{status}", and the keep lines do not support it (G8-14)')
            elif reason == 'import wrote nothing':
                if (integer(record, f'entries after import ({build})') if value(record, f'entries after import ({build})', need=False) else 0):
                    fail(f'{record}: arm {name} reads "{status}", and "entries after import ({build})" is above zero (G8-10)')
            lines.append((f'{name}', status, False))
            continue
        run_dir = os.path.join(args.runs, os.path.basename(str(arm.get('run') or '').rstrip('/')) or (build if kind == 'expansion' else kind))
        traces = {str(trace.get('item_id')): trace for trace in traces_of(run_dir)}
        if not traces:
            fail(f'{run_dir}: no traces for arm {name} (G8-7 (3))')
        fired, words, ranks_only = {}, {}, False
        for set_name in POOLED + CELLS:
            chosen = term_set_members(dev, set_name)
            if kind == 'dictionary':
                found = g8_expected([record, build_record], build, set_name)
                if found is None:
                    fail(f'{record}: no line "expected qualifying forms {build} {set_name}" for the dictionary arm {name} (G8-7 (2))')
                    found = 0
            else:
                found = sum(1 for item in chosen if g8_fired(traces.get(str(item.get('id'))) or {}, kind))
                label = f'items with a dense variant {set_name}' if kind == 'dense' else f'items with a match {name} {set_name}'
                lines.append((label, f'{found} of {len(chosen)}', False))
            fired[set_name] = found
            if sizes.get(set_name, 0) < MIN_CELL:
                continue
            found_set = (arm.get('sets') or {}).get(set_name) or {}
            metric_words = {metric: reading_word(found_set, metric) for metric in G8_METRICS}
            if None in metric_words.values() or found_set.get('n') != sizes[set_name]:
                fail(f'{args.results}: arm {name}, set {set_name}: no interval for recall_at_10 and mrr, or its n is not the size of the set')
                continue
            words[set_name] = metric_words
            pair = f'recall_at_10 {metric_words["recall_at_10"]}; mrr {metric_words["mrr"]}'
            ruled = re.search(LINE + re.escape(f'{kind} {build} {set_name}') + r': cannot act \(([^)]*)\)', build_body, re.M) if set_name in CELLS else None
            if found == 0:
                lines.append((f'G8-13 {name} {set_name}', 'cannot act (no item with a match)', False))
                words.pop(set_name)
            elif ruled:
                lines.append((f'G8-13 {name} {set_name}', f'cannot act ({ruled.group(1)}); ranks only: {pair}', False))
                ranks_only = True
            elif found < MIN_CELL:
                lines.append((f'G8-13 {name} {set_name}', f'{pair}; not exercised ({found} items)', False))
            else:
                lines.append((f'G8-13 {name} {set_name}', pair, False))
        better = any(words.get(set_name, {}).get(metric) == 'shown better' for set_name in ('all', 'cross') for metric in G8_METRICS)
        worse = any(word == 'shown worse' for found in words.values() for word in found.values())
        if better and not worse:
            word = 'kept'
        elif not worse and fired.get('all', 0) < MIN_CELL:
            word = 'not kept (not exercised)'
        else:
            word = 'not kept'
        keep[name] = word
        means[name] = (((arm.get('sets') or {}).get('all') or {}).get('diff') or {}).get('recall_at_10', {}).get('mean')
        lines.append((f'G8-14 {name}', word, False))
    kinds = {str(arm.get('kind')) for arm in results['arms']}
    if 'expansion' in kinds:
        kept = [name.split('@')[1] for name, word in keep.items() if word == 'kept' and name.startswith('f8t-terms@')]
        if 'union' in kept:
            said = 'kept (union)'
        elif len(kept) == 1:
            said = f'kept ({kept[0]})'
        elif len(kept) >= 2:
            said = 'kept (' + max(kept, key=lambda build: (means.get('f8t-terms@' + build) or 0, -TERM_BUILDS.index(build))) + ')'
        else:
            said = 'not kept'
        lines.append(('terminology expansion', said, False))
    for kind, label in (('dense', 'terminology dense'), ('dictionary', 'lexical dictionary')):
        ran = [word for name, word in keep.items() if any(str(arm.get('name')) == name and arm.get('kind') == kind for arm in results['arms'])]
        if ran:
            lines.append((label, 'kept' if 'kept' in ran else 'not kept', False))
    lines.append(('refusal as served', 'not read by plan 11-16 (rule G8-13)', False))
    compare_lines(record, lines)
    for stale in re.findall(LINE + rf'not read \(cell below {MIN_CELL}\): (\S+)`?\s*$', body, re.M):
        if sizes.get(stale, MIN_CELL) >= MIN_CELL and not stale.startswith('no-answer'):
            fail(f'{record}: "not read (cell below {MIN_CELL}): {stale}" stands, and the set holds {sizes.get(stale)} items')


# ---------------------------------------------------------------- group G9: translation (Amendment 6, plan 11-25)

G9_CODE_FILES = ('src/lib/rag/query/kb-languages.ts', 'src/lib/rag/query/rewrite-gate.ts')
G9_SHARE, G9_TARGETS = 0.2, 2
NOT_RUN_ARM_G9T = NOT_RUN_ARM + ('not run (target incomplete)',)
G9_LEGS = ('dense_tr:', 'lexical_tr:')
TRANSLATION_ROW_BYTES = 6200


def code_at(commit, path):
    """A code file as it stands at a commit that is an ancestor of HEAD (rule G9-1); never the working tree."""
    code, head = git('rev-parse', 'HEAD')
    if not re.fullmatch(r'[0-9a-f]{7,40}', commit or '') or code != 0 or not is_ancestor(commit, head):
        fail(f'commit {commit or "(none)"} is no ancestor of HEAD: the constants are read at a commit of this history (G9-1)')
        return None
    code, body = git('show', f'{commit}:{path}')
    if code != 0:
        fail(f'{path} cannot be read at {commit} (G9-1)')
        return None
    return body


def share_commit(record):
    found = re.search(r'\(([0-9a-f]{7,40})\)', plain(value(record, 'translate share constant', need=False) or ''))
    if not found:
        fail(f'{record}: no line "translate share constant: 0.2, at most 2 targets (<commit>)" naming the commit the constants are read at (G9-1)')
        return None
    return found.group(1)


def cmd_translate_shares(args):
    """Rule G9-1: the document shares of R or L from the saved `language-shares` answer, against `TRANSLATE_SHARE_THRESHOLD`,
    `MAX_TARGETS` (kb-languages.ts) and `TRANSLATE_MAX_SHARE` (rewrite-gate.ts), read with `git show <commit>:<path>` at
    the commit the record line names, an ancestor of HEAD. Prints the expected lines."""
    _, got = sql_rows('language-shares', args.request, args.response)
    row = got[0] if len(got) == 1 else None
    commit = share_commit(args.record)
    constants = {}
    if commit:
        first, second = code_at(commit, G9_CODE_FILES[0]), code_at(commit, G9_CODE_FILES[1])
        for name, body, pattern in (('TRANSLATE_SHARE_THRESHOLD', first, r'TRANSLATE_SHARE_THRESHOLD\s*=\s*([0-9.]+)'),
                                    ('MAX_TARGETS', first, r'\bMAX_TARGETS\s*=\s*([0-9]+)'),
                                    ('TRANSLATE_MAX_SHARE', second, r'TRANSLATE_MAX_SHARE\s*=\s*([0-9.]+)')):
            found = re.search(pattern, body or '')
            constants[name] = float(found.group(1)) if found else None
        if constants != {'TRANSLATE_SHARE_THRESHOLD': G9_SHARE, 'MAX_TARGETS': float(G9_TARGETS), 'TRANSLATE_MAX_SHARE': G9_SHARE}:
            fail(f'the constants at {commit} are not found or are not 0.2 and 2: {constants} (G9-1)')
    if row is None:
        fail(f'{args.response}: one row is expected, {len(got)} returned')
        return
    total = number(row.get('docs_total')) or 0
    shares = {code: (number(row.get('docs_' + code)) or 0) / total if total else 0.0 for code in LANGS}
    lines = [(f'share {code} ({args.org})', f'{shares[code]:.3f}') for code in LANGS]
    fires = [code for code in LANGS if shares[code] <= G9_SHARE]
    lines.append((f'translate fires for ({args.org})', ', '.join(fires) or 'none'))
    for code in LANGS:
        targets = sorted((one for one in LANGS if one != code and shares[one] > G9_SHARE), key=lambda one: -shares[one])[:G9_TARGETS] if code in fires else []
        lines.append((f'translate targets {code} ({args.org})', ', '.join(targets) or 'none'))
    if commit:
        lines.append(('translate share constant', f'0.2, at most 2 targets ({commit})'))
    require_lines(args.record, lines)


def cmd_gate_counts(args):
    """Rule G9-3: one saved line per DEV item with a boolean per gate rule id (`GATE_RULE_IDS` of rewrite-gate.ts, read with
    `git show` at the commit of the line `translate share constant`) and per transform; the count lines and the readings
    `not exercised (<n> items): <transform>` for a transform planned on fewer than 30 items. Zero counts are accepted."""
    dev = rows(args.items)
    commit = share_commit(args.record)
    body = code_at(commit, G9_CODE_FILES[1]) if commit else None
    ids = re.findall(r"'(R[0-9]+_[A-Z_]+)'", (re.search(r'GATE_RULE_IDS\s*=\s*\[(.*?)\]', body or '', re.S) or re.match('', '')).group(1) or '')
    transforms = re.findall(r"'([a-z_]+)'", (re.search(r'TRANSFORM_ORDER[^=]*=\s*\[(.*?)\]', body or '', re.S) or re.match('', '')).group(1) or '')
    if not ids or not transforms:
        fail(f'{G9_CODE_FILES[1]} at {commit}: `GATE_RULE_IDS` or `TRANSFORM_ORDER` not found (G9-3)')
        return
    lines_by = {}
    for number_, line in enumerate(rows(args.file), 1):
        key = str(line.get('item_id')) if isinstance(line, dict) else None
        if key in lines_by:
            fail(f'{args.file}: line {number_}: the item stands twice (G9-3)')
        rules, planned = (line.get('rules'), line.get('transforms')) if isinstance(line, dict) else (None, None)
        if not isinstance(rules, dict) or not isinstance(planned, dict) or any(not isinstance(rules.get(one), bool) for one in ids) or any(not isinstance(planned.get(one), bool) for one in transforms):
            fail(f'{args.file}: line {number_} has no boolean per rule id and per transform (G9-3)')
            continue
        lines_by[key] = line
    wanted = {str(item.get('id')) for item in dev}
    if set(lines_by) != wanted:
        fail(f'{args.file}: the file does not hold exactly one line per DEV item ({len(set(lines_by) & wanted)} of {len(wanted)} matched, {len(set(lines_by) - wanted)} other) (G9-3)')
    chosen = [lines_by[key] for key in sorted(set(lines_by) & wanted)]
    total = len(wanted)
    out = [('gate count items', f'{len(chosen)} of {total}')]
    for one in ids:
        out.append((f'rule {one} fired', f'{sum(line["rules"][one] for line in chosen)} of {total}'))
    r8 = [one for one in ids if one.startswith('R8_')]
    out.append(('R8 fired', f'{sum(line["rules"][r8[0]] for line in chosen) if r8 else 0} of {total}'))
    planned = {one: sum(line['transforms'][one] for line in chosen) for one in transforms}
    for one in transforms:
        out.append((f'transform {one} planned', f'{planned[one]} of {total}'))
    out.append(('translated variants planned', f'{planned.get("translate", 0)} of {total}'))
    require_lines(args.record, out)
    record = text(args.record)
    for one in transforms:
        line = f'not exercised ({planned[one]} items): {one}'
        standing = re.findall(LINE + r'not exercised \(([0-9]+) items\): ' + re.escape(one) + r'`?\s*$', record, re.M)
        if planned[one] < MIN_CELL:
            print(line)
            if standing[-1:] != [str(planned[one])]:
                fail(f'{args.record}: no line "{line}" (G9-3)')
        elif standing:
            fail(f'{args.record}: "not exercised (...): {one}" stands, and the transform is planned on {planned[one]} items (G9-3)')


def cmd_miss_recovery(args):
    """Rule G9-4: the cross-lingual misses of plan 11-07 against `cause cross-lingual miss` of `baseline-eval.md`, and per arm
    of the rank file (the reference `voyage-4-large` among them) how many of them reach the top 10. Zero is accepted."""
    misses = {str(line.get('item_id')) for line in rows(args.misses) if isinstance(line, dict) and line.get('cause') == 'cross-lingual miss'}
    baseline = os.path.join(REC, 'baseline-eval.md')
    if integer(baseline, 'cause cross-lingual miss') != len(misses):
        fail(f'{args.misses}: {len(misses)} cross-lingual misses; "cause cross-lingual miss" of {baseline} says otherwise (G9-4)')
    ranks = {}
    for line in rows(args.ranks):
        if isinstance(line, dict) and line.get('arm'):
            ranks.setdefault(str(line['arm']), {})[str(line.get('item_id'))] = line.get('rank')
    if 'voyage-4-large' not in ranks:
        fail(f'{args.ranks}: no rows of the reference voyage-4-large (G9-4)')
    lines = [('cross-lingual misses of the baseline', str(len(misses)))]
    for arm in sorted(ranks):
        got = sum(1 for item in misses if isinstance(ranks[arm].get(item), int) and not isinstance(ranks[arm].get(item), bool) and 1 <= ranks[arm][item] <= 10)
        lines.append((f'cross-lingual misses recovered {arm}', f'{got} of {len(misses)}'))
    require_lines(args.record, lines)


def translation_row(args):
    _, got = sql_rows('translation-counts', args.request, args.response)
    if len(got) != 1:
        fail(f'{args.response}: one row is expected, {len(got)} returned')
        return None
    return got[0]


def cmd_translation_counts(args):
    """Rules G9-7 and G9-8. `--stage plan`: eligible and translated counts, the cells each target moves, `cannot act` for a
    pair whose question language is no target, the storage projection. `--stage estimate`: the dry run's lines copied
    unchanged, the estimate per target from its token counts at the price lines, the total times the margin, under the cap
    of the step. `--stage done`: the counts against the answer, vectors equal translated, remaining equal pending, the saved
    outputs' sums, the complete readings and the meter; `--none-complete` passes only when no named target is complete."""
    if not args.targets or any(code not in LANGS for code in args.targets):
        fail('--targets names registry codes (zh, en, it)')
        return
    {'plan': translation_plan, 'estimate': translation_estimate, 'done': translation_done}[args.stage](args)


def translation_plan(args):
    row = translation_row(args) if args.request and args.response else fail('--stage plan needs --request and --response')
    if row is None:
        return
    lines = []
    for code in args.targets:
        lines += [(f'eligible {code}', f'{number(row.get("eligible_" + code)) or 0} chunks'), (f'translated {code} before', str(number(row.get('translated_' + code)) or 0))]
    for code in args.targets:
        lines.append((f'target {code} moves', ', '.join(f'{code}->{other}' for other in sorted(LANGS) if other != code)))
    for cell in PAIR_CELLS:
        question = cell.split('->')[0]
        if question not in args.targets:
            lines.append((cell, f'cannot act (no translation into {question})'))
    lines.append(('same-language cells', 'ranks only'))
    for code in args.targets:
        projected = 2 * (number(row.get('eligible_bytes_' + code)) or 0) + TRANSLATION_ROW_BYTES * (number(row.get('eligible_' + code)) or 0)
        lines.append((f'translation storage projection {code}', f'{math.ceil(projected / MIB)} MB'))
    require_lines(args.record, lines)


DRY_LANGUAGE = re.compile(r'^\s*(zh|en|it): ([0-9]+) chunks, ([0-9]+) input tokens, ([0-9]+) output tokens, \$([0-9.]+)')
DRY_MODEL = re.compile(r'dry run: model (\S+), embedding profile')


def translation_estimate(args):
    if not args.dry_run or not args.prices or not args.step:
        fail('--stage estimate needs --dry-run, --prices and --step')
        return
    saved = [line.strip() for line in text(args.dry_run).splitlines() if line.strip() and not line.startswith('exit:')]
    record = text(args.record)
    for line in saved:
        if not has_line(record, re.escape(line) + r'`?\s*$'):
            fail(f'{args.record}: a line of the saved dry run is not copied unchanged into the record (G9-7 (8))')
            break
    model = next((found.group(1) for line in saved for found in [DRY_MODEL.search(line)] if found), None)
    counts = {found.group(1): (int(found.group(3)), int(found.group(4))) for line in saved for found in [DRY_LANGUAGE.match(line)] if found}
    prices = price_table(text(args.prices))
    price = {unit: next((usd for (_, priced, one), (_, usd) in prices.items() if priced == model and one == unit), None) for unit in ('input_tokens', 'output_tokens')}
    if None in price.values():
        fail(f'{args.prices}: no price line for {model} input_tokens and output_tokens (G9-7 (9))')
        return
    total = 0.0
    lines = []
    for code in args.targets:
        if code not in counts:
            fail(f'{args.dry_run}: no line of target {code} (G9-7 (8))')
            continue
        tokens_in, tokens_out = counts[code]
        total += tokens_in * price['input_tokens'] + tokens_out * price['output_tokens']
        lines.append((f'estimate {args.step} {code}', f'{tokens_in} input tokens, {tokens_out} output tokens'))
    total = math.ceil(total * args.margin * 100) / 100
    lines.append((f'estimate {args.step}', f'${total:.2f}'))
    require_lines(args.record, lines)
    caps = [token[2:] for token in STEP_CAPS.get(args.step, []) if token.startswith('4/')]
    cap = CAP_USD.get(caps[0]) if caps else None
    if cap is None:
        fail(f'step {args.step} has no registered cap (G9-7 (9))')
    elif total > cap:
        fail(f'the estimate ${total:.2f} of {args.step} is above the cap {caps[0]} (${cap:.2f}) (G9-7 (9))')


RUN_LANGUAGE = re.compile(r'^\s*(zh|en|it): ([0-9]+) translated, ([0-9]+) gaps, ([0-9]+) remaining\s*$')
RUN_TOTAL = re.compile(r'\[Translation\] translated [0-9]+, gaps [0-9]+, remaining [0-9]+, estimated \$([0-9.]+)')


def translation_done(args):
    row = translation_row(args) if args.request and args.response else fail('--stage done needs --request and --response')
    if row is None or not args.outputs:
        if not args.outputs:
            fail('--stage done needs --outputs')
        return
    step = re.sub(r'^out-', '', os.path.basename(os.path.normpath(args.outputs)))
    files = sorted(os.path.join(args.outputs, name) for name in os.listdir(args.outputs)) if os.path.isdir(args.outputs) else []
    if not files:
        fail(f'{args.outputs}: no saved output (G9-8)')
    sums, last, meter = {}, {}, 0.0
    for path in files:
        body = text(path)
        if not re.search(r'^exit: [0-9]+\s*$', body, re.M):
            fail(f'{path}: the saved output carries no exit code (G9-8)')
        for line in body.splitlines():
            found = RUN_LANGUAGE.match(line)
            if found:
                code = found.group(1)
                sums[code] = sums.get(code, 0) + int(found.group(2))
                last[code] = int(found.group(4))
            total = RUN_TOTAL.search(line)
            if total:
                meter += float(total.group(1))
    lines, complete = [], []
    for code in args.targets:
        translated, gaps, pending, vectors = (number(row.get(f'{field}_{code}')) or 0 for field in ('translated', 'gaps', 'pending', 'vectors'))
        lines += [(f'translated {code}', str(translated)), (f'gaps {code}', str(gaps)), (f'remaining {code}', str(pending)), (f'vectors {code}', str(vectors))]
        if vectors != translated:
            fail(f'{args.response}: vectors {code} ({vectors}) is not translated {code} ({translated}) (G9-8)')
        before = value(args.record, f'translated {code} before', need=False)
        before = int(plain(before)) if before and plain(before).isdigit() else 0
        if code not in sums or before + sums[code] != translated or last.get(code) != pending:
            fail(f'{args.outputs}: the saved outputs of target {code} do not sum to the database (translated before + translated, remaining = pending) (G9-8)')
        lines.append((f'target {code}', 'complete' if pending == 0 else f'incomplete ({pending} remaining at the cap)'))
        if pending == 0:
            complete.append(code)
    lines.append((f'meter {step}', f'${meter:.4f} (list-price meter, not the cost)'))
    require_lines(args.record, lines)
    if args.none_complete and complete:
        fail(f'target(s) {", ".join(complete)} are complete; --none-complete passes only when no named target is complete (G9-8)')


def all_traces(root):
    """Every trace below a run root, at any depth; `.attempt-N` directories are skipped."""
    found = []
    for folder, names, files in os.walk(root):
        names[:] = sorted(one for one in names if '.attempt-' not in one)
        if 'traces.jsonl' in files:
            found += rows(os.path.join(folder, 'traces.jsonl'))
    return found


def translation_leg_codes(candidate):
    return {key.split(':', 1)[1] for key in (candidate.get('legs') or {}) if isinstance(key, str) and key.startswith(G9_LEGS)}


def cmd_translation_legs(args):
    """Rule G9-9, the marker: `--none`, no candidate carries a leg `dense_tr:` or `lexical_tr:`; `--targets`, every named
    target has items with such a leg and a kept top-10 hit by one, no leg is of a language that is no target, and the lines
    `items with a translation leg <code>` and `items with a translation hit in the top 10` follow the traces."""
    traces = all_traces(args.run)
    if not traces:
        fail(f'{args.run}: no trace below the run root (G9-9)')
        return
    if args.none:
        legs = sum(1 for trace in traces for candidate in trace.get('candidates') or [] if translation_leg_codes(candidate))
        print(f'candidates with a translation leg: {legs}')
        if legs:
            fail(f'{args.run}: {legs} candidate(s) carry a translation leg on the off side (G9-9)')
        return
    with_leg, with_hit, other = {code: 0 for code in args.targets}, {code: 0 for code in args.targets}, set()
    hits = 0
    for trace in traces:
        candidates = trace.get('candidates') or []
        codes = set().union(*[translation_leg_codes(one) for one in candidates]) if candidates else set()
        other |= codes - set(args.targets)
        for code in codes & set(args.targets):
            with_leg[code] += 1
        kept = [str(one.get('chunk_id')) for one in (trace.get('kept') or [])][:10] or [str(one.get('chunk_id')) for one in candidates[:10]]
        top = [one for one in candidates if str(one.get('chunk_id')) in kept]
        top_codes = set().union(*[translation_leg_codes(one) for one in top]) if top else set()
        for code in top_codes & set(args.targets):
            with_hit[code] += 1
        hits += 1 if top_codes else 0
    if other:
        fail(f'{args.run}: a translation leg of a language that is no target ({", ".join(sorted(other))}) (G9-9)')
    for code in args.targets:
        if not with_leg[code] or not with_hit[code]:
            fail(f'{args.run}: target {code} has no item with a translation leg or no kept top-10 hit by one (G9-9)')
    lines = [(f'items with a translation leg {code}', str(with_leg[code])) for code in args.targets]
    lines.append(('items with a translation hit in the top 10', str(hits)))
    require_lines(args.record, lines)


# ---------------------------------------------------------------- group G10: organisation L (Revision 4; Amendment 7, plan 11-21)

G10_EXTRA_MB = 1150
G10_DISK_MB = 4096
G10_VECTORS_LINE = ('candidate vectors of plan 11-12 are not in this projection: at most 988 MB more for three profiles '
                    '(rule G7-4 projects each at its write)')
G10_FIXED = 'organisation L after plan 11-21: the corpus of R and its lexical statistics rows only; nothing activated (D-32, D-33)'
G10_LEXICAL_VERSION = SITE_LEXICAL_VERSION
G10_PARTS = ('completeness', 'identity', 'doc type', 'lexical version', 'fingerprint', 'candidate vectors')
G10_MAX_PROJECTION = CAP_USD['index-l']


def org_line(row):
    """Rule G10-6: the line form of one organisation's state from a saved `index-state` row."""
    lexical = row.get('lexical_min')
    return (f'{row.get("chunks")} chunks, lexical version {"none" if lexical is None else lexical}, legacy vectors {row.get("legacy_vectors")}, '
            f'profile vectors {row.get("profile_vectors")}, statistics {row.get("stats_state")}, active profile {row.get("active_profile")}')


def index_state_row(request, response):
    """The one row of a saved `index-state` answer and the tenant its request names; (tenant, None) on any other answer."""
    found, got = sql_rows('index-state', request, response)
    if len(got) != 1:
        fail(f'{response}: one row is expected, {len(got)} returned')
        return found.get('tenant'), None
    row = got[0]
    if row.get('lexical_min') != row.get('lexical_max'):
        fail(f'{response}: the chunks of the organisation carry more than one lexical version')
    return found.get('tenant'), row


def cmd_org_state(args):
    """Rule G10-6: the saved `index-state` pair of one organisation and its record line `<label>: <line form>`; `--empty`
    (the line `L before`): 0 documents, 0 chunks, lexical version none, no vector, no statistics, else `L not empty`;
    `--lexical-version` and `--profile-vectors` require those values (rule G10-2 (e) and (g))."""
    _, row = index_state_row(args.request, args.response)
    if row is None:
        return
    wanted = org_line(row)
    print(f'{args.label}: {wanted}')
    said = value(args.record, args.label, need=False)
    if said is None or plain(said) != wanted:
        fail(f'{args.record}: "{args.label}: {plain(said)}" does not carry the answer\'s values "{wanted}"' if said is not None else f'{args.record}: no line "{args.label}: {wanted}"')
    if args.empty:
        held = [column for column in ('documents', 'chunks', 'legacy_vectors', 'profile_vectors') if number(row.get(column)) != 0]
        if held or row.get('lexical_min') is not None or row.get('stats_state') != 'none':
            fail(f'{args.response}: the organisation is not empty ({", ".join(held) or "lexical version or statistics"}): plan 11-21 stopped: L not empty (rule G10-6)')
    if args.lexical_version is not None and number(row.get('lexical_min')) != args.lexical_version:
        fail(f'{args.response}: lexical version {row.get("lexical_min")}, {args.lexical_version} expected (rule G10-2 (e))')
    if args.profile_vectors is not None and number(row.get('profile_vectors')) != args.profile_vectors:
        fail(f'{args.response}: {row.get("profile_vectors")} profile vectors, {args.profile_vectors} expected (rule G10-2 (g))')


def cmd_l_projection(args):
    """Rule G10-6 (storage, for decision 30): from the saved `db-size` answer, the line `storage projection (L): <now> MB
    now, <now + 1150> MB with L, of 4096` (MiB, rounded) and the fixed line on the candidate vectors of plan 11-12."""
    _, got = sql_rows('db-size', args.request, args.response)
    size = number(got[0].get('bytes')) if len(got) == 1 else None
    if size is None or size < 0:
        fail(f'{args.response}: one row with a whole number of bytes is expected')
        return
    now = round(size / MIB)
    require_lines(args.record, [('storage projection (L)', f'{now} MB now, {now + G10_EXTRA_MB} MB with L, of {G10_DISK_MB}')])
    print(G10_VECTORS_LINE)
    if not has_line(text(args.record), re.escape(G10_VECTORS_LINE) + r'`?\s*$'):
        fail(f'{args.record}: no line "{G10_VECTORS_LINE}"')


def money(said):
    match = re.match(r'^\$?([0-9]+(?:\.[0-9]+)?)$', plain(said or ''))
    return float(match.group(1)) if match else None


def cmd_l_ingest(args):
    """Rule G10-2 (a) and (c) to (h): the ingest of organisation L recomputed from the corpus manifest, the rank files,
    decision 12 and the saved answers of `tenant-documents`, `ingest-fingerprint` and `index-state` (after the ingest).
    Completeness and identity are those of rules G2-3 and G2-4 (`ingest_counts`), the doc type that of rule G2-6
    (`doc_type_problems`). The record carries the recomputed lines and `G10-2: PASS` or `G10-2: FAIL (<parts>)`; a FAIL
    that the record states passes this check. Prints counts only, no id."""
    projection = money(value(args.record, 'L dry-run projection', need=False))
    if projection is None:
        fail(f'{args.record}: no line "L dry-run projection: $<amount>" (rule G10-2 (a))')
    elif projection > G10_MAX_PROJECTION + 1e-9:
        fail(f'{args.record}: "L dry-run projection" ${projection:.2f} is above the cap index-l ${G10_MAX_PROJECTION:.2f}: nothing more is ingested (rule G10-2 (a))')
    manifest = manifest_rows(args.manifest)
    found, got = sql_rows('tenant-documents', args.tenant_request, args.tenant_documents)
    fingerprint, answer = sql_rows('ingest-fingerprint', args.fingerprint_request, args.fingerprint_response)
    state_tenant, state = index_state_row(args.state_request, args.state_response)
    tenant = found.get('tenant')
    if not tenant or tenant != fingerprint.get('tenant') or tenant != state_tenant:
        fail('the saved answers of tenant-documents, ingest-fingerprint and index-state do not name one organisation')
    if fingerprint.get('reference') and fingerprint.get('reference') == tenant:
        fail('the fingerprint is read against the organisation itself, not against R')
    counts = ingest_counts(manifest, got)
    if counts is None or state is None or len(answer) != 1:
        fail('the manifest is empty, the saved tenant-documents answer holds no ready document, or a one-row answer is missing')
        return
    wanted = registered_doc_type(args.decision_file)
    rank_lines = [line for path in args.rank for line in rows(path)]
    parts = []
    if counts['rate'] < 0.99:
        parts.append('completeness')
    if counts['foreign'] or counts['doubled'] or counts['two_current'] or counts['stale']:
        parts.append('identity')
    if doc_type_problems(wanted, rank_lines, got, args.tenant_documents):
        parts.append('doc type')
    if number(state.get('lexical_min')) != G10_LEXICAL_VERSION or number(state.get('lexical_max')) != G10_LEXICAL_VERSION:
        parts.append('lexical version')
    same = number(answer[0].get('not_in_reference')) == 0
    if not same:
        parts.append('fingerprint')
    if number(state.get('profile_vectors')) != 0:
        parts.append('candidate vectors')
    require_lines(args.record, [
        ('L documents', f'{counts["ready"]} of {counts["files"]} manifest files ready'),
        ('stored documents outside the manifest (L)', str(len(counts['foreign']))),
        ('files stored twice as current (L)', str(counts['doubled'])),
        ('version lineages (L)', str(counts['versioned'])),
        ('version lineages with two current versions (L)', str(counts['two_current'])),
        ('doc type (L)', str(wanted)),
        ('ingest fingerprint of L equals R', 'yes' if same else 'no'),
        ('G10-2', 'PASS' if not parts else f'FAIL ({", ".join(parts)})'),
    ])


def scopes_of(env_path):
    """The tenant keys `RAG_EVAL_ALLOWED_SCOPES` names in a run's `env.sh` (comma or space separated)."""
    said = None
    for raw in text(env_path).splitlines():
        found = re.match(r'^\s*(?:export\s+)?RAG_EVAL_ALLOWED_SCOPES=(.*)$', raw)
        if found:
            said = found.group(1).strip().strip('"\'')
    return None if said is None else [one for one in re.split(r'[,\s]+', said) if one]


def cmd_org_proof(args):
    """Rule G10-5 (DOM-14): the wrapper of plan 11-11 with `P11_ORG=<org>`. Every run below the root scopes the eval route to
    the id of that organisation alone (its `env.sh`), traces each item of the item file once, holds at least one candidate,
    and every candidate document is a document of that organisation's saved `tenant-documents` answer. Prints and requires
    `wrapper on L: proven (P11_ORG=L, <n> of <n> traces, every candidate a document of L)`; prints no id."""
    orgs = organisations(args.tenants)
    if args.org not in orgs:
        return
    key = 'o:' + orgs[args.org]
    tenant, documents, _ = tenant_documents(args.tenant_request, args.tenant_documents)
    if tenant != key:
        fail(f'{args.tenant_documents}: the saved answer is not that of organisation {args.org}')
    items = [str(item.get('id')) for item in rows(args.items)]
    runs = find_runs(None, [args.runs_under])
    if not runs or not items:
        fail(f'{args.runs_under}: no run directory, or {args.items} holds no item (rule G10-5)')
        return
    for folder in runs:
        name = os.path.basename(folder)
        scopes = scopes_of(os.path.join(folder, 'env.sh'))
        if scopes != [key]:
            fail(f'{name}: env.sh does not scope the eval route to organisation {args.org} alone (RAG_EVAL_ALLOWED_SCOPES names {len(scopes or [])} key(s), rule G10-5)')
        traces = traces_of(folder)
        ids = [str(trace.get('item_id')) for trace in traces]
        if len(ids) != len(set(ids)) or sorted(ids) != sorted(items):
            fail(f'{name}: {len(traces)} traces; one trace per item of the item file ({len(items)}) is expected (rule G10-5)')
        if not any(trace.get('candidates') for trace in traces):
            fail(f'{name}: no trace holds a candidate (rule G10-5)')
        outside = sum(1 for trace in traces for one in trace.get('candidates') or [] if str(one.get('document_id')) not in documents)
        if outside:
            fail(f'{name}: {outside} candidate(s) name a document outside the saved answer of organisation {args.org} (rule G10-5)')
    require_lines(args.record, [(f'wrapper on {args.org}', f'proven (P11_ORG={args.org}, {len(items)} of {len(items)} traces, every candidate a document of {args.org})')])


def answer_rows(path):
    """The rows of a saved answer file (a list, or `result` / `rows` of an object)."""
    got = json_file(path)
    if isinstance(got, dict):
        got = got.get('result') if isinstance(got.get('result'), list) else got.get('rows')
    if not isinstance(got, list) or not all(isinstance(row, dict) for row in got):
        fail(f'{path}: not a list of rows')
        return []
    return got


def g10_pair(results_path, per_item_path, dev, sizes, reference, arm):
    """One paired reading of `site_score.py score` (rule G6-9's form): `arm` against `reference` on the DEV half. Returns
    (words per set, per-item rows of the arm by item, per-item rows of the reference by item), or None."""
    results = json_file(results_path)
    if not isinstance(results, dict):
        fail(f'{results_path}: not a results file')
        return None
    for key, wanted in (('seed', G6_SEED), ('resamples', G6_RESAMPLES), ('metric', G6_METRIC)):
        if results.get(key) != wanted:
            fail(f'{results_path}: {key} is {results.get(key)!r}; rule G10-3 registers {wanted!r} (Common definitions)')
    if (results.get('sets') or {}) != sizes:
        fail(f'{results_path}: the sizes of its sets differ from the answerable items of the DEV file')
    if results.get('reference') != reference:
        fail(f'{results_path}: the reference is {results.get("reference")!r}, {reference} expected')
    found = next((one for one in results.get('arms') or [] if one.get('name') == arm), None)
    if not found or found.get('status') != 'run':
        fail(f'{results_path}: no arm {arm} that was run')
        return None
    per_item = rows(per_item_path)
    items = {str(item.get('id')): item for item in dev}
    dev_ids = sorted(items)
    mine = {name: {str(row.get('item_id')): row for row in per_item if row.get('arm') == name} for name in (arm, reference)}
    for name, got in mine.items():
        if sorted(got) != dev_ids or sum(1 for row in per_item if row.get('arm') == name) != len(dev_ids):
            fail(f'{per_item_path}: the rows of {name} are not the DEV items, each once')
            return None
    words = {}
    for set_name in POOLED + CELLS:
        cell = (found.get('sets') or {}).get(set_name) or {}
        chosen = [row for item_id, row in mine[arm].items() if row.get('answerable') is True and in_set(items[item_id], set_name)]
        mean = (cell.get('mean') or {}).get(G6_METRIC)
        if chosen and (not isinstance(mean, (int, float)) or abs(sum(1 for row in chosen if row.get('hit10')) / len(chosen) - mean) > 1e-6):
            fail(f'{results_path}: arm {arm}, set {set_name}: the mean differs from the per-item rows')
        if sizes.get(set_name, 0) < MIN_CELL:
            words[set_name] = f'not read (cell below {MIN_CELL})'
            continue
        word = g6_word(cell, 'diff')
        if word is None or cell.get('n') != sizes[set_name]:
            fail(f'{results_path}: arm {arm}, set {set_name}: no interval, or its n is not the size of the set')
            continue
        words[set_name] = word
    return words, mine[arm], mine[reference]


def equivalence_arm(ladder):
    """Rule G10-3: the ladder's leader, or the base arm of a hosted leader (group G6 table); (arm, line value) or (None, None)."""
    leader = plain(value(ladder, 'leader', need=False) or '').split(' ')[0]
    if leader not in G6_ARMS:
        fail(f'{ladder}: no line "leader: <arm of rule G6-8> (...)"')
        return None, None
    if leader in G6_HOSTED:
        base = G6_ARMS[leader][0]
        return base, f'{base} (base of the hosted leader {leader})'
    return leader, f'{leader} (leader)'


def g10_rung_reading(body, ladder_body):
    """Rule G10-4 without rung files: the registered reading its cause supports, or None."""
    if has_line(ladder_body, r'lexical arms: not run \(lexical version of R\)'):
        return [('BM25 rung on L', 'not run (lexical arms not run on R)')]
    if later_reads(ladder_body, '18', 'a'):
        return [('BM25 rung on L', 'not run (measured on R, decision 18 (a))')]
    if not later_reads(ladder_body, '18', 'b'):
        fail('decision 18 is not answered (a) or (b) in the ladder record: waiting for the owner: decision 18 (rule G10-4)')
        return []
    if has_line(body, r'write W-21-1: not made \(owner skipped\)'):
        return [('f4-bm25 (L)', 'not run (write W-21-1 not made)'), ('lexical rung (L)', 'f3-lexical')]
    if has_line(body, r'lexstats check \(L\): not ready'):
        return [('f4-bm25 (L)', 'not run (statistics not ready)')]
    if has_line(body, r'BM25 rung on L: not proven \(BM25 serving\)'):
        return [('BM25 rung on L', 'not proven (BM25 serving)')]
    return None


def readings_g10(args):
    """Rules G10-3, G10-4 and G10-8: the equivalence arm from the ladder's `leader`; the paired reading of that arm on L
    against the ladder's run of it on R (`<arm>@L` against the reference `<arm>@R`), set sizes, seed, resamples and means
    against the per-item rows; the six `G10-3 <arm> L vs R <set>` lines, the nine cells, `G10-3: PASS | FAIL (<sets>)` and
    the three shown lines; the join table holds exactly the rows of the two saved `tenant-documents` answers (R, then L);
    with the rung files the `G10-4` lines and `lexical rung (L)`, without them the reading rule G10-4 registers for its
    cause; the fixed line of rule G10-8."""
    record, ladder = text(args.record), text(args.ladder_record or '')
    answers = list(args.tenant_documents or [])
    if len(answers) != 2:
        fail('readings --rules g10 takes --tenant-documents twice: the saved answer of R, then that of L')
        return
    first, second = answer_rows(answers[0]), answer_rows(answers[1])
    canonical = lambda rows_: sorted(json.dumps(row, sort_keys=True) for row in rows_)
    join = json_file(args.join)
    if not isinstance(join, list) or canonical(join) != canonical(first + second):
        fail(f'{args.join}: the join table does not hold exactly the rows of the two saved tenant-documents answers (rule G10-3)')
    if {str(row.get('document_id')) for row in first} & {str(row.get('document_id')) for row in second}:
        fail('the two saved tenant-documents answers share a document: they are not two organisations')
    arm, said = equivalence_arm(args.ladder_record)
    if not arm:
        return
    lines = [('equivalence arm', said, False)]
    dev = rows(args.items)
    sizes = set_sizes({cell: sum(1 for item in dev if item.get('answerable') is True and item_cell(item) == cell) for cell in CELLS})
    pair = g10_pair(args.results, args.per_item, dev, sizes, arm + '@R', arm + '@L')
    if pair is None:
        return
    words, on_l, on_r = pair
    for set_name in sorted(one for one in sizes if sizes[one] < MIN_CELL):
        lines.append((f'not read (cell below {MIN_CELL})', set_name, True))
    for set_name in POOLED + CELLS:
        if set_name in words:
            lines.append((f'G10-3 {arm} L vs R {set_name}', words[set_name], False))
    apart = [set_name for set_name in POOLED if words.get(set_name) != 'no difference shown']
    lines.append(('G10-3', 'PASS' if not apart else f'FAIL ({", ".join(apart)})', False))
    both = [item_id for item_id in on_l if on_l[item_id].get('answerable') is True]
    if both:
        mean = lambda field: sum(float(on_l[k].get(field) or 0) - float(on_r[k].get(field) or 0) for k in both) / len(both)
        lines.append(('re-ingest difference (recall_at_10, all)', f'{mean("hit10"):.4f}', False))
        lines.append(('re-ingest difference (mrr, all)', f'{mean("rr"):.4f}', False))
        changed = sum(1 for k in both if bool(on_l[k].get('hit10')) != bool(on_r[k].get('hit10')))
        lines.append(('items whose hit at 10 changed (L vs R)', f'{changed} of {len(both)}', False))
    if args.rung_results or args.rung_per_item:
        if not (args.rung_results and args.rung_per_item):
            fail('--rung-results and --rung-per-item go together')
            return
        if not later_reads(ladder, '18', 'b'):
            fail('rung files are given, and decision 18 in the ladder record does not read (b) (rule G10-4)')
        rung = g10_pair(args.rung_results, args.rung_per_item, dev, sizes, 'f3-lexical@L', 'f4-bm25@L')
        if rung is None:
            return
        rung_words = rung[0]
        for set_name in POOLED:
            lines.append((f'G10-4 f4-bm25 vs f3-lexical (L) {set_name}', rung_words.get(set_name), False))
        proven = not has_line(record, r'BM25 rung on L: not proven')
        lines.append(('lexical rung (L)', 'f4-bm25' if proven and rung_words.get('all') != 'shown worse' else 'f3-lexical', False))
    else:
        reading = g10_rung_reading(record, ladder)
        if reading is None:
            fail('decision 18 reads (b), statistics of L stand and no rung files are given: the BM25 rung is read on L (rule G10-4)')
        lines += [(label, said, False) for label, said in reading or []]
    lines.append((G10_FIXED, None, True))
    for label, said, bare in lines:
        print(f'{label}: {said}' if said is not None else label)
        if bare and said is None:
            if not has_line(record, re.escape(label) + r'`?\s*$'):
                fail(f'{args.record}: no line "{label}"')
        elif bare:
            if not has_line(record, re.escape(label) + ': ' + re.escape(said) + r'`?\s*$'):
                fail(f'{args.record}: no line "{label}: {said}"')
        else:
            found = value(args.record, label, need=False)
            if found is None or plain(found) != said:
                fail(f'{args.record}: "{label}: {plain(found)}" does not follow the results, which give "{said}"' if found is not None else f'{args.record}: no line "{label}: {said}"')


def build_parser():
    """The command-line parser: one sub-command per check. Also used to check the verify lines of the plans for syntax."""
    parser = argparse.ArgumentParser(description='Phase 11 (Finance) check commands: read-only, no network, standard library. '
                                     'Each command prints `ok <command>` and exits 0, or prints `FAIL <command>` with the failed checks and exits 1.',
                                     epilog='Rules: 11-GATES.md (Revision 3 for the later waves). Arguments, inputs and callers of each command: checks/README.md (Amendment 4: plan 11-10; Amendment 5: plan 11-24; Amendment 6: plan 11-25; Amendment 7: plan 11-21).')
    sub = parser.add_subparsers(dest='command', required=True, metavar='<command>')

    def command(name, function, about, *options):
        one = sub.add_parser(name, help=about.replace('%', '%%'), description=about)
        one.set_defaults(function=function)
        for flags, extra in options:
            one.add_argument(*flags, **extra)
        return one

    path = lambda *flags, **extra: (flags, extra)
    readme = REC + '/README.md'
    command('pushed', cmd_pushed, 'registration proof: gates, owner steps, configs/, checks/ and registration files committed, unchanged and on origin/<branch> (V-4)',
            path('--run-head', action='append'), path('--registered', action='append'))
    command('decisions', cmd_decisions, 'owner decisions by value: <number>[/<part>][=<value>|...][@<record>] (V-12)',
            path('--record', default=readme), path('--listed', action='store_true'), path('--later'), path('numbers', nargs='+'))
    command('line', cmd_line, 'one record line in its registered form (a bare closing line, or a value checked); --equals-label <record>::<label> (R-13)',
            path('--record', required=True), path('--label', required=True), path('--bare', action='store_true'), path('--equals'), path('--equals-label'),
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
    command('vercel-state', cmd_vercel_state, 'build control of rag-fin from saved connector answers: stage created, linked or released (GS-3, GS-8); redeployed with --step (G7-15, R-12)',
            path('--stage', required=True, choices=('created', 'linked', 'released', 'redeployed')), path('--project', required=True),
            path('--deployments', required=True), path('--record', required=True), path('--settings', action='append'),
            path('--step', choices=('OS-14-2', 'OS-14-4')))
    command('ignore-command', cmd_ignore_command, 'the form of ignoreCommand in vercel.json at the deploy commit against its record line (GS-8, A-15)',
            path('--record', default=REC + '/site.md'))
    command('env-names', cmd_env_names, 'variables of rag-fin against configs/site-variables.json, from a saved names-only answer (GS-3, GS-8); stage 11-14 with --candidate-record, --allow for stage 11-04 (G7-15, R-11)',
            path('--stage', required=True, choices=('11-01', '11-04', '11-14')), path('--env', required=True), path('--decision-file', default=readme),
            path('--candidate-record'), path('--allow', action='append'))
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
            path('--rules', required=True, choices=('g1', 'g4', 'g6', 'g7', 'g7b', 'g7s', 'g8', 'g9e', 'g9t', 'g10')), path('--results', required=True), path('--questions'), path('--items'),
            path('--record', required=True), path('--exp1'), path('--per-item'), path('--ranks'), path('--ladder-record'), path('--ladder-results'),
            path('--cells', action='store_true'), path('--build-record'), path('--runs'), path('--join'), path('--tenant-documents', action='append'),
            path('--rung-results'), path('--rung-per-item'))
    command('sql', cmd_sql, 'prints the exact text of a registered read query; sends nothing (V-15)',
            path('--name', required=True, choices=sorted(SQL)), path('--tenant'), path('--user'), path('--owner'),
            path('--org-r'), path('--org-l'), path('--org-e'), path('--profile'), path('--run'), path('--reference'))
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
    command('review-note', cmd_review_note, 'the fixed line golden v1 review in the golden record and directly under every table of the record (G4, gate amendment 2); --then or --then-label/--then-record for the line after it (R-4)',
            path('--record', required=True), path('--golden-record', required=True), path('--then'), path('--then-label'), path('--then-record'))
    command('run', cmd_run, 'site arm runs: the registered file proven on the traces, stage served, counts and tenant (G6-1 to G6-4, R-2)',
            path('--run', action='append'), path('--runs-under', action='append'), path('--min-runs', type=int, default=0),
            path('--items', required=True), path('--items-sha-record'), path('--items-sha-label', default='dev file sha256'),
            path('--count-record'), path('--count-label', default='dev items'), path('--tenant-request', required=True),
            path('--tenant-documents', required=True), path('--mode-record'), path('--scored'), path('--request-option', action='append'),
            path('--bm25-control'), path('--base'), path('--plus'), path('--config-differs-from'), path('--terms-version-record'),
            path('--terms-version-label'), path('--trace-lexical-version', type=int))
    command('run-usage', cmd_run_usage, 'prints the usage lines of one run: computed query_bytes and rerank response, or a completed re-embed run (G6-18, G7-3)',
            path('--run'), path('--step', required=True), path('--embedding', required=True), path('--rerank'), path('--arm'),
            path('--reembed-request'), path('--reembed-response'))
    command('bm25', cmd_bm25, 'the BM25 check of rule G6-3: statistics before and after, the process log, ranks against the ts_rank_cd control',
            path('--run', required=True), path('--log', required=True), path('--control'), path('--lexstats', action='append'),
            path('--min-items', type=int, default=30), path('--min-chunks', type=int, default=5))
    command('index-state', cmd_index_state, 'the index state of an organisation read before and after: equal but the statistics state (G6-5, G6-14, R-1)',
            path('--before-request', required=True), path('--before-response', required=True), path('--after-request', required=True),
            path('--after-response', required=True), path('--record', required=True), path('--before-label', default='R before'),
            path('--after-label', default='R after'), path('--pass-label', default='G6-5'), path('--added-vectors-label'),
            path('--not-compared', choices=('profile_vectors',)))
    command('org-state', cmd_org_state, 'the saved index-state pair of one organisation and its record line; --empty: an empty organisation (G10-6, Revision 4)',
            path('--request', required=True), path('--response', required=True), path('--record', required=True), path('--label', required=True),
            path('--empty', action='store_true'), path('--lexical-version', type=int), path('--profile-vectors', type=int))
    command('l-projection', cmd_l_projection, 'the storage projection of organisation L from the saved db-size answer, and the fixed line on candidate vectors (G10-6)',
            path('--request', required=True), path('--response', required=True), path('--record', required=True))
    command('l-ingest', cmd_l_ingest, 'the ingest of organisation L: completeness, identity, doc type, lexical version, fingerprint, candidate vectors and the G10-2 line (G10-2)',
            path('--manifest', required=True), path('--rank', nargs='+', required=True), path('--tenant-request', required=True),
            path('--tenant-documents', required=True), path('--fingerprint-request', required=True), path('--fingerprint-response', required=True),
            path('--state-request', required=True), path('--state-response', required=True), path('--record', required=True),
            path('--decision-file', default=readme))
    command('org-proof', cmd_org_proof, 'the wrapper on one organisation: scope of that organisation alone, one trace per item, candidates of its documents only (G10-5)',
            path('--runs-under', required=True), path('--items', required=True), path('--tenants', required=True), path('--org', required=True, choices=('L',)),
            path('--tenant-request', required=True), path('--tenant-documents', required=True), path('--record', required=True))
    command('migration-state', cmd_migration_state, 'migrations 1026 to 1033 from the saved newer-migrations answer; 1028 to 1031 applied (G6-15)',
            path('--request', required=True), path('--response', required=True), path('--record', required=True))
    command('probe-a', cmd_probe_a, 'the Reference A probe line against its traces (G6-7)',
            path('--run', required=True), path('--log'), path('--record', required=True), path('--min', type=int, default=5))
    command('subset', cmd_subset, 'the 20-item tracer subset: lines of the DEV file, the seeded composition, its hash (G6-6 a)',
            path('--file', required=True), path('--of', required=True), path('--strata', required=True, choices=('g6',)),
            path('--record', required=True), path('--label', required=True))
    command('rank-source', cmd_rank_source, 'the refusal-stage switch, the twin kept depth and the rank source from the two tracer runs (G6-6 c)',
            path('--served', required=True), path('--twin', required=True), path('--record', required=True))
    command('tracer-parity', cmd_tracer_parity, 'agreement of the tracer reference run with arm 0 of plan 11-07; the document-name join (G6-6 e, f)',
            path('--per-item', required=True), path('--ranks', required=True), path('--items', required=True), path('--report'),
            path('--min', type=int, required=True), path('--record', required=True))
    command('ladder-arms', cmd_ladder_arms, 'every arm of the ladder: an accepted reading run or its registered reading with its cause, never both (G6-8)',
            path('--record', required=True), path('--prices', required=True), path('--runs-under', action='append', default=[]))
    command('ladder-not-run', cmd_ladder_not_run, 'the ladder did not run: its reading with its cause, and nothing of the ladder beside it (G6, section LW)',
            path('--record', required=True))
    command('logged', cmd_logged, 'a saved command output: last line exit: <code>, needed and absent texts (R-8)',
            path('--file', action='append', required=True), path('--need', action='append'), path('--absent', action='append'),
            path('--exit', action='append', type=int))
    command('miss-causes', cmd_miss_causes, 'failure causes in the registered order, per cell, and the priorities (G4-7, G4-8)',
            path('--ranks', required=True), path('--misses', required=True), path('--record', required=True))
    # Group G7 (Amendment 5, plan 11-24).
    command('run-identity', cmd_run_identity, 'rank lists of a run against a reference, item by item: at most N differing, all equal, or all empty (G7-2, G7-5, G7-13)',
            path('--run', required=True), path('--reference'), path('--reference-under'), path('--reference-arm'), path('--mode-record'),
            path('--record', required=True), path('--label', required=True), path('--all', action='store_true'), path('--max-differ', type=int),
            path('--max-differ-label'), path('--empty', action='store_true'), path('--allow-missing-run', action='store_true'))
    command('registry', cmd_registry, 'the saved profile-registry answer: active openai-3-small-1536, nothing backfilling, no binding active (G7-16)',
            path('--request', required=True), path('--response', required=True))
    command('storage', cmd_storage, 'storage projection per profile against the ceiling of 4,096 MB, recomputed from the saved db-size and profile-vectors answers (G7-4)',
            path('--plan', required=True), path('--record', required=True))
    command('profile-served', cmd_profile_served, 'an embedding profile or the binding served on the tracer: option, configuration hash, differing items, no missing vector (G7-6)',
            path('--kind', required=True, choices=('embedding', 'binding')), path('--run', required=True), path('--reference', required=True),
            path('--profile', required=True), path('--doc-type'), path('--vectors-request', required=True), path('--vectors-response', required=True),
            path('--record', required=True), path('--min-differ', type=int, default=10), path('--mode-record'))
    command('latency', cmd_latency, 'rerank latency per run: p50, p95 (nearest rank), share at or under the limit, statuses not ok (G7-12)',
            path('--runs-under', action='append', required=True), path('--stage', required=True, choices=('rerank',)),
            path('--limit-ms', type=float, default=600.0), path('--min-share', type=float, default=0.95), path('--record'))
    command('site-candidate', cmd_site_candidate, 'the site settings candidate recomputed from the ladder and this plan\'s results; what may be deployed holds no hosted name (G7-14)',
            path('--record', required=True), path('--variables', required=True), path('--ladder-record'), path('--ladder-results'), path('--results'),
            path('--deployable', action='store_true'), path('--no-hosted-reranker', action='store_true'))
    command('smoke', cmd_smoke, 'the six smoke lines of the changed site and the G7-15 reading recomputed from them (G7-15)',
            path('--rule', required=True, choices=('g7-15',)), path('--record', required=True))
    command('first-state', cmd_first_state, 'the state recorded once before the first change: deployment variables (--plan 11-14 --names [--equals]) or a saved setting (--label --request --response [--end-label]) (R-3)',
            path('--plan'), path('--record', required=True), path('--names'), path('--equals'), path('--label'), path('--request'), path('--response'),
            path('--end-label'))
    # Groups G8 and G9 (Amendment 6, plan 11-25).
    command('terms', cmd_terms, 'terminology sources (decisions, register rows, hashes, causes) or build files, sets, verdicts and the composition lines (G8-1 to G8-7)',
            path('--stage', required=True, choices=('sources', 'build')), path('--dir', required=True), path('--manifest'), path('--sets'),
            path('--verdicts'), path('--record', required=True))
    command('term-read', cmd_term_read, 'the machine-read file: one line per kept drafted term, requests from the anchors and drafted terms, counts and G8-6 rejection (G8-5, G8-6)',
            path('--verdicts', required=True), path('--drafted', required=True), path('--anchors', required=True), path('--requests', action='append', required=True),
            path('--record', required=True))
    command('term-can-act', cmd_term_can_act, 'expected matches and qualifying forms per build, cell and pooled set by the normalised match (G8-7 (2))',
            path('--build-dir', required=True), path('--sets', required=True), path('--items', required=True), path('--record', required=True))
    command('term-dry-runs', cmd_term_dry_runs, 'the saved dry runs of every build file: layer workspace of L, nothing applied, no error issue, the count lines (G8-8)',
            path('--dir', required=True), path('--build-dir', required=True), path('--tenants', required=True), path('--record', required=True))
    one = command('term-layers', cmd_term_layers, 'the saved term-layers answer: no entry (--expect-empty) or entries in the layer of L only (--only-l); prints no id (G8-8, G8-10)',
                  path('--request', required=True), path('--response', required=True), path('--tenants', required=True))
    only = one.add_mutually_exclusive_group(required=True)
    only.add_argument('--expect-empty', action='store_true')
    only.add_argument('--only-l', action='store_true')
    command('term-applies', cmd_term_applies, 'each apply after its dry run, layer workspace of L, expected_version, replace then merge; entries and version lines (G8-10)',
            path('--dir', required=True), path('--tenants', required=True), path('--record', required=True))
    command('term-iso', cmd_term_iso, 'L matches, E and R none with the stage ok; the cold load the largest of five (G8-11)',
            path('--l', required=True), path('--e', required=True), path('--r', required=True), path('--cold', required=True), path('--record', required=True))
    command('layer-state', cmd_layer_state, 'a layer line against the saved versions answer; equal hash, first state before the go, final layer build (G8-8, G8-10, G8-17)',
            path('--versions', required=True), path('--record', required=True), path('--label', required=True), path('--equals-label'),
            path('--first-before'), path('--build-label'), path('--imports'), path('--before-label'))
    command('translate-shares', cmd_translate_shares, 'document shares of R or L against the share constants read in git at the recorded commit (G9-1)',
            path('--request', required=True), path('--response', required=True), path('--record', required=True), path('--org', required=True, choices=('R', 'L')))
    command('gate-counts', cmd_gate_counts, 'per-item gate lines: counts per gate rule and transform, not exercised under 30 items (G9-3)',
            path('--file', required=True), path('--items', required=True), path('--record', required=True))
    command('miss-recovery', cmd_miss_recovery, 'cross-lingual misses of plan 11-07 recovered in the top 10 per arm (G9-4)',
            path('--misses', required=True), path('--ranks', required=True), path('--record', required=True))
    command('translation-counts', cmd_translation_counts, 'document translation: plan lines, the estimate under the cap, counts after the run (G9-7, G9-8)',
            path('--stage', required=True, choices=('plan', 'estimate', 'done')), path('--request'), path('--response'), path('--record', required=True),
            path('--targets', nargs='+', required=True), path('--dry-run'), path('--prices'), path('--step'), path('--margin', type=float, default=1.10),
            path('--outputs'), path('--none-complete', action='store_true'))
    legs = command('translation-legs', cmd_translation_legs, 'translation legs on the traces: none on the off side, every target on the on side (G9-9)',
                   path('--run', required=True), path('--record', required=True))
    which = legs.add_mutually_exclusive_group(required=True)
    which.add_argument('--targets', nargs='+')
    which.add_argument('--none', action='store_true')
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
