import json, ssl, urllib.request, math, re, glob, os, sys, collections
ROOT = sys.argv[1]
items = [json.loads(l) for l in open(f"{ROOT}/eval/fixtures/golden.jsonl")]
tt = {e["question"]: {t["language"]: t["text"] for t in e["translations"]} for e in json.load(open(f"{ROOT}/eval/fixtures/translation-table.json"))["entries"]}
docs = {os.path.basename(p): open(p).read() for p in glob.glob(f"{ROOT}/eval/fixtures/corpus/*/*.md")}
def section(doc, quote):
    parts = re.split(r"(?m)^(?=#{1,6} )", doc)
    for p in parts:
        if quote in p: return p.strip()[:2000]
    return None
rows = []
for it in items:
    if not it["answerable"] or it["conversation"] or not it["gold_evidence"]: continue
    g = it["gold_evidence"][0]
    d = docs.get(g["document"]); sec = section(d, g["quote"]) if d else None
    if not sec: continue
    ev = it["evidence_language"] or it["language"]
    tr = tt.get(it["question"], {}).get(ev) if ev != it["language"] else None
    rows.append({"id": it["id"], "q": it["language"], "ev": ev, "question": it["question"], "section": sec, "translated": tr})
texts = list(dict.fromkeys([r["question"] for r in rows] + [r["section"] for r in rows] + [r["translated"] for r in rows if r["translated"]]))
ctx = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt")
vec, usage = {}, 0
for i in range(0, len(texts), 200):
    batch = texts[i:i+200]
    req = urllib.request.Request("https://openrouter.ai/api/v1/embeddings", data=json.dumps({"model": "openai/text-embedding-3-small", "input": batch}).encode(), headers={"Content-Type": "application/json", "Authorization": "Bearer sk-dummy"})
    resp = json.load(urllib.request.urlopen(req, context=ctx, timeout=120))
    usage += resp["usage"]["cost"]
    for t, d in zip(batch, resp["data"]): vec[t] = d["embedding"]
def cos(a, b): return sum(x*y for x, y in zip(a, b)) / math.sqrt(sum(x*x for x in a) * sum(y*y for y in b))
by = collections.defaultdict(list); byt = collections.defaultdict(list)
for r in rows:
    r["cos"] = cos(vec[r["question"]], vec[r["section"]])
    by[(r["q"], r["ev"])].append(r["cos"])
    if r["translated"]:
        r["cos_tr"] = cos(vec[r["translated"]], vec[r["section"]]); byt[(r["q"], r["ev"])].append(max(r["cos"], r["cos_tr"]))
def med(v): v = sorted(v); return v[len(v)//2]
print("cost_usd", round(usage, 6), "rows", len(rows))
print("%-8s %4s %7s %7s %7s %9s | %s" % ("q->ev", "n", "median", "max", "p90", ">0.65", "translated-variant max: n median >0.65"))
for k in sorted(by):
    v = by[k]; s = sorted(v); t = byt.get(k, [])
    print("%-8s %4d %7.3f %7.3f %7.3f %4d/%-4d | %s" % (f"{k[0]}->{k[1]}", len(v), med(v), max(v), s[int(len(s)*0.9)], sum(x > 0.65 for x in v), len(v),
          f"{len(t)} {med(t):.3f} {sum(x>0.65 for x in t)}/{len(t)}" if t else "-"))
json.dump([{k: r[k] for k in ("id", "q", "ev", "cos") } | ({"cos_tr": r["cos_tr"]} if "cos_tr" in r else {}) for r in rows], open("golden-cosines.json", "w"), indent=0)
