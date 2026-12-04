---
phase: 10-legal-domain-site
plan: 08
subsystem: eval (legal domain site, registers)
tags: [licence-register, egress-register, public-identifier-lists, DOM-08, DOM-10, SITE-14]
requires: []
provides:
  - eval/reports/phase-10-live/resources.md (licence register R-01 to R-27, suitability, identifier-list counts and hash)
  - eval/reports/phase-10-live/egress.md (egress register E-01 to E-08)
  - eval-legal/public_ids.py and eval-legal/public-ids.json on ops/orchestrator-briefs (commit 007db0d6)
affects: [10-02, 10-03, 10-09, 10-11, 10-15, 10-18, 10-20]
key-files:
  created:
    - eval/reports/phase-10-live/resources.md
    - eval/reports/phase-10-live/egress.md
  private (git-ignored, not committed):
    - eval/golden/private/legal/registers/wording.md
    - eval/golden/private/legal/public/public-ids.json
decisions:
  - "R-11 (EU style guide annex A3) recorded `not used: not verified on the primary page`: its legal-notice page rendered no body text on 2026-12-04, so G5-1 wins over the G5-3 listing; owner item"
  - "R-03 serve recorded `no (owner decision 5 not recorded)`; train `no` (decision B-5, share-alike)"
  - "MultiEURLEX identifiers taken from the authors' archive (route b, streamed), not the third-party Parquet mirror"
requirements-completed: [DOM-08, DOM-10]
requirements-partial: [SITE-14 (first half: suitability rules applied before any benchmark file was opened)]
completed: 2026-12-04
---

# Plan 10-08 summary: licence and egress registers, public identifier lists

Both registers of the phase exist with a dated row per resource and per vendor, read on the maintainers' and vendors' own pages on 2026-12-04, and the five public identifier lists exist at their registered sizes, as identifiers only. Plan closed with `registers recorded`; no stop, no wait.

## Commits (branch `exec/10-08`, base `fe9fe199`)

| Task | Commit | What |
|---|---|---|
| 1 | `4ac9ffde` | licence register, 27 rows, suitability table (G5-1 to G5-4) |
| 2 | `67bf28dc` | public identifier lists: counts per set and part, moved count, hash, revisions (G5-5, G5-6) |
| 3 | `41e1e4d7` | egress register, 8 vendor rows; `registers recorded` (G5-10) |
| ops | `007db0d6` on `ops/orchestrator-briefs` | `eval-legal/public_ids.py`, `eval-legal/public-ids.json` |

Gate commit read by `phase10_checks.py pushed`: `2228ea337c6fdff9fda6ee77cc2fbd885edf793e` (ok before task 1 and after each commit).

## Licence register (27 rows)

- admitted (19): R-01 Normattiva, R-02 EUR-Lex, R-03 Corte costituzionale (eval only), R-06 EuroVoc 4.24, R-07 IATE download file, R-10 identifier standards and circulars, R-12 EUR-Lex-Sum (eval), R-13 MultiEURLEX (eval), R-16 `text-embedding-3-small`, R-17 `bge-m3`, R-18 `voyage-law-2`, R-19 `voyage-4-large`, R-20 Qwen3-8B, R-21 Qwen3-0.6B, R-22 `distil-ita-legal-bert`, R-23 `Italian-Legal-BERT`, R-25 Voyage rerankers, R-26 Cohere reranker, R-27 the reviewer's abbreviation table (own work)
- not used (8), with reasons:
  - R-04 Gazzetta Ufficiale: `not used: admitted by its wording, not needed`
  - R-05 Cassazione: not admitted (terms forbid commercial use, AI reuse and mass access)
  - R-08 IATE website and search interface: not admitted (outside the download authorisation)
  - R-09 TESEO: browser not admitted; open dataset left out (no equivalence relation)
  - R-11 EU style guide annex A3: not verified on the primary page (see owner items)
  - R-14 JuriFindIT: not admitted until its authors' written permission is recorded (D-61); names kept as never-TRAIN reserve
  - R-15 LEXTREME tasks and exam sets: not opened
  - R-24 encoders not run: licence missing, non-commercial, unreadable or not in the arm list
- Wording changed since research: none for any resource row. Vendor-side differences found (egress, not a register verdict): OpenRouter privacy policy re-dated December 2, 2026 with the same training sentences, and its ZDR endpoint list now names `text-embedding-3-small` on Azure; DeepInfra's no-training sentence gained "except when using Google or Anthropic models" (no embedding model of this phase is affected).
- Suitability (G5-4) written before any benchmark file was opened: EUR-Lex-Sum auxiliary (probe S), MultiEURLEX auxiliary (probe T), JuriFindIT and LEXTREME not opened.

## Public identifier lists (all at the registered size)

| set | part as fetched | fetched / expected | after the cross-set rule |
|---|---|---|---|
| multieurlex | dev | 5000 / 5000 | dev 4984, test 16 |
| multieurlex | test | 5000 / 5000 | test 5000 |
| eurlex-sum | dev | 187 / 187 | dev 152, test 35 |
| eurlex-sum | test | 188 / 188 | test 188 |
| reserve | reserve | 159 / 159 | reserve 159 |

Moved to test by the cross-set rule: 51. `public-ids.json sha256: 8fd18e95a60dc59b147afd83e02d78c576fff712bb8d5394e0680b51d999177f` (10,534 entries). Revisions: `coastalcph/multi_eurlex@d0318b7f`, `dennlinger/eur-lex-sum@33ecb2d6`, `jurifindit/JuriFindIT@d765a619`. Benchmark text kept: none (rows parsed in memory, identifier kept, rest dropped; nothing downloaded to disk; standard library only, no package installed, no scratch virtual environment needed). Observation: 24 MultiEURLEX development CELEX numbers carry year 2013 or 2014 (the authors split by English publication date; recorded, not a fault).

## Egress register (8 rows)

E-01 OpenRouter, E-02 OpenAI behind OpenRouter, E-03 DeepInfra, E-04 Voyage, E-05 Cohere, E-06 Anthropic, E-08 Hugging Face Hub: page read and dated, evaluation use `yes` from the README lines `decision 32 (i)`. E-07 GPU host: `host not chosen: owner decision 27`, evaluation use pending decision 32 (asked at plan 10-18); the helper's `egress` command reads it as not allowed, as registered. Statement recorded: `evaluation runs send: public legal text and drafted questions only`.

## Gates run

- Task verifies of the plan (all three `<automated>` blocks): pass
- `phase10_checks.py pushed`, `public-ids` (with sha and moved records), `register --verdict admitted R-01 R-02 R-03 R-06 R-07 R-12 R-13 R-21`, `stop-answers` (both records, and `--plan 10-08`), `egress` dry check on a scratch record (E-01 allowed, E-07 not allowed): pass, all with `python3 -I`
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs`: pass
- Not run: `npx next typegen && npx tsc`, vitest, pytest, test-rag. The diff is two Markdown records (`git diff --stat fe9fe199 HEAD`: `resources.md`, `egress.md`); no code, config, package or test file changed, and `node_modules` is not installed in this session.

## Deviations

- R-11 verdict differs from the G5-3 listing (not verified on the primary page). Rule G5-1 and the plan's own instruction ("A row without a wording read on the primary page is `not used: not verified on the primary page`") decide it; no later plan's `register` check names R-11.
- The plan asked for a scratch virtual environment for a streaming reader; none was needed (standard library `tarfile` and `json` only).

## Owner items

- R-11: the EU style guide legal notice could not be read on 2026-12-04; a later re-read can admit it (one new register line), otherwise the reviewer's own table (R-27) covers abbreviations.
- R-14 JuriFindIT: written permission from the authors (decision B-1) still outstanding.
- R-03 serve: owner decision 5 not recorded.
- E-07: GPU host and decision 32 (i) E-07 at plan 10-18 (decision 27 deferred).
- E-04 Voyage: before any customer text, opt out (needs a payment method and an organisation admin; may void free tokens).

## Deferred

- None found outside the task.

## Operations

No call to the legal Supabase project, the medical or production projects, Vercel or any deployment; no paid call. Reads only: public licence and terms pages, Hugging Face metadata and the viewer statistics answer, two streamed EUR-Lex-Sum files and the streamed MultiEURLEX archive.

## Self-Check: PASSED
