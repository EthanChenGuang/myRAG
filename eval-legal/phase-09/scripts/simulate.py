"""Plan 09-25 step S25-1: the paid lead-in simulation of A (G9A-5 to G9A-7). Cap USD 2.00, reserved before each batch.
Embeds control, L1 and L2 texts of the later pieces whose lead-in is inserted, with openai/text-embedding-3-small through
OpenRouter, the same builder for control and treatment (pitfall 3). Updates part a of the numbers file."""
import sys, os, json, argparse, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument('--cap', type=float, required=True); ap.add_argument('--fake', action='store_true')
ap.add_argument('--numbers', required=True); ap.add_argument('--out', required=True); ap.add_argument('--usage')
ap.add_argument('--rules', required=True); ap.add_argument('--inline', required=True); ap.add_argument('--reference', required=True)
a = ap.parse_args()
from common import *
import bm25, providers, struct9 as S9
if a.cap > 2.00: raise SystemExit('refused: the cap of step S25-1 is USD 2.00 (N9-11)')
head = start(a.out, a.fake)
NAME = 'openai/text-embedding-3-small'
row, PROV, MODEL, _, _ = providers.EMBED[NAME]
USAGE = a.usage or REPO + '/eval/reports/phase-09-live/usage-09-25.jsonl'
if a.fake and USAGE.startswith(REPO): raise SystemExit('--fake needs --usage outside the repository')
spend = Spend(a.cap, prices() if not a.fake else {(PROV, MODEL, 'tokens'): 0.00000002}, USAGE, a.fake)
if not a.fake and not {'E-01', 'E-02'} <= egress_allowed():
    raise SystemExit('waiting for the owner: embedding access (egress lines missing in the record)')
log = lambda *x: print('[simulate]', *x, flush=True)
items = load_items(check_sha=not a.fake); C = Corpus()
ans = [it for it in items if it['answerable']]
RES = {it['id']: C.resolve(it) for it in ans}
pat = S9.Patterns(a.rules, a.inline, a.reference)
runs, fact = S9.analyse(C, pat)
later = [i for i in fact if fact[i].get('later')]
send_l1 = [i for i in later if fact[i]['l1_absent']]; send_l2 = [i for i in later if fact[i]['l2_absent']]
send_ctl = sorted(set(send_l1) | set(send_l2))
contents = [c['content'] for c in C.chunks]
TEXTS = {
    'control': [S9.embedding_text(C.chunks[i]['section_path'], contents[i]) for i in send_ctl],
    'L1': [S9.with_lead_in(C.chunks[i]['section_path'], contents[i], fact[i]['l1']) for i in send_l1],
    'L2': [S9.with_lead_in(C.chunks[i]['section_path'], contents[i], fact[i]['l2']) for i in send_l2],
}
E = S9.enc()
def batches(counts, max_n=128, max_tok=90000):
    cur, tok = [], 0
    for i, c in enumerate(counts):
        if cur and (len(cur) >= max_n or tok + c > max_tok):
            yield cur; cur, tok = [], 0
        cur.append(i); tok += c
    if cur: yield cur
def embed_all(kind, dim):
    texts = TEXTS[kind]; cache = a.out + f'/vec-{kind}.npz'; done = {}
    if os.path.isfile(cache):
        z = np.load(cache); done = {int(i): v for i, v in zip(z['idx'], z['V'])}
    todo = [i for i in range(len(texts)) if i not in done]
    counts = [len(x) for x in E.encode_batch([texts[i] for i in todo])]
    try:
        for bi, b in enumerate(batches(counts)):
            ids = [todo[k] for k in b]
            spend.reserve(PROV, MODEL, 'tokens', int(sum(counts[k] for k in b) * 1.05) + 16)
            V, toks, sec = providers.embed(NAME, [texts[i] for i in ids], 'document', fake=a.fake, dim=dim)
            spend.record(PROV, MODEL, 'tokens', toks, 'S25-1:' + kind)
            for i, v in zip(ids, V): done[i] = v
            if bi % 10 == 0: log(kind, len(done), 'of', len(texts), f'spent ${spend.spent:.4f}')
    finally:
        if done: np.savez(cache, idx=np.array(list(done)), V=np.stack(list(done.values())))
    return np.stack([done[i] for i in range(len(texts))]) if texts else np.zeros((0, dim), np.float32)

# arm-0 matrix and question vectors, as exp2 builds them
V0 = np.load(E2 + '/vectors-baseline.npy', mmap_mode='r'); has = np.load(E2 + '/vectors-baseline-mask.npy')
DIM = V0.shape[1]
uniq = list(dict.fromkeys(contents)); cur_vec = {}
for i in np.where(has)[0]: cur_vec.setdefault(contents[i], int(i))
need = [t for t in uniq if t not in cur_vec]
z = np.load(E2 + '/cache-arm0-hist.npz'); HV = {int(k): v for k, v in zip(z['idx'], z['V'])}; hpos = {t: k for k, t in enumerate(need)}
M0 = np.zeros((C.N, DIM), np.float32)
for i in range(C.N):
    t = contents[i]; M0[i] = V0[cur_vec[t]] if t in cur_vec else HV[hpos[t]]
M0 /= np.linalg.norm(M0, axis=1, keepdims=True) + 1e-12
zq = np.load(E2 + '/cache-arm0-q.npz'); QV = dict(zip((int(x) for x in zq['idx']), zq['V'])); Q0 = np.stack([QV[k] for k in range(len(items))])

VC = embed_all('control', DIM); V1 = embed_all('L1', DIM); V2 = embed_all('L2', DIM)
log('embedded; spent', f'${spend.spent:.4f}')
cons = [float(VC[k] @ M0[i]) for k, i in enumerate(send_ctl) if has[i] if C.cur[i]] if not a.fake else []
Mc = M0.copy(); Mc[send_ctl] = VC
M1 = Mc.copy(); M1[send_l1] = V1
M2 = Mc.copy(); M2[send_l2] = V2
del M0

def rank_dense(M):
    out = {}
    for it, q in zip(items, Q0):
        s = M @ q; s[~C.candidate_mask(it)] = -np.inf
        top = np.argpartition(-s, 100)[:100]; out[it['id']] = top[np.argsort(-s[top])].tolist()
    return out
def rank_bm25(texts):
    B = bm25.BM25(texts); out = {}
    for it in items:
        s = B.scores(it['question']); s[~C.candidate_mask(it)] = -np.inf
        top = np.argpartition(-s, 100)[:100]; out[it['id']] = top[np.argsort(-s[top])].tolist()
    return out
def rrf(A_, B_, k=60):
    out = {}
    for it in items:
        sc = collections.defaultdict(float)
        for L in (A_, B_):
            for r, c in enumerate(L[it['id']][:100], 1): sc[c] += 1.0 / (k + r)
        out[it['id']] = sorted(sc, key=lambda c: -sc[c])[:100]
    return out
R = {}
R['dense:c'], R['dense:l1'], R['dense:l2'] = rank_dense(Mc), rank_dense(M1), rank_dense(M2)
del Mc, M1, M2
t1 = list(contents); t2 = list(contents)
for i in send_l1: t1[i] = S9.content_with_lead_in(C.chunks[i]['section_path'], contents[i], fact[i]['l1'])
for i in send_l2: t2[i] = S9.content_with_lead_in(C.chunks[i]['section_path'], contents[i], fact[i]['l2'])
log('bm25'); R['bm25:c'], R['bm25:l1'], R['bm25:l2'] = rank_bm25(contents), rank_bm25(t1), rank_bm25(t2)
for v in ('c', 'l1', 'l2'): R['rrf:' + v] = rrf(R['dense:' + v], R['bm25:' + v])
PER = {k: {it['id']: item_metrics(L[it['id']], RES[it['id']], C, it)[0] for it in ans} for k, L in R.items()}
def hit(k, iid):
    top = set(R[k][iid][:10]); return any(top & r['gold'] for r in RES[iid])
def iv(t, c, ids, m):
    ci = bootstrap_ci([PER[t][i][m] - PER[c][i][m] for i in ids]); return {'diff': round(ci[0], 6), 'lo': round(ci[1], 6), 'hi': round(ci[2], 6)}
ids = [it['id'] for it in ans]
cm = [i for i in ids if not hit('rrf:c', i)]
gained = sum(1 for i in cm if hit('rrf:l1', i)); lost = sum(1 for i in ids if hit('rrf:c', i) and not hit('rrf:l1', i))
primary = {'n': len(ids), 'control_misses': len(cm), 'gained': gained, 'lost': lost,
           'overall': {m: iv('rrf:l1', 'rrf:c', ids, m) for m in ('Recall@10', 'unit@10', 'doc@1')}, 'slices': {}}
for t in sorted({tag(it, 'type') for it in ans}):
    sid = [it['id'] for it in ans if tag(it, 'type') == t]
    primary['slices']['type:' + t] = {'n': len(sid), **{m: iv('rrf:l1', 'rrf:c', sid, m) for m in ('Recall@10', 'unit@10', 'doc@1')}}
l2 = {m: iv('rrf:l2', 'rrf:c', ids, m) for m in ('Recall@10', 'unit@10')}
num = json.load(open(a.numbers))
num['a'].update({'simulation_run': 1, 'primary': primary, 'l2': l2})
json.dump(num, open(a.numbers, 'w'), indent=1); open(a.numbers, 'a').write('\n')
w = lambda p: 'shown better' if p['lo'] > 0 else 'shown worse' if p['hi'] < 0 else 'no difference shown'
fmt = lambda p: f"{p['diff']:+.3f} [{p['lo']:+.3f}, {p['hi']:+.3f}] {w(p)}"
L = [f'S25-1 texts embedded: control {len(send_ctl)}, L1 {len(send_l1)}, L2 {len(send_l2)}; reported tokens are in the usage file',
     f"primary pair, RRF with L1 minus RRF without (n {len(ids)}): control misses {len(cm)}, gained {gained}, lost {lost}, net {gained - lost} (needed {-(-len(cm) * 10 // 100)})",
     '| scope | n | Recall@10 | unit@10 | doc@1 |', '|---|---|---|---|---|',
     f"| overall | {len(ids)} | {fmt(primary['overall']['Recall@10'])} | {fmt(primary['overall']['unit@10'])} | {fmt(primary['overall']['doc@1'])} |"]
for k, s in primary['slices'].items():
    L.append(f"| {k} | {s['n']} | {fmt(s['Recall@10'])} | {fmt(s['unit@10'])} | {fmt(s['doc@1'])} |")
L.append(f"L2 pair, RRF with L2 minus RRF without (n {len(ids)}): Recall@10 {fmt(l2['Recall@10'])}; unit@10 {fmt(l2['unit@10'])}")
for v in ('l1', 'l2'):
    for arm in ('dense', 'bm25'):
        L.append(f"{arm}-only pair {v.upper()} (report only): " + '; '.join(f"{m} {fmt(iv(f'{arm}:{v}', f'{arm}:c', ids, m))}" for m in ('Recall@10', 'unit@10', 'doc@1')))
def lead_items(var):
    out = []
    for it in ans:
        g = [min(r['gold']) for r in RES[it['id']] if r['gold']]
        if any(fact.get(x, {}).get('later') and fact[x].get(var + '_nonempty') for x in g): out.append(it['id'])
    return out
for v in ('l1', 'l2'):
    li = lead_items(v)
    if li:
        L.append(f"pair on items whose gold chunk is a later piece with an {v.upper()} lead-in (n {len(li)}, report only): " + '; '.join(f"{m} {fmt(iv('rrf:' + v, 'rrf:c', li, m))}" for m in ('Recall@10', 'unit@10')))
    else:
        L.append(f'pair on items whose gold chunk is a later piece with an {v.upper()} lead-in: n 0')
if cons:
    L.append(f'consistency: median cosine of the fresh control vector against the stored vector of the same current chunk {np.median(cons):.4f} over {len(cons)} chunks; share at or above 0.99 {np.mean(np.array(cons) >= 0.99):.3f}')
L.append(f"control RRF Recall@10 {np.mean([PER['rrf:c'][i]['Recall@10'] for i in ids]):.3f}; control dense Recall@10 {np.mean([PER['dense:c'][i]['Recall@10'] for i in ids]):.3f} (arm 0 of plan 10-07: 0.861)")
open(a.out + '/record-lines.md', 'w').write('\n'.join(L) + '\n')
log('done; spend $%.4f' % spend.spent)
