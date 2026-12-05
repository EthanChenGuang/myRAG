"""Plan 11-07, cap `exp3`, step OS-07-1: the admitted rerankers of rule G1-8 on the RRF pool of arm 1 and arm 0
(written by exp2.py), at K 25 and 50, against the pool (rule G4-5). Every path comes from an argument; it imports the
shared helpers of exp2.py from its own directory.

<venv>/bin/python -I exp3.py <count|run> --chunks .. --vectors .. --docmap .. --manifest .. --items .. --priv <exp3 dir>
    --exp2-priv <exp2 dir> --record .. --prices .. --preflight-dir .. --repo .. --exp1-record .. [--cap 5.00] [--skip-host HOST]...

count  upper bound of the rerank tokens for the estimate (every DEV item, its question times 50 plus the 50 largest
       chunks by the reranker's tokenizer; no call)
run    refuses to start unless the saved preflight of OS-07-1 ends with `ok preflight`; one call per DEV item on its
       top 50; the K 25 reading uses the same scores. Requests carry a placeholder credential the proxy replaces.
"""
import argparse, importlib.util, json, math, os, re, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('exp2_shared', os.path.join(HERE, 'exp2.py'))
E = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(E)

POOL_K = 50
KS = (25, 50)
RERANK = {'rerank-3': ('E-04', 'Voyage', 'rerank-3', 'tokens', 'api.voyageai.com'),
          'rerank-v5.0-pro': ('E-05', 'Cohere', 'rerank-v5.0-pro', 'searches', 'api.cohere.com')}
FAR_MAX = 0.05
A = None


def args():
    p = argparse.ArgumentParser()
    p.add_argument('command')
    for name in ('--chunks', '--vectors', '--docmap', '--manifest', '--items', '--priv', '--exp2-priv', '--record', '--prices',
                 '--preflight-dir', '--repo', '--exp1-record'):
        p.add_argument(name, required=True)
    p.add_argument('--cap', type=float, default=5.00)
    p.add_argument('--skip-host', action='append', default=[])
    p.add_argument('--dry', action='store_true')
    return p.parse_args()


def P(name):
    return os.path.join(A.priv, name)


def X(name):
    return os.path.join(A.exp2_priv, name)


def share_E():
    """exp2's helpers read their own globals: hand them this run's paths (the prices, the record, the usage file)."""
    E.A = argparse.Namespace(chunks=A.chunks, vectors=A.vectors, docmap=A.docmap, manifest=A.manifest, items=A.items,
                             priv=A.exp2_priv, record=A.record, prices=A.prices, preflight_dir=A.preflight_dir, repo=A.repo,
                             exp1_record=A.exp1_record, cap=A.cap, skip_host=A.skip_host, dry=A.dry)


def cap_not_approved():
    return re.search(r'^exp3: not run \(cap not approved\)\s*$', E.record_text(), re.M) is not None


def reranker_state():
    t = E.prices()
    st = {}
    for name, (row, provider, model, unit, host) in RERANK.items():
        if cap_not_approved():
            st[name] = 'not run (cap not approved)'
        elif not E.allowed(row):
            st[name] = 'not run (owner decision 11)'
        elif (provider, model, unit) not in t:
            st[name] = 'not run (no price line)'
        elif host in A.skip_host:
            st[name] = 'not run (host not reachable)'
        else:
            st[name] = 'to run'
    return st


def cmd_count():
    items = E.load_dev(A.items)
    tt = json.load(open(X('chunk-tokens.json')))
    largest = sum(sorted(tt['rerank-3'])[-POOL_K:])
    q = E.tok_counts('rerank-3', [it['question'] for it in items])
    total = sum(x * POOL_K + largest for x in q)
    st = reranker_state()
    res = {'rerank-3': {'provider': 'Voyage', 'model': 'rerank-3', 'unit': 'tokens', 'calls': len(items), 'probe_tokens': 10,
                        'total': total + 10 if st['rerank-3'] == 'to run' else 0,
                        'bound': 'per DEV item: question tokens x 50 + the 50 largest usable chunks (rerank-2 tokenizer)'},
           'rerank-v5.0-pro': {'provider': 'Cohere', 'model': 'rerank-v5.0-pro', 'unit': 'searches', 'calls': len(items),
                               'total': 0, 'status_before_run': st['rerank-v5.0-pro']},
           'status_before_run': st}
    t = E.prices()
    res['estimate_exp3_usd'] = round(sum(r['total'] * t[(r['provider'], r['model'], r['unit'])][1]
                                         for k, r in res.items() if isinstance(r, dict) and r.get('total')), 6)
    json.dump(res, open(P('count-exp3.json'), 'w'), indent=1)
    print(json.dumps(res, indent=1))


def rerank_request(name, query, docs):
    row, provider, model, unit, host = RERANK[name]
    if provider == 'Voyage':
        r = E.post('https://api.voyageai.com/v1/rerank', {'model': model, 'query': query, 'documents': docs, 'truncation': True})
        return {d['index']: d['relevance_score'] for d in r['data']}, r['usage']['total_tokens']
    r = E.post('https://api.cohere.com/v2/rerank', {'model': model, 'query': query, 'documents': docs})
    return {d['index']: d['relevance_score'] for d in r['results']}, 1


def rerank_call(name, query, docs, budget, est):
    row, provider, model, unit, host = RERANK[name]
    if not E.allowed(row):
        raise PermissionError(f'vendor row {row} is not allowed')
    if A.dry:
        import random
        rnd = random.Random(hash((name, query[:30])))
        return {k: rnd.random() for k in range(len(docs))}, 0.0
    reserved = budget.reserve([((provider, model, unit), est)])
    t0 = time.monotonic()
    try:
        sc, q = rerank_request(name, query, docs)
    except BaseException:
        budget.release(reserved)
        raise
    lat = time.monotonic() - t0
    budget.settle(reserved, provider, model, unit, q, {'arm': name})
    return sc, lat


def frr_at_far(pos, neg):
    """False-refusal rate at a false-answer rate of at most 5%: answer when the score is above t, where t is chosen so
    that at most 5% of the no-answer items are answered."""
    if not pos or not neg:
        return None
    ns = sorted(neg, reverse=True)
    k = int(math.floor(FAR_MAX * len(ns)))
    t = ns[k] if k < len(ns) else -math.inf
    far = sum(1 for n in neg if n > t) / len(neg)
    return {'threshold_rank': k, 'false_answer_rate': far, 'false_refusal_rate': sum(1 for p in pos if p <= t) / len(pos),
            'n_answerable': len(pos), 'n_no_answer': len(neg)}


def refusal_block(score, items):
    out = {}
    for code in ('all',) + E.LANGS:
        pos = [score[it['id']] for it in items if it['answerable'] and (code == 'all' or it['_qlang'] == code) and score.get(it['id']) is not None]
        neg = [score[it['id']] for it in items if not it['answerable'] and (code == 'all' or it['_qlang'] == code) and score.get(it['id']) is not None]
        au = (sum((p > n) + 0.5 * (p == n) for p in pos for n in neg) / (len(pos) * len(neg))) if pos and neg else None
        out[code] = {'auroc': au, 'frr_at_far_5': frr_at_far(pos, neg), 'n_no_answer': len(neg)}
    return out


def pct(v, q):
    if not v:
        return None
    v = sorted(v)
    return v[min(len(v) - 1, max(0, int(math.ceil(q / 100 * len(v))) - 1))]


def cmd_run():
    np = E.np_()
    if A.dry and os.path.exists(P('usage.jsonl')):
        sys.exit('refused: --dry on a directory that holds a usage file')
    if not A.dry:
        E.need_preflight()
    open(P('run-head.txt'), 'w').write(subprocess.check_output(['git', '-C', A.repo, 'rev-parse', 'HEAD'], text=True))
    items = E.load_dev(A.items)
    chunks = E.jl_read(A.chunks)
    at = {c['id']: i for i, c in enumerate(chunks)}
    doc_of = [c['document_id'] for c in chunks]
    gold = {r['item_id']: r for r in E.jl_read(X('gold.jsonl'))}
    pool = json.load(open(X('pool.json')))
    dense_top = {r['item_id']: r['scores'][0] for r in E.jl_read(X('top-arm0.jsonl'))}
    ans_sizes = E.sizes(items)
    cols = sorted({at[c] for ids in pool.values() for c in ids})
    colpos = {g: k for k, g in enumerate(cols)}
    pool_idx = np.asarray([[colpos[at[c]] for c in pool[it['id']]] for it in items])
    pool_rows = E.per_item(pool_idx, items, cols, gold, doc_of)
    st = reranker_state()
    budget = E.Budget(A.cap, P('usage.jsonl'))
    status, rows, refusal, latency, notes = {}, {}, {}, {}, {}
    admitted = [n for n, s in st.items() if s == 'to run']
    for name in RERANK:
        if st[name] != 'to run':
            for k in KS:
                status[f'{name}@{k}'] = st[name]
    probed = {}
    for name in admitted:
        row, provider, model, unit, host = RERANK[name]
        if not A.dry and host not in probed:
            try:
                rerank_call(name, E.PROBE_WORD, [E.PROBE_WORD], budget, 16)
                probed[host] = 'ok'
            except E.HostDown as e:
                probed[host] = f'HTTP {e.args[0]}'
            json.dump(probed, open(P('hosts.json'), 'w'), indent=1)
            if probed[host] != 'ok':
                sys.exit(f'waiting for the owner: OS-07-1 (host {host} not reached through the proxy, {probed[host]})')
        out_path = P(f'rerank-{name}.jsonl')
        done = {r['item_id']: r for r in E.jl_read(out_path)}
        capped = False
        for it in items:
            if it['id'] in done:
                continue
            ids = pool[it['id']]
            docs = [chunks[at[c]]['content'] for c in ids]
            est = int(math.ceil((E.tok_counts('rerank-3', [it['question']])[0] * len(ids) + sum(E.tok_counts('rerank-3', docs))) * 1.02)) + 8
            try:
                sc, lat = rerank_call(name, it['question'], docs, budget, est)
            except E.Capped as e:
                notes[name] = str(e); capped = True; break
            r = {'item_id': it['id'], 'scores': [sc.get(k) for k in range(len(ids))], 'latency_s': lat}
            with open(out_path, 'a', encoding='utf-8') as f:
                f.write(json.dumps(r) + '\n')
            done[it['id']] = r
        if capped:
            for k in KS:
                status[f'{name}@{k}'] = 'not run (cap)'
            continue
        latency[name] = {'calls': len(done), 'p50_s': pct([r['latency_s'] for r in done.values()], 50),
                         'p95_s': pct([r['latency_s'] for r in done.values()], 95)}
        for k in KS:
            idx, top = [], {}
            for qi, it in enumerate(items):
                s = [(-1e9 if x is None else x) for x in done[it['id']]['scores']]
                head = sorted(range(k), key=lambda j: (-s[j], j))
                order = head + list(range(k, POOL_K))
                idx.append([pool_idx[qi][j] for j in order])
                top[it['id']] = max(s[:k])
            rows[f'{name}@{k}'] = E.per_item(np.asarray(idx), items, cols, gold, doc_of)
            refusal[f'{name}@{k}'] = refusal_block(top, items)
            status[f'{name}@{k}'] = 'run'
    refusal['dense cosine (arm 0 top-1)'] = refusal_block(dense_top, items)
    arms = [{'name': 'rrf-pool', 'kind': 'rerank', 'paid': False, 'status': 'run', 'sets': E.summarise(pool_rows)}]
    for name in RERANK:
        for k in KS:
            n = f'{name}@{k}'
            e = {'name': n, 'kind': 'rerank', 'paid': True, 'status': status[n]}
            if status[n] == 'run':
                e['sets'] = E.summarise(rows[n], pool_rows)
            if name in notes:
                e['note'] = notes[name]
            arms.append(e)
    res = {'reference': 'rrf-pool', 'sets': ans_sizes, 'arms': arms, 'pool_k': POOL_K,
           'bootstrap': {'resamples': 10000, 'seed': E.SEED}, 'dry': bool(A.dry),
           'exp3': 'run' if admitted else ('not run (cap not approved)' if cap_not_approved() else 'not run (no admitted reranker)')}
    json.dump(res, open(P('results.json'), 'w'), indent=1)
    tables = {'arms': {'rrf-pool': E.slices(pool_rows)}, 'refusal': refusal, 'latency': latency}
    for n, r in rows.items():
        tables['arms'][n] = E.slices(r)
    json.dump(tables, open(P('tables.json'), 'w'), indent=1)
    print(f'OS-07-1 exp3 spent ${budget.base:.4f} in all (usage file)', json.dumps(status))


if __name__ == '__main__':
    A = args()
    os.makedirs(A.priv, exist_ok=True)
    share_E()
    {'count': cmd_count, 'run': cmd_run}.get(A.command, lambda: sys.exit('unknown subcommand'))()
