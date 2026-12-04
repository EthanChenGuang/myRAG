#!/usr/bin/env python3
"""Plan 11-04 task 1: apply the finance schema through the Supabase Management API.

Usage: apply_schema.py --pass first|reapply --tree <worktree of the schema commit> --list <non-folded list file>
                       --ref-file <project-ref.txt> --log <apply-log.jsonl> [--prefix finance_] [--dry-run]

first:   supabase/multi-tenant-setup.sql, every listed file, then 0410, each one POST .../database/migrations
         named <prefix><file stem>.
reapply: every listed file, then 0410, each one POST .../database/query (the setup file is never re-run).
Stops at the first answer that is not a success. One JSON line per call is appended to the log.
The token is injected by the network proxy; the request carries a placeholder header only.
Standard library only.
"""
import argparse
import datetime
import json
import os
import sys
import urllib.error
import urllib.request

API = 'https://api.supabase.com/v1/projects/{ref}/database/{kind}'
SETUP = 'supabase/multi-tenant-setup.sql'
CLOSING = 'supabase/migrations/0410_security_definer_rpc_grants.sql'


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def post(url, body):
    data = json.dumps(body).encode('utf-8')
    req = urllib.request.Request(url, data=data, method='POST', headers={
        'Authorization': 'Bearer placeholder', 'Content-Type': 'application/json', 'User-Agent': 'phase11-apply'})
    try:
        with urllib.request.urlopen(req, timeout=600) as resp:
            return resp.status, resp.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode('utf-8', 'replace')
    except Exception as err:  # network failure: recorded as status 0
        return 0, repr(err)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pass', dest='pass_', choices=['first', 'reapply'], required=True)
    ap.add_argument('--tree', required=True)
    ap.add_argument('--list', required=True)
    ap.add_argument('--ref-file', required=True)
    ap.add_argument('--log', required=True)
    ap.add_argument('--prefix', default='finance_')
    ap.add_argument('--start-after', default=None, help='continue a first pass after this file (decision 16 (a))')
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()

    ref = open(args.ref_file).read().strip()
    listed = [line.strip() for line in open(args.list) if line.strip()]
    files = ([SETUP] if args.pass_ == 'first' else []) + listed + [CLOSING]
    if args.start_after:
        files = files[files.index(args.start_after) + 1:]
    kind = 'migrations' if args.pass_ == 'first' else 'query'
    url = API.format(ref=ref, kind=kind)
    ok_count = 0
    for path in files:
        stem = os.path.splitext(os.path.basename(path))[0]
        name = args.prefix + stem
        sql = open(os.path.join(args.tree, path), encoding='utf-8').read()
        if args.dry_run:
            print(f'{kind} {name} {len(sql)} bytes')
            continue
        body = {'name': name, 'query': sql} if kind == 'migrations' else {'query': sql}
        status, text = post(url, body)
        ok = 200 <= status < 300
        line = {'pass': args.pass_, 'file': path, 'name': name, 'status': status, 'ok': ok, 'at': now()}
        with open(args.log, 'a') as log:
            log.write(json.dumps(line) + '\n')
        print(json.dumps(line), flush=True)
        if not ok:
            print('error body (first 400 chars):', text[:400], file=sys.stderr)
            print(f'stopped at {path}: {ok_count} successful calls', file=sys.stderr)
            return 1
        ok_count += 1
    print(f'pass {args.pass_}: {ok_count} successful calls of {len(files)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
