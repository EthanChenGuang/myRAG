"""Plan 11-02 measure: per-language documents, tokens and groups per split, the 20% line, shares, counts per kind,
source row and route, table sums, the Chinese script of every Chinese document (work/zh-script.jsonl, scratch copy
of src/lib/rag/lang/script.ts) and the database-size estimate (financial_report@1: 512 tokens, overlap 64; storage
per Legal's method: 14.5 KB per vector(1536) row, 1.37 KB plus 3.3 times the content per chunk row, 45 MB fixed,
+20% bloat, 0.28 KB per chunk and 6.5 KB for each extra halfvec(1024) profile).

python3 -I measure.py <corpus_dir>     -> prints record lines and tables (Markdown) on stdout
"""
import collections, csv, json, math, os, sys

base = sys.argv[1]
rows = list(csv.DictReader(open(os.path.join(base, 'manifest.csv'), encoding='utf-8')))
L = ('zh', 'en', 'it')
SIMP = set('这们说时国发来过对会为见长门问间开关电车东马鸟鱼书买卖语话认识读写谁请让还没点钱进远运动学习现实经历从乐听讲论边气数题应该处当业机产区与两无样种线结给统头华报记设将务员网图类维级质划计')
TRAD = set('這們說時國發來過對會為見長門問間開關電車東馬鳥魚書買賣語話認識讀寫誰請讓還沒點錢進遠運動學習現實經歷從樂聽講論邊氣數題應該處當業機產區與兩無樣種線結給統頭華報記設將務員網圖類維級質劃計')
EST = {'zh': 1.8e6, 'en': 5.9e6, 'it': 6.0e6}
docs = collections.Counter(r['language'] for r in rows)
toks = collections.Counter()
for r in rows: toks[r['language']] += int(r['tokens'])
gsplit = {r['group_id']: r['split'] for r in rows}
glangs = collections.defaultdict(set)
for r in rows: glangs[r['group_id']].add(r['language'])
gl = collections.defaultdict(collections.Counter)
for g, ls in glangs.items():
    for l in ls: gl[l][gsplit[g]] += 1
total_docs = len(rows); total_tok = sum(toks.values())
out = []
for l in L:
    out.append(f'documents {l}: {docs[l]}'); out.append(f'tokens {l}: {toks[l]}')
    for s in ('train', 'dev', 'test'): out.append(f'groups {l} {s}: {gl[l][s]}')
out.append(f'corpus tokens: {total_tok}')
low = [l for l in L if docs[l] / total_docs <= 0.20]
out.append(f'languages at or below 20% of documents: {", ".join(low) if low else "none"}')
zs = []
for r in rows:
    if r['language'] != 'zh': continue
    t = open(os.path.join(base, r['md_path']), encoding='utf-8').read()
    s = sum(1 for ch in t if ch in SIMP); tr = sum(1 for ch in t if ch in TRAD)
    zs.append(dict(id=r['source_id'], script='hans' if s > tr else 'hant' if tr > s else 'ambiguous'))
with open(os.path.join(base, 'work', 'zh-script.jsonl'), 'w') as f:
    for z in zs: f.write(json.dumps(z) + '\n')
zc = collections.Counter(z['script'] for z in zs)
for k in ('hans', 'hant', 'ambiguous'): out.append(f'chinese script {k}: {zc[k]}')
print('\n'.join(out)); print()
print('| language | documents | share of documents | tokens | share of tokens | research estimate (tokens, without conditional rows) |')
print('|---|---|---|---|---|---|')
for l in L:
    print(f'| {l} | {docs[l]} | {docs[l] / total_docs:.1%} | {toks[l]:,} | {toks[l] / total_tok:.1%} | {EST[l] / 1e6:.1f} M |')
print(); print('| source row | document kind | language | documents | tokens | tables kept | tables without a header row | route |')
print('|---|---|---|---|---|---|---|---|')
agg = collections.defaultdict(lambda: [0, 0, 0, 0])
for r in rows:
    a = agg[(r['source_row'], r['doc_kind'], r['language'], r['route'])]
    a[0] += 1; a[1] += int(r['tokens']); a[2] += int(r['tables']); a[3] += int(r['tables_no_header'])
for k in sorted(agg):
    a = agg[k]; print(f'| {k[0]} | {k[1]} | {k[2]} | {a[0]} | {a[1]:,} | {a[2]} | {a[3]} | {k[3]} |')
chunks = sum(max(1, math.ceil((int(r['tokens']) - 64) / 448)) for r in rows)
mean_c = total_tok / chunks
content_kb = mean_c * 3.3 / 1024 * 4  # about 4 bytes of text per token
base_gb = (45 * 1024 + chunks * (14.5 + 1.37 + 3.3 * mean_c * 4 / 1024)) / 1024 / 1024
extra = (6.5 + chunks * 0.28) / 1024 / 1024 + chunks * 1024 * 2 / 1024 ** 3
print(); print(f'chunks (financial_report@1, 512 tokens, overlap 64): about {chunks:,}, mean {mean_c:.0f} tokens')
print(f'baseline openai-3-small-1536: {base_gb:.2f} GB ({base_gb * 1.2:.2f} GB with bloat); each extra 1024-dimension halfvec profile: {extra:.2f} GB; baseline + three extra profiles: {base_gb * 1.2 + 3 * extra:.2f} GB; Supabase Pro included disk 8 GB')
