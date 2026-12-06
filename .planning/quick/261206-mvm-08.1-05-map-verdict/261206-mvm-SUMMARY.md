---
quick_id: 261206-mvm
slug: 08.1-05-map-verdict
status: complete
date: 2026-12-06
branch: fix/08.1-05-script-b123
base: 47fd932acf6d0f18825e5447b26535b0dfc73f05
spec: 08.1-05-PLAN.md at 66c32378980caa0812c5b7ce084358508595866d, section "Pre-step before the executor resumes"
---

# Quick 261206-mvm: 08.1-05 local subcommand `map-verdict`

Additive only. No network, database, bucket read or paid call. The tests use synthetic neutral data only.
Planned and run on Opus (Fable at limit).

## Script commit and hashes

- scripts commit: `540955c3106e4fdd49d696db799f64f851e2425a`
- `eval-medical/phase-08.1/scripts/machine_review.py` sha256: `536f917e85467ec002f07a877e060e0113d81aff59ffae6d0a3132d6bc48969c`
- `eval-medical/phase-08.1/scripts/test_machine_review.py` sha256: `31393d1ee5a630072d4793e6f0f946e090bf4139ada3958b3d5ae4baab7dfdc1`
- instructions sha256: `6ac0e2dc6716a72ba67dc3d6c79f74a68553a4f068f76d12948c0519b089f7cd`

## Commits

- cf197358 test (RED): map-verdict tests 1-6 and the instructions guard (7). 7 new tests failed on assertions (exit 2 from argparse, an unknown subcommand); the guard passed.
- 540955c3 feat (GREEN): `cmd_map_verdict`, one docstring usage line, and the parser entry `sp = sub.add_parser("map-verdict")`.

## Behaviour

`map-verdict --work W --verdict-list V --documents D`: it reads `load_chunks(input_path(W, "chunks"))`, so it is refused before `packets` or if the chunks file has changed. V keeps entries exactly as written: it skips blank lines and lines that start with `#`, and refuses an empty list. D must be a JSON list of rows that each have a non-empty string `id` and `filename`; anything else gets `refused: the documents table is not a JSON list of rows with id and filename`. Each entry counts once: `duplicate` (an entry repeated, or an id an earlier entry already mapped), then `no row`, `not in the formal export` or `ambiguous`. If any count is above 0, the command writes nothing, leaves `inputs.json` unchanged, exits 1, and prints only counts. Otherwise it writes `W/verdict-document-ids.txt` (lower-case ids, LF line endings, UTF-8 without BOM). If that file already holds the same bytes, it is left untouched. If it holds other bytes, the command is refused. The command then records `verdict_list`, `documents_table` and `verdict_docs`, and prints the single line `verdict document map: documents=<m> mapped=<m> sha256 ... (list sha256 ...; documents table sha256 ...)`. After that, `run --step draft` no longer needs `--verdict-docs`.

## Gates run

- `uv run --frozen --directory eval python -I <abs>/test_machine_review.py`: 41 tests OK (33 existing and 8 new)
- `python3 -I <abs>/test_machine_review.py`: 41 OK (7 skipped, these need eval)
- `git diff --numstat 64d268f5c5a1e584d646b0e58f4b765c08b6fa13 HEAD -- eval-medical/phase-08.1/scripts`: `63 0 machine_review.py`, `151 0 test_machine_review.py` (0 deleted)
- `git diff --name-only 64d268f5 HEAD`: the two script files and this directory only
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs`: all exit 0
- `instructions_sha256()` = `6ac0e2dc…7cd`, unchanged; `GATES_COMMIT` unchanged
