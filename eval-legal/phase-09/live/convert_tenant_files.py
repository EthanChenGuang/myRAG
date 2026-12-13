"""Plan 09-33: convert the private legal tenant files into the product formats of Phase 9.

Holds no corpus text, pattern, alias, key or project reference: every value is read from the private inputs named on
the command line, and every output goes to a private path (under eval/golden/private/, never tracked). Prints counts
and sha256 only.

  reference  the reference patterns of plan 09-25 and alias-seed.csv of plan 10-10 -> one tenant reference file
             (contract TenantReferenceFile of plan 09-03, rag-sidecar/src/rag_sidecar/contracts/references.py)
  validity   the corpus manifest.csv and a free read of the stored versions -> the JSON Lines input of rag:validity
             (plan 09-23, src/lib/rag/ingest/versions/validity-import.ts)

The rule set is either an operator-written private file (--rule-set, used by plan 09-33 because the 09-25 measurement
patterns name no document group), or derived from the 09-25 patterns with the key template and document key attribute
given on the command line, the first capture group of each pattern named after the template level it fills.
"""

import argparse
import csv
import hashlib
import json
import os
import re
import sys

MAX_TEXT = 200
MAX_ALIASES = 5000
MAX_PATTERNS = 20


def sha(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def private(path):
    real = os.path.realpath(path)
    if '/eval/golden/private/' not in real + '/' and '/scratchpad/' not in real:
        sys.exit(f'refused output path (not private): {os.path.basename(path)}')
    os.makedirs(os.path.dirname(real), exist_ok=True)
    return real


def clean(value):
    value = re.sub(r'\s+', ' ', str(value or '')).strip()
    return value[:MAX_TEXT] if value else None


def name_first_group(pattern, group):
    if re.search(r'\(\?<(?![=!])', pattern):
        return pattern
    index, in_class = 0, False
    while index < len(pattern):
        char = pattern[index]
        if char == '\\':
            index += 2
            continue
        if in_class:
            in_class = char != ']'
        elif char == '[':
            in_class = True
        elif char == '(' and not pattern.startswith('(?', index):
            return pattern[:index] + f'(?<{group}>' + pattern[index + 1:]
        index += 1
    return None


def flags_of(entry):
    flags = ''.join(f for f in (entry.get('flags') or '') if f in 'imsu')
    return flags if 'u' in flags else flags + 'u'


def cmd_reference(args):
    if args.rule_set:
        rule_set = json.load(open(args.rule_set, encoding='utf-8'))
        print(f'input rule set sha256: {sha(args.rule_set)}')
        return write_reference(args, rule_set, {'no_group': 0, 'too_many': 0})
    if not (args.patterns and args.key_template and args.document_key_attribute):
        sys.exit('give --rule-set, or --patterns with --key-template and --document-key-attribute')
    levels = re.findall(r'\{([^{}]*)\}', args.key_template)
    if not levels or levels[0] != 'doc' or len(levels) < 2:
        sys.exit('key template must start with {doc} and name at least one level')
    level = args.unit_level or levels[1]
    if level not in levels[1:]:
        sys.exit('unit level is not a level of the key template')
    source = json.load(open(args.patterns, encoding='utf-8'))
    refused = {'no_group': 0, 'too_many': 0}
    unit_patterns, reference_patterns = [], []
    for k, entry in enumerate(source.get('unit') or []):
        pattern = name_first_group(entry['pattern'], level)
        if pattern is None:
            refused['no_group'] += 1
            continue
        name = clean(entry.get('name')) or f'unit form {k + 1}'
        anchored = pattern if pattern.startswith('^') else '^' + pattern
        unit_patterns.append({'name': name[:80], 'pattern': anchored, 'flags': flags_of(entry)})
        reference_patterns.append({'name': name[:80], 'pattern': pattern, 'flags': flags_of(entry)})
    for k, entry in enumerate(source.get('reference') or []):
        if 'pattern' in entry:
            reference_patterns.append({'name': (clean(entry.get('name')) or f'reference form {k + 1}')[:80],
                                       'pattern': entry['pattern'], 'flags': flags_of(entry)})
    for group in (unit_patterns, reference_patterns):
        if len(group) > MAX_PATTERNS:
            refused['too_many'] += len(group) - MAX_PATTERNS
            del group[MAX_PATTERNS:]
    rule_set = {'key_template': args.key_template, 'document_key_attribute': args.document_key_attribute,
                'reference_patterns': reference_patterns, 'unit_patterns': unit_patterns}
    print(f'input patterns sha256: {sha(args.patterns)}')
    return write_reference(args, rule_set, refused)


def write_reference(args, rule_set, refused):
    aliases, seen = [], set()
    rows = 0
    with open(args.aliases, encoding='utf-8', newline='') as handle:
        for row in csv.DictReader(handle):
            rows += 1
            key = clean(row.get('doc_key'))
            if not key:
                continue
            names = [clean(part) for part in (row.get('short_citations') or '').split(' | ')]
            names.append(clean(row.get('customary_name')))
            for alias in names:
                if alias and (alias, key) not in seen and len(aliases) < MAX_ALIASES:
                    seen.add((alias, key))
                    aliases.append({'alias': alias, 'document_key': key})
    out = {'schema_version': 1, 'rule_set': rule_set, 'aliases': aliases}
    path = private(args.out)
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(json.dumps(out, ensure_ascii=False, indent=2) + '\n')
    print(f'input aliases sha256: {sha(args.aliases)}')
    print(f'alias seed rows: {rows}; aliases: {len(aliases)}; reference patterns: {len(rule_set["reference_patterns"])}; '
          f'unit patterns: {len(rule_set["unit_patterns"])}; refused no_group {refused["no_group"]}, too_many {refused["too_many"]}')
    print(f'tenant reference file sha256: {sha(path)}')


def day(value):
    value = (value or '').strip()
    m = re.match(r'^([0-9]{4})-?([0-9]{2})-?([0-9]{2})$', value)
    if not m or value == '99999999':
        return None
    return f'{m.group(1)}-{m.group(2)}-{m.group(3)}'


def cmd_validity(args):
    stored = {}
    for row in json.load(open(args.versions, encoding='utf-8')):
        stored.setdefault(row['source_key'], []).append(int(row['version']))
    by_key = {}
    with open(args.manifest, encoding='utf-8', newline='') as handle:
        for row in csv.DictReader(handle):
            by_key.setdefault(row['source_key'], []).append(row)
    counts = {'manifest rows': 0, 'rows written': 0, 'no dates': 0, 'version count differs': 0, 'key not stored': 0}
    path = private(args.out)
    with open(path, 'w', encoding='utf-8') as out:
        for key, rows in by_key.items():
            counts['manifest rows'] += len(rows)
            versions = sorted(stored.get(key, []))
            if not versions:
                counts['key not stored'] += len(rows)
                continue
            if len(versions) != len(rows):
                counts['version count differs'] += len(rows)
                continue
            rows = sorted(rows, key=lambda r: (int(r.get('version_rank') or 0), r.get('version_date') or ''))
            for version, row in zip(versions, rows):
                start, end = day(row.get('effective_from')), day(row.get('effective_to'))
                if not start and not end:
                    counts['no dates'] += 1
                    continue
                line = {'source': args.source, 'source_key': key, 'version': version}
                if start:
                    line['effective_from'] = start
                if end:
                    line['effective_to'] = end
                out.write(json.dumps(line, ensure_ascii=False) + '\n')
                counts['rows written'] += 1
    print(f'input manifest sha256: {sha(args.manifest)}')
    print(f'input versions sha256: {sha(args.versions)}')
    print('; '.join(f'{k}: {v}' for k, v in counts.items()))
    print(f'validity input sha256: {sha(path)}')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    sub = parser.add_subparsers(dest='command', required=True)
    ref = sub.add_parser('reference')
    ref.add_argument('--rule-set', help='a private rule set written by the operator (TenantReferenceFile rule_set)')
    ref.add_argument('--patterns')
    ref.add_argument('--aliases', required=True)
    ref.add_argument('--key-template')
    ref.add_argument('--document-key-attribute')
    ref.add_argument('--unit-level')
    ref.add_argument('--out', required=True)
    val = sub.add_parser('validity')
    val.add_argument('--manifest', required=True)
    val.add_argument('--versions', required=True, help='JSON list of {source_key, version} from a free read')
    val.add_argument('--source', required=True)
    val.add_argument('--out', required=True)
    args = parser.parse_args()
    {'reference': cmd_reference, 'validity': cmd_validity}[args.command](args)


if __name__ == '__main__':
    main()
