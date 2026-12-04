# Plan check iteration 4 findings (head 33d7e1a, gates 3e2f88ac). Reviewer scratch: scratchpad/chk4-{A,B,C,D,E,F}/

## Slice A (gates vs script) — 1 blocker
- A4-1 BLOCKER 15-T1/T2 + mode finetune: record with `fine-tune host: cloud GPU per run (<date>)` AND `fine-tune arm: not run (owner decision)` passes (G15-1 (3) allows owner decision only when host decision absent). finetune never reads the host line; T1 implies does not forbid; T2 first `skipped "$S"` --absent list lacks the host line. Passing false record: chk4-A/r/p1.md. Fix: make `owner decision` exclusive of host line (finetune mode checks G15-1 (3), or implies…lacks + add host line to T2 absent list).
- A4-2 INFO licence does not refuse training ending on B1 (D-27: B1 never training). Optional: refuse in mode.
- A4-3 INFO OWNER_TRAINING substring search: `no training use: owner decision (<date>)` satisfies. Anchor to clause boundary.
- A4-4 INFO step --of n upper bound only (registered in R0-11 as non-contiguous: fine).
- A4-5 INFO ST-lim: run split under different run= names not summed; keep run names pinned.
- Note: reviewer counted 36 SHA256SUMS entries; file has 36 lines. Stage 6 report said 37 — verify the count stated in GATES/GUARD-TESTS is true.

## Slice B (plans 01–05) — 2 blockers, 7 warnings
- B4-1 BLOCKER (CLASS, all plans) 02-T2, 03-T1, 04-T1/T2/T3: a record can carry a pass line and, for the same key, a second failing line; `one '<key>: <passing value>'` reads only the passing form. Passing false records (truthful + one line): 04-T1 `G04-2: fail (3)`, `re-apply: error 42P07`; 04-T2 `stale chunks: 12`, `lexstats check: exit 1`, `G04-3: fail (10 of 2000 ready)`; 04-T3 `G04-6: fail (3 candidates)`, `G04-7: fail (switch changed)`; 03-T1 `no group in two roles: no`, `every file in one group: no`; 02-T2 `golden v1 contract: invalid (3 errors)`. Scenarios chk4-B/tB.py, tB2.py. Fix: for every pass/integrity key a verify reads, exactly one line of ANY value starting with that key exists, and it is the passing one. Prefer a script-level fix (e.g. `one` gains key-uniqueness: when a pattern is `<literal key>: <value pattern>`, any other line starting with `<key>: ` fails; or a new flag/mode `--unique-key`) applied to ALL 20 plans, then self-test + drivers.
- B4-2 BLOCKER 02-T1: a secret's value in the inventory passes (`deployment value RAG_EVAL_SECRET: s3cret…`); G02-2 allows only set / not set for secrets; the record is pushed. Fix: verify refuses any value other than `set`/`not set` for secret-class names (*_SECRET, *_KEY, *_TOKEN*, *PASSWORD*).
- W4-1 01-T3: closed licence rows come from the register's current tables, which plan 01 edits; rewriting T10's cell then `T10: use: yes` passes. Fix: compare closed set with the register at the gates commit.
- W4-2 01-T3: N1 fixed form not checked (`N1: everything fine (date)` passes).
- W4-3 02-T2: provenance pairs not summed against item count; evidence document counts unbounded; G02-3 "counts by split" gives dev only.
- W4-4 02-T1: same RAG_ variable listed twice while count matches.
- W4-5 04: `READINESS: not run (owner decision)` passes with a results-bearing 04-grants.json beside it.
- W4-6 02: T3 lists 25 conditional paths, 4 tasks (scope borderline) → justify in plan (carry).
- W4-7 02-T3/T4: commit order amendment-then-records unchecked (use committed-before).
- I4-1 bulleted `- T10: use: yes` ignored by use_lines. I4-2 05-T1 `G05: not met: no reviewer` passes with cap and step-1 lines above. I4-3 SITE-01..07 not in any `requirements` frontmatter.

## Slice E (plans 16–18) — 2 blockers, 6 warnings
- F1 BLOCKER 18-T3: `scorecard verdict: better` passes while S-3, S-4, S-5, K2 `pass` (and the S-4 half of K3) rest on no number. mode_verdict checks forms only (check_record.sh ~1388-1434). Fix: fixed numeric lines (`S-3 values: …`, `S-4 values: …`, `S-5 values: p50=<n> p95=<n> limit …`, `K2 values: …`) or number-file keys, and calc/verdict assertions mirroring the registered rules; register line forms in GATES "Record checks" (no threshold change).
- F2 BLOCKER 16-T1: rejection intervals only checked to contain the share, not to be the 95% Wilson interval G16-1 registers; `rejected 5 of 50 [0.0, 1.0]` passes. Fix: calc asserts each bound is the Wilson bound within rounding.
- F3 W 17-T1: four class lines form-checked only; `class public benchmarks: ran` can stand beside plan 16 `benchmark kind: no fit`. Tie each to its source line.
- F4 W 17-T1: "calibration lines" and `slice below 51` lines not enumerated nor `copied`-checked.
- F5 W 17-T1: spend line copied for a label whose record has none passes at $0.00 (defaults cN=0/sN=0). Add counts.
- F6 W 16-T2: `review_queue promote-db` is all-or-nothing (exit 1 writes nothing; eval/src/rag_eval/review_queue.py:526-552, 607-611), so `dropped by the personal-data check: <n>` can only be 0; no branch for exit 1. State the exit-1 path (reasons to reviewer, ids only, plan waits); redefine or remove the drop line.
- F7 W 18-T3: S-5 does not name which latency figure (eval/config/latency-budgets.json chat total_p50_ms/total_p95_ms vs TTFT). Name the report field as GATES S-5 registers; if GATES is silent, register a clarification without changing the limit.
- F8 W 18-T3: `S-6` line not tied to `ledger after` outcome inside verdict.
- F9/F10 INFO (accepted).
- Note: refusal calibration is plan 13 (G13-4), measured not applied (D-25).

## Slice F (plans 19–20 + phase) — 0 blockers, 2 warnings
- W1: SITE-01..07 in ROADMAP 8.1 requirements line and REQUIREMENTS rows, but in no plan's `requirements` frontmatter. Add to 02 and 20 (carried) or record in index.
- W2 20-T1: gap kind not tied to the closing rule (`SITE-04: gap: voice route` closed by G04-2 passes). Register a closed kind→rule map in G02-2 and check, or list as accepted unchecked property in threat model.
- I1: P6 input rows for `phase 8 checklist` dispositions not checked. I2: after no_gain P5 can never be met → say so in plan 19 checkpoint context.

## Slice C (plans 06–10) — 1 blocker, 1 warning
- C4-1 BLOCKER 06-T3: false cap stop passes. With decision `add`, `BENCH: not run (cap)` before the download while `addition candidates` says `projected cost=$1.80` and decisions record `BENCH cap approved: $3.00` → exit 0 (chk4-C/tx.py X06-capfalse; fixture 06.3-t3 treats it as truthful — fix fixture). Fix: in the v1 branch calc add --line proj, --line cap, assert `stop == 0 or e2 >= 1 or proj > cap`.
- C4-2 WARNING 07-T2: `V0 identity with REF-B: equal within band` not tied to numbers (number file V0 mean_diff_recall_at_10=-0.08 passes; band 0.02, G07-5). Fix: register keys for the five overall mean paired differences in the V0 entry; calc --json asserts equal-within-band iff all |x| <= 0.02.
- C4-3 INFO later-sitting owner-start lines unseen by `start` (accepted T-08.1-70/72/74). C4-4 INFO 08-T3 rented-host `questions=<n>` unbounded (optional: bound by selection population). C4-5 INFO 06-T3 cap stop after download leaves no projection line (optional line `BENCH dry run projection: $x.xx`, assert > cap).
- Plan 08 rented host (E10, D-36): OK.

## Slice D (plans 11–15) — 0 blockers, 4 warnings (all plan 15)
- W1 15-T3 (and T2 wording): `train` has no `--config` flag (eval/src/rag_eval/finetune/train.py:563-568); the npm `rag:finetune` CLI rejects `--config` (src/lib/rag/finetune/cli.ts:37). Name --config only on the commands G15-0 lists (and `card`); only RAG_FINETUNE=on applies to npm commands.
- W2 15-T3: `card … --version <n>` must be `ft-<lowercase id>` (card.py:84, 206).
- W3 15-T2: no automated check that configs/finetune.medical.json is the repo file with only generator/judge prices filled (G15-0); a non-config fixture registered passes (chk4-D/h/sc-15.sh 15x0). Add the validate_configs.py automated line in the `cd eval && uv run --frozen --offline python …` form (and make validate_configs.py check finetune.medical.json against eval/config/finetune.json if it does not yet — that is a configs/ change).
- W4 15-T3: host commands need the `finetune` extra, not `finetune-data` (eval/pyproject.toml). Give the host form explicitly.
- I1 15-T2: dry-run projections print six places; say "rounded up to the cent" for both projections. I2 large verifies (none required).
