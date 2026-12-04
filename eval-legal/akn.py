"""Akoma Ntoso (Normattiva) -> Markdown units. Parsed with defusedxml (no entities, no DTD, no network)."""
import re
from defusedxml import ElementTree as ET
NS = '{http://docs.oasis-open.org/legaldocml/ns/akn/3.0}'
STRUCT = {'book', 'part', 'title', 'chapter', 'section', 'subsection', 'article'}
NOTE_RE = re.compile(r'\(\((\d+[a-z]?)\)\)')
UPDATE_START = re.compile(r'^\s*(-{5,}|AGGIORNAMENTO\s*\(|AGGIORNAMENTO\b)', re.I)


def tag(e): return e.tag.replace(NS, '') if isinstance(e.tag, str) else ''


def text_of(e):
    """Inline text without editorial notes; (( )) markers of inserted words removed, note numbers dropped."""
    out = []
    def walk(n):
        t = tag(n)
        if t in ('authorialNote', 'noteRef', 'eventRef'): 
            if n.tail: out.append(n.tail)
            return
        if n.text: out.append(n.text)
        for c in n: walk(c)
        if n.tail and n is not e: out.append(n.tail)
    walk(e)
    s = ''.join(out)
    s = NOTE_RE.sub('', s)
    s = s.replace('((', '').replace('))', '')
    return re.sub(r'[ \t\r\f\v]+', ' ', s).strip()


def clean_lines(lines):
    """Drop update notes: everything from an 'AGGIORNAMENTO' block or a dashed separator to the end of the unit."""
    out = []
    for l in lines:
        if UPDATE_START.match(l): break
        if l.strip(): out.append(l.strip())
    return out


def block_lines(e):
    """paragraph/list/point/content -> text lines with their numbers."""
    lines = []
    t = tag(e)
    if t in ('paragraph', 'point', 'item', 'alinea', 'indent'):
        num = e.find(NS + 'num')
        n = text_of(num) if num is not None else ''
        first = True
        for c in e:
            ct = tag(c)
            if ct in ('num', 'heading'): continue
            sub = block_lines(c)
            if first and sub and n: sub[0] = n + ' ' + sub[0]; first = False
            elif first and sub: first = False
            lines += sub
        if first and n: lines.append(n)
    elif t in ('list', 'intro', 'content', 'wrapUp', 'blockList', 'listIntroduction', 'listWrapUp'):
        for c in e:
            if tag(c) == 'p' or tag(c) in ('table',):
                s = text_of(c)
                for part in re.split(r'\n\s*\n', s):
                    if part.strip(): lines.append(re.sub(r'\s*\n\s*', ' ', part.strip()))
            else: lines += block_lines(c)
    elif t == 'p':
        s = text_of(e)
        if s: lines.append(re.sub(r'\s*\n\s*', ' ', s))
    else:
        for c in e: lines += block_lines(c)
    return lines


def walk_struct(e, depth, units):
    for c in e:
        t = tag(c)
        if t in STRUCT:
            num, head = c.find(NS + 'num'), c.find(NS + 'heading')
            title = ' '.join(x for x in [text_of(num) if num is not None else '', text_of(head) if head is not None else ''] if x)
            if t == 'article':
                body = []
                for b in c:
                    if tag(b) not in ('num', 'heading'): body += block_lines(b)
                units.append({'kind': 'article', 'depth': depth, 'heading': title, 'eId': c.get('eId'), 'lines': clean_lines(body)})
            else:
                if title or t != 'section':
                    units.append({'kind': t, 'depth': depth, 'heading': title, 'eId': c.get('eId'), 'lines': []})
                walk_struct(c, depth + 1 if (title or t != 'section') else depth, units)
        elif t in ('paragraph',):
            continue


ANNEX_ART = re.compile(r'^\s*Art\.?\s*([0-9]+(?:[- ]?[a-z]+)?)\s*\.?\s*$', re.I)


GROUP_RE = re.compile(r'^(.*?)-\s*art\.', re.I)


def editorial(l):
    letters = [c for c in l if c.isalpha()]
    return len(letters) >= 15 and not any(c.islower() for c in letters)


def annex_units(doc, depth):
    """A plain-text attachment doc: optional structural lines, 'Art. N.' line, '(heading)' line, body lines."""
    name = doc.get('name') or ''
    mb = doc.find(NS + 'mainBody')
    if mb is None: return None, []
    raw = []
    for p in mb.iter(NS + 'p'):
        raw += text_of_keep(p).split('\n')
    lines = [l.strip() for l in raw if l.strip()]
    m = GROUP_RE.match(name)
    group = (m.group(1) if m else name).strip()
    units = []
    k = next((i for i, l in enumerate(lines) if ANNEX_ART.match(l)), None)
    heading = name[len(group):].strip(' -')
    if k is not None:
        pre = [l for l in lines[:k] if l.upper() != group.upper()]
        if pre: units.append({'kind': 'division', 'depth': depth, 'heading': ' '.join(pre), 'eId': None, 'lines': []})
        lines = lines[k:]
        heading = lines.pop(0).rstrip('.').strip()
        if lines and lines[0].startswith('(') and lines[0].rstrip('. ').endswith(')'):
            heading += ' ' + lines.pop(0).rstrip('. ')
    body = [l for l in clean_lines(lines) if not editorial(l)]
    units.append({'kind': 'article', 'depth': depth + 1, 'heading': heading, 'eId': name, 'lines': body})
    return group, units


def text_of_keep(e):
    out = []
    def walk(n):
        if tag(n) in ('authorialNote', 'noteRef', 'eventRef'):
            if n.tail: out.append(n.tail)
            return
        if n.text: out.append(n.text)
        for c in n: walk(c)
        if n.tail and n is not e: out.append(n.tail)
    walk(e)
    s = NOTE_RE.sub('', ''.join(out)).replace('((', '').replace('))', '')
    return re.sub(r'[ \t\r\f\v]+', ' ', s)


def meta(root):
    m = {}
    for a in root.iter(NS + 'FRBRalias'):
        m.setdefault(a.get('name'), a.get('value'))
    d = root.find(f'.//{NS}docDate'); n = root.find(f'.//{NS}docNumber'); t = root.find(f'.//{NS}docTitle')
    w = root.find(f'.//{NS}FRBRExpression/{NS}FRBRdate')
    return {'urn': m.get('urn:nir'), 'eli': m.get('eli'), 'date': d.get('date') if d is not None else None,
            'number': text_of(n) if n is not None else '', 'title': text_of(t) if t is not None else '',
            'expression_date': w.get('date') if w is not None else None}


def unwrap(b):
    b = b.lstrip(b'\xef\xbb\xbf \r\n\t')
    if not b.startswith(b'<'):
        import base64
        b = base64.b64decode(b, validate=False)
    return b


def parse(xml_bytes, annex_prefix=None):
    xml_bytes = unwrap(xml_bytes)
    root = ET.fromstring(xml_bytes, forbid_dtd=True, forbid_entities=True, forbid_external=True)
    info = meta(root)
    units = []
    body = root.find(f'.//{NS}act/{NS}body')
    if annex_prefix is None and body is not None:
        walk_struct(body, 2, units)
    groups = {}
    for att in root.iter(NS + 'attachment'):
        doc = att.find(NS + 'doc')
        if doc is None: continue
        g, us = annex_units(doc, 3)
        if g is None: continue
        if annex_prefix is not None and not g.upper().startswith(annex_prefix.upper()): continue
        groups.setdefault(g, []).extend(us)
    for g, us in groups.items():
        units.append({'kind': 'annex', 'depth': 2, 'heading': g, 'eId': None, 'lines': []}); units += us
    return info, units


def to_markdown(title, units):
    md = ['# ' + title.strip(), '']
    for u in units:
        h = re.sub(r'\s+', ' ', u['heading'] or '').strip()
        if h: md += ['#' * min(6, u['depth']) + ' ' + h, '']
        if u['lines']: md += ['\n\n'.join(u['lines']), '']
    return '\n'.join(md).strip() + '\n'
