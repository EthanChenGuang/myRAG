"""Plan 11-02 keys: source_key, name_key, group_id, pair_key (rules G5-10, G5-11, decision 15 (a)).

source_key: company document `<ISSUER>/<fiscal year>`, the ticker in upper case or, without a ticker, the company's
name in upper case with every character outside A-Z and 0-9 removed; any other document a lower-case identifier with
colons. name_key: company documents only: the normalised name with `/<fiscal year>`; when that name equals a name of a
public list after the legal-form words below are removed, or one starts with the other, and the year agrees, the
list's own key. group_id (decision 15 (a)): a company with all its years and language versions; a report series; a
document family (one act, guideline, standard or interpretation with its language versions and the explanations
that name it). pair_key: the official language versions of one document, set by finalize only when two languages
were kept.
"""
import json, os, re

LEGAL = {'THE', 'INC', 'INCORPORATED', 'CORP', 'CORPORATION', 'CO', 'COMPANY', 'COMPANIES', 'PLC', 'LTD', 'LIMITED', 'LLC', 'LP',
         'SPA', 'S', 'P', 'A', 'SOCIETA', 'PER', 'AZIONI', 'NV', 'SE', 'AG', 'SA', 'DE', 'DEL', 'HOLDINGS', 'GROUP', 'TRUST'}


def norm(name):
    return re.sub(r'[^A-Z0-9]', '', (name or '').upper())


def core(name):
    w = [x for x in re.sub(r'[^A-Z0-9&]+', ' ', (name or '').upper().replace('&', ' ')).split() if x not in LEGAL]
    return ''.join(w)


def public_names(public):
    out = {}
    for e in public['entries']:
        if e['kind'] == 'name':
            n, y = e['key'].rsplit('/', 1); out.setdefault((n, y), e['key'])
    return out


def source_key(m):
    fy = m.get('fiscal_year')
    if m['source_row'] == 'C-01': return f'{m["ticker"].upper()}/{fy}'
    if m['source_row'] == 'C-02': return f'{norm(m.get("listed_name") or m["issuer"])}/{fy}'
    did = m['id']
    if m['source_row'] in ('C-09', 'C-22', 'C-14', 'C-15'):
        return did.rsplit(':', 1)[0].lower().replace('c-', 'c')
    return did.lower().replace('c-', 'c')


def name_key(m, pnames):
    if m['source_row'] not in ('C-01', 'C-02'): return ''
    fy = str(m.get('fiscal_year'))
    nm = core(m.get('listed_name') or m.get('issuer'))
    for (n, y), key in pnames.items():
        if y == fy and n and nm and (n == nm or n.startswith(nm) or nm.startswith(n)): return key
    return f'{norm(m.get("listed_name") or m.get("issuer"))}/{fy}'


def family_title(title):
    t = re.findall(r'《([^》]+)》', title or '')
    if not t: return None
    x = re.sub(r'[（(][^）)]*[）)]|\s', '', t[0])
    return x


def group_id(m, titles):
    r = m['source_row']
    if r == 'C-01': return 'co:' + m['ticker'].upper()
    if r == 'C-02': return 'co:' + norm(m.get('listed_name') or m['issuer'])
    if r == 'C-12': return 'fed:' + m['id'].split(':')[1]
    if r == 'C-09': return 'ecb:' + m['id'].split(':')[1]
    if r == 'C-22': return 'eu:' + m['celex'].lower()
    if r in ('C-14', 'C-15'): return ('eba:' if r == 'C-14' else 'esma:') + re.sub(r'[^a-z0-9]', '', (m.get('reference') or m['id']).lower())
    if r == 'C-18':
        fam = family_title(titles.get(m['source_url'], ''))
        return 'mof:' + (fam if fam else m['id'].split(':')[1])
    if r == 'C-17': return 'csrc:' + m['id'].split(':')[-1]
    raise ValueError(r)


def load_titles(work):
    """URL -> title from the saved C-18 and C-17 listings (index pages only)."""
    import html, urllib.parse
    t = {}
    L = os.path.join(work, 'lists')
    for f in sorted(os.listdir(L)):
        if not (f.startswith('mof-') or f.startswith('csrc-')): continue
        sec = f.split('-')[1]
        b = open(os.path.join(L, f), 'rb').read().decode('utf-8', 'replace')
        page = int(re.sub(r'\D', '', f.split('-')[-1]) or 0) if f.startswith('mof-') else 0
        u = (f'https://kjs.mof.gov.cn/{sec}/' + ('' if page == 0 else f'index_{page}.htm')) if f.startswith('mof-') else 'https://www.csrc.gov.cn/csrc/c106256/fg.shtml'
        for h, x in re.findall(r'<a\b[^>]*?href="([^"]+)"[^>]*>(.*?)</a>', b, re.S):
            t[urllib.parse.urljoin(u, html.unescape(h))] = re.sub(r'<[^>]+>|\s+', ' ', html.unescape(x)).strip()
    return t
