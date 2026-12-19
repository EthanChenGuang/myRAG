import json, sys, hashlib
from rag_sidecar.contracts.golden_review import OwnerDecision, OwnerDecisionFile, FixReference
packets_path, review_dir, cfg_path = sys.argv[1:4]
QUEUE = "8265f1f4284eeb237ce06f6197a347726161d192f24f22c9b7170d52e12d7505"
from rag_eval.golden_review.consensus import draw_audit, draw_drop_audit
from rag_eval.golden_review.pipeline import stratum
from rag_sidecar.contracts.golden_review import ReviewPacket
cfg = json.load(open(cfg_path))["consensus"]
packets = {}
for l in open(packets_path):
    p = ReviewPacket.model_validate_json(l); packets[p.item_id] = p
rd = lambda n: [json.loads(l) for l in open(f"{review_dir}/{n}")]
cons = {r["item_id"]: r["consensus_class"] for r in rd("consensus.slim.jsonl")}
from collections import Counter; print("classes", Counter(cons.values()))
keep = {i: stratum(packets[i]) for i, c in cons.items() if c == "consensus_keep"}
drops = sorted(i for i, c in cons.items() if c == "consensus_drop")
class S: pass
sizes = S(); [setattr(sizes, k, v) for k, v in cfg["audit_strata"].items()]
first = draw_audit(keep, sizes, cfg["audit_seed"])
dropa = draw_drop_audit(drops, cfg["drop_audit_size"], cfg["audit_seed"])
audit = sorted(first + dropa)
# accepts per item: latest first-round attempt per judge
acc = Counter()
for j in ("J-A", "J-B", "J-G"):
    last = {}
    for r in rd(f"{j}.slim.jsonl"):
        if r.get("round") != "first": continue
        if r["item_id"] not in last or r["attempt"] >= last[r["item_id"]]["attempt"]: last[r["item_id"]] = r
    for i, r in last.items():
        if r.get("overall") == "accept": acc[i] += 1
mixed = sorted((i for i, c in cons.items() if c == "owner_queue"), key=lambda i: (-acc[i], i))
adj = {r["item_id"]: r for r in rd("adjudication.slim.jsonl") if r.get("outcome") == "choice"}
dec = [OwnerDecision(item_id=i, choice="skip") for i in audit]
for i in mixed:
    r = adj[i]
    fix = FixReference(judge=r["fix_judge"], index=r["fix_index"]) if r["choice"] == "fix" else None
    dec.append(OwnerDecision(item_id=i, choice=r["choice"], fix=fix))
f = OwnerDecisionFile(queue_sha256=QUEUE, decisions=dec)
raw = (f.model_dump_json(exclude_none=True, indent=2) + "\n").encode()
print("audit", len(first), len(dropa), "mixed", len(mixed), "decisions", len(dec))
print("choices", Counter(d.choice for d in dec))
print("sha256", hashlib.sha256(raw).hexdigest())
import os
out = sys.argv[4]
p = os.path.join(out, f"decisions-machine-{QUEUE[:8]}-{hashlib.sha256(raw).hexdigest()[:12]}.json")
fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, raw); os.close(fd)
# F2 ledger: ids and statuses only
st = {}
for i, c in cons.items():
    if c == "consensus_keep": st[i] = "kept_consensus"
    elif c == "consensus_drop": st[i] = "dropped_consensus"
    elif c == "mechanical_drop": st[i] = "mechanical"
    else:
        ch = adj[i]["choice"]
        st[i] = {"accept": "kept_owner", "drop": "dropped_owner", "fix": "dropped_fix"}[ch]
led = "".join(json.dumps({"item_id": i, "consensus_class": cons[i], "status": st[i]}, sort_keys=True) + "\n" for i in sorted(st)).encode()
lh = hashlib.sha256(led).hexdigest()
lp = os.path.join(out, f"ledger-f2-{lh[:8]}.jsonl")
fd = os.open(lp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, led); os.close(fd)
print(p); print(lp, lh, Counter(st.values()))
