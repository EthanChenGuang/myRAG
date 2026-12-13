#!/usr/bin/env bash
# Read-only verifiers for 05.3-49 (H-1..H-4). Needs GH_TOKEN (owner, repo admin read) and GITHUB_REPOSITORY. Never writes.
set -u
R="${GITHUB_REPOSITORY:-EthanChenGuang/myRAG}"
echo "== H-1 branch protection (checker, exit 0 expected)"
echo "-- main required checks (pr-smoke expected; backend-canary too if 07-32 decision 5 is approved):"
gh api "repos/$R/branches/main" --jq '.protection.required_status_checks.contexts'
GITHUB_REPOSITORY="$R" node scripts/ci/check-branch-protection.mjs --branch main; echo "exit=$?"
echo "== H-2 secret NAMES (never values)"
gh api "repos/$R/actions/secrets" --paginate --jq '.secrets[].name' | sort > /tmp/have.txt
for s in OPENROUTER_API_KEY OPENAI_API_KEY LANGFUSE_PUBLIC_KEY LANGFUSE_SECRET_KEY VERCEL_TOKEN VERCEL_PROJECT_ID VERCEL_TEAM_ID; do
  grep -qx "$s" /tmp/have.txt && echo "present  $s" || echo "MISSING  $s"; done
echo "-- optional: NEXT_PUBLIC_SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY RAG_APP_URL RAG_ADMIN_BEARER"
grep -E '^(NEXT_PUBLIC_SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY|RAG_APP_URL|RAG_ADMIN_BEARER)$' /tmp/have.txt
if [ -n "${RELEASE_SHA:-}" ]; then
  echo "-- rag-release-gate status of $RELEASE_SHA"
  gh api "repos/$R/commits/$RELEASE_SHA/statuses" --jq '[.[]|select(.context=="rag-release-gate")][0]|.state+" "+.description'
fi
echo "== H-3 promote-production runs (newest first; failing sha must be 'failure')"
gh api "repos/$R/actions/workflows/promote-production.yml/runs?per_page=5" --jq '.workflow_runs[]|.head_sha[0:12]+" "+.display_title+" "+(.conclusion//"running")'
echo "== H-4 (owner, needs DATABASE_URL)"
echo 'psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -At -f - <<SQL  -- see 05.3-49-PLAN.md task 4 query; expected output: 0'
