"""Plan 08.1-31: record lines from paired outputs and reports (numbers only).

Usage: python3 -I s31_readings.py <out dir of phase-08.1>
Reading of a metric: shown better / shown worse when the 95% interval of the direction-adjusted paired
difference lies wholly above / below zero, else no difference shown.
"""
import json
import math
import pathlib
import sys

O = pathlib.Path(sys.argv[1])
HIGHER = {"recall_at_5": 1, "recall_at_10": 1, "mrr": 1, "correct_refusal_rate": 1, "false_refusal_rate": -1}
METRICS = ["recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate"]
f = lambda x: ("+" if x >= 0 else "-") + f"{abs(x):.3f}"
def lat(label):
    r = json.load(open(O / label / "report.json"))["latency"]["retrieval_total"]
    return r["p50_ms"], r["p95_ms"]
refs = [lat(f"S2-REF.{k}") for k in (1, 2, 3)]
rnd = lambda x: int(math.floor(x + 0.5))
m50, m95 = rnd(sum(a for a, _ in refs) / 3), rnd(sum(b for _, b in refs) / 3)
s50 = max(a for a, _ in refs) - min(a for a, _ in refs)
s95 = max(b for _, b in refs) - min(b for _, b in refs)
lim50, lim95 = max(1000, m50 + max(50, s50)), max(2000, m95 + max(100, s95))
print(f"S2-REF latency spread: p50={s50:.0f} p95={s95:.0f}")
print(f"S2-REF latency mean: p50={m50} p95={m95}")
def reading(st, sign):
    lo, hi = st["ci_low"] * sign, st["ci_high"] * sign
    lo, hi = min(lo, hi), max(lo, hi)
    return "shown better" if lo > 0 else "shown worse" if hi < 0 else "no difference shown"
gated = reported = None
for label in ("S2-VOYL", "S2-LOC", "S2-NONE"):
    p = json.load(open(O / "paired" / f"{label}.json"))["slices"]
    rep = json.load(open(O / label / "report.json"))
    it = p["language:it"]["recall_at_10"]
    print(f"{label} vs S2-REF language:it recall_at_10: {reading(it, 1)} diff={f(it['mean_d'])} ci=[{f(it['ci_low'])}, {f(it['ci_high'])}]")
    worse = 0
    for m in METRICS:
        st = p["overall"][m]
        if st["n"] == 0 or st["mean_d"] is None:
            print(f"{label} vs S2-REF {m}: no difference shown diff=+0.000 ci=[+0.000, +0.000]")
            continue
        rd = reading(st, HIGHER[m]); worse += rd == "shown worse"
        print(f"{label} vs S2-REF {m}: {rd} diff={f(st['mean_d'])} ci=[{f(st['ci_low'])}, {f(st['ci_high'])}]")
    worst, g, r_ = None, 0, 0
    for sl, stats in p.items():
        for m in METRICS:
            st = stats.get(m)
            if not st or st["n"] == 0 or st["mean_d"] is None:
                continue
            if st["n"] < 30:
                r_ += 1; continue
            g += 1
            v = st["mean_d"] * HIGHER[m]
            worst = v if worst is None else min(worst, v)
    gated, reported = g, r_
    ov = rep["overall"]
    print(f"{label} report means: recall_at_10={ov['recall_at_10']['value']:.3f} mrr={ov['mrr']['value']:.3f}")
    print(f"{label} refusal in force: correct_refusal_rate={ov['correct_refusal_rate']['value']:.3f} false_refusal_rate={ov['false_refusal_rate']['value']:.3f}")
    a, b = lat(label)
    ni = p["overall"]["recall_at_10"]["ci_low"]
    print(f"{label} gate inputs: worst_slice={f(worst)} shown_worse={worse} p50={a:.0f} p95={b:.0f} limit_p50={lim50:.0f} limit_p95={lim95:.0f} ni_lower={f(ni)}")
print(f"gated slices: {gated} reported only: {reported} (minimum 30 items)")
