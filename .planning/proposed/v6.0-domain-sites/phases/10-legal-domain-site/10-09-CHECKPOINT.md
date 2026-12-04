# Plan 10-09 checkpoint: waiting for the owner's IATE export

Status: Task 1 stopped at its human-action checkpoint (resume signal `export uploaded` or `no export`). Task 2 not started.

## Done so far (branch `exec/10-09`)

- Base `main` 989a134e plus the allowed merge of `exec/10-04` (10-04 SUMMARY present; 10-02 and 10-08 SUMMARYs present).
- Registration proof: `phase10_checks.py pushed` ok; gates commit b4d3d73c recorded; `registered before run` written.
- Decisions 34, 35, 36 read (a), (a), (a) (`phase10_checks.py decisions` ok). Register rows R-06 and R-07 read `admitted`.
- EuroVoc 4.24 (SKOS core, Cellar item of dataset 20260708-0) taken anonymously to `eval/golden/private/legal/terminology/src/` (git-ignored), sha256 `26288b34…dd82057` recorded.
- Private bucket `eval-artifacts` listed after the target check: no object under `terminology/`. Two list calls logged in `eval/reports/phase-10-live/operations-10-09.md`.
- Record `eval/reports/phase-10-live/terminology.md` ends with `waiting for the owner: IATE export (...)`. `sources recorded` is not yet written, so the Task 1 verify fails until the owner replies (expected).

## Owner step (OWNER-STEPS Part 1 step 7, about 20 minutes; decision 34 (a))

1. Open https://iate.europa.eu and sign in with your own EU Login (never share its password).
2. Export with exactly: language **Italian**; domain **law** with all its subdomains, and **LAW (CJEU)**; term types **Term**, **Abbreviation**, **Short form**; evaluation **Preferred**, **Admitted**, **Deprecated**; reliability **3** and **4** stars; format **TBX**.
3. Download the file when ready (available 7 days).
4. Supabase dashboard of `myrag-legal` → **Storage → eval-artifacts** → create folder `terminology` → upload the file there. Never send it through a chat.
5. Reply to the orchestrator `export uploaded` (with the export date), or `no export` (that changes decision 34 to (b) in `README.md`; the dictionary is then built from EuroVoc and the lawyer's abbreviation table only).

No credential is needed from the owner for the session side: the legal project's storage key is already proxy-injected for `qxtrsysycjypvnamozzt.supabase.co` in this environment.

## Continuation run (next session)

1. `git fetch origin exec/10-09 && git checkout -B exec/10-09 FETCH_HEAD`.
2. `stop-answers --record eval/reports/phase-10-live/terminology.md --allow-missing --plan 10-09`.
3. On `export uploaded`: target check, list `terminology/` in `eval-artifacts`, fetch the file into `eval/golden/private/legal/terminology/src/`, record `IATE: file sha256: <hash>` with export date and row R-07, log each call in `operations-10-09.md`; remove the `waiting for the owner:` line; add `sources recorded`. On `no export`: the README decision 34 must read (b) first (owner's relayed answer), then record `IATE: not used (owner decision 34)` and `sources recorded`.
4. Re-download the legal corpus (`tools/download-corpus.sh legal eval/golden/private/legal`) for the TRAIN split, then Task 2 (build_terms.py, rules G6-2 to G6-7 and G6-9) as written in the plan.
