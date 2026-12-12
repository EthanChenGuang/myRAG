#!/usr/bin/env python3
"""Plan 11-15 terminology routes of the deployed finance site (rule G8-8 of 11-GATES.md, gates commit a2252a33).

Commands
  versions --base <https url> --org-file <organisations.json> --org L --save <prefix> --calls <calls.jsonl>
           GET /api/rag/admin/terminology/versions?organization_id=<L>; saves request and unedited answer; prints
           `version` and `entries_sha256` of the workspace layer (no entry).
  export   --base ... --org-file ... --org L --save <prefix> --calls ...
           GET /api/rag/admin/terminology/export?layer=workspace&organization_id=<L>; saved unedited; prints the hash.
  dry-run  --base ... --org-file ... --org L --file <build csv> --save <prefix> --calls ...
           POST /api/rag/admin/terminology/import with layer `workspace`, mode `merge`, format `csv`, `dry_run` true.

No code path sends `dry_run` false or `expected_version`: this script never applies an import (T-11-147). The operator's
access token is read from the environment variable P11_OPERATOR_TOKEN of the process only; it is never printed, saved or
logged, and the saved request files carry no header. Standard library only; run with `python3 -I`. Prints counts only.
"""
import argparse, datetime, hashlib, json, os, sys, urllib.error, urllib.parse, urllib.request

ROUTE = '/api/rag/admin/terminology'


def org_id(path, name):
    data = json.load(open(path, encoding='utf-8'))
    value = data.get(name) if isinstance(data, dict) else None
    if isinstance(value, dict):
        value = value.get('id')
    if not isinstance(value, str) or len(value) != 36:
        sys.exit(f'refused: organisation {name} has no id in {path}')
    return value


def call(a, method, path, body=None, purpose=''):
    if not a.base.startswith('https://'):
        sys.exit('refused: the base address is not https')
    token = os.environ.get('P11_OPERATOR_TOKEN')
    if not token:
        sys.exit('refused: P11_OPERATOR_TOKEN is not set in this process')
    data = json.dumps(body).encode('utf-8') if body is not None else None
    req = urllib.request.Request(a.base.rstrip('/') + path, data=data, method=method,
                                 headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json',
                                          'User-Agent': 'myrag-eval/1.0'})
    at = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    try:
        r = urllib.request.urlopen(req, timeout=120); status, raw = r.status, r.read()
    except urllib.error.HTTPError as e:
        status, raw = e.code, e.read()
    os.makedirs(os.path.dirname(a.save) or '.', exist_ok=True)
    with open(a.save + '.request.json', 'w', encoding='utf-8') as f:
        json.dump({'method': method, 'path': path, 'body': body}, f, ensure_ascii=False)
    open(a.save + '.response.json', 'wb').write(raw)
    with open(a.calls, 'a', encoding='utf-8') as f:
        f.write(json.dumps({'at': at, 'method': method, 'endpoint_kind': 'deployment ' + path.split('?')[0],
                            'purpose': '11-15 ' + purpose, 'status': status}) + '\n')
    if status in (404, 405):
        print('plan 11-15 stopped: terminology routes not served')
        sys.exit(4)
    try:
        return status, json.loads(raw or b'null')
    except ValueError:
        return status, None


def cmd_versions(a):
    status, body = call(a, 'GET', f'{ROUTE}/versions?' + urllib.parse.urlencode({'organization_id': org_id(a.org_file, a.org)}),
                        purpose='terminology versions')
    ws = (body or {}).get('workspace') if isinstance(body, dict) else None
    print(json.dumps({'status': status, 'workspace_version': (ws or {}).get('version'),
                      'workspace_entries_sha256': (ws or {}).get('entries_sha256')}))


def cmd_export(a):
    q = urllib.parse.urlencode({'layer': 'workspace', 'organization_id': org_id(a.org_file, a.org)})
    status, _ = call(a, 'GET', f'{ROUTE}/export?{q}', purpose='terminology export')
    print(json.dumps({'status': status, 'sha256': hashlib.sha256(open(a.save + '.response.json', 'rb').read()).hexdigest()}))


def cmd_dry_run(a):
    content = open(a.file, encoding='utf-8').read()
    body = {'layer': 'workspace', 'organization_id': org_id(a.org_file, a.org), 'mode': 'merge', 'format': 'csv',
            'csv': content, 'dry_run': True}
    assert body['dry_run'] is True and 'expected_version' not in body
    status, answer = call(a, 'POST', f'{ROUTE}/import', body, purpose='terminology dry run ' + os.path.basename(a.file))
    report = (answer or {}).get('report') if isinstance(answer, dict) else None
    issues = (report or {}).get('issues') or (answer or {}).get('issues') or [] if isinstance(answer, dict) else []
    errors = sum(1 for i in issues if isinstance(i, dict) and i.get('severity') == 'error')
    print(json.dumps({'status': status, 'applied': (report or {}).get('applied'), 'issues': len(issues), 'errors': errors,
                      'create': (report or {}).get('create'), 'update': (report or {}).get('update'),
                      'unchanged': (report or {}).get('unchanged')}))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    for name, fn in (('versions', cmd_versions), ('export', cmd_export), ('dry-run', cmd_dry_run)):
        p = sub.add_parser(name)
        for arg in ('base', 'org-file', 'save', 'calls'):
            p.add_argument('--' + arg, required=True)
        p.add_argument('--org', default='L', choices=('L',))
        if name == 'dry-run':
            p.add_argument('--file', required=True)
        p.set_defaults(fn=fn)
    a = ap.parse_args()
    a.fn(a)


if __name__ == '__main__':
    main()
