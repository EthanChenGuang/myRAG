"""Plan 11-17, cap `xling-estimate`, step OS-17-1: what query translation would be worth on the finance site if the
share rule could fire, measured in memory over the read-only export of organisation R and the registered DEV index.
Not the product path. Every path comes from an argument; it imports the shared helpers of exp2.py from its own directory.

<venv>/bin/python -I xling.py <count|run|floor> --chunks .. --vectors .. --docmap .. --manifest .. --items <DEV half>
    --priv <xling dir> --record .. --prices .. --preflight-dir .. --repo .. --exp1-record .. --packs .. --prompt ..
    --exp2-priv <plan 11-07 exp2 dir> --ranks-11-07 .. [--cap 3.00] [--skip-host HOST]... [--workers 6]

count  the token counts of the estimate of step OS-17-1 (no call)
run    refuses to start unless the saved preflight of OS-17-1 ends with `ok preflight`. Translations of every DEV question
       into the two other languages on the direct Anthropic API (claude-haiku-5-5, plain requests, key from the
       repository's guard only), then the arms on index A (every chunk of R with a stored vector) and index B (the
       registered DEV index, embedded again with voyage-4-large). A token counter refuses the call that would cross
       the cap; one usage line per returned call.
floor  the floor estimate of rule G9-5 (no call): per item the larger of the top-1 cosine of the question and of its
       kept translations on index A, refused when not above 0.65; report only.

Requests to the embedding hosts carry a placeholder credential the proxy replaces. The one key read is the Anthropic key,
taken from MYRAG_EVAL_ANTHROPIC_KEY by eval/src/rag_eval/golden_review/credentials.py of --repo, held in memory only.
No text of a question, a translation or a chunk is printed; private files stay under --priv.
"""
import argparse, hashlib, importlib.util, json, math, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('exp2_shared', os.path.join(HERE, 'exp2.py'))
E = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(E)

STEP = 'OS-17-1'
CAP_USD = 3.00
QMODEL = 'claude-haiku-5-5'
ANTHROPIC_BASE = 'https://api.anthropic.com'
MAX_TOKENS = 1024
LANG_NAME = {'zh': 'Simplified Chinese', 'en': 'English', 'it': 'Italian'}
VOYAGE = 'voyage-4-large'
QUERY_BOUND = 200            # planning bound of embedding tokens per translation text (estimate only)
A = None


def args():
    p = argparse.ArgumentParser()
    p.add_argument('command')
    for name in ('--chunks', '--vectors', '--docmap', '--manifest', '--items', '--priv', '--record', '--prices',
                 '--preflight-dir', '--repo', '--exp1-record', '--packs', '--prompt', '--exp2-priv', '--ranks-11-07'):
        p.add_argument(name, required=True)
    p.add_argument('--cap', type=float, default=CAP_USD)
    p.add_argument('--skip-host', action='append', default=[])
    p.add_argument('--workers', type=int, default=6)
    return p.parse_args()


def P(name):
    return os.path.join(A.priv, name)


def share_E():
    E.A = argparse.Namespace(chunks=A.chunks, vectors=A.vectors, docmap=A.docmap, manifest=A.manifest, items=A.items,
                             priv=A.priv, record=A.record, prices=A.prices, preflight_dir=A.preflight_dir, repo=A.repo,
                             exp1_record=A.exp1_record, cap=A.cap, skip_host=A.skip_host, dry=False)
    E.STEP = STEP


# ---------------------------------------------------------------- prompt, language check
def prompt_text():
    return open(A.prompt, encoding='utf-8').read()


def system_for(code):
    return prompt_text().replace('{language}', LANG_NAME[code])


_packs = None


def packs():
    global _packs
    if _packs is None:
        d = json.load(open(A.packs, encoding='utf-8'))
        _packs = {p['code']: p for p in d['packs'] if p.get('code') in E.LANGS}
    return _packs


HAN = re.compile(r'[㐀-鿿豈-﫿]')
LATIN = re.compile(r'[A-Za-zÀ-ɏ]')


def language_ok(text, code):
    """The language check of exp1.py (plan 11-03), unchanged."""
    han, lat = len(HAN.findall(text)), len(LATIN.findall(text))
    if code == 'zh':
        return han >= 4 and han >= lat
    if han > 0.1 * max(lat, 1) or lat < 8:
        return False
    words = re.findall(r"[a-zà-ÿ']+", text.lower())
    det = {c: set(packs()[c]['stopwords']['detection']) for c in ('en', 'it')}
    hits = {c: sum(1 for w in words if w in det[c] or w.split("'")[0] + "'" in det[c]) for c in ('en', 'it')}
    other = 'it' if code == 'en' else 'en'
    return hits[code] >= 1 and hits[code] > hits[other]


def digits_kept(question, text):
    have = re.findall(r'[0-9]+', text)
    return all(run in have for run in re.findall(r'[0-9]+', question))


def jobs(items):
    return [(it['id'], code) for it in items for code in E.LANGS if code != it['_qlang']]


# ---------------------------------------------------------------- count (no call)
def cmd_count():
    share_E()
    items = E.load_dev(A.items)
    js = jobs(items)
    by_id = {it['id']: it for it in items}
    a_in = sum(2 * E.ntok(system_for(code) + by_id[i]['question']) + 8 for i, code in js)
    a_out = MAX_TOKENS * len(js)
    probe_in, probe_out = 2 * E.ntok(system_for('en') + 'test') + 8, 16
    te_q = sum(E.tok_counts(E.REFERENCE, [it['question'] for it in items]))
    c07 = json.load(open(os.path.join(A.exp2_priv, 'count-exp2.json')))['arms'][VOYAGE]
    v_index = int(c07['index_tokens'])
    v_q = int(c07['question_tokens'])
    res = {'translations': len(js), 'anthropic': {'input_tokens': a_in + probe_in, 'output_tokens': a_out + probe_out},
           'openai/text-embedding-3-small': {'tokens': te_q + QUERY_BOUND * len(js) + 2},
           VOYAGE: {'tokens': v_index + v_q + QUERY_BOUND * len(js) + 2},
           'sources': {'voyage_index_tokens': 'count-exp2.json of plan 11-07 (same DEV index, byte for byte)',
                       'query_bound_per_translation': QUERY_BOUND, 'anthropic_input': '2 x cl100k_base of system + question + 8, as the reservation counts'}}
    t = E.prices()
    lines = [('Anthropic', QMODEL, 'input_tokens', res['anthropic']['input_tokens']),
             ('Anthropic', QMODEL, 'output_tokens', res['anthropic']['output_tokens']),
             ('OpenAI', 'openai/text-embedding-3-small', 'tokens', res['openai/text-embedding-3-small']['tokens']),
             ('Voyage', VOYAGE, 'tokens', res[VOYAGE]['tokens'])]
    total = sum(q * t[(p, m, u)][1] for p, m, u, q in lines)
    res['estimate_usd'] = total
    json.dump(res, open(P('count-xling.json'), 'w'), indent=1)
    for p, m, u, q in lines:
        print(f'estimate {STEP} {p} {m} {u}: {q}')
    print(f'estimate total {STEP}: ${math.ceil(total * 100 - 1e-9) / 100:.2f}')


# ---------------------------------------------------------------- Anthropic route (rule V-16)
_client = None


def anthropic_client():
    global _client
    if _client is None:
        path = os.path.join(A.repo, 'eval', 'src', 'rag_eval', 'golden_review', 'credentials.py')
        spec = importlib.util.spec_from_file_location('myrag_eval_credentials', path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        try:
            key = mod.resolve_anthropic_key()
        except Exception as e:
            raise SystemExit(f'waiting for the owner: OS-17-1 (Anthropic route: {type(e).__name__})')
        import anthropic
        _client = anthropic.Anthropic(api_key=key, base_url=ANTHROPIC_BASE, max_retries=0)
        del key
    return _client


def claude_call(system, user, max_tokens, budget):
    """One plain request (no temperature, no thinking field); at most two retries; every returned call writes its usage."""
    if not E.allowed('E-06'):
        raise PermissionError('row E-06 is not allowed')
    est_in = 2 * E.ntok(system + user) + 8
    last = None
    for wait in (0, 2, 4):
        if wait:
            time.sleep(wait)
        reserved = budget.reserve([(('Anthropic', QMODEL, 'input_tokens'), est_in), (('Anthropic', QMODEL, 'output_tokens'), max_tokens)])
        try:
            r = anthropic_client().messages.create(model=QMODEL, max_tokens=max_tokens, system=system,
                                                   messages=[{'role': 'user', 'content': user}])
        except Exception as e:
            budget.release(reserved)
            status = getattr(e, 'status_code', None)
            last = f'{type(e).__name__} HTTP {status}'
            if status == 402:
                raise SystemExit('HTTP 402 from Anthropic: stop')
            if status in (400, 401, 403, 404):
                break
            continue
        u = r.usage
        budget.settle(reserved, 'Anthropic', QMODEL, 'input_tokens', getattr(u, 'input_tokens', None), {'kind': 'translation'})
        budget.settle(0.0, 'Anthropic', QMODEL, 'output_tokens', getattr(u, 'output_tokens', None), {'kind': 'translation'})
        text = ''.join(getattr(b, 'text', '') for b in r.content if getattr(b, 'type', '') == 'text')
        return r.stop_reason, text
    raise RuntimeError(last)


def translate_all(items, budget):
    """Every DEV question into the two other languages. Private text file; the record-safe file holds no text."""
    by_id = {it['id']: it for it in items}
    done = {}
    if os.path.exists(P('translations-text.jsonl')):
        for r in E.jl_read(P('translations-text.jsonl')):
            done[(r['item_id'], r['target'])] = r
    todo = [j for j in jobs(items) if j not in done]

    def one(job):
        item_id, code = job
        q = by_id[item_id]['question']
        try:
            stop, text = claude_call(system_for(code), q, MAX_TOKENS, budget)
        except E.Capped:
            return {'item_id': item_id, 'target': code, 'kept': False, 'reason': 'cap', 'text': None}
        except RuntimeError as e:
            return {'item_id': item_id, 'target': code, 'kept': False, 'reason': 'error', 'text': None}
        if stop == 'refusal':
            return {'item_id': item_id, 'target': code, 'kept': False, 'reason': 'refusal', 'text': None}
        if stop == 'max_tokens':
            return {'item_id': item_id, 'target': code, 'kept': False, 'reason': 'cut', 'text': None}
        t = text.strip()
        if not t:
            return {'item_id': item_id, 'target': code, 'kept': False, 'reason': 'empty', 'text': None}
        if not language_ok(t, code):
            return {'item_id': item_id, 'target': code, 'kept': False, 'reason': 'language', 'text': None}
        if not digits_kept(q, t):
            return {'item_id': item_id, 'target': code, 'kept': False, 'reason': 'digits', 'text': None}
        return {'item_id': item_id, 'target': code, 'kept': True, 'reason': None, 'text': t}

    with ThreadPoolExecutor(max_workers=A.workers) as pool:
        with open(P('translations-text.jsonl'), 'a', encoding='utf-8') as f:
            for n, r in enumerate(pool.map(one, todo), 1):
                if r['reason'] in ('cap', 'error'):
                    done[(r['item_id'], r['target'])] = r
                    continue
                f.write(json.dumps(r, ensure_ascii=False) + '\n'); f.flush()
                done[(r['item_id'], r['target'])] = r
                if n % 50 == 0:
                    print(f'translations {n}/{len(todo)} spent ${budget.base:.4f}', flush=True)
    rows = [done[j] for j in jobs(items)]
    E.jl_write(P('translations.jsonl'), [{k: r[k] for k in ('item_id', 'target', 'kept', 'reason')} for r in rows])
    return rows


def provider_check(budget):
    stop, text = claude_call(system_for('en'), 'test', 16, budget)
    return 'ok' if stop in ('end_turn', 'max_tokens', 'stop_sequence') else f'stop {stop}'


# ---------------------------------------------------------------- fusion helpers
def rrf_many(lists, k=60, top=100):
    s = {}
    for ranked in lists:
        for r, i in enumerate(ranked[:top]):
            s[int(i)] = s.get(int(i), 0) + 1 / (k + r + 1)
    o = sorted(s, key=lambda i: (-s[i], i))[:top]
    return o + [o[-1]] * (top - len(o))


def per_query_lists(items, base_idx, trans_idx, trans_of, mode):
    """mode: all (question + every kept translation), zh (as all for Chinese questions, the question alone otherwise),
    oracle (question + its kept translation into the evidence language)."""
    np = E.np_()
    out = []
    for qi, it in enumerate(items):
        lists = [base_idx[qi]]
        if mode == 'all' or (mode == 'zh' and it['_qlang'] == 'zh'):
            lists += [trans_idx[k] for k in trans_of.get(it['id'], {}).values()]
        elif mode == 'oracle':
            ev = it.get('evidence_language') or it['_qlang']
            if ev != it['_qlang'] and ev in trans_of.get(it['id'], {}):
                lists.append(trans_idx[trans_of[it['id']][ev]])
        out.append(list(lists[0][:100]) if len(lists) == 1 else rrf_many(lists))
    return np.asarray(out)


def gold_ranks(per_rows):
    return {r['id']: r['gold_rank'] for r in per_rows}


# ---------------------------------------------------------------- run
def need_preflight():
    p = os.path.join(A.preflight_dir, f'preflight-{STEP}.txt')
    lines = [l.strip() for l in open(p).read().splitlines() if l.strip()] if os.path.exists(p) else []
    if not lines or lines[-1] != 'ok preflight' or any(l.startswith('FAIL') for l in lines):
        sys.exit(f'refused: {p} does not end with "ok preflight"')


def arm_entry(name, kind, status, rows=None, ref_rows=None, report_only=False, index=None, paid=True):
    e = {'name': name, 'kind': kind, 'paid': paid, 'status': status, 'report_only': report_only}
    if status == 'run':
        e['sets'] = E.summarise(rows, ref_rows)
        e['index'] = index
    return e


def cmd_run():
    np = E.np_()
    share_E()
    need_preflight()
    open(P('run-head.txt'), 'w').write(subprocess.check_output(['git', '-C', A.repo, 'rev-parse', 'HEAD'], text=True))
    items = E.load_dev(A.items)
    chunks, V, has = E.load_chunks()
    dm = E.docmap()
    gold = E.gold_of(items, chunks, dm)
    doc_of = [c['document_id'] for c in chunks]
    usable = [i for i in range(len(chunks)) if has[i]]
    index = E.index_positions(chunks)
    budget = E.Budget(A.cap, P('usage.jsonl'))
    probes = json.load(open(P('hosts.json'))) if os.path.exists(P('hosts.json')) else {}
    for row in ('E-01', 'E-02', 'E-06'):
        if not E.allowed(row):
            sys.exit(f'cross-lingual estimate: not run (owner decision 11) [{row}]')

    # host checks before the first paid call of each host
    if probes.get('api.anthropic.com') != 'ok':
        probes['api.anthropic.com'] = provider_check(budget)
        json.dump(probes, open(P('hosts.json'), 'w'), indent=1)
        if probes['api.anthropic.com'] != 'ok':
            sys.exit(f'waiting for the owner: OS-17-1 (Anthropic route: provider check {probes["api.anthropic.com"]})')
    h = E.probe_host('openrouter', E.REFERENCE, budget, probes)
    if h != 'ok':
        sys.exit(f'waiting for the owner: OS-17-1 (host openrouter.ai not reached through the proxy, {h})')

    trs = translate_all(items, budget)
    kept = [r for r in trs if r['kept']]
    trans_texts = [r['text'] for r in kept]
    trans_items = [{'question': r['text'], '_qlang': r['target']} for r in kept]
    trans_of = {}
    for k, r in enumerate(kept):
        trans_of.setdefault(r['item_id'], {})[r['target']] = k

    # index A: arm 0 again from the stored vectors, the translations embedded on the product's route
    Q0 = E.dense_vectors(E.REFERENCE, [it['question'] for it in items], 'query', budget, 'questions')
    QT = E.dense_vectors(E.REFERENCE, trans_texts, 'query', budget, 'translations') if trans_texts else np.zeros((0, Q0.shape[1]), np.float32)
    D0 = E.unit_norm(np.asarray(V[usable], dtype=np.float32))
    S0 = Q0 @ D0.T
    i0, t0 = E.rank(S0)
    ST = QT @ D0.T if len(QT) else np.zeros((0, len(usable)), np.float32)
    iT, tT = E.rank(ST) if len(QT) else (np.zeros((0, 100), int), np.zeros((0, 100), np.float32))
    del S0, ST
    per = {}
    per[E.REFERENCE] = E.per_item(i0, items, usable, gold, doc_of)
    saved = {r['item_id']: r.get('gold_rank') for r in E.jl_read(A.ranks_11_07)}
    mine = {it['id']: None for it in items}
    mine.update(gold_ranks(per[E.REFERENCE]))
    E.jl_write(P('parity.jsonl'), [{'item_id': i, 'equal': mine[i] == saved.get(i)} for i in mine])
    parity = sum(1 for i in mine if mine[i] == saved.get(i))
    print(f'arm-0 gold ranks equal to plan 11-07: {parity}', flush=True)
    if parity < 350:
        sys.exit('plan 11-17 stopped: arm-0 parity')
    floor_rows = []
    for qi, it in enumerate(items):
        tops = [float(tT[k, 0]) for k in trans_of.get(it['id'], {}).values()]
        zh_tops = tops if it['_qlang'] == 'zh' else []
        floor_rows.append({'item_id': it['id'], 'answerable': it['answerable'], 'cell': it['_cell'], 'q_top1': float(t0[qi, 0]),
                           'trans_top1_max': max(tops) if tops else None, 'trans_top1_max_zh': max(zh_tops) if zh_tops else None})
    E.jl_write(P('floor-inputs.jsonl'), floor_rows)

    texts = [chunks[i]['content'] for i in usable]; langs = [chunks[i]['language'] for i in usable]
    bm = E.BM25(texts, langs, False)
    bq = E.rank(bm.scores(items))[0]
    bt = E.rank(bm.scores(trans_items))[0] if trans_items else np.zeros((0, 100), int)
    del bm
    per['bm25-base'] = E.per_item(bq, items, usable, gold, doc_of)
    fa, _ = E.rrf(bq, i0)
    per['rrf-bm25+' + E.REFERENCE] = E.per_item(fa, items, usable, gold, doc_of)
    qd = per_query_lists(items, i0, iT, trans_of, 'all')
    per['qt-dense'] = E.per_item(qd, items, usable, gold, doc_of)
    per['qt-dense-zh'] = E.per_item(per_query_lists(items, i0, iT, trans_of, 'zh'), items, usable, gold, doc_of)
    per['qt-dense-oracle'] = E.per_item(per_query_lists(items, i0, iT, trans_of, 'oracle'), items, usable, gold, doc_of)
    qb = per_query_lists(items, bq, bt, trans_of, 'all')
    per['qt-bm25'] = E.per_item(qb, items, usable, gold, doc_of)
    qf, _ = E.rrf(qb, qd)
    per['qt-rrf-bm25+dense'] = E.per_item(qf, items, usable, gold, doc_of)
    del qd, qb, qf, fa, D0

    # index B: the registered DEV index embedded again with voyage-4-large
    status_b = 'run'
    hb = E.probe_host('voyage', VOYAGE, budget, probes)
    if hb == 'skipped':
        status_b = 'not run (host not reachable)'
    elif hb != 'ok':
        sys.exit(f'waiting for the owner: OS-17-1 (host api.voyageai.com not reached through the proxy, {hb})')
    if status_b == 'run' and not E.allowed('E-04'):
        status_b = 'not run (owner decision 11)'
    if status_b == 'run':
        try:
            DB = E.dense_vectors(VOYAGE, [chunks[g]['content'] for g in index], 'document', budget, 'index')
            QB = E.dense_vectors(VOYAGE, [it['question'] for it in items], 'query', budget, 'questions')
            TB = E.dense_vectors(VOYAGE, trans_texts, 'query', budget, 'translations') if trans_texts else np.zeros((0, DB.shape[1]), np.float32)
        except E.Capped:
            status_b = 'not run (cap)'
    if status_b == 'run':
        np.save(P('voyage-index-f16.npy'), DB.astype(np.float16))
        iB = E.rank(QB @ DB.T)[0]
        iBT = E.rank(TB @ DB.T)[0] if len(TB) else np.zeros((0, 100), int)
        bmB = E.BM25([chunks[g]['content'] for g in index], [chunks[g]['language'] for g in index], False)
        bqB = E.rank(bmB.scores(items))[0]
        btB = E.rank(bmB.scores(trans_items))[0] if trans_items else np.zeros((0, 100), int)
        del bmB
        per[VOYAGE] = E.per_item(iB, items, index, gold, doc_of)
        fB, _ = E.rrf(bqB, iB)
        per['rrf-bm25+' + VOYAGE] = E.per_item(fB, items, index, gold, doc_of)
        qdB = per_query_lists(items, iB, iBT, trans_of, 'all')
        per['qt-dense@' + VOYAGE] = E.per_item(qdB, items, index, gold, doc_of)
        per['qt-dense-zh@' + VOYAGE] = E.per_item(per_query_lists(items, iB, iBT, trans_of, 'zh'), items, index, gold, doc_of)
        per['qt-dense-oracle@' + VOYAGE] = E.per_item(per_query_lists(items, iB, iBT, trans_of, 'oracle'), items, index, gold, doc_of)
        qbB = per_query_lists(items, bqB, btB, trans_of, 'all')
        qfB, _ = E.rrf(qbB, qdB)
        per['qt-rrf-bm25+dense@' + VOYAGE] = E.per_item(qfB, items, index, gold, doc_of)

    sizes = E.sizes(items)
    A_IDX, B_IDX = 'index A: every chunk of R with a stored vector', 'index B: the registered DEV index (rule G4-3)'
    ref0, refb, reff = per[E.REFERENCE], per['bm25-base'], per['rrf-bm25+' + E.REFERENCE]
    files = {
        'results-dense.json': (E.REFERENCE, [arm_entry(E.REFERENCE, 'dense', 'run', ref0, None, index=A_IDX),
                                             arm_entry('qt-dense', 'dense', 'run', per['qt-dense'], ref0, index=A_IDX),
                                             arm_entry('qt-dense-zh', 'dense', 'run', per['qt-dense-zh'], ref0, index=A_IDX),
                                             arm_entry('qt-dense-oracle', 'dense', 'run', per['qt-dense-oracle'], ref0, report_only=True, index=A_IDX)]),
        'results-lexical.json': ('bm25-base', [arm_entry('bm25-base', 'lexical', 'run', refb, None, index=A_IDX, paid=False),
                                               arm_entry('qt-bm25', 'lexical', 'run', per['qt-bm25'], refb, index=A_IDX)]),
        'results-fusion.json': ('rrf-bm25+' + E.REFERENCE, [arm_entry('rrf-bm25+' + E.REFERENCE, 'fusion', 'run', reff, None, index=A_IDX),
                                                           arm_entry('qt-rrf-bm25+dense', 'fusion', 'run', per['qt-rrf-bm25+dense'], reff, index=A_IDX)]),
    }
    if status_b == 'run':
        rv, rvf = per[VOYAGE], per['rrf-bm25+' + VOYAGE]
        files['results-voyage-dense.json'] = (VOYAGE, [arm_entry(VOYAGE, 'dense', 'run', rv, None, index=B_IDX),
                                                       arm_entry('qt-dense@' + VOYAGE, 'dense', 'run', per['qt-dense@' + VOYAGE], rv, index=B_IDX),
                                                       arm_entry('qt-dense-zh@' + VOYAGE, 'dense', 'run', per['qt-dense-zh@' + VOYAGE], rv, index=B_IDX),
                                                       arm_entry('qt-dense-oracle@' + VOYAGE, 'dense', 'run', per['qt-dense-oracle@' + VOYAGE], rv, report_only=True, index=B_IDX)])
        files['results-voyage-fusion.json'] = ('rrf-bm25+' + VOYAGE, [arm_entry('rrf-bm25+' + VOYAGE, 'fusion', 'run', rvf, None, index=B_IDX),
                                                                    arm_entry('qt-rrf-bm25+dense@' + VOYAGE, 'fusion', 'run', per['qt-rrf-bm25+dense@' + VOYAGE], rvf, index=B_IDX)])
    else:
        files['results-voyage-dense.json'] = (VOYAGE, [arm_entry(n, 'dense', status_b) for n in (VOYAGE, 'qt-dense@' + VOYAGE, 'qt-dense-zh@' + VOYAGE)]
                                              + [arm_entry('qt-dense-oracle@' + VOYAGE, 'dense', status_b, report_only=True)])
        files['results-voyage-fusion.json'] = ('rrf-bm25+' + VOYAGE, [arm_entry(n, 'fusion', status_b) for n in ('rrf-bm25+' + VOYAGE, 'qt-rrf-bm25+dense@' + VOYAGE)])
    for fname, (ref, arms) in files.items():
        json.dump({'reference': ref, 'sets': sizes, 'arms': arms, 'bootstrap': {'resamples': 10000, 'seed': E.SEED},
                   'estimate': 'in memory, not the product path'}, open(P(fname), 'w'), indent=1)
    E.jl_write(P('arm-ranks.jsonl'), [{'arm': name, 'item_id': r['id'], 'gold_rank': r['gold_rank'], 'rank': r['gold_rank']}
                                       for name, rows in per.items() for r in rows])
    tables = {'arms': {name: E.slices(rows) for name, rows in per.items()},
              'pool_recall_at_50': {name: float(np.mean([r['recall_at_50'] for r in per[name]]))
                                    for name in ('rrf-bm25+' + E.REFERENCE, 'qt-rrf-bm25+dense', 'rrf-bm25+' + VOYAGE, 'qt-rrf-bm25+dense@' + VOYAGE) if name in per},
              'translations': {'asked': len(trs), 'kept': len(kept),
                               'dropped': {k: sum(1 for r in trs if r['reason'] == k) for k in sorted({r['reason'] for r in trs if r['reason']})}},
              'parity': parity, 'index_b': status_b, 'hosts': probes}
    json.dump(tables, open(P('tables.json'), 'w'), indent=1)
    print(f'{STEP} spent ${budget.base:.4f} in all (usage file); index B {status_b}', flush=True)


# ---------------------------------------------------------------- floor (no call)
def cmd_floor():
    np = E.np_()
    share_E()
    rows = E.jl_read(P('floor-inputs.jsonl'))
    floor = E.SIM_FLOOR

    def refused(r, variant):
        best = r['q_top1']
        extra = r['trans_top1_max'] if variant == 'all' else r['trans_top1_max_zh']
        if variant != 'base' and extra is not None:
            best = max(best, extra)
        return float(best <= floor)

    out = {}
    for variant in ('all', 'zh'):
        fr, fa = {}, {}
        for s in E.SET_NAMES:
            mine = [r for r in rows if r['answerable'] and s in E.set_members(r['cell'])]
            base = [refused(r, 'base') for r in mine]
            new = [refused(r, variant) for r in mine]
            e = {'n': len(mine)}
            if len(mine) >= E.MIN_CELL:
                d = np.asarray(new) - np.asarray(base)
                bs = d[E.boot_idx(s, len(d))].mean(axis=1)
                e.update({'baseline': float(np.mean(base)), 'estimate': float(np.mean(new)), 'diff': float(d.mean()),
                          'low': float(np.percentile(bs, 2.5)), 'high': float(np.percentile(bs, 97.5))})
            fr[s] = e
        for code in E.LANGS:
            mine = [r for r in rows if not r['answerable'] and r['cell'].split('->')[0] == code]
            base = [1.0 - refused(r, 'base') for r in mine]
            new = [1.0 - refused(r, variant) for r in mine]
            fa['q:' + code] = {'n': len(mine), 'baseline': float(np.mean(base)), 'estimate': float(np.mean(new)),
                               'diff': float(np.mean(new) - np.mean(base))}
        out[variant] = {'false_refusal': fr, 'false_answer': fa}
    json.dump(out, open(P('floor.json'), 'w'), indent=1)
    for variant, title in (('all', 'every question with its kept translations'), ('zh', 'Chinese questions only translated')):
        print(f'\n### Floor estimate at 0.65: {title}\n')
        print('| Set (answerable) | Items | False-refusal baseline | Estimate | Paired difference [95% interval] |')
        print('|---|---|---|---|---|')
        for s in list(E.POOLED) + list(E.CELLS):
            e = out[variant]['false_refusal'][s]
            if 'diff' in e:
                print(f"| {s} | {e['n']} | {e['baseline']:.3f} | {e['estimate']:.3f} | {e['diff']:+.3f} [{e['low']:+.3f}, {e['high']:+.3f}] |")
            else:
                print(f"| {s} | {e['n']} | not read (cell below 30) | | |")
        print('\n| Question language (no-answer) | Items | False-answer baseline | Estimate | Difference |')
        print('|---|---|---|---|---|')
        for code in E.LANGS:
            e = out[variant]['false_answer']['q:' + code]
            print(f"| q:{code} | {e['n']} | {e['baseline']:.3f} | {e['estimate']:.3f} | {e['diff']:+.3f} |")


if __name__ == '__main__':
    A = args()
    os.makedirs(A.priv, exist_ok=True)
    {'count': cmd_count, 'run': cmd_run, 'floor': cmd_floor}.get(A.command, lambda: sys.exit('unknown subcommand'))()
