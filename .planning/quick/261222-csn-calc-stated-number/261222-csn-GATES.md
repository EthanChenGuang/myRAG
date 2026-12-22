# 261222-csn GATES: re-run of the live calculation measurement of 05.2.1-25

Committed and pushed before any run it governs. Status: registered, not run. Nothing below is changed after a result is
seen; a change is an amendment with its own commit, pushed before the first run it covers.

Measurement: item `calc_live_error_rate` of `eval/decisions/05.2.1-live-verification.json` ("D1" in the orchestrator's
request). Reason for the re-run: the stated-number reader took source numbering for the answer's number, so the recorded
figures are confounded (`measurement_defect` in that record). Those figures stay as measured.

## Fixed inputs

| Input | Value |
|---|---|
| Items | the 45 `multi_step_calc` items of `eval/fixtures/golden.jsonl` (15 each en, it, zh; both splits), subset sha256 `b0ef81890193e079063dbf9132149dda6114e944e3445cef2d3a3d03499a8bf3`, equal to the 05.2.1-25 runs |
| Corpus | `eval/fixtures/corpus`, sha256 in the report must be `16f10857169c282a15df7f9434a43e0452111ae83c9c5b77a330f12eb4709160` |
| Arms | `calc-live-tool-off`, `calc-live-tool-on` (`eval/config/runs/`, unchanged; `RAG_CALC_CHECK=true` in both) |
| Generator | the generator of the 05.2.1-25 runs: `generator_model` of `calc_live_error_rate` in the record |
| Runs | one per arm, off first; code: the commit of this branch (or its merge) that contains the reader fix |

Only the reader changed (`locateStatedNumber` in `src/lib/rag/calc/check.ts`). Items, scorer, prompts, tolerance and
thresholds did not.

## Metric and pass rule (unchanged)

- Primary metric: `numeric_correctness`, population `all_items`, slice `overall`, tool on against tool off.
- Rule D-78, as in the record: the switches are recommended for default-on only if numeric correctness rises with the tool
  and no other slice drops beyond the noise band (`eval/config/noise.json`, `k` 3, `floor` 0.02); otherwise not
  recommended, with the reason.
- `noise.json` holds no calculation metric and there is one run per arm, so no measured band exists for the calculation
  slices. A drop in one is reported with its size against the 0.02 floor and counts as a drop beyond the band. This
  reading is the strict one and is fixed here, before the run.
- Reported next to it, never deciding: `numeric_correctness` in `evidence_in_context`, `numeric_correctness_effective`,
  `paraphrase_consistency`, `calc_used_rate`, `calc_not_verified_rate`, `calc_review_rate`, per language, generation latency.
- Validity: 45 traces per arm, both hashes above equal, 0 answer errors. A run that fails this is void and reported as void;
  it is not repeated without an amendment.
- Reader audit (report-only): for every item scored wrong, whether the expected value is in the answer and what the reader
  took instead, as counts per arm and language. A remaining reader miss is reported; the reader is not changed and the
  run is not re-scored under this registration.
- Neither outcome turns a switch on. `RAG_CALC_CHECK` and `RAG_CALC_TOOL` stay off on every site until the owner decides.

## Cost

Estimate about $0.35 for both arms (05.2.1-25 measured $0.0377 off and $0.2745 on, $0.3122 together). Stop at $1.00, read
from the provider's key usage before and after each arm. The spend needs the owner's approval in the running session.

## Commands (not run here)

    NODE_USE_ENV_PROXY=1 npx tsx eval/harness/run-nightly.mts --calc-live eval/config/runs/calc-live-tool-off.json --generator live --generator-model <generator of the record> --out eval/out/calc-rerun-tool-off
    NODE_USE_ENV_PROXY=1 npx tsx eval/harness/run-nightly.mts --calc-live eval/config/runs/calc-live-tool-on.json --generator live --generator-model <generator of the record> --out eval/out/calc-rerun-tool-on

`--generator-model` is required: the harness default is a larger model. The run uses the fixture database in process: no
site, no live database. Keep `eval/out/calc-rerun-*` until the audit is written (the 05.2.1-25 traces were not kept).
