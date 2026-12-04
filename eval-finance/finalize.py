"""Plan 11-02 finalize: personal-data screen, keys, versions, never-TRAIN marks, seeded split, manifest.

python3 -I finalize.py <corpus_dir> --group-rule a|b [--seed 42] [--dry]
Reads meta/*.json, md/, work/public-ids.json and the saved listings; writes work/screen.jsonl,
work/public-overlap.json, manifest.csv (sorted by md_path). Asserts rule G5-10 before writing the split: no marked
group in TRAIN, every public-test group in TEST, every document selected for a public list carries a mark.
Group shares TRAIN 60 / DEV 20 / TEST 20 by quotas inside each stratum (the languages of the group and its most
frequent document kind); strata under five groups are pooled. Run with the scratch venv's python (tiktoken).
"""
import collections, csv, glob, hashlib, json, os, random, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import keys

args = sys.argv[1:]; base = args[0]
rule = args[args.index('--group-rule') + 1]
seed = int(args[args.index('--seed') + 1]) if '--seed' in args else 42
dry = '--dry' in args
W = os.path.join(base, 'work')
public = json.load(open(os.path.join(W, 'public-ids.json')))
pnames = keys.public_names(public)
titles = keys.load_titles(W)
import tiktoken
enc = tiktoken.get_encoding('cl100k_base')

metas = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(base, 'meta', '*.json')))]
metas = [m for m in metas if not m.get('empty')]

# ---- personal-data screen
CF = re.compile(r'\b[A-Z]{6}\d{2}[A-EHLMPRST]\d{2}[A-Z]\d{3}[A-Z]\b')
SSN = re.compile(r'(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])')
CNID = re.compile(r'(?<!\d)\d{17}[\dXx](?!\d)')
PERSON = r'(Mr\.|Mrs\.|Ms\.|Dr\.|Dott\.|Dott\.ssa|Sig\.|Sig\.ra|先生|女士)'
HEALTH = re.compile(PERSON + r'.{0,60}(diagnos|illness|disease|malattia|condanna|convicted|criminal record|疾病|犯罪|判刑)', re.I)
CONTACT = re.compile(PERSON + r'.{0,80}([\w.+-]+@(gmail|yahoo|hotmail|outlook|qq|163|126|libero|icloud)\.[a-z.]+|\+39\s?3\d{2}[\s.]?\d{6,7}|(?<!\d)1[3-9]\d{9}(?!\d))', re.I)
OFFICER = re.compile(r'executive officers|director compensation|compensi (dei|degli) (amministratori|componenti)|董事、监事|高级管理人员', re.I)
W_CN = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]


def cn_ok(s):
    return '10X98765432'[sum(int(a) * b for a, b in zip(s[:17], W_CN)) % 11] == s[17].upper()


screen, kept, officer = [], [], collections.Counter()
for m in metas:
    md = open(os.path.join(base, m['md_path']), encoding='utf-8').read()
    kinds = []
    if CF.search(md): kinds.append('national id (it)')
    if SSN.search(md): kinds.append('national id (us)')
    if any(cn_ok(x) for x in CNID.findall(md)): kinds.append('national id (zh)')
    if HEALTH.search(md): kinds.append('health or criminal term next to a person')
    if CONTACT.search(md): kinds.append('private contact')
    if OFFICER.search(md): officer[m['language']] += 1
    screen.append(dict(id=m['id'], kinds=kinds, dropped=bool(kinds)))
    if not kinds: m['_md'] = md; kept.append(m)

# ---- Chinese script (scratch copy of src/lib/rag/lang/script.ts)
SIMP = set('这们说时国发来过对会为见长门问间开关电车东马鸟鱼书买卖语话认识读写谁请让还没点钱进远运动学习现实经历从乐听讲论边气数题应该处当业机产区与两无样种线结给统头华报记设将务员网图类维级质划计')
TRAD = set('這們說時國發來過對會為見長門問間開關電車東馬鳥魚書買賣語話認識讀寫誰請讓還沒點錢進遠運動學習現實經歷從樂聽講論邊氣數題應該處當業機產區與兩無樣種線結給統頭華報記設將務員網圖類維級質劃計')
def zh_script(t):
    s = sum(1 for ch in t if ch in SIMP); tr = sum(1 for ch in t if ch in TRAD)
    return 'hans' if s > tr else 'hant' if tr > s else 'ambiguous'

# ---- keys, versions, tokens
for m in kept:
    m['script'] = zh_script(m['_md']) if m['language'] == 'zh' else ''
    m['source_key'] = keys.source_key(m)
    m['name_key'] = keys.name_key(m, pnames)
    m['group_id'] = keys.group_id(m, titles)
    m['tokens'] = len(enc.encode(m['_md'], disallowed_special=()))
lin = collections.defaultdict(list)
for m in kept: lin[(m['group_id'], m['language'], m['source_key'])].append(m)
dropped_identical, final = 0, []
for k, ms in lin.items():
    ms.sort(key=lambda x: (x.get('version_rank') or 1, x['id']))
    prev, rank = None, 0
    for m in ms:
        if prev and m['sha256_md'] == prev['sha256_md']: dropped_identical += 1; continue
        rank += 1; m['version_rank'] = rank; final.append(m); prev = m
    fy = {x['fiscal_year'] for x in ms}
    if len(fy) > 1: raise SystemExit(f'lineage {k} spans fiscal years {fy}')
seen_hash = {}
dedup = []
for m in sorted(final, key=lambda x: x['md_path']):
    if m['sha256_md'] in seen_hash: dropped_identical += 1; continue
    seen_hash[m['sha256_md']] = m; dedup.append(m)
final = dedup
# pairs: official language versions kept in two languages, inside one group
pl = collections.defaultdict(set)
for m in final:
    if m.get('pair'): pl[m['pair']].add(m['language'])
for m in final:
    p = m.get('pair')
    m['pair_key'] = (p.lower().replace('c-', 'c') if p and len(pl[p]) >= 2 and not ({'zh', 'it'} <= pl[p]) else '')

# ---- marks (rule G5-10)
ticker_ix = collections.defaultdict(set); name_ix = collections.defaultdict(set)
for e in public['entries']:
    (ticker_ix if e['kind'] == 'ticker' else name_ix)[e['key']].add((e['set'], e['part']))
groups = collections.defaultdict(list)
for m in final: groups[m['group_id']].append(m)
marks = []
mark_parts = collections.defaultdict(set)
for g, ms in groups.items():
    for m in ms:
        hits = set()
        if re.fullmatch(r'[A-Z0-9]+/\d{4}', m['source_key'] or ''): hits |= ticker_ix.get(m['source_key'], set())
        if m['name_key']: hits |= name_ix.get(m['name_key'], set())
        mark_parts[g] |= hits
for g in sorted(mark_parts):
    for s, p in sorted(mark_parts[g]): marks.append(dict(group_id=g, set=s, part=p))
marked = {g for g in mark_parts if mark_parts[g]}

# ---- split
rng = random.Random(seed)
def stratum(ms):
    langs = '+'.join(sorted({m['language'] for m in ms}))
    kind = collections.Counter(m['doc_kind'] for m in ms).most_common()
    kind = sorted(kind, key=lambda x: (-x[1], x[0]))[0][0]
    return f'{langs}|{kind}'
split = {}
for g in sorted(marked):
    parts = {p for _, p in mark_parts[g]}
    split[g] = 'test' if 'test' in parts else rng.choice(['dev', 'test'])
strata = collections.defaultdict(list)
for g in sorted(groups):
    if g not in marked: strata[stratum(groups[g])].append(g)
pooled = []
for s in sorted(strata):
    if len(strata[s]) < 5: pooled += strata.pop(s)
if pooled: strata['pooled'] = pooled
def assign(gs, have):
    gs = sorted(gs); rng.shuffle(gs)
    n = len(gs); nd = round(0.2 * n); nt = round(0.2 * n)
    for i, g in enumerate(gs): split[g] = 'dev' if i < nd else 'test' if i < nd + nt else 'train'
for s in sorted(strata): assign(strata[s], None)
for g in marked: assert split[g] != 'train', g
for g in marked:
    if any(p == 'test' for _, p in mark_parts[g]): assert split[g] == 'test', g
for m in final:
    if m.get('public') and m['source_row'] == 'C-01': assert m['group_id'] in marked, f'public-list document without a mark: {m["id"]}'

floor = collections.defaultdict(collections.Counter)
for g, ms in groups.items():
    for lang in {m['language'] for m in ms}: floor[lang][split[g]] += 1
print('groups', len(groups), collections.Counter(split.values()))
for lang in sorted(floor): print('groups', lang, dict(floor[lang]))
print('marked', len(marked), 'marks', len(marks), 'dropped identical', dropped_identical, 'officer', dict(officer))
print('strata', {s: len(v) for s, v in strata.items()})
print('tokens', sum(m['tokens'] for m in final), collections.Counter({l: sum(m['tokens'] for m in final if m['language'] == l) for l in ('zh', 'en', 'it')}))
if dry: sys.exit(0)

with open(os.path.join(W, 'screen.jsonl'), 'w') as f:
    for s in screen: f.write(json.dumps(s) + '\n')
json.dump({'marks': marks}, open(os.path.join(W, 'public-overlap.json'), 'w'), indent=1)
json.dump(dict(dropped_identical=dropped_identical, officer=dict(officer), strata={s: len(v) for s, v in strata.items()},
               screen_kinds=collections.Counter(k for s in screen for k in s['kinds'])), open(os.path.join(W, 'finalize-stats.json'), 'w'), indent=1)
COLS = ['group_id', 'language', 'doc_kind', 'source_id', 'source_key', 'name_key', 'pair_key', 'fiscal_year', 'version_rank', 'tokens',
        'tables', 'tables_no_header', 'sha256_md', 'md_path', 'split', 'source_row', 'source_url', 'licence', 'route', 'script',
        'sha256_source', 'bytes']
with open(os.path.join(base, 'manifest.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(COLS)
    for m in sorted(final, key=lambda x: x['md_path']):
        w.writerow([m['group_id'], m['language'], m['doc_kind'], m['id'], m['source_key'], m['name_key'], m['pair_key'],
                    m.get('fiscal_year') or '', m['version_rank'], m['tokens'], m['tables'], m['tables_no_header'], m['sha256_md'],
                    m['md_path'], split[m['group_id']], m['source_row'], m['source_url'], m['licence'], m['route'],
                    m.get('script', ''), m['sha256_source'], m['bytes']])
print('manifest rows', len(final))
