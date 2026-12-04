#!/usr/bin/env python3
"""Plan 11-04 task 2: anon-key probes against the finance project.

Usage: anon_probes.py --ref-file <project-ref.txt> --out <anon-probes.jsonl> --extra <anon-extra.jsonl>
       --function <name>[=<json body>] (x3) --table <name> (x3)

The anon key is read from the Management API (proxy-injected token) into this process only; it is never
printed, written or saved, and the key route's answer is not stored. Each function is called under
rest/v1/rpc/, each table selected under rest/v1/, with the anon key. One JSON line per probe:
probe, kind, status, code, refused (true only for HTTP 401 or 403). Three further requests (the bucket
list and an object list in each private bucket) go to --extra and are not counted.
Standard library only.
"""
import argparse
import datetime
import json
import sys
import urllib.error
import urllib.request


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def call(url, method='GET', headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, resp.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode('utf-8', 'replace')


def code_of(text):
    try:
        obj = json.loads(text)
    except Exception:
        return None
    if isinstance(obj, dict):
        return obj.get('code') or obj.get('error') or obj.get('statusCode')
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref-file', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--extra', required=True)
    ap.add_argument('--function', action='append', required=True)
    ap.add_argument('--table', action='append', required=True)
    args = ap.parse_args()
    if len(args.function) != 3 or len(args.table) != 3:
        print('three functions and three tables', file=sys.stderr)
        return 2
    ref = open(args.ref_file).read().strip()
    status, text = call(f'https://api.supabase.com/v1/projects/{ref}/api-keys',
                        headers={'Authorization': 'Bearer placeholder', 'User-Agent': 'phase11-probes'})
    if status != 200:
        print(f'api-keys read: HTTP {status}', file=sys.stderr)
        return 1
    anon = next((k.get('api_key') for k in json.loads(text) if k.get('name') == 'anon'), None)
    del text
    if not anon:
        print('no anon key in the answer', file=sys.stderr)
        return 1
    base = f'https://{ref}.supabase.co'
    hdr = {'apikey': anon, 'Authorization': f'Bearer {anon}', 'Content-Type': 'application/json'}
    lines = []
    for spec in args.function:
        fn, _, raw = spec.partition('=')
        body = json.loads(raw) if raw else {}
        s, t = call(f'{base}/rest/v1/rpc/{fn}', 'POST', hdr, body)
        lines.append({'probe': fn, 'kind': 'function', 'status': s, 'code': code_of(t), 'refused': s in (401, 403), 'at': now()})
    for tb in args.table:
        s, t = call(f'{base}/rest/v1/{tb}?select=*&limit=1', 'GET', hdr)
        lines.append({'probe': tb, 'kind': 'table', 'status': s, 'code': code_of(t), 'refused': s in (401, 403), 'at': now()})
    with open(args.out, 'w') as out:
        for line in lines:
            out.write(json.dumps(line) + '\n')
            print(json.dumps(line))
    extra = []
    s, t = call(f'{base}/storage/v1/bucket', 'GET', hdr)
    extra.append({'probe': 'storage bucket list', 'status': s, 'answer': (t if s == 200 else code_of(t)), 'at': now()})
    for bucket in ('rag-originals', 'eval-artifacts'):
        s, t = call(f'{base}/storage/v1/object/list/{bucket}', 'POST', hdr, {'prefix': '', 'limit': 10})
        extra.append({'probe': f'object list {bucket}', 'status': s, 'answer': (t if s == 200 else code_of(t)), 'at': now()})
    with open(args.extra, 'w') as out:
        for line in extra:
            out.write(json.dumps(line) + '\n')
            print(json.dumps(line))
    return 0


if __name__ == '__main__':
    sys.exit(main())
