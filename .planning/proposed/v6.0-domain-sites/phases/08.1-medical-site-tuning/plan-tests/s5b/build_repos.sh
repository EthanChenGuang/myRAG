#!/usr/bin/env bash
# Scratch repositories for the stage 5b verify tests: the CURRENT gates, configs and registers of the phase directory,
# at the real relative path, so that the <automated> commands of the plans run unchanged from the repository root.
set -eu
phase="$1"   # the real phase directory (read only)
work="$2"    # scratch directory outside any git working tree
P=".planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning"
rm -rf "$work/repos"
mkdir -p "$work/repos"
base="$work/repos/base"
g() { git -C "$1" -c user.name=s5b -c user.email=s5b@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null "${@:2}"; }

mkdir -p "$base"
g "$base" init -q -b main
for path in src/app.ts rag-sidecar/app.py eval/src/tool.py eval/config/noise.json scripts/run.js tests/a.test.ts config/rag/boilerplate-rules.json supabase/setup.sql docs/readme.md; do
  mkdir -p "$base/$(dirname "$path")"
  echo "fixture $path" > "$base/$path"
done
printf 'eval/golden/private/\neval/out/\n' > "$base/.gitignore"
mkdir -p "$base/eval/decisions" "$base/eval/reports/phase-08.1-live"
echo '{"config_name": "confirm", "golden_set": "private", "plan_sha256": "9999999999999999999999999999999999999999999999999999999999999999", "registered": true, "run_id": "other-1", "split": "test", "used_at": "2026-11-28T02:12:39Z"}' > "$base/eval/decisions/test-split-ledger.jsonl"
g "$base" add -A
g "$base" commit -q -m "product fixture"

mkdir -p "$base/$P"
cp "$phase/08.1-GATES.md" "$base/$P/08.1-GATES.md"
cp -R "$phase/configs" "$base/$P/configs"
cp "$phase/08.1-EGRESS-REGISTER.md" "$base/$P/08.1-EGRESS-REGISTER.md"
cp "$phase/08.1-LICENCE-REGISTER.md" "$base/$P/08.1-LICENCE-REGISTER.md"
g "$base" add -A
g "$base" commit -q -m "gates, configs and registers"

# priv: a private file is tracked
cp -R "$base" "$work/repos/priv"
mkdir -p "$work/repos/priv/eval/golden/private"
echo x > "$work/repos/priv/eval/golden/private/items.jsonl"
g "$work/repos/priv" add -f eval/golden/private/items.jsonl

# prod: a product change committed after the gates commit
cp -R "$base" "$work/repos/prod"
echo "edited" >> "$work/repos/prod/config/rag/boilerplate-rules.json"
g "$work/repos/prod" add -A
g "$work/repos/prod" commit -q -m "a product change"

# extra: an untracked file under configs
cp -R "$base" "$work/repos/extra"
echo '{}' > "$work/repos/extra/$P/configs/x9-extra.json"

# amend: the not_trusted amendment of plan 10 (two index files to "rules", SHA256SUMS rebuilt, committed)
cp -R "$base" "$work/repos/amend"
for f in ix-rules.json ix-rules-header.json; do
  sed -i 's/"RAG_PAGE_BOILERPLATE": "both"/"RAG_PAGE_BOILERPLATE": "rules"/' "$work/repos/amend/$P/configs/$f"
done
(cd "$work/repos/amend/$P/configs" && sha256sum *.json harness/*.json validate_configs.py check_record.sh > SHA256SUMS)
echo "amendment paragraph (fixture)" >> "$work/repos/amend/$P/08.1-GATES.md"
mkdir -p "$work/repos/amend/$P/handoffs"
echo "proposed numbers (fixture)" > "$work/repos/amend/$P/handoffs/08.1-10-thresholds.md"
g "$work/repos/amend" add -A
g "$work/repos/amend" commit -q -m "amendment: boilerplate value"

# refb: the G02-4 amendment of plan 02 (the reranker corrected to another value in the registered file and its expected difference)
cp -R "$base" "$work/repos/refb"
sed -i 's/"RAG_RERANKER": "voyage"/"RAG_RERANKER": "cohere"/' "$work/repos/refb/$P/configs/ref-b-general-production.json"
sed -i 's/"RAG_RERANKER": "voyage",/"RAG_RERANKER": "cohere",/' "$work/repos/refb/$P/configs/validate_configs.py"
(cd "$work/repos/refb/$P/configs" && sha256sum *.json harness/*.json validate_configs.py check_record.sh > SHA256SUMS)
echo "amendment paragraph (fixture): reference (b) value corrected" >> "$work/repos/refb/$P/08.1-GATES.md"
g "$work/repos/refb" add -A
g "$work/repos/refb" commit -q -m "amendment: reference (b) value"

# doct: the doc type amendment of plan 02 (the eight structure runner files name another doc type)
cp -R "$base" "$work/repos/doct"
for f in v2c-ctl v2-rules v3-rules-header v4-attr-filter l2c-ctl l2-rules l3-rules-header l4-attr-filter; do
  sed -i 's/"general": /"leaflet": /' "$work/repos/doct/$P/configs/harness/$f.json"
done
(cd "$work/repos/doct/$P/configs" && sha256sum *.json harness/*.json validate_configs.py check_record.sh > SHA256SUMS)
echo "amendment paragraph (fixture): doc type" >> "$work/repos/doct/$P/08.1-GATES.md"
g "$work/repos/doct" add -A
g "$work/repos/doct" commit -q -m "amendment: doc type"

# rev5: the split record committed, then the review record committed after it (plan 03 before plan 05)
cp -R "$base" "$work/repos/rev5"

for r in base priv prod extra amend refb doct rev5; do
  printf '%s %s\n' "$r" "$(git -C "$work/repos/$r" log -1 --format=%H -- "$P/08.1-GATES.md" "$P/configs")"
done
