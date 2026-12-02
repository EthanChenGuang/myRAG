"""Local, no call, no step: the target metrics of a reranked list at depth 10 and the paired readings.

  python3 screen_score.py --chunks <export in force> --golden <golden> --lists <name>=<run file> ... \
      --reference <name> [--h2] [--out <json>]

A run file holds one line per item: {"item": id, "ids": [chunk ids, best first], ...} (rerank.py, h2_local.py).
Metrics (gates, "Target metrics after rerank"): recall_at_10 by the H1 evidence rule; mrr_at_10, 1 / rank of the
first chunk that holds an evidence span, 0 beyond 10; doc_at_1, 1 when the first chunk belongs to an evidence
document. Readings against --reference: paired bootstrap, 10000 resamples, seed 20261128.
--h2 also prints the recall@10 difference to the reference with its interval, as the H2 line takes it.
Prints numbers only.
"""
import argparse, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mem_common as mc


def metrics(ranked, gold, gold_docs, docs_of):
    r10, mrr, d1 = [], [], []
    for lst, g, gd in zip(ranked, gold, gold_docs):
        top = lst[:10]
        r10.append(sum(1 for s in g if s & set(top)) / len(g))
        rank = next((k + 1 for k, c in enumerate(top) if any(c in s for s in g)), None)
        mrr.append(1.0 / rank if rank else 0.0)
        d1.append(1.0 if lst and docs_of[lst[0]] in gd else 0.0)
    return {"recall_at_10": np.array(r10), "mrr_at_10": np.array(mrr), "doc_at_1": np.array(d1)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chunks", required=True); ap.add_argument("--golden", required=True)
    ap.add_argument("--lists", nargs="+", required=True); ap.add_argument("--reference", required=True)
    ap.add_argument("--h2", action="store_true"); ap.add_argument("--out")
    a = ap.parse_args()
    chunks = mc.load_chunks(a.chunks, with_embedding=False)
    index = {cid: i for i, cid in enumerate(chunks["ids"])}
    items = mc.load_items(a.golden)
    gold = mc.gold_sets(items, chunks)
    gold_docs = [{s.get("document_id") for s in it["gold_evidence"]} for it in items]
    docs_of = chunks["docs"]
    res = {}
    for spec in a.lists:
        name, path = spec.split("=", 1)
        rows = {json.loads(l)["item"]: json.loads(l)["ids"] for l in open(path)}
        missing = [it["id"] for it in items if it["id"] not in rows]
        if missing:
            sys.exit(f"{name}: {len(missing)} items without a list")
        ranked = [[index[c] for c in rows[it["id"]]] for it in items]
        res[name] = metrics(ranked, gold, gold_docs, docs_of)
    ref = res[a.reference]
    table = []
    for name, m in res.items():
        entry = {"label": name, **{k: round(float(v.mean()), 3) for k, v in m.items()}}
        line = " ".join(f"{k}={v.mean():.3f}" for k, v in m.items())
        if name != a.reference:
            parts = []
            for k in ("recall_at_10", "mrr_at_10", "doc_at_1"):
                diff, lo, hi, reading = mc.paired_reading(m[k], ref[k])
                entry[f"diff_{k}"] = round(diff, 3); entry[f"ci95_{k}"] = [round(lo, 3), round(hi, 3)]
                parts.append(f"{k} {reading}")
            line += f" vs {a.reference} " + " ".join(parts)
            if a.h2:
                diff, lo, hi, _ = mc.paired_reading(m["recall_at_10"], ref["recall_at_10"])
                print(f"H2 {name}: recall@10 difference to hosted {diff:+.3f} [{lo:+.3f}, {hi:+.3f}]")
        table.append(entry)
        print(f"{name}: {line}")
    if a.out:
        json.dump({"lists": table, "items": len(items), "seed": mc.SEED, "resamples": mc.RESAMPLES, "depth": 10}, open(a.out, "w"), indent=1)


if __name__ == "__main__":
    main()
