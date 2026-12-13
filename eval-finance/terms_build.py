#!/usr/bin/env python3
"""Plan 11-15 terminology build (rules G8-1 to G8-5 of 11-GATES.md, gates commit a2252a33).

Standard library only. Run with `python3 -I`. Parses XML with ElementTree (no DTD, no external entity loading) and refuses a
file that declares a DOCTYPE or an ENTITY. Prints counts and hashes only; never prints a term.

Commands
  iate      --tbx <file> --out <build dir>
            Source 1: entries of the owner's one IATE export (TBX), filtered by rule G8-3 (2). Writes `iate-entries.jsonl`
            (private: entry id, subject codes, kept it/en terms with reliability and preferred mark) and `iate-counts.json`.
  assemble  --manifest <manifest.csv> --corpus <corpus root> --golden <golden dir> --stopwords <language-packs.json>
            --out <build dir> [--anchors <anchors.jsonl> --verdicts <machine-read.jsonl> --drafted <drafted.jsonl>]
            Rules G8-2 to G8-4 on TRAIN documents only: `s1-iate.csv`, `s2-drafted.csv`, `union.csv` (each only when it has a
            row), `sets.jsonl`, `train-df.json`, `counts.json`. Asserts per file that every document read is TRAIN.
  anchors   Source 2 anchors (rows T-03, T-08). Registered for decision 23 (a) only; refuses under this run (decision 23 (b)).
  filter    Source 2 occurrence filter of drafted terms. Registered for decision 23 (a) only; refuses likewise.
"""
import argparse, csv, hashlib, io, json, os, re, sys, unicodedata
import xml.etree.ElementTree as ET

RULES = 'a2252a33'
HEADER = ['canonical', 'variants', 'language', 'kind', 'mode', 'enabled', 'note', 'source_language', 'target_language']
MAX_ROWS, MAX_BYTES, MAX_VARIANTS = 5000, 1_000_000, 16
MIN_TERM_DF, MIN_SET_DF, GUARD_SHARE = 1, 3, 0.20
# Rule G8-3 (2): EuroVoc domain codes of the IATE subject scheme, written from memory; compared with the file taken.
DOMAINS = {'24': 'finance', '16': 'economics', '40': 'business and competition'}
BRACKETS = re.compile(r'[()\[\]{}（）【】［］｛｝]')
HAN = re.compile(r'[㐀-䶿一-鿿豈-﫿]')
LATIN_TOKEN = re.compile(r'[^\W_]+', re.U)
XML_LANG = '{http://www.w3.org/XML/1998/namespace}lang'


def norm(raw):
    """Same normal form as `term_norm` of the checks: NFKC, casefold, accents folded, white space collapsed."""
    folded = unicodedata.normalize('NFKC', raw).casefold()
    folded = ''.join(c for c in unicodedata.normalize('NFD', folded) if not unicodedata.combining(c))
    return ' '.join(unicodedata.normalize('NFC', folded).split())


def term_key(raw):
    return hashlib.sha256(norm(raw).encode('utf-8')).hexdigest()[:16]


def row_key(canonical_cell, note):
    return hashlib.sha256((canonical_cell + '|' + note).encode('utf-8')).hexdigest()[:16]


def sha_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def cell(value):
    return "'" + value if value[:1] in ('=', '+', '-', '@') else value


def local(tag):
    return tag.rsplit('}', 1)[-1] if isinstance(tag, str) else ''


def safe_xml(path):
    with open(path, 'rb') as f:
        head = f.read(1 << 20)
    if re.search(rb'<!DOCTYPE|<!ENTITY', head, re.I):
        sys.exit('refused: the file declares a DOCTYPE or an ENTITY (T-11-148)')


# ------------------------------------------------------------------------------------------------ source 1: IATE TBX

def text_of(el):
    return ''.join(el.itertext()).strip()


def entry_fields(entry):
    """Subject codes, status words and per language the terms of one IATE entry; TBX 2008 (termEntry/langSet/tig) or
    TBX v3 (conceptEntry/langSec/termSec). Field names follow IATE's export; any that is absent is counted, not guessed."""
    subjects, status, primary = [], [], None
    langs = {}
    for el in entry.iter():
        name, kind = local(el.tag), (el.get('type') or '')
        if name in ('descrip', 'admin') and kind in ('subjectField', 'domain'):
            subjects += re.findall(r'\b([0-9]{2,4})\b', text_of(el))
        if name in ('admin', 'descrip') and kind.lower() in ('primary', 'isprimary', 'primaryentry'):
            primary = text_of(el).strip().lower() in ('1', 'true', 'yes', 'primary')
        if name in ('descrip', 'admin', 'termNote') and kind.lower() in ('entrystatus', 'evaluation', 'lifecycle', 'status'):
            status.append(text_of(el).lower())
    for ls in entry:
        if local(ls.tag) not in ('langSet', 'langSec'):
            continue
        code = (ls.get(XML_LANG) or ls.get('lang') or '').lower()[:2]
        for t in ls.iter():
            if local(t.tag) not in ('tig', 'ntig', 'termSec'):
                continue
            term, info = None, {'type': None, 'reliability': None, 'status': [], 'preferred': False}
            for f in t.iter():
                n, k = local(f.tag), (f.get('type') or '')
                if n == 'term' and term is None:
                    term = text_of(f)
                elif n == 'termNote' and k == 'termType':
                    info['type'] = text_of(f).lower()
                elif n in ('descrip', 'termNote', 'admin') and k == 'reliabilityCode':
                    info['reliability'] = text_of(f)
                elif n in ('termNote', 'admin', 'descrip') and k in ('administrativeStatus', 'normativeAuthorization', 'evaluation', 'termStatus'):
                    word = text_of(f).lower()
                    info['status'].append(word)
                    info['preferred'] = info['preferred'] or 'preferred' in word
            if term:
                langs.setdefault(code, []).append((term, info))
    return subjects, status, primary, langs


# IATE writes reliability in TBX as reliabilityCode 9 (three stars) or 10 (four stars); 3 and 4 are the star form.
RELIABLE = ('3', '4', '9', '10')
BAD_ENTRY = ('historical', 'proposed', 'abandoned', 'obsolete', 'deprecated')
BAD_TERM = ('deprecated', 'obsolete', 'superseded', 'admitted-not')


def cmd_iate(a):
    safe_xml(a.tbx)
    os.makedirs(a.out, exist_ok=True)
    counts = {'entries in file': 0, 'domain codes in file': [], 'dropped subject': 0, 'dropped status': 0,
              'dropped not primary': 0, 'primary marker in file': 0, 'terms it read': 0, 'terms en read': 0,
              'dropped term type': 0, 'dropped reliability': 0, 'dropped term status': 0, 'dropped no it and en': 0,
              'entries kept': 0}
    seen_domains, kept = set(), []
    for _, el in ET.iterparse(a.tbx, events=('end',)):
        if local(el.tag) not in ('termEntry', 'conceptEntry'):
            continue
        counts['entries in file'] += 1
        subjects, status, primary, langs = entry_fields(el)
        domains = {code[:2] for code in subjects}
        seen_domains |= domains
        entry_id = el.get('id') or ''
        el.clear()
        if primary is not None:
            counts['primary marker in file'] += 1
        if not a.domains_by_export_filter and not domains & set(DOMAINS):
            counts['dropped subject'] += 1
            continue
        if any(word in s for s in status for word in BAD_ENTRY):
            counts['dropped status'] += 1
            continue
        if primary is False:
            counts['dropped not primary'] += 1
            continue
        terms = {}
        for code in ('it', 'en'):
            for term, info in langs.get(code, []):
                counts[f'terms {code} read'] += 1
                if info['type'] not in (None, 'term', 'fullform', 'full form'):
                    counts['dropped term type'] += 1
                elif info['reliability'] is not None and info['reliability'].strip() not in RELIABLE:
                    counts['dropped reliability'] += 1
                elif any(word in s for s in info['status'] for word in BAD_TERM):
                    counts['dropped term status'] += 1
                else:
                    terms.setdefault(code, []).append({'term': term, 'preferred': info['preferred']})
        if not (terms.get('it') and terms.get('en')):
            counts['dropped no it and en'] += 1
            continue
        kept.append({'entry_id': entry_id, 'subjects': sorted(domains), 'terms': terms})
    found = sorted(seen_domains & set(DOMAINS))
    counts['domain codes in file'] = found
    counts['entries kept'] = len(kept)
    with open(os.path.join(a.out, 'iate-entries.jsonl'), 'w', encoding='utf-8') as f:
        for line in kept:
            f.write(json.dumps(line, ensure_ascii=False) + '\n')
    json.dump(counts, open(os.path.join(a.out, 'iate-counts.json'), 'w'), indent=1)
    print(f'IATE file sha256: {sha_file(a.tbx)}')
    if a.domains_by_export_filter:
        print('G8-3 domains: by the download filter of the export (owner reading (i), 2026-12-13); codes in the file: '
              f'{len(found)} of 3')
    else:
        print(f'G8-3 domains found: {len(found)} of 3')
    for name, value in counts.items():
        if name != 'domain codes in file':
            print(f'iate {name}: {value}')


# ------------------------------------------------------------------------------------------------ TRAIN reads (G8-5)

class Reads:
    """Every document the build opens goes through here; the TRAIN assertion is per file (G8-5)."""

    def __init__(self, train_paths, corpus, golden):
        self.train = {os.path.realpath(p) for p in train_paths}
        self.golden = os.path.realpath(golden)
        self.by_lang, self.outside, self.golden_read = {}, 0, 0

    def open_doc(self, path, code):
        real = os.path.realpath(path)
        if real.startswith(self.golden + os.sep) or '/reports/' in real or '/exp/' in real:
            self.golden_read += 1
        if real not in self.train:
            self.outside += 1
        assert real in self.train, 'a document outside TRAIN was about to be read'
        assert not real.startswith(self.golden + os.sep), 'a golden or result file was about to be read'
        self.by_lang[code] = self.by_lang.get(code, 0) + 1
        with open(real, encoding='utf-8', errors='replace') as f:
            return f.read()


def latin_tokens(text):
    return LATIN_TOKEN.findall(norm(text))


def shape_ok(term, stop):
    """Rule G8-3 (1)."""
    t = term.strip()
    if not 2 <= len(t) <= 64 or BRACKETS.search(t):
        return False
    if HAN.search(t):
        return len(HAN.findall(t)) >= 2 and not HAN.sub('', t).strip()
    if len(t.split()) > 6:
        return False
    return any(len(w) > 1 and w not in stop for w in latin_tokens(t))


def train_df(manifest, corpus, golden, wanted):
    """Document frequency per language of each wanted normalised form on TRAIN documents of that language only.
    `wanted`: {code: set of normalised forms}. Latin forms as whole-token sequences; Han forms as substrings."""
    paths = [(os.path.join(corpus, r['md_path']), r['language']) for r in manifest if r.get('split') == 'train']
    reads = Reads([p for p, _ in paths], corpus, golden)
    df = {code: {form: 0 for form in forms} for code, forms in wanted.items()}
    docs = {}
    for code, forms in wanted.items():
        grams = {tuple(f.split()) for f in forms if not HAN.search(f)}
        lengths = sorted({len(g) for g in grams})
        han = [f for f in forms if HAN.search(f)]
        for path, lang in paths:
            if lang != code:
                continue
            raw = reads.open_doc(path, code)
            docs[code] = docs.get(code, 0) + 1
            if grams:
                toks = latin_tokens(raw)
                present = set()
                for n in lengths:
                    for i in range(len(toks) - n + 1):
                        g = tuple(toks[i:i + n])
                        if g in grams:
                            present.add(g)
                for g in present:
                    df[code][' '.join(g)] += 1
            if han:
                folded = norm(raw)
                for f in han:
                    if f in folded:
                        df[code][f] += 1
    return df, docs, reads


# ------------------------------------------------------------------------------------------------ assemble (G8-2 to G8-4)

def load_stop(path):
    packs = json.load(open(path, encoding='utf-8'))
    stop = {}
    for p in packs.get('packs', []):
        words = (p.get('stopwords') or {}).get('lexical') or []
        stop[p.get('code')] = {norm(w) for w in words}
    return stop


def write_build(path, rows_):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='\n')
    w.writerow(HEADER)
    for r in rows_:
        w.writerow([cell(r['canonical']), '|'.join(cell(v) for v, _ in r['variants']), 'any', 'synonym', 'equivalent',
                    'true', r['note'], '', ''])
    data = buf.getvalue().encode('utf-8')
    if len(rows_) > MAX_ROWS or len(data) > MAX_BYTES:
        sys.exit(f'refused: {os.path.basename(path)} above {MAX_ROWS} rows or 1 MB (G8-3 (9))')
    open(path, 'wb').write(data)
    return sha_file(path)


def build_sets(candidates, df, docs, stop, count):
    """candidates: [{'id', 'note', 'canonical_pref': (term), 'terms': [(term, code, preferred)]}]; applies G8-3 (1), (4), (5),
    (8), (9) per set and picks the English canonical by rule G8-2. Returns kept sets with frequencies."""
    out = []
    for c in candidates:
        kept = []
        for term, code, pref in c['terms']:
            if not shape_ok(term, stop.get(code, set())):
                count('G8-3 (1) shape dropped')
                continue
            f, n = norm(term), docs.get(code, 0)
            d = df.get(code, {}).get(f, 0)
            if d < MIN_TERM_DF:
                count('G8-3 (4) occurrence dropped')
                continue
            one_word = (len(HAN.findall(f)) == 2) if HAN.search(f) else len(f.split()) == 1
            if one_word and n and d / n > GUARD_SHARE:
                count('G8-3 (5) general-language guard dropped')
                continue
            kept.append((term, code, pref, d))
            count('terms kept after G8-3 (1) (4) (5)')
        english = [k for k in kept if k[1] == 'en']
        if not english:
            count('G8-3 (4) set dropped: no English term')
            continue
        english.sort(key=lambda k: (-k[3], not k[2], len(k[0]), k[0]))
        canonical = english[0]
        variants, forms = [], {norm(canonical[0])}
        for term, code, _, d in sorted(kept, key=lambda k: (-k[3], len(k[0]), k[0])):
            if (term, code) == (canonical[0], canonical[1]):
                continue
            if norm(term) in forms:
                count('G8-3 (8) collapse dropped')
                continue
            forms.add(norm(term))
            variants.append((term, code, d))
        if len(variants) > MAX_VARIANTS:
            count('G8-3 (9) variants above 16 dropped', len(variants) - MAX_VARIANTS)
            variants = variants[:MAX_VARIANTS]
        if not variants:
            count('G8-3 (8) set dropped: no variant')
            continue
        codes = {canonical[1]} | {v[1] for v in variants}
        if len(codes) < 2:
            count('G8-3 (4) set dropped: one language only')
            continue
        if max([canonical[3]] + [v[2] for v in variants]) < MIN_SET_DF:
            count('G8-3 (4) set dropped: no term at 3 or more')
            continue
        out.append({'id': c['id'], 'note': c['note'], 'canonical': canonical[0], 'canonical_df': canonical[3],
                    'variants': [(v[0], v[1]) for v in variants]})
    return out


def homonyms_and_chains(sets, count, label):
    """Rules G8-3 (6) and (7) inside one build: a term in two sets leaves all of them; a set left with one language is
    dropped; no canonical is a variant of another set (the lower-frequency set is dropped)."""
    where = {}
    for i, s in enumerate(sets):
        for t in [s['canonical']] + [v for v, _ in s['variants']]:
            where.setdefault(norm(t), set()).add(i)
    shared = {f for f, ids in where.items() if len(ids) > 1}
    out = []
    for s in sets:
        if norm(s['canonical']) in shared:
            count(f'G8-3 (6) homonym set dropped ({label})')
            continue
        vs = [(v, c) for v, c in s['variants'] if norm(v) not in shared]
        count(f'G8-3 (6) homonym terms removed ({label})', len(s['variants']) - len(vs))
        if not vs or len({'en'} | {c for _, c in vs}) < 2:
            count(f'G8-3 (6) set dropped after homonyms ({label})')
            continue
        out.append(dict(s, variants=vs))
    variant_forms = {}
    for i, s in enumerate(out):
        for v, _ in s['variants']:
            variant_forms.setdefault(norm(v), []).append(i)
    drop = set()
    for i, s in enumerate(out):
        for j in variant_forms.get(norm(s['canonical']), []):
            if j != i:
                drop.add(i if s['canonical_df'] <= out[j]['canonical_df'] else j)
    count(f'G8-3 (7) chain sets dropped ({label})', len(drop))
    return [s for i, s in enumerate(out) if i not in drop]


def cmd_assemble(a):
    os.makedirs(a.out, exist_ok=True)
    with open(a.manifest, encoding='utf-8', newline='') as f:
        manifest = list(csv.DictReader(f))
    stop = load_stop(a.stopwords)
    tallies = {}

    def counter(source):
        def count(rule, n=1):
            tallies.setdefault(source, {})
            tallies[source][rule] = tallies[source].get(rule, 0) + n
        return count

    candidates = {'s1': [], 's2': []}
    iate = os.path.join(a.out, 'iate-entries.jsonl')
    if os.path.isfile(iate):
        for line in open(iate, encoding='utf-8'):
            e = json.loads(line)
            terms = [(t['term'], code, t['preferred']) for code in ('en', 'it') for t in e['terms'].get(code, [])]
            note = f"src=iate;row=T-07;export={a.export_date or 'unknown'};id={e['entry_id']};rules={RULES}"
            candidates['s1'].append({'id': e['entry_id'], 'note': note, 'terms': terms})
    if a.anchors:
        sys.exit('refused: source 2 is registered for decision 23 (a) only; this run reads decision 23 (b)')
    wanted = {}
    for source in candidates.values():
        for c in source:
            for term, code, _ in c['terms']:
                wanted.setdefault(code, set()).add(norm(term))
    df, docs, reads = train_df(manifest, a.corpus, a.golden, wanted)
    builds, digests = {}, {}
    for source in ('s1', 's2'):
        if not candidates[source]:
            continue
        count = counter(source)
        count('entries or anchors in', len(candidates[source]))
        sets = homonyms_and_chains(build_sets(candidates[source], df, docs, stop, count), count, source)
        count('sets kept', len(sets))
        if sets:
            builds[source] = sets
    names = {'s1': 's1-iate.csv', 's2': 's2-drafted.csv'}
    lines = []
    for source, sets in builds.items():
        digests[names[source]] = write_build(os.path.join(a.out, names[source]), sets)
        lines += [(source, s) for s in sets]
    if len(builds) == 2:
        count = counter('union')
        s1 = {norm(s['canonical']) for s in builds['s1']}
        union = builds['s1'] + [s for s in builds['s2'] if norm(s['canonical']) not in s1]
        count('G8-3 (6) source 2 sets dropped for an official canonical', len(builds['s2']) + len(builds['s1']) - len(union))
        union = homonyms_and_chains(union, count, 'union')
        digests['union.csv'] = write_build(os.path.join(a.out, 'union.csv'), union)
        lines += [('union', s) for s in union]
    with open(os.path.join(a.out, 'sets.jsonl'), 'w', encoding='utf-8') as f:
        for build, s in lines:
            f.write(json.dumps({'build': build, 'row_key': row_key(cell(s['canonical']), s['note']),
                                'canonical_language': 'en', 'variant_languages': [c for _, c in s['variants']]}) + '\n')
    table = {code: {f: n for f, n in sorted(forms.items())} for code, forms in sorted(df.items())}
    json.dump(table, open(os.path.join(a.out, 'train-df.json'), 'w', encoding='utf-8'), ensure_ascii=False, sort_keys=True)
    json.dump(tallies, open(os.path.join(a.out, 'counts.json'), 'w'), indent=1, sort_keys=True)
    for code, n in sorted(reads.by_lang.items()):
        print(f'TRAIN documents read {code}: {n}')
    print(f'documents outside TRAIN read: {reads.outside}')
    print(f'golden or result files read: {reads.golden_read}')
    print(f"TRAIN frequency table sha256: {sha_file(os.path.join(a.out, 'train-df.json'))}")
    for source, rules in sorted(tallies.items()):
        for rule, n in sorted(rules.items()):
            print(f'count {source} {rule}: {n}')
    for name, digest in sorted(digests.items()):
        print(f'build file sha256: {name} {digest}')
    if not digests:
        print('terminology build: not built (no source)')


def refuse(_):
    sys.exit('refused: source 2 commands are registered for decision 23 (a) only; this run reads decision 23 (b)')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('iate'); p.add_argument('--tbx', required=True); p.add_argument('--out', required=True)
    p.add_argument('--domains-by-export-filter', action='store_true',
                   help='owner reading (i) of rule G8-3 (2), 2026-12-13: every entry of the export is in its domain filter')
    p.set_defaults(fn=cmd_iate)
    p = sub.add_parser('assemble')
    for name in ('manifest', 'corpus', 'golden', 'stopwords', 'out'):
        p.add_argument('--' + name, required=True)
    p.add_argument('--export-date'); p.add_argument('--anchors'); p.add_argument('--verdicts'); p.add_argument('--drafted')
    p.set_defaults(fn=cmd_assemble)
    for name in ('anchors', 'filter'):
        p = sub.add_parser(name); p.add_argument('rest', nargs='*'); p.set_defaults(fn=refuse)
    a = ap.parse_args()
    a.fn(a)


if __name__ == '__main__':
    main()
