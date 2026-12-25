# Runtime latency report

Rows read: 72; in window: 72; marker scheme: derived; percentiles need 30 rows.

## Fallback rate

| Profile | Attempted | Served | Fallback | Rate | Unsupported | Unresolved | Reasons |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| chat | 36 | 36 | 0 | 0.00% | 0 | 0 | - |

## chat / ts_only (36 rows)

| Stage | p50 ms | p95 ms | n | skipped | p95 budget | mark |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| analyze | 1 | 2 | 36 | 0 | - | no_budget |
| assemble | 1 | 258 | 36 | 0 | 100 | over |
| attribute_resolve | 0 | 0 | 36 | 0 | - | no_budget |
| compress | 0 | 0 | 36 | 0 | 50 | within |
| condense | 601 | 601 | 2 | 0 | 1050 | within |
| decompose | 0 | 0 | 1 | 0 | 1050 | within |
| dedupe | 0 | 1 | 36 | 0 | 5 | within |
| diversify | 0 | 0 | 36 | 0 | 10 | within |
| embed | 319 | 542 | 36 | 0 | 200 | over |
| expand_parents | 0 | 0 | 36 | 0 | 100 | within |
| fuse | 0 | 1 | 36 | 0 | 5 | within |
| generation | 6499 | 18523 | 17 | 0 | - | no_budget |
| normalize_dates | 0 | 0 | 1 | 0 | - | no_budget |
| query_gate | 1 | 21 | 36 | 0 | - | no_budget |
| refusal | 0 | 5 | 36 | 0 | 1 | over |
| rerank | 0 | 0 | 36 | 0 | 600 | within |
| search | 429 | 2645 | 36 | 0 | 400 | over |
| semantic_cache | 0 | 0 | 36 | 0 | 150 | within |
| terminology | 0 | 0 | 36 | 0 | 5 | within |
| translate | 0 | 0 | 36 | 0 | 1050 | within |
| retrieval_total | 782 (1000, within) | 3663 (2000, over) | 36 | 0 | 2000 | over |

## chat / python_served (36 rows)

| Stage | p50 ms | p95 ms | n | skipped | p95 budget | mark |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| analyze | 1 | 3 | 36 | 0 | - | no_budget |
| assemble | 1 | 310 | 36 | 0 | 100 | over |
| attribute_resolve | 0 | 0 | 36 | 0 | - | no_budget |
| compress | 0 | 0 | 36 | 0 | 50 | within |
| condense | 601 | 602 | 2 | 0 | 1050 | within |
| decompose | 0 | 0 | 1 | 0 | 1050 | within |
| dedupe | 0.0456543 | 0.0578613 | 36 | 0 | 5 | within |
| diversify | 0 | 0 | 36 | 0 | 10 | within |
| embed | 334 | 453 | 36 | 0 | 200 | over |
| expand_parents | 0 | 0 | 36 | 0 | 100 | within |
| fuse | 0.417725 | 0.754639 | 36 | 0 | 5 | within |
| generation | 5994 | 16736 | 17 | 0 | - | no_budget |
| normalize_dates | 0 | 0 | 1 | 0 | - | no_budget |
| python_runtime | 98.4497 | 176.077 | 36 | 0 | - | no_budget |
| query_gate | 0 | 25 | 36 | 0 | - | no_budget |
| refusal | 0.35376 | 0.436035 | 36 | 0 | 1 | within |
| rerank | 0 | 0 | 36 | 0 | 600 | within |
| search | 273.473 | 1267.44 | 36 | 0 | 400 | over |
| semantic_cache | 0 | 0 | 36 | 0 | 150 | within |
| terminology | 0 | 0 | 36 | 0 | 5 | within |
| translate | 0 | 0 | 36 | 0 | 1050 | within |
| retrieval_total | 717 (1000, within) | 2800 (2000, over) | 36 | 0 | 2000 | over |
