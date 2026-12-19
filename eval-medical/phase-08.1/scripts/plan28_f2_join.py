import json, sys, hashlib, os
v1r, new, outdir = sys.argv[1:4]
a = open(v1r, "rb").read(); b = open(new, "rb").read()
assert a.endswith(b"\n") and b.endswith(b"\n")
payload = a + b
rows = [json.loads(l) for l in payload.split(b"\n") if l.strip()]
ids = [r["id"] for r in rows]
assert len(ids) == len(set(ids)), "duplicate id"
assert all(r["provenance"] == "claude_draft" and r["review_status"] == "draft" and r["split"] == "dev" for r in rows)
h = hashlib.sha256(payload).hexdigest()
path = os.path.join(outdir, f"golden-v2r-{h[:8]}.jsonl")
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, payload); os.close(fd)
ans = sum(r["answerable"] for r in rows)
print(path)
print(f"golden v2r: items={len(rows)} sha256 {h}")
print(f"reviewed selection population v2r: items={len(rows)} answerable={ans} no-answer={len(rows)-ans} from v1r={a.count(b'\n')} new={b.count(b'\n')}")
