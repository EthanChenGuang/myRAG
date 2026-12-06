"""Plan 11-07, task 3: the arm-0 misses at rank 10 with the five facts of rule G4-7 and their cause. Calls no provider
and no project. Every path comes from an argument.

python3 -I failure_report.py --ranks <ranks.jsonl> --top <top-arm0.jsonl> --chunks <chunks.jsonl> --docmap <document-map.jsonl>
    --gold <gold.jsonl> --items <DEV half file> --out <misses.jsonl>
"""
import argparse, json, re

CAUSES = ('value split across chunks', 'wrong period or version', 'cross-lingual miss', 'table miss', 'not retrieved at 50', 'retrieved below 10')
ID_RULE = re.compile(r'^fn1-(fl|tv|cv|xf|xt|n[1-4])-([a-z]+)-([hm])-[0-9]{4}-[0-9a-f]+$')


def jl(path):
    return [json.loads(l) for l in open(path, encoding='utf-8') if l.strip()]


def cause_of(m):
    if not m['quote_in_single_chunk']:
        return CAUSES[0]
    if m['same_group_other_document_in_top10'] and not m['gold_document_in_top10']:
        return CAUSES[1]
    if m['cross_lingual']:
        return CAUSES[2]
    if m['evidence_in_table']:
        return CAUSES[3]
    if m['gold_rank'] is None or m['gold_rank'] > 50:
        return CAUSES[4]
    return CAUSES[5]


def main():
    p = argparse.ArgumentParser()
    for name in ('--ranks', '--top', '--chunks', '--docmap', '--gold', '--items', '--out'):
        p.add_argument(name, required=True)
    a = p.parse_args()
    items = {}
    for it in jl(a.items):
        if it.get('split') != 'dev':
            raise ValueError(f'item {it.get("id")} is not a DEV item')
        items[it['id']] = it
    chunks = jl(a.chunks)
    kind = {c['id']: c['chunk_kind'] for c in chunks}
    by_pos = [c['id'] for c in chunks]
    group = {d['document_id']: d['group_id'] for d in jl(a.docmap)}
    gold = {g['item_id']: g for g in jl(a.gold)}
    top = {t['item_id']: t for t in jl(a.top)}
    out = []
    for r in jl(a.ranks):
        if r['answerable'] is False or (r['gold_rank'] is not None and r['gold_rank'] <= 10):
            continue
        it = items[r['item_id']]
        g = gold[r['item_id']]
        gdocs = set(g['docs'])
        ggroups = {group[d] for d in gdocs}
        t10 = top[r['item_id']]['document_ids'][:10]
        m = {'item_id': r['item_id'], 'type': ID_RULE.match(r['item_id']).group(1),
             'cell': f'{it["language"]}->{it.get("evidence_language") or it["language"]}', 'gold_rank': r['gold_rank'],
             'quote_in_single_chunk': bool(g['gold']),
             'same_group_other_document_in_top10': any(d not in gdocs and group.get(d) in ggroups for d in t10),
             'gold_document_in_top10': any(d in gdocs for d in t10),
             'cross_lingual': bool(it.get('evidence_language')) and it['evidence_language'] != it['language'],
             'evidence_in_table': any(kind[by_pos[i]] == 'table' for i in g['gold'])}
        m['cause'] = cause_of(m)
        out.append(m)
    with open(a.out, 'w', encoding='utf-8') as f:
        for m in out:
            f.write(json.dumps(m) + '\n')
    print(json.dumps({'misses': len(out), 'causes': {c: sum(1 for m in out if m['cause'] == c) for c in CAUSES}}))


if __name__ == '__main__':
    main()
