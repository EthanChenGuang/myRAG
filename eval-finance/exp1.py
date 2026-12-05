"""Plan 11-03 first experiment (rules G1-1 to G1-9, G5-14, V-5 to V-7, V-11, V-16). In memory; no database, no Supabase.

<venv>/bin/python -I exp1.py <subset|count|providers|questions|arms|rerank> --corpus .. --manifest .. --overlap .. --priv ..
    --record .. --prices .. --preflight-dir .. --repo .. --packs .. [--for questions|arms|rerank] [--budget USD] [--cap USD]

Every path comes from an argument. Private outputs go to --priv (git-ignored). Requests to the embedding and rerank hosts
carry a placeholder credential that the proxy replaces on the wire. The one key read is the Anthropic key of rule V-16,
taken from MYRAG_EVAL_ANTHROPIC_KEY by the repository's own guard (credentials.py of --repo), held in memory only and
passed only to the SDK client; it is never an argument, printed, logged or written.
"""
import argparse, csv, hashlib, importlib.util, json, math, os, random, re, subprocess, sys, threading, time
import urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

SEED = 20261128
WINDOW = 400                    # cl100k_base tokens per chunk, heading prefix included
PER_LANG_CAP = 2000             # chunks per passage language (rule G5-14)
DOC_BLOCK = 100                  # chunks taken per document, one contiguous block at a seeded offset
LANGS = ('zh', 'en', 'it')
CELLS = tuple(f'{a}->{a}' for a in LANGS) + tuple(f'{a}->{b}' for a in LANGS for b in LANGS if a != b)
PER_CELL, PER_NOANS = 100, 40
MIN_PASSAGE = 60                # tokens of body for a question passage
Q_INPUT_LIMIT, Q_MAX_TOKENS = 1500, 1024
CAP_USD = 3.00
QMODEL = 'claude-haiku-5-5'
ANTHROPIC_BASE = 'https://api.anthropic.com'
LANG_NAME = {'zh': 'Simplified Chinese', 'en': 'English', 'it': 'Italian'}

# arm -> (egress row, provider as the price file writes it, model, endpoint)
DENSE = {
    'text-embedding-3-small': ('E-02', 'OpenAI', 'openai/text-embedding-3-small', 'openrouter'),
    'BAAI/bge-m3': ('E-03', 'DeepInfra', 'BAAI/bge-m3', 'deepinfra'),
    'Qwen/Qwen3-Embedding-8B': ('E-03', 'DeepInfra', 'Qwen/Qwen3-Embedding-8B', 'deepinfra'),
    'Qwen/Qwen3-Embedding-4B': ('E-03', 'DeepInfra', 'Qwen/Qwen3-Embedding-4B', 'deepinfra'),
    'voyage-4-large': ('E-04', 'Voyage', 'voyage-4-large', 'voyage'),
    'voyage-finance-2': ('E-04', 'Voyage', 'voyage-finance-2', 'voyage'),
}
DENSE_ORDER = ['text-embedding-3-small', 'BAAI/bge-m3', 'Qwen/Qwen3-Embedding-8B', 'Qwen/Qwen3-Embedding-4B', 'voyage-4-large', 'voyage-finance-2']
REFERENCE = 'text-embedding-3-small'
EN_ONLY = {'voyage-finance-2'}
RERANK = {'rerank-3': ('E-04', 'Voyage', 'rerank-3', 'tokens'), 'rerank-v5.0-pro': ('E-05', 'Cohere', 'rerank-v5.0-pro', 'searches')}
LOCAL = ('intfloat/multilingual-e5-large', 'intfloat/multilingual-e5-large')
TOKENIZER = {'BAAI/bge-m3': 'BAAI/bge-m3', 'Qwen/Qwen3-Embedding-8B': 'Qwen/Qwen3-Embedding-8B',
             'Qwen/Qwen3-Embedding-4B': 'Qwen/Qwen3-Embedding-4B', 'voyage-4-large': 'voyageai/voyage-4-large',
             'voyage-finance-2': 'voyageai/voyage-finance-2', 'rerank-3': 'voyageai/rerank-2'}
QWEN_INSTRUCT = 'Instruct: Given a question about a company report, a financial authority report, a regulation or an accounting standard, retrieve the passages that answer it\nQuery:'
POOL_K = 50

A = None


def args():
    p = argparse.ArgumentParser()
    p.add_argument('command')
    for name in ('--corpus', '--manifest', '--overlap', '--priv', '--record', '--prices', '--preflight-dir', '--repo', '--packs'):
        p.add_argument(name, required=True)
    p.add_argument('--for', dest='for_', default='arms')
    p.add_argument('--budget', type=float)
    p.add_argument('--cap', type=float, default=CAP_USD)
    p.add_argument('--workers', type=int, default=6)
    return p.parse_args()


def P(name):
    return os.path.join(A.priv, name)


def jl_read(path):
    return [json.loads(l) for l in open(path, encoding='utf-8') if l.strip()] if os.path.exists(path) else []


def jl_write(path, rows):
    with open(path + '.tmp', 'w', encoding='utf-8') as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + '\n')
    os.replace(path + '.tmp', path)


_E = None


def enc():
    global _E
    if _E is None:
        import tiktoken
        _E = tiktoken.get_encoding('cl100k_base')
    return _E


def ntok(s):
    return len(enc().encode(s, disallowed_special=()))


# ---------------------------------------------------------------- corpus and splitter
def manifest():
    rows = list(csv.DictReader(open(A.manifest, encoding='utf-8')))
    marked = {m['group_id'] for m in json.load(open(A.overlap, encoding='utf-8'))['marks']}
    return rows, marked


def current_train_docs():
    """TRAIN, unmarked, newest version of each lineage."""
    rows, marked = manifest()
    train = [r for r in rows if r['split'] == 'train' and r['group_id'] not in marked]
    best = {}
    for r in train:
        key = (r['group_id'], r['language'], r['source_key'])
        if key not in best or int(r['version_rank']) > int(best[key]['version_rank']):
            best[key] = r
    return sorted(best.values(), key=lambda r: r['md_path']), {r['group_id']: r['split'] for r in rows}, marked


HEAD = re.compile(r'^(#{1,6})\s+(.*\S)\s*$')


def doc_id(row):
    return row['sha256_md'][:16]


def split_long(line, budget):
    t = enc().encode(line, disallowed_special=())
    return [enc().decode(t[k:k + budget]) for k in range(0, len(t), budget)]


def chunk_doc(row):
    """Cut at headings; windows of at most WINDOW cl100k tokens; a table is cut between rows, its header row and
    separator at the head of each piece."""
    lines = open(os.path.join(A.corpus, row['md_path']), encoding='utf-8').read().splitlines()
    path, sections, cur = [], [], None
    for ln in lines:
        m = HEAD.match(ln)
        if m:
            level = len(m.group(1))
            path = [p for p in path if p[0] < level] + [(level, m.group(2)[:120])]
            cur = {'path': ' > '.join(h for _, h in path), 'lines': []}
            sections.append(cur)
            continue
        if cur is None:
            cur = {'path': '', 'lines': []}
            sections.append(cur)
        cur['lines'].append(ln)
    out = []
    for sec in sections:
        prefix = sec['path']
        ptoks = ntok(prefix) + 1 if prefix else 0
        if ptoks > 80:
            prefix = enc().decode(enc().encode(prefix, disallowed_special=())[:80]); ptoks = 81
        budget = WINDOW - ptoks
        blocks, i, L = [], 0, sec['lines']
        while i < len(L):
            if L[i].lstrip().startswith('|'):
                j = i
                while j < len(L) and L[j].lstrip().startswith('|'):
                    j += 1
                blocks.append(('table', L[i:j])); i = j
            else:
                if L[i].strip():
                    blocks.append(('text', [L[i].strip()]))
                i += 1
        pieces = []                                   # (text, tokens, table header or None)
        for kind, bl in blocks:
            if kind == 'text':
                for part in (split_long(bl[0], budget) if ntok(bl[0]) > budget else [bl[0]]):
                    pieces.append((part, ntok(part), None))
            else:
                header = bl[:2] if len(bl) >= 2 and re.match(r'^\s*\|?\s*:?-{2,}', bl[1]) else bl[:1]
                hdr = '\n'.join(header); htok = ntok(hdr) + 1
                body_rows = bl[len(header):]
                if htok > budget // 2:
                    header, hdr, htok = [], '', 0
                cur_rows, n = [], htok
                for r in body_rows:
                    k = ntok(r) + 1
                    if k + htok > budget:
                        r = split_long(r, budget - htok - 1)[0]; k = ntok(r) + 1
                    if cur_rows and n + k > budget:
                        txt = '\n'.join(([hdr] if hdr else []) + cur_rows)
                        pieces.append((txt, ntok(txt), 'table')); cur_rows, n = [], htok
                    cur_rows.append(r); n += k
                if cur_rows or not body_rows:
                    txt = '\n'.join(([hdr] if hdr else []) + cur_rows)
                    pieces.append((txt, ntok(txt), 'table'))
        win, n = [], 0
        for txt, k, kind in pieces:
            if win and (n + k + 1 > budget or kind == 'table' or win[-1][1] == 'table'):
                out.append((prefix, '\n'.join(w for w, _ in win))); win, n = [], 0
            win.append((txt, kind)); n += k + 1
        if win:
            out.append((prefix, '\n'.join(w for w, _ in win)))
    chunks = []
    for j, (prefix, body) in enumerate(out):
        text = (prefix + '\n' + body) if prefix else body
        t = ntok(text)
        if t > WINDOW:
            text = enc().decode(enc().encode(text, disallowed_special=())[:WINDOW]); t = ntok(text)
        chunks.append({'chunk_id': f'{doc_id(row)}:{j:05d}', 'doc_id': doc_id(row), 'group_id': row['group_id'],
                       'language': row['language'], 'doc_kind': row['doc_kind'], 'md_path': row['md_path'],
                       'pair_key': row['pair_key'], 'body_tokens': ntok(body), 'tokens': t, 'text': text})
    return chunks


def cmd_subset():
    docs, splits, marked = current_train_docs()
    rng = random.Random(SEED)
    per_doc = {}
    for r in docs:
        cs = chunk_doc(r)
        if len(cs) > DOC_BLOCK:
            key = r['pair_key'] or r['md_path']
            frac = random.Random(f'{SEED}:{key}').random()       # paired versions share the offset
            start = int(frac * (len(cs) - DOC_BLOCK))
            cs = cs[start:start + DOC_BLOCK]
        per_doc[r['md_path']] = cs
    groups = {}
    for r in docs:
        groups.setdefault(r['group_id'], []).append(r)
    strata = {}
    for g, rs in groups.items():
        kinds = {}
        for r in rs:
            kinds[r['doc_kind']] = kinds.get(r['doc_kind'], 0) + 1
        top = sorted(kinds, key=lambda k: (-kinds[k], k))[0]
        strata.setdefault((','.join(sorted({r['language'] for r in rs})), top), []).append(g)
    order = []
    lists = {s: rng.sample(sorted(v), len(v)) for s, v in sorted(strata.items())}
    while any(lists.values()):
        for s in sorted(lists):
            if lists[s]:
                order.append(lists[s].pop(0))
    held, taken, chunks = {c: 0 for c in LANGS}, [], []
    for g in order:
        add = {c: 0 for c in LANGS}
        for r in groups[g]:
            add[r['language']] += len(per_doc[r['md_path']])
        if all(held[c] + add[c] <= PER_LANG_CAP for c in LANGS) and sum(add.values()):
            for r in groups[g]:
                chunks += per_doc[r['md_path']]
            for c in LANGS:
                held[c] += add[c]
            taken.append(g)
    for c in chunks:
        assert splits.get(c['group_id']) == 'train' and c['group_id'] not in marked, 'a subset chunk is not TRAIN or is marked'
    jl_write(P('subset.jsonl'), chunks)
    info = {'groups': len(taken), 'groups_outside': sorted(set(groups) - set(taken)), 'chunks': len(chunks),
            'by_language': held, 'tokens_cl100k': sum(c['tokens'] for c in chunks),
            'docs': len({c['doc_id'] for c in chunks}), 'window': WINDOW, 'doc_block': DOC_BLOCK, 'seed': SEED,
            'paired_docs_in_subset': sum(1 for d in {(c['doc_id'], c['pair_key']) for c in chunks} if d[1])}
    json.dump(info, open(P('subset-info.json'), 'w'), indent=1)
    print(json.dumps({k: v for k, v in info.items() if k != 'groups_outside'}))


# ---------------------------------------------------------------- spend, gates, HTTP
PRICE = re.compile(r'^(?:[-*] )?`?price (E-[0-9]+) (\S+) (\S+) (\S+): \$?([0-9][0-9.eE+-]*)`?\s*$', re.M)
LOCK = threading.Lock()


def prices():
    return {(p, m, u): (row, float(x)) for row, p, m, u, x in PRICE.findall(open(A.prices, encoding='utf-8').read())}


def spent(table=None):
    t = table or prices()
    return sum(l['quantity'] * t[(l['provider'], l['model'], l['unit'])][1] for l in jl_read(P('usage.jsonl')))


def need_preflight(step):
    p = os.path.join(A.preflight_dir, f'preflight-{step}.txt')
    lines = [l.strip() for l in open(p).read().splitlines() if l.strip()] if os.path.exists(p) else []
    if not lines or lines[-1] != 'ok preflight' or any(l.startswith('FAIL') for l in lines):
        sys.exit(f'refused: {p} does not end with "ok preflight"')


def allowed(row):
    return re.search(r'^egress ' + re.escape(row) + r': allowed\s*$', open(A.record, encoding='utf-8').read(), re.M) is not None


def write_head(name):
    p = P(name)
    if not os.path.exists(p):
        open(p, 'w').write(subprocess.check_output(['git', '-C', A.repo, 'rev-parse', 'HEAD'], text=True))


class Capped(Exception):
    pass


class Budget:
    """Reservation before every paid call: the call that would take the usage file's total above the cap is refused."""

    def __init__(self, step, cap):
        self.step, self.cap, self.t = step, cap, prices()
        self.base = spent(self.t)
        self.inflight = 0.0

    def price(self, provider, model, unit):
        key = (provider, model, unit)
        if key not in self.t:
            raise PermissionError(f'no price line for {provider} {model} {unit}')
        return self.t[key][1]

    def reserve(self, parts):
        cost = sum(q * self.price(*k) for k, q in parts)
        with LOCK:
            if self.base + self.inflight + cost > self.cap + 1e-12:
                raise Capped(f'call refused: ${self.base + self.inflight:.4f} spent or reserved + ${cost:.4f} > cap ${self.cap:.2f}')
            self.inflight += cost
        return cost

    def settle(self, reserved, lines):
        with LOCK:
            self.inflight -= reserved
            with open(P('usage.jsonl'), 'a', encoding='utf-8') as f:
                for provider, model, unit, quantity, extra in lines:
                    if not isinstance(quantity, int) or isinstance(quantity, bool) or quantity < 0:
                        raise SystemExit(f'a paid call of {provider} {model} reported no usage quantity: stop (plan 11-03 stopped: spend)')
                    line = {'step': self.step, 'provider': provider, 'model': model, 'unit': unit, 'quantity': quantity, 'reported_by': 'response'}
                    line.update(extra)
                    f.write(json.dumps(line) + '\n')
                    self.base += quantity * self.price(provider, model, unit)

    def release(self, reserved):
        with LOCK:
            self.inflight -= reserved


def post(url, body, headers=None, tries=5):
    h = {'Content-Type': 'application/json', 'Authorization': 'Bearer proxy-injected'}
    h.update(headers or {})
    delay, last = 2, None
    for _ in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=json.dumps(body).encode(), headers=h), timeout=180) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            last = f'HTTP {e.code}'
            if e.code == 402:
                raise SystemExit(f'{url}: HTTP 402 from the provider: stop')
            if e.code not in (408, 409, 425, 429, 500, 502, 503, 504):
                break
        except Exception as e:
            last = type(e).__name__
        time.sleep(delay); delay *= 2
    raise RuntimeError(last)


# ---------------------------------------------------------------- tokenizers and count
_tok = {}


def count_tokens(model_key, texts):
    if model_key in ('text-embedding-3-small',):
        return sum(ntok(t) for t in texts)
    if model_key not in _tok:
        from transformers import AutoTokenizer
        try:
            _tok[model_key] = AutoTokenizer.from_pretrained(TOKENIZER[model_key])
        except Exception:
            _tok[model_key] = None
    T = _tok[model_key]
    if T is None:
        return sum(len(t.encode('utf-8')) for t in texts)          # upper bound
    return sum(len(x) for x in T(list(texts), add_special_tokens=True)['input_ids'])


def query_text(arm, q):
    if arm.startswith('Qwen/'):
        return f'{QWEN_INSTRUCT}{q}'
    if arm == LOCAL[0]:
        return 'query: ' + q
    return q


def kept_questions():
    return [q for q in jl_read(P('questions.jsonl')) if q['kept']]


def arm_inputs(arm, chunks, qs):
    if arm in EN_ONLY:
        cs = [c for c in chunks if c['language'] == 'en']
        qq = [q for q in qs if q['cell'] == 'en->en']
    else:
        cs, qq = chunks, qs
    return cs, qq


def cmd_count():
    chunks = jl_read(P('subset.jsonl'))
    res = {}
    if A.for_ == 'questions':
        res['questions'] = {'calls': len(CELLS) * PER_CELL + len(LANGS) * PER_NOANS, 'input_tokens_planning_bound': 2 * Q_INPUT_LIMIT,
                            'max_tokens': Q_MAX_TOKENS}
    elif A.for_ == 'arms':
        qs = kept_questions()
        for arm in DENSE_ORDER:
            cs, qq = arm_inputs(arm, chunks, qs)
            a = count_tokens(arm, [c['text'] for c in cs]); b = count_tokens(arm, [query_text(arm, q['question']) for q in qq])
            res[arm] = {'provider': DENSE[arm][1], 'model': DENSE[arm][2], 'subset_tokens': a, 'question_tokens': b, 'total': a + b,
                        'chunks': len(cs), 'questions': len(qq)}
    elif A.for_ == 'rerank':
        pool = json.load(open(P('pool.json')))
        by = {c['chunk_id']: c for c in chunks}
        qs = {q['id']: q for q in kept_questions()}
        T = 0
        for qid, ids in pool.items():
            qt = count_tokens('rerank-3', [qs[qid]['question']])
            T += qt * len(ids) + count_tokens('rerank-3', [by[i]['text'] for i in ids])
        res['rerank-3'] = {'provider': 'Voyage', 'model': 'rerank-3', 'unit': 'tokens', 'total': T, 'calls': len(pool)}
        res['rerank-v5.0-pro'] = {'provider': 'Cohere', 'model': 'rerank-v5.0-pro', 'unit': 'searches', 'total': len(pool), 'calls': len(pool)}
    json.dump(res, open(P(f'count-{A.for_}.json'), 'w'), indent=1)
    print(json.dumps(res, indent=1))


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
            raise SystemExit(f'Anthropic route refused by the guard: {type(e).__name__}')
        import anthropic
        _client = anthropic.Anthropic(api_key=key, base_url=ANTHROPIC_BASE, max_retries=0)
        del key
    return _client


def claude_call(system, user, max_tokens, budget):
    """One plain request; at most two retries (2 s, 4 s); every returned call writes its own usage lines."""
    if not allowed('E-06'):
        raise PermissionError('row E-06 is not allowed')
    est_in = 2 * ntok(system + user) + 8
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
        budget.settle(reserved, [('Anthropic', QMODEL, 'input_tokens', getattr(u, 'input_tokens', None), {}),
                                 ('Anthropic', QMODEL, 'output_tokens', getattr(u, 'output_tokens', None), {})])
        text = ''.join(getattr(b, 'text', '') for b in r.content if getattr(b, 'type', '') == 'text')
        return r.stop_reason, text
    raise RuntimeError(last)


def embed_call(arm, texts, kind, budget, est_tokens):
    row, provider, model, ep = DENSE[arm]
    if not allowed(row):
        raise PermissionError(f'vendor row {row} is not allowed')
    reserved = budget.reserve([((provider, model, 'tokens'), est_tokens)])
    try:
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
    except BaseException:
        budget.release(reserved)
        raise
    budget.settle(reserved, [(provider, model, 'tokens', q, {'arm': arm, 'kind': kind, 'items': len(texts)})])
    return [d['embedding'] for d in sorted(r['data'], key=lambda d: d['index'])]


def rerank_call(name, query, docs, budget, est):
    row, provider, model, unit = RERANK[name]
    if not allowed(row):
        raise PermissionError(f'vendor row {row} is not allowed')
    reserved = budget.reserve([((provider, model, unit), est)])
    try:
        r = post('https://api.voyageai.com/v1/rerank', {'model': model, 'query': query, 'documents': docs, 'truncation': True})
    except BaseException:
        budget.release(reserved)
        raise
    budget.settle(reserved, [(provider, model, unit, r['usage']['total_tokens'], {'arm': name})])
    return {d['index']: d['relevance_score'] for d in r['data']}


# ---------------------------------------------------------------- providers (step OS-03-1)
def cmd_providers():
    need_preflight('OS-03-1')
    write_head('run-head-providers.txt')
    t = prices()
    b = Budget('OS-03-1', A.cap)
    res = []
    host = {'openrouter': 'openrouter.ai', 'deepinfra': 'api.deepinfra.com', 'voyage': 'api.voyageai.com'}
    if ('Anthropic', QMODEL, 'input_tokens') in t:
        one = {'model': QMODEL, 'row': 'E-06', 'host': 'api.anthropic.com', 'answered': False, 'http_status': None, 'dimensions': None}
        try:
            stop, txt = claude_call('Reply with the single word: ok', 'test', 64, b)
            one.update(answered=True, http_status=200, stop_reason=stop)
        except SystemExit:
            raise
        except Exception as e:
            one['http_status'] = str(e)[:60]
        res.append(one)
    for arm in DENSE_ORDER:
        row, provider, model, ep = DENSE[arm]
        if (provider, model, 'tokens') not in t:
            continue
        one = {'model': model, 'row': row, 'host': host[ep], 'answered': False, 'http_status': None, 'dimensions': None}
        try:
            v = embed_call(arm, ['test'], 'document', b, 10)
            one.update(answered=True, http_status=200, dimensions=len(v[0]))
        except Exception as e:
            one['http_status'] = str(e)[:60]
        res.append(one)
    for name, (row, provider, model, unit) in RERANK.items():
        if (provider, model, unit) not in t:
            continue
        one = {'model': model, 'row': row, 'host': 'api.voyageai.com', 'answered': False, 'http_status': None, 'dimensions': None}
        try:
            rerank_call(name, 'test', ['test'], b, 30)
            one.update(answered=True, http_status=200)
        except Exception as e:
            one['http_status'] = str(e)[:60]
        res.append(one)
    json.dump(res, open(P('providers.json'), 'w'), indent=1)
    print(json.dumps(res, indent=1))


# ---------------------------------------------------------------- questions (step OS-03-1)
SYS = ('You write test questions for a retrieval evaluation over financial documents: company annual reports, reports of '
       'financial authorities, financial regulation and accounting standards. You get one passage. Reply with one JSON '
       'object and nothing else: {"question": "...", "answer": "...", "quote": "..."}. Rules: the question is written '
       'in {qlang}; it asks one specific fact that the passage states; it is self-contained, naming the company, body, '
       'document, standard, period or table it is about where the passage or its heading line gives them, so that a '
       'reader with a large collection of such documents could find the passage; it does not copy long phrases of the '
       'passage. "answer" is a short answer in {qlang}. "quote" is a span of 20 to 300 characters copied character for '
       'character from the passage (in the passage\'s own language, without translating it) that supports the answer.')


def norm(s):
    return re.sub(r'\s+', ' ', s).strip().lower()


_packs = None


def packs():
    global _packs
    if _packs is None:
        d = json.load(open(A.packs, encoding='utf-8'))
        _packs = {p['code']: p for p in d['packs'] if p.get('code') in LANGS}
    return _packs


HAN = re.compile(r'[㐀-鿿豈-﫿]')
LATIN = re.compile(r'[A-Za-zÀ-ɏ]')


def language_ok(text, code):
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


def parse_reply(stop, text):
    if stop == 'refusal':
        return None, 'refusal'
    if stop == 'max_tokens':
        return None, 'cut'
    s = text.strip()
    s = re.sub(r'^```(?:json)?\s*|\s*```$', '', s)
    m = re.search(r'\{.*\}', s, re.S)
    try:
        o = json.loads(m.group(0) if m else s)
        if not isinstance(o, dict):
            raise ValueError
        return {k: str(o.get(k, '') or '').strip() for k in ('question', 'answer', 'quote')}, None
    except Exception:
        return None, 'format'


def question_jobs():
    docs, splits, marked = current_train_docs()
    chunks = jl_read(P('subset.jsonl'))
    in_subset = {c['group_id'] for c in chunks}
    rng = random.Random(SEED)
    usable = {c: sorted((x for x in chunks if x['language'] == c and x['body_tokens'] >= MIN_PASSAGE), key=lambda x: x['chunk_id']) for c in LANGS}
    jobs = []
    for b in LANGS:
        need = sum(PER_CELL for cell in CELLS if cell.endswith('->' + b))
        drawn = rng.sample(usable[b], min(need, len(usable[b])))
        cells = [cell for cell in CELLS if cell.endswith('->' + b)]
        for i, c in enumerate(drawn):
            cell = cells[i % len(cells)]
            jobs.append({'cell': cell, 'qlang': cell.split('->')[0], 'chunk': c, 'answerable': True})
    outside = sorted({r['group_id'] for r in docs} - in_subset)
    pool = {}
    for r in docs:
        if r['group_id'] in outside:
            pool.setdefault(r['group_id'], []).extend(x for x in chunk_doc(r) if x['body_tokens'] >= MIN_PASSAGE)
    groups = [g for g in rng.sample(outside, len(outside)) if pool.get(g)]
    picks, k = [], 0
    while len(picks) < len(LANGS) * PER_NOANS and groups:
        g = groups[k % len(groups)]
        left = [x for x in pool[g] if x['chunk_id'] not in {p['chunk_id'] for p in picks}]
        if left:
            picks.append(rng.choice(left))
        k += 1
        if k > 100000:
            break
    for i, c in enumerate(picks):
        code = LANGS[i % len(LANGS)]
        jobs.append({'cell': 'na:' + code, 'qlang': code, 'chunk': c, 'answerable': False})
    for j in jobs:
        g = j['chunk']['group_id']
        assert splits.get(g) == 'train' and g not in marked, 'a question passage is not TRAIN or is marked'
    return jobs


def cmd_questions():
    need_preflight('OS-03-1')
    prov = json.load(open(P('providers.json')))
    if not any(p['model'] == QMODEL and p['answered'] for p in prov):
        sys.exit('refused: the question model did not answer the provider check')
    jobs = question_jobs()
    write_head('run-head.txt')
    chunks = jl_read(P('subset.jsonl'))
    b = Budget('OS-03-1', A.cap)
    start = b.base
    raw_path = P('questions-raw.jsonl')
    done = {q['id'] for q in jl_read(raw_path)}
    stop_flag = threading.Event()

    def one(i_job):
        i, job = i_job
        qid = f'q{i:04d}'
        if qid in done or stop_flag.is_set():
            return
        c = job['chunk']
        system = SYS.replace('{qlang}', LANG_NAME[job['qlang']])
        passage = c['text']
        user = f'Passage ({LANG_NAME[c["language"]]}):\n{passage}'
        while ntok(system + user) > Q_INPUT_LIMIT:
            passage = passage[: int(len(passage) * 0.9)]
            user = f'Passage ({LANG_NAME[c["language"]]}):\n{passage}'
        with LOCK:
            if b.base + b.inflight - start > A.budget:
                stop_flag.set(); return
        try:
            stop, text = claude_call(system, user, Q_MAX_TOKENS, b)
            o, why = parse_reply(stop, text)
        except Capped as e:
            print(e, flush=True); stop_flag.set(); return
        except SystemExit:
            stop_flag.set(); raise
        except Exception as e:
            o, why = None, 'call failed'
        rec = {'id': qid, 'cell': job['cell'], 'question_language': job['qlang'], 'passage_language': c['language'],
               'answerable': job['answerable'], 'group_ids': [c['group_id']], 'chunk_id': c['chunk_id'], 'doc_id': c['doc_id'],
               'passage_used': passage, 'drop_reason': why,
               'question': (o or {}).get('question', ''), 'answer': (o or {}).get('answer', ''), 'quote': (o or {}).get('quote', '')}
        with LOCK:
            with open(raw_path, 'a', encoding='utf-8') as f:
                f.write(json.dumps(rec, ensure_ascii=False) + '\n')

    with ThreadPoolExecutor(max_workers=A.workers) as ex:
        list(ex.map(one, list(enumerate(jobs))))
    build_questions()
    print(f'OS-03-1 question calls spent ${b.base - start:.4f}')


def build_questions():
    chunks = jl_read(P('subset.jsonl'))
    _, splits, marked = current_train_docs()
    out = []
    for q in sorted(jl_read(P('questions-raw.jsonl')), key=lambda q: q['id']):
        assert all(splits.get(g) == 'train' and g not in marked for g in q['group_ids'])
        why = q['drop_reason']
        lang_ok = bool(q['question']) and language_ok(q['question'], q['question_language'])
        quote_ok = False
        if q['answerable'] and why is None:
            quote_ok = bool(q['answer']) and len(q['quote']) >= 20 and norm(q['quote']) in norm(q['passage_used'])
        q['language_check'] = 'pass' if lang_ok else 'fail'
        q['quote_check'] = ('pass' if quote_ok else 'fail') if q['answerable'] else 'not applicable'
        q['kept'] = why is None and lang_ok and (quote_ok or not q['answerable'])
        if why is None and not q['kept']:
            why = 'quote' if (q['answerable'] and not quote_ok) else 'language'
        q['drop_reason'] = None if q['kept'] else why
        if q['answerable'] and q['kept']:
            nq = norm(q['quote'])
            q['gold_chunks'] = [c['chunk_id'] for c in chunks if nq in norm(c['text'])] or [q['chunk_id']]
        out.append(q)
    jl_write(P('questions.jsonl'), out)
    s = {'asked': len(out), 'kept': sum(q['kept'] for q in out), 'dropped': {}}
    for q in out:
        if not q['kept']:
            s['dropped'][q['drop_reason']] = s['dropped'].get(q['drop_reason'], 0) + 1
    s['cells'] = {cell: [sum(1 for q in out if q['cell'] == cell), sum(1 for q in out if q['cell'] == cell and q['kept'])]
                  for cell in list(CELLS) + ['na:' + c for c in LANGS]}
    json.dump(s, open(P('questions-info.json'), 'w'), indent=1)
    print(json.dumps(s))


# ---------------------------------------------------------------- scoring
def np_():
    import numpy
    return numpy


def unit_norm(v):
    np = np_()
    v = np.asarray(v, dtype=np.float32)
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def batches(texts, key, max_items, max_tokens):
    i = 0
    while i < len(texts):
        j, n = i, 0
        while j < len(texts) and j - i < max_items:
            k = count_tokens(key, [texts[j]])
            if j > i and n + k > max_tokens:
                break
            n += k; j += 1
        yield i, j, n
        i = j


def dense_vectors(arm, texts, kind, budget):
    np = np_()
    d = P(f'vec/{arm.replace("/", "__")}-{kind}'); os.makedirs(d, exist_ok=True)
    lim = {'openrouter': (128, 100000), 'deepinfra': (64, 60000), 'voyage': (128, 100000)}[DENSE[arm][3]]
    parts = []
    for i, j, n in batches(texts, arm, *lim):
        p = f'{d}/{i:06d}-{j:06d}.npy'
        if os.path.exists(p):
            parts.append(np.load(p)); continue
        v = np.asarray(embed_call(arm, texts[i:j], kind, budget, int(math.ceil(n * 1.02)) + 8), dtype=np.float32)
        np.save(p, v); parts.append(v)
        print(arm, kind, j, '/', len(texts), f'spent ${budget.base:.4f}', flush=True)
    return unit_norm(np.concatenate(parts))


def local_vectors(texts, kind):
    np = np_()
    d = P(f'vec/{LOCAL[0].replace("/", "__")}-{kind}'); os.makedirs(d, exist_ok=True)
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer(LOCAL[1], device='cpu')
    m.max_seq_length = 512
    parts = []
    for i in range(0, len(texts), 256):
        p = f'{d}/{i:06d}.npy'
        if not os.path.exists(p):
            np.save(p, m.encode(texts[i:i + 256], batch_size=16, normalize_embeddings=True, show_progress_bar=False))
            print('e5', kind, min(i + 256, len(texts)), '/', len(texts), flush=True)
        parts.append(np.load(p))
    return unit_norm(np.concatenate(parts))


_stem = {}


def base_tokens(text, lang, stem=False):
    import unicodedata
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


def bm25_scores(chunks, qs, stem=False):
    np = np_()
    docs = [base_tokens(c['text'], c['language'], stem) for c in chunks]
    N = len(docs); avg = sum(map(len, docs)) / max(N, 1); df, tfs = {}, []
    for d in docs:
        tf = {}
        for w in d:
            tf[w] = tf.get(w, 0) + 1
        tfs.append(tf)
        for w in tf:
            df[w] = df.get(w, 0) + 1
    idf = {w: math.log(1 + (N - n + 0.5) / (n + 0.5)) for w, n in df.items()}
    k1, b = 1.2, 0.75
    postings = {}
    for i, tf in enumerate(tfs):
        L = len(docs[i])
        for w, f in tf.items():
            postings.setdefault(w, []).append((i, f * (k1 + 1) / (f + k1 * (1 - b + b * L / avg))))
    S = np.zeros((len(qs), N), dtype=np.float32)
    for qi, q in enumerate(qs):
        for w in set(base_tokens(q['question'], q['question_language'], stem)):
            for i, s in postings.get(w, []):
                S[qi, i] += idf[w] * s
    return S


def rank(S, k=100):
    np = np_()
    idx = np.argsort(-S, axis=1, kind='stable')[:, :k]
    return idx, np.take_along_axis(S, idx, axis=1)[:, 0]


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
        out.append(o + [o[-1]] * (top - len(o))); best.append(s[o[0]])
    return np.asarray(out), np.asarray(best)


def per_question(idx, top, chunks, qs):
    """Per answerable question: doc@1, doc@10, Recall@10, Recall@50 (binary gold-passage hit), MRR; and top-1 scores."""
    rows = []
    for qi, q in enumerate(qs):
        if not q['answerable']:
            continue
        gold = set(q['gold_chunks'])
        ids = [chunks[i]['chunk_id'] for i in idx[qi]]
        docs = [chunks[i]['doc_id'] for i in idx[qi]]
        first = next((r for r, c in enumerate(ids[:100]) if c in gold), None)
        rows.append({'id': q['id'], 'cell': q['cell'], 'doc_at_1': float(docs[0] == q['doc_id']),
                     'doc_at_10': float(q['doc_id'] in docs[:10]), 'recall_at_10': float(first is not None and first < 10),
                     'recall_at_50': float(first is not None and first < 50), 'mrr': 1.0 / (first + 1) if first is not None else 0.0})
    return rows


def auroc(top, qs, code):
    pos = [float(top[i]) for i, q in enumerate(qs) if q['answerable'] and q['question_language'] == code]
    neg = [float(top[i]) for i, q in enumerate(qs) if not q['answerable'] and q['question_language'] == code]
    if not pos or not neg:
        return None
    return sum((p > n) + 0.5 * (p == n) for p in pos for n in neg) / (len(pos) * len(neg))


def set_members(cell):
    out = {'all'}
    a, b = cell.split('->')
    out.add('same' if a == b else 'cross'); out.add('q:' + a); out.add(cell)
    return out


SET_NAMES = list(CELLS) + ['all', 'same', 'cross'] + ['q:' + c for c in LANGS]
METRICS = ('doc_at_1', 'doc_at_10', 'recall_at_10', 'recall_at_50', 'mrr')
_boot = {}


def boot_idx(set_name, n):
    np = np_()
    key = (set_name, n)
    if key not in _boot:
        _boot[key] = np.random.default_rng(SEED).integers(0, n, size=(10000, n))
    return _boot[key]


def summarise(rows, ref_rows=None, applicable=None):
    np = np_()
    out = {}
    for s in SET_NAMES:
        if applicable is not None and s not in applicable:
            continue
        mine = [r for r in rows if s in set_members(r['cell'])]
        if not mine:
            out[s] = {'n': 0}
            continue
        e = {'n': len(mine), 'metrics': {m: float(np.mean([r[m] for r in mine])) for m in METRICS}}
        if ref_rows is not None:
            ref = {r['id']: r for r in ref_rows}
            e['diff'] = {}
            for m in ('recall_at_10', 'doc_at_1', 'doc_at_10', 'recall_at_50'):
                d = np.asarray([r[m] - ref[r['id']][m] for r in mine])
                bs = d[boot_idx(s, len(d))].mean(axis=1)
                e['diff'][m] = {'mean': float(d.mean()), 'low': float(np.percentile(bs, 2.5)), 'high': float(np.percentile(bs, 97.5))}
        out[s] = e
    return out


def sizes(qs):
    cells = {c: sum(1 for q in qs if q['answerable'] and q['cell'] == c) for c in CELLS}
    s = dict(cells)
    s['all'] = sum(cells.values()); s['same'] = sum(cells[c] for c in CELLS if c.split('->')[0] == c.split('->')[1])
    s['cross'] = s['all'] - s['same']
    for c in LANGS:
        s['q:' + c] = sum(cells[x] for x in CELLS if x.startswith(c + '->'))
    return s


def parallel_probe(S, chunks, qs):
    """Rule G1-9: same-language questions whose gold document has an official version in another language in the
    subset; own version masked; a hit is a chunk of the other version (document level)."""
    np = np_()
    by_pair = {}
    for c in chunks:
        if c['pair_key']:
            by_pair.setdefault(c['pair_key'], {}).setdefault(c['language'], set()).add(c['doc_id'])
    lang_of_doc = {c['doc_id']: (c['pair_key'], c['language']) for c in chunks}
    res = {}
    for qi, q in enumerate(qs):
        if not q['answerable'] or q['question_language'] != q['passage_language']:
            continue
        pk, lang = lang_of_doc.get(q['doc_id'], ('', ''))
        if not pk:
            continue
        for other, docs in by_pair.get(pk, {}).items():
            if other == lang:
                continue
            row = S[qi].copy()
            for i, c in enumerate(chunks):
                if c['doc_id'] == q['doc_id']:
                    row[i] = -np.inf
            order = np.argsort(-row, kind='stable')[:10]
            got = [chunks[i]['doc_id'] for i in order]
            r = res.setdefault(f'{lang}->{other}', {'n': 0, 'doc1': 0, 'doc10': 0})
            r['n'] += 1; r['doc1'] += got[0] in docs; r['doc10'] += any(d in docs for d in got)
    return {k: {'n': v['n'], 'doc_at_1': v['doc1'] / v['n'], 'doc_at_10': v['doc10'] / v['n']} for k, v in res.items()}


# ---------------------------------------------------------------- arms (step OS-03-2)
def cmd_arms():
    np = np_()
    need_preflight('OS-03-2')
    chunks = jl_read(P('subset.jsonl')); qs = kept_questions()
    prov = {p['model']: p for p in json.load(open(P('providers.json')))}
    t = prices()
    write_head('run-head-arms.txt')
    b = Budget('OS-03-2', A.cap)
    ans_sizes = sizes(qs)
    status, ranked, scores, notes = {}, {}, {}, {}
    en_idx = [i for i, c in enumerate(chunks) if c['language'] == 'en']
    for arm in DENSE_ORDER:
        row, provider, model, _ = DENSE[arm]
        if not allowed(row):
            status[arm] = 'not run (owner decision 11)'; continue
        if (provider, model, 'tokens') not in t:
            status[arm] = 'not run (no price line)'; continue
        if not prov.get(model, {}).get('answered'):
            status[arm] = 'not run (host not reachable)'; notes[arm] = prov.get(model, {}).get('http_status'); continue
        cs, qq = arm_inputs(arm, chunks, qs)
        try:
            D = dense_vectors(arm, [c['text'] for c in cs], 'document', b)
            Q = dense_vectors(arm, [query_text(arm, q['question']) for q in qq], 'query', b)
        except Capped as e:
            status[arm] = 'not run (cap)'; notes[arm] = str(e); continue
        if arm in EN_ONLY:
            S = np.full((len(qs), len(chunks)), -np.inf, dtype=np.float32)
            qpos = [i for i, q in enumerate(qs) if q['cell'] == 'en->en']
            S[np.ix_(qpos, en_idx)] = Q @ D.T
        else:
            S = Q @ D.T
        scores[arm] = S; status[arm] = 'run'
        if arm == REFERENCE:
            np.save(P('vec/reference-scores.npy'), S)
    if status.get(REFERENCE) != 'run':
        json.dump({'status': status, 'notes': notes}, open(P('results-partial.json'), 'w'), indent=1)
        sys.exit('plan 11-03 stopped: reference arm not run')
    try:
        D = local_vectors(['passage: ' + c['text'] for c in chunks], 'document')
        Q = local_vectors([query_text(LOCAL[0], q['question']) for q in qs], 'query')
        scores[LOCAL[0]] = Q @ D.T; status[LOCAL[0]] = 'run'
        notes[LOCAL[0]] = 'CPU; inputs beyond 512 tokens are cut'
    except Exception as e:
        status[LOCAL[0]] = 'not run (local model not loadable)'; notes[LOCAL[0]] = type(e).__name__
    scores['bm25'] = bm25_scores(chunks, qs, stem=False); status['bm25'] = 'run'
    scores['bm25-stem'] = bm25_scores(chunks, qs, stem=True); status['bm25-stem'] = 'run'
    for name, S in scores.items():
        ranked[name] = rank(S)
    fusion = {}
    for arm in DENSE_ORDER + [LOCAL[0]]:
        if status.get(arm) != 'run':
            continue
        if arm in EN_ONLY:
            Sb = scores['bm25'].copy(); mask = np.ones(len(chunks), bool); mask[en_idx] = False; Sb[:, mask] = -np.inf
            bi = rank(Sb)[0]
        else:
            bi = ranked['bm25'][0]
        fusion['rrf-bm25+' + arm] = rrf(bi, ranked[arm][0])
    ranked.update(fusion)
    for f in fusion:
        status[f] = 'run'
    pool = {}
    pidx = rrf(ranked['bm25'][0], ranked[REFERENCE][0], top=POOL_K)[0]
    for qi, q in enumerate(qs):
        if q['answerable']:
            pool[q['id']] = [chunks[i]['chunk_id'] for i in pidx[qi]]
    json.dump(pool, open(P('pool.json'), 'w'))
    json.dump({'pool_order': {q['id']: [int(i) for i in pidx[qi]] for qi, q in enumerate(qs) if q['answerable']}}, open(P('pool-idx.json'), 'w'))
    Sr = scores[REFERENCE].copy(); mask = np.ones(len(chunks), bool); mask[en_idx] = False; Sr[:, mask] = -np.inf
    per = {name: per_question(idx, top, chunks, qs) for name, (idx, top) in ranked.items()}
    ri, rt = rank(Sr)
    per['__reference_en_chunks'] = per_question(ri, rt, chunks, qs)
    pool_rows = per_question(pidx, np.zeros(len(qs)), chunks, qs)
    json.dump({'per_question': per, 'pool': pool_rows}, open(P('per-question.json'), 'w'))
    write_results(status, per, ranked, notes, qs, chunks, ans_sizes, scores)
    print(f'OS-03-2 spent ${b.base:.4f} in all (usage file)')


def kind_of(name):
    if name.startswith('rrf-'):
        return 'fusion'
    if name.startswith('bm25'):
        return 'lexical'
    if name in RERANK:
        return 'rerank'
    return 'dense'


def write_results(status, per, ranked, notes, qs, chunks, ans_sizes, scores, rerank_rows=None, rerank_status=None, pool_rows=None):
    arms = []
    names = DENSE_ORDER + [LOCAL[0], 'bm25', 'bm25-stem'] + ['rrf-bm25+' + a for a in DENSE_ORDER + [LOCAL[0]]]
    for name in names:
        st = status.get(name)
        if st is None and name.startswith('rrf-bm25+'):
            st = status.get(name[len('rrf-bm25+'):], 'not run (cap)')
        e = {'name': name, 'kind': kind_of(name), 'paid': name in DENSE, 'status': st}
        base = name[len('rrf-bm25+'):] if name.startswith('rrf-bm25+') else name
        if base in EN_ONLY:
            e['applicable'] = ['en->en']
        if st == 'run':
            ref = None if name == REFERENCE else (per['__reference_en_chunks'] if base in EN_ONLY else per[REFERENCE])
            e['sets'] = summarise(per[name], ref, e.get('applicable'))
            top = ranked[name][1]
            e['auroc'] = {c: auroc(top, qs, c) for c in (['en'] if base in EN_ONLY else LANGS)}
            if name in scores:
                e['parallel_probe'] = parallel_probe(scores[name], chunks, qs) if base not in EN_ONLY else {}
        if name in notes:
            e['note'] = notes[name]
        arms.append(e)
    for name, st in (rerank_status or {}).items():
        e = {'name': name, 'kind': 'rerank', 'paid': True, 'status': st}
        if st == 'run':
            e['sets'] = summarise(rerank_rows[name], pool_rows)
        arms.append(e)
    res = {'reference': REFERENCE, 'sets': ans_sizes, 'arms': arms,
           'parallel_probe': next((a.get('parallel_probe') for a in arms if a['name'] == REFERENCE), {}),
           'bootstrap': {'resamples': 10000, 'seed': SEED}, 'n_noanswer': {c: sum(1 for q in qs if not q['answerable'] and q['question_language'] == c) for c in LANGS}}
    if pool_rows is not None:
        res['pool'] = summarise(pool_rows)
    json.dump(res, open(P('results.json'), 'w'), indent=1)


# ---------------------------------------------------------------- rerank (step OS-03-3)
def cmd_rerank():
    np = np_()
    need_preflight('OS-03-3')
    chunks = jl_read(P('subset.jsonl')); qs = kept_questions()
    by = {c['chunk_id']: c for c in chunks}
    pos = {c['chunk_id']: i for i, c in enumerate(chunks)}
    pool = json.load(open(P('pool.json')))
    saved = json.load(open(P('per-question.json')))
    t = prices()
    write_head('run-head-rerank.txt')
    b = Budget('OS-03-3', A.cap)
    rstatus, rrows = {}, {}
    for name, (row, provider, model, unit) in RERANK.items():
        if not allowed(row):
            rstatus[name] = 'not run (owner decision 11)'; continue
        if (provider, model, unit) not in t:
            rstatus[name] = 'not run (no price line)'; continue
        out_path = P(f'rerank-{name}.jsonl')
        done = {r['id']: r for r in jl_read(out_path)}
        capped = False
        for q in qs:
            if not q['answerable'] or q['id'] in done:
                continue
            ids = pool[q['id']]
            est = int(math.ceil((count_tokens('rerank-3', [q['question']]) * len(ids) + count_tokens('rerank-3', [by[i]['text'] for i in ids])) * 1.02)) + 8
            try:
                sc = rerank_call(name, q['question'], [by[i]['text'] for i in ids], b, est)
            except Capped as e:
                print(e); capped = True; break
            order = sorted(range(len(ids)), key=lambda k: (-sc.get(k, -1e9), k))
            r = {'id': q['id'], 'order': [ids[k] for k in order]}
            with open(out_path, 'a', encoding='utf-8') as f:
                f.write(json.dumps(r) + '\n')
            done[q['id']] = r
        if capped:
            rstatus[name] = 'not run (cap)'; continue
        qi_of = {q['id']: i for i, q in enumerate(qs)}
        idx = np.zeros((len(qs), POOL_K), dtype=int)
        for q in qs:
            if q['answerable']:
                o = done[q['id']]['order']
                idx[qi_of[q['id']]] = [pos[c] for c in o] + [pos[o[-1]]] * (POOL_K - len(o))
        rrows[name] = per_question(idx, np.zeros(len(qs)), chunks, qs)
        rstatus[name] = 'run'
    res = json.load(open(P('results.json')))
    res['arms'] = [a for a in res['arms'] if a['kind'] != 'rerank']
    for name, st in rstatus.items():
        e = {'name': name, 'kind': 'rerank', 'paid': True, 'status': st}
        if st == 'run':
            e['sets'] = summarise(rrows[name], saved['pool'])
        res['arms'].append(e)
    res['pool'] = summarise(saved['pool'])
    json.dump(res, open(P('results.json'), 'w'), indent=1)
    print(f'OS-03-3 spent ${b.base:.4f} in all (usage file)', json.dumps(rstatus))


if __name__ == '__main__':
    A = args()
    os.makedirs(A.priv, exist_ok=True)
    os.environ.setdefault('TIKTOKEN_CACHE_DIR', os.path.join(A.priv, '..', 'cache', 'tiktoken'))
    cmd = A.command
    if cmd == 'subset':
        cmd_subset()
    elif cmd == 'count':
        cmd_count()
    elif cmd == 'providers':
        cmd_providers()
    elif cmd == 'questions':
        if A.budget is None:
            sys.exit('questions needs --budget')
        cmd_questions()
    elif cmd == 'rebuild-questions':
        build_questions()
    elif cmd == 'arms':
        cmd_arms()
    elif cmd == 'rerank':
        cmd_rerank()
    else:
        sys.exit('unknown subcommand')
