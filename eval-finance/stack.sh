#!/usr/bin/env bash
# Plan 11-05 local stack commands (rule V-14). Run from the stack checkout after sourcing env.sh.
#   start | stop | run <name> -- <command...> | wait <name> | query <request.json> <response.json> | upload <file> <object prefix>
set -u
REPO=/home/user/myRAG
K=.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/phase11_checks.py
S=/tmp/claude-0/s/622488291833/scratchpad/p1105
STACK="$S/stack"
L="$REPO/eval/golden/private/finance/baseline"
PF="$REPO/eval/golden/private/finance/preflight"
APP_PORT=3105; SC_PORT=8105
now() { date -u +%Y-%m-%dT%H:%M; }
log() { echo "$(now) $*" >> "$L/calls.log"; }
target() { (cd "$REPO" && python3 -I "$K" target >/dev/null) || { echo 'stack.sh: target check failed' >&2; exit 1; }; }
ref() { tr -d '[:space:]' < "$REPO/eval/golden/private/finance/site/project-ref.txt"; }
env_files() { find "$STACK" -maxdepth 1 -name '.env*' | wc -l; }
answers() { curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$1" 2>/dev/null; }
alive() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }

cmd="${1:-}"; shift || true
case "$cmd" in
start)
  [ "$(env_files)" = 0 ] || { echo 'stack.sh: the stack checkout holds a .env* file' >&2; exit 1; }
  cmp -s "$S/env.sh" "$L/env.sh" || { echo 'stack.sh: env.sh differs from its copy' >&2; exit 1; }
  ok=0; for f in "$PF/preflight-OS-05-1.txt" "$PF/preflight-OS-05-2.txt"; do [ -f "$f" ] && [ "$(tail -n1 "$f")" = 'ok preflight' ] && ok=1; done
  [ "$ok" = 1 ] || { echo 'stack.sh: no preflight ends ok preflight' >&2; exit 1; }
  target
  [ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ] || { echo 'stack.sh: env.sh is not sourced' >&2; exit 1; }
  if ! alive "$L/app.pid"; then
    (cd "$STACK" && setsid nohup bash -c 'echo $$ > "$0"; exec npx next dev -H 127.0.0.1 -p '$APP_PORT "$L/app.pid" >> "$L/app.out" 2>&1 < /dev/null &)
  fi
  if ! alive "$L/sidecar.pid"; then
    (cd "$STACK/rag-sidecar" && setsid nohup bash -c 'echo $$ > "$0"; exec .venv/bin/uvicorn rag_sidecar.main:app --host 127.0.0.1 --port '$SC_PORT "$L/sidecar.pid" >> "$L/sidecar.out" 2>&1 < /dev/null &)
  fi
  for i in $(seq 1 120); do
    a=$(answers "http://127.0.0.1:$APP_PORT/api/p11-none"); r=$(answers "http://127.0.0.1:$SC_PORT/ready")
    [ "$a" != 000 ] && [ "$r" = 200 ] && break; sleep 3
  done
  [ "$a" != 000 ] && [ "$r" = 200 ] || { echo "stack.sh: not ready (app $a, sidecar ready $r)" >&2; exit 1; }
  echo "{\"time\": \"$(now)\", \"env_files\": $(env_files), \"app_status\": \"$a\", \"sidecar_ready\": $r}" >> "$L/stack-start.jsonl"
  rm -f "$L/stack-stop.jsonl"; echo "stack started (app $a, sidecar ready $r)";;
stop)
  for p in app sidecar; do
    if [ -f "$L/$p.pid" ]; then pid=$(cat "$L/$p.pid"); kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null; fi
  done
  sleep 5
  for p in app sidecar; do [ -f "$L/$p.pid" ] && { kill -KILL -- "-$(cat "$L/$p.pid")" 2>/dev/null; rm -f "$L/$p.pid"; }; done
  running=0
  [ "$(answers "http://127.0.0.1:$APP_PORT/")" != 000 ] && running=$((running+1))
  [ "$(answers "http://127.0.0.1:$SC_PORT/health")" != 000 ] && running=$((running+1))
  pgrep -f "next dev -H 127.0.0.1 -p $APP_PORT|uvicorn rag_sidecar.main:app --host 127.0.0.1 --port $SC_PORT" >/dev/null && running=$((running+1))
  echo "{\"time\": \"$(now)\", \"running\": $running, \"env_files\": $(env_files)}" > "$L/stack-stop.jsonl"
  echo "stack stopped (running $running)";;
run)
  name="$1"; shift; [ "${1:-}" = -- ] && shift
  rm -f "$P11_B/$name.exit"
  log "RUN backfill:$name started"
  (setsid nohup bash -c 'cd "$0" && "${@:2}"; echo $? > "$1"' "$STACK" "$P11_B/$name.exit" "$@" >> "$P11_B/$name.txt" 2>&1 < /dev/null &)
  echo "started $name";;
wait)
  name="$1"
  for i in $(seq 1 100); do [ -f "$P11_B/$name.exit" ] && { c=$(cat "$P11_B/$name.exit"); log "RUN backfill:$name exit $c"; echo "$c"; exit 0; }; sleep 3; done
  echo running;;
query)
  target
  code=$(curl -s -o "$2" -w '%{http_code}' -X POST "https://api.supabase.com/v1/projects/$(ref)/database/query" \
    -H 'Authorization: Bearer proxy-injected' -H 'Content-Type: application/json' \
    --data-binary @<(python3 -I -c 'import json,sys; print(json.dumps({"query": json.load(open(sys.argv[1]))["query"], "read_only": True}))' "$1"))
  log "POST management:database/query $code ($(basename "$1"))"; echo "query $code";;
upload)
  target
  file="$1"; prefix="$2"; base=$(basename "$file"); size=$(stat -c %s "$file")
  tmp=$(mktemp -d); split -b 40000000 -d -a 2 "$file" "$tmp/$base.part-"
  n=$(ls "$tmp" | wc -l)
  for part in "$tmp"/*; do
    obj="$prefix$base"; [ "$n" -gt 1 ] && obj="$prefix$(basename "$part")"
    code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "https://$(ref).supabase.co/storage/v1/object/eval-artifacts/$obj" \
      -H 'apikey: proxy-injected' -H 'Authorization: Bearer proxy-injected' -H 'Content-Type: application/octet-stream' -H 'x-upsert: false' --data-binary @"$part")
    log "POST storage:object $code (upload $obj)"
    echo "{\"part\": \"$obj\", \"bytes\": $(stat -c %s "$part"), \"sha256\": \"$(sha256sum "$part" | cut -c1-64)\", \"status\": $code}" >> "$L/upload.jsonl"
    echo "upload $obj $code"
  done; rm -rf "$tmp";;
*) echo "usage: stack.sh start|stop|run|wait|query|upload" >&2; exit 64;;
esac
