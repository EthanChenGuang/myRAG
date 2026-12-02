"""Local, no call, no step: build H3's attribute line per document and H4's dictionary (G12-1) from the public
listing (row T1) and the eval tenant's document table. No golden item is read.

  python3 build_h3_h4.py <confezioni_fornitura.csv> <documents.json> <attributes out.json> <dictionary out.json>

Attribute line (one per document, from the listing rows of the document's product code, COD_FARMACO = the digits
of the file name): product name, active substances, ATC code, pharmaceutical forms (at most 3), holder, document kind.
Dictionary (G12-1): rows of the listing whose ATC code is a code of the corpus's documents; variant = product name,
canonical = active substance of the same row, kind alias, mode one_way, language it; at most 16 variants per entry
and 64 characters per term; a product name that maps to more than one active substance is dropped and counted.
Prints counts only.
"""
import csv, json, re, sys
from collections import defaultdict

listing, docs_path, attr_out, dict_out = sys.argv[1:5]
rows = list(csv.DictReader(open(listing, encoding="utf-8", errors="replace", newline=""), delimiter=";"))
by_code = defaultdict(list)
for r in rows:
    by_code[r["COD_FARMACO"]].append(r)
docs = json.load(open(docs_path))
current = [d for d in docs if d["is_current"]]
kind = {"RCP": "Riassunto delle caratteristiche del prodotto", "FI": "Foglio illustrativo"}
attrs, missing, codes_atc = {}, 0, set()
for d in current:
    m = re.match(r"(\d+)_(RCP|FI)\.pdf$", d["filename"])
    if not m or m.group(1) not in by_code:
        missing += 1
        continue
    rs = by_code[m.group(1)]
    first = lambda k: next((r[k].strip() for r in rs if r[k].strip()), "")
    forms = list(dict.fromkeys(r["FORMA"].strip() for r in rs if r["FORMA"].strip()))[:3]
    atc = first("CODICE_ATC")
    if atc:
        codes_atc.add(atc)
    attrs[d["id"]] = (f"Medicinale: {first('DENOMINAZIONE')} | Principio attivo: {first('PA_ASSOCIATI')} | ATC: {atc} | "
                      f"Forma: {', '.join(forms)} | Titolare: {first('RAGIONE_SOCIALE')} | Documento: {kind[m.group(2)]}")
json.dump(attrs, open(attr_out, "w"), ensure_ascii=False)
name_to_subst = defaultdict(set)
for r in rows:
    if r["CODICE_ATC"].strip() in codes_atc and r["DENOMINAZIONE"].strip() and r["PA_ASSOCIATI"].strip():
        name_to_subst[r["DENOMINAZIONE"].strip()].add(r["PA_ASSOCIATI"].strip())
dropped = sum(1 for s in name_to_subst.values() if len(s) > 1)
entries = defaultdict(list)
too_long = 0
for name, subst in sorted(name_to_subst.items()):
    if len(subst) != 1:
        continue
    canon = next(iter(subst))
    if len(name) > 64 or len(canon) > 64:
        too_long += 1
        continue
    if name.lower() != canon.lower():
        entries[canon].append(name)
capped = 0
out = []
for canon, variants in sorted(entries.items()):
    if len(variants) > 16:
        capped += 1
    out.append({"canonical": canon, "variants": variants[:16], "kind": "alias", "mode": "one_way", "language": "it"})
json.dump(out, open(dict_out, "w"), ensure_ascii=False)
print(f"listing rows={len(rows)} current documents={len(current)} with attributes={len(attrs)} without listing rows={missing} "
      f"atc codes={len(codes_atc)}; dictionary entries={len(out)} variants={sum(len(e['variants']) for e in out)} "
      f"names dropped (more than one substance)={dropped} terms over 64 chars={too_long} entries capped at 16={capped}")
