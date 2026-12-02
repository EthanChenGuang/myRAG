"""G22-1 leakage check (local, no call, free): the documents of the bundle's train split against VERDICT, SELECT and
the evidence documents of the selection population. Bundle documents (training tenant) are matched to eval-tenant
documents by normalised chunk text (each bundle document takes the eval document that shares most of its chunks).
  python3 leakage_check.py <bundle chunks.jsonl> <export in force> <documents.json> <lists dir> <golden> [<train_pairs.jsonl>]
Prints counts only."""
import json, re, sys, unicodedata
from collections import Counter, defaultdict

bundle, export, docs_path, lists, golden = sys.argv[1:6]
pairs = sys.argv[6] if len(sys.argv) > 6 else None
norm = lambda t: re.sub(r"\s+", " ", unicodedata.normalize("NFKC", t)).strip().lower()
by_text = defaultdict(set)
for l in open(export, encoding="utf-8"):
    r = json.loads(l); by_text[norm(r["text"])].add(r["document_id"])
fname = {d["id"]: d["filename"] for d in json.load(open(docs_path))}
train_docs, chunk_doc, votes = set(), {}, defaultdict(Counter)
for l in open(bundle, encoding="utf-8"):
    r = json.loads(l)
    chunk_doc[r["chunk_id"]] = r["document_id"]
    if r["split"] == "train":
        train_docs.add(r["document_id"])
    for e in by_text.get(norm(r["text"]), ()):
        votes[r["document_id"]][e] += 1
if pairs:
    used = {chunk_doc.get(json.loads(l)["positive_chunk_id"]) for l in open(pairs, encoding="utf-8")}
    print(f"documents behind the train pairs' positives={len(used - {None})} all in the train split={used - {None} <= train_docs}")
mapped = {b: votes[b].most_common(1)[0][0] for b in train_docs if votes[b]}
unmatched = len(train_docs) - len(mapped)
names = {fname.get(e, "") for e in mapped.values()}
verdict = set(open(f"{lists}/verdict-documents.v1.txt").read().split())
select = set(open(f"{lists}/select-documents.v1.txt").read().split())
items = [json.loads(l) for l in open(golden, encoding="utf-8")]
sel = [i for i in items if i["split"] == "dev"]
ev_ids = {s.get("document_id") for i in sel for s in i["gold_evidence"]}
ev_names = {s.get("document") for i in sel for s in i["gold_evidence"]}
in_ev = sum(1 for b, e in mapped.items() if e in ev_ids or fname.get(e) in ev_names)
print(f"selection population items={len(sel)} evidence documents={len(ev_ids)}")
print(f"training documents={len(train_docs)} matched to eval documents={len(mapped)} unmatched={unmatched} "
      f"in VERDICT={len(names & verdict)} in SELECT={len(names & select)} evidence documents of the selection population={in_ev}")
