# 261222-csn REPORT: live re-run of the calculation measurement after the reader fix

Registration: `261222-csn-GATES.md`, with Amendment 1 and the reporting notes. It was followed exactly: no threshold, checker or arm was changed. Run on 2026-12-22 on commit `0b0a0ea8b55cf1e970d0b65a7969e3efc305d0db`, which contains `1f14cc6b`. The owner approved the spend in the running session. Generator `openai/gpt-4.1-mini`. One run per arm, off first.

## Validity

| Check | off | on |
|---|---|---|
| Run id | `4f959b0a-ca26-441a-a2b5-3835b62e3ca0` | `384cb85e-a25e-4742-bb73-54a2c876a7a1` |
| Traces | 45 | 45 |
| Answer errors | 0 | 0 |
| Golden sha256 | `b0ef8189…a8bf3` (equal) | equal |
| Corpus sha256 | `16f10857…160f` (equal) | equal |
| Answers given | 43 | 35 |

Both runs are valid.

## D-78 verdict: not recommended

`numeric_correctness` (all_items, overall) falls from 0.867 to 0.400, a change of -0.467: it falls instead of rising. 30 deciding slices drop by more than the 0.02 band.

The tool-on rates next to the verdict, both 0.000 with the tool off:

| Slice | calc_not_verified_rate | calc_review_rate |
|---|---|---|
| overall (all_items) | 0.533 | 0.578 |
| en | 0.467 | 0.467 |
| it | 0.400 | 0.533 |
| zh | 0.733 | 0.733 |

`calc_used_rate` with the tool on is 0.489 overall.

## Deciding slices (all_items; the evidence_in_context rows are in the full table)

| Metric | Slice | off | on | Difference | n | Verdict |
|---|---|---|---|---|---|---|
| numeric_correctness | overall | 0.867 | 0.400 | -0.467 | 45 | drop |
| numeric_correctness | en | 0.733 | 0.400 | -0.333 | 15 | drop |
| numeric_correctness | it | 0.867 | 0.200 | -0.667 | 15 | drop |
| numeric_correctness | zh | 1.000 | 0.600 | -0.400 | 15 | drop |
| numeric_correctness_effective | overall | 0.867 | 0.422 | -0.445 | 45 | drop |
| paraphrase_consistency | overall | 0.800 | 0.067 | -0.733 | 15 | drop |
| paraphrase_consistency | en / it / zh | 0.600 / 0.800 / 1.000 | 0.000 / 0.000 / 0.200 | -0.600 / -0.800 / -0.800 | 5 each | drop |
| steps_listed_rate | overall | 0.000 | 0.133 | +0.133 | 45 | ok |
| evidence_in_context_rate | overall | 0.889 | 0.889 | 0.000 | 45 | ok |
| Recall@5, Recall@10, MRR, nDCG@k, false refusal | every table slice | identical | identical | 0 | 28 gated | ok |
| truncation_rate | every slice | 0.000 | 0.000 | 0 | 43 | ok |

Full table: `eval/reports/phase-05.2.1/live-calc-rerun/deciding-slices.md`. Reports: `calc-rerun-tool-off.md` and `calc-rerun-tool-on.md` in the same folder.

Latency is report-only: generation p50 is 3,247 ms off and 13,016 ms on; p95 is 5,535 ms and 26,320 ms.

## Reader audit (report-only)

Items scored wrong, per arm and language. None was re-scored.

| Arm | Lang | No answer | Expected value not in the answer | Expected in the answer, reader took another number |
|---|---|---|---|---|
| off | en | 2 | 2 | 0 |
| off | it | 0 | 2 | 0 |
| off | zh | 0 | 0 | 0 |
| on | en | 5 | 3 | 1 |
| on | it | 3 | 6 | 3 |
| on | zh | 2 | 2 | 2 |

- With the tool off, no miss is a reader miss. The source-numbering misses of 05.2.1-25 are gone.
- With the tool on, 6 reader misses remain. In each the tool was used, and the reader took a number near the tool trace's anchor instead of the stated result:

| Item | Expected | Reader took |
|---|---|---|
| en-001 | 105 | 40 |
| zh-008 | 540 | 8 |
| zh-015 | 95 | 2026 |
| it-008 | 450 | 0.125 |
| it-009 | 450 | 1 |
| it-014 | 114 | 2026 |

  Those are an operand, a percentage, a date year or 1.
- The "result in brackets after a labelled file name" shape (Limits, `SUMMARY.md`) counts 0 in both arms.
- Even if all 6 were counted correct, tool on would read 0.533 against 0.867 off, so the verdict would not change.

## Spend

| Arm | Spend |
|---|---|
| off | $0.0234 |
| on | $0.1271 |
| Total | $0.1505 |

Stop $1.00, not reached. Read from the OpenRouter key usage before and after each arm.

## Switches

`RAG_CALC_TOOL` and `RAG_CALC_CHECK` stay off on every site. Turning either on is a separate owner decision. The tool-on reader misses and the 0.533 not-verified rate mean the check is not ready to run in production.
