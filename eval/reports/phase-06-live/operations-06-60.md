# 06-60 operations

06-60 registration: commit=62ad688d4cdec2aa1205722ab8e076d613e67dd4
06-60 timeouts: option=keep_2000

## Task 2: fixture proof (run once, from the registration commit, $0)

Commands: `rag_eval.phase_compare --spec eval/config/phase6-flip-comparison.json --out eval/reports/phase-06-flip` (exit 10); `rag_eval.compare frameworks --fixtures` (exit 0: ALL ZERO; 1 transform differs; fused order 1 tie-only, 6 rank; 0 problems); `tests/rag-e2e/defaults-equal-phase3.test.mts` (20 pass, 0 fail).

Comparison verdicts: `a` (legacy paired zero both modes, query-layer-off equals v2-all-off both modes) passed; `prod` failed; `medical` failed. `transform_delays` passed for all four candidate runs.

Cause of both candidate failures (the only failed detail, in all four candidate runs): `slice_hold ... category:no_answer has no retrieval metric measured in both runs`. The registered slice list holds `category:no_answer`, whose items have no gold evidence, so `slice_hold` (Recall@5, Recall@10, MRR only) cannot measure it and fails by construction. No noise-band offender was listed for any other named slice. A second spec defect: the spec does not set `summary: true`, so `comparison.json` carries no `all_off` block; the registered rule tool reads a missing `all_off` as fixture fail. Both are defects of the registered spec, not measured regressions. By the registered rule (no rule relaxed, no run repeated) both candidates read `fixture: fail`.

Per candidate and fixture mode (gate routing counts from the trace `query_plan.gate.transforms`; fallback = golden language zh/it with `language_detection.source: primary`; moved = kept chunk ids differ from query-layer-off):

| candidate | mode | items | config hashes | condense_history | translate | normalize_dates | decompose (gate) | expand (gate) | fallback zh | fallback it | token losses | moved multi_turn | moved cross_lingual |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prod | prechunked | 571 | 1 | 23 | 76 | 6 | 109 | 4 | 8 | 38 | 0 | 22 | 1 |
| prod | ingest | 719 | 1 | 23 | 76 | 6 | 118 | 4 | 8 | 38 | 0 | 22 | 1 |
| medical | prechunked | 571 | 1 | 23 | 0 | 6 | 109 | 4 | 8 | 38 | 0 | 22 | 0 |
| medical | ingest | 719 | 1 | 23 | 0 | 6 | 118 | 4 | 8 | 38 | 0 | 22 | 0 |

Gate routing counts name what the gate proposed; decompose, expand (both candidates) and translate, date normalization (medical) are switched off and do not run. multi_turn MRR deltas against query-layer-off are positive (prod +0.044 prechunked, +0.158 ingest; medical +0.075, +0.158).

06-60 fixture: candidate=prod; result=fail; fallback_zh=8; fallback_it=38; token_losses=0
06-60 fixture: candidate=medical; result=fail; fallback_zh=8; fallback_it=38; token_losses=0
06-60 amendment: AM-1 commit=c19d7a4b5c46b97c5ea35a4239a92674fbaf4a0d (orchestrator-authorised, not an owner signature)

## Task 2 rerun after AM-1 (once, from c19d7a4b, $0)

`rag_eval.phase_compare` exit 0 (PASS): verdicts `a`, `prod`, `medical` passed; `all_off.paired_all_zero` true (legacy-prechunked, legacy-ingest); gated all passed; noise-band violations 0; every run passed, `transform_delays` included. Frameworks comparison (first run, independent of the spec) exit 0. Per candidate run: one config hash, 0 protected-token losses, 0 skipped transforms (571 items prechunked, 719 ingest). Routing, fallback and moved counts as in the first-run table (same code and items). Fixture extras file `eval/reports/phase-06-flip/fixture-extras.json` (`frameworks_exit` 0, `token_losses` 0). Rule tool with `--ship-check none`: `not_run:not_given,latency_not_measured` for both.

06-60 fixture (after AM-1): candidate=prod; result=pass; fallback_zh=8; fallback_it=38; token_losses=0
06-60 fixture (after AM-1): candidate=medical; result=pass; fallback_zh=8; fallback_it=38; token_losses=0

## Task 3: live query-LLM reading on fixtures (report-only, under the owner's < $3 rule)

Start rule: owner standing rule of 2026-12-16 (spend < $3 with an estimate may auto-run), stated in the orchestrator's kickoff. Estimate $0.03, cap $0.50. `NODE_USE_ENV_PROXY=1 npm run test-rag -- --run-config eval/config/runs/q06-flip-<c>.json --live-query-llm --live-query-llm-cap <650|60> --out eval/out/06-60-live-<c>`; both exit 0, no cap reached. Statistics with `query-llm-stats.mts --limits condense=1050,translate=1050`. Model `openai/gpt-4.1-nano`. Dollars at $0.10 / $0.40 per million input / output tokens. The eval run has no group deadline (D-27), so no call timed out; the share is of calls whose wall time is within the registered 1050 ms limit. Never a gate input or baseline.

| candidate | calls | condense n / p50 / p95 ms / within 1050 | translate n / p50 / p95 ms / within 1050 | in / out tokens | protected-token losses | transforms skipped | usd |
| --- | --- | --- | --- | --- | --- | --- | --- |
| prod | 99 | 23 / 923 / 1777 / 0.652 | 76 / 1016 / 1516 / 0.566 | 24543 / 3023 | 0 | 1 (`protected_token_lost`, variant dropped, original kept) | 0.00366 |
| medical | 23 | 23 / 1066 / 1552 / 0.478 | n/a | 8172 / 754 | 0 | 0 | 0.00112 |

06-60 live: candidate=prod; result=measured; calls=99; within_limit_condense=0.652; within_limit_translate=0.566; usd=0.0037
06-60 live: candidate=medical; result=measured; calls=23; within_limit_condense=0.478; usd=0.0011
06-60 spend task3: $0.0048 of cap $0.50

## Task 4: not reached (owner checkpoint)

Run sheet (no site call, no SQL made): population per site is the approved `production` and `human` items of the site's private domain set, from the private golden file the owner supplies (counts and multi-turn counts read only then); fewer than 100 reads `not_run:real_set_too_small`; medical with no multi-turn item, or PROD with neither a multi-turn nor a cross-lingual item, reads `not_run:no_multi_turn_items`. Arms OFF and candidate, paired, through `/api/internal/rag/run` of a Preview deployment (PROD site: project myRAG; medical site: project rag-med, database fsgaeysipkukqoocgzbx). Estimate $10 (about $5 per site: judge about $0.0225 and site calls about $0.0026 per item and arm, 100 items x 2 arms); cap $6 per site, $12 total, checked against provider usage before each arm. Owner allows branch-scoped Preview values, the deployment, the private golden file, and removes the branch values afterwards; Production deployment id and value names read before and after.

Owner lines, typed in the executing session: `CAP 06-60 $<amount>` then `START 06-60 <prod|medical|both>`, or `DECLINE 06-60`.

## Task 4: owner lines

- 2026-12-17 owner reply typed in this executing session, verbatim: "Allow Task 4 both", answering the question "Run Task 4 on the real gate population (estimate $10, cap $12), or decline it?". Recorded as `CAP 06-60 $12` (the cap named in the question; $6 per site) and `START 06-60 both`.
- Population check (records only; no site call, no SQL, no bucket read, $0): the registered population is approved `production` and `human` items, at least 100 per site.
  - Medical site (rag-med): golden v1 of plan 08.1 is machine-drafted and machine-reviewed. The 08.1 records read "Every item reads `claude_draft`, `approved` and `machine_reviewed` (406 of 406)" and "All items are `claude_draft` / `draft`"; plan 06-59 read golden v1 at 476 lines with all evidence in test-group documents. Real items: 0.
  - PROD site (myRAG, general): no real domain set exists on record. Plan 05.1.1-23 (first real domain test set, 100-300 items) is `status: halted`, pending real traffic and domain experts; the committed `eval/config/gate-population.json` stays `mode: legacy`. Real items: 0.
  - Both sites: `not_run:real_set_too_small` by the registered rule ("Fewer than 100 approved items: that site reads not_run:real_set_too_small and is not run"). No Preview value set, no deployment, no judge call. Spend $0 of the $12 cap.
  - If the owner holds a private real set this record does not know of, the owner supplies it (signed URL, as in plan 06-59) and Task 4 can run from this run sheet under the same cap.
