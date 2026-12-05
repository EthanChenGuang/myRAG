"""Plan 11-07 (finance baseline on the DEV half of golden v1), cap `exp2`, step OS-07-1. In memory over the read-only
export of organisation R; no database call. Every path comes from an argument.

<venv>/bin/python -I exp2.py <check|index|count|run> --chunks .. --vectors .. --docmap .. --manifest .. --items ..
    --priv .. --record .. --prices .. --preflight-dir .. --repo .. --exp1-record .. [--cap 5.00] [--skip-host HOST]...

check  load the DEV items (raises on an item that is not `dev`), the gold passages and the counts of rule G4-1
index  the registered DEV index of rule G4-3 (every chunk of a DEV group with a stored vector, plus a seeded sample,
       seed 42, of the other groups' chunks, at most 12 M cl100k_base tokens and an exp2 estimate at most the cap)
count  token counts per model for the estimate of step OS-07-1 (no call)
run    the paid step: question embeddings of arm 0, arm 0, arm 1 and its stemmed variant, the reference on the DEV
       index, the candidates by rising estimate, the fusions; refuses to start unless the saved preflight of OS-07-1
       ends with `ok preflight`

Requests to the embedding hosts carry a placeholder credential that the proxy replaces on the wire; no key is read.
`--dry` replaces every provider call by a seeded random vector and writes no usage line (wiring test only; it refuses
a --priv that already holds results of a real run).
"""
import argparse, csv, json, math, os, random, re, subprocess, sys, threading, time, unicodedata
import urllib.error, urllib.request

SEED = 20261128
INDEX_SEED = 42
INDEX_MAX_TOKENS = 12_000_000
CAP_USD = 5.00
STEP = 'OS-07-1'
LANGS = ('zh', 'en', 'it')
CELLS = tuple(f'{a}->{a}' for a in LANGS) + tuple(f'{a}->{b}' for a in LANGS for b in LANGS if a != b)
POOLED = ('all', 'same', 'cross') + tuple('q:' + c for c in LANGS)
SET_NAMES = list(CELLS) + list(POOLED)
MIN_CELL = 30
TYPES = ('fl', 'tv', 'cv', 'xf', 'xt', 'n1', 'n2', 'n3', 'n4')
ID_RULE = re.compile(r'^fn1-(fl|tv|cv|xf|xt|n[1-4])-([a-z]+)-([hm])-[0-9]{4}-[0-9a-f]+$')

# arm -> (egress row, provider as the price file writes it, model, endpoint host key)
DENSE = {
    'text-embedding-3-small': ('E-02', 'OpenAI', 'openai/text-embedding-3-small', 'openrouter'),
    'BAAI/bge-m3': ('E-03', 'DeepInfra', 'BAAI/bge-m3', 'deepinfra'),
    'Qwen/Qwen3-Embedding-8B': ('E-03', 'DeepInfra', 'Qwen/Qwen3-Embedding-8B', 'deepinfra'),
    'Qwen/Qwen3-Embedding-4B': ('E-03', 'DeepInfra', 'Qwen/Qwen3-Embedding-4B', 'deepinfra'),
    'voyage-4-large': ('E-04', 'Voyage', 'voyage-4-large', 'voyage'),
    'voyage-finance-2': ('E-04', 'Voyage', 'voyage-finance-2', 'voyage'),
}
REFERENCE = 'text-embedding-3-small'
CANDIDATES = ['BAAI/bge-m3', 'Qwen/Qwen3-Embedding-8B', 'Qwen/Qwen3-Embedding-4B', 'voyage-4-large', 'voyage-finance-2']
LOCAL = 'intfloat/multilingual-e5-large'
EN_ONLY = {'voyage-finance-2'}
HOSTS = {'openrouter': 'openrouter.ai', 'deepinfra': 'api.deepinfra.com', 'voyage': 'api.voyageai.com'}
TOKENIZER = {'BAAI/bge-m3': 'BAAI/bge-m3', 'Qwen/Qwen3-Embedding-8B': 'Qwen/Qwen3-Embedding-8B',
             'Qwen/Qwen3-Embedding-4B': 'Qwen/Qwen3-Embedding-4B', 'voyage-4-large': 'voyageai/voyage-4-large',
             'voyage-finance-2': 'voyageai/voyage-finance-2', 'rerank-3': 'voyageai/rerank-2'}
QWEN_INSTRUCT = 'Instruct: Given a question about a company report, a financial authority report, a regulation or an accounting standard, retrieve the passages that answer it\nQuery:'
SIM_FLOOR = 0.65
PROBE_WORD = 'test'
PRICE = re.compile(r'^(?:[-*] )?`?price (E-[0-9]+) (\S+) (\S+) (\S+): \$?([0-9][0-9.eE+-]*)`?\s*$', re.M)
LOCK = threading.Lock()
A = None


def args(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument('command')
    for name in ('--chunks', '--vectors', '--docmap', '--manifest', '--items', '--priv', '--record', '--prices',
                 '--preflight-dir', '--repo', '--exp1-record'):
        p.add_argument(name, required=True)
    p.add_argument('--cap', type=float, default=CAP_USD)
    p.add_argument('--skip-host', action='append', default=[])
    p.add_argument('--dry', action='store_true')
    return p.parse_args(argv)


def P(name):
    return os.path.join(A.priv, name)


def jl_read(path):
    return [json.loads(l) for l in open(path, encoding='utf-8') if l.strip()] if os.path.exists(path) else []


def jl_write(path, rows):
    with open(path + '.tmp', 'w', encoding='utf-8') as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + '\n')
    os.replace(path + '.tmp', path)


def np_():
    import numpy
    return numpy


# ---------------------------------------------------------------- inputs
def load_dev(path):
    """The DEV half of golden v1 is the only item input; an item that is not `dev` raises (D-29, T-11-60)."""
    items = []
    for line in open(path, encoding='utf-8'):
        if not line.strip():
            continue
        it = json.loads(line)
        if it.get('split') != 'dev':
            raise ValueError(f'item {it.get("id")} has split {it.get("split")!r}: only DEV items are read')
        m = ID_RULE.match(it.get('id', ''))
        if not m:
            raise ValueError(f'item id {it.get("id")!r} is not in the registered form')
        it['_type'] = m.group(1)
        it['_qlang'] = it['language']
        it['_cell'] = f'{it["language"]}->{it.get("evidence_language") or it["language"]}'
        items.append(it)
    return items


def collapse(s):
    return ' '.join(str(s).split())


def load_chunks():
    """Every exported chunk (all versions) and the stored vectors; `usable` are the chunks that carry a vector."""
    np = np_()
    chunks = jl_read(A.chunks)
    V = np.load(A.vectors, mmap_mode='r')
    if len(V) != len(chunks):
        raise SystemExit('the vector file and the chunk file differ in length')
    has = ~np.isnan(np.asarray(V[:, 0]))
    return chunks, V, has


def docmap():
    return {d['document_id']: d for d in jl_read(A.docmap)}


def gold_of(items, chunks, dm):
    """Per answerable item: gold document ids (by file name) and the chunks whose text contains a gold quote, after
    runs of white space are collapsed on both sides and nothing else is changed (rule G4-1)."""
    by_name = {d['filename']: did for did, d in dm.items()}
    by_doc = {}
    for i, c in enumerate(chunks):
        by_doc.setdefault(c['document_id'], []).append(i)
    norm = {}
    out = {}
    for it in items:
        if not it['answerable']:
            continue
        docs, gold = [], set()
        for e in it.get('gold_evidence') or []:
            did = by_name.get(e['document'])
            if did is None:
                raise SystemExit(f'item {it["id"]}: its gold document is not in organisation R')
            docs.append(did)
            q = collapse(e['quote'])
            for i in by_doc.get(did, []):
                if i not in norm:
                    norm[i] = collapse(chunks[i]['content'])
                if q and q in norm[i]:
                    gold.add(i)
        out[it['id']] = {'docs': sorted(set(docs)), 'gold': sorted(gold)}
    return out


def cmd_check():
    items = load_dev(A.items)
    chunks, V, has = load_chunks()
    dm = docmap()
    g = gold_of(items, chunks, dm)
    ans = [it for it in items if it['answerable']]
    none = [it['id'] for it in ans if not g[it['id']]['gold']]
    usable_gold = sum(1 for it in ans if any(has[i] for i in g[it['id']]['gold']))
    jl_write(P('gold.jsonl'), [{'item_id': k, **v} for k, v in g.items()])
    res = {'dev_items_loaded': len(items), 'dev_items_in_file': sum(1 for l in open(A.items) if l.strip()),
           'answerable': len(ans), 'no_answer': len(items) - len(ans), 'chunks_exported': len(chunks),
           'chunks_with_vector': int(has.sum()), 'answerable_without_single_chunk_quote': len(none),
           'answerable_with_gold_chunk_carrying_vector': usable_gold}
    json.dump(res, open(P('check.json'), 'w'), indent=1)
    print(json.dumps(res, indent=1))


# ---------------------------------------------------------------- tokenizers, prices, DEV index
_E, _tok = None, {}


def ntok(s):
    global _E
    if _E is None:
        import tiktoken
        _E = tiktoken.get_encoding('cl100k_base')
    return len(_E.encode(s, disallowed_special=()))


def tok_counts(model_key, texts):
    """Per-text token counts by the model's own tokenizer (cl100k_base for the reference); UTF-8 bytes as an upper
    bound when a tokenizer cannot be loaded."""
    if model_key == REFERENCE:
        return [ntok(t) for t in texts]
    if model_key not in _tok:
        try:
            from transformers import AutoTokenizer
            _tok[model_key] = AutoTokenizer.from_pretrained(TOKENIZER[model_key])
        except Exception:
            _tok[model_key] = None
    T = _tok[model_key]
    if T is None:
        return [len(t.encode('utf-8')) for t in texts]
    out = []
    for i in range(0, len(texts), 512):
        out += [len(x) for x in T(list(texts[i:i + 512]), add_special_tokens=True)['input_ids']]
    return out


def prices():
    return {(p, m, u): (row, float(x)) for row, p, m, u, x in PRICE.findall(open(A.prices, encoding='utf-8').read())}


def record_text():
    return open(A.record, encoding='utf-8').read()


def allowed(row):
    return re.search(r'^egress ' + re.escape(row) + r': allowed\s*$', record_text(), re.M) is not None


def dropped_by_g16():
    t = open(A.exp1_record, encoding='utf-8').read()
    return {n for n, w in re.findall(r'^G1-6 (\S+): (.+?)\s*$', t, re.M) if w in ('dropped', 'binding candidate dropped')}


def query_text(arm, q):
    return f'{QWEN_INSTRUCT}{q}' if arm.startswith('Qwen/') else q


def dev_groups():
    return {r['group_id'] for r in csv.DictReader(open(A.manifest, encoding='utf-8')) if r['split'] == 'dev'}


def token_table(chunks, idx):
    """cl100k_base and per-model token counts of the usable chunks, cached privately (counts only)."""
    path = P('chunk-tokens.json')
    if os.path.exists(path):
        t = json.load(open(path))
        if t.get('n') == len(idx):
            return t
    texts = [chunks[i]['content'] for i in idx]
    t = {'n': len(idx), 'ids': [chunks[i]['id'] for i in idx], REFERENCE: tok_counts(REFERENCE, texts)}
    for arm in CANDIDATES:
        if arm == 'Qwen/Qwen3-Embedding-4B' and 'Qwen/Qwen3-Embedding-8B' in t:
            t[arm] = t['Qwen/Qwen3-Embedding-8B']
            continue
        t[arm] = tok_counts(arm, texts)
    t['rerank-3'] = tok_counts('rerank-3', texts)
    json.dump(t, open(path, 'w'))
    return t


def candidate_state(t):
    """Registered status of every dense candidate before the run (rule G4-3), from the record, the price file and exp1."""
    st, drop = {}, dropped_by_g16()
    for arm in CANDIDATES:
        row, provider, model, _ = DENSE[arm]
        if arm in drop:
            st[arm] = 'not run (dropped by G1-6)'
        elif not allowed(row):
            st[arm] = 'not run (owner decision 11)'
        elif (provider, model, 'tokens') not in t:
            st[arm] = 'not run (no price line)'
        else:
            st[arm] = 'to run'
    st[LOCAL] = 'not run (dropped by G1-6)' if LOCAL in drop else 'to run'
    return st


def question_tokens(items, arm):
    qs = [it for it in items if arm not in EN_ONLY or it['_qlang'] == 'en' and (not it['answerable'] or it['_cell'] == 'en->en')]
    return sum(tok_counts(arm, [query_text(arm, it['question']) for it in qs])), len(qs)


def cmd_index():
    np = np_()
    items = load_dev(A.items)
    chunks, V, has = load_chunks()
    dm = docmap()
    usable = [i for i in range(len(chunks)) if has[i]]
    tt = token_table(chunks, usable)
    pos = {i: k for k, i in enumerate(usable)}
    dg = dev_groups()
    pr = prices()
    st = candidate_state(pr)
    runs = [a for a in CANDIDATES if st[a] == 'to run']

    def cost(k, i):
        c = 0.0
        for a in runs:
            if a in EN_ONLY and chunks[i]['language'] != 'en':
                continue
            row, provider, model, _ = DENSE[a]
            c += tt[a][k] * pr[(provider, model, 'tokens')][1]
        return c
    fixed = 0.0
    q_te3s, _ = question_tokens(items, REFERENCE)
    fixed += q_te3s * pr[('OpenAI', 'openai/text-embedding-3-small', 'tokens')][1]
    for a in runs:
        row, provider, model, _ = DENSE[a]
        fixed += question_tokens(items, a)[0] * pr[(provider, model, 'tokens')][1]
    core = [i for i in usable if (dm.get(chunks[i]['document_id']) or {}).get('group_id') in dg]
    others = sorted((i for i in usable if (dm.get(chunks[i]['document_id']) or {}).get('group_id') not in dg), key=lambda i: chunks[i]['id'])
    random.Random(INDEX_SEED).shuffle(others)
    tokens = sum(tt[REFERENCE][pos[i]] for i in core)
    spend = fixed + sum(cost(pos[i], i) for i in core)
    if tokens > INDEX_MAX_TOKENS or spend > A.cap:
        raise SystemExit(f'the DEV groups alone exceed the registered bound: {tokens} tokens, ${spend:.4f}')
    chosen, stop = list(core), 'all chunks of the other groups'
    for i in others:
        k = pos[i]
        nt, nc = tokens + tt[REFERENCE][k], spend + cost(k, i)
        if nt > INDEX_MAX_TOKENS:
            stop = 'token bound 12 M'; break
        if nc > A.cap:
            stop = f'estimate bound ${A.cap:.2f}'; break
        chosen.append(i); tokens, spend = nt, nc
    chosen.sort()
    jl_write(P('dev-index.jsonl'), [{'chunk_id': chunks[i]['id']} for i in chosen])
    res = {'index_chunks': len(chosen), 'index_tokens_cl100k': tokens, 'dev_group_chunks': len(core),
           'sampled_other_chunks': len(chosen) - len(core), 'other_chunks_available': len(others), 'stopped_by': stop,
           'estimate_exp2_usd_upper': round(spend, 6), 'candidates_counted': runs, 'seed': INDEX_SEED}
    json.dump(res, open(P('dev-index.json'), 'w'), indent=1)
    print(json.dumps(res, indent=1))


def index_positions(chunks):
    ids = [r['chunk_id'] for r in jl_read(P('dev-index.jsonl'))]
    at = {c['id']: i for i, c in enumerate(chunks)}
    return [at[x] for x in ids]


def cmd_count():
    items = load_dev(A.items)
    chunks, V, has = load_chunks()
    usable = [i for i in range(len(chunks)) if has[i]]
    tt = token_table(chunks, usable)
    pos = {i: k for k, i in enumerate(usable)}
    idx = index_positions(chunks)
    pr = prices()
    st = candidate_state(pr)
    res = {'questions': {}, 'arms': {}}
    q, n = question_tokens(items, REFERENCE)
    res['arms'][REFERENCE] = {'provider': 'OpenAI', 'model': 'openai/text-embedding-3-small', 'question_tokens': q,
                              'questions': n, 'index_tokens': 0, 'probe_tokens': 2, 'total': q + 2}
    for a in CANDIDATES:
        row, provider, model, _ = DENSE[a]
        cs = [i for i in idx if a not in EN_ONLY or chunks[i]['language'] == 'en']
        it_tok = sum(tt[a][pos[i]] for i in cs)
        q, n = question_tokens(items, a)
        res['arms'][a] = {'provider': provider, 'model': model, 'status_before_run': st[a], 'index_chunks': len(cs),
                          'index_tokens': it_tok, 'question_tokens': q, 'questions': n, 'probe_tokens': 2,
                          'total': it_tok + q + 2 if st[a] == 'to run' else 0}
    tot = 0.0
    for a, r in res['arms'].items():
        if r['total']:
            tot += r['total'] * pr[(r['provider'], r['model'], 'tokens')][1]
    res['estimate_exp2_usd'] = round(tot, 6)
    res['local'] = {LOCAL: st[LOCAL]}
    json.dump(res, open(P('count-exp2.json'), 'w'), indent=1)
    print(json.dumps(res, indent=1))


# ---------------------------------------------------------------- paid calls
class Capped(Exception):
    pass


class HostDown(Exception):
    pass


def spent(table, path):
    return sum(l['quantity'] * table[(l['provider'], l['model'], l['unit'])][1] for l in jl_read(path))


class Budget:
    """Reservation before every paid call: the call that would take the usage file's total above the cap is refused."""

    def __init__(self, cap, usage_path):
        self.cap, self.t, self.path = cap, prices(), usage_path
        self.base = spent(self.t, usage_path)
        self.inflight = 0.0

    def price(self, provider, model, unit):
        if (provider, model, unit) not in self.t:
            raise PermissionError(f'no price line for {provider} {model} {unit}')
        return self.t[(provider, model, unit)][1]

    def reserve(self, parts):
        cost = sum(q * self.price(*k) for k, q in parts)
        with LOCK:
            if self.base + self.inflight + cost > self.cap + 1e-12:
                raise Capped(f'call refused: ${self.base + self.inflight:.4f} spent or reserved + ${cost:.4f} > cap ${self.cap:.2f}')
            self.inflight += cost
        return cost

    def settle(self, reserved, provider, model, unit, quantity, extra):
        with LOCK:
            self.inflight -= reserved
            if not isinstance(quantity, int) or isinstance(quantity, bool) or quantity < 0:
                raise SystemExit(f'a paid call of {provider} {model} reported no usage quantity: stop')
            line = {'step': STEP, 'provider': provider, 'model': model, 'unit': unit, 'quantity': quantity, 'reported_by': 'response'}
            line.update(extra)
            with open(self.path, 'a', encoding='utf-8') as f:
                f.write(json.dumps(line) + '\n')
            self.base += quantity * self.price(provider, model, unit)

    def release(self, reserved):
        with LOCK:
            self.inflight -= reserved


def post(url, body, tries=5):
    h = {'Content-Type': 'application/json', 'Authorization': 'Bearer proxy-injected'}
    delay, last = 2, None
    for _ in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=json.dumps(body).encode(), headers=h), timeout=180) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            last = e.code
            if e.code in (401, 403, 407):
                raise HostDown(e.code)
            if e.code == 402:
                raise SystemExit(f'{url}: HTTP 402 from the provider: stop')
            if e.code not in (408, 409, 425, 429, 500, 502, 503, 504):
                break
        except (HostDown, SystemExit):
            raise
        except Exception as e:
            last = type(e).__name__
        time.sleep(delay); delay *= 2
    raise RuntimeError(f'HTTP {last}')


def embed_request(arm, texts, kind):
    row, provider, model, ep = DENSE[arm]
    if ep == 'openrouter':
        r = post('https://openrouter.ai/api/v1/embeddings', {'model': model, 'input': texts, 'encoding_format': 'float'})
        q = r['usage']['prompt_tokens']
    elif ep == 'deepinfra':
        b = {'model': model, 'input': texts, 'encoding_format': 'float'}
        if model.startswith('Qwen/'):
            b['dimensions'] = 1024
        r = post('https://api.deepinfra.com/v1/openai/embeddings', b)
        q = r['usage']['prompt_tokens']
    else:
        r = post('https://api.voyageai.com/v1/embeddings', {'model': model, 'input': texts, 'input_type': kind})
        q = r['usage']['total_tokens']
    return [d['embedding'] for d in sorted(r['data'], key=lambda d: d['index'])], q


def embed_call(arm, texts, kind, budget, est_tokens):
    row, provider, model, ep = DENSE[arm]
    if not allowed(row):
        raise PermissionError(f'vendor row {row} is not allowed')
    if A.dry:
        rng = __import__('numpy').random.default_rng(abs(hash((arm, kind, texts[0][:20]))) % (2 ** 32))
        return rng.standard_normal((len(texts), 64)).tolist()
    reserved = budget.reserve([((provider, model, 'tokens'), est_tokens)])
    try:
        vecs, q = embed_request(arm, texts, kind)
    except BaseException:
        budget.release(reserved)
        raise
    budget.settle(reserved, provider, model, 'tokens', q, {'arm': arm, 'kind': kind, 'items': len(texts)})
    return vecs


def probe_host(ep, arm, budget, probes):
    """Before the first paid call to a host: one small request with a fixed test word (paid, one usage line)."""
    host = HOSTS[ep]
    if host in probes:
        return probes[host]
    if host in A.skip_host:
        probes[host] = 'skipped'
        return 'skipped'
    if A.dry:
        probes[host] = 'ok'
        return 'ok'
    try:
        embed_call(arm, [PROBE_WORD], 'query', budget, 16)
        probes[host] = 'ok'
    except HostDown as e:
        probes[host] = f'HTTP {e.args[0]}'
    json.dump(probes, open(P('hosts.json'), 'w'), indent=1)
    return probes[host]


def unit_norm(v):
    np = np_()
    v = np.asarray(v, dtype=np.float32)
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def dense_vectors(arm, texts, kind, budget, tag):
    np = np_()
    d = P(f'vec/{arm.replace("/", "__")}-{tag}'); os.makedirs(d, exist_ok=True)
    lim = {'openrouter': (128, 100000), 'deepinfra': (64, 60000), 'voyage': (128, 100000)}[DENSE[arm][3]]
    counts = tok_counts(arm, texts)
    parts, i = [], 0
    while i < len(texts):
        j, n = i, 0
        while j < len(texts) and j - i < lim[0] and (j == i or n + counts[j] <= lim[1]):
            n += counts[j]; j += 1
        p = f'{d}/{i:06d}-{j:06d}.npy'
        if os.path.exists(p):
            parts.append(np.load(p))
        else:
            v = np.asarray(embed_call(arm, texts[i:j], kind, budget, int(math.ceil(n * 1.02)) + 8), dtype=np.float32)
            np.save(p, v); parts.append(v)
            print(arm, tag, j, '/', len(texts), f'spent ${budget.base:.4f}', flush=True)
        i = j
    return unit_norm(np.concatenate(parts))


# ---------------------------------------------------------------- lexical, fusion, metrics
_stem = {}


def base_tokens(text, lang, stem=False):
    t = unicodedata.normalize('NFKC', text).replace('’', "'").lower()
    t = unicodedata.normalize('NFC', ''.join(ch for ch in unicodedata.normalize('NFD', t) if not unicodedata.combining(ch)))
    out = []
    for han, other in re.findall(r'([㐀-鿿豈-﫿]+)|([^㐀-鿿豈-﫿]+)', t):
        if han:
            out += [han] if len(han) == 1 else [han[k:k + 2] for k in range(len(han) - 1)]
        else:
            words = re.findall(r'\w+', other)
            if stem and lang in ('en', 'it'):
                import snowballstemmer
                s = _stem.setdefault(lang, snowballstemmer.stemmer('english' if lang == 'en' else 'italian'))
                words = s.stemWords(words)
            out += words
    return out


class BM25:
    def __init__(self, texts, langs, stem):
        self.stem = stem
        docs = [base_tokens(t, l, stem) for t, l in zip(texts, langs)]
        self.N = len(docs); avg = sum(map(len, docs)) / max(self.N, 1); df = {}
        k1, b = 1.2, 0.75
        self.post = {}
        for i, d in enumerate(docs):
            tf = {}
            for w in d:
                tf[w] = tf.get(w, 0) + 1
            for w, f in tf.items():
                df[w] = df.get(w, 0) + 1
                self.post.setdefault(w, []).append((i, f * (k1 + 1) / (f + k1 * (1 - b + b * len(d) / avg))))
        self.idf = {w: math.log(1 + (self.N - n + 0.5) / (n + 0.5)) for w, n in df.items()}

    def scores(self, items, cols=None):
        np = np_()
        S = np.zeros((len(items), self.N), dtype=np.float32)
        for qi, it in enumerate(items):
            for w in set(base_tokens(it['question'], it['_qlang'], self.stem)):
                for i, s in self.post.get(w, []):
                    S[qi, i] += self.idf[w] * s
        return S


def rank(S, k=100):
    np = np_()
    k = min(k, S.shape[1])
    part = np.argpartition(-S, k - 1, axis=1)[:, :k]
    vals = np.take_along_axis(S, part, axis=1)
    order = np.lexsort((part, -vals), axis=1)
    idx = np.take_along_axis(part, order, axis=1)
    return idx, np.take_along_axis(S, idx, axis=1)


def rrf(a_idx, b_idx, k=60, top=100):
    np = np_()
    out, best = [], []
    for ra, rb in zip(a_idx, b_idx):
        s = {}
        for r, i in enumerate(ra):
            s[int(i)] = s.get(int(i), 0) + 1 / (k + r + 1)
        for r, i in enumerate(rb):
            s[int(i)] = s.get(int(i), 0) + 1 / (k + r + 1)
        o = sorted(s, key=lambda i: (-s[i], i))[:top]
        out.append(o + [o[-1]] * (top - len(o))); best.append([s[i] for i in o] + [0.0] * (top - len(o)))
    return np.asarray(out), np.asarray(best)


METRICS = ('doc_at_1', 'doc_at_10', 'recall_at_10', 'recall_at_50', 'mrr', 'ndcg_at_10')


def per_item(idx, items, cols, gold, doc_of):
    """idx: per item the ranked positions into `cols` (global chunk numbers). Binary gold-passage hits."""
    rows = []
    for qi, it in enumerate(items):
        if not it['answerable']:
            continue
        g = gold[it['id']]
        gs, gd = set(g['gold']), set(g['docs'])
        ranked = [cols[i] for i in idx[qi]]
        first = next((r for r, c in enumerate(ranked[:100]) if c in gs), None)
        dcg = sum(1 / math.log2(r + 2) for r, c in enumerate(ranked[:10]) if c in gs)
        idcg = sum(1 / math.log2(r + 2) for r in range(min(len(gs), 10)))
        rows.append({'id': it['id'], 'cell': it['_cell'], 'type': it['_type'], 'category': it.get('category'),
                     'gold_rank': None if first is None else first + 1,
                     'doc_at_1': float(doc_of[ranked[0]] in gd), 'doc_at_10': float(any(doc_of[c] in gd for c in ranked[:10])),
                     'recall_at_10': float(first is not None and first < 10), 'recall_at_50': float(first is not None and first < 50),
                     'mrr': 1.0 / (first + 1) if first is not None else 0.0, 'ndcg_at_10': dcg / idcg if idcg else 0.0})
    return rows


def set_members(cell):
    a, b = cell.split('->')
    return {'all', 'same' if a == b else 'cross', 'q:' + a, cell}


_boot = {}


def boot_idx(set_name, n):
    np = np_()
    if (set_name, n) not in _boot:
        _boot[(set_name, n)] = np.random.default_rng(SEED).integers(0, n, size=(10000, n))
    return _boot[(set_name, n)]


def paired(mine, ref, m, set_name):
    np = np_()
    d = np.asarray([r[m] - ref[r['id']][m] for r in mine])
    bs = d[boot_idx(set_name, len(d))].mean(axis=1)
    return {'mean': float(d.mean()), 'low': float(np.percentile(bs, 2.5)), 'high': float(np.percentile(bs, 97.5))}


def summarise(rows, ref_rows=None, applicable=None):
    np = np_()
    out = {}
    ref = {r['id']: r for r in ref_rows} if ref_rows is not None else None
    for s in SET_NAMES:
        if applicable is not None and s not in applicable:
            continue
        mine = [r for r in rows if s in set_members(r['cell'])]
        if not mine:
            out[s] = {'n': 0}
            continue
        e = {'n': len(mine), 'metrics': {m: float(np.mean([r[m] for r in mine])) for m in METRICS}}
        if ref is not None:
            e['diff'] = {m: paired(mine, ref, m, s) for m in ('recall_at_10', 'doc_at_1', 'doc_at_10', 'recall_at_50', 'mrr', 'ndcg_at_10')}
        out[s] = e
    return out


def sizes(items):
    cells = {c: sum(1 for it in items if it['answerable'] and it['_cell'] == c) for c in CELLS}
    s = dict(cells)
    s['all'] = sum(cells.values()); s['same'] = sum(cells[c] for c in CELLS if c.split('->')[0] == c.split('->')[1])
    s['cross'] = s['all'] - s['same']
    for c in LANGS:
        s['q:' + c] = sum(cells[x] for x in CELLS if x.startswith(c + '->'))
    return s


def auroc(top1, items, code):
    pos = [float(top1[i]) for i, it in enumerate(items) if it['answerable'] and it['_qlang'] == code and top1[i] is not None]
    neg = [float(top1[i]) for i, it in enumerate(items) if not it['answerable'] and it['_qlang'] == code and top1[i] is not None]
    if not pos or not neg:
        return None
    return sum((p > n) + 0.5 * (p == n) for p in pos for n in neg) / (len(pos) * len(neg))


def slices(rows):
    """Overall, per question language, per cell, per category, per type: n and the means of the metrics."""
    np = np_()
    groups = {'overall': {'all': rows}, 'question_language': {}, 'cell': {}, 'category': {}, 'type': {}}
    for r in rows:
        groups['question_language'].setdefault(r['cell'].split('->')[0], []).append(r)
        groups['cell'].setdefault(r['cell'], []).append(r)
        groups['category'].setdefault(r['category'], []).append(r)
        groups['type'].setdefault(r['type'], []).append(r)
    return {g: {k: {'n': len(v), **{m: float(np.mean([x[m] for x in v])) for m in METRICS}} for k, v in sorted(d.items())}
            for g, d in groups.items()}


# ---------------------------------------------------------------- run (step OS-07-1)
def need_preflight():
    p = os.path.join(A.preflight_dir, f'preflight-{STEP}.txt')
    lines = [l.strip() for l in open(p).read().splitlines() if l.strip()] if os.path.exists(p) else []
    if not lines or lines[-1] != 'ok preflight' or any(l.startswith('FAIL') for l in lines):
        sys.exit(f'refused: {p} does not end with "ok preflight"')


def write_head():
    open(P('run-head.txt'), 'w').write(subprocess.check_output(['git', '-C', A.repo, 'rev-parse', 'HEAD'], text=True))


def cmd_run():
    np = np_()
    if A.dry and os.path.exists(P('usage.jsonl')):
        sys.exit('refused: --dry on a directory that holds a usage file')
    if not A.dry:
        need_preflight()
    write_head()
    items = load_dev(A.items)
    chunks, V, has = load_chunks()
    dm = docmap()
    gold = {r['item_id']: r for r in jl_read(P('gold.jsonl'))}
    doc_of = [c['document_id'] for c in chunks]
    usable = [i for i in range(len(chunks)) if has[i]]
    index = index_positions(chunks)
    pr = prices()
    st = candidate_state(pr)
    budget = Budget(A.cap, P('usage.jsonl'))
    probes = json.load(open(P('hosts.json'))) if os.path.exists(P('hosts.json')) else {}
    status, notes, per, ranked_top1 = {}, {}, {}, {}
    ans_sizes = sizes(items)

    # arm 0: question embeddings through the product's route; chunk vectors as stored in R
    row, provider, model, ep = DENSE[REFERENCE]
    if not allowed('E-01') or not allowed(row):
        sys.exit('plan 11-07 stopped: egress E-01 or E-02 not allowed')
    h = probe_host(ep, REFERENCE, budget, probes)
    if h not in ('ok',):
        sys.exit(f'waiting for the owner: OS-07-1 (host {HOSTS[ep]} not reached through the proxy, {h})')
    Q0 = dense_vectors(REFERENCE, [it['question'] for it in items], 'query', budget, 'questions')
    D0 = unit_norm(np.asarray(V[usable], dtype=np.float32)) if not A.dry else unit_norm(np.random.default_rng(1).standard_normal((len(usable), Q0.shape[1])))
    S0 = Q0 @ D0.T
    i0, t0 = rank(S0)
    per[REFERENCE] = per_item(i0, items, usable, gold, doc_of); status[REFERENCE] = 'run'
    ranked_top1[REFERENCE] = t0[:, 0]
    jl_write(P('ranks.jsonl'), [{'item_id': it['id'], 'answerable': it['answerable'],
                                  'gold_rank': next((r['gold_rank'] for r in per[REFERENCE] if r['id'] == it['id']), None)}
                                 for it in items])
    jl_write(P('top-arm0.jsonl'), [{'item_id': it['id'], 'chunk_ids': [chunks[usable[k]]['id'] for k in i0[qi]],
                                     'document_ids': [doc_of[usable[k]] for k in i0[qi]], 'scores': [round(float(x), 6) for x in t0[qi]]}
                                    for qi, it in enumerate(items)])
    # gold similarity per item (rule G4-6)
    upos = {g: k for k, g in enumerate(usable)}
    gsim = {}
    for qi, it in enumerate(items):
        if it['answerable']:
            ks = [upos[g] for g in gold[it['id']]['gold'] if g in upos]
            gsim[it['id']] = float(S0[qi, ks].max()) if ks else None

    # arm 1 and its stemmed variant on the same chunks
    texts = [chunks[i]['content'] for i in usable]; langs = [chunks[i]['language'] for i in usable]
    lex = {}
    for name, stem in (('bm25-base', False), ('bm25-stemmed', True)):
        S = BM25(texts, langs, stem).scores(items)
        lex[name] = rank(S)
        per[name] = per_item(lex[name][0], items, usable, gold, doc_of); status[name] = 'run'
        ranked_top1[name] = lex[name][1][:, 0]
        del S
    fi, ft = rrf(lex['bm25-base'][0], i0)
    per['rrf-bm25+' + REFERENCE] = per_item(fi, items, usable, gold, doc_of); status['rrf-bm25+' + REFERENCE] = 'run'
    ranked_top1['rrf-bm25+' + REFERENCE] = ft[:, 0]
    pool = {it['id']: [chunks[usable[k]]['id'] for k in rrf(lex['bm25-base'][0][qi:qi + 1], i0[qi:qi + 1], top=50)[0][0]]
            for qi, it in enumerate(items)}
    json.dump(pool, open(P('pool.json'), 'w'))

    # the reference again on the DEV index, from its stored vectors (no cost)
    ipos = [upos[g] for g in index]
    Si = S0[:, ipos]
    ii, ti = rank(Si)
    ref_index = per_item(ii, items, index, gold, doc_of)
    en_cols = [k for k, g in enumerate(index) if chunks[g]['language'] == 'en']
    Sie = np.full_like(Si, -np.inf); Sie[:, en_cols] = Si[:, en_cols]
    ref_index_en = per_item(rank(Sie)[0], items, index, gold, doc_of)
    del S0
    bm_index = BM25([chunks[g]['content'] for g in index], [chunks[g]['language'] for g in index], False).scores(items)
    bi = rank(bm_index)[0]
    bm_index_en = bm_index.copy(); mask = np.ones(len(index), bool); mask[en_cols] = False; bm_index_en[:, mask] = -np.inf
    bie = rank(bm_index_en)[0]
    del bm_index, bm_index_en

    # candidates by rising estimate
    count = json.load(open(P('count-exp2.json')))
    order = sorted([a for a in CANDIDATES if st[a] == 'to run'], key=lambda a: count['arms'][a]['total'] * pr[(DENSE[a][1], DENSE[a][2], 'tokens')][1])
    for a in CANDIDATES:
        if st[a] != 'to run':
            status[a] = st[a]
    for a in order:
        row, provider, model, ep = DENSE[a]
        h = probe_host(ep, a, budget, probes)
        if h == 'skipped':
            status[a] = 'not run (host not reachable)'; continue
        if h != 'ok':
            json.dump({'status': status, 'hosts': probes}, open(P('results-partial.json'), 'w'), indent=1)
            sys.exit(f'waiting for the owner: OS-07-1 (host {HOSTS[ep]} not reached through the proxy, {h})')
        cols = [g for g in index if a not in EN_ONLY or chunks[g]['language'] == 'en']
        qi_ = [qi for qi, it in enumerate(items) if a not in EN_ONLY or it['_qlang'] == 'en' and (not it['answerable'] or it['_cell'] == 'en->en')]
        try:
            D = dense_vectors(a, [chunks[g]['content'] for g in cols], 'document', budget, 'index')
            Q = dense_vectors(a, [query_text(a, items[qi]['question']) for qi in qi_], 'query', budget, 'questions')
        except Capped as e:
            status[a] = 'not run (cap)'; notes[a] = str(e); continue
        S = np.full((len(items), len(index)), -np.inf, dtype=np.float32)
        ccols = [k for k, g in enumerate(index) if a not in EN_ONLY or chunks[g]['language'] == 'en']
        S[np.ix_(qi_, ccols)] = Q @ D.T
        idx, top = rank(S)
        sub = [items[qi] for qi in qi_]
        per[a] = per_item(idx[qi_], sub, index, gold, doc_of); status[a] = 'run'
        t1 = np.full(len(items), np.nan); t1[qi_] = top[qi_, 0]; ranked_top1[a] = t1
        fi, ft = rrf(bie if a in EN_ONLY else bi, idx)
        per['rrf-bm25+' + a] = per_item(fi[qi_], sub, index, gold, doc_of); status['rrf-bm25+' + a] = 'run'
        t1 = np.full(len(items), np.nan); t1[qi_] = ft[qi_, 0]; ranked_top1['rrf-bm25+' + a] = t1
        del S
    status[LOCAL] = st[LOCAL] if st[LOCAL] != 'to run' else 'not run (local model not loadable)'

    # results file (the shape `phase11_checks.py readings` reads) and tables
    arms = []
    names = [REFERENCE, 'bm25-base', 'bm25-stemmed', 'rrf-bm25+' + REFERENCE] + CANDIDATES + [LOCAL] + ['rrf-bm25+' + a for a in CANDIDATES]
    for name in names:
        base = name[len('rrf-bm25+'):] if name.startswith('rrf-bm25+') else name
        s = status.get(name) or (status.get(base) if status.get(base, '').startswith('not run') else 'not run (cap)')
        kind = 'fusion' if name.startswith('rrf-') else ('lexical' if name.startswith('bm25') else 'dense')
        e = {'name': name, 'kind': kind, 'paid': base in DENSE, 'status': s}
        if base in EN_ONLY:
            e['applicable'] = ['en->en']
        if s == 'run':
            if name == REFERENCE:
                ref = None
            elif base in CANDIDATES:
                ref = ref_index_en if base in EN_ONLY else ref_index
            else:
                ref = per[REFERENCE]
            e['sets'] = summarise(per[name], ref, e.get('applicable'))
            e['index'] = 'dev-index' if base in CANDIDATES else 'all chunks with a stored vector'
            tt = ranked_top1[name]
            e['auroc'] = {c: auroc([None if (isinstance(x, float) and math.isnan(x)) else x for x in tt], items, c) for c in (['en'] if base in EN_ONLY else LANGS)}
        if name in notes:
            e['note'] = notes[name]
        arms.append(e)
    res = {'reference': REFERENCE, 'sets': ans_sizes, 'arms': arms,
           'reference_dev_index': {'sets': summarise(ref_index), 'sets_en_chunks': summarise(ref_index_en, applicable=['en->en'])},
           'bootstrap': {'resamples': 10000, 'seed': SEED}, 'hosts': probes,
           'n_noanswer': {c: sum(1 for it in items if not it['answerable'] and it['_qlang'] == c) for c in LANGS},
           'dry': bool(A.dry)}
    json.dump(res, open(P('results.json'), 'w'), indent=1)
    tables = {'arms': {}, 'g4_6': {}, 'stemmed_vs_base': {}}
    for name, rows in per.items():
        tables['arms'][name] = slices(rows)
        tt = ranked_top1[name]
        tables['arms'][name]['auroc'] = {c: auroc([None if (isinstance(x, float) and math.isnan(x)) else x for x in tt], items, c) for c in LANGS}
    tables['arms']['reference@dev-index'] = slices(ref_index)
    for cell in list(CELLS) + list(POOLED):
        mine = [it for it in items if it['answerable'] and cell in set_members(it['_cell'])]
        sims = [gsim[it['id']] for it in mine if gsim.get(it['id']) is not None]
        qi_of = {it['id']: qi for qi, it in enumerate(items)}
        low = [float(ranked_top1[REFERENCE][qi_of[it['id']]]) < SIM_FLOOR for it in mine]
        tables['g4_6'][cell] = {'n': len(mine), 'gold_similarity_mean': float(np.mean(sims)) if sims else None,
                                'gold_found': len(sims), 'top1_below_0_65_share': float(np.mean(low)) if low else None}
    na = {c: [float(ranked_top1[REFERENCE][qi]) for qi, it in enumerate(items) if not it['answerable'] and it['_qlang'] == c] for c in LANGS}
    tables['g4_6']['no_answer_top1_mean'] = {c: float(np.mean(v)) if v else None for c, v in na.items()}
    base = {r['id']: r for r in per['bm25-base']}
    for cell in list(CELLS) + list(POOLED):
        mine = [r for r in per['bm25-stemmed'] if cell in set_members(r['cell'])]
        tables['stemmed_vs_base'][cell] = {'n': len(mine), **({m: paired(mine, base, m, cell) for m in ('recall_at_10', 'doc_at_1')} if mine else {})}
    json.dump(tables, open(P('tables.json'), 'w'), indent=1)
    print(f'{STEP} exp2 spent ${budget.base:.4f} in all (usage file)', json.dumps(status))


if __name__ == '__main__':
    A = args()
    os.makedirs(A.priv, exist_ok=True)
    {'check': cmd_check, 'index': cmd_index, 'count': cmd_count, 'run': cmd_run}.get(A.command, lambda: sys.exit('unknown subcommand'))()
