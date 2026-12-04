"""Plan 11-02 select. Resolves sources.json through each source's index route (requests of kind `list`, logged in
work/requests.jsonl) into work/candidates.json: one entry per document with source row, id, language, doc_kind,
fiscal year, pair partner, route (html | xhtml | pdf-only) and the URLs fetch.py needs. Listing answers are kept
under work/lists/ (no corpus text: index pages and JSON listings only).

python3 -I select.py <corpus_dir> <sources.json> [row ...]
"""
import html, json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from net import Client

base, srcfile = sys.argv[1], sys.argv[2]
only = set(sys.argv[3:])
SRC = json.load(open(srcfile))['rows']
W = os.path.join(base, 'work'); L = os.path.join(W, 'lists'); os.makedirs(L, exist_ok=True)
CP = os.path.join(W, 'candidates.json')
cands = json.load(open(CP)) if os.path.exists(CP) else {}
c = Client(base)


def lst(row, name, url, **kw):
    p = os.path.join(L, name)
    if os.path.exists(p): return 200, open(p, 'rb').read()
    s, h, b = c.get(url, row, 'list', **kw)
    if s == 200: open(p, 'wb').write(b)
    return s, b


def links(b, base_url):
    t = b.decode('utf-8', 'replace')
    out = []
    for h, x in re.findall(r'<a\b[^>]*?href="([^"]+)"[^>]*>(.*?)</a>', t, re.S):
        out.append((urllib.parse.urljoin(base_url, html.unescape(h)), re.sub(r'<[^>]+>|\s+', ' ', html.unescape(x)).strip()))
    return out


def save(row, entries):
    cands[row] = entries
    json.dump(cands, open(CP + '.tmp', 'w'), ensure_ascii=False, indent=1); os.replace(CP + '.tmp', CP)
    print(row, len(entries), flush=True)


# ---------------- C-01 SEC EDGAR
def sec():
    r = SRC['C-01']
    s, b = lst('C-01', 'sec-tickers.json', 'https://www.sec.gov/files/company_tickers.json')
    t2c = {v['ticker'].upper(): (str(v['cik_str']).zfill(10), v['title']) for v in json.loads(b).values()}
    out = []

    def filings(tk):
        cik, title = t2c[tk]
        s, b = lst('C-01', f'sec-sub-{cik}.json', f'https://data.sec.gov/submissions/CIK{cik}.json')
        d = json.loads(b); rows = []
        blocks = [d['filings']['recent']]
        for f in d['filings'].get('files', []):
            s2, b2 = lst('C-01', f'sec-{f["name"]}', 'https://data.sec.gov/submissions/' + f['name'])
            if s2 == 200: blocks.append(json.loads(b2))
        for blk in blocks:
            for i, form in enumerate(blk['form']):
                if form in ('10-K', '10-K/A', '10-K405'):
                    rows.append(dict(form=form, date=blk['filingDate'][i], period=blk['reportDate'][i],
                                     acc=blk['accessionNumber'][i], doc=blk['primaryDocument'][i]))
        return cik, d.get('name') or title, rows

    def take(tk, years, sector, public, reserve_for=None):
        if tk not in t2c: return None
        cik, name, rows = filings(tk)
        orig = sorted([x for x in rows if x['form'] in ('10-K', '10-K405') and x['period']], key=lambda x: x['period'])
        if years is None:
            years = sorted({int(x['period'][:4]) for x in orig})[-int(r.get('issuer_year_count', 2)):]
        docs = []
        for y in years:
            o = [x for x in orig if int(x['period'][:4]) == y]
            if not o: return None
            o = o[-1]
            vers = [o] + sorted([x for x in rows if x['form'] == '10-K/A' and x['period'] == o['period'] and x['date'] > o['date']], key=lambda x: x['date'])
            for rank, v in enumerate(vers, 1):
                route = 'html' if v['doc'].lower().endswith(('.htm', '.html')) else 'other'
                if rank == 1 and route != 'html': return None
                if route != 'html': continue
                docs.append(dict(id=f'C-01:{tk}:{y}:{v["acc"]}', source='C-01', language='en', doc_kind='annual_report',
                                 issuer=name, ticker=tk, fiscal_year=y, period_end=v['period'], form=v['form'],
                                 version_rank=rank, route='html', sector=sector, public=public, reserve_for=reserve_for,
                                 url=f'https://www.sec.gov/Archives/edgar/data/{int(cik)}/{v["acc"].replace("-", "")}/{v["doc"]}',
                                 filed=v['date']))
        return docs or None

    skipped = []
    plist, pres = list(r['public_list_issuers']), list(r['public_list_reserve'])
    for e in plist:
        got = take(e['ticker'], e['years'], 'public list', e.get('public'))
        while got is None and pres:
            rr = pres.pop(0); got = take(rr['ticker'], rr['years'], 'public list', 'reserve', reserve_for=e['ticker'])
        out += got or []
    res = list(r['reserve'])
    sect = {}
    for d in out: sect.setdefault({'AAL': 'industrials', 'AAP': 'consumer discretionary', 'AAPL': 'technology', 'ADBE': 'technology', 'ADI': 'technology'}.get(d['ticker'], 'other'), set()).add(d['ticker'])
    for e in r['issuers']: sect.setdefault(e['sector'], set()).add(e['ticker'])
    for e in r['issuers']:
        got = take(e['ticker'], None, e['sector'], None)
        while got is None and res:
            rr = res.pop(0)
            if len(sect.get(rr['sector'], set()) - {e['ticker']}) >= 2 and e['sector'] != rr['sector']:
                skipped.append(dict(ticker=rr['ticker'], reason='two-per-sector cap')); continue
            got = take(rr['ticker'], None, rr['sector'], None, reserve_for=e['ticker'])
            if got: sect.setdefault(rr['sector'], set()).add(rr['ticker'])
        if got is None: skipped.append(dict(ticker=e['ticker'], reason='no 10-K at the source and no reserve entry within the two-per-sector cap'))
        out += got or []
    json.dump(skipped, open(os.path.join(W, 'sec-skipped.json'), 'w'), indent=1)
    save('C-01', out)


# ---------------- C-12 Federal Reserve Board
def fed():
    out = []
    s, b = lst('C-12', 'fed-mpr.html', 'https://www.federalreserve.gov/monetarypolicy/publications/mpr_default.htm')
    ls = links(b, 'https://www.federalreserve.gov/monetarypolicy/publications/mpr_default.htm')
    mpr = sorted({re.search(r'/monetarypolicy/(\d{4}-\d{2})-mpr-part1(-accessible)?\.htm', u).group(1) for u, _ in ls
                  if re.search(r'/monetarypolicy/\d{4}-\d{2}-mpr-part1(-accessible)?\.htm$', u)}, reverse=True)[:5]
    for i, ym in enumerate(mpr):
        out.append(dict(id=f'C-12:mpr:{ym}', source='C-12', language='en', doc_kind='authority_report', series='Monetary Policy Report',
                        fiscal_year=int(ym[:4]), date=ym, route='html', reserve=i >= 4,
                        start=f'https://www.federalreserve.gov/monetarypolicy/{ym}-mpr-part1-accessible.htm',
                        prefix=f'https://www.federalreserve.gov/monetarypolicy/{ym}-mpr-'))
    s, b = lst('C-12', 'fed-fsr.html', 'https://www.federalreserve.gov/publications/financial-stability-report.htm')
    ls = links(b, 'https://www.federalreserve.gov/publications/financial-stability-report.htm')
    issues = {}
    for u, _ in ls:
        m = re.search(r'/publications/([A-Za-z]+-\d{4}|\d{4}-[a-z]+|\d{4})-financial-stability-(report-)?', u, re.I)
        if m and 'accessibility-tables' not in u and u.endswith('.htm'):
            issues.setdefault(m.group(0), u)
    def fkey(k):
        y = re.search(r'\d{4}', k).group(0); mo = 11 if 'nov' in k.lower() else 5 if ('may' in k.lower() or 'april' in k.lower()) else 0
        return (int(y), mo)
    for i, k in enumerate(sorted(issues, key=fkey, reverse=True)[:5]):
        y, mo = fkey(k)
        out.append(dict(id=f'C-12:fsr:{y}-{mo:02d}', source='C-12', language='en', doc_kind='authority_report', series='Financial Stability Report',
                        fiscal_year=y, date=f'{y}-{mo:02d}', route='html', reserve=i >= 4, start=issues[k], prefix='https://www.federalreserve.gov' + k))
    s, b = lst('C-12', 'fed-sr.html', 'https://www.federalreserve.gov/publications/supervision-and-regulation-report.htm')
    ls = links(b, 'https://www.federalreserve.gov/publications/supervision-and-regulation-report.htm')
    sr = {}
    for u, _ in ls:
        m = re.search(r'/publications/(\d{4})-([a-z]+)-supervision-and-regulation-report\.htm$', u)
        if m: sr[(int(m.group(1)), m.group(2))] = u
        m = re.search(r'/publications/files/(\d{4})(\d{2})-supervision-and-regulation-report\.pdf$', u)
        if m: sr.setdefault((int(m.group(1)), int(m.group(2))), u)
    MON = {m: i for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], 1)}
    norm = {}
    for (y, mo), u in sr.items():
        mo = MON.get(mo, mo) if isinstance(mo, str) else mo
        if (y, mo) not in norm or u.endswith('.htm'): norm[(y, mo)] = u
    for i, (y, mo) in enumerate(sorted(norm, reverse=True)[:5]):
        u = norm[(y, mo)]; pdf = u.endswith('.pdf')
        out.append(dict(id=f'C-12:sr:{y}-{mo:02d}', source='C-12', language='en', doc_kind='authority_report', series='Supervision and Regulation Report',
                        fiscal_year=y, date=f'{y}-{mo:02d}', route='pdf-only' if pdf else 'html', reserve=i >= 4,
                        start=u, prefix=u[:-4] if not pdf else None))
    save('C-12', out)


# ---------------- C-09 ECB
def ecb():
    out = []
    specs = [('ar', 'ECB Annual Report', 'https://www.ecb.europa.eu/press/annual-reports-financial-statements/annual/html/index.en.html', r'ecb\.ar(\d{4})~[0-9a-f]+\.en\.html$'),
             ('ssm', 'ECB Annual Report on supervisory activities', 'https://www.bankingsupervision.europa.eu/press/other-publications/annual-report/html/index.en.html', r'ssm\.ar(\d{4})~[0-9a-f]+\.en\.html$')]
    for key, series, idx, pat in specs:
        s, b = lst('C-09', f'ecb-{key}.html', idx)
        found = {}
        for u, _ in links(b, idx):
            m = re.search(pat, u.split('#')[0])
            if m: found[int(m.group(1))] = u.split('#')[0]
        years = [2022, 2023, 2024, 2025]; res = [2021]
        for y in years + res:
            if y not in found: continue
            en = found[y]; it = en[:-len('.en.html')] + '.it.html'
            pk = f'C-09:{key}:{y}'
            for lang, u in (('en', en), ('it', it)):
                out.append(dict(id=f'{pk}:{lang}', source='C-09', language=lang, doc_kind='authority_report', series=series,
                                fiscal_year=y, route='html', url=u, pair=pk, reserve=y in res))
    save('C-09', out)


# ---------------- C-22 EUR-Lex (Cellar)
def eurlex():
    r = SRC['C-22']; out = []
    for i, a in enumerate(r['acts'] + r['reserve']):
        cel = a['celex']
        q = ('PREFIX cdm: <http://publications.europa.eu/ontology/cdm#> SELECT ?cc WHERE { ?act cdm:resource_legal_id_celex "%s"'
             '^^<http://www.w3.org/2001/XMLSchema#string> . ?c cdm:act_consolidated_consolidates_resource_legal ?act . '
             '?c cdm:resource_legal_id_celex ?cc . }' % cel)
        u = 'https://publications.europa.eu/webapi/rdf/sparql?format=application%2Fsparql-results%2Bjson&query=' + urllib.parse.quote(q)
        s, b = lst('C-22', f'eu-cons-{cel}.json', u)
        ccs = [x['cc']['value'] for x in json.loads(b)['results']['bindings']] if s == 200 else []
        own = [x for x in ccs if x.startswith('0' + cel[1:]) and x.split('-')[-1] <= '20261204']
        target = max(own, key=lambda x: x.split('-')[-1]) if own else cel
        for lang in ('it', 'en'):
            out.append(dict(id=f'C-22:{cel}:{lang}', source='C-22', language=lang, doc_kind='legislation', celex=cel, topic=a['topic'],
                            fetched_celex=target, fiscal_year=int(target.split('-')[-1][:4]) if '-' in target else None,
                            route='xhtml', url='https://publications.europa.eu/resource/celex/' + target, base_url='https://publications.europa.eu/resource/celex/' + cel,
                            pair=f'C-22:{cel}', reserve=i >= len(r['acts'])))
    save('C-22', out)


# ---------------- C-02 ESEF (filings.xbrl.org)
def esef():
    r = SRC['C-02']; filings, ents, page = [], {}, 1
    while True:
        u = ('https://filings.xbrl.org/api/filings?filter=%5B%7B%22name%22%3A%22country%22%2C%22op%22%3A%22eq%22%2C%22val%22%3A%22IT%22%7D%5D'
             f'&include=entity&page%5Bsize%5D=200&page%5Bnumber%5D={page}')
        s, b = lst('C-02', f'esef-it-{page}.json', u)
        if s != 200: raise SystemExit(f'ESEF listing page {page}: {s}')
        d = json.loads(b)
        for e in d.get('included', []):
            if e['type'] == 'entity': ents[e['id']] = e['attributes'].get('name') or ''
        filings += d['data']
        if not d['data'] or len(d['data']) < 200: break
        page += 1
    by = {}
    for f in filings:
        a = f['attributes']; eid = f['relationships']['entity']['data']['id']
        m = re.search(r'[-_]([A-Za-z]{2})\.x?html$', a.get('report_url') or '')
        if not m or m.group(1).lower() not in ('it', 'en'): continue
        by.setdefault(eid, []).append(dict(lang=m.group(1).lower(), period=a['period_end'], report=a['report_url'], added=a['date_added'], fxo=a['fxo_id']))
    LEGAL = {'S', 'SPA', 'SOCIETA', 'RETE', 'INDUSTRIA', 'BANCA', 'O', 'IN', 'P', 'A'}
    def words(x): return re.sub(r'[^A-Z0-9&]+', ' ', x.upper()).split()
    def match(issuer, entity):
        iw, ew = words(issuer), words(entity)
        return ew[:len(iw)] == iw and (len(ew) == len(iw) or ew[len(iw)] in LEGAL)
    def find(name):
        hit = [e for e, nm in ents.items() if match(name, nm)]
        hit = [e for e in hit if e in by]
        return sorted(hit, key=lambda e: -len(by[e]))[0] if hit else None
    pool = [(n, False) for n in r['issuers']] + [(n, True) for n in r['reserve']]
    resolved = []
    for n, isres in pool:
        e = find(n)
        if not e: continue
        fl = by[e]; years = sorted({x['period'] for x in fl if x['lang'] == 'it'}, reverse=True)
        has_en = any(x['lang'] == 'en' and x['period'] in years for x in fl)
        resolved.append(dict(name=n, entity=ents[e], eid=e, years=years, has_en=has_en, reserve=isres))
    main = [x for x in resolved if not x['reserve']]; resv = [x for x in resolved if x['reserve']]
    order = sorted(main, key=lambda x: not x['has_en']) + sorted(resv, key=lambda x: not x['has_en'])
    out = []
    n_take = int(r.get('issuers_taken', 15)); ypi = r.get('years_per_issuer')
    for i, x in enumerate(order[:n_take]):
        take = x['years'][:int(ypi)] if ypi else (x['years'][:2] if i < 10 else x['years'][:1])
        for per in take:
            fy = int(per[:4])
            for lang in ('it', 'en'):
                vs = sorted([f for f in by[x['eid']] if f['lang'] == lang and f['period'] == per], key=lambda f: (f['added'], f['fxo']))
                for rank, v in enumerate(vs, 1):
                    out.append(dict(id=f'C-02:{x["eid"]}:{per}:{lang}:{rank}', source='C-02', language=lang, doc_kind='annual_report',
                                    issuer=x['entity'], listed_name=x['name'], fiscal_year=fy, period_end=per, version_rank=rank,
                                    route='xhtml', url='https://filings.xbrl.org' + v['report'], pair=f'C-02:{x["eid"]}:{per}',
                                    reserve=False, from_reserve_list=x['reserve']))
    json.dump(resolved, open(os.path.join(W, 'esef-resolved.json'), 'w'), ensure_ascii=False, indent=1)
    save('C-02', out)


# ---------------- C-18 Ministry of Finance, accounting department
def mof():
    want = re.compile(r'企业会计准则|准则解释|解释第|应用指南|实施问答|政策解读|会计准则')
    items = []
    for sec in ('zhengcefabu', 'zhengcejiedu'):
        for p in range(0, 25):
            u = f'https://kjs.mof.gov.cn/{sec}/' + ('' if p == 0 else f'index_{p}.htm')
            s, b = lst('C-18', f'mof-{sec}-{p}.html', u)
            if s != 200: break
            got = 0
            for h, x in links(b, u):
                if re.search(r'/t\d{8}_\d+\.htm$', h) and sec in h:
                    got += 1
                    if want.search(x) or sec == 'zhengcejiedu' and re.search(r'准则|解释', x):
                        items.append(dict(url=h, title_len=len(x), date=re.search(r't(\d{8})_', h).group(1), section=sec, std=re.findall(r'第(\d+)号', x)[:1]))
            if not got: break
            if len({i['url'] for i in items}) >= 95: break
    seen, out = set(), []
    for it in sorted(items, key=lambda i: i['date'], reverse=True):
        if it['url'] in seen: continue
        seen.add(it['url'])
        n = len(out)
        out.append(dict(id=f'C-18:{re.search(r"t\d{8}_\d+", it["url"]).group(0)}', source='C-18', language='zh', doc_kind='standard_material',
                        url=it['url'], date=it['date'], fiscal_year=int(it['date'][:4]), section=it['section'], route='html', reserve=n >= 80))
        if n >= 89: break
    save('C-18', out)


# ---------------- C-17 CSRC
def csrc():
    out = []
    u = 'https://www.csrc.gov.cn/csrc/c106256/fg.shtml'
    s, b = lst('C-17', 'csrc-fg.html', u)
    rules = [(h, x) for h, x in links(b, u) if re.search(r'/content\.shtml$', h) and len(x) > 4]
    seen = []
    for h, x in rules:
        if h not in [y[0] for y in seen]: seen.append((h, x))
    for i, (h, x) in enumerate(seen[:13]):
        out.append(dict(id='C-17:rule:' + re.sub(r'\W', '', h.split('/csrc/')[-1].replace('/content.shtml', '')), source='C-17', language='zh',
                        doc_kind='legislation', url=h, route='html', reserve=i >= 8, kind='rule'))
    save('C-17', out)


# ---------------- C-14 / C-15 guidelines (pdf-only)
def guidelines():
    # ESMA: library filtered to Guidelines & Recommendations; a guideline is an entry whose title starts with
    # "Guidelines" and which has an _IT sibling PDF; English is the base PDF (or _EN).
    out, seen = [], []
    for p in range(0, 12):
        u = 'https://www.esma.europa.eu/databases-library/esma-library?f%5B0%5D=basic_%3A45' + (f'&page={p}' if p else '')
        st, b = lst('C-15', f'esma-gl-{p}.html', u)
        if st != 200: break
        ls = links(b, u)
        pdfs = [h for h, _ in ls if h.lower().endswith('.pdf')]
        for h, x in ls:
            if not h.lower().endswith('.pdf') or not x.lower().startswith('guidelines'): continue
            stem = re.sub(r'_(EN|en)?\.pdf$', '', h[:-4] + '.pdf')[:-4] if False else h[:-4]
            it = [q for q in pdfs if q.startswith(stem + '_') and q[len(stem):].upper() in ('_IT.PDF',)]
            if it and stem not in [y[0] for y in seen]:
                ref = re.search(r'(ESMA[0-9A-Za-z-]+)', stem.split('/')[-1]); seen.append((stem, h, it[0], ref.group(1) if ref else stem.split('/')[-1][:60]))
        if len(seen) >= 20: break
    for i, (stem, en, it, ref) in enumerate(seen[:20]):
        for lang, uu in (('en', en), ('it', it)):
            out.append(dict(id=f'C-15:{ref}:{lang}', source='C-15', language=lang, doc_kind='guideline', reference=ref, url=uu,
                            route='pdf-only', pair=f'C-15:{ref}', reserve=i >= 15))
    save('C-15', out)
    # EBA: guideline listing (document_type 250), then each guideline page for its English and Italian PDFs.
    out, items = [], []
    for p in range(0, 6):
        u = 'https://www.eba.europa.eu/publications-and-media/publications?text=&document_type=250&media_topics=All' + (f'&page={p}' if p else '')
        st, b = lst('C-14', f'eba-gl-{p}.html', u)
        if st != 200: break
        for h, x in links(b, u):
            if re.search(r'eba\.europa\.eu/publications-and-media/[a-z-]+/[a-z0-9-]*guidelines[a-z0-9-]*$', h) and h not in items: items.append(h)
            if re.search(r'eba\.europa\.eu/(legacy/)?(regulation-and-policy|activities)/[^?#]*guidelines[^?#]*$', h) and h not in items: items.append(h)
        if len(items) >= 40: break
    got = []
    for k, h in enumerate(items[:40]):
        st, b = lst('C-14', f'eba-item-{k}.html', h)
        if st != 200: continue
        ls = links(b, h)
        pdfs = [(q, x) for q, x in ls if '.pdf' in q.lower()]
        it = [q for q, x in pdfs if re.search(r'(^|\W)(italian|italiano|IT)(\W|$)', x) or re.search(r'[_ -]IT[_.]', q)]
        en = [q for q, x in pdfs if re.search(r'final report|guidelines', x, re.I) and not re.search(r'[_ -](IT|DE|FR|ES|BG|CS|DA|EL|ET|FI|GA|HR|HU|LT|LV|MT|NL|PL|PT|RO|SK|SL|SV)[_.]', q)]
        if it and en:
            ref = re.search(r'EBA[ /_-]GL[ /_-]\d{4}[ /_-]\d+', b.decode('utf-8', 'replace'))
            got.append((h, en[0], it[0], ref.group(0).replace(' ', '/') if ref else h.rstrip('/').split('/')[-1][:60]))
        if len(got) >= 20: break
    for i, (h, en, it, ref) in enumerate(got[:20]):
        for lang, uu in (('en', en), ('it', it)):
            out.append(dict(id=f'C-14:{re.sub(r"[^A-Za-z0-9]", "", ref)}:{lang}', source='C-14', language=lang, doc_kind='guideline', reference=ref,
                            page=h, url=uu, route='pdf-only', pair=f'C-14:{ref}', reserve=i >= 15))
    save('C-14', out)


for row, fn in (('C-01', sec), ('C-12', fed), ('C-09', ecb), ('C-22', eurlex), ('C-02', esef), ('C-18', mof), ('C-17', csrc), ('C-14', guidelines)):
    if only and row not in only: continue
    fn()
