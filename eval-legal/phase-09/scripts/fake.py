"""Plan 09-25 fake mode: a generated neutral export (invented tokens only) under <root>, same file shapes as the real one."""
import json, os, sys, random, hashlib
import numpy as np
root = sys.argv[1]
rnd = random.Random(7)
W = ['velo', 'tarn', 'quib', 'morsa', 'plen', 'drav', 'sulo', 'kemi', 'brot', 'yaln', 'fesk', 'orbo', 'lumi', 'gratt', 'pexo']
def words(n): return ' '.join(rnd.choice(W) for _ in range(n))
E2 = root + '/work/exp2'; os.makedirs(E2, exist_ok=True); os.makedirs(root + '/golden/dev', exist_ok=True)
chunks, dmap, created, alias = [], [], [], []
types = ['rule_lookup'] * 60 + ['norm_reference'] * 27 + ['multi_unit'] * 30 + ['point_in_time'] * 26 + ['definition'] * 30 + ['decision'] * 30 + ['paraphrase'] * 30
for d in range(12):
    key = f'urn:fake:act:20{10 + d}-01-01;{d + 1}'
    lineage = f'lin-{d}'
    versions = 2 if d < 3 else 1
    alias.append((key, f'f.a. {d + 1}/20{10 + d}', f'Atto finto {d}'))
    for v in range(1, versions + 1):
        did = f'doc-{d}-{v}'; cur = v == versions
        ef = f'20{10 + d}-0{v}-01' if d != 5 else ''
        dmap.append({'document_id': did, 'document_name': key, 'source_key': key, 'group_id': f'G{d:03d}', 'lineage_id': lineage, 'version': v,
                     'is_current': cur, 'tier': 'ABCD'[d % 4], 'split': 'dev', 'effective_from': ef, 'effective_to': '' if cur else f'20{10 + d}-0{v + 1}-01', 'version_date': ef})
        created.append({'id': did, 'created_at': f'2026-12-0{v}T10:00:00+00:00'})
        ci = 0
        for art in range(1, 7):
            head = f'Art. {art}. {words(2)}'
            paras = [f'{p}. {words(30)} {v}' for p in range(1, 5)] + [f'{p}-bis. {words(10)}' for p in (4,)]
            lead = words(20) + ' salvo quanto segue:'
            pieces = [[lead] + paras[:2], paras[2:]] if art % 2 else [paras]
            for k, pc in enumerate(pieces):
                content = head + '\n\n' + '\n\n'.join(pc)
                chunks.append({'id': f'c{len(chunks)}', 'document_id': did, 'lineage_id': lineage, 'version': v, 'is_current': cur, 'source_key': key, 'filename': key,
                               'chunk_index': ci, 'section_path': [f'Atto {d}', head], 'content': content, 'effective_from': ef or None, 'effective_to': None})
                ci += 1
items = []
cur_chunks = [c for c in chunks if c['is_current']]
for n, t in enumerate(types + ['rule_lookup'] * 0):
    c = rnd.choice(cur_chunks if t != 'point_in_time' else [c for c in chunks if c['lineage_id'] in ('lin-0', 'lin-1', 'lin-2')])
    quote = c['content'].split('\n\n')[1][:60]
    art = c['section_path'][-1].split('.')[1].strip()
    d = int(c['lineage_id'].split('-')[1])
    q = f'cosa dice art. {art} del f.a. {d + 1}/20{10 + d} {words(5)}' if t == 'norm_reference' else words(8)
    tags = [f'type:{t}', f'tier:{"ABCD"[n % 4]}']
    if t == 'point_in_time':
        dd = next(x for x in dmap if x['document_id'] == c['document_id'])
        tags.append('version_date:' + (dd['effective_from'] or '2026-12-01'))
        q += ' al ' + (dd['effective_from'] or '2026-12-01')
    items.append({'id': f'fk-{n}', 'split': 'dev', 'answerable': True, 'question': q, 'tags': tags,
                  'gold_evidence': [{'document': c['filename'], 'quote': quote, 'section': c['section_path'][-1]}]})
for n in range(60):
    items.append({'id': f'fk-na-{n}', 'split': 'dev', 'answerable': False, 'question': words(8), 'tags': ['type:rule_lookup', 'refusal_kind:x'], 'gold_evidence': []})
with open(root + '/golden/dev/golden-v1.dev.jsonl', 'w') as f:
    for it in items: f.write(json.dumps(it) + '\n')
with open(E2 + '/chunks.jsonl', 'w') as f:
    for c in chunks: f.write(json.dumps(c) + '\n')
with open(E2 + '/document-map.jsonl', 'w') as f:
    for d in dmap: f.write(json.dumps(d) + '\n')
json.dump(created, open(root + '/work/doc-created.json', 'w'))
with open(root + '/alias-seed.csv', 'w') as f:
    f.write('doc_key,short_citations,customary_name\n')
    for k, s, c in alias: f.write(f'{k},{s},{c}\n')
dim = 64
def fv(t):
    v = np.random.default_rng(int(hashlib.sha256(t.encode()).hexdigest()[:8], 16)).standard_normal(dim).astype(np.float32); return v / np.linalg.norm(v)
mask = np.array([c['is_current'] for c in chunks])
np.save(E2 + '/vectors-baseline.npy', np.stack([fv(c['content']) if m else np.zeros(dim, np.float32) for c, m in zip(chunks, mask)]))
np.save(E2 + '/vectors-baseline-mask.npy', mask)
contents = [c['content'] for c in chunks]
cur = {c['content'] for c, m in zip(chunks, mask) if m}
need = [t for t in dict.fromkeys(contents) if t not in cur]
np.savez(E2 + '/cache-arm0-hist.npz', idx=np.arange(len(need)), V=np.stack([fv(t) for t in need]) if need else np.zeros((0, dim), np.float32))
np.savez(E2 + '/cache-arm0-q.npz', idx=np.arange(len(items)), V=np.stack([fv(it['question']) for it in items]))
with open(E2 + '/rankings.jsonl', 'w') as f:
    for arm in ('arm0', 'arm1', 'rrf:arm1+arm0'):
        for it in items:
            order = rnd.sample(range(len(chunks)), 100)
            f.write(json.dumps({'arm': arm, 'item_id': it['id'], 'order': order, 'scores': [0.0] * 100}) + '\n')
print('fake export:', len(chunks), 'chunks,', len(dmap), 'versions,', len(items), 'items')
