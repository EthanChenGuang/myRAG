"""Plan 10-02 selection (seed 20261128). Writes work/candidates.json and work/tier-c-random.json.

Tier B and Tier D draw 390 in a seeded order; convert.py keeps the first 300 that pass the screen.
Usage (python3 -I): select.py <corpus_dir> <scripts_dir> eu
                    select.py <corpus_dir> <scripts_dir> national   (after the collections are fetched)
                    select.py <corpus_dir> <scripts_dir> court      (after the court dump is fetched)
Tier A and the 20 fixed Tier C acts are data files next to this script. The 40 random Tier C acts are drawn
from the in-force EU population (SPARQL answer saved in work/eu-population.json), excluding every identifier
on the public lists (work/public-ids.json) and the fixed acts, stratified by directory chapter.
"""
import json, os, random, sys, collections
SEED = 20261128
base, here, phase = sys.argv[1], sys.argv[2], sys.argv[3]
W = os.path.join(base, 'work')
cpath = os.path.join(W, 'candidates.json')
cands = json.load(open(cpath)) if os.path.exists(cpath) else {}


def save():
    json.dump(cands, open(cpath + '.tmp', 'w'), indent=1, ensure_ascii=False); os.replace(cpath + '.tmp', cpath)


def stratified(pop, key, n, rng):
    groups = collections.defaultdict(list)
    for x in pop: groups[key(x)].append(x)
    total = len(pop); quotas = {}
    for g, xs in groups.items(): quotas[g] = n * len(xs) / total
    take = {g: int(q) for g, q in quotas.items()}
    rest = n - sum(take.values())
    for g in sorted(groups, key=lambda g: (-(quotas[g] - take[g]), g))[:rest]: take[g] += 1
    out = []
    for g in sorted(groups):
        xs = sorted(groups[g], key=lambda x: json.dumps(x, sort_keys=True))
        out += rng.sample(xs, min(take[g], len(xs)))
    return out


if phase == 'eu':
    sys.path.insert(0, here)
    from legalkeys import reserve_key
    entries = json.load(open(os.path.join(W, 'public-ids.json')))
    listed = {e['key'] for e in entries}
    listed |= {k[1] for k in (reserve_key(e['key']) for e in entries if e['set'] == 'reserve') if k and k[0] == 'eu'}
    fixed = json.load(open(os.path.join(here, 'tier_c_fixed.json')))
    fixed_keys = {c for c, _ in fixed}
    pop = [{'celex': b['celex']['value'], 'chapter': b['dir']['value'].rsplit('/', 1)[1][:2], 'date': b['d']['value']}
           for b in json.load(open(os.path.join(W, 'eu-population.json')))['results']['bindings']]
    pop = [p for p in pop if p['celex'] not in listed and p['celex'] not in fixed_keys and p['chapter'].isdigit()]
    rng = random.Random(SEED)
    drawn = stratified(pop, lambda p: p['chapter'], 40, rng)
    json.dump([d['celex'] for d in drawn], open(os.path.join(W, 'tier-c-random.json'), 'w'))
    cands['A'] = json.load(open(os.path.join(here, 'tier_a.json')))
    cands['C'] = [{'celex': c, 'kind': 'fixed', 'pair': a} for c, a in fixed] + \
                 [{'celex': d['celex'], 'kind': 'random', 'chapter': d['chapter']} for d in drawn]
    cands['C_population'] = {'eligible': len(pop), 'seed': SEED}
    save(); print('C', len(cands['C']), 'eligible', len(pop))
elif phase == 'national':
    # population: work/national-index.json, written by convert.py index from the fetched collections
    idx = json.load(open(os.path.join(W, 'national-index.json')))
    a_keys = {(a['type'], a['date'], a['number']) for a in cands['A']}
    pop = [x for x in idx if 2000 <= int(x['date'][:4]) <= 2025 and (x['type'], x['date'], x['number']) not in a_keys
           and not x.get('excluded')]
    rng = random.Random(SEED)
    drawn = stratified(pop, lambda x: (x['type'], (int(x['date'][:4]) - 2000) // 5), min(390, len(pop)), rng); rng.shuffle(drawn)
    cands['B'] = drawn; cands['B_population'] = {'eligible': len(pop), 'seed': SEED}
    save(); print('B', len(drawn), 'eligible', len(pop))
elif phase == 'court':
    idx = json.load(open(os.path.join(W, 'court-index.json')))
    pop = [x for x in idx if 2015 <= int(x['year']) <= 2025]
    rng = random.Random(SEED)
    drawn = stratified(pop, lambda x: (x['year'], x['kind']), min(390, len(pop)), rng); rng.shuffle(drawn)
    cands['D'] = drawn; cands['D_population'] = {'eligible': len(pop), 'seed': SEED}
    save(); print('D', len(drawn), 'eligible', len(pop))
