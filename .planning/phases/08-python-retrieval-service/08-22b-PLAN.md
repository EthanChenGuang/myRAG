---
phase: 08-python-retrieval-service
plan: 22b
type: execute
wave: 18
depends_on: ["08-22"]
files_modified:
  - .planning/phases/08-python-retrieval-service/08-CONTEXT.md
  - rag-sidecar/tests/test_retrieval_boundary.py
  - scripts/ci/check-rag-boundary.mjs
  - scripts/tests/check-rag-boundary.node-test.mjs
  - rag-sidecar/src/rag_sidecar/retrieval/rerank.py
  - rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py
  - rag-sidecar/src/rag_sidecar/settings.py
  - rag-sidecar/tests/test_retrieval_rank.py
  - tests/fixtures/python-parity/rank.json
  - tests/rag/v2/python-parity-rank.test.ts
  - src/lib/rag/v2/stages/rank.ts
autonomous: false
requirements: [PYR-04]

estimate:
  tokens: 75000
  raw_tokens: 75000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "The HTTP boundary under `retrieval/` changes only with the owner's answer at Task 3, typed by the owner in the executor session and recorded as one fixed-form line `- **YYYY-MM-DD, 08-22b Task 3 (typed in the executor session):** ... <answer> (owner)` in the Owner decision log of 08-CONTEXT.md. Orchestrator pre-authorized approvals and `workflow.auto_advance` do not cover this checkpoint."
    - "After a `rerank-client-module` answer both checkers (`rag-sidecar/tests/test_retrieval_boundary.py`, rule `python-retrieval-rpc` in `scripts/ci/check-rag-boundary.mjs`) name exactly two HTTP modules, `retrieval/rpc_client.py` and `retrieval/rerank_client.py`; only `rerank_client.py` names a vendor rerank path; it names neither `rpc_client` nor the Supabase helpers, keeps the path-segment-literal rule, and `rerank.py`, `core.py` and `refusal.py` import no HTTP client."
    - "Python builds the rerank text and the Cohere and Voyage request bodies and reads vendor replies exactly as the TS adapters do: the shared sections `rerank_text`, `rerank_body` (Python's bytes equal the TS body string encoded as UTF-8), `rerank_reply`, `complete_scores` and `rerank_order` pass in both runners."
    - "Rerank keys reach the sidecar only as platform secrets read through `SidecarSettings` (existing names `COHERE_API_KEY`, `COHERE_BASE_URL`, `VOYAGE_API_KEY`, `VOYAGE_BASE_URL`; empty reads as unset); `repr` of the settings and of the clients shows no key; base URLs are https, or http on 127.0.0.1 or localhost only; redirects are not followed; transport errors carry no text."
    - "No wiring in this plan: `run_core`, the router and the TS seam do not call the new modules; hosted-rerank requests stay declined (`rerank_hosted`) until 08-22c."
    - "With any answer other than `rerank-client-module` Task 4 is not executed and the boundary is unchanged; the SUMMARY records the answer; 08-22c is then skipped and 08-24 declares hosted rerank unsupported."
    - "Fixtures and stubbed transports only (MockTransport, a recording fetch); no paid rerank call is made and no real key is read (D-29); no package (D-38)."
  prohibitions:
    - statement: "MUST NOT change the retrieval HTTP boundary rule, or add an HTTP-capable module that `retrieval/` code reaches, unless the fixed-form 08-22b Task 3 line in 08-CONTEXT.md names `rerank-client-module (owner)`"
      status: resolved
      verification: judgment
    - statement: "MUST NOT take an orchestrator pre-authorization, a relayed approval, `workflow.auto_advance` or a default as the owner's answer to Task 3"
      status: resolved
      verification: judgment
    - statement: "MUST NOT log, `repr` or return a rerank API key"
      status: resolved
      verification: judgment
  artifacts:
    - path: "rag-sidecar/src/rag_sidecar/retrieval/rerank.py"
      provides: "rerank text, request bodies, JavaScript-compatible reply parsing, score completion and order (pure)"
      contains: "def parse_cohere_reply"
    - path: "rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py"
      provides: "`RerankClients`: the second HTTP module under `retrieval/`, vendor rerank posts only"
      contains: "class RerankClients"
    - path: "rag-sidecar/src/rag_sidecar/settings.py"
      provides: "rerank key and base URL settings"
      contains: "COHERE_API_KEY"
    - path: "rag-sidecar/tests/test_retrieval_boundary.py"
      provides: "the boundary rule with two HTTP modules"
      contains: "rerank_client.py"
  key_links:
    - from: "rag-sidecar/src/rag_sidecar/retrieval/rerank.py"
      to: "src/lib/rag/rerank/cohere.ts"
      via: "both are held to the `rerank_body` and `rerank_reply` sections of `tests/fixtures/python-parity/rank.json`"
      pattern: "rerank_body"
    - from: "rag-sidecar/tests/test_retrieval_boundary.py"
      to: "scripts/ci/check-rag-boundary.mjs"
      via: "the same two-module list and the vendor-path rule, with planted-file tests on both sides"
      pattern: "rerank_client.py"
    - from: "rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py"
      to: "rag-sidecar/src/rag_sidecar/settings.py"
      via: "`SidecarSettings` rerank keys and base URLs"
      pattern: "cohere_api_key"
---

<objective>
Stage 4, rank stages, second of three plans (PYR-04, D-23): the owner decides whether the Python retrieval package may call Cohere and Voyage (Task 3, a blocking owner decision); with `rerank-client-module`, the boundary rule names a second HTTP module and Python gets a pure port of the TS rerank text, body and reply rules plus the vendor client (Task 4), without any wiring yet. Plan 08-22 shipped refusal in Python with hosted rerank declined; plan 08-22c wires hosted rerank end to end.

Planned 2026-12-06 on Opus (Fable rate-limited; owner-approved). Split from the detailed 08-22 the same day after the plan check (B1, scope), without changing the design; task numbers continue the pre-split numbering (Tasks 3 and 4).

Design: the section "Design reference" of `08-22-PLAN.md` is the one design of the three plans; this plan needs its "Decline codes" subsection and the boundary context below.

Stop points (estimate about 75k tokens):
- Task 3 is blocking. Without the owner's typed answer, write the partial SUMMARY (Task 3 pending), commit it, and stop. With `rerank-in-ts` or `defer`, record the line, write the SUMMARY (Task 4 not executed), commit, and stop; 08-22c is then skipped.
- After Task 4: the plan is complete; 08-22c can start in a fresh session.

Rules for every task:
- Fixtures and stubbed transports only, 0 USD (D-29). No package (D-38): httpx 0.28.1 and the standard library only.
- TS resolves, Python executes; Python never reads `RAG_*`; rerank keys and base URLs come only from `SidecarSettings`.
- Shared vectors follow the 08-21 pattern: inputs hand-written in `rank.json`, `expected` written only by the TS runner with `UPDATE_PARITY_VECTORS=1`, the pytest runner reads the same file; the sections 08-22 recorded stay untouched.
- Executors run on Opus (D-09). Commit after each task (RED and GREEN commits for Task 4) with plain `git commit` and explicit paths; the message ends with the attribution lines the executor's own session supplies. Do not push.
</objective>

<execution_context>
@.claude/gsd-core/workflows/execute-plan.md
@.claude/gsd-core/templates/summary.md
@.claude/gsd-core/references/tdd.md
@.claude/gsd-core/references/checkpoints.md
</execution_context>

<context>
@.planning/phases/08-python-retrieval-service/08-22-SUMMARY.md

# Scoped reads (not loaded whole): 08-22-PLAN.md "Design reference", subsection "Decline codes"; 08-CONTEXT.md "Owner decision log" (the line format; D-22 Lambda eu-west-1; the 08-13 boundary entry: boundary-rule changes are owner-gated in this phase); 08-RESEARCH.md section D row "Rerank `cohere`, `voyage`"; AGENTS.md section 6 "Hybrid retrieval (Phase 4)" (RAG_RERANKER, `auto`, COHERE_API_KEY, COHERE_BASE_URL, Voyage only when named).
</context>

<tasks>

<task type="checkpoint:decision" gate="blocking-human">
  <name>Task 3: Owner decision: the HTTP boundary for hosted rerank in the sidecar</name>
  <decision>How may the Python retrieval package call Cohere and Voyage? Today the boundary rule (pytest `test_retrieval_boundary.py` and rule `python-retrieval-rpc` of `scripts/ci/check-rag-boundary.mjs`) lets only `retrieval/rpc_client.py` import an HTTP client under `retrieval/`, and that module is the one PostgREST client. Boundary-rule changes are owner-gated in this phase.</decision>
  <context>D-23 asks for rerank in Python. Hosted rerank sends the query and the candidate text to Cohere or Voyage, the same vendors and data as today, from a new origin (the sidecar on AWS Lambda eu-west-1, D-22); the keys would be sidecar platform secrets under the existing names (set in plan 08-29), never in a request. Plan 08-22 shipped refusal without any new outbound HTTP; hosted-rerank requests are declined (`rerank_hosted`) and TS reranks them. Considered and not offered: a vendor module outside `retrieval/`, which needs no rule change but is exactly the "HTTP client reached through a module outside these names" the rule's docstring says review must catch.

Who may answer: only the owner, typing the answer in this executor session. Orchestrator pre-authorized approvals, a relayed approval, `workflow.auto_advance` and any default do NOT cover this checkpoint. An answer counts only when the owner types it in a human turn of this executor session after the Task 3 question has been shown to the owner (in this session or in an earlier message of it); the session's opening prompt never counts, because the orchestrator writes it. Record it as below and continue without stopping. If the Owner decision log already holds a fixed-form line for 08-22b Task 3 (written by an earlier executor session of this plan), quote it in the SUMMARY and continue without asking again.

Recording (the executor, at once, in one commit `docs(08-22b): owner answer to Task 3`): append exactly one line to the "Owner decision log" list of `.planning/phases/08-python-retrieval-service/08-CONTEXT.md`, after its last entry and before `</decisions>`, of the fixed form `- **YYYY-MM-DD, 08-22b Task 3 (typed in the executor session):** 「<the owner's words, verbatim>」. Answer: <option id> (owner).` with the date of the answer and one of the three option ids. Task 4's precondition greps this form exactly; no other place (a SUMMARY, a commit message, a relayed note) counts.</context>
  <options>
    <option id="rerank-client-module">
      <name>A second, named HTTP module: retrieval/rerank_client.py (recommended)</name>
      <pros>Delivers D-23 in full; the rule stays explicit and auditable: both checkers list exactly two HTTP modules, only `rerank_client.py` may name a vendor rerank path, it may not name `rest/v1`, import `rpc_client` or the Supabase helpers, and keeps the path-segment-literal rule; base URLs come only from sidecar settings (https, or http on 127.0.0.1/localhost for the fake edge), redirects are not followed. Task 4 and plan 08-22c run.</pros>
      <cons>A second outbound channel from the retrieval package; the vendor data-flow record gains the sidecar as an origin (plan 08-26); the sidecar host needs the two rerank keys (plan 08-29).</cons>
    </option>
    <option id="rerank-in-ts">
      <name>Hosted rerank stays in TS</name>
      <pros>No boundary change and no vendor keys on the sidecar; refusal already runs in Python.</pros>
      <cons>Narrows D-23: every hosted-rerank request keeps its rank stages in TS (`rerank_hosted` stays a decline code and plan 08-24 declares hosted rerank unsupported). Task 4 and plan 08-22c are not executed.</cons>
    </option>
    <option id="defer">
      <name>Decide later</name>
      <pros>Nothing changes now; plan 08-22 stands on its own.</pros>
      <cons>Hosted rerank stays declined; 08-24 declares it unsupported until a later answer; 08-22c waits.</cons>
    </option>
  </options>
  <resume-signal>The owner types one of: rerank-client-module, rerank-in-ts, defer. The executor records the fixed-form line in 08-CONTEXT.md, commits it, and quotes the line verbatim in the SUMMARY.</resume-signal>
</task>

<task type="auto" tdd="true">
  <name>Task 4: Boundary rule and the pure rerank port (rerank.py, rerank_client.py, settings)</name>
  <precondition>`grep -cE '^- \*\*[0-9]{4}-[0-9]{2}-[0-9]{2}, 08-22b Task 3 \(typed in the executor session\):\*\* .*rerank-client-module \(owner\)' .planning/phases/08-python-retrieval-service/08-CONTEXT.md` prints 1 (no other record counts); with any other answer, or no such line, do not run this task: write the SUMMARY (Task 4 not executed, the line quoted) and stop.</precondition>
  <files>rag-sidecar/tests/test_retrieval_boundary.py, scripts/ci/check-rag-boundary.mjs, scripts/tests/check-rag-boundary.node-test.mjs, rag-sidecar/src/rag_sidecar/retrieval/rerank.py, rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py, rag-sidecar/src/rag_sidecar/settings.py, rag-sidecar/tests/test_retrieval_rank.py, tests/fixtures/python-parity/rank.json, tests/rag/v2/python-parity-rank.test.ts, src/lib/rag/v2/stages/rank.ts</files>
  <read_first>
    - src/lib/rag/rerank/text.ts, cohere.ts, voyage.ts, scores.ts, types.ts (`RERANK_TEXT_VERSION`); tests/rag/rerank/http-adapters.test.ts (how a recording fetch is built)
    - rag-sidecar/tests/test_retrieval_boundary.py whole; scripts/ci/check-rag-boundary.mjs from `PYTHON_SIDECAR_ROOT` to `findPythonDatabaseReach` and the `python-retrieval-rpc` rule; scripts/tests/check-rag-boundary.node-test.mjs tests named `python-retrieval-rpc`
    - rag-sidecar/src/rag_sidecar/settings.py (`SidecarSettings`, `load_settings`), rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py (client construction, timeouts, error classes, no logging)
    - tests/rag/v2/python-parity-rank.test.ts and rag-sidecar/tests/test_retrieval_rank.py as 08-22 left them (the runners this task extends)
  </read_first>
  <behavior>
    - Boundary (both checkers, same semantics; RED with planted files first): `HTTP_CLIENT_MODULES` (pytest) and the module list of the mjs rule are exactly `retrieval/rpc_client.py` and `retrieval/rerank_client.py`; a vendor rerank path (regex `/(?:v2/)?rerank\b`) under `retrieval/` outside `rerank_client.py` is reported (no module of `rag_sidecar` names one today); `rerank_client.py` naming `rpc_client`, `supabase_headers` or `supabase_url` is reported; the path-segment-literal rule still applies to `rerank_client.py` (only `rpc_client.py` is exempt); `httpx` imported by `rerank.py`, `core.py` or `refusal.py` is reported; `test_allow_lists_are_the_declared_modules` and the node-test twins name the new lists.
    - `rerank_text` vectors: empty section path; a path with an astral character (prefix length counts code points, as `Array.from`); legacy prefix stripped in mixed case; with `\u3000`, `\u00a0`, `\ufeff` and `\u2028` as whitespace (stripped, as JavaScript `\s`); with `\x1c` or `\x85` in the place of whitespace (not stripped: JavaScript `\s` excludes them, Python's does not); fullwidth digits (not stripped: JavaScript `\d` is ASCII); a document name containing a newline (not stripped: JavaScript `.` excludes line terminators); `Chun\u212a` (Kelvin sign, stripped by both case-insensitive matchers).
    - `rerank_body` vectors, recorded from the TS adapters with a recording fetch (body string, URL path, `authorization` and `content-type` headers): Cohere with and without spans, Voyage; text with quotes, backslash, `\n`, `\t`, `\u0001`, `\u007f`, `\u2028`, an emoji, Chinese and Italian text, and a lone surrogate `\ud800` in the query (JavaScript escapes it as `\ud800`). Python's bytes equal the TS string encoded as UTF-8.
    - `rerank_reply` vectors (input: provider, n, HTTP status, raw body text; expected: scores [{index, score, spans?}] and usage, or `error: true`): the fake edge's Cohere and Voyage shapes; integer-valued float index `1.0` (accepted); index `1.5`, negative, out of range, duplicate, missing, a boolean index, a boolean or string score (errors); scores as integers; `NaN` token and `1e400` score (errors); `meta: null`, `meta.billed_units` with a string value (errors); Cohere results in a top-level array (error); Voyage `results` without `data` (error) and with both (accepted); Voyage `object` or `model` null (errors); `usage.total_tokens` absent, integer, float; a UTF-8 BOM before the JSON (accepted); status 503 with a JSON body (error).
    - `complete_scores` and `rerank_order` vectors: unordered rows, ties (index order), negative zero against zero (tie), fewer rows than documents.
    - Python-only: base URL resolution (trim, trailing slashes, defaults `https://api.cohere.com` and `https://api.voyageai.com/v1`, Voyage needs `/v1`, http allowed only for 127.0.0.1 and localhost, anything else unconfigured); `status(provider)` gives `ready`, `rerank_key_missing` or `rerank_unconfigured`; a post through a MockTransport sends exactly the body bytes and the two headers to `/v2/rerank` or `/rerank`, does not follow a 302, maps transport errors to one error class carrying no text, and writes no log record from sidecar code; `repr` of the clients and of the settings shows no key; `load_settings` reads the four variables (empty reads as unset).
  </behavior>
  <action>
RED: plant-file tests for the boundary in both checkers (they fail on the old lists), the four vector sections with null `expected` plus their TS runner cases (record with `UPDATE_PARITY_VECTORS=1`), and the Python tests against placeholder modules (names only); commit `test(08-22b): ...` with the failing output kept for the SUMMARY.

GREEN, boundary: change both checkers exactly as the behaviour says and update their docstring and comment (rule summary, the two modules, the vendor-path rule, the limits paragraph). Keep every existing rule.

GREEN, `retrieval/rerank.py` (pure: no HTTP import, no environment read, no log): a JavaScript-compatible legacy-prefix pattern (whitespace class `[\t\n\x0b\x0c\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]`, dot class `[^\n\r\u2028\u2029]`, digits `[0-9]`, `re.IGNORECASE`, anchored with `match`) and `rerank_text(section_path, content)` returning text and prefix length; `json_stringify(value)` with `ensure_ascii=False`, compact separators, `allow_nan=False`, and every remaining surrogate code point written as a lowercase `\uXXXX` escape (first join surrogate pairs through a UTF-16 surrogatepass round trip, so only lone surrogates remain, as JavaScript's well-formed stringify does); `cohere_body(model, query, documents, want_spans)` (keys model, query, documents, then `relevant_spans: {mode: enabled}` only when asked) and `voyage_body(model, query, documents)` (keys model, query, documents, `truncation: true`, `return_documents: false`), both UTF-8 bytes; `parse_js_json(content)` (UTF-8 decode with BOM removal and replacement of invalid bytes, as `Response.json`; `json.loads` with a `parse_constant` that raises on `NaN` and `Infinity`); `parse_cohere_reply(value, n)` and `parse_voyage_reply(value, n)` mirroring the zod schemas of `cohere.ts` and `voyage.ts` with JavaScript number rules (an integer field accepts an int or an integral float, never a bool; a number field accepts int or float, never a bool; scores converted to float; non-finite scores, span scores and usage values rejected; an optional member that is present must not be null), the Voyage SDK-shape refusal, `complete_scores(n, rows)` (the checks and messages of `scores.ts`, sorted by index), and `ordered_indexes(scores)` (sort by score descending, then index ascending). Errors are one exception class carrying a code, never the body.

GREEN, `retrieval/rerank_client.py` (the only module beside `rpc_client.py` that imports httpx): `RerankClients(settings, client=None)` resolving both providers' base URL and key once, `status(provider)`, `async post(provider, body) -> (status, content)` on one lazily created `httpx.AsyncClient` (`follow_redirects=False`, connect 10 s, read 30 s), headers `authorization: Bearer <key>` and `content-type: application/json`, `aclose()`; no log line, and a `__repr__` that names providers and readiness only. `settings.py`: add `cohere_api_key`, `voyage_api_key` (SecretStr or None), `cohere_base_url`, `voyage_base_url` (str or None) and their reads in `load_settings` under the existing variable names. `rank.ts`: export `sortedByScore` for the TS runner. Commit `feat(08-22b): ...`.

Write and commit the SUMMARY (plan complete; 08-22c can start in a fresh session).
  </action>
  <verify>
    <automated>uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_boundary.py tests/test_retrieval_rank.py tests/test_boot.py tests/test_health.py</automated>
    <fails_when>non-zero exit, or "no tests ran" in the summary</fails_when>
    <automated>node --test scripts/tests/check-rag-boundary.node-test.mjs && node scripts/ci/check-rag-boundary.mjs</automated>
    <fails_when>non-zero exit</fails_when>
    <automated>npx vitest run tests/rag/v2/python-parity-rank.test.ts tests/rag/rerank</automated>
    <fails_when>non-zero exit, or a case "has no expected value"</fails_when>
    <automated>jq -e '([.rerank_text, .rerank_body, .rerank_reply, .complete_scores, .rerank_order] | all(type == "array" and length > 0)) and ([.[][] | .expected] | all(. != null))' tests/fixtures/python-parity/rank.json</automated>
    <fails_when>a rerank section is missing or empty, or an `expected` is null</fails_when>
    <automated>node scripts/ci/check-language-literals.mjs && npx next typegen && npx tsc --noEmit -p tsconfig.json</automated>
    <fails_when>non-zero exit</fails_when>
  </verify>
  <acceptance_criteria>
    - `grep -cE '^- \*\*[0-9]{4}-[0-9]{2}-[0-9]{2}, 08-22b Task 3 \(typed in the executor session\):\*\* .*rerank-client-module \(owner\)' .planning/phases/08-python-retrieval-service/08-CONTEXT.md` [HEAD=0 EXPECT==1 @122a4567d] (the precondition; written at Task 3)
    - `grep -c "rerank_client.py" rag-sidecar/tests/test_retrieval_boundary.py` [HEAD=0 EXPECT>=1 @122a4567d]
    - `grep -c "rerank_client.py" scripts/ci/check-rag-boundary.mjs` [HEAD=0 EXPECT>=1 @122a4567d]
    - `grep -c "COHERE_API_KEY" rag-sidecar/src/rag_sidecar/settings.py` [HEAD=0 EXPECT>=1 @122a4567d]
    - `test -f rag-sidecar/src/rag_sidecar/retrieval/rerank.py` [HEAD=absent EXPECT==present @122a4567d]
    - `test -f rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py` [HEAD=absent EXPECT==present @122a4567d]
    - `grep -rnE '/(v2/)?rerank\b' rag-sidecar/src/rag_sidecar --include=*.py | grep -v 'retrieval/rerank_client.py' | wc -l` [HEAD=0 EXPECT==0 @122a4567d GUARD MUTATION: the boundary plant test writes a vendor rerank path into a copy of `retrieval/core.py` and both checkers must report it]
    - both runners pass on the `rerank_text`, `rerank_body`, `rerank_reply`, `complete_scores` and `rerank_order` sections; the Python request body bytes equal the TS body for every `rerank_body` case
    - the RED commit precedes the GREEN commit, and the SUMMARY quotes the RED failure lines
  </acceptance_criteria>
  <done>The boundary names exactly two HTTP modules with the owner's typed approval, and Python builds rerank texts and request bodies and reads vendor replies exactly as the TS adapters do, without any wiring yet.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| retrieval package to the network | a second HTTP module under `retrieval/` may reach vendor rerank endpoints (only after the owner's answer) |
| sidecar settings | vendor keys and base URLs enter the sidecar process as platform secrets |
| vendor reply to the sidecar | reply bodies are parsed by Python with JavaScript number rules |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-08-79 | Elevation of privilege | a second HTTP module under `retrieval/` used as an SSRF channel | medium | mitigate | owner-gated (Task 3, typed answer only, fixed-form log line grepped by Task 4's precondition); base URLs only from sidecar settings, https or loopback http, fixed vendor paths, no redirects; both checkers list exactly two HTTP modules and confine vendor paths to `rerank_client.py`, with planted-file tests; nothing in a request names a URL |
| T-08-49 | Information disclosure | rerank keys on a new host | medium | mitigate | keys only as platform secrets through `SidecarSettings` (`COHERE_API_KEY`, `VOYAGE_API_KEY`), `SecretStr`; `repr` of the settings and the clients hides them; transport errors carry no text; no log line from sidecar code (caplog test) |
| T-08-80 | Tampering | a malformed or hostile vendor reply that orders differently in Python | high | mitigate | zod-equivalent parsing with JavaScript number rules and the `completeScores` checks, held to shared `rerank_reply`, `complete_scores` and `rerank_order` vectors; errors carry a code, never the body; the seam recomputation of the order is 08-22c's part |
| T-08-SC | Tampering | npm/pip/cargo installs | high | accept | no package is added by this plan (D-38) |
</threat_model>

<verification>
- `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` (where the `hidden-text` extra is not installed, run without it and say so, as 08-20 and 08-21 did)
- `node --test scripts/tests/check-rag-boundary.node-test.mjs && node scripts/ci/check-rag-boundary.mjs`
- `npx vitest run tests/rag/v2/python-parity-rank.test.ts tests/rag/rerank`
- `node scripts/ci/check-language-literals.mjs`, `npx next typegen && npx tsc --noEmit -p tsconfig.json`
- Guards: no file of `rag-sidecar/src/rag_sidecar/retrieval/core.py`, `router.py`, `src/lib/rag/v2/python-core.ts` or `src/lib/rag/v2/pipeline.ts` changes in this plan's commits (no wiring); `git status --porcelain supabase` empty
</verification>

<success_criteria>
The owner's typed answer is recorded in the fixed form; with `rerank-client-module` the boundary names exactly two HTTP modules on both checkers, and the Python rerank text, bodies and reply parsing equal the TS adapters on shared vectors; with any other answer nothing outside the log line changes.
</success_criteria>

## Artifacts this plan produces

| Artifact | Kind | Consumed by |
|----------|------|-------------|
| the fixed-form 08-22b Task 3 line in 08-CONTEXT.md | owner decision | Task 4's precondition, plan 08-22c's precondition, plan 08-24's capability list |
| `rerank.py` (`rerank_text`, `cohere_body`, `voyage_body`, `parse_js_json`, `parse_cohere_reply`, `parse_voyage_reply`, `complete_scores`, `ordered_indexes`) | Python, pure | `core.py` in 08-22c |
| `rerank_client.py` (`RerankClients`) and the `SidecarSettings` rerank fields | Python | `router.py` and `core.py` in 08-22c; plan 08-29 (host secrets) |
| the two-module boundary rule | CI checkers | every later plan |
| `rerank_text`, `rerank_body`, `rerank_reply`, `complete_scores`, `rerank_order` sections of `rank.json` | shared vectors | both runners; the standing parity run of plan 08-26 |

<output>
Create `.planning/phases/08-python-retrieval-service/08-22b-SUMMARY.md` when done (a partial SUMMARY when Task 3 is unanswered). It records: the owner's fixed-form log line verbatim; whether Task 4 ran; the RED evidence of Task 4; the two-module lists as shipped in both checkers; and the accepted difference: Python does not follow vendor redirects (TS `fetch` follows them).
</output>
