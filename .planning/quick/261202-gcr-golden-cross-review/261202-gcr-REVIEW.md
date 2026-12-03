---
phase: 261202-gcr-golden-cross-review
reviewed: 2026-12-03T00:00:00Z
depth: standard
files_reviewed: 24
files_reviewed_list:
  - eval/src/rag_eval/golden_review/cli.py
  - eval/src/rag_eval/golden_review/consensus.py
  - eval/src/rag_eval/golden_review/ledger.py
  - eval/src/rag_eval/golden_review/pipeline.py
  - eval/src/rag_eval/golden_review/dispatch.py
  - eval/src/rag_eval/golden_review/anthropic_client.py
  - eval/src/rag_eval/golden_review/openrouter_client.py
  - eval/src/rag_eval/golden_review/credentials.py
  - eval/src/rag_eval/golden_review/translate.py
  - eval/src/rag_eval/golden_review/queue_page.py
  - eval/src/rag_eval/golden_review/packets.py
  - eval/src/rag_eval/golden_review/judges.py
  - eval/src/rag_eval/golden_review/estimate.py
  - eval/src/rag_eval/golden_review/store.py
  - eval/src/rag_eval/golden_review/errors.py
  - eval/src/rag_eval/golden_review/config.py
  - eval/src/rag_eval/golden_review/fixture.py
  - eval/src/rag_eval/draft/cli.py
  - eval/src/rag_eval/draft/config.py
  - eval/src/rag_eval/draft/claude_drafter.py
  - rag-sidecar/src/rag_sidecar/contracts/golden_review.py
  - eval/config/golden-review.json
  - eval/pyproject.toml
  - AGENTS.md
findings:
  critical: 1
  warning: 11
  info: 10
  total: 22
status: issues_found
---

# Quick task 261202-gcr: Code Review Report

**Reviewed:** 2026-12-03
**Depth:** standard (with call-chain tracing into `rag_eval.finetune.budget`, `finetune.concurrency`, `draft.writer`, `golden_io`, `paths`)
**Files Reviewed:** 24
**Status:** issues_found

## Summary

Scope: `git diff 6c31761e..HEAD` on `quick/golden-cross-review` (head 6ecb6b0a), measured against 08.1-25-PLAN.md, 08.1-26-PLAN.md and 08.1-24-P37-DRAFT.md. The copied plan files were used only as the specification. The test suite passes: `uv run --extra review --extra draft pytest -q tests/test_golden_review_*.py tests/test_draft_*.py` gives 299 passed. No network call was made, no key value was read, and `credential-check` was not run. The scratch reproductions use `httpx.MockTransport` and a dummy OpenRouter value.

These invariants hold, checked by reading the code:
- No code path writes `review_status` or `provenance`. `apply_fix` changes only `gold_evidence`, `expected_answer` or `question`. Kept lines are byte copies from the hash-checked source, and CRLF survives.
- Every write goes under a run directory or `--out` that has passed `assert_private_path`.
- Logs, errors and reports hold ids, counts, hashes, tokens and dollars. A pydantic error prints only its error count.
- `anthropic_client.py` never reads the environment. `credentials.py` checks only that the four refused names are present. Every client is built with the placeholder through `build_client`.
- `OPENROUTER_API_KEY` goes only into the `Authorization` header. `httpx.HTTPError` is swallowed without its text.
- `import_decisions` refuses: a foreign queue hash, unknown ids, duplicates, a bad correction index, and extra fields (`extra="forbid"`).
- Consensus logic is correct: rule U and rule M, independent accepts, the uncounted proposer on a fix (an independent proposer must still accept), the audit and second-sample math, Wilson, and the drop audit.
- Batch request bodies carry no temperature, top_p, top_k, thinking, tool_choice or fallbacks. Effort is explicit, and the system block has a 1h cache marker.
- The router provider block is exactly the configured one. `policy_unavailable` stops the run with exit 4.
- The queue page has no dynamic data inside `<script>` or `<style>`: both are constants pinned by CSP hashes, so `</script>` and `<!--` injection does not apply. Every interpolated value goes through `html.escape(quote=True)`. There are no form fields.
- With `claude_categories` unset, the drafter prompt is byte-identical.

The defects are in the decision-merge workflow, in how errors are classified for unrecoverable 4xx responses, in budget bookkeeping edges, and in a few spec drifts. Necessity (#4100) was not assessed in this pass (`necessity-review.md` not loaded), so the frontmatter omits `necessity:`.

## Critical Issues

### CR-01: Decisions merge depends on hash-named file order; a skip later decided is refused, and a refused file stays and blocks every later `decide`/`assemble`

**File:** `eval/src/rag_eval/golden_review/pipeline.py:212-230` (merge), `:233-246` (`store_decisions`), `:292-299` (`run_decide`)
**Issue:** `store_decisions` saves each imported file as `decisions/decisions-<sha256[:12]>.json`. `merged_decisions` then reads the files in name order, which is hash order and not import order. It refuses whenever an earlier-sorted file holds a non-skip choice that differs from a later one. The page export is cumulative and includes `skip`. So the normal workflow (export once with item X skipped, decide X later, export again) is refused whenever the later export's hash sorts first.

Reproduced in scratch: `a.json` accept plus `b.json` skip raises `DecisionsRefused: two decisions files decide one item differently`. `store_decisions` also writes the file *before* the merge check. A refused file therefore stays in `decisions/`. After that, every `decide` and `assemble` fails, even when re-run with the original good file (reproduced: the decisions dir keeps both files and the re-run is refused). That breaks G27-8 ("deciding it later makes a new version of the set") and needs manual file surgery in a private run directory.
**Fix:** Merge in import order, not name order: write a sequence number or the import time into the stored name, e.g. `decisions-<000N>-<hash12>.json`. Let a later `skip` never override an earlier decision, in either order. Run the merge check on the candidate set *before* persisting:
```python
candidate = [*existing_files, raw]
merged = _merge(candidate)          # raises DecisionsRefused without side effects
write_private_atomic(target, raw)   # only after the merge succeeded
```
and in the merge:
```python
if decision.choice == "skip":
    merged.setdefault(decision.item_id, decision); continue
if earlier is not None and earlier.choice != "skip" and (earlier.choice, earlier.fix) != (decision.choice, decision.fix):
    raise DecisionsRefused(...)
merged[decision.item_id] = decision
```

## Warnings

### WR-01: Unrecoverable 4xx answers (401, 402, 400) consume one of the `max_attempts` of every item, and the command exits 0

**File:** `eval/src/rag_eval/golden_review/openrouter_client.py:192-195`; `eval/src/rag_eval/golden_review/anthropic_client.py:251-260`; `eval/src/rag_eval/golden_review/dispatch.py:189-190`
**Issue:** A non-retryable `http` record breaks the per-item loop, and `run_judge` moves on to the next packet. A missing or invalid router key (401), exhausted credit (402) or a rejected request shape (400) therefore sends one request per packet. Each request records an attempt, and the command reports `exit 0`. The same happens on the plain Anthropic path (`batch: false`) before the proxy credential is saved, which the plan says answers 401.

Reproduced with a MockTransport that answers 401: four `judge` runs give exit codes `[0, 0, 0, 0]`, 15 requests and 15 records. After the third run every item has used up `max_attempts` ("left=0"). Every item then reaches consensus with gap `http` and goes to the owner queue for good, and a fresh run directory is the only way out.
**Fix:** Treat 401, 402 and 403 (and a 400 on the first request) as a run-level stop. Raise a `JudgeUnavailable`-like error with exit 4 before the next packet, and do not count those records as attempts (or do not write them). At minimum, return a non-zero exit when `verdicts == 0 and errors > 0`.

### WR-02: The queue hash does not bind item content or correction content, so a decisions file can apply to text the owner never saw

**File:** `rag-sidecar/src/rag_sidecar/contracts/golden_review.py:431-440`; `eval/src/rag_eval/golden_review/consensus.py:157-160`
**Issue:** `queue_sha256` hashes only `(item_id, audit, second_sample, accepts, corrections[judge,index,kind])`. Some events change the packets or the verdicts while the queue keeps its shape: `prepare` re-run on a corrected golden file or a new chunk export, or a prompt change that re-judges every item. When that happens, the queue hash stays the same (reproduced: two packets with different `packet_sha256` give the same queue hash). An old decisions file then passes `import_decisions`, and `fix J-A 0` is applied to whichever correction J-A now proposes. T-08.1-100 relies on the queue hash to tie a decision to what was shown.
**Fix:** Put `packet_sha256` and a digest of each correction's content (or the selected record's `(judge, attempt, prompt_sha256)`) into `ReviewQueueEntry`, so that the hash changes whenever the page content changes.

### WR-03: SDK exceptions on the batch, collect and translate paths are not mapped; they print a raw traceback and give an undocumented exit code

**File:** `eval/src/rag_eval/golden_review/cli.py:494-503`; `eval/src/rag_eval/golden_review/anthropic_client.py:333,354,366`; `eval/src/rag_eval/golden_review/translate.py:227-231,304`
**Issue:** `client.messages.batches.create/retrieve/results` are called without a guard. `anthropic.AuthenticationError`, `APIStatusError` and `APIConnectionError` are not `ValueError`, so `exit_code_for` returns `None` (verified) and `main` re-raises. The result is a Python traceback with the SDK's response body and exit 1. That happens in the expected first case, a 401 before the proxy credential is saved. It does not match the documented exit codes, and it bypasses the "scrubbed and cut" rule of T-08.1-108.
**Fix:** Wrap the SDK calls in `submit_batch`, `batch_ended`, `batch_results` and the translator. Map an API status or connection error to a tool error that carries the class name and status code only: 401/403 to exit 4, others to exit 2. Or add the `anthropic.APIError` family to `exit_code_for` and `message_for` with that sanitised text.

### WR-04: The cost of a billed batch result is dropped from the cumulative budget when its packet is gone at collect time

**File:** `eval/src/rag_eval/golden_review/anthropic_client.py:405-408`; `eval/src/rag_eval/golden_review/cli.py:240`
**Issue:** `collect_judge_batch` skips (`continue`) any item whose `(round, packet_sha256)` is no longer among the run's packets. That happens, for example, after `prepare` is re-run while a batch is open. No record is written, but `mark_collected` releases the batch's reservation. A succeeded, billed result then leaves the judge's cumulative spend entirely, which breaks "cumulative over the run directory, every attempt". Translation collect writes such records instead.
**Fix:** Always write a record for every submitted item, with cost from its usage. Keep the packet hash from the `BatchItem` when the packet is missing; `checked_record` can be skipped then. Or refuse `prepare` while open batches exist.

### WR-05: No run-directory lock, so two concurrent `judge` runs of one key each spend up to the full limit

**File:** `eval/src/rag_eval/golden_review/cli.py:244-308`; `eval/src/rag_eval/golden_review/dispatch.py:70-75`
**Issue:** The prior spend is read once at start. Two processes for the same judge key both read the same `prior_usd` and both select the same pending packets. Between them they can spend up to twice `budget_usd` and send duplicate requests. `rag_eval.finetune.budget.bundle_lock` exists for exactly this case and is not used here.
**Fix:** Hold an exclusive `fcntl` lock on `<run>/.lock`, or one per judge key such as `<run>/batches/<key>/.lock`, for the life of `judge`, `collect` and `translate`, as `bundle_lock` does.

### WR-06: Plain Anthropic requests reserve less than their worst-case cost

**File:** `eval/src/rag_eval/golden_review/cli.py:175-177` vs `eval/src/rag_eval/golden_review/anthropic_client.py:108-112,95-105`
**Issue:** On the plain route (`batch: false`), `_call_estimate` prices the system prompt at 1x the input price. The actual record is charged by `usage_cost`, with the cached system block as a 1h cache write at 2x. The batch route reserves the 2x case correctly. A plain-route call can therefore start with a reservation below what it then charges, so the "stop before a call that would pass the limit" guarantee does not hold by up to `system_tokens * input_price` per in-flight call. The `billed_unknown` charge (dispatch.py:171-172) uses the same low estimate.
**Fix:** For `anthropic_direct` judges, reserve with `anthropic_client.estimate_cost(..., batch=False)` in dollars through `DollarBudget.reserve_usd`. Or pass `BudgetedCalls` a `Usage` that already includes the cache-write premium.

### WR-07: The second audit sample is not persisted; re-running `queue` without `--second-sample` silently drops it

**File:** `eval/src/rag_eval/golden_review/cli.py:405-415`; `eval/src/rag_eval/golden_review/pipeline.py:150-172`
**Issue:** The second sample exists only while every `queue` call passes `--second-sample`. The page shows translations only after a second `queue` run (translate needs a queue first, and the page is rendered in `run_queue`). The natural sequence `queue --second-sample` → `translate` → `queue` therefore builds a queue without the second sample. Its decisions are then filtered out by `current` in `merged_decisions`, and the audit falls back to `second_sample`. The flag is also never checked against the first audit's outcome.
**Fix:** Record the drawn second sample in the run directory, e.g. `audit-second.json` with the drawn ids. Have `run_queue` include it from then on, and refuse `--second-sample` unless the first audit's outcome is `second_sample`.

### WR-08: `prepare --only-split test` overrides the registered `only_split: dev` and builds packets for reserve items

**File:** `eval/src/rag_eval/golden_review/cli.py:103,108-109`
**Issue:** The CLI accepts `test` and replaces the configuration's `only_split` unconditionally. Gates G27-2 and G28-4 say that items labelled `test` get no packet, no candidate list and no verdict. A single wrong flag sends the reserve to three judges and the owner's page, with no refusal. The plan only names `[--only-split dev]`.
**Fix:** Allow the flag only to narrow an unset configuration value, and refuse a value that differs from a set one, e.g. `if config.consensus.only_split is not None and args.only_split != config.consensus.only_split: raise InputError(...)`. Consider dropping `test` from `choices`.

### WR-09: The page can show a translation of a different source text

**File:** `eval/src/rag_eval/golden_review/translate.py:109-120`; `eval/src/rag_eval/golden_review/pipeline.py:168-171`
**Issue:** `latest_translations` picks the highest-attempt valid record per item and ignores `source_sha256`. When an item's segments change, the stale record still wins if its attempt number is higher. Segments change when, for example, a missing judge verdict arrives and adds reasons and corrections, or when the prompts change. The page then shows translations that belong to older reasons and corrections, or leaves the new segments untranslated. The owner decides from these translations (G27-7).
**Fix:** Pass the current `source_sha256` per item (from `segments_for`) into `latest_translations` and select only records with that hash. Treat an item without one as untranslated.

### WR-10: `claude_categories` without `no_answer` still instructs no_answer items, and drafted items are not filtered to the chosen set

**File:** `eval/src/rag_eval/draft/claude_drafter.py:27-30,50`
**Issue:** The prompt keeps the hard-coded line "roughly one in seven items must be no_answer questions" whatever the subset. A configuration such as `["general", "table"]` gets a contradictory prompt and will receive `no_answer` items. No step after drafting checks `item.category` against `claude_categories`, so items of excluded categories are written. The option's contract ("the prompt lists only those") is met only for the listed lines.
**Fix:** Emit the no_answer quota line only when `no_answer` is among the chosen categories (or when the option is unset, which keeps the bytes identical), and reject drafted entries whose category is not in `claude_categories`.

### WR-11: Translator spend on a language no longer configured is not counted in the cumulative spend

**File:** `eval/src/rag_eval/golden_review/translate.py:123-131`
**Issue:** The translator's `recorded_cost` adds up `translations/<language>.jsonl` only for the languages in the *current* `target_languages`. After a language is removed from the configuration, the money already spent on it leaves the cumulative limit, and a run can spend the full `budget_usd` again.
**Fix:** Add up every `translations/*.jsonl` in the run directory, whatever the configured languages are.

## Info

### IN-01: The model check accepts any id that starts with the pinned id, while the gates say "not the pinned id is an error"

**File:** `eval/src/rag_eval/golden_review/anthropic_client.py:187`; `eval/src/rag_eval/golden_review/openrouter_client.py:223`
**Issue:** `startswith` follows plan 08.1-26 ("does not begin with"), but it would accept a different model that shares the prefix (e.g. a pin `claude-opus-5` against `claude-opus-5-5`). G24 states equality.
**Fix:** Require equality, or equality plus an optional `-<date>`/`-preview-...` suffix pattern recorded in the configuration.

### IN-02: The router sends the raw pydantic schema with `strict: true`

**File:** `eval/src/rag_eval/golden_review/openrouter_client.py:85`
**Issue:** `JudgeVerdict.model_json_schema()` leaves fields that have defaults out of `required`, and it carries `pattern`, `maxLength` and `$defs`. Strict-mode upstreams may refuse it, and under `require_parameters` that may surface as a 404 (exit 4) or as a per-item 400 (see WR-01). The Anthropic path uses `anthropic.transform_schema` for this reason. Not verified against the router (no network).
**Fix:** Build a strict-compatible schema (all properties required, nullable instead of default, constraints moved to descriptions) and validate the full contract locally, as the Anthropic path does.

### IN-03: `estimate` prices batch judges at the full rate and leaves the translator's reasons and corrections out

**File:** `eval/src/rag_eval/golden_review/estimate.py:106,113-115`
**Issue:** The estimate prints `batch=yes` but uses `cost_usd` with no 50% batch share and no cache multipliers, so batch judges are overstated about 2x. The translator estimate counts the question, the answer and the evidence only, while `segments_for` also sends quotes, judges' reasons and corrections. The gates set caps from these lines.
**Fix:** Use `anthropic_client.estimate_cost(..., batch=judge.batch)` and `translate.segments_for`.

### IN-04: Translation records are not bound to the translate prompt hash

**File:** `eval/src/rag_eval/golden_review/translate.py:60-72,314-315`
**Issue:** `_translate_prompt` is stored in the batch state but never compared, and `TranslationRecord` has no prompt hash. After a translate prompt change, old translations are reused.
**Fix:** Add `prompt_sha256` to `TranslationRecord` and match it in `_pending` and `latest_translations`.

### IN-05: An empty second sample leaves the audit at `second_sample` for good

**File:** `eval/src/rag_eval/golden_review/ledger.py:300`
**Issue:** When every kept item was already shown, `second` is an empty list, so `None` is passed and the outcome never resolves. It should read as `incomplete` or against `min(audit_second_needed, shown)`.
**Fix:** Pass `(0, 0, 0)` once a second sample was requested, independent of its size.

### IN-06: `_marked` can mark inside an HTML entity, and it misses quotes that only match after normalisation

**File:** `eval/src/rag_eval/golden_review/queue_page.py:180-186`
**Issue:** The replacement runs on escaped text. A quote such as `quot` or `amp` marks the inside of `&quot;`/`&amp;` and corrupts the displayed text. This is not exploitable, because the inserted tag is constant. Quotes that `chunk_matches_span` matches only after whitespace normalisation are never marked.
**Fix:** Find the match on the raw text (with the same normalisation as the matcher), then escape the three slices separately.

### IN-07: A correction's candidate passage is not shown unless a judge also listed it in also_answers or conflicts, and candidate passages are never translated

**File:** `eval/src/rag_eval/golden_review/queue_page.py:231-249`; `eval/src/rag_eval/golden_review/translate.py:75-93`
**Issue:** An `evidence_add` or `evidence_replace` choice can name a candidate the page does not display. The owner then sees only the quote.
**Fix:** Add `correction.candidate` to `named`. Consider translating the named candidates.

### IN-08: Audit items reveal themselves through the judges' verdicts

**File:** `eval/src/rag_eval/golden_review/queue_page.py:216-230`
**Issue:** Keep-audit items show three `accept` verdicts and drop-audit items three `reject` verdicts. G27-6 places them "unmarked", but the owner is anchored by the unanimous verdicts shown. This is a design tension with G27-7, so it is reported for the owner's decision.
**Fix:** Optionally hide verdicts on audit items, or on all items until a first choice is made.

### IN-09: Cache markers are probably inert

**File:** `eval/src/rag_eval/golden_review/anthropic_client.py:133-134`; `eval/src/rag_eval/golden_review/translate.py:146`
**Issue:** The judge system block is about 2,700 characters (about 675 tokens) and the translator's about 480 characters. Both are below the minimum cacheable prefix of most models (1024 or more), so no caching discount is expected. The batch reservation still prices a 2x cache write, which is conservative.
**Fix:** None required; note it in the estimate assumptions, or measure `cache_creation_input_tokens` in the pilot.

### IN-10: Small gaps on the output and robustness edges

**File:** `eval/src/rag_eval/golden_review/anthropic_client.py:333-345`; `eval/src/rag_eval/golden_review/queue_page.py:290`; `eval/src/rag_eval/golden_review/credentials.py:15`
**Issue:**
- If the process dies between `batches.create` and `write_json`, the submitted batch is untracked, and its spend escapes the cumulative budget on the next run.
- `<html>` has no `lang` attribute.
- The SDK honours `ANTHROPIC_LOG=debug`, which logs request bodies (item text) to stderr. That variable is not among the refused names.
**Fix:**
- Write a provisional batch state, holding the reservation, before `create` and fill in the id after it.
- Add `lang="en"` to `<html>`.
- Refuse `ANTHROPIC_LOG`, or force SDK logging off in `build_client`.


## Fix log

Fixed on 2026-12-03 by gsd-code-fixer on `quick/golden-cross-review` (from head bc31261d), in the main checkout (`workflow.use_worktrees: false`). One commit per finding, each with a regression test written first and seen failing. Every test uses fake transports; no network call, no key value read, `credential-check` not run against the API. All gates were run in the main checkout and are reproducible from the branch head.

| Finding | Outcome | Commit | What changed |
|---------|---------|--------|--------------|
| CR-01 | fixed | `18c42a26` | `decide` stores files as `decisions-<sequence>-<hash12>.json` and merges them in import order. A later `skip` never overrides an earlier decision, and a later decision replaces an earlier `skip`. The merge is checked before the file is written, so a refused file leaves the run directory unchanged. A file already stored is not stored twice. Files placed in `decisions/` by hand are not read. |
| WR-01 | fixed (requires human verification) | `734dc83b` | A 401, 402 or 403 (router, or plain Anthropic requests) stops the run before the next request with exit 4, and its record is not written, so no attempt is counted. Exit 4 was chosen because `credential-check` already uses it for an unaccepted credential, and because the item cannot change the answer (documented in `errors.py`). A judge run that sent requests and got no verdict at all also exits 4 instead of 0. Two existing tests changed expectation accordingly: the per-item 4xx test now uses 400, and the 3x500 single-item run expects 4. |
| WR-02 | fixed (requires human verification) | `ac82e528` | Contract: `ReviewQueueEntry` gains the required `packet_sha256` and `verdicts_sha256` (canonical SHA-256 of each judge's selected verdict or error kind, with reasons and corrections). A decision made on an older queue version counts only while its entry (packet, verdicts, corrections) is unchanged; otherwise it is stale and not applied, and `decide` prints `stale decisions=<n>`. Schemas, Zod and samples were regenerated. |
| WR-03 | fixed | `dc800385` | `messages.batches.create`, `retrieve` and `results` go through `provider_call`. An `anthropic.APIError` becomes a tool error that names only the call, the class and the status code. 401, 402, 403, 429, 5xx and connection errors exit 4; any other 4xx exits 2. The translator shares these calls. |
| WR-04 | fixed | `b67bddd0` | `collect_judge_batch` records every submitted item, including one whose packet is gone, under the packet hash it was sent with and charged from its usage. `matching_records` now checks each matched record against its packet. |
| WR-05 | fixed | `22edb3da` | An exclusive, non-blocking `fcntl` lock is held for the life of the command: `judge`/`collect` on `<run>/.locks/<judge key>.lock`, `translate` on `translator.lock`, `decide` on `decisions.lock`. A second holder exits 2 (`RunLocked`). Different judge keys still run side by side. |
| WR-06 | fixed | `837629a5` | The plain-route reservation counts the system tokens at the 1h cache-write multiplier (2x) on `anthropic_direct`, so it is never below the worst-case charge. The `billed_unknown` charge follows the same estimate. |
| WR-07 | fixed (requires human verification) | `ddf46d49` | `queue --second-sample` draws only while the first sample reads `second_sample` on the current queue (exit 2 otherwise, nothing written). It records the drawn ids in `audit-second.json`, and every later `queue` shows that sample, with or without the flag. |
| WR-08 | fixed | `9fa250a2` | `--only-split` accepts `dev` only and may only narrow an unset configuration; a contradiction exits 2. Contract: `ConsensusConfig.only_split` is `"dev"` or null, so a config naming `test` is refused at load. Schemas and Zod were regenerated. |
| WR-09 | fixed | `2f44bfc9` | `latest_translations` takes the current `source_sha256` of each item, and `run_queue` passes it. A stale translation is never shown; an item without a current one shows none. |
| WR-10 | fixed | `1858e22e` | The no_answer quota line is sent only when the option is unset or names `no_answer` (the unset prompt stays byte-identical). Drafted items of a category not chosen are rejected with a counted reason. |
| WR-11 | fixed | `a3154022` | `translate.recorded_cost` adds up every `translations/*.jsonl`, whatever languages are configured. |
| IN-05 | fixed | `ae484d40` | Once `audit-second.json` exists, the report reads the second sample even when it is empty (0, 0, 0), so the outcome resolves. |
| IN-06 | fixed | `32869ce1` | The quote is located on the raw text, verbatim first and otherwise folded as `rag_eval.matching` folds it, and the three slices are escaped separately. A mark therefore never lands inside an entity, and quotes that match only after normalisation are marked. |
| IN-10 (`lang`) | fixed | `2f0ba593` | `<html lang="en">` for the page's own interface text. |
| IN-01 | deferred | none | The plan (08.1-26) states "does not begin with the pinned id", and the code follows it. Equality is not trivially compatible: the provider can answer with a dated id. A suffix rule (`-<date>`) would still accept `claude-opus-5` against `claude-opus-5-5`. Fixing it needs an accepted-suffix pattern in the configuration, a decision for the gates paragraph. |
| IN-02 | deferred | none | A strict-compatible router schema cannot be verified without a call to the router ($0, no network). Behaviour is unchanged. If every request is refused, the run now ends with exit 4 (WR-01) instead of silently using up attempts. Check in the pilot. |
| IN-03 | deferred | none | The estimate numbers are not changed (the batch overstatement is conservative). The translator segments and the stale-translation count in `estimate` belong with this finding. |
| IN-04 | deferred | none | Needs a `prompt_sha256` field on the local `TranslationRecord` and matching in `_pending` and `latest_translations`. This is a behaviour change, left for a follow-up. |
| IN-07 | deferred | none | Showing and translating a correction's candidate passage changes the page and the translator segments. This is a behaviour change, left for a follow-up. |
| IN-08 | fixed (owner decision 2026-12-03: mask) | `fada237a` | On every item, the judges' verdicts, criteria, reasons, named candidates, corrections and fix buttons are hidden until the owner's first choice on that item (any choice, `skip` included); a choice restored from localStorage shows them. `exportDecisions` is unchanged and pure; the CSP hashes follow the new script and style. Audit items still come first in queue order (contract), which this does not change. |
| IN-09 | deferred | none | No fix required. Measure `cache_creation_input_tokens` in the pilot. |
| IN-10 (provisional batch state, `ANTHROPIC_LOG`) | deferred | none | Both are behaviour changes (a state file before `create`, and refusing or forcing SDK logging), left for a follow-up. |

Gates after the fixes (head 2f0ba593):
- `cd eval && uv run --extra review --extra draft pytest -q tests/test_golden_review_*.py tests/test_draft_*.py`: 336 passed (299 before; 37 new or changed tests).
- `uv run --directory eval ruff check src/rag_eval/golden_review`: clean.
- `npm run gen:schemas`, then `git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json`: no diff.
- `npx vitest run tests/rag/golden-review-contracts.test.ts`: 18 passed.
- `uv run --directory rag-sidecar pytest -q tests -k "schema or contract"`: 1536 passed, 1 skipped.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `check-language-literals`, `check-rag-boundary`, `check-zod-isolation` and `check-config`: all ok.
- The review's scratch reproduction now gives:
  - CR-01: skip then accept is accepted; after a refused file the decisions directory holds one file and the good file re-runs.
  - WR-01: router 401 gives exit codes `[4, 4, 4, 4]`, 4 requests and 0 records.
  - WR-02: the queue hash differs for different packets.

Follow-ups on 2026-12-03 (owner decisions), in an isolated worktree of the branch, fake transports only:
- `8431d6de` credential route: the Anthropic key is read only from `MYRAG_EVAL_ANTHROPIC_KEY` (the proxy-placeholder route is gone; the platform cannot store network secrets for api.anthropic.com). Missing or empty key, a present `ANTHROPIC_API_KEY`/`ANTHROPIC_AUTH_TOKEN`/`FT_ANTHROPIC_API_KEY`, or `ANTHROPIC_BASE_URL` other than `https://api.anthropic.com` (trailing slash allowed) exit 2; the drafter flag is now `--eval-anthropic-key`.
- `fada237a` IN-08 as above.
- Gates: `uv run --extra review --extra draft pytest -q tests/test_golden_review_*.py tests/test_draft_*.py` 373 passed; `uv run ruff check src/rag_eval/golden_review` clean; no contract change.

---

_Reviewed: 2026-12-03_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
