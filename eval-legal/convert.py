"""Plan 10-02 conversion: one Markdown file per document version under md/, one side JSON per document under meta/.
XML is parsed with defusedxml (entities, DTDs and external references refused). Update notes and editorial marks are
removed before hashing. The personal-data screen (CORPUS.md step 6) runs on Tier B and Tier D; matches are dropped and
counted by pattern kind only.

python3 -I convert.py <corpus_dir> <scripts_dir> index-national | index-court | convert
"""
import collections, hashlib, html, io, json, os, re, sys, zipfile
from html.parser import HTMLParser
base, here, cmd = sys.argv[1], sys.argv[2], sys.argv[3]
sys.path.insert(0, here)
import akn  # noqa: E402
W, SRC, MD, META = (os.path.join(base, d) for d in ('work', 'src', 'md', 'meta'))
NAT_ZIPS = {'Decreti Legislativi:V': 'normattiva-decreti-legislativi-AKN-V.zip', 'DL e leggi di conversione:V': 'normattiva-dl-e-leggi-di-conversione-AKN-V.zip',
            'Regolamenti governativi:V': 'normattiva-regolamenti-governativi-AKN-V.zip', 'Codici:M': 'normattiva-codici-AKN-M.zip', 'Codici:V': 'normattiva-codici-AKN-V.zip'}
B_TYPES = {'DECRETO LEGISLATIVO', 'DECRETO-LEGGE', 'LEGGE', 'DECRETO DEL PRESIDENTE DELLA REPUBBLICA'}
EXCLUDE_TITLE = re.compile(r'rendiconto generale|bilancio di previsione|assestamento del bilancio|ratifica ed esecuzione|conferimento della cittadinanza|nomina del', re.I)
LIC = {'nm': 'CC BY 4.0 (Normattiva)', 'eu': 'EUR-Lex reuse (2011/833/EU), consolidated CC BY 4.0', 'cc': 'CC BY-SA 3.0 (Corte costituzionale)'}
PD = {'tax_code': re.compile(r'\b[A-Z]{6}\d{2}[A-EHLMPRST]\d{2}[A-Z]\d{3}[A-Z]\b'),
      'birth_date_name': re.compile(r"\b[A-Z][a-zà-ù']+\s+[A-Z][a-zà-ù']+,?\s+nat[oa]\s+(?:a|in)\s+[A-Z][a-zà-ù' ]{1,40}?\s+il\s+\d{1,2}", re.U),
      'sensitive_name': re.compile(r"\b(?:sig\.|signor[a]?|dott\.)\s+[A-Z][a-zà-ù']+\s+[A-Z][a-zà-ù']+.{0,80}?\b(?:condannat|pregiudicat|detenut|malattia|patologi|sieropositiv|tossicodipendent)", re.U | re.S)}


def tok():
    import tiktoken
    return tiktoken.get_encoding('cl100k_base')


def parse_dirname(d):
    t, date, num = d.rstrip('/').rsplit('_', 2)
    return t, f'{date[:4]}-{date[4:6]}-{date[6:]}', num


def zip_members(path):
    z = zipfile.ZipFile(path)
    by = collections.defaultdict(list)
    for i in z.infolist():
        if i.filename.endswith('.xml') and '/' in i.filename and '..' not in i.filename:
            by[i.filename.split('/')[0]].append(i.filename)
    return z, by


def screen(text):
    return [k for k, r in PD.items() if r.search(text)]


class Text(HTMLParser):
    BLOCK = {'p', 'div', 'br', 'tr', 'li', 'h1', 'h2', 'h3', 'h4', 'table', 'td'}
    def __init__(self):
        super().__init__(convert_charrefs=True); self.parts, self.cls, self.skip = [], [], 0
    def handle_starttag(self, t, a):
        if t in ('script', 'style', 'head'): self.skip += 1
        c = dict(a).get('class') or ''
        self.cls.append(c)
        if t in self.BLOCK: self.parts.append(('\n', None))
        if c: self.parts.append(('', c))
    def handle_endtag(self, t):
        if t in ('script', 'style', 'head'): self.skip -= 1
        if self.cls: self.cls.pop()
        if t in self.BLOCK: self.parts.append(('\n', None))
    def handle_data(self, d):
        if not self.skip: self.parts.append((d, self.cls[-1] if self.cls else ''))


def lines_from_html(s):
    p = Text(); p.feed(s)
    out = ''.join(x for x, _ in p.parts)
    return [re.sub(r'\s+', ' ', l).strip() for l in out.split('\n') if l.strip()]


def write_version(gid, vid, title, units_md, meta_extra=None):
    os.makedirs(os.path.join(MD, gid), exist_ok=True)
    path = os.path.join(MD, gid, vid + '.md')
    open(path, 'w', encoding='utf-8').write(units_md)
    return os.path.relpath(path, base)


if cmd == 'index-national':
    out = []
    for src in ('Decreti Legislativi:V', 'DL e leggi di conversione:V', 'Regolamenti governativi:V'):
        z, by = zip_members(os.path.join(SRC, NAT_ZIPS[src]))
        for d, files in by.items():
            t, date, num = parse_dirname(d)
            raw = z.read(sorted(files)[-1])[:60000].decode('utf-8', 'replace')
            m = re.search(r'<docTitle>(.*?)</docTitle>', raw, re.S)
            title = re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', '', m.group(1)))).strip() if m else ''
            ex = t not in B_TYPES or bool(EXCLUDE_TITLE.search(title))
            out.append({'type': t, 'date': date, 'number': num, 'dir': d, 'source': src, 'title': title[:200], 'excluded': ex})
    seen, uniq = set(), []
    for x in out:
        k = (x['type'], x['date'], x['number'])
        if k not in seen: seen.add(k); uniq.append(x)
    json.dump(uniq, open(os.path.join(W, 'national-index.json'), 'w'), ensure_ascii=False)
    print('national index', len(uniq), collections.Counter((x['type'], x['excluded']) for x in uniq))


def court_records():
    z = zipfile.ZipFile(os.path.join(SRC, 'court-pronunce-2001-oggi-json.zip'))
    for i in z.infolist():
        m = re.match(r'^Cc_Opendata_Pronunce_(\d{4})_json\.zip$', i.filename)
        if not m or not (2015 <= int(m.group(1)) <= 2025): continue
        inner = z.read(i.filename)
        y = zipfile.ZipFile(io.BytesIO(inner))
        for j in y.infolist():
            if not j.filename.endswith('.json'): continue
            raw = y.read(j.filename)
            try: txt = raw.decode('utf-8')
            except UnicodeDecodeError: txt = raw.decode('cp1252', 'replace')
            d = json.loads(txt)
            while isinstance(d, dict) and len(d) == 1: d = list(d.values())[0]
            for r in d:
                yield i.filename, hashlib.sha256(inner).hexdigest(), r


if cmd == 'index-court':
    out = []
    for member, sha, r in court_records():
        out.append({'ecli': r.get('ecli'), 'year': r.get('anno_pronuncia'), 'number': r.get('numero_pronuncia'),
                    'kind': r.get('tipologia_pronuncia'), 'member': member})
    out = [x for x in out if x['ecli'] and x['year'] and x['kind'] in ('S', 'O')]
    json.dump(out, open(os.path.join(W, 'court-index.json'), 'w'))
    print('court index', len(out), collections.Counter((x['year'], x['kind']) for x in out).most_common(4))


def clean_court(s):
    s = html.unescape((s or '').replace('&#13;', '\n')).replace('\r', '\n')
    return [re.sub(r'[ \t]+', ' ', l).strip() for l in s.split('\n') if l.strip()]


def side(gid, **k):
    os.makedirs(META, exist_ok=True)
    json.dump(k, open(os.path.join(META, gid + '.json'), 'w'), ensure_ascii=False, indent=1)


def sha_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''): h.update(c)
    return h.hexdigest()


ROWS, SKIPS, PDROP = [], collections.Counter(), collections.Counter()
A_TYPE_URN = {'COSTITUZIONE': 'costituzione', 'REGIO DECRETO': 'regio.decreto', 'DECRETO LEGISLATIVO': 'decreto.legislativo',
              'DECRETO DEL PRESIDENTE DELLA REPUBBLICA': 'decreto.del.presidente.della.repubblica', 'DECRETO-LEGGE': 'decreto.legge', 'LEGGE': 'legge'}
SHORT = {'COSTITUZIONE': 'Cost.', 'REGIO DECRETO': 'r.d.', 'DECRETO LEGISLATIVO': 'd.lgs.', 'DECRETO DEL PRESIDENTE DELLA REPUBBLICA': 'd.P.R.',
         'DECRETO-LEGGE': 'd.l.', 'LEGGE': 'l.'}


def unit_addresses(units, urn):
    out = []
    for u in units:
        if u['kind'] != 'article' or not u['heading']: continue
        m = re.match(r'^(?:Art\.?|Articolo)\s*([0-9]+(?:[- ]?(?:bis|ter|quater|quinquies|sexies|septies|octies|novies|nonies|decies|undecies|duodecies|terdecies|quaterdecies|quinquiesdecies|sexiesdecies|[a-z]))?)', u['heading'], re.I)
        if not m: continue
        n = m.group(1).replace(' ', '').replace('-', '')
        out.append({'unit': u['heading'][:120], 'art': n, 'urn': f'{urn}~art{n}' if urn else None,
                    'spellings': [f'art. {m.group(1)}', f'articolo {m.group(1)}']})
    return out


def emit(gid, tier, vid, title, units, src_id, act_type, year, version_date, eff_from, eff_to, url, lic, sha_src, source_key, screen_it=False):
    md = akn.to_markdown(title, units)
    if screen_it:
        hits = screen(md)
        if hits:
            for h in hits: PDROP[(tier, h)] += 1
            return None
    path = write_version(gid, vid, title, md)
    row = dict(group_id=gid, tier=tier, source_id=src_id, act_type=act_type, year=year, version_date=version_date,
               version_rank='', effective_from=eff_from or '', effective_to=eff_to or '', source_url=url, licence=lic,
               sha256_source=sha_src, sha256_md=hashlib.sha256(md.encode()).hexdigest(), bytes=len(md.encode()),
               tokens=len(ENC.encode(md, disallowed_special=())), split='', source_key=source_key, md_path=path)
    ROWS.append(row)
    return row


if cmd == 'convert':
    ENC = tok()
    cands = json.load(open(os.path.join(W, 'candidates.json')))
    st = json.load(open(os.path.join(W, 'state.json')))
    zips = {}
    def zget(key):
        if key not in zips: zips[key] = zip_members(os.path.join(SRC, NAT_ZIPS[key]))
        return zips[key]
    NMURL = 'https://dati.normattiva.it (collection {})'
    # Tier A, current version (multi-version history is added by convert.py hist)
    for a in cands['A']:
        gid = a['id']
        if a['source'] == 'constitution-articles':
            arts = json.load(open(os.path.join(SRC, 'normattiva-costituzione-articles.json')))
            units, vig = [], {}
            for k in sorted(arts, key=int):
                d = arts[k]['json']['data']['atto']
                ls = lines_from_html(d['articoloHtml'])
                head = ls.pop(0) if ls and ls[0].startswith('Art') else f'Art. {k}'
                units.append({'kind': 'article', 'depth': 2, 'heading': head, 'eId': f'art_{k}', 'lines': akn.clean_lines(ls)})
                vig[head] = [d.get('articoloDataInizioVigenza'), d.get('articoloDataFineVigenza')]
            title = 'Costituzione della Repubblica italiana'
            sha_src = sha_file(os.path.join(SRC, 'normattiva-costituzione-articles.json'))
            info = {'urn': a['urn'], 'eli': None}
            emit(gid, 'A', 'current', title, units, a['urn'], a['type'], '1947', '2026-12-04', '1948-01-01', '', 'https://api.normattiva.it (dettaglio-atto-urn, per article)', LIC['nm'], sha_src, a['urn'])
        else:
            key = a['source'] if a['source'] != 'Codici:M' else 'Codici:V'
            z, by = zget(key)
            d = next((d for d in by if parse_dirname(d)[1:] == (a['date'], a['number']) and parse_dirname(d)[0] == a['type']), None)
            if d is None: SKIPS['tier_a_not_in_collection'] += 1; print('missing', gid); continue
            name = sorted(by[d])[-1]
            raw = z.read(name)
            info, units = akn.parse(raw, a.get('annex_prefix'))
            vig = {}
            title = a['title'] if a.get('annex_prefix') else (info['title'] or a['title'])
            emit(gid, 'A', 'current', title, units, a['urn'], a['type'], a['date'][:4], info.get('expression_date') or '', info.get('expression_date') or '', '',
                 NMURL.format(key), LIC['nm'], hashlib.sha256(raw).hexdigest(), a['urn'])
        side(gid, tier='A', doc_key=a['urn'], doc_key_alias=info.get('eli'), act_type=a['type'], number=a['number'], date=a['date'],
             title=a['title'], short_citations=[f"{SHORT.get(a['type'], '')} {a['number']}/{a['date'][:4]}".strip(), a['title']],
             versions={'current': {'validity_from': None}}, article_validity=vig, units=unit_addresses(units, a['urn']))
    print('A done', len(ROWS), flush=True)
    # Tier B
    kept = 0
    for i, b in enumerate(cands.get('B', [])):
        if kept >= 300: break
        gid = f'B{kept + 1:03d}'
        z, by = zget(b['source'])
        name = sorted(by[b['dir']])[-1]; raw = z.read(name)
        try: info, units = akn.parse(raw)
        except Exception as e: SKIPS['tier_b_parse_error'] += 1; continue
        if sum(len(u['lines']) for u in units) == 0: SKIPS['tier_b_empty_text'] += 1; continue
        urn = info.get('urn') or f"urn:nir:stato:{A_TYPE_URN[b['type']]}:{b['date']};{b['number']}"
        r = emit(gid, 'B', 'current', info['title'] or b['title'], units, urn, b['type'], b['date'][:4], info.get('expression_date') or '',
                 info.get('expression_date') or '', '', NMURL.format(b['source']), LIC['nm'], hashlib.sha256(raw).hexdigest(), urn, screen_it=True)
        if r is None: continue
        kept += 1
        side(gid, tier='B', doc_key=urn, doc_key_alias=info.get('eli'), act_type=b['type'], number=b['number'], date=b['date'], title=info['title'],
             short_citations=[f"{SHORT[b['type']]} {b['number']}/{b['date'][:4]}"], versions={'current': {'validity_from': info.get('expression_date')}},
             units=unit_addresses(units, urn))
    print('B done', kept, flush=True)
    # Tier C
    for k, c in enumerate(cands['C']):
        gid = f'C{k + 1:02d}'
        job = st['jobs'].get('eu:' + c['celex'], {})
        if job.get('status') != 'ok': SKIPS['tier_c_not_fetched'] += 1; continue
        p = os.path.join(base, job['path']); raw = open(p, 'rb').read()
        title, units = __import__('eurlex').parse(raw.decode('utf-8', 'replace'))
        fc = job['fetched_celex']
        vdate = fc.split('-')[1] if '-' in fc else ''
        vdate = f'{vdate[:4]}-{vdate[4:6]}-{vdate[6:]}' if vdate else ''
        m = re.match(r'^3(\d{4})([A-Z])(\d{4})$', c['celex'])
        eli = f"http://data.europa.eu/eli/{ {'R': 'reg', 'L': 'dir', 'D': 'dec'}.get(m.group(2), 'act') }/{m.group(1)}/{int(m.group(3))}/oj"
        emit(gid, 'C', 'current', title or c['celex'], units, fc, {'R': 'regolamento', 'L': 'direttiva', 'D': 'decisione'}.get(m.group(2), m.group(2)),
             m.group(1), vdate, vdate, '', 'https://publications.europa.eu/resource/celex/' + fc, LIC['eu'], job['sha256'], c['celex'])
        side(gid, tier='C', doc_key=c['celex'], doc_key_alias=eli, fetched_celex=fc, kind=c['kind'], pair=c.get('pair'),
             act_type=m.group(2), number=str(int(m.group(3))), date=m.group(1), title=title,
             short_citations=[f"{ {'R': 'reg. (UE)', 'L': 'dir.', 'D': 'dec.'}.get(m.group(2), '') } {m.group(1)}/{int(m.group(3))}"],
             versions={'current': {'consolidated_date': vdate}}, units=[{'unit': u['heading'][:120], 'spellings': [u['heading'].split(' ')[0] + ' ' + (u['heading'].split(' ') + [''])[1]]} for u in units if u['kind'] == 'article'])
    print('C done', flush=True)
    # Tier D
    want = {x['ecli']: x for x in cands.get('D', [])}
    order = {x['ecli']: i for i, x in enumerate(cands.get('D', []))}
    recs = {}
    for member, sha, r in court_records():
        if r.get('ecli') in want: recs[r['ecli']] = (member, sha, r)
    kept = 0
    for e in sorted(want, key=lambda e: order[e]):
        if kept >= 300: break
        if e not in recs: SKIPS['tier_d_not_in_dump'] += 1; continue
        member, sha, r = recs[e]
        gid = f'D{kept + 1:03d}'
        kind = {'S': 'sentenza', 'O': 'ordinanza'}[r['tipologia_pronuncia']]
        units = [{'kind': 'section', 'depth': 2, 'heading': 'Epigrafe', 'lines': clean_court(r.get('epigrafe'))},
                 {'kind': 'section', 'depth': 2, 'heading': 'Motivazione', 'lines': clean_court(r.get('testo'))},
                 {'kind': 'section', 'depth': 2, 'heading': 'Dispositivo', 'lines': clean_court(r.get('dispositivo'))}]
        title = f"Corte costituzionale, {kind} n. {r['numero_pronuncia']}/{r['anno_pronuncia']}"
        dd = r.get('data_deposito') or ''
        dd = f'{dd[6:]}-{dd[3:5]}-{dd[:2]}' if len(dd) == 10 else ''
        row = emit(gid, 'D', 'current', title, units, e, kind, r['anno_pronuncia'], dd, dd, '', 'https://dati.cortecostituzionale.it (' + member + ')',
                   LIC['cc'], sha, e, screen_it=True)
        if row is None: continue
        kept += 1
        side(gid, tier='D', doc_key=e, doc_key_alias=None, act_type=kind, number=r['numero_pronuncia'], date=dd, title=title,
             short_citations=[f"C. cost., {'sent.' if kind == 'sentenza' else 'ord.'} n. {r['numero_pronuncia']}/{r['anno_pronuncia']}", e],
             versions={'current': {'deposit_date': dd}}, units=[{'unit': u['heading']} for u in units])
    print('D done', kept, flush=True)
    json.dump({'rows': ROWS, 'skips': dict(SKIPS), 'personal_data_dropped': {f'{t}:{k}': v for (t, k), v in PDROP.items()}},
              open(os.path.join(W, 'converted.json'), 'w'), ensure_ascii=False)
    print('rows', len(ROWS), dict(SKIPS), dict(PDROP))


HIST_DATES = ('2016-01-01', '2021-01-01')
VFILE = re.compile(r'_(ORIGINALE|VIGENZA_(\d{4}-\d{2}-\d{2}))_V(\d+)\.xml$')
if cmd == 'hist':
    import datetime
    ENC = tok()
    cands = json.load(open(os.path.join(W, 'candidates.json')))
    z, by = zip_members(os.path.join(SRC, NAT_ZIPS['Codici:M']))
    today = '2026-12-04'
    rows, notes, current = [], {}, {}
    for a in cands['A']:
        if a['source'] != 'Codici:M': continue
        d = next((d for d in by if parse_dirname(d) == (a['type'], a['date'], a['number'])), None)
        if d is None: notes[a['id']] = 'not in the multi-version collection'; continue
        vers = []
        for f in by[d]:
            m = VFILE.search(f)
            if m and m.group(2): vers.append((m.group(2), int(m.group(3)), f))
        vers.sort()
        def end_of(i):
            if i + 1 < len(vers):
                return (datetime.date.fromisoformat(vers[i + 1][0]) - datetime.timedelta(days=1)).isoformat()
            return ''
        cur_i = max(i for i, v in enumerate(vers) if v[0] <= today)
        current[a['id']] = {'effective_from': vers[cur_i][0], 'effective_to': end_of(cur_i) if vers[cur_i + 1:] and vers[cur_i + 1][0] <= today else '',
                            'versions_in_collection': len(vers)}
        picked = []
        for when in HIST_DATES:
            cand_i = [i for i, v in enumerate(vers) if v[0] <= when]
            if not cand_i: notes.setdefault(a['id'], []).append(f'no version in force on {when}') if isinstance(notes.get(a['id'], []), list) else None; continue
            i = max(cand_i)
            if i in picked or i == cur_i: continue
            picked.append(i)
        for i in picked:
            vdate, vn, f = vers[i]
            raw = z.read(f)
            info, units = akn.parse(raw, a.get('annex_prefix'))
            title = a['title'] if a.get('annex_prefix') else (info['title'] or a['title'])
            md = akn.to_markdown(title, units)
            path = write_version(a['id'], f'v{vdate}', title, md)
            rows.append(dict(group_id=a['id'], tier='A-hist', source_id=f"{a['urn']}!vig={vdate}", act_type=a['type'], year=a['date'][:4],
                             version_date=vdate, version_rank='', effective_from=vdate, effective_to=end_of(i),
                             source_url='https://dati.normattiva.it (collection Codici:M)', licence=LIC['nm'],
                             sha256_source=hashlib.sha256(raw).hexdigest(), sha256_md=hashlib.sha256(md.encode()).hexdigest(),
                             bytes=len(md.encode()), tokens=len(ENC.encode(md, disallowed_special=())), split='', source_key=a['urn'], md_path=path))
            mp = os.path.join(META, a['id'] + '.json'); m_ = json.load(open(mp))
            m_['versions'][f'v{vdate}'] = {'validity_from': vdate, 'validity_to': end_of(i), 'collection_version': vn}
            m_['versions']['current'] = {'validity_from': current[a['id']]['effective_from'], 'validity_to': current[a['id']]['effective_to']}
            json.dump(m_, open(mp, 'w'), ensure_ascii=False, indent=1)
            print('hist', a['id'], vdate, rows[-1]['tokens'], flush=True)
    json.dump({'rows': rows, 'current': current, 'notes': notes, 'dates': HIST_DATES}, open(os.path.join(W, 'hist.json'), 'w'), ensure_ascii=False, indent=1)
    print('hist rows', len(rows), 'acts', len({r['group_id'] for r in rows}), notes)
