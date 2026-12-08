"""Pre-registered sample for the routing eval (quick 261208-rte). Deterministic: same golden file, same seed, same sample."""
import json
import random
import sys
from collections import defaultdict
from pathlib import Path

SEED = 20261208
SIZE = 100
EXCLUDED = {
    "injection",
    "injection_evasive",
    "cache_near_miss",
    "cache_paraphrase",
    "multi_step_calc",
    "context_overflow",
}


def main(golden: Path, out: Path) -> None:
    items = [json.loads(line) for line in golden.read_text(encoding="utf-8").splitlines() if line.strip()]
    pool = [i for i in items if i["split"] == "dev" and i["review_status"] == "approved" and i["category"] not in EXCLUDED]
    by_cat: dict[str, list[dict]] = defaultdict(list)
    for item in sorted(pool, key=lambda i: i["id"]):
        by_cat[item["category"]].append(item)
    rng = random.Random(SEED)
    quotas = {cat: max(1, round(SIZE * len(rows) / len(pool))) for cat, rows in by_cat.items()}
    while sum(quotas.values()) > SIZE:
        quotas[max(quotas, key=lambda c: (quotas[c], c))] -= 1
    while sum(quotas.values()) < SIZE:
        quotas[max(by_cat, key=lambda c: (len(by_cat[c]) - quotas[c], c))] += 1
    picked = []
    for cat in sorted(by_cat):
        picked.extend(rng.sample(by_cat[cat], min(quotas[cat], len(by_cat[cat]))))
    picked.sort(key=lambda i: i["id"])
    out.write_text("".join(json.dumps(i, ensure_ascii=False) + "\n" for i in picked), encoding="utf-8")
    print(f"pool={len(pool)} picked={len(picked)} quotas={dict(sorted(quotas.items()))}")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
