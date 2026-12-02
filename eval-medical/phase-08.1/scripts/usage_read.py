"""MEMORY step 8 (run=usage-read): the usage read for the whole label. Run only after the owner started the step.

  python3 usage_read.py --ledgers <dir> [<dir> ...] [--openrouter-key-usage]

1. Sums, per step and provider, the provider-reported usage the step scripts booked in their spend ledgers
   (spend-step<k>.jsonl), so the provider's own counts stand beside the record's actual lines. No call.
2. With --openrouter-key-usage: one GET https://openrouter.ai/api/v1/key (read-only), which reports the key's usage
   counters (the account is shared with live sites, so this is an upper bound, not the label's share).
Voyage and DeepInfra show usage on their dashboards; the owner reads those pages (no API read is made for them).
Prints dollars and counts only; never a header or a key.
"""
import argparse, glob, json, os, sys, urllib.request
from collections import defaultdict


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ledgers", nargs="+", required=True); ap.add_argument("--openrouter-key-usage", action="store_true")
    a = ap.parse_args()
    total = 0.0
    per = defaultdict(float)
    for d in a.ledgers:
        for p in sorted(glob.glob(os.path.join(d, "spend-step*.jsonl"))):
            step = os.path.basename(p)[len("spend-step"):-len(".jsonl")]
            for line in open(p):
                r = json.loads(line)
                per[(step, r.get("label", "-"))] += r["usd"]
                total += r["usd"]
    for (step, label), usd in sorted(per.items()):
        print(f"step {step} {label}: ${usd:.4f}")
    print(f"ledger total (provider-reported tokens x unit price): ${total:.4f}")
    if a.openrouter_key_usage:
        key = os.environ.get("OPENROUTER_API_KEY") or "proxy-injected"
        req = urllib.request.Request("https://openrouter.ai/api/v1/key", headers={"Authorization": "Bearer " + key})
        data = json.load(urllib.request.urlopen(req, timeout=30)).get("data", {})
        print("openrouter key usage counters:", {k: v for k, v in data.items() if k.startswith("usage")})


if __name__ == "__main__":
    main()
