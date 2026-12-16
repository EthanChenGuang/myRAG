---
phase: "9"
slug: "structure-time-reference-capabilities"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-04"
---

# Phase 9 — Validation Strategy

> Two parts. The sections without a suffix cover plan 09-01 (the chunking-profile retire and purge command, Phase 9 request 22; source `09-01-RESEARCH.md`, section "Validation Architecture") and are unchanged. The sections marked "plans 09-02 to 09-33" were added on 2026-12-06 with `09-PLAN-INDEX.md` and `09-GATES.md` (source `09-RESEARCH.md`, section "Validation Architecture"). Their task ids follow the task outline of the index; the per-plan passes keep them or correct them in the same commit as the plan. The rows of plan 09-01 are kept as they were. The sign-off at the end covers both parts and stays open until every plan of the phase has its `<automated>` verify.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` through `tsx` with PGlite for `tests/rag-db/*.test.mts`; vitest for `tests/**/*.test.ts` |
| **Config file** | `vitest.config.ts`; none for `node:test` |
| **Quick run command** | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts tests/rag-db/chunking-stale-purge.test.mts` |
| **Full suite command** | `node --import tsx --test tests/rag-db/*.test.mts` and `npx vitest run` |
| **Estimated runtime** | quick: about 120 seconds; full database tier: CI `pr-smoke`, 12 shards |

### Test Infrastructure, plans 09-02 to 09-33

| Property | Value |
|----------|-------|
| **Frameworks** | `node:test` through `tsx` with PGlite for `tests/rag-db/*.test.mts`, `tests/rag-e2e/*.test.mts` and `tests/*.test.mts`; vitest for `tests/**/*.test.ts`; pytest through `uv` for `eval/tests` and `rag-sidecar/tests`; the eval harness (`npm run test-rag`, `rag_eval.phase_compare`, `rag_eval.phase9_gate`); the self-test of the check helper, `python3 -I .planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/checks/test_phase9_checks.py` |
| **Config file** | `vitest.config.ts`; none for `node:test` |
| **Quick run, SQL plan** | `node --import tsx --test tests/rag-db/<new file> tests/rag-db/search-path-empty.test.mts tests/rag-db/definer-search-path-pglite.test.mts`, plus the `*grants*` files and `schema-equality`, in the foreground, both modes |
| **Quick run, app plan** | `npx vitest run <the test files added or changed and those that import a changed module>` and `npx next typegen && npx tsc --noEmit -p tsconfig.json` |
| **Quick run, switches plan (09-02)** | `node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && npx vitest run tests/ui/config-phase9-switches.test.ts tests/rag/v2/config-hash-phase9.test.ts tests/eval-env-pin.test.ts tests/rag/rag-pipeline-doc.test.ts`, then the full `npx vitest run` because `src/lib/env.ts` changed |
| **Quick run, contracts plan (09-03)** | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json`, and the sidecar pytest |
| **Quick run, fixture plan** | `npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --run-config eval/config/runs/<cap run>.json --out eval/out/<plan>` |
| **Quick run, readings plan (09-25)** | the scripts in fake mode, then the commands of `checks/phase9_checks.py` that `09-GATES.md` names for each record line |
| **Full suite** | `npx vitest run`; `node --import tsx --test tests/rag-db/*.test.mts` (CI only, 12 shards); `npm run test-rag -- --out eval/out/<P>` and `npm run test-rag -- --fixture-mode ingest --out eval/out/<P>-ingest`; `uv run --directory eval pytest -q`; CI `pr-smoke` |
| **Static checks, every plan** | `node scripts/check-config.mjs`, `node scripts/ci/check-settings-classification.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`; CI adds `check-migration-numbers`, `check-identifier-domain-words`, `check-zod-isolation`, `check-release-defaults` |
| **Measured runtimes** | from `scripts/ci/test-durations.json`: `schema-equality` 314 s, `defaults-equal-phase54` 269 s, `v2-two-tenant-matrix` 99 s, `phase33-two-tenant` 81 s, `search-path-empty` 50 s, `phase32-all-off` 47 s; `schema-migrations` 862 s is left to the merge train |

---

## Sampling Rate

- **After every task commit:** the quick run command for the files the task touched, plus `npx vitest run tests/rag/chunking`
- **After every plan wave:** the new test files, `tests/rag-db/chunking-activation.test.mts`, `chunking-cli.test.mts`, `rechunk.test.mts`, `schema-equality.test.mts`, `purge-store-coverage.test.mts`, `lexical-stats-triggers.test.mts`, `vector-sync-triggers.test.mts`, `live-profile-filter.test.mts`; then `node scripts/ci/check-migration-numbers.mjs` and `node scripts/ci/check-rag-boundary.mjs`
- **Before `/gsd-verify-work`:** `pr-smoke` green, `npx next typegen && npx tsc --noEmit -p tsconfig.json` with zero errors
- **Max feedback latency:** 180 seconds

### Sampling Rate, plans 09-02 to 09-33

- **After every task commit:** the quick run of the plan's area (under 180 seconds). `schema-equality` and the defaults-equal tests are per plan, not per commit.
- **After every plan:** the gates of the executor brief for the plan's area; both smoke tiers (`npm run test-rag` in `prechunked` and in `ingest` mode, `paired.all_zero == true`) for any plan that touches retrieval, ingestion or a golden file (rule G9-OFF-1).
- **After every wave merge:** the merge train's `pr-smoke`, which holds the full `tests/rag-db` suite.
- **Phase gate, before `/gsd-verify-work`:** `rag_eval.phase_compare` on `eval/config/phase9-comparison.json`, `rag_eval.phase9_gate evaluate`, `phase9_checks.py proof`, `pr-smoke` green, `npx next typegen && npx tsc --noEmit -p tsconfig.json` with zero errors.
- **Max feedback latency:** 180 seconds

---

## Per-Task Verification Map

The planner fills the Task ID column when plan 09-01 is written; the rows are the behaviours the plan must sample.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-01-T1, T2, T3, T5 | 01 | 1 | D-04 | T-09-01, T-09-03, T-09-09 | every new function is invoker, empty search_path, refused to anon and authenticated; a malformed tenant key or a key of the other mode raises 22023 and deletes nothing; the batch function's catalog settings hold `statement_timeout=120s`; the migration applies twice | integration | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts tests/rag-db/schema-equality.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T1, T3 | 01 | 1 | D-06 | T-09-02, T-09-05 | retire refuses `legacy`, the active profile, a profile of a running rollout, of an open rebuild run, and a held profile, with the hold set and released through `rag_chunking_set_hold` (Task 1); purge refuses a profile that is not retired (Task 3) | integration | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T3 | 01 | 1 | D-05 | T-09-01, T-09-02, T-09-04, T-09-08, T-09-12, T-09-14 | after a profile purge no row of the profile remains in any store for the tenant; serving rows, other profiles and other doc types are unchanged, other tenants are unchanged (multi-tenant only), and the ids missing equal the listed in-scope ids (both modes); outbox and lexical statistics are consistent; the dry call returns the tenant's scope centroid count and the apply leaves none; `rag_review_items`, `rag_answer_records` and `rag_injection_verdicts` are unchanged; a search whose chunking override names the purged profile returns legacy rows only | integration | `node --import tsx --test tests/rag-db/chunking-purge.test.mts tests/rag-db/purge-store-coverage.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T4 | 01 | 1 | D-02 (stale) | T-09-10 | only the default class is deleted; every other class and every current version is untouched; a history search returns the same ids before and after; after a retry of its job a purged failed version is still failed, cannot be published or written, and the queued context refuses it with `document_not_processing` | integration | `node --import tsx --test tests/rag-db/chunking-stale-purge.test.mts tests/rag-db/chunking-retire-cli.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T1, T2, T3, T4 | 01 | 1 | D-02, D-03 | T-09-06, T-09-07, T-09-09, T-09-14 | report first; without `--apply` exit 2 and no row changes; counts before and after; the effect lines on serving are printed in the report-only run and before the first batch, each only with a count above zero; a batch that timed out (57014) is reported and exits 1; refusal exit 3; no tenant key or text in output | integration + unit | `node --import tsx --test tests/rag-db/chunking-retire-cli.test.mts` and `npx vitest run tests/rag/chunking/cli-args.test.ts` | ❌ W0 | ⬜ pending |
| 09-01-T1, T2, T3, T4 | 01 | 1 | D-07 | T-09-01, T-09-03 | every SQL test file runs its whole body in both tenancy modes; an assertion about a second tenant runs in multi-tenant mode only (the fixture has no second tenant in single-tenant mode), is marked so in the plan, has a single-tenant counterpart, and cannot skip in multi-tenant mode | integration | the three new SQL test files | ❌ W0 | ⬜ pending |
| 09-01-T5 | 01 | 1 | D-08 | T-09-09 | the guide names the REINDEX and VACUUM steps, their order and their locks | doc test | `npx vitest run tests/rag/rag-pipeline-doc.test.ts` | ✅ (add a fragment) | ⬜ pending |
| 09-01-T5 | 01 | 1 | D-01 | T-09-06 | no deployment id, tenant key or domain term in new files | static | `node scripts/ci/check-language-literals.mjs` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Per-Task Verification Map, plans 09-02 to 09-33

One row per behaviour the phase must sample (source: `09-RESEARCH.md`, "Phase Requirements → Test Map"; plan and task ids from `09-PLAN-INDEX.md`, sections "Plans" and "Task outline"). "Threat Ref" is the plan's reserved range; the plan pass replaces it with the ids it uses. `<helper>` is `python3 -I .planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/checks/phase9_checks.py`. A file marked ❌ W0 does not exist yet and is created RED by the plan of its row. Every SQL plan also runs the catalog row at the end of the table.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-02-T1, T2, T3 | 02 | 1 | CAP-10 (D-19, D-42) | T-09-15 to T-09-22 | each of the five switches is in every config location, classified query-side, shown as a generated Config UI row; a hash key only at a non-default value; an unmet need logs one warning and turns the feature off; the exact run-config allow-list gains the five names and nothing else; no file under `scripts/config-ui/` changes | static + unit | `node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && npx vitest run tests/ui/config-phase9-switches.test.ts tests/eval-phase9-run-configs.test.ts tests/rag/v2/config-hash-phase9.test.ts tests/eval-env-pin.test.ts tests/rag/rag-pipeline-doc.test.ts && node --import tsx --test tests/rag-db/eval-v2-overlay.test.mts` | ❌ W0 (three new files); `eval-v2-overlay` ✅ (extend) | ⬜ pending |
| 09-03-T1, T3 | 03 | 1 | CAP-05, CAP-06, CAP-08 | T-09-23 to T-09-30 | the contracts regenerate with no diff; `as_of` is refused together with `versions`; an eval run request that carries `as_of` keeps the unrecognised-key 400 and is not run without the filter | static + unit + pytest | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json && npx vitest run tests/rag/eval-route-as-of.test.ts && uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q tests/test_phase9_contracts.py` | ❌ W0 | ⬜ pending |
| 09-03-T2, 09-20-T1, T2 | 03, 20 | 1, 3 | CAP-04 | T-09-23 to T-09-30, T-09-159 to T-09-166 | a manifest row with a validity key: refused `manifest_schema` while the switch is off (unconditionally until plan 09-20); on, validated, a bad row refused with a typed reason and nothing written; per-row snapshot; the snapshot field is generated optional with no default, so a default snapshot gains no key; dry-run counts | unit | `npx vitest run tests/rag/ingest/backfill-validity.test.ts tests/rag/ingest/settings-snapshot.test.ts` | ❌ W0 (the first) | ⬜ pending |
| 09-04-T1, T2 | 04 | 1 | CAP-10 (G9-OFF-2, G9-OFF-3) | T-09-31 to T-09-38 | eval, chat, embed, voice-rag, the configuration hash and an ingest of rows with the new fields equal the reference recorded on the base commit, in both deployment modes; the four off inputs keep their answers | e2e on PGlite | `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | ❌ W0 | ⬜ pending |
| 09-05-T1, T2 | 05 | 1 | CAP-10 (D-43) | T-09-39 to T-09-46 | a custom golden file loads the isolated fixture tenant in both fixture modes; the fixture tenant shares no row with the main tenant; the main set keeps paired differences zero | unit + database + eval | `npx vitest run tests/eval-cap-routing.test.ts && node --import tsx --test tests/rag-db/cap-fixture-tenant.test.mts && npm run test-rag -- --out eval/out/09-05 && jq -e '.paired.all_zero == true' eval/out/09-05/gate.json` | ❌ W0 | ⬜ pending |
| 09-06-T1, T2, T3 | 06 | 1 | CAP-06 | T-09-47 to T-09-54 | rule-set and alias functions: service role only, empty search path, tenant asserted, a key of the other mode refused, the actor enforced; the file applies twice | database | `node --import tsx --test tests/rag-db/reference-rules.test.mts tests/rag-db/reference-aliases.test.mts` | ❌ W0 | ⬜ pending |
| 09-07-T1, T2, T3 | 07 | 1 | CAP-07, CAP-10 (G9-X-3, G9-X-4) | T-09-55 to T-09-62 | the writer replaces a document's key rows, refuses a chunk of another document or tenant and touches no chunk row; cascade on purge and chunk deletion; every new store in the inventory; the readers FILTERED in the sentinel | database | `node --import tsx --test tests/rag-db/reference-keys-writer.test.mts tests/rag-db/phase9-purge.test.mts tests/rag-db/purge-store-coverage.test.mts tests/rag-db/access-catalog-sentinel.test.mts tests/rag-db/access-readiness.test.mts tests/rag-db/access-migrations-apply.test.mts && node scripts/ci/check-rag-boundary.mjs` | first two ❌ W0, the others ✅ (extend) | ⬜ pending |
| 09-08-T1, T2, T3 | 08 | 1 | CAP-06 | T-09-63 to T-09-70 | an unsafe pattern is refused with its finding codes at save; group and template rules; limits; markers not merged; the worker returns named groups only when asked and its message is unchanged without the option; a queued request can be aborted | unit | `npx vitest run tests/rag/references/validate.test.ts tests/rag/references/rules.test.ts tests/rag/references/worker-captures.test.ts && node scripts/ci/check-identifier-domain-words.mjs` | ❌ W0 | ⬜ pending |
| 09-09-T1, T2, T3 | 09 | 2 | CAP-06 | T-09-71 to T-09-78 | the routes answer 404 while the switch is off, are admin-only with the tenant resolved on the server, and never echo a pattern; the loader cache is per tenant; deleting an organization also deletes its reference rule set and aliases, and the path's answers and existing tests are unchanged | unit + database | `npx vitest run tests/rag/references/routes.test.ts tests/rag/references/load.test.ts tests/rag/references/aliases.test.ts tests/routes/organizations-delete-rule-data.test.ts && node --import tsx --test tests/rag-db/phase33-purge.test.mts` | ❌ W0 (the three new files); the last two ✅ (run unchanged) | ⬜ pending |
| 09-10-T1, T2 | 10 | 2 | CAP-08, CAP-09 | T-09-79 to T-09-86 | the lookup and the cited function return a unit's chunks for the current version and for a one-day range, in the effective profile, under access groups; every id the cited function returns is kept by the source recheck; refused to anon and authenticated | database | `node --import tsx --test tests/rag-db/reference-lookup.test.mts tests/rag-db/reference-cited.test.mts` | ❌ W0 | ⬜ pending |
| 09-11-T1, T2 | 11 | 3 | CAP-06 | T-09-87 to T-09-94 | import and export are report first (exit 2 without the apply flag), refuse an oversized file and an existing export path, and print counts only | unit | `npx vitest run tests/rag/references/transfer.test.ts` | ❌ W0 | ⬜ pending |
| 09-12-T1, T2 | 12 | 3 | CAP-07 | T-09-95 to T-09-102 | keys of a document from its section paths; free-text headings ignored; caps counted; with the switch off no key row is written | unit + e2e on PGlite | `npx vitest run tests/rag/references/build.test.ts && node --import tsx --test tests/rag-e2e/reference-keys-ingest.test.mts` | ❌ W0 | ⬜ pending |
| 09-13-T1, T2, T3 | 13 | 3 | CAP-08 (G9-C-1, G9-C-3) | T-09-103 to T-09-110 | two spellings resolve to one key; the hash block is built from the rows this caller may see; an unresolved reference leaves candidates, refusal and hash unchanged; a timeout is unresolved and degraded; no stage record while off | unit + e2e on PGlite | `npx vitest run tests/rag/references/resolve.test.ts tests/rag/v2/params-hash.test.ts && node --import tsx --test tests/rag-e2e/reference-unresolved.test.mts` | first and third ❌ W0, second ✅ (extend) | ⬜ pending |
| 09-14-T1, T2 | 14 | 4 | CAP-07 | T-09-111 to T-09-118 | the rebuild is report first (exit 2 without the apply flag, 64 for bad arguments), resumes, does nothing on a second run, calls no parser and no embedding, and changes no row of another tenant | database + CLI | `node --import tsx --test tests/rag-db/reference-rebuild.test.mts` | ❌ W0 | ⬜ pending |
| 09-15-T1, T2, T3 | 15 | 4 | CAP-08 (G9-C-2, G9-C-4) | T-09-119 to T-09-126 | leg-only hits carry no similarity and never change the refusal decision; the reserve; the stand-down rule; voice gets no leg; an external backend is routed to pgvector and marked degraded | unit | `npx vitest run tests/rag/v2/reference-leg.test.ts tests/rag/backend/request-fields.test.ts tests/rag/backend/lexical-params.test.ts` | first ❌ W0, the others ✅ (extend the second) | ⬜ pending |
| 09-16-T1, T2, T3 | 16 | 5 | CAP-09 (G9-C-5) | T-09-127 to T-09-134 | appended units are inside the budget, marked, after the retrieved blocks; retrieved blocks unchanged; appended blocks are never candidates or refusal evidence and pass the injection check; the marking is a fixed marker line (no registry notice; the language packs are unchanged); the eval trace's expansion part is filled; no stage record while off | unit | `npx vitest run tests/rag/v2/reference-expand.test.ts` | ❌ W0 | ⬜ pending |
| 09-17-T1, T2 | 17 | 1 | CAP-04 | T-09-135 to T-09-142 | the check accepts `import`; the setter stores it; `extracted` is kept out by `import` and `admin`; an admin write replaces an import; the setter keeps its security mode, messages and its 60 s timeout | database | `node --import tsx --test tests/rag-db/effective-dates-import.test.mts tests/rag-db/large-version-writer-timeout.test.mts` | first ❌ W0, second ✅ | ⬜ pending |
| 09-18-T1, T2, T3 | 18 | 2 | CAP-04 (G9-B-1) | T-09-143 to T-09-150 | dates, order and label are validated; a run with validity stores them on the document and every chunk with origin `import` and makes zero extraction calls, inline, queued and progressive; off, the field is not read | unit + e2e on PGlite | `npx vitest run tests/rag/ingest/import-validity.test.ts && node --import tsx --test tests/rag-e2e/import-validity.test.mts` | ❌ W0 | ⬜ pending |
| 09-19-T1, T2, T3 | 19 | 2 | CAP-05 (G9-B-4, G9-OFF-3) | T-09-151 to T-09-158 | the key is unknown while the switch is off; date rules; refused together with `versions`; embedded chat honours it only with both version switches, inside the widget's own tenant; voice never | unit | `npx vitest run tests/rag/query/filters-as-of.test.ts tests/rag/eval-route-as-of.test.ts` | first ❌ W0, second from plan 09-03 | ⬜ pending |
| 09-21-T1, T2 | 21 | 3 | CAP-04 | T-09-167 to T-09-174 | off, the form fields are not read; on, they are validated; a non-admin is refused; with `RAG_IMPORT_VALIDITY=true` requested under the legacy pipeline the fields are refused with 400 `validity_not_enabled`, never dropped | route | `npx vitest run tests/rag/routes/upload-validity.test.ts` | ❌ W0 | ⬜ pending |
| 09-22-T1, T2, T3 | 22 | 5 | CAP-05, CAP-10 (G9-B-2, G9-B-4) | T-09-175 to T-09-182 | every leg and list returns only the version valid on the asked date (zero wrong-version candidates), with a second tenant and a restricted group present; the check replaces the source recheck only under an as-of date; trace codes; the backend route is degraded | database + unit | `node --import tsx --test tests/rag-db/as-of-legs.test.mts tests/rag-db/embed-version-scope.test.mts && npx vitest run tests/rag/v2/search-as-of.test.ts` | first and third ❌ W0, second ✅ (extend) | ⬜ pending |
| 09-23-T1, T2 | 23 | 5 | CAP-04 | T-09-183 to T-09-190 | the command is report first (exit 2 without the apply flag) and writes through the setter one version a call; import validity is carried to a new version of unchanged bytes only behind the switch | CLI + database + e2e | `npx vitest run tests/rag/ingest/validity-cli.test.ts && node --import tsx --test tests/rag-db/validity-import.test.mts tests/rag-e2e/import-validity-carry.test.mts` | ❌ W0 | ⬜ pending |
| 09-24-T1, T2 | 24 | 6 | CAP-05 (G9-B-5) | T-09-191 to T-09-198 | one explicit date proposes an as-of date without a model call, computed once in the layer and applied by the search stage (one pipeline line); the caller's filter wins; an empty restricted search is retried once and recorded; nothing with the layer off or for voice | unit | `npx vitest run tests/rag/query/as-of-proposal.test.ts` | ❌ W0 | ⬜ pending |
| 09-25-T2 | 25 | 1 | CAP-01, CAP-02, CAP-03 | T-09-199 to T-09-206, T-09-SC | the scripts run end to end in fake mode with no network; no private file is tracked and no path outside the record directory changes; inputs equal their manifest; the pattern hashes are pushed before any count | script self-test + helper | `python3 -I .planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/checks/test_phase9_checks.py`, then `<helper> registered`, `target`, `export`, `inputs`, `patterns`, `ops-rows`, `no-text --base <the commit the branch started from>` | ✅ (the helper and its tests); the scripts ❌ W0 | ⬜ pending |
| 09-25-T2, T3 | 25 | 1 | CAP-01, CAP-02, CAP-03, CAP-05, CAP-08 | T-09-199 to T-09-206 | every outcome line is recomputed from the numbers file by its registered rule; spend equals the usage lines at the prices of the starting commit and stays under USD 2.00; every wait and stop has its answer | helper | `<helper> preflight --step S25-1`, `spend`, `reading-a`, `reading-b`, `reading-c`, `reading-p`, `exits eval/reports/phase-09-live/measurements.md` | ✅ | ⬜ pending |
| 09-26-T1, T2, T3 | 26 | 2 | CAP-10 | T-09-207 to T-09-214 | the gate module reads the registered numbers N9-6 to N9-8 from the gates file and fails a run that misses one; rule G9-C-3 compares each unresolved item with the same item of the keys-off run; the eight run configurations load; the latency budgets gain the three stage keys in chat and embed only | pytest + unit | `uv run --directory eval pytest -q tests/test_phase9_gate.py tests/test_latency_report.py && npx vitest run tests/eval-phase9-run-configs.test.ts` | first ❌ W0, second ✅ (extend), third from plan 09-02 | ⬜ pending |
| 09-27-T1, T2, T3 | 27 | 2 | CAP-10 (D-25) | T-09-215 to T-09-222 | the fixture documents and the tenant data hold invented neutral nouns only; no domain word, no language literal outside the registry | static | `node scripts/ci/check-language-literals.mjs && node scripts/ci/check-identifier-domain-words.mjs && npx vitest run tests/eval-cap-routing.test.ts` | ✅ (the checks); the files ❌ W0 | ⬜ pending |
| 09-28-T1, T2, T3 | 28 | 3 | CAP-10 | T-09-223 to T-09-230 | the fixture golden file validates against the contract and its manifest, in the registered composition | static | `uv run --directory eval python -m rag_eval.golden_set verify --golden eval/fixtures/cap/golden.jsonl --manifest eval/fixtures/cap/golden.manifest.json` | ❌ W0 | ⬜ pending |
| 09-29-T1, T2, T3 | 29 | 5 | CAP-10 | T-09-231 to T-09-238 | tenant data, validity and keys are seeded only in runs whose configuration turns the switch on; the document-key attribute is defined before the rule set and every version has its key before keys are built (ingest: `RAG_DOC_ATTRIBUTES` for the cap tenant's build only, the 09-14 rebuild finds nothing stale, unit keys equal the prechunked ones); the as-of key is stripped under a filter-off configuration and counted | unit + eval | `npx vitest run tests/eval-cap-seeding.test.ts && npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --run-config eval/config/runs/cap-all-on.json --out eval/out/09-29` | ❌ W0 | ⬜ pending |
| 09-30-T1, T2, T3 | 30 | 6 | CAP-10 (G9-X-2, G9-X-3, G9-X-4) | T-09-239 to T-09-246 | no rule set, alias, key or version of tenant B is returned, resolved or changed with tenant A's scope; an outsider of an access group gets no restricted unit, id or marker; every new function is refused to anon and authenticated | database | `node --import tsx --test tests/rag-db/phase9-two-tenant.test.mts tests/rag-db/access-catalog-sentinel.test.mts tests/rag-db/access-canary-matrix.test.mts tests/rag-db/v2-two-tenant-matrix.test.mts` | first ❌ W0, the others ✅ (extend) | ⬜ pending |
| 09-31-T1 | 31 | 7 | CAP-10 (G9-OFF) | T-09-247 to T-09-254 | off equals today on the complete tree: both smoke tiers with paired differences zero, the entry points, no new table holding a row | eval + e2e | `npm run test-rag -- --out eval/out/09-31 && jq -e '.paired.all_zero == true' eval/out/09-31/gate.json && npm run test-rag -- --fixture-mode ingest --out eval/out/09-31-ingest && jq -e '.paired.all_zero == true' eval/out/09-31-ingest/gate.json && node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts tests/rag-e2e/phase32-all-off.test.mts` | ✅ (the third from plan 09-04) | ⬜ pending |
| 09-31-T2, T3 | 31 | 7 | CAP-10 (G9-MAIN, G9-B, G9-C, G9-X) | T-09-247 to T-09-254 | the main set is unchanged with the switches on; every fixture gate holds; the proof record has one line a rule and every gating rule reads PASS | eval + helper | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase9-comparison.json --out eval/reports/phase-09 && uv run --directory eval python -m rag_eval.phase9_gate evaluate --spec eval/config/phase9-gates.json --reports eval/reports/phase-09 && <helper> proof` | from plan 09-26 | ⬜ pending |
| 09-32-T1, T2, T3 | 32 | 8 | CAP-04 to CAP-10 (D-33, D-46) | T-09-255 to T-09-262 | the guide and the pipeline document name every switch with its default, the commands, the migration re-run rules and the limits; no secret, tenant key or domain word | doc test | `npx vitest run tests/rag/agents-guide.test.ts tests/rag/rag-pipeline-doc.test.ts` | ✅ (extend) | ⬜ pending |
| 09-33-T1, T2, T3 | 33 | 9 | CAP-04 to CAP-09 (D-32) | T-09-263 to T-09-270 | every step carries the owner's line, every write run its report before the go and its write after it; the target is the legal pre-launch project; after the apply no new function lacks an empty search path or is executable by a client role | helper (the steps themselves are manual) | `<helper> owner-steps --record eval/reports/phase-09-live/live-verification.md --steps S33-1 S33-4 --writes W-33-1 W-33-2 W-33-3`, `<helper> line --record eval/reports/phase-09-live/live-verification.md --label 'functions without empty search_path' --equals 0`, `<helper> line --record eval/reports/phase-09-live/live-verification.md --label 'unexpected client-executable functions' --equals 0` | ❌ W0 (the record) | ⬜ pending |
| every SQL plan (09-06, 09-07, 09-10, 09-17, 09-22) | - | 1, 2, 5 | CAP-10 (D-26) | the plan's range | grants and search path of every new function; both deployment modes; the file applies twice; one number, one migration | database + static | `node --import tsx --test tests/rag-db/search-path-empty.test.mts tests/rag-db/definer-search-path-pglite.test.mts tests/rag-db/base-invoker-grants.test.mts tests/rag-db/purge-grants.test.mts tests/rag-db/schema-equality.test.mts && node scripts/ci/check-migration-numbers.mjs` | ✅ | ⬜ pending |
| every plan that touches retrieval, ingestion or a golden file | - | all | CAP-10 (G9-OFF-1) | the plan's range | off equals today: both smoke tiers with paired differences zero | eval | `npm run test-rag -- --out eval/out/<plan> && jq -e '.paired.all_zero == true' eval/out/<plan>/gate.json`, then the same with `--fixture-mode ingest` | ✅ | ⬜ pending |

---

## Wave 0 Requirements

- [ ] `npm ci --ignore-scripts` (a fresh checkout has no `node_modules`)
- [ ] `tests/rag-db/chunking-retire.test.mts` — D-04, D-06
- [ ] `tests/rag-db/chunking-purge.test.mts` — D-03, D-04, D-05, resumability, retrieval unchanged, the scope centroid count, the three stores that keep ids, the override fallback to legacy rows
- [ ] `tests/rag-db/chunking-stale-purge.test.mts` — the class rules, the job retry of a purged failed version
- [ ] `tests/rag-db/chunking-retire-cli.test.mts` — D-03 on the CLI, exit codes, output hygiene
- [ ] `tests/rag/chunking/cli-args.test.ts` — D-02
- [ ] seed helpers in `tests/helpers/chunking-profile-fixture.mts`

### Wave 0 Requirements, plans 09-02 to 09-33

Nothing is installed for the phase: every framework is in `package.json` and the two `pyproject.toml` files. An executor runs `npm ci --ignore-scripts` first; the planning container has no `node_modules`.

- [ ] `09-GATES.md`, `checks/phase9_checks.py`, `checks/test_phase9_checks.py` in the phase directory: written by the planning run (D-45; present, self-test green); met once the planning branch is pushed, which is before plan 09-25 starts (rule V9-1)
- [ ] The measurement scripts with their fake mode, copied to `eval-legal/phase-09/` on `ops/orchestrator-briefs` (plan 09-25, task 2)
- [ ] `tests/rag-e2e/phase9-defaults-probe.mts`, `tests/rag-e2e/defaults-equal-phase9.reference.json` (recorded at the base commit), `tests/rag-e2e/defaults-equal-phase9.test.mts` (plan 09-04)
- [ ] `tests/ui/config-phase9-switches.test.ts`, `tests/eval-phase9-run-configs.test.ts`, `tests/rag/v2/config-hash-phase9.test.ts` (plan 09-02)
- [ ] `tests/rag/ingest/backfill-validity.test.ts`, `tests/rag/eval-route-as-of.test.ts`, `rag-sidecar/tests/test_phase9_contracts.py` (plan 09-03)
- [ ] The fixture tenant wiring and its tracer run, before any fixture item is written: `eval/harness/cap-fixtures.mts`, `tests/eval-cap-routing.test.ts`, `tests/rag-db/cap-fixture-tenant.test.mts` (plan 09-05)
- [ ] `eval/config/phase9-comparison.json`, `eval/config/phase9-gates.json`, `eval/src/rag_eval/phase9_gate.py`, `eval/tests/test_phase9_gate.py`, `eval/config/runs/cap-*.json` (plan 09-26, wave 2, before any fixture run reads them)
- [ ] Every test file marked ❌ W0 in the map above: created RED (a failing assertion, not a failing import) by the plan of its row, in the first commit of the task that needs it

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Migration 1027 applied to a live database; `--apply` run on a live database; REINDEX and VACUUM | D-08, D-09 | irreversible and on a live system: the owner's steps behind the plan's checkpoint, with a backup note first | the plan's owner checkpoint |

### Manual-Only Verifications, plans 09-02 to 09-33

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live verification on the legal pre-launch project: the apply list (step S33-1), the tenant reference import (W-33-1), the key rebuild (W-33-2), the sidecar image (S33-4), validity on the stored versions (W-33-3) | CAP-04 to CAP-09 (D-21, D-22, D-32) | every step changes a hosted database or a deployed service: the owner starts each from a checkpoint with a backup note and a written estimate; no session starts one | plan 09-33, three `checkpoint:human-action` tasks; the estimates are in `09-PLAN-INDEX.md`, section "Owner checkpoints and paid steps"; afterwards `phase9_checks.py owner-steps` and the two catalog lines read `0` |
| The owner's go for the upload of the result files to the private bucket (step S25-2) | CAP-01 to CAP-03 (D-21, D-44) | a write to a hosted bucket | plan 09-25, task 3: the session lists the files and their sizes and stops; the record reads `upload: made (<n> files, owner go <UTC time>)` or `upload: not made (no owner go)`, checked by `phase9_checks.py line` |
| Verification of the three pinned scratch packages before they are installed outside the repository | CAP-01 to CAP-03 (D-48; `T-09-SC`) | a package legitimacy checkpoint is never approved by a session | plan 09-25, task 1, `checkpoint:human-verify`, blocking: the pins `numpy==2.2.6`, `tiktoken==0.9.0`, `snowballstemmer==2.2.0` are checked on pypi.org; the record reads `packages verified: <who>, <UTC time>` |
| The paid step S25-1 when the session's proxy holds no embedding key, the egress decision does not cover the use, or the estimate reaches USD 2.00 | CAP-01 to CAP-03 (D-21, D-45) | only the owner can give access or a higher cap | plan 09-25, task 3: the record reads `waiting for the owner: embedding access` or `waiting for the owner: A simulation above the cap`, later `answered: ...`; checked by `phase9_checks.py exits` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 180s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
