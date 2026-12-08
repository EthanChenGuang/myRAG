---
phase: 08-python-retrieval-service
plan: 10
subsystem: testing
tags: [boundary-checker, ci, pytest, python-sidecar, retrieve-token]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-07 owner choice body-hash (2026-12-02), no claim change; 08-04 retrieval/rpc_client.py and retrieval/eval_app.py"
provides:
  - "checker rules retrieve-endpoint, retrieve-token-mint, retrieve-token-secret, python-retrieval-rpc"
  - "per-rule roots and extensions members in the checker walker (a rule with its own tree scans only that tree, raw text)"
  - "fixed names bound for stage 4: src/lib/rag/v2/python-runtime-client.ts, RAG_RETRIEVE_TOKEN_SECRET, src/lib/rag/tenant/retrieve-token.ts"
  - "rag-sidecar/tests/test_retrieval_boundary.py: scan_retrieval_boundary, RPC_CLIENTS, HMAC_MODULES, EVAL_APP_MODULE"
affects: [08-09, 08-11, stage-4 python-runtime-client, stage-4 env sync]

actuals:
  tokens: 5560      # chars/4 over the realized diff (22238 chars); chars/4 over the three whole changed files is 29225
  tasks: 2
  commits: 2
plan_head_before: ebbe09f8883bcd69662b54b5ab9f6b89acaf2c33
plan_head_after: 9e0bb37b
commits: 2

tech-stack:
  added: []
  patterns:
    - "A checker rule may declare `roots` and `extensions`; it then runs only over that tree and no global rule sees those files"
    - "Python files are read as written (stripComments is JS syntax), in the checker and in the pytest twin"

key-files:
  created:
    - rag-sidecar/tests/test_retrieval_boundary.py
  modified:
    - scripts/ci/check-rag-boundary.mjs
    - scripts/tests/check-rag-boundary.node-test.mjs

key-decisions:
  - "retrieve-endpoint matches /v1/retrieve not followed by a word character or '-', so the eval worker path /v1/eval/retrieve-core and look-alikes pass; it is enforced on allow-listed paths except tests/, eval/harness/ and scripts/tests/ (the self-test fixture dir, as langchain-import does)"
  - "retrieve-token-mint also reports a dynamic import or require of the token module itself (not only destructuring of mintRetrieveToken), and a namespace import of it"
  - "retrieve-token-secret homes: token module, client module, src/lib/env.ts, src/lib/rag/config.ts, src/lib/rag/deps.ts, scripts/init-env.js, scripts/config-server.js, scripts/check-config.mjs, scripts/config-ui/, eval/harness/eval-env.mts; enforced in eval/harness/ and scripts/rag/reprocess-documents.js, not in tests/ or scripts/tests/; the checker file itself is exempt (it holds the regex), as scope-gate-reach does"
  - "python-retrieval-rpc matches the PostgREST prefix /rest/v1/ (wider than /rest/v1/rpc/), the pytest twin uses the same prefix"
  - "The pytest hmac rule also counts compare_digest, so secrets.compare_digest cannot stand in for hmac outside token.py; the eval worker rule matches `eval_app` with a trailing word boundary, so create_eval_app references count too"

patterns-established:
  - "Per-rule scan tree: `roots: [...]`, `extensions: new Set([...])` on a RULES entry; scannedFileCount() reports both passes"

requirements-completed: [PYR-02]

coverage:
  - id: D1
    description: "Four checker rules with positive and negative fixture tests; the real tree passes"
    requirement: PYR-02
    verification:
      - kind: unit
        ref: "node --test scripts/tests/check-rag-boundary.node-test.mjs"
        status: pass
      - kind: other
        ref: "node scripts/ci/check-rag-boundary.mjs"
        status: pass
  - id: D2
    description: "Python-side twin: RPC path, hmac, eval worker reference and env reads, each proven on a copied tree"
    requirement: PYR-02
    verification:
      - kind: unit
        ref: "uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_boundary.py tests/test_ingest_boundary.py"
        status: pass

duration: 4min
completed: 2026-12-02
---

# Phase 8 Plan 10: Python retrieval boundary rules Summary

**Four boundary-checker rules plus a pytest twin pin the Python retrieval path to one caller module, one minting module and one set of secret homes. On the Python side, the database is reachable only through the two RPC client modules. Python files are scanned through a new per-rule scan tree, so no JS rule ever reads them.**

## Performance

- Started: 2026-12-02T19:53:09Z
- Completed: 2026-12-02T19:57Z
- Tasks: 2
- Files: 3 (1 created, 2 modified)

## Accomplishments

- `scripts/ci/check-rag-boundary.mjs` has four new rules:
  - `retrieve-endpoint`: the retrieve endpoint path appears only in `src/lib/rag/v2/python-runtime-client.ts`.
  - `retrieve-token-mint`: `mintRetrieveToken` is imported only inside `src/lib/rag/tenant/` and by that client module.
  - `retrieve-token-secret`: the name `RAG_RETRIEVE_TOKEN_SECRET` appears only in its listed homes.
  - `python-retrieval-rpc`: under `rag-sidecar/src/rag_sidecar/`, `/rest/v1/` appears only in `ingest/ledger_client.py` and `retrieval/rpc_client.py`.
- The walker accepts per-rule `roots` and `extensions`. Rules without them behave exactly as before. `SCAN_EXTENSIONS` still has no `.py`, and no existing allow-list was widened.
- Ten new node fixture tests (93 tests in total, all pass). Each rule has a positive and a negative test. Further tests cover the scan-tree shape and the real tree for the four ids. A test also proves that Python files holding text that matches JS rules are reported by no JS rule.
- `rag-sidecar/tests/test_retrieval_boundary.py` checks four rules:
  - The RPC path appears only in the two client modules.
  - Under `retrieval/`, `hmac` is used only in `token.py`.
  - No other module references the eval worker.
  - No module under `retrieval/` reads the environment.
- The pytest file has one real-tree test, five planted-violation tests (env read checked through both `os.environ` and `os.getenv`), a test that lets `token.py` use `hmac`, and an allow-list test.

## Task Commits

1. **Task 1: four rules in the boundary checker** - `703d62c5` (feat). The RED run first showed 6 failing tests out of 93; after the rules were added, all 93 pass.
2. **Task 2: the same boundaries as a pytest** - `9e0bb37b` (test)

## Files Created/Modified

- `scripts/ci/check-rag-boundary.mjs`: constants, four `RULES` entries, per-rule scan trees, `scannedFileCount()`.
- `scripts/tests/check-rag-boundary.node-test.mjs`: four ids added to the id list, ten tests.
- `rag-sidecar/tests/test_retrieval_boundary.py`: new.

## Decisions Made

See the `key-decisions` list in the frontmatter. The main points:
- The self-test directory `scripts/tests/` stays exempt from the two rules that are enforced on allow-listed paths. This follows the existing `langchain-import` precedent, because that directory holds the rule fixtures as literals.
- The checker file is exempt from `retrieve-token-secret`, because it holds the pattern. `scope-gate-reach` already does the same.

## Deviations from Plan

None. The plan was executed as written. The additions below are all stricter than the plan and loosen no rule:
- `retrieve-token-mint` also reports a dynamic import or require of the token module.
- The pytest hmac rule also counts `compare_digest`.
- `retrieve-token-secret` homes include `scripts/check-config.mjs` and `scripts/config-ui/`, which are config scripts under the plan's "config scripts" wording.

## Issues Encountered

- The ledger base `ebbe09f8` counts only this plan's two commits, because 08-08 had not committed when this summary was written. If 08-08 commits in between, `rev-list` from the base will also count its commits. This plan's own commits are `703d62c5` and `9e0bb37b`.
- Running `ruff format --check` on the new pytest file reports line wrapping. The existing sidecar tests (`test_ingest_boundary.py`, `test_retrieval_wire.py`) report the same, so the format check is not enforced in this repository. `ruff check` passes.

## Verification

- `node scripts/ci/check-rag-boundary.mjs`: ok, 3173 files scanned (3027 JS/TS plus the Python tree), 0 violations.
- `node --test scripts/tests/check-rag-boundary.node-test.mjs`: 93 tests, 93 pass, 0 fail (83 before this plan).
- `npx vitest run tests/rag/approval-gate-boundary.test.ts tests/scripts/check-rag-boundary-terminology.test.ts` (the other importers of the checker): 2 files, 15 tests pass.
- `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_boundary.py tests/test_ingest_boundary.py`: 11 passed. With `tests/test_ingest_package_lazy.py` added: 14 passed.

## Next Phase Readiness

- Stage 4 must create the client exactly at `src/lib/rag/v2/python-runtime-client.ts` and the secret exactly as `RAG_RETRIEVE_TOKEN_SECRET`. The secret may appear only in the listed homes. If stage 4 needs another place (for example a new config-server helper file), it must add that file to `RETRIEVE_TOKEN_SECRET_HOMES` with a reason.
- 08-09's `retrieval/token.py` may use `hmac`. It must not read the environment, which matches 08-09's own prohibition.

## Self-Check: PASSED

- FOUND: rag-sidecar/tests/test_retrieval_boundary.py, scripts/ci/check-rag-boundary.mjs, scripts/tests/check-rag-boundary.node-test.mjs
- FOUND: 703d62c5, 9e0bb37b (ancestors of HEAD)
