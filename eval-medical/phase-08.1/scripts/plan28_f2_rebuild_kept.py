import json, sys, hashlib, os
from rag_eval.golden_io import *  # noqa
from rag_sidecar.contracts.golden_review import ReviewPacket
golden, packets_path, review_dir, out = sys.argv[1:5]
raw = open(golden, "rb").read()
assert hashlib.sha256(raw).hexdigest().startswith("ad82a425")
rd = lambda n: [json.loads(l) for l in open(f"{review_dir}/{n}")]
cons = {r["item_id"]: r["consensus_class"] for r in rd("consensus.slim.jsonl")}
adj = {r["item_id"]: r["choice"] for r in rd("adjudication.slim.jsonl") if r.get("outcome") == "choice"}
keep = {i for i, c in cons.items() if c == "consensus_keep"} | {i for i, c in adj.items() if c == "accept"}
packets = {}
for l in open(packets_path):
    p = ReviewPacket.model_validate_json(l); packets[p.item_id] = p
out_lines, ans, na, multi = [], 0, 0, 0
for line in raw.split(b"\n"):
    if not line.strip(): continue
    d = json.loads(line)
    if d["id"] not in keep: continue
    p = packets[d["id"]]
    assert p.question == d["question"] and p.expected_answer == d["expected_answer"], d["id"]
    out_lines.append(line)
    if d["answerable"]:
        ans += 1; multi += len(d["gold_evidence"]) > 1
    else: na += 1
assert len(out_lines) == len(keep)
payload = b"".join(l + b"\n" for l in out_lines)
os.makedirs(os.path.dirname(out), exist_ok=True)
fd = os.open(out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, payload); os.close(fd)
n = len(out_lines)
print(f"reviewed new items (rebuilt, F2): items={n} answerable={ans} no-answer={na} sha256 {hashlib.sha256(payload).hexdigest()}")
print(f"quotas (new, F2): no-answer share={na/n:.3f} multi-evidence share={multi/ans:.3f}")
