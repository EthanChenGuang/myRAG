"""Plan 09-25 copy of the plan 10-07 common.py (loader, Corpus, resolve, metrics, bootstrap, Spend, prices, start); only the constants and the data root change."""
import json, os, re, sys, unicodedata, collections, hashlib, subprocess, datetime, time
import numpy as np
REPO = '/home/user/myRAG'
P = os.environ.get('P9_ROOT') or REPO + '/eval/golden/private/legal/phase9'
E2, E3 = P + '/work/exp2', None
GOLD = P + '/golden/dev/golden-v1.dev.jsonl'
PREFLIGHT = P + '/preflight/preflight-S25-1.txt'
DEV_SHA = '88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8'
SEED = 20261128
STEP = 'S25-1'

def norm(s):
    s = unicodedata.normalize('NFKC', s or '').casefold()
    s = re.sub(r'[‘’]', "'", s); s = re.sub(r'[“”]', '"', s)
    return re.sub(r'\s+', ' ', s).strip()

def load_items(path=GOLD, check_sha=True):
    raw = open(path, 'rb').read()
    if check_sha and hashlib.sha256(raw).hexdigest() != DEV_SHA:
        raise SystemExit('DEV half file differs from the recorded dev file sha256')
    items = [json.loads(l) for l in raw.decode().splitlines() if l.strip()]
    for it in items:
        if it.get('split') != 'dev':
            raise SystemExit(f'refused: item {it.get("id")} is split {it.get("split")!r}; only dev items are scored (D-15)')
    return items

def tag(it, key):
    for t in it['tags']:
        if t.startswith(key + ':'):
            return t.split(':', 1)[1]
    return None

def load_chunks():
    chunks = [json.loads(l) for l in open(E2 + '/chunks.jsonl')]
    dmap = {d['document_id']: d for d in map(json.loads, open(E2 + '/document-map.jsonl'))}
    return chunks, dmap

def section_match(sec, path):
    s = norm(sec)
    if not s:
        return False
    for el in path or []:
        e = norm(el)
        if e == s or e.startswith(s) or s.startswith(e) and len(e) >= 6:
            return True
    return False

def shingles(text, n=8):
    w = text.split()
    return {' '.join(w[i:i + n]) for i in range(max(1, len(w) - n + 1))}

class Corpus:
    def __init__(self):
        self.chunks, self.dmap = load_chunks()
        self.N = len(self.chunks)
        self.cur = np.array([c['is_current'] for c in self.chunks])
        self.ntext = [norm(c['content']) for c in self.chunks]
        self.group = [self.dmap[c['document_id']]['group_id'] for c in self.chunks]
        self.by_name = collections.defaultdict(list)   # document name -> chunk indexes (all versions)
        for i, c in enumerate(self.chunks):
            self.by_name[c['filename']].append(i)
        self.lineage = [c['lineage_id'] for c in self.chunks]
        self.version = [c['version'] for c in self.chunks]

    def version_at(self, name, date):
        best = None
        for i in self.by_name.get(name, []):
            d = self.dmap[self.chunks[i]['document_id']]
            f, t = d.get('effective_from') or '0000', d.get('effective_to') or '9999'
            if f <= date <= t:
                best = d['version']
        return best

    def resolve(self, it):
        """Gold units per evidence: (gold chunk set, unit chunk set, version, quote_in_single_chunk)."""
        ev = list(it.get('gold_evidence') or [])
        pit = tag(it, 'type') == 'point_in_time'
        vdate = tag(it, 'version_date')
        out = []
        for k, e in enumerate(ev):
            cand = self.by_name.get(e['document'], [])
            if not cand:
                out.append({'gold': set(), 'unit': set(), 'version': None, 'single': False, 'resolved': False}); continue
            versions = sorted({self.version[i] for i in cand})
            curv = max(self.version[i] for i in cand if self.cur[i]) if any(self.cur[i] for i in cand) else max(versions)
            if pit and k == 0 and vdate:
                want = self.version_at(e['document'], vdate)
                q = norm(e['quote'])
                holders = sorted({self.version[i] for i in cand if q in self.ntext[i]})
                if want is None or (holders and want not in holders and len(holders)):
                    want = next((v for v in holders if v != curv), want or (holders[0] if holders else curv))
            else:
                want = curv
            mine = [i for i in cand if self.version[i] == want]
            q = norm(e['quote'])
            gold = {i for i in mine if q in self.ntext[i]}
            single = bool(gold)
            unit = {i for i in mine if section_match(e['section'], self.chunks[i]['section_path'])}
            if not gold:
                sh = shingles(q)
                gold = {i for i in mine if any(s in self.ntext[i] for s in sh)}
                if unit:
                    gold = (gold & unit) or gold
            if not gold:
                gold = set(unit)
            if not unit:
                unit = set(gold)
            out.append({'gold': gold, 'unit': unit, 'version': want, 'single': single, 'resolved': bool(gold)})
        return out

    def candidate_mask(self, it):
        return np.ones(self.N, bool) if tag(it, 'type') == 'point_in_time' else self.cur.copy()

# ---------- metrics ----------
def ranks_of(order, idxset):
    pos = {c: r for r, c in enumerate(order, 1)}
    return sorted(pos[i] for i in idxset if i in pos)

def item_metrics(order, res, corpus, it):
    """order: candidate chunk indexes ranked (top 50 or more)."""
    top10, top50 = order[:10], order[:50]
    gold_groups = {corpus.group[next(iter(r['gold']))] for r in res if r['gold']} | {corpus.group[next(iter(r['unit']))] for r in res if r['unit']}
    allgold = set().union(*[r['gold'] for r in res]) if res else set()
    allunit = set().union(*[r['unit'] for r in res]) if res else set()
    m = {}
    m['doc@1'] = float(bool(order) and corpus.group[order[0]] in gold_groups)
    m['doc@10'] = float(any(corpus.group[c] in gold_groups for c in top10))
    m['unit@10'] = float(bool(allunit & set(top10)))
    m['Recall@10'] = float(np.mean([bool(r['gold'] & set(top10)) for r in res])) if res else 0.0
    m['Recall@50'] = float(np.mean([bool(r['gold'] & set(top50)) for r in res])) if res else 0.0
    gr = ranks_of(top50, allgold)
    m['MRR'] = 1.0 / gr[0] if gr else 0.0
    # nDCG@10: gain 1 for the first chunk that finds each evidence
    dcg, found = 0.0, set()
    for r_, c in enumerate(top10, 1):
        for k, r in enumerate(res):
            if k not in found and c in r['gold']:
                found.add(k); dcg += 1 / np.log2(r_ + 1); break
    idcg = sum(1 / np.log2(r_ + 1) for r_ in range(1, min(len(res), 10) + 1))
    m['nDCG@10'] = dcg / idcg if idcg else 0.0
    if tag(it, 'type') == 'point_in_time' and len(res) >= 1:
        lin = {corpus.lineage[i] for r in res for i in r['unit']}
        secs = [e['section'] for e in it['gold_evidence']]
        unit_any = [c for c in order if corpus.lineage[c] in lin and any(section_match(s, corpus.chunks[c]['section_path']) for s in secs) or c in allgold]
        m['version@1'] = float(bool(unit_any) and corpus.version[unit_any[0]] == res[0]['version'])
    if tag(it, 'type') == 'norm_reference':
        m['ref_exact@1'] = float(bool(order) and order[0] in allunit)
    return m, (gr[0] if gr else None)

METRICS = ['doc@1', 'doc@10', 'unit@10', 'Recall@10', 'Recall@50', 'MRR', 'nDCG@10']

def wrong_version_top10(order, res, corpus, it):
    lin = {corpus.lineage[i] for r in res for i in r['unit'] | r['gold']}
    asked = {r['version'] for r in res}
    secs = [e['section'] for e in it.get('gold_evidence') or []]
    for c in order[:10]:
        if corpus.lineage[c] in lin and corpus.version[c] not in asked and any(section_match(s, corpus.chunks[c]['section_path']) for s in secs):
            return True
    return False

def bootstrap_ci(diffs, B=10000, seed=SEED):
    d = np.asarray(diffs, float)
    if len(d) == 0:
        return None
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(d), size=(B, len(d)))
    means = d[idx].mean(1)
    return float(d.mean()), float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5))

def reading(ci):
    if ci is None: return 'n/a'
    return 'shown better' if ci[1] > 0 else 'shown worse' if ci[2] < 0 else 'no difference shown'

def auroc(pos, neg):
    pos, neg = np.asarray(pos, float), np.asarray(neg, float)
    if not len(pos) or not len(neg): return None
    gt = (pos[:, None] > neg[None, :]).sum() + 0.5 * (pos[:, None] == neg[None, :]).sum()
    return float(gt / (len(pos) * len(neg)))

def fr_at_fa(pos, neg, fa=0.05):
    """False-refusal rate (answerable below threshold) at the lowest threshold whose false-answer rate (no-answer at or above it) is at most fa."""
    pos, neg = np.asarray(pos, float), np.asarray(neg, float)
    if not len(pos) or not len(neg): return None
    best = None
    for t in sorted(set(np.concatenate([pos, neg, [np.inf]]))):
        if (neg >= t).mean() <= fa:
            best = t; break
    return float((pos < best).mean())

def slices(it):
    out = ['all']
    if it['answerable']:
        out += ['tier:' + (tag(it, 'tier') or '?'), 'type:' + (tag(it, 'type') or '?')]
    return out

# ---------- spend ----------
class Spend:
    def __init__(self, cap, prices, usage_path, fake=False):
        if cap > 2.00: raise SystemExit('refused: the cap of step S25-1 is USD 2.00 (N9-11)')
        self.cap, self.prices, self.usage_path, self.fake = cap, prices, usage_path, fake
        self.spent = 0.0
        if os.path.isfile(usage_path):
            for l in open(usage_path):
                o = json.loads(l)
                self.spent += o['quantity'] * prices[(o['provider'], o['model'], o['unit'])]
    def can(self, provider, model, unit, quantity):
        return self.spent + quantity * self.prices[(provider, model, unit)] <= self.cap + 1e-12
    def reserve(self, provider, model, unit, quantity):
        if not self.can(provider, model, unit, quantity):
            raise CapRefused(f'{provider} {model}: reserving {quantity} {unit} would cross the cap ${self.cap:.2f} (spent ${self.spent:.4f})')
    def record(self, provider, model, unit, quantity, arm, extra=None):
        self.spent += quantity * self.prices[(provider, model, unit)]
        line = {'step': STEP, 'provider': provider, 'model': model, 'unit': unit, 'quantity': quantity, 'reported_by': 'response', 'arm': arm}
        with open(self.usage_path, 'a') as f:
            f.write(json.dumps(line) + '\n')

class CapRefused(Exception):
    pass

PRICE_RE = re.compile(r'^price (E-[0-9]+) (\S+) (\S+) (\S+): \$?([0-9][0-9.eE+-]*)\s*$', re.M)
def prices(path=REPO + '/eval/reports/phase-09-live/prices-09-25.md'):
    return {(p, m, u): float(v) for _, p, m, u, v in PRICE_RE.findall(open(path).read())}

def egress_allowed(path=REPO + '/eval/reports/phase-09-live/measurements.md'):
    body = open(path).read() if os.path.isfile(path) else ''
    return {r for r in re.findall(r'^egress (E-[0-9]+): allowed$', body, re.M)}

def start(outdir, fake):
    os.makedirs(outdir, exist_ok=True)
    head = subprocess.run(['git', '-C', REPO, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    with open(outdir + '/run-head.txt', 'w') as f:
        f.write(head + '\n')
    if not fake:
        lines = [l for l in open(PREFLIGHT).read().splitlines() if l.strip()] if os.path.isfile(PREFLIGHT) else []
        if not lines or lines[-1].strip() != 'ok preflight':
            raise SystemExit(f'refused: {PREFLIGHT} does not end with "ok preflight" (rule V9-3)')
    return head
