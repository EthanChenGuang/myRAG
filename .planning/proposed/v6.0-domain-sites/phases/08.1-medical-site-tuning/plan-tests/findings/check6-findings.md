# Plan check iteration 6 findings (head c9e0fd7, gates 1d34c7f6). Lean check, two slices. Reviewer scratch: scratchpad/chk6-{A,B}/

## Slice A (gates paragraphs 16, 17 vs script; plan 02 task 1; plan 15) — 2 blockers, 3 warnings, 748 scenarios
- A6-1 BLOCKER (all plans; shown on 15-T1, 15-T3): the normal form misses forms inside its registered classes: a run of dashes between blanks (`--`, `──`, `——`), guillemets and corner brackets around a key (`«key»:`, `「key」:`), further arrows (U+27A1, U+21E8, U+2B62, U+2B95). Truthful complete-arm record plus `fine-tune arm -- not run (cap)` passes 15-1 and 15-3; `G04-2: pass` + `G04-2 -- fail` passes `one`; `absent` reads `fine-tune arm -- not run (cap)` as absent. Fix: any run of dashes between blanks is a separator; add the quote/bracket pairs and the arrow blocks (U+2190–21FF, U+27A1, U+2B00–2BFF); add to the self-test matrix.
- A6-2 BLOCKER (15-T2): four owner-started commands without a step number (create the training organisation, ingest dry run, ingest batch, consent grant) have no own owner-start line; D-38 asks one line per step. A record where the paid ingest batch ran shows only the label's `FT-DATA owner start:` line and passes 15-2. Fix: register an own start line for each (or number them).
- A6-3 WARNING (15): the label-line check compares counts, not dates. Fix: every date of a step's own line has a label line of that date.
- A6-4 WARNING (02-T1 `inventory`): `SET`/`Set` accepted for a switch; secret-class names not starting with `RAG_` not scanned (`OPENROUTER_API_KEY: sk-…` passes); `RAG-SIDECAR-SECRET`, `RAG SIDECAR SECRET` pass; the operations log is not checked.
- A6-5 WARNING (gates paragraph 16 table row 1): the hash is allowed for any non-secret switch, which loosens G02-2 ("the values of non-secret switches"); an empty set value reads `unset`. Fix: hash only where needed; own form for an empty value.
- A6-6 INFO registered limits (other separators, key behind a fourth colon, bar look-alikes). A6-7 INFO plan 15 otherwise consistent; paragraph 17 changes no threshold or cap.
- Iteration 5: A5-1/D5-1 listed variants fixed, class reopened by A6-1; A5-2 fixed.

## Slice B (changed passages of plans 01, 03–14, 16–20; side documents) — PASSED, 0 blockers, 0 warnings, 2245 scenarios
- B6-I1 INFO: PLAN-INDEX row C5-2 should also name 08.1-08 task 3.
- B6-I2 INFO registered limit: a contradicting line under a slightly different key (`H1-M10`, letter O for zero, singular `input`, four labels in front) passes.
- Iteration 5: C5-1, C5-2, E5-B1, E5-I1, E5-I2, A5-2 (plan 01) fixed. Re-run rule proven on plans 11–14, 16–20 (728 scenarios; 11 failures from the test setup, none from the plans).
