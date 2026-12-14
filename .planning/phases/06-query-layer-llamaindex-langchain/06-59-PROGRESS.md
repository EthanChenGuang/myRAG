# 06-59 progress note (Tasks 1 and 2 done; stopped before Task 3)

Branch `exec/06-59` from `plan/06-rewrite-ab` @ 342d13dd. Spend USD 0.00; no service, database, Vercel or provider call.

06-59 registration: commit=see `git log -1 --format=%H -- eval/decisions/06-rewrite-ab-prereg.md` (files commit ef896e4991d01908d633bff11f03c6fbd6a098ca)
06-59 spend: $0.00
06-59 proposal: not run (outcomes after amendment 2: ship_one_step | owner_decides | stop)
06-59 owner reading: no answer

## Task 1 (registration, arm files, rule tool)

- `eval/config/rewrite-ab/arms.json` and five runner files (`off`, `k`, `o`, `p`, `m`); K and O numbers copied by script from the proposal file, checked by test.
- `eval/harness/rewrite-ab-rule.mts` (`propose`), 14 tests in `tests/eval/rewrite-ab-rule.test.ts`.
- `eval/decisions/06-rewrite-ab-prereg.md` with `registered before run`, file hashes, the open subset line and notes N1 to N5.
- Plan amendment 1 records the dispatcher decisions.

## Task 2 (two default-off seams, pins)

- `RAG_QUERY_LLM_PROVIDER_ORDER=` (empty: today's provider block, byte for byte): config reader, `llm.ts`, deps rebuild, hash key only when non-empty; mirrored in `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (three places), Config UI, `config/rag/settings-classification.json` (query side), `scripts/rag/env-manifest.json`, the generated `rag-affecting.generated.json` and the generated table of `README_RAG_PIPELINE.md`.
- Eval-only `options.query_deadline_profile` and `stage_timeouts_ms.translate` in the Pydantic contract (schemas and Zod regenerated); the eval route refuses the option without both numbers (400, the generated Zod has no model validator); `run-layer.ts` applies the request numbers without `GROUP_DEADLINE_CAP_MS`, with the chat cache timeout (150 ms); hash key `deadlineProfile` only when present.
- Harness gap N1 closed: run-config keys `request_options` (query-layer keys only) and `include_answer: true`.
- Pins: condense only with history, monolingual never translates and reads no shares, speculative retrieval off by default.

## Gates (all foreground)

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- vitest: 11 files, 403 tests passed (new and touched files plus run-layer, llm, config, config-hash-query, router, deadline).
- `uv run --directory rag-sidecar pytest`: query contract files plus the new contract file, 87 passed; the full suite 4426 passed, the only failures are preflight tests that need the missing optional package `pypdfium2` (unrelated, same on the base).
- `check-config`, `check-settings-classification`, `check-rag-boundary`, `check-language-literals`, `check-zod-isolation`, `check-release-defaults`, `gen-vendor-doc --check`: ok.
- `phase_compare --spec eval/config/phase6-comparison.json --out eval/out/06-59-parity`: PASS (verdicts a to e).
- `git diff 88942a4b -- src/lib/rag/query/deadline.ts eval/config/latency-budgets.json eval/config/query-params.json`: empty; registration files unchanged since ef896e49.

## Findings for the owner before Task 3

- N3: pre-generation latency is recorded only on answered turns, so every arm whose latency is read asks for answers (P and M for timing, not judged).
- N4: `config/rag/price-table.json` has no generation price (`usd: null`). As registered, answer correctness then reads `not_measured (price_not_provided)` and the proposal is `keep_2000` by construction; the run would yield latency, completion and cut readings only. A price line committed before Task 3 changes that.
- Task 3 waits for the Vercel Git link of `rag-med` (dispatcher decision 4) and the owner's `CAP 06-59` and `START 06-59` lines.

## Amendment 2 (2026-12-14, before any measurement)

- Owner decision relayed by the dispatcher: latency limit is one_step's own 3200 ms; outcomes `ship_one_step` (quality gain shown, nothing worse), `owner_decides` (no difference or not measured; the tool never reverts), `stop` (anything worse or latency over 3200 ms). Rule tool version 2 and its 18 tests encode it.
- N4 closed: price lines from OpenRouter's public model list (read 2026-12-14) for `anthropic/claude-sonnet-4.5`, `google/gemini-2.5-flash-lite` and `openai/gpt-5-mini`. The repo default generator is over the USD 0.90 answer rule, so the runner files pin the substitute `google/gemini-2.5-flash-lite`.
- N3 accepted. The rag-med Git link is reported reconnected by the dispatcher (14:50Z).
- Cost estimate about USD 3.15 (judge about USD 2.80, uncertain 1.40 to 5.60). Cap needed to measure answer correctness: `CAP 06-59 $3.50`; at USD 1.00 the outcome is `owner_decides` by construction.

## Amendment 3 (2026-12-14, before any measurement)

- `ship_one_step` needs an answer-correctness gain; a Recall@10 gain alone gives `owner_decides`. Rule tool version 3, 19 tests. Substitute generator accepted. Task 3 waits for the owner's `CAP 06-59` and `START 06-59` lines typed in this session.
