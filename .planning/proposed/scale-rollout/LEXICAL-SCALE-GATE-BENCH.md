# Lexical scale gate: bench output (section 2)

Verbatim output of `/usr/bin/python3.12 scripts/rag/bench/lexical-scale-gate.py scale --report` (results database lsx_results, local PG16). p95 is nearest rank over 25 timed calls; the explain table holds the auto_explain readings of qid 0 per token count.

```text
inputs: H=50000 work_mem=4MB,5MB cells=S1,S3,S10,S5,A3,A10,B3,B10,C3,C5,D3,D10,E3 registration@268d790dc head@386c85b2228e
LS-1: FAIL E3/4MB/TSR/9/q2 (hits 36865); E3/4MB/TSR/13/q3 (hits 19870); E3/5MB/TSR/9/q2 (hits 36865); E3/5MB/TSR/13/q3 (hits 19870) (128 queries with Sigma hits <= H compared)
LS-2: FAIL S1/4MB/TSR idx_scan delta 1045=0 0401=738; S1/4MB/TSR/3 plan indexes ['idx_document_chunks_lexical_tsv']; S1/4MB/TSR/9 plan indexes ['idx_document_chunks_lexical_tsv']; S1/4MB/TSR/13 plan indexes ['idx_document_chunks_lexical_tsv']; S1/4MB/BM25 idx_scan delta 1045=0 0401=738; S1/4MB/BM25/3 plan indexes ['idx_document_chunks_lexical_tsv']; S1/4MB/BM25/9 plan indexes ['idx_document_chunks_lexical_tsv']; S1/4MB/BM25/13 plan indexes ['idx_document_chunks_lexical_tsv']; S1/5MB/TSR idx_scan delta 1045=0 0401=738; S1/5MB/TSR/3 plan indexes ['idx_document_chunks_lexical_tsv']; S1/5MB/TSR/9 plan indexes ['idx_document_chunks_lexical_tsv']; S1/5MB/TSR/13 plan indexes ['idx_document_chunks_lexical_tsv'] (+100 more)
LS-3: FAIL B10/4MB/TSR/9 p95 372.8 > 341.4; B10/4MB/BM25/3 p95 913.9 > 867.1; C3/4MB/TSR/13 p95 512.7 > 477.0; C5/4MB/TSR/9 p95 369.5 > 319.5; C5/4MB/TSR/13 p95 579.3 > 522.0; C5/4MB/BM25/9 p95 484.2 > 462.4; C5/4MB/BM25/13 p95 709.1 > 617.2; C5/5MB/TSR/3 p95 266.2 > 262.6; C5/5MB/TSR/9 p95 377.8 > 339.9; C5/5MB/TSR/13 p95 552.0 > 475.6; C5/5MB/BM25/13 p95 676.0 > 591.5
LS-4: FAIL D3/4MB/TSR/3 p95 546.0 > 343.8; D3/4MB/BM25/3 p95 688.8 > 472.8; D3/5MB/TSR/3 p95 667.4 > 331.3; D3/5MB/BM25/3 p95 770.5 > 478.8; E3/4MB/TSR/3 p95 474.3 > 343.8; E3/4MB/TSR/9 p95 619.6 > 394.8; E3/4MB/TSR/13 p95 739.9 > 585.4; E3/4MB/BM25/3 p95 565.4 > 472.8; E3/4MB/BM25/9 p95 716.5 > 557.7; E3/4MB/BM25/13 p95 835.2 > 759.2
LS-5: FAIL S1/4MB/TSR/9 p95 267.5 > 250; S1/4MB/TSR/13 p95 299.2 > 250; S1/4MB/BM25/3 p95 287.1 > 250; S1/4MB/BM25/9 p95 327.5 > 250; S1/4MB/BM25/13 p95 390.6 > 250; S1/5MB/TSR/9 p95 267.9 > 250; S1/5MB/TSR/13 p95 296.0 > 250; S1/5MB/BM25/3 p95 284.0 > 250; S1/5MB/BM25/9 p95 342.3 > 250; S1/5MB/BM25/13 p95 388.3 > 250; S3/4MB/TSR/13 p95 373.6 > 250; S3/4MB/BM25/3 p95 298.5 > 250 (+84 more)
LS-6: FAIL D3/4MB/TSR/3 lossy 39858; D3/4MB/BM25/3 lossy 39858
LS-7: FAIL B3/4MB/13/q1 overlap 0.560; B3/4MB/13/q2 overlap 0.187; B3/5MB/13/q1 overlap 0.560; B3/5MB/13/q2 overlap 0.187; C3/4MB/9/q0 overlap 0.013; C3/4MB/9/q1 overlap 0.720; C3/4MB/9/q2 overlap 0.560; C3/4MB/13/q2 overlap 0.000; C3/5MB/9/q0 overlap 0.013; C3/5MB/9/q1 overlap 0.720; C3/5MB/9/q2 overlap 0.560; C3/5MB/13/q2 overlap 0.000 (+12 more) (88 queries above H, min overlap 0.000)
LS-8: report (report-only; A/B p95 factor: A3/4MB/TSR/3 3.17, A3/4MB/TSR/9 1.31, A3/4MB/TSR/13 1.77, A3/4MB/BM25/3 2.29, A3/4MB/BM25/9 1.23, A3/4MB/BM25/13 1.62, A3/5MB/TSR/3 3.11, A3/5MB/TSR/9 1.33, A3/5MB/TSR/13 2.25, A3/5MB/BM25/3 2.58, A3/5MB/BM25/9 1.25, A3/5MB/BM25/13 1.91, A10/4MB/TSR/3 2.77, A10/4MB/TSR/9 1.13, A10/4MB/TSR/13 1.24, A10/4MB/BM25/3 1.50, A10/4MB/BM25/9 1.08, A10/4MB/BM25/13 1.57, A10/5MB/TSR/3 2.02, A10/5MB/TSR/9 1.43, A10/5MB/TSR/13 1.17, A10/5MB/BM25/3 1.80, A10/5MB/BM25/9 1.20, A10/5MB/BM25/13 1.16)

lexical scale gate: FAIL (LS-1,LS-2,LS-3,LS-4,LS-5,LS-6,LS-7)
```
| cell | work_mem | leg | tokens | p50 ms | p95 ms | S p95 ms |
|---|---|---|---|---|---|---|
| S1 | 4MB | TSR | 3 | 64.9 | 209.1 | 209.1 |
| S1 | 4MB | TSR | 9 | 111.0 | 267.5 | 267.5 |
| S1 | 4MB | TSR | 13 | 154.5 | 299.2 | 299.2 |
| S1 | 4MB | BM25 | 3 | 127.8 | 287.1 | 287.1 |
| S1 | 4MB | BM25 | 9 | 171.5 | 327.5 | 327.5 |
| S1 | 4MB | BM25 | 13 | 216.3 | 390.6 | 390.6 |
| S1 | 5MB | TSR | 3 | 66.0 | 203.2 | 203.2 |
| S1 | 5MB | TSR | 9 | 110.8 | 267.9 | 267.9 |
| S1 | 5MB | TSR | 13 | 143.4 | 296.0 | 296.0 |
| S1 | 5MB | BM25 | 3 | 128.4 | 284.0 | 284.0 |
| S1 | 5MB | BM25 | 9 | 170.6 | 342.3 | 342.3 |
| S1 | 5MB | BM25 | 13 | 219.0 | 388.3 | 388.3 |
| S3 | 4MB | TSR | 3 | 186.3 | 212.5 | 212.5 |
| S3 | 4MB | TSR | 9 | 243.5 | 246.5 | 246.5 |
| S3 | 4MB | TSR | 13 | 269.4 | 373.6 | 373.6 |
| S3 | 4MB | BM25 | 3 | 225.4 | 298.5 | 298.5 |
| S3 | 4MB | BM25 | 9 | 327.2 | 355.1 | 355.1 |
| S3 | 4MB | BM25 | 13 | 387.2 | 489.5 | 489.5 |
| S3 | 5MB | TSR | 3 | 175.5 | 204.2 | 204.2 |
| S3 | 5MB | TSR | 9 | 225.6 | 235.4 | 235.4 |
| S3 | 5MB | TSR | 13 | 254.7 | 279.1 | 279.1 |
| S3 | 5MB | BM25 | 3 | 221.4 | 302.5 | 302.5 |
| S3 | 5MB | BM25 | 9 | 339.6 | 365.2 | 365.2 |
| S3 | 5MB | BM25 | 13 | 369.0 | 403.2 | 403.2 |
| S10 | 4MB | TSR | 3 | 225.7 | 603.0 | 603.0 |
| S10 | 4MB | TSR | 9 | 253.1 | 265.1 | 265.1 |
| S10 | 4MB | TSR | 13 | 273.7 | 283.7 | 283.7 |
| S10 | 4MB | BM25 | 3 | 316.7 | 685.7 | 685.7 |
| S10 | 4MB | BM25 | 9 | 348.9 | 367.2 | 367.2 |
| S10 | 4MB | BM25 | 13 | 387.4 | 415.9 | 415.9 |
| S10 | 5MB | TSR | 3 | 223.0 | 570.6 | 570.6 |
| S10 | 5MB | TSR | 9 | 246.5 | 279.0 | 279.0 |
| S10 | 5MB | TSR | 13 | 274.8 | 337.1 | 337.1 |
| S10 | 5MB | BM25 | 3 | 320.8 | 638.2 | 638.2 |
| S10 | 5MB | BM25 | 9 | 348.8 | 380.9 | 380.9 |
| S10 | 5MB | BM25 | 13 | 382.6 | 437.7 | 437.7 |
| S5 | 4MB | TSR | 3 | 192.5 | 404.4 | 404.4 |
| S5 | 4MB | TSR | 9 | 237.0 | 247.6 | 247.6 |
| S5 | 4MB | TSR | 13 | 268.6 | 409.6 | 409.6 |
| S5 | 4MB | BM25 | 3 | 286.3 | 498.5 | 498.5 |
| S5 | 4MB | BM25 | 9 | 339.5 | 361.9 | 361.9 |
| S5 | 4MB | BM25 | 13 | 382.4 | 485.8 | 485.8 |
| S5 | 5MB | TSR | 3 | 191.9 | 202.1 | 202.1 |
| S5 | 5MB | TSR | 9 | 232.1 | 263.9 | 263.9 |
| S5 | 5MB | TSR | 13 | 274.5 | 372.5 | 372.5 |
| S5 | 5MB | BM25 | 3 | 280.0 | 292.0 | 292.0 |
| S5 | 5MB | BM25 | 9 | 343.1 | 443.6 | 443.6 |
| S5 | 5MB | BM25 | 13 | 388.9 | 465.2 | 465.2 |
| A3 | 4MB | TSR | 3 | 275.0 | 709.0 | 212.5 |
| A3 | 4MB | TSR | 9 | 347.8 | 357.6 | 246.5 |
| A3 | 4MB | TSR | 13 | 339.8 | 741.7 | 373.6 |
| A3 | 4MB | BM25 | 3 | 332.7 | 753.2 | 298.5 |
| A3 | 4MB | BM25 | 9 | 443.7 | 458.9 | 355.1 |
| A3 | 4MB | BM25 | 13 | 488.4 | 862.7 | 489.5 |
| A3 | 5MB | TSR | 3 | 240.0 | 716.3 | 204.2 |
| A3 | 5MB | TSR | 9 | 312.4 | 363.6 | 235.4 |
| A3 | 5MB | TSR | 13 | 377.6 | 690.6 | 279.1 |
| A3 | 5MB | BM25 | 3 | 300.7 | 856.6 | 302.5 |
| A3 | 5MB | BM25 | 9 | 445.2 | 468.2 | 365.2 |
| A3 | 5MB | BM25 | 13 | 486.2 | 808.2 | 403.2 |
| A10 | 4MB | TSR | 3 | 878.0 | 1603.0 | 603.0 |
| A10 | 4MB | TSR | 9 | 342.0 | 422.1 | 265.1 |
| A10 | 4MB | TSR | 13 | 341.4 | 387.9 | 283.7 |
| A10 | 4MB | BM25 | 3 | 924.3 | 1373.9 | 685.7 |
| A10 | 4MB | BM25 | 9 | 444.4 | 491.5 | 367.2 |
| A10 | 4MB | BM25 | 13 | 475.0 | 749.3 | 415.9 |
| A10 | 5MB | TSR | 3 | 393.9 | 1135.4 | 570.6 |
| A10 | 5MB | TSR | 9 | 314.6 | 402.3 | 279.0 |
| A10 | 5MB | TSR | 13 | 335.2 | 374.8 | 337.1 |
| A10 | 5MB | BM25 | 3 | 522.5 | 1247.7 | 638.2 |
| A10 | 5MB | BM25 | 9 | 431.1 | 455.1 | 380.9 |
| A10 | 5MB | BM25 | 13 | 459.0 | 503.7 | 437.7 |
| B3 | 4MB | TSR | 3 | 192.6 | 223.9 | 212.5 |
| B3 | 4MB | TSR | 9 | 256.5 | 272.1 | 246.5 |
| B3 | 4MB | TSR | 13 | 291.8 | 420.1 | 373.6 |
| B3 | 4MB | BM25 | 3 | 245.9 | 328.8 | 298.5 |
| B3 | 4MB | BM25 | 9 | 348.8 | 374.3 | 355.1 |
| B3 | 4MB | BM25 | 13 | 411.6 | 532.9 | 489.5 |
| B3 | 5MB | TSR | 3 | 182.6 | 230.0 | 204.2 |
| B3 | 5MB | TSR | 9 | 261.0 | 273.3 | 235.4 |
| B3 | 5MB | TSR | 13 | 287.8 | 306.9 | 279.1 |
| B3 | 5MB | BM25 | 3 | 253.9 | 331.4 | 302.5 |
| B3 | 5MB | BM25 | 9 | 363.8 | 375.4 | 365.2 |
| B3 | 5MB | BM25 | 13 | 406.9 | 423.2 | 403.2 |
| B10 | 4MB | TSR | 3 | 238.4 | 578.0 | 603.0 |
| B10 | 4MB | TSR | 9 | 270.7 | 372.8 | 265.1 |
| B10 | 4MB | TSR | 13 | 299.9 | 313.5 | 283.7 |
| B10 | 4MB | BM25 | 3 | 336.3 | 913.9 | 685.7 |
| B10 | 4MB | BM25 | 9 | 383.6 | 455.4 | 367.2 |
| B10 | 4MB | BM25 | 13 | 399.2 | 478.5 | 415.9 |
| B10 | 5MB | TSR | 3 | 231.4 | 561.9 | 570.6 |
| B10 | 5MB | TSR | 9 | 260.1 | 281.3 | 279.0 |
| B10 | 5MB | TSR | 13 | 276.5 | 320.4 | 337.1 |
| B10 | 5MB | BM25 | 3 | 311.1 | 693.3 | 638.2 |
| B10 | 5MB | BM25 | 9 | 368.2 | 379.3 | 380.9 |
| B10 | 5MB | BM25 | 13 | 403.3 | 434.1 | 437.7 |
| C3 | 4MB | TSR | 3 | 187.1 | 214.9 | 212.5 |
| C3 | 4MB | TSR | 9 | 291.0 | 317.5 | 246.5 |
| C3 | 4MB | TSR | 13 | 330.9 | 512.7 | 373.6 |
| C3 | 4MB | BM25 | 3 | 241.8 | 308.1 | 298.5 |
| C3 | 4MB | BM25 | 9 | 366.3 | 399.5 | 355.1 |
| C3 | 4MB | BM25 | 13 | 444.5 | 615.6 | 489.5 |
| C3 | 5MB | TSR | 3 | 193.5 | 215.2 | 204.2 |
| C3 | 5MB | TSR | 9 | 252.1 | 286.9 | 235.4 |
| C3 | 5MB | TSR | 13 | 314.9 | 357.1 | 279.1 |
| C3 | 5MB | BM25 | 3 | 260.5 | 322.4 | 302.5 |
| C3 | 5MB | BM25 | 9 | 386.0 | 417.5 | 365.2 |
| C3 | 5MB | BM25 | 13 | 460.3 | 487.9 | 403.2 |
| C5 | 4MB | TSR | 3 | 209.3 | 464.6 | 404.4 |
| C5 | 4MB | TSR | 9 | 293.8 | 369.5 | 247.6 |
| C5 | 4MB | TSR | 13 | 382.1 | 579.3 | 409.6 |
| C5 | 4MB | BM25 | 3 | 334.6 | 548.0 | 498.5 |
| C5 | 4MB | BM25 | 9 | 409.9 | 484.2 | 361.9 |
| C5 | 4MB | BM25 | 13 | 555.9 | 709.1 | 485.8 |
| C5 | 5MB | TSR | 3 | 209.2 | 266.2 | 202.1 |
| C5 | 5MB | TSR | 9 | 299.1 | 377.8 | 263.9 |
| C5 | 5MB | TSR | 13 | 413.1 | 552.0 | 372.5 |
| C5 | 5MB | BM25 | 3 | 284.2 | 360.9 | 292.0 |
| C5 | 5MB | BM25 | 9 | 424.8 | 487.9 | 443.6 |
| C5 | 5MB | BM25 | 13 | 538.0 | 676.0 | 465.2 |
| D3 | 4MB | TSR | 3 | 192.3 | 546.0 | 212.5 |
| D3 | 4MB | TSR | 9 | 285.7 | 329.8 | 246.5 |
| D3 | 4MB | TSR | 13 | 330.1 | 484.4 | 373.6 |
| D3 | 4MB | BM25 | 3 | 276.1 | 688.8 | 298.5 |
| D3 | 4MB | BM25 | 9 | 392.9 | 442.0 | 355.1 |
| D3 | 4MB | BM25 | 13 | 429.5 | 614.5 | 489.5 |
| D3 | 5MB | TSR | 3 | 219.6 | 667.4 | 204.2 |
| D3 | 5MB | TSR | 9 | 287.0 | 324.2 | 235.4 |
| D3 | 5MB | TSR | 13 | 323.0 | 417.6 | 279.1 |
| D3 | 5MB | BM25 | 3 | 256.1 | 770.5 | 302.5 |
| D3 | 5MB | BM25 | 9 | 379.6 | 404.5 | 365.2 |
| D3 | 5MB | BM25 | 13 | 435.7 | 561.0 | 403.2 |
| D10 | 4MB | TSR | 3 | 615.0 | 787.5 | 603.0 |
| D10 | 4MB | TSR | 9 | 314.4 | 347.3 | 265.1 |
| D10 | 4MB | TSR | 13 | 340.0 | 359.0 | 283.7 |
| D10 | 4MB | BM25 | 3 | 708.8 | 787.8 | 685.7 |
| D10 | 4MB | BM25 | 9 | 423.1 | 468.5 | 367.2 |
| D10 | 4MB | BM25 | 13 | 452.5 | 483.1 | 415.9 |
| D10 | 5MB | TSR | 3 | 327.2 | 615.7 | 570.6 |
| D10 | 5MB | TSR | 9 | 301.3 | 330.8 | 279.0 |
| D10 | 5MB | TSR | 13 | 340.2 | 366.0 | 337.1 |
| D10 | 5MB | BM25 | 3 | 462.6 | 795.6 | 638.2 |
| D10 | 5MB | BM25 | 9 | 427.7 | 469.4 | 380.9 |
| D10 | 5MB | BM25 | 13 | 458.3 | 490.0 | 437.7 |
| E3 | 4MB | TSR | 3 | 240.2 | 474.3 | 212.5 |
| E3 | 4MB | TSR | 9 | 435.3 | 619.6 | 246.5 |
| E3 | 4MB | TSR | 13 | 558.1 | 739.9 | 373.6 |
| E3 | 4MB | BM25 | 3 | 306.4 | 565.4 | 298.5 |
| E3 | 4MB | BM25 | 9 | 484.1 | 716.5 | 355.1 |
| E3 | 4MB | BM25 | 13 | 754.3 | 835.2 | 489.5 |
| E3 | 5MB | TSR | 3 | 112.4 | 207.0 | 204.2 |
| E3 | 5MB | TSR | 9 | 217.7 | 304.5 | 235.4 |
| E3 | 5MB | TSR | 13 | 314.5 | 388.9 | 279.1 |
| E3 | 5MB | BM25 | 3 | 177.4 | 306.0 | 302.5 |
| E3 | 5MB | BM25 | 9 | 285.3 | 402.7 | 365.2 |
| E3 | 5MB | BM25 | 13 | 453.3 | 493.6 | 403.2 |

| cell | work_mem | leg | tokens | scans | indexes | exact blocks | lossy blocks | rows out | removed by filter | W | ms |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A10 | 4MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 98858 | 50001 | 49988 | 3.954 | 1784.3 |
| A10 | 4MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tsv | 96390 | 3568 | 50001 | 50002 | 2.071 | 820.6 |
| A10 | 4MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tsv | 99968 | 0 | 50001 | 49995 | 2.0 | 739.2 |
| A10 | 4MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 98858 | 50001 | 49988 | 3.954 | 1590.2 |
| A10 | 4MB | TSR | 9 | 3 | idx_document_chunks_lexical_tsv | 96390 | 3568 | 50001 | 50002 | 2.071 | 661.2 |
| A10 | 4MB | TSR | 13 | 5 | idx_document_chunks_lexical_tsv | 99968 | 0 | 50001 | 49995 | 2.0 | 574.7 |
| A10 | 5MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 98858 | 50001 | 49988 | 3.954 | 1627.1 |
| A10 | 5MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tsv | 99958 | 0 | 50001 | 50002 | 2.0 | 737.9 |
| A10 | 5MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tsv | 99968 | 0 | 50001 | 49995 | 2.0 | 561.2 |
| A10 | 5MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 98858 | 50001 | 49988 | 3.954 | 1586.1 |
| A10 | 5MB | TSR | 9 | 3 | idx_document_chunks_lexical_tsv | 99958 | 0 | 50001 | 50002 | 2.0 | 639.8 |
| A10 | 5MB | TSR | 13 | 5 | idx_document_chunks_lexical_tsv | 99968 | 0 | 50001 | 49995 | 2.0 | 536.6 |
| A3 | 4MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tsv | 52429 | 46402 | 50001 | 49992 | 2.916 | 950.7 |
| A3 | 4MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tsv | 99805 | 0 | 50001 | 49987 | 2.0 | 568.9 |
| A3 | 4MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tsv | 99903 | 0 | 50001 | 49990 | 2.0 | 617.8 |
| A3 | 4MB | TSR | 3 | 2 | idx_document_chunks_lexical_tsv | 52429 | 46402 | 50001 | 49992 | 2.916 | 829.1 |
| A3 | 4MB | TSR | 9 | 5 | idx_document_chunks_lexical_tsv | 99805 | 0 | 50001 | 49987 | 2.0 | 439.7 |
| A3 | 4MB | TSR | 13 | 8 | idx_document_chunks_lexical_tsv | 99903 | 0 | 50001 | 49990 | 2.0 | 466.7 |
| A3 | 5MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tsv | 49410 | 49421 | 50001 | 49992 | 2.976 | 965.0 |
| A3 | 5MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tsv | 99805 | 0 | 50001 | 49987 | 2.0 | 561.1 |
| A3 | 5MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tsv | 99903 | 0 | 50001 | 49990 | 2.0 | 616.3 |
| A3 | 5MB | TSR | 3 | 2 | idx_document_chunks_lexical_tsv | 49410 | 49421 | 50001 | 49992 | 2.976 | 791.8 |
| A3 | 5MB | TSR | 9 | 5 | idx_document_chunks_lexical_tsv | 99805 | 0 | 50001 | 49987 | 2.0 | 409.9 |
| A3 | 5MB | TSR | 13 | 8 | idx_document_chunks_lexical_tsv | 99903 | 0 | 50001 | 49990 | 2.0 | 431.7 |
| B10 | 4MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 3350 | 46574 | 50001 | 0 | 1.93 | 960.2 |
| B10 | 4MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tenant_profile | 49985 | 0 | 50001 | 0 | 1.0 | 674.5 |
| B10 | 4MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tenant_profile | 49995 | 0 | 50001 | 0 | 1.0 | 713.5 |
| B10 | 4MB | TSR | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 3350 | 46574 | 50001 | 0 | 1.93 | 988.9 |
| B10 | 4MB | TSR | 9 | 3 | idx_document_chunks_lexical_tenant_profile | 49985 | 0 | 50001 | 0 | 1.0 | 410.2 |
| B10 | 4MB | TSR | 13 | 5 | idx_document_chunks_lexical_tenant_profile | 49995 | 0 | 50001 | 0 | 1.0 | 384.3 |
| B10 | 5MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 11687 | 38237 | 50001 | 0 | 1.764 | 824.8 |
| B10 | 5MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tenant_profile | 49985 | 0 | 50001 | 0 | 1.0 | 497.3 |
| B10 | 5MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tenant_profile | 49995 | 0 | 50001 | 0 | 1.0 | 496.7 |
| B10 | 5MB | TSR | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 11687 | 38237 | 50001 | 0 | 1.764 | 635.5 |
| B10 | 5MB | TSR | 9 | 3 | idx_document_chunks_lexical_tenant_profile | 49985 | 0 | 50001 | 0 | 1.0 | 387.4 |
| B10 | 5MB | TSR | 13 | 5 | idx_document_chunks_lexical_tenant_profile | 49995 | 0 | 50001 | 0 | 1.0 | 387.9 |
| B3 | 4MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49923 | 0 | 50001 | 0 | 1.0 | 429.7 |
| B3 | 4MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49984 | 0 | 50001 | 0 | 1.0 | 471.2 |
| B3 | 4MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 49986 | 0 | 50001 | 0 | 1.0 | 524.9 |
| B3 | 4MB | TSR | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49923 | 0 | 50001 | 0 | 1.0 | 325.8 |
| B3 | 4MB | TSR | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49984 | 0 | 50001 | 0 | 1.0 | 361.8 |
| B3 | 4MB | TSR | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 49986 | 0 | 50001 | 0 | 1.0 | 382.7 |
| B3 | 5MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49923 | 0 | 50001 | 0 | 1.0 | 434.4 |
| B3 | 5MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49984 | 0 | 50001 | 0 | 1.0 | 479.1 |
| B3 | 5MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 49986 | 0 | 50001 | 0 | 1.0 | 532.8 |
| B3 | 5MB | TSR | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49923 | 0 | 50001 | 0 | 1.0 | 325.2 |
| B3 | 5MB | TSR | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49984 | 0 | 50001 | 0 | 1.0 | 355.5 |
| B3 | 5MB | TSR | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 49986 | 0 | 50001 | 0 | 1.0 | 376.5 |
| C3 | 4MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49946 | 0 | 50001 | 0 | 1.0 | 436.3 |
| C3 | 4MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49998 | 0 | 50001 | 0 | 1.0 | 489.2 |
| C3 | 4MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 49999 | 0 | 50001 | 0 | 1.0 | 584.5 |
| C3 | 4MB | TSR | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49946 | 0 | 50001 | 0 | 1.0 | 323.3 |
| C3 | 4MB | TSR | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49996 | 0 | 50001 | 0 | 1.0 | 384.3 |
| C3 | 4MB | TSR | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 50000 | 0 | 50001 | 0 | 1.0 | 419.5 |
| C3 | 5MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49946 | 0 | 50001 | 0 | 1.0 | 395.0 |
| C3 | 5MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49998 | 0 | 50001 | 0 | 1.0 | 454.6 |
| C3 | 5MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 49999 | 0 | 50001 | 0 | 1.0 | 543.3 |
| C3 | 5MB | TSR | 3 | 2 | idx_document_chunks_lexical_tenant_profile | 49946 | 0 | 50001 | 0 | 1.0 | 308.3 |
| C3 | 5MB | TSR | 9 | 5 | idx_document_chunks_lexical_tenant_profile | 49996 | 0 | 50001 | 0 | 1.0 | 368.5 |
| C3 | 5MB | TSR | 13 | 8 | idx_document_chunks_lexical_tenant_profile | 50000 | 0 | 50001 | 0 | 1.0 | 411.3 |
| C5 | 4MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 21868 | 28119 | 50001 | 0 | 1.563 | 653.9 |
| C5 | 4MB | BM25 | 9 | 4 | idx_document_chunks_lexical_tenant_profile | 50000 | 0 | 50001 | 0 | 1.0 | 529.9 |
| C5 | 4MB | BM25 | 13 | 7 | idx_document_chunks_lexical_tenant_profile | 49999 | 0 | 50001 | 0 | 1.0 | 626.2 |
| C5 | 4MB | TSR | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 21868 | 28119 | 50001 | 0 | 1.563 | 542.8 |
| C5 | 4MB | TSR | 9 | 4 | idx_document_chunks_lexical_tenant_profile | 49997 | 0 | 50001 | 0 | 1.0 | 372.2 |
| C5 | 4MB | TSR | 13 | 6 | idx_document_chunks_lexical_tenant_profile | 49997 | 0 | 50001 | 0 | 1.0 | 450.4 |
| C5 | 5MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 49987 | 0 | 50001 | 0 | 1.0 | 390.2 |
| C5 | 5MB | BM25 | 9 | 4 | idx_document_chunks_lexical_tenant_profile | 50000 | 0 | 50001 | 0 | 1.0 | 498.3 |
| C5 | 5MB | BM25 | 13 | 7 | idx_document_chunks_lexical_tenant_profile | 49999 | 0 | 50001 | 0 | 1.0 | 607.0 |
| C5 | 5MB | TSR | 3 | 1 | idx_document_chunks_lexical_tenant_profile | 49987 | 0 | 50001 | 0 | 1.0 | 317.0 |
| C5 | 5MB | TSR | 9 | 4 | idx_document_chunks_lexical_tenant_profile | 49997 | 0 | 50001 | 0 | 1.0 | 397.1 |
| C5 | 5MB | TSR | 13 | 6 | idx_document_chunks_lexical_tenant_profile | 49997 | 0 | 50001 | 0 | 1.0 | 452.5 |
| D10 | 4MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 49898 | 50001 | 0 | 1.996 | 1056.7 |
| D10 | 4MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tsv | 94784 | 1761 | 50001 | 46583 | 1.967 | 553.0 |
| D10 | 4MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tsv | 86654 | 0 | 50001 | 36673 | 1.733 | 559.6 |
| D10 | 4MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 49898 | 50001 | 0 | 1.996 | 957.5 |
| D10 | 4MB | TSR | 9 | 3 | idx_document_chunks_lexical_tsv | 94784 | 1761 | 50001 | 46583 | 1.967 | 440.0 |
| D10 | 4MB | TSR | 13 | 5 | idx_document_chunks_lexical_tsv | 86654 | 0 | 50001 | 36673 | 1.733 | 408.2 |
| D10 | 5MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 49898 | 50001 | 0 | 1.996 | 1054.2 |
| D10 | 5MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tsv | 96545 | 0 | 50001 | 46583 | 1.932 | 746.3 |
| D10 | 5MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tsv | 86654 | 0 | 50001 | 36673 | 1.733 | 555.2 |
| D10 | 5MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 0 | 49898 | 50001 | 0 | 1.996 | 917.1 |
| D10 | 5MB | TSR | 9 | 3 | idx_document_chunks_lexical_tsv | 96545 | 0 | 50001 | 46583 | 1.932 | 625.9 |
| D10 | 5MB | TSR | 13 | 5 | idx_document_chunks_lexical_tsv | 86654 | 0 | 50001 | 36673 | 1.733 | 377.8 |
| D3 | 4MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tsv | 51845 | 39858 | 50001 | 41987 | 2.634 | 813.2 |
| D3 | 4MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tsv | 90854 | 0 | 50001 | 40929 | 1.819 | 497.8 |
| D3 | 4MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tsv | 86200 | 0 | 50001 | 36253 | 1.725 | 535.1 |
| D3 | 4MB | TSR | 3 | 2 | idx_document_chunks_lexical_tsv | 51845 | 39858 | 50001 | 41987 | 2.634 | 701.3 |
| D3 | 4MB | TSR | 9 | 5 | idx_document_chunks_lexical_tsv | 90854 | 0 | 50001 | 40929 | 1.819 | 378.6 |
| D3 | 4MB | TSR | 13 | 8 | idx_document_chunks_lexical_tsv | 86200 | 0 | 50001 | 36253 | 1.725 | 410.6 |
| D3 | 5MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tsv | 46209 | 45494 | 50001 | 41987 | 2.747 | 789.4 |
| D3 | 5MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tsv | 90854 | 0 | 50001 | 40929 | 1.819 | 468.9 |
| D3 | 5MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tsv | 86200 | 0 | 50001 | 36253 | 1.725 | 534.9 |
| D3 | 5MB | TSR | 3 | 2 | idx_document_chunks_lexical_tsv | 46209 | 45494 | 50001 | 41987 | 2.747 | 681.4 |
| D3 | 5MB | TSR | 9 | 5 | idx_document_chunks_lexical_tsv | 90854 | 0 | 50001 | 40929 | 1.819 | 362.1 |
| D3 | 5MB | TSR | 13 | 8 | idx_document_chunks_lexical_tsv | 86200 | 0 | 50001 | 36253 | 1.725 | 390.9 |
| E3 | 4MB | BM25 | 3 | 2 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 74156 | 0 | 50001 | 0 | 1.489 | 659.0 |
| E3 | 4MB | BM25 | 9 | 7 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 74225 | 0 | 50001 | 0 | 1.486 | 772.7 |
| E3 | 4MB | BM25 | 13 | 10 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 74345 | 0 | 50001 | 0 | 1.488 | 864.3 |
| E3 | 4MB | TSR | 3 | 2 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 74156 | 0 | 50001 | 0 | 1.489 | 564.4 |
| E3 | 4MB | TSR | 9 | 7 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 74225 | 0 | 50001 | 0 | 1.486 | 666.5 |
| E3 | 4MB | TSR | 13 | 10 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 74345 | 0 | 50001 | 0 | 1.488 | 734.4 |
| E3 | 5MB | BM25 | 3 | 2 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 49937 | 0 | 50001 | 0 | 1.0 | 425.8 |
| E3 | 5MB | BM25 | 9 | 7 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 49963 | 0 | 50001 | 0 | 1.0 | 519.5 |
| E3 | 5MB | BM25 | 13 | 10 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 49965 | 0 | 50001 | 0 | 1.0 | 532.7 |
| E3 | 5MB | TSR | 3 | 2 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 49937 | 0 | 50001 | 0 | 1.0 | 311.1 |
| E3 | 5MB | TSR | 9 | 7 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 49963 | 0 | 50001 | 0 | 1.0 | 402.3 |
| E3 | 5MB | TSR | 13 | 10 | document_chunks_access_groups_gin,idx_document_chunks_lexical_tsv | 49965 | 0 | 50001 | 0 | 1.0 | 444.3 |
| S1 | 4MB | BM25 | 3 | 3 | idx_document_chunks_lexical_tsv | 46963 | 0 | 50001 | 0 | 1.0 | 396.5 |
| S1 | 4MB | BM25 | 9 | 8 | idx_document_chunks_lexical_tsv | 49851 | 0 | 50001 | 0 | 1.0 | 449.4 |
| S1 | 4MB | BM25 | 13 | 12 | idx_document_chunks_lexical_tsv | 49880 | 0 | 50001 | 0 | 1.0 | 508.8 |
| S1 | 4MB | TSR | 3 | 3 | idx_document_chunks_lexical_tsv | 55631 | 0 | 60432 | 0 | 1.0 | 310.1 |
| S1 | 4MB | TSR | 9 | 8 | idx_document_chunks_lexical_tsv | 64126 | 0 | 64419 | 0 | 1.0 | 330.3 |
| S1 | 4MB | TSR | 13 | 12 | idx_document_chunks_lexical_tsv | 67789 | 0 | 68082 | 0 | 1.0 | 363.5 |
| S1 | 5MB | BM25 | 3 | 3 | idx_document_chunks_lexical_tsv | 46963 | 0 | 50001 | 0 | 1.0 | 380.7 |
| S1 | 5MB | BM25 | 9 | 8 | idx_document_chunks_lexical_tsv | 49851 | 0 | 50001 | 0 | 1.0 | 438.4 |
| S1 | 5MB | BM25 | 13 | 12 | idx_document_chunks_lexical_tsv | 49880 | 0 | 50001 | 0 | 1.0 | 509.8 |
| S1 | 5MB | TSR | 3 | 3 | idx_document_chunks_lexical_tsv | 55631 | 0 | 60432 | 0 | 1.0 | 274.1 |
| S1 | 5MB | TSR | 9 | 8 | idx_document_chunks_lexical_tsv | 64126 | 0 | 64419 | 0 | 1.0 | 324.4 |
| S1 | 5MB | TSR | 13 | 12 | idx_document_chunks_lexical_tsv | 67789 | 0 | 68082 | 0 | 1.0 | 367.7 |
| S10 | 4MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 3774 | 46124 | 50001 | 0 | 1.921 | 1049.8 |
| S10 | 4MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tsv | 49979 | 0 | 50001 | 0 | 1.0 | 488.6 |
| S10 | 4MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tsv | 49987 | 0 | 50001 | 0 | 1.0 | 563.6 |
| S10 | 4MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 3774 | 46124 | 50001 | 0 | 1.921 | 821.0 |
| S10 | 4MB | TSR | 9 | 3 | idx_document_chunks_lexical_tsv | 49979 | 0 | 50001 | 0 | 1.0 | 323.4 |
| S10 | 4MB | TSR | 13 | 5 | idx_document_chunks_lexical_tsv | 49987 | 0 | 50001 | 0 | 1.0 | 347.6 |
| S10 | 5MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 12172 | 37726 | 50001 | 0 | 1.753 | 685.7 |
| S10 | 5MB | BM25 | 9 | 3 | idx_document_chunks_lexical_tsv | 49979 | 0 | 50001 | 0 | 1.0 | 473.5 |
| S10 | 5MB | BM25 | 13 | 5 | idx_document_chunks_lexical_tsv | 49987 | 0 | 50001 | 0 | 1.0 | 509.5 |
| S10 | 5MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 12172 | 37726 | 50001 | 0 | 1.753 | 641.0 |
| S10 | 5MB | TSR | 9 | 3 | idx_document_chunks_lexical_tsv | 49979 | 0 | 50001 | 0 | 1.0 | 338.6 |
| S10 | 5MB | TSR | 13 | 5 | idx_document_chunks_lexical_tsv | 49987 | 0 | 50001 | 0 | 1.0 | 348.5 |
| S3 | 4MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tsv | 49821 | 0 | 50001 | 0 | 1.0 | 421.6 |
| S3 | 4MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tsv | 49948 | 0 | 50001 | 0 | 1.0 | 454.2 |
| S3 | 4MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tsv | 49958 | 0 | 50001 | 0 | 1.0 | 506.4 |
| S3 | 4MB | TSR | 3 | 2 | idx_document_chunks_lexical_tsv | 49821 | 0 | 50001 | 0 | 1.0 | 303.1 |
| S3 | 4MB | TSR | 9 | 5 | idx_document_chunks_lexical_tsv | 49948 | 0 | 50001 | 0 | 1.0 | 322.9 |
| S3 | 4MB | TSR | 13 | 8 | idx_document_chunks_lexical_tsv | 49958 | 0 | 50001 | 0 | 1.0 | 345.6 |
| S3 | 5MB | BM25 | 3 | 2 | idx_document_chunks_lexical_tsv | 49821 | 0 | 50001 | 0 | 1.0 | 369.7 |
| S3 | 5MB | BM25 | 9 | 5 | idx_document_chunks_lexical_tsv | 49948 | 0 | 50001 | 0 | 1.0 | 412.9 |
| S3 | 5MB | BM25 | 13 | 8 | idx_document_chunks_lexical_tsv | 49958 | 0 | 50001 | 0 | 1.0 | 462.5 |
| S3 | 5MB | TSR | 3 | 2 | idx_document_chunks_lexical_tsv | 49821 | 0 | 50001 | 0 | 1.0 | 294.3 |
| S3 | 5MB | TSR | 9 | 5 | idx_document_chunks_lexical_tsv | 49948 | 0 | 50001 | 0 | 1.0 | 329.6 |
| S3 | 5MB | TSR | 13 | 8 | idx_document_chunks_lexical_tsv | 49958 | 0 | 50001 | 0 | 1.0 | 341.7 |
| S5 | 4MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 24679 | 25222 | 50001 | 0 | 1.503 | 608.0 |
| S5 | 4MB | BM25 | 9 | 4 | idx_document_chunks_lexical_tsv | 49968 | 0 | 50001 | 0 | 1.0 | 477.2 |
| S5 | 4MB | BM25 | 13 | 7 | idx_document_chunks_lexical_tsv | 49980 | 0 | 50001 | 0 | 1.0 | 528.4 |
| S5 | 4MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 24679 | 25222 | 50001 | 0 | 1.503 | 464.1 |
| S5 | 4MB | TSR | 9 | 4 | idx_document_chunks_lexical_tsv | 49968 | 0 | 50001 | 0 | 1.0 | 323.1 |
| S5 | 4MB | TSR | 13 | 7 | idx_document_chunks_lexical_tsv | 49980 | 0 | 50001 | 0 | 1.0 | 372.1 |
| S5 | 5MB | BM25 | 3 | 1 | idx_document_chunks_lexical_tsv | 49901 | 0 | 50001 | 0 | 1.0 | 375.8 |
| S5 | 5MB | BM25 | 9 | 4 | idx_document_chunks_lexical_tsv | 49968 | 0 | 50001 | 0 | 1.0 | 462.2 |
| S5 | 5MB | BM25 | 13 | 7 | idx_document_chunks_lexical_tsv | 49980 | 0 | 50001 | 0 | 1.0 | 521.2 |
| S5 | 5MB | TSR | 3 | 1 | idx_document_chunks_lexical_tsv | 49901 | 0 | 50001 | 0 | 1.0 | 286.7 |
| S5 | 5MB | TSR | 9 | 4 | idx_document_chunks_lexical_tsv | 49968 | 0 | 50001 | 0 | 1.0 | 331.3 |
| S5 | 5MB | TSR | 13 | 7 | idx_document_chunks_lexical_tsv | 49980 | 0 | 50001 | 0 | 1.0 | 369.9 |
