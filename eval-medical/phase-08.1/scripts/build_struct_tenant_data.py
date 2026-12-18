"""Plan 08.1-10: builds the structure arm's tenant data files from the licensed public sources.

Code only. Every heading, pattern and attribute value is read from the input files at run time, so no tenant data is in
this file or in any commit. Outputs go to a private directory outside the repository's tracked files.

Inputs:
  --template   the national product-information template (.docx, licence row T13)
  --listing    the public package listing (.csv, row T1)
  --atc        the public classification table (.csv, row T5; used only to keep parent codes the table lists)
  --documents  JSON array of the tenant's current ready documents: [{"source_key": ...}, ...]
  --config     private JSON with the attribute definitions, the header template and the generic boilerplate rules
  --out        private output directory

Writes rules.json (TenantRulesFile), schema.json (attribute definitions), attributes.jsonl (AttributeImportRow per
document), header-template.txt, and prints counts and sha256 values only.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
import unicodedata
import zipfile
from collections import defaultdict
from pathlib import Path

DOC_TYPE = "general"
SOURCE = "config_upload"
KIND_RE = re.compile(r"^(\d{6})_([A-Z]{2,3})\.")
PLACEHOLDER_RE = re.compile(r"[<{\[]")
NUMBERED_RE = re.compile(r"^(\d{1,2})(?:\.(\d{1,2}))?\.?\s*(.+)$")
MAX_PREFIX_WORDS = 2


def paragraphs(docx: Path) -> list[str]:
    xml = zipfile.ZipFile(docx).read("word/document.xml").decode("utf-8")
    out = []
    for para in re.findall(r"<w:p[ >].*?</w:p>", xml, flags=re.S):
        text = "".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", para))
        text = text.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&").strip()
        if text:
            out.append(unicodedata.normalize("NFC", text))
    return out


def words_pattern(title: str) -> str:
    """Anchorable regex for the leading words of a title, stopping at a template placeholder or the product stand-in."""
    words = []
    for word in title.split():
        if PLACEHOLDER_RE.search(word) or word in {"X", "X’", "X'"}:
            break
        words.append(word)
        if len(words) == MAX_PREFIX_WORDS:
            break
    parts = []
    for word in words:
        escaped = re.escape(word)
        escaped = re.sub(r"(?:\\?['’])", ".", escaped)
        parts.append(escaped)
    return r"\s+".join(parts)


def heading_entry(name: str, number: str, title: str, level: int, restart: bool) -> dict:
    prefix = words_pattern(title)
    if not prefix:
        raise SystemExit(f"empty heading prefix for {name}")
    num = re.escape(number)
    pattern = f"^{num}\\.?\\s*{prefix}" if number else f"^{prefix}"
    if len(pattern) > 200:
        raise SystemExit(f"pattern too long for {name}")
    return {"name": name, "pattern": pattern, "flags": "iu", "level": level, "required": False, "restart": restart}


def build_rules(docx: Path, config: dict) -> dict:
    paras = paragraphs(docx)
    # Part openers: the first all-caps title line of the summary part, and the leaflet's own title line.
    def opens_part(i: int, window: int = 3) -> bool:
        if not paras[i].isupper() or NUMBERED_RE.match(paras[i]):
            return False
        nxt = next((q for q in paras[i + 1 : i + 1 + window] if NUMBERED_RE.match(q)), "")
        return nxt.startswith("1")

    first_numbered = next(i for i, p in enumerate(paras) if NUMBERED_RE.match(p))
    smpc_open = max(i for i in range(first_numbered) if opens_part(i))
    leaflet_title = next(i for i, p in enumerate(paras) if p.lower().startswith(config["second_part_title_prefix"].lower()))
    leaflet_toc = next(i for i in range(leaflet_title, len(paras)) if NUMBERED_RE.match(paras[i]))
    labelling = next(i for i in range(first_numbered + 1, len(paras)) if opens_part(i, 5))

    headings = [heading_entry("a_open", "", paras[smpc_open], 1, True)]
    for p in paras[smpc_open + 1 : labelling]:
        m = NUMBERED_RE.match(p)
        if not m:
            continue
        major, minor, title = m.group(1), m.group(2), m.group(3)
        number = f"{major}.{minor}" if minor else major
        name = f"a_{major}_{minor}" if minor else f"a_{major}"
        if any(h["name"] == name for h in headings):
            continue
        headings.append(heading_entry(name, number, title, 2 if minor else 1, False))

    headings.append(heading_entry("b_open", "", paras[leaflet_title], 1, True))
    seen = set()
    for p in paras[leaflet_toc:]:
        m = NUMBERED_RE.match(p)
        if not m or m.group(2):
            if seen and not m:
                continue
            continue
        major = m.group(1)
        if major in seen:
            break
        seen.add(major)
        headings.append(heading_entry(f"b_{major}", major, m.group(3), 1, False))

    toc_line = paras[leaflet_toc - 1]
    boilerplate = [
        {"name": "template toc line", "kind": "line", "pattern": "^" + words_pattern(toc_line) + r"\W*$", "flags": "iu",
         "doc_type": DOC_TYPE, "source": SOURCE, "enabled": True},
        *config["boilerplate_rules"],
    ]
    patterns = [h["pattern"] for h in headings]
    if len(set(patterns)) != len(patterns):
        raise SystemExit("duplicate heading patterns")
    return {
        "schema_version": 1,
        "section_rule_sets": [{
            "name": "product information",
            "doc_type": DOC_TYPE,
            "source": SOURCE,
            "enabled": True,
            "require_increasing_numbers": False,
            "skip_toc": True,
            "toc_min_run": 4,
            "headings": headings,
        }],
        "boilerplate_rules": boilerplate,
    }


def clean(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()[:200]


def most_common(values: list[str]) -> str | None:
    counts: dict[str, int] = defaultdict(int)
    for v in values:
        if v:
            counts[v] += 1
    return max(sorted(counts), key=lambda v: counts[v]) if counts else None


def uniq(values, limit=50) -> list[str]:
    out = []
    for v in values:
        if v and v not in out:
            out.append(v)
    return out[:limit]


def build_rows(listing: Path, atc: Path, documents: Path, k: dict) -> tuple[list[dict], int]:
    """`k` maps the roles kind, product, substances, code, parents, forms and holder to the private attribute keys."""
    by_drug: dict[str, list[dict]] = defaultdict(list)
    with listing.open(encoding="utf-8", errors="replace", newline="") as fh:
        for row in csv.DictReader(fh, delimiter=";"):
            by_drug[row["COD_FARMACO"].strip()].append(row)
    with atc.open(encoding="utf-8", errors="replace", newline="") as fh:
        atc_codes = {row["CODICE_ATC"].strip() for row in csv.DictReader(fh, delimiter=";")}
    docs = json.loads(documents.read_text(encoding="utf-8"))
    rows, unmatched = [], 0
    for doc in sorted(docs, key=lambda d: d["source_key"]):
        m = KIND_RE.match(doc["source_key"].split("/")[-1])
        packs = by_drug.get(m.group(1)) if m else None
        if not m or not packs:
            unmatched += 1
            continue
        attrs: dict[str, object] = {k["kind"]: m.group(2)}
        product = most_common([clean(p["DENOMINAZIONE"]) for p in packs])
        if product:
            attrs[k["product"]] = product
        substances = uniq(clean(s) for p in packs for s in re.split(r"[;/]", p["PA_ASSOCIATI"] or "") if clean(s) not in {"", "N.D."})
        if substances:
            attrs[k["substances"]] = substances
        code = most_common([clean(p["CODICE_ATC"]) for p in packs])
        if code:
            attrs[k["code"]] = code
            parents = [code[:n] for n in (1, 3, 4, 5) if len(code) > n and code[:n] in atc_codes]
            if parents:
                attrs[k["parents"]] = uniq(parents)
        forms = uniq(clean(p["FORMA"]) for p in packs)
        if forms:
            attrs[k["forms"]] = forms
        holder = most_common([clean(p["RAGIONE_SOCIALE"]) for p in packs])
        if holder:
            attrs[k["holder"]] = holder
        rows.append({"source_key": doc["source_key"], "attributes": attrs})
    return rows, unmatched


def main() -> int:
    ap = argparse.ArgumentParser()
    for name in ("template", "listing", "atc", "documents", "config", "out"):
        ap.add_argument(f"--{name}", required=True, type=Path)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    config = json.loads(a.config.read_text(encoding="utf-8"))
    SCHEMA, HEADER_TEMPLATE = {"definitions": config["definitions"]}, config["header_template"]
    rules = build_rules(a.template, config)
    rows, unmatched = build_rows(a.listing, a.atc, a.documents, config["keys"])
    dump = lambda obj: json.dumps(obj, ensure_ascii=False, indent=2, sort_keys=False) + "\n"
    (a.out / "rules.json").write_text(dump(rules), encoding="utf-8")
    (a.out / "schema.json").write_text(dump(SCHEMA), encoding="utf-8")
    (a.out / "attributes.jsonl").write_text(
        "".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n" for r in rows), encoding="utf-8")
    (a.out / "header-template.txt").write_text(HEADER_TEMPLATE + "\n", encoding="utf-8")
    sha = lambda p: hashlib.sha256((a.out / p).read_bytes()).hexdigest()
    sets = rules["section_rule_sets"]
    heads = [len(s["headings"]) for s in sets]
    print(f"rule file sha256: {sha('rules.json')} rule sets={len(sets)} headings={sum(heads)} "
          f"max headings per set={max(heads)} boilerplate rules={len(rules['boilerplate_rules'])}")
    print(f"attribute schema sha256: {sha('schema.json')} definitions={len(SCHEMA['definitions'])}")
    print(f"attribute file sha256: {sha('attributes.jsonl')} rows={len(rows)} unmatched documents={unmatched}")
    print(f"header template sha256: {sha('header-template.txt')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
