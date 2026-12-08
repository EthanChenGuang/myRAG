---
phase: 09-structure-time-reference-capabilities
plan: 05
requirements: [CAP-10]
status: complete
branch: exec/09-05
base: 8609f6dc (plan/phase-09)
---

# 09-05 SUMMARY: fifth isolated fixture tenant (cap)

cap tenant: loaded in prechunked and ingest mode, single-tenant and multi-tenant.

The stop line `plan 09-05 stopped: custom golden does not load the isolated tenant` did not apply: a `--golden eval/fixtures/cap/golden.jsonl` run loads the cap tenant in all four combinations, and the stub item is answered from the stub document. Both loads use exported functions only; `pglite-supabase.mts`, `ingest-mode.mts` and `q62-fixtures.mts` are unchanged.

## Commits

| Commit | Kind | What |
|--------|------|------|
| 6d59b8d0e | RED | skeleton `eval/harness/cap-fixtures.mts` (isCapItem false, routeCapItems keeps all in rest, loaders throw `not wired`), stub corpus and golden files, `tests/eval-cap-routing.test.ts` failing on assertions (4 failed, 4 passed) |
| 9f1eadfce | GREEN (Task 1, and the ingest loader of Task 2) | real `cap-fixtures.mts`, cap wiring in `run-eval.mts`, `eval/fixtures/cap/golden.manifest.json` |
| 724951a0d | Task 2 test | `tests/rag-db/cap-fixture-tenant.test.mts` |

Deviation (TDD order of Task 2): `loadCapIngestTenant` was written complete in the Task 1 GREEN commit, so the database test had no RED state of its own; it was written after and passed on first run. The routing test kept a real RED before GREEN.

## Names

- Tag `cap_fixture`; descriptor name `cap`; corpus `eval/fixtures/cap-corpus/`.
- Reserved fixture user `00000000-0000-4000-8000-0000000009e1`, email `cap-fixture@example.invalid`; tenant key `s:default` (single-tenant, own database) or `u:00000000-0000-4000-8000-0000000009e1` (multi-tenant).
- Stub item id `en-cap-stub-002`, not `-001`: the split rule (`sha256-first8hex-mod100-lt70-dev`) puts `en-cap-stub-001` in bucket 95 (`test`); `-002` is bucket 33 (`dev`), as planner decision 5 asks.

## Wiring (run-eval.mts)

- `prepareInProcessEval` option `cap`; `user:<CAP_USER_ID>` in the allowed eval scopes in multi-tenant mode; refused under `--routing`.
- The cap tenant loads after `applyFixtureProcessEnv`, on the session's edge: prechunked through `loadIsolatedPrechunkedTenant` on `createEmptyFixtureDatabase`; ingest through `loadIsolatedIngestTenant` with `installIngestFakes` around the load (uninstalled and the edge pointed back at the home database in `finally`), `installDeterministicDocumentIds`, and a LlamaParse attempt failing the load.
- It gets the same Phase 4.2 seeding (prechunked) and ingest duplicate-cluster step as the compare tenant, joins the scope-gate and external-backend tenant lists, and is closed at every error site and in `close()`.
- `resetCompareTenantCaches` (KB language shares and tenant vocabulary) is built when the compare or the cap tenant is loaded and runs on every switch to and from the cap tenant.
- Corpus hash: a session with the cap tenant hashes `fixture.corpusSha256` plus `capCorpusParts()` (NUL-separated, as the shared builders do); without a cap item the hash is unchanged.
- `runEval`: `routeCapItems` runs before `partitionIngestModeItems`; cap items are dispatched last through `withIsolatedTenant(..., resetCompareTenantCaches)`, with `user_id = CAP_USER_ID` and no organization in multi-tenant mode and the cap tenant's `documentIds` in ingest mode. A cap item in a `--base-url` or `--routing` run is refused with an error naming the tag.

## Tracer runs

| Run | Result | Wall time |
|-----|--------|-----------|
| prechunked, single-tenant (`eval/out/09-05-cap`) | exit 0; traces name `cap-stub.en.md` only; report 1 item, spans_hit_at_10 = 1 | 40 s |
| prechunked, multi-tenant (`eval/out/09-05-cap-mt`) | exit 0; stub named; spans_hit_at_10 = 1 | 37 s |
| ingest, single-tenant (`eval/out/09-05-cap-ingest`) | exit 0; stub named; spans_hit_at_10 = 1 | 49 s |
| ingest, multi-tenant (`eval/out/09-05-cap-ingest-mt`) | exit 0; stub named; spans_hit_at_10 = 1 | about 50 s |

## Main set (rule G9-OFF-1)

- `npm run test-rag -- --out eval/out/09-05 --gates-report-only false_refusal_rate`: exit 0, gate PASS, `paired.all_zero == true`.
- `npm run test-rag -- --fixture-mode ingest --out eval/out/09-05-ingest`: exit 0, gate PASS, `paired.all_zero == true`.
- `git diff --stat 8609f6dc HEAD --` over the main golden files, main corpus, baselines, ingest fixtures, `pglite-supabase.mts`, `ingest-mode.mts`, `q62-fixtures.mts`: empty. (`origin/main` is not fetched in this checkout, so the plan's `merge-base` form was run against the plan base sha.)

## Gates run

- `npx vitest run tests/eval-cap-routing.test.ts tests/eval-q62-compare-routing.test.ts`: 30 passed.
- `node --import tsx --test tests/rag-db/cap-fixture-tenant.test.mts`: 2 passed (single-tenant, multi-tenant).
- `uv run --directory eval python -m rag_eval.golden_set verify` on the cap golden file: ok (set cap-fixture version 1).
- Importers of `run-eval.mts`: `npx vitest run tests/eval-q62-live-items.test.ts tests/eval-harness.test.ts tests/eval-corpus.test.ts` 30 passed; `node --import tsx --test tests/rag-db/q62-fixture-isolation.test.mts` 9 passed.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: no errors.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: exit 0. ESLint on the new files: clean.
- No migration, no SQL, no hosted project, no paid call; `09-GATES.md` and `checks/` untouched.

## Note for plans 09-27 to 09-29

The cap manifest keeps the shared isolated-tenant keys (`vocabulary`, `document_scopes`, `glossary`) and has no `effective_dates` key: the shared loader writes those dates with origin `extracted` in every run. Put the phase's validity and reference data under keys of their own in `eval/fixtures/cap-corpus/manifest.json`. Plans 09-27 and 09-28 replace the stub corpus, golden file, golden manifest (re-bump `--set-id cap-fixture`) and split manifest; every new item needs the `cap_fixture` tag to reach the tenant.

## Deferred

- None found out of scope.
