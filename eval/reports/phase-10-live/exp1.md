# Phase 10 (Legal domain site): first experiment, in-memory retriever comparison (plan 10-03)

Live record of plan 10-03 (SITE-06, rules G1-1 to G1-6, G5-9, G5-10, V-11 to V-14). Counts, metrics, spend and readings only; no corpus, question or answer text. Questions, chunks, vectors and raw results stay under `eval/golden/private/legal/exp1/` (git-ignored).

gate commit: 2228ea337c6fdff9fda6ee77cc2fbd885edf793e
registered before run

The gates file `10-GATES.md` (section G1 and the common definitions) was last changed by that commit, which is on `origin/plan/legal-phase10-v2` and an ancestor of this branch; this plan does not edit it.

## Readiness

- decision 8: (a) (README: the arms of EMBEDDING-EVAL.md section 4; no paid legal model beyond them)
- decision 12: approved (the $1.00 cap of D-14 and G1-2)
- corpus record: `G5-7: PASS` and `G5-8: PASS` present; manifest of plan 10-02 with a `train` split (393 TRAIN groups, 6 of them Tier A)
- private corpus re-created in this container from the 10-02 scripts on `ops/orchestrator-briefs` (same polite fetch rules, same seeds): the in-force Normattiva collections, the court dump and the 26 TRAIN EU acts; the split was recomputed with `finalize.py` from `manifest-public.csv` and reproduces every count of the corpus record. Every re-created TRAIN file matches the manifest's `sha256_md` and `sha256_source` (393 of 393 TRAIN groups; 642 files checked in all, 0 mismatches). The multi-version code collection and the Constitution (never TRAIN) were not fetched again.

## Egress (rule G5-10)

egress E-01: allowed
egress E-02: allowed
egress E-03: allowed
egress E-04: allowed

Each row reads verified in `egress.md` (read 2026-12-04) and its README line `decision 32 (i) <row id>` reads `yes`. Only public legal text and drafted questions are sent.

subset groups: 96
subset chunks: 5950 (cap 6,000; plain splitter at the Markdown headings, windows of at most 400 cl100k tokens inside a unit)
subset tokens (cl100k): 1923769
subset by tier: A 6 groups (3034 chunks: every TRAIN Tier A act, largest first, all fit), B 40 (1501), C 10 (162), D 40 (1253); seed 20261128
