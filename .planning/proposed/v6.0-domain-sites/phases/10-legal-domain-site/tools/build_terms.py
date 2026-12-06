"""Plan 10-09 terminology build (rules G6-2 to G6-7 and G6-9 of 10-GATES.md, gates commit b4d3d73c).

Standard library only. Run with `python3 -I`. Reads the EuroVoc SKOS core RDF (no DTD, no external entities),
the private corpus manifest and TRAIN-split Markdown only. Writes the build files of source 1, the union,
the dense-arm union, the abbreviation candidates list, train-df.json, g65-codes.json, the pre-review copy
and build-strata.csv. Prints counts and hashes only; never prints a term.

usage: build_terms.py --rdf <file> --manifest <manifest.csv> --corpus <corpus dir> --stopwords <language-packs.json>
                      --out <build dir> --copy <build-before-review dir> --golden <golden dir>
"""
import argparse, collections, csv, hashlib, io, json, os, re, sys, unicodedata
import xml.etree.ElementTree as ET

RULES = 'b4d3d73c'
EUROVOC_VERSION = '4.24'
CODES = ['1206', '1211', '1216', '1221', '1226', '1231', '1236', '0421', '0426', '0431', '0436',
         '1011', '2436', '2446', '2811', '2836', '4006', '4016', '4031', '4426']
HEADER = ['canonical', 'variants', 'language', 'kind', 'mode', 'enabled', 'note', 'source_language', 'target_language']
MAX_ROWS, MAX_BYTES, MAX_VARIANTS, MAX_SETS, MIN_DF, GUARD_SHARE = 5000, 1_000_000, 16, 5000, 3, 0.20
R = '{http://www.w3.org/1999/02/22-rdf-syntax-ns#}'
S = '{http://www.w3.org/2004/02/skos/core#}'
XL = '{http://www.w3.org/XML/1998/namespace}lang'
WORD = re.compile(r'[^\W_]+', re.U)


def fold(text):
    text = unicodedata.normalize('NFKD', text.lower())
    return ''.join(c for c in text if not unicodedata.combining(c))


def key(term):
    return tuple(WORD.findall(fold(term)))


def sha_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def cell(value):
    return "'" + value if value[:1] in ('=', '+', '-', '@') else value


class Reads:
    """Every document the build opens goes through here; the TRAIN assertion is per file (G6-9)."""

    def __init__(self, train_paths, corpus, golden):
        self.train = {os.path.realpath(p) for p in train_paths}
        self.corpus, self.golden = os.path.realpath(corpus), os.path.realpath(golden)
        self.train_read = self.outside = self.golden_read = 0

    def open_doc(self, path):
        real = os.path.realpath(path)
        if real.startswith(self.golden + os.sep) or '/reports/' in real:
            self.golden_read += 1
        if real not in self.train:
            self.outside += 1
        assert real in self.train, 'a document outside TRAIN was about to be read'
        assert not real.startswith(self.golden + os.sep), 'a golden file was about to be read'
        self.train_read += 1
        with open(real, encoding='utf-8') as f:
            return f.read()


def shape(term, stop):
    """G6-3 (2): 'ok', 'abbreviation' (fails only the last test) or 'drop'."""
    t = term.strip()
    if not (2 <= len(t) <= 64) or len(t.split()) > 6 or '(' in t or ')' in t or not any(c.isalpha() for c in t):
        return 'drop'
    words = WORD.findall(fold(t))
    if any(len(w) > 1 and w not in stop for w in words):
        return 'ok'
    return 'abbreviation'


def all_caps_abbr(term):
    t = term.strip()
    return len(t) <= 8 and any(c.isalpha() for c in t) and all(not c.isalpha() or c.isupper() for c in t)


def main():
    a = argparse.ArgumentParser()
    for name in ('rdf', 'manifest', 'corpus', 'stopwords', 'out', 'copy', 'golden'):
        a.add_argument('--' + name, required=True)
    args = a.parse_args()
    os.makedirs(args.out, exist_ok=True)
    os.makedirs(args.copy, exist_ok=True)
    packs = json.load(open(args.stopwords, encoding='utf-8'))
    stop = {fold(w) for p in packs['packs'] if p['code'] == 'it' for w in p['stopwords']['lexical']}

    # --- manifest: TRAIN paths only
    with open(args.manifest, encoding='utf-8', newline='') as f:
        manifest = list(csv.DictReader(f))
    train_paths = [os.path.join(args.corpus, r['md_path']) for r in manifest if r['split'] == 'train']
    reads = Reads(train_paths, args.corpus, args.golden)

    # --- EuroVoc
    schemes, concepts = {}, {}
    for _, el in ET.iterparse(args.rdf, events=('end',)):  # ElementTree: no DTD, no external entity loading
        if el.tag != R + 'Description':
            continue
        types = {c.get(R + 'resource') for c in el if c.tag == R + 'type'}
        uri = el.get(R + 'about')
        if 'http://www.w3.org/2004/02/skos/core#ConceptScheme' in types:
            for c in el:
                if c.tag == S + 'notation' and c.text:
                    schemes[uri] = c.text.strip()
        elif 'http://www.w3.org/2004/02/skos/core#Concept' in types:
            pref = [c.text.strip() for c in el if c.tag == S + 'prefLabel' and c.get(XL) == 'it' and c.text]
            alts = [c.text.strip() for c in el if c.tag == S + 'altLabel' and c.get(XL) == 'it' and c.text]
            ins = [c.get(R + 'resource') for c in el if c.tag == S + 'inScheme']
            concepts[uri.rsplit('/', 1)[-1]] = (pref[0] if pref else None, alts, ins)
        el.clear()
    present = sorted(set(schemes.values()) & set(CODES), key=CODES.index)
    json.dump({'found': len(present), 'codes': present, 'missing': [c for c in CODES if c not in present]},
              open(os.path.join(args.out, 'g65-codes.json'), 'w'), indent=1)
    print(f'G6-5 codes found: {len(present)} of 20')
    if len(present) < 15:
        print('G6-5: FAIL')
        return 3
    code_of = {u: c for u, c in schemes.items() if c in present}

    counts = collections.OrderedDict()
    candidates, sets = [], []
    labels_it = 0
    for cid in sorted(concepts):
        pref, alts, ins = concepts[cid]
        codes = sorted({code_of[u] for u in ins if u in code_of}, key=CODES.index)
        if not codes or not pref:
            continue
        labels_it += 1 + len(alts)
        stratum = codes[0]
        members, seen = [], set()
        for term, is_pref in [(pref, True)] + [(t, False) for t in alts]:
            k = key(term)
            if not k or k in seen:
                continue
            if not is_pref and all_caps_abbr(term):
                candidates.append((pref, term, cid, 'G6-2'))
                seen.add(k)
                continue
            s = shape(term, stop)
            if s == 'abbreviation':
                if not is_pref:
                    candidates.append((pref, term, cid, 'G6-3-2'))
                seen.add(k)
                continue
            if s == 'drop':
                counts['G6-3 (2) shape: terms dropped'] = counts.get('G6-3 (2) shape: terms dropped', 0) + 1
                continue
            seen.add(k)
            members.append({'term': term, 'key': k, 'pref': is_pref})
        sets.append({'id': cid, 'stratum': stratum, 'members': members})
    counts['concepts in the registered microthesauri with an Italian preferred label'] = len(sets)
    counts['Italian labels of those concepts'] = labels_it
    counts['G6-2 / G6-3 (2) abbreviation candidates (not in any import file)'] = len(candidates)

    # --- TRAIN document frequency (G6-3 (3)), whole-word sequences, lower-cased and accent-folded
    needed = {m['key'] for s in sets for m in s['members']} | {key(c[0]) for c in candidates} | {key(c[1]) for c in candidates}
    needed.discard(())
    by_first = collections.defaultdict(set)
    for k in needed:
        by_first[k[0]].add(len(k))
    df, unigram_df = collections.Counter(), collections.Counter()
    for path in sorted(train_paths):
        words = WORD.findall(fold(reads.open_doc(path)))
        found = set()
        for i, w in enumerate(words):
            for n in by_first.get(w, ()):
                seq = tuple(words[i:i + n])
                if seq in needed:
                    found.add(seq)
        df.update(found)
        unigram_df.update(set(words))
    n_train = reads.train_read
    assert reads.outside == 0 and reads.golden_read == 0

    def tdf(k):
        return df.get(k, 0)

    # --- G6-3 (3) occurrence
    kept = []
    for s in sets:
        if len(s['members']) >= 2 and any(tdf(m['key']) >= MIN_DF for m in s['members']):
            kept.append(s)
    counts['G6-3 (3) occurrence: sets kept'] = len(kept)
    counts['G6-3 (3) occurrence: sets dropped (fewer than two members, or no member with TRAIN df >= 3)'] = len(sets) - len(kept)

    def canonical(s):
        return max(s['members'], key=lambda m: (tdf(m['key']), m['pref'], -len(m['term']), m['term']))

    # --- G6-3 (4) canonical, (5) general-language guard
    guard_dropped, after5 = 0, []
    for s in kept:
        c = canonical(s)
        s['canonical'] = c
        before = len(s['members'])
        s['members'] = [m for m in s['members'] if m is c or not (len(m['key']) == 1 and tdf(m['key']) > GUARD_SHARE * n_train)]
        guard_dropped += before - len(s['members'])
        if len(s['members']) >= 2:
            after5.append(s)
    counts['G6-3 (4) canonical changed from the preferred label to a more frequent member'] = sum(1 for s in kept if not s['canonical']['pref'])
    counts['G6-3 (5) general-language guard: single-word variants dropped'] = guard_dropped
    counts['G6-3 (5) sets dropped (one member left)'] = len(kept) - len(after5)

    # --- G6-3 (6) homonyms (within the source; the union repeats it across sources), (7) chains
    def homonyms(group):
        removed = 0
        while True:
            where = collections.defaultdict(set)
            for i, s in enumerate(group):
                for m in s['members']:
                    where[m['key']].add(i)
            bad = {k for k, ids in where.items() if len(ids) > 1}
            if not bad:
                break
            removed += len(bad)
            nxt = []
            for s in group:
                s['members'] = [m for m in s['members'] if m['key'] not in bad]
                if len(s['members']) >= 2:
                    s['canonical'] = canonical(s)
                    nxt.append(s)
            group = nxt
        return group, removed

    after6, removed = homonyms(after5)
    counts['G6-3 (6) homonyms: terms removed from all their sets'] = removed
    counts['G6-3 (6) sets dropped (one member left)'] = len(after5) - len(after6)
    canon = {s['canonical']['key'] for s in after6}
    chains = sum(1 for s in after6 for m in s['members'] if m is not s['canonical'] and m['key'] in canon)
    assert chains == 0
    counts['G6-3 (7) chains: canonicals found as a variant of another set'] = chains

    # --- G6-3 (8) caps
    capped = 0
    for s in after6:
        vs = [m for m in s['members'] if m is not s['canonical']]
        vs.sort(key=lambda m: (-tdf(m['key']), len(m['term']), m['term']))
        capped += max(0, len(vs) - MAX_VARIANTS)
        s['variants'] = vs[:MAX_VARIANTS]
    after6.sort(key=lambda s: (-tdf(s['canonical']['key']), s['id']))
    counts['G6-3 (8) caps: variants dropped above 16 per set'] = capped
    counts['G6-3 (8) caps: sets dropped above 5,000'] = max(0, len(after6) - MAX_SETS)
    final = after6[:MAX_SETS]
    counts['source 1 sets written'] = len(final)
    kinds = collections.Counter(('synonym', 'one_way') for _ in final)

    def rows_of(group):
        out = []
        for s in group:
            note = f'src=eurovoc;ver={EUROVOC_VERSION};id={s["id"]};rules={RULES}'
            out.append([cell(s['canonical']['term']), '|'.join(cell(m['term']) for m in s['variants']),
                        'it', 'synonym', 'one_way', 'true', note, '', ''])
        return out

    def write(prefix, rows):
        chunks, cur, size = [], [], 0
        for r in rows:
            buf = io.StringIO(); csv.writer(buf, lineterminator='\n').writerow(r)
            line = len(buf.getvalue().encode('utf-8'))
            if cur and (len(cur) >= MAX_ROWS or size + line > MAX_BYTES - 4096):
                chunks.append(cur); cur, size = [], 0
            cur.append(r); size += line
        chunks.append(cur)
        names = []
        for i, chunk in enumerate(chunks, 1):
            name = f'{prefix}.csv' if len(chunks) == 1 else f'{prefix}-{i}.csv'
            with open(os.path.join(args.out, name), 'w', encoding='utf-8', newline='') as f:
                w = csv.writer(f, lineterminator='\n'); w.writerow(HEADER); w.writerows(chunk)
            names.append(name)
        return names

    s1_rows = rows_of(final)
    names = write('s1-eurovoc', s1_rows)
    union, removed_u = homonyms([dict(s) for s in final])  # one source: the cross-source rule has nothing to remove
    counts['union: homonym terms removed across sources'] = removed_u
    union_rows = rows_of(union)
    names += write('union', union_rows)
    names += write('union-dense', [r for r in union_rows if 'workaround' not in r[6]])
    with open(os.path.join(args.out, 's3-abbreviation-candidates.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(HEADER)
        for full, abbr, cid, why in sorted(set(candidates), key=lambda c: (c[2], c[1])):
            w.writerow([cell(full), cell(abbr), 'it', 'abbreviation', 'equivalent', 'true',
                        f'src=eurovoc;ver={EUROVOC_VERSION};id={cid};rules={RULES};track={why}', '', ''])
    names.append('s3-abbreviation-candidates.csv')
    json.dump({'train_documents': n_train, 'rules': RULES, 'normalisation': 'lower-case, NFKD accent folding, runs of letters and digits',
               'sequence_df': {' '.join(k): v for k, v in sorted(df.items())},
               'unigram_df': dict(sorted(unigram_df.items()))},
              open(os.path.join(args.out, 'train-df.json'), 'w', encoding='utf-8'), ensure_ascii=False, sort_keys=True)

    # --- pre-review copy and strata (G6-8 revisions 4 and 5)
    copies = []
    for name in names:
        if name.startswith(('s1', 's2')):
            data = open(os.path.join(args.out, name), 'rb').read()
            open(os.path.join(args.copy, name), 'wb').write(data)
            copies.append(name)
    strata = os.path.join(args.copy, 'build-strata.csv')
    with open(strata, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['review_key', 'source', 'stratum'])
        for s, r in zip(final, s1_rows):
            w.writerow([hashlib.sha256((r[0] + '|' + r[6]).encode('utf-8')).hexdigest()[:16], '1', s['stratum']])

    per_stratum = collections.Counter(s['stratum'] for s in final)
    print(f'TRAIN documents read: {n_train}')
    print(f'documents outside TRAIN read: {reads.outside}')
    print(f'golden or result files read: {reads.golden_read}')
    for k, v in counts.items():
        print(f'count | {k} | {v}')
    for (kind, mode), v in kinds.items():
        print(f'kind | {kind} | {mode} | {v}')
    for code in present:
        print(f'stratum | {code} | {per_stratum.get(code, 0)}')
    for name in names + ['train-df.json', 'g65-codes.json']:
        print(f'file | {name} | {sha_file(os.path.join(args.out, name))}')
    for name in copies:
        print(f'build file sha256: {name} {sha_file(os.path.join(args.copy, name))}')
    print(f'build strata sha256: {sha_file(strata)}')
    print(f'TRAIN frequency table sha256: {sha_file(os.path.join(args.out, "train-df.json"))}')
    if not s1_rows or not union_rows:
        print('empty build')
        return 4
    return 0


if __name__ == '__main__':
    sys.exit(main())
