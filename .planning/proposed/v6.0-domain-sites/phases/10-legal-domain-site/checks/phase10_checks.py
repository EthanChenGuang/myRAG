#!/usr/bin/env python3
"""Phase 10 check commands. Registered with 10-GATES.md (rule V-12); plans call them and never edit them.

Read-only: record files, private run files and git. Every command exits 0 only when each of its checks held;
otherwise it prints the failed checks and exits 1. Standard library only, except `scorecard-files`,
`scorecard-runs` and `attributes`, which import the repository's own contracts (run them with
`uv run --directory eval python`). No command writes a file or opens a network connection.
Paths are relative to the repository root unless absolute.

Usage lines read by `spend` (one JSON object per line): `provider`, `model`, `unit`, `quantity`, `reported_by`.
`reported_by` is `response` (the provider's API response reported the quantity; a line of an application run also
names `run`, its run directory, and `component`: `answer_input`, `answer_output` or `rerank:<count key>`, and the
quantity is recomputed from that run's traces) or `provider_report` (the provider's own usage report for the key and
the time window, saved by the owner; the line names the file as `source` with its `source_sha256`). Prices are never
read from a usage line: they come from the lines `price <row id> <provider> <model> <unit>: <usd per unit>` of the
plan's price file as it stood in the starting commit of each run.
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
TERM_HEADER = 'canonical,variants,language,kind,mode,enabled,note,source_language,target_language'.split(',')
CELEX = re.compile(r'^3[0-9]{4}[A-Z]{1,2}[0-9]{4}$')
ID_RULE = re.compile(r'^lg1-(rl|nr|mu|pt|df|dc|pp|n[1-4])-([hm])-[0-9]{4}-[0-9a-f]+$')
PUBLIC_FLOORS = {('multieurlex', 'dev'): 5000, ('multieurlex', 'test'): 5000, ('eurlex-sum', 'dev'): 187,
                 ('eurlex-sum', 'test'): 188, ('reserve', 'reserve'): 159}
UNANSWERED = re.compile(r'^(|\(?(open|pending|tbd|todo|unanswered|not answered|not decided|undecided|asked later|later|none|n/a|\?+|-+)\b.*|\?+|-+)$', re.I)
OWNER_STEPS = '.planning/research/legal/OWNER-STEPS.md'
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
        fail('10-GATES.md, configs/, checks/ or a registration file differs from HEAD')
    if git('status', '--porcelain', '--', *paths)[1]:
        fail('uncommitted or untracked file under 10-GATES.md, configs/, checks/ or a registration file')
    for head_file in run_heads or []:
        if not is_ancestor(last_commit(GATES), commit_of(head_file)):
            fail(f'{head_file}: the run started from a checkout without the registered gates')


def cmd_pushed(args):
    check_pushed(args.registered, args.run_head)


def listed_step(step, owner_steps):
    return re.search(r'(?<![0-9A-Za-z-])' + re.escape(step) + r'(?![0-9A-Za-z-])', text(owner_steps)) is not None


def cmd_preflight(args):
    """The owner's first command of an owner-started step (rules V-12, V-13, G5-10): every check that must hold before anything is sent."""
    check_pushed(list(args.registered or []) + ([args.prices] if args.prices else []), [])
    if args.prices and not price_table(text(args.prices)):
        fail(f'{args.prices}: no line "price <row id> <provider> <model> <unit>: <usd per unit>"')
    if args.decisions:
        check_decisions(args.decision_file, args.decisions)
    if args.egress:
        check_egress(args.record, args.egress_file, args.egress_decision_file or args.decision_file, args.egress, args.must_allow)
    if not listed_step(args.step, args.owner_steps):
        fail(f'step {args.step} is not listed in {args.owner_steps}, Part 6')
    if os.path.isfile(args.record) and re.search(r'^(?:[-*] )?`?owner-start breach ' + re.escape(args.step) + r'\b', text(args.record), re.M):
        fail(f'{args.record}: step {args.step} carries an owner-start breach')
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
        runs += [(name, os.path.join(parent, name)) for name in names if os.path.isfile(os.path.join(parent, name, 'run.json'))]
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


def check_decisions(record, numbers):
    body = text(record)
    for number in numbers:
        found = re.findall(r'^(?:[-*] )?`?decision ' + re.escape(number) + r': (.*)$', body, re.M)
        if not found:
            fail(f'decision {number} has no line in {record}')
        elif UNANSWERED.match(found[-1].strip().strip('`').strip()):
            fail(f'decision {number} is open: the owner has not answered it')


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
    number = integer(args.record, args.label)
    if number is not None and number < args.min:
        fail(f'{args.record}: "{args.label}" is {number}, at least {args.min} expected')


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


def cmd_golden_review(args):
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
    if args.draft_sha_record and value(args.draft_sha_record, args.draft_sha_label) != sha(args.draft[0]):
        fail(f'the draft file is not the one recorded as "{args.draft_sha_label}"')


def split_of(item_id):
    return 'dev' if int(hashlib.sha256(item_id.encode()).hexdigest()[:8], 16) % 100 < 70 else 'test'


def cmd_golden_freeze(args):
    cmd_golden_review(args)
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
        elif (match.group(2) == 'h') != by_reviewer or (review.get('status') == 'approved') != by_reviewer:
            fail(f'item {item["id"]}: marker or native_review does not follow the reviewer\'s returned mark (D-20)')
        elif match.group(1) in ('pt', 'n2', 'n3') and not by_reviewer:
            fail(f'item {item["id"]}: a point_in_time item or a refusal of kind 2 or 3 is frozen without the reviewer\'s approval (G3-5)')
        if item.get('provenance') not in ('claude_draft', 'paraphrased') or item.get('review_status') != 'approved':
            fail(f'item {item.get("id")}: provenance changed or item not approved (D-49)')
        approved += 1 if by_reviewer else 0
    if not approved:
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
    if check_item and any(question_key(item.get('question', '')) == check_item for item in items):
        fail('the check item of the review route was promoted into the real set (G14-2)')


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


def cmd_spend(args):
    """Spend recomputed from provider-reported quantities and the price table recorded before the first call (V-11, V-12)."""
    lines = rows(args.usage)
    table = price_table(text(args.prices))
    heads = [commit_of(path) for path in args.head or []]
    at_head = []
    for head in heads:
        code, body = git('show', f'{head}:{args.prices}')
        if code != 0:
            fail(f'{args.prices} is not in the starting commit {str(head)[:12]}: the price table was not recorded before that run')
        at_head.append(price_table(body) if code == 0 else {})
    if lines and not heads:
        fail('spend needs the starting commit of each run (--head): the price table must be shown to precede the first call')
    register = text(args.egress_file).splitlines() if lines else []
    allowed = '\n'.join(text(path) for path in (args.egress_record or [args.record])) if lines else ''
    total, covered = 0.0, {}
    for line in lines:
        key = (line.get('provider'), line.get('model'), line.get('unit'))
        quantity = line.get('quantity')
        if not all(isinstance(part, str) and part for part in key) or isinstance(quantity, bool) or not isinstance(quantity, (int, float)) or quantity < 0:
            fail('a usage line lacks its provider, model, unit or a quantity')
            break
        if line.get('reported_by') == 'response':
            if line.get('run'):
                covered[(os.path.normpath(line['run']), line.get('component'))] = quantity
        elif line.get('reported_by') == 'provider_report':
            if not line.get('source') or sha(line['source']) != line.get('source_sha256'):
                fail(f'a provider_report line of {key[0]} does not name the saved report file with its SHA-256')
        else:
            fail('a usage line does not carry a quantity the provider reported (reported_by must be response or provider_report)')
            break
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
    run_dirs = {os.path.normpath(path) for path in args.run_dir or []}
    for parent in args.runs_under or []:
        for base, _, names in os.walk(parent):
            if 'run.json' in names and 'traces.jsonl' in names:
                run_dirs.add(os.path.normpath(base))
    for run_dir in sorted(run_dirs):
        for component, amount in trace_usage(run_dir).items():
            if covered.get((run_dir, component)) != amount:
                fail(f'{run_dir}: the usage file has no line with the {component} quantity its traces report ({amount})')
    for (run_dir, component), quantity in covered.items():
        if run_dir not in run_dirs or trace_usage(run_dir).get(component) != quantity:
            fail(f'a usage line names {run_dir} {component}, which no checked run reports with that quantity')
    if not lines and not (args.allow_none and value(args.record, args.label, need=False) == '$0.00'):
        fail(args.usage + ' has no usage line')
    if total > args.cap + 1e-9:
        fail(f'recomputed spend ${total:.2f} is above the cap ${args.cap:.2f}')
    raw = value(args.record, args.label)
    match = re.match(r'^\$([0-9]+\.[0-9]{2})', raw or '')
    if raw is not None and (not match or abs(float(match.group(1)) - total) > 0.011):
        fail(f'"{args.label}: {raw}" differs from the recomputed ${total:.2f}')
    if args.shared_cap is not None:
        others = 0.0
        for pair in args.shared or []:
            record, _, label = pair.partition('::')
            found = re.match(r'^\$([0-9]+\.[0-9]{2})', value(record, label) or '')
            if not found:
                fail(f'{record}: "{label}" is not an amount')
            others += float(found.group(1)) if found else 0.0
        if total + others > args.shared_cap + 1e-9:
            fail(f'${total:.2f} with the ${others:.2f} already recorded is above the shared cap ${args.shared_cap:.2f}')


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


def cmd_owner_started(args):
    body, listed = text(args.record), text(args.owner_steps)
    for step in args.steps:
        mark = re.escape(step)
        if not re.search(r'^(?:[-*] )?`?owner started ' + mark + r': [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}', body, re.M):
            fail(f'{args.record}: no line "owner started {step}: <UTC time>" (rule V-13: the owner starts every paid or live step)')
        if re.search(r'^(?:[-*] )?`?owner-start breach ' + mark + r'\b', body, re.M):
            fail(f'{args.record}: step {step} carries an owner-start breach; its result is not accepted (rule V-13)')
        if not re.search(r'(?<![0-9A-Za-z-])' + mark + r'(?![0-9A-Za-z-])', listed):
            fail(f'step {step} is not listed in {args.owner_steps}, Part 6')
        if args.preflight_dir:
            # The owner's first command of the step: its saved output shows the pre-send checks passed and names the starting commit.
            path = os.path.join(args.preflight_dir, f'preflight-{step}.txt')
            said = [line.strip() for line in text(path).splitlines() if line.strip()]
            head = re.search(r'^preflight ' + mark + r' head=([0-9a-f]{40})$', '\n'.join(said), re.M)
            if not head or said[-1] != 'ok preflight' or any(line.startswith('FAIL') for line in said):
                fail(f'{path}: no passed preflight of step {step} (the registration, decision and egress checks run before the owner\'s first paid command)')
            elif not is_ancestor(last_commit(GATES), head.group(1)):
                fail(f'{path}: step {step} started from a checkout without the registered gates')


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
    """Rule V-13 as amended in revision 3: a step estimated under USD 3.00 runs without the owner; the estimate precedes the run."""
    record = text(args.record)
    flagged = False
    usage = [line for path in args.usage or [] for line in rows(path)]
    if args.usage and any(not line.get('step') for line in usage):
        fail('a usage line names no step: the actual cost of each step cannot be recomputed')
    for step in args.steps:
        mark = re.escape(step)
        path = os.path.join(args.preflight_dir, f'preflight-{step}.txt')
        said = [line.strip() for line in text(path).splitlines() if line.strip()]
        head = re.search(r'^preflight ' + mark + r' head=([0-9a-f]{40})$', '\n'.join(said), re.M)
        if not head or said[-1] != 'ok preflight' or any(line.startswith('FAIL') for line in said):
            fail(f'{path}: no passed preflight of step {step} (the registration, decision and egress checks precede every send)')
            continue
        if not is_ancestor(last_commit(GATES), head.group(1)):
            fail(f'{path}: step {step} started from a checkout without the registered gates')
        code, body = git('show', f'{head.group(1)}:{args.prices}')
        state, amount = step_estimate(body if code == 0 else '', step)
        owner = re.search(r'^(?:[-*] )?`?owner started ' + mark + r': [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}', record, re.M) is not None
        if re.search(r'^(?:[-*] )?`?owner-start breach ' + mark + r'\b', record, re.M):
            fail(f'{args.record}: step {step} carries an owner-start breach')
        if not listed_step(step, args.owner_steps):
            fail(f'step {step} is not listed in {args.owner_steps}, Part 6')
        automatic = state == 'estimated' and amount < AUTO_LIMIT and not flagged
        if state in ('missing', 'unpriced', 'inconsistent'):
            fail(f'step {step}: no usable estimate in {args.prices} at its starting commit {head.group(1)[:12]} ({state}): the estimate is written, committed and pushed before the run')
        elif not automatic and not owner:
            why = 'an earlier automatic step of this plan cost USD 3.00 or more' if flagged else ('its estimate is uncertain' if state == 'uncertain' else f'its estimate is ${amount:.2f}')
            fail(f'step {step} needs the owner\'s yes ({why}): no line "owner started {step}: <UTC time>" (rule V-13)')
        if args.usage:
            table = price_table(text(args.prices))
            actual = sum(line['quantity'] * table.get((line.get('provider'), line.get('model'), line.get('unit')), (None, 0.0))[1] for line in usage if line.get('step') == step and isinstance(line.get('quantity'), (int, float)))
            said_actual = re.findall(r'^(?:[-*] )?`?actual ' + mark + r': \$([0-9]+\.[0-9]{2})', record, re.M)
            if not said_actual or abs(float(said_actual[-1]) - actual) > 0.011:
                fail(f'{args.record}: the line "actual {step}: $<amount>" is missing or differs from the recomputed ${actual:.2f}')
            over = actual >= AUTO_LIMIT and automatic
            if over and not re.search(r'^(?:[-*] )?`?auto step over estimate ' + mark + r': \$', record, re.M):
                fail(f'{args.record}: step {step} ran automatically and cost ${actual:.2f}; the line "auto step over estimate {step}: $<amount>" is required, and the later paid steps of the plan are owner-started')
            flagged = flagged or over
        flagged = flagged or re.search(r'^(?:[-*] )?`?auto step over estimate ' + mark + r': \$', record, re.M) is not None


def cmd_term_iso(args):
    with_dictionary, empty = rows(args.l), rows(args.e)
    matches = lambda trace: (trace.get('stage_counts') or {}).get('terminology', {}).get('matches')
    if not any((matches(trace) or 0) >= 1 for trace in with_dictionary):
        fail('no request from organisation L shows a terminology match: the empty reading from E proves nothing (G10-6)')
    if not empty or any(matches(t) != 0 or (t.get('stage_status') or {}).get('terminology') != 'ok' for t in empty):
        fail('a request from organisation E shows a match, or its terminology stage did not run (G10-6)')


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


def cmd_verdict(args):
    record = os.path.join(args.rec, 'scorecard.md')
    arms, _ = scorecard_arms(args.rec, args.configs)
    verdict = value(record, 'verdict') or ''
    # T-10-103: the files the verdict reads are the ones plan 10-21 listed, hashed and pushed.
    manifest_path = os.path.join(args.priv, 'scorecard', 'MANIFEST.sha256')
    listed = manifest_files(args.priv)
    if not listed or recorded_by_runs(record, 'scorecard reports manifest sha256') != sha(manifest_path):
        fail('MANIFEST.sha256 is empty or is not the manifest whose hash plan 10-21 committed')
    for rel, digest in sorted(listed.items()):
        if sha(os.path.join(args.priv, rel)) != digest:
            fail(f'{rel} differs from its manifest line')
    for arm in arms:
        if not real_reads(record, arm) and os.path.normpath(f'scorecard/{arm}/real/report.json') not in listed:
            fail(f'{arm}: its real-set report is not listed in the manifest')
    # G16-7: the public-kind line follows what plan 10-21 recorded about the public-test runs.
    runs = recorded_by_runs(record, 'public kind runs') or ''
    public = value(record, 'public kind (probe S, derived, retriever stack only)') or ''
    if runs == 'scored':
        if public not in ('not shown worse', 'shown worse', 'not run (failed)'):
            fail(f'public kind line "{public}" is none of the readings of a scored public kind')
        if public != 'not run (failed)' and not any(rel.startswith('public' + os.sep + 'test' + os.sep) for rel in listed):
            fail('the public kind is read, yet the manifest lists no public-test ranking file')
    elif runs in ('not run (cap)', 'not run (failed)', 'not run (owner decision 32)'):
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
    public = value(record, 'public kind (probe S, derived, retriever stack only)') or ''
    better = passed and public == 'not shown worse'
    if verdict.startswith('better') != better or not (verdict.startswith('better') or verdict.startswith('no_gain')):
        fail(f'verdict "{verdict}" does not follow rule G16-6: every gating read passed is {passed}, public kind reads "{public}"')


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
    """Rules G8-3 and G11-2: which chunking profile the candidates of a run belong to, from the saved read query; decides the structure reading."""
    profiles = {str(line.get('chunk_id')).lower(): line.get('chunking_profile_id') for line in rows(args.profiles)}
    traces = rows(os.path.join(args.run, 'traces.jsonl'))
    total = other = unknown = 0
    for trace in traces:
        for candidate in trace.get('candidates') or []:
            total += 1
            found = profiles.get(str(candidate.get('chunk_id')).lower())
            unknown += 1 if found is None else 0
            other += 1 if found is not None and found != args.profile else 0
    first = [profiles.get(str(c.get('chunk_id')).lower()) for c in (traces[0].get('candidates') or [])] if traces else []
    if unknown or not total:
        fail(f'{unknown} of {total} candidate chunk ids of the run are not in the saved read query (or the run has no candidate)')
        return
    if value(args.record, args.sha_label) != sha(args.profiles):
        fail(f'the saved read query is not the file recorded as "{args.sha_label}"')
    differs = True
    if args.base:
        base = first_trace(args.base).get('retrieval_config_hash')
        differs = bool(base) and first_trace(args.run).get('retrieval_config_hash') not in (None, base)
    served = bool(first) and all(found == args.profile for found in first) and other == 0 and differs
    print(f'candidates of profile {args.profile}: {total - other} of {total}; first trace: {sum(1 for f in first if f == args.profile)} of {len(first)}; override reached retrieval: {differs}')
    reading = value(args.record, args.label) or ''
    if served and reading not in ('kept', 'not kept'):
        fail(f'the run was served from profile {args.profile}, so "{args.label}" must read kept or not kept, not "{reading}"')
    if not served and reading != 'not run (profile not servable per request)':
        fail(f'the run was not served from profile {args.profile} alone, so "{args.label}" must read "not run (profile not servable per request)", not "{reading}"')
    if integer(args.record, 'candidates of another profile in the structure run') != other:
        fail('"candidates of another profile in the structure run" differs from the recomputed count')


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
    """Rule G14-2: the route check of the review station is one evidence search that returned a passage, read from the station's own log line."""
    counts = re.findall(r'\[Review\] search\b.*?count: ([0-9]+)', text(args.log))
    if not counts or int(counts[-1]) < 1:
        fail(f'{args.log}: no "[Review] search" line with a count of at least 1: the evidence search of the station did not return a passage')
    elif integer(args.record, 'review route check: evidence search passages') != int(counts[-1]):
        fail('"review route check: evidence search passages" differs from the station log line')
    if re.search(r'(?i)(sk-|eyJ|service_role|secret)', text(args.log)):
        fail(f'{args.log}: holds something that looks like a key; only the "[Review] search" line belongs in it')


REVIEW_SIZES = {'1': 150, '2': 250}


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
    strata = {}
    for row in pack:
        key = (row.get('source'), row.get('round') or '1', row.get('stratum'))
        seen = strata.setdefault(key, [0, 0])
        seen[0] += 1
        seen[1] += 1 if marks.get(row.get('review_key')) == 'reject' else 0
    for (source, rnd, stratum), (size, rejected) in sorted(strata.items(), key=str):
        print(f'source {source} round {rnd} stratum {stratum}: {rejected} of {size} rejected')
    approved = sum(1 for row in (csv_rows(args.table) if args.table else []) if row.get('mark') in ('approve', 'added'))
    for source in ('1', '2'):
        if lines[source].startswith('not used (owner decision 34)') and source == '2':
            if any(key[0] == '2' for key in strata):
                fail('IATE is recorded as not used, yet the pack samples it')
            continue
        first = {key: seen for key, seen in strata.items() if key[0] == source and key[1] == '1'}
        again = {key: seen for key, seen in strata.items() if key[0] == source and key[1] == '2'}
        size = sum(seen[0] for seen in first.values())
        built = integer(record, f'source {source} sets before review')
        wanted = min(REVIEW_SIZES[source] + (50 if any(key[2] == 'deprecated' for key in first) else 0), built or 0)
        if size < wanted:
            fail(f'source {source}: {size} sampled rows, the registered sample is {wanted} (G6-8)')
        over = lambda found: any(seen[1] * 10 > seen[0] for seen in found.values())
        importable = bool(first) and (not over(first) or (bool(again) and not over(again)))
        if lines[source] != ('importable' if importable else 'not importable'):
            fail(f'"source {source} reviewed: {lines[source]}" does not follow the returned marks, which give "{"importable" if importable else "not importable"}" (G6-8)')
    if lines['3'] != ('importable' if approved else 'not importable'):
        fail(f'"source 3 reviewed: {lines["3"]}" does not follow the returned table, which approves {approved} row(s) (G6-8)')
    if integer(record, 'sample rows marked') != len(pack) - len(unmarked):
        fail('"sample rows marked" differs from the returned file')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)

    def command(name, function, *options):
        one = sub.add_parser(name)
        one.set_defaults(function=function)
        for flags, extra in options:
            one.add_argument(*flags, **extra)

    path = lambda *flags, **extra: (flags, extra)
    command('pushed', cmd_pushed, path('--run-head', action='append'), path('--registered', action='append'))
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
    command('atleast', cmd_atleast, path('--record', required=True), path('--label', required=True), path('--min', type=int, default=1))
    command('jsonl', cmd_jsonl, path('--file', required=True), path('--min', type=int, default=1))
    command('sha', cmd_sha, path('--file', required=True), path('--record', required=True), path('--label', required=True))
    command('public-ids', cmd_public_ids, path('--file', required=True), path('--sha-record'), path('--sha-label', default='public-ids.json sha256'),
            path('--moved-record'), path('--moved-label', default='removed by the cross-set rule'))
    command('overlap', cmd_overlap, path('--manifest', required=True), path('--public', required=True), path('--overlap', required=True))
    draft = (path('--draft', action='append', required=True), path('--draft-sha-record'), path('--draft-sha-label', default='draft file sha256'))
    command('golden-review', cmd_golden_review, path('--returned', required=True), path('--min', type=int, default=150), *draft)
    command('golden-freeze', cmd_golden_freeze, path('--all', required=True), path('--dev', required=True), path('--test', required=True),
            path('--returned', required=True), path('--record', required=True), path('--min', type=int, default=150), *draft)
    command('real-freeze', cmd_real_freeze, path('--golden', required=True), path('--split-manifest', required=True), path('--record', required=True))
    command('terms', cmd_terms, path('--dir', required=True), path('--table'), path('--sha-record'), path('--source-record'), path('--review-record'))
    command('term-review', cmd_term_review, path('--pack', required=True), path('--returned', required=True), path('--table'), path('--record', required=True))
    command('tiers', cmd_tiers, path('--manifest', required=True), path('--overlap', required=True), path('--public', required=True),
            path('--draw', required=True), path('--record', required=True))
    command('exp1-subset', cmd_exp1_subset, path('--subset', required=True), path('--questions'), path('--manifest', required=True),
            path('--overlap', required=True), path('--record', required=True))
    command('miss-causes', cmd_miss_causes, path('--ranks', required=True), path('--misses', required=True), path('--record', required=True))
    command('attributes', cmd_attributes, path('--schema', required=True), path('--rows', required=True), path('--record', required=True),
            path('--definitions', type=int, default=11))
    command('chunking-status', cmd_chunking_status, path('--before', required=True), path('--after', required=True), path('--profile', required=True),
            path('--allow-missing', action='store_true'))
    command('profile-served', cmd_profile_served, path('--run', required=True), path('--profiles', required=True), path('--profile', required=True),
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
            path('--runs-under', action='append'), path('--shared-cap', type=float), path('--shared', action='append'))
    command('preflight', cmd_preflight, path('--step', required=True), path('--record', required=True), path('--registered', action='append'),
            path('--prices'), path('--decisions', nargs='*'), path('--egress', nargs='*'), path('--must-allow', nargs='*'),
            path('--egress-file', default=REC + '/egress.md'), path('--decision-file', default=REC + '/README.md'),
            path('--egress-decision-file'), path('--owner-steps', default=OWNER_STEPS))
    command('term-iso', cmd_term_iso, path('--l', required=True), path('--e', required=True))
    command('isolation', cmd_isolation, path('--file', required=True), path('--full', required=True), path('--empty', default='E'),
            path('--min', type=int, default=5), path('--full-outcome', default='answered'),
            path('--empty-outcome', default='information_not_available'))
    command('prompt-identity', cmd_prompt_identity, path('--general', required=True), path('--legal', required=True), path('--items', required=True))
    command('iso-runs', cmd_iso_runs, path('--full', required=True), path('--empty', required=True), path('--min', type=int, default=5))
    command('auto-step', cmd_auto_step, path('--record', required=True), path('--preflight-dir', required=True), path('--prices', required=True),
            path('--usage', action='append'), path('--owner-steps', default=OWNER_STEPS), path('steps', nargs='+'))
    command('owner-started', cmd_owner_started, path('--record', required=True), path('--owner-steps', default=OWNER_STEPS),
            path('--preflight-dir'), path('steps', nargs='+'))
    for name, function in (('scorecard-files', cmd_scorecard_files), ('scorecard-runs', cmd_scorecard_runs), ('verdict', cmd_verdict)):
        command(name, function, path('--rec', default=REC), path('--priv', default=PRIV), path('--configs', default=CONFIGS),
                path('--ledger', default='eval/decisions/test-split-ledger.jsonl'))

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
