"""Public identifier lists for plan 11-08 (rules G5-5 and G5-6). Identifiers only; no benchmark text is kept.

Run: `python3 -I public_ids.py <out.json> <summary.json>` from a directory that holds no download.
Standard library only. Sequential requests at least 1.0 s apart, generic User-Agent, no login, size cap per file.
Files that also hold text are read in memory or streamed: each example is parsed, its identifier kept, the rest
dropped at once. Nothing but the list file and the summary (counts, addresses, hashes) is written. A list below its
floor, or without an identifier, writes no list file (exit 2). HTTP 403, 409 or 429 stops the run (exit 3).

Keys `<ISSUER>/<year>`: FinQA and ConvFinQA ids carry `<TICKER>/<year>/page_<n>.pdf-<k>` (kind ticker). DocFinQA
files carry no id and no company field; its questions are FinQA questions, so a DocFinQA example takes the key of
the FinQA example (train, dev or test file of the FinQA authors) whose question is the same after whitespace
normalisation; an example without such a match yields no entry. FinanceBench rows name `company` and `doc_name`
(kind name, year from `doc_name`). ViDoRe v3 Finance names issuer and year in its file names (kind name).
"""
import hashlib, io, json, re, sys, time, urllib.error, urllib.request, zipfile

UA = 'Mozilla/5.0 (compatible; research-client/1.0)'
GAP = 1.0
RAW = 'https://raw.githubusercontent.com'
HUB = 'https://huggingface.co'
FINQA = RAW + '/czyssrs/FinQA/main/dataset/'
CONV = RAW + '/czyssrs/ConvFinQA/main/data.zip'
DOC_REV = '64ebaff62f692495bcc182f45cf9a9606251b19b'
FB_REV = 'e04404e3a97f69f79c14d42f24981a1c9c3bcd18'
VID_REV = '7f432c176d82e27546501ad8064a713ac3071809'
FLOORS = {('finqa', 'dev'): 800, ('finqa', 'test'): 1000, ('convfinqa', 'dev'): 380, ('docfinqa', 'dev'): 700,
          ('docfinqa', 'test'): 830, ('reserve', 'reserve'): 135}
KEY = re.compile(r'^[A-Z0-9][A-Z0-9.&-]*/(19|20)[0-9]{2}$')
FQID = re.compile(r'^(?:Single_|Double_)?([A-Za-z0-9.&-]+)/((?:19|20)[0-9]{2})/')
_last = [0.0]


class Refused(Exception):
    pass


def opened(url):
    wait = GAP - (time.monotonic() - _last[0])
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.monotonic()
    try:
        return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=90)
    except urllib.error.HTTPError as error:
        if error.code in (401, 403, 409, 429):
            raise Refused(f'HTTP {error.code} at {url}: stop')
        raise


def fetch_bytes(url, cap):
    digest, parts, size = hashlib.sha256(), [], 0
    with opened(url) as response:
        while True:
            chunk = response.read(1 << 20)
            if not chunk:
                break
            size += len(chunk)
            if size > cap:
                raise Refused(f'size cap {cap} passed at {url}')
            digest.update(chunk)
            parts.append(chunk)
    return b''.join(parts), digest.hexdigest()


def stream_items(url, cap, digest):
    """Yields one parsed JSON object at a time from a JSON array or JSON lines file, hashing the bytes."""
    decoder, buf, size, mode = json.JSONDecoder(), '', 0, None
    raw = io.TextIOWrapper(io.BufferedReader(_Hashing(opened(url), digest, cap)), encoding='utf-8')
    while True:
        chunk = raw.read(1 << 22)
        buf += chunk
        while True:
            stripped = buf.lstrip()
            if mode is None:
                if not stripped:
                    break
                mode = 'array' if stripped[0] == '[' else 'lines'
                buf = stripped[1:] if mode == 'array' else stripped
                continue
            buf = buf.lstrip().lstrip(',').lstrip()
            if not buf or buf[0] == ']':
                break
            try:
                obj, end = decoder.raw_decode(buf)
            except ValueError:
                break
            buf = buf[end:]
            yield obj
        if not chunk:
            return


class _Hashing(io.RawIOBase):
    def __init__(self, response, digest, cap):
        self.response, self.digest, self.cap, self.size = response, digest, cap, 0

    def readable(self):
        return True

    def readinto(self, target):
        data = self.response.read(len(target))
        self.size += len(data)
        if self.size > self.cap:
            raise Refused('size cap passed')
        self.digest.update(data)
        target[:len(data)] = data
        return len(data)


def norm(question):
    return re.sub(r'\s+', ' ', str(question or '')).strip().lower()


def ticker_key(example_id):
    match = FQID.match(str(example_id or ''))
    if not match:
        return None
    key = match.group(1).upper() + '/' + match.group(2)
    return key if KEY.match(key) else None


def name_key(name, year):
    issuer = re.sub(r'[^A-Z0-9]', '', str(name or '').upper())
    key = f'{issuer}/{year}'
    return key if issuer and KEY.match(key) else None


def main(out_path, summary_path):
    sets, lists, missing = [], {}, {}

    def add(set_name, part, key):
        if key is None:
            missing[(set_name, part)] = missing.get((set_name, part), 0) + 1
        else:
            lists.setdefault((set_name, part), set()).add(key)

    by_question = {}
    for part, cap in (('train', 100_000_000), ('dev', 30_000_000), ('test', 30_000_000)):
        url = FINQA + part + '.json'
        body, digest = fetch_bytes(url, cap)
        examples = json.loads(body)
        del body
        for example in examples:
            key = ticker_key(example.get('id'))
            question = norm((example.get('qa') or {}).get('question'))
            if question and key:
                by_question.setdefault(question, set()).add(key)
            if part != 'train':
                add('finqa', part, key)
        if part != 'train':
            sets.append({'set': 'finqa', 'fetched_part': part, 'examples': len(examples), 'source': url, 'sha256': digest})
        del examples

    body, digest = fetch_bytes(CONV, 40_000_000)
    with zipfile.ZipFile(io.BytesIO(body)) as archive:
        member = [name for name in archive.namelist() if name.rstrip('/').split('/')[-1] == 'dev.json']
        examples = json.loads(archive.read(member[0]))
    del body
    for example in examples:
        add('convfinqa', 'dev', ticker_key(example.get('id')))
    sets.append({'set': 'convfinqa', 'fetched_part': 'dev', 'examples': len(examples), 'source': CONV,
                 'sha256': digest, 'member': member[0]})
    del examples

    for part in ('dev', 'test'):
        url = f'{HUB}/datasets/kensho/DocFinQA/resolve/{DOC_REV}/{part}.json'
        digest, count = hashlib.sha256(), 0
        for example in stream_items(url, 700_000_000, digest):
            count += 1
            keys = by_question.get(norm(example.get('Question')))
            add('docfinqa', part, next(iter(keys)) if keys and len(keys) == 1 else None)
            example.clear()
        sets.append({'set': 'docfinqa', 'fetched_part': part, 'examples': count, 'source': url, 'sha256': digest.hexdigest()})

    url = f'{HUB}/datasets/PatronusAI/financebench/resolve/{FB_REV}/financebench_merged.jsonl'
    body, digest = fetch_bytes(url, 5_000_000)
    count = 0
    for line in body.decode('utf-8').splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        count += 1
        year = re.search(r'(?:^|_)((?:19|20)[0-9]{2})(?:_|Q|$)', str(row.get('doc_name') or ''))
        add('reserve', 'reserve', name_key(row.get('company'), year.group(1)) if year else None)
    del body
    sets.append({'set': 'reserve', 'fetched_part': 'reserve', 'examples': count, 'source': url, 'sha256': digest})

    url = f'{HUB}/datasets/vidore/vidore_v3_finance_en/resolve/{VID_REV}/pdfs/metadata.csv'
    body, digest = fetch_bytes(url, 1_000_000)
    names = re.findall(r'([a-z0-9_]+)_((?:19|20)[0-9]{2})\.pdf', body.decode('utf-8'))
    for name, year in names:
        add('vidore-fin', 'test', name_key(name, year))
    sets.append({'set': 'vidore-fin', 'fetched_part': 'test', 'examples': len(names), 'source': url, 'sha256': digest})

    read = {}
    for one in sets:
        pair = (one['set'], one['fetched_part'])
        read[pair] = read.get(pair, 0) + one['examples']
    short = [(pair, read.get(pair, 0), floor) for pair, floor in FLOORS.items()
             if read.get(pair, 0) < floor or not lists.get(pair)]
    test_keys = set().union(*[keys for (name, part), keys in lists.items() if part == 'test'])
    entries, moved = [], 0
    for (name, part), keys in sorted(lists.items()):
        for key in sorted(keys):
            final = 'test' if part == 'dev' and key in test_keys else part
            moved += final != part
            kind = 'ticker' if name in ('finqa', 'convfinqa', 'docfinqa') else 'name'
            entries.append({'set': name, 'fetched_part': part, 'part': final, 'kind': kind, 'key': key})
    summary = {'sets': [{k: v for k, v in one.items()} for one in sets],
               'identifiers': {f'{a} {b}': len(v) for (a, b), v in sorted(lists.items())},
               'without_issuer_or_year': {f'{a} {b}': n for (a, b), n in sorted(missing.items())},
               'moved': moved, 'short': [f'{a} {b} {n} of {f}' for (a, b), n, f in short]}
    with open(summary_path, 'w') as handle:
        json.dump(summary, handle, indent=1)
    if short:
        print('short:', summary['short'])
        return 2
    for one in sets:
        one.pop('member', None)
    with open(out_path, 'w') as handle:
        json.dump({'sets': sets, 'entries': entries}, handle, indent=1, sort_keys=True)
        handle.write('\n')
    print(json.dumps(summary['identifiers']), 'moved', moved)
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1], sys.argv[2]))
    except Refused as error:
        print('refused:', error)
        sys.exit(3)
