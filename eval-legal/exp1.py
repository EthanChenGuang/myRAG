"""Plan 10-03 first experiment (rules G1-1 to G1-6, G5-9, G5-10, V-11 to V-13). In memory; no database, no Supabase.

python3 -I exp1.py subset | count | providers | questions --budget 0.20 | arms --cap 1.00
Private outputs under eval/golden/private/legal/exp1/ (git-ignored). Keys come from the proxy; none is read or written.
"""
import os, sys
VENV = '/tmp/claude-0/s/500659052645/scratchpad/venv/bin/python'
if os.path.realpath(sys.executable) != os.path.realpath(VENV) and os.path.exists(VENV):
    os.execv(VENV, [VENV, '-I'] + sys.argv)
import csv, hashlib, json, math, random, re, subprocess, time, urllib.error, urllib.request
import numpy as np

REPO = '/home/user/myRAG'
SCR = '/tmp/claude-0/s/500659052645/scratchpad'
os.environ.setdefault('HF_HOME', SCR + '/hf')
os.environ.setdefault('TIKTOKEN_CACHE_DIR', REPO + '/.cache/tiktoken')
CORP = REPO + '/eval/golden/private/legal/corpus'
OUT = REPO + '/eval/golden/private/legal/exp1'
PRE = REPO + '/eval/golden/private/legal/preflight'
PRICES = REPO + '/eval/reports/phase-10-live/prices-10-03.md'
RECORD = REPO + '/eval/reports/phase-10-live/exp1.md'
USAGE = OUT + '/usage.jsonl'
SEED = 20261128
CHUNK_CAP, WINDOW = 6000, 400
N_B, N_C, N_D = 40, 10, 40
N_ANS, N_CITE, N_NOANS = 120, 40, 30
Q_INPUT_LIMIT, Q_OUTPUT_LIMIT = 1500, 220
QMODEL = 'openai/gpt-4.1-mini'
os.makedirs(OUT, exist_ok=True)

# arm -> (provider row, provider name as the price file writes it, model, endpoint kind)
DENSE = {
    'te3s': ('E-02', 'OpenAI', 'openai/text-embedding-3-small', 'openrouter'),
    'bge-m3': ('E-03', 'DeepInfra', 'BAAI/bge-m3', 'deepinfra'),
    'qwen3-8b-1024': ('E-03', 'DeepInfra', 'Qwen/Qwen3-Embedding-8B', 'deepinfra'),
    'voyage-law-2': ('E-04', 'Voyage', 'voyage-law-2', 'voyage'),
    'voyage-4-large': ('E-04', 'Voyage', 'voyage-4-large', 'voyage'),
}
LOCAL_ENC = ('distil-ita-legal-bert', 'dlicari/distil-ita-legal-bert', '7f6f931a4f04dbcbbec3ddbabfd31bd2cf58cf2d')
TOKENIZER = {'bge-m3': ('BAAI/bge-m3', None), 'qwen3-8b-1024': ('Qwen/Qwen3-Embedding-8B', None),
             'voyage-law-2': ('voyageai/voyage-law-2', None), 'voyage-4-large': ('voyageai/voyage-4-large', None)}
QWEN_INSTRUCT = 'Instruct: Given a question about Italian or EU law, retrieve the passages of legal texts that answer it\nQuery:'
REFERENCE = 'te3s'


def jl_read(p):
    return [json.loads(l) for l in open(p, encoding='utf-8') if l.strip()] if os.path.exists(p) else []


def jl_write(p, rows):
    with open(p + '.tmp', 'w', encoding='utf-8') as f:
        for r in rows: f.write(json.dumps(r, ensure_ascii=False) + '\n')
    os.replace(p + '.tmp', p)


def enc():
    import tiktoken
    return tiktoken.get_encoding('cl100k_base')


# ---------------------------------------------------------------- corpus and splitter
def manifest():
    rows = [r for r in csv.DictReader(open(CORP + '/manifest.csv', encoding='utf-8')) if r['tier'] != 'A-hist']
    marked = {m['group_id'] for m in json.load(open(CORP + '/work/public-overlap.json'))['marks']}
    return {r['group_id']: r for r in rows}, marked


HEAD = re.compile(r'^(#{1,6})\s+(.*)$')
ART = re.compile(r'^(?:-\s*)?(?:Art\.?|Articolo)\s*\d', re.I)


def chunk_group(gid, row, E):
    lines = open(os.path.join(CORP, row['md_path']), encoding='utf-8').read().splitlines()
    title, units, cur = '', [], None
    for ln in lines:
        m = HEAD.match(ln)
        if m and len(m.group(1)) == 1 and not title:
            title = m.group(2).strip(); continue
        if m:
            cur = {'heading': m.group(2).strip(), 'lines': []}; units.append(cur); continue
        if ln.strip():
            if cur is None:
                cur = {'heading': '(preamble)', 'lines': []}; units.append(cur)
            cur['lines'].append(ln.strip())
    title = title[:150]
    out = []
    for ui, u in enumerate(units):
        if not u['lines']: continue
        pieces = []
        for ln in u['lines']:
            t = E.encode(ln, disallowed_special=())
            if len(t) <= WINDOW: pieces.append((ln, len(t)))
            else:
                for k in range(0, len(t), WINDOW): pieces.append((E.decode(t[k:k + WINDOW]), len(t[k:k + WINDOW])))
        win, n = [], 0
        for p, k in pieces:
            if win and n + k > WINDOW:
                out.append((ui, u['heading'], '\n'.join(win))); win, n = [], 0
            win.append(p); n += k
        if win: out.append((ui, u['heading'], '\n'.join(win)))
    chunks = []
    for j, (ui, h, body) in enumerate(out):
        text = f'{title}\n{h}\n{body}'
        chunks.append({'chunk_id': f'{gid}:{j}', 'group_id': gid, 'tier': row['tier'], 'unit_idx': ui, 'unit': h[:120],
                       'is_article': bool(ART.match(h)), 'body': body, 'text': text, 'tokens': len(E.encode(text, disallowed_special=()))})
    return chunks


def cmd_subset():
    E = enc(); man, marked = manifest()
    train = {g: r for g, r in man.items() if r['split'] == 'train'}
    assert not (set(train) & marked), 'a TRAIN group carries a never-TRAIN mark'
    rng = random.Random(SEED)
    pick = {t: rng.sample(sorted(g for g, r in train.items() if r['tier'] == t), n) for t, n in (('B', N_B), ('C', N_C), ('D', N_D))}
    chunks = []
    for t in 'BCD':
        for g in pick[t]: chunks += chunk_group(g, train[g], E)
    a_groups = sorted((g for g, r in train.items() if r['tier'] == 'A'), key=lambda g: -int(train[g]['tokens']))
    a_used = []
    for g in a_groups:
        c = chunk_group(g, train[g], E)
        if len(chunks) + len(c) > CHUNK_CAP: break
        chunks += c; a_used.append(g)
    groups = {c['group_id'] for c in chunks}
    assert all(train.get(g) and g not in marked for g in groups)
    jl_write(OUT + '/subset.jsonl', chunks)
    info = {'groups': len(groups), 'chunks': len(chunks), 'tokens_cl100k': sum(c['tokens'] for c in chunks),
            'by_tier': {t: sum(1 for g in groups if train[g]['tier'] == t) for t in 'ABCD'},
            'chunks_by_tier': {t: sum(1 for c in chunks if c['tier'] == t) for t in 'ABCD'}, 'tier_a_groups': a_used,
            'tier_a_train_not_used': [g for g in a_groups if g not in a_used], 'window_tokens': WINDOW, 'seed': SEED}
    json.dump(info, open(OUT + '/subset-info.json', 'w'), indent=1)
    print(json.dumps(info))


# ---------------------------------------------------------------- spend, gates, HTTP
PRICE = re.compile(r'^(?:[-*] )?`?price (E-[0-9]+) (\S+) (\S+) (\S+): \$?([0-9][0-9.eE+-]*)`?\s*$', re.M)


def prices():
    return {(p, m, u): (row, float(x)) for row, p, m, u, x in PRICE.findall(open(PRICES, encoding='utf-8').read())}


def spent():
    t = prices()
    return sum(l['quantity'] * t[(l['provider'], l['model'], l['unit'])][1] for l in jl_read(USAGE))


def need_preflight(step):
    p = f'{PRE}/preflight-{step}.txt'
    lines = [l.strip() for l in open(p).read().splitlines() if l.strip()] if os.path.exists(p) else []
    if not lines or lines[-1] != 'ok preflight' or any(l.startswith('FAIL') for l in lines):
        sys.exit(f'refused: {p} does not end with "ok preflight"')


def allowed(row):
    return f'egress {row}: allowed' in open(RECORD, encoding='utf-8').read()


def write_head(name):
    p = f'{OUT}/{name}'
    if not os.path.exists(p):
        open(p, 'w').write(subprocess.check_output(['git', '-C', REPO, 'rev-parse', 'HEAD'], text=True))


class Capped(Exception): pass


class Budget:
    def __init__(self, step, cap):
        self.step, self.cap, self.t = step, cap, prices()

    def reserve(self, parts):
        cost = sum(q * self.t[k][1] for k, q in parts)
        if spent() + cost > self.cap + 1e-12:
            raise Capped(f'call refused: ${spent():.4f} spent + ${cost:.4f} reserved > cap ${self.cap:.2f}')

    def record(self, provider, model, unit, quantity, **extra):
        line = {'step': self.step, 'provider': provider, 'model': model, 'unit': unit, 'quantity': int(quantity), 'reported_by': 'response'}
        line.update(extra)
        with open(USAGE, 'a', encoding='utf-8') as f: f.write(json.dumps(line) + '\n')


def post(url, body, headers=None, tries=5):
    h = {'Content-Type': 'application/json', 'Authorization': 'Bearer proxy-injected'}
    h.update(headers or {})
    delay, last = 2, None
    for _ in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=json.dumps(body).encode(), headers=h), timeout=180) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            last = f'HTTP {e.code} {e.read()[:300]!r}'
            if e.code not in (408, 409, 425, 429, 500, 502, 503, 504): break
        except Exception as e:
            last = repr(e)[:300]
        time.sleep(delay); delay *= 2
    raise RuntimeError(last)


def embed_call(arm, texts, kind, budget, est_tokens):
    row, provider, model, ep = DENSE[arm]
    if not allowed(row): raise PermissionError(f'vendor row {row} is not allowed')
    budget.reserve([((provider, model, 'tokens'), est_tokens)])
    if ep == 'openrouter':
        r = post('https://openrouter.ai/api/v1/embeddings', {'model': model, 'input': texts, 'encoding_format': 'float'})
        q = r['usage']['prompt_tokens']; vec = [d['embedding'] for d in sorted(r['data'], key=lambda d: d['index'])]
    elif ep == 'deepinfra':
        b = {'model': model, 'input': texts, 'encoding_format': 'float'}
        if arm == 'qwen3-8b-1024': b['dimensions'] = 1024
        r = post('https://api.deepinfra.com/v1/openai/embeddings', b)
        q = r['usage']['prompt_tokens']; vec = [d['embedding'] for d in sorted(r['data'], key=lambda d: d['index'])]
    else:
        r = post('https://api.voyageai.com/v1/embeddings', {'model': model, 'input': texts, 'input_type': kind})
        q = r['usage']['total_tokens']; vec = [d['embedding'] for d in sorted(r['data'], key=lambda d: d['index'])]
    budget.record(provider, model, 'tokens', q, arm=arm, kind=kind, items=len(texts))
    return np.asarray(vec, dtype=np.float32)


def chat_call(messages, max_tokens, budget, est_in):
    if not allowed('E-01') or not allowed('E-02'): raise PermissionError('rows E-01 and E-02 must be allowed')
    budget.reserve([(('OpenRouter', QMODEL, 'input_tokens'), est_in), (('OpenRouter', QMODEL, 'output_tokens'), max_tokens)])
    body = {'model': QMODEL, 'messages': messages, 'max_tokens': max_tokens, 'temperature': 0.3}
    if max_tokens > 1: body['response_format'] = {'type': 'json_object'}
    r = post('https://openrouter.ai/api/v1/chat/completions', body)
    u = r['usage']
    budget.record('OpenRouter', QMODEL, 'input_tokens', u['prompt_tokens'])
    budget.record('OpenRouter', QMODEL, 'output_tokens', u['completion_tokens'])
    return r['choices'][0]['message'].get('content') or ''


# ---------------------------------------------------------------- tokenizers and count
_tok = {}


def count_tokens(arm, texts):
    if arm == 'te3s':
        E = _tok.setdefault('te3s', enc()); return sum(len(E.encode(t, disallowed_special=())) for t in texts)
    if arm not in _tok:
        from transformers import AutoTokenizer
        _tok[arm] = AutoTokenizer.from_pretrained(TOKENIZER[arm][0])
    T = _tok[arm]
    return sum(len(x) for x in T(list(texts), add_special_tokens=True)['input_ids'])


def query_text(arm, q):
    return f'{QWEN_INSTRUCT}{q}' if arm == 'qwen3-8b-1024' else q


def cmd_count():
    chunks = jl_read(OUT + '/subset.jsonl'); qs = jl_read(OUT + '/questions.jsonl')
    res = {}
    for arm in DENSE:
        a = count_tokens(arm, [c['text'] for c in chunks]); b = count_tokens(arm, [query_text(arm, q['question']) for q in qs])
        res[arm] = {'subset_tokens': a, 'question_tokens': b, 'total': a + b, 'provider': DENSE[arm][1], 'model': DENSE[arm][2]}
        print(f"{arm} {DENSE[arm][1]} {DENSE[arm][2]}: subset {a} + questions {b} = {a + b}", flush=True)
    json.dump(res, open(OUT + '/count.json', 'w'), indent=1)


# ---------------------------------------------------------------- providers
def cmd_providers():
    need_preflight('OS-03-1')
    b = Budget('OS-03-1', 1.00); res = {}
    try:
        chat_call([{'role': 'user', 'content': 'ok'}], 1, b, 20); res['chat:' + QMODEL] = {'ok': True}
    except Exception as e:
        res['chat:' + QMODEL] = {'ok': False, 'error': str(e)[:200]}
    for arm in DENSE:
        try:
            v = embed_call(arm, ['a'], 'document', b, 10)
            res[arm] = {'ok': True, 'dims': int(v.shape[1])}
        except Exception as e:
            res[arm] = {'ok': False, 'error': str(e)[:200]}
    json.dump(res, open(OUT + '/providers.json', 'w'), indent=1)
    print(json.dumps(res))


# ---------------------------------------------------------------- questions
SYS = ('You write evaluation questions in Italian for a retrieval test over Italian and EU legal texts. '
       'Answer with one JSON object {"question": "...", "quote": "..."} and nothing else. '
       '"quote" is a short span (one sentence or clause, 40 to 300 characters) copied character for character from the passage, '
       'which answers the question. The question must be answerable from the passage alone, must be specific to it, '
       'and must be phrased as a real user would ask it.')
MODE = {
    'cite': 'The question must name the provision it is about: the article number as given in the heading and the act (by its type and number/year, or its usual name).',
    'plain': 'The question must not quote an article number or the number of the act; paraphrase instead of copying words of the passage where you can.',
}


def norm(s):
    return re.sub(r'\s+', ' ', s).strip().lower()


def cmd_questions(budget_usd):
    need_preflight('OS-03-1')
    if not os.path.exists(OUT + '/providers.json') or not json.load(open(OUT + '/providers.json')).get('chat:' + QMODEL, {}).get('ok'):
        sys.exit('refused: the question model did not answer the provider check')
    E = enc(); man, marked = manifest()
    chunks = jl_read(OUT + '/subset.jsonl')
    in_subset = {c['group_id'] for c in chunks}
    rng = random.Random(SEED + 1)
    usable = [c for c in chunks if len(E.encode(c['body'], disallowed_special=())) >= 60]
    arts = [c for c in usable if c['is_article'] and c['tier'] in 'ABC']
    cite = rng.sample(sorted(arts, key=lambda c: c['chunk_id']), N_CITE)
    used_units = {(c['group_id'], c['unit_idx']) for c in cite}
    rest = [c for c in sorted(usable, key=lambda c: c['chunk_id']) if (c['group_id'], c['unit_idx']) not in used_units]
    plain = []
    for c in rng.sample(rest, len(rest)):
        if (c['group_id'], c['unit_idx']) in used_units: continue
        plain.append(c); used_units.add((c['group_id'], c['unit_idx']))
        if len(plain) == N_ANS - N_CITE: break
    outside = sorted(g for g, r in man.items() if r['split'] == 'train' and g not in in_subset and g not in marked)
    noans = []
    for g in rng.sample(outside, len(outside)):
        cs = [c for c in chunk_group(g, man[g], E) if len(E.encode(c['body'], disallowed_special=())) >= 60]
        if not cs: continue
        noans.append(rng.choice(cs))
        if len(noans) == N_NOANS: break
    jobs = [('cite', c, True) for c in cite] + [('plain', c, True) for c in plain] + [('plain', c, False) for c in noans]
    assert len(jobs) == N_ANS + N_NOANS
    write_head('run-head.txt')
    b = Budget('OS-03-1', 1.00)
    start = spent(); qb = jl_read(OUT + '/questions-raw.jsonl'); done = {q['qid'] for q in qb}
    for i, (mode, c, ans) in enumerate(jobs):
        qid = f'q{i:03d}'
        if qid in done: continue
        g = c['group_id']
        assert man[g]['split'] == 'train' and g not in marked, f'{qid}: group {g} is not TRAIN'
        passage = c['text']
        user = f"{MODE[mode]}\n\nPassage:\n{passage}"
        while len(E.encode(SYS + user, disallowed_special=())) > Q_INPUT_LIMIT - 60:
            passage = passage[: int(len(passage) * 0.9)]; user = f"{MODE[mode]}\n\nPassage:\n{passage}"
        if spent() - start + (Q_INPUT_LIMIT * 4e-7 + Q_OUTPUT_LIMIT * 1.6e-6) > budget_usd:
            print('question budget reached at', qid); break
        try:
            out = chat_call([{'role': 'system', 'content': SYS}, {'role': 'user', 'content': user}], Q_OUTPUT_LIMIT, b, Q_INPUT_LIMIT)
        except Capped as e:
            print(e); break
        try:
            o = json.loads(out); q, quote = str(o.get('question', '')).strip(), str(o.get('quote', '')).strip()
        except Exception:
            q, quote = '', ''
        rec = {'qid': qid, 'mode': mode, 'answerable': ans, 'split': 'train', 'group_ids': [g], 'tier': c['tier'],
               'source_chunk': c['chunk_id'], 'unit_idx': c['unit_idx'], 'question': q, 'quote': quote}
        qb.append(rec)
        with open(OUT + '/questions-raw.jsonl', 'a', encoding='utf-8') as f: f.write(json.dumps(rec, ensure_ascii=False) + '\n')
    build_questions()


def build_questions():
    chunks = jl_read(OUT + '/subset.jsonl'); by = {c['chunk_id']: c for c in chunks}
    man, marked = manifest()
    spot = set(json.load(open(OUT + '/spot-drops.json'))) if os.path.exists(OUT + '/spot-drops.json') else set()
    kept, drops = [], {}
    for q in jl_read(OUT + '/questions-raw.jsonl'):
        assert all(man[g]['split'] == 'train' and g not in marked for g in q['group_ids'])
        why = None
        if not q['question'] or len(q['quote']) < 20: why = 'empty or short quote'
        elif q['answerable']:
            src = by[q['source_chunk']]
            if norm(q['quote']) not in norm(src['body']): why = 'quote not verbatim'
            else:
                q['gold_chunks'] = [c['chunk_id'] for c in chunks if c['group_id'] == src['group_id'] and c['unit_idx'] == src['unit_idx']
                                    and norm(q['quote']) in norm(c['body'])]
        if q['qid'] in spot: why = 'spot check'
        if why: drops[why] = drops.get(why, 0) + 1; continue
        kept.append(q)
    jl_write(OUT + '/questions.jsonl', kept)
    s = {'requested': N_ANS + N_NOANS, 'generated': len(jl_read(OUT + '/questions-raw.jsonl')),
         'answerable_kept': sum(q['answerable'] for q in kept), 'noanswer_kept': sum(not q['answerable'] for q in kept),
         'cite_kept': sum(q['answerable'] and q['mode'] == 'cite' for q in kept), 'dropped': drops,
         'groups_behind_questions': len({g for q in kept for g in q['group_ids']})}
    json.dump(s, open(OUT + '/questions-info.json', 'w'), indent=1)
    print(json.dumps(s))


# ---------------------------------------------------------------- arms
def unit_norm(v):
    v = np.asarray(v, dtype=np.float32); return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def batches(texts, arm, max_items, max_tokens):
    i = 0
    while i < len(texts):
        j, n = i, 0
        while j < len(texts) and j - i < max_items:
            k = count_tokens(arm, [texts[j]])
            if j > i and n + k > max_tokens: break
            n += k; j += 1
        yield i, j, n
        i = j


def dense_vectors(arm, texts, kind, budget):
    d = f'{OUT}/vec/{arm}-{kind}'; os.makedirs(d, exist_ok=True)
    lim = {'openrouter': (128, 100000), 'deepinfra': (64, 60000), 'voyage': (128, 100000)}[DENSE[arm][3]]
    parts = []
    for i, j, n in batches(texts, arm, *lim):
        p = f'{d}/{i:06d}-{j:06d}.npy'
        if os.path.exists(p): parts.append(np.load(p)); continue
        v = embed_call(arm, texts[i:j], kind, budget, int(math.ceil(n * 1.02)) + 8)
        np.save(p, v); parts.append(v)
        print(arm, kind, j, '/', len(texts), f'spent ${spent():.4f}', flush=True)
    return unit_norm(np.concatenate(parts))


def local_vectors(texts, kind):
    d = f'{OUT}/vec/{LOCAL_ENC[0]}-{kind}'; os.makedirs(d, exist_ok=True)
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer(LOCAL_ENC[1], revision=LOCAL_ENC[2], device='cpu')
    parts = []
    for i in range(0, len(texts), 256):
        p = f'{d}/{i:06d}.npy'
        if not os.path.exists(p):
            np.save(p, m.encode(texts[i:i + 256], batch_size=32, normalize_embeddings=True, show_progress_bar=False))
            print('encoder', kind, min(i + 256, len(texts)), '/', len(texts), flush=True)
        parts.append(np.load(p))
    return unit_norm(np.concatenate(parts)), m.max_seq_length


def bm25_scores(chunks, qs):
    import snowballstemmer
    st = snowballstemmer.stemmer('italian')
    tok = lambda s: st.stemWords(re.findall(r'\w+', s.lower()))
    docs = [tok(c['text']) for c in chunks]
    N = len(docs); avg = sum(map(len, docs)) / N; df = {}
    tfs = []
    for d in docs:
        tf = {}
        for w in d: tf[w] = tf.get(w, 0) + 1
        tfs.append(tf)
        for w in tf: df[w] = df.get(w, 0) + 1
    idf = {w: math.log(1 + (N - n + 0.5) / (n + 0.5)) for w, n in df.items()}
    k1, b = 1.2, 0.75
    post = {}
    for i, tf in enumerate(tfs):
        L = len(docs[i])
        for w, f in tf.items(): post.setdefault(w, []).append((i, f * (k1 + 1) / (f + k1 * (1 - b + b * L / avg))))
    S = np.zeros((len(qs), N), dtype=np.float32)
    for qi, q in enumerate(qs):
        for w in set(tok(q['question'])):
            for i, s in post.get(w, []): S[qi, i] += idf[w] * s
    return S


def rank(S, k=100):
    idx = np.argsort(-S, axis=1, kind='stable')[:, :k]
    return idx, np.take_along_axis(S, idx, axis=1)


def rrf(a_idx, b_idx, n, k=60):
    out_idx, out_top = [], []
    for ra, rb in zip(a_idx, b_idx):
        s = {}
        for r, i in enumerate(ra): s[int(i)] = s.get(int(i), 0) + 1 / (k + r + 1)
        for r, i in enumerate(rb): s[int(i)] = s.get(int(i), 0) + 1 / (k + r + 1)
        o = sorted(s, key=lambda i: (-s[i], i))[:100]
        out_idx.append(o); out_top.append(s[o[0]])
    return np.asarray(out_idx), np.asarray(out_top)


def metrics(idx, top, chunks, qs):
    per = {m: [] for m in ('doc@1', 'doc@10', 'unit@10', 'recall@10', 'recall@50')}
    for qi, q in enumerate(qs):
        if not q['answerable']: continue
        g, u, gold = q['group_ids'][0], q['unit_idx'], set(q['gold_chunks'])
        ids = [chunks[i]['chunk_id'] for i in idx[qi]]
        per['doc@1'].append(float(chunks[idx[qi][0]]['group_id'] == g))
        per['doc@10'].append(float(any(chunks[i]['group_id'] == g for i in idx[qi][:10])))
        per['unit@10'].append(float(any(chunks[i]['group_id'] == g and chunks[i]['unit_idx'] == u for i in idx[qi][:10])))
        per['recall@10'].append(len(gold & set(ids[:10])) / len(gold))
        per['recall@50'].append(len(gold & set(ids[:50])) / len(gold))
    pos = [float(top[i]) for i, q in enumerate(qs) if q['answerable']]
    neg = [float(top[i]) for i, q in enumerate(qs) if not q['answerable']]
    auroc = sum((p > n_) + 0.5 * (p == n_) for p in pos for n_ in neg) / (len(pos) * len(neg)) if pos and neg else None
    return {m: np.asarray(v) for m, v in per.items()}, auroc


def cmd_arms(cap):
    need_preflight('OS-03-2')
    chunks = jl_read(OUT + '/subset.jsonl'); qs = jl_read(OUT + '/questions.jsonl')
    prov = json.load(open(OUT + '/providers.json'))
    write_head('run-head-arms.txt')
    b = Budget('OS-03-2', cap)
    texts = [c['text'] for c in chunks]
    ranked, status, notes = {}, {}, {}
    S = bm25_scores(chunks, qs); ranked['bm25'] = rank(S); status['bm25'] = 'run'
    order = ['te3s', 'bge-m3', 'qwen3-8b-1024', 'voyage-law-2', 'voyage-4-large']
    for arm in order:
        row = DENSE[arm][0]
        if not allowed(row): status[arm] = f'arms of {row}: not run (owner decision 32)'; continue
        if not prov.get(arm, {}).get('ok'): status[arm] = 'arm not run (provider)'; notes[arm] = prov.get(arm, {}).get('error'); continue
        try:
            D = dense_vectors(arm, texts, 'document', b)
            Q = dense_vectors(arm, [query_text(arm, q['question']) for q in qs], 'query', b)
        except Capped as e:
            status[arm] = 'not run (cap)'; notes[arm] = str(e); continue
        except Exception as e:
            status[arm] = 'arm not run (provider)'; notes[arm] = str(e)[:300]; continue
        ranked[arm] = rank(Q @ D.T); status[arm] = 'run'
    try:
        D, msl = local_vectors(texts, 'document'); Q, _ = local_vectors([q['question'] for q in qs], 'query')
        ranked[LOCAL_ENC[0]] = rank(Q @ D.T); status[LOCAL_ENC[0]] = 'run'; notes[LOCAL_ENC[0]] = f'CPU, revision {LOCAL_ENC[2]}, max_seq_length {msl} (longer chunks truncated)'
    except Exception as e:
        status[LOCAL_ENC[0]] = 'arm not run (encoder could not be loaded)'; notes[LOCAL_ENC[0]] = repr(e)[:300]
    for arm in [a for a in order + [LOCAL_ENC[0]] if status.get(a) == 'run']:
        ranked['rrf-bm25+' + arm] = rrf(ranked['bm25'][0], ranked[arm][0], len(chunks)); status['rrf-bm25+' + arm] = 'run'
    for arm in order + [LOCAL_ENC[0]]:
        if status.get(arm) != 'run': status['rrf-bm25+' + arm] = status[arm]
    ans = [q for q in qs if q['answerable']]
    n = len(ans)
    boot = np.random.default_rng(SEED).integers(0, n, size=(10000, n))
    per, res = {}, {'arms': {}, 'reference': REFERENCE, 'n_answerable': n, 'n_noanswer': len(qs) - n, 'bootstrap': {'resamples': 10000, 'seed': SEED},
                    'notes': notes}
    for arm, (idx, top) in ranked.items():
        m, auroc = metrics(idx, top[:, 0] if top.ndim == 2 else top, chunks, qs)
        per[arm] = m
        res['arms'][arm] = {'status': 'run', 'means': {k: float(v.mean()) for k, v in m.items()}, 'auroc': auroc}
    for arm, st in status.items():
        if st != 'run': res['arms'][arm] = {'status': st}
    if REFERENCE in per:
        for arm in per:
            if arm == REFERENCE: continue
            diffs = {}
            for k in ('recall@10', 'doc@1', 'doc@10', 'unit@10', 'recall@50'):
                d = per[arm][k] - per[REFERENCE][k]; bs = d[boot].mean(axis=1)
                lo, hi = float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))
                diffs[k] = {'mean': float(d.mean()), 'low': lo, 'high': hi,
                            'reading': 'shown better' if lo > 0 else ('shown worse' if hi < 0 else 'no difference shown')}
            res['arms'][arm]['diff_vs_reference'] = diffs
    enc_arm = res['arms'].get(LOCAL_ENC[0], {})
    d = (enc_arm.get('diff_vs_reference') or {}).get('recall@10')
    res['g1_5'] = {'arm': LOCAL_ENC[0], 'ran': enc_arm.get('status') == 'run' and d is not None,
                   'recall_at_10_diff': {k: d[k] for k in ('mean', 'low', 'high')} if d else None}
    res['spend_usd_script_count'] = spent()
    json.dump(res, open(OUT + '/results.json', 'w'), indent=1)
    print(json.dumps({a: (v.get('status'), {k: round(x, 3) for k, x in v.get('means', {}).items()}, v.get('auroc')) for a, v in res['arms'].items()}, indent=0))


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'subset': cmd_subset()
    elif cmd == 'count': cmd_count()
    elif cmd == 'providers': cmd_providers()
    elif cmd == 'questions': cmd_questions(float(sys.argv[sys.argv.index('--budget') + 1]))
    elif cmd == 'rebuild-questions': build_questions()
    elif cmd == 'arms': cmd_arms(float(sys.argv[sys.argv.index('--cap') + 1]))
    else: sys.exit('unknown subcommand')
