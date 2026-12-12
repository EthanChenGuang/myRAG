#!/usr/bin/env python3
"""Phase 9 check commands. Registered with 09-GATES.md (rule V9-1); plans call them and never edit them.

Call: python3 -I <phase directory>/checks/phase9_checks.py <command> ... from anywhere inside the repository.
Read-only: record files, saved run files and git. Standard library only. No command writes a file or opens a
network connection. Every command exits 0 with `ok <command>` only when each of its checks held; otherwise it
prints `FAIL <command>` and one line per failed check on the error stream and exits 1. A missing file is a failed
check, never a pass and never a traceback. Paths are relative to the repository root unless absolute.

Two commands of the Phase 10 helper are called read-only by `inputs` (`items`, `miss-causes`); nothing of it is
imported. The Phase 10 commands `preflight`, `auto-step`, `owner-started` and `spend` are not used: they read the
Phase 10 step lists and stop on the Phase 10 outcome line.

Files of plan 09-25 (rules V9-1 to V9-6, G9A, R9), all under `eval/reports/phase-09-live/`:
  measurements.md      the record: one line `<label>: <value>` per registered reading and state
  prices-09-25.md      price lines `price <row id> <provider> <model> <unit>: <usd per unit>`, then estimate lines
                       `estimate <step id> <provider> <model> <unit>: <count>` and `estimate total <step id>: $<amount>`
  usage-09-25.jsonl    one JSON object per paid call: `step`, `provider`, `model`, `unit`, `quantity`,
                       `reported_by` (always `response`), optional `arm`; never a price, never text
  readings.json        the numbers file: counts, metrics and interval bounds only (shape in 09-GATES.md)
  operations.md        one table row per call to a hosted project; plain lines for the write runs of plan 09-33

Commands by rule:
  V9-1  registered     gates and checks committed, unchanged and pushed; run heads descend from the gates commit
  V9-2  target         the reference is the legal pre-launch project of plan 10-01, not production, not medical
        ops-rows       as many operations rows as logged calls, never zero
  V9-3  preflight      everything that must hold before the automatic paid step S25-1 starts (cap USD 2.00)
        spend          the actual cost recomputed from the usage lines and the price file of the starting commit
  V9-4  owner-steps    owner-started steps and write runs carry the owner's line before anything was written
  V9-5  no-text        no private file tracked, no path outside the allowed ones changed, numbers without text
  V9-6  exits          every wait and every stop of a record has its answer
  G9A-1 export, inputs every downloaded file equals its manifest entry; the DEV half and the rank file are the frozen ones
  G9A-2 patterns       the pattern file hashes were in the pushed record before the first numbers existed
  G9A   reading-a      the outcome line of A and the lines beside it, recomputed from the numbers file (the seven
                       `type:` slices of the primary pair must be there; a simulation that was not run needs its line)
  R9    reading-b, reading-c, reading-p
  G9    proof          one line per registered gate in the proof record, PASS for every gating rule
        line           one record line against a fixed value, a list of values or a pattern
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PHASE = os.path.dirname(HERE)
GATES = os.path.join(PHASE, '09-GATES.md')
PHASE10_HELPER = os.path.join(os.path.dirname(PHASE), '10-legal-domain-site', 'checks', 'phase10_checks.py')
REC = 'eval/reports/phase-09-live'
REC10 = 'eval/reports/phase-10-live'
RECORD = REC + '/measurements.md'
PRICES = REC + '/prices-09-25.md'
USAGE = REC + '/usage-09-25.jsonl'
NUMBERS = REC + '/readings.json'
OPERATIONS = REC + '/operations.md'
PROOF = 'eval/reports/phase-09/proof.md'

# Rule V9-2 (09-CONTEXT D-22). The legal pre-launch reference is known by the first 8 hexadecimal characters of the
# SHA-256 of its plain reference, as plan 10-01 recorded it; the two forbidden projects by the full SHA-256 of theirs.
# No plain reference stands in this file.
LEGAL_REF_SHA8 = 'aa0159ea'
PRODUCTION_REF_SHA256 = '72ba4541ef07cbe704e34f5f77112fd71fe40513f1f094c0f2737da78a01c40b'
MEDICAL_REF_SHA256 = 'e95399923d23f5a02b0a37291bdbd378c8bfa026ca780ee7c51f753a5c1e929d'
PROJECT_REF = re.compile(r'^[a-z]{20}$')

# Rules V9-3, V9-4 and G9A-5 (09-CONTEXT D-21, D-44).
PAID_STEP = 'S25-1'
PAID_PLAN = '09-25'
CAP_USD = 2.00
AUTO_LIMIT_USD = 3.00
ESTIMATE_FACTOR = 1.05
EGRESS_ROWS = ('E-01', 'E-02')

# Registered inputs and thresholds (09-GATES.md, common definitions, G9A and R9).
DEV_SHA = '88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8'
ANSWERABLE = 233
TYPE_SLICES = 7
PATTERN_ORDER_PERCENT = 95
NET_PERCENT = 10
SLICE_MIN = 30
B_ITEMS, B_MIN_HITS_PERCENT, B_MIN_IN_SET = 26, 80, 21
B_REGISTERED = {'arm0_version@1': 0.115, 'bm25_version@1': 0.462, 'arm0_Recall@10': 0.673, 'bm25_Recall@10': 0.712}
C_ITEMS = 27
C_REGISTERED = {'ref_exact@1': 0.741, 'Recall@10': 0.889}
P_OTHER_ITEMS = 267
WEIGHT_LINES = ('golden v1 human review', 'G3-5 machine errors')
PROOF_READINGS = ('R9-LAT', 'R9-CTL')

HEX40 = r'[0-9a-f]{40}'
HEX64 = r'[0-9a-f]{64}'
LINE = r'^(?:[-*] )?`?'
MINUTE = r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}'
PRICE = re.compile(LINE + r'price (\S+) (\S+) (\S+) (\S+): \$?([0-9][0-9.eE+-]*)`?\s*$', re.M)
ESTIMATE = re.compile(LINE + r'estimate (S[0-9]{2}-[0-9]) (\S+) (\S+) (\S+): ([0-9]+)\b', re.M)
USAGE_KEYS = {'step', 'provider', 'model', 'unit', 'quantity', 'reported_by', 'arm'}
NUMBER_KEY = re.compile(r'^[A-Za-z0-9_@:.-]{1,40}$')

# Amendments of 09-GATES.md made after a run existed: the full hash of each commit that carries one, and the plan ids
# it governs. A run of another plan is read against the gates as they stood before it. Empty at registration.
GATE_AMENDMENTS = {
    # 2026-12-12 owner amendment (dense past versions, O-1 no-answer reading, cap-zh-exp-003 rewrite), plan 09-36.
    'c77d0f3de24f1b4738d851be0c2e3df85da9ffe8': ('09-31', '09-32', '09-33', '09-36'),
    # 2026-12-12 owner amendment 2 (G9-MAIN-1 gain-only items), plan 09-36.
    'bdb3f90685269bb4ae47a26fab7de80d48ced5f3': ('09-31', '09-32', '09-33', '09-36'),
    '021a52cc26a12c300e1e0777bf045a1ffa64c95f': ('09-31', '09-32', '09-33', '09-36'),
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
    print('ok ' + name)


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


def find(body, label):
    """The last line `<label>: <value>` of a text (a leading list dash and back-ticks are allowed)."""
    found = re.findall(LINE + re.escape(label) + r': (.*?)`?\s*$', body, re.M)
    return found[-1] if found else None


def value(record, label, need=True):
    said = find(text(record), label)
    if said is None and need:
        fail(f'{record}: no line "{label}: ..."')
    return said


def has_line(body, pattern):
    return re.search(LINE + pattern, body, re.M) is not None


def head_word(said):
    """A reading without its bracketed detail: `confirmed (3 of 26)` reads `confirmed`."""
    return (said or '').split(' (')[0].strip()


# ---------------------------------------------------------------- V9-1: registration


def last_commit(*paths):
    code, out = git('log', '-1', '--format=%H', '--', *paths)
    if code != 0 or not out:
        fail('not committed: ' + ', '.join(paths))
        return None
    return out


def is_ancestor(old, new):
    return bool(old) and bool(new) and git('merge-base', '--is-ancestor', old, new)[0] == 0


def gates_commit(plan=None):
    """The commit of 09-GATES.md a run of `plan` must hold: the newest one, passing over the amendments that do not
    name the plan."""
    code, out = git('log', '--format=%H', '--', GATES)
    for commit in out.split() if code == 0 else []:
        if commit in GATE_AMENDMENTS and plan not in GATE_AMENDMENTS[commit]:
            continue
        return commit
    fail('not committed: ' + GATES)
    return None


def commit_of(path):
    """The starting commit a file names: a bare hash (run-head file) or a `head=<hash>` word (saved preflight output)."""
    body = text(path)
    match = re.search(r'\bhead=(' + HEX40 + r')\b', body) or re.match(r'^\s*(' + HEX40 + r')\s*$', body)
    if not match:
        fail(f'{path}: holds no starting commit')
        return None
    return match.group(1)


def on_remote(commit, what):
    code, branch = git('rev-parse', '--abbrev-ref', 'HEAD')
    remote = 'refs/remotes/origin/' + branch
    if code != 0 or branch == 'HEAD':
        fail('no named branch is checked out')
    elif git('rev-parse', '--verify', '-q', remote)[0] != 0:
        fail(f'no remote-tracking ref origin/{branch}: push the branch (or fetch it) before the run')
    elif not is_ancestor(commit, remote):
        fail(f'{what}: commit {str(commit)[:12]} is not on origin/{branch} as last pushed or fetched: push (or fetch) before the run')


def check_registered(extra=(), run_heads=(), record=None, plan=None):
    paths = [GATES, HERE] + list(extra or [])
    for one in extra or []:
        if not os.path.isfile(one):
            fail('missing registration file: ' + one)
    on_remote(last_commit(*paths), 'registration')
    if git('diff', '--quiet', 'HEAD', '--', *paths)[0] != 0:
        fail('09-GATES.md, checks/ or a registration file differs from HEAD')
    if git('status', '--porcelain', '--', *paths)[1]:
        fail('uncommitted or untracked file under 09-GATES.md, checks/ or a registration file')
    heads = [(head_file, commit_of(head_file)) for head_file in run_heads or []]
    if record:
        said = re.findall(LINE + r'run head ([^:]+): (' + HEX40 + r')`?\s*$', text(record), re.M)
        if not said:
            fail(f'{record}: no line "run head <script>: <commit>"')
        heads += [(f'{record}, run head {name}', commit) for name, commit in said]
    for where, commit in heads:
        if not is_ancestor(gates_commit(plan), commit):
            fail(f'{where}: the run started from a checkout without the registered gates')


def cmd_registered(args):
    check_registered(args.registered, args.run_head, args.record, args.plan)


# ---------------------------------------------------------------- V9-2: target and operations


def cmd_target(args):
    ref = args.ref
    if not ref and args.ref_file:
        ref = text(args.ref_file).strip()
    if not ref and args.ref_env:
        ref = os.environ.get(args.ref_env, '').strip()
    if not ref or not PROJECT_REF.match(ref):
        fail('the target reference is missing or is not a project reference (20 lower-case letters); give --ref-env, --ref-file or --ref')
        return
    digest = hashlib.sha256(ref.encode('utf-8')).hexdigest()
    if digest == PRODUCTION_REF_SHA256:
        fail('the target is the production project: no plan of this phase reads or writes it (rule V9-2)')
    if digest == MEDICAL_REF_SHA256:
        fail('the target is the medical project: no plan of this phase reads or writes it (rule V9-2)')
    said = re.findall(r'reference sha256 prefix `([0-9a-f]{8,64})`', text(args.record10))
    if not said:
        fail(f'{args.record10}: no "reference sha256 prefix" of the legal project (the record of plan 10-01)')
    elif any(not one.startswith(LEGAL_REF_SHA8) for one in said):
        fail(f'{args.record10}: the recorded legal prefix differs from the registered one ({LEGAL_REF_SHA8})')
    if not digest.startswith(LEGAL_REF_SHA8):
        fail(f'the target is not the legal pre-launch project recorded by plan 10-01 (its sha256 prefix is {digest[:8]}, registered {LEGAL_REF_SHA8}) (rule V9-2)')
    if not FAILS:
        print(f'target ok sha256 prefix {digest[:8]}')


def cmd_ops_rows(args):
    table = [[cell.strip() for cell in line.strip().strip('|').split('|')] for line in text(args.operations).splitlines()
             if re.match(r'^\|\s*' + MINUTE, line)]
    mine = [cells for cells in table if len(cells) >= 4 and cells[3].startswith(args.prefix)]
    calls = len(rows(args.calls))
    if not mine or len(mine) != calls:
        fail(f'{args.operations}: {len(mine)} rows whose purpose starts with "{args.prefix}", {calls} logged calls; equal and above zero expected (rule V9-2)')
    said = value(args.record, args.label)
    if said is not None and said.strip() != f'{calls} of {calls}':
        fail(f'{args.record}: "{args.label}" reads "{said}", "{calls} of {calls}" expected')


# ---------------------------------------------------------------- G9A-1, G9A-2: inputs and patterns


# Plan 10-07 names each entry by its storage key; the part after this prefix is the path under the export dir.
EXPORT_KEY_PREFIX = 'legal-eval/10-07/'


def manifest_entries(path):
    try:
        body = json.loads(text(path) or 'null')
    except ValueError:
        fail(path + ' is not JSON')
        return {}
    files = body.get('files') if isinstance(body, dict) and 'files' in body else body
    if isinstance(files, dict):
        files = [dict(one if isinstance(one, dict) else {'sha256': one}, name=name) for name, one in files.items()]
    entries = {}
    for one in files if isinstance(files, list) else []:
        name = isinstance(one, dict) and (one.get('name') or one.get('path') or one.get('file') or one.get('key'))
        digest = isinstance(one, dict) and one.get('sha256')
        if isinstance(name, str) and isinstance(digest, str) and re.fullmatch(HEX64, digest):
            name = name.replace(os.sep, '/')
            entries[name[len(EXPORT_KEY_PREFIX):] if name.startswith(EXPORT_KEY_PREFIX) else name] = digest
    if not entries:
        fail(path + ': no entry with a file name and a SHA-256')
    return entries


def cmd_export(args):
    manifest = args.manifest or os.path.join(args.dir, 'MANIFEST.json')
    entries = manifest_entries(manifest)
    bases = {}
    for name, digest in entries.items():
        bases.setdefault(os.path.basename(name), set()).add(digest)
    found = []
    for folder, _, names in os.walk(args.dir):
        for name in names:
            path = os.path.join(folder, name)
            relative = os.path.relpath(path, args.dir).replace(os.sep, '/')
            if os.path.abspath(path) != os.path.abspath(manifest) and relative not in (args.ignore or []):
                found.append((relative, path))
    if not found:
        fail(f'{args.dir}: no downloaded file')
    for relative, path in sorted(found):
        wanted = entries.get(relative)
        if wanted is None and len(bases.get(os.path.basename(relative), ())) == 1:
            wanted = next(iter(bases[os.path.basename(relative)]))
        if wanted is None:
            fail(f'{relative}: not named by the manifest')
        elif sha(path) != wanted:
            fail(f'{relative}: SHA-256 differs from the manifest (rule G9A-1)')
    for name in args.require or []:
        if name not in {relative for relative, _ in found}:
            fail(f'{name}: required and not downloaded')


def phase10(*argv):
    if not os.path.isfile(PHASE10_HELPER):
        fail('missing file: ' + PHASE10_HELPER)
        return
    done = subprocess.run([sys.executable, '-I', PHASE10_HELPER, *argv], capture_output=True, text=True)
    if done.returncode != 0:
        fail(f'phase10_checks.py {argv[0]}: ' + (' '.join(done.stderr.split())[:300] or 'failed'))


def cmd_inputs(args):
    if sha(args.dev) != DEV_SHA:
        fail(f'{args.dev}: not the frozen DEV half (dev file sha256 {DEV_SHA[:12]}...) (rule G9A-1)')
    phase10('items', '--file', os.path.abspath(args.dev), '--split', 'dev', '--sha-record', REC10 + '/golden.md',
            '--sha-label', 'dev file sha256', '--count-record', REC10 + '/golden.md', '--count-label', 'dev items')
    phase10('miss-causes', '--ranks', os.path.abspath(args.ranks), '--misses', os.path.abspath(args.misses),
            '--record', REC10 + '/baseline-eval.md')


def cmd_patterns(args):
    body = text(args.record)
    pairs = [pair.partition('=') for pair in args.files or []]
    labels = [label for label, _, _ in pairs] + list(args.label or [])
    if not labels:
        fail('no pattern label given')
    for label in labels:
        if not re.fullmatch(HEX64, find(body, label) or ''):
            fail(f'{args.record}: "{label}" is not a SHA-256')
    for label, _, path in pairs:
        if path and sha(path) != find(body, label):
            fail(f'{path}: SHA-256 differs from "{label}" (rule G9A-2)')
    code, out = git('log', '--diff-filter=A', '--format=%H', '--', args.numbers)
    first = out.split()[-1] if code == 0 and out.split() else None
    if first is None:
        if os.path.exists(args.numbers):
            fail(f'{args.numbers} exists and is not committed: the pattern hashes are pushed before any count')
        if git('diff', '--quiet', 'HEAD', '--', args.record)[0] != 0 or git('status', '--porcelain', '--', args.record)[1]:
            fail(f'{args.record} differs from HEAD: the pattern hashes are committed and pushed before any count')
        on_remote(last_commit(args.record), args.record)
        return
    code, before = git('show', f'{first}^:{args.record}')
    if code != 0:
        fail(f'{args.record} did not exist before the first numbers ({first[:12]}): the pattern hashes come first (rule G9A-2)')
        return
    for label in labels:
        if find(before, label) != find(body, label):
            fail(f'"{label}" was not in the record before the first numbers, or changed after them (rule G9A-2)')


# ---------------------------------------------------------------- V9-3: preflight and spend


def price_table(body):
    table = {}
    for row, provider, model, unit, usd in PRICE.findall(body):
        try:
            price = float(usd)
        except ValueError:
            fail(f'price line of {provider} {model}: "{usd}" is not a number')
            continue
        if price <= 0:
            fail(f'price line of {provider} {model}: a price of zero or less')
        if table.get((provider, model, unit), (row, price)) != (row, price):
            fail(f'two different price lines for {provider} {model} {unit}')
        table[(provider, model, unit)] = (row, price)
    return table


def step_estimate(body, step):
    """(state, amount): the component counts times the price lines times 1.05, against `estimate total <step>: $<amount>`."""
    table = price_table(body)
    parts = [(provider, model, unit, float(count)) for found, provider, model, unit, count in ESTIMATE.findall(body) if found == step]
    total = re.findall(LINE + r'estimate total ' + re.escape(step) + r': \$([0-9]+\.[0-9]{2})', body, re.M)
    if not parts or not total:
        return 'missing', None
    amount = 0.0
    for provider, model, unit, count in parts:
        if (provider, model, unit) not in table:
            return 'unpriced', None
        amount += count * table[(provider, model, unit)][1]
    amount *= ESTIMATE_FACTOR
    if abs(amount - float(total[-1])) > 0.011:
        return 'inconsistent', amount
    return 'estimated', amount


def usage_lines(path, step):
    if not os.path.isfile(path):
        return []
    lines = rows(path)
    for line in lines:
        if not isinstance(line, dict) or not set(line) <= USAGE_KEYS or not line.get('step'):
            fail(f'{path}: a usage line names no step or carries a key outside {sorted(USAGE_KEYS)}')
    return [line for line in lines if isinstance(line, dict) and line.get('step') == step]


def priced(lines, table):
    amount = 0.0
    for line in lines:
        key, quantity = (line.get('provider'), line.get('model'), line.get('unit')), line.get('quantity')
        if line.get('reported_by') != 'response':
            fail(f'usage line of {key[1]}: reported_by is not "response" (rule V9-3)')
        if isinstance(quantity, bool) or not isinstance(quantity, (int, float)) or quantity <= 0:
            fail(f'usage line of {key[1]}: no positive quantity')
        elif key not in table:
            fail(f'usage line of {key[0]} {key[1]} {key[2]}: no price line in the price file of the starting commit')
        else:
            amount += quantity * table[key][1]
    return amount


def check_exits(body, where):
    """Rule V9-6: a wait has its answer and a stop its resume line, each later in the record."""
    for match in re.finditer(LINE + r'waiting for the owner: (.+?)`?\s*$', body, re.M):
        if not has_line(body[match.end():], r'answered: ' + re.escape(match.group(1)) + r'(?![0-9A-Za-z])'):
            fail(f'{where}: "waiting for the owner: {match.group(1)}" has no later line "answered: {match.group(1)} ..."')
    for match in re.finditer(LINE + r'plan (09-[0-9]{2}) stopped: (.+?)`?\s*$', body, re.M):
        plan, what = match.groups()
        if not has_line(body[match.end():], r'plan ' + plan + r' resumed after: ' + re.escape(what) + r'(?![0-9A-Za-z])'):
            fail(f'{where}: "plan {plan} stopped: {what}" has no later line "plan {plan} resumed after: {what} ..."')


def cmd_exits(args):
    for record in args.record:
        check_exits(text(record), record)


PREFLIGHT_LINES = (
    ('target check', r'^passed\b'), ('packages verified', r'\S'), ('G9A-1', r'^PASS\b'),
    ('section heading patterns sha256', '^' + HEX64 + '$'), ('inline marker patterns sha256', '^' + HEX64 + '$'),
    ('G9A-2', r'^(PASS|FAIL)\b'), ('embedding access', r'^held\b'),
) + tuple(('egress ' + row, r'^allowed$') for row in EGRESS_ROWS)


def cmd_preflight(args):
    if args.step != PAID_STEP:
        fail(f'{args.step}: not the automatic paid step of this phase ({PAID_STEP}); an owner-started step has no session preflight (rule V9-4)')
        return
    check_registered([args.prices], plan=PAID_PLAN)
    body = text(args.record)
    for label, pattern in PREFLIGHT_LINES:
        said = find(body, label)
        if said is None or not re.search(pattern, said):
            fail(f'{args.record}: the line "{label}: ..." is missing or does not read as rule V9-3 asks before the step')
    readme = text(args.record10)
    for row in EGRESS_ROWS:
        if not (find(readme, f'decision 32 (i) {row}') or '').startswith('yes'):
            fail(f'{args.record10}: "decision 32 (i) {row}" does not read yes: the egress decision does not cover the use (record "waiting for the owner: embedding access")')
    check_exits(body, args.record)
    state, amount = step_estimate(text(args.prices), args.step)
    if state != 'estimated':
        fail(f'step {args.step}: no usable estimate in {args.prices} ({state}): count lines, their price lines and the total at count x price x {ESTIMATE_FACTOR}')
    else:
        spent = priced(usage_lines(args.usage, args.step), price_table(text(args.prices)))
        if spent + amount >= CAP_USD:
            fail(f'step {args.step}: estimate ${amount:.2f} with ${spent:.2f} already spent reaches the cap of ${CAP_USD:.2f}: nothing starts (record "waiting for the owner: A simulation above the cap")')
    code, head = git('rev-parse', 'HEAD')
    if code != 0:
        fail('no HEAD commit')
    if not FAILS:
        print(f'preflight {args.step} head={head} at={datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M")}')


def cmd_spend(args):
    step, body = args.step, text(args.record)
    lines = usage_lines(args.usage, step)
    said = re.findall(LINE + r'actual ' + re.escape(step) + r': \$([0-9]+\.[0-9]{2})', body, re.M)
    if not said:
        fail(f'{args.record}: no line "actual {step}: $<amount>"')
        return
    if not lines:
        if not has_line(body, r'paid step ' + re.escape(step) + r': not run \((nothing to send|owner: [^)]+)\)'):
            fail(f'{args.record}: no usage line of {step} and no line "paid step {step}: not run (nothing to send)" or "... not run (owner: <answer>)"')
        if float(said[-1]) != 0:
            fail(f'{args.record}: "actual {step}" is not $0.00 although the usage file holds no line of the step')
        return
    head = re.search(r'\bhead=(' + HEX40 + r')\b', find(body, 'preflight ' + step) or '')
    if not head:
        fail(f'{args.record}: no line "preflight {step}: ok head=<commit> at=<UTC time>"')
        return
    if not is_ancestor(gates_commit(PAID_PLAN), head.group(1)):
        fail(f'step {step} started from a checkout without the registered gates')
    code, prices = git('show', f'{head.group(1)}:{args.prices}')
    if code != 0:
        fail(f'{args.prices} is not in the starting commit {head.group(1)[:12]} of the step')
        return
    state, estimate = step_estimate(prices, step)
    if state != 'estimated':
        fail(f'step {step}: no usable estimate in {args.prices} at its starting commit ({state})')
    elif estimate >= CAP_USD:
        fail(f'step {step}: its estimate ${estimate:.2f} reaches the cap of ${CAP_USD:.2f}; it had to wait for the owner')
    amount = priced(lines, price_table(prices))
    if abs(float(said[-1]) - amount) > 0.011:
        fail(f'{args.record}: "actual {step}: ${said[-1]}" differs from the recomputed ${amount:.2f} (rule G9A-9)')
    if amount > CAP_USD + 1e-9:
        fail(f'step {step}: actual ${amount:.2f} is above the cap of ${CAP_USD:.2f} (rule G9A-9)')
    if estimate is not None and amount > estimate + 0.011 and not has_line(body, r'over estimate ' + re.escape(step) + r': \$'):
        fail(f'{args.record}: the step cost ${amount:.2f}, above its estimate ${estimate:.2f}; the line "over estimate {step}: $<amount>" is required')


# ---------------------------------------------------------------- G9A and R9: readings


def numbers(path, part):
    try:
        body = json.loads(text(path) or 'null')
    except ValueError:
        fail(path + ' is not JSON')
        return None
    found = body.get(part) if isinstance(body, dict) else None
    if not isinstance(found, dict):
        fail(f'{path}: no part "{part}"')
        return None
    return found


def word(pair):
    """Common definitions: shown better when the lower bound is above 0, shown worse when the upper bound is below 0."""
    if pair['lo'] > pair['hi']:
        raise ValueError('an interval with its lower bound above its upper bound')
    if pair['lo'] > 0:
        return 'shown better'
    if pair['hi'] < 0:
        return 'shown worse'
    return 'no difference shown'


def either(pairs, metrics):
    """The word of a pair read on several metrics: better on one and worse on none, or worse on one and better on none."""
    words = {word(pairs[metric]) for metric in metrics}
    if 'shown better' in words and 'shown worse' not in words:
        return 'shown better'
    if 'shown worse' in words and 'shown better' not in words:
        return 'shown worse'
    return 'no difference shown'


def weight(record):
    for label in WEIGHT_LINES:
        said, frozen = value(record, label), value(REC10 + '/golden.md', label)
        if said is not None and frozen is not None and said != frozen:
            fail(f'{record}: "{label}" differs from the freeze record of plan 10-06')


def said_reading(record, label, wanted):
    said = value(record, label)
    if said is not None and said.strip() != wanted and head_word(said) != wanted:
        fail(f'{record}: "{label}: {said}" does not follow the registered rule, which gives "{wanted}"')


def outcome_a(part):
    order = part['pattern_order']
    if order['sections'] <= 0 or not 0 <= order['ordered'] <= order['sections']:
        if order['sections'] > 0:
            raise ValueError('the pattern order counts do not fit each other')
        return 'not read (inline patterns do not fit the corpus)'
    if order['ordered'] * 100 < PATTERN_ORDER_PERCENT * order['sections']:
        return 'not read (inline patterns do not fit the corpus)'
    if part['later_pieces_l1'] <= 0:
        return 'not confirmed by the measurement (no later piece carries a lead-in)'
    if part['simulation_run'] not in (0, 1):
        raise ValueError('simulation_run is neither 0 nor 1')
    if not part['simulation_run']:
        return 'not read (simulation not run)'
    pair = part['primary']
    if pair['n'] != ANSWERABLE:
        raise ValueError(f'the primary pair has {pair["n"]} items, {ANSWERABLE} expected')
    if min(pair['control_misses'], pair['gained'], pair['lost']) < 0 or pair['gained'] > pair['control_misses'] \
            or pair['lost'] > pair['n'] - pair['control_misses']:
        raise ValueError('the conversion counts of the primary pair do not fit the control misses')
    types = [one for name, one in pair['slices'].items() if name.startswith('type:')]
    if len(types) != TYPE_SLICES or sum(one['n'] for one in types) != ANSWERABLE:
        raise ValueError(f'the primary pair needs its {TYPE_SLICES} slices "type:<name>" with sizes that add up to {ANSWERABLE} (rule G9A-6 c)')
    better = 'shown better' in {word(pair['overall'][metric]) for metric in ('Recall@10', 'unit@10')}
    needed = -(-pair['control_misses'] * NET_PERCENT // 100)
    scopes = [pair['overall']] + [one for one in types if one['n'] >= SLICE_MIN]
    worse = any(word(scope[metric]) == 'shown worse' for scope in scopes for metric in ('Recall@10', 'doc@1', 'unit@10'))
    return 'confirmed' if better and pair['gained'] - pair['lost'] >= needed and not worse else 'not confirmed by the measurement'


def cmd_reading_a(args):
    part = numbers(args.numbers, 'a')
    if part is None:
        return
    weight(args.record)
    outcome = outcome_a(part)
    order = part['pattern_order']
    fits = outcome != 'not read (inline patterns do not fit the corpus)'
    said_reading(args.record, 'G9A-2', 'PASS' if fits else 'FAIL')
    said = value(args.record, 'A')
    if said is not None and said.strip() != outcome:
        fail(f'{args.record}: "A: {said}" does not follow rules G9A-2 and G9A-6, which give "A: {outcome}" ({order["ordered"]} of {order["sections"]} sections in order)')
    declined = has_line(text(args.record), r'paid step ' + re.escape(PAID_STEP) + r': not run \(owner: [^)]+\)')
    if outcome == 'not read (simulation not run)' and not declined:
        fail(f'{args.record}: "A: {outcome}" needs the line "paid step {PAID_STEP}: not run (owner: <answer>)" (rule G9A-6)')
    if declined and outcome in ('confirmed', 'not confirmed by the measurement'):
        fail(f'{args.record}: "paid step {PAID_STEP}: not run (owner: ...)" stands beside numbers of a simulation that ran (rule G9A-6)')
    if part.get('l2') is None:
        if outcome in ('confirmed', 'not confirmed by the measurement'):
            fail(f'{args.numbers}: the L2 pair is missing although the simulation ran (rule G9A-7)')
        said_reading(args.record, 'lead-in variant L2', 'not read (no call was made)')
    else:
        said_reading(args.record, 'lead-in variant L2', either(part['l2'], ('Recall@10', 'unit@10')))
    need = part['citation_need']
    wanted = f'{need["s6_current"]:.3f}, {need["dev_gold_multi_unit"]:.3f}'
    if (value(args.record, 'A-citation need') or wanted).strip() != wanted:
        fail(f'{args.record}: "A-citation need" differs from the numbers file ({wanted}) (rule G9A-7)')


def outcome_b(part):
    if part['n'] != B_ITEMS:
        raise ValueError(f'{part["n"]} point-in-time items, {B_ITEMS} expected')
    if not 0 <= part['rows']['R1']['version@1_hits'] <= part['asked_in_candidates'] <= part['n']:
        raise ValueError('the counts of the B reading do not fit each other')
    if part['asked_in_candidates'] < B_MIN_IN_SET:
        return 'limited by dates'
    if part['rows']['R1']['version@1_hits'] * 100 >= B_MIN_HITS_PERCENT * part['n']:
        return 'effective'
    return 'limited by retrieval'


def reproduced(found, registered):
    return 'yes' if all(isinstance(found.get(key), (int, float)) and round(found[key], 3) == wanted for key, wanted in registered.items()) else 'no'


def cmd_reading_b(args):
    part = numbers(args.numbers, 'b')
    if part is None:
        return
    weight(args.record)
    said_reading(args.record, 'as_of', outcome_b(part))
    said_reading(args.record, 'asked version in the candidate set', f'{part["asked_in_candidates"]} of {B_ITEMS}')
    pair = part.get('r4_minus_r3')
    said_reading(args.record, 'history vectors', 'not read (superseded vectors missing)' if pair is None else word(pair['Recall@10']))
    said_reading(args.record, 'R9-B registered values reproduced', reproduced(part['unrestricted'], B_REGISTERED))


def cmd_reading_c(args):
    part = numbers(args.numbers, 'c')
    if part is None:
        return
    weight(args.record)
    if part['n'] != C_ITEMS or not 0 <= part['resolved'] <= part['n']:
        raise ValueError(f'{part["n"]} reference items with {part["resolved"]} resolved; {C_ITEMS} items expected')
    said_reading(args.record, 'references resolved', f'{part["resolved"]} of {C_ITEMS}')
    said_reading(args.record, 'reference leg ref_exact@1', word(part['paired']['ref_exact@1']))
    said_reading(args.record, 'reference leg Recall@10', word(part['paired']['Recall@10']))
    said_reading(args.record, 'R9-C registered values reproduced', reproduced(part['arm0'], C_REGISTERED))
    if not has_line(text(args.record), r'R9-C: report only; no gain is promised \(D-11\)'):
        fail(f'{args.record}: no line "R9-C: report only; no gain is promised (D-11)"')


def cmd_reading_p(args):
    part = numbers(args.numbers, 'p')
    if part is None:
        return
    if not 0 <= part['agree'] <= B_ITEMS or not 0 <= part['false'] <= P_OTHER_ITEMS:
        raise ValueError('the proposal counts are outside their item counts')
    said_reading(args.record, 'proposal agreement', f'{part["agree"]} of {B_ITEMS}')
    said_reading(args.record, 'false proposals', f'{part["false"]} of {P_OTHER_ITEMS}')


# ---------------------------------------------------------------- V9-4, V9-5: owner steps, no text


def cmd_owner_steps(args):
    record, log = text(args.record), text(args.operations) if args.writes else ''
    for step in args.steps or []:
        mark = re.escape(step)
        if not re.fullmatch(r'S[0-9]{2}-[0-9]', step):
            fail(f'{step}: not a step id')
        elif has_line(record, r'owner-start breach ' + mark + r'(?![0-9])'):
            fail(f'{args.record}: step {step} carries an owner-start breach (rule V9-4)')
        elif not has_line(record, r'step ' + mark + r': (not run|not needed) \(.+\)') and \
                not has_line(record, r'owner started ' + mark + r': ' + MINUTE):
            fail(f'{args.record}: no line "owner started {step}: <UTC time>" and no registered not-run line (rule V9-4)')
    for write in args.writes or []:
        mark = re.escape(write)
        if not re.fullmatch(r'W-[0-9]{2}-[0-9]', write):
            fail(f'{write}: not a write id')
            continue
        go = re.findall(LINE + r'owner go ' + mark + r': (' + MINUTE + r')', record, re.M)
        reports = re.findall(r'^(' + MINUTE + r')\S* report ' + mark + r'(?![0-9])', log, re.M)
        writes = re.findall(r'^(' + MINUTE + r')\S* write ' + mark + r'(?![0-9])', log, re.M)
        if has_line(record, r'write ' + mark + r': not made \(.+\)'):
            if go or writes:
                fail(f'write run {write} is recorded as not made, yet it has a go line or a write line')
        elif not go:
            fail(f'{args.record}: no line "owner go {write}: <UTC time>" (rule V9-4)')
        elif not reports or min(reports) > go[-1]:
            fail(f'{args.operations}: write run {write} has no report line at or before the owner\'s go')
        elif not writes or min(writes) < go[-1]:
            fail(f'{args.operations}: write run {write} has no write line, or one before the owner\'s go')


def text_free(node, where):
    """The numbers file holds counts, metrics and interval bounds: keys of a fixed form, no string leaf."""
    if isinstance(node, dict):
        for key, child in node.items():
            if not NUMBER_KEY.match(str(key)):
                fail(f'{where}: the key "{str(key)[:40]}" is not a registered key form')
            text_free(child, where)
    elif isinstance(node, list):
        for child in node:
            text_free(child, where)
    elif node is not None and (isinstance(node, str) or not isinstance(node, (int, float))):
        fail(f'{where}: a leaf that is not a number (rule V9-5)')


def cmd_no_text(args):
    if git('ls-files', '--', 'eval/golden/private')[1]:
        fail('a file under eval/golden/private is tracked (rule V9-5)')
    code, out = git('diff', '--name-only', args.base + '...HEAD')
    if code != 0:
        fail(f'cannot compare HEAD with {args.base}')
    allowed = tuple(args.allow or [REC + '/', '.planning/'])
    for path in out.splitlines():
        if not path.startswith(allowed):
            fail(f'{path}: changed, and outside {", ".join(allowed)}')
    if os.path.isfile(args.numbers):
        try:
            text_free(json.loads(text(args.numbers)), args.numbers)
        except ValueError:
            fail(args.numbers + ' is not JSON')
    usage_lines(args.usage, None)


# ---------------------------------------------------------------- generic lines and the proof record


def cmd_line(args):
    said = value(args.record, args.label)
    if said is None:
        return
    if args.equals is not None and said.strip() != args.equals:
        fail(f'{args.record}: "{args.label}" reads "{said}", "{args.equals}" expected')
    if args.one_of and said.strip() not in args.one_of and head_word(said) not in args.one_of:
        fail(f'{args.record}: "{args.label}" reads "{said}", one of {args.one_of} expected')
    if args.match and not re.search(args.match, said):
        fail(f'{args.record}: "{args.label}" reads "{said}", which does not match {args.match}')


def gate_rules(body):
    """The gate rows of 09-GATES.md: (gating ids, report-only ids). A row whose criterion starts with `Not registered`
    is no rule of this run; a rule removed by a dated entry is no row any more."""
    gating, report = [], []
    for rule, rest, criterion in re.findall(r'^\| (G9-(?:OFF|MAIN|B|C|X)-[0-9]+)\b([^|]*)\|([^|]*)', body, re.M):
        if criterion.strip().startswith('Not registered') or rule in gating or rule in report:
            continue
        (report if 'report only' in rest else gating).append(rule)
    return gating, report


def cmd_proof(args):
    gating, report = gate_rules(text(GATES))
    if not gating:
        fail(GATES + ': no gate row found')
    body = text(args.record)
    for rule in gating:
        said = find(body, rule)
        if said is None or not re.match(r'^PASS\b', said):
            fail(f'{args.record}: "{rule}" reads "{said}"; PASS expected (a failed rule is recorded as failed and the proof is not closed)')
    for rule in report + list(PROOF_READINGS):
        if find(body, rule) is None:
            fail(f'{args.record}: no line "{rule}: ..." (report only, yet recorded)')
    check_exits(body, args.record)


def build_parser():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='command', required=True)

    def command(name, function, *options):
        one = sub.add_parser(name)
        one.set_defaults(function=function)
        for flags, extra in options:
            one.add_argument(*flags, **extra)

    opt = lambda *flags, **extra: (flags, extra)
    record, numbers_file = opt('--record', default=RECORD), opt('--numbers', default=NUMBERS)
    prices, usage = opt('--prices', default=PRICES), opt('--usage', default=USAGE)
    command('registered', cmd_registered, opt('--registered', action='append'), opt('--run-head', action='append'),
            opt('--record'), opt('--plan'))
    command('target', cmd_target, opt('--ref'), opt('--ref-file'), opt('--ref-env'), opt('--record10', default=REC10 + '/README.md'))
    command('ops-rows', cmd_ops_rows, opt('--operations', default=OPERATIONS), opt('--calls', required=True),
            opt('--prefix', required=True), record, opt('--label', default='operations lines'))
    command('export', cmd_export, opt('--dir', required=True), opt('--manifest'), opt('--require', action='append'),
            opt('--ignore', action='append'))
    command('inputs', cmd_inputs, opt('--dev', required=True), opt('--ranks', required=True), opt('--misses', required=True))
    command('patterns', cmd_patterns, record, numbers_file, opt('--label', action='append'), opt('files', nargs='*'))
    command('preflight', cmd_preflight, opt('--step', required=True), record, prices, usage,
            opt('--record10', default=REC10 + '/README.md'))
    command('spend', cmd_spend, opt('--step', default=PAID_STEP), record, prices, usage)
    for name, function in (('reading-a', cmd_reading_a), ('reading-b', cmd_reading_b), ('reading-c', cmd_reading_c),
                           ('reading-p', cmd_reading_p)):
        command(name, function, record, numbers_file)
    command('owner-steps', cmd_owner_steps, opt('--record', required=True), opt('--operations', default=OPERATIONS),
            opt('--steps', nargs='*'), opt('--writes', nargs='*'))
    command('no-text', cmd_no_text, opt('--base', default='origin/main'), opt('--allow', action='append'), numbers_file, usage)
    command('exits', cmd_exits, opt('record', nargs='+'))
    command('line', cmd_line, opt('--record', required=True), opt('--label', required=True), opt('--equals'),
            opt('--one-of', nargs='+'), opt('--match'))
    command('proof', cmd_proof, opt('--record', default=PROOF))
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
