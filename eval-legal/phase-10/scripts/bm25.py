import re, math, collections
import numpy as np, snowballstemmer
_st = snowballstemmer.stemmer('italian')
_W = re.compile(r'\w+', re.U)
import functools
@functools.lru_cache(maxsize=None)
def _stem(w):
    return _st.stemWord(w)
def toks(text):
    return [_stem(w) for w in _W.findall((text or '').lower())]

class BM25:
    def __init__(self, texts, k1=1.2, b=0.75):
        self.k1, self.b = k1, b
        self.N = len(texts)
        self.post = collections.defaultdict(list)
        self.len = np.zeros(self.N, np.float32)
        for i, t in enumerate(texts):
            tf = collections.Counter(toks(t)); self.len[i] = sum(tf.values())
            for w, c in tf.items():
                self.post[w].append((i, c))
        self.avg = float(self.len.mean()) if self.N else 1.0
        self.idf = {w: math.log(1 + (self.N - len(p) + 0.5) / (len(p) + 0.5)) for w, p in self.post.items()}
    def scores(self, query):
        s = np.zeros(self.N, np.float32)
        norm = self.k1 * (1 - self.b + self.b * self.len / self.avg)
        for w in set(toks(query)):
            p = self.post.get(w)
            if not p: continue
            ids = np.fromiter((i for i, _ in p), np.int64, len(p)); tf = np.fromiter((c for _, c in p), np.float32, len(p))
            s[ids] += self.idf[w] * tf * (self.k1 + 1) / (tf + norm[ids])
        return s

def pool_bm25(query, docs, k1=1.2, b=0.75):
    """local_bm25 reranker: statistics over the pool only (the trunk's bm25-v2 pool mode)."""
    return list(BM25(docs, k1, b).scores(query))
