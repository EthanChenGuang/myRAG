"""Local, no call, no step: rebuild the fused pools of H1 and count the tokens of the rerank requests (cl100k).

  python3 pools.py --chunks <chunks.jsonl> --golden <golden.goldenitem.jsonl> --vdir <dir[,dir2] with default-q.jsonl,
      M10.jsonl, M2.jsonl, M1.jsonl> --out <pools.json> [--labels default,M10,M2,M1]
      [--extra FT=<vectors.jsonl>|<model id>|<query prefix>|<document prefix>] [--keep 100] [--items answerable|no-answer]

--items no-answer (plan 08.1-27, candidates step) builds the pools of the no-answer items of split dev; they have no
evidence, so no recall is computed. --default-q takes one file or several joined by '+'. No option reads a test item.

--extra adds report-only pools (for example the fine-tuned model) from a vector file in the H1 format
({"sha256": sha256(model + "\\0" + prefix + text), "v": [...]} per line). The pools file is private.
Prints counts, recalls and token sums only.
"""
import argparse, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mem_common as mc


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chunks", required=True); ap.add_argument("--golden", required=True)
    ap.add_argument("--vdir", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--labels", default="default,M10,M2,M1"); ap.add_argument("--default-q"); ap.add_argument("--keep", type=int, default=100)
    ap.add_argument("--extra", action="append", default=[])
    ap.add_argument("--items", default="answerable", choices=mc.ITEM_SETS)
    ap.add_argument("--readings", default="", help="prefix for H1-style reading lines, e.g. 'formal H1'")
    a = ap.parse_args()
    chunks = mc.load_chunks(a.chunks)
    items = mc.load_items(a.golden, a.items)
    with_recall = a.items == "answerable"
    questions = [i["question"] for i in items]
    gold = mc.gold_sets(items, chunks)
    lex = mc.bm25_search_all(chunks["texts"], questions)
    pools = {}
    specs = {}
    for label in a.labels.split(","):
        if label == "default":
            q = mc.load_vector_store(a.default_q or os.path.join(a.vdir.split(",")[0], "default-q.jsonl"))
            qv, miss = mc.pick(q, mc.EMBED["default-q"]["model"], questions, "")
            assert miss == 0, "default query vectors missing"
            pools[label] = mc.fused_pools(np.vstack(qv), chunks["emb"], lex, a.keep)
            continue
        specs[label] = ("+".join(os.path.join(d, f"{label}.jsonl") for d in a.vdir.split(",")), mc.EMBED[label]["model"],
                        mc.EMBED[label]["qprefix"], mc.EMBED[label]["dprefix"])
    for e in a.extra:
        label, rest = e.split("=", 1)
        path, model, qp, dp = (rest.split("|") + ["", "", ""])[:4]
        specs[label] = (path, model, qp.replace("\\n", "\n"), dp)
    for label, (path, model, qp, dp) in specs.items():
        store = mc.load_vector_store(path)
        dv, dmiss = mc.pick(store, model, chunks["texts"], dp)
        qv, qmiss = mc.pick(store, model, questions, qp)
        del store
        if dmiss or qmiss:
            print(f"{label}: vectors missing (documents {dmiss}, questions {qmiss}); no pool")
            continue
        pools[label] = mc.fused_pools(np.vstack(qv), np.vstack(dv), lex, a.keep)
    ctok = np.array([mc.ntok(t) for t in chunks["texts"]])
    qtok = np.array([mc.ntok(q) for q in questions])
    print(f"items={len(items)} question tokens={int(qtok.sum())} chunks={len(chunks['texts'])} chunk tokens={int(ctok.sum())}")
    summary = {}
    for label, pl in pools.items():
        k50 = int(sum(qtok[j] * 50 + ctok[pl[j][:50]].sum() for j in range(len(items))))
        if not with_recall:
            summary[label] = {"tokens_k50": k50}
            print(f"pool {label}: items={len(pl)} rerank tokens K50={k50} (no-answer items: no recall)")
            continue
        r50 = mc.evidence_recall(pl, gold, 50).mean(); r100 = mc.evidence_recall(pl, gold, 100).mean()
        k50 = int(sum(qtok[j] * 50 + ctok[pl[j][:50]].sum() for j in range(len(items))))
        k75 = int(sum(qtok[j] * 75 + ctok[pl[j][:75]].sum() for j in range(len(items))))
        summary[label] = {"recall_at_50": round(float(r50), 3), "recall_at_100": round(float(r100), 3),
                          "tokens_k50": k50, "tokens_k75": k75}
        print(f"pool {label}: recall@50={r50:.3f} recall@100={r100:.3f} rerank tokens K50={k50} K75={k75}")
    if a.readings and with_recall and "default" in pools:
        d50 = mc.evidence_recall(pools["default"], gold, 50)
        for label, pl in pools.items():
            if label == "default":
                continue
            diff, lo, hi, reading = mc.paired_reading(mc.evidence_recall(pl, gold, 50), d50)
            summary[label].update(diff_recall_at_50_vs_default=round(diff, 3), ci95_low=round(lo, 3), ci95_high=round(hi, 3), reading=reading)
            print(f"{a.readings} {label}: recall@50={summary[label]['recall_at_50']:.3f} recall@100={summary[label]['recall_at_100']:.3f} "
                  f"vs default {reading} (diff {diff:+.3f} [{lo:+.3f}, {hi:+.3f}])")
    out = {"export_sha256": mc.file_sha256(a.chunks), "golden_sha256": mc.file_sha256(a.golden),
           "items": [i["id"] for i in items], "method": {"rrf_k": mc.K_RRF, "leg_depth": mc.LEG_DEPTH, "keep": a.keep},
           "summary": summary,
           "pools": {label: [[chunks["ids"][i] for i in pl] for pl in plist] for label, plist in pools.items()}}
    json.dump(out, open(a.out, "w"))
    print("pools written (private)")


if __name__ == "__main__":
    main()
