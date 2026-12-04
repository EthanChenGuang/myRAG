"""Plan 10-10: build the private tenant files of the legal site from the corpus side files.

Reads eval/golden/private/legal/corpus/{manifest.csv,meta/,md/}; writes eval/golden/private/legal/tenant/.
Nothing here calls the network. Subcommands: attributes, samples, rules, conformance, phase9.
Prints counts and hashes only.
"""
import csv
import hashlib
import json
import os
import random
import re
import sys

ROOT = 'eval/golden/private/legal'
CORPUS = f'{ROOT}/corpus'
OUT = f'{ROOT}/tenant'
SEED = 20261128

MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre',
          'novembre', 'dicembre']
EU_TYPES = {'R': 'regolamento', 'L': 'direttiva', 'D': 'decisione'}


def sha(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def manifest():
    return list(csv.DictReader(open(f'{CORPUS}/manifest.csv', encoding='utf-8')))


def meta(group):
    return json.load(open(f'{CORPUS}/meta/{group}.json', encoding='utf-8'))


def cut(value, n=200):
    value = re.sub(r'\s+', ' ', str(value or '')).strip()
    return value[:n] if value else None


def cited_date(date):
    m = re.match(r'^([0-9]{4})-([0-9]{2})-([0-9]{2})$', date or '')
    if not m:
        return date or None
    return f'{int(m.group(3))} {MONTHS[int(m.group(2)) - 1]} {m.group(1)}'


def eu_issuer(title):
    t = (title or '').upper()
    if 'PARLAMENTO EUROPEO E DEL CONSIGLIO' in t:
        return 'Parlamento europeo e Consiglio'
    if 'DELLA COMMISSIONE' in t:
        return 'Commissione europea'
    if 'DEL CONSIGLIO' in t:
        return 'Consiglio'
    return 'Unione europea'


def attributes_of(d):
    tier = d['tier']
    a = {'doc_key': d['doc_key']}
    if d.get('doc_key_alias'):
        a['doc_key_alias'] = d['doc_key_alias']
    number = (d.get('number') or '').strip()
    year = (d.get('date') or '')[:4]
    if tier == 'C':
        a['act_type'] = EU_TYPES.get(d['act_type'], d['act_type'])
        a['issuer'] = eu_issuer(d.get('title'))
        a['source'] = 'EUR-Lex'
        if number and year:
            a['cite_short'] = f'{year}/{number}'
            a['cite_long'] = f'n. {number} del {year}'
        date = d.get('date')
    elif tier == 'D':
        a['act_type'] = d['act_type']
        a['issuer'] = 'Corte costituzionale'
        a['source'] = 'Corte costituzionale'
        if number and year:
            a['cite_short'] = f'{number}/{year}'
            a['cite_long'] = f'n. {number} del {year}'
        date = d.get('date')
    else:
        a['act_type'] = d['act_type'].lower()
        authority = d['doc_key'].split(':')[2] if d['doc_key'].startswith('urn:nir:') else 'stato'
        a['issuer'] = authority
        a['source'] = 'Normattiva'
        if number and year:
            a['cite_short'] = f'{number}/{year}'
            a['cite_long'] = f'n. {number} del {year}'
        date = d.get('date')
    if number:
        a['act_number'] = number
    if year:
        a['act_year'] = year
    if date:
        a['act_date'] = cited_date(date)
    if d.get('title'):
        a['short_title'] = cut(d['title'])
    return {k: cut(v) for k, v in a.items() if cut(v)}


SCHEMA = [
    {'key': 'doc_key', 'type': 'code', 'filterable': False, 'in_header': False, 'in_identifier_index': True, 'soft': False},
    {'key': 'doc_key_alias', 'type': 'code', 'filterable': False, 'in_header': False, 'in_identifier_index': True, 'soft': False},
    {'key': 'cite_short', 'type': 'code', 'filterable': False, 'in_header': False, 'in_identifier_index': True, 'soft': False},
    {'key': 'cite_long', 'type': 'code', 'filterable': False, 'in_header': False, 'in_identifier_index': True, 'soft': False},
    {'key': 'act_type', 'type': 'text', 'filterable': True, 'in_header': True, 'in_identifier_index': False, 'soft': False},
    {'key': 'act_number', 'type': 'text', 'filterable': False, 'in_header': False, 'in_identifier_index': False, 'soft': False},
    {'key': 'act_date', 'type': 'text', 'filterable': False, 'in_header': True, 'in_identifier_index': False, 'soft': False},
    {'key': 'act_year', 'type': 'text', 'filterable': True, 'in_header': False, 'in_identifier_index': False, 'soft': False},
    {'key': 'issuer', 'type': 'text', 'filterable': True, 'in_header': False, 'in_identifier_index': False, 'soft': False},
    {'key': 'short_title', 'type': 'text', 'filterable': False, 'in_header': True, 'in_identifier_index': False, 'soft': False},
    {'key': 'source', 'type': 'text', 'filterable': True, 'in_header': False, 'in_identifier_index': False, 'soft': False},
]


def cmd_attributes():
    os.makedirs(OUT, exist_ok=True)
    json.dump(SCHEMA, open(f'{OUT}/attribute-schema.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    seen = {}
    for row in manifest():
        seen.setdefault(row['source_key'], row['group_id'])
    with open(f'{OUT}/attributes.jsonl', 'w', encoding='utf-8') as out:
        for key, group in seen.items():
            d = meta(group)
            assert d['doc_key'] == key, group
            out.write(json.dumps({'source_key': key, 'attributes': attributes_of(d)}, ensure_ascii=False) + '\n')
    for name in ('attribute-schema.json', 'attributes.jsonl'):
        print(name, sha(f'{OUT}/{name}'))
    print('rows', len(seen))


def train_rows(tiers=None):
    out = []
    for row in manifest():
        if row['split'] == 'train' and (tiers is None or row['tier'] in tiers):
            out.append(row)
    return out


def read_md(row):
    return open(f"{CORPUS}/{row['md_path']}", encoding='utf-8').read()


def cmd_samples():
    """Five seeded samples of at most 10,000 characters: two national, one EU, two Court."""
    rng = random.Random(SEED)
    plan = [('A', 'A-hist', 'B'), ('A', 'A-hist', 'B'), ('C',), ('D',), ('D',)]
    os.makedirs(f'{OUT}/samples', exist_ok=True)
    used = set()
    for i, tiers in enumerate(plan, 1):
        pool = sorted([r for r in train_rows(set(tiers)) if r['md_path'] not in used], key=lambda r: r['md_path'])
        row = rng.choice(pool)
        used.add(row['md_path'])
        text = read_md(row)
        start = rng.randrange(0, max(1, len(text) - 10000)) if len(text) > 10000 else 0
        sample = text[start:start + 10000]
        open(f'{OUT}/samples/{i}.txt', 'w', encoding='utf-8').write(sample)
        json.dump({'group_id': row['group_id'], 'tier': row['tier'], 'split': row['split'], 'start': start, 'chars': len(sample)},
                  open(f'{OUT}/samples/{i}.json', 'w'))
        print(i, row['tier'], row['split'], len(sample))


def headings(text):
    return [line for line in text.split('\n') if line.startswith('#')]


def cmd_heads():
    """Heading shapes of TRAIN Markdown (scratch, counts only)."""
    from collections import Counter
    c = Counter()
    for row in train_rows():
        for line in headings(read_md(row)):
            level = len(line) - len(line.lstrip('#'))
            word = re.sub(r'[0-9]+', 'N', line.lstrip('# ').split(' ')[0] if line.strip('# ') else '')
            c[(row['tier'][0], level, word[:20])] += 1
    for k, v in c.most_common(80):
        print(k, v)


PATTERNS = [
    ('urn:nir:[a-z0-9.;+-]{2,80}:[a-z0-9.;+-]{2,80}:[0-9]{4}(?:-[0-9]{2}-[0-9]{2})?(?:;[a-z0-9.-]{1,20})?', 'iu'),
    ('ECLI:IT:COST:[0-9]{4}:[0-9]{1,4}', 'iu'),
    ('data\\.europa\\.eu/eli/[a-z_]{2,30}/[0-9]{4}/[0-9]{1,4}', 'iu'),
    ('\\b[0-9]{1,4}/(?:18|19|20)[0-9]{2}\\b', 'u'),
    ('\\b(?:19|20)[0-9]{2}/[0-9]{1,4}\\b', 'u'),
    ('\\bn\\. {0,2}[0-9]{1,4} {1,2}del {1,2}(?:18|19|20)[0-9]{2}\\b', 'iu'),
]


def cmd_patterns():
    data = {'patterns': [{'name': f'key form {i}', 'pattern': p, 'flags': f} for i, (p, f) in enumerate(PATTERNS, 1)]}
    json.dump(data, open(f'{OUT}/identifier-patterns.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('identifier-patterns.json', sha(f'{OUT}/identifier-patterns.json'), len(PATTERNS))


ORD = '(?:[- ]?(?:bis|ter|quater|quinquies|sexies|septies|octies|novies|decies|undecies|duodecies|terdecies|quaterdecies|quinquiesdecies|sexiesdecies))?'
HEADINGS = [
    ('part', '^(?:PARTE|Parte) (?:[IVXLC]+|[A-Z]|[0-9]+|[A-Za-zÀ-ÿ]+)(?:\\b|$)', 1),
    ('book', '^(?:LIBRO|Libro) (?:[IVXLC]+|[0-9]+|[A-Za-zÀ-ÿ]+)(?:\\b|$)', 1),
    ('annex', '^(?:ALLEGATO|Allegato)(?: |$)', 1),
    ('title', '^(?:TITOLO|Titolo) (?:[IVXLC]+|[0-9]+|[A-Za-zÀ-ÿ]+)', 2),
    ('chapter', '^(?:CAPO|Capo|CAPITOLO|Capitolo) (?:[IVXLC]+|[0-9]+|[A-Za-zÀ-ÿ]+)', 3),
    ('section', '^(?:SEZIONE|Sezione) (?:[IVXLC]+|[0-9]+|[A-Za-zÀ-ÿ]+)', 4),
    ('subsection', '^(?:SOTTOSEZIONE|Sottosezione) (?:[IVXLC]+|[0-9]+|[A-Za-zÀ-ÿ]+)', 5),
    ('article short', '^Art\\. ?[0-9]{1,4}' + ORD + '(?:\\.|\\b|$)', 6),
    ('article long', '^(?:Articolo|ARTICOLO) [0-9]{1,4}' + ORD + '(?:\\b|$)', 6),
    ('article unique', '^(?:Articolo|Art\\.) unico(?:\\b|$)', 6),
]


def cmd_rules():
    rules = {
        'schema_version': 1,
        'boilerplate_rules': [],
        'section_rule_sets': [{
            'name': 'rule set one', 'doc_type': 'contract_legal', 'enabled': True,
            'require_increasing_numbers': False, 'skip_toc': True, 'toc_min_run': 4,
            'headings': [{'name': n, 'pattern': p, 'flags': 'u', 'level': lv, 'required': False, 'restart': False}
                         for n, p, lv in HEADINGS],
        }],
    }
    json.dump(rules, open(f'{OUT}/rules.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    keys = [d['key'] for d in SCHEMA if d['in_header']]
    template = '{act_type}, {act_date}: {short_title}'
    assert all('{' + k + '}' in template for k in keys) and len(template) <= 200
    open(f'{OUT}/header-template.txt', 'w', encoding='utf-8').write(template)
    for name in ('rules.json', 'header-template.txt'):
        print(name, sha(f'{OUT}/{name}'))


HEAD = re.compile(r'^(#{1,6})\s+(.*)$')


def bare(line):
    m = HEAD.match(line.strip())
    return (m.group(2).strip() if m else line.strip()) or line.strip()


def art_number(text):
    m = re.match(r'^(?:Art\.|Articolo|ARTICOLO) ?([0-9]{1,4})' + ORD.replace('(?:', '(', 1).replace(')?', ')?', 1), text)
    return None


def norm_art(value):
    return re.sub(r'[^0-9a-z]', '', (value or '').lower())


def cmd_conformance():
    rng = random.Random(SEED)
    pats = [re.compile(p) for n, p, lv in HEADINGS if n.startswith('article')]
    picked = []
    for tiers in (('A', 'A-hist'), ('B',), ('C',), ('D',)):
        pool = sorted(train_rows(set(tiers)), key=lambda r: r['md_path'])
        picked += rng.sample(pool, min(10, len(pool)))
    ok = with_articles = ok_with = 0
    for row in picked:
        d = meta(row['group_id'])
        wanted = set()
        for u in d.get('units') or []:
            if u.get('art'):
                wanted.add(norm_art(u['art']))
            else:
                m = re.match(r'^(?:Articolo|Art\.) ?([0-9]{1,4}(?:[- ]?[a-z]+)?)', u.get('unit') or '')
                if m:
                    wanted.add(norm_art(m.group(1)))
        found = set()
        for line in read_md(row).split('\n'):
            t = bare(line)
            if any(p.match(t) for p in pats):
                m = re.match(r'^(?:Art\.|Articolo|ARTICOLO) ?([0-9]{1,4}(?:[- ]?[a-z]+)?)', t)
                if m:
                    found.add(norm_art(m.group(1)))
                    num = re.match(r'[0-9]+', m.group(1)).group(0)
                    found.add(num)
        good = wanted <= found
        ok += good
        if wanted:
            with_articles += 1
            ok_with += good
    print(f'sampled {len(picked)}; conformant {ok}; with article units {with_articles}; conformant among those {ok_with}')


def cmd_phase9():
    d9 = f'{OUT}/phase9'
    os.makedirs(d9, exist_ok=True)
    seen = {}
    for row in manifest():
        seen.setdefault(row['source_key'], row['group_id'])
    n_units = 0
    with open(f'{d9}/unit-addresses.jsonl', 'w', encoding='utf-8') as out, \
            open(f'{d9}/alias-seed.csv', 'w', encoding='utf-8', newline='') as alias:
        w = csv.writer(alias)
        w.writerow(['doc_key', 'short_citations', 'customary_name'])
        for key, group in seen.items():
            d = meta(group)
            validity = d.get('article_validity') or {}
            units = []
            for u in d.get('units') or []:
                label = re.sub(r'\s+', ' ', (u.get('unit') or '')).strip()
                art = u.get('art')
                if not art:
                    m = re.match(r'^(?:Articolo|Art\.) ?([0-9]{1,4}(?:[- ]?[a-z]+)?)\b', label)
                    art = m.group(1) if m else None
                entry = {'unit': label[:200]}
                if art:
                    entry['address_normattiva'] = '~art' + norm_art(art)
                    entry['address_nir'] = 'art' + norm_art(art)
                    if u.get('urn'):
                        entry['urn'] = u['urn']
                    v = validity.get(f'Art. {art}')
                    if v:
                        entry['valid_from'], entry['valid_to'] = v[0], (None if v[1] == '99999999' else v[1])
                if u.get('spellings'):
                    entry['spellings'] = u['spellings']
                units.append(entry)
            n_units += len(units)
            out.write(json.dumps({'source_key': key, 'versions': d.get('versions'), 'units': units}, ensure_ascii=False) + '\n')
            name = d.get('title') if d['tier'] == 'A' else ''
            w.writerow([d['doc_key'], ' | '.join(d.get('short_citations') or []), cut(name) or ''])
    fields = ('version_date', 'version_rank', 'effective_from', 'effective_to')
    with open(f'{d9}/validity-fields.csv', 'w', encoding='utf-8', newline='') as out:
        w = csv.writer(out)
        w.writerow(['md_path', 'source_key'] + list(fields))
        for row in manifest():
            w.writerow([row['md_path'], row['source_key']] + ['yes' if row.get(f) else 'no' for f in fields])
    for name in ('unit-addresses.jsonl', 'alias-seed.csv', 'validity-fields.csv'):
        print(name, sum(1 for _ in open(f'{d9}/{name}', encoding='utf-8')), sha(f'{d9}/{name}'))
    print('units', n_units)


if __name__ == '__main__':
    {'attributes': cmd_attributes, 'samples': cmd_samples, 'heads': cmd_heads, 'patterns': cmd_patterns,
     'rules': cmd_rules, 'conformance': cmd_conformance, 'phase9': cmd_phase9}[sys.argv[1]]()
