---
quick_id: 261202-gcr
slug: golden-cross-review
status: complete
base: 7417cc15
completed: 2026-12-03
plans: [08.1-25, 08.1-26]
plan_head_before_08.1-26: 5b3ae80a
---

# Quick 261202-gcr: golden cross-review tool (plans 08.1-25 and 08.1-26)

`python -m rag_eval.golden_review` reviews a machine-drafted golden file. Three judges review each item: two Claude models in Message Batches on one account, and one model of another vendor through the router. The owner spot-checks the result on a page that works on a phone, and the tool then writes a reviewed file. Each judge and the translator has its own budget, cumulative over the run directory, and a call that does not fit is never started. Every test uses a fake transport or a fake SDK client. **Nothing was sent to any provider, no key value was read, and no database was written.**

Branch `quick/golden-cross-review`, from origin/main `7417cc15`. Commits:
- `877080b0`: plan 08.1-25 task 1, the contracts (`rag_sidecar.contracts.golden_review`, with regenerated schemas, Zod and samples), the package with fake judges, and the end-to-end fixture review.
- `241e39aa`: plan 08.1-25 task 2, tests for the consensus rules, audits, decisions import and fix round. Every queue version is kept.
- `fa65670c`: plan 08.1-25 task 3, the near-duplicate filter, the `estimate` command, and the guards (exit 6 on every command, the output grep).
- `5b3ae80a`: build notes. The orchestrator read the router docs; the executor had no web access.
- `b201883e`: plan 08.1-26 task 1, the router judge and the `judge` command.
- `4719009e`: plan 08.1-26 task 2, the Anthropic batch judge, the translator and the credential check.
- The tip holds plan 08.1-26 task 3 (the owner page, the drafter option, the AGENTS.md row) and this summary.

## Change

### Plan 08.1-25 (contracts, pipeline, fixture review)
- **Contracts:** GoldenReviewConfig, ReviewJudge, ReviewPacket, JudgeVerdict, JudgeRecord, ConsensusRecord, ReviewQueue, OwnerDecisionFile, ReviewLedgerEntry, ReviewReport and PrepareReport. They are registered in `export_schemas.py`, and the vitest test is `tests/rag/golden-review-contracts.test.ts`.
- **Package `eval/src/rag_eval/golden_review/`:**
  - `prepare` builds the packets: quotes resolved in the chunk export, candidates taken from the pool run files and the lexical run file, packet hash, `--only-split`, and `--near-dup-against`.
  - Fake judges, then consensus (rule U and rule M, independence and correlation checks), then the queue (audit samples first).
  - Decisions import, one fix round, `assemble` (kept lines are copied as bytes), and `report`.
  - `estimate`, and `run --fixture`.
- **Defaults:** `eval/config/golden-review.json` has null prices and zero budgets, so the repository default cannot send.

### Plan 08.1-26 task 1: router judge (`openrouter_client.py`, `dispatch.py`)
- **Request:** one chat-completions request per packet. It carries the pinned model, the judge prompt and rubric as the system message, and the packet as the user message.
  - `response_format`: `json_schema` with the strict JudgeVerdict schema.
  - `provider`: built only from the contract fields: `order`, `allow_fallbacks: false`, `data_collection: "deny"`, `require_parameters: true`, and `zdr` only when the config sets it true.
  - `reasoning.effort` is always sent. `temperature` and `seed` are sent only when configured.
- **Answers:**
  - A model id that does not begin with the pinned id is `model_mismatch`.
  - Invalid JSON, or a verdict that fails the contract, is `invalid_output`.
  - `finish_reason: length` is `truncated`.
  - A 404, or a 4xx whose message names no endpoints or the data policy, is `policy_unavailable`: the run stops at once with exit 4.
  - The router's own `usage.cost` is kept beside the verdict file in `verdicts/<key>.router-cost.jsonl`. The record's cost uses the configured price.
- **Retries:** a 429 or 5xx is retried with the shared back-off from `finetune/llm.py` (`retry-after`, otherwise exponential). An unusable answer is tried again at once. Each item gets at most `max_attempts` across runs, one record per attempt.
- **Budget:** a `DollarBudget` starts charged with the cost of every earlier record of the judge (both rounds, every attempt). Calls run through `BudgetedCalls`, which reserves each estimate before the call starts. A call that does not fit stops the run with exit 3 and reports the items left. `--budget-usd` can only lower the configured limit; a higher value exits 2.
- **Options:** `--limit` with `--order-seed` takes the first items of a seeded order, and a later run skips them. `--fixes` judges the fix round.
- **Key:** read from `OPENROUTER_API_KEY` by the command. It is sent only in the Authorization header and appears in no record, file or output.
- **Router API facts:** taken from `08.1-26-BUILD-NOTES.md` (the orchestrator read openrouter.ai/docs on 2026-12-03). This executor had no web access and used those notes as the router reference.
- **Package:** extra `review` in `eval/pyproject.toml`: `anthropic==2.12.0` and `httpx==0.28.1`, the two pins the `draft` extra already has. The lock was refreshed; no new package.

### Plan 08.1-26 task 2: Anthropic judge, translator, credential check
- **`credentials.py`:**
  - `PROXY_PLACEHOLDER_KEY = "sk-ant-proxy-injected-placeholder"` and `PROVIDER_BASE_URL`.
  - The refused names: `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `FT_ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL`.
  - `assert_proxy_route()` checks only whether a name is present and raises with the name, never the value.
- **`anthropic_client.py`:**
  - **Client:** every client is built with the placeholder and the provider base address, after the route check. The module reads no environment variable.
  - **Batches:** `messages.batches.create` with one request per pending packet. The custom id holds the item id, the attempt and a short hash. Polling uses `retrieve` and stops at `processing_status == "ended"`; `--no-wait` skips it. `results` is keyed by custom id, in any order. An open batch is kept under `batches/<owner>/<batch id>.json` until collected. Its items are not sent again, and its reservation counts toward the limit.
  - **Request body:** a system text block with `cache_control` `{type: ephemeral, ttl: 1h}`, and `output_config` with an explicit `effort` and a `format` `json_schema` passed through `anthropic.transform_schema`. Replies are validated against the full contract. No `temperature`, `top_p`, `top_k`, `thinking`, `tool_choice` or `fallbacks`.
  - **Results:** `stop_reason` refusal is `refusal` and `max_tokens` is `truncated`. Errored, canceled, expired or missing results are `http`.
  - **Cost:** batch price (50 percent), with cache reads at 0.1x and 1-hour cache writes at 2x the input price. The whole batch estimate is reserved before the batch is created. A batch that does not fit is cut to the items that fit, and the command exits 3 after submitting them.
  - **`batch` false:** plain `messages.create` requests with the same body, through the same `dispatch` loop as the router judge.
  - **Two Anthropic judges:** J-A and J-B each get their own batches, verdict files, custom ids and cumulative budgets.
- **`translate.py`:** for each queue item it builds segments: question, expected answer, evidence passages and quotes, the proposed corrections, and every judge's reasons. It stores one structured translation per target language in `translations/<language>.jsonl`. A reply whose segment ids differ is `invalid_output`. The translator follows the same resume rule and has its own cumulative budget. `estimate` now counts translator calls from what is still missing and uses the measured output tokens.
- **Commands:** `collect --run --config --judge`, `translate --run --config [--budget-usd] [--no-wait]`, and `credential-check`.
  - `credential-check` makes one `models.with_raw_response.list()` call. On 401 or 403 it waits and retries for up to 3 minutes, then exits 4.
  - It prints `organization ends <last six>` from `anthropic-organization-id` and the model count. Without that header it prints `organization: not named by the response (call at <UTC time> UTC)`. Nothing of any key is printed.
- **SDK names:** from the claude-api skill (Python batches, structured outputs, prompt caching), checked in the installed `anthropic==2.12.0` source:
  - `messages.batches.create/retrieve/results`, `OutputConfigParam.effort` and `.format`, and `CacheControlEphemeralParam.ttl` `"5m"|"1h"`;
  - `StopReason` including `refusal`, `models.with_raw_response`, `transform_schema`;
  - an explicit `api_key=` is not overridden from the environment.
  - Nothing was missing, so there was no checkpoint and no pin change.

### Plan 08.1-26 task 3: owner page, drafter option, scripts row
- **`queue_page.py`:**
  - **Self-contained:** one file with one meta CSP: `default-src 'none'`, script and style allowed only by their SHA-256, and `connect-src`, `img-src`, `form-action` and `base-uri` all `'none'`. It has no `src` or `href` attribute and no form field of any kind. Every text is escaped.
  - **Per item:** the original question, expected answer and evidence (with the quote marked), beside the translations of each target language. Also each judge's criteria and reasons (with their translations), the candidates a judge named, and the corrections.
  - **Controls:** all buttons: accept, drop, skip, one fix button per correction, previous, next, export and copy. A status line shows progress.
  - **Progress and export:** progress is kept in `localStorage` under `golden-review:<queue sha>`. Export downloads `decisions-<first 8>.json`, and copy puts the same text on the clipboard. The pure `exportDecisions` function sits between the `export:begin` and `export:end` markers.
  - **Layout and accessibility:** a single column that widens at 64rem, light and dark by `prefers-color-scheme`, `min-height:44px` buttons, `:focus-visible` outlines, and `overflow-wrap:anywhere`.
  - `queue` regenerates the page with any translations present.
- **Drafter:**
  - `DraftConfig.claude_categories` (unset: `_system_prompt` is byte-identical, pinned by sha256 in the test; a subset lists only those; unknown, empty or repeated names are refused at load).
  - `--proxy-credential` on the draft command: the route check, then a client with the placeholder and base address passed to `draft_with_claude`. It asks for no key variable and exits 3 (the key exit code), naming the variable, when a refused name is set. Without the option the command is unchanged. The paraphrase command is untouched.
- **`AGENTS.md`:** one row in the scripts table for `uv run --directory eval python -m rag_eval.golden_review`.

## Tests

- `eval/tests/test_golden_review_openrouter.py` (21 tests, `httpx.MockTransport`; a fixture makes any real `httpx.HTTPTransport` request fail the test):
  - the request body and provider block, and the optional fields;
  - record and cost, and the router cost kept beside it;
  - the four error kinds;
  - 429/5xx back-off, `max_attempts` across runs, and `policy_unavailable` (404, and a 400 naming no endpoints) stopping with exit 4;
  - another 4xx is not retried;
  - the cumulative budget, the lower-only `--budget-usd`, the exit-3 stop with items left, and null prices;
  - `--limit` with `--order-seed`, and `--fixes`;
  - the key in no file or output, a missing key, and an unknown judge.
- `eval/tests/test_golden_review_anthropic.py` (30 tests, a fake SDK client that records requests and serves canned batches):
  - the batch body and the forbidden keys;
  - placeholder-only client construction;
  - `--no-wait` with `collect`, results in reverse order;
  - every result kind, and batch cost with cache tokens;
  - the batch cut to what fits (exit 3), and the cumulative limit including open batches;
  - plain requests when `batch` is false;
  - two Anthropic judges with separate budgets and models, and an explicit effort;
  - a set refused name stops `judge` before any client exists (each name);
  - `credential-check` in a child process with a real-looking value under each refused name: exit 2, value not printed;
  - no environment read in the client module;
  - `credential-check` with the header, without it, the proxy-minute wait, and the 3-minute give-up (exit 4);
  - the translator: one record per item and language, an invalid reply retried as attempt 2, its own budget.
- `eval/tests/test_golden_review_queue_page.py` (9 tests):
  - CSP and no other-origin reference; no form tag and nothing editable; labelled buttons, fix buttons included;
  - original, translations, judges and the mark on each item; hostile text escaped;
  - phone, focus and dark rules present;
  - the export function run under `node --input-type=module`: it validates as OwnerDecisionFile, `decide` accepts it, and the download name carries the hash prefix.
- `eval/tests/test_draft_categories.py` (10 tests): the byte-identical prompt, a subset, refusal of unknown names, the narrowed prompt sent, and `--proxy-credential` (placeholder only, each refused name stops with exit 3, the key still asked for without the option).
- Changed: `eval/tests/test_golden_review_packets.py`. The stub test for `judge`/`translate` became "nothing pending builds no client and writes nothing", and the output grep now also runs `judge`, `translate` and `collect`.

## Gates run

- From `eval/`, `uv run --extra review --extra draft pytest -q tests/test_golden_review_*.py tests/test_draft_*.py`: 299 passed.
- With `--extra review`, `tests/test_golden_review_*.py tests/test_draft_categories.py tests/test_draft_cli.py tests/test_draft_writer.py`: 265 passed. That venv still held `ragas` from an earlier `--extra draft` run. In a venv synced exactly to `review` (`uv sync --extra review`), the pre-existing `test_pinned_synthesizer_forces_style_and_length` fails on `ModuleNotFoundError: ragas` (observed earlier in this task; see deferred-items.md).
- Task verify chains:
  - task 1: 26 passed, ruff clean, extra check exit 0;
  - task 2: 37 passed, ruff clean; the placeholder and names are in credentials.py and there is no environment read in anthropic_client.py.
- `ruff check src/rag_eval/golden_review` and the new tests: clean. `ruff check src/rag_eval/draft`: three pre-existing findings in `ragas_drafter.py` and `writer.py`, files not touched here (deferred-items.md).
- `npm run gen:schemas`: no diff.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `node scripts/ci/check-language-literals.mjs`, `check-rag-boundary.mjs`, `check-zod-isolation.mjs` and `node scripts/check-config.mjs`: all ok.
- No file under `.planning/proposed/` changed on this branch.

## Deviations

- **08.1-25: queue kept working.** Plan 08.1-25 had the queue minimal. `queue` stayed a working command (tasks 1 and 2 used it), and plan 08.1-26 completed its page.
- **08.1-25: near-duplicates.** `--near-dup-against` compares questions against the golden files given, plus this file's items that already got a packet. It does not compare against other sources.
- **08.1-25: estimate assumptions.** Output tokens are the judge's `max_output_tokens` until records of that judge exist, then their measured mean. Prompt files are counted at the default characters-per-token ratio. The translator is counted per queue item and target language (now with measured output once translations exist).
- **08.1-26: new module `dispatch.py`.** It is not in the plan's file list. It holds the budgeted per-attempt loop shared by the router judge and plain Anthropic requests, and `DollarBudget`, a `Budget` subclass that reserves and charges dollars (batch prices and cache tokens do not fit a `Usage`). `cli.py` builds `DollarBudget(...)`.
- **08.1-26: router cost.** The router's own cost figure is stored beside the verdict file (`*.router-cost.jsonl`), because `JudgeRecord` has no field for it and the contract was not changed.
- **08.1-26: Anthropic cache prices.** The config has no cache prices. Cache reads are charged at 0.1x the input price (the highest documented read share; the skill lists 0.025x for Fable 5.2 and 0.05x for Opus 5.5) and 1-hour cache writes at 2x. Batches are charged at 50 percent. The reservation counts the system prompt as a cache write. Both are conservative.
- **08.1-26: translator settings.**
  - `TranslatorConfig` has no effort field, so the translator sends `effort: "medium"` explicitly (the documented default of `claude-opus-5-5`, the configured translator). The owner should confirm this request setting.
  - The translator always uses Message Batches. Only route `anthropic_direct` is served for it; a router translator exits 2.
  - The translation records are a local Pydantic model in `translate.py` and are not a sidecar contract.
- **08.1-26: Anthropic `temperature` or `seed`.** A judge on route `anthropic_direct` that sets either is refused with exit 2 instead of silently dropping it. Effort `minimal` is refused there too.
- **08.1-26: the `transform_schema` helper.** The skill states that the SDKs move unsupported schema constraints out of the schema and validate them client-side. The exported helper that does this, `anthropic.transform_schema`, was found in the installed 2.12.0 source; it is not named in the skill.
- **08.1-26 task 2: TDD order.** The client module was written before its test file in the same task. The tests were then written against the behaviour list and all pass. Tasks 1 and 3 were test-first (RED observed: import error in task 1, and 12 failures plus 6 errors in task 3).
- **Glob in the verify commands.** The plan runs them from the repository root with `--directory eval`, where `tests/test_golden_review_*.py` does not expand. They were run from `eval/` (deferred-items.md).
- **No STATE.md or ROADMAP.md update.** Phase 08.1 lives under `.planning/proposed/`, which this task must not change.

## Operator notes

- **Route.** Anthropic calls take one route: save the credential through the environment's secure form for host `api.anthropic.com`, header `x-api-key`. Unset `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `FT_ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` in the shell that runs the tool. In this container `FT_ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` are set (names only were checked), so every Anthropic command here exits 2 until they are unset.
- **Order of commands.** `credential-check` (the owner compares the six characters or the call time with the console), `estimate`, then `judge --limit 20 --order-seed <n>` (pilot), `judge` for each judge, `collect` for a batch run with `--no-wait`, `consensus`, `queue`, `translate`, then `queue` again so the page shows the translations, then `decide`, `judge --fixes`, `assemble` and `report`.
- **Budgets and prices.** The repository config has null prices and zero budgets, so nothing can be sent until the owner sets them.

## Code review

**Review.** `261202-gcr-REVIEW.md` was written at head bc31261d, against plans 08.1-25, 08.1-26 and 08.1-24-P37-DRAFT. It has 22 findings: 1 critical, 11 warnings and 10 info. Its fix log maps each finding to its commit or deferral.

**Fixed.** 15 findings were fixed, one commit each. Every fix has a regression test that was seen failing first. Nothing was sent to any provider.
- `18c42a26` CR-01: decisions files merge in import order (`decisions-<sequence>-<hash12>.json`). A later skip never overrides an earlier decision. A refused file is never stored, so it no longer blocks `decide` and `assemble`.
- `734dc83b` WR-01: a 401, 402 or 403 stops the run with exit 4 and its record is not written, so no attempt is counted. Exit 4 matches `credential-check`, as documented in `errors.py`. A judge run with requests and no verdict also exits 4.
- `ac82e528` WR-02: `ReviewQueueEntry.packet_sha256` and `verdicts_sha256` are new contract fields (schemas, Zod and samples regenerated). A decision on an entry that changed since is stale and not applied.
- `dc800385` WR-03: SDK errors on batch create, retrieve and results (judge and translator) are mapped to class name and status only. 401, 402, 403, 429, 5xx and connection errors exit 4; any other 4xx exits 2.
- `b67bddd0` WR-04: a billed batch result whose packet is gone is still recorded and charged. Matched records are checked against their packet.
- `22edb3da` WR-05: `<run>/.locks/` holds an `fcntl` lock per judge key (`judge`, `collect`), one for `translator` and one for `decisions`. A second holder exits 2.
- `837629a5` WR-06: plain Anthropic requests reserve the system prompt at the 2x cache-write price.
- `ddf46d49` WR-07: the second audit sample is drawn only while the first reads `second_sample`, and it is recorded in `audit-second.json` and kept by later `queue` runs.
- `9fa250a2` WR-08: `--only-split` takes `dev` only and never contradicts a configured value. `ConsensusConfig.only_split` is `"dev"` or null (contract change, schemas and Zod regenerated).
- `2f44bfc9` WR-09: the page shows only translations whose `source_sha256` is the current one.
- `1858e22e` WR-10: no no_answer quota line when `no_answer` is not chosen (the unset prompt stays byte-identical). Drafted items of unchosen categories are rejected.
- `a3154022` WR-11: the translator's recorded cost covers every `translations/*.jsonl`.
- `ae484d40` IN-05: an empty second sample is read as (0, 0, 0), so the audit resolves.
- `32869ce1` IN-06: the quote is marked on the raw text, also after the matcher's normalisation, and never inside an entity.
- `2f0ba593` IN-10 (part): `<html lang="en">`.

**Needs human verification.** WR-01, WR-02 and WR-07 change decision and exit logic. Their tests cover the cases listed in the review, but a person should confirm them before plan 08.1-27 uses the tool.

**Deferred.** No behaviour changed for these; the reasons are in the fix log.
- IN-01: prefix model check, as the plan states. Equality is not trivially compatible with dated ids.
- IN-02: strict router schema. It cannot be verified without a router call; check it in the pilot.
- IN-03: estimate prices and translator segments.
- IN-04: translate prompt hash on the records.
- IN-07: correction candidates shown and translated.
- IN-08: owner decision.
- IN-09: no fix required; measure in the pilot.
- IN-10 (rest): provisional batch state before create, and `ANTHROPIC_LOG`.

**Behaviour notes for the operator.**
- `decide` reads only the files it stored itself.
- A run directory gains `.locks/` and, after a second sample, `audit-second.json`.
- `queue --second-sample` is refused unless the first audit asks for a second sample.
- Queue files written before WR-02 no longer validate. No real run exists yet.

**Gates after the fixes (head 2f0ba593).**
- Eval suite (`tests/test_golden_review_*.py tests/test_draft_*.py`): 336 passed (299 before).
- `ruff check src/rag_eval/golden_review`: clean.
- `npm run gen:schemas`: no diff.
- vitest `golden-review-contracts`: 18 passed.
- Sidecar `-k "schema or contract"`: 1536 passed, 1 skipped.
- `npx next typegen && npx tsc --noEmit`: 0 errors.
- `check-language-literals`, `check-rag-boundary`, `check-zod-isolation` and `check-config`: ok.

## Self-Check: PASSED
