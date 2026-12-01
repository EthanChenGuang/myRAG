# ingest-retry-budget — SUMMARY

**Root causes.**
1. `runEmbed` (`src/lib/rag/ingest/stages/embed-write.ts`) embeds a batch, then writes it. Progress is saved only when the stage yields on its deadline, so when `rag_write_chunks` outlasted the sidecar's 55 s read timeout (`ResponseAborted`) the retried slice embedded every batch again.
2. The runner (`src/lib/rag/ingest/runner.ts`) marks the version failed on any throw, an abort included, with a 5 s cleanup timeout. On the slow database that call logged `TimeoutError` while the statement still landed, so the retried slice met a failed version (`document_not_writable`).
3. `--budget` was checked only by `rag_reserve_batch_budget`, which only premium parse and VLM reservations call. The cost each parse attempt records (`ingestion_jobs.est_cost_usd`, the end report's "actual") was never compared with the budget, and `rag_batch_has_room` checked only concurrency, so the claim functions kept dispatching.

**Fix.**
- **Budget hard stop (default path, a bug fix).** Migration `0428_batch_budget_hard_stop.sql` adds `rag_batch_budget_state(uuid)` (service role only, listed in 0410) and makes `rag_batch_has_room` answer false for a running batch whose actual cost, the larger of the summed job costs and the reservations, has reached `budget_usd`. Both claim functions call it before they lease a batch job, so the worker and the Ray runner stop dispatching. A leased job finishes its slice. Batches without a budget and the sampling phase behave as before. `rag:backfill` reads the state once nothing is leased, prints `[Backfill] stopped: the batch's actual cost … reached the budget …` and the end report, and exits 3 (`overBudget`). The batch stays `running`. On a database without 0428 it warns once and monitors as before.
- **`RAG_INGEST_EMBED_CHECKPOINT=false`** (new, default off). When on, a queued embed slice stores each batch's vectors as the version artifact `embed-<n>.json` before the chunk write. A retry reuses them when the key matches (targets, models, dimensions, exact embedding texts), and they are removed once every chunk is written. An aborted queued slice leaves its version `processing` (result `aborted`) instead of marking it failed, so the retry can write.
- **`RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=55`** (new, sidecar). It sets the read timeout of the advance, parse-external and translate callbacks. Empty or invalid (non-numeric, ≤0, >3600) keeps 55 s, and an invalid value logs a warning.
- Both variables are synced to `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` (three writers), the Config UI ingestion region, `scripts/rag/env-manifest.json` with the regenerated README table, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json` and `rag-sidecar/.env.example`. Both are classified `query` (operational), so ingestion fingerprints do not change.

**Default behaviour.** With both new variables unset, the only change is the budget hard stop. A batch with `--budget` now stops dispatching once its recorded actual cost reaches the budget, where before it ran to the end. Batches without a budget are unchanged, and so are uploads, chat, embed, voice, strict "information not available", webSearch with Exa, `source_images` and `{{context}}`. The callback timeout stays 55 s. No checkpoint is written and an aborted slice still marks its version failed.

**Tests that failed before the fix.**
- `tests/rag-db/batch-budget-hard-stop.test.mts` (PGlite, both modes): 8 of 10 failed without 0428. "No queued job is claimed once the job costs reach the budget" and "the premium reservations count as spent" failed on the claim assertion; the rest failed on the missing function.
- `tests/rag/ingest/backfill-budget-stop.test.ts`: 2 of 4 failed. Without the fix the monitor waited for the stuck queued job until its timeout, and no warning was logged for a missing 0428.
- `tests/rag/ingest/embed-checkpoint.test.ts`: 4 of 6 failed. The retry embedded 5 batches instead of 3, nothing was stored, a changed text was handled wrongly, and the aborted slice returned `failed` instead of `processing`. The two "off" cases pass on base and after, which pins today's behaviour.
- `rag-sidecar/tests/test_ingest_clients.py` (new callback-timeout cases): 8 of 9 failed (90 s and 42.5 s were ignored, no warning was logged, the explicit argument was unknown).

**Gates run.**
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npm run typecheck:new`: no Phase 1 type errors, 0 legacy diagnostics ignored (rerun 2026-12-01).
- Full `TZ=UTC npx vitest run` (because `src/lib/env.ts` changed), at 41f0cbfd on 2026-12-01. It ran after `npm ci --ignore-scripts`, with the Python envs set up the same way as the pr-smoke `ts-vitest` job (`uv sync` of rag-sidecar `--extra chunking --extra preflight` and of eval `--all-extras`, then the tiktoken cache). Results: 1003 files passed, 1 failed, 4 skipped (1008); 18657 tests passed, 1 failed, 177 skipped (18835).
  - The failure was `tests/eval-env-pin.test.ts > eval-env --check exits 0`. It was caused by this branch: `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` and `RAG_INGEST_EMBED_CHECKPOINT` had been added to `eval/config/rag-eval-env.json` out of generator order. Fixed by regenerating with `eval-env.mts --write` (a key-order change only, same values). The file then passes 18/18, and tsc still reports 0 errors. With the fix the expected totals are 18658 passed, 0 failed, 177 skipped. Only the failed file was rerun after the fix, not the full suite.
  - The 177 skips are not passes. 161 are gated by the environment: no `QDRANT_URL` / `WEAVIATE_URL` (`backend-conformance/qdrant` 20, `weaviate` 20, `lexical-params-parity` 2), and `RAG_CANARY_BACKENDS` unset so only pgvector runs (`tests/rag/canary/*`, 119). 15 are configuration-matrix `runIf` cases (`characterize-*` 7 under the legacy default, `terminology-routes` 8 write-only cases). 1 is an unconditional `test.skip` already on main (`ingest/advance-outcomes`). The counts equal those on `quick/05.5-gaps`.
- `node --import tsx --test` on `tests/rag-db/batch-budget-hard-stop`, `claim-resume-stage`, `ingestion-ledger-claim`, `backfill-ledger`, `guard-budget`, `parse-budget`: 87/87. On `search-rpc-grants-pglite`, `schema-equality`, `definer-search-path-pglite`: 61/61, after 0410 lists the new function. Before that the 0410 lockdown test failed. On `search-path-empty`, `hybrid-grants`, `purge-grants`: pass. Every rag-db file ran in both modes.
- `tests/rag-e2e/backfill-run`, `backfill-dry-run`, `backfill-batch-api`: 40/40.
- rag-sidecar `pytest -k "ingest or worker or ray or process_job or callback"`: 566 passed, 2 skipped. Ruff shows no new finding beyond one S110 that mirrors the existing test pattern.
- `node scripts/check-config.mjs`, `scripts/ci/check-rag-boundary.mjs`, `check-language-literals.mjs`, `check-settings-classification.mjs`, `check-zod-isolation.mjs`: all ok.
- `npm run test-rag -- --out eval/out/debug-ingest-retry-budget` and `--fixture-mode ingest --out eval/out/debug-ingest-retry-budget-ingest`: gate PASS and absolute gate PASS for both.

**Deviations.**
- The migration was committed and pushed before its PGlite test, to claim number 0428 (brief rule on migration collisions). RED was shown by running the test with 0428 removed from the tree.
- Phase 3.1 ingestion numbers were full, so the migration took 0428, the next free number after 0427. It is not folded into the setup files.

**Operator actions.**
- Apply `0428_batch_budget_hard_stop.sql`, then re-run 0410 (or apply the updated 0410). After re-running 0352 or 0425, re-run 0428.
- On a slow database, set `RAG_INGEST_EMBED_CHECKPOINT=true` on the app. On the sidecar, raise `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` only where the app's route limit (`maxDuration`, 60 s on Vercel) allows it.

**Deferred.**
- Embedding cost is not recorded on jobs, so the hard stop counts parse costs and reservations only, the same measure as the end report's "actual". Recording embedding spend per job would need its own change.
- With the checkpoint on, a job that is finally dead-lettered after aborted slices leaves its version `processing`. Today it is marked failed. Nothing reaps such a version yet.
- `--resume` of a batch stopped at its budget stops again at once. There is no command that raises a batch's budget.
- The rehydrate-failure path in `src/lib/rag/ingest/callbacks/advance.ts` still marks the version failed with the request signal. It is unrelated to this bug.

## Design skills
- web-design-guidelines on `scripts/config-ui/index.html`, the only touched UI file. The two new controls copy the neighbouring ingestion controls: each has a `label for`, the `name` matches the `id`, the select uses `translate="no"`, and the number input has `inputmode="numeric"`, `autocomplete="off"` and `min`/`max`. `tests/ui/config-ingestion-switches.test.ts` covers both.
