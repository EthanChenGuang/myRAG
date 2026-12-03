"""Hosted rerank requests of label MEMORY (licence row M11, egress row E1). Run only after the owner started the step.

  python3 rerank.py --step <11|13|14|5> --run <screen-rerank|backbone-lite|backbone-k75|h2-hosted> \
      --owner-started <YYYY-MM-DD> --model <rerank-3|rerank-3-lite> --depth <50|75> --labels default[,M10[,M2]] \
      [--extra-pools M1,FT --allow-extra-pools] --pools <pools.json> --chunks <chunks.jsonl> --golden <golden> \
      --estimate <USD> --cap <USD> --actual-so-far <USD> --outdir <private dir> --ops <operations log> [--dry-count]
      [--items answerable|no-answer]

--items no-answer (plan 08.1-27, candidates step) reads the no-answer items of split dev instead of the answerable ones;
the pools file must have been built with the same option. No option reads an item labelled test.

One request per question and pool: the question and the first <depth> chunk texts of the pool, in pool order.
Pools are sent in the order given; with the registered order default, M10, M2 a cap refusal leaves M2 out first.
Pre-call spend counter: each request is projected as cl100k(question) x depth + cl100k(chunks), x 1.3, x unit price,
and refused when the step would pass --estimate or the label would pass --cap minus --actual-so-far. Spend is booked
from the provider's reported tokens. Already answered (item, pool) pairs are skipped, so a rerun sends nothing twice.
--extra-pools (report-only pools such as M1 or a fine-tuned model) is refused unless --allow-extra-pools is given:
those pools are not registered for step 11 until a gates paragraph adds them.
--dry-count counts the tokens and prints the estimate; it sends nothing.
Prints counts, milliseconds, tokens and dollars only.
"""
import argparse, json, math, os, sys, time, urllib.error

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mem_common as mc


def main():
    ap = argparse.ArgumentParser()
    for name in ("--step", "--run", "--model", "--labels", "--pools", "--chunks", "--golden", "--outdir", "--ops"):
        ap.add_argument(name, required=True)
    ap.add_argument("--owner-started"); ap.add_argument("--depth", type=int, required=True)
    ap.add_argument("--extra-pools", default=""); ap.add_argument("--allow-extra-pools", action="store_true")
    ap.add_argument("--estimate", type=float); ap.add_argument("--cap", type=float, default=4.00)
    ap.add_argument("--actual-so-far", type=float); ap.add_argument("--dry-count", action="store_true")
    ap.add_argument("--items", default="answerable", choices=mc.ITEM_SETS)
    a = ap.parse_args()
    labels = a.labels.split(",") + [x for x in a.extra_pools.split(",") if x]
    if a.extra_pools and not a.allow_extra_pools:
        sys.exit("refused: extra pools need --allow-extra-pools (report-only, not registered for this step)")
    price = mc.RERANK[a.model]
    pools = json.load(open(a.pools))
    chunks = mc.load_chunks(a.chunks, with_embedding=False)
    if pools["export_sha256"] != mc.file_sha256(a.chunks):
        sys.exit("refused: the pools were built on another export")
    text = dict(zip(chunks["ids"], chunks["texts"]))
    items = mc.load_items(a.golden, a.items)
    assert [i["id"] for i in items] == pools["items"], "items differ from the pools file"
    ctok = {}

    def tok(cid):
        if cid not in ctok:
            ctok[cid] = mc.ntok(text[cid])
        return ctok[cid]
    plan = []
    for label in labels:
        for j, it in enumerate(items):
            ids = pools["pools"][label][j][:a.depth]
            local = mc.ntok(it["question"]) * len(ids) + sum(tok(c) for c in ids)
            plan.append((label, it, ids, local))
    total = sum(p[3] for p in plan)
    est = math.ceil(total * mc.MARGIN * price / 1e6 * 100) / 100
    print(f"requests={len(plan)} chunks sent={sum(len(p[2]) for p in plan)} local tokens={total} "
          f"estimate with 30% = ${est:.2f} (raw ${total * price / 1e6:.4f}); price read {mc.PRICE_READ} "
          f"{'within' if mc.price_age_ok() else 'OLDER THAN'} seven days")
    if a.dry_count:
        return
    if not (a.owner_started and a.estimate is not None and a.actual_so_far is not None):
        sys.exit("refused: --owner-started, --estimate and --actual-so-far are required to send")
    mc.check_date(a.owner_started)
    os.makedirs(a.outdir, exist_ok=True)
    counter = mc.SpendCounter(a.estimate, a.cap, a.actual_so_far, os.path.join(a.outdir, f"spend-step{a.step}.jsonl"))
    done = {}
    for label in labels:
        path = os.path.join(a.outdir, f"{a.run}-{label}.jsonl")
        done[label] = {json.loads(l)["item"] for l in open(path)} if os.path.exists(path) else set()
    log = open(a.ops, "a", encoding="utf-8")
    for label, it, ids, local in plan:
        if it["id"] in done[label]:
            continue
        projected = local * mc.MARGIN * price / 1e6
        counter.allow(projected)
        body = {"query": it["question"], "documents": [text[c] for c in ids], "model": a.model, "truncation": True}
        for attempt in range(4):
            try:
                out, secs = mc.post_json(mc.RERANK_URL, body)
                status = 200
                break
            except urllib.error.HTTPError as e:
                status = e.code
                if e.code in (429, 500, 502, 503, 504) and attempt < 3:
                    time.sleep(5 * (attempt + 1)); counter.allow(projected); continue
                log.write(f"| {mc.utc_now()} | POST | api.voyageai.com/v1/rerank model {a.model} (pool {label}, {len(ids)} documents, row e1, run {a.run}) | model call | refused | {status} |\n")
                raise SystemExit(f"stopped: HTTP {e.code} on pool {label}")
        used = (out.get("usage") or {}).get("total_tokens") or int(local * mc.MARGIN)
        usd = used * price / 1e6
        counter.book(usd, item=it["id"], label=label, tokens=used)
        ranked = sorted(out["data"], key=lambda d: -d["relevance_score"])
        with open(os.path.join(a.outdir, f"{a.run}-{label}.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps({"item": it["id"], "ids": [ids[d["index"]] for d in ranked],
                                "scores": [round(d["relevance_score"], 6) for d in ranked],
                                "ms": round(secs * 1000, 1), "tokens": used}) + "\n")
        log.write(f"| {mc.utc_now()} | POST | api.voyageai.com/v1/rerank model {a.model} (pool {label}, {len(ids)} documents, row e1, run {a.run}) | model call | tokens {used} | {status} |\n")
        log.flush()
    for label in labels:
        rows = [json.loads(l) for l in open(os.path.join(a.outdir, f"{a.run}-{label}.jsonl"))]
        ms = [r["ms"] for r in rows]
        print(f"{label}: calls={len(rows)} p50 {round(mc.nearest_rank(ms, 50))} ms p95 {round(mc.nearest_rank(ms, 95))} ms "
              f"tokens per question={round(sum(r['tokens'] for r in rows) / len(rows))}")
    print(f"step {a.step} spend (provider tokens x unit price): ${counter.spent:.4f}")


if __name__ == "__main__":
    main()
