#!/usr/bin/env bash
# Plan 11-11 arm wrapper, Preview route (rules G6-1 and R6-3/R6-4 of 11-GATES.md, Revision 6).
#   P11_STEP=<step id> bash arm.sh <arm or twin file> <item file> <run directory>
# The Vercel calls (Preview state, redeploy, runtime log) are made by the session through the Vercel connector and handed
# to this wrapper as saved answers in the run directory: env.sh (state sheet, read back), deployment.json (READY vehicle).
# The wrapper holds no key value, no token and no plain reference. RAG_EVAL_SECRET is a 32-character placeholder; the
# session's proxy puts the owner's value into x-rag-eval-secret for the vehicle's host.
# Optional: P11_BYPASS_FILE (private file of an automation bypass; bypass-preload.cjs adds the header for the vehicle's host only).
# Optional: P11_LOG (default PRIV/site-ladder), P11_ORG (organisation letter, default R), P11_PLUS (delta file of configs/).
# Environment: P11_STACK (stack checkout), P11_VEHICLE (private vehicle.json).
set -u
REPO="${P11_REPO:-/home/user/myRAG}"
PH=.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site
K="$PH/checks/phase11_checks.py"
PRIV="$REPO/eval/golden/private/finance"
LOGD="${P11_LOG:-$PRIV/site-ladder}"
ORG="${P11_ORG:-R}"
STACK="${P11_STACK:?P11_STACK names the stack checkout}"
VEH="${P11_VEHICLE:-$PRIV/site-ladder/vehicle.json}"
STEP="${P11_STEP:?P11_STEP names the step}"
FILE="$1"; ITEMS="$2"; RUN="$3"
now() { date -u +%Y-%m-%dT%H:%M; }
die() { echo "arm.sh: $*" >&2; exit 1; }
k() { (cd "$REPO" && env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL python3 -I "$K" "$@"); }
env_files() { find "$STACK" -maxdepth 1 -name '.env*' | wc -l; }
jget() { python3 -I -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d.get(sys.argv[2],""))' "$1" "$2"; }

# (0) preflight, no .env* in the checkout, target check
PF="$PRIV/preflight/preflight-$STEP.txt"
[ -f "$PF" ] && [ "$(tail -n1 "$PF")" = 'ok preflight' ] || die "no passed preflight for $STEP"
[ "$(env_files)" = 0 ] || die 'the stack checkout holds a .env* file'
k target --ref-file "$PRIV/site/project-ref.txt" >/dev/null 2>&1 || die 'target check failed'
[ -f "$FILE" ] && [ -f "$ITEMS" ] || die 'arm file or item file missing'
mkdir -p "$RUN"
abs() { (cd "$(dirname "$1")" && echo "$(pwd)/$(basename "$1")"); }
RUN=$(cd "$RUN" && pwd); ITEMS=$(abs "$ITEMS"); FILE=$(abs "$FILE")
ORG_ID=$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["organisations"][sys.argv[2]])' "$PRIV/site/organisations.json" "$ORG")

# (1) the state sheet of R6-3, written by the session from the names read back after the set
[ -f "$RUN/env.sh" ] || die "no state sheet $RUN/env.sh"
PLUS=(); [ -n "${P11_PLUS:-}" ] && PLUS=(--plus "$P11_PLUS")
# Reference A (f0-default) carries RAG_PIPELINE=legacy and RAG_INGEST_PIPELINE=legacy, which the site constants of V-13
# never allow, so env-sh cannot pass its sheet; rule G6-7 reads only the probe's traces and log (11-11, 2026-12-17).
if [ "$(basename "$FILE")" != f0-default.json ]; then
  k env-sh --file "$RUN/env.sh" --arm "$FILE" "${PLUS[@]}" --allow RAG_EVAL_ENDPOINT_ENABLED RAG_EVAL_SECRET RAG_EVAL_ALLOWED_SCOPES >/dev/null || die 'env-sh failed on the state sheet'
fi
grep -q "^RAG_EVAL_ALLOWED_SCOPES=org:$ORG_ID\$" "$RUN/env.sh" || die 'the state sheet does not scope the eval route to the organisation alone'

# (2) a BM25 arm needs the owner's returned statistics check first (R6-6)
if grep -q '"RAG_LEXICAL_SCORING": *"bm25"' "$FILE" ${P11_PLUS:+"$P11_PLUS"}; then
  [ -f "$RUN/lexstats-before.txt" ] || die 'BM25 arm without lexstats-before.txt'
fi

# (3) the vehicle: a READY preview of the stack commit, recorded by the session after the redeploy
[ -f "$RUN/deployment.json" ] || die "no deployment.json in $RUN"
STACK_SHA=$(git -C "$STACK" rev-parse HEAD)
[ "$(jget "$RUN/deployment.json" commit)" = "$STACK_SHA" ] || die 'the vehicle commit is not the stack commit'
[ "$(jget "$RUN/deployment.json" state)" = READY ] || die 'the vehicle is not READY'
BASE=$(jget "$VEH" base_url); [ -n "$BASE" ] || die 'no base_url in the vehicle file'

# (4) run-config copy with an empty env, arm.json, the harness
python3 -I - "$FILE" "${P11_PLUS:-}" "$RUN" <<'PY'
import json, sys, shutil
arm, plus, run = sys.argv[1], sys.argv[2], sys.argv[3]
reg = json.load(open(arm))
over = dict(reg.get('overrides') or {})
name = reg['name']
if plus:
    d = json.load(open(plus)); over.update(d.get('overrides') or {})
json.dump({'name': name, 'overrides': over, 'env': {}}, open(run + '/run-config.json', 'w'), indent=2)
shutil.copyfile(arm, run + '/arm.json')
if plus: shutil.copyfile(plus, run + '/plus.json')
PY
BYP=(); [ -n "${P11_BYPASS_FILE:-}" ] && BYP=("P11_BYPASS_FILE=$P11_BYPASS_FILE" "P11_VEHICLE_HOST=${BASE#https://}" "NODE_OPTIONS=--require $(cd "$(dirname "$0")" && pwd)/bypass-preload.cjs")
START=$(now)
(cd "$STACK" && env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY \
  RAG_EVAL_SECRET=p11-placeholder-not-a-secret-000000 NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt \
  "${BYP[@]}" \
  npx tsx eval/harness/run-smoke.mts --golden "$ITEMS" --base-url "$BASE" --org "$ORG_ID" \
  --run-config "$RUN/run-config.json" --no-gate --out "$RUN") > "$RUN/harness.out" 2>&1
CODE=$?

# (6) no local application process; one line each
echo "{\"time\": \"$(now)\", \"running\": 0, \"env_files\": $(env_files), \"state\": \"$(basename "$FILE" .json)\"}" >> "$LOGD/stack-stop.jsonl"
echo "{\"at\": \"$START\", \"method\": \"POST\", \"endpoint_kind\": \"arm run\", \"purpose\": \"11-11 $STEP $(basename "$RUN") ($(basename "$FILE")), exit $CODE\", \"status\": \"$([ $CODE = 0 ] && echo ok || echo $CODE)\"}" >> "$LOGD/calls.jsonl"
echo "arm $(basename "$RUN") exit $CODE"
exit $CODE
