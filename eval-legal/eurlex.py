"""EUR-Lex XHTML (consolidated 'clg' and Official Journal styles) -> heading/line blocks. Standard-library HTML parser:
no DTD or entity file is loaded, no request is made."""
import re
from html.parser import HTMLParser
SKIP = re.compile(r'^(?:oj-)?(modref|arrow|footnote|note|reference|disclaimer|hd-modifiers|hd-toc-\d|toc-\d|title-fam-member(?:-star)?|title-doc-oj-reference|separator(?:-short)?|hd-oj|hd-date|hd-lg|hd-ti|signatory|final)$')
DOC = re.compile(r'^(?:oj-)?(title-doc-first|title-doc-last|doc-ti)$')
DIV1 = re.compile(r'^(?:oj-)?(title-division-1|ti-section-1|title-gr-seq-level-\d)$')
DIV2 = re.compile(r'^(?:oj-)?(title-division-2|ti-section-2)$')
ART = re.compile(r'^(?:oj-)?(title-article-norm|ti-art)$')
SART = re.compile(r'^(?:oj-)?(stitle-article-norm|sti-art)$')
INLINE_DIV = {'grid-list-column-1', 'grid-list-column-2', 'list grid-list-column-1'}
BLOCK = {'p', 'div', 'tr', 'li', 'h1', 'h2', 'h3', 'h4', 'table', 'dt', 'dd'}
MARK = re.compile(r'^(?:\(?[0-9]{1,3}[a-z]?[.)]|\(?[a-z]{1,4}\)|[ivx]{1,5}\)|—|-|•)$')
VOID = {'br', 'hr', 'img', 'meta', 'link', 'col', 'input'}


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.blocks, self.cur, self.skip = [], [], None, 0
    def flush(self):
        if self.cur and ''.join(self.cur[1]).strip():
            self.blocks.append((self.cur[0], re.sub(r'\s+', ' ', ''.join(self.cur[1])).strip()))
        self.cur = None
    def handle_starttag(self, t, a):
        if t in VOID:
            if t == 'br' and self.cur: self.cur[1].append(' ')
            return
        c = (dict(a).get('class') or '').strip()
        sk = bool(c) and any(SKIP.match(x) for x in c.split())
        self.stack.append((t, sk))
        if sk: self.skip += 1
        if t in ('head', 'script', 'style'): self.skip += 1; self.stack[-1] = (t, True)
        if t in BLOCK and c not in INLINE_DIV:
            self.flush(); self.cur = [c.split()[0] if c else t, []]
        elif t in ('td',) and self.cur: self.cur[1].append(' ')
    def handle_endtag(self, t):
        if t in VOID or not any(x[0] == t for x in self.stack): return
        while self.stack:
            tt, sk = self.stack.pop()
            if sk: self.skip -= 1
            if tt == t: break
        if t in BLOCK: self.flush()
    def handle_data(self, d):
        if self.skip: return
        if self.cur is None: self.cur = ['', []]
        self.cur[1].append(d)


def parse(text):
    p = P(); p.feed(text); p.flush()
    title, units, pend_div, title_done = [], [], [], False
    for cls, s in p.blocks:
        if DOC.match(cls):
            if not title_done and s not in title: title.append(s)
            continue
        if title: title_done = True
        if DIV1.match(cls):
            pend_div.append(s); continue
        if DIV2.match(cls):
            pend_div.append(s); units.append({'kind': 'division', 'depth': 2, 'heading': ' '.join(pend_div), 'lines': []}); pend_div = []; continue
        if pend_div:
            units.append({'kind': 'division', 'depth': 2, 'heading': ' '.join(pend_div), 'lines': []}); pend_div = []
        if ART.match(cls):
            units.append({'kind': 'article', 'depth': 3, 'heading': s, 'lines': []}); continue
        if SART.match(cls) and units and units[-1]['kind'] == 'article' and not units[-1]['lines']:
            units[-1]['heading'] += ' ' + s; continue
        if re.match(r'^[▼►◄][A-Z0-9]*$', s): continue
        if not units: units.append({'kind': 'preamble', 'depth': 2, 'heading': '', 'lines': []})
        units[-1]['lines'].append(re.sub(r'\s*[▼►◄][A-Z]?\d*\s*', ' ', s).strip())
    for u in units:
        out = []
        for l in u['lines']:
            if not l: continue
            if out and MARK.match(out[-1]): out[-1] = out[-1] + ' ' + l
            else: out.append(l)
        u['lines'] = out
    return ' '.join(title).strip(), units
