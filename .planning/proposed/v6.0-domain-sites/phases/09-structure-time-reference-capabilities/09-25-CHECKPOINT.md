# 09-25 checkpoint: resolved (owner `go S25-2` at 2026-12-07T10:10Z; upload made; see 09-25-SUMMARY.md)

Status: Tasks 1 and 2 closed, step S25-1 run and recorded. The record ends with `waiting for the owner: go S25-2`.

## Results (verbatim from `eval/reports/phase-09-live/measurements.md`)

- `A: not confirmed by the measurement`. Primary pair RRF with L1 against RRF without it, n 233: control misses 32, gained 0, lost 0. Nothing is shown better or worse overall or on any type slice. A later planning run writes the build plans of A only on `A: confirmed` (G9A-8).
- `lead-in variant L2: no difference shown`
- `A-citation need: 0.319, 0.487`
- `G9A-2: PASS (10792 of 10931)`; 1510 later pieces carry a non-empty L1 lead-in, 3442 an L2 lead-in.
- R9-B: `as_of: effective (24 of 26 ...)`, `asked version in the candidate set: 26 of 26`, `history vectors: shown better`, `R9-B registered values reproduced: yes`
- R9-C: `references resolved: 15 of 27`, `reference leg ref_exact@1: no difference shown`, `reference leg Recall@10: no difference shown`, `R9-C registered values reproduced: yes`
- R9-P: `proposal agreement: 4 of 26`, `false proposals: 32 of 267`
- Spend: `actual S25-1: $0.11` (USD 0.10526; estimate $0.11, cap $2.00). `G9A-9: PASS`.

## What the owner decides (step S25-2)

Upload 17 private result files (about 52 MB; 3 vector caches make up 52 MB of it) to the private bucket `eval-artifacts` of the legal pre-launch project, under `legal-eval/09-25/`, with a `MANIFEST.json`. The record has the list with sizes and SHA-256. It is a bucket write with no metered spend.

Exact owner words, one of:

    go S25-2
    no upload

On `go S25-2` the session runs the target check again, uploads (one operations row per call, purpose `09-25 upload`) and records `upload: made (<n> files, owner go <UTC>)`. On `no upload` it records `upload: not made (no owner go)` with the table of container-only files. Either way it records `answered: go S25-2 (owner, <UTC>)` and runs the closing verify.

The container keeps the files only while this session lives. Without the upload, the vector caches cost about USD 0.11 to regenerate, and the readings are free to regenerate.
