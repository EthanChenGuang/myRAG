---
phase: 08-python-retrieval-service
plan: 23
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, switch, config-sync, config-ui, tdd]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-20 stage-4 tracer (POST /v1/retrieve, the signed retrieve token, callPythonRetrieve); 08-19 D-24 context-in-ts, D-35 stage-record-only, D-34 retrieve-only; 08-18 D-22 Lambda eu-west-1"
provides:
  - "RAG_RETRIEVAL_RUNTIME (ts|python, default ts) and RAG_RETRIEVE_TOKEN_SECRET (empty secret) in every config place"
  - "config.retrievalRuntime { requested, effective, reason } and retrievalRuntimeFor(config, profile) in src/lib/rag/config.ts"
  - "RETRIEVAL_RUNTIMES, RetrievalRuntime, RetrievalRuntimeReason, RetrievalRuntimeConfig, MIN_RETRIEVE_TOKEN_SECRET_LENGTH"
  - "RagEnvInput members RAG_RETRIEVAL_RUNTIME, RAG_RETRIEVE_TOKEN_SECRET, RAG_SIDECAR_URL, RAG_SIDECAR_SECRET, passed by readRagEnvInput"
  - "Config UI rows (generated): Retrieval runtime select, Retrieve token secret password row"
affects: [08-25, 08-26, 08-29]

tech-stack:
  added: []
  patterns:
    - "switch with needs: first unmet need in a fixed order names the reason; one [RAG Config] warning per reason per process"
    - "invalid value logged by length, never by text; memo key carries presence flags, never a secret or the URL"
    - "usable-secret rule restated in config.ts (boundary rule retrieve-token-mint) and held equal to the token module by a drift test"

key-files:
  created:
    - tests/rag/v2/retrieval-runtime-config.test.ts
  modified:
    - scripts/init-env.js
    - src/lib/env.ts
    - scripts/config-server.js
    - scripts/config-ui/index.html
    - scripts/rag/env-manifest.json
    - src/lib/rag/config-gate/rag-affecting.generated.json
    - config/rag/settings-classification.json
    - eval/config/rag-eval-env.json
    - eval/harness/eval-env.mts
    - README_RAG_PIPELINE.md
    - src/lib/rag/config.ts
    - src/lib/rag/deps.ts
    - tests/eval-env-pin.test.ts
    - tests/rag/config.test.ts
    - tests/rag/v2/params-hash.test.ts
    - tests/ui/config-rag-pipeline-panel.test.ts

key-decisions:
  - "Effective python needs, in this order: resolved RAG_PIPELINE=v2, sidecar URL (trimmed, trailing slashes removed), sidecar secret (trimmed), a usable token secret (32+ UTF-16 units, untrimmed, no lone surrogate); the first unmet need is the reason"
  - "An invalid runtime value falls back to ts with reason invalid_value and a warning carrying only the value's length"
  - "retrievalRuntimeFor returns python only for chat and embed; voice, media and eval stay on ts"
  - "The runtime settings are not inputs of the retrieval config hash (pinned off hash unchanged with python effective); 08-25 decides whether an effective python enters it"
  - "Manifest help names the needed rows by their page labels and groups (Impeccable copy finding)"

requirements-completed: []

duration: 70min
completed: 2026-12-06

commits: 4
plan_head_before: a95e2b8ac2be5ed69e6eef9a0ae25dd47e905251
plan_head_after: e6eb3662d1d5a7130ebac464a22982399992c948

actuals:
  tokens: 10400
  tasks: 3
  commits: 4
---

# Phase 8 Plan 23: RAG_RETRIEVAL_RUNTIME switch and retrieve token secret Summary

**`RAG_RETRIEVAL_RUNTIME=ts|python` (default `ts`) and `RAG_RETRIEVE_TOKEN_SECRET` are in every config place, read through `readRagEnvInput` and resolved into `config.retrievalRuntime` with one `[RAG Config]` warning naming the first unmet need; nothing consumes the value yet, and the default smoke gate has zero paired differences.**

Commit count note: `commits` is measured with `git rev-list --count a95e2b8ac..HEAD` before this SUMMARY commit. The per-plan ledger file could not be written into the shared git directory (the worktree isolation guard refused a write outside the worktree), so the base was taken from the branch start commit `a95e2b8ac` given in the brief.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | The config places | `ece6588b1` | init-env.js, env.ts, config-server.js (3 templates + short-secret list), env-manifest.json, rag-affecting.generated.json, settings-classification.json, eval-env.mts, rag-eval-env.json, README_RAG_PIPELINE.md (generated region), eval-env-pin.test.ts |
| 2 | Read and resolve the switch (RED) | `f0d48d427` | retrieval-runtime-config.test.ts, config.test.ts, params-hash.test.ts |
| 2 | Read and resolve the switch (GREEN) | `0f7fd9bfc` | src/lib/rag/config.ts, src/lib/rag/deps.ts |
| 3 | Config UI rows and design reviews | `e6eb3662d` | index.html (one token), config-rag-pipeline-panel.test.ts, env-manifest.json (help copy) |

## Behaviour

- Unset, empty, `ts` (any case or spacing): `{ requested: 'ts', effective: 'ts', reason: null }`, no warning; preconditions are not looked at.
- `python` with every need met: effective `python`. Otherwise effective `ts` with reason `pipeline_not_v2`, `sidecar_url_missing`, `sidecar_secret_missing` or `token_secret_unusable` (first unmet in that order) and one warning per reason per process.
- Any other value: `ts` with reason `invalid_value`; the warning carries `{ length }` only.
- The config keeps exactly `requested`, `effective`, `reason`; no secret, URL or length. The memo key carries the raw runtime value and three presence flags.
- No code outside `src/lib/rag/config.ts` reads `config.retrievalRuntime` or calls `retrievalRuntimeFor`. Chat, embed, voice and eval behave as before with any value of the switch. No existing default changed; the eval pin gained exactly `RAG_RETRIEVAL_RUNTIME: "ts"`.
- Counts: `check-config` 294 variables (was 292), `check-settings-classification` 242 RAG_* (was 240).

## TDD evidence

Task 1 RED (`tests/eval-env-pin.test.ts`, before the config places): `AssertionError: expected undefined to be 'ts'` on `pinned.RAG_RETRIEVAL_RUNTIME`.

Task 2 RED, after Task 1 and before any source change: 30 tests failed, every one with an `AssertionError` (no TypeError, no module-not-found). The read-through test shows the recorded 06.2 failure literally: the switch is in every config place and is not read.

```
FAIL  tests/rag/v2/retrieval-runtime-config.test.ts > RAG_RETRIEVAL_RUNTIME reaches the RAG config through the default deps (F-11, Pitfall 7) > set in the process environment, the runtime and its needs resolve to python
AssertionError: expected { RAG_PIPELINE: 'v2', …(91) } to match object { …(2) }
- Expected
+ Received
  {
-   "RAG_RETRIEVAL_RUNTIME": "python",
-   "RAG_RETRIEVE_TOKEN_SECRET": "<test value 't'.repeat(32)>",

FAIL  tests/rag/v2/retrieval-runtime-config.test.ts > ... > unset in the process environment, the input carries the env.ts default ts
AssertionError: expected undefined to be 'ts' // Object.is equality
```

GREEN: the four Task 2 files pass (428 tests). One test was corrected between RED and the commit: the invalid-value case `on` asserted that the log did not contain the substring `on`, which the fixed message ("Unsupported ... python") contains; it now asserts the exact message and data `{ length }`.

Task 3 RED: of the new describe only `index.html: the short-secret warning list names the retrieve token secret` failed (`AssertionError: expected '...' to contain 'RAG_RETRIEVE_TOKEN_SECRET'`); the generated rows passed before the edit, as planned.

## Gates run

| Gate | Result |
| ---- | ------ |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx vitest run` (full suite, in shards 1/4, 2/4, 3/4, 7/8, 8/8; shard 4/4 at once exceeded the 10-minute foreground limit) | all passed (1051 files; skips are pre-existing) |
| `npx vitest run` plan files: eval-env-pin, config, retrieval-runtime-config, params-hash, deps-env-input, env-template-groups, rag-pipeline-doc, `tests/ui` | passed |
| `node scripts/ci/check-rag-boundary.mjs` | ok, no violations |
| `node scripts/check-config.mjs` | ok: 294 variables |
| `node scripts/ci/check-language-literals.mjs` | ok |
| `node scripts/ci/check-settings-classification.mjs` | ok: 242 RAG_* |
| `node scripts/check-release-defaults.mjs` | ok: 19 defaults |
| `npx tsx eval/harness/eval-env.mts --check` | pinned env matches |
| `node scripts/rag/gen-pipeline-doc.mjs --check` | tables up to date |
| `node --test` check-config, check-settings-classification, check-rag-boundary, check-release-defaults node tests | 220/220 pass |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_settings_classification.py` | 34 passed |
| `jq` pin check (`RAG_RETRIEVAL_RUNTIME == "ts"`, no `RAG_RETRIEVE_TOKEN_` key) | true |
| Default smoke gate `npm run test-rag -- --out eval/out/smoke-08-23 --gates-report-only false_refusal_rate`; `jq -e '.paired.all_zero == true'` | gate PASS, absolute gate PASS, paired all zero |
| `git status --porcelain` on `src/lib/rag/v2/result.ts`, `config-hash.ts`, `v2/pipeline.ts`, `src/lib/rag/pipeline.ts`, `tenant/retrieve-token.ts`, `scripts/config-ui/rag-panels` | empty |
| `node scripts/ci/check-frontend-design-summary.mjs .planning/phases/08-python-retrieval-service` | PASS (1 UI plan summary checked of 21) |

## Design skills

| Skill | Outcome | Notes |
| ----- | ------- | ----- |
| frontend-design | n/a | No new interface: both rows are rendered by the existing generated RAG pipeline section (07-UI-SPEC 6.2.2 and 6.2.3 unchanged). |
| Impeccable | pass | Critiqued the two generated rows from `critique.md`, `polish.md` and `craft-floor.md` (copy, states, disabled hint, default line, secret row, zh/it page around `lang="en"` manifest text). Two copy findings fixed in `scripts/rag/env-manifest.json`: the runtime help now names the needed rows by their page labels and groups ("Sidecar URL and Sidecar secret (Sidecar group) and Retrieve token secret (Security group, at least 32 characters)") instead of generic nouns; the secret help uses one name for the target ("sidecar retrieval service"), echoes the row label ("Retrieval runtime is python") and says "set the same value on the sidecar" in active voice. Labels unchanged, so the `init-env.js` label comments and the README region stay as Task 1 left them. |
| web-design-guidelines | pass (all findings resolved) | Reviewed the changed line of `scripts/config-ui/index.html` (the `shortSecrets` list) and the toast it feeds against `references/command.md`. Findings: none. The toast's claim holds for this secret: the sidecar's `/v1/retrieve` answers 503 while its token secret is shorter than 32 characters. |

Human check (open operator item, not waited on): run `npm run config`, open http://localhost:3333, tab RAG Modes, section RAG pipeline settings. Retrieval shows "Retrieval runtime" with the env name, a select on `ts` disabled with "Used only when Retrieval pipeline is v2." while the pipeline is legacy, the help sentence and "Default: ts"; with the pipeline on v2 it is enabled and offers `ts` and `python`. Security shows "Retrieve token secret" as a password field with "Not set". Check wrapping of the help sentence at narrow widths and the zh and it pages around the English manifest text.

## Observations outside this plan

- The Sidecar group description in `scripts/config-ui/rag-panels/rag-pipeline.js` ("The Python service that parses documents and scores answers.", zh/it alike) does not mention retrieval now that the sidecar can serve it; that copy belongs to 07-UI-SPEC and is not written by this plan (candidate for 08-26).
- The `shortSecrets` toast in `index.html` joins names with " and " ("A and B and C" when several are short); pre-existing wording.
- The `init-env.js` help comment for the token secret says "Python retrieval service" while the manifest help now says "sidecar retrieval service"; Task 3 touches `init-env.js` only for a label change, so it was left as written.

## Deviations from Plan

None in scope. Process notes:
- The plan ledger file (`gsd-plan-head-before-08-23`) was refused by the worktree isolation guard because the git directory lies outside the worktree; the commit base was recorded from the branch start commit instead.
- Step 10 (`.env.local`) did not apply: no `.env.local` exists in the worktree.
- Not pushed, per the orchestrator's instruction (overrides the brief's push step).

## Deferred

- The hand-off, the `python_runtime` stage record, the result status and whether an effective `python` enters the retrieval config hash: plan 08-25.
- AGENTS.md lines and README prose for the switch: plan 08-26.
- Sidecar-side secret and host variables: plans 08-20 and 08-29.

## Known Stubs

None. `config.retrievalRuntime` and `retrievalRuntimeFor` are intentionally unconsumed until plan 08-25 (planned, D-24/D-34/D-35).

## Threat Flags

None beyond the plan's register: T-08-51 (one warning per reason, fixed order, read-through test, memo-key flags, disabled select) and T-08-52 (empty secret defaults, `RAG_RETRIEVE_TOKEN_` excluded from the pin, config keeps three fields only, invalid value logged by length, test asserts no secret or URL in config, warnings or log, short-secret warning prints name and length only) are mitigated as planned.

## Self-Check: PASSED

- FOUND: tests/rag/v2/retrieval-runtime-config.test.ts, src/lib/rag/config.ts (`export function retrievalRuntimeFor`), src/lib/rag/deps.ts (`RAG_RETRIEVAL_RUNTIME`), scripts/rag/env-manifest.json (`RAG_RETRIEVAL_RUNTIME`)
- FOUND commits on HEAD: ece6588b1, f0d48d427, 0f7fd9bfc, e6eb3662d
