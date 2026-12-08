#!/usr/bin/env bash
# Routing eval runner (quick 261208-rte). Frozen with PREREG.md. Live generator through OpenRouter, Voyage rerank, fixtures only.
# Stop rule (PREREG section 5): before each paid step the cumulative measured spend must stay below USD 2.70.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
HERE=eval/reports/quick-routing-eval
OUT=eval/out/quick-routing-eval
LIMIT=2.70
export NODE_USE_ENV_PROXY=1 SSL_CERT_FILE=/root/.ccr/ca-bundle.crt UV_SYSTEM_CERTS=1
export OPENROUTER_API_KEY=proxy-replaces-this VOYAGE_API_KEY=proxy-replaces-this
for name in ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN FT_ANTHROPIC_API_KEY; do
  if [ -n "${!name:-}" ]; then echo "[Routing Eval] $name is set; refusing to run"; exit 2; fi
done
key_usage() { curl -s -H "Authorization: Bearer proxy-replaces-this" https://openrouter.ai/api/v1/key | python3 -c "import json,sys; print(json.load(sys.stdin)['data']['usage'])"; }
spent() { python3 - "$OUT" "$@" <<'PY'
import sys, importlib.util
spec = importlib.util.spec_from_file_location("a", "eval/reports/quick-routing-eval/analyze.py"); a = importlib.util.module_from_spec(spec); spec.loader.exec_module(a)
from pathlib import Path
out = Path(sys.argv[1]); total = 0.0
for arm in sys.argv[2:]:
    total += a.cmd_cost(out, arm)
    if (a.HERE / f"judge-{arm}.jsonl").exists(): total += a.judge_cost(arm)
print(f"{total:.4f}")
PY
}
check() { local s; s=$(spent "$@" | tail -1); echo "[Routing Eval] measured spend so far USD $s"; python3 -c "import sys; sys.exit(0 if $s < $LIMIT else 1)" || { echo "[Routing Eval] stop rule: spend $s >= $LIMIT"; exit 3; }; }

echo "[Routing Eval] OpenRouter key usage at start: $(key_usage)" | tee -a "$HERE/run-log.txt"
done_arms=()
for arm in base routing routing-small; do
  if [ ${#done_arms[@]} -gt 0 ]; then check "${done_arms[@]}"; fi
  rm -rf "$OUT/$arm"
  npx tsx eval/harness/run-nightly.mts --generator live --run-config "eval/config/runs/routing-eval-$arm.json" --golden "$HERE/sample.jsonl" --out "$OUT/$arm"
  uv run --frozen --directory eval python -m rag_eval.runner score --traces "../$OUT/$arm/traces.jsonl" --golden "../$HERE/sample.jsonl" --manifest "../$OUT/$arm/run.json" --out "../$OUT/$arm"
  done_arms+=("$arm")
  echo "[Routing Eval] $arm done; OpenRouter key usage: $(key_usage)" | tee -a "$HERE/run-log.txt"
done
check "${done_arms[@]}"
for arm in base routing routing-small; do python3 "$HERE/analyze.py" judge "$OUT" "$arm"; done
echo "[Routing Eval] judged; OpenRouter key usage: $(key_usage)" | tee -a "$HERE/run-log.txt"
python3 "$HERE/analyze.py" report "$OUT"
for arm in base routing routing-small; do
  mkdir -p "$HERE/runs/$arm"
  cp "$OUT/$arm/report.json" "$OUT/$arm/run.json" "$HERE/runs/$arm/"
  gzip -9 -c "$OUT/$arm/traces.jsonl" > "$HERE/runs/$arm/traces.jsonl.gz"
done
echo "[Routing Eval] OpenRouter key usage at end: $(key_usage)" | tee -a "$HERE/run-log.txt"
