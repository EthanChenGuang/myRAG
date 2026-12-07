#!/usr/bin/env bash
# Build and start the legal site (legal-site-release settings, names from Vercel project rag-leg) against a LOCAL
# Supabase stack (supabase start in SB_DIR, multi-tenant schema applied). Never a real project, never real keys.
# Usage: launch-legal-local.sh [--no-build]   Env: SB_DIR (dir holding supabase/config.toml), VERIFY_PORT (3100)
set -euo pipefail
ROOT="${VERIFY_APP_ROOT:-$(cd "$(dirname "$0")/../../../.." && pwd)}"
PORT="${VERIFY_PORT:-3100}"; RUN="${VERIFY_RUN_DIR:-${TMPDIR:-/tmp}/verify-myrag-run}"; mkdir -p "$RUN"
[ -e "$ROOT/.env.local" ] && { echo "[launch-legal] .env.local exists; refusing" >&2; exit 2; }
STATUS="$(cd "$SB_DIR" && npx -y supabase@2 status -o env 2>/dev/null)"
get() { printf '%s\n' "$STATUS" | grep "^$1=" | cut -d'"' -f2; }
API="$(get API_URL)"; case "$API" in http://127.0.0.1:*) ;; *) echo "[launch-legal] not a local stack: $API" >&2; exit 2;; esac
export NEXT_PUBLIC_SUPABASE_URL="$API" NEXT_PUBLIC_SUPABASE_ANON_KEY="$(get ANON_KEY)" SUPABASE_SERVICE_ROLE_KEY="$(get SERVICE_ROLE_KEY)"
# Public and plain settings of rag-leg (2026-12-07); secrets replaced by placeholders, chat is stubbed in the browser.
export NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant NEXT_PUBLIC_AUTH_ENABLED=true NEXT_PUBLIC_SITE_URL="http://127.0.0.1:$PORT"
export RAG_SUPPORTED_LANGUAGES=it RAG_PRIMARY_LANGUAGE=it RAG_QUERY_TRANSLATE=false RAG_LEXICAL_TRANSLATION=false RAG_DOC_TRANSLATION=off
export RAG_PIPELINE=v2 RAG_INGEST_PIPELINE=unified RAG_INGEST_ASYNC=on RAG_PARSER_ALLOW_CLOUD=false RAG_BEHAVIOR_MODE=strict
export RAG_SEMANTIC_CACHE=off RAG_OPENAI_EMBEDDINGS_VIA=openrouter OPENAI_EMBEDDING_MODEL=text-embedding-3-small RAG_EMBEDDING_PROFILES=off
export OPENAI_BASE_URL=http://127.0.0.1:9/v1 OPENROUTER_API_KEY=sk-or-placeholder OPENAI_API_KEY=sk-placeholder NEXT_TELEMETRY_DISABLED=1
if curl -s -o /dev/null -m 2 "http://127.0.0.1:$PORT/"; then echo "[launch-legal] :$PORT busy" >&2; exit 3; fi
cd "$ROOT"
if [ "${1:-}" != "--no-build" ]; then npx next build > "$RUN/build.log" 2>&1 || { tail -30 "$RUN/build.log"; exit 1; }; fi
node "$ROOT/node_modules/next/dist/bin/next" start -p "$PORT" -H 127.0.0.1 > "$RUN/server.log" 2>&1 & echo $! > "$RUN/server.pid"
for _ in $(seq 1 60); do
  code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$PORT/auth" || true); [ "$code" = 200 ] && { echo "[launch-legal] ready on http://127.0.0.1:$PORT"; exit 0; }; sleep 1
done
echo "[launch-legal] no 200 from /auth in 60 s; see $RUN/server.log" >&2; exit 1
