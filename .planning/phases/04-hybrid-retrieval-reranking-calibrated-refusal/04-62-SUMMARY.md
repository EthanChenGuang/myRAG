---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 62
subsystem: rag-lexical-search
tags: [lexical-gather, rescoring, bench-gate, migration-1063]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-60 (migration 1063, its tests, AGENTS.md entries), 04-57 (bench machine, harness, profile)
provides:
  - "Registered PG16 bench verdict for 1063: 04-62 gate: PASS, 04-62 ship: body"
affects: [owner desk (lexical_rescore_match row, only after a site's own timing read)]
actuals:
  tasks: 3
  commits: 6
requirements-completed: [RET-02, LEX-05]
key-files:
  created:
    - scripts/rag/bench/lexical-rescore-gate.json
    - scripts/rag/bench/lexical-rescore-gate.py
    - scripts/rag/bench/lexical-rescore-run.sh
    - .planning/proposed/scale-rollout/LEXICAL-RESCORE-BENCH.md
  modified:
    - scripts/rag/bench/lexical-scale-cell.py
    - scripts/rag/bench/lexical-scale-gate.py
    - scripts/rag/bench/lexical-floor-profile.py
---

# 04-62 SUMMARY: registered rescoring bench for migration 1063

Executed on Opus. USD 0 (local PG16 bench and PGlite only; no hosted database, no row written on any site, no paid call, no package added).

04-62 gate: PASS
04-62 ship: body

Path taken: ship (body). 1063, `tests/rag-db/lexical-rescore-match.test.mts` and the 04-60 AGENTS.md entries stay as they are; Task 3
changed no file.

## Commits (branch exec/04-62, base exec/04-60 at c0644a66)

| sha | role |
|---|---|
| 4c36f8b6ffb6c8369678bac5b543e3c478531b00 | registration `scripts/rag/bench/lexical-rescore-gate.json`, alone (REG_SHA), pushed before any timed run |
| 9b40e1ab | harness: `lexical-scale-cell.py rescore` (prep, head, apply, sweep), `lexical-rescore-gate.py`, `lexical-scale-gate.py rescore` dispatch, `lexical-rescore-run.sh` |
| c30f0b95 | `lexical-floor-profile.py`: in-session rescoring arm assertion (`RESCORE_ARM`) next to the arm P check |
| fea625b9 | harness wiring fixes from an unregistered smoke database (see Deviations) |
| c07d22a2 | record `.planning/proposed/scale-rollout/LEXICAL-RESCORE-BENCH.md` |
| (this commit) | SUMMARY |

## Results (full tables and the verbatim evaluator output in LEXICAL-RESCORE-BENCH.md)

- RS-1 pass: 0 differences over 2,880 OFF/ON calls against HEAD (ids in order, float8 scores), 4 cells x 2 legs x 2 H x 3 ntok x 5 queries x
  (2 warm-ups + 10 timed); a truncated query at H 10000 in every (cell, leg).
- RS-2 pass: BM25, H 10000, 75 timed calls per arm: S1 p50 264.3 -> 206.5 ms (0.781), p95 337.4 -> 247.8 ms (0.734); S3 p50 273.4 -> 211.7
  (0.774), p95 381.7 -> 267.7 (0.701).
- RS-3 pass: 48/48 readings within 1.10 x p95(OFF) + 5 ms (worst ON/OFF p95 ratio 0.960).
- RS-4 (report-only): TSR H 10000 p50 OFF -> ON 170-197 -> 112-138 ms per cell; profile BM25 first_pass share at H 10000 41-43% OFF ->
  26-28% ON (S1, S3); `RS-4 budget@10000: missed (max p95 293.5 ms)` (ON, S3 BM25 13 tokens; OFF there is 416.2 ms); row shape: avg
  `lexical_tsv` 281.5 lexemes, about 4,460 bytes, 1693 (S1) / 5129 (S3, B3, C3) compressed values.
- RS-5 pass: 4 cells, 8 overloads: proconfig, prosecdef, provolatile and proacl unchanged; marker and the 1035/1036 pins in every overload;
  the settings check accepts a valid value of each of the five keys and refuses `lexical_rescore_match = 'x'` (23514), all rolled back.
- No arm assertion failed; no cell aborted or rerun. The evaluator ran once (exit 0).

## Verification

- Task 1: the commit that added the registration lists only `scripts/rag/bench/lexical-rescore-gate.json`; `py_compile` of the harness and
  `bash -n` of the runner: pass.
- Task 2: `lexical-floor-profile.py` compiles and carries `RESCORE_ARM` (2 occurrences); the record holds exactly one `04-62 gate:` and one
  `04-62 ship:` line at line start.
- Task 3 keyed check (`04-62 ship: body` branch): pass (AGENTS.md names the switch, no chain stops at 1059, 1063 keeps its marker, the test
  file exists).
- `npx vitest run tests/rag/agents-guide.test.ts`: 420/420 pass.
- `node --import tsx --test` lexical-gather-term-order, identifier-document-filter, ingestion-schema, phase32-migrations-apply: 121/121 pass,
  0 skipped; `tests/rag-db/lexical-rescore-match.test.mts`: 32/32 pass.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `check-rag-boundary.mjs` ok; `check-migration-numbers.mjs` ok.
- Header-only-only checks (40 shards, test-rag fixture runs) not run: the header-only path was not taken.

## Deviations

1. Two harness wiring fixes (fea625b9) after the harness commit but before any registered cell ran, found on an unregistered 3,000-row
   smoke database whose results database was dropped: (a) the HEAD template carries `lexical-scale-setup.sh`'s halfvec-to-vector rewrite
   (pgvector 0.6.0 stub), so the committed 1063 text is applied with the same rewrite, else its 1048 marker check (`halfvec-search`) stops
   with 55000; (b) the RS-5 pins strip the 1048 halfvec branch before comparing, exactly as `prosrc()` of
   `tests/rag-db/lexical-gather-bounded.test.mts` does (on the stubbed template the variable is `v_vector`), without which the pins are
   absent from HEAD as well. Neither changes a threshold, cell, arm or the measured code.
2. The profile assertion (Task 2's change to `lexical-floor-profile.py`) was committed on its own before the run (c30f0b95), not in the
   record commit, so no code changed after a result was seen.
3. The verbatim evaluator output in the record is an indented code block, so the record holds exactly one verdict and one ship line at line
   start.

## Owner desk (never run by the executor)

- `04-62 ship: body`: apply 1063 on a site after 1059 (it stops with 55000 otherwise). Nothing changes while the row is absent, and the
  switch acts only on calls whose gather bound is set and truncates; no site sets a bound today.
- `04-62 gate: PASS` with `04-62 ship: body`, so the row write is offered: after the site's own timing read from psql in a rolled-back
  transaction with `SET LOCAL rag.lexical_rescore_match = 'on'` against `'off'`, turn it on with
  `INSERT INTO public.rag_runtime_settings (key, value) VALUES ('lexical_rescore_match', 'on') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;`.
  Results are identical (RS-1 on PG16, PGlite tests), so it needs no eval gate of its own; the bound it serves still waits for the owner's
  real-population eval gate. Roll back with `DELETE FROM public.rag_runtime_settings WHERE key = 'lexical_rescore_match';`.
