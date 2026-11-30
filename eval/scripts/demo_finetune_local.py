#!/usr/bin/env python3
"""Fine-tune teach demo: fixture export → generate → filter → mine → kit → train → evaluate.

Uses the same Python modules as plan 15 (rag_eval.finetune). Fixture only: fake LLM, no network, no
paid APIs. Optional --tiny runs a few real SentenceTransformer steps on CPU (needs finetune extra).

From the repo eval/ directory:

  export RAG_FINETUNE=on
  uv sync --all-extras
  uv run python scripts/demo_finetune_local.py
  uv run python scripts/demo_finetune_local.py --tiny
  uv run python scripts/demo_finetune_local.py --out /tmp/my-finetune-demo --skip-run
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

# eval/scripts → eval/src on sys.path when run as `uv run python scripts/...`
_EVAL_ROOT = Path(__file__).resolve().parents[1]
if str(_EVAL_ROOT / "src") not in sys.path:
    sys.path.insert(0, str(_EVAL_ROOT / "src"))

STEP_LABELS: dict[str, str] = {
    "export": "导出 chunk 文本（只读库 → bundle）",
    "generate": "Claude 合成问题（fixture：假 LLM）",
    "filter": "评委筛题（fixture：假评委）",
    "import-mined": "导入合成 mined 样本",
    "vectors": "写入假 production 向量（挖负例用）",
    "mine": "挖难负例 + 假负例审计",
    "kit": "打包训练集（ntuple/pairs/dev，不含 test）",
    "train": "对比学习微调 embedder（默认 fake；--tiny 为真 ST）",
    "evaluate": "test split 上余弦检索 Recall@10",
    "card": "写模型卡（通过/拒绝结论）",
}


def _banner(title: str) -> None:
    print(f"\n{'=' * 60}\n{title}\n{'=' * 60}")


def _ensure_env() -> None:
    if os.environ.get("RAG_FINETUNE", "").strip().lower() != "on":
        os.environ["RAG_FINETUNE"] = "on"
        print("[demo] 已设置 RAG_FINETUNE=on（export 需要）")


def _print_pipeline_plan() -> None:
    from rag_eval.finetune.pipeline import STEPS

    _banner("计划 15 在本脚本里走的步骤（fixture 版）")
    for i, name in enumerate(STEPS, 1):
        print(f"  {i:2}. {name:14} — {STEP_LABELS.get(name, '')}")


def _run_pipeline(out: Path, *, tiny: bool, seed: int) -> int:
    from rag_eval.finetune.pipeline import (
        BUNDLES_DIR,
        KIT_DIR,
        MODEL_DIR,
        PIPELINE_REPORT_FILE,
        run_fixture_pipeline,
    )

    _banner("开始跑 fixture 流水线")
    result = run_fixture_pipeline(out, tiny=tiny, seed=seed)
    if result.exit_code != 0:
        print(f"\n[demo] 流水线失败 exit={result.exit_code}", file=sys.stderr)
        for step in result.steps:
            mark = "OK" if step.exit_code == 0 else "FAIL"
            print(f"  [{mark}] {step.command}", file=sys.stderr)
        return result.exit_code

    report_path = out / PIPELINE_REPORT_FILE
    report = json.loads(report_path.read_text(encoding="utf-8"))
    run_id = report["run_id"]
    print(f"\n[demo] 完成 run_id={run_id} trainer={report.get('trainer')}")
    print(f"[demo] 输出目录: {out.resolve()}")
    print(f"  bundle: {(out / BUNDLES_DIR / run_id).resolve()}")
    print(f"  kit:    {(out / KIT_DIR).resolve()}")
    print(f"  model:  {(out / MODEL_DIR).resolve()}")
    return 0


def _inspect_kit_and_train(out: Path) -> None:
    from rag_eval.finetune import train
    from rag_eval.finetune.evaluate import OFFLINE_REPORT_FILE
    from rag_eval.finetune.pipeline import BUNDLES_DIR, KIT_DIR, PIPELINE_REPORT_FILE

    report = json.loads((out / PIPELINE_REPORT_FILE).read_text(encoding="utf-8"))
    run_id = report["run_id"]
    kit_dir = out / KIT_DIR
    run_dir = out / BUNDLES_DIR / run_id

    _banner("训练数据长什么样（FinetunePair → ST 列）")
    data = train.load_kit_data(kit_dir)
    print(f"  train ntuple（带难负例）: {len(data.ntuple)} 行")
    print(f"  train pairs（仅问+段）   : {len(data.pairs)} 行")
    print(f"  dev（训过程中评 checkpoint）: {len(data.dev)} 行")

    if not data.ntuple:
        print("  （无 ntuple 行，跳过样例）")
        return

    row = data.ntuple[0]
    print("\n  --- 样例 1 条 ntuple ---")
    print(f"  anchor（合成问题）: {row.anchor[:160]}{'…' if len(row.anchor) > 160 else ''}")
    print(f"  positive（正样段落）: {row.positive[:160]}{'…' if len(row.positive) > 160 else ''}")
    print(f"  negatives 数量: {len(row.negatives)}")
    if row.negatives:
        n0 = row.negatives[0].text
        print(f"  negative_1（难负例）: {n0[:120]}{'…' if len(n0) > 120 else ''}")

    cols = train._ntuple_columns([row])
    print("\n  --- train.py 交给 SentenceTransformers 的列名 ---")
    print("  ", list(cols.keys()))
    print("\n  对比学习直觉：拉近 anchor↔positive，推远 anchor↔每个 negative；")
    print("  batch 内其他人的 positive 也会当隐式负例（MultipleNegativesRankingLoss）。")

    offline_path = run_dir / OFFLINE_REPORT_FILE
    if offline_path.is_file():
        _banner("离线评测（test split，不是 SELECT 的 RAG 臂）")
        offline = json.loads(offline_path.read_text(encoding="utf-8"))
        models = offline.get("models", {})
        base = models.get("base", {}).get("overall", {})
        tuned = models.get("finetuned", {}).get("overall", {})
        prod = models.get("production", {}).get("overall", {})
        print(f"  Recall@10  base={base.get('recall_at_10')}  finetuned={tuned.get('recall_at_10')}  production={prod.get('recall_at_10')}")
        gate = offline.get("offline_gate", {})
        print(f"  gate passed={gate.get('passed')} reasons={gate.get('reasons', [])}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n", 1)[0])
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("eval/out/finetune-demo-local"),
        help="输出目录（相对 eval/ 或绝对路径；可重复跑时须为空或旧 fixture 输出）",
    )
    parser.add_argument("--tiny", action="store_true", help="CPU 上用 StaticEmbedding 真训几步（需 finetune extra）")
    parser.add_argument("--seed", type=int, default=42, help="与 pipeline 默认一致")
    parser.add_argument(
        "--skip-run",
        action="store_true",
        help="不跑流水线，只读 --out 里已有结果做讲解（需已有 pipeline-report.json）",
    )
    args = parser.parse_args()

    out = args.out if args.out.is_absolute() else (_EVAL_ROOT / args.out).resolve()

    _ensure_env()
    _print_pipeline_plan()

    if not args.skip_run:
        code = _run_pipeline(out, tiny=args.tiny, seed=args.seed)
        if code != 0:
            return code
    elif not (out / "pipeline-report.json").is_file():
        print(f"[demo] --skip-run 需要已有 {out / 'pipeline-report.json'}", file=sys.stderr)
        return 2

    _inspect_kit_and_train(out)

    _banner("医疗真跑时怎么换")
    print("  同命令链，但每步单独调用 python -m rag_eval.finetune <cmd>，")
    print("  用真实 bundle、configs/finetune.medical.json、GPU 上的 train，")
    print("  且计划 15 要求 owner 说「开始这一步」后再执行（D-38）。")
    print("  本脚本仅供本地理解 fixture；不要拿它代替 plan 15 记录。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())