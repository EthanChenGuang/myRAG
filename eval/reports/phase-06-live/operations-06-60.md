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
