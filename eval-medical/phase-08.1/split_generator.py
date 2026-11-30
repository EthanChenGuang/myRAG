"""Plan 08.1-03: build the private split record and its derived lists (standard library only).

split    <manifest.csv> <out split-record.json>
lists    <manifest.csv> <split-record.json> <out dir>
exposure <manifest.csv> <split-record.json> <golden.jsonl> <out dir>
"""
import csv
import collections
import hashlib
import json
import random
from fractions import Fraction
import sys

RULE = "atc5-group-roles-verdict-test-select-16-of-train-per-atc1-largest-remainder"
SEED = 20261128
N_SELECT = 16


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()


def doc_key(row):
    return f"{row['aic']}_{row['doc_type']}.pdf"


def load_manifest(path):
    rows = list(csv.DictReader(open(path, newline="", encoding="utf-8")))
    groups = collections.defaultdict(set)
    for r in rows:
        groups[r["atc"]].add(r["split"])
    for k, v in groups.items():
        if len(v) != 1:
            sys.exit(f"group in two corpus splits: {k}")
    return rows, {k: next(iter(v)) for k, v in groups.items()}


def write_json(path, obj):
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(obj, sort_keys=True, indent=2, ensure_ascii=False) + "\n")


def write_lines(path, lines):
    with open(path, "w", encoding="utf-8") as f:
        f.write("".join(f"{x}\n" for x in lines))
    return sha256_file(path)


def cmd_split(manifest, out):
    rows, split = load_manifest(manifest)
    train = sorted(k for k, s in split.items() if s == "train")
    test = sorted(k for k, s in split.items() if s == "test")
    if (len(train), len(test)) != (80, 20):
        sys.exit(f"stop: groups train={len(train)} test={len(test)}, G03-1 needs 80/20")
    strata = collections.defaultdict(list)
    for k in train:
        strata[k[0]].append(k)
    quota = {s: Fraction(N_SELECT * len(ks), len(train)) for s, ks in strata.items()}
    share = {s: q.numerator // q.denominator for s, q in quota.items()}
    left = N_SELECT - sum(share.values())
    for s in sorted(strata, key=lambda s: (-(quota[s] - share[s]), s))[:left]:
        share[s] += 1
    select = set()
    for s in sorted(strata):
        ks = sorted(strata[s])
        select.update(random.Random(SEED).sample(ks, share[s]))
    roles = {}
    for k in test:
        roles[k] = "VERDICT"
    for k in train:
        roles[k] = "SELECT" if k in select else "TRAIN"
    for r in rows:
        if r["atc"] not in roles:
            sys.exit("file without group")
    record = {
        "rule": RULE,
        "seed": SEED,
        "manifest_sha256": sha256_file(manifest),
        "groups": [{"key": k, "stratum": k[0], "role": roles[k]} for k in sorted(roles)],
    }
    write_json(out, record)
    c = collections.Counter(roles.values())
    d = collections.Counter(roles[r["atc"]] for r in rows)
    print(f"split record sha256: {sha256_file(out)}")
    print(f"groups: TRAIN={c['TRAIN']} SELECT={c['SELECT']} VERDICT={c['VERDICT']}")
    print(f"documents: TRAIN={d['TRAIN']} SELECT={d['SELECT']} VERDICT={d['VERDICT']}")
    print("select per stratum:", {s: share[s] for s in sorted(share) if share[s]})


def item_id_split(item_id):
    bucket = int(hashlib.sha256(item_id.encode("utf-8")).hexdigest()[:8], 16) % 100
    return "dev" if bucket < 70 else "test"


def load_roles(record_path, manifest):
    rec = json.load(open(record_path, encoding="utf-8"))
    if rec["manifest_sha256"] != sha256_file(manifest):
        sys.exit("manifest hash differs from the split record")
    roles = {g["key"]: g["role"] for g in rec["groups"]}
    if len(roles) != len(rec["groups"]):
        sys.exit("group listed twice")
    return roles


def cmd_lists(manifest, record_path, out_dir):
    rows, _ = load_manifest(manifest)
    roles = load_roles(record_path, manifest)
    by = collections.defaultdict(list)
    for r in rows:
        by[roles[r["atc"]]].append(doc_key(r))
    for role, name in (("VERDICT", "verdict"), ("TRAIN", "train"), ("SELECT", "select")):
        keys = sorted(by[role])
        h = write_lines(f"{out_dir}/{name}-documents.v1.txt", keys)
        print(f"{name} document list: {len(keys)} documents sha256 {h}")


def cmd_exposure(manifest, record_path, golden, out_dir):
    rows, _ = load_manifest(manifest)
    roles = load_roles(record_path, manifest)
    doc_role = {}
    for r in rows:
        doc_role[doc_key(r)] = roles[r["atc"]]
        doc_role[f"{r['aic']}_{r['doc_type']}"] = roles[r["atc"]]
    items = [json.loads(line) for line in open(golden, encoding="utf-8") if line.strip()]
    counts = collections.Counter()
    clean = []
    clean_dev = 0
    for it in items:
        docs = [e.get("doc") or e.get("document") or e.get("source_key") or e.get("file") for e in (it.get("evidence") or [])]
        if not docs:
            cat = "none"
        else:
            rs = [doc_role.get(d) for d in docs]
            if any(x is None for x in rs):
                cat = "unmatched"
            elif "VERDICT" in rs:
                cat = "verdict"
            elif "SELECT" in rs:
                cat = "select"
            else:
                cat = "train-only"
        counts[cat] += 1
        rs_known = [doc_role.get(d) for d in docs]
        if cat != "unmatched" and "TRAIN" not in rs_known:
            clean.append(it["id"])
            if (it.get("split") or item_id_split(it["id"])) == "dev":
                clean_dev += 1
    print(
        "golden v1 items by evidence role: "
        f"train-only={counts['train-only']} select={counts['select']} verdict={counts['verdict']} "
        f"none={counts['none']} unmatched={counts['unmatched']}"
    )
    h = write_lines(f"{out_dir}/selection-clean-ids.v1.txt", sorted(clean))
    print(f"selection-clean subset: {len(clean)} items sha256 {h}")
    print(f"selection-clean in the selection population: {clean_dev}")


if __name__ == "__main__":
    cmd, *a = sys.argv[1:]
    {"split": cmd_split, "lists": cmd_lists, "exposure": cmd_exposure}[cmd](*a)
