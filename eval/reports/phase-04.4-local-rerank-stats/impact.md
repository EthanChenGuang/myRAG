# RAG_RERANK_LOCAL_STATS=tenant: impact on every keyless v2 run (plan 04.4-22, D-58)

Runs classified: 183 (51 resolve to local_bm25 for at least one profile, 132 not affected); 25 effective configurations among the local_bm25 runs. Refusal cells that go stale: 0 (no cell is keyed to local_bm25, and local_bm25 scores are relative, so no cell applies in either mode).

Each row compares the tenant arm with the pool arm of the same run configuration (ids, counts and metric values only). "Beyond band" uses the noise floor with n at least 10, as the pinned Phase 4.4 slice rule; it is reported here, not gated.

| Group | Representative | Runs | Mode | Recall@10 pool → tenant | Slices changed | Beyond band | Top context changed | Refusal changed | All-zero rerank pool / tenant |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | `eval/config/runs/q62-voice-local-stats-tenant.json` | 1 | — | is_tenant_arm: the tenant arm of the gate itself (phase44-local-rerank-stats-comparison.json) | | | | | |
| 1 | `eval/config/runs/v2-default-hosted-fake-no-cells.json` | 1 | — | voice_profile_only: eval profile reranker cohere; only the voice profile resolves to local_bm25, measured by the gate's voice arm | | | | | |
| 2 | `eval/config/runs/v2-default-hosted-fake.json` | 1 | — | voice_profile_only: eval profile reranker cohere; only the voice profile resolves to local_bm25, measured by the gate's voice arm | | | | | |
| 3 | `eval/config/runs/v2-default-local-stats-tenant.json` | 1 | — | is_tenant_arm: the tenant arm of the gate itself (phase44-local-rerank-stats-comparison.json) | | | | | |
| 4 | `eval/config/runs/v2-default-no-cells.json` | 1 | prechunked | 0.7521 → 0.7646 | 19 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 4 | `eval/config/runs/v2-default-no-cells.json` | 1 | ingest | 0.7666 → 0.7786 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 5 | `eval/config/runs/v2-default-similarity-floor-hosted-fake-no-cells.json` | 1 | — | voice_profile_only: eval profile reranker cohere; only the voice profile resolves to local_bm25, measured by the gate's voice arm | | | | | |
| 6 | `eval/config/runs/v2-default-similarity-floor-hosted-fake.json` | 1 | — | voice_profile_only: eval profile reranker cohere; only the voice profile resolves to local_bm25, measured by the gate's voice arm | | | | | |
| 7 | `eval/config/runs/v2-default-similarity-floor-no-cells.json` | 1 | prechunked | 0.8896 → 0.9021 | 21 | none | 164 of 454 | 0 | 22 / 23 of 454 |
| 7 | `eval/config/runs/v2-default-similarity-floor-no-cells.json` | 1 | ingest | 0.8298 → 0.8539 | 27 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 264 of 602 | 0 | 27 / 41 of 602 |
| 8 | `eval/config/runs/v2-default-similarity-floor.json` | 1 | prechunked | 0.8896 → 0.9021 | 21 | none | 164 of 454 | 0 | 22 / 23 of 454 |
| 8 | `eval/config/runs/v2-default-similarity-floor.json` | 1 | ingest | 0.8298 → 0.8539 | 27 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 264 of 602 | 0 | 27 / 41 of 602 |
| 9 | `eval/config/runs/v2-default.json` | 10 | prechunked | 0.7521 → 0.7646 | 19 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 9 | `eval/config/runs/v2-default.json` | 10 | ingest | 0.7666 → 0.7786 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 10 | `eval/config/runs/v2-diversity-collapse.json` | 2 | prechunked | 0.7521 → 0.7646 | 19 | none | 131 of 454 | 0 | 22 / 23 of 454 |
| 10 | `eval/config/runs/v2-diversity-collapse.json` | 2 | ingest | 0.7681 → 0.7786 | 25 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 11 | `eval/config/runs/v2-diversity-mmr.json` | 2 | prechunked | 0.7521 → 0.7646 | 22 | none | 154 of 454 | 0 | 22 / 23 of 454 |
| 11 | `eval/config/runs/v2-diversity-mmr.json` | 2 | ingest | 0.7696 → 0.7771 | 27 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 247 of 602 | 0 | 27 / 41 of 602 |
| 12 | `eval/config/runs/v2-identifier-on.json` | 2 | prechunked | 0.8229 → 0.8354 | 22 | category:multi_turn:mrr 0.5313 -> 0.4896 (n 16) | 83 of 454 | 0 | 48 / 29 of 444 |
| 12 | `eval/config/runs/v2-identifier-on.json` | 2 | ingest | 0.5105 → 0.5256 | 23 | none | 148 of 602 | 0 | 27 / 41 of 441 |
| 13 | `eval/config/runs/v2-lexical-bm25-cluster-df-on.json` | 3 | prechunked | 0.7521 → 0.7646 | 20 | none | 128 of 454 | 0 | 22 / 23 of 454 |
| 13 | `eval/config/runs/v2-lexical-bm25-cluster-df-on.json` | 3 | ingest | 0.7620 → 0.7786 | 24 | none | 224 of 602 | 0 | 27 / 41 of 602 |
| 14 | `eval/config/runs/v2-lexical-bm25-on-local-stats-tenant.json` | 1 | — | is_tenant_arm: the tenant arm of the gate itself (phase44-local-rerank-stats-comparison.json) | | | | | |
| 15 | `eval/config/runs/v2-lexical-bm25-on.json` | 7 | prechunked | 0.7500 → 0.7646 | 21 | none | 130 of 454 | 0 | 22 / 23 of 454 |
| 15 | `eval/config/runs/v2-lexical-bm25-on.json` | 7 | ingest | 0.7605 → 0.7786 | 24 | none | 224 of 602 | 0 | 27 / 41 of 602 |
| 16 | `eval/config/runs/v2-lexical-dict-on.json` | 2 | prechunked | 0.7521 → 0.7646 | 19 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 16 | `eval/config/runs/v2-lexical-dict-on.json` | 2 | ingest | 0.7666 → 0.7786 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 17 | `eval/config/runs/v2-lexical-stem-it-on.json` | 2 | prechunked | 0.7500 → 0.7646 | 22 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 17 | `eval/config/runs/v2-lexical-stem-it-on.json` | 2 | ingest | 0.7666 → 0.7786 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 18 | `eval/config/runs/v2-table-lookup-on.json` | 2 | prechunked | 0.7521 → 0.7646 | 19 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 18 | `eval/config/runs/v2-table-lookup-on.json` | 2 | ingest | 0.7666 → 0.7786 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 19 | `eval/config/runs/v2-terminology-on.json` | 1 | prechunked | 0.7521 → 0.7646 | 19 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 19 | `eval/config/runs/v2-terminology-on.json` | 1 | ingest | 0.7666 → 0.7786 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 232 of 602 | 0 | 27 / 41 of 602 |
| 20 | `eval/config/runs/v2-version-scope-on.json` | 2 | prechunked | 0.7583 → 0.7708 | 19 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 20 | `eval/config/runs/v2-version-scope-on.json` | 2 | ingest | 0.7711 → 0.7831 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 21 | `eval/config/phase4-comparison.json#local-bm25` | 1 | prechunked | 0.8896 → 0.9021 | 21 | none | 164 of 454 | 0 | 22 / 23 of 454 |
| 21 | `eval/config/phase4-comparison.json#local-bm25` | 1 | ingest | 0.8298 → 0.8539 | 27 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 264 of 602 | 0 | 27 / 41 of 602 |
| 22 | `eval/config/phase4-comparison.json#translation-on` | 1 | prechunked | 0.9313 → 0.9437 | 22 | none | 172 of 454 | 0 | 18 / 17 of 454 |
| 22 | `eval/config/phase4-comparison.json#translation-on` | 1 | ingest | 0.8599 → 0.8840 | 29 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 269 of 602 | 0 | 23 / 35 of 602 |
| 23 | `eval/config/phase44-cluster-df-comparison.json#v2-default-prechunked` | 2 | prechunked | 0.7521 → 0.7646 | 19 | none | 136 of 454 | 0 | 22 / 23 of 454 |
| 23 | `eval/config/phase44-cluster-df-comparison.json#v2-default-prechunked` | 2 | ingest | 0.7666 → 0.7786 | 26 | category:scanned:recall_at_10 1.0000 -> 0.9286 (n 14) | 233 of 602 | 0 | 27 / 41 of 602 |
| 24 | `eval/config/phase44-local-rerank-stats-comparison.json#voice-pool-prechunked` | 2 | prechunked | 0.9000 → 0.8979 | 21 | none | 112 of 454 | 0 | 0 / 0 of 0 |

Not affected runs and the reason for each are listed in impact.json (`runs`, classification `not_affected`).
