"""Plan 10-07 exp2 (step OS-07-1): arm 0, arm 1, dense candidates, RRF fusions on golden v1 DEV. Cap $3.00 (G4-3)."""
import sys, os, json, argparse, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import providers, bm25

ap = argparse.ArgumentParser(); ap.add_argument('--cap', type=float, required=True)
ap.add_argument('--fake', action='store_true'); ap.add_argument('--out')
a = ap.parse_args()
OUT = a.out or E2
if a.fake and not a.out: raise SystemExit('--fake needs --out (a scratch directory)')
if not a.fake and a.cap > 3.00: raise SystemExit('exp2 cap is $3.00 (G4-3)')
head = start(OUT, a.fake)
PR = prices() if not a.fake else {k: v for k, v in prices().items()}
ALLOWED = egress_allowed() if not a.fake else {'E-01', 'E-02', 'E-03', 'E-04', 'E-05'}
spend = Spend(a.cap, PR, OUT + '/usage.jsonl', a.fake)
TC = json.load(open(E2 + '/token-counts.json'))
items = load_items(); C = Corpus()
ans = [it for it in items if it['answerable']]
RES = {it['id']: C.resolve(it) for it in ans}
CAND_ORDER = ['BAAI/bge-m3', 'voyage-law-2', 'voyage-4-large', 'Qwen/Qwen3-Embedding-8B']   # the frozen list's order (plan 10-07 truths)
arms = []
log = lambda *x: print('[exp2]', *x, flush=True)

uniq = list(dict.fromkeys(c['content'] for c in C.chunks))
uidx = {t: i for i, t in enumerate(uniq)}
chunk_u = np.array([uidx[c['content']] for c in C.chunks])

def batches(texts, counts, max_n=128, max_tok=90000):
    cur, tok = [], 0
    for i, t in enumerate(texts):
        if cur and (len(cur) >= max_n or tok + counts[i] > max_tok):
            yield cur; cur, tok = [], 0
        cur.append(i); tok += counts[i]
    if cur: yield cur

def count_tokens(name, texts):
    import tokenizers, tiktoken
    if name == 'openai/text-embedding-3-small':
        e = tiktoken.get_encoding('cl100k_base'); return [len(e.encode(t)) for t in texts]
    f = {'voyage-law-2': 'tok-voyageai_voyage-law-2.json', 'voyage-4-large': 'tok-voyageai_voyage-4-large.json',
         'BAAI/bge-m3': 'tok-BAAI_bge-m3.json', 'Qwen/Qwen3-Embedding-8B': 'tok-Qwen_Qwen3-Embedding-8B.json'}[name]
    tk = tokenizers.Tokenizer.from_file(os.path.join(os.path.dirname(os.path.abspath(__file__)), f)); tk.no_truncation(); tk.no_padding()
    if name == 'Qwen/Qwen3-Embedding-8B': texts = [providers.QI + t for t in texts]
    return [len(e.ids) for e in tk.encode_batch(texts)]

def embed_all(name, texts, role, arm, cachefile, dim):
    """Embeds texts once (cache by position file), reserving each batch against the cap before the call."""
    row, prov, model, _, _ = providers.EMBED[name]
    done = {}
    if os.path.isfile(cachefile):
        z = np.load(cachefile); ZV, ZI = z['V'], z['idx']; done = {int(i): ZV[k].copy() for k, i in enumerate(ZI)}; del ZV
    todo = [i for i in range(len(texts)) if i not in done]
    counts = count_tokens(name, [texts[i] for i in todo]) if todo else []
    cmap = dict(zip(todo, counts))
    try:
        for bi, b in enumerate(batches([texts[i] for i in todo], counts)):
            ids = [todo[k] for k in b]
            spend.reserve(prov, model, 'tokens', int(sum(cmap[i] for i in ids) * 1.05) + 16)
            V, toks, sec = providers.embed(name, [texts[i] for i in ids], role, fake=a.fake, dim=dim)
            spend.record(prov, model, 'tokens', toks, arm)
            for i, v in zip(ids, V): done[i] = v
            if bi % 20 == 0:
                np.savez(cachefile, idx=np.array(list(done)), V=np.stack(list(done.values()))); log(name, role, len(done), 'of', len(texts), f'spent ${spend.spent:.4f}')
    finally:
        if done:
            np.savez(cachefile, idx=np.array(list(done)), V=np.stack(list(done.values())))
    if done:
        np.savez(cachefile, idx=np.array(list(done)), V=np.stack(list(done.values())))
    return np.stack([done[i] for i in range(len(texts))])

QUERIES = [it['question'] for it in items]

def rank_dense(M, Q):
    out = {}
    for it, q in zip(items, Q):
        s = M @ q
        s[~C.candidate_mask(it)] = -np.inf
        top = np.argpartition(-s, 100)[:100]; top = top[np.argsort(-s[top])]
        out[it['id']] = (top.tolist(), s[top].tolist())
    return out

def rrf(*lists, k=60):
    out = {}
    for it in items:
        sc = collections.defaultdict(float)
        for L in lists:
            for r, c in enumerate(L[it['id']][0][:100], 1): sc[c] += 1.0 / (k + r)
        order = sorted(sc, key=lambda c: -sc[c])[:100]
        out[it['id']] = (order, [sc[c] for c in order])
    return out

def evaluate(R):
    per, gold_rank = {}, {}
    for it in ans:
        m, gr = item_metrics(R[it['id']][0], RES[it['id']], C, it); per[it['id']] = m; gold_rank[it['id']] = gr
    top = {it['id']: R[it['id']][1][0] for it in items}
    return per, gold_rank, top

def summarize(per, top):
    tab = {}
    for it in ans:
        for s in slices(it):
            for k, v in per[it['id']].items():
                tab.setdefault(s, {}).setdefault(k, []).append(v)
    summ = {s: {k: {'mean': float(np.mean(v)), 'n': len(v)} for k, v in d.items()} for s, d in tab.items()}
    pos = [top[it['id']] for it in items if it['answerable']]; neg = [top[it['id']] for it in items if not it['answerable']]
    summ['refusal'] = {'auroc': auroc(pos, neg), 'false_refusal_at_fa5': fr_at_fa(pos, neg), 'answerable': len(pos), 'no_answer': len(neg)}
    return summ

def paired(per, ref):
    out = {}
    for s in ['all'] + sorted({x for it in ans for x in slices(it)} - {'all'}):
        ids = [it['id'] for it in ans if s in slices(it)]
        for k in METRICS + ['version@1', 'ref_exact@1']:
            d = [per[i][k] - ref[i][k] for i in ids if k in per[i] and k in ref[i]]
            if d:
                ci = bootstrap_ci(d); out.setdefault(s, {})[k] = {'diff': ci[0], 'lo': ci[1], 'hi': ci[2], 'reading': reading(ci), 'n': len(d)}
    return out

results = {'step': STEP, 'run_head': head, 'items': len(items), 'answerable': len(ans), 'chunks': C.N, 'arms': [], 'metrics': {}, 'paired_vs_arm0': {}}
RANK = {}

# ---- arm 0: stored baseline vectors; historical chunks and questions embedded with the same model ----
name0 = 'openai/text-embedding-3-small'
if not {'E-01', 'E-02'} <= ALLOWED:
    raise SystemExit('waiting for the owner: rows E-01 and E-02 (decision 32)')
V0 = np.load(E2 + '/vectors-baseline.npy'); has = np.load(E2 + '/vectors-baseline-mask.npy')
if a.fake:
    V0 = np.stack([providers.fake_vec(c['content'], 64) for c in C.chunks]); has[:] = C.cur
cur_vec = {}
for i in np.where(has)[0]: cur_vec.setdefault(C.chunks[i]['content'], i)
need = [t for t in uniq if t not in cur_vec]
log('arm0: historical texts to embed', len(need))
HV = embed_all(name0, need, 'document', 'arm0', OUT + '/cache-arm0-hist.npz', V0.shape[1]) if need else np.zeros((0, V0.shape[1]), np.float32)
hpos = {t: k for k, t in enumerate(need)}
M0 = np.zeros((C.N, V0.shape[1]), np.float32)
for i, c in enumerate(C.chunks):
    t = c['content']; M0[i] = V0[cur_vec[t]] if t in cur_vec else HV[hpos[t]]
M0 /= np.linalg.norm(M0, axis=1, keepdims=True) + 1e-12
Q0 = embed_all(name0, QUERIES, 'query', 'arm0', OUT + '/cache-arm0-q.npz', V0.shape[1])
RANK['arm0'] = rank_dense(M0, Q0); del M0
results['arms'].append({'name': 'arm0 text-embedding-3-small (stored vectors)', 'key': 'arm0', 'paid': True, 'status': 'run'})

# ---- arm 1: BM25, Italian stemming ----
B = bm25.BM25([c['content'] for c in C.chunks])
R1 = {}
for it in items:
    s = B.scores(it['question']); s[~C.candidate_mask(it)] = -np.inf
    top = np.argpartition(-s, 100)[:100]; top = top[np.argsort(-s[top])]; R1[it['id']] = (top.tolist(), s[top].tolist())
RANK['arm1'] = R1; del B
results['arms'].append({'name': 'arm1 BM25 Italian stemming (local)', 'key': 'arm1', 'paid': False, 'status': 'run'})
results['arms'].append({'name': 'dlicari/distil-ita-legal-bert', 'key': 'ita-legal', 'paid': False, 'status': 'not run (dropped by G1-5)'})

# ---- candidates (whole candidate reserved against the cap before its first call) ----
for name in CAND_ORDER:
    row, prov, model, _, _ = providers.EMBED[name]
    key = 'cand:' + name
    if row not in ALLOWED:
        results['arms'].append({'name': name, 'key': key, 'paid': True, 'status': 'not run (owner decision 32)'}); continue
    est = int((TC[name]['docs'] + TC[name]['queries']) * 1.03) + 1000
    if not spend.can(prov, model, 'tokens', est) and not os.path.isfile(OUT + f'/cache-{name.replace("/", "_")}-docs.npz'):
        log(name, 'not run (cap): estimate', est, 'tokens'); results['arms'].append({'name': name, 'key': key, 'paid': True, 'status': 'not run (cap)'}); continue
    try:
        D = embed_all(name, uniq, 'document', key, OUT + f'/cache-{name.replace("/", "_")}-docs.npz', 1024)
        Q = embed_all(name, QUERIES, 'query', key, OUT + f'/cache-{name.replace("/", "_")}-q.npz', 1024)
    except CapRefused as e:
        log(name, 'not run (cap):', e); results['arms'].append({'name': name, 'key': key, 'paid': True, 'status': 'not run (cap)'}); continue
    except RuntimeError as e:
        log(name, 'error:', e); results['arms'].append({'name': name, 'key': key, 'paid': True, 'status': f'not run (provider error: {str(e)[:120]})'}); continue
    RANK[key] = rank_dense(D[chunk_u], Q); del D
    results['arms'].append({'name': name, 'key': key, 'paid': True, 'status': 'run'})

# ---- metrics ----
EV = {k: evaluate(R) for k, R in RANK.items()}
ref = EV['arm0'][0]
for k, (per, gr, top) in EV.items():
    results['metrics'][k] = summarize(per, top)
    if k != 'arm0': results['paired_vs_arm0'][k] = paired(per, ref)
cands = [k for k in RANK if k.startswith('cand:')]
best = max(cands, key=lambda k: (results['metrics'][k]['all']['Recall@10']['mean'], results['metrics'][k]['all']['unit@10']['mean'])) if cands else None
results['best_candidate'] = best
RANK['rrf:arm1+arm0'] = rrf(RANK['arm1'], RANK['arm0'])
results['arms'].append({'name': 'RRF arm1 + arm0', 'key': 'rrf:arm1+arm0', 'paid': False, 'status': 'run'})
if best:
    RANK['rrf:arm1+best'] = rrf(RANK['arm1'], RANK[best])
    results['arms'].append({'name': f'RRF arm1 + {best[5:]}', 'key': 'rrf:arm1+best', 'paid': False, 'status': 'run'})
for k in [x for x in RANK if x.startswith('rrf:')]:
    per, gr, top = evaluate(RANK[k]); EV[k] = (per, gr, top)
    results['metrics'][k] = summarize(per, top); results['paired_vs_arm0'][k] = paired(per, ref)
# G4-3 reading
results['G4-3'] = {}
for k in cands:
    p = results['paired_vs_arm0'][k]
    better = any(p['all'][m]['reading'] == 'shown better' for m in ('Recall@10', 'unit@10'))
    worse = [s for s, d in p.items() if s != 'all' and any(d.get(m, {}).get('reading') == 'shown worse' and d[m]['n'] >= 30 for m in ('Recall@10', 'doc@1', 'unit@10'))]
    results['G4-3'][k] = {'worth_a_database_profile': bool(better and not worse), 'shown_better_on': [m for m in ('Recall@10', 'unit@10') if p['all'][m]['reading'] == 'shown better'], 'shown_worse_slices_n30': worse}
# refusal from dense cosine of arm 0 (and RRF reported only)
results['spend_usd_list_price'] = round(spend.spent, 6)
json.dump(results, open(OUT + '/results.json', 'w'), indent=1)
with open(OUT + '/ranks.jsonl', 'w') as f:
    for it in items:
        f.write(json.dumps({'item_id': it['id'], 'answerable': it['answerable'], 'gold_rank': EV['arm0'][1].get(it['id'])}) + '\n')
with open(OUT + '/arm0-facts.jsonl', 'w') as f:
    for it in ans:
        res = RES[it['id']]
        f.write(json.dumps({'item_id': it['id'], 'type': tag(it, 'type'), 'wrong_version_in_top10': wrong_version_top10(RANK['arm0'][it['id']][0], res, C, it),
                            'norm_reference': tag(it, 'type') == 'norm_reference', 'quote_in_single_chunk': all(r['single'] for r in res)}) + '\n')
with open(OUT + '/rankings.jsonl', 'w') as f:
    for k, R in RANK.items():
        for iid, (order, sc) in R.items():
            f.write(json.dumps({'arm': k, 'item_id': iid, 'order': order, 'scores': [float(x) for x in sc]}) + '\n')
log('done; spend $%.4f' % spend.spent)
