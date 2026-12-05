#!/usr/bin/env python3
"""Plan 11-07, task 1: read-only export of organisation R from the finance project (Management API database/query,
select statements only, read_only flag). Every path comes from the arguments. Before every call: the helper's target
check and stop-answers; after every call: one line of --calls and one row of --operations (purpose starts with 11-07).
Writes chunks.jsonl, vectors.npy (float32, NaN row for a missing vector), document-map.jsonl, export-queries.sql.
Usage: export_r.py --repo R --checks K --ref-file F --calls F --operations F --tenant T --manifest F
                   --documents-response F --out-dir D [--page 1000]"""
import argparse, csv, datetime, json, os, re, subprocess, sys, urllib.error, urllib.request
import numpy as np
ap = argparse.ArgumentParser()
for k in ('repo', 'checks', 'ref-file', 'calls', 'operations', 'tenant', 'manifest', 'documents-response', 'out-dir'):
    ap.add_argument('--' + k, required=True)
ap.add_argument('--page', type=int, default=1000)
a = ap.parse_args()
if not re.fullmatch(r'o:[0-9a-f-]{36}', a.tenant): sys.exit('tenant key not in the registered form')
ref = open(a.ref_file).read().strip()
COLS = 'c.id, c.document_id, c.version, c.is_current, c.language, c.chunk_kind, c.section_path, c.tenant_key, c.content, c.embedding::text as embedding'
PAGE_Q = ("select " + COLS + " from public.document_chunks c where c.tenant_key = '{tenant}' and c.id > '{after}' "
          "order by c.id limit {limit}")

def checks():
    for c in (['target', '--ref-file', a.ref_file], ['stop-answers', '--plan', '11-07', '--allow-missing', '--record', 'eval/reports/phase-11-live/README.md']):
        r = subprocess.run(['python3', '-I', a.checks] + c, cwd=a.repo, capture_output=True, text=True)
        if r.returncode != 0: sys.stderr.write(r.stdout + r.stderr); sys.exit('check failed before a call: ' + c[0])

def log(purpose, st):
    at = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M')
    rec = {'at': at, 'method': 'POST (read)', 'endpoint_kind': 'Supabase Management API: database/query (finance reference)', 'purpose': '11-07 ' + purpose, 'status': st}
    with open(a.calls, 'a') as f: f.write(json.dumps(rec) + '\n')
    n = sum(1 for l in open(a.calls) if l.strip())
    lines = [l for l in open(a.operations).read().split('\n') if not l.startswith('11-07 calls logged:')]
    last = max(i for i, l in enumerate(lines) if l.startswith('|'))
    lines.insert(last + 1, f"| {at} | {rec['method']} | {rec['endpoint_kind']} | {rec['purpose']} | {st} |")
    lines[last + 2:last + 2] = ['', f'11-07 calls logged: {n} of {n}']
    open(a.operations, 'w').write(re.sub(r'\n{3,}', '\n\n', '\n'.join(lines)))

def query(sql, purpose):
    checks()
    body = json.dumps({'query': sql, 'read_only': True}).encode()
    req = urllib.request.Request(f'https://api.supabase.com/v1/projects/{ref}/database/query', data=body, method='POST',
                                 headers={'Authorization': 'Bearer placeholder', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=600) as r: st, out = r.status, r.read()
    except urllib.error.HTTPError as e: st, out = e.code, e.read()
    log(purpose, st)
    if not 200 <= st < 300: sys.exit(f'query failed: HTTP {st}: {out[:300]!r}')
    return json.loads(out)

os.makedirs(a.out_dir, exist_ok=True)
open(os.path.join(a.out_dir, 'export-queries.sql'), 'w').write(PAGE_Q.format(tenant=a.tenant, after='<last id of the previous page>', limit=a.page) + ';\n')
after, n, vecs, page = '00000000-0000-0000-0000-000000000000', 0, [], 0
dim = None
with open(os.path.join(a.out_dir, 'chunks.jsonl'), 'w') as out:
    while True:
        page += 1
        rows = query(PAGE_Q.format(tenant=a.tenant, after=after, limit=a.page), f'export R chunks page {page} (select only)')
        for r in rows:
            if r['tenant_key'] != a.tenant: sys.exit('a row of another tenant was returned')
            emb = r.pop('embedding')
            v = None if emb is None else np.asarray(json.loads(emb), dtype=np.float32)
            if v is not None: dim = dim or len(v)
            vecs.append(v)
            out.write(json.dumps(r, ensure_ascii=False) + '\n'); n += 1
        if len(rows) < a.page: break
        after = rows[-1]['id']
        print(f'page {page}: {n} chunks', flush=True)
M = np.full((n, dim or 1536), np.nan, dtype=np.float32)
for i, v in enumerate(vecs):
    if v is not None: M[i] = v
np.save(os.path.join(a.out_dir, 'vectors.npy'), M)
man = {row['sha256_md']: row for row in csv.DictReader(open(a.manifest, newline=''))}
docs = json.load(open(a.documents_response))
with open(os.path.join(a.out_dir, 'document-map.jsonl'), 'w') as f:
    miss = 0
    for d in docs:
        m = man.get(d['file_sha256'])
        if m is None: miss += 1
        f.write(json.dumps({'document_id': d['document_id'], 'filename': d['filename'], 'group_id': m and m['group_id'],
            'split': m and m['split'], 'language': m and m['language'], 'doc_kind': m and m['doc_kind'],
            'fiscal_year': m and m['fiscal_year'], 'version_rank': m and m['version_rank'],
            'is_current': d['is_current'], 'status': d['status']}) + '\n')
print(json.dumps({'chunks': n, 'pages': page, 'dim': dim, 'missing_vectors': sum(v is None for v in vecs), 'documents': len(docs), 'documents_not_in_manifest': miss}))
