"""Shared helpers for plans 08.1-21 and 08.1-23 (label MEMORY). Local only: no network call in this module
except `post_json`, which the step scripts call after their spend counter allowed the request.

Method of plan 08.1-08 (h1_score.py, h1_embed.v2.py), unchanged: BM25 (k1 1.2, b 0.75) and one model's dense ranking,
200 per leg, reciprocal rank fusion k 60; items = golden v1 split dev, answerable (266); vectors keyed by
sha256(model + "\\0" + prefix + text); evidence found when a chunk of the span's document in the top k holds the
normalised quote or 80 percent of its word tokens; paired bootstrap 10000 resamples, seed 20261128.
Never prints a text, a question or a key.
"""
import datetime, hashlib, json, math, os, re, sys, time, unicodedata, urllib.error, urllib.request
from collections import Counter as TermCounter, defaultdict

import numpy as np

K_RRF, LEG_DEPTH, SEED, RESAMPLES = 60, 200, 20261128, 10000
MARGIN = 1.3
WORD = re.compile(r"\w+", re.UNICODE)

# Embedding models of H1 (h1_embed.v2.py). price: USD per million tokens, research table read 2026-11-28
# (default re-read on the provider's own page 2026-11-30). Valid seven days from the read: to 2026-12-05.
EMBED = {
    "default-q": {"model": "openai/text-embedding-3-small", "price": 0.02, "qprefix": "", "dprefix": "",
                  "url": "https://openrouter.ai/api/v1/embeddings", "rows": "e4+e3", "host": "E4 (router to E3)"},
    "M10": {"model": "voyage-4-large", "price": 0.12, "qprefix": "", "dprefix": "",
            "url": "https://api.voyageai.com/v1/embeddings", "rows": "e1", "host": "E1"},
    "M2": {"model": "Qwen/Qwen3-Embedding-8B", "price": 0.01, "dims": 1024, "dprefix": "",
           "qprefix": "Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery:",
           "url": "https://api.deepinfra.com/v1/openai/embeddings", "rows": "e5", "host": "E5"},
    "M1": {"model": "BAAI/bge-m3", "price": 0.01, "qprefix": "", "dprefix": "",
           "url": "https://api.deepinfra.com/v1/openai/embeddings", "rows": "e5", "host": "E5"},
    "M4": {"model": "intfloat/multilingual-e5-large", "price": 0.01, "qprefix": "query: ", "dprefix": "passage: ",
           "url": "https://openrouter.ai/api/v1/embeddings", "rows": "e4", "host": "E4"},
}
# Rerankers (licence row M11, egress row E1). USD per million tokens, research table read 2026-11-28.
RERANK = {"rerank-3": 0.05, "rerank-3-lite": 0.02}
RERANK_URL = "https://api.voyageai.com/v1/rerank"
PRICE_READ = datetime.date(2026, 11, 28)


def price_age_ok(today=None):
    today = today or datetime.datetime.now(datetime.timezone.utc).date()
    return (today - PRICE_READ).days <= 7


_ENC = None


def ntok(text):
    global _ENC
    if _ENC is None:
        import tiktoken
        _ENC = tiktoken.get_encoding("cl100k_base")
    return len(_ENC.encode(text, disallowed_special=()))


def norm(t):
    t = unicodedata.normalize("NFKC", t).lower().replace("’", "'").replace("‘", "'")
    return re.sub(r"\s+", " ", t).strip()


def words(t):
    return WORD.findall(norm(t))


def sha_text(model, text):
    return hashlib.sha256((model + "\0" + text).encode()).hexdigest()


def file_sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def load_chunks(path, with_embedding=True):
    ids, docs, texts, paths, emb = [], [], [], [], []
    with open(path, encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            ids.append(r["id"]); docs.append(r["document_id"]); texts.append(r["text"])
            paths.append(r.get("section_path") or [])
            if with_embedding:
                emb.append(np.asarray(r["embedding"], dtype=np.float32))
    return {"ids": ids, "docs": docs, "texts": texts, "paths": paths,
            "emb": np.vstack(emb) if with_embedding else None}


ITEM_SETS = ("answerable", "no-answer")


def load_items(path, which="answerable"):
    """Golden v1 items with split dev only: the answerable ones (default, as plan 08.1-08) or the no-answer ones
    (plan 08.1-27, candidates step). No option reads an item labelled test."""
    if which not in ITEM_SETS:
        raise SystemExit(f"refused: --items takes one of {', '.join(ITEM_SETS)}")
    want = which == "answerable"
    items = [json.loads(l) for l in open(path, encoding="utf-8")]
    return [i for i in items if i["split"] == "dev" and bool(i["answerable"]) == want]


def gold_sets(items, chunks):
    texts = chunks["texts"]
    ntext = [norm(t) for t in texts]
    by_doc = defaultdict(list)
    for i, d in enumerate(chunks["docs"]):
        by_doc[d].append(i)
    gold = []
    for it in items:
        spans = []
        for s in it["gold_evidence"]:
            q = norm(s["quote"]); qw = set(words(s["quote"])); hit = set()
            for i in by_doc.get(s.get("document_id"), ()):
                if q in ntext[i] or (qw and len(qw & set(words(texts[i]))) >= 0.8 * len(qw)):
                    hit.add(i)
            spans.append(hit)
        gold.append(spans)
    return gold


def bm25_search_all(texts, queries, k1=1.2, b=0.75, depth=LEG_DEPTH):
    search = bm25_index(texts, k1, b)
    return [search(q, depth) for q in queries]


def bm25_index(texts, k1=1.2, b=0.75):
    docs = [TermCounter(words(t)) for t in texts]
    lens = np.array([sum(d.values()) for d in docs], dtype=np.float64)
    avg = lens.mean(); n = len(docs)
    df = TermCounter()
    for d in docs:
        df.update(d.keys())
    post = defaultdict(list)
    for i, d in enumerate(docs):
        for w, tf in d.items():
            post[w].append((i, tf))
    idf = {w: math.log(1 + (n - c + 0.5) / (c + 0.5)) for w, c in df.items()}
    def search(q, depth=LEG_DEPTH):
        s = np.zeros(n)
        for w in set(words(q)):
            for i, tf in post.get(w, ()):
                s[i] += idf[w] * tf * (k1 + 1) / (tf + k1 * (1 - b + b * lens[i] / avg))
        return np.argsort(-s)[:depth]
    return search


def load_vector_store(path):
    """One vector file, or several joined by '+' (for example the H1 store and the formal run's new vectors)."""
    import glob, gzip
    store = {}
    parts = []
    for part in path.split("+"):
        parts += sorted(glob.glob(part)) if any(c in part for c in "*?[") else [part]
    for part in parts:
        if not os.path.exists(part):
            continue
        opener = gzip.open if part.endswith(".gz") else open
        with opener(part, "rt", encoding="utf-8") as f:
            for line in f:
                r = json.loads(line)
                store[r["sha256"]] = np.asarray(r["v"], dtype=np.float32)
    return store


def pick(store, model, texts, prefix):
    out = [store.get(sha_text(model, prefix + t)) for t in texts]
    missing = sum(1 for v in out if v is None)
    return out, missing


def unit(m):
    m = np.asarray(m, dtype=np.float32)
    return m / np.linalg.norm(m, axis=1, keepdims=True)


def fused_pools(qv, dm, lex, keep):
    sims = unit(qv) @ unit(dm).T
    pools = []
    for j in range(sims.shape[0]):
        dense = np.argsort(-sims[j])[:LEG_DEPTH]
        score = defaultdict(float)
        for r, i in enumerate(lex[j]):
            score[int(i)] += 1 / (K_RRF + r + 1)
        for r, i in enumerate(dense):
            score[int(i)] += 1 / (K_RRF + r + 1)
        pools.append(sorted(score, key=lambda i: -score[i])[:keep])
    return pools


def evidence_recall(ranked_lists, gold, k):
    return np.array([sum(1 for s in g if s & set(r[:k])) / len(g) for r, g in zip(ranked_lists, gold)])


def doc_level(ranked_lists, gold_docs, k):
    return np.array([1.0 if set(r[:k]) & gd else 0.0 for r, gd in zip(ranked_lists, gold_docs)])


def paired_reading(a, b):
    """Reading of a against b (per-item arrays); bootstrap of the mean difference a - b."""
    rng = np.random.default_rng(SEED)
    n = len(a)
    idx = rng.integers(0, n, size=(RESAMPLES, n))
    diff = np.asarray(a) - np.asarray(b)
    boots = diff[idx].mean(axis=1)
    lo, hi = np.percentile(boots, [2.5, 97.5])
    reading = "shown better" if lo > 0 else ("shown worse" if hi < 0 else "no difference shown")
    return float(diff.mean()), float(lo), float(hi), reading


def nearest_rank(values, q):
    v = sorted(values)
    if not v:
        return None
    return v[max(0, math.ceil(q / 100 * len(v)) - 1)]


class SpendCounter:
    """Pre-call spend counter: refuses a request whose projection would take the step above its estimate or the
    label above the cap left (cap in force minus the label's actual lines so far)."""

    def __init__(self, step_estimate, cap, actual_so_far, ledger_path):
        self.bound = min(float(step_estimate), float(cap) - float(actual_so_far))
        self.ledger_path = ledger_path
        self.spent = 0.0
        if os.path.exists(ledger_path):
            for line in open(ledger_path, encoding="utf-8"):
                self.spent += json.loads(line)["usd"]

    def allow(self, projected):
        if self.spent + projected > self.bound + 1e-12:
            raise SystemExit(f"refused: spent {self.spent:.4f} + projected {projected:.4f} > bound {self.bound:.2f}")

    def book(self, usd, **meta):
        self.spent += usd
        with open(self.ledger_path, "a", encoding="utf-8") as f:
            f.write(json.dumps(dict(meta, usd=usd)) + "\n")


def utc_now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def post_json(url, body, timeout=120):
    """POST with the proxy-injected credential. Returns (json, seconds). Never prints headers or keys."""
    key = "proxy-injected"
    if "openrouter.ai" in url:
        key = os.environ.get("OPENROUTER_API_KEY") or key
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    t0 = time.perf_counter()
    out = json.load(urllib.request.urlopen(req, timeout=timeout))
    return out, time.perf_counter() - t0


def check_date(s):
    datetime.date.fromisoformat(s)
    return s
