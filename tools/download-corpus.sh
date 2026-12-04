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
  BASE=https://qxtrsysycjypvnamozzt.supabase.co/storage/v1; BUCKET=eval-artifacts
  VER=${LEGAL_VERSION:-2026-12-04}; PREFIX=legal-corpus/$VER
  ARCH=legal-corpus-md-meta-$VER.tar.gz
  mkdir -p "$out"
  get() { curl -fSL --retry 4 --max-time 600 -H "apikey: $LEGAL_SUPABASE_SECRET_KEY" -H "Authorization: Bearer $LEGAL_SUPABASE_SECRET_KEY" "$BASE/object/$BUCKET/$PREFIX/$1" -o "$out/$1"; }
  for f in "$ARCH.sha256" SHA256SUMS-contents.txt "$ARCH"; do echo "get $PREFIX/$f"; get "$f"; done
  (cd "$out" && sha256sum -c "$ARCH.sha256") || { echo "archive checksum mismatch"; exit 1; }
  (cd "$out" && tar -xzf "$ARCH" && cd corpus && sha256sum --quiet -c SHA256SUMS) || { echo "content check failed"; exit 1; }
  echo "done: $out/corpus  (md/ 699 files, meta/, work/, manifest.csv with split; all checksums OK)"
  ;;
*) sed -n '2,6p' "$0"; exit 2;;
esac
