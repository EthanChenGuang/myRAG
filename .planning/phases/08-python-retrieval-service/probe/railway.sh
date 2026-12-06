#!/usr/bin/env bash
# Plan 08-18: Railway probe in Amsterdam (europe-west4-drams3a). Usage: bash railway.sh up | run | down
# Needs: railway CLI logged in (railway whoami), openssl, PROBE_TARGETS exported.
set -euo pipefail
cd "$(dirname "$0")"
P=rag-latency-probe
case "${1:-}" in
up)
  : "${PROBE_TARGETS:?export PROBE_TARGETS first}"
  railway whoami
  rm -rf rw && mkdir -p rw .local && umask 077
  [ -s .local/secret ] || openssl rand -hex 32 > .local/secret
  { echo 'const core = (() => {'; sed 's#^module.exports = #return #' probe-core.cjs; echo '})();';
    sed "s#require('./probe-core.cjs')#core#" aca-server.cjs; } > rw/server.cjs
  printf '{ "name": "rag-latency-probe", "private": true, "scripts": { "start": "node server.cjs" }, "engines": { "node": "22.x" } }\n' > rw/package.json
  printf '{ "$schema": "https://railway.com/railway.schema.json", "deploy": { "startCommand": "node server.cjs", "multiRegionConfig": { "europe-west4-drams3a": { "numReplicas": 1 } } } }\n' > rw/railway.json
  cd rw
  railway init --name $P
  railway add --service $P
  railway variables --service $P --set "PROBE_SECRET=$(cat ../.local/secret)" --set "PROBE_TARGETS=$PROBE_TARGETS" --set "PROBE_REGION_LABEL=railway-europe-west4-drams3a" >/dev/null
  railway up --service $P --detach
  echo "wait about 1-2 minutes for the build, then run: bash railway.sh domain"
  ;;
update)
  : "${PROBE_TARGETS:?export PROBE_TARGETS first}"
  { echo 'const core = (() => {'; sed 's#^module.exports = #return #' probe-core.cjs; echo '})();';
    sed "s#require('./probe-core.cjs')#core#" aca-server.cjs; } > rw/server.cjs
  cd rw
  railway variables --service $P --set "PROBE_TARGETS=$PROBE_TARGETS" >/dev/null
  railway up --service $P --detach
  echo "wait about 1-2 minutes, then: bash railway.sh run"
  ;;
domain)
  cd rw
  railway domain --service $P
  ;;
run)
  : "${RAILWAY_URL:?export RAILWAY_URL=https://<the domain printed by bash railway.sh domain>}"
  curl -s -o /dev/null -w "health: %{http_code}\n" "$RAILWAY_URL/health"
  for i in 1 2; do
    echo "run $i: $(curl -s --max-time 180 -H "x-probe-secret: $(cat .local/secret)" "$RAILWAY_URL/run")"
  done
  ;;
down)
  cd rw
  railway delete --yes 2>/dev/null || railway delete
  cd .. && rm -rf rw .local
  echo "check: railway list should no longer show $P"
  railway list
  ;;
*) echo "usage: bash railway.sh up | update | domain | run | down"; exit 2;;
esac
