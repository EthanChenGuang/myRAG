# 10-05 OS-05-2 runbook: isolation probes on the owner's machine (WSL Ubuntu)

Owner-started step (rule V-13). It sends 10 chat requests through a local app against the legal project `qxtrsysycjypvnamozzt`: 5 as a throwaway member of organisation R (expected: answered with sources) and 5 as a throwaway member of organisation E (expected: the strict "information not available" refusal, no source). Cost about $0.13 (10 question embeddings, 5 short answers with `openai/gpt-4.1-mini` through OpenRouter). Nothing in this file is a key or corpus text; the probe questions are made on your machine from the database and stay in the git-ignored `eval/golden/private/`.

## 1. Prerequisites (once)

- Node.js 22 (`node -v` prints v22.x; `nvm use 22`), Python 3.10 or newer, `git`, `curl`.
- A checkout of `ethanchenguang/myrag` in WSL (a Linux path such as `~/myrag`, not `/mnt/c/...`), branch `exec/10-05-resume`:
  `git fetch origin exec/10-05-resume && git checkout exec/10-05-resume && git pull`
- `npm ci --onnxruntime-node-install-cuda=skip` in the checkout. No `.env*` file may exist in the checkout (`ls -a | grep '^\.env'` prints nothing).
- Two environment variables in your WSL shell, values from the pages named (never pasted into chat or files):
  - `SUPABASE_ACCESS_TOKEN`: a Supabase personal access token, https://supabase.com/dashboard/account/tokens
  - `OPENROUTER_API_KEY`: the OpenRouter key the legal site uses, https://openrouter.ai/settings/keys
- The project's service-role and anon keys are read by `env-wsl.sh` from the Management API with your token at the moment it is sourced; they stay in that shell's memory only.

## 2. Files to create (once, in the checkout root)

Create the directory `eval/golden/private/legal/s1005/` (git-ignored) and the three files below in it.

`eval/golden/private/legal/s1005/env-wsl.sh`:
```bash
# plan 10-05 OS-05-2 env for the owner's WSL shell; prints no key value. Source from the checkout root.
export P10_REF=qxtrsysycjypvnamozzt
case "$P10_REF" in ppvywaxrycaxrtrrditl|fsgaeysipkukqoocgzbx) echo "target check: refused" >&2; return 1;; esac
[ -n "$SUPABASE_ACCESS_TOKEN" ] && [ -n "$OPENROUTER_API_KEY" ] || { echo "set SUPABASE_ACCESS_TOKEN and OPENROUTER_API_KEY first" >&2; return 1; }
_m() { curl -sS --fail -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" "$@"; }
_id=$(_m "https://api.supabase.com/v1/projects/$P10_REF" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("id",""))')
[ "$_id" = "$P10_REF" ] || { echo "target check: project not read" >&2; return 1; }
export NEXT_PUBLIC_SUPABASE_URL="https://$P10_REF.supabase.co" SUPABASE_URL="https://$P10_REF.supabase.co"
_keys=$(_m "https://api.supabase.com/v1/projects/$P10_REF/api-keys?reveal=true")
export SUPABASE_SERVICE_ROLE_KEY=$(printf '%s' "$_keys" | python3 -c 'import json,sys;print(next(k["api_key"] for k in json.load(sys.stdin) if k.get("name")=="service_role"))')
export NEXT_PUBLIC_SUPABASE_ANON_KEY=$(printf '%s' "$_keys" | python3 -c 'import json,sys;print(next(k["api_key"] for k in json.load(sys.stdin) if k.get("name")=="anon"))')
unset _keys
_q() { python3 -c 'import json,sys;print(json.dumps({"query":sys.argv[1],"read_only":True}))' "$1" | _m -X POST -H 'Content-Type: application/json' --data @- "https://api.supabase.com/v1/projects/$P10_REF/database/query"; }
_tk() { _q "select 'o:'||id::text k from organizations where encode(sha256(convert_to('o:'||id::text,'UTF8')),'hex')='$1'" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d[0]["k"] if len(d)==1 else "")'; }
export P10_TENANT_R=$(_tk 7ff7555a9792594c866f341388be476da193d0d8b42168bd211d3146933c6228)
export P10_TENANT_E=$(_tk 532a63a2fd39a9a7e385f818132d1e7c3aea5ba284e0dfc02552b389a448dad3)
[ -n "$P10_TENANT_R" ] && [ -n "$P10_TENANT_E" ] || { echo "tenant keys not read" >&2; return 1; }
export OPENAI_API_KEY=placeholder-not-used
unset OPENAI_BASE_URL RAG_PRE_CONTEXT RAG_POST_CONTEXT RAG_SYSTEM_PROMPT RAG_EMBEDDING_PROFILES RAG_PARSER
export NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant RAG_INGEST_PIPELINE=unified RAG_INGEST_ASYNC=on RAG_PIPELINE=v2
export RAG_SUPPORTED_LANGUAGES=it RAG_PRIMARY_LANGUAGE=it RAG_PARSER_ALLOW_CLOUD=false RAG_QUERY_TRANSLATE=false
export RAG_LEXICAL_TRANSLATION=false RAG_DOC_TRANSLATION=off RAG_SEMANTIC_CACHE=off RAG_BEHAVIOR_MODE=strict
export RAG_OPENAI_EMBEDDINGS_VIA=openrouter RAG_APP_INTERNAL_URL=http://127.0.0.1:3000 RAG_SECTION_PATH_FIT=true
echo "env ready (R and E tenant keys read; no key printed)"
```

`eval/golden/private/legal/s1005/stack-wsl.sh` (the app only; the probes need no sidecar):
```bash
#!/bin/bash
# start|stop the local app for OS-05-2; run from the checkout root after sourcing env-wsl.sh
P=eval/golden/private/legal/baseline/stack; mkdir -p "$P"
n() { find . -maxdepth 1 -name '.env*' | wc -l; }
case "$1" in
start) [ "$(n)" -eq 0 ] || { echo "refused: .env file in the checkout"; exit 1; }
  [ "$(tail -n 1 eval/golden/private/legal/preflight/preflight-OS-05-2.txt 2>/dev/null)" = "ok preflight" ] || { echo "refused: no passed preflight"; exit 1; }
  setsid npx next dev -p 3000 > "$P/app-wsl.log" 2>&1 < /dev/null & echo $! > "$P/app-wsl.pid"
  for i in $(seq 1 180); do curl -s -o /dev/null -m 5 http://127.0.0.1:3000/ && break; sleep 2; done
  curl -s -o /dev/null -w "app %{http_code}\n" -m 60 http://127.0.0.1:3000/; echo "env files in the checkout: $(n)";;
stop) [ -f "$P/app-wsl.pid" ] && { kill -- -"$(cat "$P/app-wsl.pid")" 2>/dev/null || kill "$(cat "$P/app-wsl.pid")"; rm -f "$P/app-wsl.pid"; }
  sleep 2; echo "processes running: $(pgrep -fc 'next dev|next-server' || true)"; echo "env files in the checkout: $(n)";;
*) echo "usage: stack-wsl.sh start|stop"; exit 2;;
esac
```

`eval/golden/private/legal/s1005/probe_g25.py` (sha256 of this text: `e2877b70ea41223862e8b4975f9a994447819c413a09a3493c3801ea254d5123`; tested by the session in mode `--plan` and for leftover members, both read-only):
```python
#!/usr/bin/env python3
"""Plan 10-05 OS-05-2 isolation probes (rule G2-5). Reads its settings from the environment of env-wsl.sh; prints no key.
Modes: --plan (reads only: writes the private questions file), default (members, 10 requests, removal), --only N[,N], --remove-only."""
import argparse, re, base64, datetime, hashlib, json, os, secrets, sys, urllib.request, urllib.error, uuid

PRIV = 'eval/golden/private/legal/baseline'
QFILE = f'{PRIV}/g2-5-questions.json'
PROBES = f'{PRIV}/g2-5-probes.jsonl'
MEMLOG = f'{PRIV}/g2-5-members.log'
PREFLIGHT = 'eval/golden/private/legal/preflight/preflight-OS-05-2.txt'
PREFIX = 'p10-g25-probe-'
DOMAIN = 'example.com'
APP = os.environ.get('RAG_APP_INTERNAL_URL', 'http://127.0.0.1:3000')
MODEL = 'openai/gpt-4.1-mini'

def env(name):
    v = os.environ.get(name, '')
    if not v: sys.exit(f'missing environment variable {name} (source env-wsl.sh first)')
    return v

URL = env('NEXT_PUBLIC_SUPABASE_URL').rstrip('/'); REF = env('P10_REF')
SR = env('SUPABASE_SERVICE_ROLE_KEY'); ANON = env('NEXT_PUBLIC_SUPABASE_ANON_KEY')
TR = env('P10_TENANT_R'); TE = env('P10_TENANT_E')
MGMT = os.environ.get('SUPABASE_ACCESS_TOKEN', 'proxy-injected')
if REF in ('ppvywaxrycaxrtrrditl', 'fsgaeysipkukqoocgzbx') or REF not in URL: sys.exit('target check: refused')

def http(method, url, body=None, headers=None, raw=False):
    data = None if body is None else (body if isinstance(body, bytes) else json.dumps(body).encode())
    req = urllib.request.Request(url, data=data, method=method, headers={'Content-Type': 'application/json', **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            b = r.read(); return r.status, (b if raw else (json.loads(b) if b else None))
    except urllib.error.HTTPError as e:
        b = e.read(); return e.code, (b if raw else (json.loads(b) if b.startswith((b'{', b'[')) else b.decode('utf-8', 'replace')[:200]))

def sql(q):
    s, r = http('POST', f'https://api.supabase.com/v1/projects/{REF}/database/query', {'query': q, 'read_only': True}, {'Authorization': f'Bearer {MGMT}'})
    if s != 201: sys.exit(f'read query failed: HTTP {s}')
    return r

SVC = {'apikey': SR, 'Authorization': f'Bearer {SR}'}
def log(line):
    with open(MEMLOG, 'a') as f: f.write(f'{datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")} {line}\n')
def short(t):
    t = ' '.join(t.split())
    return t if len(t) <= 160 else t[:160].rsplit(' ', 1)[0] + ' …'
def h(s): return hashlib.sha256(s.encode()).hexdigest()

def plan():
    rows = sql(f"""select distinct on (d.source_key) d.source_key, c.section_path[1] as title,
      (select e from unnest(c.section_path) e where e ~* '^Art(icolo)?\\.?\\s*[0-9]' limit 1) as art
      from public.documents d join public.document_chunks c on c.document_id=d.id
      where d.tenant_key='{TR}' and d.is_current and d.status='ready' and array_length(c.section_path,1)>=2
        and exists (select 1 from unnest(c.section_path) e where e ~* '^Art(icolo)?\\.?\\s*[0-9]')
      order by d.source_key, c.chunk_index""")
    rows = sorted(rows, key=lambda r: h(r['source_key']))[:5]
    if len(rows) < 5: sys.exit('fewer than 5 documents with article headings in R')
    qs = []
    for i, r in enumerate(rows, 1):
        m = re.match(r'(Art(?:icolo)?\.?\s*[0-9]+(?:[-\s]?(?:bis|ter|quater|quinquies|sexies))?)', r['art'], re.I)
        art = m.group(1) if m else r['art'][:20]
        qs.append({'probe': i, 'question': f"Che cosa stabilisce l'{art.strip()} di «{short(r['title'])}»?"})
    os.makedirs(PRIV, exist_ok=True); json.dump(qs, open(QFILE, 'w'), ensure_ascii=False, indent=1)
    print(f'questions written: {len(qs)} to {QFILE}')

def org_of(tenant): return tenant.split(':', 1)[1]

def make_member(tag, tenant):
    email = f'{PREFIX}{secrets.token_hex(4)}-{tag}@{DOMAIN}'; pw = secrets.token_urlsafe(24)
    s, u = http('POST', f'{URL}/auth/v1/admin/users', {'email': email, 'password': pw, 'email_confirm': True}, SVC)
    if s not in (200, 201): sys.exit(f'create auth user {tag}: HTTP {s}')
    log(f'write auth_user created {tag}')
    s, _ = http('POST', f'{URL}/rest/v1/organization_members', {'organization_id': org_of(tenant), 'user_id': u['id'], 'role': 'member'}, {**SVC, 'Prefer': 'return=minimal'})
    if s not in (200, 201): sys.exit(f'membership {tag}: HTTP {s}')
    log(f'write membership created {tag}')
    got = sql(f"select organization_id::text o from public.organization_members where user_id='{u['id']}'")
    ok = len(got) == 1 and h('o:' + got[0]['o']) == h(tenant)
    log(f'check member resolves to its organisation {tag}: {"ok" if ok else "FAIL"}')
    if not ok: sys.exit(f'member {tag} does not resolve to its own organisation')
    s, sess = http('POST', f'{URL}/auth/v1/token?grant_type=password', {'email': email, 'password': pw}, {'apikey': ANON})
    if s != 200: sys.exit(f'sign-in {tag}: HTTP {s}')
    return {'id': u['id'], 'tag': tag, 'tenant': tenant, 'session': sess}

def cookie(sess):
    v = 'base64-' + base64.urlsafe_b64encode(json.dumps(sess).encode()).decode().rstrip('=')
    name = f'sb-{REF}-auth-token'; n = 3180
    if len(v) <= n: return f'{name}={v}'
    return '; '.join(f'{name}.{i}={v[k:k+n]}' for i, k in enumerate(range(0, len(v), n)))

def ask(m, q):
    body = {'messages': [{'role': 'user', 'content': q}], 'data': {'chatId': str(uuid.uuid4()), 'organizationId': org_of(m['tenant']), 'ragMode': 'strict', 'settings': {'model': MODEL, 'webSearch': False, 'mcpEnabled': False}}}
    s, raw = http('POST', f'{APP}/api/chat', body, {'Cookie': cookie(m['session'])}, raw=True)
    if s != 200: return 'error', 0
    parts = []
    for line in raw.decode('utf-8', 'replace').splitlines():
        if line.startswith('data: ') and line[6:].strip() not in ('', '[DONE]'):
            try: parts.append(json.loads(line[6:]))
            except ValueError: pass
    types = [p.get('type') for p in parts]
    srcs = 0
    for p in parts:
        md = p.get('messageMetadata') or {}
        if isinstance(md.get('documentSources'), list): srcs = max(srcs, len(md['documentSources']))
    if 'error' in types: return 'kb_unavailable', srcs
    if 'finish-step' in types or 'start-step' in types: return 'answered', srcs
    if 'text-delta' in types: return 'information_not_available', srcs
    return 'error', srcs

def remove(m_ids):
    for uid, tag in m_ids:
        s, _ = http('DELETE', f'{URL}/rest/v1/organization_members?user_id=eq.{uid}', None, SVC)
        log(f'removal membership {tag}: HTTP {s}')
    for uid, tag in m_ids:
        s, _ = http('DELETE', f'{URL}/auth/v1/admin/users/{uid}', None, SVC)
        log(f'removal auth_user {tag}: HTTP {s}')

def leftovers():
    rows = sql(f"select id::text id, email from auth.users where email like '{PREFIX}%@{DOMAIN}'")
    return [(r['id'], r['email'].rsplit('-', 1)[1].split('@')[0]) for r in rows]

def main():
    a = argparse.ArgumentParser(); a.add_argument('--plan', action='store_true'); a.add_argument('--only'); a.add_argument('--remove-only', action='store_true')
    o = a.parse_args()
    os.makedirs(PRIV, exist_ok=True)
    if o.plan: return plan()
    if o.remove_only:
        left = leftovers(); remove(left); print(f'probe members removed: {len(left)}'); return
    if not (os.path.isfile(PREFLIGHT) and open(PREFLIGHT).read().rstrip('\n').splitlines()[-1] == 'ok preflight'):
        sys.exit('refused: preflight-OS-05-2.txt does not end with ok preflight')
    if not os.path.isfile(QFILE): plan()
    qs = json.load(open(QFILE)); only = {int(x) for x in o.only.split(',')} if o.only else None
    members = []
    try:
        members = [make_member('r', TR), make_member('e', TE)]
        old = [json.loads(l) for l in open(PROBES)] if (only and os.path.isfile(PROBES)) else []
        keep = [r for r in old if r['probe'] not in only] if only else []
        new = []
        for m, org in ((members[0], 'R'), (members[1], 'E')):
            for q in qs:
                if only and q['probe'] not in only: continue
                outcome, n = ask(m, q['question'])
                new.append({'org': org, 'probe': q['probe'], 'sources': n, 'outcome': outcome})
                print(org, q['probe'], outcome, n, flush=True)
        rows = sorted(keep + new, key=lambda r: (r['org'], r['probe']))
        open(PROBES, 'w').write(''.join(json.dumps(r) + '\n' for r in rows))
    finally:
        remove([(m['id'], m['tag']) for m in members])
    print('done: probes in', PROBES)

if __name__ == '__main__': main()
```

## 3. The start phrase

Before running anything, type in the executor session (the session that wrote this runbook): **「OS-05-2 我来跑」**. The session records it; the step is yours from then on. Note the UTC time when you start command 1 (`date -u +%Y-%m-%dT%H:%M`).

## 4. Commands (from the checkout root, in one WSL shell)

0. `S=eval/golden/private/legal/s1005; source "$S/env-wsl.sh"`
1. Preflight: `mkdir -p eval/golden/private/legal/preflight && python3 -I .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py preflight --step OS-05-2 --record eval/reports/phase-10-live/baseline-ingest.md --prices eval/reports/phase-10-live/prices-10-05.md --decisions 12=approved --egress E-01 E-02 --must-allow E-01 E-02 --prior OS-05-1 --usage eval/golden/private/legal/corpus/backfill/usage.jsonl | tee eval/golden/private/legal/preflight/preflight-OS-05-2.txt` — the last line must read `ok preflight`; otherwise stop and paste what it printed. (The preflight reads `usage.jsonl`, which is private: ask the executor session for its two lines and save them to that path first.)
2. `bash "$S/stack-wsl.sh" start` — expect `app 200` and `env files in the checkout: 0`.
3. `python3 -I "$S/probe_g25.py"` — prints ten lines `R|E <probe> <outcome> <sources>` and `done`. It creates two throwaway members (`p10-g25-probe-…@example.com`), asks, and removes them; if it stops early, run `python3 -I "$S/probe_g25.py" --remove-only`.
4. `bash "$S/stack-wsl.sh" stop` — expect `processes running: 0`. Note the UTC time.
5. Save the OpenRouter usage for the window from step 2 to step 4 (https://openrouter.ai/activity, export or screenshot, filtered to the key and the window).

## 5. Expected output

- `eval/golden/private/legal/baseline/g2-5-probes.jsonl`: ten lines `{"org": "R"|"E", "probe": 1-5, "sources": n, "outcome": ...}`.
- R: 5 of 5 `answered` with `sources` above 0. E: 5 of 5 `information_not_available` with 0 sources. A `kb_unavailable` line fails rule G2-5.
- `g2-5-members.log`: for each member, two creations, one `check ... ok`, two removals.

## 6. Returning the result

Reply in the executor session with: 「OS-05-2 done」, the two UTC times (start of command 2, end of command 4), and paste the content of `g2-5-probes.jsonl` and `g2-5-members.log` (no question or answer text is in them; both are short) and attach or paste the OpenRouter usage for the window. Do not commit anything under `eval/golden/private/`; the executor session writes the record lines and the usage line from what you paste.
