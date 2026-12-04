"""Plan 11-02 convert. One Markdown file per stored document under md/<language>/<row>/ and one side file under meta/.
HTML, XHTML and inline XBRL are read with the standard-library HTML parser: no DTD, no external entity, no external
reference is loaded; scripts, styles, images, navigation and the inline-XBRL header (hidden facts) are dropped, as is
any element styled display:none. Headings follow the source's h1..h6; body text is unchanged apart from whitespace.
Tables: every data table becomes a pipe table with one header row and one separator row; leading header rows are
flattened into one (labels of a column joined); spanned cells are repeated; a lone currency sign is joined to the
next cell and a lone ')' or '%' to the previous one; empty columns are dropped; a unit or scale line inside the table
above its header is written as text directly above the table; a table of one column or one row is written as
paragraphs. PDF documents (route pdf-local) are converted with pdfplumber by the same table rules.
Per file the tables are counted by a scratch copy of the product's two patterns (markdown-tables.ts).

python3 -I convert.py <corpus_dir> [row ...]          (stdlib; PDF files need the scratch venv's python)
"""
import hashlib, html, json, os, re, sys
from html.parser import HTMLParser

base = sys.argv[1]; only = set(sys.argv[2:])
W = os.path.join(base, 'work')
cands = json.load(open(os.path.join(W, 'candidates.json')))
state = json.load(open(os.path.join(W, 'state.json')))
LIC = {'C-01': 'SEC EDGAR public filing content (free to access and reuse)', 'C-02': 'filings.xbrl.org (no restrictions at present; eval only)',
       'C-09': 'ECB: free use, source cited', 'C-12': 'Federal Reserve Board: public domain', 'C-14': 'EBA: reproduction authorised, source acknowledged',
       'C-15': 'ESMA: reproduction authorised, source acknowledged', 'C-17': 'CSRC: copyright CSRC, unchanged, not sold',
       'C-18': 'Ministry of Finance: reprint with source named', 'C-22': 'EUR-Lex: reuse under Decision 2011/833/EU'}

FENCE = re.compile(r'^ {0,3}(```|~~~)')
SEPARATOR = re.compile(r'^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$')


def md_tables(lines):
    is_sep = lambda l: '|' in l and SEPARATOR.match(l) is not None
    wh = nh = 0; fence = None; i = 0
    while i < len(lines):
        l = lines[i]; m = FENCE.match(l)
        if m:
            fence = m.group(1) if fence is None else (None if fence == m.group(1) else fence); i += 1; continue
        if fence is not None: i += 1; continue
        if '|' in l and not is_sep(l) and i + 1 < len(lines) and is_sep(lines[i + 1]):
            wh += 1; i += 2
            while i < len(lines) and lines[i].strip() != '' and '|' in lines[i]: i += 1
            continue
        if l.strip().startswith('|'):
            nh += 1
            while i < len(lines) and lines[i].strip().startswith('|'): i += 1
            continue
        i += 1
    return wh, nh


VOID = {'br', 'hr', 'img', 'meta', 'link', 'col', 'input', 'area', 'base', 'wbr', 'source', 'param'}
DROP = {'script', 'style', 'head', 'nav', 'noscript', 'svg', 'button', 'select', 'form', 'iframe', 'ix:header', 'template', 'footer'}
BLOCK = {'p', 'div', 'li', 'section', 'article', 'blockquote', 'dd', 'dt', 'figcaption', 'caption', 'pre', 'address', 'main', 'center', 'body', 'ul', 'ol', 'dl', 'header'}
HEAD = {'h1': 1, 'h2': 2, 'h3': 3, 'h4': 4, 'h5': 5, 'h6': 6}


class Node:
    __slots__ = ('tag', 'attrs', 'kids', 'parent')
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.kids, self.parent = tag, attrs, [], parent


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node('#root', {}, None); self.cur = self.root
    def handle_starttag(self, t, a):
        t = t.lower(); n = Node(t, dict((k.lower(), v or '') for k, v in a), self.cur); self.cur.kids.append(n)
        if t not in VOID: self.cur = n
    def handle_startendtag(self, t, a):
        self.cur.kids.append(Node(t.lower(), dict((k.lower(), v or '') for k, v in a), self.cur))
    def handle_endtag(self, t):
        t = t.lower(); n = self.cur
        while n is not self.root and n.tag != t: n = n.parent
        if n is not self.root: self.cur = n.parent
    def handle_data(self, d): self.cur.kids.append(d)


def hidden(n):
    st = n.attrs.get('style', '').replace(' ', '').lower()
    return 'display:none' in st or n.attrs.get('hidden') is not None and 'hidden' in n.attrs or n.attrs.get('aria-hidden') == 'true'


def text_of(n):
    out = []
    def walk(x):
        if isinstance(x, str): out.append(x); return
        if x.tag in DROP or hidden(x): return
        if x.tag == 'br': out.append(' '); return
        for k in x.kids: walk(k)
        if x.tag in BLOCK or x.tag in HEAD or x.tag in ('td', 'th', 'tr'): out.append(' ')
    walk(n)
    return re.sub(r'\s+', ' ', ''.join(out)).strip()


def esc(s): return s.replace('\\', '\\\\').replace('|', '\\|')


UNIT = re.compile(r'(in (millions|thousands|billions)|\(millions|\(thousands|in migliaia|in milioni|migliaia di euro|milioni di euro|'
                  r'importi in|valori in|单位[:：]|万元|亿元|千元|百万|\$ in |€ in |euro in|in euro)', re.I)
NUM = re.compile(r'^[\s(\-–—+]*[$€£¥]?\s*[\d.,]+\s*%?\)?\s*$')


def table_rows(t):
    rows = []
    def walk(x, depth=0):
        if isinstance(x, str) or x.tag in DROP or hidden(x): return
        if x.tag == 'table' and depth > 0: return
        if x.tag == 'tr':
            cells = []
            for k in x.kids:
                if isinstance(k, str) or k.tag not in ('td', 'th') or hidden(k): continue
                try: span = max(1, min(50, int(re.sub(r'\D', '', k.attrs.get('colspan', '1')) or 1)))
                except ValueError: span = 1
                cells.append((text_of(k), k.tag == 'th', span))
            if cells: rows.append(cells)
            return
        for k in x.kids: walk(k, depth + (1 if x.tag == 'table' else 0))
    walk(t)
    grid = []
    for r in rows:
        g = []
        for txt, th, span in r: g += [(txt, th, False)] + [(txt, th, True)] * (span - 1)
        grid.append(g)
    return grid


def merge_cells(row):
    out = []
    i = 0
    while i < len(row):
        t = row[i]
        if t in ('$', '€', '£', '¥') and i + 1 < len(row) and row[i + 1]:
            out.append(t + row[i + 1]); out.append(''); i += 2; continue
        if t in (')', '%', ')%', '%)') and out:
            j = len(out) - 1
            while j > 0 and not out[j]: j -= 1
            out[j] = out[j] + t; out.append(''); i += 1; continue
        out.append(t); i += 1
    return out


def render_table(t):
    grid = table_rows(t)
    if not grid: return [], 0
    w = max(len(r) for r in grid)
    grid = [r + [('', False, False)] * (w - len(r)) for r in grid]
    ths = [any(c.strip() for c, _, _ in r) and all(th for c, th, _ in r if c.strip()) for r in grid]
    # first pass without continuation copies decides the columns that hold data
    own = [[('' if cont else c) for c, _, cont in r] for r in grid]
    keep = [j for j in range(w) if any(r[j].strip() for r in own)]
    full = [[c for c, _, _ in r] for r in grid]
    hdr_like = [ths[i] or (i < 3 and not any(NUM.match(x) for x in own[i] if x.strip())) for i in range(len(grid))]
    cells = [[(full[i][j] if hdr_like[i] else own[i][j]) for j in keep] for i in range(len(grid))]
    cells = [merge_cells(r) for r in cells]
    w = max(len(r) for r in cells); cells = [r + [''] * (w - len(r)) for r in cells]
    keep = [j for j in range(w) if any(r[j].strip() for r in cells)]
    cells = [[r[j] for j in keep] for r in cells]
    rows_i = [i for i, r in enumerate(cells) if any(x.strip() for x in r)]
    cells = [cells[i] for i in rows_i]; ths = [ths[i] for i in rows_i]
    if not cells: return [], 0
    ncol = len(cells[0])
    above = []
    while cells and sum(1 for x in cells[0] if x.strip()) == 1 and len(cells) > 1 and UNIT.search(' '.join(cells[0])):
        above.append(' '.join(x for x in cells[0] if x.strip())); cells.pop(0); ths.pop(0)
    if ncol < 2 or len(cells) < 2:
        return above + [' '.join(x for x in r if x.strip()) for r in cells], 0
    # header rows: leading rows marked th, or leading rows without numeric cells (at most 3), at least one
    nh = 0
    while nh < len(cells) - 1 and nh < 4 and ths[nh]: nh += 1
    if nh == 0:
        nh = 1
        while nh < min(3, len(cells) - 1) and not cells[nh][0].strip() and not any(NUM.match(x) for x in cells[nh] if x.strip()):
            nh += 1
    header = []
    for j in range(ncol):
        labs = []
        for i in range(nh):
            v = cells[i][j].strip()
            if v and (not labs or labs[-1] != v): labs.append(v)
        header.append(' '.join(labs))
    body = cells[nh:]
    if not any(h.strip() for h in header): header = [f'column {j + 1}' if j else '' for j in range(ncol)]
    lines = above + [''] if above else []
    lines.append('| ' + ' | '.join(esc(h) for h in header) + ' |')
    lines.append('|' + '|'.join(['---'] * ncol) + '|')
    for r in body: lines.append('| ' + ' | '.join(esc(x) for x in r) + ' |')
    return lines, 1


def pick_main(root):
    best, best_len = None, 0
    def walk(x):
        nonlocal best, best_len
        if isinstance(x, str) or x.tag in DROP: return
        cls = (x.attrs.get('class', '') + ' ' + x.attrs.get('id', '')).lower()
        if x.tag in ('main', 'article') or re.search(r'trs_editor|article-content|main-content|ecb-pressContent|section--content|content-detail|\bdetail\b|pages_content|zwgk|xxgk_content', cls, re.I):
            L = len(text_of(x))
            if L > best_len: best, best_len = x, L
        for k in x.kids: walk(k)
    walk(root)
    return best


def to_markdown(data, main=True):
    tr = Tree(); tr.feed(data.decode('utf-8', 'replace')); tr.close()
    root = tr.root
    if main:
        m = pick_main(root)
        if m is not None and len(text_of(m)) > 0.2 * len(text_of(root)) or m is not None and len(text_of(m)) > 2000: root = m
    out, buf, tables = [], [], [0]
    def flush():
        s = re.sub(r'\s+', ' ', ''.join(buf)).strip(); buf.clear()
        if s:
            if s.startswith('|'): s = '\\' + s
            if s.startswith('#'): s = '\\' + s
            out.append(s); out.append('')
    def walk(x):
        if isinstance(x, str): buf.append(x); return
        if x.tag in DROP or hidden(x) or x.tag in ('img',): return
        if x.tag == 'br': buf.append(' '); return
        if x.tag in HEAD:
            flush(); s = text_of(x)
            if s: out.append('#' * HEAD[x.tag] + ' ' + s); out.append('')
            return
        if x.tag == 'table':
            flush(); lines, k = render_table(x); tables[0] += k
            for l in lines:
                if k == 0 and l.strip(): out.append(('\\' + l) if l.startswith(('|', '#')) else l); out.append('')
                else: out.append(l)
            if k: out.append('')
            return
        blk = x.tag in BLOCK or x.tag in ('tr', 'td', 'th')
        if blk: flush()
        for k in x.kids: walk(k)
        if blk: flush()
    walk(root); flush()
    lines = []
    for l in out:
        if l == '' and lines and lines[-1] == '': continue
        lines.append(l)
    return '\n'.join(lines).strip() + '\n'


def pdf_to_markdown(path):
    import pdfplumber
    out = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            tabs = page.find_tables()
            bboxes = [t.bbox for t in tabs]
            def outside(o):
                return not any(b[0] <= o['x0'] <= b[2] and b[1] <= o['top'] <= b[3] for b in bboxes)
            txt = page.filter(outside).extract_text() or ''
            for para in re.split(r'\n\s*\n', txt):
                s = re.sub(r'\s+', ' ', para).strip()
                if s: out.append(('\\' + s) if s.startswith(('|', '#')) else s); out.append('')
            for t in tabs:
                rows = [[re.sub(r'\s+', ' ', c or '').strip() for c in r] for r in t.extract()]
                rows = [r for r in rows if any(r)]
                if len(rows) < 2 or max(len(r) for r in rows) < 2:
                    for r in rows: out.append(' '.join(x for x in r if x)); out.append('')
                    continue
                w = max(len(r) for r in rows); rows = [r + [''] * (w - len(r)) for r in rows]
                out.append('| ' + ' | '.join(esc(x) for x in rows[0]) + ' |'); out.append('|' + '|'.join(['---'] * w) + '|')
                for r in rows[1:]: out.append('| ' + ' | '.join(esc(x) for x in r) + ' |')
                out.append('')
    return '\n'.join(out).strip() + '\n'


HAN = re.compile(r'[一-鿿]')
idx = {e['id']: e for row in cands for e in cands[row]}
os.makedirs(os.path.join(base, 'meta'), exist_ok=True)
n = 0
for did, d in sorted(state['docs'].items()):
    if not d.get('ok') or not d.get('path'): continue
    e = idx.get(did)
    if not e or (only and e['source'] not in only): continue
    p = os.path.join(base, d['path'])
    if not os.path.exists(p): continue
    raw = open(p, 'rb').read()
    is_pdf = raw[:5] == b'%PDF-'
    if is_pdf and e['route'] != 'pdf-only': route = 'pdf-local'
    else: route = 'pdf-local' if e['route'] == 'pdf-only' else e['route']
    md = pdf_to_markdown(p) if is_pdf else to_markdown(raw, main=e['source'] in ('C-18', 'C-17', 'C-09', 'C-12', 'C-14', 'C-15'))
    lang = e['language']
    if len(re.sub(r'\s', '', md)) < 200:
        json.dump(dict(id=did, empty=True), open(os.path.join(base, 'meta', hashlib.sha1(did.encode()).hexdigest()[:16] + '.json'), 'w')); continue
    h = hashlib.sha1(did.encode()).hexdigest()[:16]
    rel = os.path.join('md', lang, e['source'], h + '.md')
    os.makedirs(os.path.join(base, os.path.dirname(rel)), exist_ok=True)
    open(os.path.join(base, rel), 'w', encoding='utf-8').write(md)
    wh, nh = md_tables(md.split('\n'))
    meta = dict(id=did, source_row=e['source'], issuer=e.get('issuer') or e.get('series') or e.get('topic') or e.get('reference'),
                ticker=e.get('ticker'), doc_kind=e['doc_kind'], fiscal_year=e.get('fiscal_year'), date=e.get('date') or e.get('period_end'),
                language=lang, source_url=e.get('url') or e.get('start'), licence=LIC[e['source']], route=route, md_path=rel,
                sha256_md=hashlib.sha256(md.encode('utf-8')).hexdigest(), sha256_source=d['sha256'], bytes=d['bytes'],
                tables=wh, tables_no_header=nh, version_rank=e.get('version_rank', 1), pair=e.get('pair'), celex=e.get('celex'),
                reference=e.get('reference'), series=e.get('series'), listed_name=e.get('listed_name'), public=e.get('public'), form=e.get('form'))
    json.dump(meta, open(os.path.join(base, 'meta', h + '.json'), 'w'), ensure_ascii=False, indent=1)
    n += 1
print('converted', n)
