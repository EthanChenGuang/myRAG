"""Plan 08.1-30: build the sequence population (dev320) and the health sample (sample20).

Usage: python3 -I s30_build_population.py <golden-v1 runner file> <repo root>
Writes only under eval/golden/private/medical/seq/ (git-ignored); prints counts and hashes only.
"""
import hashlib
import json
import pathlib
import sys

src = pathlib.Path(sys.argv[1])
root = pathlib.Path(sys.argv[2])
lines = src.read_text(encoding="utf-8").splitlines(keepends=True)
dev = [l for l in lines if l.strip() and json.loads(l).get("split") == "dev"]
items = [json.loads(l) for l in dev]
ans = sum(1 for o in items if o.get("answerable") is True)
na = sum(1 for o in items if o.get("answerable") is False)
d1 = root / "eval/golden/private/medical/seq/dev320"
d2 = root / "eval/golden/private/medical/seq/sample20"
for d in (d1, d2):
    d.mkdir(parents=True, exist_ok=True)
    assert not [p for p in d.iterdir() if p.name not in ("golden-v1-dev320.jsonl", "golden-v1-sample20.jsonl")], d
p1 = d1 / "golden-v1-dev320.jsonl"
p1.write_text("".join(dev), encoding="utf-8")
order = sorted(range(len(items)), key=lambda i: hashlib.sha256(f"20261204:{items[i]['id']}".encode()).hexdigest())
picked = order[:20]
p2 = d2 / "golden-v1-sample20.jsonl"
p2.write_text("".join(dev[i] for i in picked), encoding="utf-8")
h = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
print(f"source sha256 {h(src)}")
print(f"sequence population: items={len(dev)} answerable={ans} no-answer={na} sha256 {h(p1)}")
print(f"health sample: items=20 sha256 {h(p2)}")
