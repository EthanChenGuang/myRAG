# Phase 04.4 (local_rerank_idf) gates

Verdict: **PASS** over off_identity, no_slice_drop, all_zero, latency, refusal. Noise band: max(3 x spread, 0.02).

| Gate | Decision | Verdict | Offenders |
| --- | --- | --- | --- |
| off_identity | D-61 (a) | PASS | 0 |
| no_slice_drop | D-61 (b) | PASS | 0 |
| all_zero | D-61 (c) | PASS | 0 |
| latency | D-61 (d) | PASS | 0 |
| refusal | D-61 (e) | PASS | 0 |

## off_identity (D-61 (a))

Runs: off-prechunked, off-ingest, off-voice.

| Number | Value |
| --- | --- |
| command.characterization.exit_code | 0 |
| off-ingest.nonzero_cells | 0 |
| off-prechunked.nonzero_cells | 0 |
| off-voice.nonzero_cells | 0 |

## no_slice_drop (D-61 (b))

Runs: v2-default-pool-lucene-prechunked, v2-default-pool-classic-prechunked, v2-default-pool-lucene-ingest, v2-default-pool-classic-ingest, v2-default-tenant-lucene-prechunked, v2-default-tenant-classic-prechunked, v2-default-tenant-lucene-ingest, v2-default-tenant-classic-ingest, v2-bm25-pool-lucene-prechunked, v2-bm25-pool-classic-prechunked, v2-bm25-pool-lucene-ingest, v2-bm25-pool-classic-ingest, v2-bm25-tenant-lucene-prechunked, v2-bm25-tenant-classic-prechunked, v2-bm25-tenant-lucene-ingest, v2-bm25-tenant-classic-ingest, voice-pool-lucene-prechunked, voice-pool-classic-prechunked.

| Number | Value |
| --- | --- |
| v2-bm25-pool-classic-ingest.mrr | 0.6888 |
| v2-bm25-pool-classic-ingest.recall_at_10 | 0.7545 |
| v2-bm25-pool-classic-ingest.recall_at_5 | 0.7455 |
| v2-bm25-pool-classic-prechunked.mrr | 0.6697 |
| v2-bm25-pool-classic-prechunked.recall_at_10 | 0.7418 |
| v2-bm25-pool-classic-prechunked.recall_at_5 | 0.7254 |
| v2-bm25-pool-lucene-ingest.mrr | 0.6997 |
| v2-bm25-pool-lucene-ingest.recall_at_10 | 0.7723 |
| v2-bm25-pool-lucene-ingest.recall_at_5 | 0.7634 |
| v2-bm25-pool-lucene-prechunked.mrr | 0.6793 |
| v2-bm25-pool-lucene-prechunked.recall_at_10 | 0.7561 |
| v2-bm25-pool-lucene-prechunked.recall_at_5 | 0.7439 |
| v2-bm25-tenant-classic-ingest.mrr | 0.7025 |
| v2-bm25-tenant-classic-ingest.recall_at_10 | 0.7723 |
| v2-bm25-tenant-classic-ingest.recall_at_5 | 0.7664 |
| v2-bm25-tenant-classic-prechunked.mrr | 0.6827 |
| v2-bm25-tenant-classic-prechunked.recall_at_10 | 0.7561 |
| v2-bm25-tenant-classic-prechunked.recall_at_5 | 0.7439 |
| v2-bm25-tenant-lucene-ingest.mrr | 0.7024 |
| v2-bm25-tenant-lucene-ingest.recall_at_10 | 0.7723 |
| v2-bm25-tenant-lucene-ingest.recall_at_5 | 0.7664 |
| v2-bm25-tenant-lucene-prechunked.mrr | 0.6827 |
| v2-bm25-tenant-lucene-prechunked.recall_at_10 | 0.7561 |
| v2-bm25-tenant-lucene-prechunked.recall_at_5 | 0.7439 |
| v2-default-pool-classic-ingest.mrr | 0.6886 |
| v2-default-pool-classic-ingest.recall_at_10 | 0.7604 |
| v2-default-pool-classic-ingest.recall_at_5 | 0.7485 |
| v2-default-pool-classic-prechunked.mrr | 0.6677 |
| v2-default-pool-classic-prechunked.recall_at_10 | 0.7439 |
| v2-default-pool-classic-prechunked.recall_at_5 | 0.7316 |
| v2-default-pool-lucene-ingest.mrr | 0.6998 |
| v2-default-pool-lucene-ingest.recall_at_10 | 0.7753 |
| v2-default-pool-lucene-ingest.recall_at_5 | 0.7634 |
| v2-default-pool-lucene-prechunked.mrr | 0.6772 |
| v2-default-pool-lucene-prechunked.recall_at_10 | 0.7561 |
| v2-default-pool-lucene-prechunked.recall_at_5 | 0.7439 |
| v2-default-tenant-classic-ingest.mrr | 0.7021 |
| v2-default-tenant-classic-ingest.recall_at_10 | 0.7723 |
| v2-default-tenant-classic-ingest.recall_at_5 | 0.7664 |
| v2-default-tenant-classic-prechunked.mrr | 0.6806 |
| v2-default-tenant-classic-prechunked.recall_at_10 | 0.7561 |
| v2-default-tenant-classic-prechunked.recall_at_5 | 0.7439 |
| v2-default-tenant-lucene-ingest.mrr | 0.7020 |
| v2-default-tenant-lucene-ingest.recall_at_10 | 0.7723 |
| v2-default-tenant-lucene-ingest.recall_at_5 | 0.7664 |
| v2-default-tenant-lucene-prechunked.mrr | 0.6806 |
| v2-default-tenant-lucene-prechunked.recall_at_10 | 0.7561 |
| v2-default-tenant-lucene-prechunked.recall_at_5 | 0.7439 |
| voice-pool-classic-prechunked.mrr | 0.8111 |
| voice-pool-classic-prechunked.recall_at_10 | 0.8975 |
| voice-pool-classic-prechunked.recall_at_5 | 0.8975 |
| voice-pool-lucene-prechunked.mrr | 0.8111 |
| voice-pool-lucene-prechunked.recall_at_10 | 0.8996 |
| voice-pool-lucene-prechunked.recall_at_5 | 0.8996 |

## all_zero (D-61 (c))

Runs: v2-default-pool-lucene-prechunked, v2-default-pool-classic-prechunked, v2-default-pool-lucene-ingest, v2-default-pool-classic-ingest, v2-default-tenant-lucene-prechunked, v2-default-tenant-classic-prechunked, v2-default-tenant-lucene-ingest, v2-default-tenant-classic-ingest, v2-bm25-pool-lucene-prechunked, v2-bm25-pool-classic-prechunked, v2-bm25-pool-lucene-ingest, v2-bm25-pool-classic-ingest, v2-bm25-tenant-lucene-prechunked, v2-bm25-tenant-classic-prechunked, v2-bm25-tenant-lucene-ingest, v2-bm25-tenant-classic-ingest, voice-pool-lucene-prechunked, voice-pool-classic-prechunked.

| Number | Value |
| --- | --- |
| v2-bm25-pool-classic-ingest.all_zero | 89 |
| v2-bm25-pool-classic-ingest.class.all_negative_idf | 2 |
| v2-bm25-pool-classic-ingest.class.mixed | 1 |
| v2-bm25-pool-classic-ingest.class.no_term_overlap | 86 |
| v2-bm25-pool-classic-ingest.classes.items_scored | 681 |
| v2-bm25-pool-classic-ingest.items_scored | 681 |
| v2-bm25-pool-classic-prechunked.all_zero | 84 |
| v2-bm25-pool-classic-prechunked.class.all_negative_idf | 0 |
| v2-bm25-pool-classic-prechunked.class.mixed | 1 |
| v2-bm25-pool-classic-prechunked.class.no_term_overlap | 83 |
| v2-bm25-pool-classic-prechunked.classes.items_scored | 533 |
| v2-bm25-pool-classic-prechunked.items_scored | 533 |
| v2-bm25-pool-lucene-ingest.all_zero | 86 |
| v2-bm25-pool-lucene-ingest.items_scored | 681 |
| v2-bm25-pool-lucene-ingest.still_all_zero.all_negative_idf | 0 |
| v2-bm25-pool-lucene-ingest.still_all_zero.mixed | 0 |
| v2-bm25-pool-lucene-ingest.still_all_zero.no_term_overlap | 86 |
| v2-bm25-pool-lucene-ingest~v2-bm25-pool-classic-ingest.measured | 1 |
| v2-bm25-pool-lucene-prechunked.all_zero | 83 |
| v2-bm25-pool-lucene-prechunked.items_scored | 533 |
| v2-bm25-pool-lucene-prechunked.still_all_zero.all_negative_idf | 0 |
| v2-bm25-pool-lucene-prechunked.still_all_zero.mixed | 0 |
| v2-bm25-pool-lucene-prechunked.still_all_zero.no_term_overlap | 83 |
| v2-bm25-pool-lucene-prechunked~v2-bm25-pool-classic-prechunked.measured | 1 |
| v2-bm25-tenant-classic-ingest.all_zero | 111 |
| v2-bm25-tenant-classic-ingest.class.all_negative_idf | 10 |
| v2-bm25-tenant-classic-ingest.class.mixed | 15 |
| v2-bm25-tenant-classic-ingest.class.no_term_overlap | 86 |
| v2-bm25-tenant-classic-ingest.classes.items_scored | 681 |
| v2-bm25-tenant-classic-ingest.items_scored | 681 |
| v2-bm25-tenant-classic-prechunked.all_zero | 93 |
| v2-bm25-tenant-classic-prechunked.class.all_negative_idf | 10 |
| v2-bm25-tenant-classic-prechunked.class.mixed | 0 |
| v2-bm25-tenant-classic-prechunked.class.no_term_overlap | 83 |
| v2-bm25-tenant-classic-prechunked.classes.items_scored | 533 |
| v2-bm25-tenant-classic-prechunked.items_scored | 533 |
| v2-bm25-tenant-lucene-ingest.all_zero | 86 |
| v2-bm25-tenant-lucene-ingest.items_scored | 681 |
| v2-bm25-tenant-lucene-ingest.still_all_zero.all_negative_idf | 0 |
| v2-bm25-tenant-lucene-ingest.still_all_zero.mixed | 0 |
| v2-bm25-tenant-lucene-ingest.still_all_zero.no_term_overlap | 86 |
| v2-bm25-tenant-lucene-ingest~v2-bm25-tenant-classic-ingest.measured | 1 |
| v2-bm25-tenant-lucene-prechunked.all_zero | 83 |
| v2-bm25-tenant-lucene-prechunked.items_scored | 533 |
| v2-bm25-tenant-lucene-prechunked.still_all_zero.all_negative_idf | 0 |
| v2-bm25-tenant-lucene-prechunked.still_all_zero.mixed | 0 |
| v2-bm25-tenant-lucene-prechunked.still_all_zero.no_term_overlap | 83 |
| v2-bm25-tenant-lucene-prechunked~v2-bm25-tenant-classic-prechunked.measured | 1 |
| v2-default-pool-classic-ingest.all_zero | 89 |
| v2-default-pool-classic-ingest.class.all_negative_idf | 2 |
| v2-default-pool-classic-ingest.class.mixed | 1 |
| v2-default-pool-classic-ingest.class.no_term_overlap | 86 |
| v2-default-pool-classic-ingest.classes.items_scored | 681 |
| v2-default-pool-classic-ingest.items_scored | 681 |
| v2-default-pool-classic-prechunked.all_zero | 84 |
| v2-default-pool-classic-prechunked.class.all_negative_idf | 0 |
| v2-default-pool-classic-prechunked.class.mixed | 1 |
| v2-default-pool-classic-prechunked.class.no_term_overlap | 83 |
| v2-default-pool-classic-prechunked.classes.items_scored | 533 |
| v2-default-pool-classic-prechunked.items_scored | 533 |
| v2-default-pool-lucene-ingest.all_zero | 86 |
| v2-default-pool-lucene-ingest.items_scored | 681 |
| v2-default-pool-lucene-ingest.still_all_zero.all_negative_idf | 0 |
| v2-default-pool-lucene-ingest.still_all_zero.mixed | 0 |
| v2-default-pool-lucene-ingest.still_all_zero.no_term_overlap | 86 |
| v2-default-pool-lucene-ingest~v2-default-pool-classic-ingest.measured | 1 |
| v2-default-pool-lucene-prechunked.all_zero | 83 |
| v2-default-pool-lucene-prechunked.items_scored | 533 |
| v2-default-pool-lucene-prechunked.still_all_zero.all_negative_idf | 0 |
| v2-default-pool-lucene-prechunked.still_all_zero.mixed | 0 |
| v2-default-pool-lucene-prechunked.still_all_zero.no_term_overlap | 83 |
| v2-default-pool-lucene-prechunked~v2-default-pool-classic-prechunked.measured | 1 |
| v2-default-tenant-classic-ingest.all_zero | 111 |
| v2-default-tenant-classic-ingest.class.all_negative_idf | 10 |
| v2-default-tenant-classic-ingest.class.mixed | 15 |
| v2-default-tenant-classic-ingest.class.no_term_overlap | 86 |
| v2-default-tenant-classic-ingest.classes.items_scored | 681 |
| v2-default-tenant-classic-ingest.items_scored | 681 |
| v2-default-tenant-classic-prechunked.all_zero | 93 |
| v2-default-tenant-classic-prechunked.class.all_negative_idf | 10 |
| v2-default-tenant-classic-prechunked.class.mixed | 0 |
| v2-default-tenant-classic-prechunked.class.no_term_overlap | 83 |
| v2-default-tenant-classic-prechunked.classes.items_scored | 533 |
| v2-default-tenant-classic-prechunked.items_scored | 533 |
| v2-default-tenant-lucene-ingest.all_zero | 86 |
| v2-default-tenant-lucene-ingest.items_scored | 681 |
| v2-default-tenant-lucene-ingest.still_all_zero.all_negative_idf | 0 |
| v2-default-tenant-lucene-ingest.still_all_zero.mixed | 0 |
| v2-default-tenant-lucene-ingest.still_all_zero.no_term_overlap | 86 |
| v2-default-tenant-lucene-ingest~v2-default-tenant-classic-ingest.measured | 1 |
| v2-default-tenant-lucene-prechunked.all_zero | 83 |
| v2-default-tenant-lucene-prechunked.items_scored | 533 |
| v2-default-tenant-lucene-prechunked.still_all_zero.all_negative_idf | 0 |
| v2-default-tenant-lucene-prechunked.still_all_zero.mixed | 0 |
| v2-default-tenant-lucene-prechunked.still_all_zero.no_term_overlap | 83 |
| v2-default-tenant-lucene-prechunked~v2-default-tenant-classic-prechunked.measured | 1 |
| voice-pool-classic-prechunked.all_zero | 11 |
| voice-pool-classic-prechunked.class.all_negative_idf | 0 |
| voice-pool-classic-prechunked.class.mixed | 0 |
| voice-pool-classic-prechunked.class.no_term_overlap | 11 |
| voice-pool-classic-prechunked.classes.items_scored | 430 |
| voice-pool-classic-prechunked.items_scored | 430 |
| voice-pool-lucene-prechunked.all_zero | 11 |
| voice-pool-lucene-prechunked.items_scored | 430 |
| voice-pool-lucene-prechunked.still_all_zero.all_negative_idf | 0 |
| voice-pool-lucene-prechunked.still_all_zero.mixed | 0 |
| voice-pool-lucene-prechunked.still_all_zero.no_term_overlap | 11 |
| voice-pool-lucene-prechunked~voice-pool-classic-prechunked.measured | 1 |

## latency (D-61 (d))

Runs: v2-default-pool-lucene-prechunked, v2-default-pool-lucene-ingest, v2-default-tenant-lucene-prechunked, v2-default-tenant-lucene-ingest, v2-bm25-pool-lucene-prechunked, v2-bm25-pool-lucene-ingest, v2-bm25-tenant-lucene-prechunked, v2-bm25-tenant-lucene-ingest, voice-pool-lucene-prechunked.

| Number | Value |
| --- | --- |
| v2-bm25-pool-lucene-ingest.rerank.p50_ms | 1.0000 |
| v2-bm25-pool-lucene-ingest.rerank.p95_ms | 3.0000 |
| v2-bm25-pool-lucene-prechunked.rerank.p50_ms | 1.0000 |
| v2-bm25-pool-lucene-prechunked.rerank.p95_ms | 3.0000 |
| v2-bm25-tenant-lucene-ingest.rerank.p50_ms | 14.0000 |
| v2-bm25-tenant-lucene-ingest.rerank.p95_ms | 26.0000 |
| v2-bm25-tenant-lucene-prechunked.rerank.p50_ms | 12.0000 |
| v2-bm25-tenant-lucene-prechunked.rerank.p95_ms | 26.0000 |
| v2-default-pool-lucene-ingest.rerank.p50_ms | 1.0000 |
| v2-default-pool-lucene-ingest.rerank.p95_ms | 3.0000 |
| v2-default-pool-lucene-prechunked.rerank.p50_ms | 1.0000 |
| v2-default-pool-lucene-prechunked.rerank.p95_ms | 4.0000 |
| v2-default-tenant-lucene-ingest.rerank.p50_ms | 14.0000 |
| v2-default-tenant-lucene-ingest.rerank.p95_ms | 29.0000 |
| v2-default-tenant-lucene-prechunked.rerank.p50_ms | 15.0000 |
| v2-default-tenant-lucene-prechunked.rerank.p95_ms | 29.0000 |
| voice-pool-lucene-prechunked.rerank.p50_ms | 1.0000 |
| voice-pool-lucene-prechunked.rerank.p95_ms | 2.0000 |

## refusal (D-61 (e))

Runs: v2-default-pool-lucene-prechunked, v2-default-pool-classic-prechunked, v2-default-pool-lucene-ingest, v2-default-pool-classic-ingest, v2-default-tenant-lucene-prechunked, v2-default-tenant-classic-prechunked, v2-default-tenant-lucene-ingest, v2-default-tenant-classic-ingest, v2-bm25-pool-lucene-prechunked, v2-bm25-pool-classic-prechunked, v2-bm25-pool-lucene-ingest, v2-bm25-pool-classic-ingest, v2-bm25-tenant-lucene-prechunked, v2-bm25-tenant-classic-prechunked, v2-bm25-tenant-lucene-ingest, v2-bm25-tenant-classic-ingest, voice-pool-lucene-prechunked, voice-pool-classic-prechunked.

| Number | Value |
| --- | --- |
| v2-bm25-pool-classic-ingest.correct_refusal_rate | 1.0000 |
| v2-bm25-pool-classic-ingest.false_answer_rate | 0.0000 |
| v2-bm25-pool-classic-ingest.false_refusal_rate | 0.1935 |
| v2-bm25-pool-classic-prechunked.correct_refusal_rate | 1.0000 |
| v2-bm25-pool-classic-prechunked.false_answer_rate | 0.0000 |
| v2-bm25-pool-classic-prechunked.false_refusal_rate | 0.2172 |
| v2-bm25-pool-lucene-ingest.correct_refusal_rate | 1.0000 |
| v2-bm25-pool-lucene-ingest.false_answer_rate | 0.0000 |
| v2-bm25-pool-lucene-ingest.false_refusal_rate | 0.1935 |
| v2-bm25-pool-lucene-prechunked.correct_refusal_rate | 1.0000 |
| v2-bm25-pool-lucene-prechunked.false_answer_rate | 0.0000 |
| v2-bm25-pool-lucene-prechunked.false_refusal_rate | 0.2172 |
| v2-bm25-tenant-classic-ingest.correct_refusal_rate | 1.0000 |
| v2-bm25-tenant-classic-ingest.false_answer_rate | 0.0000 |
| v2-bm25-tenant-classic-ingest.false_refusal_rate | 0.1935 |
| v2-bm25-tenant-classic-prechunked.correct_refusal_rate | 1.0000 |
| v2-bm25-tenant-classic-prechunked.false_answer_rate | 0.0000 |
| v2-bm25-tenant-classic-prechunked.false_refusal_rate | 0.2172 |
| v2-bm25-tenant-lucene-ingest.correct_refusal_rate | 1.0000 |
| v2-bm25-tenant-lucene-ingest.false_answer_rate | 0.0000 |
| v2-bm25-tenant-lucene-ingest.false_refusal_rate | 0.1935 |
| v2-bm25-tenant-lucene-prechunked.correct_refusal_rate | 1.0000 |
| v2-bm25-tenant-lucene-prechunked.false_answer_rate | 0.0000 |
| v2-bm25-tenant-lucene-prechunked.false_refusal_rate | 0.2172 |
| v2-default-pool-classic-ingest.correct_refusal_rate | 1.0000 |
| v2-default-pool-classic-ingest.false_answer_rate | 0.0000 |
| v2-default-pool-classic-ingest.false_refusal_rate | 0.1935 |
| v2-default-pool-classic-prechunked.correct_refusal_rate | 1.0000 |
| v2-default-pool-classic-prechunked.false_answer_rate | 0.0000 |
| v2-default-pool-classic-prechunked.false_refusal_rate | 0.2172 |
| v2-default-pool-lucene-ingest.correct_refusal_rate | 1.0000 |
| v2-default-pool-lucene-ingest.false_answer_rate | 0.0000 |
| v2-default-pool-lucene-ingest.false_refusal_rate | 0.1935 |
| v2-default-pool-lucene-prechunked.correct_refusal_rate | 1.0000 |
| v2-default-pool-lucene-prechunked.false_answer_rate | 0.0000 |
| v2-default-pool-lucene-prechunked.false_refusal_rate | 0.2172 |
| v2-default-tenant-classic-ingest.correct_refusal_rate | 1.0000 |
| v2-default-tenant-classic-ingest.false_answer_rate | 0.0000 |
| v2-default-tenant-classic-ingest.false_refusal_rate | 0.1935 |
| v2-default-tenant-classic-prechunked.correct_refusal_rate | 1.0000 |
| v2-default-tenant-classic-prechunked.false_answer_rate | 0.0000 |
| v2-default-tenant-classic-prechunked.false_refusal_rate | 0.2172 |
| v2-default-tenant-lucene-ingest.correct_refusal_rate | 1.0000 |
| v2-default-tenant-lucene-ingest.false_answer_rate | 0.0000 |
| v2-default-tenant-lucene-ingest.false_refusal_rate | 0.1935 |
| v2-default-tenant-lucene-prechunked.correct_refusal_rate | 1.0000 |
| v2-default-tenant-lucene-prechunked.false_answer_rate | 0.0000 |
| v2-default-tenant-lucene-prechunked.false_refusal_rate | 0.2172 |
| voice-pool-classic-prechunked.correct_refusal_rate | 0.4167 |
| voice-pool-classic-prechunked.false_answer_rate | 0.5833 |
| voice-pool-classic-prechunked.false_refusal_rate | 0.0328 |
| voice-pool-lucene-prechunked.correct_refusal_rate | 0.4167 |
| voice-pool-lucene-prechunked.false_answer_rate | 0.5833 |
| voice-pool-lucene-prechunked.false_refusal_rate | 0.0328 |

## Report-only (not gated)

### `v2-default-tenant-lucene-ingest` against `v2-default-tenant-classic-ingest`

The Phase 4.4 scanned item (ingest, tenant statistics, default v2 configuration): first hit rank under lucene and under classic. Reported, not a gate.

| Number | Value |
| --- | --- |
| v2-default-tenant-classic-ingest.en-scanned-001.first_hit_rank | — |
| v2-default-tenant-lucene-ingest.en-scanned-001.first_hit_rank | — |

### `v2-bm25-tenant-lucene-ingest` against `v2-bm25-tenant-classic-ingest`

The same item in the bm25 lexical configuration (ingest, tenant statistics), under lucene and under classic. Reported, not a gate.

| Number | Value |
| --- | --- |
| v2-bm25-tenant-classic-ingest.en-scanned-001.first_hit_rank | — |
| v2-bm25-tenant-lucene-ingest.en-scanned-001.first_hit_rank | — |

## Runs

| Run | Mode | Recall@10 | MRR | Run config hash |
| --- | --- | --- | --- | --- |
| off-prechunked | prechunked | 0.7029 | 0.6718 | `cc22fd9afbb0` |
| off-ingest | ingest | 0.7277 | 0.6565 | `8d3e392afee4` |
| off-voice | prechunked | 0.8627 | 0.7889 | `820183c7be63` |
| v2-default-pool-classic-prechunked | prechunked | 0.7439 | 0.6677 | `82d5cd93bb73` |
| v2-default-pool-classic-ingest | ingest | 0.7604 | 0.6886 | `9f35f8593b21` |
| v2-default-pool-lucene-prechunked | prechunked | 0.7561 | 0.6772 | `da2781e185d9` |
| v2-default-pool-lucene-ingest | ingest | 0.7753 | 0.6998 | `74978d4e2d3f` |
| v2-default-tenant-classic-prechunked | prechunked | 0.7561 | 0.6806 | `553d2cb11c37` |
| v2-default-tenant-classic-ingest | ingest | 0.7723 | 0.7021 | `d3227c48d741` |
| v2-default-tenant-lucene-prechunked | prechunked | 0.7561 | 0.6806 | `3a968b6927aa` |
| v2-default-tenant-lucene-ingest | ingest | 0.7723 | 0.7020 | `cdefc09661e7` |
| v2-bm25-pool-classic-prechunked | prechunked | 0.7418 | 0.6697 | `8bc5d659bd43` |
| v2-bm25-pool-classic-ingest | ingest | 0.7545 | 0.6888 | `a962fa2a6596` |
| v2-bm25-pool-lucene-prechunked | prechunked | 0.7561 | 0.6793 | `0b26b356bca3` |
| v2-bm25-pool-lucene-ingest | ingest | 0.7723 | 0.6997 | `cbc82ed28f3b` |
| v2-bm25-tenant-classic-prechunked | prechunked | 0.7561 | 0.6827 | `d6950f9a0569` |
| v2-bm25-tenant-classic-ingest | ingest | 0.7723 | 0.7025 | `04b779c5250d` |
| v2-bm25-tenant-lucene-prechunked | prechunked | 0.7561 | 0.6827 | `b6ee505a7552` |
| v2-bm25-tenant-lucene-ingest | ingest | 0.7723 | 0.7024 | `03e86c903512` |
| voice-pool-classic-prechunked | prechunked | 0.8975 | 0.8111 | `ab7a516e6fc4` |
| voice-pool-lucene-prechunked | prechunked | 0.8996 | 0.8111 | `bceea99d9837` |

> Spec eval/config/phase44-local-rerank-idf-comparison.json sha256 7d6b59c2da5305507ccb9285bfef9397b4f7a6985af7416466be4aad33ab6b27, registered in commit 8a4a0ca9c633674bc9e92c9161dd458cdd3d0714.
> Fixture corpus only: every gate, band, arm and the outcome rule were committed and pushed before any lucene run was made or looked at (D-37, D-61). Reference runs are single fixture runs, so the noise band against a reference is the noise floor (spread 0), as in phase_compare. Gate (c) counts, per arm, the items whose rerank scores in traces.jsonl are all 0, and reads the classes of each classic arm from <reuse>/classes/<run>.json (written by eval/harness/local-rerank-explain.mts from classic inputs only).
> Pre-registered by plan 04.4-25 before any eval run with RAG_RERANK_LOCAL_IDF=lucene was made or looked at (D-37 of Phase 4.2, D-61); the gate run checks that the commit adding this file is an ancestor of HEAD and that the file is unchanged since.
> Outcome rule, fixed in advance: every gate passes: the decision record says `gates PASS, owner decision pending` and work stops; any gate fails: the record lists the failing cells as measured and work stops. No retry with other bands, parameters, items, formulas or runs. The default `RAG_RERANK_LOCAL_IDF=classic` is not changed in either case; a change needs the owner's signature, its own plan through the config sync, refusal cells for the new model ids where a deployment uses calibrated cells, and the ship check once the gate population is `real`.
> This spec is its own registration. The 04.4-22 spec eval/config/phase44-local-rerank-stats-comparison.json (sha256 37054fc730f9a5a943a0c54841af356440cee8e8060f758f8e60450792fe6b2e) is neither edited nor reused; its noise bands, slice rule, budgets, baselines, refusal metrics and characterization command are copied here unchanged.
> Plan 04.4-23 committed the class census of the four default-configuration classic arms (eval/config/runs/v2-default.json, both fixture modes, pool and tenant statistics) before this registration; no count of all-zero items under lucene exists.
> Voice classes are captured on the reranked query: the condensed standalone query when the query layer's condense step ran (status ok, kind condensed), otherwise the golden question (eval/harness/local-rerank-explain.mts rerankQueryOf); the statistics-read term check and the 1e-9 reproduction check apply unchanged.
> The runs are produced one harness run at a time into <reuse>/harness/<run> from the config local_idf_run_config builds (the run the gate would start, made once); the classes of the nine classic arms are written by the explain tool to <reuse>/classes/<run>.json (a pool arm takes the candidate ids of the tenant capture of the same configuration and mode; the voice pair, which has no tenant arm, takes them from one extra classic voice capture with tenant statistics that is not an arm); then the gate is called once with --reuse.
> The voice arms carry RAG_RERANKER=auto and an empty COHERE_API_KEY, so they rerank with local_bm25 (the voice base config names no reranker); the off-voice run carries no such env.
> No tool of this plan writes eval/config/retrieval-params.json, eval/config/refusal-thresholds.json, a baseline or a refusal threshold.
