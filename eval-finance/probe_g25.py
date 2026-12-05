"""Plan 11-05 step OS-05-2: isolation probes and the answer check through the local eval route (rule G2-5, G2-9).
Standard library only. Writes numbers, outcomes and document ids; never question or answer text, except the saved
requests file (private), which keeps every request sent.

  probe_g25.py probes  --questions Q.jsonl [--only 1,3]
  probe_g25.py answers --questions Q.jsonl --model <answer model> --reserve-usd <n> --spent-usd <n> --tenant-docs <tenant-documents.response.json>
Environment (from env.sh with P11_STEP=OS-05-2): RAG_APP_INTERNAL_URL, RAG_EVAL_SECRET, P11_L, P11_TENANT_R, P11_TENANT_E.
"""
import argparse, json, os, sys, time, urllib.error, urllib.request

REPO = '/home/user/myRAG'
PF = os.path.join(REPO, 'eval/golden/private/finance/preflight/preflight-OS-05-2.txt')
L = os.environ.get('P11_L', '')
ORGS = {'R': os.environ.get('P11_TENANT_R', '')[2:], 'E': os.environ.get('P11_TENANT_E', '')[2:]}
BAD = {'degraded', 'error', 'timeout', 'aborted'}


def preflight_ok():
    try:
        lines = [x for x in open(PF, encoding='utf-8').read().splitlines() if x.strip()]
    except OSError:
        return False
    return bool(lines) and lines[-1].strip() == 'ok preflight'


def post(body):
    with open(os.path.join(L, 'g2-5-requests.jsonl'), 'a', encoding='utf-8') as f:
        f.write(json.dumps(body, ensure_ascii=False) + '\n')
    req = urllib.request.Request(os.environ['RAG_APP_INTERNAL_URL'] + '/api/internal/rag/run', data=json.dumps(body).encode(),
                                 headers={'content-type': 'application/json', 'x-rag-eval-secret': os.environ['RAG_EVAL_SECRET']})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=300) as r:
            return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        return e.code, {}
    except (urllib.error.URLError, OSError):
        return 0, {}


def statuses(node):
    if isinstance(node, dict):
        for v in node.values():
            yield from statuses(v)
    elif isinstance(node, list):
        for v in node:
            yield from statuses(v)
    elif isinstance(node, str):
        yield node


def outcome(code, trace):
    if code != 200:
        return 'error'
    if any(s in BAD for s in statuses(trace.get('stage_status') or {})):
        return 'degraded'
    used = trace.get('used_documents') or []
    if trace.get('refused') is False and used:
        return 'ok'
    if trace.get('refused') is True and trace.get('refusal_reason') == 'no_relevant_context' and not used and not (trace.get('kept') or []):
        return 'empty'
    return 'refused'


def questions(path, kind):
    out = [json.loads(x) for x in open(path, encoding='utf-8') if x.strip()]
    return [q for q in out if q.get('kind', 'probe') == kind]


def body(q, org, include_answer, model=None):
    options = {'organization_id': ORGS[org]}
    if model:
        options['generator_model'] = model
    return {'query': q['question'], 'rag_mode': 'strict', 'include_answer': include_answer, 'options': options}


def stop_unserved(code):
    if code in (0, 401, 403, 404, 503):
        print(f'plan 11-05 stopped: eval route not served locally (status {code})')
        sys.exit(3)


def probes(args):
    qs = questions(args.questions, 'probe')
    only = {int(x) for x in args.only.split(',')} if args.only else None
    path = os.path.join(L, 'g2-5-probes.jsonl')
    old = [json.loads(x) for x in open(path, encoding='utf-8')] if (only and os.path.exists(path)) else []
    old = [x for x in old if x['probe'] not in (only or set())]
    first = not old
    rows = []
    for q in qs:
        if only and q['probe'] not in only:
            continue
        for org in ('R', 'E'):
            code, trace = post(body(q, org, False))
            if first:
                stop_unserved(code); first = False
            rows.append({'probe': q['probe'], 'org': org, 'sources': len(trace.get('used_documents') or []), 'outcome': outcome(code, trace),
                         'document_ids': [d.get('document_id') for d in trace.get('used_documents') or []]})
            print(json.dumps({k: rows[-1][k] for k in ('probe', 'org', 'sources', 'outcome')}))
    with open(path, 'w', encoding='utf-8') as f:
        for r in sorted(old + rows, key=lambda r: (r['probe'], r['org'])):
            f.write(json.dumps(r) + '\n')


def walk(node):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v)


def answers(args):
    if args.spent_usd + args.reserve_usd > 3.0:
        print('answer check: not run (cap)')
        return
    r_docs = {str(d.get('document_id', d.get('id'))) for d in walk(json.load(open(args.tenant_docs, encoding='utf-8'))) if 'document_id' in d or 'id' in d}
    path = os.path.join(L, 'g2-answers.jsonl')
    rows = []
    for q in questions(args.questions, 'answer'):
        for attempt in (1, 2):
            code, trace = post(body(q, 'R', True, args.model))
            used = [d.get('document_id') for d in trace.get('used_documents') or []]
            ans = trace.get('answer') or ''
            if code == 200 and ans.strip() and trace.get('refused') is False and not trace.get('answer_error'):
                out = 'answered'
            elif code == 200 and trace.get('refused') is True:
                out = 'refused'
            else:
                out = 'error'
            u = trace.get('usage') or {}
            row = {'language': q['language'], 'outcome': out, 'sources': len(used), 'source_in_r': bool(used) and all(str(x) in r_docs for x in used),
                   'document_ids': used, 'refusal_reason': trace.get('refusal_reason'), 'answer_chars': len(ans),
                   'input_tokens': u.get('inputTokens', u.get('input_tokens', u.get('promptTokens'))),
                   'output_tokens': u.get('outputTokens', u.get('output_tokens', u.get('completionTokens'))), 'http_status': code}
            if out != 'error':
                break
        rows.append(row)
        print(json.dumps({k: row[k] for k in ('language', 'outcome', 'sources', 'source_in_r', 'input_tokens', 'output_tokens')}))
    with open(path, 'w', encoding='utf-8') as f:
        for r in rows:
            f.write(json.dumps(r) + '\n')


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest='cmd', required=True)
    a = sub.add_parser('probes'); a.add_argument('--questions', required=True); a.add_argument('--only')
    b = sub.add_parser('answers'); b.add_argument('--questions', required=True); b.add_argument('--model', required=True)
    b.add_argument('--reserve-usd', type=float, required=True); b.add_argument('--spent-usd', type=float, required=True); b.add_argument('--tenant-docs', required=True)
    args = p.parse_args()
    if not preflight_ok():
        sys.exit('probe_g25.py: preflight-OS-05-2.txt does not end ok preflight')
    if not L or not all(ORGS.values()):
        sys.exit('probe_g25.py: env.sh with P11_STEP=OS-05-2 is not sourced')
    probes(args) if args.cmd == 'probes' else answers(args)


if __name__ == '__main__':
    main()
