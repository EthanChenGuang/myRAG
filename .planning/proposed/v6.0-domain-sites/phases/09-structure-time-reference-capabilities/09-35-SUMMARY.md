---
phase: 09-structure-time-reference-capabilities
plan: 35
requirements: [CAP-05, CAP-10]
status: complete
branch: exec/09-35
base: plan/09-as-of-superseded @ 3dd2932e547ccf9b5f003b2c5785e434a199741f (holds 09-35-PLAN.md, 09-35-RESEARCH.md and the 09-22 code and SUMMARY)
subsystem: testing
tags: [as-of, pglite, runRetrieval, purity-matrix]
provides:
  - tests/helpers/as-of-matrix.mts (harness, fixture, oracle, rows, row runner; the surface plan 09-34 imports)
  - tests/rag-db/as-of-retrieval-matrix.test.mts (the runRetrieval half of rule G9-B-2)
actuals:
  tokens: 17154
  tasks: 3
  commits: 4
key-files:
  created: [tests/helpers/as-of-matrix.mts, tests/rag-db/as-of-retrieval-matrix.test.mts]
  modified: []
---

# 09-35 SUMMARY: as-of purity through runRetrieval, every list, both modes

Rule G9-B-2 now has a test through the public entry. For every list the search stage can build, `runRetrieval` of `@/lib/rag` hands rerank only the version valid on the asked date. The test turns on one list switch at a time (profile eval) and runs both deployment modes, RAG_EFFECTIVE_DATES and RAG_SOURCE_RECHECK off and on, a second tenant, a restricted copy and a provisional version. It also checks the raw backend returns and the recorded `p_chunk_ids`. This closes deviation 1 of `09-22-SUMMARY.md`. No red row: no product defect was found. No file outside the two test files changed.

Executed on Opus.

## Summary lines as printed (full run, `node --import tsx --test --test-reporter=tap tests/rag-db/as-of-retrieval-matrix.test.mts`)

```
[As-of matrix] single-tenant: rows=12 cross_runs=336 no_date_controls=12 failsafe_runs=7 families=11 wrong_returned=0 wrong_handed=0 never_returned=0 never_handed=0 translation_allowance=48 elapsed_ms=22724
[As-of matrix] single-tenant: families_seen=attr:0,dense:,dense_domain:,dense_domain_control:,dense_tr:,exact_id,lexical:,lexical_tr:,ref:0,table:0,term:0
[As-of matrix] multi-tenant: rows=12 cross_runs=336 no_date_controls=12 failsafe_runs=7 families=11 wrong_returned=0 wrong_handed=0 never_returned=0 never_handed=0 translation_allowance=48 elapsed_ms=21504
[As-of matrix] multi-tenant: families_seen=attr:0,dense:,dense_domain:,dense_domain_control:,dense_tr:,exact_id,lexical:,lexical_tr:,ref:0,table:0,term:0
# pass 4  # fail 0  # cancelled 0  # skipped 0   (parent: oracle and classifier self-tests, two child tests)
```

Each child, run alone, reports `# pass 67`, `# fail 0`, `# skipped 0`.

## Run time

- `elapsed_s` of the file: **46** (budget 300). Per mode `elapsed_ms`: single-tenant 22724, multi-tenant 21504.
- Task 1 file run: 13 s. Task 2 file run: about 20 s.

## translation_allowance beside 09-22

`09-22-SUMMARY.md` measured that the translation leg returns the undated later document 12 times per mode (6 dates before 2025-08-01 × RAG_EFFECTIVE_DATES off and on), and the check removes it each time. Here the count is per cross run in which a translation list returned `late`:
- Task 2 cell (both switches off): **12 per mode**. These come from 2 rows with translation lists (`translations`, `all_on`) × 6 dates.
- Full cross: **48 per mode**. That is 2 rows × 6 dates × 4 switch combinations.

Per row and switch pair, that is 6, the same rate as 09-22 (6 per effective-dates value). In every one of those runs `late` was not handed to rerank (A4). It appears in `p_chunk_ids` only when a `searchTranslations` return of the same run held it (A5). No other list returned a wrong-version, restricted, foreign or provisional chunk.

## RED evidence (mutation runs, each reverted with `git checkout -- tests/helpers/as-of-matrix.mts`; none committed)

- **RED M1** (lenient oracle: `periodRuleValid` returns true). The parent oracle self-test fails with `main version on 2024-06-15` (actual `['v1','v2','v3']`). Each child fails the no-date control with `no-date control bm25: no wrong-version chunk under family lexical: (violations: [])`.
- **RED M2** (strict oracle: the v1 and v2 periods are swapped in the validity table only, not in the seed). The cross fails with `as-of purity: row=bm25 mode=single-tenant effective_dates=off source_recheck=off date=2024-06-15 list=lexical:0 chunk=v1 level=handed kind=wrong_version`, and the same message for multi-tenant. The seed consistency test also fails (`v1: from`).
- **RED M3** (missing statistics: the two `rag_lexstats_*` calls are left out). The cross fails with `row bm25: the search detail lacks lexical_scoring_bm25 (detail: as_of;superseded_dense_unavailable;lexical_stats_unavailable)`.
- **RED M4** (`ref:0` removed from `AS_OF_LIST_FAMILIES`). The cross fails with `as-of purity: row=ref mode=single-tenant effective_dates=off source_recheck=off date=2024-06-15 list=ref:0 chunk=v1 level=handed kind=unknown_list`. Row `all_on` fails the same way, and the no-date control of `ref` fails with `unknown list id ref:0`.

`git status --porcelain` was empty after each revert.

## Assumptions settled

- **A4 (access).** The keyed scope (`withAccess(scope, mintAccessScope('keys', ['all']))`) keeps lineage R out through `runRetrieval` while RAG_DOC_ACCESS_GROUPS stays **off** at its default. No sync and no `admin_all` scope were needed. Evidence: the restricted control. A scope without access keys (`harness.bareScope`) gets `restricted-v2` on 2025-03-15 under `lexical:`, and the keyed scope gets no restricted chunk. A4 and A5 hold on every cross run with the keyed scope.
- **A2 (control list).** `options.domainControlLeg: 'general'` with RAG_EMBEDDING_PROFILES and RAG_DOMAIN_EMBEDDINGS on (retrieval env and ingest env) produces `dense_domain_control:general` on the two current dates, and the search counts carry `domain_control`. The row works as the objective has it; `planBindingLegs` needed no change of approach.

## Harness problems met and how they were solved (all inside the two owned files)

1. **Seed consistency in multi-tenant mode in Task 1.** Lineage F was in the validity table but not seeded, and the consistency test caught it. F left the specifications until Task 3, which seeds it with its tenant.
2. **The parent hid the child's assertion text.** `runModeChild` now prints the failing test names and the first line of each child error block, both the `|-` form and the single-line form. Commit `4f4d764e`.
3. **`all_on` showed no `term:0`.** The `terminology` stage recorded `matches=1 tokens=0`. The combined question already held the canonical's tokens, so the expansion added none. This is product behaviour, not a stand-down without a record. Fix: the shared words are left out of the `all_on` question. All twelve lists then appear in `all_on` with no stand-down other than the two of A9.
4. **Row `exact_id` with RAG_EFFECTIVE_DATES on had no candidates** (A6: `the valid version v1 is not a candidate (candidates: )`). The question named only the identifier. Once the exact list stands down (as it must), no other list found anything. Fix: the question has one shared word (`note`), as the `table` question already did. A9 then holds and the valid version is a candidate on every date.

No row was removed, and no date, dimension or assertion was cut or weakened.

## Deviations

1. **Row witness shape.** The plan's `AsOfMatrixRow.witness` is `all` or `current`. Row `base` needs `lexical:0` on ALL and `dense:0` on CURRENT, so `witness` also takes a per-list-id map (`Record<listId, 'all' | 'current'>`), and `base` and `all_on` use it. `families` must appear at least once across the row's runs (in the legs of a valid chunk). `listIds` must appear on their witness dates.
2. **`standsDown`** takes one entry or a list (`StandDown | StandDown[]`), so that `all_on` names both `exact_id_lookup` and `table_lookup`. Each entry also names its list id.
3. **`RunEvidence`** carries `effectiveDates`, so that the `exact_id` and `table` evidence asks for an `ok` record only while the switch is off. While it is on, A9 asserts the `disabled` record (with detail `narrowing_filters` for `table_lookup`).
4. **Extra exports** beyond the fixed list: `asOfFixtureChunks(mode)` (the validity table with placeholder ids, for the parent's oracle self-test, which has no database), `closeAsOfMatrix`, `runNoDateControl`, `runAsOfFailSafe` and the types `RunEvidence`, `StandDown`, `OracleViolation`, `ControlInput`, `ControlOutcome`, `PurityOptions`, `RecordedBackendCall`. None of the fixed names was renamed.
5. **Superseded reach** is read from the off/off cells of the cross (`harness.legsByCell`), not from extra runs. So it adds nothing to `cross_runs` and depends on the cross tests running first; `node:test` runs them in file order.

## For plan 09-34

Exports, as built (`tests/helpers/as-of-matrix.mts`):

- Constants: `AS_OF_MATRIX_MODE_ENV` (`'AS_OF_MATRIX_MODE'`), `AS_OF_MATRIX_DATES`, `AS_OF_LIST_FAMILIES`, `AS_OF_MATRIX_ROWS` (`base`, `bm25`, `variant`, `term`, `attr`, `binding`, `control`, `translations`, `exact_id`, `table`, `ref`, `all_on`).
- Functions: `listFamilyOf`, `periodRuleValid`, `asOfFixtureChunks`, `openAsOfMatrix({ mode })` (once per process), `closeAsOfMatrix`, `runAsOfPurityRows(harness, { rows, dates, effectiveDates, sourceRecheck, extraEnv, extraDeps })`, `runAsOfControl(harness, { row, scope, retrievalFilters, asOf, oracleDate })`, `runNoDateControl(harness, row)`, `runAsOfFailSafe(harness, { row, dates })`, `formatAsOfMatrixSummary`, `runModeChild({ self, mode, envName })`.
- Types: `FixtureChunk`, `AsOfMatrixRow`, `AsOfMatrixHarness` (`scope`, `bareScope`, `foreignScope`, `table`, `byLabel`, `report`, `legsByCell`), `AsOfPurityReport`, `RunEvidence`, `StandDown`.

A test file of its own adds the rows with its switch on. It needs its own child-per-mode wrapper (`runModeChild` with its own mode variable), `openAsOfMatrix({ mode })` in `before`, and these two lines:

```ts
for (const effectiveDates of [false, true]) for (const sourceRecheck of [false, true])
  await runAsOfPurityRows(harness, { effectiveDates, sourceRecheck, extraEnv: { <ITS_SWITCH>: '<on value>' } });
```

## Gates run (each prefixed with `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`, foreground)

| Command | Result |
|---|---|
| `npm ci --ignore-scripts` | ok |
| `node --import tsx --test --test-reporter=tap tests/rag-db/as-of-retrieval-matrix.test.mts` (Task 3 verify, with the pinned summary-line greps and `elapsed_s < 300`) | pass, 46 s |
| `node --import tsx --test tests/rag-db/as-of-legs.test.mts` (part one, regression guard) | pass 25, fail 0, skipped 1 (the same skip as on the base), 170 s |
| grep gate (no 0856 version function, the as-of check only as a recorded RPC path, no chat profile; eval profile present) | ok |
| domain-word scan of the two files through a scratch config (`check-identifier-domain-words.mjs --config`) | `ok: 2 file(s) scanned` |
| `node scripts/ci/check-rag-boundary.mjs` | ok, no boundary violations |
| `npm run typecheck:new` | `no Phase 1 type errors` |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `node scripts/check-config.mjs` | ok |
| the file-list gate of Task 3 (commits holding `(09-35)` touch only the two files outside `.planning/`; no uncommitted change under src, supabase, eval, scripts, .github, tests) | ok |
| acceptance greps (`runAsOfPurityRows`, `openAsOfMatrix`, `periodRuleValid`, `listFamilyOf`, `recordRpcArgs: true`, `as-of purity: row=`, `dense_domain_control:`, `domainControlLeg`, `setIngestDepsForTests`, `narrowing_filters`, `RAG_DISABLED_STAGES`, `foreignScope`; `cap-fixtures` 0; no static value import of app code) | ok |

Not run, as the plan says: the smoke tiers and the defaults-equal test (no product file, fixture or baseline changed); `check-language-literals` (it does not read these paths). **Frontend gate: SKIP**: no file of `scripts/config-ui/`, `src/components/` or `src/app/` changed.

## Left as found

`tests/rag-e2e/reference-unresolved.test.mts:218` (a stale 09-13 assertion, red on this base) was not edited and not copied.

## Commits

- `1e52787b` test(09-35): harness, oracle, row bm25, both modes (Task 1)
- `4f4d764e` test(09-35): child assertion message surfaced in the parent (harness fix, before the M2 and M3 runs)
- `8af30040` test(09-35): the other eleven rows and all eleven families (Task 2)
- `51086e1f` test(09-35): the full cross, second tenant, stand-down records, fail-safe (Task 3)
