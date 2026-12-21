"""Plan 08.1-12 (G12-1): build the terminology CSV batches mechanically from the public listing (row T1) for the
ATC codes of the eval tenant's current documents. No golden item is read; no entry is typed. Prints counts only.

  python3 -I build_terms_csv.py <confezioni_fornitura.csv> <documents.json> <out dir> [--names-json]

With --names-json it writes the names per substance (names.json) for finalize_terms_csv.mts, which applies the
import's own term normalisation and writes the batches.

Same rows as build_h3_h4.py: variant = product name (DENOMINAZIONE), canonical = active substance of the same row
(PA_ASSOCIATI), for rows whose ATC code is a code of a current document. A name that maps to more than one active
substance is dropped and counted; a term longer than 64 characters is dropped and counted; a name equal to its
substance is not a variant. A substance with more than 16 names gets further entries of at most 16 each.
Batches of at most 5,000 rows and 1 MB, columns canonical, variants, language, kind, mode, enabled, note,
source_language, target_language; variants joined with '|'.
"""
import csv
import hashlib
import io
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

COLUMNS = ["canonical", "variants", "language", "kind", "mode", "enabled", "note", "source_language", "target_language"]
MAX_VARIANTS, MAX_TERM, MAX_ROWS, MAX_BYTES = 16, 64, 5000, 1_000_000

listing, docs_path, out_dir = sys.argv[1], sys.argv[2], Path(sys.argv[3])
rows = list(csv.DictReader(open(listing, encoding="utf-8", errors="replace", newline=""), delimiter=";"))
by_code = defaultdict(list)
for r in rows:
    by_code[r["COD_FARMACO"]].append(r)
docs = [d for d in json.load(open(docs_path)) if d.get("is_current", True)]
codes_atc = set()
for d in docs:
    m = re.match(r"(\d+)_(RCP|FI)\.pdf$", d["filename"])
    if m and m.group(1) in by_code:
        codes_atc.update(r["CODICE_ATC"].strip() for r in by_code[m.group(1)] if r["CODICE_ATC"].strip())

name_to_subst = defaultdict(set)
for r in rows:
    if r["CODICE_ATC"].strip() in codes_atc and r["DENOMINAZIONE"].strip() and r["PA_ASSOCIATI"].strip():
        name_to_subst[r["DENOMINAZIONE"].strip()].add(r["PA_ASSOCIATI"].strip())
ambiguous = sum(1 for s in name_to_subst.values() if len(s) > 1)
long_terms = 0
by_canon = defaultdict(list)
for name, subst in sorted(name_to_subst.items()):
    if len(subst) != 1:
        continue
    canon = next(iter(subst))
    if len(name) > MAX_TERM or len(canon) > MAX_TERM:
        long_terms += 1
        continue
    if name.lower() != canon.lower():
        by_canon[canon].append(name)

if len(sys.argv) > 4 and sys.argv[4] == "--names-json":
    out_dir.mkdir(parents=True, exist_ok=True)
    json.dump({"canonicals": {c: n for c, n in sorted(by_canon.items())}, "dropped_ambiguous": ambiguous,
               "dropped_long": long_terms}, open(out_dir / "names.json", "w"), ensure_ascii=False)
    print(f"(prose) listing rows={len(rows)} current documents={len(docs)} atc codes={len(codes_atc)} "
          f"canonicals={len(by_canon)} names={sum(len(n) for n in by_canon.values())}")
    sys.exit(0)
entries = []
for canon, names in sorted(by_canon.items()):
    for i in range(0, len(names), MAX_VARIANTS):
        entries.append({"canonical": canon, "variants": "|".join(names[i:i + MAX_VARIANTS]), "language": "it",
                        "kind": "alias", "mode": "one_way", "enabled": "true", "note": "", "source_language": "",
                        "target_language": ""})


def render(batch):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLUMNS, lineterminator="\n")
    w.writeheader()
    w.writerows(batch)
    return buf.getvalue()


batches, cur = [], []
for e in entries:
    if cur and (len(cur) >= MAX_ROWS or len(render(cur + [e]).encode()) > MAX_BYTES):
        batches.append(cur)
        cur = []
    cur.append(e)
if cur:
    batches.append(cur)

out_dir.mkdir(parents=True, exist_ok=True)
whole = hashlib.sha256()
for i, b in enumerate(batches):
    text = render(b).encode()
    (out_dir / f"batch-{i:02d}.csv").write_bytes(text)
    whole.update(text)
variants = sum(len(e["variants"].split("|")) for e in entries)
print(f"dictionary build: entries={len(entries)} variants={variants} dropped ambiguous={ambiguous} "
      f"dropped long={long_terms} batches={len(batches)}")
print(f"dictionary csv sha256: {whole.hexdigest()}")
print(f"(prose) listing rows={len(rows)} current documents={len(docs)} atc codes={len(codes_atc)}")
