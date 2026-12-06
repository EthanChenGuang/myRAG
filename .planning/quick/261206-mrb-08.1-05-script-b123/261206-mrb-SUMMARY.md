---
quick_id: 261206-mrb
slug: 08.1-05-script-b123
status: complete
date: 2026-12-06
branch: fix/08.1-05-script-b123
base: 550180ae (origin/exec/08.1-05-mrev)
---

# Quick 261206-mrb: 08.1-05 machine review script, blockers B1, B2, B3

The script was not on the exec branch (it lives on `ops/orchestrator-briefs`). It was brought onto this branch
unchanged from 9d16a7cd first (commit 5f9c070b, file hashes abacea1e… and 509a0776…, as pinned), then fixed.
No network, no database, no paid call; no input file changed.

## Script commit and hashes

- scripts commit: `64d268f5c5a1e584d646b0e58f4b765c08b6fa13`
- `eval-medical/phase-08.1/scripts/machine_review.py` sha256: `ae7ec7c9cb4188c1c0532ba7e8d0eab62b2543ad6e81794a89e84d12d7dd64d0`
- `eval-medical/phase-08.1/scripts/test_machine_review.py` sha256: `517deaa8f9a48976531fafb68ff23330390a165c9bb9b22a9e1090e168b4a8c2`

## Commits

- 5f9c070b chore: script and tests from 9d16a7cd unchanged
- 41dec5f2 test (RED): gates pin, CSV pack, JSONL pack still read, CSV without question refused, packets with the CSV pack, file-name VERDICT list refused with its count
- 64d268f5 fix: B1, B2, B3

## Changes

- B1: `GATES_COMMIT = "f694c327aa750b1f118217f548e5732d0b9e2dd0"`, the last commit that changed `08.1-GATES.md` or `configs/` (`git log -1 -- <gates file> <configs/>`).
- B2: `load_benchmark` reads CSV (extension `.csv`, or a first line that does not open a JSON object; BOM tolerated) with a header naming `question` (`id` optional; other columns ignored, all rows kept, so 30 rows give `benchmark=30`); JSON lines still read. A missing `question` column or an empty question is refused.
- B3: **the formal export holds no file name.** `export_formal.py` writes `id, document_id, section_path, text, embedding`, and `rebuild_formal.py filter` copies those lines byte for byte, so no name, source or metadata field exists to map `NNNNNN_FI.pdf` / `NNNNNN_RCP.pdf` to a UUID. No mapping was added and no database read. The draft step now refuses with `refused: <n> of <m> VERDICT entries are file names, not document ids; the formal export holds no file name to map them (...); unmapped file names: <n>` instead of the misleading "no chunk" message. A plan revision must name a mapping source. Candidates already produced by earlier steps: the `documents` table read of `read_documents.py` (`id, filename, status, is_current`, MEMORY step 3), if that output is kept privately.

## Gates run

- `uv run --frozen python -I test_machine_review.py` (eval env): 33 tests OK (RED run before the fix: 2 failures, 4 errors)
- `python3 -I test_machine_review.py`: OK (7 skipped, need eval)
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs`: all exit 0
- Not run: typecheck and vitest (no TS changed).

## Deferred

- The plan's precondition reads the script from `origin/ops/orchestrator-briefs`; the fixed script is on `fix/08.1-05-script-b123`. The plan revision should name this branch and commit, or the orchestrator should carry the commit to `ops/orchestrator-briefs`.
