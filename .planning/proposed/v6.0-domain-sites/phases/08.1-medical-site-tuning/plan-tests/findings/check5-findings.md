# Plan check iteration 5 findings (head 29342cc, gates 149158dc). Reviewer scratch: scratchpad/chk5-{A..E}/

## Slice A (gates vs script) — 1 blocker, 1 warning
- A5-1 / B5-1 BLOCKER (all plans; check_record.sh alone()/keyform(), present()/tidy()): keyed-line rule beaten when the contradicting line has a markdown prefix, different case, markup or look-alike characters. Pass (should fail): `G04-2: pass` + any of `- G04-2: fail (3)`, `g04-2: fail (3)`, `* …`, `> …`, `1. …`, `| G04-2: fail (3) |`, `| G04-2 | fail (3) |`, `**G04-2**: fail`, `` `G04-2: fail` ``, `G04‑2: fail` (U+2011), `G04-2： fail` (full-width colon), `Re-apply: error 42P07`, `Stale chunks: 12`, `LEXSTATS check: exit 1`; also calc --line and each. Probes: chk5-A/, chk5-B/atk.py.
  Fix: normalise every record line before key comparison AND in present()/tidy()/absent: NFKC, fold Unicode dashes/colons, strip leading list/quote/heading/table markers (`-*+>#|`, `N.`), emphasis and backticks, treat table-cell separators so `| key | value |` reads as key/value, casefold (except where a case twin is itself a registered key, e.g. TRACER/tracer — see self-test S6-t2). Or: fail any line whose normal form begins with a read key and is not matched. Register in GATES "Record checks" ("whatever its indent, spacing, case or markup"); only makes more records fail (D-37 ok). Also register honestly the residual limit: the checks guard against mistaken or careless records; a deliberately forged record (prose that states the opposite without the key, invented numbers) is outside what a text check can see — reviewer reads the record (name the threat ids).
- A5-2 WARNING: closed licence rows read at the gates commit → reopening a closed row needs an amendment commit first; say so in plan 01 (T3) and plan 15 precondition text.
- A5-3/4/5 INFO: latency.retrieval_total, owner decision beside host with E7/E6 copies, requirement-to-rule map: all fit D-37. SHA256SUMS 36 entries true.

## Slice B (plans 01–07) — 3 blockers, 1 warning
- B5-1 = A5-1.
- B5-2 BLOCKER 02-T1: secret value under a case-variant or bulleted key passes (`Deployment value RAG_SIDECAR_SECRET: s3cr3tvalue`, `- deployment value RAG_EVAL_SECRET: s3cr3tvalue`), record is pushed. Fix: secret-class absent check on the normalised line; or refuse any line holding `RAG_<secret-class name>` followed by anything other than set/not set (anywhere in the line).
- B5-3 BLOCKER 02-T1 (truthful record cannot pass): action requires one `deployment value RAG_<NAME>: <value>` line with the real value for non-secret names; verify refuses values with a blank. RAG_SYSTEM_PROMPT (src/lib/env.ts:143) always has blanks; JSON values (RAG_STAGE_TIMEOUTS) can too. Fix: fixed rule for values with blanks/multi-line/long text: record `sha256:<hex>` (or `set`); name RAG_SYSTEM_PROMPT explicitly; truthful fixture.
- B5-4 WARNING 02-T1: "a value that looks like a secret under any other name is written `set`" is a judgement call; a non-secret switch written `set` hides its value. Say only the fixed class may read set/not set (others: value or sha256 form), or list the accepted residue.

## Slice D (plans 15–17) — 1 blocker (same class)
- D5-1 = A5-1: `- fine-tune arm: not run (cap)` or `| fine-tune arm: not run (cap) |` appended to a truthful complete-arm record passes 15-2 and 15-4 (chk5-D/sc-15x.sh). Look-alike detector at check_record.sh:326 also misses leading `- ` / `| `.
- D5-2 INFO 15-T2 accepts extra task-3 lines that 15-4 rejects (covered).
- F6 note: promote-db refusal exit is 2 (EXIT_INPUT), plan already says 2.

## Slice E (plans 18–20 + phase) — 1 blocker (same class)
- E5-B1 = A5-1: truthful `better` record plus `- S-4: fail`, `| S-6: fail |`, `s-4: fail`, `* scorecard verdict: no_gain` + `* failing rules: S-4`, `> S-3: fail (faithfulness)` passes 18-3 (chk5-E/s5c/sc-18.sh E5-f9, f11, f13, f14, f15). Check no truthful record has a registered key inside a table cell (plan 17 has table rows) — if one does, exempt it explicitly.
- E5-I1 INFO 18-T2: name the JSON path `by_category["no_answer"].false_answer_rate.value`; say `exit_code` is the command's exit status, not a field of the ship-check result file.
- E5-I2 INFO 20-T1: input rows for `phase 8 checklist` dispositions unchecked → list as accepted unchecked residue in VALIDATION (or add a check).
- Phase level: all pass.

## Slice C (plans 08–14) — 1 blocker (same class), 1 warning
- C5-1 = A5-1. Passing false records (truthful + one line): 08-T3 `- H2 rented host inputs: chunks=1900 questions=340 customer documents=3` (hides customer documents on the rented host, D-36), `- headroom: not shown (…0.912)`, `Headroom: not shown`, `- H1 M10: not run (cap)`, `- open reranker close to hosted: no`; 11-T3 `- V2C vs REF-B recall_at_10: shown worse`, `| V2C vs REF-B recall_at_10 | shown worse |`, `* V2C run: id=x valid=no`, `- deployment restored: no`, `Deployment restored: no`, `- STRUCT spend: $9.10`; 14-T3 `- prompt with notice: not adopted`, `- A-CAND answers: faithfulness 0.50 … false_answer_rate 0.30`, `a-cand answers: faithfulness 0.50`, `- placeholder count: 0`. Attacks: chk5-C/c/sc-98.sh, sc-99.sh, chk5-C/b/t99.py.
- C5-2 WARNING (every multi-task plan): each task's verify reads only its own keys; a contradicting line for an earlier task's key written later is not seen by the final task's command (08-T3 `H1 M10: not run (cap)`; 14-T3 `ANSWERS spend: $19.00`, `judge ran: arms=2 items=600`, `placeholder count: 0`; closing lines without ": " e.g. `structure arm recorded: no`). Fix: the plan's `<verification>` section (and VALIDATION, as the rule for the phase verifier) requires re-running EVERY automated command of the plan on the finished records after the last task; where cheap, the last task's verify re-runs the earlier commands; `absent` the closing line followed by `: .+`.
- C5-3, C5-4 INFO (accepted / optional: bound rented-host questions by the selection-population count).
- No truthful record in 08–14 fails under the keyed-line rule.
