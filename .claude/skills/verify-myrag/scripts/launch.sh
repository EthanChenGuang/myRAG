#!/usr/bin/env bash
# Build and start myRAG for verification against the stub Supabase (no real project, no data, no paid calls).
# Usage: launch.sh [--no-build]   Env: VERIFY_PORT (3100), STUB_SUPABASE_PORT (54399), VERIFY_RUN_DIR
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="${VERIFY_APP_ROOT:-$(cd "$(dirname "$0")/../../../.." && pwd)}"
PORT="${VERIFY_PORT:-3100}"; STUB="${STUB_SUPABASE_PORT:-54399}"
RUN="${VERIFY_RUN_DIR:-${TMPDIR:-/tmp}/verify-myrag-run}"; mkdir -p "$RUN"
if [ -e "$ROOT/.env.local" ]; then
  echo "[launch] $ROOT/.env.local exists; Next would load it on top of the stub settings. Refusing: move it aside or run in a clean checkout." >&2
  exit 2
fi
export NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:$STUB"
export NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.placeholder"
export SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.placeholder"
export NEXT_PUBLIC_SITE_URL="http://127.0.0.1:$PORT" NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE="${VERIFY_DEPLOYMENT_MODE:-single}"
export NEXT_PUBLIC_WEB_SEARCH_ENABLED=true NEXT_PUBLIC_SHOW_SOURCES_ENABLED=true NEXT_PUBLIC_EMBED_ENABLED=true
export NEXT_PUBLIC_IMAGE_GENERATION_ENABLED=true NEXT_PUBLIC_VIDEO_GENERATION_ENABLED=true
export OPENROUTER_API_KEY=sk-or-placeholder OPENAI_API_KEY=sk-placeholder NEXT_TELEMETRY_DISABLED=1
# NEXT_PUBLIC_AUTH_ENABLED is left unset: the chat page renders without a session (see features/auth.md).
if curl -s -o /dev/null -m 2 "http://127.0.0.1:$PORT/"; then
  echo "[launch] something already answers on :$PORT (an older next-server?). Stop it first; next start would die on the port clash." >&2
  exit 3
fi
cd "$ROOT"
if [ "${1:-}" != "--no-build" ]; then npx next build > "$RUN/build.log" 2>&1 || { tail -30 "$RUN/build.log"; exit 1; }; fi
node "$SCRIPT_DIR/stub-supabase.mjs" > "$RUN/stub.log" 2>&1 & echo $! > "$RUN/stub.pid"
node "$ROOT/node_modules/next/dist/bin/next" start -p "$PORT" -H 127.0.0.1 > "$RUN/server.log" 2>&1 & echo $! > "$RUN/server.pid"
for _ in $(seq 1 60); do
  if curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/" | grep -q 200; then echo "[launch] ready on http://127.0.0.1:$PORT (pids in $RUN)"; exit 0; fi
  sleep 1
done
echo "[launch] server did not answer 200 in 60 s; see $RUN/server.log" >&2; exit 1
