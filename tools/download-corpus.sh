#!/usr/bin/env bash
# myRAG corpus downloader.
#   bash download-corpus.sh medical [dir]   790 AIFA PDFs (public, no key), ~270 MB
#   bash download-corpus.sh legal   [dir]   Legal corpus archive from the legal site's private storage
#                                           (needs LEGAL_SUPABASE_SECRET_KEY = the legal project's secret key)
# Needs: bash, curl, python3. Safe to re-run: finished files are skipped.
set -euo pipefail
REPO=https://raw.githubusercontent.com/EthanChenGuang/myRAG/ops/orchestrator-briefs
what=${1:-}; out=${2:-myrag-$what}
case "$what" in
medical)
  mkdir -p "$out/pdf"
  curl -fsSL "$REPO/eval-medical/manifest.csv" -o "$out/manifest.csv"
  python3 - "$out" <<'PY' > "$out/.list"
import csv, sys
for r in csv.DictReader(open(sys.argv[1] + '/manifest.csv', encoding='utf-8')):
    print(f"{r['aic']}-{r['doc_type']}\t{r['source_url']}\t{r['sha256']}")
PY
  n=0; total=$(wc -l < "$out/.list"); fail=0
  while IFS=$'\t' read -r name url sha; do
    n=$((n+1)); f="$out/pdf/$name.pdf"
    if [ -s "$f" ] && [ "$(python3 -c 'import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$f")" = "$sha" ]; then continue; fi
    printf '[%d/%d] %s\n' "$n" "$total" "$name"
    if curl -fsSL --retry 4 --retry-delay 2 -m 120 "$url" -o "$f.part"; then mv "$f.part" "$f"; else rm -f "$f.part"; fail=$((fail+1)); echo "  failed: $url"; fi
    sleep 1
  done < "$out/.list"
  echo "done: $out/pdf ($((total-fail))/$total ok). Note: AIFA may have updated a leaflet since the manifest was made; a changed file still downloads."
  ;;
legal)
  : "${LEGAL_SUPABASE_SECRET_KEY:?set LEGAL_SUPABASE_SECRET_KEY to the secret key of the legal project (Supabase > Settings > API Keys)}"
  BASE=https://qxtrsysycjypvnamozzt.supabase.co/storage/v1; BUCKET=eval-artifacts; PREFIX=${LEGAL_PREFIX:-}
  mkdir -p "$out"
  curl -fsSL "$REPO/eval-legal/manifest-public.csv" -o "$out/manifest-public.csv"
  curl -fsSL -X POST "$BASE/object/list/$BUCKET" -H "apikey: $LEGAL_SUPABASE_SECRET_KEY" -H "Authorization: Bearer $LEGAL_SUPABASE_SECRET_KEY" \
    -H 'Content-Type: application/json' -d "{\"prefix\":\"$PREFIX\",\"limit\":1000}" > "$out/.list.json"
  python3 - "$out/.list.json" "$PREFIX" <<'PY' > "$out/.list"
import json, sys
def walk(items, pre):
    for i in items:
        if i.get('id') is None: print('DIR\t' + pre + i['name'])
        else: print('FILE\t' + pre + i['name'])
walk(json.load(open(sys.argv[1])), sys.argv[2])
PY
  grep -q . "$out/.list" || { echo "bucket $BUCKET is empty under '$PREFIX' (corpus not uploaded yet?)"; exit 1; }
  while IFS=$'\t' read -r kind path; do
    if [ "$kind" = DIR ]; then echo "folder: $path/  (re-run with LEGAL_PREFIX=$path/ to fetch it)"; continue; fi
    echo "get $path"; mkdir -p "$out/$(dirname "$path")"
    curl -fSL --retry 4 -H "apikey: $LEGAL_SUPABASE_SECRET_KEY" -H "Authorization: Bearer $LEGAL_SUPABASE_SECRET_KEY" \
      "$BASE/object/$BUCKET/$path" -o "$out/$path"
  done < "$out/.list"
  echo "done: $out  (unpack the archive with: tar -xzf <file>.tar.gz)"
  ;;
*) sed -n '2,6p' "$0"; exit 2;;
esac
