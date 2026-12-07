"""One logged call to the legal pre-launch project (rule V9-2). Reads LEGAL_REF from the environment; never prints it.
Usage: call.py <method> <kind> <purpose> <path-or-url-suffix> [--out FILE] [--json BODY] [--host storage|mgmt]"""
import json, os, sys, time, urllib.request, argparse, datetime
REPO = '/home/user/myRAG'
P = REPO + '/eval/golden/private/legal/phase9'
OPS = REPO + '/eval/reports/phase-09-live/operations.md'
a = argparse.ArgumentParser()
a.add_argument('method'); a.add_argument('kind'); a.add_argument('purpose'); a.add_argument('path')
a.add_argument('--out'); a.add_argument('--json'); a.add_argument('--host', default='storage')
x = a.parse_args()
assert x.purpose.startswith('09-25')
ref = os.environ['LEGAL_REF']
base = f'https://{ref}.supabase.co/storage/v1/' if x.host == 'storage' else f'https://api.supabase.com/v1/projects/{ref}/'
data = x.json.encode() if x.json else None
req = urllib.request.Request(base + x.path, data=data, method=x.method,
    headers={'Content-Type': 'application/json', 'Authorization': 'Bearer placeholder', 'apikey': 'placeholder'})
t = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
try:
    with urllib.request.urlopen(req, timeout=600) as r:
        st, body = r.status, r.read()
except urllib.error.HTTPError as e:
    st, body = e.code, e.read()
os.makedirs(P, exist_ok=True)
with open(P + '/calls.jsonl', 'a') as f:
    f.write(json.dumps({'time': t, 'method': x.method, 'kind': x.kind, 'purpose': x.purpose, 'status': st}) + '\n')
with open(OPS, 'a') as f:
    f.write(f'| {t} | {x.method} | {x.kind} | {x.purpose} | {st} |\n')
if x.out and st < 300:
    os.makedirs(os.path.dirname(x.out), exist_ok=True); open(x.out, 'wb').write(body)
elif not x.out:
    sys.stdout.write(body.decode('utf-8', 'replace')[:20000])
print(f'\n[status {st}]', file=sys.stderr)
sys.exit(0 if st < 300 else 1)
