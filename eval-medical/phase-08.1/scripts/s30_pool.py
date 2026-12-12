"""Plan 08.1-30: pool line and lexical-leg contribution from a run's traces (numbers only).

Usage (from eval/): uv run python ../eval-medical/phase-08.1/scripts/s30_pool.py <traces.jsonl> <golden.jsonl>
Recall per answerable item = share of its gold spans matched (rag_eval.matching.chunk_matches_span) in the
candidate list as the trace keeps it; contribution counts by the legs of the best-ranked matching candidate.
"""
import json
import statistics
import sys

from rag_eval.matching import chunk_matches_span
from rag_sidecar.contracts.golden import GoldSpan

traces = {json.loads(l)["item_id"]: json.loads(l) for l in open(sys.argv[1]) if l.strip()}
items = [json.loads(l) for l in open(sys.argv[2]) if l.strip()]
r10, rp, sizes = [], [], []
contrib = {"lexical_only": 0, "dense_only": 0, "both": 0, "neither": 0}
for it in items:
    if not it.get("answerable"):
        continue
    t = traces[it["id"]]
    cands = sorted(t["candidates"], key=lambda c: c.get("rank") or 0)
    sizes.append(len(cands))
    spans = [GoldSpan(**s) if isinstance(s, dict) else s for s in it["gold_evidence"]]
    def found(k):
        cs = cands[:k] if k else cands
        return sum(1 for s in spans if any(c.get("document_name") and chunk_matches_span(c["document_name"], c["content"], s) for c in cs)) / len(spans)
    r10.append(found(10)); rp.append(found(None))
    hit = next((c for c in cands if c.get("document_name") and any(chunk_matches_span(c["document_name"], c["content"], s) for s in spans)), None)
    if hit is None:
        contrib["neither"] += 1
    else:
        legs = set((hit.get("legs") or {}).keys())
        d, l = any(x.startswith("dense") for x in legs), any(x.startswith("lexical") for x in legs)
        contrib["both" if d and l else "lexical_only" if l else "dense_only" if d else "neither"] += 1
print(f"pool: recall_at_10={statistics.mean(r10):.3f} recall_at_pool={statistics.mean(rp):.3f} median_size={int(statistics.median(sizes))} n={len(r10)}")
print("contribution " + " ".join(f"{k}={v}" for k, v in contrib.items()) + f" of {sum(contrib.values())}")
