# Phase 12 gate pre-registration (plans 12-01 to 12-13)

Registered with the plans on branch `plan/halfvec` (base `main` at `d3c920bb`), before any run of the phase and before any file these rules govern exists (12-CONTEXT D-08; the pre-registration pattern of `09-GATES.md`). Plans run these rules and never edit them after a result exists. A failed rule is recorded as failed; nothing is tuned toward a pass.

**What was registered when.**
- v1, 2026-12-08, branch `plan/halfvec`, written by the planning run on Opus (D-01). At this moment none of the following exists on any branch: the switch `RAG_DENSE_STORAGE`, a migration of the phase, the copy table, the state table, the command `rag:halfvec`, the tool `eval/harness/dense-leg-run.mts`, the module `rag_eval.dense_compare`, a run configuration `halfvec-*`, the comparison spec `eval/config/phase12-comparison.json`, a record `12-MEASUREMENT.md` or `12-LIVE-RECORD.md`, or anything under `eval/reports/phase-12/`. The only measurement that exists is the research's read-only catalog read on the medical project (12-RESEARCH.md, "Sizing", Q1 to Q5, 2026-12-08 11:15 UTC); it sized the problem and is no input to any rule below. Registered: the common definitions, the numbers N12, the arms, the run configurations, groups G12-OFF, G12-FIX, G12-SITE and G12-X, the readings R12, the verdict words, the steps and what each record line reads.
- Same day, before any run and before any file these rules govern existed (nothing was run): on the orchestrator's update that migration 1046 (`exec/quick-search-rpc-timeout`) sets a 15 s statement timeout on six search functions, rule G12-OFF-6 gained the `proconfig` clause for the four of them the phase recreates, and plan 12-05 joined its readers. No threshold, number, metric, seed or verdict word moved.
- 2026-12-12, amendment of N12-10 (branch `exec/12-08`, before plan 12-11 runs anything). State when it was made: no phase-12 result existed: nothing under `eval/reports/phase-12/`, no proof record, no `12-LIVE-RECORD.md`, and no rule of this file had been read. The only runs before it were plan 12-09's development runs of its own tool and harness (git-ignored output, not recorded as a reading, read by no rule). Reason: N12-10 registered `p_exact_scan_cutoff` 1,000,000, but `hybrid_search_chunks` (migration 1048, as in 1043 before it) refuses any value above 100,000 with `hybrid_search_chunks: limit out of range`, SQLSTATE 22023, so every exact arm at the registered value would end in an error; plan 12-09 found this, and `eval/harness/dense-leg-run.mts` sends 100,000 and stops with `exact_not_taken` when an exact arm does not report `dense_mode` exact. What moved: the cutoff value only, in N12-10 and in the definition of `F-EXACT` (1,000,000 to 100,000). What did not move: every rule, threshold, number, arm, metric, seed, run configuration and verdict word; the exact arms still must take the exact path, which the tool asserts on every item (a tenant above 100,000 vectors is refused, never read as ANN).
- A rule that turns out wrong is changed by a new commit of this file made before the affected run, with the reason; never after a result. An amendment made while some results exist is written here in full: the state when it was made, the reason, what moved, what did not move.
- Known in advance, each to be made by a dated entry before the run it governs: (1) if the owner's answer at plan 12-01 is not a storage option that includes the half-precision copy, this file is superseded by the planner's revision (D-02) and no rule below is read; (2) if the owner's answer to question 2 of plan 12-01 is "float4 while it exists" (`Q2-B`, overturning D-14 of 12-CONTEXT.md), rule G12-FIX-5 reads the lexical-hit similarity from the float4 value and its registered expectation becomes "identical to the float4 run"; (3) if the test harness's pgvector cannot build or use an HNSW `halfvec_cosine_ops` index (plan 12-02, task 1), the fixture rules that need the index run with the exact scan (`p_exact_scan_cutoff` above the fixture's rows) and the record says so; no threshold moves.

## Common definitions

- **Paired difference:** the per-item metric of the candidate arm minus that of the reference arm, mean over items, 95% interval by paired bootstrap with 10,000 resamples and seed 20261128 (N12-8). "Shown worse beyond the band": the interval's lower bound is below minus the band. "Within the band": the lower bound is at or above minus the band.
- **Noise band:** `eval/config/noise.json` as it stands on the phase base (k 3, floor 0.02), with the no-slice-drop rule version 2 and `min_gate_n` 10. A dense-leg reading is deterministic for a fixed graph, so its band is the floor, 0.02 (N12-1).
- **Arms** (all on one tenant, the same items, the same query vector per item, embedded once and reused by every arm; the half-precision arms cast that vector in SQL):
  - `F-ANN`: `hybrid_search_chunks` with `p_dense_storage` absent (today's float4 HNSW scan).
  - `H-ANN`: the same call with `p_dense_storage = 'halfvec'` for a tenant in state `ready`.
  - `F-EXACT`: `F-ANN` with `p_exact_scan_cutoff` = 100,000 (N12-10), so the function takes its exact path.
  - `H-EXACT`: `H-ANN` with the same cutoff.
  - Every arm: the legacy embedding profile (`openai-3-small-1536`), `p_dense_limit` 50 (the function sets `hnsw.ef_search` = least(greatest(2 x 50, 100), 1000) = 100 in both branches), `p_lexical_limit` 0, no filter other than the tenant, and one `p_iterative_scan` value pinned for all four arms and written in the record (N12-9). With access groups enforced on the site, the arms pass the access arguments the site's own requests pass for an admin of the tenant, the same in every arm.
- **Gold:** an item's gold spans as the eval harness reads them; a chunk is relevant when `rag_eval.matching.chunk_matches_span` holds for one of the item's spans. Only answerable items enter recall, MRR and nDCG.
- **Metrics of the dense-leg reading:** `recall@k` (k = 5, 10, 20): 1 when a relevant chunk is in the first k, else 0. `MRR@10`: 1 / rank of the first relevant chunk when the rank is 10 or better, else 0. `nDCG@10`: binary relevance, each gold span counted at its first matching rank only (`rag_eval.ndcg.gold_unit_first_hits`), the discount of `rag_eval.ndcg` with k fixed at 10, the ideal over min(number of gold spans, 10). `overlap@k` (k = 10, 50): |first k chunk ids of the arm ∩ first k chunk ids of `F-EXACT`| / k, over every item (no gold needed). `Δcos`: for every chunk that `F-EXACT` and `H-EXACT` both return for an item, the halfvec similarity minus the float4 similarity, as the two arms report them.
- **Metrics of the eval-route reading:** the report contract of the eval harness unchanged (recall@5, recall@10, MRR, nDCG at the context k, false and correct refusal rates, the slices of `eval/config/noise.json`), and the refusal decision of each item.
- **Fixture:** the main fixture golden set (`eval/fixtures/golden.jsonl`) against the main fixture tenant, in both fixture modes (`prechunked`, `ingest`), with the committed baselines `eval/baselines/fixture-baseline.json` and `eval/baselines/fixture-ingest-baseline.json`. Fixture vectors come from `eval/harness/fixture-embedder.mts` (hashed n-grams); a fixture result proves wiring only and can never allow a site's switch (D-08; the EMB-05 path refuses fixture evidence the same way).
- **Site golden set:** the site's gated population as `eval/config/gate-population.json` and the site's own golden files define it (the `dev` items; the `test` items stay an unread reserve), frozen with its manifest hash before the first arm reads it.

## N12. Registered numbers

| Id | Number | Value | Carried by |
|----|--------|-------|------------|
| N12-1 | Band of a paired dense-leg metric | 0.02 (the floor of `eval/config/noise.json`) | `rag_eval.dense_compare` |
| N12-2 | Overlap margin: `H-ANN` against `F-EXACT` may fall below `F-ANN` against `F-EXACT` by at most | 0.01, mean over items, at k = 10 and at k = 50 | `rag_eval.dense_compare` |
| N12-3 | Exact agreement on a site: `H-EXACT` against `F-EXACT`, mean `overlap@10` at least | 0.99 | `rag_eval.dense_compare` |
| N12-4 | Fixture cosine bound: max abs(`Δcos`) at most | 0.002 (two units of 2^-10: the fp16 relative rounding of both vectors, bounded by Cauchy-Schwarz on unit vectors; only a wiring defect such as a normalisation, a wrong vector or a wrong cast passes it) | `rag_eval.dense_compare`, `tests/rag-db/halfvec-store.test.mts` |
| N12-5 | Site cosine bound: p99 of abs(`Δcos`) at most, and max at most | 0.0001 and 0.0005 | `rag_eval.dense_compare` |
| N12-6 | Refusal agreement on a site: share of items with the same refusal decision at least; every item that flips has its top similarity within | 0.99; 0.001 of the floor that decided it | `rag_eval.dense_compare` |
| N12-7 | Answerable items a site reading needs | 30 (below it the reading is `not read (golden set too small)`) | `rag_eval.dense_compare` |
| N12-8 | Bootstrap | 10,000 resamples, seed 20261128, 95% interval | `rag_eval.dense_compare` (through `rag_eval.paired`) |
| N12-9 | Dense limit of the reading; iterative scan | 50; one value for all arms, the site's configured `RAG_HNSW_ITERATIVE_SCAN` (`relaxed_order` when access groups force it), written in the record | `eval/harness/dense-leg-run.mts` |
| N12-10 | Exact-arm cutoff | `p_exact_scan_cutoff` 100,000 (the largest value `hybrid_search_chunks` accepts); an exact arm that does not report `dense_mode` exact ends the reading (`exact_not_taken`) | `eval/harness/dense-leg-run.mts` |
| N12-11 | Conversion batch | 500 rows a call by default, 1 to 1000 accepted, `SET statement_timeout = '120s'` on the batch function | plan 12-06 |

## Run configurations

Committed by plan 12-09 before any run reads them. "Off" arms reuse existing files.

| Name | File | Contents |
|------|------|----------|
| `halfvec-off` | none (no run configuration) | the default environment: `RAG_DENSE_STORAGE` unset, the legacy pipeline |
| `halfvec-on` | `eval/config/runs/halfvec-on.json` | `RAG_DENSE_STORAGE=halfvec`; the harness enables, converts and marks ready every fixture tenant before the first item (plan 12-09) |
| `v2-halfvec-off` | `eval/config/runs/v2-all-off.json` (existing) | the v2 pipeline with every later switch off (check `report_only`, the reference of the v2 runs) |
| `v2-halfvec-default` | `eval/config/runs/v2-all-off.json` with the spec's `env` `RAG_DENSE_STORAGE=float4` | the explicit default value; must equal `v2-halfvec-off` |
| `v2-halfvec-on` | `eval/config/runs/v2-halfvec-on.json` | `v2-all-off` plus `RAG_DENSE_STORAGE=halfvec`, with the same harness preparation |
| `halfvec-not-ready` | `eval/config/runs/halfvec-not-ready.json` | `RAG_DENSE_STORAGE=halfvec` with the fixture tenants enabled and converted but not marked ready (state `converting`) |

## G12-OFF. Off identity (gating; fixture and CI)

| Rule | Criterion | Read by |
|------|-----------|---------|
| G12-OFF-1 eval | With `RAG_DENSE_STORAGE` unset, `npm run test-rag` in `prechunked` and in `ingest` mode gives `paired.all_zero == true` against the two committed baselines as they stand on the phase base; and the run `v2-halfvec-default` equals the run `v2-halfvec-off` in both fixture modes (check `equal_runs`, the form the phase 5.2.1 comparison uses for `v2-p521-off`). No plan rewrites a baseline, a golden file or a corpus file | every plan that touches retrieval; plan 12-11 on the complete tree |
| G12-OFF-2 entry points | `tests/rag-e2e/defaults-equal-phase9.test.mts`, `defaults-equal-phase54.test.mts` and `defaults-equal-phase53.test.mts` pass with only the pin `RAG_DENSE_STORAGE=float4` added to their later-pin maps: eval, chat, embed and voice-rag results and the retrieval configuration hash equal their references in both deployment modes | plan 12-03; plan 12-11 |
| G12-OFF-3 SQL | On one fixture database with every migration and one with the migrations up to and including the newest body the phase builds on (1043 on the planning base for the two search functions, 0930 for the two legacy functions), the functions called without `p_dense_storage` return the same rows, ranks, similarities, scores and `dense_mode` values, in both deployment modes, for a dense-only, a lexical-only and a hybrid call, with and without access keys: `hybrid_search_chunks` and `rag_bm25_search_chunks` in `tests/rag-db/halfvec-off-equals-today.test.mts`, `match_document_chunks` (single-tenant) and `match_documents_by_workspace` (multi-tenant) in `tests/rag-db/halfvec-legacy-rpcs.test.mts` | plans 12-04, 12-05 |
| G12-OFF-4 storage | With no state row, a write through every writer of `document_chunks.embedding` (the list of plan 12-02) leaves the copy table empty; after the migrations of the phase the state table is empty; `tests/rag-e2e/phase32-all-off.test.mts` passes unchanged | plans 12-02, 12-11 |
| G12-OFF-5 config and hash | `node scripts/check-config.mjs` and `node scripts/ci/check-settings-classification.mjs` pass; `RAG_DENSE_STORAGE` is a generated row of the Config UI and no file under `scripts/config-ui/` changes; the retrieval configuration hash of the default environment and of `eval/config/runs/v2-default.json` is byte-identical before and after the phase, and the switch adds one key only at `halfvec`; the request arguments of both search functions and both legacy functions are unchanged while the switch is off (`tests/fixtures/python-parity/rpc-args.json` keeps every existing case unchanged) | plans 12-03, 12-07, 12-08 |
| G12-OFF-6 table and function rules | `tests/rag-db/publish-hot-flip.test.mts` and `tests/rag-db/bm25-filter-parity.test.mts` pass unchanged: no index on `document_chunks` names `is_current` or `status`, the publish flip stays a HOT update with the copy trigger present, and every filter parameter of `hybrid_search_chunks` has the same predicate in `rag_bm25_search_chunks`; and every function the phase recreates among those migration 1046 times out (`hybrid_search_chunks`, `rag_bm25_search_chunks`, `match_document_chunks`, `match_documents_by_workspace`) carries `statement_timeout=15s` in `pg_proc.proconfig` (`tests/rag-db/halfvec-search.test.mts`, `tests/rag-db/halfvec-legacy-rpcs.test.mts`) | plans 12-02, 12-04, 12-05 |

## G12-FIX. Switch on, fixture (gating for the phase's merge; wiring proof only)

| Rule | Criterion | Read by |
|------|-----------|---------|
| G12-FIX-1 cast identity | For every enabled fixture tenant, after conversion and after a write through each writer: every copy row equals `embedding::halfvec(1536)` of its chunk (0 mismatches), a copy row exists exactly when the chunk has a float4 value (0 missing, 0 orphans), and no copy value was normalised | plans 12-02, 12-06; plan 12-11 |
| G12-FIX-2 cosine bound | On the fixture, `Δcos` of `H-EXACT` against `F-EXACT`: max abs(`Δcos`) at most N12-4; p50, p99 and max are reported | plan 12-09 (tool), plan 12-11 (run) |
| G12-FIX-3 served and fallback | Under `halfvec-on` and `v2-halfvec-on`, every request with a dense leg records `dense_storage_halfvec` and none records `dense_storage_unavailable`; under `halfvec-not-ready`, every such request records `dense_storage_unavailable` and its retrieval equals the `halfvec-off` run item by item (candidates and refusal decision) | plans 12-07, 12-08, 12-11 |
| G12-FIX-4 contract gate | `halfvec-on` against `halfvec-off` and `v2-halfvec-on` against `v2-halfvec-off`, both fixture modes: `rag_eval.gate` finds no gated slice beyond the noise band. The items whose candidates or refusal decision changed are counted and listed by id (report only; near-ties of hashed fixture vectors may swap) | plan 12-11 |
| G12-FIX-5 lexical similarity | Under `v2-halfvec-on` with lexical search on, every lexical hit carries a non-null similarity, and for each such hit abs(similarity minus the float4 run's similarity of the same chunk and item) is at most N12-4 (under the answer "float4 while it exists" of plan 12-01 question 2: equal to the float4 run) | plans 12-04, 12-11 |
| G12-FIX-6 overlap (report only on the fixture) | `overlap@10` and `overlap@50` of `H-ANN`, `F-ANN` and `H-EXACT` against `F-EXACT` | plan 12-11 |

## G12-X. Isolation, reach and rollback (gating)

| Rule | Criterion | Read by |
|------|-----------|---------|
| G12-X-1 isolation | `tests/rag-db/halfvec-two-tenant.test.mts` passes in both deployment modes: no chunk, id or similarity of tenant B is returned through any arm of a call made with tenant A's key, even when both tenants hold identical vectors; a copy row cannot be written under another tenant's key (the guard rewrites it from the chunk); every new function is refused to `anon` and `authenticated`; a key of the other deployment mode is refused. An assertion about a second tenant runs in multi-tenant mode and has the key-mode refusal as its single-tenant counterpart | plan 12-10 |
| G12-X-2 access | `tests/rag-db/access-canary-matrix.test.mts` has rows for the half-precision dense leg, the lexical-hit similarity from the copy and both legacy functions; an outsider of an access group gets no restricted chunk or id through them; the copy table is a derived table of `tests/rag-db/access-catalog-sentinel.test.mts` and every reader of it is FILTERED or EXEMPT with a reason | plan 12-10 |
| G12-X-3 purge | `tests/rag-db/purge-store-coverage.test.mts` passes with the copy table classified `cascade` and the state table `exempt`; a lineage purge and a chunk deletion leave no copy row of the removed chunks | plans 12-02, 12-10 |
| G12-X-4 reach | Every reader and writer of `document_chunks.embedding` in the inventory of 12-RESEARCH.md ("Reader and Writer Inventory") is either covered (the four search functions read the copy under the switch; every writer is covered by the trigger) or listed by name as unaffected in `tests/rag-db/halfvec-reach.test.mts` with its reason; a reader or writer that the catalog shows and the list does not name fails the test | plan 12-10 |
| G12-X-5 rollback | `disable` of a ready tenant makes the next request fall back to float4 with `dense_storage_unavailable` and no redeploy; the switch at `float4` sends today's arguments; `removal-report` refuses to print the step-1 statements while any tenant with float4 vectors is not `ready` or the copy index is not valid | plans 12-06, 12-10 |

## G12-SITE. Per-site reading (decides whether the owner may set that site's switch)

Read once per site, on that site's golden set, by owner-started steps (section "Steps"). A site that fails a rule keeps float4; nothing is retuned and the rule is not read again on the same golden-set manifest without a dated entry here.

| Rule | Criterion |
|------|-----------|
| G12-SITE-0 inputs | The tenant is `ready` (`npm run rag:halfvec -- check` reads 0 missing, 0 orphans, index valid) and the golden set has at least N12-7 answerable items in its gated population; otherwise the verdict is `not read` with the reason |
| G12-SITE-1 dense-leg metrics | `H-ANN` against `F-ANN`, paired per item: `recall@5`, `recall@10`, `recall@20`, `MRR@10` and `nDCG@10` are each within the band N12-1 |
| G12-SITE-2 graph overlap | Mean `overlap@10` and `overlap@50` of `H-ANN` against `F-EXACT` are each at least the same mean of `F-ANN` against `F-EXACT` minus N12-2 |
| G12-SITE-3 rounding | `H-EXACT` against `F-EXACT`: mean `overlap@10` at least N12-3; abs(`Δcos`) within N12-5 |
| G12-SITE-4 refusal | Two eval-route runs on the site's deployment, the first with `RAG_DENSE_STORAGE=float4` and the second with `halfvec`, everything else equal and recorded: refusal decisions agree under N12-6 |
| G12-SITE-5 contract gate | The same two runs: `rag_eval.gate` with the float4 run as baseline finds no gated slice beyond the noise band |

**Verdict words.**
- `fixture: wiring proven` when every gating rule of G12-OFF, G12-FIX and G12-X reads PASS; otherwise `fixture: wiring failed (<rule ids>)`. It allows the phase's code to merge with the default unchanged. It allows no site's switch.
- `site <slug>: halfvec equivalent` when G12-SITE-0 to G12-SITE-5 pass. It allows the owner to set that site's `RAG_DENSE_STORAGE=halfvec` (step S12-4) and, after the switch has served, to drop that site's float4 HNSW index (step S12-5). It allows nothing on another site.
- `site <slug>: halfvec not equivalent (<rule ids>)`: the site keeps `float4`; the owner may `disable` and `clear` the copy; nothing is retuned.
- `site <slug>: halfvec not read (<reason>)`: golden set too small, tenant not ready, or owner declined a step. Nothing is allowed.
- `shipped default: float4 (unchanged)`: always, in this phase. A change of the repository default needs `eval/config/gate-population.json` mode `real`, `python -m rag_eval.ship_check` and the owner's decision (VEC-06), and is not planned here.

## R12. Readings beside the gates (report only)

| Reading | What is measured | Record line |
|---------|------------------|-------------|
| R12-STORE | Per site after conversion and again after step S12-5: average `pg_column_size` of a float4 and of a copy value, the copy table's heap, TOAST and index sizes, the float4 HNSW size, `document_chunks` TOAST and heap, and the bytes the drop of step S12-5 returned | `R12-STORE <slug>: reported (<numbers>)` |
| R12-LAT | p50 and p95 (nearest rank, as `eval/harness/query-llm-stats.mts` computes them) of the dense-leg call time of `F-ANN` and `H-ANN`, and of the eval-route `search` stage in both runs, beside `eval/config/latency-budgets.json` | `R12-LAT <slug>: reported (<numbers>)`; on the fixture `R12-LAT fixture: reported (<numbers>)` |
| R12-CONV | Conversion: rows, statement time, ms per row, batches; write throughput of `rag_write_chunks` while both HNSW indexes exist, when an ingest ran | `R12-CONV <slug>: reported (<numbers>)` |
| R12-MEM | Index sizes against `shared_buffers` and the instance's memory before and after step S12-5 | `R12-MEM <slug>: reported (<numbers>)` |

## Steps

Every paid or live step of the phase. Plans 12-02 to 12-12 hold none: their tests and fixture runs call no provider and no hosted project. Step ids carry the site's slug in the record (`S12-1 medical`, for example). Site order is the owner's (D-12); medical is recommended first; the general production site is never touched before the owner says so.

| Step | Plan | What | Who starts it | Estimate (upper bound) |
|------|------|------|---------------|------------------------|
| S12-0 | 12-01 (first site), 12-13 task 1 (every site) | The read-only measurement of `12-RUNSHEET-MEASURE.md` (Management API, `read_only: true`, numbers only) | the session (free read) | USD 0; eight read-only statements |
| S12-1 | 12-13 task 1 | Apply the phase's migrations (and any trunk migration the site lacks, listed first), one re-apply to prove idempotence, then the catalog read of grants, search paths, the empty copy index and its validity | the owner, after a backup note | USD 0 metered; the trigger creation takes a brief SHARE ROW EXCLUSIVE lock on `document_chunks`; the new tables and the empty index are instant |
| W12-1 | 12-13 task 2 | `npm run rag:halfvec -- enable`, `convert`, `check`, `ready` for the site's tenants, each report first, then `--apply --database-host <host>` | the owner (write run: report, owner go, writes) | USD 0 metered; about 3 to 13 minutes of statement time at medical's 50,179 vectors (3.4 to 15 ms per HNSW insert), recomputed from the dry-run counts |
| S12-2 | 12-13 task 2 | Copy index validity and size (read); only if invalid: `DROP INDEX CONCURRENTLY` and `CREATE INDEX CONCURRENTLY` from psql per the run sheet | the session reads; the owner rebuilds | USD 0; a rebuild estimate (memory, time) is computed from the read before it |
| S12-3 | 12-13 task 2 | The readings: `dense-leg-run.mts` run by the owner on the owner's machine (query embeddings: paid, under USD 0.01 for 500 items at the price line of `text-embedding-3-small`), then the two eval-route runs with the deployment value toggled to `halfvec` and back | the owner | under USD 0.01 for the embeddings; eval-route runs at the site's own generation cost, estimated from the item count before the step |
| S12-4 | 12-13 task 3 | Set the site's `RAG_DENSE_STORAGE=halfvec` (a deployment value) after `site <slug>: halfvec equivalent` | the owner (checkpoint:decision) | USD 0 |
| S12-5 | 12-13 task 3 | Step 1 of the float4 removal: `DROP INDEX CONCURRENTLY idx_document_chunks_embedding` from psql, after `removal-report` prints no blocker and the switch has served | the owner (checkpoint:decision) | USD 0; frees the float4 HNSW (307,322,880 bytes on medical at the research read); way back: `CREATE INDEX CONCURRENTLY` from the run sheet |
| (deferred) | none | Step 2 of the float4 removal (clearing the float4 values, then a rewrite) | not in this phase | see `12-PLAN-INDEX.md`, "Deferred" |

How steps are recorded in `12-LIVE-RECORD.md` (one section per site): `owner started <step id> <slug>: <UTC time>` for S12-1, S12-2 (rebuild only), S12-3, S12-4 and S12-5; a write run by `report W12-1 <slug>: <counts>`, `owner go W12-1 <slug>: <UTC time>` and one `write W12-1 <slug>: <command>, <status>` line per apply; a step not taken by `step <step id> <slug>: not run (<reason>)`. A result of an owner step without the owner's line is not accepted.
