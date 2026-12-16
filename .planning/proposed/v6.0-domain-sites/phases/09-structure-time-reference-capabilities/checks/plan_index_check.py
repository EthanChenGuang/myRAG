#!/usr/bin/env python3
"""Planning aid for Phase 9: checks 09-PLAN-INDEX.md mechanically. No gate, reading or record rests on it.

Call: python3 -I <phase directory>/checks/plan_index_check.py [--plans] [--index <file>] [--self-test]
Read-only, standard library only, no network, no git. Exit 0 with `ok plan-index` only when every check held;
otherwise `FAIL plan-index` and one line per failed check on the error stream, exit 1.

What it reads in the index (tables are found by their header row):
  Waves              every plan in one wave; the same wave as its row of the plan table
  Plans              ids 09-02 to 09-33 once each, nine cells a row; a wave after every dependency; `Auto` yes or no;
                     in "Owned files" every back-ticked text is a path or a pattern with `*`
  ownership          no path owned by two plans of one wave (patterns count for every path they match)
  Hot files          every path owned by two or more plans is in the table with those plans in rising wave order;
                     a row that reads `<plan> only` names paths only that plan owns
  Task outline       one row a plan; a checkpoint task only in a plan whose `Auto` is no, and the reverse
  Migrations by role five roles, candidates distinct, none below 1037 (D-50), each equal to its plan's row and path
  Requirement coverage, Decision coverage (D-10 to D-50), Threat-id ranges (eight ids a plan, disjoint, after T-09-14)
With --plans, for every 09-NN-PLAN.md beside the index: `wave`, `depends_on`, `autonomous` and `requirements` equal the
row, every `files_modified` path is owned by the plan, no path is in two plans of one wave, and every threat id is in
the plan's range.
"""
import argparse
import fnmatch
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PHASE = os.path.dirname(HERE)
INDEX = os.path.join(PHASE, '09-PLAN-INDEX.md')
FIRST_PLAN, LAST_PLAN = 2, 33
FIRST_DECISION, LAST_DECISION = 10, 50
BUILT, MEASURED = range(4, 11), range(1, 4)
MIN_MIGRATION = 1037
TAKEN = {1019, 1034, 1035, 1036}
RANGE_SIZE, LAST_USED_THREAT = 8, 14
ROOT_FILES = {'package.json', 'AGENTS.md', 'README_RAG_PIPELINE.md'}
ROOTS = ('src/', 'scripts/', 'tests/', 'config/', 'eval/', 'rag-sidecar/', 'supabase/', '.planning/')

FAILS = []


def fail(message):
    FAILS.append(message)


def cells(line):
    return [cell.strip() for cell in re.split(r'(?<!\\)\|', line.strip().strip('|'))]


def tables(body):
    """Every markdown table of a text as (header cells, list of row cell lists)."""
    out, lines, at = [], body.splitlines(), 0
    while at < len(lines):
        if lines[at].startswith('|') and at + 1 < len(lines) and re.match(r'^\|[\s:|-]+\|\s*$', lines[at + 1]):
            header, rows, at = cells(lines[at]), [], at + 2
            while at < len(lines) and lines[at].startswith('|'):
                rows.append(cells(lines[at]))
                at += 1
            out.append((header, rows))
        else:
            at += 1
    return out


def table(found, *start):
    hits = [rows for header, rows in found if tuple(header[:len(start)]) == start]
    if len(hits) != 1:
        fail(f'table "{" | ".join(start)}": found {len(hits)} times, once expected')
        return []
    return hits[0]


def plan_ids(text):
    return re.findall(r'\b09-[0-9]{2}\b', text)


def ticked(text):
    return re.findall(r'`([^`]+)`', text)


def is_path(token):
    return ' ' not in token and (token in ROOT_FILES or token.startswith(ROOTS))


def overlap(one, other):
    """Two owned paths meet when they are equal, when one is a pattern the other matches, or a folder holding it."""
    if one == other or fnmatch.fnmatchcase(one, other) or fnmatch.fnmatchcase(other, one):
        return True
    return (one.endswith('/') and other.startswith(one)) or (other.endswith('/') and one.startswith(other))


def read_plans(found):
    plans = {}
    for row in table(found, 'Plan', 'Title', 'Wave', 'Depends on', 'Requirements', 'Auto', 'Migration', 'Owned files'):
        if len(row) != 9:
            fail(f'plan table: the row of {row[0]} has {len(row)} cells, 9 expected (a `|` inside a cell?)')
            continue
        plan, _, wave, depends, requirements, auto, migration, owned, _ = row
        if plan in plans:
            fail(f'{plan}: two rows in the plan table')
        if not wave.isdigit() or auto not in ('yes', 'no'):
            fail(f'{plan}: wave "{wave}" or Auto "{auto}" does not read as a number and yes or no')
            continue
        paths = ticked(owned)
        for token in paths:
            if not is_path(token):
                fail(f'{plan}: `{token}` in "Owned files" is not a repository path (only paths stand in back-ticks there)')
        if not paths:
            fail(f'{plan}: owns no file')
        candidate = re.search(r'role ([1-5]) \(candidate ([0-9]{4})\)', migration)
        plans[plan] = {
            'wave': int(wave), 'depends': [] if depends.startswith('none') else plan_ids(depends),
            'requirements': sorted(set(re.findall(r'CAP-[0-9]{2}', requirements))), 'auto': auto == 'yes',
            'paths': paths, 'role': candidate and (int(candidate.group(1)), int(candidate.group(2))),
        }
    wanted = ['09-%02d' % n for n in range(FIRST_PLAN, LAST_PLAN + 1)]
    for plan in wanted:
        if plan not in plans:
            fail(f'{plan}: no row in the plan table')
    for plan in plans:
        if plan not in wanted:
            fail(f'{plan}: a row outside 09-{FIRST_PLAN:02d} to 09-{LAST_PLAN:02d}')
    return plans


def check_waves(found, plans):
    seen = {}
    for row in table(found, 'Wave', 'Plans', 'Theme'):
        for plan in plan_ids(row[1]):
            if plan in seen:
                fail(f'{plan}: in two rows of the wave table')
            seen[plan] = int(row[0])
    for plan, one in plans.items():
        if seen.get(plan) != one['wave']:
            fail(f'{plan}: wave {one["wave"]} in the plan table, {seen.get(plan)} in the wave table')
        for needed in one['depends']:
            if needed not in plans:
                fail(f'{plan}: depends on {needed}, which has no row')
            elif plans[needed]['wave'] >= one['wave']:
                fail(f'{plan} (wave {one["wave"]}) depends on {needed} (wave {plans[needed]["wave"]}): a wave comes after every dependency')
        if not one['depends'] and one['wave'] != 1:
            fail(f'{plan}: no dependency, yet wave {one["wave"]}')


def check_ownership(plans, key='paths', where='the plan table'):
    names = sorted(plans)
    for at, plan in enumerate(names):
        for other in names[at + 1:]:
            if plans[plan]['wave'] != plans[other]['wave']:
                continue
            for mine in plans[plan][key]:
                for theirs in plans[other][key]:
                    if overlap(mine, theirs):
                        fail(f'wave {plans[plan]["wave"]}: {plan} and {other} both own `{mine}`' + ('' if mine == theirs else f' (as `{theirs}`)') + f' in {where}')


def check_hot_files(found, plans):
    rows = []
    for row in table(found, 'File', 'Plans, in order', 'Rule'):
        tokens, listed = ticked(row[0]), plan_ids(row[1])
        for token in tokens:
            if not is_path(token):
                fail(f'hot files: `{token}` is not a repository path')
        if 'only' in row[1]:
            for token in tokens:
                for plan, one in plans.items():
                    if plan not in listed and any(overlap(token, mine) for mine in one['paths']):
                        fail(f'hot files: `{token}` reads "{row[1]}", yet {plan} owns it too')
        else:
            waves = [int(wave) for wave in re.findall(r'09-[0-9]{2} \(([0-9]+)', row[1])]
            if len(waves) != len(listed) or waves != sorted(set(waves)):
                fail(f'hot files: "{row[1]}" is not a list of plans with rising waves')
            for plan, wave in zip(listed, waves):
                if plan in plans and plans[plan]['wave'] != wave:
                    fail(f'hot files: {plan} is wave {plans[plan]["wave"]}, the row of `{tokens[0]}` says {wave}')
        for plan in listed:
            if plan in plans and not any(overlap(token, mine) for token in tokens for mine in plans[plan]['paths']):
                fail(f'hot files: the row of `{tokens[0]}` names {plan}, which owns none of its files')
        rows.append((tokens, set(listed)))
    for plan, one in plans.items():
        for mine in one['paths']:
            owners = {other for other, their in plans.items() if any(overlap(mine, path) for path in their['paths'])}
            if len(owners) > 1 and not any(owners <= listed and any(overlap(mine, token) for token in tokens) for tokens, listed in rows):
                fail(f'hot files: `{mine}` is owned by {", ".join(sorted(owners))} and no row lists it with all of them')


def check_tasks(found, plans):
    seen = set()
    for row in table(found, 'Plan', 'Task 1 (tracer)', 'Task 2', 'Task 3'):
        plan = row[0]
        seen.add(plan)
        gated = any('checkpoint:' in cell for cell in row[1:])
        if plan in plans and gated == plans[plan]['auto']:
            fail(f'{plan}: Auto is {"yes" if plans[plan]["auto"] else "no"}, and its task outline {"holds" if gated else "holds no"} checkpoint task')
        if len(row) != 4 or row[1] in ('', 'none'):
            fail(f'{plan}: the task outline needs four cells and a first task')
    for plan in plans:
        if plan not in seen:
            fail(f'{plan}: no row in the task outline')


def check_migrations(found, plans):
    roles = {}
    for row in table(found, 'Role', 'Candidate', 'Plan'):
        role, candidate, plan = int(row[0].split(',')[0]), int(row[1]), row[2]
        if role in roles or candidate in [number for number, _ in roles.values()]:
            fail(f'migrations: role {role} or candidate {candidate} stands twice')
        roles[role] = (candidate, plan)
        if candidate < MIN_MIGRATION or candidate in TAKEN:
            fail(f'migrations: candidate {candidate} of role {role} is taken or below {MIN_MIGRATION} (D-50)')
        if plan not in plans or plans[plan]['role'] != (role, candidate):
            fail(f'migrations: role {role} (candidate {candidate}) is not what the row of {plan} says')
        elif not any(re.match(rf'supabase/migrations/{candidate}_[a-z0-9_]+\.sql$', path) for path in plans[plan]['paths']):
            fail(f'migrations: {plan} owns no file supabase/migrations/{candidate}_<slug>.sql')
    if sorted(roles) != [1, 2, 3, 4, 5]:
        fail(f'migrations: roles {sorted(roles)}, 1 to 5 expected')
    for plan, one in plans.items():
        if one['role'] and roles.get(one['role'][0], (None, None))[1] != plan:
            fail(f'{plan}: names a migration role the table gives to another plan')
        if not one['role'] and any(path.startswith('supabase/') for path in one['paths']):
            fail(f'{plan}: owns a file under supabase/ without a migration role')


def check_coverage(found, plans, body):
    rows = table(found, 'Requirement', 'Plans', 'Note')
    for number in list(MEASURED) + list(BUILT):
        name = 'CAP-%02d' % number
        carriers = {plan for plan, one in plans.items() if name in one['requirements']}
        listed = [set(plan_ids(row[1])) for row in rows if name in re.findall(r'CAP-[0-9]{2}', row[0])]
        if not carriers:
            fail(f'{name}: no plan carries it')
        if len(listed) != 1 or listed[0] != carriers:
            fail(f'{name}: the coverage table lists {sorted(listed[0]) if listed else "nothing"}, the plan table {sorted(carriers)}')
    for plan, one in plans.items():
        if not one['requirements']:
            fail(f'{plan}: carries no requirement')
    decisions = [int(row[0].split()[0][2:]) for row in table(found, 'Decision', 'Carried by') if re.match(r'^D-[0-9]+ ', row[0])]
    if sorted(decisions) != list(range(FIRST_DECISION, LAST_DECISION + 1)):
        missing = sorted(set(range(FIRST_DECISION, LAST_DECISION + 1)) - set(decisions))
        fail(f'decision coverage: D-{FIRST_DECISION} to D-{LAST_DECISION} once each expected; missing or doubled: {missing or "a doubled row"}')
    for stale in re.findall(r'D-10 to D-4[0-9]\b|candidate 103[0-6]\b|above 103[0-5]\b', body):
        fail(f'stale text in the index: "{stale}" (D-50)')


def read_ranges(found, plans):
    ranges = {}
    for row in table(found, 'Plan', 'Range', 'Plan', 'Range'):
        for plan, said in zip(row[0::2], row[1::2]):
            match = re.fullmatch(r'T-09-([0-9]+) to T-09-([0-9]+)', said)
            if not match:
                fail(f'{plan}: threat range "{said}" does not read as T-09-<n> to T-09-<n>')
                continue
            ranges[plan] = (int(match.group(1)), int(match.group(2)))
    taken = {}
    for plan, (low, high) in sorted(ranges.items()):
        if high - low + 1 != RANGE_SIZE or low <= LAST_USED_THREAT:
            fail(f'{plan}: range T-09-{low} to T-09-{high} is not {RANGE_SIZE} ids after T-09-{LAST_USED_THREAT}')
        for number in range(low, high + 1):
            if number in taken:
                fail(f'T-09-{number}: in the ranges of {taken[number]} and {plan}')
            taken[number] = plan
    for plan in plans:
        if plan not in ranges:
            fail(f'{plan}: no threat-id range')
    return ranges


def front_list(front, key):
    inline = re.search(rf'^{key}:[ \t]*\[(.*?)\]', front, re.M | re.S)
    if inline:
        return [item.strip().strip('"\'') for item in inline.group(1).split(',') if item.strip()]
    block = re.search(rf'^{key}:[ \t]*\n((?:[ \t]+-[^\n]*\n?)+)', front, re.M)
    return [line.split('-', 1)[1].strip().strip('"\'') for line in block.group(1).splitlines()] if block else []


def check_plan_files(folder, plans, ranges):
    written = {}
    for plan, row in sorted(plans.items()):
        path = os.path.join(folder, plan + '-PLAN.md')
        if not os.path.isfile(path):
            continue
        with open(path, encoding='utf-8') as handle:
            body = handle.read()
        match = re.match(r'^---\n(.*?)\n---\n', body, re.S)
        if not match:
            fail(f'{plan}-PLAN.md: no frontmatter')
            continue
        front = match.group(1)
        scalar = lambda key: (re.search(rf'^{key}:[ \t]*["\']?([^"\'\n#]+)', front, re.M) or [None, ''])[1].strip()
        if scalar('wave') != str(row['wave']):
            fail(f'{plan}-PLAN.md: wave {scalar("wave")}, the index says {row["wave"]}')
        if scalar('autonomous') != ('true' if row['auto'] else 'false'):
            fail(f'{plan}-PLAN.md: autonomous {scalar("autonomous")}, the index says {"true" if row["auto"] else "false"}')
        depends = sorted(set(plan_ids(' '.join(front_list(front, 'depends_on')))))
        if depends != sorted(row['depends']):
            fail(f'{plan}-PLAN.md: depends_on {depends}, the index says {sorted(row["depends"])}')
        if sorted(set(front_list(front, 'requirements'))) != row['requirements']:
            fail(f'{plan}-PLAN.md: requirements {sorted(set(front_list(front, "requirements")))}, the index says {row["requirements"]}')
        files = front_list(front, 'files_modified')
        if not files:
            fail(f'{plan}-PLAN.md: files_modified is empty')
        for one in files:
            if not any(overlap(one, mine) for mine in row['paths']):
                fail(f'{plan}-PLAN.md: files_modified names `{one}`, which the row of {plan} does not own')
        written[plan] = {'wave': row['wave'], 'files': files}
        low, high = ranges.get(plan, (0, -1))
        for number in sorted({int(number) for number in re.findall(r'\bT-09-([0-9]+)\b', body)}):
            if not low <= number <= high:
                fail(f'{plan}-PLAN.md: T-09-{number} is outside its range T-09-{low} to T-09-{high}')
    check_ownership(written, 'files', 'the plan files')
    return len(written)


def check_index(body, folder=None):
    found = tables(body)
    plans = read_plans(found)
    check_waves(found, plans)
    check_ownership(plans)
    check_hot_files(found, plans)
    check_tasks(found, plans)
    check_migrations(found, plans)
    check_coverage(found, plans, body)
    ranges = read_ranges(found, plans)
    return plans, (check_plan_files(folder, plans, ranges) if folder else 0)


def self_test(body):
    """Each seeded fault must be named; the unchanged index must pass."""
    faults = (
        ('two plans of one wave own a file', lambda text: text.replace('`tests/rag-db/reference-aliases.test.mts` (new)', '`tests/rag-db/reference-aliases.test.mts` (new), `src/lib/env.ts`', 1), 'both own `src/lib/env.ts`'),
        ('a pattern meets a path of the same wave', lambda text: text.replace('`tests/rag-e2e/phase9-defaults-probe.mts` (new)', '`rag-sidecar/schemas/x.json`', 1), 'both own `rag-sidecar/schemas/'),
        ('a wave before its dependency', lambda text: text.replace('| 09-24 | Proposal', '| 09-24 | Proposal', 1).replace('| 6 | 09-04, 09-22 | CAP-05 |', '| 5 | 09-04, 09-22 | CAP-05 |', 1), 'a wave comes after every dependency'),
        ('a plan without a row', lambda text: re.sub(r'^\| 09-21 \| Upload routes.*\n', '', text, count=1, flags=re.M), '09-21: no row in the plan table'),
        ('a shared file missing from the hot files', lambda text: re.sub(r'^\| `package\.json` \|.*\n', '', text, count=1, flags=re.M), '`package.json` is owned by'),
        ('a hot-file row with a wrong wave', lambda text: text.replace('09-09 (2), 09-21 (3)', '09-09 (2), 09-21 (4)', 1), '09-21 is wave 3'),
        ('a decision without a row', lambda text: re.sub(r'^\| D-50 .*\n', '', text, count=1, flags=re.M), 'decision coverage'),
        ('a migration candidate that is taken', lambda text: text.replace('role 1 (candidate 1037)', 'role 1 (candidate 1036)', 1), 'is not what the row of 09-06 says'),
        ('overlapping threat ranges', lambda text: text.replace('T-09-23 to T-09-30', 'T-09-22 to T-09-29', 1), 'in the ranges of'),
        ('a requirement the coverage table misses', lambda text: text.replace('| CAP-09 | 09-02, 09-10, 09-16;', '| CAP-09 | 09-02, 09-16;', 1), 'CAP-09: the coverage table lists'),
        ('a checkpoint task in an autonomous plan', lambda text: text.replace('| 09-04 | The probe and its reference', '| 09-04 | `checkpoint:human-verify` the probe and its reference', 1), '09-04: Auto is yes'),
        ('text that is not a path in the owned files', lambda text: text.replace('`tests/rag-db/reference-rules.test.mts` (new)', '`tests/rag-db/reference-rules.test.mts` (new), `p_actor`', 1), 'is not a repository path'),
    )
    bad = []
    for name, change, wanted in faults:
        changed = change(body)
        FAILS.clear()
        check_index(changed)
        if changed == body:
            bad.append(f'{name}: the fault could not be seeded (the index text it replaces has changed)')
        elif not any(wanted in line for line in FAILS):
            bad.append(f'{name}: not found; the check said {FAILS[:2]}')
    FAILS.clear()
    check_index(body)
    return bad


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--index', default=INDEX)
    parser.add_argument('--plans', action='store_true', help='also compare every 09-NN-PLAN.md beside the index with its row')
    parser.add_argument('--self-test', action='store_true', help='seed faults into a copy of the index text and require each to be named')
    args = parser.parse_args()
    try:
        with open(args.index, encoding='utf-8') as handle:
            body = handle.read()
    except OSError:
        print('FAIL plan-index\n  missing file: ' + args.index, file=sys.stderr)
        sys.exit(1)
    try:
        if args.self_test:
            for line in self_test(body):
                fail('self-test: ' + line)
            plans, compared = {}, 0
        else:
            plans, compared = check_index(body, os.path.dirname(os.path.abspath(args.index)) if args.plans else None)
    except Exception as error:  # a table this script cannot read is a failed check, never a pass
        fail(f'{type(error).__name__}: {str(error)[:300]}')
        plans, compared = {}, 0
    if FAILS:
        print('FAIL plan-index', file=sys.stderr)
        for line in FAILS:
            print('  ' + line, file=sys.stderr)
        sys.exit(1)
    if args.self_test:
        print('ok plan-index self-test')
    else:
        print(f'ok plan-index ({len(plans)} plans, {sum(len(one["paths"]) for one in plans.values())} owned paths' + (f', {compared} plan files compared' if args.plans else '') + ')')


if __name__ == '__main__':
    main()
