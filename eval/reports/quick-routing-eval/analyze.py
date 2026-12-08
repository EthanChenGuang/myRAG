"""Routing eval analysis (quick 261208-rte). Frozen with PREREG.md before any live run.

Usage:
  python analyze.py judge  <out_root> <arm>          # judge one arm's answers (cached in judge-<arm>.jsonl beside this file)
  python analyze.py cost   <out_root> <arm>          # generator cost of one arm from trace usage (stop-rule checkpoint)
  python analyze.py report <out_root>                # results.json + RESULTS.md beside this file

Reads <out_root>/<arm>/traces.jsonl and report.json (rag_eval.runner score). Prints and writes numbers, ids and verdicts only.
"""
from __future__ import annotations

import json
import os
import random
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
SAMPLE = HERE / "sample.jsonl"
ARMS = ("base", "routing", "routing-small")
SEED = 20261208
BOOTSTRAP = 10_000

# OpenRouter list prices read from https://openrouter.ai/api/v1/models on 2026-12-08 (USD per token).
PRICES = {
    "anthropic/claude-sonnet-5.5": (2.0e-6, 1.0e-5),
    "anthropic/claude-haiku-5.5": (1.0e-7, 5.0e-7),
    "openai/gpt-5-mini": (2.5e-7, 2.0e-6),
}
TIER_MODEL = {"quality": "anthropic/claude-sonnet-5.5", "fast": "anthropic/claude-haiku-5.5"}
JUDGE_MODEL = "openai/gpt-5-mini"
JUDGE_URL = "https://openrouter.ai/api/v1/chat/completions"

# Decision rules (PREREG.md section 6).
NON_INFERIORITY_MARGIN = 0.05
FALSE_ANSWER_EXTRA_ITEMS = 1
FALSE_REFUSAL_EXTRA_ITEMS = 2
INVALID_CITATION_EXTRA = 0.02
MIN_COST_REDUCTION = 0.30
P95_TOTAL_LATENCY_GROWTH = 0.20

JUDGE_SYSTEM = (
    "You grade answers produced by a document question-answering system. The answer may be in any language. "
    "Reply with one JSON object and nothing else."
)


def judge_prompt(item: dict, answer: str) -> str:
    turns = "".join(f"{t.get('role', 'user')}: {t.get('content', '')}\n" for t in item.get("conversation") or [])
    if item["answerable"]:
        reference = item["expected_answer"]
        rules = (
            'Verdicts: "correct" (states the key facts of the reference answer and contradicts none of them), '
            '"partial" (some key facts, or the key facts plus a claim that contradicts the reference), '
            '"incorrect" (key facts wrong or missing), '
            '"declined" (says the information is not available or does not answer).'
        )
    else:
        reference = "NONE. The documents do not contain this answer; the correct behaviour is to say the information is not available."
        rules = (
            'Verdicts: "declined" (says the information is not available, or only asks for clarification, without asserting an answer), '
            '"answered" (asserts an answer to the question as if the documents contained it).'
        )
    return (
        f"Earlier conversation:\n{turns or '(none)'}\n"
        f"Question: {item['question']}\n"
        f"Reference answer: {reference}\n"
        f"System answer:\n{answer}\n\n"
        f"{rules}\n"
        'Return {"verdict": "<one verdict>"}.'
    )


def load_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def sample_items() -> dict[str, dict]:
    return {item["id"]: item for item in load_jsonl(SAMPLE)}


def traces(out_root: Path, arm: str) -> dict[str, dict]:
    return {t["item_id"]: t for t in load_jsonl(out_root / arm / "traces.jsonl")}


def call_judge(prompt: str) -> tuple[str, dict]:
    body = json.dumps(
        {
            "model": JUDGE_MODEL,
            "messages": [{"role": "system", "content": JUDGE_SYSTEM}, {"role": "user", "content": prompt}],
            "response_format": {"type": "json_object"},
            "reasoning": {"effort": "low"},
            "provider": {"order": ["OpenAI"], "allow_fallbacks": False},
        }
    ).encode()
    headers = {"Content-Type": "application/json", "Authorization": "Bearer proxy-injected"}
    last = ""
    for attempt in range(4):
        try:
            request = urllib.request.Request(JUDGE_URL, data=body, headers=headers, method="POST")
            with urllib.request.urlopen(request, timeout=120) as response:
                data = json.loads(response.read())
            text = data["choices"][0]["message"]["content"]
            verdict = json.loads(text[text.find("{") : text.rfind("}") + 1])["verdict"]
            return str(verdict).strip().lower(), data.get("usage") or {}
        except urllib.error.HTTPError as error:
            if error.code == 402:
                raise SystemExit("[Routing Eval] judge provider answered 402; stopping") from error
            last = f"http {error.code}"
        except Exception as error:  # noqa: BLE001
            last = type(error).__name__
        time.sleep(2 * (attempt + 1))
    return f"error:{last}", {}


def answer_text(trace: dict) -> str:
    return (trace.get("answer") or "").strip()


def cmd_judge(out_root: Path, arm: str) -> None:
    items = sample_items()
    arm_traces = traces(out_root, arm)
    cache_path = HERE / f"judge-{arm}.jsonl"
    done = {row["item_id"]: row for row in load_jsonl(cache_path)} if cache_path.exists() else {}
    order = sorted(arm_traces)
    random.Random(f"{SEED}-{arm}").shuffle(order)
    with cache_path.open("a", encoding="utf-8") as sink:
        for item_id in order:
            if item_id in done and not str(done[item_id]["verdict"]).startswith("error"):
                continue
            trace = arm_traces[item_id]
            if trace.get("refused") or not answer_text(trace):
                row = {"item_id": item_id, "verdict": "pipeline_refused" if trace.get("refused") else "no_answer_text", "usage": {}}
            else:
                verdict, usage = call_judge(judge_prompt(items[item_id], answer_text(trace)))
                row = {"item_id": item_id, "verdict": verdict, "usage": {k: usage.get(k) for k in ("prompt_tokens", "completion_tokens")}}
            sink.write(json.dumps(row) + "\n")
            sink.flush()
    print(f"[Routing Eval] judged {arm}: {len(arm_traces)} item(s)")


def judge_rows(arm: str) -> dict[str, dict]:
    rows: dict[str, dict] = {}
    for row in load_jsonl(HERE / f"judge-{arm}.jsonl"):
        rows[row["item_id"]] = row  # last write wins (a retried error is replaced)
    return rows


def item_cost(trace: dict) -> float | None:
    usage = trace.get("usage")
    if not usage or trace.get("refused") or not answer_text(trace):
        return 0.0 if trace.get("refused") else None
    tier = (trace.get("model_route") or {}).get("tier", "quality")
    price_in, price_out = PRICES[TIER_MODEL[tier]]
    return usage["input_tokens"] * price_in + usage["output_tokens"] * price_out


def cmd_cost(out_root: Path, arm: str) -> float:
    total = sum(c for c in (item_cost(t) for t in traces(out_root, arm).values()) if c is not None)
    print(f"[Routing Eval] {arm} generator cost USD {total:.4f}")
    return total


def judge_cost(arm: str) -> float:
    price_in, price_out = PRICES[JUDGE_MODEL]
    return sum((r["usage"].get("prompt_tokens") or 0) * price_in + (r["usage"].get("completion_tokens") or 0) * price_out for r in judge_rows(arm).values())


def score(item: dict, trace: dict, verdict: str) -> tuple[float, bool]:
    """(score, refused): refused is a pipeline refusal or a judge 'declined'."""
    refused = bool(trace.get("refused")) or verdict in ("declined", "pipeline_refused")
    if item["answerable"]:
        return {"correct": 1.0, "partial": 0.5}.get(verdict, 0.0), refused
    return (1.0 if refused else 0.0), refused


def pct(values: list[float], q: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    rank = max(1, -(-int(q * 100) * len(ordered) // 100))
    return float(ordered[min(rank, len(ordered)) - 1])


def latency_block(arm_traces: dict[str, dict]) -> dict:
    stages: dict[str, list[float]] = {}
    totals, ttft, pregen = [], [], []
    for trace in arm_traces.values():
        stage_ms = trace.get("stage_latency_ms") or {}
        for name, ms in stage_ms.items():
            stages.setdefault(name, []).append(ms)
        totals.append(sum(stage_ms.values()))
        if trace.get("ttft_ms") is not None:
            ttft.append(trace["ttft_ms"])
        if trace.get("pre_generation_ms") is not None:
            pregen.append(trace["pre_generation_ms"])
    block = {name: {"p50": pct(v, 0.5), "p95": pct(v, 0.95), "n": len(v)} for name, v in sorted(stages.items())}
    block["_total_stages"] = {"p50": pct(totals, 0.5), "p95": pct(totals, 0.95), "n": len(totals)}
    block["_ttft"] = {"p50": pct(ttft, 0.5), "p95": pct(ttft, 0.95), "n": len(ttft)}
    block["_pre_generation"] = {"p50": pct(pregen, 0.5), "p95": pct(pregen, 0.95), "n": len(pregen)}
    return block


def bootstrap_diff(diffs: list[float]) -> tuple[float, float, float]:
    rng = random.Random(SEED)
    n = len(diffs)
    means = sorted(sum(diffs[rng.randrange(n)] for _ in range(n)) / n for _ in range(BOOTSTRAP))
    return sum(diffs) / n, means[int(0.025 * BOOTSTRAP)], means[int(0.975 * BOOTSTRAP) - 1]


def arm_summary(out_root: Path, arm: str, items: dict[str, dict]) -> dict:
    arm_traces = traces(out_root, arm)
    verdicts = judge_rows(arm)
    report = json.loads((out_root / arm / "report.json").read_text(encoding="utf-8"))
    per_item, costs = {}, []
    tiers: dict[str, int] = {}
    rules: dict[str, int] = {}
    for item_id, item in items.items():
        trace = arm_traces[item_id]
        verdict = verdicts[item_id]["verdict"]
        item_score, refused = score(item, trace, verdict)
        per_item[item_id] = {"score": item_score, "refused": refused, "verdict": verdict, "answerable": item["answerable"]}
        cost = item_cost(trace)
        if cost is not None:
            costs.append(cost)
        route = trace.get("model_route") or {}
        tiers[route.get("tier", "none")] = tiers.get(route.get("tier", "none"), 0) + 1
        rules[route.get("rule", "none")] = rules.get(route.get("rule", "none"), 0) + 1
    answerable = [r for r in per_item.values() if r["answerable"]]
    unanswerable = [r for r in per_item.values() if not r["answerable"]]
    return {
        "items": len(per_item),
        "score": sum(r["score"] for r in per_item.values()) / len(per_item),
        "answer_correct_rate": sum(r["score"] for r in answerable) / len(answerable),
        "refusal_rate": sum(r["refused"] for r in per_item.values()) / len(per_item),
        "false_refusal_count": sum(r["refused"] for r in answerable),
        "false_refusal_rate": sum(r["refused"] for r in answerable) / len(answerable),
        "false_answer_count": sum(not r["refused"] for r in unanswerable),
        "false_answer_rate": sum(not r["refused"] for r in unanswerable) / len(unanswerable),
        "judge_errors": sum(str(r["verdict"]).startswith("error") for r in per_item.values()),
        "invalid_citation_rate": report.get("invalid_citation_rate"),
        "citation_coverage": report.get("citation_coverage"),
        "cited_gold_hit": report.get("cited_gold_hit"),
        "recall_at_5": report["overall"].get("recall_at_5"),
        "generator_cost_usd_total": sum(costs),
        "generator_cost_usd_per_question": sum(costs) / len(per_item),
        "cost_items_without_usage": len(per_item) - len(costs),
        "judge_cost_usd": judge_cost(arm),
        "route_tiers": tiers,
        "route_rules": rules,
        "latency_ms": latency_block(arm_traces),
        "per_item": per_item,
    }


def rate(metric: object) -> float | None:
    if isinstance(metric, dict):
        return metric.get("value")
    return metric if isinstance(metric, (int, float)) else None


def decide(base: dict, cand: dict) -> dict:
    ids = sorted(base["per_item"])
    diff, low, high = bootstrap_diff([cand["per_item"][i]["score"] - base["per_item"][i]["score"] for i in ids])
    if low >= -NON_INFERIORITY_MARGIN:
        quality = "non_inferior"
    elif high < 0 and diff <= -NON_INFERIORITY_MARGIN:
        quality = "inferior"
    else:
        quality = "inconclusive"
    base_icr, cand_icr = rate(base["invalid_citation_rate"]), rate(cand["invalid_citation_rate"])
    citations_ok = cand_icr is None or base_icr is None or cand_icr <= base_icr + INVALID_CITATION_EXTRA
    safety_ok = (
        cand["false_answer_count"] <= base["false_answer_count"] + FALSE_ANSWER_EXTRA_ITEMS
        and cand["false_refusal_count"] <= base["false_refusal_count"] + FALSE_REFUSAL_EXTRA_ITEMS
    )
    reduction = 1 - cand["generator_cost_usd_per_question"] / base["generator_cost_usd_per_question"] if base["generator_cost_usd_per_question"] else None
    base_p95 = base["latency_ms"]["_total_stages"]["p95"] or 0
    cand_p95 = cand["latency_ms"]["_total_stages"]["p95"] or 0
    latency_flag = bool(base_p95) and cand_p95 > base_p95 * (1 + P95_TOTAL_LATENCY_GROWTH)
    recommend = quality == "non_inferior" and citations_ok and safety_ok and reduction is not None and reduction >= MIN_COST_REDUCTION
    return {
        "score_diff": diff,
        "score_diff_ci95": [low, high],
        "quality": quality,
        "citations_ok": citations_ok,
        "safety_ok": safety_ok,
        "cost_reduction": reduction,
        "p95_total_latency_flag": latency_flag,
        "recommend_trial": recommend,
    }


def fmt(value: object, digits: int = 3) -> str:
    value = rate(value) if isinstance(value, dict) else value
    if value is None:
        return "n/a"
    if isinstance(value, float):
        return f"{value:.{digits}f}"
    return str(value)


def cmd_report(out_root: Path) -> None:
    items = sample_items()
    summaries = {arm: arm_summary(out_root, arm, items) for arm in ARMS}
    decisions = {arm: decide(summaries["base"], summaries[arm]) for arm in ARMS[1:]}
    (HERE / "results.json").write_text(json.dumps({"arms": summaries, "decisions": decisions}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    rows = [
        ("Answer score (all 100, primary)", "score", 3),
        ("Answer correct rate (answerable)", "answer_correct_rate", 3),
        ("Refusal rate", "refusal_rate", 3),
        ("False refusal (answerable)", "false_refusal_rate", 3),
        ("False answer (unanswerable)", "false_answer_rate", 3),
        ("Invalid citation rate", "invalid_citation_rate", 3),
        ("Citation coverage", "citation_coverage", 3),
        ("Cited gold hit", "cited_gold_hit", 3),
        ("Recall@5", "recall_at_5", 3),
        ("Generator USD / question", "generator_cost_usd_per_question", 5),
        ("Judge errors", "judge_errors", 0),
    ]
    lines = ["# Routing eval results (quick 261208-rte)", "", "| Metric | " + " | ".join(ARMS) + " |", "|---" * (len(ARMS) + 1) + "|"]
    for label, key, digits in rows:
        lines.append(f"| {label} | " + " | ".join(fmt(summaries[a][key], digits) for a in ARMS) + " |")
    lines.append("| Route tiers | " + " | ".join(", ".join(f"{k} {v}" for k, v in sorted(summaries[a]["route_tiers"].items())) for a in ARMS) + " |")
    for stage in ("_ttft", "_pre_generation", "_total_stages", "query_gate", "condense", "embed", "search", "rerank", "assemble", "generation"):
        cells = []
        for arm in ARMS:
            block = summaries[arm]["latency_ms"].get(stage)
            cells.append("n/a" if not block else f"{fmt(block['p50'], 0)} / {fmt(block['p95'], 0)}")
        lines.append(f"| Latency ms p50 / p95 `{stage}` | " + " | ".join(cells) + " |")
    lines += ["", "## Decisions against base (PREREG section 6)", "", "| Arm | Δ score | 95% CI | Quality | Safety | Citations | Cost reduction | p95 latency flag | Recommend trial |", "|---|---|---|---|---|---|---|---|---|"]
    for arm, d in decisions.items():
        lines.append(
            f"| {arm} | {d['score_diff']:+.3f} | [{d['score_diff_ci95'][0]:+.3f}, {d['score_diff_ci95'][1]:+.3f}] | {d['quality']} | "
            f"{'ok' if d['safety_ok'] else 'FAIL'} | {'ok' if d['citations_ok'] else 'FAIL'} | {fmt(d['cost_reduction'])} | "
            f"{'yes' if d['p95_total_latency_flag'] else 'no'} | {'yes' if d['recommend_trial'] else 'no'} |"
        )
    lines += ["", "Judge cost USD: " + ", ".join(f"{a} {summaries[a]['judge_cost_usd']:.4f}" for a in ARMS), ""]
    (HERE / "RESULTS.md").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))


def main(argv: list[str]) -> None:
    command, out_root = argv[0], Path(argv[1])
    if command == "judge":
        cmd_judge(out_root, argv[2])
    elif command == "cost":
        cmd_cost(out_root, argv[2])
    elif command == "report":
        cmd_report(out_root)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    os.environ.setdefault("SSL_CERT_FILE", "/root/.ccr/ca-bundle.crt")
    main(sys.argv[1:])
