"""Plan 10-07 exp3 (step OS-07-1): rerankers on the RRF pools of exp2 at K = 25 and 50. Cap $10.00 (G4-5)."""
import sys, os, json, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import providers, bm25

ap = argparse.ArgumentParser(); ap.add_argument('--cap', type=float, required=True)
ap.add_argument('--fake', action='store_true'); ap.add_argument('--out'); ap.add_argument('--exp2')
a = ap.parse_args()
OUT = a.out or E3; IN2 = a.exp2 or E2
if a.fake and not a.out: raise SystemExit('--fake needs --out (a scratch directory)')
if not a.fake and a.cap > 10.00: raise SystemExit('exp3 cap is $10.00 (G4-5)')
head = start(OUT, a.fake)
PR = prices(); ALLOWED = egress_allowed() if not a.fake else {'E-01', 'E-02', 'E-03', 'E-04', 'E-05'}
spend = Spend(a.cap, PR, OUT + '/usage.jsonl', a.fake)
log = lambda *x: print('[exp3]', *x, flush=True)
items = load_items(); C = Corpus(); ans = [it for it in items if it['answerable']]
RES = {it['id']: C.resolve(it) for it in ans}
r2 = json.load(open(IN2 + '/results.json'))
RANK = collections.defaultdict(dict)
for l in open(IN2 + '/rankings.jsonl'):
    o = json.loads(l); RANK[o['arm']][o['item_id']] = (o['order'], o['scores'])
POOLS = [p for p in ('rrf:arm1+arm0', 'rrf:arm1+best') if p in RANK]
dense_top = {iid: v[1][0] for iid, v in RANK['arm0'].items()}
import tokenizers
TK = tokenizers.Tokenizer.from_file(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tok-voyageai_voyage-4-large.json')); TK.no_truncation(); TK.no_padding()
ntok = lambda s: len(TK.encode(s).ids)

results = {'step': STEP, 'run_head': head, 'exp2_run_head': r2.get('run_head'), 'pools': {p: r2['arms'][[x['key'] for x in r2['arms']].index(p)]['name'] for p in POOLS},
           'arms': [], 'metrics': {}, 'paired_vs_pool': {}, 'latency_seconds': {}, 'note_k25': 'K=25 is the top 25 of the pool ordered by the scores of the K=50 call (pointwise scores; no second call)'}
SC = {}   # (reranker, pool) -> {item_id: scores over the top-50 pool}
LAT = collections.defaultdict(list)

def run_hosted(name):
    row, prov, model, _ = providers.RERANK[name]
    if row not in ALLOWED:
        return 'not run (owner decision 32)'
    if (prov, model, 'tokens') not in PR:
        return 'not run (no price line)'
    for pool in POOLS:
        cache = OUT + f'/scores-{name}-{pool.replace(":", "_").replace("+", "_")}.jsonl'
        got = {json.loads(l)['item_id']: json.loads(l)['scores'] for l in open(cache)} if os.path.isfile(cache) else {}
        for it in items:
            if it['id'] in got: continue
            order = RANK[pool][it['id']][0][:50]
            docs = [C.chunks[c]['content'] for c in order]
            q = it['question']
            est = int(sum(ntok(q) + ntok(d) for d in docs) * 1.10) + 64
            spend.reserve(prov, model, 'tokens', est)
            s, toks, sec = providers.rerank(name, q, docs, fake=a.fake)
            spend.record(prov, model, 'tokens', toks, 'rerank:' + name, {'pool': pool})
            LAT[name].append(sec); got[it['id']] = s
            with open(cache, 'a') as f: f.write(json.dumps({'item_id': it['id'], 'scores': s}) + '\n')
        SC[(name, pool)] = got
        log(name, pool, 'done', f'spent ${spend.spent:.4f}')
    return 'run'

for name in ['rerank-3', 'rerank-3-lite']:
    try:
        st = run_hosted(name)
    except CapRefused as e:
        log(name, e); st = 'not run (cap)'
    except RuntimeError as e:
        log(name, e); st = f'not run (provider error: {str(e)[:120]})'
    results['arms'].append({'name': f'Voyage {name}', 'key': name, 'paid': True, 'status': st})
results['arms'].append({'name': 'Cohere rerank-v5.0-pro', 'key': 'cohere', 'paid': True,
                        'status': 'not run (no Cohere key is reachable through the proxy of the session, and the vendor page shows no price for the model)'})
results['arms'].append({'name': 'Voyage rerank-2.5', 'key': 'rerank-2.5', 'paid': True, 'status': 'not run (optional arm R5, not added by the owner)'})
for pool in POOLS:
    got = {}
    for it in items:
        order = RANK[pool][it['id']][0][:50]
        import time as _t; t0 = _t.time()
        got[it['id']] = [float(x) for x in bm25.pool_bm25(it['question'], [C.chunks[c]['content'] for c in order])]
        LAT['local_bm25'].append(_t.time() - t0)
    SC[('local_bm25', pool)] = got
results['arms'].append({'name': 'local_bm25 (pool statistics)', 'key': 'local_bm25', 'paid': False, 'status': 'run'})

def rerank_order(pool, scores, iid, K):
    order = RANK[pool][iid][0][:50]
    s = scores[iid]
    top = sorted(range(min(K, len(order))), key=lambda k: -s[k])
    return [order[k] for k in top] + order[K:], max(s[:K]) if s[:K] else 0.0

def metrics_of(orders):
    per = {it['id']: item_metrics(orders[it['id']], RES[it['id']], C, it)[0] for it in ans}
    return per

def summ(per, top=None):
    tab = {}
    for it in ans:
        for s in slices(it):
            for k, v in per[it['id']].items():
                tab.setdefault(s, {}).setdefault(k, []).append(v)
    out = {s: {k: {'mean': float(np.mean(v)), 'n': len(v)} for k, v in d.items()} for s, d in tab.items()}
    if top is not None:
        pos = [top[it['id']] for it in items if it['answerable']]; neg = [top[it['id']] for it in items if not it['answerable']]
        out['refusal'] = {'auroc': auroc(pos, neg), 'false_refusal_at_fa5': fr_at_fa(pos, neg)}
    return out

def paired(per, ref):
    out = {}
    for s in ['all'] + sorted({x for it in ans for x in slices(it)} - {'all'}):
        ids = [it['id'] for it in ans if s in slices(it)]
        for k in ['Recall@10', 'MRR', 'nDCG@10', 'doc@1', 'unit@10', 'version@1']:
            d = [per[i][k] - ref[i][k] for i in ids if k in per[i] and k in ref[i]]
            if d:
                ci = bootstrap_ci(d); out.setdefault(s, {})[k] = {'diff': ci[0], 'lo': ci[1], 'hi': ci[2], 'reading': reading(ci), 'n': len(d)}
    return out

pos = [dense_top[it['id']] for it in items if it['answerable']]; neg = [dense_top[it['id']] for it in items if not it['answerable']]
results['refusal_dense_cosine_arm0'] = {'auroc': auroc(pos, neg), 'false_refusal_at_fa5': fr_at_fa(pos, neg)}
for pool in POOLS:
    base = metrics_of({iid: RANK[pool][iid][0] for iid in RANK[pool]})
    rtop = {iid: RANK[pool][iid][1][0] for iid in RANK[pool]}
    results['metrics'][pool] = summ(base, rtop)   # RRF score: AUROC reported only (G4-6)
    for (name, p), scores in SC.items():
        if p != pool: continue
        for K in (25, 50):
            ro = {}; top = {}
            for it in items:
                ro[it['id']], top[it['id']] = rerank_order(pool, scores, it['id'], K)
            per = metrics_of(ro); key = f'{name}@{pool}@K{K}'
            results['metrics'][key] = summ(per, top); results['paired_vs_pool'][key] = paired(per, base)
for name, v in LAT.items():
    results['latency_seconds'][name] = {'p50': float(np.percentile(v, 50)), 'p95': float(np.percentile(v, 95)), 'calls': len(v)}
results['spend_usd_list_price'] = round(spend.spent, 6)
if not os.path.isfile(OUT + '/usage.jsonl'):
    open(OUT + '/usage.jsonl', 'w').close()
json.dump(results, open(OUT + '/results.json', 'w'), indent=1)
log('done; spend $%.4f' % spend.spent)
