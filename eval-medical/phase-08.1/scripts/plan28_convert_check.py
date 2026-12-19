"""G28-3 conversion and checks (local, no call). Prints counts and hashes only."""
import json, sys, re, hashlib, unicodedata, collections, pathlib
V = pathlib.Path(sys.argv[1]); A = V / "archive/medical/phase-08.1"; B = sys.argv[2]; TH = float(sys.argv[3])
from rag_eval.golden_review.packets import jaccard
sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
src = V / "draft/new-items.jsonl"; conv = V / "draft/new-items.converted.jsonl"; n_fix = 0
with open(conv, "w", encoding="utf-8") as out:
    for l in open(src, encoding="utf-8"):
        it = json.loads(l)
        for e in it["gold_evidence"]:
            if e["document"].endswith(".txt"): e["document"] = e["document"][:-4]; n_fix += 1
        out.write(json.dumps(it, ensure_ascii=False) + "\n")
items = [json.loads(l) for l in open(conv, encoding="utf-8")]
print("converted items", len(items), "spans renamed", n_fix, "sha256", sha(conv))
sel = {l.strip() for l in open(V / "input/select-documents.v1.txt") if l.strip()}
train = {l.strip() for l in open(A / "train-documents.v1.txt") if l.strip()}
verdict = {l.strip() for l in open(A / "verdict-documents.v1.txt") if l.strip()}
ev = [(it["id"], e["document"]) for it in items for e in it["gold_evidence"]]; docs = {d for _, d in ev}
print(f"source roles: select={sum(1 for _, d in ev if d in sel)} other={sum(1 for _, d in ev if d not in sel)} (spans)")
norm = lambda t: re.sub(r"\s+", " ", unicodedata.normalize("NFKC", t)).strip().lower()
by_text = collections.defaultdict(set)
for l in open(V / "input/formal-export.jsonl", encoding="utf-8"):
    r = json.loads(l); by_text[norm(r["text"])].add(r["document_id"])
fname = {d["id"].lower(): d["filename"] for d in json.load(open(A / "golden/documents-eval-tenant.json"))}
votes = collections.defaultdict(collections.Counter); tdocs = set()
for l in open(f"{B}/chunks.jsonl", encoding="utf-8"):
    r = json.loads(l)
    if r["split"] == "train": tdocs.add(r["document_id"])
    for e in by_text.get(norm(r["text"]), ()): votes[r["document_id"]][e] += 1
mapped = {fname.get(votes[d].most_common(1)[0][0].lower()) for d in tdocs if votes[d]}
print("bundle training documents", len(tdocs), "mapped to eval files", len(mapped - {None}))
print(f"leakage: training documents in evidence={len(docs & mapped)} train list in evidence={len(docs & train)} verdict documents in evidence={len(docs & verdict)}")
c = collections.Counter(it["split"] for it in items); print(f"tool labels: dev={c['dev']} test={c['test']}")
v1 = [json.loads(l)["question"] for l in open(A / "golden/golden-v1.goldenitem.jsonl", encoding="utf-8")]
tq = [json.loads(l)["query"] for l in open(f"{B}/queries.kept.jsonl", encoding="utf-8")]
dv = dn = dt = 0; kept = []
for it in items:
    if it["split"] != "dev": continue
    q = it["question"]
    if any(jaccard(q, o) >= TH for o in v1): dv += 1; continue
    if any(jaccard(q, o["question"]) >= TH for o in kept): dn += 1; continue
    if any(jaccard(q, o) >= TH for o in tq): dt += 1; continue
    kept.append(it)
a = sum(1 for i in kept if i["answerable"])
print(f"near-duplicates dropped: against v1={dv} among new={dn} against training queries={dt} (kept dev {len(kept)}, answerable {a}, no-answer {len(kept)-a})")
