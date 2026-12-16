---
phase: 11-finance-domain-site
plan: 15
status: done
requirements: [DOM-11, DOM-13, DOM-10, DOM-08]
---

# Plan 11-15 summary: terminology build

Closed with `terminology build recorded`. Records: `eval/reports/phase-11-live/terminology.md`, `prices-11-15.md` and `operations-11-15.md` (6 rows, all read-only). Branch `exec/11-15` (tip 131be398), merged to `main` in train 100q (PR #247, merge be955c5e3). Counts and readings only; no entry text and no customer data is in git.

## Decisions (owner, 2026-12-12 and 2026-12-13)

- Decision 23 (b): official entries only, no paid call. Source 2 (the model-drafted list) was not built and not reviewed. `estimate total OS-15-1: $0.00`.
- Decision 24 (a): the owner exported from IATE once and uploaded the file.
- Decision 26 (a): the candidate status is `DEV only`.
- Rule G8-3 (2), owner amendment of 2026-12-13, words "领域选(i)": the domains are those of the export's own download filter. The file carries subject names, not the codes 24, 16 and 40, so the registered reading would have kept nothing.
- Operator sign-in (task 3 step 4): route (c), no sign-in. The owner's words of 2026-12-13, relayed by the orchestrator, were "所有的都按你的推荐来" and "通知子任务，所有的按你的推荐来做。".

## What was built

- IATE file taken 2026-12-13T16:46Z, sha256 11c19b38...: 42,816 entries, 12,223 primary.
- G8-3 (2) kept 7,940 entries; the other rules left 794 Italian-English sets in `s1-iate.csv` (sha256 afc3bc47...).
- Terms: en 967, it 963, zh 0. No set has a Chinese term, so every zh arm reads `cannot act`. The en-it expansion, dense and dictionary readings that need two forms of one language are listed in the record.
- Every set is in the TRAIN split: en 38, it 35, none outside TRAIN, none in the golden set.
- `K terms --stage sources` and `K terms --stage build` pass. Review is by source marks only; no human review.
- Chinese: no admitted source (rows T-01 and T-04), so no build holds a Chinese term.

## What was not done

- Task 2 (paid read of source 2, owner-started step OS-15-1) was not run. Decision 23 (b) rules out any paid call, and the source 2 line records `not built`.
- The bucket copies under `terminology/11-15/` were not made. They are writes to the finance project, and the orchestrator's brief forbade hosted writes. The build files exist only in the container that ran the plan. They can be rebuilt from the bucket's IATE zip (sha256 11c19b38...), the restored corpus and `terms_build.py` at fa0bf614.
- The dry-run import was not run (`dry run: not run (owner's reply no sign-in)`). No Auth call and no call to the finance deployment was made. Plan 11-16 makes a dry run before each import in any case (rule G8-8).

## Gates

- Task 1 checks pass. Task 2 passes on its not-run branch. The final automated verify of task 3 passes in full.
- Corpus restore: manifest hash equals the record; `md-tables` ok.

## Deviations

1. Task 1's verify needs the `IATE:` and `TRAIN documents read` lines, which exist only after task 3 steps 1 and 2 under decision 24 (a). `sources recorded` was therefore written after the build.
2. The corpus came from the owner's archive `handoff/1117-inputs.tar.part00`, read once with a signed URL the owner gave. Only the corpus, its checksums and `organisations.json` were taken out; no golden or result file was extracted.
3. The service-role key was never used (orchestrator ruling). That is why the sign-in route of the plan was not taken.
4. Task 3 step 4 and the bucket copies follow orchestrator decisions taken under standing authority; the owner may overturn them.

## Scripts (ops/orchestrator-briefs)

`eval-finance/terms_build.py` (`iate`, `assemble`; `--domains-by-export-filter` for reading (i)), `terms_route.py` (`versions`, `export`, `dry-run`; no apply path) and `terms_llm.py` (refuses under 23 (b)).
