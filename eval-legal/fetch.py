"""Plan 10-02 fetch. Sequential, >= 1.0 s between requests, generic User-Agent, 90 s timeout (300 s per ranged
chunk), four retries with backoff 2, 4, 8, 16 s on errors other than 404, exit 3 with saved state on HTTP 429 or a
firewall refusal. Resumable through work/state.json; every request is logged there. Files are named from
identifiers, never from server-supplied names, and stored under src/.

python3 -I fetch.py <corpus_dir> <job group: collections|eu|court|all> [--today YYYY-MM-DD]
"""
import hashlib, http.client, json, os, sys, time, urllib.error, urllib.parse, urllib.request
UA = 'Mozilla/5.0 (compatible; research-client/1.0)'
GAP, CHUNK, CAP = 1.0, 8 << 20, 2_000_000_000
NM = 'https://api.normattiva.it/t/normattiva.api/bff-opendata/v1/api/v1'
COLLECTIONS = [('Codici', 'AKN', 'V'), ('Decreti Legislativi', 'AKN', 'V'), ('DL e leggi di conversione', 'AKN', 'V'),
               ('Regolamenti governativi', 'AKN', 'V'), ('Codici', 'AKN', 'M')]
CONSTITUTION = ('urn:nir:stato:costituzione:1947-12-27', 139)
COURT = [('court-pronunce-2001-oggi-json', 'https://dati.cortecostituzionale.it/opendata/distribuzione/pronunce/P_json2001_oggi.zip')]
base, group = sys.argv[1], sys.argv[2]
today = sys.argv[sys.argv.index('--today') + 1] if '--today' in sys.argv else time.strftime('%Y-%m-%d')
W, SRC = os.path.join(base, 'work'), os.path.join(base, 'src')
os.makedirs(SRC, exist_ok=True)
sp = os.path.join(W, 'state.json')
state = json.load(open(sp)) if os.path.exists(sp) else {'jobs': {}, 'requests': [], 'complete': False}
_last = [0.0]


class Refused(Exception): pass


def save():
    json.dump(state, open(sp + '.tmp', 'w'), indent=0); os.replace(sp + '.tmp', sp)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None


def request(url, headers=None, timeout=90, follow=True):
    delay, err = 2, None
    for attempt in range(5):
        wait = GAP - (time.monotonic() - _last[0])
        if wait > 0: time.sleep(wait)
        _last[0] = time.monotonic()
        h = {'User-Agent': UA}; h.update(headers or {})
        opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect())
        rec = {'t': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'url': url.split('/file-download/')[0] + ('/file-download/<token>' if '/file-download/' in url else ''),
               'range': (headers or {}).get('Range')}
        try:
            with opener.open(urllib.request.Request(url, headers=h), timeout=timeout) as r:
                try:
                    body = r.read()
                except http.client.IncompleteRead as e:
                    if r.status == 206 and e.partial:
                        rec.update(http=206, bytes=len(e.partial), partial=True); state['requests'].append(rec)
                        return 'partial', dict(r.headers), e.partial
                    raise
                rec.update(http=r.status, bytes=len(body)); state['requests'].append(rec)
                return r.status, dict(r.headers), body
        except urllib.error.HTTPError as e:
            body = e.read() if hasattr(e, 'read') else b''
            rec.update(http=e.code); state['requests'].append(rec)
            if e.code == 429: raise Refused(f'HTTP 429 at {rec["url"]}')
            if e.code in (403, 409) and any(w in body.lower() for w in (b'firewall', b'blocked', b'rejected', b'support id')):
                raise Refused(f'HTTP {e.code} firewall refusal at {rec["url"]}: {body[:160]!r}')
            if e.code in (301, 302, 303, 307): return e.code, dict(e.headers), body
            if e.code == 404: return 404, dict(e.headers), body
            err = e.code
        except Exception as e:
            err = repr(e)[:160]; rec.update(error=err); state['requests'].append(rec)
        save(); time.sleep(delay); delay *= 2
    return f'fail:{err}', {}, b''


def request_post(url, body):
    delay, err = 2, None
    for attempt in range(5):
        wait = GAP - (time.monotonic() - _last[0])
        if wait > 0: time.sleep(wait)
        _last[0] = time.monotonic()
        rec = {'t': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'url': url, 'post': json.loads(body)}
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=body, headers={'User-Agent': UA, 'Content-Type': 'application/json'}), timeout=90) as r:
                b = r.read(); rec.update(http=r.status, bytes=len(b)); state['requests'].append(rec); return r.status, dict(r.headers), b
        except urllib.error.HTTPError as e:
            rec.update(http=e.code); state['requests'].append(rec)
            if e.code == 429: raise Refused(f'HTTP 429 at {url}')
            if e.code == 404: return 404, {}, b''
            err = e.code
        except Exception as e:
            err = repr(e)[:160]; rec.update(error=err); state['requests'].append(rec)
        save(); time.sleep(delay); delay *= 2
    return f'fail:{err}', {}, b''


def ranged(job_id, start_url, out):
    job = state['jobs'].setdefault(job_id, {'status': 'pending'})
    if job['status'] == 'ok': return
    s, h, _ = request(start_url, follow=False)
    loc = h.get('Location') or h.get('location')
    if s not in (301, 302, 303, 307) or not loc:
        job.update(status='skip', reason=f'no redirect: {s}'); save(); return
    s, h, _ = request(loc, headers={'Range': 'bytes=0-0'})
    total = int((h.get('Content-Range') or h.get('content-range') or '/0').split('/')[-1] or 0)
    if s != 206 or not total or total > CAP:
        job.update(status='skip', reason=f'range or size: {s} {total}'); save(); return
    part = out + '.part'
    have = os.path.getsize(part) if os.path.exists(part) and job.get('total') == total else 0
    if not have and os.path.exists(part): os.remove(part)
    job.update(total=total)
    while have < total:
        end = min(have + CHUNK, total) - 1
        s, h, body = request(loc, headers={'Range': f'bytes={have}-{end}'}, timeout=300)
        if s == 'partial' and 0 < len(body) <= end - have + 1:
            with open(part, 'ab') as f: f.write(body)
            have += len(body); job['have'] = have; save(); continue
        if s != 206 or len(body) != end - have + 1:
            job.update(status='skip', reason=f'chunk {have}: {s} {len(body)}'); save(); return
        with open(part, 'ab') as f: f.write(body)
        have += len(body); job['have'] = have; save()
        print(job_id, have, '/', total, flush=True)
    sha = hashlib.sha256()
    with open(part, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''): sha.update(c)
    os.replace(part, out)
    job.update(status='ok', bytes=total, sha256=sha.hexdigest(), path=os.path.relpath(out, base)); save()


def plain(job_id, url, out, headers=None, cap=200_000_000):
    job = state['jobs'].setdefault(job_id, {'status': 'pending'})
    if job['status'] == 'ok': return
    s, h, body = request(url, headers=headers, timeout=300)
    if s != 200 or not body or len(body) > cap:
        job.update(status='skip', reason=f'http {s}, {len(body)} bytes'); save(); return
    open(out, 'wb').write(body)
    job.update(status='ok', bytes=len(body), sha256=hashlib.sha256(body).hexdigest(), path=os.path.relpath(out, base),
               content_type=h.get('Content-Type')); save()


def latest_consolidated():
    import collections
    d = json.load(open(os.path.join(W, 'eu-consolidated.json')))['results']['bindings']
    m = collections.defaultdict(list)
    for b in d:
        m[b['base']['value']]
        if 'cc' in b and b['cc']['value'].split('-')[-1] <= today.replace('-', ''): m[b['base']['value']].append(b['cc']['value'])
    return {k: (max(v) if v else None) for k, v in m.items()}


try:
    if group in ('collections', 'all'):
        for name, fmt, kind in COLLECTIONS:
            jid = f'nm:{name}:{fmt}:{kind}'
            url = f'{NM}/collections/download/collection-preconfezionata?' + urllib.parse.urlencode({'nome': name, 'formato': fmt, 'formatoRichiesta': kind})
            ranged(jid, url, os.path.join(SRC, 'normattiva-' + name.lower().replace(' ', '-') + f'-{fmt}-{kind}.zip'))
    if group in ('constitution', 'all'):
        urn, n = CONSTITUTION
        out = os.path.join(SRC, 'normattiva-costituzione-articles.json')
        arts = json.load(open(out)) if os.path.exists(out) else {}
        for i in range(1, n + 1):
            if str(i) in arts: continue
            body = json.dumps({'urn': f'{urn}~art{i}'}).encode()
            r = urllib.request.Request(NM + '/atto/dettaglio-atto-urn', data=body, headers={'Content-Type': 'application/json'})
            s_, h_, b_ = request_post(NM + '/atto/dettaglio-atto-urn', body)
            arts[str(i)] = {'http': s_, 'json': json.loads(b_) if s_ == 200 else None}
            json.dump(arts, open(out, 'w'))
        ok = sum(1 for v in arts.values() if v['http'] == 200)
        state['jobs']['nm:costituzione'] = {'status': 'ok' if ok == n else 'skip', 'articles_ok': ok, 'path': os.path.relpath(out, base)}; save()
        print('constitution', ok, 'of', n, flush=True)
    if group in ('eu', 'all'):
        cands = json.load(open(os.path.join(W, 'candidates.json')))['C']
        cons = latest_consolidated()
        for c in cands:
            target = cons.get(c['celex']) or c['celex']
            c['fetched_celex'] = target
            plain('eu:' + c['celex'], 'https://publications.europa.eu/resource/celex/' + target,
                  os.path.join(SRC, f'eurlex-{target}.xhtml'), headers={'Accept': 'application/xhtml+xml, text/html;q=0.9', 'Accept-Language': 'it'}, cap=50_000_000)
            if state['jobs']['eu:' + c['celex']]['status'] != 'ok' and target != c['celex']:
                del state['jobs']['eu:' + c['celex']]
                target = c['celex']
                plain('eu:' + c['celex'], 'https://publications.europa.eu/resource/celex/' + target,
                      os.path.join(SRC, f'eurlex-{target}.xhtml'), headers={'Accept': 'application/xhtml+xml, text/html;q=0.9', 'Accept-Language': 'it'}, cap=50_000_000)
                state['jobs']['eu:' + c['celex']]['fallback'] = 'consolidated version answered 404; base act used'
            state['jobs']['eu:' + c['celex']]['fetched_celex'] = target; save()
            print('eu', c['celex'], target, state['jobs']['eu:' + c['celex']]['status'], flush=True)
    if group in ('court', 'all'):
        for jid, url in COURT:
            plain('cc:' + jid, url, os.path.join(SRC, jid + '.zip'))
    state['complete'] = all(j['status'] == 'ok' for j in state['jobs'].values()) and \
        {f'nm:{n}:{f}:{k}' for n, f, k in COLLECTIONS} | {'cc:' + j for j, _ in COURT} | {'nm:costituzione'} <= set(state['jobs']) and \
        sum(1 for j in state['jobs'] if j.startswith('eu:')) == 60
    save(); print('DONE', 'complete' if state['complete'] else 'incomplete', flush=True)
except Refused as e:
    state['stopped'] = str(e); save(); print('REFUSED', e, flush=True); sys.exit(3)
