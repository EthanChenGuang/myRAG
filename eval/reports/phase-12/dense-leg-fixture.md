# Dense-leg reading (Phase 12, 12-GATES.md)

Mode fixture; eval set `d49a43cc2916`, 571 item(s), 421 answerable; iterative scan off, exact cutoff 100000, limit 50; seed 20261128, 10000 resamples.

| Arm | Recall@5 | Recall@10 | Recall@20 | MRR@10 | nDCG@10 | overlap@10 | overlap@50 | p50 ms | p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F-ANN | 0.7292 | 0.7506 | 0.7530 | 0.6430 | 0.6596 | 0.9982 | 0.9845 | 11.74 | 18.23 |
| H-ANN | 0.7292 | 0.7506 | 0.7530 | 0.6430 | 0.6596 | 0.9904 | 0.9829 | 16.86 | 24.58 |
| F-EXACT | 0.7292 | 0.7506 | 0.7530 | 0.6430 | 0.6596 | 1.0000 | 1.0000 | 14.31 | 21.62 |
| H-EXACT | 0.7292 | 0.7506 | 0.7530 | 0.6430 | 0.6596 | 0.9921 | 0.9974 | 20.90 | 29.72 |

H-ANN minus F-ANN, paired:

| Metric | n | mean d | 95% interval |
| --- | --- | --- | --- |
| recall_at_5 | 421 | 0.0000 | [0.0000, 0.0000] |
| recall_at_10 | 421 | 0.0000 | [0.0000, 0.0000] |
| recall_at_20 | 421 | 0.0000 | [0.0000, 0.0000] |
| mrr_at_10 | 421 | 0.0000 | [-0.0036, 0.0036] |
| ndcg_at_10 | 421 | 0.0000 | [-0.0026, 0.0026] |

delta cos (H-EXACT minus F-EXACT): n 28476, p50 abs 0.000006, p99 abs 0.000043, max abs 0.000130

| Rule | Status |
| --- | --- |
| G12-FIX-2 | PASS |
| G12-FIX-6 | REPORT |

**fixture: wiring proven**

> A fixture result proves wiring only and allows no site's switch (12-GATES.md, D-08).
> Fixture dense-leg metrics and paired differences are report only.
