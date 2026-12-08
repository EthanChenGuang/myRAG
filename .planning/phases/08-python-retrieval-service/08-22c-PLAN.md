---
phase: 08-python-retrieval-service
plan: 22c
type: execute
wave: 19
depends_on: ["08-22b"]
files_modified:
  - rag-sidecar/src/rag_sidecar/contracts/retrieve.py
  - rag-sidecar/src/rag_sidecar/contracts/samples.py
  - rag-sidecar/schemas/RetrieveSearchPayload.schema.json
  - rag-sidecar/schemas/RetrieveResult.schema.json
  - src/lib/rag-eval/contracts.generated.ts
  - tests/fixtures/contracts/samples.json
  - rag-sidecar/src/rag_sidecar/retrieval/models.py
  - rag-sidecar/src/rag_sidecar/retrieval/core.py
  - rag-sidecar/src/rag_sidecar/retrieval/router.py
  - rag-sidecar/src/rag_sidecar/main.py
  - rag-sidecar/tests/test_retrieval_rank.py
  - rag-sidecar/tests/test_retrieve_contracts.py
  - rag-sidecar/tests/test_retrieve_route.py
  - src/lib/rag/v2/stages/rank.ts
  - src/lib/rag/v2/python-core.ts
  - eval/harness/python-retrieval.mts
  - eval/harness/run-eval.mts
  - eval/harness/fake-edge.mts
  - tests/fixtures/python-parity/rank.json
  - tests/rag/v2/python-parity-rank.test.ts
  - tests/rag/v2/python-core-rank.test.ts
  - tests/eval-python-arm.test.ts
  - config/rag/python-runtime-capabilities.json
  - rag-sidecar/config/rag/python-runtime-capabilities.json
  - src/lib/rag/v2/python-capabilities.ts
  - tests/rag/v2/python-capabilities.test.ts
autonomous: true
requirements: [PYR-04]

estimate:
  tokens: 100000
  raw_tokens: 100000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "With the owner's `rerank-client-module` answer (08-22b Task 3), Python serves hosted rerank (Cohere, Voyage) through `retrieval/rerank_client.py` and the rules of `retrieval/rerank.py`; TS resolves which reranker, model, tier and language apply (RAG_RERANKER, `auto` with AUTO_HOSTED_PROFILES; voice never reaches the seam) and sends them as a call action; local BM25 rerank stays in TS (`rerank_local`) and the `legacy_rule` floor stays declined."
    - "Rerank runs as a stage with the project's own timeout and skip semantics; a reranker failure follows the TS rule for that stage (skipped, reason `failed` or `timeout`, hits in their deduped order), and the refusal stage still decides on that gate state."
    - "Rerank keys reach the sidecar only as platform secrets read through `SidecarSettings` (existing names `COHERE_API_KEY`, `COHERE_BASE_URL`, `VOYAGE_API_KEY`, `VOYAGE_BASE_URL`); they never travel in a request or a reply, and a sidecar without the key, or with an unconfigured base URL, answers the plan with `rank.unserved` so that TS reranks (counts `rank_ts_rerank_key_missing`, `rank_ts_rerank_unconfigured`)."
    - "Both arms send equal rerank request bodies (equal strings) in the same call order on the hosted fixture items; scores, order, spans, survivors and the refusal decision equal TS on the shared call vectors and on the four hosted pairs, and every Python trace of those pairs counts `rank_python`."
    - "Fixtures use the fake edge's rerank endpoints or stubbed transports only; no paid rerank call is made and no real key is read (D-29)."
    - "Nothing outlives a request (D-22): a rerank call is awaited inside its stage deadline and cancelled with it; the shared HTTP clients keep pooled connections only."
    - "The eval seam admits `retrievalOverrides` whose defined keys are only `reranker`, `rerankModel` and `rerankTier` (the payload is otherwise byte-identical to the same request without them); any other key is still refused `stage_overrides`. Plan 08-25's production hand-off must re-check this narrowed allowance (chat and embed never set stage overrides)."
    - "When plan 08-24 has landed, its capability declaration lists hosted rerank (`rerank_hosted`) as supported in both byte-equal copies with the version incremented, and only after the four hosted pairs passed; when it has not, 08-24 reads this plan's SUMMARY."
  prohibitions:
    - statement: "MUST NOT send a rerank API key, or any vendor credential, inside a retrieve request or reply"
      status: resolved
      verification: judgment
    - statement: "MUST NOT run without the fixed-form 08-22b Task 3 line naming `rerank-client-module (owner)` in 08-CONTEXT.md"
      status: resolved
      verification: judgment
    - statement: "MUST NOT declare hosted rerank supported before the four hosted pairs read 0 differing"
      status: resolved
      verification: judgment
  artifacts:
    - path: "rag-sidecar/src/rag_sidecar/contracts/retrieve.py"
      provides: "`RetrieveRerankCall`, the record and call union, the Task 5 result members and `unserved`"
      contains: "RetrieveRerankCall"
    - path: "eval/harness/fake-edge.mts"
      provides: "`recordRerankBodies`: the raw rerank request body on the recorded call"
      contains: "recordRerankBodies"
    - path: "eval/harness/python-retrieval.mts"
      provides: "`pythonWorkerRerankEnv` and the `rerankEnv` worker option"
      contains: "rerankEnv"
    - path: "tests/fixtures/python-parity/rank.json"
      provides: "the `rank_stage` call cases (Cohere, Voyage, spans, ties, usage, cap, vendor errors, timeout)"
  key_links:
    - from: "src/lib/rag/v2/stages/rank.ts"
      to: "rag-sidecar/src/rag_sidecar/retrieval/core.py"
      via: "`pythonRankPlan` builds the call action of `RetrieveRankPlan.rerank`; `run_core` runs it through `RerankClients`"
      pattern: "RetrieveRerankCall"
    - from: "rag-sidecar/src/rag_sidecar/retrieval/router.py"
      to: "rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py"
      via: "`RetrieveRpcClients.rerank()` and `build_retrieve_router(..., rerank_factory=...)`"
      pattern: "rerank_factory"
    - from: "src/lib/rag/v2/python-core.ts"
      to: "src/lib/rag/v2/stages/rank.ts"
      via: "the seam recomputes the rerank order from the returned scores with `sortedByScore` and rejects a mismatch"
      pattern: "sortedByScore"
    - from: "eval/harness/run-eval.mts"
      to: "eval/harness/python-retrieval.mts"
      via: "`pythonWorkerRerankEnv(process.env)` passed as `rerankEnv` at the worker start"
      pattern: "pythonWorkerRerankEnv"
---

<objective>
Stage 4, rank stages, third of three plans (PYR-04, D-23): Python serves hosted rerank (Cohere, Voyage) end to end on the eval seam, equal to TS, with the keys only on the sidecar, and a sidecar without a key hands the rank stages back to TS (Task 5); when plan 08-24 has landed, its capability declaration follows the proof (Task 6).

Planned 2026-12-06 on Opus (Fable rate-limited; owner-approved). Split from the detailed 08-22 the same day after the plan check (B1, scope), without changing the design; task numbers continue the pre-split numbering (Task 5; Task 6 is new with the split, because 08-24 now runs before this plan).

Runs only after the owner's `rerank-client-module` answer: if the precondition of Task 5 does not hold (the 08-22b Task 3 line names `rerank-in-ts` or `defer`, there is no such line, or `retrieval/rerank_client.py` is missing), make no change, write `.planning/phases/08-python-retrieval-service/08-22c-SUMMARY.md` with status `skipped` quoting the log line (or stating its absence), commit it, and stop.

Design: the section "Design reference" of `08-22-PLAN.md` is the one design of the three plans; the members, rows, reply checks and scratch pairs marked "Task 5" there are this plan's.

Ordering: wave 19, after 08-24 (wave 18; both plans edit `src/lib/rag/v2/python-core.ts` and `rag-sidecar/src/rag_sidecar/retrieval/router.py`). Plan 08-25 (also wave 19) starts only after this plan is merged when this plan runs: both edit `python-core.ts` and `stages/rank.ts` (08-25 records this as a note, not a hard dependency, because this plan is skipped with any other owner answer).

Stop points (estimate about 100k tokens): after Task 5's RED commit a partial SUMMARY may be committed and GREEN resumed in a fresh session; after Task 5 the SUMMARY is updated; Task 6 is small and closes the plan.

Rules for every task:
- Fixtures, the fake edge and stubbed transports only, 0 USD (D-29). No package (D-38): httpx 0.28.1 and the standard library only.
- TS resolves, Python executes: reranker, model, detail, cells, floors, versions and timeouts arrive in the plan. Python never reads `RAG_*` or `eval/config/refusal-thresholds.json`; rerank keys and base URLs come only from `SidecarSettings`.
- Contract changes go through `npm run gen:schemas`; `contract_version` stays 1 (additive members).
- D-35 `stage-record-only` and D-34 `retrieve-only` hold: no new route, no change to `python_runtime` status semantics.
- Shared vectors follow the 08-21 pattern (`UPDATE_PARITY_VECTORS=1` by the TS runner only); recorded `expected` values of 08-22 and 08-22b stay untouched except the one hosted-decline `rank_stage` case named in Task 5.
- Executors run on Opus (D-09). Commit after each task (RED and GREEN commits for Task 5) with plain `git commit` and explicit paths; the message ends with the attribution lines the executor's own session supplies. Do not push.
</objective>

<execution_context>
@.claude/gsd-core/workflows/execute-plan.md
@.claude/gsd-core/templates/summary.md
@.claude/gsd-core/references/tdd.md
</execution_context>

<context>
@.planning/phases/08-python-retrieval-service/08-22-SUMMARY.md
@.planning/phases/08-python-retrieval-service/08-22b-SUMMARY.md

# Scoped reads (not loaded whole): 08-22-PLAN.md section "Design reference" (all subsections; the "Task 5" members, rows, reply checks and the four hosted scratch pairs); 08-CONTEXT.md "Owner decision log" (the 08-22b Task 3 line; D-22 Lambda eu-west-1); 08-24-PLAN.md objective note on hosted rerank (for Task 6); AGENTS.md section 6 "Hybrid retrieval (Phase 4)" (RAG_RERANKER, `auto`, AUTO_HOSTED_PROFILES, Voyage only when named).
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 5: Python serves hosted rerank end to end</name>
  <precondition>`grep -cE '^- \*\*[0-9]{4}-[0-9]{2}-[0-9]{2}, 08-22b Task 3 \(typed in the executor session\):\*\* .*rerank-client-module \(owner\)' .planning/phases/08-python-retrieval-service/08-CONTEXT.md` prints 1 and `test -f rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py` succeeds (08-22b Task 4 committed); otherwise follow the skip rule of the objective.</precondition>
  <files>rag-sidecar/src/rag_sidecar/contracts/retrieve.py, rag-sidecar/src/rag_sidecar/contracts/samples.py, rag-sidecar/schemas/RetrieveSearchPayload.schema.json, rag-sidecar/schemas/RetrieveResult.schema.json, src/lib/rag-eval/contracts.generated.ts, tests/fixtures/contracts/samples.json, rag-sidecar/src/rag_sidecar/retrieval/models.py, rag-sidecar/src/rag_sidecar/retrieval/core.py, rag-sidecar/src/rag_sidecar/retrieval/router.py, rag-sidecar/src/rag_sidecar/main.py, rag-sidecar/tests/test_retrieval_rank.py, rag-sidecar/tests/test_retrieve_contracts.py, rag-sidecar/tests/test_retrieve_route.py, src/lib/rag/v2/stages/rank.ts, src/lib/rag/v2/python-core.ts, eval/harness/python-retrieval.mts, eval/harness/run-eval.mts, eval/harness/fake-edge.mts, tests/fixtures/python-parity/rank.json, tests/rag/v2/python-parity-rank.test.ts, tests/rag/v2/python-core-rank.test.ts, tests/eval-python-arm.test.ts</files>
  <read_first>
    - .planning/phases/08-python-retrieval-service/08-22-PLAN.md section "Design reference" (whole)
    - src/lib/rag/v2/stages/rank.ts `runRerankStage` from `servedModel` to its return (timeout, `wantSpans`, texts, `rerankQuery`, counts, detail, `sortedByScore`, spans and prefix lengths), and Task 1b's `pythonRankPlan` and consumer
    - src/lib/rag/refusal/thresholds.ts `loadThresholds`; eval/config/refusal-thresholds.json (cells `cohere|fake-quality-v1|<lang>|<pairing>[|<mode>]`, tokenizer version 2, rerank text version 1)
    - eval/harness/fake-edge.mts (`handleFakeCohereRerank`, `handleFakeVoyageRerank`, `requireBearer`, the rerank dispatch, `recordRpcArgs`, `fixtureProcessEnv`), eval/harness/python-retrieval.mts `startPythonRetrievalWorker`, eval/harness/run-eval.mts the worker start in the session and where `envOverrides` and the run config's env reach `process.env`
    - eval/config/runs/v2-default-similarity-floor-hosted-fake.json and `-no-cells.json` (`overrides.rerank_model: fake-quality-v1`)
    - rag-sidecar/src/rag_sidecar/retrieval/router.py (`RetrieveRpcClients`, `build_retrieve_router`), rag-sidecar/src/rag_sidecar/main.py (the retrieve router line and the lifespan close)
    - the modules 08-22b wrote: rag-sidecar/src/rag_sidecar/retrieval/rerank.py, rerank_client.py (`RerankClients.status`, `post`), the `SidecarSettings` rerank fields
  </read_first>
  <behavior>
    - RED first: a hosted-rerank describe in tests/eval-python-arm.test.ts with `recordRpcArgs` and the new `recordRerankBodies`, env `{ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_RERANKER: 'auto', RAG_REFUSAL_THRESHOLD: 'true', RAG_REFUSAL_FLOOR: 'similarity' }` with the fixture Cohere key, item options `retrieval_overrides: { rerank_model: 'fake-quality-v1' }`, items `en-general-001`, `zh-general-001`, `en-no-answer-001`: both arms send the same calls in the same order, the `/v2/rerank` call bodies are equal strings, traces are equal (as Task 1b lists), and Python traces count `rank_python`. Before the change the seam refuses `stage_overrides`.
    - A second worker started without rerank env on the same session: the Python reply is `unserved: rerank_key_missing`, the trace counts `rank_ts_rerank_key_missing`, TS reranks (one `/v2/rerank` call per arm) and the traces equal TS.
    - `rank_stage` call vectors (TS runner: `deps.fetch` scripted per case; Python runner: `RerankClients` with a MockTransport; both from the recorded plan): Cohere ok with a calibrated cell that answers and one that refuses; Voyage ok; spans on (`RAG_CONTEXT_COMPRESSION=true`); ties; usage with float values; zero hits (no vendor call on either side); exactly `rerank_input_cap` hits (the body carries that many documents); vendor 503; malformed body; a delay longer than the stage timeout (skipped, reason `timeout`, hits in deduped order); each with the expected records, order, scores, survivors and refusal decision.
    - The seam allows `retrievalOverrides` whose defined keys are only `reranker`, `rerankModel` and `rerankTier` (the payload is otherwise byte-identical to the same request without them); any other key is still refused `stage_overrides`.
    - Python: a payload with a key, a token-like field or a base URL anywhere in `rank` is rejected (422 `invalid_payload`); no reply, error body or log record carries a key, the query, a document text or a base URL (caplog and captured output, the 08-20 log-capture pattern).
  </behavior>
  <action>
RED: the two eval-python-arm describes, the call cases of `rank_stage` (record with `UPDATE_PARITY_VECTORS=1`), Python tests against the Task 1a core (which refuses a call action); commit `test(08-22c): ...`. The 08-22 Task 2 `rank_stage` case for the hosted decline changes by design (from a TS decision to a call plan): re-record that one case after GREEN, name it in the SUMMARY, and leave every other recorded `expected` untouched.

Contracts: add `RetrieveRerankCall`, make `RetrieveRankPlan.rerank` the discriminated union, add the Task 5 result members and `unserved` (Design reference), samples, contract tests; `npm run gen:schemas`.

Python `core.py`: `run_core(request, client, rerank=None)`. Before any call, for a call action read `rerank.status(provider)` (None counts as `rerank_unconfigured`); if it is not ready, run search, fuse and dedupe and return `rank` with `unserved` set and no rank stages. Otherwise, after dedupe, run the rerank stage with `run_stage("rerank", plan.timeout_ms, ..., on_fail="skip")`: no hits returns empty scores without a call; else texts from `rerank_text` over each hit's section path and content, the body, `post`, a non-2xx status or any parse or completion error raises inside the stage; success records counts `rerank_input` and `capped_from` (the dedupe counts' value) and the plan detail. Then `ordered_indexes`, the gate state (descriptor, `ok`, reranked candidates in order with `gate_language`), and the refusal stage on the hits in rerank order. Return scores, order, spans (when asked) and usage (Cohere `meta.billed_units` when present, Voyage `total_tokens` when present; carry none when there are more than 64 entries or a key longer than 256 characters, an accepted difference in stage counts only). `router.py`: `RetrieveRpcClients.rerank()` (lazy `RerankClients` from settings, closed by `aclose`), `build_retrieve_router(..., rerank_factory=None)` passing it to `run_core`; `main.py`: pass `rerank_factory=retrieve_clients.rerank`.

TS `rank.ts`: in `pythonRankPlan` a hosted `run` step becomes a call action (remove the hosted decline code from `PYTHON_RANK_TS_CODES`): provider and model of the resolved reranker, query `queryPlan.standalone` under the layer else `input.query` (hosted rerankers are calibrated, so the identifier-spelling strip of the pool scorer does not apply), `want_spans` from `v2ProfileSettings(profile, config).compression`, `timeout_ms` from the rerank base spec, detail `auto:<provider>` when `auto` resolved it else `<id>:<model>`, and `cells`: the thresholds cells whose key starts with `<provider>|<model>|<queryLanguage>|` (none when the query language is null). Export `rerankUsageCounts(usage)` and use it in `runRerankStage`'s counts. In the consumer, an `ok` reply builds `scoreByChunk` from the reply's order and scores, spans and prefix lengths (from `rerankText`) only when the plan asked for spans, output `{ ran: true, status: 'ok', provider, model }`; a `skipped` reply is `notRun(..., 'skipped', provider, model)`.

TS `python-core.ts`: narrow the `stage_overrides` refusal to override keys outside the three rank keys; the Task 5 reply checks of the Design reference (order recomputed with `sortedByScore`); merge `rerankUsageCounts` into the rerank record; count `rank_ts_<unserved>` and return no `pythonRank` when unserved (TS then runs `runRankStages` itself).

Harness: `pythonWorkerRerankEnv(source)` in `python-retrieval.mts` (the four variable names when non-empty after trim), a `rerankEnv` option of `startPythonRetrievalWorker` merged into the child env, and `run-eval.mts` passing `pythonWorkerRerankEnv(process.env)` at the worker start after the session's env is applied (move the read if the worker starts earlier; a unit test pins it); `fake-edge.mts`: option `recordRerankBodies` (threaded through `prepareInProcessEval` as `recordRpcArgs` is) storing the raw body string on the `FakeEdgeCall` of `/v2/rerank` and `/v1/rerank`.

GREEN, then the four hosted scratch pairs of the Design table and a final re-run of every 08-22 pair and of the stage-1 spec (the verify set, with the trace assertions); commit `feat(08-22c): ...`. The SUMMARY states that rerank from the sidecar sends query and candidate text to the same vendors as today from a new origin (sidecar, AWS Lambda eu-west-1), for the vendor data-flow record of plan 08-26; that the sidecar host needs `COHERE_API_KEY` and `VOYAGE_API_KEY` as platform secrets (plan 08-29); and that plan 08-25's production hand-off must re-check the narrowed `stage_overrides` allowance (the eval seam now admits `retrievalOverrides` limited to `reranker`, `rerankModel`, `rerankTier`; a production request must still carry no stage override).
  </action>
  <verify>
    <automated>uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_rank.py tests/test_retrieve_contracts.py tests/test_retrieve_route.py tests/test_retrieval_core.py tests/test_retrieval_boundary.py tests/test_retrieval_wire.py</automated>
    <fails_when>non-zero exit, or "no tests ran" in the summary</fails_when>
    <automated>npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json && npx vitest run tests/eval-python-arm.test.ts tests/rag/v2/python-parity-rank.test.ts tests/rag/v2/python-core-rank.test.ts tests/rag/v2/python-core-seam.test.ts tests/contracts.test.ts tests/rag/v2/python-runtime-client.test.ts</automated>
    <fails_when>non-zero exit; a non-empty diff or a failing test is printed</fails_when>
    <automated>for pair in hosted-cohere hosted-cohere-no-cells hosted-voyage hosted-cohere-spans lexical variants bm25 local threshold-none cohere-no-key translated-floor; do uv run --directory eval python -m rag_eval.phase_compare --spec eval/out/p8-22/$pair.json --out eval/out/p8-22/$pair-final && jq -e '.passed == true and ([.runs[].checks[] | select(.name | startswith("equal_")) | .measures.items_differing] | (length == 2 and all(. == 0)))' eval/out/p8-22/$pair-final/comparison.json || exit 1; done</automated>
    <fails_when>non-zero exit (a pair differs)</fails_when>
    <automated>for spec in hosted-cohere:rank_python hosted-cohere-no-cells:rank_python hosted-voyage:rank_python hosted-cohere-spans:rank_python threshold-none:rank_python cohere-no-key:rank_python translated-floor:rank_python lexical:rank_ts_refusal_legacy_rule bm25:rank_ts_refusal_legacy_rule local:rank_ts_rerank_local; do pair=${spec%%:*}; key=${spec#*:}; jq -se --arg k "$key" 'length >= 50 and all(.[]; .stage_counts.python_runtime[$k] == 1)' eval/out/p8-22/$pair-final/harness/python-$pair/traces.jsonl || exit 1; done && for ref in hosted-cohere:v2-default-similarity-floor-hosted-fake hosted-voyage:v2-similarity-floor-voyage-fake; do pair=${ref%%:*}; name=${ref#*:}; jq -se 'any(.[]; .stage_status.rerank == "ok")' eval/out/p8-22/$pair-final/harness/$name/traces.jsonl || exit 1; done</automated>
    <fails_when>non-zero exit: a Python trace of a hosted pair (or of `threshold-none`, `cohere-no-key`, `translated-floor`) without `rank_python`, of `lexical` or `bm25` without `rank_ts_refusal_legacy_rule`, of `local` without `rank_ts_rerank_local`, or a hosted reference run in which no rerank ran</fails_when>
    <automated>uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/out/p8-22/stage1-final && jq -e '.passed == true and ([.runs[].checks[] | select(.name | startswith("equal_")) | .measures | (.items_compared == 571 and .items_differing == 0)] | (length == 2 and all))' eval/out/p8-22/stage1-final/comparison.json && jq -se '(length == 571) and ([.[].stage_counts.python_runtime.rank_python] | all(. == 1))' eval/out/p8-22/stage1-final/harness/python-dense/traces.jsonl</automated>
    <fails_when>non-zero exit</fails_when>
    <automated>npx vitest run tests/rag/refusal tests/rag/rerank tests/rag/v2/rerank-stage.test.ts tests/rag/v2/rank-order.test.ts tests/rag/v2/rerank-standalone.test.ts tests/rag/v2/rank-local-idf.test.ts tests/rag/v2/rank-local-stats.test.ts tests/rag/v2/refusal-routing.test.ts && npm run test-rag -- --out eval/out/p8-22/smoke-final --gates-report-only false_refusal_rate && jq -e '.paired.all_zero == true' eval/out/p8-22/smoke-final/gate.json</automated>
    <fails_when>non-zero exit: the TS rank path or the default path changed</fails_when>
    <automated>npx next typegen && npx tsc --noEmit -p tsconfig.json && npm run typecheck:new && node scripts/ci/check-rag-boundary.mjs && node --test scripts/tests/check-rag-boundary.node-test.mjs && node scripts/ci/check-language-literals.mjs && node scripts/ci/check-zod-isolation.mjs && node scripts/check-config.mjs</automated>
    <fails_when>non-zero exit</fails_when>
  </verify>
  <acceptance_criteria>
    - `grep -c '"call"' rag-sidecar/src/rag_sidecar/contracts/retrieve.py` [HEAD=0 EXPECT>=1 @122a4567d]
    - `grep -c "recordRerankBodies" eval/harness/fake-edge.mts` [HEAD=0 EXPECT>=1 @122a4567d]
    - `grep -c "rerankEnv" eval/harness/python-retrieval.mts` [HEAD=0 EXPECT>=1 @122a4567d]
    - `grep -c "rerankUsageCounts" src/lib/rag/v2/stages/rank.ts` [HEAD=0 EXPECT>=1 @122a4567d]
    - the rerank request bodies recorded by the fake edge are equal strings for both arms on the hosted fixture items
    - the four hosted pairs and every 08-22 pair read 0 differing on both checks and pass the trace assertions; the stage-1 spec reads 571/0 with `rank_python` on every Python trace; generated files have no diff after `npm run gen:schemas`
    - the RED commit precedes the GREEN commit, and the SUMMARY quotes the RED failure line and names the one re-recorded `rank_stage` case
  </acceptance_criteria>
  <done>Python reranks through the hosted adapters equal to TS, refuses on the same cells, leaves local rerank and the legacy floor to TS, and a sidecar without a key hands the rank stages back to TS.</done>
</task>

<task type="auto">
  <name>Task 6: The hosted-rerank capability entry, when plan 08-24 has landed</name>
  <files>config/rag/python-runtime-capabilities.json, rag-sidecar/config/rag/python-runtime-capabilities.json, src/lib/rag/v2/python-capabilities.ts, tests/rag/v2/python-capabilities.test.ts</files>
  <read_first>
    - .planning/phases/08-python-retrieval-service/08-24-PLAN.md objective note on hosted rerank; 08-24-SUMMARY.md when it exists
    - config/rag/python-runtime-capabilities.json, src/lib/rag/v2/python-capabilities.ts, tests/rag/v2/python-capabilities.test.ts and rag-sidecar/tests/test_python_runtime_capabilities.py, when they exist
  </read_first>
  <action>
Why: 08-24 (wave 18) normally runs before this plan and, by its note, declares hosted rerank unsupported (code `rerank_hosted`) until this plan's hosted pairs pass; this task makes the declaration follow the proof.

If `config/rag/python-runtime-capabilities.json` does not exist, 08-24 has not landed: make no change and write in the SUMMARY that Task 6 did not apply and that 08-24 reads this SUMMARY. Otherwise, after Task 5's verify set passed: move the entry whose code is `rerank_hosted` from `unsupported` to `supported` (its one-line description says hosted Cohere and Voyage rerank, served by the sidecar), increment `version` by one, copy the file byte-equal to the sidecar copy, and change `python-capabilities.ts` and its test only where they pin the declared list against `PYTHON_RANK_TS_CODES` (Task 5 removed `rerank_hosted` from that list). Local BM25 rerank and the `legacy_rule` floor stay unsupported. Commit `feat(08-22c): ...` and update the SUMMARY with the old and new `version`.
  </action>
  <verify>
    <automated>if [ -f config/rag/python-runtime-capabilities.json ]; then cmp config/rag/python-runtime-capabilities.json rag-sidecar/config/rag/python-runtime-capabilities.json && jq -e '([.unsupported | .. | strings] | any(. == "rerank_hosted") | not) and ([.supported | .. | strings] | any(. == "rerank_hosted"))' config/rag/python-runtime-capabilities.json && npx vitest run tests/rag/v2/python-capabilities.test.ts && uv run --directory rag-sidecar --locked pytest -q tests/test_python_runtime_capabilities.py; else echo "08-24 not landed: Task 6 does not apply"; fi</automated>
    <fails_when>non-zero exit: the two copies differ, the hosted entry is still unsupported or missing from `supported`, or a capability test fails</fails_when>
  </verify>
  <acceptance_criteria>
    - when 08-24 has landed: `cmp config/rag/python-runtime-capabilities.json rag-sidecar/config/rag/python-runtime-capabilities.json` exits 0; `rerank_hosted` is under `supported` and not under `unsupported`; `version` is one more than at the commit before this task (`git show HEAD~1:config/rag/python-runtime-capabilities.json > eval/out/p8-22/capabilities-before.json && jq .version eval/out/p8-22/capabilities-before.json`)
    - when 08-24 has not landed: no file of this task changed, and the SUMMARY says so
  </acceptance_criteria>
  <done>The capability declaration says hosted rerank is served by Python exactly when the hosted pairs have proven it, or 08-24 is told to read this plan's SUMMARY.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| app to sidecar (`/v1/retrieve`) | the rank plan with the call action (provider, model, query for rerank, cells) crosses in the signed payload; the token binds the body (08-07) |
| sidecar to rerank vendors | query and candidate text leave the sidecar; vendor keys live on the new host |
| sidecar reply to app | the rerank scores and order and the refusal decision cross back; the app recomputes the order and consumes the decision |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-08-49 | Information disclosure | rerank keys or text handled on a new host | medium | mitigate | keys only as platform secrets through `SidecarSettings` (`COHERE_API_KEY`, `VOYAGE_API_KEY`), never in a request, a reply or a log (contract `extra="forbid"`, a payload with a key, token-like field or base URL rejected 422, route log-capture test); same vendors and data as today; the data-flow record is updated in plan 08-26; fixtures use the fake edge or stubbed transports only |
| T-08-79 | Elevation of privilege | the wired rerank channel used as an SSRF channel | medium | mitigate | owner-gated (08-22b Task 3, fixed-form line in this plan's precondition); base URLs only from sidecar settings (https or loopback http), fixed vendor paths, no redirects; nothing in a request names a URL; both boundary checkers run in the verify set |
| T-08-80 | Tampering | a malformed or hostile vendor reply that orders or refuses differently in Python | high | mitigate | zod-equivalent parsing with JavaScript number rules and the `completeScores` checks (08-22b), any violation skips the stage as TS does; the seam recomputes the order from the returned scores with `sortedByScore` and rejects a mismatch; shared call vectors with vendor 503, malformed body and timeout |
| T-08-81 | Denial of service | a slow vendor holding a Lambda invocation | low | mitigate | the rerank stage deadline is TS's rerank timeout (`asyncio.timeout` cancels and awaits the call); a timeout skips the stage; the hop timeout of plan 08-25 bounds the whole call |
| T-08-82 | Information disclosure | decline and unserved codes on the trace | low | accept | fixed codes only (`rank_python`, `rank_ts_<code>`), counts of 1, no content; `python_runtime` is excluded from comparisons and from the result status (D-35) |
| T-08-SC | Tampering | npm/pip/cargo installs | high | accept | no package is added by this plan (D-38) |
</threat_model>

<verification>
- `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` (where the `hidden-text` extra is not installed, run without it and say so, as 08-20 and 08-21 did)
- `npx vitest run tests/rag/v2/python-parity-rank.test.ts tests/rag/v2/python-core-rank.test.ts tests/rag/v2/python-core-seam.test.ts tests/eval-python-arm.test.ts tests/contracts.test.ts`
- `npm run gen:schemas` leaves no diff
- the eleven scratch pairs read 0 differing with the trace assertions passing; stage-1 spec 571/0 with `rank_python` on every Python trace; default smoke gate `paired.all_zero == true`
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `npm run typecheck:new`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-zod-isolation.mjs`, `node scripts/check-config.mjs`
- Guards: `git status --porcelain supabase` empty and no SQL file in the plan's commits (D-06); `src/app/api/chat/route.ts` untouched; no real key in this plan's commits (`git log -p <first commit of this plan>^..HEAD > eval/out/p8-22/plan-commits.patch` exits 0, then `grep -E '(COHERE|VOYAGE)_API_KEY.{0,4}[A-Za-z0-9_-]{24,}' eval/out/p8-22/plan-commits.patch | grep -v 'fixture-placeholder'` prints nothing; the fixture keys are the `*-fixture-placeholder-key-*` values of `fake-edge.mts` and the short `fixture`)
</verification>

<success_criteria>
Hosted rerank runs in Python equal to TS on shared call vectors and on four hosted fixture pairs, with no key in any request or reply; a sidecar without a key hands the rank stages back to TS with a named code; every 08-22 pair and the stage-1 spec still read 0 differing; and the capability declaration follows the proof when 08-24 has landed.
</success_criteria>

## Artifacts this plan produces

| Artifact | Kind | Consumed by |
|----------|------|-------------|
| `RetrieveRerankCall`, the record and call union, `unserved` and the Task 5 result members | contracts | both sides; plan 08-25 (production hand-off) |
| the call path of `run_core` and `RetrieveRpcClients.rerank()` | Python | `/v1/retrieve`, the eval worker |
| the call action of `pythonRankPlan`, `rerankUsageCounts`, the narrowed `stage_overrides` allowance of the seam | TS | plan 08-25 (re-check of the allowance for production) |
| `pythonWorkerRerankEnv`, `rerankEnv`, `recordRerankBodies` | eval harness | plan 08-26 (stage-4 spec runs) |
| the `rerank_hosted` entry under `supported` (when 08-24 has landed) | capability declaration | plans 08-25, 08-26 |

<output>
Create `.planning/phases/08-python-retrieval-service/08-22c-SUMMARY.md` when done (status `skipped` under the objective's skip rule). It records: the owner's 08-22b Task 3 line verbatim; the RED evidence of Task 5; every gate with its numbers (items compared and differing, the `rank_*` split per pair); the re-recorded `rank_stage` case; the accepted differences (Python does not follow vendor redirects, from 08-22b; vendor usage beyond 64 entries or 256-character keys is not carried; a non-finite span score or usage value fails the Python stage where TS would keep it); the vendor data-flow note for plan 08-26; the host-secret note for plan 08-29; the note for plan 08-25 that its production hand-off must re-check the narrowed `stage_overrides` allowance; and Task 6's outcome (versions, or "08-24 not landed").
</output>
