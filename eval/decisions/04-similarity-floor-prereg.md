# 04-similarity-floor: pre-registered gate for the calibrated similarity floor (D-34)

Status: pre-registered by plan 04-50, committed and pushed before any real-set run exists. The live fit is plan 04-52, started only by the owner.

Purpose: this file fixes, before any real-set number is seen, the rule that decides whether a similarity floor fitted on the real domain set may be recorded on the serving embedding profile. The gate, its validity rule, its expressions and its outcome rule below are never edited after a result.

## Commands of the live step (owner, plan 04-52)

Names in angle brackets are supplied by the owner. Nothing below runs in plan 04-50.

1. `npm run rag:embedding -- floor-status --json > <floor-status.json>` (the serving profile, its `context_threshold` and the active chunking profiles).
2. `uv run --directory eval python -m rag_eval.calibrate refusal --floor-only --run-config <run-config.json> --base-url <base-url> --golden <private-golden.jsonl> --gate-spec eval/config/similarity-floor-gate.json --registry-status <floor-status.json> --tenant-key <tenant-key> --out <out-dir>` (add `--multi-tenant-judgment owner_accepted_deployment_wide` only in a multi-tenant deployment, and only on the owner's word).
3. `uv run --directory eval python -m rag_eval.floor_gate evaluate --result <out-dir>/refusal-calibration-result.json --spec eval/config/similarity-floor-gate.json --out <out-dir>/floor-evidence.json`.
4. `npm run rag:embedding -- record-floor <out-dir>/floor-evidence.json --profile <profile-id>` (only after exit 0 of step 3), then `python -m rag_eval.floor_gate decision --evidence <out-dir>/floor-evidence.json --floor-status <floor-status-after.json>`.

## Population rule

An item is counted when its committed split equals `assign_split`, its `review_status` is `approved` and its `provenance` is one of `production`, `human`, `historical`. Every other item is left out and counted by reason. Expected items are the counted items of each split; an expected item without a trace counts against completeness.

## Validity codes (all must be true, else the run is void)

Read from the run itself (each trace's `effective_config.rag_env`, `embedding_model`, `deployment_mode`, `config_hash`, `retrieval_config_hash`, `refusal`), never from the run config.

- `live_run`: the fit ran against a deployment (`--base-url`).
- `real_population`: every counted item is approved and of a listed provenance, and the fit used the spec's provenances and review status.
- `min_items`: at least 100 counted items.
- `dev_minimums`: the text class has at least 20 answerable and 10 no-answer dev items.
- `holdout_minimums`: the text class has at least 6 answerable and 3 no-answer test items.
- `pipeline_v2`: every trace ran with `RAG_PIPELINE=v2`.
- `similarity_floor`: every trace ran with `RAG_REFUSAL_FLOOR` unset or `similarity`.
- `rerank_gate_off`: the rerank threshold gate decided no trace.
- `one_effective_config`: one `config_hash` across the traces.
- `profile_verified`: the `floor-status --json` switch equals the traces' `RAG_EMBEDDING_PROFILES` state and, with the switch off, the traces' `embedding_model` equals the serving row's model.
- `basis_verified`: the fit read the value the floor read (see "Fit rule").
- `completeness`: at most 5% of the expected items of each split without a trace, and at most 5% edge errors.
- `single_use`: exactly one ledger line for this spec, written by this run, and exactly one holdout evaluation.
- `multi_tenant_judgment`: single-tenant, or the operator passed `owner_accepted_deployment_wide`.
- `spec_inputs_match`: the fit used the target (0.05), the minimums (20 and 10, 6 and 3), the noise floor (0.02), the incumbent default (0.65) and the cell minimum (20) this spec pins, under this spec's sha256.

## Fit rule

- `python -m rag_eval.calibrate refusal --floor-only` is the only fitter. It needs no reranker and writes no thresholds or fixture floor file.
- Class: a trace is `translated` when its candidates carry `floor_similarity` and its plan holds a variant of kind `translated`; every other trace is `text`.
- Basis: when any candidate carries `floor_similarity`, that value is the basis for every trace (a trace without it is excluded and counted). Otherwise the basis is `similarity`, valid only while the deployment's query layer is off. A deployment with the query layer on and the translated floor off gives traces without `floor_similarity`: that run is void with the code `basis_unverified` (validity code `basis_verified` false).
- Text value: `fit_threshold` at the target 0.05 on the class-text dev items. Translated value: the same on the class-translated dev items, reading `floor_similarity`. Status `insufficient_data` below the dev minimums, `uncalibrated` when the value is not strictly between 0 and 1.
- Holdout: the frozen test split of the same run, evaluated once, with the existing pass rule `false_refusal_test <= target + max(noise_floor, 1 / n_test_answerable)`.
- Incumbent: the serving row's `context_threshold` when it is strictly between 0 and 1, else 0.65; translated: the row's `context_threshold_translated` when valid, else the text incumbent.
- `served`: rates over all counted items when each item is judged at the threshold its class would be served (incumbent: today's values; candidate: the values that would be recorded). When the translated value is not recorded, translated-class items are judged at the text value.

## Registered expressions (jq over the evidence file)

- G1 `.text.status == "calibrated" and .text.threshold > 0 and .text.threshold < 1`
- G2 `.text.dev.false_refusal_rate <= .text.target_false_refusal`
- G3 `.text.holdout.answerable_count >= 6 and .text.holdout.no_answer_count >= 3 and .text.holdout.false_refusal_rate <= .text.holdout_pass_limit`
- G4 `.served.dev.false_refusal_rate <= .served.incumbent_dev.false_refusal_rate and .served.holdout.false_refusal_rate <= .served.incumbent_holdout.false_refusal_rate`
- G5A `(.served.dev.false_refusal_rate + .served.dev.false_answer_rate) <= (.served.incumbent_dev.false_refusal_rate + .served.incumbent_dev.false_answer_rate) and (.served.holdout.false_refusal_rate + .served.holdout.false_answer_rate) <= (.served.incumbent_holdout.false_refusal_rate + .served.incumbent_holdout.false_answer_rate + 0.02)`
- G5B `.served.dev.correct_refusal_rate >= 0.5`
- G6 `[.cells[] | select(.gated) | .false_refusal_rate <= .incumbent_false_refusal_rate] | all`

The translated value is recorded only when GT1 to GT4 hold:

- GT1 `.translated.status == "calibrated" and .translated.threshold > 0 and .translated.threshold < 1`
- GT2 `.translated.dev.false_refusal_rate <= .translated.target_false_refusal`
- GT3 `.translated.holdout.answerable_count >= 6 and .translated.holdout.no_answer_count >= 3 and .translated.holdout.false_refusal_rate <= .translated.holdout_pass_limit`
- GT4 `.translated.dev.false_refusal_rate <= .translated.incumbent_dev.false_refusal_rate and .translated.holdout.false_refusal_rate <= .translated.incumbent_holdout.false_refusal_rate`

## False-answer bound

G5A and G5B are a planning-session choice, not an owner decision; the owner sees this bound before the start phrase of plan 04-52; the strict 0.05 false-answer cap is reported only.

This bound is a planning-session choice, not an owner decision. Reason: at the 0.65 floor the debug record measured about a third of answerable same-language questions and 18 of 24 cross-lingual ones below the floor, so the incumbent's errors are mostly false refusals; a fitted value is acceptable only if what it gains in false refusals is at least what it loses in false answers, and it must still refuse half of the no-answer items. The strict-mode cap of 0.05 on the false-answer rate is reported as `strict_cap_report` and never gated.

## XLG-03 reporting rule

The evidence holds one cell per query language and per pairing (`same`, `cross`: the query language against the language of the best-scored candidate) and split, with counts and the incumbent and candidate false-refusal and false-answer rates. A dev cell with at least 20 answerable items is gated (G6); smaller cells and every test cell are report-only. `xlg03_gap` is `met` when both dev pairing cells are gated and the cross cell's false refusal exceeds the same cell's by at most 0.02, `not_met` when it exceeds it by more, `insufficient_n` otherwise; it is reported, not gated.

## Outcome rule

`python -m rag_eval.floor_gate evaluate` writes a `SimilarityFloorEvidence` file and exits 0 when every validity code and G1 to G6 are true (`gate.passed` true), 11 when a validity code is false (void), 10 when an expression is false, 12 when the spec or the registration does not verify, 2 on a usage error. A void or failed gate records nothing and ends `not_recorded`; so does a run whose ledger line exists but that left no result to judge (void, reason `fit_incomplete`).

No-retry rule: there is no retry with other thresholds, items or code, and a run that measured is never repeated. A later measurement needs its own plan and registration.

## Restart rule

A run that ended before its ledger line was written measured nothing and may be started once more, in a new out directory; once a ledger line exists that run is the run, valid or void, and nothing is repeated.

The fitter enforces this through the test-split ledger and its start count (`eval/out/floor-attempts/<spec sha256>.json`): a start after a ledger line for this spec is refused with `floor_fit_refused: holdout_already_used`, a third start with `floor_fit_refused: restart_already_used`, so nobody decides a restart by reading files.

A run whose ledger line exists but that left no result to judge is void (`fit_incomplete`) and ends `not_recorded`.

## Cost

Retrieval only: one query embedding per item, no generator and no judge call. A deployment whose query layer or hosted reranker is on also makes its own query-model and rerank calls.

## Freeze

Freeze rule: the spec, this file, `eval/src/rag_eval/calibrate/` and `eval/src/rag_eval/floor_gate.py` are frozen at the commit that adds this file.

04-50 gate spec: sha256=ccede233c3a253355fdb63ab1482f266d0a7655eb870cf4de98585fc02ad6181
