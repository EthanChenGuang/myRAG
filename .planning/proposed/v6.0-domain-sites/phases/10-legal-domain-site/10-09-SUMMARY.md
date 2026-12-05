---
phase: 10-legal-domain-site
plan: 09
subsystem: eval (legal domain site, terminology build)
tags: [terminology, eurovoc, G6, SITE-13, DOM-13]
requires: [10-02, 10-04, 10-08]
provides:
  - eval/reports/phase-10-live/terminology.md (build part: sources, counts per rule, file hashes, build recorded)
  - eval/reports/phase-10-live/operations-10-09.md (target checks and bucket calls)
affects: [10-22, 10-17, 10-10]
key-files:
  modified:
    - eval/reports/phase-10-live/terminology.md
    - eval/reports/phase-10-live/operations-10-09.md
    - eval/reports/phase-10-live/README.md (decision 34 line only)
  private (git-ignored, not committed):
    - eval/golden/private/legal/terminology/src/eurovoc_skos_core.zip
    - eval/golden/private/legal/terminology/build/{s1-eurovoc,union,union-dense,s3-abbreviation-candidates}.csv, train-df.json, g65-codes.json
    - eval/golden/private/legal/terminology/build-before-review/{s1-eurovoc.csv,build-strata.csv}
    - eval/golden/private/legal/corpus/ (re-downloaded archive legal-corpus/2026-12-04)
decisions:
  - "Decision 34 is (b). This is the owner's answer `no export`, typed in the orchestrator session at 2026-12-05 about 22:00Z and relayed to this run. It replaces (a) of 2026-11-30 in README.md and in the record. IATE is not used."
  - "G6-3 (6) homonyms: a term found in two sets of different concepts is removed from all of them. This applies even when both sets have the same canonical, because two entries with one canonical would collide on the import key and rule (7) forbids merging different concepts."
  - "Stratum of a concept that is in several registered microthesauri: the first code in the order of rule G6-5."
  - "G6-3 (8) variant cap tie-break: TRAIN df descending, then shorter term. No set reached 16 variants."
  - "G6-3 (4) canonical tie-break: TRAIN df, then the preferred label, then the shorter term. 124 sets took a non-preferred label as canonical, as the rule says."
requirements-completed: []
requirements-partial: [SITE-13 (first part: build), DOM-13 (TRAIN-only selection)]
completed: 2026-12-05
---

# Plan 10-09 summary: terminology sources and build

The plan resumed from its Task 1 checkpoint with the owner's relayed answer `no export`. Decision 34 now reads (b). IATE is not used. The legal dictionary build files were built from EuroVoc 4.24 alone, using the registered rules and TRAIN counts only. The record closes with `sources recorded` and `build recorded`. There was no stop. The private bucket copy was made after the owner's go and checked by sha256 (see Deviations).

## Commits (branch `exec/10-09`)

| Task | Commit | What |
|---|---|---|
| merge | `a2d13997` | the allowed merge of main `496b390e` |
| 1 | `c5b2ea0f5` | decision 34 (b) relayed; `IATE: not used (owner decision 34)`; the `waiting for the owner:` line removed; `sources recorded`; corpus re-download logged |
| 2 | `e31f8e07b` | build part of the record: counts per rule, strata, hashes, `build recorded` |

Earlier attempt (2026-12-04): registration proof, decisions, EuroVoc taken, and two bucket list calls. See 10-09-CHECKPOINT.md.

## Sources

- Used: source 1, EuroVoc 4.24 (row R-06 `admitted`), sha256 `26288b34…dd82057`. This container no longer had the first run's copy, so the same file was taken again by the same anonymous route. The hash is identical.
- Not used: source 2, IATE (owner decision 34 (b)).
- Not yet built: source 3, the lawyer's abbreviation table, which plan 10-22 writes.

## Counts (source 1)

- G6-5: all 20 codes found.
- Concepts in scope: 1,172. Italian labels: 3,069.
- G6-3 (2) shape: 52 terms dropped.
- Abbreviation candidates (G6-2, G6-3 (2)): 38. They are in the reviewer's list only, in no import file.
- G6-3 (3) occurrence: 262 sets kept, 910 dropped.
- G6-3 (5) general-language guard: 2 variants dropped.
- G6-3 (6) homonyms: 5 terms removed, 3 sets dropped.
- G6-3 (7) chains: 0.
- G6-3 (8) caps: 0 variants or sets dropped.
- Result: 259 sets, all `synonym` / `one_way`. The union and the dense-arm union are identical to source 1. The estimate in TERMINOLOGY.md was 300 to 700 sets.
- TRAIN documents read: 401. Documents outside TRAIN read: 0. Golden or result files read: 0.

Hashes:

| File | SHA-256 |
|---|---|
| s1-eurovoc.csv, union.csv and union-dense.csv (identical) | `50e1f614…6c809868` |
| build-strata.csv | `aa638ba9…05803831` |
| train-df.json | `47e43b6f…2169c2` |

The full hashes are in the record.

## Gates run

- Task 1 verify (the plan's automated command): exit 0. It covers `pushed`, `decisions '34=a|b' '35=a|b' 36=a`, `decisions 34=b`, `register R-06`, and the check that no private file is tracked.
- Task 2 verify (the plan's automated command): exit 0. It covers `stop-answers`, `terms --source-record`, `sha` on build-strata.csv and train-df.json, `json-count` on g65-codes.json, the record lines, and the check that no product or package file changed.
- `stop-answers --plan 10-09` before the run: ok.
- Build determinism: a second run gave byte-identical files.
- Not applicable: no TypeScript, Python package, SQL or test file was touched, so tsc, `typecheck:new` and vitest were not run. No test file reads `eval/reports/phase-10-live/`.

## Deviations

1. **Bucket upload: done after the owner's go (2026-12-05T22:07Z, typed `同意` in this session).** 10 files uploaded to `eval-artifacts/terminology/`; each was listed and downloaded back, and all 10 sha256 match. `build_terms.py` is also committed at `tools/build_terms.py` in the phase directory. Earlier history: Plan Task 2 says to store the source files, `build/`, `build-before-review/` and `build_terms.py` in `eval-artifacts/terminology/`. This run's brief makes the legal project read-only. I asked the orchestrator (`upload ok` / `no upload`) and uploaded nothing. The build can be repeated exactly from the two pinned inputs (EuroVoc sha256 and corpus archive `legal-corpus/2026-12-04`) with `build_terms.py`. The script is in this session's scratchpad only. Plan 10-22 needs either the upload or a copy of the script.
2. The candidates file `s3-abbreviation-candidates.csv` uses the exact nine-column import header. The TRAIN counts for its terms are in train-df.json, not in extra columns.
3. train-df.json holds the document frequency of every candidate term sequence plus every TRAIN unigram. This lets plan 10-22 apply rule G6-3 (5) to reviewer rows without opening documents.

## Gate fit with decision (b)

No rule assumes IATE in a way that (b) does not cover. G6-6 revision 5 and G6-8 name the readings `IATE: not used (owner decision 34)` and `source 2 reviewed: not used (owner decision 34)`. The `terms` check passes with no `s2` file. No threshold was changed.

## Operator actions

- None open. The bucket copy is done: the orchestrator first answered `no upload for now` (22:02Z), and then the owner typed `同意` in this session (22:07Z).

## Deferred

- None.
