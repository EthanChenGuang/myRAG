# Groundedness judge calibration

- judge: `anthropic/claude-haiku-5.5` version `9ff832fe040b8b6d` (source calibrated)
- labelled: `eval/fixtures/judge/labelled-answers.jsonl` (sha256 7a139ca2ec87) — fixture answers
- run id: `judge-calibration-9ff832fe040b8b6d-7a139ca2ec87`, config hash `c4fa0986832a`
- rule: Score 1 - unsupported share (not_enough_info counts as unsupported); fit the maximum unsupported share on dev by balanced accuracy (at least 4 per class, ties to the stricter share), check once on test (at least 3 per class); calibrated only when the holdout beats chance and zero tolerance.

| language | status | max unsupported share | dev BA | holdout BA | zero-tolerance BA | recall | precision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| en | calibrated | 0.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| it | calibrated | 0.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| zh | calibrated | 0.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |

Thresholds: not written.
