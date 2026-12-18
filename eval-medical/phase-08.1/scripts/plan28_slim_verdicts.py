"""Slim copy of a judge's verdict records for git (owner ruling of 2026-12-09): item id, judge, model, attempt, round,
the verdict labels and the cost only. No question, passage, answer, reason, correction or chunk id is copied."""
import json, sys
src, out = sys.argv[1:3]
LABELS = ("natural_question", "evidence_supports", "evidence_complete", "no_candidate_answers")
n = 0
with open(out, "w", encoding="utf-8") as f:
    for line in open(src, encoding="utf-8"):
        r = json.loads(line); v = r.get("verdict") or {}
        row = {"item_id": r["item_id"], "judge": r["judge_key"], "model": r["model"], "attempt": r["attempt"], "round": r["round"],
               "overall": v.get("overall"), **{k: (v.get(k) or {}).get("value") for k in LABELS},
               "error": None if r.get("error") is None else "error", "cost_usd": r.get("cost_usd")}
        f.write(json.dumps(row, sort_keys=True) + "\n"); n += 1
print(f"rows={n}")
