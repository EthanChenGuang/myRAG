"""Plan 10-02 finalize: never-TRAIN marks (rules G5-6 to G5-8, D-35), split (seed 42, about 60/20/20, stratified by
tier and act type; Tier A by a fixed rule; implementing pairs together), manifest.csv, work/public-overlap.json,
work/stats.json. Exits non-zero when an assert of rule G5-7 fails; no split is written then.

python3 -I finalize.py <corpus_dir> <scripts_dir>
"""
import collections, csv, json, os, random, re, sys
base, here = sys.argv[1], sys.argv[2]
sys.path.insert(0, here)
from legalkeys import reserve_key  # noqa: E402
W = os.path.join(base, 'work')
SEED = 42
HEADER = ['group_id', 'tier', 'source_id', 'act_type', 'year', 'version_date', 'version_rank', 'effective_from', 'effective_to',
          'source_url', 'licence', 'sha256_source', 'sha256_md', 'bytes', 'tokens', 'split', 'source_key', 'md_path']
conv = json.load(open(os.path.join(W, 'converted.json')))
rows = conv['rows'] + (json.load(open(os.path.join(W, 'hist.json')))['rows'] if os.path.exists(os.path.join(W, 'hist.json')) else [])
hp = os.path.join(W, 'hist.json')
if os.path.exists(hp):
    cur = json.load(open(hp))['current']
    for r in rows:
        if r['tier'] == 'A' and r['group_id'] in cur:
            r['effective_from'] = cur[r['group_id']]['effective_from']; r['effective_to'] = cur[r['group_id']]['effective_to']
            r['version_date'] = cur[r['group_id']]['effective_from']
public = json.load(open(os.path.join(W, 'public-ids.json')))
meta = {f[:-5]: json.load(open(os.path.join(base, 'meta', f))) for f in os.listdir(os.path.join(base, 'meta'))}

# 1. versions: rank by date inside a source_key; drop a version whose Markdown equals the one before it
by_key = collections.defaultdict(list)
for r in rows: by_key[(r['group_id'], r['source_key'])].append(r)
dropped_same = 0
final = []
for k, rs in by_key.items():
    rs.sort(key=lambda r: (r['version_date'] or '9999', r['tier'] != 'A-hist'))
    prev = None
    kept = []
    for r in rs:
        if prev is not None and r['sha256_md'] == prev:
            dropped_same += 1; continue
        prev = r['sha256_md']; kept.append(r)
    for i, r in enumerate(kept, 1): r['version_rank'] = i
    final += kept
groups = collections.OrderedDict()
for r in final: groups.setdefault(r['group_id'], []).append(r)
tier = {g: ('A' if any(r['tier'] in ('A', 'A-hist') for r in rs) else rs[0]['tier']) for g, rs in groups.items()}
gkey = {g: next(r['source_key'] for r in rs if r['tier'] != 'A-hist') for g, rs in groups.items()}
gtype = {g: rs[0]['act_type'] for g, rs in groups.items()}
gtok = {g: sum(int(r['tokens']) for r in rs) for g, rs in groups.items()}

# 2. keys and marks
eu_parts = collections.defaultdict(set)
it_reserve = set()
for e in public:
    if e['set'] == 'reserve':
        k = reserve_key(e['key'])
        if k and k[0] == 'eu': eu_parts[k[1]].add(('reserve', 'reserve'))
        elif k and k[0] == 'it': it_reserve.add(k[1])
    else:
        eu_parts[e['key']].add((e['set'], e['part']))
URN = re.compile(r'^urn:nir:stato:([a-z.]+):(\d{4}-\d{2}-\d{2})(?:;(\d+))?')
URN_TYPE = {'costituzione': 'COSTITUZIONE', 'regio.decreto': 'REGIO DECRETO', 'decreto.legislativo': 'DECRETO LEGISLATIVO',
            'decreto.del.presidente.della.repubblica': 'DECRETO DEL PRESIDENTE DELLA REPUBBLICA', 'decreto.legge': 'DECRETO-LEGGE', 'legge': 'LEGGE'}
marks = []
for g, key in gkey.items():
    if key in eu_parts:
        for s, p in sorted(eu_parts[key]): marks.append({'group_id': g, 'set': s, 'part': p, 'via': 'list'})
    m = URN.match(key)
    if m:
        t = URN_TYPE.get(m.group(1)); n = str(int(m.group(3))) if m.group(3) else ''
        if (t, m.group(2), n) in it_reserve: marks.append({'group_id': g, 'set': 'reserve', 'part': 'reserve', 'via': 'list'})
# 3. implementing pairs (Tier C fixed list): a pair shares a split and carries marks both ways
pairs = [(g, meta[g]['pair']) for g in groups if tier[g] == 'C' and meta.get(g, {}).get('pair') and meta[g]['pair'] in groups]
parent = {g: g for g in groups}
def find(x):
    while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
    return x
for a, b in pairs: parent[find(a)] = find(b)
comp = collections.defaultdict(list)
for g in groups: comp[find(g)].append(g)
direct = collections.defaultdict(set)
for m_ in marks: direct[m_['group_id']].add((m_['set'], m_['part']))
for root, members in comp.items():
    allm = set().union(*(direct[g] for g in members))
    for g in members:
        for s, p in sorted(allm - direct[g]): marks.append({'group_id': g, 'set': s, 'part': p, 'via': 'pair'})
mk = collections.defaultdict(set)
for m_ in marks: mk[m_['group_id']].add(m_['part'])

# 4. split
rng = random.Random(SEED)
split = {}
def unit_state(members):
    parts = set().union(*(mk[g] for g in members))
    return 'test' if 'test' in parts else ('no_train' if parts else 'free')
units = list(comp.values())
a_units = [u for u in units if any(tier[g] == 'A' for g in u)]
other_units = [u for u in units if not any(tier[g] == 'A' for g in u)]
# Tier A by rule (the "hand" assignment of GOLDEN-SET.md section 2, written as a rule so that it is reproducible):
# test-marked units -> TEST; other marked units -> DEV/TEST alternately by size, largest first, keeping DEV and TEST
# at >= 3 acts each; unmarked units -> TRAIN.
cnt = collections.Counter()
for u in sorted(a_units, key=lambda u: -sum(gtok[g] for g in u)):
    st = unit_state(u)
    if st == 'test': s = 'test'
    elif st == 'no_train': s = 'dev' if cnt['dev'] <= cnt['test'] else 'test'
    else: s = 'train'
    cnt[s] += sum(1 for g in u if tier[g] == 'A')
    for g in u: split[g] = s
# the rest: stratified by tier and act type, seed 42, about 60/20/20 of each stratum, forced units placed first
strata = collections.defaultdict(list)
for u in other_units: strata[(tier[u[0]], gtype[u[0]])].append(u)
for key in sorted(strata):
    us = sorted(strata[key], key=lambda u: sorted(u)[0]); rng.shuffle(us)
    n = sum(len(u) for u in us)
    target = {'train': round(0.6 * n), 'dev': round(0.2 * n)}; target['test'] = n - target['train'] - target['dev']
    have = collections.Counter()
    for u in us:
        st = unit_state(u)
        if st == 'test': s = 'test'
        elif st == 'no_train': s = 'dev' if (target['dev'] - have['dev']) >= (target['test'] - have['test']) else 'test'
        else: continue
        for g in u: split[g] = s
        have[s] += len(u)
    for u in us:
        if u[0] in split: continue
        s = max(('train', 'dev', 'test'), key=lambda x: (target[x] - have[x], x == 'train'))
        for g in u: split[g] = s
        have[s] += len(u)

# 5. asserts (rule G5-7)
bad_train = [g for g in groups if mk[g] and split[g] == 'train']
bad_dev = [g for g in groups if 'test' in mk[g] and split[g] == 'dev']
pair_split = [(a, b) for a, b in pairs if split[a] != split[b]]
if bad_train or bad_dev or pair_split or set(split) != set(groups):
    print('G5-7 FAIL', len(bad_train), len(bad_dev), len(pair_split)); sys.exit(1)
for r in final: r['split'] = split[r['group_id']]
seen = collections.defaultdict(set)
for r in final: seen[r['group_id']].add(r['split'])
assert all(len(v) == 1 for v in seen.values())
assert {r['split'] for r in final} == {'train', 'dev', 'test'}
for k, rs in by_key.items():
    hs = [r['sha256_md'] for r in final if (r['group_id'], r['source_key']) == k]
    assert len(hs) == len(set(hs)), k

with open(os.path.join(base, 'manifest.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=HEADER, extrasaction='ignore'); w.writeheader()
    for r in sorted(final, key=lambda r: (r['group_id'], int(r['version_rank']))): w.writerow(r)
json.dump({'marks': [{'group_id': m_['group_id'], 'set': m_['set'], 'part': m_['part']} for m_ in marks]},
          open(os.path.join(W, 'public-overlap.json'), 'w'), indent=0)
st = {'groups': len(groups), 'files': len(final), 'tokens': sum(int(r['tokens']) for r in final), 'dropped_same_md': dropped_same,
      'groups_by_tier_split': collections.Counter(f'{tier[g]}|{split[g]}' for g in groups),
      'tokens_by_tier_split': collections.Counter(), 'files_by_tier': collections.Counter(r['tier'] for r in final),
      'never_train_groups': len([g for g in groups if mk[g]]),
      'never_train_by_tier': collections.Counter(tier[g] for g in groups if mk[g]),
      'marks_by_set': collections.Counter(f"{m_['set']}|{m_['part']}|{m_['via']}" for m_ in marks),
      'never_train_groups_by_set': {s: len({m_['group_id'] for m_ in marks if m_['set'] == s}) for s in ('multieurlex', 'eurlex-sum', 'reserve')},
      'pairs': pairs, 'split_by_group': None}
for r in final: st['tokens_by_tier_split'][f"{tier[r['group_id']]}|{r['split']}"] += int(r['tokens'])
json.dump(st, open(os.path.join(W, 'stats.json'), 'w'), indent=1)
print('G5-7 PASS', json.dumps({k: v for k, v in st.items() if k not in ('pairs',)}, default=dict)[:1500])
