---
phase: 10-legal-domain-site
plan: 02
subsystem: eval (legal corpus)
tags: [corpus, licences, split, never-train, SITE-04, SITE-05, DOM-13]
requires: [10-01, 10-08]
provides:
  - eval/reports/phase-10-live/corpus.md (licences, selection, counts, split, size estimate; no corpus text)
  - private corpus under eval/golden/private/legal/corpus/ (git-ignored): src/, md/, meta/, manifest.csv, work/
  - eval-legal/ scripts, tier_a.json, tier_c_fixed.json, manifest-public.csv on ops/orchestrator-briefs (commit c213f029)
affects: [10-03, 10-05, 10-06]
key-files:
  created: [eval/reports/phase-10-live/corpus.md]
requirements-completed: [SITE-04, SITE-05, DOM-13]
completed: 2026-12-04
---

# Plan 10-02 summary: legal corpus selected, downloaded, converted, split and measured

The record closes with `licences confirmed`, `G5-7: PASS`, `G5-8: PASS` and `corpus recorded`. No stop, no wait. No database, storage bucket or paid API was touched; no corpus file is tracked by git on any branch.

## Commits

| Task | Commit (exec/10-02) | What |
|---|---|---|
| setup | `3c397ac0` merge of `exec/10-08` (4405be9e) into `exec/10-01` (01950df7) | dependency plans on one branch |
| 1 | `8b21caeb` | licence table, access probe, `licences confirmed` |
| 2-4 | `cabaf525` | selection, download, conversion, split, measurement, `corpus recorded` |
| ops | `c213f029` on `ops/orchestrator-briefs` | `eval-legal/{select,fetch,convert,finalize}.py`, helpers `akn.py`, `eurlex.py`, `legalkeys.py`, `measure.py`, `tier_a.json`, `tier_c_fixed.json`, `manifest-public.csv` (no split column) |
| 5 | this file | summary |

## Counts

| tier | groups | files | tokens | TRAIN / DEV / TEST (groups) |
|---|---|---|---|---|
| A | 17 | 17 | 3,691,259 | 6 / 6 / 5 |
| A-hist | (A groups) | 22 | 4,345,193 | follows its act |
| B | 300 | 300 | 3,166,511 | 181 / 60 / 59 |
| C | 60 | 60 | 1,184,204 | 26 / 21 / 13 |
| D | 300 | 300 | 3,276,518 | 180 / 60 / 60 |
| total | 677 | 699 | 15,663,685 | 393 / 147 / 137 |

- Measured against the research estimates: 15.66 M tokens against about 14.8 M (+6%; under the 20 M stop); about 44,000 chunks against about 45,000; baseline database 0.87 GB (1.05 GB with bloat) against 0.9 (1.1) GB; baseline + three halfvec profiles + an alternative chunk set 3.07 GB against 2.6 to 3.2 GB; 8 GB Pro disk.
- Split shares: by groups 58.1 / 21.7 / 20.2; by tokens 38.1 / 33.1 / 28.9 (the large reserved codes are never TRAIN; explained in the record).
- never-TRAIN groups 29 (A 11, C 18): multieurlex 19, eurlex-sum 11, reserve 14; 20 marks from the lists, 24 carried across implementing pairs. The helper's independent `overlap` recomputation: ok.
- G5-8: 6 Tier A groups in TRAIN outside the lists (largest: D.lgs. 285/1992, 81/2008, 42/2004); 40 of 40 random Tier C acts in the manifest, none on a list.
- Personal-data screen: 0 matches in Tier B and D. Skips: none. Versions identical to the previous one: 0.

## Sources

- Normattiva (R-01): reachable, no key, no registration. The user-made export fails (`stato 4`) without an e-mail address, and none was given, so the national texts come from pre-built collections (ranged download; 1.23 GB multi-version Codici). Constitution article by article.
- EUR-Lex (R-02): Cellar REST and SPARQL, anonymous. 24 consolidated texts, 36 as published (7 after the consolidated file answered 404).
- Corte costituzionale (R-03): one dump file (2001 to today), Tier D 2015 to 2025.
- No source was stopped: no HTTP 429, 529 or firewall refusal; 24 transfer errors (proxy tunnel resets, incomplete ranges) were retried, and partial ranges resumed. No request to Cassazione, administrative-court or Gazzetta Ufficiale hosts.

## Deviations

1. **Tier A list, three rows.** No list existed in the plan set, so the planner's list was written here and shown to the orchestrator (decision 6). L. 241/1990, DPR 633/1972 and DPR 600/1973 are not in any collection served without an e-mail, so they were replaced by D.lgs. 42/2004, D.lgs. 546/1992 and D.lgs. 285/1992 (all in Codici, so they also have past versions). The orchestrator was told; no change was asked. Owner may still change the list.
2. **Tier A-hist reduced** from 30 acts / 60 versions to 11 acts / 22 versions (the Tier A codes inside the multi-version collection, versions in force on 2016-01-01 and 2021-01-01). No other source was used, as the plan says.
3. **Tier B population** is the three in-force collections (legislative decrees, laws of "DL e leggi di conversione" without ratifications, presidential regulations). Decree-laws appear only inside their conversion laws. Tier B and D draw 390 in seeded order and keep the first 300 that pass the screen (no document was dropped, so the first 300 were kept).
4. **Order of steps.** `select.py national` and `select.py court` run after the population files are fetched (the population is inside the collections); the seeds and rules are unchanged.
5. **Request log gap.** The first 19 Constitution lookups belong to a run stopped to reorder the jobs and are not in `work/state.json`; the probe requests of task 1 are recorded in the record, not in the state file.
6. **Tier A split** is assigned by a written rule in `finalize.py` (test-marked -> TEST; other marked -> DEV/TEST alternately by size; unmarked -> TRAIN) instead of a hand table; the result is in the private manifest.

## Scratch packages

Scratch virtual environment outside the repository: `tiktoken==0.9.0`, `defusedxml==0.7.1` (both older than 14 days). The tiktoken file came from `scripts/ci/fill-tiktoken-cache.py` (sha256 checked). Nothing was added to the repository's package files.

## Gates run

- Task verifies 1, 2, 3 and 4 of the plan: pass (`pushed`, `decisions 3 4 6 38=a|b`, `register R-01 R-02 R-03`, `sha`, `public-ids`, `overlap`, `tiers`, `stop-answers`, `git ls-files eval/golden/private` empty, no product or package file changed, `manifest-public.csv` on the ops branch without `split`).
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs`: pass.
- Not run: `npx next typegen && npx tsc`, `npm run typecheck:new`, vitest, pytest, test-rag. The repository diff of this plan is two Markdown files (the record and this summary); no TS, Python, SQL, config or package file changed, and the scripts live on the ops branch outside the product tree.

## Open owner items

- Decision 6: the Tier A list as recorded (three rows changed); the owner can still ask for a change before plan 10-03.
- Tier A-hist reduced to 11 acts / 22 versions; more past versions would need the e-mail-based export (an owner registration) or many per-article requests.
- R-03 serve (decision 5) and Tier D in fine-tuning (decision B-5) stay open, as in plan 10-08.
- Backup of the private corpus to the legal project's bucket is plan 10-05 (about 1.5 GB of originals; the Markdown, side files and manifest are 61 MB).

## Handoff to 10-04 (from 10-01, not acted on here)

- The rag-leg ignored-build step is `exit 0`; 10-04 must change it to build only `legal-site-release` before the first deploy.
- `legal-site-release` is a placeholder at main `20c6b1f8`.
- Check that no stray 00:18–00:28Z build is aliased to a public domain.
- Note: this plan pushed `ops/orchestrator-briefs` (c213f029); with `exit 0` no build should start, which 10-04 can confirm.

## Deferred

- None.

## Self-Check: PASSED
