"""Plan 09-25: section runs, unit sections, later pieces, inline markers and lead-ins L1/L2 (09-RESEARCH-X M-2), in memory.
Pattern files are read at run time; this file holds no pattern and no corpus text."""
import json, os, re, unicodedata
from common import norm

N9_9_CAP = 128      # lead-in cap, cl100k_base tokens (N9-9)
N9_10_MIN = 8       # non-empty lead-in floor after cutting (N9-10)

_enc = None
def enc():
    global _enc
    if _enc is None:
        import tiktoken
        _enc = tiktoken.get_encoding('cl100k_base')
    return _enc

def ntok(t):
    return len(enc().encode(t)) if t else 0

def cut(t, n=N9_9_CAP):
    ids = enc().encode(t)
    return (enc().decode(ids[:n]) if len(ids) > n else t), len(ids), len(ids) > n

def fold_path(path):
    return tuple(re.sub(r'\s+', ' ', unicodedata.normalize('NFKC', e or '')).strip() for e in (path or []))

def embedding_text(section_path, content):
    prefix = (' > '.join(section_path) + '\n\n') if section_path else ''
    return prefix + content

def with_lead_in(section_path, content, lead_in):
    lines = content.split('\n')
    if section_path and lines and lines[0].strip() == section_path[-1].strip():
        body = [lines[0], lead_in] + lines[1:]
    else:
        body = [lead_in] + lines
    return embedding_text(section_path, '\n'.join(body))

def content_with_lead_in(section_path, content, lead_in):
    """The lexical side: the same insertion into the content (BM25 of arm 1 indexes the content only)."""
    lines = content.split('\n')
    if section_path and lines and lines[0].strip() == section_path[-1].strip():
        return '\n'.join([lines[0], lead_in] + lines[1:])
    return '\n'.join([lead_in] + lines)

def _flags(f):
    out = 0
    if 'i' in (f or ''): out |= re.I
    return out

class Patterns:
    def __init__(self, rules_path, inline_path, reference_path):
        rules = json.load(open(rules_path, encoding='utf-8'))
        self.heading6 = [re.compile(h['pattern'], _flags(h.get('flags'))) for rs in rules['section_rule_sets'] for h in rs['headings'] if h['level'] == 6]
        inl = json.load(open(inline_path, encoding='utf-8'))
        self.markers = [(m['level'], re.compile(m['pattern'], _flags(m.get('flags')))) for m in inl['markers']]
        self.suffix = {s: k + 1 for k, s in enumerate(inl['suffix_order'])}
        self.top = min(l for l, _ in self.markers)
        ref = json.load(open(reference_path, encoding='utf-8'))
        self.ref = ref
        self.ref_units = [re.compile(u['pattern'], _flags(u.get('flags'))) for u in ref['unit']]
        self.ref_docs = [re.compile(d['pattern'], _flags(d.get('flags'))) for d in ref['document'] if 'pattern' in d]

    def is_unit_heading(self, s):
        return any(p.search(s or '') for p in self.heading6)

    def marker(self, line):
        s = line.strip()
        for level, p in self.markers:
            m = p.match(s)
            if m:
                return level, m.group(1)
        return None

    def order_key(self, mark):
        m = re.match(r'([0-9]+)[- ]?([a-z]*)$', mark.lower())
        if not m:
            return None
        return (int(m.group(1)), self.suffix.get(m.group(2), 0) if m.group(2) else 0)

    def unit_key(self, heading):
        """'Art. 5-bis ...' -> '5bis'; 'Articolo unico' -> 'unico'."""
        s = (heading or '').strip()
        m = re.match(r'(?i)^(?:art\.|articolo)\s*([0-9]{1,4})\s*[- ]?([a-z]*)', s)
        if m and (not m.group(2) or m.group(2).lower() in self.suffix):
            return m.group(1) + (m.group(2).lower() if m.group(2) else '')
        if re.match(r'(?i)^(?:art\.|articolo)\s*unico', s):
            return 'unico'
        return None

def body_lines(chunk):
    lines = [l for l in chunk['content'].split('\n') if l.strip()]
    path = chunk.get('section_path') or []
    if path and lines and lines[0].strip() == path[-1].strip():
        return lines[1:]
    return lines

def shingle_absent(lead_in, ntext_piece):
    w = norm(lead_in).split()
    first = ' '.join(w[:8])
    return first not in ntext_piece

def analyse(C, pat):
    """Returns runs and per-chunk facts. All versions; callers filter by C.cur."""
    by_doc = {}
    for i, c in enumerate(C.chunks):
        by_doc.setdefault(c['document_id'], []).append(i)
    runs = []          # dicts: chunks, unit, doc
    fact = {}          # chunk index -> facts
    for doc, idxs in by_doc.items():
        idxs.sort(key=lambda i: C.chunks[i]['chunk_index'])
        cur, key = [], None
        for i in idxs:
            k = fold_path(C.chunks[i]['section_path'])
            if k and k == key:
                cur.append(i); continue
            if cur:
                runs.append({'chunks': cur, 'unit': pat.is_unit_heading(key[-1]), 'doc': doc})
            cur, key = ([i], k) if k else ([], None)
        if cur:
            runs.append({'chunks': cur, 'unit': pat.is_unit_heading(key[-1]), 'doc': doc})
    for r in runs:
        ch = r['chunks']
        for pos, i in enumerate(ch):
            fact[i] = {'run_len': len(ch), 'pos': pos, 'unit': r['unit']}
        if not r['unit']:
            continue
        # walk the section's body lines in order across its pieces
        seq = []        # (piece position, line, marker level or None, mark)
        for pos, i in enumerate(ch):
            for l in body_lines(C.chunks[i]):
                m = pat.marker(l)
                seq.append((pos, l, m[0] if m else None, m[1] if m else None))
        r['tops'] = [mk for _, _, lv, mk in seq if lv == pat.top]
        r['has_marker'] = any(lv is not None for _, _, lv, _ in seq)
        # L1: first chunk's body before its first marker
        pre = []
        for pos, l, lv, _ in seq:
            if pos != 0 or lv is not None:
                break
            pre.append(l)
        l1_raw = '\n'.join(pre)
        l1, l1_tok, l1_cut = cut(l1_raw) if l1_raw else ('', 0, False)
        l1_tok_cut = ntok(l1)
        r['l1'] = {'tokens': l1_tok, 'cut': l1_cut, 'nonempty': l1_tok_cut >= N9_10_MIN}
        for pos, i in enumerate(ch):
            body = body_lines(C.chunks[i])
            fm = pat.marker(body[0]) if body else None
            fact[i]['multi_top'] = sum(1 for l in body if (pat.marker(l) or (None,))[0] == pat.top) >= 2
            fact[i]['first_marker'] = fm is not None
            if pos == 0:
                continue
            # open units at the end of the previous piece
            open_ = {}
            for k_, (p_, l_, lv_, _) in enumerate(seq):
                if p_ >= pos:
                    break
                if lv_ is not None:
                    open_ = {x: y for x, y in open_.items() if x < lv_}
                    open_[lv_] = k_
            if fm:
                k = fm[0]
            else:
                k = (max(open_) + 1) if open_ else pat.top
            if k <= pat.top:
                l2 = l1
            elif (k - 1) in open_:
                j = open_[k - 1]
                txt = [seq[j][1]]
                for p_, l_, lv_, _ in seq[j + 1:]:
                    if lv_ is not None and lv_ <= k:
                        break
                    txt.append(l_)
                l2_raw = '\n'.join(txt)
                l2 = cut(l2_raw)[0]
                r.setdefault('l2_tok', []).append(ntok(l2_raw))
            else:
                l2 = ''
            nt = C.ntext[i]
            l1_ne = r['l1']['nonempty']
            l2_ne = ntok(l2) >= N9_10_MIN
            fact[i].update({
                'later': True,
                'l1': l1 if l1_ne else '', 'l1_nonempty': l1_ne, 'l1_absent': l1_ne and shingle_absent(l1, nt),
                'l2': l2 if l2_ne else '', 'l2_nonempty': l2_ne, 'l2_absent': l2_ne and shingle_absent(l2, nt),
            })
    return runs, fact

def ordered(tops, pat):
    keys = [pat.order_key(m) for m in tops]
    if any(k is None for k in keys):
        return False
    return all(a < b for a, b in zip(keys, keys[1:]))
