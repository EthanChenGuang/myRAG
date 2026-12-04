# 06-50 decompose re-measurement with the real query model: decision record (A-13)

decompose: stays_out
expand: no_verdict

Outcome by the rule fixed in advance (registration section 7): gate G2 fails in run A and in run B, so decompose stays out; the two runs together hold 8 expand calls, fewer than 30, so expand gets no verdict and stays out. No retry with other thresholds, prompts, items, model or code, and no second attempt at a run.

## Registration and runs

| Item | Value |
| --- | --- |
| Registration | `eval/decisions/06-decompose-remeasure-prereg.md`, commit `454e4c4bb2c4d5c0ccf8a3e4436613652790eba6`, pushed before any run |
| Commit the runs were made on | `97d962d1d0daeb16b1effdfda08be441014f8266` (`exec/06-gap-46`) |
| Frozen inputs | `git diff --exit-code 454e4c4bb` over `src/lib/rag/query`, `src/lib/rag/lang`, `eval/harness`, `eval/fixtures`, `config/rag/language-packs.json`, `eval/config/runs/q06-live-decompose.json` and the registration file: exit 0 before run A and after the stats |
| Stats tool | `eval/harness/query-llm-stats.mts` sha256 `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9` (the registered value) |
| Owner start line | `06-50 start: received; source=owner_in_executing_session` (commit `97d962d1d`) |
| Model, framework | `openai/gpt-4.1-nano`, `llamaindex`, run config `q06-live-decompose`, `--live-query-llm-cap 400`, `--no-answers` |
| Runs made | 2 (A, then B), each once, registered commands with `NODE_USE_ENV_PROXY=1` |
| Stats files | `eval/reports/phase-06-live/decompose-remeasure-a.json` sha256 `69d8dfdc64d59067c05a77429b7ed323539ea334606fb2b65826e4c7081ffb96`; `decompose-remeasure-b.json` sha256 `ed4faae721a6534b9edd919978e0316f782a8815e132d5e8fe95a325be9593ad` |
| Trace and call inputs | run A traces sha256 `3a679342afd471fe4073d11ff4bf30c6c8ee66b83e36064a8511f6d8a9c99bca`, calls sha256 `8cbd11c8ef688f77d92f283375330744968f372e00276ba7bb3d667fc97f5fda`; both stay in the ignored `eval/out/06-50-a` and `eval/out/06-50-b`, not committed |

## Calls and tokens (from `query-llm-usage.json`)

| Run | Transform | Sent | ok | timeout | error | capped | Input tokens | Output tokens |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | decompose | 109 | 109 | 0 | 0 | 0 | 48810 | 1570 |
| A | expand | 4 | 4 | 0 | 0 | 0 | 812 | 77 |
| B | decompose | 109 | 109 | 0 | 0 | 0 | 48810 | 1648 |
| B | expand | 4 | 4 | 0 | 0 | 0 | 812 | 77 |

| Run | Calls | Input + output tokens | Stop | estimated_usd | Status |
| --- | --- | --- | --- | --- | --- |
| A | 113 | 49622 + 1647 = 51269 | null | not_provided | valid |
| B | 113 | 49622 + 1725 = 51347 | null | not_provided | valid |

Stop rule after run A: 113 calls (limit 400) and 51269 tokens (limit 400000): within the estimate, run B started. Validity: neither run stopped, decompose errors 0 of 109 in each run (limit 5%): both valid. Total 226 calls, equal to the registered estimate (2 x 113).

## Gates

A gate passes only when `jq -e '<registered expression>' <stats file>` prints `true` and exits 0. Each expression was taken verbatim from the registration.

| Gate | Run | Measured values | jq -e | Verdict |
| --- | --- | --- | --- | --- |
| G1 over-splitting (non-compound) | A | n 48 (>= 30); split_share 0.041667 (<= 0.20); at_cap_share 0.020833 (<= 0.05) | true, exit 0 | pass |
| G1 over-splitting (non-compound) | B | n 48 (>= 30); split_share 0.0625 (<= 0.20); at_cap_share 0.020833 (<= 0.05) | true, exit 0 | pass |
| G2 real decompositions kept (compound) | A | n 31 (>= 20); split_share 0.258065 (needs >= 0.80) | false, exit 1 | fail |
| G2 real decompositions kept (compound) | B | n 31 (>= 20); split_share 0.225806 (needs >= 0.80) | false, exit 1 | fail |
| G3 language | A | kept_language_mismatch decompose 0 + expand 0 = 0; zh n - reference_other_n = 38 - 0 = 38 (>= 20), same_reference_dropped_share 0 (number, <= 0.05); it 40 - 13 = 27 (>= 20), same_reference_dropped_share 0 (number, <= 0.05) | true, exit 0 | pass |
| G3 language | B | kept_language_mismatch decompose 0 + expand 0 = 0; zh 38 - 0 = 38, same_reference_dropped_share 0; it 40 - 13 = 27, same_reference_dropped_share 0 | true, exit 0 | pass |
| G4 protected tokens | A | protected_token_lost_items 1 (<= 1) | true, exit 0 | pass |
| G4 protected tokens | B | protected_token_lost_items 1 (<= 1) | true, exit 0 | pass |

Failing cells, as measured: G2 run A `decompose.groups.compound.split_share` 0.258065; G2 run B `decompose.groups.compound.split_share` 0.225806.

### Decompose groups (all values from the stats files)

| Run | Group | n | split_share | at_cap_share | mean_fanout |
| --- | --- | --- | --- | --- | --- |
| A | compound | 31 | 0.258065 | 0.096774 | 0.806452 |
| A | non_compound | 48 | 0.041667 | 0.020833 | 0.125 |
| A | excluded | 30 | 0.1 | 0 | 0.233333 |
| B | compound | 31 | 0.225806 | 0.096774 | 0.709677 |
| B | non_compound | 48 | 0.0625 | 0.020833 | 0.166667 |
| B | excluded | 30 | 0.133333 | 0 | 0.3 |

`mean_fanout` is the tool's mean of the sub-question count in each item's trace plan (0 when the plan holds none), over every decompose-ok item of the group. Unmatched traces 0 in both runs; reference block: enabled languages en, it, zh; enabled items 571; unconfigured items 0; condensed items 0.

### Per item language (G3 reads `same_reference_dropped_share` for zh and it; the other columns are descriptive, no gate)

| Run | Language | n | reference_other_n | n - reference_other_n | same_reference_dropped_share (G3) | language_dropped_share (raw, no gate) |
| --- | --- | --- | --- | --- | --- | --- |
| A | en | 31 | 0 | 31 | 0 (no gate for en) | 0 |
| A | it | 40 | 13 | 27 | 0 | 0 |
| A | zh | 38 | 0 | 38 | 0 | 0 |
| B | en | 31 | 0 | 31 | 0 (no gate for en) | 0 |
| B | it | 40 | 13 | 27 | 0 | 0 |
| B | zh | 38 | 0 | 38 | 0 | 0 |

Expand, both runs: items_ok 4, kept_language_mismatch 0, language_dropped_items 0.

## Latency per call (report only; the timeouts are plan 06-52's subject)

| Run | Transform | n | p50 ms | p95 ms | max ms | mean ms | share within limit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | decompose | 109 | 859 | 1479 | 3186 | 974.36 | 0.366972 within 800 |
| A | expand | 4 | 1469 | 1980 | 1980 | 1661.5 | 0 within 700 |
| B | decompose | 109 | 915 | 2116 | 4023 | 1059.69 | 0.366972 within 800 |
| B | expand | 4 | 1290 | 1629 | 1629 | 1368.25 | 0 within 700 |

## Before the fix (06-46) beside the new values

| Measure | 06-46 (`exec/06-46` @ d6d7c467, before the fix) | 06-50 run A | 06-50 run B |
| --- | --- | --- | --- |
| Mean fan-out over all decompose calls | 2.56 | 0.348624 (38 plan sub-questions / 109 items, from the group values) | 0.357798 (39 / 109) |
| Share at the cap of 4, all decompose calls | 0.27 | 0.036697 (4 / 109) | 0.036697 (4 / 109) |
| zh and it inputs with English output | about 0.20 to 0.25 | raw language_dropped_share zh 0, it 0 | zh 0, it 0 |
| Protected-token losses per full run | 3 | 1 item | 1 item |
| Billed cost | 0.048 USD for about 1090 calls, all 06-46 runs | not_provided (113 calls) | not_provided (113 calls) |

The 06-46 values were not split by item group and come from its own summary; the 06-50 overall values are derived from the per-group counts of the stats files (n times share, summed over the three groups).

## What changed

No switch default, no site setting, no default model and no baseline changed. These live runs are not a baseline and were not gated against one. Decompose and expand stay out of any flip; a flip needs its own pre-registered plan and the ship check.

Owner signature (needed only when a later plan proposes a flip): 
