# Plan 11-15 checkpoint (2026-12-12): task 1 stopped at step 2, waiting for decisions 23 to 26

Branch `exec/11-15`, started from `main` at d18eb8fd463ce1707636472d3b65a88551af59ed (it holds `exec/11-25` at fe7d3464, `exec/11-24` and `exec/11-10`, checked with `git merge-base --is-ancestor`). The record `eval/reports/phase-11-live/terminology.md` carries `gate commit: a2252a33…` (the newest `11-GATES.md` commit, as `gates_commit('OS-15-1')` returns it), `registered before run` and four waits. No call to the bucket, the Management API, the deployment or a vendor was made; no source file was opened; nothing was spent; no script was pushed to `ops/orchestrator-briefs`; `prices-11-15.md` and `operations-11-15.md` are not written yet (they need the run's first call and the day's price page).

## Why it stopped

Task 1 step 2: decisions 23, 24, 25 and 26 have no relayed answer anywhere in the repository (README decisions stop at 16; the orchestrator brief gives none). The plan says an open decision is its wait: commit, push, end the run. The session does not choose.

## What the owner answers (through the orchestrator, one line)

Words to relay, in the form of the README's decision lines (the default of each is marked):

- decision 23, review of the dictionary with no reviewer: (a) official entries on their source marks, drafted entries read by a Claude model and labelled so [default] / (b) official entries only, no paid call / (c) no dictionary.
- decision 24, IATE export with the owner's EU Login (row T-07): (a) the owner exports once, a computer, about 20 minutes [default] / (b) no export.
- decision 25, reader of the drafted entries, only under 23 (a): (a) `claude-opus-5-5`, cap `terminology-build` $20.00 [default] / (b) `claude-fable-5-2`, cap `terminology-build-fable` $35.00. The drafter is `claude-sonnet-5-5` either way.
- decision 26, may a build with machine-read entries enter the finance candidate: (a) DEV only until the scorecard is planned [default] / (b) yes.
- under 23 (a), the cap line `decision 4 (terminology-build): approved` (or `terminology-build-fable` under 25 (b)) in the owner's own words (11-CONTEXT A-21); a session does not write a cap approval for itself.

## What task 2 then needs (step OS-15-1, paid)

- The owner's typed word, exactly: `start terminology read`, in the executing session or the continuation session the orchestrator names. Not before task 1 has committed `sources recorded` and the estimate from the request files.
- Cap: $20.00 (`terminology-build`, reader `claude-opus-5-5`) or $35.00 (`terminology-build-fable`, reader `claude-fable-5-2`). Planning upper bound $18.40 or $30.80; expected about a third. Task 1 recomputes the bound from `$T/draft/requests.jsonl` (input as twice the `cl100k_base` count) and the day's Anthropic price page, and writes `waiting for the owner: OS-15-1 (estimate above the cap <cap id>)` if it is above.
- What it reads and sends: to Anthropic (row E-06, allowed by decision 11) only the English source terms and definitions of rows T-03 (US GAAP taxonomy labels) and T-08 (ECB glossary) and the drafted `it`/`zh` terms; no corpus, question or answer text. Locally it reads only TRAIN documents of the finance corpus manifest (per-file assertion) for occurrence counts.
- The session's environment value `MYRAG_EVAL_ANTHROPIC_KEY`, with none of `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `FT_ANTHROPIC_API_KEY` set (rule V-16).

## What else task 1 needs once the decisions are in

- The finance corpus of plan 11-02 restored into `eval/golden/private/finance/corpus/` (rule G5-13): this container holds no private files; plan 11-17 restored it from the owner's archive in the bucket (`handoff/` parts with a signed URL). The bucket read and the prefix listing of `terminology/` are calls to the finance project, outside this brief ("no hosted DB read/write"): the resuming brief must allow them.
- Pushes of `terms_build.py`, `terms_llm.py`, `terms_route.py` to `ops/orchestrator-briefs` under `eval-finance/`.

## Checked offline (not recorded as readings)

- `resources.md`: T-03 and T-08 carry an `admitted` verdict for use; T-07 reads "download data not copyright protected"; T-01 (IFRS) and T-04 (CAS) are not admitted, so no admitted source covers Chinese, as the plan states. Each row is still registered on the run day with `K register --use serve` before its file is opened.
- `egress.md` row E-06 is listed and README carries `decision 11 (E-06): yes`.
