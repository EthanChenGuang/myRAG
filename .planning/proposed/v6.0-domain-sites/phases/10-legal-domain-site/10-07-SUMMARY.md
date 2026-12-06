---
phase: 10-legal-domain-site
plan: 07
status: complete
requirements: [SITE-09, SITE-10]
base: c5aa33f4 (exec/10-06, Amendment 1)
branch: exec/10-07
---

# 10-07 SUMMARY: legal baseline evaluation on golden v1 DEV

Record: `eval/reports/phase-10-live/baseline-eval.md`. Prices and estimate: `eval/reports/phase-10-live/prices-10-07.md`. Calls: `eval/reports/phase-10-live/operations.md` (`10-07 export`, `10-07 upload`). Private files: `eval/golden/private/legal/exp2/`, `exp3/`, `preflight/` and the bucket copy `eval-artifacts/legal-eval/10-07/`.

## Commits

| task | commit | what |
|---|---|---|
| 1 | 5b02e0af | registration, DEV half loaded 293 of 293, read-only export (62,797 chunks), egress E-01 to E-05, price file |
| 2 (prep) | 52d7cacd, 0b758fb2 | scripts, design, estimate, stop for the owner; rebuild steps |
| 2 (run) | d39380e4 | `owner started OS-07-1: 2026-12-06T08:57` (owner typed the phrase in this session) |
| 2, 3 | 03f4c4ee | tables, spend, G4-1 to G4-6, failure report |
| 4 | d97c999d, 34a42f32 | upload, summary, checkpoint (orchestrator decision) |

Scripts on `ops/orchestrator-briefs`: 76a93f93 (first copy), c9e591c2 (fixed `exp2.py`, `providers.py`).

## Headline tables (DEV, 233 answerable, 60 no-answer)

| arm | doc@1 | unit@10 | Recall@10 | MRR | refusal AUROC | FR @ FA ≤ 5% |
|---|---|---|---|---|---|---|
| arm 0 `text-embedding-3-small` (stored) | 0.884 | 0.906 | 0.861 | 0.687 | 0.688 | 0.953 |
| arm 1 BM25, Italian stemming | 0.725 | 0.807 | 0.747 | 0.564 | 0.705 | 0.845 |
| `BAAI/bge-m3` | 0.837 | 0.906 | 0.869 | 0.710 | 0.848 | 0.704 |
| `voyage-law-2` | 0.914 | 0.931 | 0.891 | 0.752 | 0.791 | 0.768 |
| `Qwen/Qwen3-Embedding-8B` @1024 | 0.914 | 0.923 | 0.891 | 0.767 | 0.880 | 0.459 |
| RRF arm 1 + arm 0 | 0.850 | 0.871 | 0.833 | 0.659 | (reported only) | |
| RRF arm 1 + `voyage-law-2` | 0.850 | 0.897 | 0.861 | 0.669 | (reported only) | |
| `rerank-3` on RRF(arm 1, law-2), K 50 | | | 0.946 | 0.902 | 0.963 | 0.279 |
| `rerank-3-lite` on RRF(arm 1, law-2), K 50 | | | 0.942 | 0.889 | 0.956 | 0.279 |

## G4 readings

- G4-1: arm 0 recorded per tier and type; version@1 0.115 (26 point_in_time items).
- G4-2: BM25 shown worse than arm 0 (Recall@10 -0.114 [-0.170, -0.058]).
- G4-3: no candidate worth a database profile (none shown better on Recall@10 or unit@10; `bge-m3` also shown worse on the definition slice); `voyage-4-large` not run (cap).
- G4-4: both fusions no difference shown against arm 0.
- G4-5: `rerank-3` and `rerank-3-lite` shown better on Recall@10, MRR and nDCG@10 for both pools at K 25 and 50; `local_bm25` shown worse; latency p50 0.18 s, p95 0.31 s; Cohere and `rerank-2.5` not run.
- G4-6: RRF score reported for AUROC only; not proposed as a refusal signal.
- G4-7: 26 arm-0 misses: reference not matched 3, not retrieved at 50 9, retrieved below 10 14, others 0.
- G4-8: capability C confirmed; A and B not confirmed by the baseline.

## Spend

exp2 $1.90 (cap $3.00), exp3 $1.06 (cap $10.00), actual OS-07-1 $2.96, list price; recomputed by the helper from the usage files.

## Decision

Checkpoint (2026-12-06T11:43Z): orchestrator decision under the owner's standing authority (owner away; not an owner signature): plan Phase 9 now, capability order C, B, A; no change to the candidates or to plans 10-08 to 10-23; planning only.

## Gates run

Task verifies 1 to 4 of the plan (all pass); `stop-answers`; `10-GATES.md` unchanged against the base; `python3 -I checks/test_phase10_checks.py` (50 OK); no product, package or private file tracked. No TypeScript, test-suite or migration gate applies (no product file changed).

## Deviations

- Interpreter: scratch virtual environment (`numpy` 2.2.6, `tiktoken` 0.9.0, `tokenizers` 0.21.1, `snowballstemmer` 2.2.0, `huggingface_hub` 0.30.2) instead of bare `python3`; scratch only.
- exp2 started three times within the owner-started step (a proxy connection reset; then an out-of-memory in the cache loader); scripts fixed in scratch, $0.016 of `voyage-law-2` re-sent and counted. No metric, order, cap or reading changed.
- K = 25 reranking derived from the K = 50 call (pointwise scores), not a second call.
- Cohere arm not run: no Cohere key through the proxy and no price on the vendor page.
- Checkpoint answered by the orchestrator under the owner's standing authority, recorded as such.

## Deferred

- exp1 (plan 10-03) private files not uploaded: they lived only in the 10-03 container, now gone; `exp1.py` is on `ops/orchestrator-briefs` (`bec77ef4`), results in `exp1.md`. Regeneration would repeat paid step OS-03-2.
- `voyage-4-large` never measured on golden v1 (G4-3 cap fits one Voyage candidate); a run needs a gate amendment by the owner.
- version@1 0.115 is a signal for capability B that the G4-7 misses rule cannot see; worth a registered reading in Phase 9 planning.
- point_in_time and norm_reference DEV slices are below 30 items and machine-read only (Amendment 1).
