"""Plan 08.1-30: search health, dense and lexical counts from a run directory's traces (numbers only).

Usage: python3 -I s30_health.py <run dir> <expected items>
"""
import json
import math
import pathlib
import sys

d = pathlib.Path(sys.argv[1])
expected = int(sys.argv[2])
traces = [json.loads(l) for l in (d / "traces.jsonl").read_text().splitlines() if l.strip()]
def pct(xs, p):
    xs = sorted(xs)
    return xs[max(0, math.ceil(p / 100 * len(xs)) - 1)] if xs else None
errs = sum(1 for t in traces if any(v == "error" for v in t["stage_status"].values()))
errs += expected - len(traces)
tos = sum(1 for t in traces if t["stage_status"].get("search") == "error" and "timeout" in json.dumps(t.get("refusal_reason") or "").lower())
ok = [t for t in traces if t["stage_status"].get("search") == "ok"]
lat = [t["stage_latency_ms"]["search"] for t in ok]
dense = [t["stage_counts"].get("search", {}).get("dense", 0) for t in ok]
lex = [t["stage_counts"].get("search", {}).get("lexical", 0) for t in ok]
rr = sum(1 for t in ok if t["stage_status"].get("rerank") == "ok")
print(f"requests={expected} errors={errs} timeouts={tos} search_p50={pct(lat,50)} search_p95={pct(lat,95)}")
print(f"dense: limit=75 median={pct(dense,50)} p10={pct(dense,10)} min={min(dense)} below_limit={sum(1 for x in dense if x<75)} of {len(dense)}")
print(f"lexical: limit=75 median={pct(lex,50)} p10={pct(lex,10)} min={min(lex)} zero={sum(1 for x in lex if x==0)} of {len(lex)}")
print(f"lexical served={sum(1 for x in lex if x>0)} of {len(ok)}; rerank ok={rr} of {len(ok)}")
print("statuses", sorted({s for t in traces for s in t['stage_status'].values()}))
