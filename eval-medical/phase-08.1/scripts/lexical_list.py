"""Plan 08.1-27, amendment paragraph 40 (local, no call, no step): the local BM25 ranking of the definition "Candidate
passages", as a run file the review tool reads with `prepare --lexical`.

  python3 lexical_list.py --chunks <export in force> --golden <golden.goldenitem.jsonl> --out <lexical.jsonl> [--depth 50]
      [--items answerable|no-answer]

The ranking is the lexical leg of `pools.py` (`mem_common.bm25_search_all`: BM25 k1 1.2, b 0.75 over the export's chunk
texts), for the items `mem_common.load_items` reads (golden v1, split dev, answerable); no item labelled test is read.
Rows: {"item": <id>, "ids": [<chunk ids, best first>]}. The file is private. Prints counts and a hash only.
"""
import argparse, hashlib, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mem_common as mc


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chunks", required=True); ap.add_argument("--golden", required=True)
    ap.add_argument("--out", required=True); ap.add_argument("--depth", type=int, default=50)
    ap.add_argument("--items", default="answerable", choices=mc.ITEM_SETS)
    a = ap.parse_args()
    chunks = mc.load_chunks(a.chunks, with_embedding=False)
    items = mc.load_items(a.golden, a.items)
    lex = mc.bm25_search_all(chunks["texts"], [i["question"] for i in items], depth=a.depth)
    with open(a.out, "w", encoding="utf-8") as fh:
        for it, ranked in zip(items, lex):
            fh.write(json.dumps({"item": it["id"], "ids": [chunks["ids"][int(i)] for i in ranked]}) + "\n")
    digest = hashlib.sha256(open(a.out, "rb").read()).hexdigest()
    print(f"lexical list: items={len(items)} depth={a.depth} chunks={len(chunks['ids'])} sha256 {digest}")


if __name__ == "__main__":
    main()
