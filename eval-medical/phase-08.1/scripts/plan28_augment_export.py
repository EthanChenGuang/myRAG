"""Add the file key (`document`) to each chunk row of the export in force, from the documents table (local, no call)."""
import json, sys, hashlib
export, docs, out = sys.argv[1:4]
fname = {d["id"].lower(): d["filename"] for d in json.load(open(docs))}
n = miss = 0
with open(out, "w", encoding="utf-8") as f:
    for l in open(export, encoding="utf-8"):
        r = json.loads(l); k = fname.get(r["document_id"].lower())
        if k: r["document"] = k
        else: miss += 1
        f.write(json.dumps(r, ensure_ascii=False) + "\n"); n += 1
print(f"rows={n} without file key={miss} sha256={hashlib.sha256(open(out,'rb').read()).hexdigest()}")
