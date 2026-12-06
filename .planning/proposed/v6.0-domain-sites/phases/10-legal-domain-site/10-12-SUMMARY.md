---
phase: 10-legal-domain-site
plan: 12
status: complete-with-deviations
branch: exec/10-12
requirements: [SITE-09, DOM-02, DOM-14]
---

# 10-12 summary: site ladder on organisation R (DEV)

Records:
- `eval/reports/phase-10-live/site-ladder.md`, which ends with `site ladder recorded`.
- Price file `eval/reports/phase-10-live/prices-10-12.md`.
- Operations `eval/reports/phase-10-live/operations-10-12.md`.

The private run directories are in the legal project's private bucket at `eval-artifacts/legal-site-arms/10-12/legal-10-12-runs-2026-12-06-final.tar.gz` (sha256 prefix `33089475f41a288d`).

## Outcome

| Item | Result |
|---|---|
| Registration (V-6, V-12) | Plan hash `2ba1e16e…` (RegressionPlan canonical); all 10 registered file hashes equal `configs/README.md`; DEV file hash and count (293) equal the freeze record |
| Tracer (DOM-14, G8-6) | `l2-v2-dense` and `l3-lexical`: 20 of 20 each; G8-2 configuration proof clean; `phase_compare` wrote its comparison for arm `lexical`; `tracer complete` |
| Reference A probe (G8-7) | `served`: 5 of 5 traces of `l0-default` on R hold candidates |
| BM25 statistics (G8-3, G8-8) | `lexstats check (R): not ready`. `rag:lexstats enable` and `check` time out (57014) on 62,797 chunks. So `l4-bm25` is not run (statistics not ready), and the rerank arms ran on the `-ts` base |
| Ladder (SITE-09, G8-9) | Four DEV runs of 293 items each, every one checked by `run` (G8-2, G8-3, G8-4); no repeat was needed |
| Leader (G8-11) | `leader: l5v-voyage-rerank-ts (rule G8-11 step b)`, the only arm kept |
| Measured noise (G8-10) | Second run of the leader: run-to-run difference 0.0000 for both recall_at_10 and mrr; no item differed |
| R state (G8-5) | Before and after: 62,797 chunks, lexical version 2; no relex, rechunk, re-parse or tenant data |
| Spend (G8-13, V-11) | $2.63 of the plan's $6.00 share: OS-12-1 $0.00, OS-12-2 $1.30, OS-12-3 $1.34. Every step was automatic with its estimate under $3 (OS-12-1 $0.00, OS-12-2 $1.71, OS-12-3 $1.70) |

Rungs on DEV, overall, 233 answerable and 60 no-answer items. Readings are paired against `l2-v2-dense` with the repository's bootstrap (seed 20261123, 10000 resamples):

| Arm | recall@5 | recall@10 | mrr | correct refusal | false refusal | recall@10 vs l2 |
|---|---:|---:|---:|---:|---:|---|
| l2-v2-dense | 0.768 | 0.815 | 0.672 | 0.517 | 0.039 | reference |
| l3-lexical | 0.685 | 0.755 | 0.547 | 0.517 | 0.039 | -0.060 [-0.101, -0.022] shown worse |
| l5l-local-rerank-ts | 0.541 | 0.620 | 0.428 | 0.517 | 0.039 | -0.195 [-0.253, -0.135] shown worse |
| l5v-voyage-rerank-ts | 0.888 | 0.893 | 0.887 | 0.517 | 0.039 | +0.077 [+0.045, +0.112] shown better |

The record also holds the readings against each arm's base rung, the readings per category slice with at least 30 items, and the readings per item group. The group `reviewed` is empty because golden v1 had no human review. Local-process latency is recorded as report only. The leader's retrieval p95 is 4.4 s locally.

## Commits

Each task commit holds the record lines of that task:
- Open the record (`5e8e56eda`).
- First stop (`c8c99980c`, `7f249e987`).
- Continuation after the harness fix (`2c3e7a7ef`, `c53b9e749`).
- Second stop (`5628d3f09`, `3872a5ae2`, `78184dcf8`).
- Repair verified (`41677c70b`).
- Tracer complete (`51707858c`).
- Task 2 (`43c3db685`, `5cf7bd50f`, `e80d3bd31`).
- Task 3 (`a974fdcb0`, `5caeaec78`).
- Merge of `main` `3fa5ed01` (`678bc12b4`), for the harness fix.

## Stops and owner decisions

1. **G8-4, first tracer.** In `--base-url` runs the harness dropped every golden item of category `glossary` or `version_compare`, which is 56 of the 293 DEV items. The orchestrator relayed decision 46 (a). It was recorded at 11:43 under the owner's standing authority. The fix `e4667d0b5` and `4bd8bd1cc` (route only fixture-provenance items to the isolated tenants) came from `main`.
2. **G16-12.** The outcome line of plan 10-13 held every start. The owner typed `after outcome: run 10-12 2026-12-06T12:00` in this session. It is written into `real-set.md`.
3. **G8-4, tracer `l3-lexical`.** The lexical leg of `hybrid_search_chunks` ranked about 27,500 matching rows with `ts_rank_cd`. An `EXPLAIN` took 10.47 s, more than the role's 8 s `statement_timeout`. The owner answered decision 46 (a) in this session at 13:05. The owner desk session applied the repair: `idx_document_chunks_live_profile`, migrations 1026 and 1035 (bounded lexical leg), and a re-run of 1033. I checked the repair read-only before task 1 ran again. One G8-2 repeat each was used for the `l2-v2-dense` and `l3-lexical` tracers.

## Deviations (each recorded with its reason)

- **Keys.** The keys were not read from the Management API: the orchestrator brief forbids reading the service-role key. Every key is the placeholder `proxy-injected`, and the session proxy injects the real credentials. A scratch preload (`NODE_OPTIONS=--require proxy-agent-preload.cjs`) routes https requests with their own agent through the proxy. This repairs the openai SDK's keep-alive agent, which bypassed it (HTTP 401).
- **Wrapper attempts.** Two zero-trace wrapper attempts (`l2-v2-dense.noscore-1`, `-2`, embed 401) are not counted as G8-2 attempts. They produced no trace, no run file and no cost.
- **Lexical semantics.** The lexical arms ran on the 1035 bounded leg, which ranks at most min(2000, max(500, 5 × limit)) matching rows. This is the database state every later arm also runs on, and the record states it.
- **Per-slice readings.** The readings per category slice and per item group come from a scratch step using `rag_eval.paired`. `phase_compare` prints only overall and its judged slices; its overall intervals match the scratch step's.
- **Rerank input size.** The rerank input size of the Voyage estimates is 75, taken from `eval/config/retrieval-params.json`; no arm file overrides it.

## Product defects met (recorded, not patched in this plan)

- The `--base-url` harness dropped live items whose category names match the fixture categories. It is fixed on `main` (`e4667d0b5`, `4bd8bd1cc`).
- The unbounded `ts_rank_cd` lexical leg timed out on a 63k-chunk tenant. It is fixed by 1035 (`fix/lexical-leg-bounded-rank`) and applied on the legal project by the owner desk. The migration is not recorded in `schema_migrations` there.
- **Open:** `rag_lexstats_rebuild` and `rag_lexstats_check` cannot finish one tenant of 62,797 chunks inside the 8 s PostgREST statement timeout (57014). Until that changes, BM25 scoring cannot be enabled for R; plans 10-14, 10-17 and 10-19 meet the same limit. The failed `enable` left one `rag_lexical_stats_state` row of R with status `building`. That row is read only while BM25 scoring is effective, where a tenant that is not ready is served by `ts_rank_cd`.

## Gates run

- Task verifies 1, 2 and 3 of the plan: exit 0. The check helper commands they run (`auto-step`, `pushed`, `decisions`, `egress`, `items`, `run`, `nofn`, `probe-a`, `index-state`, `spend`, `stop-answers`) report ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`: all exit 0.
- Not run: vitest and the rag-db suites. This plan changed no code, test or migration; the merge of `main` carries its own CI.
- Installs: `npm ci --ignore-scripts` and `uv sync --locked --all-extras` succeeded. No package was added.

## For STATE

- **SITE-09:** the site route is proven, and the DEV ladder is read with a leader chosen by the registered rule.
- **DOM-02:** Reference A (`l0-default`) is servable on R.
- **DOM-14:** the tracer ran before the full runs.
- **Decisions recorded:**
  - `decision 46 (10-12): (a) 2026-12-06T11:43` (relayed);
  - `decision 46 (10-12): (a) 2026-12-06T13:05` (owner, in this session);
  - `after outcome: run 10-12 2026-12-06T12:00` (owner, in this session).
- **Leader for plans 10-14, 10-16 and 10-20:** `l5v-voyage-rerank-ts`.

## Deferred

- **BM25 statistics rebuild under the statement timeout.** A paged rebuild, or an owner-approved session timeout for the command, is needed before any BM25 arm can run on R or L.
- **Records of applied migrations.** The legal project's `schema_migrations` does not list 1026 or 1035, which were applied by the desk session.
