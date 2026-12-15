# Phase 9 off identity on the complete tree (plan 09-31, Task 1)

Tree: `0e723ed5cc5a6a39a8ab7b7b5147ded89ab9a45e` (`exec/09-31-fix`, plan 09-36 Task 4: the fresh run after the owner amendment `c77d0f3d`), run 2026-12-12 UTC. The first run of plan 09-31 was on `d18eb8fd` (records on `exec/09-31`). Phase planning base: `3fa5ed01`.
Records hold commands, exit codes, counts and file names only.

| Step | Rule | Command | Exit | Counts |
|------|------|---------|------|--------|
| 1a | G9-OFF-1 | `npm run test-rag -- --out eval/out/09-31 --gates-report-only false_refusal_rate`; `jq -e '.paired.all_zero == true' eval/out/09-31/gate.json` | 0; true | 571 items, 571 traces; gate PASS (9 skipped); absolute gate PASS; 75 s |
| 1b | G9-OFF-1 | `npm run test-rag -- --fixture-mode ingest --out eval/out/09-31-ingest --gates-report-only false_refusal_rate`; `jq -e '.paired.all_zero == true' eval/out/09-31-ingest/gate.json` | 0; true | 719 items, 719 traces; gate PASS (10 skipped); absolute gate PASS; 139 s |
| 2 | G9-OFF-1 | `git log --format=%s 3fa5ed01..HEAD -- eval/baselines eval/fixtures/golden.jsonl eval/fixtures/golden.manifest.json eval/fixtures/corpus eval/fixtures/ingest \| grep -c '(09-'` | - | 0 |
| 3a | G9-OFF-2 | `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | 0 | 17 tests, 17 pass, 0 fail; 311 s |
| 3b | G9-OFF-2 | `node --import tsx --test tests/rag-e2e/defaults-equal-phase54.test.mts` | 0 | 14 tests, 14 pass, 0 fail; 327 s |
| 3c | G9-OFF-2 | `node --import tsx --test tests/rag-e2e/defaults-equal-phase53.test.mts` | 0 | 16 tests, 16 pass, 0 fail; 82 s |
| 4 | G9-OFF-3 | `npx vitest run tests/rag/eval-route-as-of.test.ts tests/rag/query/filters-as-of.test.ts tests/rag/ingest/backfill-validity.test.ts tests/rag/routes/upload-validity.test.ts` | 0 | 4 files, 96 tests passed |
| 5a | G9-OFF-4 | `node --import tsx --test tests/rag-e2e/phase32-all-off.test.mts` | 0 | 14 tests, 14 pass, 0 fail; 61 s |
| 5b | G9-OFF-4 | `git log --format=%s 3fa5ed01..HEAD -- tests/rag-e2e/phase32-all-off.test.mts \| grep -c '(09-'` | - | 0 |
| 6a | G9-OFF-5 | `npx vitest run tests/rag/v2/config-hash-phase9.test.ts tests/rag/v2/params-hash.test.ts tests/rag/query/stage-names.test.ts` | 0 | 3 files, 200 tests passed |
| 6b | G9-OFF-5 | `grep -c 'reference_resolve\|reference_lookup\|reference_expand'` on `eval/out/09-31/traces.jsonl` and `eval/out/09-31-ingest/traces.jsonl` | - | 0 and 0 |
| 7a | G9-OFF-6 | `node scripts/check-config.mjs` | 0 | 312 variables match the manifest |
| 7b | G9-OFF-6 | `node scripts/ci/check-settings-classification.mjs` | 0 | 260 RAG_* variables classified |
| 7c | G9-OFF-6 | `npx vitest run tests/ui/config-phase9-switches.test.ts` | 0 | 1 file, 5 tests passed |
| 7d | G9-OFF-6 | `git log --format=%s 3fa5ed01..HEAD -- scripts/config-ui \| grep -c '(09-'` | - | 0 |

Checks run once:

| Command | Exit | Counts |
|---------|------|--------|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 | 0 errors; 27 s |
| `node scripts/ci/check-rag-boundary.mjs` | 0 | 3611 files scanned, no violation |
| `node scripts/ci/check-language-literals.mjs` | 0 | 1816 files scanned, 12 allow-listed |
| `node scripts/ci/check-zod-isolation.mjs` | 0 | ok |

Environment note (first run on `d18eb8fd`): step 5a was cancelled (14 cancelled, 0 failed) on its first two attempts because the container lacked the tiktoken cache and the synced sidecar environment. After `python3 scripts/ci/fill-tiktoken-cache.py` and `uv sync --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text` (the CI form), the unchanged test passed as recorded above. No file of the repository changed.
