---
phase: 08-python-retrieval-service
plan: 22b
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, rerank, boundary, owner-checkpoint, tdd]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-22 rank plan, run_rank, rank.json vectors and runners"
provides:
  - "Boundary (both checkers): exactly two HTTP modules under retrieval/ (rpc_client.py, rerank_client.py); vendor rerank path only in rerank_client.py; rerank_client.py names no database client, header or URL"
  - "rag_sidecar/retrieval/rerank.py: rerank_text, json_stringify, cohere_body, voyage_body, parse_js_json, parse_cohere_reply, parse_voyage_reply, complete_scores, ordered_indexes, RerankReplyError"
  - "rag_sidecar/retrieval/rerank_client.py: resolve_base_url, RerankClients (status, post, aclose), RerankTransportError"
  - "settings.py: cohere_api_key, voyage_api_key, cohere_base_url, voyage_base_url"
  - "rank.ts exports sortedByScore; rank.json adds rerank_text, rerank_body, rerank_reply, complete_scores, rerank_order"
affects: [08-22c, 08-24, 08-26, 08-29]

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/rerank.py
    - rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py
  modified:
    - rag-sidecar/src/rag_sidecar/settings.py
    - rag-sidecar/tests/test_retrieval_boundary.py
    - rag-sidecar/tests/test_retrieval_rank.py
    - scripts/ci/check-rag-boundary.mjs
    - scripts/tests/check-rag-boundary.node-test.mjs
    - tests/fixtures/python-parity/rank.json
    - tests/rag/v2/python-parity-rank.test.ts
    - src/lib/rag/v2/stages/rank.ts

key-decisions:
  - "Owner answer 08-22b Task 3 (typed in the executor session, 2026-12-06): rerank-client-module; the sidecar may send query and candidate text to Cohere/Voyage; the four accepted differences are accepted"

completed: 2026-12-06
---

# 08-22b Summary: the rerank HTTP boundary and the pure rerank port

Run inline by the parent session (owner quota rule: no sub-agents). Planned on Opus (Fable rate-limited; owner-approved).

## Task 3: owner checkpoint
The question was shown to the owner in this executor session. The owner answered there on 2026-12-06: 「1a；2 可以；3 接受」. It is recorded in `08-CONTEXT.md` as the fixed-form line `- **2026-12-06, 08-22b Task 3 (typed in the executor session):** ... Decision: rerank-client-module (owner)`. The precondition grep prints 1. No orchestrator relay or pre-authorization was used.

## Task 4: boundary rule and the pure rerank port (TDD)
- **RED `87cd1602`** (assertion failures only):
  - The boundary plant tests fail on the old lists: node `# fail 2` (the two new 08-22b tests); pytest `8 failed`. Examples: `test_allow_lists_are_the_declared_modules`, `test_rerank_client_may_import_httpx_and_name_the_vendor_paths`, the three vendor-path plants, the three database-name plants.
  - The rerank vectors were recorded from the TS adapters (149 TS cases pass after recording).
  - Python against name-only placeholders: `49 failed`, of which 39 are `AssertionError` and one is `AttributeError` (`load_settings` had no rerank fields yet).
- **GREEN `58215a20`:**
  - **Boundary, both checkers:**
    - `HTTP_CLIENT_MODULES` / `PYTHON_RETRIEVAL_HTTP_MODULES` = `rpc_client.py` + `rerank_client.py`.
    - The path-segment rule still exempts `rpc_client.py` only.
    - New rules: a vendor rerank path `/(?:v2/)?rerank\b` under `retrieval/` is reported outside `rerank_client.py`, and `rerank_client.py` is reported if it names `rpc_client`, `supabase_headers` or `supabase_url`.
    - Docstrings and comments now state the two modules and the limits.
    - Guard evidence: the new rules first flagged my own docstrings (a TS path containing `/rerank/`, and the word `rpc_client`). I reworded both.
  - **`rerank.py`** (pure: no HTTP import, no environment read, no log):
    - JS `iu` legacy-prefix regex (JS whitespace set, ASCII digits, a dot that excludes the line terminators), with prefix length in code points.
    - `json_stringify` writes lone surrogates as lowercase `\uXXXX`.
    - Cohere and Voyage bodies byte-equal to TS `JSON.stringify`.
    - `Response.json` semantics (BOM dropped, no NaN/Infinity token).
    - The zod reply schemas with JS number rules (an integral float index is accepted, a boolean is never a number, a present optional member must not be null).
    - The Voyage SDK-shape refusal, `completeScores`, and the `sortedByScore` order.
  - **`rerank_client.py`:**
    - Base URLs come only from settings: https, with http allowed only for 127.0.0.1/localhost. Voyage must end with `/v1`; userinfo is refused. Defaults match TS.
    - `status` returns `ready`, `rerank_key_missing` or `rerank_unconfigured`.
    - `post` uses `follow_redirects=False` and timeouts of connect 10 s / read 30 s.
    - One `RerankTransportError` that carries no text; no log; `repr` shows providers and readiness only.
  - **`settings.py`** reads `COHERE_API_KEY`, `VOYAGE_API_KEY`, `COHERE_BASE_URL` and `VOYAGE_BASE_URL`; empty reads as unset.
  - Nothing is wired yet (08-22c).

## Shared vectors added to rank.json (all `expected` recorded by TS)
- `rerank_text` 12 cases:
  - JS whitespace `　`, ` `, `﻿`, ` ` stripped; `\x1c` and `\x85` not stripped.
  - Fullwidth digits not stripped; a newline in the document name not stripped; the Kelvin sign stripped.
  - An astral character in the section path: prefix length 8 code points.
- `rerank_body` 6 cases: Cohere with and without spans, Voyage, escapes (quotes, backslash, control characters, `\u007f`, ` `, emoji, Chinese, Italian), and a lone surrogate. The lone surrogate is written as the input token `<U+D800>` because `jq` refuses a lone surrogate escape; both runners expand it.
- `rerank_reply` 27 cases: the Cohere and Voyage fake-edge shapes, every index and score edge listed in the plan, `meta: null`, `NaN`/`1e400`, the SDK shape, `object`/`model` null, the usage variants, a BOM, and a 503.
- `complete_scores` 6 cases; `rerank_order` 4 cases (ties, `-0` vs `0`, missing rows sort last).

## Gates
- `pytest tests/test_retrieval_boundary.py tests/test_retrieval_rank.py tests/test_boot.py tests/test_health.py`: 287 passed.
- Full rag-sidecar pytest: 4216 passed, 13 skipped.
- `node --test scripts/tests/check-rag-boundary.node-test.mjs`: 101 pass, 0 fail. `node scripts/ci/check-rag-boundary.mjs`: ok (3211 files).
- `npx vitest run tests/rag/v2/python-parity-rank.test.ts tests/rag/rerank`: 9 files, 233 passed.
- `jq` on the five new sections: true (non-empty, no null `expected`).
- `check-language-literals` ok; `typegen` + `tsc` 0 errors; `typecheck:new` clean; `check-config` 294; `check-settings-classification` 242; `gen:schemas` no diff.
- Acceptance: the owner-line grep prints 1; `rerank_client.py` is named in both checkers; `COHERE_API_KEY` is in `settings.py`; the vendor-path grep outside `rerank_client.py` is 0.
- ruff: clean on the new modules and the test file. The 3 findings in `settings.py` already existed at HEAD.

## Deviations
1. **Lone surrogate input as a token.** The vector file must stay readable by the plan's own `jq` verify, so the lone surrogate input is the token `<U+D800>`, which both runners expand. The expected body still carries JavaScript's `\ud800` escape.
2. **Placeholders added to the boundary test.** In RED, the pytest twin got placeholder constants (`PATH_SEGMENT_EXEMPT_MODULES`, `VENDOR_RERANK_MODULES` as empty sets), so its RED failures are assertions, not `NameError`.
3. **A post to an unready provider.** `post` to a provider that is not `ready` raises `RerankTransportError`. The plan does not say how 08-22c's caller checks `status` first; this is a defensive choice.

## Accepted differences (owner, 2026-12-06)
Python does not follow vendor redirects. Vendor usage with more than 64 entries, or keys longer than 256 characters, is not carried (enforced in 08-22c's contract). A non-finite span score or usage value fails the Python stage. A `resolveReranker` error is declined before search.

## Next
08-22c (hosted rerank end to end), then 08-24 and 08-25.
