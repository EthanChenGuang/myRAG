# 261222-csn GATES: re-run of the live calculation measurement of 05.2.1-25

Committed and pushed before any run it governs. Status: registered, not run. Nothing below is changed after a result is
seen; a change is an amendment with its own commit, pushed before the first run it covers.

Amendment 1 (2026-12-22, before any run): the first version listed `paraphrase_consistency` and other rates as "never
deciding". 05.2.1-25 has no such exclusion, so it is removed and the deciding slices are named. The reader fix commit is
updated after review.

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
| Code | both arms on the same commit, which must contain the final reader fix `1f14cc6b7bb103f8df2597ed8ece9bd62fab8618` (check: `git merge-base --is-ancestor 1f14cc6b7bb103f8df2597ed8ece9bd62fab8618 HEAD`) |
| Runs | one per arm, off first |

Only the reader changed (`locateStatedNumber` in `src/lib/rag/calc/check.ts`). Items, scorer, prompts, tolerance and
thresholds did not.

## Metric and pass rule (unchanged)

- Primary metric: `numeric_correctness`, population `all_items`, slice `overall`, tool on against tool off.
- Rule D-78, in the words of 05.2.1-25-PLAN: "the switches are recommended for default-on only if numeric correctness
  rises and no other slice drops beyond the noise band". Its report instruction: "report numeric correctness and paraphrase
  consistency per language for both, and whether any other slice dropped beyond the noise band".
- 05.2.1-25 did not list its slices and excluded none. So every quality slice both reports carry decides, tool on against
  tool off:

| Deciding metric | Slices | Worse is |
|---|---|---|
| `numeric_correctness`, `numeric_correctness_effective`, `paraphrase_consistency`, `steps_listed_rate`, `evidence_in_context_rate` | overall, en, it, zh, category; both populations where reported | lower |
| Recall@5, Recall@10, MRR, nDCG@k | every slice of the report tables | lower |
| False refusal, `truncation_rate` | every slice of the report tables | higher |

- `calc_used_rate`, `calc_not_verified_rate` and `calc_review_rate` are 0 with the tool off, because no calculation is
  offered there, so they cannot drop. 05.2.1-25 gives them no direction. They are reported in full, as is latency.
- Band: `eval/config/noise.json` (`k` 3, `floor` 0.02). It holds no calculation metric and there is one run per arm, so no
  spread is measured: the band is the 0.02 floor, for every deciding slice. This is the strict reading, fixed before the
  run. No minimum slice size is applied, because 05.2.1-25 registered none; each n is reported.
- Validity: 45 traces per arm, both hashes above equal, 0 answer errors. A run that fails this is void and reported as void;
  it is not repeated without an amendment.
- Reader audit (report-only): for every item scored wrong, whether the expected value is in the answer and what the reader
  took instead, as counts per arm and language. A remaining reader miss is reported; the reader is not changed and the
  run is not re-scored under this registration.
- Neither outcome turns a switch on. `RAG_CALC_CHECK` and `RAG_CALC_TOOL` stay off on every site until the owner decides.

Reporting notes (added 2026-12-22 before any run; no rule change):

- The verdict shows `calc_not_verified_rate` and `calc_review_rate` next to the D-78 result.
- The code pin needs the fix commit in the history of the run's commit, so the branch is merged with a merge commit, not
  squashed.

## Cost

Estimate about $0.35 for both arms (05.2.1-25 measured $0.0377 off and $0.2745 on, $0.3122 together). Stop at $1.00, read
from the provider's key usage before and after each arm. The spend needs the owner's approval in the running session.

## Commands (not run here)

    NODE_USE_ENV_PROXY=1 npx tsx eval/harness/run-nightly.mts --calc-live eval/config/runs/calc-live-tool-off.json --generator live --generator-model <generator of the record> --out eval/out/calc-rerun-tool-off
    NODE_USE_ENV_PROXY=1 npx tsx eval/harness/run-nightly.mts --calc-live eval/config/runs/calc-live-tool-on.json --generator live --generator-model <generator of the record> --out eval/out/calc-rerun-tool-on

`--generator-model` is required: the harness default is a larger model. The run uses the fixture database in process: no
site, no live database. Keep `eval/out/calc-rerun-*` until the audit is written (the 05.2.1-25 traces were not kept).
