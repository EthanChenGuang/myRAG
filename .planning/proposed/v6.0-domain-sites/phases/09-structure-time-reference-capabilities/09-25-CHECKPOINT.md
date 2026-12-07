# 09-25 checkpoint: Task 1, scratch package check (D-48, T-09-SC)

Status: waiting at the blocking `checkpoint:human-verify` of Task 1. Nothing installed, no call to any hosted project, no spend.

Branch `exec/09-25`, pushed head d062d0f7 (base 8609f6dc). Record: `eval/reports/phase-09-live/measurements.md` holds `branch start` and `registration: ok registered`.

## What is asked

The plan installs three pinned Python packages in a scratch virtual environment outside the repository (the same pins plan 10-07 used on 2026-12-06):

- numpy 2.2.6: https://pypi.org/project/numpy/2.2.6/
- tiktoken 0.9.0: https://pypi.org/project/tiktoken/0.9.0/
- snowballstemmer 2.2.0: https://pypi.org/project/snowballstemmer/2.2.0/

For each page: the name is spelled exactly so, the version exists, it was released more than 14 days ago, and it links to its known source repository.

## Exact answer words

The owner, or the orchestrator citing plan 10-07's run with the same pins (the plan allows either; the record names which):

    packages verified (<owner | orchestrator, citing plan 10-07>)

or, to refuse one: `refused: <pin>` (the plan then records `plan 09-25 stopped: packages verified`).

## What runs after the answer

Task 1 writes `packages verified: <who>, <UTC minute>`, pushes, installs the pins in scratch, then Task 2 (free reads of the legal pre-launch project, the pattern hashes, the free readings) and Task 3 (paid step S25-1, hard cap USD 2.00, estimate pushed first) up to the S25-2 upload checkpoint, which needs the owner's own `go S25-2` or `no upload`.
