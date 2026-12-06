import json, time, urllib.request, urllib.error, hashlib, http.client
import numpy as np
HDR = {'Authorization': 'Bearer placeholder', 'Content-Type': 'application/json'}  # the proxy injects the real key

def post(url, body, tries=5, timeout=180):
    data = json.dumps(body).encode()
    for a in range(tries):
        t0 = time.time()
        try:
            req = urllib.request.Request(url, data=data, headers=HDR, method='POST')
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read()), time.time() - t0
        except urllib.error.HTTPError as e:
            msg = e.read()[:300]
            if e.code in (429, 500, 502, 503, 504) and a < tries - 1:
                time.sleep(min(60, 5 * 2 ** a)); continue
            raise RuntimeError(f'HTTP {e.code} from {url}: {msg!r}')
        except (urllib.error.URLError, TimeoutError, OSError, http.client.HTTPException) as e:
            if a < tries - 1:
                time.sleep(min(60, 5 * 2 ** a)); continue
            raise RuntimeError(f'network error from {url}: {e}')

QI = 'Instruct: Given a question about Italian law, retrieve the passages that answer it\nQuery: '

# name -> (row, provider label for usage/price lines, model id, url, kind)
EMBED = {
    'openai/text-embedding-3-small': ('E-02', 'OpenAI', 'openai/text-embedding-3-small', 'https://openrouter.ai/api/v1/embeddings', 'openai'),
    'BAAI/bge-m3': ('E-03', 'DeepInfra', 'BAAI/bge-m3', 'https://api.deepinfra.com/v1/openai/embeddings', 'openai'),
    'Qwen/Qwen3-Embedding-8B': ('E-03', 'DeepInfra', 'Qwen/Qwen3-Embedding-8B', 'https://api.deepinfra.com/v1/openai/embeddings', 'openai'),
    'voyage-law-2': ('E-04', 'Voyage', 'voyage-law-2', 'https://api.voyageai.com/v1/embeddings', 'voyage'),
    'voyage-4-large': ('E-04', 'Voyage', 'voyage-4-large', 'https://api.voyageai.com/v1/embeddings', 'voyage'),
}
ROWS_OF = {'openai/text-embedding-3-small': ('E-01', 'E-02')}

def fake_vec(text, dim):
    seed = int(hashlib.sha256(text.encode()).hexdigest()[:8], 16)
    v = np.random.default_rng(seed).standard_normal(dim).astype(np.float32)
    return v / np.linalg.norm(v)

def embed(name, texts, role, fake=False, dim=None):
    """Returns (vectors, reported tokens, seconds)."""
    row, prov, model, url, kind = EMBED[name]
    if name == 'Qwen/Qwen3-Embedding-8B' and role == 'query':
        texts = [QI + t for t in texts]
    if fake:
        d = dim or 1024
        return np.stack([fake_vec(t, d) for t in texts]), sum(len(t.split()) for t in texts), 0.01
    if kind == 'openai':
        body = {'model': model, 'input': texts, 'encoding_format': 'float'}
        out, sec = post(url, body)
        data = sorted(out['data'], key=lambda d: d['index'])
        toks = (out.get('usage') or {}).get('prompt_tokens')
    else:
        body = {'model': model, 'input': texts, 'input_type': role, 'truncation': True}
        if model == 'voyage-4-large':
            body['output_dimension'] = 1024
        out, sec = post(url, body)
        data = sorted(out['data'], key=lambda d: d['index'])
        toks = (out.get('usage') or {}).get('total_tokens')
    if toks is None:
        raise RuntimeError(f'{prov} {model}: the response carries no usage tokens; nothing is counted without them')
    V = np.array([d['embedding'] for d in data], dtype=np.float32)
    if name == 'Qwen/Qwen3-Embedding-8B' and V.shape[1] > 1024:
        V = V[:, :1024]
    V /= np.linalg.norm(V, axis=1, keepdims=True) + 1e-12
    return V, int(toks), sec

RERANK = {
    'rerank-3': ('E-04', 'Voyage', 'rerank-3', 'https://api.voyageai.com/v1/rerank'),
    'rerank-3-lite': ('E-04', 'Voyage', 'rerank-3-lite', 'https://api.voyageai.com/v1/rerank'),
}

def rerank(name, query, docs, fake=False):
    row, prov, model, url = RERANK[name]
    if fake:
        return [float(fake_vec(query + d, 4)[0]) for d in docs], sum(len(d.split()) + len(query.split()) for d in docs), 0.05
    out, sec = post(url, {'model': model, 'query': query, 'documents': docs, 'truncation': True})
    toks = (out.get('usage') or {}).get('total_tokens')
    if toks is None:
        raise RuntimeError(f'{prov} {model}: the response carries no usage tokens')
    scores = [0.0] * len(docs)
    for d in out['data']:
        scores[d['index']] = float(d['relevance_score'])
    return scores, int(toks), sec
