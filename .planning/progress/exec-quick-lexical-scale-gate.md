# Progress: quick lexical scale gate (LEXICAL-SCALE-GATE-PLAN.md section 2)

- Base: main 2a31f3ac6. Registration commit 268d790dc (cells, shapes, gate constants; C10 runs at 5x as C5 with reference S5).
- Done (results DB lsx_results on local PG16, port 5544, data /var/tmp/lsg-pg): S1, S3, E3, D3, B3, A3, C3 gated + B0 companions.
- In progress (2026-12-17 07:25Z, after a container restart): S5 rerun, then C5 (+ I0 companion), S10/D10, B10/A10
  (`bash scripts/rag/bench/lexical-scale-gate-run.sh c5 s10 b10`).
- Next: `bash scripts/rag/bench/lexical-scale-bench.sh scale-gate` (add `--report` through lexical-scale-gate.py scale --report),
  write SUMMARY next to the plan. Section 3 (RL-1..6) is owner desk, not this task. Spend: USD 0.
