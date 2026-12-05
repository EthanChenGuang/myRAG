"""Plan 11-05: backfill rank manifests from PRIV/corpus/manifest.csv (D-31, rule G5-11), and the lineage check of a
saved `tenant-documents` answer. Standard library only; prints counts and sizes, never corpus text.

  python3 -I backfill_manifests.py write --corpus <PRIV/corpus> --out <PRIV/corpus/backfill> --doc-type financial_report|none
  python3 -I backfill_manifests.py lineages --corpus <PRIV/corpus> --response <tenant-documents.response.json>
"""
import argparse, csv, json, os, sys
from collections import defaultdict


def rows(corpus):
    with open(os.path.join(corpus, 'manifest.csv'), newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


def lineages(all_rows):
    """Map each row to its lineage key (the md_path of the lineage's rank-1 row). Aborts on an orphan or ambiguous
    higher-rank row, or on a lineage that repeats a rank."""
    firsts = defaultdict(list)
    for r in all_rows:
        if int(r['version_rank']) == 1:
            firsts[(r['group_id'], r['language'], r['source_key'])].append(r)
    key_of, ranks = {}, defaultdict(set)
    for r in all_rows:
        rank = int(r['version_rank'])
        if rank == 1:
            lk = r['md_path']
        else:
            found = firsts.get((r['group_id'], r['language'], r['source_key']), [])
            if len(found) != 1:
                sys.exit(f'abort: a rank-{rank} row finds {len(found)} rank-1 rows of its lineage')
            lk = found[0]['md_path']
        if rank in ranks[lk]:
            sys.exit(f'abort: a lineage repeats rank {rank}')
        ranks[lk].add(rank)
        key_of[r['md_path']] = lk
    for lk, rs in ranks.items():
        if sorted(rs) != list(range(1, len(rs) + 1)):
            sys.exit('abort: the ranks of a lineage do not run from 1 without a gap')
    return key_of, ranks


def write(args):
    all_rows = rows(args.corpus)
    key_of, _ = lineages(all_rows)
    by_rank = defaultdict(list)
    for r in all_rows:
        line = {'source_key': key_of[r['md_path']], 'path': r['md_path']}
        if args.doc_type != 'none':
            line['doc_type'] = args.doc_type
        by_rank[int(r['version_rank'])].append(line)
    os.makedirs(args.out, exist_ok=True)
    total_bytes = 0
    for rank in sorted(by_rank):
        with open(os.path.join(args.out, f'rank-{rank}.jsonl'), 'w', encoding='utf-8') as f:
            for line in by_rank[rank]:
                f.write(json.dumps(line, ensure_ascii=False) + '\n')
                total_bytes += os.path.getsize(os.path.join(args.corpus, line['path']))
        print(f'rank-{rank}.jsonl: {len(by_rank[rank])} lines')
    print(f'corpus bytes: {total_bytes}')
    print(f'corpus files: {sum(len(v) for v in by_rank.values())}')
    print(f'rank manifests: {len(by_rank)}')


def walk(node):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v)


def check(args):
    """By file hash: lineages with more than one rank, and those stored with two current versions."""
    all_rows = rows(args.corpus)
    key_of, ranks = lineages(all_rows)
    lineage_of_hash = {r['sha256_md']: key_of[r['md_path']] for r in all_rows}
    multi = {lk for lk, rs in ranks.items() if len(rs) > 1}
    current = defaultdict(int)
    matched = 0
    for doc in walk(json.load(open(args.response, encoding='utf-8'))):
        h = doc.get('file_sha256') or doc.get('file_hash') or doc.get('content_hash') or doc.get('sha256')
        if not h or h not in lineage_of_hash:
            continue
        matched += 1
        if doc.get('is_current') in (True, 'true', 't'):
            current[lineage_of_hash[h]] += 1
    print(f'stored documents matched to the manifest by hash: {matched}')
    print(f'version lineages: {len(multi)}')
    print(f'version lineages with two current versions: {sum(1 for lk in multi if current[lk] > 1)}')


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest='cmd', required=True)
    w = sub.add_parser('write'); w.add_argument('--corpus', required=True); w.add_argument('--out', required=True)
    w.add_argument('--doc-type', required=True, choices=['financial_report', 'none'])
    c = sub.add_parser('lineages'); c.add_argument('--corpus', required=True); c.add_argument('--response', required=True)
    args = p.parse_args()
    write(args) if args.cmd == 'write' else check(args)


if __name__ == '__main__':
    main()
