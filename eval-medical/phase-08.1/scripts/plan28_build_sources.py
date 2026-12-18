"""Source directories for the draft tool (local, no call). Prints counts and hashes only."""
import json, sys, hashlib, pathlib, collections
export, docs_path, select_path, out = sys.argv[1:5]
out = pathlib.Path(out)
sel = [l.strip() for l in open(select_path, encoding="utf-8") if l.strip()]
rows = json.load(open(docs_path))
by_doc = collections.defaultdict(list)
for l in open(export, encoding="utf-8"):
    r = json.loads(l); by_doc[r["document_id"]].append(r)
live = set(by_doc); mapping = {}; bad = collections.Counter(); deleted = 0
for s in sel:
    c = {x["id"].lower() for x in rows if x["filename"] == s} & live
    if len(c) != 1:
        allrows = [x for x in rows if x["filename"] == s]
        if not c and allrows and all(x["status"] == "deleted" for x in allrows): deleted += 1; continue
        bad["unmapped" if not c else "ambiguous"] += 1; continue
    mapping[s] = c.pop()
if bad: sys.exit(f"refused: {dict(bad)}")
usable = [s for s in sel if s in mapping]
sizes = [len(usable) // 16 + (1 if g < len(usable) % 16 else 0) for g in range(16)]
starts = [sum(sizes[:g]) for g in range(16)]
chars = 0
for g in range(16):
    d = out / f"g{g:02d}"; d.mkdir(parents=True, exist_ok=True)
    for s in usable[starts[g]:starts[g] + sizes[g]]:
        text = "\n\n".join(r["text"] for r in by_doc[mapping[s]])
        (d / f"{s}.txt").write_text(text, encoding="utf-8"); chars += len(text)
print(f"select={len(sel)} usable={len(usable)} deleted={deleted} sizes={sizes} chars={chars} keys_sha256={hashlib.sha256(chr(10).join(sorted(sel)).encode() + b'\n').hexdigest()}")
