"""MEMORY step 12 (run=screen-latency): query-embedding latency of each screen candidate with numbers.
Run only after the owner started the step, and not while a measured run of plan 08.1-09 is in flight.

  python3 latency.py --owner-started <YYYY-MM-DD> --labels default,M10[,M2] --golden <golden> \
      --estimate <USD> --cap <USD> --actual-so-far <USD> --outdir <private dir> --ops <operations log> \
      [--default-route openrouter|openai] [--dry-count]

Per candidate: five requests that are not counted, then one request per answerable question, one question per
request, one after the other, each timed. Hosts: default model row E3 (with --default-route openrouter the request
goes through the router, row E4, and the printed host says so), M10 row E1 (api.voyageai.com), M2 row E5
(api.deepinfra.com). p50 and p95 by nearest rank over the counted requests, whole milliseconds.
Pre-call spend counter as in rerank.py. Prints numbers only.
"""
import argparse, json, math, os, sys, time, urllib.error

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mem_common as mc

OPENAI_URL = "https://api.openai.com/v1/embeddings"
WARMUP = 5


def body_for(label, spec, text, route):
    if label == "default" and route == "openai":
        return OPENAI_URL, {"model": "text-embedding-3-small", "input": [text]}, "E3"
    b = {"model": spec["model"], "input": [text]}
    if spec.get("dims"):
        b["dimensions"] = spec["dims"]
    if label == "M10":
        b["input_type"] = "query"
    host = {"default": "E4 (router to E3)", "M10": "E1", "M2": "E5"}[label]
    return spec["url"], b, host


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--labels", required=True); ap.add_argument("--golden", required=True)
    ap.add_argument("--outdir", required=True); ap.add_argument("--ops", required=True)
    ap.add_argument("--owner-started"); ap.add_argument("--estimate", type=float); ap.add_argument("--cap", type=float, default=4.00)
    ap.add_argument("--actual-so-far", type=float); ap.add_argument("--default-route", default="openrouter", choices=["openrouter", "openai"])
    ap.add_argument("--dry-count", action="store_true")
    a = ap.parse_args()
    items = mc.load_items(a.golden)
    qs = [i["question"] for i in items]
    labels = a.labels.split(",")
    total = 0.0
    for label in labels:
        spec = mc.EMBED["default-q" if label == "default" else label]
        toks = sum(mc.ntok(spec["qprefix"] + q) for q in qs + qs[:WARMUP])
        total += toks * spec["price"] / 1e6
        print(f"{label}: requests={len(qs) + WARMUP} tokens={toks}")
    est = math.ceil(total * mc.MARGIN * 100) / 100
    print(f"estimate with 30% rounded up to the cent: ${est:.2f} (raw ${total:.5f})")
    if a.dry_count:
        return
    if not (a.owner_started and a.estimate is not None and a.actual_so_far is not None):
        sys.exit("refused: --owner-started, --estimate and --actual-so-far are required to send")
    mc.check_date(a.owner_started)
    os.makedirs(a.outdir, exist_ok=True)
    counter = mc.SpendCounter(a.estimate, a.cap, a.actual_so_far, os.path.join(a.outdir, "spend-step12.jsonl"))
    log = open(a.ops, "a", encoding="utf-8")
    for label in labels:
        spec = mc.EMBED["default-q" if label == "default" else label]
        times = []
        for n, q in enumerate(qs[:WARMUP] + qs):
            text = spec["qprefix"] + q
            projected = mc.ntok(text) * mc.MARGIN * spec["price"] / 1e6
            counter.allow(projected)
            url, body, host = body_for(label, spec, text, a.default_route)
            try:
                out, secs = mc.post_json(url, body, timeout=60)
            except urllib.error.HTTPError as e:
                log.write(f"| {mc.utc_now()} | POST | {url} model {body['model']} (latency, row {host}) | model call | refused | {e.code} |\n")
                raise SystemExit(f"stopped: HTTP {e.code} on {label}")
            usage = (out.get("usage") or {}).get("total_tokens") or (out.get("usage") or {}).get("prompt_tokens") or int(projected / spec["price"] * 1e6)
            counter.book(usage * spec["price"] / 1e6, label=label, warmup=n < WARMUP, ms=round(secs * 1000, 1))
            if n >= WARMUP:
                times.append(secs * 1000)
            log.write(f"| {mc.utc_now()} | POST | {url} model {body['model']} (latency{', warm-up' if n < WARMUP else ''}, row {host}) | model call | tokens {usage} | 200 |\n")
        log.flush()
        json.dump({"label": label, "host": host, "ms": times}, open(os.path.join(a.outdir, f"latency-{label}.json"), "w"))
        print(f"screen latency {label}: p50 {round(mc.nearest_rank(times, 50))} ms p95 {round(mc.nearest_rank(times, 95))} ms calls={len(times)} host={host}")
    print(f"step 12 spend: ${counter.spent:.4f}")


if __name__ == "__main__":
    main()
