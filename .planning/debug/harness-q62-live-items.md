---
status: resolved
trigger: "Plan 10-12 (exec/10-12 7f249e987, eval/reports/phase-10-live/site-ladder.md): a --base-url harness run drops every legal golden v1 item of category glossary or version_compare; tracer l2-v2-dense wrote 17 of 20 traces and the runner exited 2 (golden items and traces do not match)."
created: 2026-12-06
updated: 2026-12-06
---

## Symptoms
- expected: a `--base-url` run scores every selected golden item of a live golden file, whatever its category name.
- actual: 56 of 293 legal DEV items (glossary 30, version_compare 26) never reach scoring; tracer 17 of 20 traces, exit 2.
- error: `rag_eval.runner`: "golden items and traces do not match".
- timeline: since plan 06.2-57 (selectRunnableGoldenItems with `isolatedRunnable = !baseUrl && !ingestRouting`).
- repro: `tests/eval-q62-live-items.test.ts` (a live golden file with glossary, version_compare and scoped_compound items, provenance `human`, run through `runEval` with `baseUrl` against a stub route).

## Root cause
`isQ62Item` (eval/harness/q62-fixtures.mts) decided by category alone (`Q62_CATEGORIES` = scoped_compound, glossary, version_compare), and the tag predicates by tag alone. Those names belong to the fixture golden set's isolated Phase 6.2 tenants, but a live golden set may use them for its own items. `selectRunnableGoldenItems` drops every `isIsolatedQ62Item` item when the isolated tenants do not load (`--base-url`, `--routing`), so live items of those categories were dropped.

## Evidence
- Every item that the old predicates isolate in the repository (158 lines, all in eval/fixtures/golden.jsonl) has provenance `synthetic_fixture` and tag `phase62`; no other golden file holds one.
- Golden contract provenance values: synthetic_fixture, claude_draft, ragas_generated, human, production, historical, paraphrased (rag-sidecar/src/rag_sidecar/contracts/golden.py).

## Fix
- `isFixtureItem(item)`: provenance absent, null or `synthetic_fixture`. `isQ62Item`, `isDominantLanguageItem` and `isQ62CompareItem` return false for any other item, so `isIsolatedQ62Item`, `partitionIngestModeItems` and `selectRunnableGoldenItems` keep a live item with the main items in every run (in-process or `--base-url`).
- Fixture behaviour is unchanged: every fixture item carries `synthetic_fixture`, and test-built items without provenance keep the old answer.

## Commits
- 8ac39b7f test (RED): 5 of 8 failing on assertions on the old code (live items isolated; `selectRunnableGoldenItems` kept 1 of 6; `--base-url` run traced 1 of 6).
- e4667d0b fix: `eval/harness/q62-fixtures.mts`, doc line in `eval/harness/ingest-mode.mts`.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: clean.
- vitest: tests/eval-q62-live-items, eval-q62-compare-routing (fixture digests unchanged), eval-corpus, eval-harness, rag/characterize-defaults, rag/p52-corpus, chat-strict, rag/characterize-chat, rag/characterize-embed: 128 passed, 5 skipped.
- node --test: tests/rag-db/q62-fixture-isolation, tests/fixture-floor (21/21), tests/rag-db/ingest-mode-routing (13/13, after `uv sync --locked` of rag-sidecar; before the sync it failed on a missing cached wheel, environment only).
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: pass.
- `npm run test-rag -- --out eval/out/harness-q62`: gate PASS, absolute gate PASS. `--fixture-mode ingest --out eval/out/harness-q62-ingest`: gate PASS, absolute gate PASS (baselines unchanged).

## Deferred
- `isTableSplitItem` and `isTemplatedItem` (table_split, templated_collection) are also category-only; a live golden set that uses those category names would be dropped in a `--base-url` run the same way. Not observed in the legal set report; not changed here.

## Next
- Plan 10-12 continuation restarts task 1 from its first step (new tracer, same subset file and hash) once this lands on main.
