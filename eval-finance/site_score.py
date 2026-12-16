#!/usr/bin/env python3
"""Plan 11-11 site scorer (rule G6-9; G6-6 a; G6-7). Standard library; no provider, no project; DEV items only.

  subset      --items DEV --out subset-20.jsonl                  (G6-6 a, the helper's registered selection)
  probe-items --items DEV --out items-5.jsonl                    (G6-7)
  score       --arms <arm list> --items DEV --manifest <csv> --tenant-documents <response.json>
              --rank-source twin-kept|candidates|twin-candidates --out per-item.jsonl
  report      --arms <arm list> --items DEV --per-item <file> --reference <arm> [--second-reference <arm>]
              --rank-source <mode> --out <dir>                    (results.json, tables.json)
"""
import argparse, csv, importlib.util, json, os, random, re, sys

SEED = 20261128
RESAMPLES = 10000
METRIC = 'recall_at_10'
LANGS = ('zh', 'en', 'it')
ID_RULE = re.compile(r'^fn1-([a-z0-9]+)-')
HERE = os.path.dirname(os.path.abspath(__file__))


def rows(path):
    with open(path, encoding='utf-8') as fh:
        return [json.loads(line) for line in fh if line.strip()]


def dev_items(path):
    items = rows(path)
    for it in items:
        if it.get('split') != 'dev':
            raise ValueError(f'item {it.get("id")} has split {it.get("split")!r}: only DEV items are read')
    return items


def cell(it):
    return f'{it["language"]}->{it.get("evidence_language") or it["language"]}'


def collapse(s):
    return ' '.join(str(s).split())


def helper(repo):
    path = os.path.join(repo, '.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/phase11_checks.py')
    spec = importlib.util.spec_from_file_location('phase11_checks', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def cmd_subset(a):
    lines = [l for l in open(a.items, encoding='utf-8').read().splitlines() if l.strip()]
    by_id = {json.loads(l)['id']: l for l in lines}
    dev_items(a.items)
    chosen, complete = helper(a.repo).g6_subset([json.loads(l) for l in lines])
    if not complete:
        raise SystemExit('the DEV file does not fill every stratum of rule G6-6 (a)')
    with open(a.out, 'w', encoding='utf-8') as fh:
        for it in chosen:
            fh.write(by_id[it['id']] + '\n')
    print(f'subset: {len(chosen)} items, {sum(1 for it in chosen if it["answerable"])} answerable')


def cmd_probe_items(a):
    lines = [l for l in open(a.items, encoding='utf-8').read().splitlines() if l.strip()]
    items = [json.loads(l) for l in lines]
    dev_items(a.items)
    rng = random.Random(SEED)
    pool = sorted((it for it in items if it.get('answerable') is True), key=lambda it: it['id'])
    taken = []
    for code in LANGS:
        left = [it for it in pool if it['language'] == code and it not in taken]
        taken.append(rng.choice(left))
    left = [it for it in pool if it not in taken]
    taken += rng.sample(left, 5 - len(taken))
    by_id = {json.loads(l)['id']: l for l in lines}
    with open(a.out, 'w', encoding='utf-8') as fh:
        for it in taken:
            fh.write(by_id[it['id']] + '\n')
    print(f'probe items: {len(taken)}')


def gold_docs(manifest, tenant_documents):
    """file name of the manifest -> sha256_md -> document ids of R with that file_sha256 (never by document name)."""
    sha_of = {}
    with open(manifest, encoding='utf-8') as fh:
        for row in csv.DictReader(fh):
            sha_of[os.path.basename(row['md_path'])] = row['sha256_md']
    docs = {}
    for d in json.load(open(tenant_documents, encoding='utf-8')):
        docs.setdefault(d['file_sha256'], set()).add(str(d['document_id']))
    return sha_of, docs


def rank_list(trace, mode):
    """G6-6 (c) with Amendment 3: the kept list of the twin run under twin-kept; the candidate list of the twin run under
    twin-candidates and of the arm run under candidates; the first 10 entries."""
    if mode == 'twin-kept':
        return (trace.get('kept') or [])[:10]
    return (trace.get('candidates') or [])[:10]


def cmd_score(a):
    items = {it['id']: it for it in dev_items(a.items)}
    sha_of, docs = gold_docs(a.manifest, a.tenant_documents)
    out = []
    for arm in rows(a.arms):
        traces = rows(os.path.join(arm['run'], 'traces.jsonl'))
        for tr in traces:
            iid = tr.get('item_id')
            it = items.get(iid)
            if it is None:
                raise SystemExit(f'{arm["run"]}: trace of item {iid} is not a DEV item')
            ranked = rank_list(tr, a.rank_source)
            row = {'arm': arm['name'], 'run': arm['run'], 'item_id': iid, 'answerable': it['answerable'] is True,
                   'refused': bool(tr.get('refused')), 'depth': len(ranked), 'category': it.get('category'),
                   'type': (ID_RULE.match(iid) or [None, None])[1], 'cell': cell(it), 'language': it['language']}
            if it['answerable'] is True:
                gold = []
                for ev in it.get('gold_evidence') or []:
                    sha = sha_of.get(ev['document'])
                    if sha is None or sha not in docs:
                        raise SystemExit(f'item {iid}: its gold document is not joined to R by file hash')
                    gold.append((docs[sha], collapse(ev['quote'])))
                first = 0
                for pos, ch in enumerate(ranked, 1):
                    text = collapse(ch.get('content') or '')
                    if any(str(ch.get('document_id')) in ids and q and q in text for ids, q in gold):
                        first = pos
                        break
                row.update({'hit10': 0 < first <= 10, 'hit5': 0 < first <= 5, 'rr': (1.0 / first) if first else 0.0, 'first_rank': first or None})
            out.append(row)
    with open(a.out, 'w', encoding='utf-8') as fh:
        for row in out:
            fh.write(json.dumps(row, sort_keys=True) + '\n')
    print(f'scored rows: {len(out)}')


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument('--repo', default=os.environ.get('P11_REPO', '/home/user/myRAG'))
    sub = p.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('subset'); s.add_argument('--items', required=True); s.add_argument('--out', required=True)
    s = sub.add_parser('probe-items'); s.add_argument('--items', required=True); s.add_argument('--out', required=True)
    s = sub.add_parser('score')
    for name in ('--arms', '--items', '--manifest', '--tenant-documents', '--out'):
        s.add_argument(name, required=True)
    s.add_argument('--rank-source', required=True, choices=('twin-kept', 'candidates', 'twin-candidates'))
    a = p.parse_args(argv)
    {'subset': cmd_subset, 'probe-items': cmd_probe_items, 'score': cmd_score}[a.cmd](a)


if __name__ == '__main__':
    main()
