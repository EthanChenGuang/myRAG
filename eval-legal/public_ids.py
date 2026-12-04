"""Public identifier lists for plan 10-08 (rules G5-5 and G5-6). Identifiers only; no benchmark text is kept.

Run with `python3 -I public_ids.py <out.json> <summary.json>` from a directory that holds no download.
Standard library only. Sequential requests, at least 1.0 s apart, generic User-Agent, no login. Files that also
hold text are streamed: each JSON row is parsed in memory, its identifier is kept, the rest is dropped at once.
Nothing but the list file and the summary is written. A list below its expected size writes no list file (exit 2).
"""
import hashlib
import json
import re
import sys
import tarfile
import time
import urllib.error
import urllib.request

UA = 'Mozilla/5.0 (compatible; research-client/1.0)'
GAP = 1.0
HUB = 'https://huggingface.co'
VIEWER = 'https://datasets-server.huggingface.co'
SETS = {
    'multieurlex': {'repo': 'coastalcph/multi_eurlex', 'file': 'data/multi_eurlex.tar.gz', 'cap': 3_300_000_000},
    'eurlex-sum': {'repo': 'dennlinger/eur-lex-sum', 'files': {'dev': 'data/italian/validation.json', 'test': 'data/italian/test.json'}, 'cap': 60_000_000},
    'reserve': {'repo': 'jurifindit/JuriFindIT', 'config': 'corpus', 'split': 'corpus', 'column': 'file_name'},
}
EXPECTED = {('multieurlex', 'dev'): 5000, ('multieurlex', 'test'): 5000, ('eurlex-sum', 'dev'): 187,
            ('eurlex-sum', 'test'): 188, ('reserve', 'reserve'): 159}
CELEX = re.compile(r'^[0-9][0-9]{4}[A-Z]{1,2}[0-9A-Z()_]+$')
_last = [0.0]


class Refused(Exception):
    pass


def opened(url):
    wait = GAP - (time.monotonic() - _last[0])
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.monotonic()
    request = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        return urllib.request.urlopen(request, timeout=120)
    except urllib.error.HTTPError as error:
        if error.code in (403, 409, 429):
            raise Refused(f'HTTP {error.code} at {url}: stop (rate limit or firewall refusal)')
        raise


def capped(stream, cap):
    class Reader:
        read_bytes = 0

        def read(self, size=-1):
            chunk = stream.read(size if size and size > 0 else 1 << 20)
            Reader.read_bytes += len(chunk)
            if Reader.read_bytes > cap:
                raise Refused(f'size cap {cap} bytes passed: stop')
            return chunk
    return Reader()


def revision(repo):
    with opened(f'{HUB}/api/datasets/{repo}') as response:
        return json.load(response)['sha']


def rows(lines):
    """JSON lines, or one JSON array: yields one parsed row at a time."""
    first = None
    buffered = []
    for raw in lines:
        if first is None and raw.strip():
            first = raw.lstrip()[:1]
        if first == '[':
            buffered.append(raw)
            continue
        if raw.strip():
            yield json.loads(raw)
    if buffered:
        for row in json.loads(''.join(buffered)):
            yield row


def multieurlex(rev):
    spec = SETS['multieurlex']
    found = {}
    url = f"{HUB}/datasets/{spec['repo']}/resolve/{rev}/{spec['file']}"
    with opened(url) as response:
        archive = tarfile.open(fileobj=capped(response, spec['cap']), mode='r|gz')
        for member in archive:
            name = member.name.rsplit('/', 1)[-1]
            part = {'dev.jsonl': 'dev', 'test.jsonl': 'test'}.get(name)
            if not part or not member.isfile():
                continue
            handle = archive.extractfile(member)
            keys = []
            for raw in handle:
                row = json.loads(raw)
                keys.append(str(row['celex_id']).strip())
                del row
            found[part] = keys
            if set(found) == {'dev', 'test'}:
                break
    return found


def eurlex_sum(rev):
    spec = SETS['eurlex-sum']
    found = {}
    for part, path in spec['files'].items():
        url = f"{HUB}/datasets/{spec['repo']}/resolve/{rev}/{path}"
        with opened(url) as response:
            reader = capped(response, spec['cap'])
            text_lines = (line.decode('utf-8') for line in iter_lines(reader))
            found[part] = [str(row['celex_id']).strip() for row in rows(text_lines)]
    return found


def iter_lines(reader):
    rest = b''
    while True:
        chunk = reader.read(1 << 20)
        if not chunk:
            break
        rest += chunk
        *complete, rest = rest.split(b'\n')
        for line in complete:
            yield line
    if rest:
        yield rest


def reserve(rev):
    spec = SETS['reserve']
    url = f"{VIEWER}/statistics?dataset={spec['repo']}&config={spec['config']}&split={spec['split']}"
    with opened(url) as response:
        answer = json.load(response)
    column = [c for c in answer['statistics'] if c['column_name'] == spec['column']]
    if len(column) != 1 or column[0]['column_type'] != 'string_label':
        raise Refused('the viewer statistics answer has no label column ' + spec['column'])
    return {'reserve': sorted(column[0]['column_statistics']['frequencies'])}, answer.get('num_examples')


def main():
    out, summary_path = sys.argv[1], sys.argv[2]
    summary = {'revisions': {}, 'fetched': {}, 'short': [], 'notes': []}
    lists = {}
    try:
        for name, fetch in (('reserve', None), ('eurlex-sum', eurlex_sum), ('multieurlex', multieurlex)):
            rev = revision(SETS[name]['repo'])
            summary['revisions'][name] = f"{SETS[name]['repo']}@{rev}"
            if name == 'reserve':
                got, examples = reserve(rev)
                summary['notes'].append(f'reserve: viewer statistics of {examples} corpus rows (revision as served by the viewer)')
            else:
                got = fetch(rev)
            lists[name] = got
    except Refused as stop:
        summary['notes'].append(str(stop))
    for (name, part), expected in EXPECTED.items():
        keys = lists.get(name, {}).get(part, [])
        unique = sorted(set(keys))
        summary['fetched'][f'{name} {part}'] = {'rows': len(keys), 'unique': len(unique), 'expected': expected}
        if len(unique) < expected:
            summary['short'].append(f'public identifier list short: {name} {part} {len(unique)} of {expected}')
    if summary['short']:
        json.dump(summary, open(summary_path, 'w'), indent=1)
        print('\n'.join(summary['short']))
        return 2
    test_keys = {key for name in ('multieurlex', 'eurlex-sum') for key in lists[name]['test']}
    entries = []
    for name in ('multieurlex', 'eurlex-sum', 'reserve'):
        for part, keys in sorted(lists[name].items()):
            for key in sorted(set(keys)):
                final = 'test' if part == 'dev' and key in test_keys else part
                entries.append({'set': name, 'fetched_part': part, 'part': final, 'key': key})
    moved = sum(1 for e in entries if e['fetched_part'] == 'dev' and e['part'] == 'test')
    shaped = sum(1 for e in entries if e['set'] != 'reserve' and CELEX.match(e['key']))
    years = {}
    for e in entries:
        if e['set'] == 'multieurlex' and CELEX.match(e['key']):
            years.setdefault(e['fetched_part'], []).append(int(e['key'][1:5]))
    body = '[\n' + ',\n'.join(json.dumps(e, ensure_ascii=False, sort_keys=True) for e in entries) + '\n]\n'
    with open(out, 'w', encoding='utf-8') as handle:
        handle.write(body)
    summary.update(entries=len(entries), moved_to_test=moved, celex_shaped=shaped,
                   multieurlex_years={p: [min(v), max(v)] for p, v in years.items()},
                   after_rule={f"{n} {p}": sum(1 for e in entries if e['set'] == n and e['part'] == p)
                               for n in ('multieurlex', 'eurlex-sum', 'reserve') for p in ('dev', 'test', 'reserve')},
                   sha256=hashlib.sha256(body.encode('utf-8')).hexdigest())
    json.dump(summary, open(summary_path, 'w'), indent=1)
    print(json.dumps(summary, indent=1))
    return 0


if __name__ == '__main__':
    sys.exit(main())
