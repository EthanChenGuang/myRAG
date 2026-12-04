"""Plan 10-02 task 4: measured totals and the database-size estimate (storage model of eval-medical/DRY-RUN.md section 3).

Chunk estimate for the default legal profile (contract_legal@1: legal_clauses, max 768 tokens, no overlap, min 32): every
unit (article, or a court-decision section) is one chunk when it is at most 768 tokens, else ceil(tokens / 768) chunks;
units under 32 tokens are merged into the next. Per-row storage: 14.5 KB per vector(1536) row; 6.5 KB per halfvec(1024)
row and 0.28 KB per chunk_embeddings row for each extra profile; 1.37 KB plus 3.3 x content bytes per chunk row; 45 MB fixed;
+20% update bloat.

python3 -I measure.py <corpus_dir>   (needs tiktoken cl100k_base in the environment)
"""
import collections, csv, json, math, os, re, statistics, sys
import tiktoken
base = sys.argv[1]
enc = tiktoken.get_encoding('cl100k_base')
rows = list(csv.DictReader(open(os.path.join(base, 'manifest.csv'), encoding='utf-8')))
HEAD = re.compile(r'^(#{2,6}) ')
art_tokens, chunk_count, chunk_bytes, chunk_tok = [], 0, 0, 0
per_tier = collections.Counter()
for r in rows:
    md = open(os.path.join(base, r['md_path']), encoding='utf-8').read()
    units, cur = [], []
    for line in md.split('\n'):
        if HEAD.match(line):
            if cur: units.append('\n'.join(cur))
            cur = [line]
        elif cur: cur.append(line)
    if cur: units.append('\n'.join(cur))
    carry = ''
    for u in units:
        u = (carry + '\n' + u) if carry else u
        t = len(enc.encode(u, disallowed_special=()))
        if t < 32: carry = u; continue
        carry = ''
        if u.lstrip('#').strip() and (u.startswith('### ') or u.startswith('#### ') or u.startswith('## ')):
            art_tokens.append(t)
        n = max(1, math.ceil(t / 768))
        chunk_count += n; chunk_bytes += len(u.encode()); chunk_tok += t
        per_tier[r['tier']] += n
q = sorted(art_tokens)
def pct(p): return q[min(len(q) - 1, int(p * len(q)))]
KB = 1024
fixed = 45 * KB * KB
row_base = chunk_count * 1.37 * KB + 3.3 * chunk_bytes
base_db = fixed + row_base + chunk_count * 14.5 * KB
extra = chunk_count * (6.5 + 0.28) * KB
out = {'units': len(q), 'unit_tokens_median': statistics.median(q), 'unit_tokens_p90': pct(0.9), 'unit_tokens_p99': pct(0.99),
       'share_units_above_768': round(sum(1 for x in q if x > 768) / len(q), 4), 'chunks_est': chunk_count, 'chunks_by_tier': per_tier,
       'mean_chunk_tokens': round(chunk_tok / chunk_count, 1), 'chunk_content_mb': round(chunk_bytes / KB / KB, 1),
       'db_baseline_gb': round(base_db / KB ** 3, 2), 'db_baseline_bloat_gb': round(base_db * 1.2 / KB ** 3, 2),
       'db_per_extra_halfvec1024_gb': round(extra / KB ** 3, 2),
       'db_baseline_plus_3_profiles_gb': round((base_db + 3 * extra) * 1.2 / KB ** 3, 2),
       'db_baseline_plus_3_profiles_plus_alt_chunk_set_gb': round((base_db + 3 * extra + (row_base + chunk_count * 14.5 * KB)) * 1.2 / KB ** 3, 2)}
json.dump(out, open(os.path.join(base, 'work', 'measure.json'), 'w'), indent=1, default=dict)
print(json.dumps(out, indent=1, default=dict))
