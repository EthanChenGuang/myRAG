---
review: merge-train-59 / origin/plan/medical-golden-review
reviewed: 2026-12-04T00:00:00Z
merge_base: c5308abcdbb1c084b6cfde6b8fcfa6d8e6111bf3
depth: standard (cross-file for budget, dispatch and bundle paths)
files_reviewed: 43
status: issues_found
findings:
  critical: 0
  high: 0
  medium: 4
  low: 9
  total: 13
---

# Merge train 59: code review of `origin/plan/medical-golden-review`

**Scope:** the 43 product files listed in `review-files.txt` (diff `origin/main...origin/plan/medical-golden-review`):
`eval/src/rag_eval/golden_review/*` (new), `eval/src/rag_eval/finetune/*` (concurrency, denoise, `mine --pairs-only`,
`evaluate --device`, 429/529 retry), `eval/src/rag_eval/draft/*`, the sidecar contracts (`golden_review.py`,
`finetune.py`, `samples.py`, `export_schemas.py`), `src/lib/rag-eval/contracts.generated.ts`,
`src/lib/rag/finetune/bundle-io.ts` and `embed-queries.ts`. Generated `*.schema.json` files were not reviewed. Files
were read from the branch with `git show`; no branch was checked out and no test was run.

## Summary

No critical or high finding. Keys are handled well: the Anthropic key comes from `MYRAG_EVAL_ANTHROPIC_KEY` only
(`credentials.py`), refuses other key variables and a foreign `ANTHROPIC_BASE_URL`, and rejects characters a header
cannot carry. The OpenRouter key goes only into the `Authorization` header. SDK and HTTP errors are reported by class
and status code only. Every paid path is budgeted: null prices, a NaN or infinite limit, and a `--budget-usd` above
the registered limit all refuse (checked: pydantic rejects `NaN` prices and `Budget` rejects non-finite limits). The
committed `eval/config/golden-review.json` ships with null prices and `budget_usd: 0`, so nothing can spend until the
owner fills them in. The owner page escapes every text and has a strict hash-based CSP. Nothing in scope touches the
app's request path. The only default changes are eval-side: `evaluate` now picks the detected device, and the
fine-tune client now retries 429 and 529 errors.

Prior review (`261202-gcr-REVIEW.md`): CR-01, WR-01 to WR-11, IN-05, IN-06, IN-08 and IN-10 are fixed on the branch
(commits `3de92421b` to `0b97fdb2a`; checked in code for CR-01, WR-01, WR-02, WR-04, WR-05, WR-06, WR-08, WR-10,
WR-11, IN-05 and IN-08). IN-01, IN-02, IN-04 and IN-07 are still open; they appear below as L-01 to L-04. IN-03 and
IN-09 are still present but harmless (IN-03 over-states batch cost; IN-09 is only a cost note).

## Medium

### M-01: A request that was never sent is charged as spent, permanently, and uses up the item's attempts

**File:** `eval/src/rag_eval/golden_review/openrouter_client.py:187-190`; `eval/src/rag_eval/golden_review/anthropic_client.py:283-289`; `eval/src/rag_eval/golden_review/dispatch.py:174-175,188`; `dispatch.py:36-46` (`recorded_cost`)

**Issue:** `OpenRouterJudge.send` treats every `httpx.HTTPError` as `billed_unknown=True`. That includes `ConnectError`
(the request never reached the router) and `LocalProtocolError` (for example, an `OPENROUTER_API_KEY` with a trailing
newline; unlike the Anthropic key, this key gets no header check). `AnthropicJudge.send` does the same for any exception
without an int status, and for every status of 500 or above, including 529 `overloaded`, which Anthropic does not bill.
`run_judge` then writes the item's full worst-case estimate (system prompt, packet and all `max_output_tokens`) into the
record's `cost_usd`. Because `recorded_cost` sums `cost_usd` over every record in the run directory, that phantom spend
counts against the judge's cumulative limit forever. Each retry also uses one of the item's `max_attempts`.

**Failure scenario:** the network drops, or the router key was pasted with a newline, during
`judge --judge J-G` on 266 packets. For each packet in turn, the run makes 3 attempts with back-off and charges about
`8000 × output price` per attempt, until the budget stops it (exit 3). The registered J-G limit (USD 15 proposed) is
now used up by money that was never spent. The judge cannot run again unless someone raises the registered limit or
deletes verdict records, which breaks the cumulative-spend trail of G24-6. Every packet it reached also has its 3
attempts used up and reaches the owner queue with gap `http`.

**Fix:** charge an estimate only when the request may have reached the provider. Treat `httpx.ConnectError`,
`httpx.LocalProtocolError`, `anthropic.APIConnectionError` with no response, and HTTP 529 as unbilled
(`billed_unknown=False`). Also add a circuit breaker in `run_judge`: after K consecutive `http` errors with no verdict,
set `stop` and exit 4 without recording more attempts, the way 401/402/403 already do.

### M-02: Switching a judge from `batch: true` to `false` while a batch is open sends the same packets twice and can exceed the limit

**File:** `eval/src/rag_eval/golden_review/cli.py:330-335`; `eval/src/rag_eval/golden_review/dispatch.py:70-75,150`

**Issue:** only `_judge_batch` adds open-batch reservations to `prior_usd` and leaves out packets already in flight.
The plain path calls `dispatch.judge_budget(run_dir, judge, limit)` with the default `open_reserved_usd=0.0`, and
`run_judge` calls `pending_packets(...)` without `in_flight`. Batch state is kept per judge key
(`batches/<key>/`), so the plain path could see it but does not read it.

**Failure scenario:** the owner submits J-A as a batch with `--no-wait` (USD 20 reserved of a USD 26 limit), then sets
`batch: false` to get results faster and runs `judge --judge J-A`. The plain run sees USD 0 committed, sends the same
packets again with up to USD 26 in reservations, and the batch is still billed when it ends. Total spend is about USD 46
against a registered USD 26 limit. The duplicate records are only de-duplicated by attempt number afterwards.

**Fix:** in `_cmd_judge`, read `anthropic_client.open_batches(run_dir, judge.key)` for every route. Pass
`open_reserved_usd=sum(s.reserved_usd ...)` to `judge_budget`, and pass the in-flight `(round, packet_sha256)` set to
`pending_packets` in `run_judge`. Alternatively, refuse a plain run while that key has an open batch (exit 2: "collect
first").

### M-03: `queue` and `assemble` trust `consensus.jsonl` without checking it against the current packets and prompt

**File:** `eval/src/rag_eval/golden_review/pipeline.py:171-202` (`run_queue`), `:399-420` (`run_assemble`); `eval/src/rag_eval/golden_review/ledger.py:181-231` (`settle`)

**Issue:** `consensus_class` comes from the `consensus.jsonl` written by the last `consensus` run. `run_queue` and
`run_assemble` reload packets and judge records but never compare `row.packet_sha256` with the current packet, or the
row's basis with the current `judge_prompt_sha256`. `settle` keeps every `consensus_keep` row and copies its source line
into the reviewed file. The golden file is checked against `prepare.json` (`_golden_source`), but consensus is not
checked against packets.

**Failure scenario:** the owner re-runs `prepare` with a newer chunk export, so the evidence chunks and the packets
change. Or the owner bumps `prompts.version` after a rubric change. They then run `judge` (new packets have no
records yet) and go straight to `queue`/`assemble`, forgetting `consensus`. The stale rows still read `consensus_keep`
for items no judge has seen in their current form, so those items are written into `reviewed.jsonl` as `kept_consensus`
and counted by G24-2 as cross-reviewed. If `prepare` dropped an item that a stale row lists as a keep, `run_queue`
raises `KeyError` at `strata[row.item_id]` (`consensus.py:160`) and prints a raw traceback.

**Fix:** in `run_queue` and `run_assemble`, refuse (InputError, exit 2, "run consensus again") when any
non-mechanical row's `packet_sha256` is not the current packet's hash for that item, or when the item set differs. Also
record `judge_prompt_sha256` on each ConsensusRecord, or in a consensus header, and compare it.

### M-04: `finetune evaluate` silently moved from CPU to the detected accelerator

**File:** `eval/src/rag_eval/finetune/evaluate.py:608-616,673`

**Issue:** before this change, `_load_hub_encoder` and the fine-tuned encoder always ran on `device="cpu"`. Now
`resolve_device(None)` returns `detect_device()`, which is `cuda` or `mps` when present, so the default changed with no
opt-in. Offline eval reports feed the model card and the EMB-05 evidence chain. MPS and CUDA kernels (TF32 on Ampere,
for example) do not give bit-identical embeddings to CPU, so a rerun of an earlier evaluation on the same host can now
produce different metrics and break paired comparisons against reports made on CPU. The report does not record which
device made it; the device appears only on stderr.

**Fix:** keep `cpu` as the default and make the accelerator an explicit `--device auto|cuda|mps`. If the new default
stays, write `device` into the offline eval report and refuse to compare reports made on different devices.

## Low

### L-01 (prior IN-01, open): the model check accepts any id that starts with the pinned id

**File:** `eval/src/rag_eval/golden_review/anthropic_client.py:205`; `eval/src/rag_eval/golden_review/openrouter_client.py:229`
**Issue:** `model.startswith(pinned)` accepts, for example, `google/gemini-3.1-pro-preview-0815` for the pinned
`google/gemini-3.1-pro-preview`. If the router serves a newer snapshot under an extended id, it is recorded as the
pinned judge, against G24-4 ("a judge is one pinned model").
**Fix:** require `model == pinned`, or allow only a documented date-suffix pattern. Record the served id, which is
already done.

### L-02 (prior IN-02, open): the router request sends the raw pydantic schema with `strict: true`

**File:** `eval/src/rag_eval/golden_review/openrouter_client.py:88`
**Issue:** `JudgeVerdict.model_json_schema()` contains `pattern`, `maxLength`, `$defs` and optional fields. Strict mode
in many providers refuses these with a 400. `_retry_delay` returns None for a 400, so each packet records one
non-retryable `http` attempt, and the run ends with exit 4 only after every packet has used one attempt.
**Fix:** send a strict-compatible transform, as the Anthropic path does with `anthropic.transform_schema`, and keep the
full validation local. Also stop the run on the first 400 that is not a policy error.

### L-03 (prior IN-04, open): translations are not bound to the translate prompt

**File:** `eval/src/rag_eval/golden_review/translate.py:60-72,217-231`
**Issue:** `TranslationRecord` has no prompt hash, and `_pending` and `latest_translations` match on `source_sha256`
only. After an edit to `translate_system.txt` (and its pinned hash), old translations still count as done and the page
shows them.
**Fix:** store `_translate_prompt(config)` on each record and match on it.

### L-04 (prior IN-07, open): a correction's candidate passage is shown only when a judge also named it

**File:** `eval/src/rag_eval/golden_review/queue_page.py:274-292`
**Issue:** `named` is built from `also_answers` and `conflicts` only. An `evidence_add` or `evidence_replace` that
names a candidate missing from those lists shows only the quote, so the owner picks a fix without seeing the passage
it comes from. Candidate passages are also never translated (`translate.segments_for`).
**Fix:** add `correction.candidate` to `named`, and add candidate segments to the translation request.

### L-05: in `generate` and `filter`, an LLM failure throws away paid results that are still in flight

**File:** `eval/src/rag_eval/finetune/generate.py:450-466`; `eval/src/rag_eval/finetune/filters.py:518-527`
**Issue:** with `max_concurrency > 1`, the consumer stops at the first `LLMCallFailed` (`break` or `return`). The
generator's `finally` waits for the remaining futures and charges their usage, but their results are never written
to the cache. The next run pays for them again, up to `max_concurrency - 1` calls per failure.
**Fix:** after a failure, keep iterating until the in-flight calls drain, and cache every successful result before
stopping.

### L-06: `judge_record` can raise on an unusual model id in the error branch, which blocks a batch for good

**File:** `eval/src/rag_eval/golden_review/anthropic_client.py:233-238`
**Issue:** the verdict branch retries with `model=None` when `ModelId` validation fails. The error branch
(`refusal`, `truncated`, `model_mismatch`) builds `JudgeRecord(**fields, error=...)` without that fallback. A response
`model` of 128 characters or fewer that does not match `LLM_MODEL_ID_PATTERN` raises `ValidationError`. In
`collect_judge_batch` this happens before any record is appended or `mark_collected` runs, so the batch stays open, its
reservation stays charged, and every later `collect` fails the same way. On the plain path, the paid response is lost
(exit 2).
**Fix:** check `model` against the pattern once, as `openrouter_client._parse` does (`_MODEL_ID.fullmatch`), before
building any record.

### L-07: the fine-tune client now retries 429 and 529 by default

**File:** `eval/src/rag_eval/finetune/llm.py:41-72,288-308`
**Issue:** `AnthropicQueryLLM._call` used to fail the command on the first 429 or 529 (exit 1). It now waits and
retries up to 6 times (at most 120 s each) with no switch. The effect is benign (no billed retries) but changes the
command's runtime and exit behaviour.
**Fix:** none needed for correctness. Mention it in the fine-tune docs or the command help.

### L-08: the vendor data-flow inventory does not list the eval Anthropic route

**File:** `config/rag/vendor-data-flow.json` (no change on the branch) vs `eval/src/rag_eval/golden_review/anthropic_client.py`, `translate.py`, `eval/src/rag_eval/draft/cli.py:69-76`
**Issue:** the golden review sends questions, expected answers and chunk text to `api.anthropic.com` (Message Batches,
plain requests and the translator) under `MYRAG_EVAL_ANTHROPIC_KEY`. The `anthropic` inventory entry names only the
"direct Claude Citations answer path". The `judge` entry covers the OpenRouter judge. `docs/vendor-data-flow.md` is
generated from this file, so the new medical-text flow to Anthropic is undocumented.
**Fix:** add `api.anthropic.com` (eval golden drafting, review and translation) to the eval judge entry, or add a
separate `anthropic_eval` entry, then regenerate the doc.

### L-09: `estimate` leaves the translator's reasons and corrections out (prior IN-03, partly open)

**File:** `eval/src/rag_eval/golden_review/estimate.py:117-119`
**Issue:** `_translation_tokens` counts only the question, the expected answer and the evidence text. The real request
(`translate.segments_for`) also carries quotes, 4 reasons per judge and the corrections, so the printed estimate is too
low. This does not affect enforcement: `run_translate` reserves from the real segments.
**Fix:** build the estimate from `segments_for(...)`, as `run_translate` does.

## Checked and not flagged

- Secret handling: no key value reaches a log, record, report or exception text. `credential-check` prints only the
  last 6 characters of the organisation id and a model count.
- Cross-tenant: `bundle-io.ts` still refuses a row whose tenant is not in the manifest. Raw query rows map to
  `query_id` and pair rows to `pair_id`, consistent with `vectors_io.py:97` and `miner._read_rows`. `denoise` shares
  verdict cache entries across tenants only for an identical (query text, chunk content hash), and the cache stores a
  boolean and a confidence only.
- Defaults: `max_concurrency` defaults to 1 (sequential, and left out of `kit.config_sha256`, so existing hashes keep
  their values). `claude_categories` unset reproduces the old drafter prompt byte for byte. `--eval-anthropic-key` and
  `mine --pairs-only` are opt-in.
- `denoise`: a budget stop on the last round cannot mark an unjudged pair as clean. The audit runs under
  `budget - spent`. With exit codes 6 and 7, the stale pair files are deleted (`miner._write_outputs(..., None)`).

---

_Reviewer: Claude (gsd-code-reviewer), standard depth with cross-file checks of the budget, dispatch and bundle paths._
