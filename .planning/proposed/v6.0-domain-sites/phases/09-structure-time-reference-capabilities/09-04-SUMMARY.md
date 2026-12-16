# Plan 09-04 summary: Phase 9 off reference and defaults-equal test (CAP-10)

Closed 2026-12-07 on branch `exec/09-04`; code commit `a10c72985`. The plan is complete: three test files, no product file, no migration, no paid call, no hosted project. Requirement: **CAP-10** (rules G9-OFF-2, G9-OFF-3, G9-OFF-4 and G9-OFF-5; D-19, D-28, D-40).

## What was built

| File | What it holds |
|------|---------------|
| `tests/rag-e2e/phase9-defaults-probe.mts` | Commands `leg`, `upload`, `observe`, `record`, `verify-reference`. Exports `ENVIRONMENTS`, `MODES`, `ENTRY_POINTS`, `OFF_INPUT_KINDS`, `PHASE_MARKERS`, `phaseMarkersIn`, `phaseMarkersInCommit`, `inputHashes`, `canonical`, `runLeg`, `runLegChild`, `runUploadChild`, `runObserveChild`, `observeLeg`, `sideChannelCounts`, `record`, `verifyReference`, `ProbeRefusal` and the `Probe*` types. Imports only modules of the base commit. |
| `tests/rag-e2e/defaults-equal-phase9.reference.json` | `schema_version` 1, `recorded_at_commit`, `inputs`, `legs` (each with `entries`, `off_inputs`, `manifest`, `retrieval_config_hash`), `upload_legs`. Ids, scores, codes, booleans, counts and sha256 hashes only; every string is at most 128 characters. |
| `tests/rag-e2e/defaults-equal-phase9.test.mts` | `PHASE9_SWITCHES` (the five switches, each deleted from `process.env`), `LATER_PIN_ADDITIONS` (empty), `legDifferences`, `uploadDifferences`, `PHASE9_RECORD_REFERENCE`, 17 tests. |

## How the reference was recorded

- Commit: **`8609f6dcc4686e2db7ec4d3b213e229fde0540e6`**, the tip of `plan/phase-09`, which already contains main `789f50a2` and this planning run. It holds no phase marker; `verify-reference` checks this with `git ls-tree` and `git show`.
- Procedure: `git worktree add --detach <scratchpad>/wt-base 8609f6dc`, then the probe file is copied in and `node_modules` symlinked to the checkout's. In the worktree: `node --import tsx tests/rag-e2e/phase9-defaults-probe.mts record --out <scratchpad>/defaults-equal-phase9.reference.json` (2 min 59 s). The file is then copied into the branch, `verify-reference` runs on it, and the worktree is removed (`git worktree remove --force`).
- It was recorded twice, the second time with the final probe after a lint fix that changed no output. The two files are **byte-identical** (`cmp`), so the probe is deterministic.

## Input hashes

| Input | sha256 |
|-------|--------|
| `eval/fixtures/golden.jsonl` | `d49a43cc291670f8fab704a047694c59810a8c962a0491ba771527aa43ba8eb8` |
| `eval/fixtures/corpus/` (sorted path and sha256 pairs) | `e2c89c7de47adc52715b8e77e31551b187ed918ea523b93ecd3738b8131b89f9` |
| `eval/config/runs/v2-default.json` | `d6e8df8e439cfedf01228d9b043be7f7fb856698bb506285d7543accb62c4948` |

## Legs

The item list is, per language (zh, en, it), the first `general` and the first `no_answer` item of the main tenant: six items.

| Leg | Entries | Retrieval config hash (chat profile) | Manifest |
|-----|---------|-------------------------------------|----------|
| default / single-tenant | 26 (eval 6, chat 7, embed 7, voice_rag 6; chat and embed include `en-general-001#as_of`) | `e89787fe145e…` | reasons `manifest_schema` ×4, yielded 1 |
| default / multi-tenant | 26 | `e89787fe145e…` | reasons `manifest_schema` ×4, yielded 1 |
| v2-default / single-tenant | 24 (6 per entry point) | `72d34d79b484…` | not run (default environment only) |
| v2-default / multi-tenant | 24 | `72d34d79b484…` | not run |

Upload legs (one per mode; legacy and unified; file A carries `effective_from=2024-01-01`, `effective_to=2024-12-31`, `version_label=edition two`, file B none):

| Pipeline | A | B |
|----------|---|---|
| legacy | 503 `cloud_parsing_disabled`, no stored row | 503 `cloud_parsing_disabled`, no stored row |
| unified | 200, document `ready`, validity fields null, origin null | 200, document `ready`, validity fields null, origin null |

Both modes answered the same. Side channel after each pipeline: all five counts are 0.

## What the base commit answered to each off input (rule G9-OFF-3)

| Off input | default (legacy pipeline) | v2-default |
|-----------|---------------------------|------------|
| chat body with `retrievalFilters.asOf` | 200; handled as today (filter not read), retrieval ran; entry `en-general-001#as_of` | 400 `Invalid request data`, detail names the key, never started; body sha256 `5bbe0d93…` |
| embed body with `retrievalFilters.asOf` | 200; handled as today, retrieval ran; entry `en-general-001#as_of` | 400 `Invalid request data`, detail names the key, never started; same body sha256 as chat |
| eval run `retrieval_filters.as_of` | 400 `Invalid request data`, detail names the key, never started | same |
| eval run `as_of` + `versions: all` | 400 `Invalid request data`, detail names the key, never started | same |
| manifest rows with a validity key | `manifest_schema` for each of the four rows; the plain row is yielded | (default only) |
| upload with the three form fields | handled as the upload without them, in both pipelines and both modes | (default only) |

## Gates

| Gate | Result |
|------|--------|
| `node --import tsx tests/rag-e2e/phase9-defaults-probe.mts verify-reference tests/rag-e2e/defaults-equal-phase9.reference.json` | exit 0 (`reference ok`) |
| `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` at `a10c72985` | 17 tests: 17 pass, 0 fail, 0 skipped; **4 min 3 s** (an earlier run before the lint fix: 17/17 in 3 min 58 s) |
| Negative control: `PHASE9_RECORD_REFERENCE=1` on the record test | fails as designed (`tree_has_phase_changes: the reference is recorded only in a worktree of the phase base, never at HEAD`) |
| In-test negative controls | changed chunk id, changed leg hash, added `reference_resolve` stage, changed off-input field, changed manifest count, changed upload status, side-channel row: each reported by name |
| Recorded commit check (`merge-base --is-ancestor`, no test file in its tree) | passed |
| `npm run typecheck:new` | no Phase 1 type errors; 0 legacy diagnostics |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, 0 `error TS` lines |
| `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification` | all exit 0 |
| `git diff --quiet $(git merge-base HEAD origin/main) HEAD -- src supabase scripts config eval rag-sidecar` | passed: only the three test files differ from the base |
| eslint on the two `.mts` files | 0 errors, 14 warnings (unused callback parameters, the same kind the Phase 5.4 analog has) |

No DB test was run: the plan touches no table. No full suite (per the brief).

## Deviations from the plan

1. **Tasks 1 and 2 built together.** The full probe was written first and recorded once, then again with byte-identical output. The intermediate Task 1 reference would have been overwritten by Task 2's recording, so it was not made, and everything landed in one commit. Every Task 1 and Task 2 acceptance criterion holds at `a10c72985`.
2. **The upload record has two more fields than the plan names.** It adds the answer's `error` word, so the legacy comparison is not only a status code, and `side_channel`, the rule G9-OFF-4 counts after each pipeline's uploads: inline ingests are covered as well as the default leg. Both are in the reference and both are compared.
3. **The `#as_of` entry is recorded for any answer that was not refused,** not only for a streamed one. The embed route answers JSON, not an event stream, so the shape rule of planner decision 5 needed this to cover embed.
4. **The legacy upload stops before the writer.** With `RAG_PARSER_ALLOW_CLOUD=false`, as in the analog `upload-approval-paths.test.mts`, the legacy route answers 503 `cloud_parsing_disabled` and stores no row. For the legacy pipeline the comparison therefore covers the route's answer, which A and B share; the stored-row comparison comes from the unified pipeline.
5. **The pin test does not require all five switches in the eval pin.** Plan 09-02 adds them. It checks that every name added since the recorded commit is a switch at its default or a later pin addition, and that none of the five is in the base's pin.

## Deferred

- Plan 09-31 should also run `defaults-equal-phase54` and `defaults-equal-phase53` (rule G9-OFF-2, "with only the new pins added"). This plan did not change them and did not run them.
- Container-only, not in the repository: a mistyped smoke run may have left two empty log files, `/up-multi.log` and `/obs-s.log`, at the filesystem root of this cloud container. The safety check blocked their removal. They disappear with the container.

## Owner items

None. The plan is autonomous and has no paid or owner-only step.

Planned on Opus (Fable at limit); executed on Opus.
