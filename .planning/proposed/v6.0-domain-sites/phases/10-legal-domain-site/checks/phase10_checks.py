#!/usr/bin/env python3
"""Phase 10 check commands. Registered with 10-GATES.md (rule V-12); plans call them and never edit them.

Read-only: record files, private run files and git. Every command exits 0 only when each of its checks held;
otherwise it prints the failed checks and exits 1. Standard library only, except `scorecard-files`,
`scorecard-runs` and `attributes`, which import the repository's own contracts (run them with
`uv run --directory eval python`). No command writes a file or opens a network connection.
Paths are relative to the repository root unless absolute.

Usage lines read by `spend` (one JSON object per line; rule V-11 as restated in revision 4): `step`, `provider`,
`model`, `unit`, `quantity`, `reported_by`. `reported_by` is one of three words.
`response`: the provider's API response reported the quantity. A script writes one such line per call. A line of an
application run also names `run`, its run directory, and `component` (`answer_input`, `answer_output` or
`rerank:<count key>`), and the quantity is recomputed from that run's traces. A line of a repository tool's report
names `report`, `report_sha256` and `field`, and the quantity is read again from that JSON file.
`computed`: no response of the calling code carries the quantity, so it is recomputed from files, as an upper bound or
an exact count, by its `basis`: `query_bytes` (`run`: the UTF-8 bytes of the question of every trace of the run, an
upper bound of the tokens its question embeddings sent), `jsonl_bytes` (`source`, `source_sha256`, `field`: the UTF-8
bytes of one field over a JSON Lines file), `sql_bytes` (`request`, `response`, `source_sha256`: the registered read
query `embed-bytes`, the bytes of the stored embedding texts of one organisation), `file_bytes` (`files`: four times the
byte size of the files of ingest jobs that did not end `ready`) and `tool_tokens` (`source`, `source_sha256`,
`invocations`: the token total of a rechunk dry-run report times the number of rechunk invocations).
`provider_report`: the provider's own usage report, saved by the owner at the checkpoint of an owner-started step; the
line names the file as `source` with its `source_sha256`, the `key_label` and the UTC window `window_start` to
`window_end`. One report and one key window belong to one step of one plan.
Prices are never read from a usage line: they come from the lines `price <row id> <provider> <model> <unit>: <usd per
unit>` of the plan's price file as it stood in the starting commit of each run.

Revision 5. Owner decisions are checked by value where only some answers let a step go on (`decisions`, tokens
`<number>[/<part>][=<value>|<value>...][@<record>]`); the preflight of a step checks by itself that the cap the step
spends under is approved. A run directory is every directory under a checked root that holds `traces.jsonl`, so the
kept directory of a failed attempt is counted; its usage lines name the arm (`arm`) because it has no `run.json`.
Admin-route writes made with the operator account need the owner's go for each write run (`owner-go`).

Revision 6. A reading that gives `cap not approved` as its reason is read against every cap of its plan, or against the
cap its own line names. A write run whose report no longer held when the write was due is closed as `not made (report
superseded by <write id>)` and may keep its go line, never a write line. The record line `legal prompt in the candidate`
follows the owner's acceptance (`candidate`). Every stop that waits has the owner's recorded answer before the plan goes
on, and after a phase outcome line no paid step starts without the owner's line (`stop-answers`, also run by `preflight`).
A harness run is read only when its process ran in the deployment mode of the legal project (`multi-tenant`).

Revision 7. A phase outcome line carries the time of its question to the owner (`after outcome: asked <UTC time>`), and a
write run whose go is later than that needs the owner's line that names its plan (`owner-go`); `owner-go --all W-<plan>`
finds every write id of a plan in the record and the operations file by itself. A plan the owner ended with decision 46
(b) passes every task verify on its outcome line (`stop-answers --ended`). Without a legal candidate the public-test
probe is not run (`public kind runs: not run (no candidate)`). A usage file that does not exist holds no line. The labels
of the real set are read before the promotion, while a relabel is still possible (`real-labels`). An apply of the
terminology import follows its dry run and the mode order of its build (`term-applies`), and the final layer is the
build the readings select (`layer-state --build-label`).

Revision 8. A plan the owner ended with decision 46 (b) still undoes or closes what it created on the site, on a paid
resource or on a machine that holds a key of the legal project (rule V-14): the leading branch of the plan's last task
verify passes only while the record shows no such state (`stop-answers --ended ... --unless-step`, `--unless-label`), and
with one it asks for the lines of the cleanup (`--closed-label`). Cleanup is never a start: the preflight of a cleanup
step and the go of a write run reported as `cleanup` are not held by a phase outcome line. The reading `restore: not
needed (no deployment was made)` does not stand beside the start line of an arm of the scorecard. A layer line can be
compared with another layer line of the record (`layer-state --equals-label`).

Revision 9. A state that a plan puts back later is recorded once, before the plan first changes it, and a task that is
run again after decision 46 (a) keeps that recording (`first-state`: plan 10-21, the variables of the deployment; plan
10-17, the terminology layer). The reading `restore: not needed (no deployment was made)` does not stand either beside a
saved preflight of an arm that passed, unless the owner said that no deploy was run for that step. A write run reported
as `cleanup` passes a phase outcome line only when its own plan was ended by decision 46 (b) and its go is not earlier
than that answer (`owner-go`).

Revision 10. Plan 10-21 never touches a variable of the deployment whose value the read answer does not show as readable:
such a line of the state to restore carries the word `unreadable` and the SHA-256 of the variable's identity, the restore
is read against that identity as well as against the hashes of the readable values, and a variable that the deploy of an
arm has to set or to remove cannot be recorded that way (`first-state`).
"""
import argparse
import csv
import hashlib
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PHASE = os.path.dirname(HERE)
GATES = os.path.join(PHASE, '10-GATES.md')
CONFIGS = os.path.join(PHASE, 'configs')
EMPTY = hashlib.sha256(b'').hexdigest()
REC = 'eval/reports/phase-10-live'
PRIV = 'eval/golden/private/legal'
# Rule V-7: site constants allowed in a trace beside the arm's own pairs.
FIXED = {
    'RAG_INGEST_ASYNC': 'on', 'RAG_PARSER_ALLOW_CLOUD': 'false', 'RAG_SUPPORTED_LANGUAGES': 'it',
    'RAG_PRIMARY_LANGUAGE': 'it', 'RAG_QUERY_TRANSLATE': 'false', 'RAG_LEXICAL_TRANSLATION': 'false',
    'RAG_DOC_TRANSLATION': 'off', 'RAG_SEMANTIC_CACHE': 'off',
}
RECORDED = {'RAG_OPENAI_EMBEDDINGS_VIA', 'RAG_PARSER', 'RAG_APP_INTERNAL_URL'}
# Revision 6: the deployment mode every process against the legal project carries (owner decision 13); the trace shows it
# as `effective_config.deployment_mode`, outside `rag_env`.
DEPLOYMENT_MODE = 'multi-tenant'
TERM_HEADER = 'canonical,variants,language,kind,mode,enabled,note,source_language,target_language'.split(',')
CELEX = re.compile(r'^3[0-9]{4}[A-Z]{1,2}[0-9]{4}$')
ID_RULE = re.compile(r'^lg1-(rl|nr|mu|pt|df|dc|pp|n[1-4])-([hm])-[0-9]{4}-[0-9a-f]+$')
PUBLIC_FLOORS = {('multieurlex', 'dev'): 5000, ('multieurlex', 'test'): 5000, ('eurlex-sum', 'dev'): 187,
                 ('eurlex-sum', 'test'): 188, ('reserve', 'reserve'): 159}
UNANSWERED = re.compile(r'^(|\(?(open|pending|tbd|todo|unanswered|not answered|not decided|undecided|asked later|later|none|n/a|\?+|-+)\b.*|\?+|-+)$', re.I)
OWNER_STEPS = '.planning/research/legal/OWNER-STEPS.md'
# Rule V-11 (revision 5): owner decision 25 is recorded once per cap, `decision 25 (<cap id>): approved` or `not approved`.
CAPS_25 = ('public-dev', 'public-test', 'index-l', 'site-arms', 'terminology', 'prompt', 'ft-pilot', 'ft-stage1',
           'query-vectors', 'gpu', 'scorecard')
# The cap decisions each paid step spends under; the preflight of the step requires each to read `approved`.
STEP_CAPS = {
    'OS-03-1': ['12'], 'OS-03-2': ['12'], 'OS-05-1': ['12'], 'OS-05-2': ['12'], 'OS-06-1': ['12'], 'OS-06-2': ['47'],
    'OS-07-1': ['12'],
    'OS-11-1': ['25/public-dev'], 'OS-11-2': ['25/public-dev'],
    'OS-12-1': ['25/site-arms'], 'OS-12-2': ['25/site-arms'], 'OS-12-3': ['25/site-arms'],
    'OS-13-1': ['12'],
    'OS-14-1': ['25/index-l'], 'OS-14-2': ['25/site-arms'], 'OS-14-3': ['25/site-arms'],
    'OS-15-2': ['25/ft-pilot'], 'OS-15-3': ['25/ft-stage1', '25/query-vectors'],
    'OS-16-1': ['25/prompt'], 'OS-16-2': ['25/prompt'],
    'OS-17-1': ['25/terminology'], 'OS-17-2': ['25/terminology'], 'OS-17-3': ['25/terminology'],
    'OS-18-1': ['25/gpu'],
    'OS-19-1': ['25/site-arms'], 'OS-19-2': ['25/site-arms'], 'OS-19-3': ['25/site-arms'],
    'OS-21-1': ['25/scorecard'], 'OS-21-2': ['25/scorecard'], 'OS-21-3': ['25/scorecard'], 'OS-21-4': ['25/public-test'],
}
FAILS = []


def fail(message):
    FAILS.append(message)


def finish(name):
    if FAILS:
        print('FAIL ' + name, file=sys.stderr)
        for line in FAILS:
            print('  ' + line, file=sys.stderr)
        sys.exit(1)
    # `sql` and `run-usage` print text that is redirected into a file, so their closing word goes to the error stream.
    print('ok ' + name, file=sys.stderr if name in ('sql', 'run-usage') else sys.stdout)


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


# Gate amendments after a result (10-GATES.md, "Amendment <n>"; rule V-12): each commit of 10-GATES.md that carries the
# amendment and the steps that run under it. Such a step must start from a checkout that holds the amendment. A step that
# closed before it, and a plain run-head file, are read against the gates as registered when they ran: the last commit of
# 10-GATES.md that is not an amendment. Amendment 1 (owner decision 47, machine review of golden v1) starts at 2c3be383;
# the merge 8e9ac856 brought it onto the branch plan 10-06 resumes on and changes 10-GATES.md against its first parent.
# Amendment 2 (owner decision 48 (b), no reviewer) starts at 36ecae57 and names the steps OS-13-1, OS-16-1 and OS-16-2, so
# the steps read under Amendment 1 keep reading it; the merge 2dd1041e brought only its text onto exec/10-25.
GATE_AMENDMENTS = {
    '2c3be383a5fe3c3cbf6003d78c9695257c305b70': frozenset({'OS-06-2'}),
    '0a7a03b3f9abf372e139f2244c4393de80bb0c84': frozenset({'OS-06-2'}),
    '50966838a01a2fe5d089a68f28d0a7bbc9c53b09': frozenset({'OS-06-2'}),
    'd0485a331d4d04a9dcf2210be5fd6f2a33db8390': frozenset({'OS-06-2'}),
    '8e9ac85633498bf858ee52c98936eaef5cbea644': frozenset({'OS-06-2'}),
    '36ecae57e7cd68e589f5098f9bd9f8708268134c': frozenset({'OS-13-1', 'OS-16-1', 'OS-16-2'}),
    '2dd1041eee6dd16e0c83bb0c34b4f0244e982ab0': frozenset({'OS-13-1', 'OS-16-1', 'OS-16-2'}),
}


def gates_commit(step=None):
    """The commit of 10-GATES.md a start of `step` must hold: the newest one, passing over the amendments that do not
    name the step."""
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
    return [GATES, CONFIGS, HERE]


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


def check_pushed(registered, run_heads, step_heads=None):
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
        fail('10-GATES.md, configs/, checks/ or a registration file differs from HEAD')
    if git('status', '--porcelain', '--', *paths)[1]:
        fail('uncommitted or untracked file under 10-GATES.md, configs/, checks/ or a registration file')
    for head_file in run_heads or []:
        if not is_ancestor(gates_commit(), commit_of(head_file)):
            fail(f'{head_file}: the run started from a checkout without the registered gates')
    for pair in step_heads or []:
        step, _, head_file = pair.partition('=')
        if not re.match(r'^OS-[0-9]{2}-[0-9]$', step) or not head_file:
            fail(f'--step-head {pair}: not of the form <step>=<file>')
        elif not is_ancestor(gates_commit(step), commit_of(head_file)):
            fail(f'{head_file}: step {step} started from a checkout without the registered gates')


def cmd_pushed(args):
    check_pushed(args.registered, args.run_head, args.step_head)


def listed_step(step, owner_steps):
    return re.search(r'(?<![0-9A-Za-z-])' + re.escape(step) + r'(?![0-9A-Za-z-])', text(owner_steps)) is not None


def step_lists(owner_steps):
    """The two lists of OWNER-STEPS.md Part 6: automatic steps (List 1) and owner-started steps (List 2)."""
    body = text(owner_steps)
    first, second = re.search(r'^\*\*List 1\.', body, re.M), re.search(r'^\*\*List 2\.', body, re.M)
    if not first or not second or second.start() < first.start():
        fail(f'{owner_steps}: Part 6 does not hold "**List 1." followed by "**List 2."')
        return set(), set()
    bullets = lambda part: set(re.findall(r'^- (OS-[0-9]{2}-[0-9]):', part, re.M))
    after = body[second.end():].split('\n', 1)[-1]
    tail = re.split(r'^(?![-\s]).+$', after, maxsplit=1, flags=re.M)[0]
    return bullets(body[first.end():second.start()]), bullets(tail)


def check_listed(step, kind, owner_steps):
    """A step is automatic only when List 1 names it and owner-started only when List 2 names it (rule V-13)."""
    automatic, owner = step_lists(owner_steps)
    wanted = automatic if kind == 'automatic' else owner
    if step not in wanted:
        where = 'List 1 (automatic steps)' if kind == 'automatic' else 'List 2 (owner-started steps)'
        fail(f'step {step} is not in {where} of {owner_steps}, Part 6')
    return automatic, owner


# Registered readings of 10-GATES.md that mean a step was never started. Per step: alternatives; every line of one
# alternative must stand in the record. A step with such a reading needs no preflight, estimate, start line or usage.
NOT_RUN = {
    'OS-11-1': [[r'public-dev probes: not run \((resource not admitted|cap not approved|owner decision 32)\)']],
    'OS-11-2': [[r'public-dev probes: not run \((resource not admitted|cap not approved|owner decision 32)\)']],
    'OS-12-1': [[r'legal scorecard: not built \(cap not approved, owner decision 25: site-arms\)']],
    'OS-12-2': [[r'legal scorecard: not built \(cap not approved, owner decision 25: site-arms\)']],
    'OS-12-3': [[r'leader second run: not run \(cap\)'], [r'legal scorecard: not built \(cap not approved, owner decision 25: site-arms\)']],
    'OS-13-1': [[r'G14: not met: no review route', r'review station: not started'],
                [r'G14: not met: no real set', r'review station: not started']],
    'OS-14-1': [[r'legal scorecard: not built \((organisation L declined, owner decision 39|cap not approved, owner decision 25: index-l)\)'],
                [r'legal scorecard: not built \(G9-2 FAIL\)', r'L ingest: not started \(dry-run projection above the cap\)']],
    'OS-14-2': [[r'legal scorecard: not built \((organisation L declined, owner decision 39|cap not approved, owner decision 25: index-l|G9-2 FAIL)\)'],
                [r'legal scorecard: not built \(G9-3 FAIL\)', r'leader on L: not started \(lexical statistics not ready\)']],
    'OS-14-3': [[r'legal scorecard: not built \((organisation L declined, owner decision 39|cap not approved, owner decision 25: index-l|G9-2 FAIL|G9-3 FAIL)\)']],
    'OS-15-1': [[r'fine-tune data: not run \((owner decision 32|no consent|cap not approved|resource not admitted)\)']],
    'OS-15-2': [[r'fine-tune data: not run \((owner decision 32|no consent|cap not approved|resource not admitted)\)'],
                [r'fine-tune data: not run \(pilot failed, G12-3\)', r'pilot: not started \(projection above the cap\)']],
    'OS-15-3': [[r'fine-tune data: not run \((owner decision 32|no consent|cap not approved|resource not admitted|pilot failed, G12-3|stage 1 projection above the cap)\)']],
    'OS-16-1': [[r'prompt arm: not run \((owner decision 32|cap not approved|no reviewer)\)']],
    'OS-16-2': [[r'prompt arm: not run \((owner decision 32|cap not approved|no reviewer)\)'], [r'judge pass: not run \(cap\)'],
                [r'judge pass: not run \(identity check failed\)', r'G13-4: FAIL']],
    'OS-17-1': [[r'terminology arms: not run \((G6-8 not met|no importable source|no organisation L|cap not approved|BM25 serving not proven)\)']],
    'OS-17-2': [[r'terminology arms: not run \((G6-8 not met|no importable source|no organisation L|cap not approved|BM25 serving not proven)\)']],
    'OS-17-3': [[r'terminology arms: not run \((G6-8 not met|no importable source|no organisation L|cap not approved|BM25 serving not proven)\)'], [r'terminology dense: not run \((no source kept|cap)\)']],
    'OS-18-1': [[r'training: not run \((owner decision 32|owner|no fine-tune data|cap not approved)\)']],
    'OS-19-1': [[r'site rebuild arms: not run \(no organisation L\)']],
    'OS-19-2': [[r'site rebuild arms: not run \(no organisation L\)'],
                [r'stemming: not run \((cap|BM25 serving not proven)\)', r'lexical dictionary: not run \((no source kept|cap|BM25 serving not proven)\)']],
    'OS-19-3': [[r'site rebuild arms: not run \(no organisation L\)']],
    'OS-21-1': [[r'Reference A: not servable on this corpus'], [r'read l0-default\.real: not run \((cap|owner decision 32)\)']],
    'OS-21-2': [[r'read l1-production\.real: not run \((cap|owner decision 32)\)']],
    'OS-21-3': [[r'legal candidate: none'], [r'read legal-candidate\.real: not run \((cap|owner decision 32)\)']],
    'OS-21-4': [[r'public kind runs: not run \((cap|owner decision 32)\)'],
                [r'public kind runs: not run \(no candidate\)', r'legal candidate: none']],
    'OS-21-5': [[r'restore: not needed \(no deployment was made\)']],
}
LINE = r'^(?:[-*] )?`?'


def has_line(body, pattern):
    return re.search(LINE + pattern, body, re.M) is not None


def plan_caps(step):
    """Every cap of decision 25 that a step of the same plan spends under (revision 6).

    A cap that is not approved ends the arm for every step of its plan, also for a step that spends under another cap
    or under none (the consent grant OS-15-1), so the reading is read against the caps of the whole plan."""
    return sorted({token for name, tokens in STEP_CAPS.items() if name[:5] == step[:5] for token in tokens if token.startswith('25/')})


def cap_refused(step, said=''):
    """True when the owner's answer to decision 25 does not approve a cap (and is an answer, not `open`).

    The cap is the one the reading itself names (`... owner decision 25: <cap id>`), else any cap of the step's plan."""
    body = text(REC + '/README.md') if os.path.isfile(REC + '/README.md') else ''
    named = re.search(r'owner decision 25: ([a-z0-9-]+)', said)
    for token in (['25/' + named.group(1)] if named else plan_caps(step)):
        number, _, part = token.partition('/')
        answer = decision_answer(body, number, part or None)
        if answer is not None and not UNANSWERED.match(answer) and not answer_reads(answer, ['approved']):
            return True
    return False


def reviewer_declined():
    """True when the README line `decision 48` is an answer that reads (b) (Amendment 2, owner decision 48: no reviewer)."""
    body = text(REC + '/README.md') if os.path.isfile(REC + '/README.md') else ''
    answer = decision_answer(body, '48')
    return answer is not None and not UNANSWERED.match(answer) and answer_reads(answer, ['b'])


def not_run(body, step, preflight_dir=None):
    """The registered reading that says the step never started, or None.

    A reading that gives `cap not approved` as its reason counts only while the README line of that cap is an answer
    other than `approved` (revision 5): the line cannot be written to pass over an approved step. Revision 6: "that
    cap" is the cap the line names, else any cap of the step's plan (`plan_caps`)."""
    for alternative in NOT_RUN.get(step, []):
        if all(has_line(body, pattern) for pattern in alternative):
            said = re.search(LINE + alternative[0], body, re.M).group(0)
            if 'cap not approved' in said and not cap_refused(step, said):
                continue
            if 'not run (no reviewer)' in said and not reviewer_declined():
                continue
            # Revision 8 (rule G16-11): every arm's step starts with a deployment, so "no deployment was made" cannot
            # stand beside the start line of an arm; the restore is then a step that has to run. Revision 9 (plan check
            # E9-2): nor beside a saved preflight of an arm that passed, unless the owner said no deploy was run for it.
            if step in CLEANUP_STEPS and any(deploy_owed(body, opened, preflight_dir) for opened in CLEANUP_STEPS[step]):
                continue
            return alternative[0]
    return None


ISO_MINUTE = r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}'


def owner_line(body, step):
    """The owner's start line; its time is written in UTC as `YYYY-MM-DDTHH:MM` (seconds and a closing `Z` are allowed)."""
    return has_line(body, r'owner started ' + re.escape(step) + r': ' + ISO_MINUTE)


# Revision 8 (rules V-14 and G16-11). A cleanup step only undoes what other steps of its own plan opened: step OS-21-5
# puts the deployment back after the arms' steps, each of which begins with a deployment. Cleanup is never a start in
# the sense of rule G16-12, so the preflight of such a step is not held by a phase outcome line.
CLEANUP_STEPS = {'OS-21-5': ('OS-21-1', 'OS-21-2', 'OS-21-3')}


def started_line(body, step):
    """A start line of the step in a record: the owner's (`owner started <step id>: <UTC time>`) or the session's
    (`step <step id> started by the session: <UTC time>`)."""
    return owner_line(body, step) or has_line(body, r'step ' + re.escape(step) + r' started by the session: ' + ISO_MINUTE)


def step_opened(bodies, step, preflight_dir):
    """Revision 8: may the step have started? True with a start line in one of the records, or with a saved preflight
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


def deploy_owed(body, step, preflight_dir=None):
    """Revision 9 (rule G16-11, plan check E9-2): may this step of an arm have deployed? The one definition behind the
    reading `restore: not needed (no deployment was made)`. It is `step_opened` (the start line of the step, or its saved
    preflight that ends `ok preflight`), with one exception: a step without a start line whose record carries the line
    `owner ran no deploy for <step id>: <UTC time, YYYY-MM-DDTHH:MM>`, which a session writes only from the owner's
    reply. Beside a start line that line changes nothing."""
    if not step_opened([body], step, preflight_dir or PRIV + '/preflight'):
        return False
    return started_line(body, step) or not has_line(body, r'owner ran no deploy for ' + re.escape(step) + r': ' + ISO_MINUTE)


def write_ids(prefix, record, log):
    """Revision 7: every write id of one plan (`W-<plan>-<n>`) that a line the check reads names, in the record (go lines,
    `not made` lines and the id a superseded run points to) and in the operations file (report and write lines), each with
    the line prefix this helper accepts everywhere (a list dash, a back-tick)."""
    mark, tail = re.escape(prefix) + r'-[0-9]{1,2}', r'(?![0-9A-Za-z-])'
    found = re.findall(LINE + r'(?:owner go|write) (' + mark + r')' + tail, record, re.M)
    found += re.findall(r'report superseded by (' + mark + r')' + tail, record)
    found += re.findall(LINE + ISO_MINUTE + r'\S* (?:report|write) (' + mark + r')' + tail, log, re.M)
    return sorted(set(found), key=lambda one: int(one.rsplit('-', 1)[1]))


def cmd_owner_go(args):
    """Owner decision 41 (a), revision 5: every write run made with the operator account has the owner's go, given after a report.

    Record line `owner go <write id>: <UTC time, YYYY-MM-DDTHH:MM>`. The plan's operations file holds, per write run, lines
    `<UTC time> report <write id> ...` (the dry run or the read whose counts the owner was shown) and
    `<UTC time> write <write id> ...` (each write call). A report must precede the go and no write may precede it. A write
    run that is not made is recorded `write <write id>: not made (<reason>)` and then has no write line.

    Revision 6: a go covers one report. A write run whose report no longer holds when the write is due (the repeated dry
    run shows other counts), or that stopped part-way, gets no second go: what remains is a new write run with its own id,
    report and go. The first then reads `write <write id>: not made (report superseded by <new write id>)` when it wrote
    nothing; that line may stand beside its go line, never beside a write line, and the new id must have its own lines.

    Revision 7. `--all W-<plan>` adds every write id of that plan found in the record or in the operations file, so a spare
    id (a write run made again) cannot be left out of the check. Rule G16-12: a write run whose go is at or after the
    first `after outcome:` line of a record that carries a phase outcome line needs the owner's line `after outcome: run
    <plan ids> <UTC time>` naming its plan, written at or before that go; a go before that first line is a go before the
    outcome.

    Revision 8 (rule V-14). A write run that undoes a state its own plan created (the terminology layer put back after
    the owner ended the plan) is reported as `<UTC time> report <write id> cleanup ...`. It is no start in the sense of
    rule G16-12, so an outcome line does not hold it; everything else is asked of it as of any write run: its report,
    one go of the owner after the report, its write lines after the go.

    Revision 9 (plan check F9-1). The word `cleanup` alone opens nothing. The write run passes the outcome line only when
    a record of its own plan carries that plan's own outcome line `legal scorecard: not built (plan <plan id> stopped:
    ...; owner decision 46)` beside the timed answer `decision 46 (<plan id>): (b) <UTC time>`, and its go is at or after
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
            if writes or (go and not successor):
                fail(f'{args.record}: write run {write} is recorded as not made, yet it has a go line or a write line in {args.operations}')
            if successor:
                new = re.escape(successor.group(1))
                if successor.group(1) == write or successor.group(1)[:4] != write[:4]:
                    fail(f'{args.record}: write run {write} names {successor.group(1)} as the write run that superseded it; that is another write run of the same plan')
                elif not re.search(LINE + r'(owner go ' + new + r': ' + ISO_MINUTE + r'|write ' + new + r': not made \()', record, re.M):
                    fail(f'{args.record}: write run {write} was superseded by {successor.group(1)}, which has neither a go line nor a line "not made"')
            continue
        if not go:
            fail(f'{args.record}: no line "owner go {write}: <UTC time, YYYY-MM-DDTHH:MM>": the owner gives the go for each write run (decision 41 (a))')
            continue
        said = re.findall(r'^(?:[-*] )?`?' + ISO_MINUTE + r'\S* report ' + mark + r'(?![0-9A-Za-z-])[ \t]+([^\s:,]+)', log, re.M)
        ended = ended_by_owner('10-' + write[2:4], [record] + [body for _, body in phase_records(args.rec)])
        cleanup = bool(said) and all(word == 'cleanup' for word in said) and ended is not None and go[-1] >= ended
        for path, why in ([] if cleanup else outcome_gate('10-' + write[2:4], go[-1], args.rec)):
            fail(f'{path} {why}: write run {write}, with its go of {go[-1]}, needs the owner\'s line "after outcome: run <plan ids> <UTC time>" naming plan 10-{write[2:4]} in that record, written at or before the go (rule G16-12)')
        if not reports or reports[0] > go[-1]:
            fail(f'{args.operations}: no line "<UTC time> report {write} ..." at or before the go of {go[-1]}: the report comes first')
        if not writes:
            fail(f'{args.operations}: no line "<UTC time> write {write} ...": a go without its write is recorded "write {write}: not made (<reason>)"')
        elif writes[0] < go[-1]:
            fail(f'{args.operations}: a write of {write} at {writes[0]} precedes the owner\'s go of {go[-1]}')


PLAN_ID = r'10-[0-9]{2}'
OUTCOME = r'legal scorecard: not built \('


def ended_by_owner(plan, bodies):
    """Revision 9 (rule V-15, plan check F9-1): the UTC minute at which the owner ended `plan` by decision 46 (b), or None.

    Read from a record that carries the plan's own outcome line `legal scorecard: not built (plan <plan id> stopped: ...;
    owner decision 46)` and, in the same record, the timed answer `decision 46 (<plan id>): (b) <UTC time>`. The outcome
    line of another plan, or of this plan for another cause, is no end of this plan by the owner."""
    mark = LINE + OUTCOME + r'plan ' + re.escape(plan) + r' stopped: [^\n]*; owner decision 46\)'
    answer = LINE + r'decision 46 \(' + re.escape(plan) + r'\): \(b\) (' + ISO_MINUTE + r')\b'
    times = [at for body in bodies if re.search(mark, body, re.M) for at in re.findall(answer, body, re.M)]
    return max(times) if times else None


def check_stop_answers(record_path):
    """Rule V-14, exit D (revision 6): owner decision 46 is recorded before a stopped plan goes on or ends the phase.

    The continuation run writes the owner's relayed answer into the record of the plan that stopped, as
    `decision 46 (<plan id>): (a) <UTC time, YYYY-MM-DDTHH:MM>` or `decision 46 (<plan id>): (b) <UTC time>`. A line
    `plan <id> resumed after: ... (owner decision 46 (a))` needs an (a) line of that plan for every such line; an outcome
    line `legal scorecard: not built (plan <id> stopped: ...; owner decision 46)` needs a (b) line; and a stop line
    `plan <id> stopped: ...` that still stands without that outcome line is a plan that waits: nothing goes on."""
    body = text(record_path)
    answers = re.findall(LINE + r'decision 46 \((' + PLAN_ID + r')\): \(([ab])\)(.*?)`?\s*$', body, re.M)
    for plan, letter, rest in answers:
        if not re.match(r' ' + ISO_MINUTE + r'\b', rest):
            fail(f'{record_path}: the line "decision 46 ({plan}): ({letter})" carries no UTC time (YYYY-MM-DDTHH:MM): the owner\'s answer is recorded with its time')
    timed = lambda plan, letter: sum(1 for p, l, rest in answers if p == plan and l == letter and re.match(r' ' + ISO_MINUTE + r'\b', rest))
    resumed = re.findall(LINE + r'plan (' + PLAN_ID + r') resumed after: ', body, re.M)
    for plan in sorted(set(resumed)):
        if timed(plan, 'a') < resumed.count(plan):
            fail(f'{record_path}: {resumed.count(plan)} line(s) "plan {plan} resumed after: ..." beside {timed(plan, "a")} line(s) "decision 46 ({plan}): (a) <UTC time>": no session answers decision 46 (rule V-14)')
    ended = set(re.findall(LINE + OUTCOME + r'plan (' + PLAN_ID + r') stopped: [^\n]*; owner decision 46\)', body, re.M))
    for plan in sorted(ended):
        if timed(plan, 'b') < 1:
            fail(f'{record_path}: the outcome line of plan {plan} names owner decision 46, and no line "decision 46 ({plan}): (b) <UTC time>" records the owner\'s answer (rule V-14)')
    for plan in sorted(set(re.findall(LINE + r'plan (' + PLAN_ID + r') stopped: ', body, re.M)) - ended):
        fail(f'{record_path}: the line "plan {plan} stopped: ..." stands: the plan waits for owner decision 46, and the continuation run turns the line into "plan {plan} resumed after: ..." or writes the outcome line (rule V-14)')
    # Revision 7 (rule G16-12): the task that writes a phase outcome line writes the question to the owner beside it, with its time.
    if has_line(body, OUTCOME) and not after_lines(body):
        fail(f'{record_path}: a phase outcome line stands without the line "after outcome: asked <UTC time, YYYY-MM-DDTHH:MM>": the task that writes an outcome line puts the question of rule G16-12 (which of the still possible plans may run) and records it with its time')


AFTER = r'after outcome: (asked|none|run(?: ' + PLAN_ID + r')+) (' + ISO_MINUTE + r')\b'


def after_lines(body):
    """Rule G16-12 (revisions 6 and 7): the lines `after outcome: asked|none|run <plan ids> <UTC time>` of one record, in file order.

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
    """Rule G16-12 (revision 7) for something that started at the UTC minute `when` (a write run: the time of its go).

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
    """Rule G16-12 (revision 6): the records whose phase outcome line does not yet let a paid step of `plan` start.

    After a line `legal scorecard: not built (...)` stands in a record of the phase, a paid or live step starts only when
    that same record carries the owner's line `after outcome: run <plan ids> <UTC time, YYYY-MM-DDTHH:MM>` naming the
    step's plan (`after outcome: none <UTC time>`: nothing more runs). The last such line of the record counts."""
    blocked = []
    for path, body in phase_records(rec):
        if not has_line(body, OUTCOME):
            continue
        said = after_lines(body)
        # Revision 7: `after outcome: asked <UTC time>` (the question is put, no answer yet) blocks like `none`.
        if not said or plan not in said[-1][0].split():
            blocked.append(path)
    return blocked


def cmd_stop_answers(args):
    for record in args.record:
        if os.path.isfile(record) or not args.allow_missing:
            check_stop_answers(record)
    if args.plan:
        if not re.fullmatch(PLAN_ID, args.plan):
            fail(f'{args.plan} is not a plan id (10-<nn>)')
        for path in outcome_records(args.plan, args.rec):
            fail(f'{path} carries a phase outcome line; no paid or live step of plan {args.plan} starts without the owner\'s line "after outcome: run <plan ids> <UTC time>" naming it in that record (rule G16-12)')
    if args.ended:
        # Revision 7 (rules V-14 and G16-12): the leading branch of every task verify of a plan. It passes only when a
        # record of the plan carries the plan's own outcome line of decision 46, and the checks above found the owner's
        # answer `decision 46 (<plan id>): (b) <UTC time>` and the line `after outcome: ...` beside it.
        if not re.fullmatch(PLAN_ID, args.ended):
            fail(f'{args.ended} is not a plan id (10-<nn>)')
        mark = LINE + OUTCOME + r'plan ' + re.escape(args.ended) + r' stopped: [^\n]*; owner decision 46\)'
        if not any(os.path.isfile(record) and re.search(mark, text(record), re.M) for record in args.record):
            fail(f'no record given carries the outcome line "legal scorecard: not built (plan {args.ended} stopped: ...; owner decision 46)": the plan was not ended by owner decision 46 (b)')
        # Revision 8 (rule V-14, plan check E8-1): an ended plan still undoes or closes what it created. The leading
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
                fail(f'step {step} of plan {args.ended} may have started (its start line stands, or its saved preflight under {args.preflight_dir} passed): the plan was ended by owner decision 46 (b), and what that step opened is still undone or closed before the plan ends (rule V-14, revision 8); this verify then asks for the lines of the cleanup')
        for label in args.unless_label or []:
            if any(has_line(body, label) for body in bodies):
                fail(f'a record line "{label}" stands: the plan was ended by owner decision 46 (b), and the state that line shows is still undone or closed before the plan ends (rule V-14, revision 8); this verify then asks for the lines of the cleanup')
        for label in args.closed_label or []:
            if not any(has_line(body, label) for body in bodies):
                fail(f'no record line "{label}": the plan was ended by owner decision 46 (b) after it created a state on the site, on a paid resource or on a machine that holds a key, and the cleanup of that state is not on record (rule V-14, revision 8: cleanup is never a start; the plan is not complete before it)')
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
    """Revision 7: the lines of the usage files that exist. A step that never started leaves no usage file, and a missing
    file holds no line, as `spend` reads it; a step that ran without a usage line still fails where its cost is checked."""
    return [line for path in paths or [] if os.path.isfile(path) for line in rows(path)]


def cmd_preflight(args):
    """The first command of every paid or live step (rules V-12, V-13, G5-10): every check that must hold before anything is sent."""
    record = text(args.record) if os.path.isfile(args.record) else ''
    check_pushed(list(args.registered or []) + ([args.prices] if args.prices else []), [])
    if args.prices and not price_table(text(args.prices)):
        fail(f'{args.prices}: no line "price <row id> <provider> <model> <unit>: <usd per unit>"')
    if args.decisions:
        check_decisions(args.decision_file, args.decisions)
    # Revision 5 (rule V-11): a step that spends under a cap starts only when the owner's answer approves that cap.
    check_decisions(args.decision_file, [token + '=approved' for token in STEP_CAPS.get(args.step, [])])
    # Rule V-7: no run checkout holds an environment file. The review station (OS-13-1) is the one process started with
    # one, on the owner's own computer, and its file is made after this preflight.
    env_files = sorted(name for name in os.listdir('.') if name.startswith('.env'))
    if env_files:
        fail(f'the checkout holds {", ".join(env_files)}: no step is started from a checkout with an environment file (rule V-7)')
    if args.egress:
        check_egress(args.record, args.egress_file, args.egress_decision_file or args.decision_file, args.egress, args.must_allow)
    automatic, owner = step_lists(args.owner_steps)
    if args.step not in automatic | owner:
        fail(f'step {args.step} is in neither list of {args.owner_steps}, Part 6')
    if has_line(record, r'owner-start breach ' + re.escape(args.step) + r'\b'):
        fail(f'{args.record}: step {args.step} carries an owner-start breach')
    if not_run(record, args.step):
        fail(f'{args.record}: step {args.step} is recorded as not run; it is not started')
    # Revision 6. Rule V-14: a plan that stopped goes on only with the owner's recorded answer to decision 46. Rule G16-12:
    # after a phase outcome line in any record of the phase, a paid step starts only with the owner's line that names its plan.
    if record:
        check_stop_answers(args.record)
    # Revision 8 (rule V-14): a cleanup step only undoes what its own plan opened; it is no start, and an outcome line does not hold it.
    for path in ([] if args.step in CLEANUP_STEPS else outcome_records('10-' + args.step[3:5])):
        fail(f'{path} carries a phase outcome line; step {args.step} is not started without the owner\'s line "after outcome: run <plan ids> <UTC time>" naming plan 10-{args.step[3:5]} in that record (rule G16-12)')
    # Rule V-13 (3), before the send: after an automatic step of the plan cost USD 3.00 or more, every later paid step waits for the owner.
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
            fail(f'step {args.step} waits for the owner ({why}): no line "owner started {args.step}: <UTC time>" (rule V-13); nothing is sent')
    code, head = git('rev-parse', 'HEAD')
    if code != 0:
        fail('the starting commit cannot be read')
    if not FAILS:
        print(f'preflight {args.step} head={head}')


def check_run(arm, run_dir, expected_items=None, prompt=EMPTY, order_paths=None):
    """Rules G8-2 and G8-4 on one harness run, and the order of registration and run."""
    config_path = os.path.join(CONFIGS, arm + '.json')
    try:
        with open(config_path, encoding='utf-8') as handle:
            config = json.load(handle)
        with open(os.path.join(run_dir, 'run.json'), encoding='utf-8') as handle:
            manifest = json.load(handle)
    except (OSError, ValueError) as error:
        fail(f'{arm}: cannot read the arm file or run.json ({error})')
        return 0
    traces = rows(os.path.join(run_dir, 'traces.jsonl'))
    if not traces:
        fail(f'{arm}: no trace in {run_dir}')
        return 0
    effective = traces[0].get('effective_config') or {}
    env, digests = effective.get('rag_env') or {}, effective.get('rag_prompt_sha256') or {}
    # Revision 6 (rule V-7): the legal project is multi-tenant (owner decision 13). A process without
    # NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant resolves every request to the single-tenant scope, which the legal
    # database refuses, so a run from such a process is not a run of the arm.
    if effective.get('deployment_mode') != DEPLOYMENT_MODE:
        fail(f'{arm}: the trace shows deployment mode {effective.get("deployment_mode")!r}, the legal project runs {DEPLOYMENT_MODE!r} (rule V-7)')
    for key, wanted in config['env'].items():
        if env.get(key) != wanted:
            fail(f'{arm}: trace has {key}={env.get(key)!r}, registered {wanted!r} (G8-2 a)')
    for key in sorted(set(env) - set(config['env'])):
        if key in FIXED:
            if env[key] != FIXED[key]:
                fail(f'{arm}: site constant {key}={env[key]!r}, rule V-7 fixes {FIXED[key]!r} (G8-2 b)')
        elif key not in RECORDED:
            fail(f'{arm}: stray variable {key} in the trace (G8-2 b)')
    if digests.get('RAG_SYSTEM_PROMPT') != prompt:
        fail(f'{arm}: prompt digest differs from the registered one (G8-2 c)')
    for key in ('RAG_PRE_CONTEXT', 'RAG_POST_CONTEXT'):
        if digests.get(key) != EMPTY:
            fail(f'{arm}: {key} is set, its digest is not that of the empty string (G8-2 d)')
    with_candidates = [t for t in traces if t.get('candidates')]
    if config['env'].get('RAG_LEXICAL_SEARCH') == 'true':
        if not any('lexical:0' in (c.get('legs') or {}) for t in with_candidates for c in t['candidates']):
            fail(f'{arm}: no candidate carries a lexical rank, the lexical leg did not serve (G8-3)')
    if config['env'].get('RAG_RERANKER', 'none') != 'none':
        served = sum(1 for t in with_candidates if (t.get('stage_status') or {}).get('rerank') == 'ok'
                     and any(c.get('rerank_score') is not None for c in t['candidates']))
        if not with_candidates or served * 2 < len(with_candidates):
            fail(f'{arm}: the reranker status is ok with rerank scores on {served} of {len(with_candidates)} requests (G8-3)')
    recorded = manifest.get('run_config') or {}
    plain = lambda mapping: {k: v for k, v in (mapping or {}).items() if v is not None}
    if recorded.get('name') != arm or plain(recorded.get('overrides')) != plain(config.get('overrides')):
        fail(f'{arm}: run.json names another run config or other overrides')
    if manifest.get('item_count') != len(traces):
        fail(f'{arm}: run.json counts {manifest.get("item_count")} items, {len(traces)} traces exist')
    if expected_items is not None and len(traces) != expected_items:
        fail(f'{arm}: {len(traces)} items scored, {expected_items} expected (G8-4)')
    for path in order_paths if order_paths is not None else [GATES, config_path]:
        if not is_ancestor(last_commit(path), manifest.get('git_sha')):
            fail(f'{arm}: the run started before {os.path.basename(path)} was committed')
    if git('diff', '--quiet', 'HEAD', '--', config_path)[0] != 0:
        fail(f'{arm}: the arm file differs from HEAD')
    return len(traces)


def first_trace(run_dir):
    found = rows(os.path.join(run_dir, 'traces.jsonl'))
    return found[0] if found else {}


def count_lines(path):
    return sum(1 for line in text(path).splitlines() if line.strip())


def cmd_run(args):
    runs = [tuple(item.split('=', 1)) for item in args.run or []]
    for parent in args.runs_under or []:
        names = sorted(os.listdir(parent)) if os.path.isdir(parent) else []
        runs += [(name, os.path.join(parent, name)) for name in names if '.attempt-' not in name and os.path.isfile(os.path.join(parent, name, 'run.json'))]
    if len(runs) < args.min_runs:
        fail(f'{len(runs)} run(s) found, at least {args.min_runs} expected')
    expected = count_lines(args.items) if args.items else None
    if args.items and not expected:
        fail('the item file is empty: ' + args.items)
    if args.count_record:
        if integer(args.count_record, args.count_label) != expected:
            fail(f'the item file has {expected} items, the record line "{args.count_label}" says otherwise')
    if args.items_sha_record:
        if value(args.items_sha_record, args.items_sha_label) != sha(args.items):
            fail(f'the item file hash differs from "{args.items_sha_label}"')
    prompt = value(args.prompt_record, args.prompt_label) if args.prompt_record else EMPTY
    if args.prompt_record and not re.match(r'^[0-9a-f]{64}$', prompt or ''):
        fail(f'"{args.prompt_label}" is not a SHA-256 in {args.prompt_record}')
    other = first_trace(args.config_differs_from).get('retrieval_config_hash') if args.config_differs_from else None
    if args.config_differs_from and not other:
        fail('the off-side run has no retrieval configuration hash: ' + args.config_differs_from)
    for extra in args.registered or []:
        if not os.path.isfile(extra):
            fail('missing registration file: ' + extra)
    version = integer(args.terms_version_record, args.terms_version_label) if args.terms_version_record else None
    if args.terms_version_record and version is None:
        fail(f'no layer version "{args.terms_version_label}" in {args.terms_version_record}')
    for arm, run_dir in runs:
        order = [GATES, os.path.join(CONFIGS, arm + '.json')] + list(args.registered or [])
        check_run(arm, run_dir, expected, prompt, order_paths=order)
        trace = first_trace(run_dir)
        if args.terms_version_record:
            seen = ((trace.get('stage_counts') or {}).get('terminology') or {}).get('workspace_version')
            if (trace.get('stage_status') or {}).get('terminology') != 'ok' or seen != version:
                fail(f'{arm}: the first trace shows terminology layer version {seen!r}, the import returned {version!r}, or the stage did not run (G8-3, G10-1)')
        if args.trace_lexical_version is not None:
            shown = (trace.get('retrieval_versions') or {}).get('lexical')
            if str(shown) != str(args.trace_lexical_version):
                fail(f'{arm}: the first trace shows lexical version {shown!r}, {args.trace_lexical_version} expected (G8-3)')
        if args.bm25_check:
            try:
                with open(os.path.join(CONFIGS, arm + '.json'), encoding='utf-8') as handle:
                    scoring = json.load(handle)['env'].get('RAG_LEXICAL_SCORING')
            except (OSError, ValueError, KeyError):
                scoring = None
            if scoring == 'bm25':
                bm25_parts(run_dir, os.path.join(run_dir, 'process.log'),
                           [os.path.join(run_dir, 'lexstats-before.txt'), os.path.join(run_dir, 'lexstats-after.txt')])
        if other and first_trace(run_dir).get('retrieval_config_hash') in (None, other):
            fail(f'{arm}: the retrieval configuration hash equals the off side\'s, the added switch did not reach retrieval (G8-3)')


def lexical_ranks(run_dir):
    out = {}
    for trace in rows(os.path.join(run_dir, 'traces.jsonl')):
        ranks = {c['chunk_id']: c['legs']['lexical:0'] for c in trace.get('candidates', []) if 'lexical:0' in (c.get('legs') or {})}
        out[trace.get('item_id')] = ranks
    return out


def bm25_parts(run_dir, log_path, stats_paths):
    """Parts (a) and (b) of the BM25 check of rule G8-3."""
    log = text(log_path)
    ready = re.findall(r'RAG_LEXICAL_SCORING=bm25: tenants with ready lexical statistics: ([0-9]+)', log)
    if not ready or int(ready[-1]) < 1:
        fail(f'{log_path}: no startup line of BM25 scoring with at least one ready tenant (G8-3 b)')
    if 'rag_bm25_search_chunks failed' in log:
        fail(f'{log_path}: a failed BM25 call (G8-3 b)')
    if len(stats_paths or []) < 2:
        fail('the statistics check before and after the run is needed (G8-3 a)')
    for path in stats_paths or []:
        if not re.search(r'^exit: 0\s*$', text(path), re.M):
            fail(f'{path}: the lexical statistics check did not exit 0 (G8-3 a)')
    if not rows(os.path.join(run_dir, 'traces.jsonl')):
        fail(f'no trace in {run_dir}')


def cmd_bm25(args):
    bm25_parts(args.run, args.log, args.lexstats)
    if args.control:
        bm25, twin = lexical_ranks(args.run), lexical_ranks(args.control)
        both = [i for i in bm25 if i in twin and len(bm25[i]) >= args.min_chunks and len(twin[i]) >= args.min_chunks]
        different = sum(1 for i in both if bm25[i] != twin[i])
        print(f'lexical ranking differs from the ts_rank_cd twin: {different} of {len(both)}')
        if len(both) < args.min_items:
            fail(f'only {len(both)} comparable items, {args.min_items} needed (G8-3 c)')
        elif different * 2 < len(both):
            fail(f'lexical ranking equals the ts_rank_cd twin on more than half of the items (G8-3 c)')


def cmd_probe_a(args):
    traces = rows(os.path.join(args.run, 'traces.jsonl'))
    if len(traces) < args.min:
        fail(f'{args.run}: {len(traces)} traces, the probe needs {args.min} (G8-7)')
        return
    served = all(len(t.get('candidates') or []) >= 1 for t in traces)
    line = value(args.record, 'Reference A probe') or ''
    wanted = 'served' if served else 'not servable on R'
    if not line.startswith(wanted):
        fail(f'{args.record}: "Reference A probe: {line}" does not follow the traces, which read "{wanted}" (G8-7)')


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


def check_decisions(record, tokens):
    """Tokens `<number>[/<part>][=<value>|<value>...][@<record file>]` (revision 5).

    Without `=` the decision must be answered (a line that is not `open`, `pending` and the like). With `=` its answer must
    start with one of the values, where a one-letter value stands for the option `(<letter>)`: a step that only some
    answers allow names them. `/<part>` reads the line of one part (`decision 25 (<cap id>): ...`); `@<record file>` reads
    the record of the plan that asked the decision instead of the README."""
    for token in tokens:
        spec, _, where = token.partition('@')
        spec, _, values = spec.partition('=')
        number, _, part = spec.partition('/')
        name = f'decision {number}' + (f' ({part})' if part else '')
        answer = decision_answer(text(where or record), number, part or None)
        if answer is None:
            fail(f'{name} has no line in {where or record}')
        elif UNANSWERED.match(answer):
            fail(f'{name} is open: the owner has not answered it')
        elif values and not answer_reads(answer, values.split('|')):
            fail(f'{name} reads "{answer[:60]}"; only {" or ".join(values.split("|"))} lets this step go on')


def cmd_decisions(args):
    check_decisions(args.record, args.numbers)


def check_egress(record_path, egress_file, decision_file, rows_wanted, must_allow):
    register, decisions, record = text(egress_file).splitlines(), text(decision_file), text(record_path)
    blocked = False
    for row in rows_wanted:
        lines = [line for line in register if line.startswith(f'| {row} |')]
        verified = len(lines) == 1 and 'not verified' not in lines[0] and 'host not chosen' not in lines[0]
        answered = re.search(r'^(?:[-*] )?`?decision 32 \(i\) ' + re.escape(row) + r': yes\b', decisions, re.M) is not None
        allowed = verified and answered
        blocked = blocked or not allowed
        if f'egress {row}: {"allowed" if allowed else "not allowed"}' not in record:
            fail(f'{record_path}: needs the line "egress {row}: {"allowed" if allowed else "not allowed"}" (G5-10)')
        if row in (must_allow or []) and not allowed:
            fail(f'vendor row {row} is not verified or not allowed for evaluation text: stop and report (G5-10)')
    if blocked and 'not run (owner decision 32)' not in record:
        fail(f'{record_path}: a vendor is not allowed, so an arm must read "not run (owner decision 32)"')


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
    if args.expect_first_trace_candidates:
        wanted.append(('the candidates on the first trace of ' + args.expect_first_trace_candidates,
                       len(first_trace(args.expect_first_trace_candidates).get('candidates') or [])))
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
    if args.outputs is not None:
        # Revision 5 (G14-4): the count is read again from the saved, unedited output of each applied questions import.
        added = []
        for path in args.outputs:
            said = re.findall(r'^\[Monitor\] questions import: read [0-9]+, added ([0-9]+)\b', text(path), re.M)
            if len(said) != 1:
                fail(f'{path}: not the output of one applied import (its line "[Monitor] questions import: read <n>, added <n>, ..." is missing, doubled, or that of a dry run)')
            else:
                added.append(int(said[0]))
        if not args.outputs:
            fail('no saved import output was given')
        elif number is not None and len(added) == len(args.outputs) and sum(added) != number:
            fail(f'{args.record}: "{args.label}" gives {number}; the {len(added)} saved import output(s) give {sum(added)}')
        if args.sum and number is not None and len(found) != len(args.outputs):
            fail(f'{args.record}: {len(found)} line(s) "{args.label}" beside {len(args.outputs)} saved import output(s): one line per batch')


def cmd_jsonl(args):
    if count_lines(args.file) < args.min:
        fail(f'{args.file}: fewer than {args.min} lines')


def cmd_sha(args):
    if value(args.record, args.label) != sha(args.file):
        fail(f'{args.file}: hash differs from "{args.label}" in {args.record}')


def cmd_public_ids(args):
    try:
        entries = json.loads(text(args.file) or '[]')
    except ValueError:
        entries = []
        fail(args.file + ' is not JSON')
    fetched, final = {}, {}
    for entry in entries:
        if set(entry) != {'set', 'part', 'fetched_part', 'key'} or (entry['set'], entry['fetched_part']) not in PUBLIC_FLOORS:
            fail('an entry has another shape, set or part')
            break
        fetched[(entry['set'], entry['fetched_part'])] = fetched.get((entry['set'], entry['fetched_part']), 0) + 1
        final.setdefault(entry['key'], set()).add(entry['part'])
        if entry['fetched_part'] in ('test', 'reserve') and entry['part'] != entry['fetched_part']:
            fail('a test or reserve identifier changed its part')
    for pair, floor in PUBLIC_FLOORS.items():
        if fetched.get(pair, 0) < floor:
            fail(f'list {pair[0]} {pair[1]}: {fetched.get(pair, 0)} identifiers, at least {floor} expected (G5-6)')
    if any('test' in parts and 'dev' in parts for parts in final.values()):
        fail('an identifier is test in one set and dev in another (G5-5)')
    if args.sha_record and value(args.sha_record, args.sha_label) != sha(args.file):
        fail(f'the list hash differs from "{args.sha_label}"')
    if args.moved_record:
        moved = sum(1 for entry in entries if entry.get('fetched_part') == 'dev' and entry.get('part') == 'test')
        if integer(args.moved_record, args.moved_label) != moved:
            fail(f'{args.moved_record}: "{args.moved_label}" differs from the {moved} entries the list moved from dev to test (G5-5)')


def cmd_overlap(args):
    with open(args.manifest, encoding='utf-8', newline='') as handle:
        manifest = list(csv.DictReader(handle))
    public = json.loads(text(args.public) or '[]')
    marks = (json.loads(text(args.overlap) or '{}')).get('marks') or []
    splits = {}
    for row in manifest:
        splits.setdefault(row['group_id'], set()).add(row['split'])
    if not manifest or any(len(found) != 1 for found in splits.values()):
        fail('the manifest is empty or a group is in two splits')
    if {s for found in splits.values() for s in found} != {'train', 'dev', 'test'}:
        fail('a split is empty')
    eu_parts = {}
    for entry in public:
        if entry['set'] != 'reserve':
            eu_parts.setdefault(entry['key'], set()).add(entry['part'])
    shaped = sum(1 for key in eu_parts if CELEX.match(key))
    if not eu_parts or shaped < 0.95 * len(eu_parts):
        fail('the public EU identifiers are not CELEX numbers of sector 3: the key normalisation cannot be trusted')
    eu_rows = [row for row in manifest if CELEX.match(row['source_key'])]
    if not eu_rows:
        fail('no manifest source_key is a CELEX number of sector 3: the key normalisation matches nothing')
    unshaped = sum(1 for row in manifest if row.get('tier') == 'C' and not CELEX.match(row['source_key']))
    if unshaped:
        fail(f'{unshaped} Tier C rows have a source_key that is not a sector-3 CELEX number: they cannot be compared with the public lists')
    marked = {mark['group_id'] for mark in marks}
    test_marked = {mark['group_id'] for mark in marks if mark['part'] == 'test'}
    if not marks or not any(mark['set'] == 'reserve' for mark in marks):
        fail('no never-TRAIN mark, or none from the reserve list (G5-7)')
    for row in eu_rows:
        parts = eu_parts.get(row['source_key'])
        if parts and row['group_id'] not in marked:
            fail(f'group {row["group_id"]} is on a public list and carries no mark (G5-7)')
        if parts and 'test' in parts and row['group_id'] not in test_marked:
            fail(f'group {row["group_id"]} is in a public-test part and is not marked test (G5-7)')
    for group in marked:
        if 'train' in splits.get(group, set()):
            fail(f'never-TRAIN group {group} has split train (G5-7)')
    for group in test_marked:
        if splits.get(group) != {'test'}:
            fail(f'public-test group {group} is not in TEST (G5-7)')
    print(f'never-TRAIN groups: {len(marked)}; EU rows on a public list: {sum(1 for r in eu_rows if r["source_key"] in eu_parts)}')


def review_marks(path):
    marks = {}
    with open(path, encoding='utf-8-sig', newline='') as handle:
        for row in csv.DictReader(handle):
            if row.get('mark') in ('approve', 'reject') and row.get('review_key'):
                marks[row['review_key']] = row['mark']
    return marks


def question_key(question):
    return hashlib.sha256(str(question).encode('utf-8')).hexdigest()[:16]


def item_type(item):
    """An item's type: its `type` field, else the name of its first `type:<name>` tag (draft items carry only the tag)."""
    if item.get('type') is not None:
        return item.get('type')
    for tag in item.get('tags') or []:
        if isinstance(tag, str) and tag.startswith('type:'):
            return tag[len('type:'):]
    return None


MACHINE_READER = 'claude-fable-5-2'
MACHINE_VERDICTS = ('ok', 'error', 'unread')


def machine_reads(path):
    """Rule G3-5 (Amendment 1): the final verdict per question key (the line of the highest round) and the models named.
    A round is 1 or 2; one line per key and round; a round-2 line only over a round-1 `unread` (a technical resend)."""
    by_round = {}
    for line in rows(path):
        key, round_ = line.get('question_key'), line.get('round')
        if not isinstance(key, str) or not key:
            fail(f'{path}: a line without question_key (G3-5)')
            continue
        if round_ not in (1, 2) or isinstance(round_, bool):
            fail(f'{path}: question {key}: round {round_!r} is not 1 or 2 (G3-5, Amendment 1)')
            continue
        if (key, round_) in by_round:
            fail(f'{path}: question {key}: two lines in round {round_} (G3-5, Amendment 1)')
        by_round[(key, round_)] = line
    final = {}
    for (key, round_), line in sorted(by_round.items(), key=lambda pair: pair[0][1]):
        if round_ == 2 and (by_round.get((key, 1)) or {}).get('verdict') != 'unread':
            fail(f'{path}: question {key}: a round-2 line stands over a round-1 verdict other than unread (G3-5, Amendment 1)')
        final[key] = line
    return final, {line.get('model') for line in by_round.values()}


def check_machine_review(args):
    if not args.record:
        fail('--machine-read needs --record (G3-5, Amendment 1)')
        return {}
    final, models = machine_reads(args.machine_read)
    draft = [item for path in args.draft for item in rows(path)]
    types = {}
    for item in draft:
        types.setdefault(question_key(item.get('question', '')), item_type(item))
    missing = [key for key in types if key not in final]
    outside = [key for key in final if key not in types]
    if missing:
        fail(f'{len(missing)} items of the draft have no machine verdict, e.g. {missing[0]} (G3-5, Amendment 1)')
    if outside:
        fail(f'{len(outside)} machine verdicts belong to no item of the draft, e.g. {outside[0]} (G3-5, Amendment 1)')
    words = sorted({str(line.get('verdict')) for line in final.values()} - set(MACHINE_VERDICTS))
    if words:
        fail(f'a final machine verdict is not ok, error or unread: {", ".join(words)} (G3-5, Amendment 1)')
    others = sorted(str(model) for model in models - {MACHINE_READER})
    if others:
        fail(f'a machine-read line names a model other than {MACHINE_READER}: {", ".join(others)} (G3-5, Amendment 1)')
    read = [(types[key], line.get('verdict')) for key, line in final.items() if key in types]
    order = list(dict.fromkeys(types.values()))
    high = []
    for kind in order:
        verdicts = [verdict for of, verdict in read if of == kind]
        if len(verdicts) >= 10 and verdicts.count('error') / len(verdicts) > 0.10:
            high.append(str(kind))
    expected = {
        'machine-read items': f'{len(read)} of {len(types)}',
        'machine errors': str(sum(1 for _, verdict in read if verdict == 'error')),
        'unread items': str(sum(1 for _, verdict in read if verdict == 'unread')),
        'items approved by a reader': '0',
        'G3-5 machine errors': f'high ({", ".join(high)})' if high else 'none above 10%',
    }
    for label, wanted in expected.items():
        said = value(args.record, label)
        if said is not None and said.strip() != wanted:
            fail(f'{args.record}: "{label}: {said}" differs from the machine-read file ({wanted}) (G3-5, Amendment 1)')
    return {key: line.get('verdict') for key, line in final.items()}


def one_mode(args):
    if bool(args.returned) == bool(args.machine_read):
        fail('give exactly one of --returned (reviewer, G3-5 before Amendment 1) and --machine-read (Amendment 1)')
        return False
    return True


def cmd_golden_review(args):
    if not one_mode(args):
        return None
    if args.machine_read:
        verdicts = check_machine_review(args)
    else:
        golden_review_returned(args)
        verdicts = None
    if args.draft_sha_record and value(args.draft_sha_record, args.draft_sha_label) != sha(args.draft[0]):
        fail(f'the draft file is not the one recorded as "{args.draft_sha_label}"')
    return verdicts


def golden_review_returned(args):
    try:
        marks = review_marks(args.returned)
    except OSError:
        marks = {}
    if len(marks) < args.min:
        fail(f'the returned review file holds {len(marks)} marked items, at least {args.min} needed (G3-5, D-20)')
    drafted = {question_key(item.get('question', '')) for path in args.draft for item in rows(path)}
    hits = sum(1 for key in marks if key in drafted)
    if hits < args.min:
        fail(f'{hits} of the returned marks belong to an item of the draft, at least {args.min} needed (G3-5): the marks are not of this draft')


def split_of(item_id):
    return 'dev' if int(hashlib.sha256(item_id.encode()).hexdigest()[:8], 16) % 100 < 70 else 'test'


def cmd_golden_freeze(args):
    if not one_mode(args):
        return
    verdicts = cmd_golden_review(args)
    marks = {}
    if not args.machine_read:
        try:
            marks = review_marks(args.returned)
        except OSError:
            marks = {}
    items, dev, test = rows(args.all), rows(args.dev), rows(args.test)
    if not dev or not test or len(dev) + len(test) != len(items):
        fail('a half file is empty or the halves do not add up to the whole file')
    if [i['id'] for i in dev] != [i['id'] for i in items if i['split'] == 'dev'] or [i['id'] for i in test] != [i['id'] for i in items if i['split'] == 'test']:
        fail('a half file does not hold exactly the items of its split')
    approved = 0
    for item in items:
        match = ID_RULE.match(item.get('id', ''))
        key = question_key(item.get('question', ''))
        by_reviewer = marks.get(key) == 'approve'
        review = item.get('native_review') or {}
        if not match or split_of(item['id']) != item.get('split'):
            fail(f'item {item.get("id")}: id shape or hash split does not agree with its split (G3-7)')
        elif args.machine_read:
            if (verdicts or {}).get(key) != 'ok':
                fail(f'item {item["id"]}: frozen without the final machine verdict ok (G3-5, Amendment 1)')
            if match.group(2) != 'm':
                fail(f'item {item["id"]}: marker {match.group(2)}, every item of golden v1 carries m (G3-7, Amendment 1)')
        elif (match.group(2) == 'h') != by_reviewer or (review.get('status') == 'approved') != by_reviewer:
            fail(f'item {item["id"]}: marker or native_review does not follow the reviewer\'s returned mark (D-20)')
        elif match.group(1) in ('pt', 'n2', 'n3') and not by_reviewer:
            fail(f'item {item["id"]}: a point_in_time item or a refusal of kind 2 or 3 is frozen without the reviewer\'s approval (G3-5)')
        if args.machine_read and 'native_review' in item:
            fail(f'item {item.get("id")}: carries native_review; golden v1 has no reviewer (G3-5, Amendment 1)')
        if item.get('provenance') not in ('claude_draft', 'paraphrased') or item.get('review_status') != 'approved':
            fail(f'item {item.get("id")}: provenance changed or item not approved (D-49)')
        approved += 1 if by_reviewer else 0
    if not approved and not args.machine_read:
        fail('no item carries the reviewer\'s approval')
    for label, path, count in (('sha256', args.all, None), ('dev file sha256', args.dev, len(dev)), ('test file sha256', args.test, len(test))):
        if value(args.record, label) != sha(path):
            fail(f'"{label}" differs from the file')
    if integer(args.record, 'dev items') != len(dev) or integer(args.record, 'test items') != len(test):
        fail('"dev items" or "test items" differs from the half files')


def cmd_real_freeze(args):
    with open(os.path.join(CONFIGS, 'gate-population.legal.json'), encoding='utf-8') as handle:
        real = set(json.load(handle)['provenances'])
    items = rows(args.golden)
    gated = [i for i in items if i.get('split') == 'dev' and i.get('provenance') in real and i.get('review_status') == 'approved']
    no_answer = [i for i in gated if not i.get('answerable')]
    categories = {}
    for item in gated:
        categories[item.get('category')] = categories.get(item.get('category'), 0) + 1
    if len(gated) < 100 or len(no_answer) < 25:
        fail(f'{len(gated)} gated items, {len(no_answer)} of them no-answer: 100 and 25 needed (G14-4)')
    if len(categories) > 3 or any(count < 30 for count in categories.values()):
        fail(f'gated categories {categories}: at most three, each at least 30 (G14-5)')
    if integer(args.record, 'gated items') != len(gated) or integer(args.record, 'gated no-answer') != len(no_answer):
        fail('"gated items" or "gated no-answer" differs from the promoted file')
    if value(args.record, 'golden sha256') != sha(args.golden) or value(args.record, 'split manifest sha256') != sha(args.split_manifest):
        fail('a recorded hash differs from the promoted files')
    # Rule G14-2: the check item of the review route is not part of the set.
    check_item = value(args.record, 'route check item key')
    if check_item and any(question_key(str(item.get('question', '')).strip(' \t\n\r')) == check_item for item in items):
        fail('the check item of the review route was promoted into the real set (G14-2)')
    if args.check_item_response:
        # Revision 5: the key is the one the registered query `review-item-keys` returned while the check item was the only review item of R.
        _, got = sql_rows('review-item-keys', args.check_item_request or '', args.check_item_response)
        keys = [str(row.get('question_key')) for row in got]
        if len(keys) != 1 or keys[0] != check_item:
            fail(f'the saved read of the review items of R before the first batch holds {len(keys)} item(s), or its key differs from "route check item key" (G14-2)')
    if args.writable:
        # Rule G14-3, revision 5: answerable gated items cite only documents of the writable list, which holds stored documents of R whose manifest split is `test`.
        listed = csv_rows(args.writable)
        _, stored = sql_rows('tenant-documents', args.documents_request or '', args.documents_response or '')
        names = {str(row.get('document_id')).lower(): row.get('filename') for row in stored}
        splits = {row.get('source_key'): row.get('split') for row in csv_rows(args.manifest or '')}
        # Revision 6: the other half of the rule: the document-group hash of the tools gives `dev` (the group key of a
        # single document is its lower-cased id, `rag_eval.split.assign_group_split`), so its items land in the gated split.
        wrong = sum(1 for row in listed if names.get(str(row.get('document_id')).lower()) != row.get('filename') or splits.get(row.get('source_key')) != 'test'
                    or split_of(str(row.get('document_id')).lower()) != 'dev')
        ids, files = {str(row.get('document_id')).lower() for row in listed}, {row.get('filename') for row in listed}
        answerable = [item for item in gated if item.get('answerable')]
        outside = 0
        for item in answerable:
            spans = item.get('gold_evidence') or []
            inside = bool(spans) and all((str(span.get('document_id')).lower() in ids) if span.get('document_id') else (span.get('document') in files) for span in spans)
            outside += 0 if inside else 1
        problems = []
        if not listed or wrong:
            problems.append(f'{wrong} of {len(listed)} rows of the writable list are not a stored document of R with manifest split test whose document-group hash gives dev')
        if outside or not answerable:
            problems.append(f'{outside} of {len(answerable)} answerable gated items cite a document outside the writable list, or carry no evidence')
        if integer(args.record, 'writable documents') != len(listed):
            fail('"writable documents" differs from the writable list')
        reading_agrees(args.record, 'G14-3', problems)
    if args.import_outputs is not None or args.promotion_output is not None:
        # Rule G14-6, revision 6: the reading is computed from the saved, unedited outputs of the imports and of the
        # promotion. The import masks and drops by itself and prints the count (`rejected_pii <n>`); the promotion
        # re-checks every question under masking and refuses the whole batch when one still changes, so a promotion that
        # ended with its line `<n> promoted, ... marked exported` and exit 0 dropped nothing and passed the re-check.
        problems, dropped = [], 0
        for path in args.import_outputs or []:
            said = re.findall(r'^\[Monitor\] questions import: read [0-9]+, added [0-9]+, duplicates [0-9]+, rejected_pii ([0-9]+)\b', text(path), re.M)
            if len(said) != 1:
                problems.append(f'{path} is not the output of one applied import with its personal-data count')
            else:
                dropped += int(said[0])
        if not args.import_outputs:
            problems.append('no saved import output was given')
        last = text(args.promotion_output[-1]) if args.promotion_output else ''
        if not re.search(r'^\[Review Queue\] domain set \S+: [0-9]+ promoted, [0-9]+ already present, [0-9]+ marked exported', last, re.M) \
                or not re.search(r'^exit: 0\s*$', last, re.M) or re.search(r'golden candidate\(s\) refused', last):
            problems.append('the saved output of the last promotion does not show a completed promotion (its closing line and "exit: 0"), or shows a refused batch')
        if integer(args.record, 'items dropped by the import (personal data)') != dropped:
            fail(f'"items dropped by the import (personal data)" differs from the {dropped} the saved import outputs give')
        if integer(args.record, 'items dropped by the promotion (personal data)') != 0:
            fail('"items dropped by the promotion (personal data)" must read 0: the promotion drops nothing, it refuses a batch that fails its re-check')
        reading_agrees(args.record, 'G14-6', problems)


def cmd_real_labels(args):
    """Rules G14-3 and G14-5 read before the promotion (revision 7, plan check C7-11).

    The promotion marks every promoted item `exported`; the label route refuses a relabel of an exported item and the
    export route returns labelled items only, so a label that breaks the source-split rule, or a fourth category, cannot
    be repaired after the promotion. The session therefore reads the labelled items through the export route while the
    review station is still open, saves the answer unedited (one JSON object per line, a private file), and this command
    reads the last saved answer: every answerable item cites only documents of the writable list, and the items carry at
    most three categories (with `--golden`: together with the items already promoted). It prints ids and counts only."""
    listed = csv_rows(args.writable)
    _, stored = sql_rows('tenant-documents', args.documents_request or '', args.documents_response or '')
    names = {str(row.get('document_id')).lower(): row.get('filename') for row in stored}
    splits = {row.get('source_key'): row.get('split') for row in csv_rows(args.manifest or '')}
    wrong = sum(1 for row in listed if names.get(str(row.get('document_id')).lower()) != row.get('filename') or splits.get(row.get('source_key')) != 'test'
                or split_of(str(row.get('document_id')).lower()) != 'dev')
    ids = {str(row.get('document_id')).lower() for row in listed}
    path = args.export[-1]
    lines = rows(path)
    if not lines or not all(isinstance(line, dict) and isinstance(line.get('label'), dict) and isinstance(line.get('id'), str) for line in lines):
        fail(f'{path}: not a saved answer of the export route with at least one labelled item (one object per line, each with `id` and `label`)')
        return
    answerable = [line for line in lines if line['label'].get('answerable') is True]
    outside = []
    for line in answerable:
        spans = line['label'].get('evidence') or []
        if not spans or not all(isinstance(span, dict) and str(span.get('document_id', '')).lower() in ids for span in spans):
            outside.append(line['id'])
    categories = {str(line['label'].get('category')) for line in lines}
    if args.golden and os.path.isfile(args.golden):
        categories |= {str(item.get('category')) for item in rows(args.golden)}
    print(f'labelled items read: {len(lines)}; answerable: {len(answerable)}; categories: {len(categories)}')
    for one in outside:
        print(f'  outside the writable list, or without evidence: review item {one}')
    if integer(args.record, 'labelled items read before promotion') != len(lines):
        fail(f'{args.record}: "labelled items read before promotion" differs from the {len(lines)} items of {path}')
    if value(args.record, 'labels read before promotion sha256') != sha(path):
        fail(f'{args.record}: "labels read before promotion sha256" is not the hash of {path}')
    problems = []
    if not listed or wrong:
        problems.append(f'{wrong} of {len(listed)} rows of the writable list are not a stored document of R with manifest split test whose document-group hash gives dev')
    if outside or not answerable:
        problems.append(f'{len(outside)} of {len(answerable)} answerable labelled items cite a document outside the writable list, or carry no evidence')
    reading_agrees(args.record, 'G14-3 before promotion', problems)
    reading_agrees(args.record, 'G14-5 categories before promotion', [] if 1 <= len(categories) <= 3 else [f'{len(categories)} categories among the labelled items; at most three (G14-5)'])
    # The read counts only while a relabel is still possible: its lines stand above the line that closes the station.
    record = text(args.record)
    read_at = [found.start() for found in re.finditer(LINE + r'G14-3 before promotion: ', record, re.M)]
    closed = [found.start() for found in re.finditer(LINE + r'station closed(?: again)?: ', record, re.M)]
    if read_at and closed and read_at[-1] > closed[-1]:
        fail(f'{args.record}: the labels were read after the station was closed, when no relabel was possible; the read comes before the line "station closed ..." (G14-3, G14-5)')


def cmd_term_applies(args):
    """Rules G10-1 and G10-4 (revision 7, plan check D7-11): every apply of the terminology import follows its dry run and the mode order of its build.

    A saved pair is `<build>.<file>.dry-run.response.json` and `<build>.<file>.apply.response.json` (`<build>`: `s1` to
    `s3`, `union`, `dense`, `final`). The route counts `delete` only in mode `replace`; a build is imported by `replace`
    for its first file and `merge` for every further file, so that the layer holds the whole build. Checked: an apply has
    its dry run; both reports give the same `create`, `update`, `unchanged` and `delete`; the apply is marked applied and
    carries the new layer version and entries hash; and within one build only the apply that saw the lowest layer version
    (the first file) may delete, each later apply seeing a higher version."""
    names = sorted(os.listdir(args.dir)) if os.path.isdir(args.dir) else []
    applies = [name for name in names if name.endswith('.apply.response.json') and (not args.build or name.split('.')[0] in args.build)]
    if not applies:
        fail(f'{args.dir}: no saved apply answer (`<build>.<file>.apply.response.json`)' + (f' of build {", ".join(args.build)}' if args.build else ''))
    builds = {}
    for name in applies:
        label = name[:-len('.apply.response.json')]
        try:
            applied = json.loads(text(os.path.join(args.dir, name)) or 'null')
            dry = json.loads(text(os.path.join(args.dir, label + '.dry-run.response.json')) or 'null')
        except ValueError:
            applied = dry = None
        a, b = dig(applied, 'report'), dig(dry, 'report')
        if not isinstance(a, dict) or not isinstance(b, dict):
            fail(f'{args.dir}/{label}: the apply answer or its dry-run answer is missing or holds no `report`')
            continue
        if a.get('applied') is not True or b.get('applied') is not False or number(dig(applied, 'layer_version')) is None or not dig(applied, 'entries_sha256'):
            fail(f'{args.dir}/{label}: the apply answer is not that of an applied import (`report.applied`, `layer_version`, `entries_sha256`), or its dry-run answer is not that of a dry run')
        counts = lambda report: [number(report.get(key)) for key in ('create', 'update', 'unchanged', 'delete')]
        if counts(a) != counts(b) or None in counts(a):
            fail(f'{args.dir}/{label}: the apply reports create, update, unchanged, delete {counts(a)}; its dry run reported {counts(b)}: a file is applied in the mode of its dry run and with the counts the owner saw')
        builds.setdefault(label.split('.')[0], []).append((number(a.get('layer_version_seen')), number(a.get('delete')) or 0, label))
    for build, seen in sorted(builds.items()):
        versions = [version for version, _, _ in seen]
        if None in versions or len(set(versions)) != len(versions):
            fail(f'{args.dir}: the applies of build `{build}` do not each carry their own `report.layer_version_seen`')
            continue
        for version, deleted, label in sorted(seen)[1:]:
            if deleted:
                fail(f'{args.dir}/{label}: a further file of build `{build}` deleted {deleted} entries, so it was applied by `replace` and removed what the files before it wrote; a further file is applied by `merge` (G10-4)')
    print(f'{len(applies)} apply answer(s) over {len(builds)} build(s)')


def term_rows(path):
    with open(path, encoding='utf-8-sig', newline='') as handle:
        return list(csv.reader(handle))


def term_set(canonical, variants):
    return frozenset(t.strip().lstrip("'").casefold() for t in [canonical, *variants.split('|')] if t.strip())


def cmd_terms(args):
    names = sorted(n for n in (os.listdir(args.dir) if os.path.isdir(args.dir) else []) if n.endswith('.csv'))
    files = [n for n in names if 'candidates' not in n]
    table = []
    # Rule G6-8: a returned table that approves nothing is the registered reading "source 3 reviewed: not importable".
    no_source3 = bool(args.review_record) and value(args.review_record, 'source 3 reviewed', need=False) == 'not importable'
    if args.table:
        with open(args.table, encoding='utf-8-sig', newline='') as handle:
            table = [term_set(r['canonical'], r.get('variants', '')) for r in csv.DictReader(handle) if r.get('mark') in ('approve', 'added')]
        if no_source3 and table:
            fail('source 3 is recorded as not importable, yet the returned table approves a row (G6-8)')
        if not no_source3 and not table:
            fail('the reviewer\'s abbreviation table has no approved row and source 3 is not recorded as not importable (G6-7, G6-8)')
    if no_source3 and any(name.startswith('s3') for name in files):
        fail('source 3 is recorded as not importable, yet a build file of source 3 exists (G6-8)')
    data = {'s1': 0, 's2': 0, 'union': 0}
    for name in files:
        path = os.path.join(args.dir, name)
        content = term_rows(path)
        if not content or content[0] != TERM_HEADER or len(content) - 1 > 5000 or os.path.getsize(path) > 1_000_000:
            fail(f'{name}: header or size outside the limits (G6-10)')
            continue
        for row in content[1:]:
            if len(row) != 9 or row[2] != 'it' or row[3] in ('translation', 'identifier', 'misspelling') or row[7] or row[8] or len(row[1].split('|')) > 16:
                fail(f'{name}: a row is not an Italian equivalence inside the limits (G6-2)')
                break
            if row[3] == 'abbreviation' or 'workaround' in row[6] or name.startswith('s3'):
                if not args.table:
                    fail(f'{name}: an abbreviation row before the reviewer\'s table exists (G6-7)')
                    break
                if not any(term_set(row[0], row[1]) <= approved for approved in table):
                    fail(f'{name}: an abbreviation row is not in the reviewer\'s approved table (G6-7)')
                    break
        for prefix in data:
            if name.startswith(prefix) and 'dense' not in name:
                data[prefix] += len(content) - 1
        if args.sha_record and f'final file sha256: {name} {sha(path)}' not in text(args.sha_record):
            fail(f'{name}: no line "final file sha256: {name} <hash>" with this file\'s hash (G6-10)')
    if not files or not data['s1'] or not data['union']:
        fail(f'no build file, or no entry in the EuroVoc file or in the union: {data} (G6-5)')
    if args.source_record:
        iate = value(args.source_record, 'IATE') or ''
        has_file = any(name.startswith('s2') for name in files)
        if iate.startswith('file sha256') and not data['s2']:
            fail('the IATE export was taken and the IATE build file holds no entry (G6-5)')
        if iate.startswith('not used') and has_file:
            fail('IATE is recorded as not used and an IATE build file exists')
        if not iate.startswith(('file sha256', 'not used')):
            fail(f'{args.source_record}: the line "IATE: ..." reads neither "file sha256" nor "not used"')


def cmd_train_only(args):
    with open(args.manifest, encoding='utf-8', newline='') as handle:
        groups = {row['group_id']: row for row in csv.DictReader(handle)}
    marked = {mark['group_id'] for mark in (json.loads(text(args.overlap) or '{}')).get('marks') or []}
    documents = {row['document_id']: row['group_id'] for row in rows(args.doc_map)}
    chunks = rows(args.chunks)
    if len(chunks) < args.min:
        fail(f'{args.chunks}: {len(chunks)} chunks, at least {args.min} expected (G12-1)')
    outside = 0
    for chunk in chunks:
        group = groups.get(documents.get(chunk.get('document_id')))
        ok = group and group['split'] == 'train' and group['group_id'] not in marked and group['tier'] != 'D'
        outside += 0 if ok and not chunk.get('is_golden_test_evidence') else 1
    if outside:
        fail(f'{args.chunks}: {outside} chunks are not TRAIN text free of public lists, Tier D and golden evidence (G12-1)')
    print(f'{args.chunks}: {len(chunks)} chunks, all TRAIN')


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


def trace_usage(run_dir):
    """The usage an application run's own traces carry: answer tokens and the hosted reranker's counts (as the provider's responses reported them)."""
    sums = {}
    for trace in rows(os.path.join(run_dir, 'traces.jsonl')):
        usage = trace.get('usage') or {}
        for name, key in (('answer_input', 'input_tokens'), ('answer_output', 'output_tokens')):
            sums[name] = sums.get(name, 0) + (usage.get(key) or 0)
        for key, amount in ((trace.get('stage_counts') or {}).get('rerank') or {}).items():
            if key.startswith('usage_'):
                sums['rerank:' + key] = sums.get('rerank:' + key, 0) + amount
    return {name: amount for name, amount in sums.items() if amount}


QUERY_FLOOR, DENSE_FACTOR, DENSE_ALLOWANCE, RETRY_FACTOR = 256, 3, 2048, 4


def run_env(run_dir, arm=None):
    """The registered `env` of the arm a run names in its run.json (a twin `<arm>-twin` reads its arm's file).

    The kept directory of a failed attempt has no run.json (the harness writes it last): its usage lines name the arm."""
    try:
        if os.path.isfile(os.path.join(run_dir, 'run.json')):
            with open(os.path.join(run_dir, 'run.json'), encoding='utf-8') as handle:
                name = (json.load(handle).get('run_config') or {}).get('name') or ''
        else:
            name = arm or ''
        for candidate in (name, name[:-5] if name.endswith('-twin') else None):
            path = os.path.join(CONFIGS, f'{candidate}.json')
            if candidate and os.path.isfile(path):
                with open(path, encoding='utf-8') as handle:
                    return json.load(handle)['env']
    except (OSError, ValueError, KeyError, AttributeError):
        pass
    fail(f'{run_dir}: run.json names no registered arm file, so the question embeddings of the run cannot be bounded')
    return None


def query_bytes(run_dir, arm=None):
    """Rule V-11, basis `query_bytes`: an upper bound of the tokens a run sent to the embedding host for its questions.

    One request embeds its question once (one text per dense variant; the registered arms keep the query layer off), and
    with RAG_TERMINOLOGY_DENSE=true one more text, the normalised question with at most 8 matched terms replaced by
    canonical forms of at most 64 characters. A token of the embedding model's byte-level encoding covers at least one
    byte, so bytes bound tokens. A request counts at least 256 bytes (the fixed overview query of the legacy pipeline)."""
    env = run_env(run_dir, arm)
    if env is None:
        return None
    if env.get('RAG_QUERY_LAYER') == 'true':
        fail(f'{run_dir}: the arm runs the query layer, whose rewrites are not on the trace; its embedding and query-model usage needs a provider_report line')
        return None
    dense = env.get('RAG_TERMINOLOGY_DENSE') == 'true'
    total = 0
    for trace in rows(os.path.join(run_dir, 'traces.jsonl')):
        size = max(len(str(trace.get('query') or '').encode('utf-8')), QUERY_FLOOR)
        total += size * (DENSE_FACTOR if dense else 1) + (DENSE_ALLOWANCE if dense else 0)
    return total


TENANT = r'(?:s:default|[uo]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'
UUID = r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
# Registered read queries (rule V-12). `sql` prints the exact text to send; the saved request must hold exactly it.
SQL = {
    'embed-bytes': "select count(*) as chunks, coalesce(sum(b.bytes), 0) as stored_bytes, coalesce(sum(b.bytes * (1 + coalesce(j.retries, 0))), 0) as embedding_bytes_bound, "
                   "(select count(*) from public.ingestion_jobs n where n.tenant_key = '{tenant}' and n.kind = 'ingest' and n.status not in ('ready', 'skipped_duplicate')) as jobs_not_ready "
                   "from (select c.document_id, octet_length(c.content) + octet_length(array_to_string(c.section_path, ' > ')) + 8 as bytes from public.document_chunks c "
                   "where c.tenant_key = '{tenant}' and c.chunking_profile_id = 'legacy') b "
                   "left join (select i.document_id, max(i.retries) as retries from public.ingestion_jobs i where i.tenant_key = '{tenant}' and i.kind = 'ingest' group by i.document_id) j "
                   "on j.document_id = b.document_id",
    'chunk-profiles': "select c.id as chunk_id, c.chunking_profile_id from public.document_chunks c where c.id in ({ids})",
    'index-state': "select count(*) as chunks, min(c.lexical_version) as lexical_min, max(c.lexical_version) as lexical_max from public.document_chunks c where c.tenant_key = '{tenant}'",
    'expert-grant': "select count(*) filter (where e.tenant_key = '{tenant}') as on_tenant, count(*) filter (where e.tenant_key <> '{tenant}') as elsewhere "
                    "from public.rag_domain_experts e where e.user_id = '{user}'",
    # Revision 5. The stored documents of one organisation (the writable list of rule G14-3 is built from it).
    'tenant-documents': "select d.id as document_id, d.filename from public.documents d where d.tenant_key = '{tenant}' and d.is_current and d.status = 'ready'",
    # The key of every review item of one organisation, computed in the database from the stored question (rule G14-2); no text leaves it.
    'review-item-keys': "select left(encode(sha256(convert_to(btrim(i.query_masked, E' \\t\\n\\r'), 'UTF8')), 'hex'), 16) as question_key "
                        "from public.rag_review_items i where i.tenant_key = '{tenant}'",
    # The tenant data of one organisation, as row counts (rules G9-4, G9-7 and G11-2).
    'tenant-data': "select (select count(*) from public.rag_attribute_definitions a where a.tenant_key = '{tenant}') as attribute_definitions, "
                   "(select count(*) from public.rag_identifier_patterns p where p.tenant_key = '{tenant}') as identifier_patterns, "
                   "(select count(*) from public.rag_attribute_header_templates h where h.tenant_key = '{tenant}') as header_templates, "
                   "(select count(*) from public.rag_section_rule_sets s where s.tenant_key = '{tenant}') as rule_sets",
    # The operator account of owner decision 41 (a) is an account of its own: another user than the owner, with another mailbox.
    'operator-account': "select (select count(*) from auth.users u where u.id = '{user}') as operator_rows, "
                        "(select count(*) from auth.users u where u.id = '{owner}') as owner_rows, "
                        "(select count(*) from auth.users a, auth.users b where a.id = '{user}' and b.id = '{owner}' and "
                        "split_part(split_part(lower(a.email), '@', 1), '+', 1) = split_part(split_part(lower(b.email), '@', 1), '+', 1) and "
                        "split_part(lower(a.email), '@', 2) = split_part(lower(b.email), '@', 2)) as same_mailbox",
}
SQL_PARTS = {'tenant': TENANT, 'user': UUID, 'owner': UUID, 'ids': r"'" + UUID + r"'(?:, '" + UUID + r"')*"}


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
        fail(f'{request_path}: the saved request does not hold the registered read query "{name}" (rule V-12; `sql --name {name}` prints it)')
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


def run_candidates(run_dir):
    return sorted({str(c.get('chunk_id')).lower() for trace in rows(os.path.join(run_dir, 'traces.jsonl')) for c in trace.get('candidates') or [] if c.get('chunk_id')})


def cmd_sql(args):
    """Prints the exact text of a registered read query (rule V-12); it sends nothing."""
    values = {'tenant': args.tenant or '', 'user': args.user or '', 'owner': args.owner or ''}
    if args.name == 'chunk-profiles':
        ids = run_candidates(args.run) if args.run else []
        part = ids[(args.batch - 1) * args.size:args.batch * args.size]
        if not part:
            fail(f'batch {args.batch} of the candidate chunk ids of {args.run} is empty ({len(ids)} distinct ids)')
        values['ids'] = ', '.join(f"'{one}'" for one in part)
    query = SQL[args.name]
    for key, part in values.items():
        query = query.replace('{' + key + '}', part)
    if not re.fullmatch(sql_pattern(args.name), query):
        fail(f'query {args.name} needs its parameters in their registered form (--tenant <tenant key>, --user <user id>, --owner <user id>, or --run for the chunk ids)')
        return
    print(query)


def cmd_sql_expect(args):
    """A registered read query whose saved response is one row with the expected whole numbers (rule V-12, revision 5).

    Revision 7: without `--expect` the check is that the saved request is the registered query and its answer one row
    (the read made before a write run, whose counts are a state and not a requirement)."""
    found, got = sql_rows(args.name, args.request, args.response)
    row = got[0] if len(got) == 1 else None
    if row is None:
        fail(f'{args.response}: one row is expected, {len(got)} returned')
        return
    for pair in args.expect or []:
        column, _, wanted = pair.partition('=')
        if column not in row or number(row.get(column)) != number(wanted):
            fail(f'{args.response}: {column} is {row.get(column)!r}, {wanted} expected')
    if args.name == 'operator-account' and found.get('user') == found.get('owner'):
        fail('the operator account is the owner\'s own account: owner decision 41 (a) names a separate account')
    if args.label and not has_line(text(args.record or ''), re.escape(args.label)):
        fail(f'{args.record}: no line "{args.label}"')


def dig(body, dotted):
    for part in dotted.split('.'):
        if not isinstance(body, dict) or part not in body:
            return None
        body = body[part]
    return body


def cmd_json_count(args):
    """A count a record states is read again from saved JSON files (revision 5): a tool's result file or route responses saved unedited.

    `--field`: dotted paths summed over all files (a list or object counts its entries, a missing field counts 0).
    `--has`: paths every file must hold, so that a file of another shape is not read as "nothing found".
    `--same`: a path whose value must be equal, and present, in every file."""
    total, seen = 0, []
    for path in args.file:
        try:
            body = json.loads(text(path) or 'null')
        except ValueError:
            fail(f'{path} is not JSON')
            continue
        for need in args.has or []:
            if dig(body, need) is None:
                fail(f'{path}: no field `{need}`: it is not the saved file the record names')
        for field in args.field or []:
            found = dig(body, field)
            if isinstance(found, (list, dict)):
                total += len(found)
            elif isinstance(found, int) and not isinstance(found, bool):
                total += found
            elif found is not None:
                fail(f'{path}: `{field}` is neither a count nor a list')
        if args.same:
            seen.append(json.dumps(dig(body, args.same), sort_keys=True))
    print(f'{len(args.file)} file(s); sum of {", ".join(args.field or []) or "no field"}: {total}')
    if args.same and (len(set(seen)) != 1 or seen[0] == 'null'):
        fail(f'`{args.same}` is missing or differs between the files')
    if args.max is not None and total > args.max:
        fail(f'the files give {total}, at most {args.max} allowed')
    if args.min is not None and total < args.min:
        fail(f'the files give {total}, at least {args.min} expected')
    if args.label and integer(args.record, args.label) != total:
        fail(f'{args.record}: "{args.label}" differs from the {total} the files give')
    if args.files_label and integer(args.record, args.files_label) != len(args.file):
        fail(f'{args.record}: "{args.files_label}" differs from the {len(args.file)} saved file(s)')


def cmd_layer_state(args):
    """Rule G10-9 (revision 6): a layer-state line of the terminology record is read again from the saved answer of the versions route.

    The route answers `workspace: {version, entries_sha256}` for the organisation it was asked for; the record line
    `<label>: version <n>, entries sha256 <hash>` must start with exactly these two values."""
    try:
        body = json.loads(text(args.versions) or 'null')
    except ValueError:
        body = None
    layer = dig(body, args.layer)
    # Revision 7: a layer nothing was ever written to answers version 0 and no hash (`layerState`,
    # src/lib/rag/terminology/admin.ts). It is the empty layer, whose entries hash is the SHA-256 of the empty string, as
    # `rag_term__refresh_sha` (migration 0472) computes it for a layer without entries; a restore to it gives that hash.
    if isinstance(layer, dict) and layer.get('entries_sha256') is None and number(layer.get('version')) == 0:
        layer = dict(layer, entries_sha256=EMPTY)
    if not isinstance(layer, dict) or number(layer.get('version')) is None or not re.fullmatch(r'[0-9a-f]{64}', str(layer.get('entries_sha256') or '')):
        fail(f'{args.versions}: not a saved answer of the versions route with the layer `{args.layer}` (its version and its entries hash)')
        return
    wanted = f'version {number(layer["version"])}, entries sha256 {layer["entries_sha256"]}'
    said = value(args.record, args.label) or ''
    print(f'{args.label}: {wanted}')
    if not (said == wanted or said.startswith(wanted + ' ') or said.startswith(wanted + ',')):
        fail(f'{args.record}: "{args.label}: {said[:80]}" differs from the saved answer of the versions route, which gives "{wanted}" (G10-9)')
    if args.equals_label:
        # Revision 8 (rules G10-1 and V-14): the layer was put back. Its entries hash, read from the saved answer, equals
        # the hash of another layer line of the record (the line `layer before`): equal content gives an equal hash.
        other = re.search(r'entries sha256 ([0-9a-f]{64})', value(args.record, args.equals_label) or '')
        if not other or other.group(1) != layer['entries_sha256']:
            fail(f'{args.record}: the layer of the line "{args.label}" does not carry the entries hash of the line "{args.equals_label}": the layer was not put back (G10-1: a restore is proved by an equal entries hash)')
    if args.build_label:
        # Revision 7 (G10-9, plan check D7-12): the layer is the build the readings select. The record names that build
        # by the label of its own import (`dense`, `union`, `s1` to `s3`) or reads `restored`; the entries hash of the
        # layer must equal the hash the last apply of that build returned (equal content gives an equal hash), or, on a
        # restore, the hash recorded before the first import.
        build = (value(args.record, args.build_label) or '').split(' ')[0]
        dense = (value(args.record, 'terminology dense', need=False) or '').startswith('kept')
        record = text(args.record)
        if not re.fullmatch(r'dense|union|s[123]|restored', build):
            fail(f'{args.record}: "{args.build_label}" names none of dense, union, s1, s2, s3 or restored')
        elif (build == 'dense') != dense:
            fail(f'{args.record}: "{args.build_label}: {build}" does not follow the line "terminology dense": the dense build is the final layer exactly when the dense variant is kept (G10-9)')
        elif build == 'restored':
            before = re.search(r'entries sha256 ([0-9a-f]{64})', value(args.record, args.before_label) or '')
            if not has_line(record, r'terminology: no source kept'):
                fail(f'{args.record}: the layer is recorded as restored although the line "terminology: no source kept" does not stand (G10-9)')
            if not before or before.group(1) != layer['entries_sha256']:
                fail(f'{args.record}: the restored layer does not carry the entries hash of the line "{args.before_label}" (G10-1: a restore is proved by an equal entries hash)')
        else:
            if build.startswith('s') and not has_line(record, 'source ' + build[1] + ': kept'):
                fail(f'{args.record}: the final layer is recorded as source {build[1]} alone, which no line "source {build[1]}: kept" selects (G10-9)')
            applied = []
            for name in sorted(os.listdir(args.imports)) if args.imports and os.path.isdir(args.imports) else []:
                if name.startswith(build + '.') and name.endswith('.apply.response.json'):
                    try:
                        answer = json.loads(text(os.path.join(args.imports, name)) or 'null')
                    except ValueError:
                        answer = None
                    if isinstance(answer, dict) and number(answer.get('layer_version')) is not None:
                        applied.append((number(answer['layer_version']), str(answer.get('entries_sha256'))))
            if not applied:
                fail(f'{args.imports}: no saved apply answer `{build}.<file>.apply.response.json` with its layer version: the build the record names was never imported')
            elif max(applied)[1] != layer['entries_sha256']:
                fail(f'the final layer does not carry the entries hash the last apply of build `{build}` returned: the layer is not the build the readings select (G10-9)')


SECRET_NAME = re.compile(r'KEY|SECRET|TOKEN|PASSWORD|PROMPT|URL|BEARER')


def cmd_logged(args):
    """Rule V-12 (revision 6): a command that rebuilds derived data ran with the switches its code reads, shown by its own saved output.

    The wrapper `logged.sh` of the plans writes, before it runs a command, one line `switch <NAME>=<value>` for every
    `RAG_*` variable and for `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` in its process (never a variable whose name looks like a
    key, a secret, a prompt or an address), then the command's own output, then a last line `exit: <code>`. `--need` names
    pairs the process must have had, `--absent` names it must not have had, `--exit` the exit codes that are accepted."""
    for path in args.file:
        body = text(path)
        switches = dict(re.findall(r'^switch ([A-Z][A-Z0-9_]*)=(.*?)\s*$', body, re.M))
        codes = re.findall(r'^exit: (-?[0-9]+)\s*$', body, re.M)
        if not switches or not codes:
            fail(f'{path}: not the saved output of a logged command (its lines "switch <NAME>=<value>" and its last line "exit: <code>")')
            continue
        leaked = sorted(name for name in switches if SECRET_NAME.search(name))
        if leaked:
            fail(f'{path}: holds the value of {leaked[0]}, which is no switch: the wrapper writes switches only')
        if int(codes[-1]) not in (args.exit or [0]):
            fail(f'{path}: the command ended with exit {codes[-1]}, expected {" or ".join(str(one) for one in args.exit or [0])}')
        for pair in args.need or []:
            name, _, wanted = pair.partition('=')
            if switches.get(name) != wanted:
                fail(f'{path}: the command ran with {name}={switches.get(name)!r}; its code reads {name}, and {wanted!r} is what this rebuild needs (rule V-12)')
        for name in args.absent or []:
            if name in switches and switches[name] not in ('', 'false', 'off'):
                fail(f'{path}: the command ran with {name}={switches[name]!r}, which this rebuild must not carry (rule V-12)')


def rechunk_total(path):
    found = re.findall(r'\[RAG Rechunk\] total: documents ([0-9]+), children ([0-9]+), tokens ([0-9]+), estimated cost', text(path))
    return tuple(int(one) for one in found[0]) if len(found) == 1 else None


def rechunk_profiles(path):
    found = re.findall(r'\[RAG Rechunk\] embedding profiles: (.*)', text(path))
    return [one.strip() for one in (found[-1].split(',') if found else []) if one.strip() and one.strip() != 'none']


def cmd_rechunk_cut(args):
    """Rules G11-2 and G11-3 (revision 5): the candidate profile was cut with the tenant rule set and the attribute header in the command's process.

    The rechunk prints no line about rules, so the proof is by its own free dry run, made twice: once in the plain process
    and once with the ingestion switches. The two totals must differ, and the rechunk must have built the children the
    dry run with the switches counted. Equal totals are the registered reading `not run (rules did not change the cut)`."""
    plain, ruled = rechunk_total(args.plain), rechunk_total(args.rules)
    if not plain or not ruled:
        fail('each dry-run report must hold exactly one line "[RAG Rechunk] total: documents ..., children ..., tokens ..."')
        return
    if len(rechunk_profiles(args.rules)) != 1:
        fail(f'{args.rules}: the dry run names {len(rechunk_profiles(args.rules))} embedding profiles; the estimate and the usage of the rechunk assume exactly one')
    built = [int(one) for path in args.run or [] for one in re.findall(r'\[RAG Rechunk\] [a-z_]+: run ' + UUID + r' built [0-9]+ documents \([0-9]+ parents, ([0-9]+) children\)', text(path))]
    differs = plain[1:] != ruled[1:]
    print(f'plain cut: {plain[1]} children, {plain[2]} tokens; cut with the rule set and the header: {ruled[1]} children, {ruled[2]} tokens; built: {sum(built)} children over {len(built)} invocation(s)')
    reading = value(args.record, args.label) or ''
    unchanged = 'not run (rules did not change the cut)'
    if not differs:
        if reading != unchanged:
            fail(f'the two dry-run reports give the same cut, so "{args.label}" must read "{unchanged}", not "{reading}" (G11-2)')
        if built:
            fail('the rechunk ran although the rule set and the header did not change the cut')
        return
    if reading == unchanged:
        fail(f'"{args.label}: {unchanged}" although the two dry-run reports differ')
    if reading.startswith('not run ('):
        return
    served = built and (sum(built) == ruled[1] if len(built) == 1 else (sum(built) >= ruled[1] and sum(built) != plain[1]))
    if not served:
        fail(f'the rechunk built {sum(built)} children; the dry run with the rule set and the header counted {ruled[1]} (the plain cut {plain[1]}): the profile was not cut as that dry run (G11-2)')
    if value(args.record, 'structure cut') != f'by rule ({ruled[1]} children; plain cut {plain[1]})':
        fail(f'{args.record}: the line "structure cut" must read "by rule ({ruled[1]} children; plain cut {plain[1]})"')


def cmd_run_usage(args):
    """Prints the usage lines of one application run for a plan's usage file (rule V-11): the quantities its traces carry
    (`response`) and the bound of its question embeddings (`computed`, basis `query_bytes`). It writes nothing."""
    run_dir = os.path.normpath(args.run)
    pair = lambda text_: tuple(text_.split(':', 1)) if text_ and ':' in text_ else None
    out = []
    named = {'arm': args.arm} if args.arm else {}
    env = run_env(run_dir, args.arm) or {}
    if env.get('RAG_QUERY_LAYER') != 'true':
        embedding, bound = pair(args.embedding), query_bytes(run_dir, args.arm)
        if not embedding or not bound:
            fail('run-usage needs --embedding <provider>:<model> and a run with traces (and --arm <arm name> for the kept directory of a failed attempt)')
        else:
            out.append({'step': args.step, 'provider': embedding[0], 'model': embedding[1], 'unit': 'token', 'quantity': bound, 'reported_by': 'computed', 'basis': 'query_bytes', 'run': run_dir, **named})
    for component, amount in sorted(trace_usage(run_dir).items()):
        who = pair(args.rerank if component.startswith('rerank:') else args.answer)
        if not who:
            fail(f'{run_dir}: its traces carry {component}; name the model with ' + ('--rerank' if component.startswith('rerank:') else '--answer') + ' <provider>:<model>')
            continue
        # The hosted reranker of the site arms reports `total_tokens`; another billed unit keeps its own name (for example `search_units`).
        unit = ('token' if component.endswith('tokens') else component.split('usage_', 1)[-1]) if component.startswith('rerank:') else ('input_token' if component == 'answer_input' else 'output_token')
        out.append({'step': args.step, 'provider': who[0], 'model': who[1], 'unit': unit, 'quantity': amount, 'reported_by': 'response', 'run': run_dir, 'component': component, **named})
    if not re.fullmatch(r'OS-[0-9]{2}-[0-9]', args.step):
        fail('run-usage needs --step <step id>')
    if not FAILS:
        for line in out:
            print(json.dumps(line, sort_keys=True))


def computed_quantity(line):
    """The quantity of a `computed` usage line, recomputed from the files it names (rule V-11): (quantity or None, ingest jobs not ready)."""
    basis = line.get('basis')
    if basis == 'query_bytes':
        return (query_bytes(os.path.normpath(line['run']), line.get('arm')) if line.get('run') else None), 0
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
    if basis == 'tool_tokens':
        if sha(line.get('source', '')) != line.get('source_sha256'):
            fail('a tool_tokens line does not name the saved dry-run report with its SHA-256')
            return None, 0
        total = re.findall(r'\[RAG Rechunk\] total: documents [0-9]+, children [0-9]+, tokens ([0-9]+), estimated cost', text(line['source']))
        runs = line.get('invocations') or []
        started = [path for path in runs if isinstance(path, str) and re.search(r'\[RAG Rechunk\] [a-z_]+: run ' + UUID, text(path))]
        if len(total) != 1 or not runs or len(started) != len(runs) or len(set(runs)) != len(runs):
            fail('a tool_tokens line needs one dry-run report with its total line and the saved output of every rechunk invocation')
            return None, 0
        # The report counts each child once, and the tool embeds it once for every embedding profile it lists (revision 5).
        profiles = len(rechunk_profiles(line['source']))
        if profiles < 1:
            fail('a tool_tokens line needs a dry-run report with its line "[RAG Rechunk] embedding profiles: ..."')
            return None, 0
        return int(total[0]) * profiles * len(runs), 0
    fail(f'a computed usage line has no registered basis: {basis!r}')
    return None, 0


def stamp(value):
    from datetime import datetime
    try:
        return datetime.fromisoformat(str(value).replace('Z', '+00:00'))
    except ValueError:
        return None


def other_reports(usage_path, root):
    """provider_report lines of every other usage file under the private root (rule V-11: one report, one key window, one step)."""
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
    """Spend recomputed from provider-reported or registered computed quantities and the price table recorded before the first call (V-11, V-12)."""
    lines = rows(args.usage) if os.path.isfile(args.usage) else []
    table = price_table(text(args.prices))
    record = text(args.record)
    steps = list(args.steps or [])
    ran = [step for step in steps if not not_run(record, step)]
    head_files = list(args.head or [])
    if args.preflight_dir:
        head_files += [os.path.join(args.preflight_dir, f'preflight-{step}.txt') for step in ran]
    heads = [commit_of(path) for path in head_files]
    at_head = []
    for head in heads:
        code, body = git('show', f'{head}:{args.prices}')
        if code != 0:
            fail(f'{args.prices} is not in the starting commit {str(head)[:12]}: the price table was not recorded before that run')
        at_head.append(price_table(body) if code == 0 else {})
    if lines and not heads:
        fail('spend needs the starting commit of each run (--head or --preflight-dir with --steps): the price table must be shown to precede the first call')
    register = text(args.egress_file).splitlines() if lines else []
    allowed = '\n'.join(text(path) for path in (args.egress_record or [args.record])) if lines else ''
    total, covered, bounded, by_step, seen_kinds, failed_files, seen_models, arm_of = 0.0, {}, set(), {}, set(), {}, set(), {}
    others = other_reports(args.usage, args.usage_root) if any(line.get('reported_by') == 'provider_report' for line in lines) else []
    for line in lines:
        key = (line.get('provider'), line.get('model'), line.get('unit'))
        quantity = line.get('quantity')
        if not all(isinstance(part, str) and part for part in key) or isinstance(quantity, bool) or not isinstance(quantity, (int, float)) or quantity < 0:
            fail('a usage line lacks its provider, model, unit or a quantity')
            break
        step, kind = line.get('step'), line.get('reported_by')
        if not isinstance(step, str) or not re.fullmatch(r'OS-[0-9]{2}-[0-9]', step):
            fail('a usage line names no step (rule V-11: every usage line names the step that spent it)')
            break
        if steps and step not in steps:
            fail(f'a usage line names step {step}, which is not a step of this check ({", ".join(steps)})')
        if not_run(record, step):
            fail(f'a usage line names step {step}, which the record registers as not run')
        if line.get('run') and line.get('arm'):
            arm_of[os.path.normpath(line['run'])] = line['arm']
        if kind == 'response':
            if line.get('run'):
                covered[(os.path.normpath(line['run']), line.get('component'))] = quantity
            elif line.get('report'):
                try:
                    told = json.loads(text(line['report']) or '{}').get(line.get('field'))
                except (ValueError, AttributeError):
                    told = None
                if sha(line['report']) != line.get('report_sha256') or told != quantity:
                    fail(f'a response line of {key[0]} names the report {line["report"]}, whose hash or field {line.get("field")!r} does not give its quantity')
        elif kind == 'computed':
            again, not_ready = computed_quantity(line)
            if again is None or again != quantity:
                fail(f'a computed line of {key[0]} ({line.get("basis")}) carries {quantity}; the files it names give {again}')
            if line.get('basis') == 'query_bytes' and line.get('run'):
                bounded.add(os.path.normpath(line['run']))
            failed_files[step] = failed_files.get(step, 0) + not_ready
        elif kind == 'provider_report':
            start, end = stamp(line.get('window_start')), stamp(line.get('window_end'))
            if not line.get('source') or sha(line['source']) != line.get('source_sha256'):
                fail(f'a provider_report line of {key[0]} does not name the saved report file with its SHA-256')
            if not line.get('key_label') or not start or not end or start > end:
                fail(f'a provider_report line of {key[0]} does not name its key (`key_label`) and its UTC window (`window_start`, `window_end`)')
            for path, other in others:
                if other.get('source_sha256') == line.get('source_sha256'):
                    fail(f'the provider report {line.get("source")} is also counted by {path}: one report is counted toward one cap (rule V-11)')
                else:
                    a, b = stamp(other.get('window_start')), stamp(other.get('window_end'))
                    if other.get('key_label') == line.get('key_label') and start and end and a and b and start <= b and a <= end:
                        fail(f'the window of key {line.get("key_label")} overlaps a provider report counted by {path} (rule V-11)')
        else:
            fail('a usage line does not carry a quantity the provider reported or a registered computed one (reported_by must be response, computed or provider_report)')
            break
        seen_kinds.add((step, kind, key[0]))
        seen_models.add((step, kind, key[0].lower(), key[1]))
        if quantity > 0:
            by_step[step] = by_step.get(step, 0) + 1
        if key not in table:
            fail(f'no price line for {key[0]} {key[1]} {key[2]} in {args.prices}')
            continue
        row, price = table[key]
        if 'usd_per_unit' in line and line['usd_per_unit'] != price:
            fail(f'a usage line of {key[0]} {key[1]} carries a price that differs from the price table')
        for head, seen in zip(heads, at_head):
            if seen.get(key) != (row, price):
                fail(f'the price of {key[0]} {key[1]} {key[2]} is not in the price table of the starting commit {str(head)[:12]}')
        if f'egress {row}: allowed' not in allowed:
            fail(f'a usage line of {key[0]} belongs to vendor row {row}, which is not recorded as allowed (G5-10)')
        entry = [one for one in register if one.startswith(f'| {row} |')]
        if len(entry) != 1 or key[0].lower() not in entry[0].lower():
            fail(f'vendor row {row} of {args.egress_file} does not name the provider {key[0]}')
        total += quantity * price
    for step, left in failed_files.items():
        if left != 0:
            fail(f'step {step}: the read query counts ingest jobs that did not end ready, and the file_bytes line does not list exactly their files (rule V-11)')
    run_dirs = {os.path.normpath(path) for path in args.run_dir or []}
    for parent in args.runs_under or []:
        for base, _, names in os.walk(parent):
            # Revision 5: every directory that holds traces is counted, so the kept directory of a failed attempt is too (it has no run.json).
            if 'traces.jsonl' in names and os.path.getsize(os.path.join(base, 'traces.jsonl')) > 0:
                run_dirs.add(os.path.normpath(base))
    for run_dir in sorted(run_dirs):
        for component, amount in trace_usage(run_dir).items():
            if covered.get((run_dir, component)) != amount:
                fail(f'{run_dir}: the usage file has no line with the {component} quantity its traces report ({amount})')
        layered = (run_env(run_dir, arm_of.get(run_dir)) or {}).get('RAG_QUERY_LAYER') == 'true'
        if layered and not any(kind == 'provider_report' for _, kind, _ in seen_kinds):
            fail(f'{run_dir}: the arm runs the query layer; its embedding and query-model usage needs a provider_report line')
        if not layered and run_dir not in bounded:
            fail(f'{run_dir}: the usage file has no computed line (basis query_bytes) for the question embeddings of this run')
    for (run_dir, component), quantity in covered.items():
        if run_dir not in run_dirs or trace_usage(run_dir).get(component) != quantity:
            fail(f'a usage line names {run_dir} {component}, which no checked run reports with that quantity')
    for run_dir in bounded - run_dirs:
        fail(f'a computed line names {run_dir}, which is not among the checked runs')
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
            # An empty usage file is accepted only when the results list no paid arm as run (rule V-11).
            try:
                arms = json.loads(text(args.paid_results) or '{}').get('arms') if args.paid_results else None
            except (ValueError, AttributeError):
                arms = None
            shaped = isinstance(arms, list) and arms and all(isinstance(arm, dict) and arm.get('paid') in (True, False) and str(arm.get('status', '')).startswith(('run', 'not run')) for arm in arms)
            if not shaped or any(arm['paid'] and str(arm['status']).startswith('run') for arm in arms):
                fail(f'{args.paid_results}: a paid arm is listed as run, or the arm list cannot be read, so an empty usage file is not accepted (--allow-none needs --paid-results)')
            free = True
        else:
            fail(args.usage + ' has no usage line')
    if not free:
        for step in ran:
            if not by_step.get(step):
                fail(f'step {step} ran and has no usage line with a quantity: a step that ran did not cost nothing (rule V-11)')
    if total > args.cap + 1e-9:
        fail(f'recomputed spend ${total:.2f} is above the cap ${args.cap:.2f}')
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


def cmd_prompt_identity(args):
    wanted = rows(args.items)
    general = {t.get('item_id'): t for t in rows(os.path.join(args.general, 'traces.jsonl'))}
    legal = {t.get('item_id'): t for t in rows(os.path.join(args.legal, 'traces.jsonl'))}
    ids = [item.get('id') for item in wanted]
    refusals = [item.get('id') for item in wanted if item.get('answerable') is False]
    if not ids or not refusals or set(general) != set(ids) or set(legal) != set(ids):
        fail('the two runs do not hold exactly the items of the subset, or the subset has no no-answer item (G13-3)')
        return
    chunks = lambda trace: [c.get('chunk_id') for c in trace.get('candidates') or []]
    same = sum(1 for i in ids if chunks(general[i]) == chunks(legal[i]))
    outcome = lambda trace: (trace.get('refused'), trace.get('refusal'), trace.get('answer') if trace.get('refused') else None)
    equal = sum(1 for i in refusals if outcome(general[i]) == outcome(legal[i]))
    print(f'retrieval identical: {same} of {len(ids)} items')
    print(f'refusals identical: {equal} of {len(refusals)} no-answer items')
    if same != len(ids):
        fail(f'retrieved chunk ids differ on {len(ids) - same} items (G13-4)')
    if equal != len(refusals):
        fail(f'the refusal outcome or text differs on {len(refusals) - equal} no-answer items (G13-4)')


def cmd_iso_runs(args):
    full, empty = rows(os.path.join(args.full, 'traces.jsonl')), rows(os.path.join(args.empty, 'traces.jsonl'))
    ids = lambda traces: sorted(str(t.get('item_id')) for t in traces)
    if len(full) < args.min or ids(full) != ids(empty):
        fail(f'{len(full)} probes with the index and {len(empty)} from the empty organisation: the same {args.min} or more are needed')
    for trace in full:
        if not trace.get('candidates'):
            fail(f'probe {trace.get("item_id")}: no candidate in the organisation that holds the index: no positive control')
    for trace in empty:
        status = trace.get('stage_status') or {}
        broken = sorted(name for name, state in status.items() if state not in ('ok', 'skipped', 'disabled'))
        if trace.get('candidates') or broken or not status or trace.get('answer_error'):
            fail(f'probe {trace.get("item_id")}: the empty organisation returned a candidate or ended in an error ({", ".join(broken) or "no stage status"})')


def preflight_head(preflight_dir, step):
    """The starting commit a step's saved preflight output names, when that output ends with `ok preflight`; else None."""
    path = os.path.join(preflight_dir, f'preflight-{step}.txt')
    said = [line.strip() for line in text(path).splitlines() if line.strip()]
    head = re.search(r'^preflight ' + re.escape(step) + r' head=([0-9a-f]{40})$', '\n'.join(said), re.M)
    if not head or said[-1] != 'ok preflight' or any(line.startswith('FAIL') for line in said):
        fail(f'{path}: no passed preflight of step {step} (the registration, decision and egress checks precede every send)')
        return None
    if not is_ancestor(gates_commit(step), head.group(1)):
        fail(f'{path}: step {step} started from a checkout without the registered gates')
    return head.group(1)


def cmd_owner_started(args):
    body = text(args.record)
    usage, table = None, None
    if args.usage and not args.prices:
        fail('owner-started --usage needs --prices')
    for step in args.steps:
        mark = re.escape(step)
        check_listed(step, 'owner', args.owner_steps)
        if has_line(body, r'owner-start breach ' + mark + r'\b'):
            fail(f'{args.record}: step {step} carries an owner-start breach; its result is not accepted (rule V-13)')
        reading = not_run(body, step, args.preflight_dir)
        if reading:
            # A registered not-run reading: the step has no start line and no preflight, and a start line beside it is a contradiction.
            if owner_line(body, step):
                fail(f'{args.record}: step {step} is recorded as not run and carries an "owner started" line')
            continue
        if not owner_line(body, step):
            fail(f'{args.record}: no line "owner started {step}: <UTC time, YYYY-MM-DDTHH:MM>" (rule V-13: the owner starts this step)')
        if args.preflight_dir:
            preflight_head(args.preflight_dir, step)
        if args.usage and args.prices:
            # Revision 5: an `actual` line of an owner-started step is checked like that of an automatic one. Plan 10-25
            # (plan check B1): the price and usage files are read only for a started step; a not-run step writes neither.
            if table is None:
                usage, table = usage_rows(args.usage), price_table(text(args.prices))
            amount, positive = usage_amount(usage, table, step)
            said = step_actual(body, step)
            if positive and (said is None or abs(said - amount) > 0.011):
                fail(f'{args.record}: the line "actual {step}: $<amount>" is missing or differs from the recomputed ${amount:.2f}')
            if not positive and said not in (None, 0.0):
                fail(f'{args.record}: "actual {step}: ${said:.2f}" stands without a usage line of the step')


# Revision 9 (rule V-14, plan check E9-1). A state that a plan puts back later is recorded once, before the plan first
# changes it; a task that is run again after decision 46 (a) keeps that first recording. Per plan: the label of the one
# record line that carries the recording, where that line carries its UTC time, and the lines whose time shows that the
# plan may have changed the state since (the go of a write run of the layer; the start of a step of an arm, which begins
# with a deployment). The second kind is read wherever it stands in a line, so a line kept as `earlier attempt (...): ...`
# counts as well.
FIRST_STATE = {
    '10-17': ('layer before', r'\brecorded (' + ISO_MINUTE + r')', r'owner go W-17-[0-9]{1,2}: (' + ISO_MINUTE + r')'),
    '10-21': ('state to restore recorded', r'^(' + ISO_MINUTE + r')',
              r'(?:owner started OS-21-[123]|step OS-21-[123] started by the session): (' + ISO_MINUTE + r')'),
}

# Revision 10 (rule G16-11, plan check E10-1; owner decision of 2026-11-29). A value that the read answer does not show as
# readable cannot be put back, so plan 10-21 never removes, adds or changes such a variable. Its line carries the word
# `unreadable` and, in place of the hash of its value, the SHA-256 of its identity (the documented fields `id` and
# `updatedAt` of the list answer), which changes when the variable is removed, added again or edited. A variable that the
# deploy of an arm has to set or to remove cannot be left as it stands, so it cannot be recorded as `unreadable`: every
# name that begins with `RAG_` or `NEXT_PUBLIC_RAG_`, and the deployment mode. The one name left out is the sidecar secret:
# no client of the sidecar is configured without `RAG_SIDECAR_URL`, which the deploy removes, and the routes the secret
# opens are not the eval route (the reading, arm by arm and with its code lines, is in `10-REVISION-10-LEDGER.md`).
UNREADABLE_KEPT = {'RAG_SIDECAR_SECRET'}
STATE_ENTRY = re.compile(r'(?:(unreadable)[ \t]+)?([0-9a-f]{64})')


def state_lines(body, label):
    """Every line `<label>: ...` of a record, as (name, what follows the name). No line with the label is passed over: one
    that names no variable gives (None, '')."""
    found = []
    for said in re.findall(LINE + re.escape(label) + r': ([^\n]*)$', body, re.M):
        said = said.strip()
        if said.endswith('`'):
            said = said[:-1].rstrip()
        form = re.fullmatch(r'([A-Za-z_][A-Za-z0-9_]*)(?:[ \t]+(\S.*))?', said)
        found.append((form.group(1), form.group(2) or '') if form else (None, ''))
    return found


def listed_twice(lines):
    names = [name for name, _ in lines if name is not None]
    return len(set(names)) != len(names)


def state_entries(record, label, lines):
    """name -> (kind, digest) for the lines of one list: kind `value` with the SHA-256 of the value, or kind `unreadable`
    with the SHA-256 of the identity. A line of another form gives (None, None) and fails, by the name alone: what stands
    in place of a hash may be a value."""
    entries = {}
    for name, rest in lines:
        if name is not None:
            form = STATE_ENTRY.fullmatch(rest)
            entries[name] = ('unreadable' if form.group(1) else 'value', form.group(2)) if form else (None, None)
    odd = sorted(name for name, (kind, _) in entries.items() if kind is None)
    nameless = sum(1 for name, _ in lines if name is None)
    if odd or nameless:
        fail(f'{record}: {len(odd) + nameless} line(s) "{label}: ..." are neither "<NAME> <SHA-256 of its value>" nor "<NAME> unreadable <SHA-256 of its identity>"'
             + (f' ({", ".join(odd[:8])})' if odd else '') + (f'; {nameless} of them name no variable' if nameless else '')
             + ': a variable whose value cannot be read is recorded with the hash of its identity, so that a variable that was removed, added again or edited is seen (rule G16-11, revision 10)')
    return entries


def cmd_first_state(args):
    """Rule V-14 (revision 9, plan check E9-1): what a plan puts back is the state from before its FIRST change.

    The record carries exactly one line of the recording (plan 10-21: `state to restore recorded: <UTC time>, <n>
    variables`; plan 10-17: `layer before: version <n>, entries sha256 <hash>, recorded <UTC time>`), and its time is not
    later than the first line that shows a change (the start of a step of an arm; the go of a write run). A second such
    line, or a later time, is a recording made again by a task that was run again, after the state had changed.

    `--names <label>` (plan 10-21): the recording lists one line `<label>: <NAME> <SHA-256 of its value>` per variable,
    as many as its line says and no name twice (one word in place of the hash, `unreadable`, for a value the read call
    does not return). `--equals <label>`: the lines `<label>: <NAME> <hash>` read after the restore hold the same names
    with the same second word, so `environment restored: yes` is read against the first recording and against nothing
    else.

    Revision 10 (plan check E10-1). The word `unreadable` is followed by the SHA-256 of the variable's identity, in both
    lists: `<label>: <NAME> unreadable <SHA-256 of its identity>`. A line of any other form fails (a bare `unreadable`,
    anything that is no SHA-256 in place of a hash, a line that names no variable), so no line of a list is passed over.
    With `--names` alone, which the session runs before the first preflight: no variable that the deploy of an arm has to
    set or to remove is recorded as `unreadable` (`UNREADABLE_KEPT`). With `--equals`: every `unreadable` variable of the
    first recording stands after the restore with the same identity (another identity means it was removed, added again
    or edited), every readable one with the same hash, and none is readable in one list and `unreadable` in the other.
    A message names variables, never a hash, an identity or what a line holds in place of one."""
    if args.plan not in FIRST_STATE:
        fail(f'no first state is registered for plan {args.plan} (registered: {", ".join(sorted(FIRST_STATE))})')
        return
    label, timed, changed = FIRST_STATE[args.plan]
    body = text(args.record)
    said = re.findall(LINE + re.escape(label) + r': ([^\n]*)', body, re.M)
    if len(said) != 1:
        fail(f'{args.record}: {len(said)} lines "{label}: ...": the state is recorded once, before the plan first changes it, and a task that is run again keeps that line (rule V-14, revision 9)')
        return
    when = re.search(timed, said[0])
    if not when:
        fail(f'{args.record}: the line "{label}: ..." carries no UTC time of its recording (YYYY-MM-DDTHH:MM)')
        return
    later = sorted(re.findall(changed, body))
    if later and when.group(1) > later[0]:
        fail(f'{args.record}: the line "{label}: ..." was recorded at {when.group(1)}, after the plan may have changed the state ({later[0]}): it is not the state from before the first change, which is the one that is put back (rule V-14, revision 9)')
    if args.equals and not args.names:
        fail('--equals qualifies --names')
    if not args.names:
        return
    before = state_lines(body, args.names)
    count = re.search(r'\b([0-9]+) variables?\b', said[0])
    if listed_twice(before):
        fail(f'{args.record}: a variable is listed twice under "{args.names}: ...": the list holds each variable of the production environment once, and a second list is a state recorded a second time')
        return
    if not before or not count or int(count.group(1)) != len(before):
        fail(f'{args.record}: {len(before)} line(s) "{args.names}: <NAME> <hash>" beside the line "{label}: {said[0][:60]}", which must name that number of variables')
        return
    first = state_entries(args.record, args.names, before)
    # Revision 10: what the deploy of an arm sets or removes cannot be left as it stands, so it cannot be `unreadable`.
    in_the_way = sorted(name for name, (kind, _) in first.items() if kind == 'unreadable' and name not in UNREADABLE_KEPT
                        and (name.startswith(('RAG_', 'NEXT_PUBLIC_RAG_')) or name == 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE'))
    if in_the_way:
        fail(f'{args.record}: recorded as unreadable under "{args.names}: ...": {", ".join(in_the_way[:8])} ({len(in_the_way)} name(s)). The deploy of an arm has to set or to remove such a variable and can put back no value that it cannot read, so nothing is deployed on this recording (rule G16-11, revision 10)')
    if not args.equals:
        return
    after = state_lines(body, args.equals)
    if listed_twice(after):
        fail(f'{args.record}: a variable is listed twice under "{args.equals}: ...": one list stands, and the lines of an earlier attempt are kept behind `earlier attempt (...)` or in the operations file (rule V-14)')
        return
    last = state_entries(args.record, args.equals, after)
    differ = []
    for name in sorted(set(first) | set(last)):
        was, now = first.get(name), last.get(name)
        if was is None:
            differ.append(f'{name} (not in the first recording)')
        elif now is None:
            differ.append(f'{name} ({"unreadable, and " if was[0] == "unreadable" else ""}missing after the restore)')
        elif None in (was[0], now[0]):
            continue  # a line of another form, already reported by `state_entries`
        elif was[0] != now[0]:
            differ.append(f'{name} (readable in one list, unreadable in the other)')
        elif was[1] != now[1]:
            differ.append(f'{name} ({"another identity: it was removed, added again or edited" if was[0] == "unreadable" else "another value"})')
    if differ:
        fail(f'{args.record}: the lines "{args.equals}: ..." do not hold the names, hashes and identities of the first recording ({len(differ)} name(s) differ: {"; ".join(differ[:8])}): the deployment is not back in the state from before the first deploy (rule G16-11)')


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
    """Rule V-13 as amended: a step estimated under USD 3.00 runs without the owner; the estimate precedes the run and the actual cost follows it."""
    record = text(args.record)
    flagged = False
    usage = usage_rows(args.usage)
    if args.usage and any(not line.get('step') for line in usage):
        fail('a usage line names no step: the actual cost of each step cannot be recomputed')
    table = price_table(text(args.prices))
    for step in args.steps:
        mark = re.escape(step)
        check_listed(step, 'automatic', args.owner_steps)
        if has_line(record, r'owner-start breach ' + mark + r'\b'):
            fail(f'{args.record}: step {step} carries an owner-start breach')
        if not_run(record, step):
            if any(line.get('step') == step for line in usage):
                fail(f'{args.record}: step {step} is recorded as not run, yet the usage file holds a line for it')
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
            fail(f'step {step} needs the owner\'s yes ({why}): no line "owner started {step}: <UTC time>" (rule V-13)')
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


CHAT_STAGE_TIMEOUT_MS = 50


def cmd_term_iso(args):
    with_dictionary, empty = rows(args.l), rows(args.e)
    matches = lambda trace: (trace.get('stage_counts') or {}).get('terminology', {}).get('matches')
    if not any((matches(trace) or 0) >= 1 for trace in with_dictionary):
        fail('no request from organisation L shows a terminology match: the empty reading from E proves nothing (G10-6)')
    if not empty or any(matches(t) != 0 or (t.get('stage_status') or {}).get('terminology') != 'ok' for t in empty):
        fail('a request from organisation E shows a match, or its terminology stage did not run (G10-6)')
    if args.cold:
        # Rule G10-2, revision 5: the load time is read again from the first trace of each of the five cold requests.
        times = []
        for index in range(1, 6):
            trace = first_trace(os.path.join(args.cold, str(index)))
            took = (trace.get('stage_latency_ms') or {}).get('terminology')
            if isinstance(took, bool) or not isinstance(took, (int, float)) or (trace.get('stage_status') or {}).get('terminology') != 'ok':
                fail(f'{args.cold}/{index}: no trace with a terminology stage that ran and its duration')
            else:
                times.append(float(took))
        if len(times) == 5:
            worst = max(times)  # by nearest rank the 95th percentile of five values is the largest
            wanted = 'PASS' if worst < CHAT_STAGE_TIMEOUT_MS else 'above the chat timeout'
            said = re.match(r'^([0-9]+(?:\.[0-9]+)?) ms \(p95 of 5\)', value(args.record, 'terminology cold load') or '')
            print(f'terminology cold load: {worst:g} ms (p95 of 5); G10-2: {wanted}')
            if not said or abs(float(said.group(1)) - worst) > 0.5:
                fail(f'{args.record}: "terminology cold load" differs from the {worst:g} ms the five cold traces give')
            if not (value(args.record, 'G10-2') or '').startswith(wanted):
                fail(f'{args.record}: "G10-2" does not follow the traces, which give "{wanted}" (a wrong PASS would skip owner decision 42)')


def cmd_scorecard_files(args):
    from pathlib import Path
    from rag_eval.phase_compare import ArmComparisonSpec
    from rag_sidecar.contracts.release import RegressionPlan, RegressionRunConfig
    record = os.path.join(args.rec, 'configuration.md')
    try:
        plan = RegressionPlan.model_validate_json(Path(CONFIGS, 'scorecard-plan.json').read_text(encoding='utf-8'))
        ArmComparisonSpec.model_validate_json(Path(CONFIGS, 'scorecard-arms.json').read_text(encoding='utf-8'))
        names = ['l0-default', 'l1-production'] + (['legal-candidate'] if os.path.isfile(os.path.join(CONFIGS, 'legal-candidate.json')) else [])
        for name in names:
            RegressionRunConfig.model_validate_json(Path(CONFIGS, name + '.json').read_text(encoding='utf-8'))
    except Exception as error:  # a contract error is the failure signal
        fail(f'a scorecard file does not validate: {error}')
        return
    if [c.name for c in plan.configs] != names or plan.incumbent_config != 'l1-production':
        fail('the plan file does not hold exactly the registered configurations')
    if (plan.stage, plan.split, plan.primary_metric, plan.test_split_budget) != ('b', 'test', 'recall_at_10', 9):
        fail('the plan file does not hold the registered stage, split, metric and budget (G15-7)')
    for config in plan.configs:
        on_disk = json.loads(Path(CONFIGS, config.name + '.json').read_text(encoding='utf-8'))
        if config.env != on_disk['env'] or dict(config.overrides) != on_disk['overrides']:
            fail(f'the plan file and {config.name}.json differ')
    if value(record, 'scorecard plan canonical sha256') != plan.canonical_sha256():
        fail('the recorded canonical hash differs from the plan file')


def not_run_state(record, arm):
    """The registered not-run state of an arm's read of the real set (G16-8): `failed`, `cap`, `owner decision 32`, or None when it ran."""
    found = re.findall(r'^(?:[-*] )?`?read ' + re.escape(arm) + r'\.real: not run \((failed|cap|owner decision 32)\)', text(record), re.M)
    return found[-1] if found else None


def set_state(record, arm, name):
    """The registered not-run state of an arm's read of one sealed set (`real`, `golden-test` or `probe-s`), or None."""
    found = re.findall(r'^(?:[-*] )?`?read ' + re.escape(arm) + r'\.' + re.escape(name) + r': not run \((failed|cap|owner decision 32)\)', text(record), re.M)
    return found[-1] if found else None


def real_reads(record, arm):
    """True when the record registers the arm's read of the real set as not run (G16-8)."""
    return not_run_state(record, arm) is not None


def recorded_by_runs(record, label, marker='scorecard runs recorded'):
    """A record line as plan 10-21 committed it: read from the first commit that holds the closing line of the run part."""
    code, out = git('log', '--reverse', '--format=%H', '-S' + marker, '--', record)
    commit = out.splitlines()[0] if code == 0 and out else None
    code, body = git('show', f'{commit}:{record}') if commit else (1, '')
    found = re.findall(r'^(?:[-*] )?`?' + re.escape(label) + r': (.*?)`?\s*$', body if code == 0 else '', re.M)
    if not found:
        fail(f'{record}: no commit of the run part ("{marker}") holds the line "{label}: ..."')
        return None
    return found[-1]


def manifest_files(priv):
    """Lines `<sha256>  <path under the private directory>` of the scorecard's MANIFEST.sha256."""
    listed = {}
    for line in text(os.path.join(priv, 'scorecard', 'MANIFEST.sha256')).splitlines():
        parts = line.split(None, 1)
        if len(parts) == 2:
            listed[os.path.normpath(parts[1].strip().lstrip('*'))] = parts[0]
    return listed


def scorecard_arms(rec, configs=CONFIGS):
    conf = text(os.path.join(rec, 'configuration.md'))
    arms = [] if 'Reference A: not servable on this corpus' in conf else ['l0-default']
    arms.append('l1-production')
    if os.path.isfile(os.path.join(configs, 'legal-candidate.json')):
        arms.append('legal-candidate')
    return arms, conf


def cmd_scorecard_runs(args):
    from datetime import datetime
    from pathlib import Path
    from rag_eval.config_files import load_gate_population
    from rag_eval.metrics import report_gate_items
    from rag_eval.regression import read_ledger
    from rag_sidecar.contracts.report import EvalReport
    record = os.path.join(args.rec, 'scorecard.md')
    arms, conf = scorecard_arms(args.rec, args.configs)
    plan_hash = sha(GATES)
    mine = [line for line in read_ledger(Path(args.ledger)) if line.plan_sha256 == plan_hash]
    names = [line.config_name for line in mine]
    if len(names) != len(set(names)) or len(mine) > 9 or not all(l.registered and l.golden_set == 'private' for l in mine):
        fail('the ledger lines of this plan hash are repeated, more than nine, unregistered or not private (G16-8)')
    registration = last_commit(*registered_paths())
    population = load_gate_population(Path(CONFIGS, 'gate-population.legal.json'))[0]
    sealed = count_lines(os.path.join(args.priv, 'real/golden.jsonl'))
    sealed_gated = integer(os.path.join(args.rec, 'real-set.md'), 'gated items')
    prompt = EMPTY
    if value(os.path.join(args.rec, 'configuration.md'), 'legal prompt in the candidate', need=False) == 'yes':
        prompt = value(os.path.join(args.rec, 'prompt-arm.md'), 'legal prompt sha256')
    for arm in arms:
        line = next((l for l in mine if l.config_name == arm + '.real'), None)
        state = not_run_state(record, arm)
        if state in ('owner decision 32', 'cap'):
            # Nothing of a sealed set is sent for such an arm, so no read is spent and no ledger line exists (G16-8).
            if line is not None:
                fail(f'{arm}: recorded "not run ({state})", yet the ledger holds a line for its read of the real set: a read was started')
            if state == 'owner decision 32' and not re.search(r'^(?:[-*] )?`?egress E-[0-9]+: not allowed', text(record), re.M):
                fail(f'{arm}: recorded "not run (owner decision 32)" although no vendor row is recorded as not allowed')
            continue
        if line is None:
            fail(f'{arm}: no ledger line for its read of the real set')
            continue
        if state == 'failed':
            continue
        run_dir = os.path.join(args.priv, 'scorecard', arm)
        check_run(arm, run_dir, sealed, prompt if arm == 'legal-candidate' else EMPTY, order_paths=[])
        try:
            manifest = json.loads(Path(run_dir, 'run.json').read_text(encoding='utf-8'))
        except Exception as error:
            fail(f'{arm}: run.json cannot be read ({error})')
            continue
        if not is_ancestor(registration, manifest.get('git_sha')):
            fail(f'{arm}: the run started before the registration commit')
        moment = lambda stamp: datetime.fromisoformat(str(stamp).replace('Z', '+00:00'))
        try:
            if moment(line.used_at) >= moment(manifest['created_at']):
                fail(f'{arm}: the ledger line is not earlier than its run (G16-8)')
        except (KeyError, ValueError, TypeError) as error:
            fail(f'{arm}: the time of the ledger line or of the run cannot be read ({error})')
        try:
            report = EvalReport.model_validate_json(Path(run_dir, 'real', 'report.json').read_bytes())
        except Exception as error:
            fail(f'{arm}: real/report.json cannot be read as a report ({str(error)[:160]})')
            continue
        gated = len(report_gate_items(report.items, report.golden_filter.gate_split, 'real', population))
        if report.gate_population != 'real' or gated != sealed_gated:
            fail(f'{arm}: {gated} gated items on population {report.gate_population}; the sealed gated count is {sealed_gated} (G16-3)')
    # Revision 5 (G16-8): a read that was never started has no ledger line, for every sealed set; a read that started has one.
    public_runs = value(record, 'public kind runs', need=False) or ''
    # Revision 7 (G15-9, G16-7): without a candidate there is no legal stack to read against the references, so the
    # public-test probe is not run and no read of probe S is spent; with a candidate that reading does not exist.
    if 'legal-candidate' not in arms and public_runs.startswith(('scored', 'not run (failed)')):
        fail('without a candidate the public-test probe is not run: the line reads "public kind runs: not run (no candidate)" (or "(cap)", "(owner decision 32)" when that stood first), and no read of probe S is spent (G15-9, G16-7)')
    if 'legal-candidate' in arms and public_runs == 'not run (no candidate)':
        fail('"public kind runs: not run (no candidate)" stands although configs/legal-candidate.json exists')
    for arm in arms:
        for name in ('golden-test', 'probe-s'):
            line = next((l for l in mine if l.config_name == f'{arm}.{name}'), None)
            never = set_state(record, arm, name) in ('cap', 'owner decision 32') or not_run_state(record, arm) in ('cap', 'owner decision 32')
            if name == 'probe-s':
                never = never or public_runs in ('not run (cap)', 'not run (owner decision 32)', 'not run (no candidate)')
            if never and line is not None:
                fail(f'{arm}: the ledger holds a line for its read of {name}, which the record says was never started: a read is counted only when it is spent (G16-8)')
            if not never and line is None:
                fail(f'{arm}: no ledger line for its read of {name}, and no line "read {arm}.{name}: not run (cap)" or "(owner decision 32)"')
    allowed = {f'{arm}.{name}' for arm in arms for name in ('real', 'golden-test', 'probe-s')}
    if set(names) - allowed:
        fail(f'the ledger holds a line of this plan hash for {sorted(set(names) - allowed)[0]}, which is no read of a registered arm')


def public_queries(priv, rec, public_ids=None):
    """Rule G16-7, revision 5: the public-test queries of probe S, fixed before the first call and tied to the registered identifier list.

    `public/test/query-ids.json` holds `queries` (the identifiers scored) and `dropped_short` (those the query rule G7-3
    drops); together they are exactly the EUR-Lex-Sum identifiers the registered list fetched as `test`."""
    path = os.path.join(priv, 'public', 'test', 'query-ids.json')
    try:
        listed = json.loads(text(path) or '{}')
    except ValueError:
        listed = {}
    queries = {str(one) for one in (listed.get('queries') if isinstance(listed, dict) else None) or []}
    dropped = {str(one) for one in (listed.get('dropped_short') if isinstance(listed, dict) else None) or []}
    ids = public_ids or os.path.join(priv, 'corpus', 'work', 'public-ids.json')
    try:
        registered = {str(entry.get('key')) for entry in json.loads(text(ids) or '[]') if entry.get('set') == 'eurlex-sum' and entry.get('fetched_part') == 'test'}
    except (ValueError, AttributeError):
        registered = set()
    if value(os.path.join(rec, 'resources.md'), 'public-ids.json sha256') != sha(ids):
        fail(f'{ids} is not the identifier list the register records ("public-ids.json sha256")')
    if not queries or queries & dropped or queries | dropped != registered:
        fail(f'{path}: {len(queries)} queries and {len(dropped)} dropped ones are not exactly the {len(registered)} registered public-test identifiers of probe S (G16-7)')
    return queries


def public_reading(priv, arms, queries=None):
    """Rule G16-7 by the common definitions of 10-GATES.md: per query the doc@10 hit of the legal stack minus that of a gating
    reference's stack, mean over the queries, 95% interval by paired bootstrap (10,000 resamples of the query indices,
    percentile bounds, `random.Random(20261128)` started anew for each reference, references in the order A, B).
    `shown worse` when the upper bound is below 0 against any gating reference; otherwise `not shown worse`."""
    import random
    def hits(arm):
        path = os.path.join(priv, 'public', 'test', 'rankings', arm + '.jsonl')
        found = {str(line.get('query_id')): line.get('hit_at_10') for line in rows(path)}
        if not found or any(hit not in (0, 1) or isinstance(hit, bool) for hit in found.values()):
            fail(f'{path}: no ranking line, or a `hit_at_10` that is not 0 or 1')
        if queries is not None and set(found) != queries:
            fail(f'{path}: holds {len(found)} queries, the public-test part has {len(queries)}: a ranking that stopped part-way is not scored (G16-7)')
        return found
    legal, worse = hits(arms[-1]), False
    for reference in arms[:-1]:
        other = hits(reference)
        if set(other) != set(legal):
            fail(f'the public-test rankings of {reference} and {arms[-1]} do not hold the same queries')
            continue
        diffs = [legal[query] - other[query] for query in sorted(legal)]
        generator, count, means = random.Random(20261128), len(diffs), []
        for _ in range(10000):
            means.append(sum(diffs[generator.randrange(count)] for _ in range(count)) / count)
        means.sort()
        # The percentile indices of the repository's own interval (`ceil(n * q) - 1`): 249 and 9749 of the 10,000 sorted means.
        low, high = means[249], means[9749]
        print(f'public kind, {arms[-1]} minus {reference}: mean {sum(diffs) / count:.4f}, 95% interval [{low:.4f}, {high:.4f}] over {count} queries')
        worse = worse or high < 0
    return 'shown worse' if worse else 'not shown worse'


def cmd_public_kind(args):
    """Prints the public-kind reading of rule G16-7 from the public-test rankings; the record line of plan 10-23 must equal it."""
    arms, _ = scorecard_arms(args.rec, args.configs)
    if 'legal-candidate' not in arms:
        fail('without a candidate there is no public-kind reading to compute (G15-9)')
        return
    queries = public_queries(args.priv, args.rec, args.public_ids)
    print(f'public-test queries: {len(queries)}')
    print('public kind (probe S, derived, retriever stack only): ' + public_reading(args.priv, arms, queries))


def cmd_verdict(args):
    record = os.path.join(args.rec, 'scorecard.md')
    arms, _ = scorecard_arms(args.rec, args.configs)
    verdict = value(record, 'verdict') or ''
    # T-10-103: the files the verdict reads are the ones plan 10-21 listed, hashed and pushed.
    manifest_path = os.path.join(args.priv, 'scorecard', 'MANIFEST.sha256')
    listed = manifest_files(args.priv)
    nothing_ran = all(not_run_state(record, arm) in ('cap', 'owner decision 32') for arm in arms)
    if recorded_by_runs(record, 'scorecard reports manifest sha256') != sha(manifest_path) or (not listed and not nothing_ran):
        fail('MANIFEST.sha256 is not the manifest whose hash plan 10-21 committed, or it is empty although an arm ran')
    for rel, digest in sorted(listed.items()):
        if sha(os.path.join(args.priv, rel)) != digest:
            fail(f'{rel} differs from its manifest line')
    for arm in arms:
        if not real_reads(record, arm) and os.path.normpath(f'scorecard/{arm}/real/report.json') not in listed:
            fail(f'{arm}: its real-set report is not listed in the manifest')
    # G16-7: the public-kind line follows what plan 10-21 recorded about the public-test runs, and a scored kind is recomputed.
    runs = recorded_by_runs(record, 'public kind runs') or ''
    public = value(record, 'public kind (probe S, derived, retriever stack only)') or ''
    if runs == 'scored':
        for arm in arms:
            if os.path.normpath(f'public/test/rankings/{arm}.jsonl') not in listed:
                fail(f'the public kind is scored, yet the manifest does not list the public-test ranking of {arm}')
        queries = public_queries(args.priv, args.rec, args.public_ids)
        if integer(record, 'public-test queries') != len(queries):
            fail('"public-test queries" differs from the registered public-test queries of probe S')
        wanted = public_reading(args.priv, arms, queries) if 'legal-candidate' in arms and not FAILS else None
        if 'legal-candidate' in arms and public != wanted:
            fail(f'public kind line "{public}" does not follow the public-test rankings, which give "{wanted}" (G16-7)')
    elif runs in ('not run (cap)', 'not run (failed)', 'not run (owner decision 32)', 'not run (no candidate)'):
        if runs == 'not run (no candidate)' and 'legal-candidate' in arms:
            fail('plan 10-21 recorded "public kind runs: not run (no candidate)" although configs/legal-candidate.json exists')
        if public != runs:
            fail(f'plan 10-21 recorded "public kind runs: {runs}", so the public kind line must read "{runs}", not "{public}" (G16-7)')
    else:
        fail(f'"public kind runs: {runs}" is none of the registered states')
    if 'legal-candidate' not in arms:
        if not verdict.startswith('no_gain'):
            fail('without a candidate the verdict is no_gain (G15-9)')
        return
    reads_done = not any(real_reads(record, arm) for arm in arms)
    passed = reads_done
    labels = {'l0-default': 'A', 'l1-production': 'B'}
    for arm in arms[:-1]:
        path = os.path.join(args.priv, 'ship', f'ship-check-{arm}.json')
        line = value(record, f'ship check vs reference {labels[arm]}', need=reads_done) or ''
        if not reads_done:
            continue
        try:
            with open(path, encoding='utf-8') as handle:
                result = json.load(handle)
        except (OSError, ValueError):
            fail(f'no ship-check result file for reference {labels[arm]}: {path} (G16-5)')
            passed = False
            continue
        if (result.get('gate_population'), result.get('target_metric'), result.get('seed'), result.get('resamples')) != ('real', 'recall_at_10', 20261128, 10000):
            fail(f'{path}: population, target, seed or resamples differ from the registered values (G16-5)')
        if result.get('baseline_hash') != sha(os.path.join(args.priv, 'scorecard', arm, 'real/report.json')) or result.get('candidate_hash') != sha(os.path.join(args.priv, 'scorecard/legal-candidate/real/report.json')):
            fail(f'{path}: was not computed from the reports of the registered runs (G16-2)')
        if (line == 'pass') != (result.get('passed') is True) or (line.startswith('fail (') != (result.get('passed') is False)):
            fail(f'the record line for reference {labels[arm]} does not follow the result file')
        passed = passed and result.get('passed') is True
    if labels.get(arms[0]) != 'A' and (value(record, 'ship check vs reference A', need=False) or '') not in ('', 'not read (not servable)'):
        fail('reference A is recorded as not servable, yet a verdict read against it is recorded')
    better = passed and public == 'not shown worse'
    if verdict.startswith('better') != better or not (verdict.startswith('better') or verdict.startswith('no_gain')):
        fail(f'verdict "{verdict}" does not follow rule G16-6: every gating read passed is {passed}, public kind reads "{public}"')


def arm_env(name):
    with open(os.path.join(CONFIGS, name if name.endswith('.json') else name + '.json'), encoding='utf-8') as handle:
        return json.load(handle)['env']


def cmd_candidate(args):
    """Rules G15-1 and G15-2 (revision 5): the candidate file holds the DEV reference plus the switches of exactly the
    candidates their gate selected, the owner accepted and whose vendors the owner allows for live questions.

    Configuration record: one line `decision 32 (ii) <row id>: yes|no` per row of the egress register, and one line per
    candidate, `candidate <id> | <record file> | <reading label> | <arm file or none> | <base file or none> | <vendor rows or none> | accept|decline|not asked`.
    A candidate is selected when the line `<reading label>: ...` of its record starts with `kept`; the row `leader` is
    selected when that line names its arm file."""
    record = os.path.join(args.rec, 'configuration.md')
    body = text(record)
    rows_ = sorted({line[2:6] for line in text(os.path.join(args.rec, 'egress.md')).splitlines() if re.match(r'^\| E-[0-9]{2} \|', line)})
    live = {}
    for row in rows_:
        found = re.findall(LINE + r'decision 32 \(ii\) ' + re.escape(row) + r': (yes|no)\b', body, re.M)
        if not found:
            fail(f'{record}: no line "decision 32 (ii) {row}: yes" or "no": the egress register is not closed (G15-2)')
        live[row] = found[-1] if found else 'no'
    if not rows_:
        fail('the egress register holds no vendor row')
    lines = re.findall(LINE + r'candidate ([a-z0-9-]+) \| ([^|]+?) \| ([^|]+?) \| ([^|]+?) \| ([^|]+?) \| ([^|]+?) \| (accept|decline|not asked)`?\s*$', body, re.M)
    if not any(one[0] == 'leader' for one in lines):
        fail(f'{record}: no line "candidate leader | ..."')
    try:
        expected, chosen = dict(arm_env('l2-v2-dense')), []
        for name, where, label, arm, base, vendors, answer in lines:
            reading = value(os.path.join(args.rec, where), label, need=False) or ''
            # Revision 6: the leader's record line names the arm with or without `.json`; both sides are read without it.
            bare = lambda word: word[:-5] if word.endswith('.json') else word
            selected = [bare(word) for word in reading.split()[0:1]] == [bare(arm)] if name == 'leader' else reading.startswith('kept')
            needs = [] if vendors == 'none' else [one.strip() for one in vendors.split(',')]
            if not selected or answer != 'accept' or any(live.get(row) != 'yes' for row in needs):
                continue
            if name == 'leader' and arm == base:
                continue  # the leader is the DEV reference itself: rule G8-11 selected no arm
            if arm != 'none':
                under = arm_env(base) if base != 'none' else {}
                expected.update({key: val for key, val in arm_env(arm).items() if under.get(key) != val})
            chosen.append(name)  # a candidate without an arm file (the prompt) adds no switch and still makes a candidate file
    except (OSError, ValueError, KeyError) as error:
        fail(f'a candidate line names an arm file or a base file that cannot be read ({error})')
        return
    print(f'candidates in the legal configuration: {", ".join(chosen) or "none"}')
    # Revision 6 (G15-1): the line the scorecard reads for the prompt of the candidate's deployment and for the prompt
    # digest of its traces follows the owner's acceptance, never the gate reading alone.
    prompt_line = value(record, 'legal prompt in the candidate', need=False)
    wanted = 'yes' if 'prompt' in chosen else 'no'
    if prompt_line != wanted:
        fail(f'{record}: the line "legal prompt in the candidate" reads {prompt_line!r}; the candidate lines give "{wanted}" (the prompt is in the candidate only when its gate kept it and the owner accepted it; G15-1)')
    path = os.path.join(CONFIGS, 'legal-candidate.json')
    none = value(record, 'legal candidate', need=False) or ''
    if not chosen:
        if os.path.isfile(path) or not none.startswith('none'):
            fail('no candidate is selected, accepted and allowed, so the record reads "legal candidate: none (...)" and no candidate file exists (G15-9)')
        return
    try:
        found = arm_env('legal-candidate')
    except (OSError, ValueError, KeyError):
        fail('the candidate file is missing or cannot be read')
        return
    if found != expected:
        odd = sorted(key for key in set(found) | set(expected) if found.get(key) != expected.get(key))
        fail(f'configs/legal-candidate.json differs from the file rebuilt from the selected, accepted and allowed candidates in {len(odd)} switch(es), e.g. {odd[0]} (G15-1, G15-2)')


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


def cmd_tiers(args):
    """Rule G5-8, recomputed from the manifest, the never-TRAIN marks, the public lists and the saved Tier C draw."""
    manifest = csv_rows(args.manifest)
    marked = {mark['group_id'] for mark in (json.loads(text(args.overlap) or '{}')).get('marks') or []}
    listed = {entry['key'] for entry in json.loads(text(args.public) or '[]')}
    train_a = {row['group_id'] for row in manifest if row.get('tier') == 'A' and row.get('split') == 'train'} - marked
    try:
        draw = json.loads(text(args.draw) or '[]')
    except ValueError:
        draw = []
    in_manifest = {row['source_key'] for row in manifest if row.get('tier') == 'C'}
    problems = []
    if len(train_a) < 3:
        problems.append(f'{len(train_a)} Tier A groups in TRAIN outside the public lists, at least 3 needed')
    if len(draw) != 40 or len(set(draw)) != 40:
        problems.append(f'the saved draw holds {len(set(draw))} distinct identifiers, 40 expected')
    if any(not CELEX.match(str(key)) or key in listed for key in draw):
        problems.append('a drawn Tier C identifier is on a public list or is not a sector-3 CELEX number')
    if not any(key in in_manifest for key in draw):
        problems.append('no drawn Tier C identifier is a Tier C row of the manifest')
    if integer(args.record, 'Tier A groups in TRAIN outside the public lists') != len(train_a):
        fail('"Tier A groups in TRAIN outside the public lists" differs from the manifest')
    if integer(args.record, 'random Tier C acts in the manifest') != sum(1 for key in draw if key in in_manifest):
        fail('"random Tier C acts in the manifest" differs from the manifest and the saved draw')
    reading_agrees(args.record, 'G5-8', problems)


def cmd_exp1_subset(args):
    """Rule G5-9: every group of the first experiment's chunk subset and behind its questions is TRAIN and carries no never-TRAIN mark."""
    splits = {row['group_id']: row.get('split') for row in csv_rows(args.manifest)}
    marked = {mark['group_id'] for mark in (json.loads(text(args.overlap) or '{}')).get('marks') or []}
    chunks, questions = rows(args.subset), rows(args.questions) if args.questions else []
    groups = {chunk.get('group_id') for chunk in chunks}
    asked = {group for question in questions for group in question.get('group_ids') or []}
    if not chunks or (args.questions and not asked):
        fail('the subset or the question file names no group')
    bad = sorted(str(group) for group in groups | asked if splits.get(group) != 'train' or group in marked)
    if bad:
        fail(f'{len(bad)} group(s) of the subset or behind a question are not TRAIN or carry a never-TRAIN mark (G5-9), e.g. {bad[0]}')
    if integer(args.record, 'subset groups') != len(groups):
        fail('"subset groups" differs from the subset file')
    print(f'subset groups: {len(groups)}; groups behind questions: {len(asked)}; all TRAIN, none marked')


CAUSES = ('wrong version', 'reference not matched', 'unit split', 'not retrieved at 50', 'retrieved below 10', 'other')
CAPABILITY = {'A': 'unit split', 'B': 'wrong version', 'C': 'reference not matched'}


def cause_of(miss):
    """Rule G4-7: the registered order, first match wins."""
    rank = miss.get('gold_rank')
    if miss.get('wrong_version_in_top10') is True:
        return CAUSES[0]
    if miss.get('norm_reference') is True:
        return CAUSES[1]
    if miss.get('quote_in_single_chunk') is False:
        return CAUSES[2]
    if rank is None or rank > 50:
        return CAUSES[3]
    if rank > 10:
        return CAUSES[4]
    return CAUSES[5]


def cmd_miss_causes(args):
    """Rules G4-7 and G4-8, recomputed from the arm-0 ranks and the per-miss facts the scripts saved."""
    ranks = {str(line.get('item_id')): line for line in rows(args.ranks)}
    misses = {str(line.get('item_id')): line for line in rows(args.misses)}
    expected = {item for item, line in ranks.items() if line.get('answerable') is not False and (line.get('gold_rank') is None or line['gold_rank'] > 10)}
    if not ranks or expected != set(misses):
        fail(f'the miss file holds {len(misses)} items, the arm-0 ranks give {len(expected)} misses at rank 10 (G4-7)')
    counts, by_type = {name: 0 for name in CAUSES}, {}
    for item, miss in misses.items():
        cause = cause_of(dict(miss, gold_rank=(ranks.get(item) or miss).get('gold_rank')))
        if miss.get('cause') != cause:
            fail(f'item {item}: cause "{miss.get("cause")}" recorded, the registered order gives "{cause}" (G4-7)')
        counts[cause] += 1
        by_type.setdefault(miss.get('type'), {}).setdefault(cause, 0)
        by_type[miss.get('type')][cause] += 1
    if integer(args.record, 'arm-0 misses at rank 10') != len(misses) or sum(counts.values()) != len(misses):
        fail('"arm-0 misses at rank 10" differs from the miss file, or the causes do not add up to it')
    for name in CAUSES:
        if integer(args.record, 'cause ' + name) != counts[name]:
            fail(f'"cause {name}" differs from the recomputed count {counts[name]}')
    for letter, name in CAPABILITY.items():
        share = counts[name] / len(misses) if misses else 0.0
        typed = any(found.get(name, 0) / sum(found.values()) >= 0.30 for found in by_type.values())
        wanted = 'confirmed' if misses and (share >= 0.10 or typed) else 'not confirmed by the baseline'
        if (value(args.record, 'capability ' + letter) or '').split(' (')[0].strip() != wanted:
            fail(f'"capability {letter}" does not follow rule G4-8, which gives "{wanted}"')


def cmd_attributes(args):
    """Rule G6-11: every definition and every import row validates against the repository's own contracts."""
    from rag_sidecar.contracts.templated import AttributeDefinition, AttributeImportRow, AttributeSchema
    invalid = 0
    try:
        schema = AttributeSchema(definitions=[AttributeDefinition.model_validate(one) for one in json.loads(text(args.schema) or '[]')])
    except Exception as error:  # a contract error is the failure signal
        fail(f'the attribute schema does not validate: {str(error)[:200]}')
        return
    keys = {definition.key for definition in schema.definitions}
    lines = rows(args.rows)
    for line in lines:
        try:
            row = AttributeImportRow.model_validate(line)
            invalid += 0 if set(row.attributes) <= keys else 1
        except Exception:
            invalid += 1
    print(f'attribute definitions: {len(keys)}; attribute rows: {len(lines)}; attribute rows invalid: {invalid}')
    if len(keys) != args.definitions or not lines:
        fail(f'{len(keys)} definitions and {len(lines)} rows: {args.definitions} definitions and at least one row are needed')
    if invalid or integer(args.record, 'attribute rows invalid') != invalid:
        fail(f'{invalid} rows do not validate against the contract or name a key outside the schema, or the record line differs')
    # Rule G6-11 (D-30): every manifest source_key has exactly one row, and that row carries a doc_key.
    wanted = {row['source_key'] for row in csv_rows(args.manifest)}
    seen = {}
    for line in lines:
        if isinstance(line, dict):
            seen.setdefault(line.get('source_key'), []).append(line)
    doubled = sorted(str(key) for key, found in seen.items() if len(found) > 1)
    missing = sorted(wanted - set(seen))
    extra = sorted(str(key) for key in set(seen) - wanted)
    keyless = sorted(str(key) for key, found in seen.items() if any(not str((one.get('attributes') or {}).get('doc_key') or '').strip() for one in found))
    if not wanted or doubled or missing or extra or keyless:
        fail(f'manifest source keys: {len(wanted)}; without a row: {len(missing)}; with two rows: {len(doubled)}; rows outside the manifest: {len(extra)}; rows without a doc_key: {len(keyless)} (G6-11)')
    if integer(args.record, 'attribute rows') != len(wanted):
        fail('"attribute rows" differs from the number of distinct manifest source keys')


def cmd_chunking_status(args):
    """Rule G11-2 and T-10-91: `create` left every active profile as it was and listed the candidate as not active."""
    active = lambda body: sorted(re.findall(r'doc type (\S+): active (\S+)', body))
    before, after = text(args.before), text(args.after)
    if not active(before) or active(before) != active(after):
        fail('the active profile of a doc type differs between the two status outputs, or no doc type is listed')
    state = re.findall(r'profile ' + re.escape(args.profile) + r' status=(\S+)', after)
    if 'active' in state or len(state) > 1 or (not state and not args.allow_missing):
        fail(f'profile {args.profile} is not listed exactly once as not active after create')
    if re.search(r'profile ' + re.escape(args.profile) + r' status=', before):
        fail(f'profile {args.profile} already existed before create')


def cmd_profile_served(args):
    """Rules G8-3 and G11-2: which chunking profile the candidates of a run belong to, from the saved registered read query; decides the structure reading."""
    names = sorted(n[:-len('.request.json')] for n in (os.listdir(args.query_dir) if os.path.isdir(args.query_dir) else []) if n.endswith('.request.json'))
    profiles, asked, digest = {}, set(), hashlib.sha256()
    for name in names:
        request, response = os.path.join(args.query_dir, name + '.request.json'), os.path.join(args.query_dir, name + '.response.json')
        found, got = sql_rows('chunk-profiles', request, response)
        batch = set(re.findall(UUID, found.get('ids', '')))
        asked |= batch
        for row in got:
            chunk = str(row.get('chunk_id')).lower()
            if chunk not in batch:
                fail(f'{response}: a returned row is not among the chunk ids its request asked for')
            profiles[chunk] = row.get('chunking_profile_id')
        digest.update((sha(request) + sha(response)).encode())
    wanted = set(run_candidates(args.run))
    traces = rows(os.path.join(args.run, 'traces.jsonl'))
    if not names or not wanted or wanted - asked:
        fail(f'{len(wanted - asked)} of {len(wanted)} candidate chunk ids of the run were not asked by the saved read queries (or the run has no candidate)')
        return
    if value(args.record, args.sha_label) != digest.hexdigest():
        fail(f'the saved read queries are not the files recorded as "{args.sha_label}" (the SHA-256 over the hashes of every request and response file, in name order)')
    total = other = gone = 0
    for trace in traces:
        for candidate in trace.get('candidates') or []:
            total += 1
            found = profiles.get(str(candidate.get('chunk_id')).lower())
            gone += 1 if found is None else 0
            other += 1 if found is not None and found != args.profile else 0
    first = [profiles.get(str(c.get('chunk_id')).lower()) for c in (traces[0].get('candidates') or [])] if traces else []
    differs = True
    if args.base:
        base = first_trace(args.base).get('retrieval_config_hash')
        differs = bool(base) and first_trace(args.run).get('retrieval_config_hash') not in (None, base)
    # A candidate the table no longer holds cannot be shown to belong to the profile: it counts against the served reading (G11-2).
    served = bool(first) and all(found == args.profile for found in first) and other == 0 and gone == 0 and differs
    print(f'candidates of profile {args.profile}: {total - other - gone} of {total}; of another profile: {other}; no longer in the table: {gone}; first trace: {sum(1 for f in first if f == args.profile)} of {len(first)}; override reached retrieval: {differs}')
    reading = value(args.record, args.label) or ''
    if served and reading not in ('kept', 'not kept'):
        fail(f'the run was served from profile {args.profile}, so "{args.label}" must read kept or not kept, not "{reading}"')
    if not served and reading != 'not run (profile not servable per request)':
        fail(f'the run was not served from profile {args.profile} alone, so "{args.label}" must read "not run (profile not servable per request)", not "{reading}"')
    if integer(args.record, 'candidates of another profile in the structure run') != other:
        fail('"candidates of another profile in the structure run" differs from the recomputed count')
    if integer(args.record, 'candidates missing from the profile query') != gone:
        fail('"candidates missing from the profile query" differs from the recomputed count')


def cmd_prompt_subset(args):
    """Rules G13-3 and G13-6: the registered subset is 100 items (75 answerable, 25 no-answer) unless it was cut to the cap, share kept."""
    items = rows(args.file)
    refusals = sum(1 for item in items if item.get('answerable') is False)
    if integer(args.record, 'subset items') != len(items) or value(args.record, 'subset sha256') != sha(args.file):
        fail('"subset items" or "subset sha256" differs from the subset file')
    cut = value(args.record, 'subset cut to the cap', need=False)
    if len(items) == args.size:
        if refusals != args.no_answer or cut is not None:
            fail(f'a full subset holds {args.no_answer} no-answer items and carries no cut line; found {refusals}')
    elif not 0 < len(items) < args.size or cut is None or not cut.startswith(f'{len(items)} of {args.size}') or abs(refusals * args.size - args.no_answer * len(items)) > args.size:
        fail(f'{len(items)} items: a subset that is not {args.size} needs the line "subset cut to the cap: <n> of {args.size}" and the registered share of no-answer items (G13-6)')


def cmd_review_route(args):
    """Rule G14-2: the route check of the review station is one evidence search that returned a passage, read from the station's own log entry.

    The application logs `console.log('[Review] search', { expert, item, count })`; with a real account id Node prints the
    object over several lines, so the entry is read through its closing brace (the one-line form is read too)."""
    body = text(args.log)
    counts = re.findall(r'\[Review\] search \{[^{}]*?\bcount: ([0-9]+)[^{}]*?\}', body, re.S)
    if not counts or int(counts[-1]) < 1:
        fail(f'{args.log}: no "[Review] search" entry with a count of at least 1: the evidence search of the station did not return a passage')
    elif integer(args.record, 'review route check: evidence search passages') != int(counts[-1]):
        fail('"review route check: evidence search passages" differs from the station log entry')
    if re.search(r'(?i)(sk-|eyJ|service_role|secret)', body):
        fail(f'{args.log}: holds something that looks like a key; only the "[Review] search" entry belongs in it')


REVIEW_SIZES = {'1': 150, '2': 250}
DEPRECATED_SIZE = 50


def review_key(canonical, note):
    """The key of a built set in the review pack: the first 16 hexadecimal characters of the SHA-256 of `<canonical>|<note>` of its build row."""
    return hashlib.sha256(f'{canonical}|{note}'.encode('utf-8')).hexdigest()[:16]


def build_keys(directory, prefixes):
    keys = {}
    names = sorted(n for n in (os.listdir(directory) if os.path.isdir(directory) else []) if n.endswith('.csv') and 'candidates' not in n and n.startswith(prefixes))
    for name in names:
        for row in term_rows(os.path.join(directory, name))[1:]:
            if len(row) >= 7:
                keys.setdefault(review_key(row[0], row[6]), set()).add(name)
    return names, keys


def cmd_term_review(args):
    """Rule G6-8: every sampled row is marked by the reviewer; the reading of each source is computed from the returned marks."""
    record = args.record
    lines = {n: value(record, f'source {n} reviewed') or '' for n in '123'}
    if (value(record, 'G6-8', need=False) or '').startswith('not met: no reviewer'):
        if any(line == 'importable' for line in lines.values()):
            fail('without a reviewer no source is importable (G6-8)')
        return
    pack = csv_rows(args.pack)
    if value(record, 'review pack sha256') != sha(args.pack):
        fail('the review pack is not the file recorded as "review pack sha256" before the hand-off')
    try:
        marks = review_marks(args.returned)
    except OSError:
        marks = {}
        fail('missing file: ' + args.returned)
    unmarked = [row for row in pack if row.get('review_key') not in marks]
    if not pack or unmarked:
        fail(f'{len(unmarked)} of {len(pack)} sampled rows carry no mark of the reviewer (G6-8: every sampled row is read)')
    # The sets as plan 10-09 built them (a hashed copy): the pack samples only built sets, and the sample sizes follow these files, not a typed count.
    before_names, before = build_keys(args.before_dir, ('s1', 's2'))
    for name in before_names:
        if f'build file sha256: {name} {sha(os.path.join(args.before_dir, name))}' not in text(args.build_record or record):
            fail(f'{name}: the copy of the build before the review is not the file plan 10-09 recorded ("build file sha256: {name} <hash>")')
    built = {source: sum(1 for names in before.values() if any(n.startswith('s' + source) for n in names)) for source in '12'}
    strata = {}
    for row in pack:
        key = (row.get('source'), row.get('round') or '1', row.get('stratum'))
        seen = strata.setdefault(key, [0, 0])
        seen[0] += 1
        seen[1] += 1 if marks.get(row.get('review_key')) == 'reject' else 0
        if row.get('source') in ('1', '2') and not any(n.startswith('s' + row['source']) for n in before.get(row.get('review_key'), ())):
            fail(f'a sampled row of source {row.get("source")} is not a set of the build before the review (its review key matches no build row)')
    for (source, rnd, stratum), (size, rejected) in sorted(strata.items(), key=str):
        print(f'source {source} round {rnd} stratum {stratum}: {rejected} of {size} rejected')
    approved = sum(1 for row in (csv_rows(args.table) if args.table else []) if row.get('mark') in ('approve', 'added'))
    deprecated = re.search(LINE + r'decision 35: \(a\)', text(args.decision_file), re.M) is not None
    over = lambda seen: seen[1] * 10 > seen[0]
    narrowed = set()
    for source in ('1', '2'):
        if source == '2' and lines[source].startswith(('not used (owner decision 34)', 'not used (resource not admitted)')):
            if any(key[0] == '2' for key in strata):
                fail('IATE is recorded as not used, yet the pack samples it')
            continue
        first = {key[2]: seen for key, seen in strata.items() if key[0] == source and key[1] == '1'}
        again = {key[2]: seen for key, seen in strata.items() if key[0] == source and key[1] == '2'}
        size = len({row.get('review_key') for row in pack if row.get('source') == source and (row.get('round') or '1') == '1'})
        wanted = min(REVIEW_SIZES[source] + (DEPRECATED_SIZE if source == '2' and deprecated else 0), built[source])
        if size < wanted:
            fail(f'source {source}: {size} sampled sets in the first round, the registered sample is {wanted} of the {built[source]} built sets (G6-8)')
        if source == '2' and deprecated != ('deprecated' in first):
            fail('the deprecated stratum of source 2 is sampled exactly when decision 35 reads (a)')
        too_many = {stratum for stratum, seen in first.items() if over(seen)}
        if too_many:
            narrowed.add(source)
        if too_many - set(again):
            fail(f'source {source}: stratum {sorted(too_many - set(again))[0]} is above 10% rejected in the first round and was not sampled once more (G6-8)')
        importable = bool(first) and too_many <= set(again) and not any(over(seen) for seen in again.values())
        if lines[source] != ('importable' if importable else 'not importable'):
            fail(f'"source {source} reviewed: {lines[source]}" does not follow the returned marks, which give "{"importable" if importable else "not importable"}" (G6-8)')
    if lines['3'] != ('importable' if approved else 'not importable'):
        fail(f'"source 3 reviewed: {lines["3"]}" does not follow the returned table, which approves {approved} row(s) (G6-8)')
    # Revision 6: the line `G6-8: PASS|FAIL` is the three source lines read together. PASS: no source reads
    # `not importable`. FAIL: at least one does; the registered consequence is that such a source is not imported (G10-4).
    refused = sorted(n for n, line in lines.items() if line == 'not importable')
    wanted = 'FAIL' if refused else 'PASS'
    if not (value(record, 'G6-8') or '').startswith(wanted):
        fail(f'{record}: the line "G6-8" must read {wanted}: source(s) {", ".join(refused) or "none"} read "not importable" (G6-8)')
    if integer(record, 'sample rows marked') != len(pack) - len(unmarked):
        fail('"sample rows marked" differs from the returned file')
    # A rejected entry is removed (G6-8): no final build file may hold a set whose review key the reviewer rejected.
    _, final = build_keys(args.final_dir, ('s1', 's2', 'union'))
    kept = sorted(key for key, mark in marks.items() if mark == 'reject' and key in final)
    if kept:
        fail(f'{len(kept)} rejected set(s) are still in the final build files, e.g. in {sorted(final[kept[0]])[0]} (G6-8: a rejected entry is removed)')
    # Revision 5 (G6-8, "not imported as built"): a source with a first-round stratum above 10% is narrowed by the fixed next
    # step, EuroVoc to domain 12 and IATE to reliability 4, and no final file may hold a set of another stratum of that source.
    if narrowed:
        if not args.strata:
            fail('a first-round stratum is above 10% rejected: --strata (the stratum of every built set, saved by plan 10-09) is needed to check the fixed next step')
            return
        if value(args.build_record or record, 'build strata sha256') != sha(args.strata):
            fail('the strata file is not the one plan 10-09 recorded ("build strata sha256")')
        stratum_of = {row.get('review_key'): (row.get('source'), row.get('stratum') or '') for row in csv_rows(args.strata)}
        unknown = sum(1 for key in before if key not in stratum_of)
        if unknown:
            fail(f'{unknown} set(s) of the build before the review have no row in the strata file')
        stays = {'1': lambda stratum: stratum.startswith('12'), '2': lambda stratum: stratum == 'reliability-4'}
        for source in sorted(narrowed):
            left = [key for key in final if stratum_of.get(key, (None, ''))[0] == source and not stays[source](stratum_of[key][1])]
            print(f'source {source}: narrowed by the fixed next step; sets of an excluded stratum in the final files: {len(left)}')
            if left:
                fail(f'source {source}: a first-round stratum is above 10% rejected, so only {"domain 12" if source == "1" else "reliability 4"} may stay; {len(left)} set(s) of an excluded stratum are still in the final files (G6-8)')


def cmd_register(args):
    """Rules G5-2 and G5-4: the register rows a plan needs read the verdict it needs before the resource is opened."""
    register = text(args.file).splitlines()
    for row in args.rows:
        found = [line for line in register if line.startswith(f'| {row} |')]
        cells = [cell.strip() for cell in found[0].strip().strip('|').split('|')] if len(found) == 1 else []
        if len(found) != 1:
            fail(f'{args.file}: register row {row} is missing or doubled')
        elif not cells[-1].startswith(args.verdict):
            fail(f'{args.file}: the verdict of row {row} reads "{cells[-1][:60]}", not "{args.verdict}": the resource is not opened (G5-2)')


def cmd_index_state(args):
    """Rule G8-5: the chunk count and lexical version of an organisation, read by the registered query before and after a plan, are equal."""
    states = []
    for label, request, response in ((args.before_label, args.before_request, args.before_response), (args.after_label, args.after_request, args.after_response)):
        found, got = sql_rows('index-state', request, response)
        row = got[0] if len(got) == 1 else {}
        chunks, low, high = number(row.get('chunks')), number(row.get('lexical_min')), number(row.get('lexical_max'))
        if not chunks or low is None or low != high:
            fail(f'{response}: the read query gives no chunk, or chunks of more than one lexical version')
        said = value(args.record, label) or ''
        if not re.match(rf'^{chunks} chunks, lexical version {low}\b', said):
            fail(f'{args.record}: "{label}: {said}" differs from the read query, which gives "{chunks} chunks, lexical version {low}"')
        states.append((found.get('tenant'), chunks, low, high))
    if len(states) == 2 and states[0] != states[1]:
        fail('the organisation changed between the two reads (another tenant key, chunk count or lexical version): rule G8-5')


def cmd_expert_grant(args):
    """Rule G14-2: the reviewer is a domain expert of one organisation and of no other, by the registered read query."""
    _, got = sql_rows('expert-grant', args.request, args.response)
    row = got[0] if len(got) == 1 else {}
    if number(row.get('on_tenant')) != 1 or number(row.get('elsewhere')) != 0:
        fail(f'{args.response}: the reviewer holds {row.get("on_tenant")} grant(s) on the organisation and {row.get("elsewhere")} elsewhere; exactly one and none are needed (G14-2)')
    if not has_line(text(args.record), re.escape(args.label)):
        fail(f'{args.record}: no line "{args.label}"')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)

    def command(name, function, *options):
        one = sub.add_parser(name)
        one.set_defaults(function=function)
        for flags, extra in options:
            one.add_argument(*flags, **extra)

    path = lambda *flags, **extra: (flags, extra)
    command('pushed', cmd_pushed, path('--run-head', action='append'), path('--step-head', action='append'),
            path('--registered', action='append'))
    command('run', cmd_run, path('--run', action='append'), path('--runs-under', action='append'), path('--min-runs', type=int, default=1),
            path('--items'), path('--count-record'), path('--count-label', default='dev items'), path('--items-sha-record'),
            path('--items-sha-label', default='dev file sha256'), path('--prompt-record'), path('--prompt-label', default='legal prompt sha256'),
            path('--config-differs-from'), path('--registered', action='append'), path('--bm25-check', action='store_true'),
            path('--terms-version-record'), path('--terms-version-label'), path('--trace-lexical-version', type=int))
    command('bm25', cmd_bm25, path('--run', required=True), path('--log', required=True), path('--control'),
            path('--lexstats', action='append'), path('--min-items', type=int, default=30), path('--min-chunks', type=int, default=5))
    command('probe-a', cmd_probe_a, path('--run', required=True), path('--record', required=True), path('--min', type=int, default=5))
    command('decisions', cmd_decisions, path('--record', default=REC + '/README.md'), path('numbers', nargs='+'))
    command('egress', cmd_egress, path('--record', required=True), path('--egress-file', default=REC + '/egress.md'),
            path('--decision-file', default=REC + '/README.md'), path('--must-allow', nargs='*'), path('rows', nargs='+'))
    command('items', cmd_items, path('--file', required=True), path('--min', type=int, default=1), path('--split'),
            path('--sha-record'), path('--sha-label'), path('--count-record'), path('--count-label'))
    command('nofn', cmd_nofn, path('--record', required=True), path('--label', required=True), path('--min', type=int, default=1),
            path('--expect', type=int), path('--expect-record'), path('--expect-label'), path('--expect-lines'),
            path('--need-expected', action='store_true'), path('--plain', action='store_true'),
            path('--expect-first-trace-candidates'))
    command('atleast', cmd_atleast, path('--record', required=True), path('--label', required=True), path('--min', type=int, default=1),
            path('--sum', action='store_true'), path('--outputs', nargs='*'))
    command('owner-go', cmd_owner_go, path('--record', required=True), path('--operations', required=True), path('--all'), path('--rec', default=REC),
            path('writes', nargs='*'))
    command('stop-answers', cmd_stop_answers, path('--record', action='append', required=True), path('--plan'), path('--rec', default=REC),
            path('--allow-missing', action='store_true'), path('--ended'), path('--unless-step', action='append'),
            path('--unless-label', action='append'), path('--closed-label', action='append'), path('--preflight-dir', default=PRIV + '/preflight'))
    command('jsonl', cmd_jsonl, path('--file', required=True), path('--min', type=int, default=1))
    command('sha', cmd_sha, path('--file', required=True), path('--record', required=True), path('--label', required=True))
    command('public-ids', cmd_public_ids, path('--file', required=True), path('--sha-record'), path('--sha-label', default='public-ids.json sha256'),
            path('--moved-record'), path('--moved-label', default='removed by the cross-set rule'))
    command('overlap', cmd_overlap, path('--manifest', required=True), path('--public', required=True), path('--overlap', required=True))
    draft = (path('--draft', action='append', required=True), path('--draft-sha-record'), path('--draft-sha-label', default='draft file sha256'))
    command('golden-review', cmd_golden_review, path('--returned'), path('--machine-read'), path('--record'),
            path('--min', type=int, default=150), *draft)
    command('golden-freeze', cmd_golden_freeze, path('--all', required=True), path('--dev', required=True), path('--test', required=True),
            path('--returned'), path('--machine-read'), path('--record', required=True), path('--min', type=int, default=150), *draft)
    command('real-freeze', cmd_real_freeze, path('--golden', required=True), path('--split-manifest', required=True), path('--record', required=True),
            path('--writable'), path('--manifest'), path('--documents-request'), path('--documents-response'),
            path('--check-item-request'), path('--check-item-response'), path('--import-outputs', nargs='*'),
            path('--promotion-output', nargs='*'))
    command('real-labels', cmd_real_labels, path('--export', nargs='+', required=True), path('--writable', required=True), path('--manifest', required=True),
            path('--documents-request', required=True), path('--documents-response', required=True), path('--record', required=True), path('--golden'))
    command('term-applies', cmd_term_applies, path('--dir', required=True), path('--build', action='append'))
    command('terms', cmd_terms, path('--dir', required=True), path('--table'), path('--sha-record'), path('--source-record'), path('--review-record'))
    command('term-review', cmd_term_review, path('--pack', required=True), path('--returned', required=True), path('--table'), path('--record', required=True),
            path('--before-dir', required=True), path('--final-dir', required=True), path('--build-record'), path('--decision-file', default=REC + '/README.md'),
            path('--strata'))
    command('tiers', cmd_tiers, path('--manifest', required=True), path('--overlap', required=True), path('--public', required=True),
            path('--draw', required=True), path('--record', required=True))
    command('exp1-subset', cmd_exp1_subset, path('--subset', required=True), path('--questions'), path('--manifest', required=True),
            path('--overlap', required=True), path('--record', required=True))
    command('miss-causes', cmd_miss_causes, path('--ranks', required=True), path('--misses', required=True), path('--record', required=True))
    command('attributes', cmd_attributes, path('--schema', required=True), path('--rows', required=True), path('--record', required=True),
            path('--definitions', type=int, default=11), path('--manifest', required=True))
    command('register', cmd_register, path('--file', default=REC + '/resources.md'), path('--verdict', default='admitted'), path('rows', nargs='+'))
    command('sql', cmd_sql, path('--name', required=True, choices=sorted(SQL)), path('--tenant'), path('--user'), path('--owner'), path('--run'),
            path('--batch', type=int, default=1), path('--size', type=int, default=1000))
    command('sql-expect', cmd_sql_expect, path('--name', required=True, choices=sorted(SQL)), path('--request', required=True),
            path('--response', required=True), path('--expect', action='append'), path('--record'), path('--label'))
    command('json-count', cmd_json_count, path('--file', nargs='+', required=True), path('--field', action='append'), path('--has', action='append'),
            path('--same'), path('--max', type=int), path('--min', type=int), path('--record'), path('--label'), path('--files-label'))
    command('layer-state', cmd_layer_state, path('--versions', required=True), path('--record', required=True), path('--label', default='final layer'),
            path('--layer', default='workspace'), path('--build-label'), path('--imports'), path('--before-label', default='layer before'),
            path('--equals-label'))
    command('logged', cmd_logged, path('--file', action='append', required=True), path('--need', action='append'), path('--absent', action='append'),
            path('--exit', type=int, nargs='+'))
    command('rechunk-cut', cmd_rechunk_cut, path('--plain', required=True), path('--rules', required=True), path('--run', action='append'),
            path('--record', required=True), path('--label', default='structure'))
    command('run-usage', cmd_run_usage, path('--run', required=True), path('--step', required=True), path('--embedding'), path('--answer'), path('--rerank'),
            path('--arm'))
    command('index-state', cmd_index_state, path('--before-request', required=True), path('--before-response', required=True),
            path('--after-request', required=True), path('--after-response', required=True), path('--record', required=True),
            path('--before-label', default='R before'), path('--after-label', default='R after'))
    command('expert-grant', cmd_expert_grant, path('--request', required=True), path('--response', required=True), path('--record', required=True),
            path('--label', default='reviewer granted on R (role only)'))
    command('chunking-status', cmd_chunking_status, path('--before', required=True), path('--after', required=True), path('--profile', required=True),
            path('--allow-missing', action='store_true'))
    command('profile-served', cmd_profile_served, path('--run', required=True), path('--query-dir', required=True), path('--profile', required=True),
            path('--record', required=True), path('--label', default='structure'), path('--sha-label', default='candidate profile query sha256'),
            path('--base'))
    command('prompt-subset', cmd_prompt_subset, path('--file', required=True), path('--record', required=True), path('--size', type=int, default=100),
            path('--no-answer', type=int, default=25))
    command('review-route', cmd_review_route, path('--log', required=True), path('--record', required=True))
    command('train-only', cmd_train_only, path('--chunks', required=True), path('--doc-map', required=True), path('--manifest', required=True),
            path('--overlap', required=True), path('--min', type=int, default=1))
    command('spend', cmd_spend, path('--usage', required=True), path('--cap', type=float, required=True), path('--record', required=True), path('--label', required=True),
            path('--allow-none', action='store_true'), path('--prices', required=True), path('--head', action='append'),
            path('--egress-record', action='append'), path('--egress-file', default=REC + '/egress.md'), path('--run-dir', action='append'),
            path('--runs-under', action='append'), path('--shared-cap', type=float), path('--shared', action='append'),
            path('--steps', nargs='*'), path('--need', action='append'), path('--preflight-dir'), path('--paid-results'), path('--usage-root', default=PRIV))
    command('preflight', cmd_preflight, path('--step', required=True), path('--record', required=True), path('--registered', action='append'),
            path('--prices'), path('--decisions', nargs='*'), path('--egress', nargs='*'), path('--must-allow', nargs='*'),
            path('--egress-file', default=REC + '/egress.md'), path('--decision-file', default=REC + '/README.md'),
            path('--egress-decision-file'), path('--owner-steps', default=OWNER_STEPS), path('--prior', nargs='*'), path('--usage', action='append'))
    command('term-iso', cmd_term_iso, path('--l', required=True), path('--e', required=True), path('--cold'), path('--record'))
    command('isolation', cmd_isolation, path('--file', required=True), path('--full', required=True), path('--empty', default='E'),
            path('--min', type=int, default=5), path('--full-outcome', default='answered'),
            path('--empty-outcome', default='information_not_available'))
    command('prompt-identity', cmd_prompt_identity, path('--general', required=True), path('--legal', required=True), path('--items', required=True))
    command('iso-runs', cmd_iso_runs, path('--full', required=True), path('--empty', required=True), path('--min', type=int, default=5))
    command('auto-step', cmd_auto_step, path('--record', required=True), path('--preflight-dir', required=True), path('--prices', required=True),
            path('--usage', action='append'), path('--owner-steps', default=OWNER_STEPS), path('steps', nargs='+'))
    command('owner-started', cmd_owner_started, path('--record', required=True), path('--owner-steps', default=OWNER_STEPS),
            path('--preflight-dir'), path('--usage', action='append'), path('--prices'), path('steps', nargs='+'))
    command('first-state', cmd_first_state, path('--plan', required=True), path('--record', required=True), path('--names'), path('--equals'))
    for name, function in (('scorecard-files', cmd_scorecard_files), ('scorecard-runs', cmd_scorecard_runs), ('verdict', cmd_verdict), ('public-kind', cmd_public_kind)):
        command(name, function, path('--rec', default=REC), path('--priv', default=PRIV), path('--configs', default=CONFIGS),
                path('--ledger', default='eval/decisions/test-split-ledger.jsonl'), path('--public-ids'))
    command('candidate', cmd_candidate, path('--rec', default=REC))

    args = parser.parse_args()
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
