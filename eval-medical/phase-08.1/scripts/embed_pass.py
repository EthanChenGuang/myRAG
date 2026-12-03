"""Embedding passes of label MEMORY with the pre-call spend counter. Run only after the owner started the step.

Step 10 (run=h1-formal): the H1 models with numbers (M10, M2, M1) on the formal export, only texts no vector
exists for (vectors keyed sha256(model + "\\0" + prefix + text), as h1_embed.v2.py keeps them).
  python3 embed_pass.py --mode h1-formal --chunks <formal export> --have <old vector dir> --outdir <new vector dir> \
      --labels M10,M2,M1 [--owner-started D --estimate USD --cap 4.00 --actual-so-far USD --ops <log>] [--dry-count]

Step 7 (run=h3): one pass of the default model over the simulated header text of every chunk of the export in
force: <attribute line of the document>\\n<section path joined by " > ">\\n<chunk text>.
  python3 embed_pass.py --mode h3 --chunks <export in force> --attributes <document_id -> attribute line json> \
      --outdir <dir> --labels default [--default-route openrouter|openai] [--assume-attr-tokens N] [...] [--dry-count]
With --dry-count and no --attributes, --assume-attr-tokens gives a provisional count for the attribute line.

Plan 08.1-27, candidates step 1 (run=cand-embed): the query vectors of the drafted questions of the items --items
selects (split dev only; the no-answer ones for the candidates step), for the default model and M10, only questions no
vector exists for in --have (one or more directories joined by ','; default-q.jsonl and M10.jsonl there). Vectors are
kept as H1 keeps query vectors: sha256(model + "\\0" + query prefix + question), kind "query", M10 with input_type
"query"; they are written to <outdir>/default-q.jsonl and <outdir>/M10.jsonl, so pools.py reads them with --default-q
<old>+<new> and --vdir <old dirs>,<outdir>.
  python3 embed_pass.py --mode questions --golden <golden.goldenitem.jsonl> --items no-answer --have <dir[,dir]> \
      --outdir <dir> --labels default,M10 [--owner-started D --estimate USD --cap 1.50 --actual-so-far USD --ops <log>] \
      [--dry-count]

Counter: each batch is projected as cl100k tokens x 1.3 x unit price and refused when the step would pass
--estimate or the label would pass --cap minus --actual-so-far; spend is booked from provider usage.
Prints counts, tokens and dollars only.
"""
import argparse, json, math, os, sys, time, urllib.error

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mem_common as mc

BATCH = 64


def have_hashes(path):
    out = set()
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            for line in f:
                out.add(json.loads(line)["sha256"])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", required=True, choices=["h1-formal", "h3", "questions"])
    ap.add_argument("--chunks"); ap.add_argument("--outdir", required=True)
    ap.add_argument("--golden"); ap.add_argument("--items", default="answerable", choices=mc.ITEM_SETS)
    ap.add_argument("--labels", required=True); ap.add_argument("--have", default="")
    ap.add_argument("--attributes"); ap.add_argument("--assume-attr-tokens", type=int, default=0)
    ap.add_argument("--default-route", default="openrouter", choices=["openrouter", "openai"])
    ap.add_argument("--owner-started"); ap.add_argument("--estimate", type=float); ap.add_argument("--cap", type=float, default=4.00)
    ap.add_argument("--actual-so-far", type=float); ap.add_argument("--ops"); ap.add_argument("--dry-count", action="store_true")
    a = ap.parse_args()
    if a.mode == "questions":
        if not a.golden:
            sys.exit("refused: the questions mode needs --golden")
        return questions_pass(a)
    if not a.chunks:
        sys.exit("refused: this mode needs --chunks")
    chunks = mc.load_chunks(a.chunks, with_embedding=False)
    attrs = json.load(open(a.attributes)) if a.attributes else None
    jobs = {}
    total_cost = 0.0
    for label in a.labels.split(","):
        spec = mc.EMBED["default-q" if label == "default" else label]
        if a.mode == "h1-formal":
            texts = [spec["dprefix"] + t for t in chunks["texts"]]
            known = have_hashes(os.path.join(a.have, f"{label}.jsonl")) | have_hashes(os.path.join(a.outdir, f"{label}.jsonl"))
            texts = [t for t in dict.fromkeys(texts) if mc.sha_text(spec["model"], t) not in known]
            tokens = sum(mc.ntok(t) for t in texts)
        else:
            texts, tokens = [], 0
            for d, p, t in zip(chunks["docs"], chunks["paths"], chunks["texts"]):
                head = " > ".join(p)
                if attrs is not None:
                    s = f"{attrs.get(d, '')}\n{head}\n{t}"
                    texts.append(s); tokens += mc.ntok(s)
                else:
                    tokens += mc.ntok(f"\n{head}\n{t}") + a.assume_attr_tokens
        jobs[label] = (spec, texts)
        cost = tokens * spec["price"] / 1e6
        total_cost += cost
        print(f"{label}: texts to send={len(texts) if (a.mode == 'h1-formal' or attrs is not None) else len(chunks['texts'])} tokens={tokens} raw ${cost:.4f} rows {spec['rows']}")
    est = math.ceil(total_cost * mc.MARGIN * 100) / 100
    print(f"estimate with 30% rounded up to the cent: ${est:.2f}; price read {mc.PRICE_READ} "
          f"{'within' if mc.price_age_ok() else 'OLDER THAN'} seven days")
    if a.dry_count:
        return
    if not (a.owner_started and a.estimate is not None and a.actual_so_far is not None and a.ops):
        sys.exit("refused: --owner-started, --estimate, --actual-so-far and --ops are required to send")
    if a.mode == "h3" and attrs is None:
        sys.exit("refused: the h3 pass needs --attributes")
    mc.check_date(a.owner_started)
    os.makedirs(a.outdir, exist_ok=True)
    step = "10" if a.mode == "h1-formal" else "7"
    counter = mc.SpendCounter(a.estimate, a.cap, a.actual_so_far, os.path.join(a.outdir, f"spend-step{step}.jsonl"))
    log = open(a.ops, "a", encoding="utf-8")
    for label, (spec, texts) in jobs.items():
        store_path = os.path.join(a.outdir, f"{label}{'-h3' if a.mode == 'h3' else ''}.jsonl")
        done = have_hashes(store_path)
        todo = [t for t in texts if mc.sha_text(spec["model"], t) not in done]
        with open(store_path, "a", encoding="utf-8") as store:
            for i in range(0, len(todo), BATCH):
                batch = todo[i:i + BATCH]
                projected = sum(mc.ntok(t) for t in batch) * mc.MARGIN * spec["price"] / 1e6
                counter.allow(projected)
                url, body = spec["url"], {"model": spec["model"], "input": batch}
                if label == "default" and a.default_route == "openai":
                    url, body = "https://api.openai.com/v1/embeddings", {"model": "text-embedding-3-small", "input": batch}
                if spec.get("dims"):
                    body["dimensions"] = spec["dims"]
                if label == "M10":
                    body["input_type"] = "document"
                for attempt in range(4):
                    try:
                        out, secs = mc.post_json(url, body, timeout=180)
                        break
                    except urllib.error.HTTPError as e:
                        if e.code in (429, 500, 502, 503, 504) and attempt < 3:
                            time.sleep(5 * (attempt + 1)); continue
                        log.write(f"| {mc.utc_now()} | POST | {url} model {body['model']} ({len(batch)} texts, rows {spec['rows']}) | model call | refused | {e.code} |\n")
                        raise SystemExit(f"stopped: HTTP {e.code} on {label}")
                u = out.get("usage") or {}
                used = u.get("total_tokens") or u.get("prompt_tokens") or int(projected / spec["price"] * 1e6)
                counter.book(used * spec["price"] / 1e6, label=label, texts=len(batch), tokens=used, ms=round(secs * 1000, 1))
                data = sorted(out["data"], key=lambda d: d["index"])
                for t, d in zip(batch, data):
                    store.write(json.dumps({"sha256": mc.sha_text(spec["model"], t), "kind": "document",
                                            "v": np.asarray(d["embedding"], dtype=np.float32).round(6).tolist()}) + "\n")
                store.flush()
                log.write(f"| {mc.utc_now()} | POST | {url} model {body['model']} ({len(batch)} texts, rows {spec['rows']}) | model call | tokens {used} | 200 |\n")
                log.flush()
        print(f"{label}: sent {len(todo)} texts; spend so far ${counter.spent:.4f}")
    print(f"step {step} spend (provider usage x unit price): ${counter.spent:.4f}")


QUESTION_STORE = {"default": "default-q", "M10": "M10"}


def questions_pass(a):
    items = mc.load_items(a.golden, a.items)
    jobs, total_cost = {}, 0.0
    for label in a.labels.split(","):
        if label not in QUESTION_STORE:
            sys.exit(f"refused: the questions mode embeds with {', '.join(QUESTION_STORE)} only")
        spec = mc.EMBED["default-q" if label == "default" else label]
        store = QUESTION_STORE[label] + ".jsonl"
        known = set()
        for d in [x for x in a.have.split(",") if x] + [a.outdir]:
            known |= have_hashes(os.path.join(d, store))
        texts = [t for t in dict.fromkeys(spec["qprefix"] + i["question"] for i in items) if mc.sha_text(spec["model"], t) not in known]
        tokens = sum(mc.ntok(t) for t in texts)
        cost = tokens * spec["price"] / 1e6
        total_cost += cost
        jobs[label] = (spec, texts, store)
        print(f"{label}: items={len(items)} ({a.items}) questions to send={len(texts)} tokens={tokens} raw ${cost:.6f} rows {spec['rows']}")
    est = math.ceil(total_cost * mc.MARGIN * 100) / 100
    print(f"estimate with 30% rounded up to the cent: ${est:.2f}; price read {mc.PRICE_READ} "
          f"{'within' if mc.price_age_ok() else 'OLDER THAN'} seven days")
    if a.dry_count:
        return
    if not (a.owner_started and a.estimate is not None and a.actual_so_far is not None and a.ops):
        sys.exit("refused: --owner-started, --estimate, --actual-so-far and --ops are required to send")
    mc.check_date(a.owner_started)
    os.makedirs(a.outdir, exist_ok=True)
    counter = mc.SpendCounter(a.estimate, a.cap, a.actual_so_far, os.path.join(a.outdir, "spend-cand-embed.jsonl"))
    log = open(a.ops, "a", encoding="utf-8")
    for label, (spec, texts, store) in jobs.items():
        store_path = os.path.join(a.outdir, store)
        done = have_hashes(store_path)
        todo = [t for t in texts if mc.sha_text(spec["model"], t) not in done]
        with open(store_path, "a", encoding="utf-8") as fh:
            for i in range(0, len(todo), BATCH):
                batch = todo[i:i + BATCH]
                projected = sum(mc.ntok(t) for t in batch) * mc.MARGIN * spec["price"] / 1e6
                counter.allow(projected)
                body = {"model": spec["model"], "input": batch}
                if label == "M10":
                    body["input_type"] = "query"
                for attempt in range(4):
                    try:
                        out, secs = mc.post_json(spec["url"], body, timeout=180)
                        break
                    except urllib.error.HTTPError as e:
                        if e.code in (429, 500, 502, 503, 504) and attempt < 3:
                            time.sleep(5 * (attempt + 1)); continue
                        log.write(f"| {mc.utc_now()} | POST | {spec['url']} model {body['model']} ({len(batch)} questions, rows {spec['rows']}, run cand-embed) | model call | refused | {e.code} |\n")
                        raise SystemExit(f"stopped: HTTP {e.code} on {label}")
                u = out.get("usage") or {}
                used = u.get("total_tokens") or u.get("prompt_tokens") or int(projected / spec["price"] * 1e6)
                counter.book(used * spec["price"] / 1e6, label=label, texts=len(batch), tokens=used, ms=round(secs * 1000, 1))
                data = sorted(out["data"], key=lambda d: d["index"])
                for t, d in zip(batch, data):
                    fh.write(json.dumps({"sha256": mc.sha_text(spec["model"], t), "kind": "query",
                                         "v": np.asarray(d["embedding"], dtype=np.float32).round(6).tolist()}) + "\n")
                fh.flush()
                log.write(f"| {mc.utc_now()} | POST | {spec['url']} model {body['model']} ({len(batch)} questions, rows {spec['rows']}, run cand-embed) | model call | tokens {used} | 200 |\n")
                log.flush()
        print(f"{label}: sent {len(todo)} questions; spend so far ${counter.spent:.6f}")
    print(f"step 1 spend (provider usage x unit price): ${counter.spent:.6f}")


if __name__ == "__main__":
    main()
