"""Local, no call, no step: H3 (header simulation, G08-4) and H4 (dictionary simulation, G08-5) on the export in force.

  python3 h3h4_score.py --chunks <export in force> --golden <golden> --default-q <default-q.jsonl> \
      [--h3-attributes <json> --h3-vectors <default-h3.jsonl>] [--h4-dictionary <json>] --out <json>

Baseline: the default fused pool of G08-1 (BM25 of the chunk text, stored default vectors, RRF k 60, 200 per leg).
H3: BM25 and dense legs both on the simulated text (attribute line, section path, chunk text), as the attribute
header enters the chunk's lexical and embedding text; query vectors unchanged. H4: the BM25 query expanded with the
dictionary under the application's caps (8 matches, 24 added tokens, one hop), dense leg unchanged.
Reading on recall@10 of the fused pool, paired bootstrap 10000 resamples, seed 20261128. The H4 no-answer count reads
the lexical leg's top 10 (the no-answer questions have no stored query vector and H4 makes no call): an item counts
when a chunk in the expanded lexical top 10 is not in the unexpanded lexical top 10. Prints numbers only.
"""
import argparse, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mem_common as mc

MAX_MATCHES, MAX_ADDED = 8, 24


def expand(query, entries):
    qw = mc.words(query)
    added, matches = [], 0
    for e in entries:
        hit = any(v and any(qw[i:i + len(v)] == v for i in range(len(qw) - len(v) + 1)) for v in e["vw"])
        if not hit:
            continue
        matches += 1
        for w in e["cw"]:
            if len(added) < MAX_ADDED and w not in qw and w not in added:
                added.append(w)
        if matches >= MAX_MATCHES:
            break
    return (query + " " + " ".join(added)) if added else query, len(added)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chunks", required=True); ap.add_argument("--golden", required=True)
    ap.add_argument("--default-q", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--h3-attributes"); ap.add_argument("--h3-vectors"); ap.add_argument("--h4-dictionary")
    a = ap.parse_args()
    chunks = mc.load_chunks(a.chunks)
    items = mc.load_items(a.golden)
    qs = [i["question"] for i in items]
    gold = mc.gold_sets(items, chunks)
    store = mc.load_vector_store(a.default_q)
    qv, miss = mc.pick(store, mc.EMBED["default-q"]["model"], qs, "")
    assert miss == 0
    qv = np.vstack(qv)
    search = mc.bm25_index(chunks["texts"])
    lex = [search(q) for q in qs]
    base = mc.fused_pools(qv, chunks["emb"], lex, 50)
    b10 = mc.evidence_recall(base, gold, 10)
    out = {"baseline": {"recall_at_10": round(float(b10.mean()), 3)}, "items": len(items), "seed": mc.SEED, "resamples": mc.RESAMPLES}
    print(f"baseline recall@10={b10.mean():.3f}")
    if a.h3_attributes and a.h3_vectors:
        attrs = json.load(open(a.h3_attributes))
        sim = [f"{attrs.get(d, '')}\n{' > '.join(p)}\n{t}" for d, p, t in zip(chunks["docs"], chunks["paths"], chunks["texts"])]
        hv = mc.load_vector_store(a.h3_vectors)
        dv, dmiss = mc.pick(hv, mc.EMBED["default-q"]["model"], sim, "")
        if dmiss:
            sys.exit(f"h3: {dmiss} simulated texts without a vector")
        pools = mc.fused_pools(qv, np.vstack(dv), mc.bm25_search_all(sim, qs), 50)
        r10 = mc.evidence_recall(pools, gold, 10)
        diff, lo, hi, reading = mc.paired_reading(r10, b10)
        out["h3"] = {"recall_at_10": round(float(r10.mean()), 3), "baseline_recall_at_10": round(float(b10.mean()), 3),
                     "diff": round(diff, 3), "ci95_low": round(lo, 3), "ci95_high": round(hi, 3), "reading": reading,
                     "texts": len(sim)}
        print(f"header simulation: {reading} (recall@10 {r10.mean():.3f} vs {b10.mean():.3f}, diff {diff:+.3f} [{lo:+.3f}, {hi:+.3f}])")
    if a.h4_dictionary:
        entries = json.load(open(a.h4_dictionary))
        for e in entries:
            e["vw"] = [mc.words(v) for v in e["variants"]]
            e["cw"] = mc.words(e["canonical"])
        exp = [expand(q, entries) for q in qs]
        lex_x = [search(q) for q, _ in exp]
        pools = mc.fused_pools(qv, chunks["emb"], lex_x, 50)
        r10 = mc.evidence_recall(pools, gold, 10)
        diff, lo, hi, reading = mc.paired_reading(r10, b10)
        expanded = sum(1 for _, n in exp if n)
        allit = [json.loads(l) for l in open(a.golden, encoding="utf-8")]
        na = [i["question"] for i in allit if i["split"] == "dev" and not i["answerable"]]
        na_exp = [expand(q, entries) for q in na]
        l0 = [search(q, 10) for q in na]
        l1 = [search(q, 10) for q, _ in na_exp]
        hits = sum(1 for x, y in zip(l0, l1) if set(map(int, y)) - set(map(int, x)))
        out["h4"] = {"recall_at_10": round(float(r10.mean()), 3), "baseline_recall_at_10": round(float(b10.mean()), 3),
                     "diff": round(diff, 3), "ci95_low": round(lo, 3), "ci95_high": round(hi, 3), "reading": reading,
                     "answerable_items_expanded": expanded, "no_answer_items": len(na),
                     "no_answer_items_expanded": sum(1 for _, n in na_exp if n), "no_answer_expansion_only_top10": hits,
                     "entries": len(entries), "caps": {"matches": MAX_MATCHES, "added_tokens": MAX_ADDED, "hops": 1}}
        print(f"dictionary simulation: {reading} (recall@10 {r10.mean():.3f} vs {b10.mean():.3f}, diff {diff:+.3f} [{lo:+.3f}, {hi:+.3f}]); "
              f"answerable items expanded {expanded}; no-answer items with a top-10 expansion-only hit: {hits} of {len(na)}")
    json.dump(out, open(a.out, "w"), indent=1)


if __name__ == "__main__":
    main()
