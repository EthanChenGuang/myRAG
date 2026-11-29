#!/usr/bin/env python3
"""Phase 10 check commands. Registered with 10-GATES.md (rule V-12); plans call them and never edit them.

Read-only: record files, private run files and git. Every command exits 0 only when each of its checks held;
otherwise it prints the failed checks and exits 1. Standard library only, except `scorecard-files` and
`scorecard-runs`, which import the repository's own contracts (run them with `uv run --directory eval python`).
Paths are relative to the repository root unless absolute.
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
RECORDED = {'RAG_OPENAI_EMBEDDINGS_VIA', 'RAG_PARSER', 'RAG_APP_INTERNAL_URL', 'RAG_DOMAIN_EXPERT_REVIEW'}
TERM_HEADER = 'canonical,variants,language,kind,mode,enabled,note,source_language,target_language'.split(',')
CELEX = re.compile(r'^3[0-9]{4}[A-Z]{1,2}[0-9]{4}$')
ID_RULE = re.compile(r'^lg1-(rl|nr|mu|pt|df|dc|pp|n[1-4])-([hm])-[0-9]{4}-[0-9a-f]+$')
PUBLIC_FLOORS = {('multieurlex', 'dev'): 5000, ('multieurlex', 'test'): 5000, ('eurlex-sum', 'dev'): 187,
                 ('eurlex-sum', 'test'): 188, ('reserve', 'reserve'): 159}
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


def cmd_pushed(args):
    paths = registered_paths()
    commit = last_commit(*paths)
    code, branch = git('rev-parse', '--abbrev-ref', 'HEAD')
    if code != 0 or branch == 'HEAD':
        fail('no named branch is checked out')
    elif git('fetch', '-q', 'origin', branch)[0] != 0:
        fail(f'cannot fetch origin/{branch}: the branch is not on the remote')
    elif not is_ancestor(commit, 'FETCH_HEAD'):
        fail(f'registration commit {commit} is not on origin/{branch}: push before the run')
    if git('diff', '--quiet', 'HEAD', '--', *paths)[0] != 0:
        fail('10-GATES.md, configs/ or checks/ differs from HEAD')
    if git('status', '--porcelain', '--', *paths)[1]:
        fail('uncommitted or untracked file under 10-GATES.md, configs/ or checks/')
    for head_file in args.run_head or []:
        head = text(head_file).strip()
        if not is_ancestor(last_commit(GATES), head):
            fail(f'{head_file}: the run started from a checkout without the registered gates')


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
    for arm, run_dir in runs:
        check_run(arm, run_dir, expected, prompt)


def lexical_ranks(run_dir):
    out = {}
    for trace in rows(os.path.join(run_dir, 'traces.jsonl')):
        ranks = {c['chunk_id']: c['legs']['lexical:0'] for c in trace.get('candidates', []) if 'lexical:0' in (c.get('legs') or {})}
        out[trace.get('item_id')] = ranks
    return out


def cmd_bm25(args):
    log = text(args.log)
    ready = re.findall(r'RAG_LEXICAL_SCORING=bm25: tenants with ready lexical statistics: ([0-9]+)', log)
    if not ready or int(ready[-1]) < 1:
        fail('the process log lacks the startup line of BM25 scoring with at least one ready tenant (G8-3 b)')
    if 'rag_bm25_search_chunks failed' in log:
        fail('the process log holds a failed BM25 call (G8-3 b)')
    if args.control:
        bm25, twin = lexical_ranks(args.run), lexical_ranks(args.control)
        both = [i for i in bm25 if i in twin and len(bm25[i]) >= args.min_chunks and len(twin[i]) >= args.min_chunks]
        different = sum(1 for i in both if bm25[i] != twin[i])
        print(f'lexical ranking differs from the ts_rank_cd twin: {different} of {len(both)}')
        if len(both) < args.min_items:
            fail(f'only {len(both)} comparable items, {args.min_items} needed (G8-3 c)')
        elif different * 2 < len(both):
            fail(f'lexical ranking equals the ts_rank_cd twin on more than half of the items (G8-3 c)')


def cmd_decisions(args):
    body = text(args.record)
    for number in args.numbers:
        found = re.findall(r'^(?:[-*] )?`?decision ' + re.escape(number) + r': (.*)$', body, re.M)
        if not found:
            fail(f'decision {number} has no line in {args.record}')
        elif found[-1].strip().strip('`').lower().startswith('open') or not found[-1].strip():
            fail(f'decision {number} is open: the owner has not answered it')


def cmd_egress(args):
    register, decisions, record = text(args.egress_file).splitlines(), text(args.decision_file), text(args.record)
    blocked = False
    for row in args.rows:
        lines = [line for line in register if line.startswith(f'| {row} |')]
        verified = len(lines) == 1 and 'not verified' not in lines[0] and 'host not chosen' not in lines[0]
        answered = re.search(r'^(?:[-*] )?`?decision 32 \(i\) ' + re.escape(row) + r': yes\b', decisions, re.M) is not None
        allowed = verified and answered
        blocked = blocked or not allowed
        if f'egress {row}: {"allowed" if allowed else "not allowed"}' not in record:
            fail(f'{args.record}: needs the line "egress {row}: {"allowed" if allowed else "not allowed"}" (G5-10)')
        if row in (args.must_allow or []) and not allowed:
            fail(f'vendor row {row} is not verified or not allowed for evaluation text: stop and report (G5-10)')
    if blocked and 'not run (owner decision 32)' not in record:
        fail(f'{args.record}: a vendor is not allowed, so an arm must read "not run (owner decision 32)"')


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
    match = re.match(r'^([0-9]+) of ([0-9]+)\b', raw or '')
    if raw is not None and (not match or match.group(1) != match.group(2) or int(match.group(1)) < args.min):
        fail(f'{args.record}: "{args.label}: {raw}" must read N of N with N at least {args.min}')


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


def cmd_golden_review(args):
    try:
        marks = review_marks(args.returned)
    except OSError:
        marks = {}
    if len(marks) < args.min:
        fail(f'the returned review file holds {len(marks)} marked items, at least {args.min} needed (G3-5, D-20)')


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
        key = hashlib.sha256(item.get('question', '').encode('utf-8')).hexdigest()[:16]
        by_reviewer = marks.get(key) == 'approve'
        review = item.get('native_review') or {}
        if not match or split_of(item['id']) != item.get('split'):
            fail(f'item {item.get("id")}: id shape or hash split does not agree with its split (G3-7)')
        elif (match.group(2) == 'h') != by_reviewer or (review.get('status') == 'approved') != by_reviewer:
            fail(f'item {item["id"]}: marker or native_review does not follow the reviewer\'s returned mark (D-20)')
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


def term_rows(path):
    with open(path, encoding='utf-8-sig', newline='') as handle:
        return list(csv.reader(handle))


def term_set(canonical, variants):
    return frozenset(t.strip().lstrip("'").casefold() for t in [canonical, *variants.split('|')] if t.strip())


def cmd_terms(args):
    names = sorted(n for n in (os.listdir(args.dir) if os.path.isdir(args.dir) else []) if n.endswith('.csv'))
    files = [n for n in names if 'candidates' not in n]
    table = []
    if args.table:
        with open(args.table, encoding='utf-8-sig', newline='') as handle:
            table = [term_set(r['canonical'], r.get('variants', '')) for r in csv.DictReader(handle) if r.get('mark') in ('approve', 'added')]
        if not table:
            fail('the reviewer\'s abbreviation table has no approved row (G6-7)')
    data = {'s1': 0, 'union': 0}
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
            if row[3] == 'abbreviation' or 'workaround' in row[6]:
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


def cmd_spend(args):
    lines = rows(args.usage)
    total = 0.0
    for line in lines:
        if line.get('reported_by') != 'response' or not isinstance(line.get('quantity'), (int, float)):
            fail('a usage line does not carry the quantity the provider reported')
            break
        total += line['quantity'] * line['usd_per_unit']
    if not lines and not (args.allow_none and value(args.record, args.label, need=False) == '$0.00'):
        fail(args.usage + ' has no usage line')
    if total > args.cap + 1e-9:
        fail(f'recomputed spend ${total:.2f} is above the cap ${args.cap:.2f}')
    raw = value(args.record, args.label)
    match = re.match(r'^\$([0-9]+\.[0-9]{2})', raw or '')
    if raw is not None and (not match or abs(float(match.group(1)) - total) > 0.011):
        fail(f'"{args.label}: {raw}" differs from the recomputed ${total:.2f}')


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


def real_reads(record, arm):
    """True when the record registers the arm's read of the real set as not run (G16-8)."""
    return re.search(r'^(?:[-*] )?`?read ' + re.escape(arm) + r'\.real: not run \((failed|cap|owner decision 32)\)', text(record), re.M) is not None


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
    if not mine or len(names) != len(set(names)) or len(mine) > 9 or not all(l.registered and l.golden_set == 'private' for l in mine):
        fail('the ledger lines of this plan hash are missing, repeated, more than nine, unregistered or not private (G16-8)')
    registration = last_commit(*registered_paths())
    population = load_gate_population(Path(CONFIGS, 'gate-population.legal.json'))[0]
    sealed = count_lines(os.path.join(args.priv, 'real/golden.jsonl'))
    sealed_gated = integer(os.path.join(args.rec, 'real-set.md'), 'gated items')
    prompt = EMPTY
    if value(os.path.join(args.rec, 'configuration.md'), 'legal prompt in the candidate', need=False) == 'yes':
        prompt = value(os.path.join(args.rec, 'prompt-arm.md'), 'legal prompt sha256')
    for arm in arms:
        line = next((l for l in mine if l.config_name == arm + '.real'), None)
        if line is None:
            fail(f'{arm}: no ledger line for its read of the real set')
            continue
        if real_reads(record, arm):
            continue
        run_dir = os.path.join(args.priv, 'scorecard', arm)
        check_run(arm, run_dir, sealed, prompt if arm == 'legal-candidate' else EMPTY, order_paths=[])
        try:
            manifest = json.loads(Path(run_dir, 'run.json').read_text(encoding='utf-8'))
            report = EvalReport.model_validate_json(Path(run_dir, 'real', 'report.json').read_bytes())
        except Exception as error:
            fail(f'{arm}: run.json or real/report.json cannot be read ({error})')
            continue
        if not is_ancestor(registration, manifest.get('git_sha')):
            fail(f'{arm}: the run started before the registration commit')
        moment = lambda stamp: datetime.fromisoformat(str(stamp).replace('Z', '+00:00'))
        if moment(line.used_at) >= moment(manifest['created_at']):
            fail(f'{arm}: the ledger line is not earlier than its run (G16-8)')
        gated = len(report_gate_items(report.items, report.golden_filter.gate_split, 'real', population))
        if report.gate_population != 'real' or gated != sealed_gated:
            fail(f'{arm}: {gated} gated items on population {report.gate_population}; the sealed gated count is {sealed_gated} (G16-3)')


def cmd_verdict(args):
    record = os.path.join(args.rec, 'scorecard.md')
    arms, _ = scorecard_arms(args.rec, args.configs)
    verdict = value(record, 'verdict') or ''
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)

    def command(name, function, *options):
        one = sub.add_parser(name)
        one.set_defaults(function=function)
        for flags, extra in options:
            one.add_argument(*flags, **extra)

    path = lambda *flags, **extra: (flags, extra)
    command('pushed', cmd_pushed, path('--run-head', action='append'))
    command('run', cmd_run, path('--run', action='append'), path('--runs-under', action='append'), path('--min-runs', type=int, default=1),
            path('--items'), path('--count-record'), path('--count-label', default='dev items'), path('--items-sha-record'),
            path('--items-sha-label', default='dev file sha256'), path('--prompt-record'), path('--prompt-label', default='legal prompt sha256'))
    command('bm25', cmd_bm25, path('--run', required=True), path('--log', required=True), path('--control'),
            path('--min-items', type=int, default=30), path('--min-chunks', type=int, default=5))
    command('decisions', cmd_decisions, path('--record', default=REC + '/README.md'), path('numbers', nargs='+'))
    command('egress', cmd_egress, path('--record', required=True), path('--egress-file', default=REC + '/egress.md'),
            path('--decision-file', default=REC + '/README.md'), path('--must-allow', nargs='*'), path('rows', nargs='+'))
    command('items', cmd_items, path('--file', required=True), path('--min', type=int, default=1), path('--split'),
            path('--sha-record'), path('--sha-label'), path('--count-record'), path('--count-label'))
    command('nofn', cmd_nofn, path('--record', required=True), path('--label', required=True), path('--min', type=int, default=1))
    command('atleast', cmd_atleast, path('--record', required=True), path('--label', required=True), path('--min', type=int, default=1))
    command('jsonl', cmd_jsonl, path('--file', required=True), path('--min', type=int, default=1))
    command('sha', cmd_sha, path('--file', required=True), path('--record', required=True), path('--label', required=True))
    command('public-ids', cmd_public_ids, path('--file', required=True), path('--sha-record'), path('--sha-label', default='public-ids.json sha256'))
    command('overlap', cmd_overlap, path('--manifest', required=True), path('--public', required=True), path('--overlap', required=True))
    command('golden-review', cmd_golden_review, path('--returned', required=True), path('--min', type=int, default=150))
    command('golden-freeze', cmd_golden_freeze, path('--all', required=True), path('--dev', required=True), path('--test', required=True),
            path('--returned', required=True), path('--record', required=True), path('--min', type=int, default=150))
    command('real-freeze', cmd_real_freeze, path('--golden', required=True), path('--split-manifest', required=True), path('--record', required=True))
    command('terms', cmd_terms, path('--dir', required=True), path('--table'), path('--sha-record'))
    command('train-only', cmd_train_only, path('--chunks', required=True), path('--doc-map', required=True), path('--manifest', required=True),
            path('--overlap', required=True), path('--min', type=int, default=1))
    command('spend', cmd_spend, path('--usage', required=True), path('--cap', type=float, required=True), path('--record', required=True), path('--label', required=True),
            path('--allow-none', action='store_true'))
    command('term-iso', cmd_term_iso, path('--l', required=True), path('--e', required=True))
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
    except (OSError, KeyError, ValueError, TypeError) as error:
        fail(f'{type(error).__name__}: {error}')
    finish(args.command)


if __name__ == '__main__':
    main()
