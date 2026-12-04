#!/usr/bin/env python3
"""Pack PRIV/site and PRIV/preflight into one archive and copy it to the private bucket eval-artifacts under site/11-04/.
Usage: bucket_copy.py --priv <dir> --ref-file <file> --out-dir <scratch dir>. Service role key read into the process only."""
import argparse, datetime, hashlib, json, os, sys, tarfile, urllib.request, urllib.error
ap = argparse.ArgumentParser(); ap.add_argument('--priv', required=True); ap.add_argument('--ref-file', required=True); ap.add_argument('--out-dir', required=True)
a = ap.parse_args()
ref = open(a.ref_file).read().strip()
stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
name = f'priv-11-04-{stamp}.tar.gz'; path = os.path.join(a.out_dir, name)
with tarfile.open(path, 'w:gz') as tar:
    for sub in ('site', 'preflight'):
        d = os.path.join(a.priv, sub)
        if os.path.isdir(d):
            tar.add(d, arcname=sub)
data = open(path, 'rb').read(); digest = hashlib.sha256(data).hexdigest()
req = urllib.request.Request(f'https://api.supabase.com/v1/projects/{ref}/api-keys?reveal=true', headers={'Authorization': 'Bearer placeholder'})
keys = json.loads(urllib.request.urlopen(req, timeout=60).read())
srk = next((k.get('api_key') for k in keys if k.get('name') == 'service_role'), None); del keys
if not srk: print('no service_role key'); sys.exit(1)
up = urllib.request.Request(f'https://{ref}.supabase.co/storage/v1/object/eval-artifacts/site/11-04/{name}', data=data, method='POST',
    headers={'apikey': srk, 'Authorization': f'Bearer {srk}', 'Content-Type': 'application/gzip', 'x-upsert': 'false'})
try:
    st = urllib.request.urlopen(up, timeout=120).status
except urllib.error.HTTPError as e:
    st = e.code
print(json.dumps({'object': f'site/11-04/{name}', 'sha256': digest, 'bytes': len(data), 'status': st}))
sys.exit(0 if 200 <= st < 300 else 1)
