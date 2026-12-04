"""Plan 11-02 fetch. Sequential through net.Client (per-host spacing, 90 s timeout, four retries with backoff 2, 4, 8,
16 s on errors other than 404, exit 3 with saved state on HTTP 429 or a firewall refusal). The sec.gov User-Agent is
read from the environment variable SEC_EDGAR_USER_AGENT only (exit 4 when it is unset). Resumable through
work/state.json; every request goes to work/requests.jsonl; work/downloads.jsonl holds one line per candidate.
Originals are stored under src/<row>/ with names made from identifiers and hashes, never from server names.
PDF-only candidates are fetched only with --pdf <language> (task 3, rule G5-13).

python3 -I fetch.py <corpus_dir> [--pdf <lang>[,<lang>]] [row ...]
"""
import hashlib, json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from net import Client, Refused, NoContact

args = sys.argv[1:]
base = args.pop(0)
pdf_langs = set()
if '--pdf' in args:
    k = args.index('--pdf'); pdf_langs = set(args[k + 1].split(',')); del args[k:k + 2]
only = set(args)
W = os.path.join(base, 'work'); SRC = os.path.join(base, 'src')
cands = json.load(open(os.path.join(W, 'candidates.json')))
sp = os.path.join(W, 'state.json')
state = json.load(open(sp)) if os.path.exists(sp) else {'docs': {}}
CAP = 200_000_000
c = Client(base)


def save():
    json.dump(state, open(sp + '.tmp', 'w'), indent=0); os.replace(sp + '.tmp', sp)
    with open(os.path.join(W, 'downloads.jsonl.tmp'), 'w') as f:
        for row in cands:
            for e in cands[row]:
                d = state['docs'].get(e['id'])
                if d: f.write(json.dumps(dict(id=e['id'], source=row, done=d['done'], ok=d['ok'], reason=d.get('reason', ''))) + '\n')
                else: f.write(json.dumps(dict(id=e['id'], source=row, done=False, ok=False, reason='pending')) + '\n')
    os.replace(os.path.join(W, 'downloads.jsonl.tmp'), os.path.join(W, 'downloads.jsonl'))


def fname(e, ext):
    d = os.path.join(SRC, e['source']); os.makedirs(d, exist_ok=True)
    return os.path.join(d, hashlib.sha1(e['id'].encode()).hexdigest()[:16] + ext)


def store(e, body, ext, extra=None):
    p = fname(e, ext); open(p, 'wb').write(body)
    rec = dict(done=True, ok=True, path=os.path.relpath(p, base), bytes=len(body), sha256=hashlib.sha256(body).hexdigest())
    rec.update(extra or {}); state['docs'][e['id']] = rec; save()


def skip(e, reason, ok=False):
    state['docs'][e['id']] = dict(done=True, ok=ok, reason=reason); save()


def get_one(e, url, headers=None):
    s, h, b = c.get(url, e['source'], 'fetch', cap=CAP, headers=headers)
    return s, h, b


def fetch_plain(e):
    hd = None
    if e['source'] == 'C-22':
        hd = {'Accept': 'application/xhtml+xml, text/html;q=0.9', 'Accept-Language': e['language']}
    s, h, b = get_one(e, e['url'], hd)
    extra = {}
    if s != 200 and e['source'] == 'C-22' and e['url'] != e['base_url']:
        s, h, b = get_one(e, e['base_url'], hd); extra['fallback'] = 'consolidated version not served; base act used'
    if s == 200 and b:
        ext = '.pdf' if b[:5] == b'%PDF-' else ('.xhtml' if e['route'] == 'xhtml' else '.html')
        return store(e, b, ext, extra) or True
    return s


def fetch_parts(e):
    s, h, b = get_one(e, e['start'])
    if s != 200: return s
    parts, order = [b], []
    if e.get('prefix'):
        t = b.decode('utf-8', 'replace')
        for href in re.findall(r'href="([^"#]+)"', t):
            u = urllib.parse.urljoin(e['start'], href)
            if u.startswith(e['prefix']) and u != e['start'] and u.endswith('.htm') and u not in order \
                    and not re.search(r'accessibility-tables|data-sources-terms|summary|statement', u):
                order.append(u)
        for u in order[:40]:
            s2, h2, b2 = get_one(e, u)
            if s2 == 200: parts.append(b2)
    body = b'\n<!-- part-boundary -->\n'.join(parts)
    return store(e, body, '.html', dict(parts=len(parts))) or True


def run():
    by = {}
    for row in cands:
        if only and row not in only: continue
        for e in cands[row]:
            key = (row, e.get('series') or e.get('kind') or e.get('doc_kind'))
            by.setdefault(key, []).append(e)
    for key, ents in by.items():
        main = [e for e in ents if not e.get('reserve')]; res = [e for e in ents if e.get('reserve')]
        queue = list(main); used_res = 0
        while queue:
            e = queue.pop(0)
            d = state['docs'].get(e['id'])
            if d and d['done'] and (d['ok'] or not d.get('retry')):
                if not d['ok'] and d.get('replaced'): used_res += 0
                continue
            if e['route'] == 'pdf-only' and e['language'] not in pdf_langs:
                skip(e, 'pdf-only (rule G5-13)'); continue
            r = fetch_parts(e) if e.get('start') and e['route'] == 'html' else (fetch_plain(e) if e.get('url') else 'no url')
            if r is True: print('ok', e['id'], flush=True); continue
            reason = 'not found' if r in (404, 410) else f'not fetched ({r})'
            if e.get('pair') and e['language'] != 'en' and e['source'] in ('C-09',) and r in (404, 410):
                skip(e, 'no version in this language'); continue
            if res and not e.get('pair'):
                nxt = res.pop(0); nxt['replaces'] = e['id']; queue.append(nxt)
                state['docs'][e['id']] = dict(done=True, ok=False, reason='replaced by reserve entry', status=str(r)); save()
            else:
                skip(e, reason)
            print('skip', e['id'], r, flush=True)
        for e in res:
            if e['id'] not in state['docs']: skip(e, 'reserve not needed', ok=True)


try:
    run(); save()
except Refused as x:
    save(); print('REFUSED', x); sys.exit(3)
except NoContact:
    save(); print('sec.gov request without SEC_EDGAR_USER_AGENT'); sys.exit(4)
