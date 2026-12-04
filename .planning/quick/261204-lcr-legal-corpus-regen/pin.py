"""Pinned rebuild of the plan 10-02 corpus from manifest-public.csv (no reselection).

python3 -I pin.py <corpus_dir> <scripts_dir> eu        fetch the 60 Tier C texts at the manifest's fetched CELEX (work/state-eu.json)
python3 -I pin.py <corpus_dir> <scripts_dir> cands     write work/candidates.json: A from tier_a.json, B/C/D in manifest order
python3 -I pin.py <corpus_dir> <scripts_dir> merge     copy the eu jobs into work/state.json (run when fetch.py is idle)
python3 -I pin.py <corpus_dir> <scripts_dir> verify    compare manifest.csv with manifest-public.csv (counts only)
"""
import csv, collections, hashlib, json, os, re, sys, time, urllib.error, urllib.request
base, here, cmd = sys.argv[1], sys.argv[2], sys.argv[3]
W, SRC = os.path.join(base, 'work'), os.path.join(base, 'src')
PUB = list(csv.DictReader(open(os.path.join(here, 'manifest-public.csv'), encoding='utf-8')))
UA = 'Mozilla/5.0 (compatible; research-client/1.0)'
URN = re.compile(r'^urn:nir:stato:([a-z.]+):(\d{4}-\d{2}-\d{2})(?:;(\d+))?')
URN_TYPE = {'costituzione': 'COSTITUZIONE', 'regio.decreto': 'REGIO DECRETO', 'decreto.legislativo': 'DECRETO LEGISLATIVO',
            'decreto.del.presidente.della.repubblica': 'DECRETO DEL PRESIDENTE DELLA REPUBBLICA', 'decreto.legge': 'DECRETO-LEGGE', 'legge': 'LEGGE'}


def rows(t): return sorted((r for r in PUB if r['tier'] == t), key=lambda r: r['group_id'])


if cmd == 'eu':
    sp = os.path.join(W, 'state-eu.json')
    st = json.load(open(sp)) if os.path.exists(sp) else {'jobs': {}, 'requests': []}
    last = 0.0
    for r in rows('C'):
        jid = 'eu:' + r['source_key']
        if st['jobs'].get(jid, {}).get('status') == 'ok': continue
        target = r['source_id']; url = 'https://publications.europa.eu/resource/celex/' + target
        out = os.path.join(SRC, f'eurlex-{target}.xhtml'); delay = 2; res = None
        for attempt in range(5):
            time.sleep(max(0, 1.0 - (time.monotonic() - last))); last = time.monotonic()
            rec = {'t': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'url': url}
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/xhtml+xml, text/html;q=0.9', 'Accept-Language': 'it'}), timeout=300) as h:
                    body = h.read(); rec.update(http=h.status, bytes=len(body)); st['requests'].append(rec)
                    res = (h.status, body, h.headers.get('Content-Type')); break
            except urllib.error.HTTPError as e:
                rec.update(http=e.code); st['requests'].append(rec)
                if e.code in (404, 429): res = (e.code, b'', None); break
            except Exception as e:
                rec.update(error=repr(e)[:160]); st['requests'].append(rec)
            time.sleep(delay); delay *= 2
        if res and res[0] == 200 and res[1]:
            open(out, 'wb').write(res[1])
            st['jobs'][jid] = {'status': 'ok', 'bytes': len(res[1]), 'sha256': hashlib.sha256(res[1]).hexdigest(), 'path': os.path.relpath(out, base),
                               'content_type': res[2], 'fetched_celex': target}
        else:
            st['jobs'][jid] = {'status': 'skip', 'reason': f'http {res[0] if res else "fail"}', 'fetched_celex': target}
        json.dump(st, open(sp, 'w'), indent=0)
        print(jid, target, st['jobs'][jid]['status'], st['jobs'][jid].get('sha256', '')[:12] == r['sha256_source'][:12], flush=True)
        if res and res[0] == 429: print('REFUSED 429'); sys.exit(3)

elif cmd == 'cands':
    fixed = {c: p for c, p in json.load(open(os.path.join(here, 'tier_c_fixed.json')))}
    cands = {'A': json.load(open(os.path.join(here, 'tier_a.json')))}
    idx = json.load(open(os.path.join(W, 'national-index.json')))
    by = {(x['type'], x['date'], x['number'], x['source']): x for x in idx}
    B, miss = [], []
    for r in rows('B'):
        m = URN.match(r['source_key']); src = re.search(r'collection (.+)\)$', r['source_url']).group(1)
        k = (URN_TYPE[m.group(1)], m.group(2), str(int(m.group(3))) if m.group(3) else '', src)
        x = by.get(k) or next((v for kk, v in by.items() if kk[0] == k[0] and kk[1] == k[1] and kk[3] == src and kk[2].lstrip('0') == k[2]), None)
        if x is None: miss.append(r['group_id']); continue
        B.append(x)
    cands['B'] = B
    cands['C'] = [{'celex': r['source_key'], 'kind': 'fixed' if r['source_key'] in fixed else 'random', 'pair': fixed.get(r['source_key'])}
                  for r in rows('C')]
    cands['D'] = [{'ecli': r['source_id']} for r in rows('D')]
    json.dump(cands, open(os.path.join(W, 'candidates.json'), 'w'), indent=1, ensure_ascii=False)
    print('A', len(cands['A']), 'B', len(B), 'B missing', miss, 'C', len(cands['C']), 'D', len(cands['D']))

elif cmd == 'merge':
    sp = os.path.join(W, 'state.json')
    st = json.load(open(sp)) if os.path.exists(sp) else {'jobs': {}, 'requests': [], 'complete': False}
    eu = json.load(open(os.path.join(W, 'state-eu.json')))
    st['jobs'].update(eu['jobs']); st['requests'] += eu['requests']
    json.dump(st, open(sp, 'w'), indent=0); print('merged', len(eu['jobs']))

elif cmd == 'verify':
    new = {(r['group_id'], r['tier'], r['version_date'] if r['tier'] == 'A-hist' else ''): r
           for r in csv.DictReader(open(os.path.join(base, 'manifest.csv'), encoding='utf-8'))}
    out = collections.Counter(); detail = []
    for r in PUB:
        k = (r['group_id'], r['tier'], r['version_date'] if r['tier'] == 'A-hist' else '')
        n = new.get(k)
        hist = r['tier'] == 'A-hist'
        if n is None: out['missing'] += 1; detail.append((r['group_id'], r['tier'], 'missing', '')); continue
        same_md, same_src = n['sha256_md'] == r['sha256_md'], n['sha256_source'] == r['sha256_source']
        if same_md: out['matched'] += 1; out['matched_src_also' if same_src else 'matched_md_src_differs'] += 1
        else:
            out['differ_historic' if hist else 'differ_current'] += 1
            detail.append((r['group_id'], r['tier'], 'md differs', 'src same' if same_src else 'src differs',
                           r['version_date'], n['version_date'], r['tokens'], n['tokens']))
    extra = set(new) - {(r['group_id'], r['tier'], r['version_date'] if r['tier'] == 'A-hist' else '') for r in PUB}
    out['extra'] = len(extra)
    json.dump({'counts': out, 'detail': detail, 'extra': sorted(extra)}, open(os.path.join(W, 'verify.json'), 'w'), indent=1)
    print(dict(out)); [print(d) for d in detail[:80]]
