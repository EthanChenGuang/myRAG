# Phase 11 (Finance): operations of plan 11-06

Append-only. One row per call this plan makes to the finance project (storage REST of the private bucket `eval-artifacts`). Finance project: sha256 prefix `aac7c337`. Credential: the proxy-injected credential for the finance storage host; requests carry placeholder headers only; no key was read, printed or written. Target check (`target ok sha256 prefix aac7c337`) and `stop-answers --plan 11-06` passed before every call.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-05T11:14 | GET | storage: object download | 11-06 corpus restore: SHA256SUMS | 200 |
| 2026-12-05T11:14 | GET | storage: object download | 11-06 corpus restore: SHA256SUMS.parts | 200 |
| 2026-12-05T11:14 | GET | storage: object download | 11-06 corpus restore: carry/corpus-carry.tar.gz | 200 |
| 2026-12-05T12:14 | POST | storage: object upload | 11-06 backup: batches.json | 200 |
| 2026-12-05T12:14 | POST | storage: object upload | 11-06 backup: requests-draft.jsonl | 200 |
| 2026-12-05T12:14 | POST | storage: object upload | 11-06 backup: preflight-OS-06-1.txt | 200 |
| 2026-12-05T12:14 | POST | storage: object upload | 11-06 backup: run-head.txt | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: batches.json | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: requests-spot1.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: replies-draft.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: draft-raw-draft.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: usage.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: dropped.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: draft-checked.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: checks.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: calc-operands.jsonl | 200 |
| 2026-12-05T12:18 | POST | storage: object upload | 11-06 backup: refusal-notes.jsonl | 200 |
| 2026-12-05T12:22 | POST | storage: object upload | 11-06 backup: batches.json | 200 |
| 2026-12-05T12:22 | POST | storage: object upload | 11-06 backup: requests-redraft.jsonl | 200 |
| 2026-12-05T12:22 | POST | storage: object upload | 11-06 backup: requests-spot1.jsonl | 200 |
| 2026-12-05T12:22 | POST | storage: object upload | 11-06 backup: replies-spot1.jsonl | 200 |
| 2026-12-05T12:22 | POST | storage: object upload | 11-06 backup: spotcheck.jsonl | 200 |
| 2026-12-05T12:22 | POST | storage: object upload | 11-06 backup: usage.jsonl | 200 |
| 2026-12-05T12:25 | POST | storage: object upload | 11-06 backup: batches.json | 200 |
| 2026-12-05T12:26 | POST | storage: object upload | 11-06 backup: requests-spot2.jsonl | 200 |
| 2026-12-05T12:26 | POST | storage: object upload | 11-06 backup: replies-redraft.jsonl | 200 |
| 2026-12-05T12:26 | POST | storage: object upload | 11-06 backup: draft-raw-redraft.jsonl | 200 |
| 2026-12-05T12:26 | POST | storage: object upload | 11-06 backup: calc-raw-redraft.jsonl | 200 |
| 2026-12-05T12:26 | POST | storage: object upload | 11-06 backup: usage.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/draft-checked.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/checks.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/calc-operands.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/spotcheck.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/usage.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/dropped.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/refusal-notes.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/replies-spot2.jsonl | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/providers.json | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/draft-sources.json | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: golden/11-06/batches.json | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: review/pack-reviewer.csv | 200 |
| 2026-12-05T12:29 | POST | storage: object upload | 11-06 backup: review/pack-README.txt | 200 |
| 2026-12-05T14:59 | POST | storage: object list | 11-06 review: list folder review | 200 |
| 2026-12-05T22:54 | POST | storage: object upload | 11-06 backup: batches.json | 200 |
| 2026-12-05T22:54 | POST | storage: object upload | 11-06 backup: requests-mr1.jsonl | 200 |
| 2026-12-05T22:54 | POST | storage: object upload | 11-06 backup: providers.json | 200 |
| 2026-12-05T22:54 | POST | storage: object upload | 11-06 backup: usage-machine-read.jsonl | 200 |
| 2026-12-05T22:54 | POST | storage: object upload | 11-06 backup: run-head-OS-06-2.txt | 200 |
| 2026-12-05T22:54 | POST | storage: object upload | 11-06 backup: preflight-OS-06-2.txt | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: machine-read.jsonl | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: machine-read-replies.jsonl | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: requests-mr1.jsonl | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: requests-mr2.jsonl | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: batches.json | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: providers.json | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: usage-machine-read.jsonl | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: run-head-OS-06-2.txt | 200 |
| 2026-12-05T23:00 | POST | storage: object upload | 11-06 backup: preflight-OS-06-2.txt | 200 |
| 2026-12-05T23:01 | POST | storage: object upload | 11-06 backup: golden-v1.jsonl | 200 |
| 2026-12-05T23:01 | POST | storage: object upload | 11-06 backup: dev/golden-v1.dev.jsonl | 200 |
| 2026-12-05T23:01 | POST | storage: object upload | 11-06 backup: test/golden-v1.test.jsonl | 200 |
| 2026-12-05T23:01 | POST | storage: object upload | 11-06 backup: calc-operands.jsonl | 200 |
| 2026-12-05T23:01 | POST | storage: object upload | 11-06 backup: machine-read.jsonl | 200 |
| 2026-12-05T23:01 | POST | storage: object upload | 11-06 backup: usage.jsonl | 200 |
| 2026-12-05T23:01 | POST | storage: object upload | 11-06 backup: usage-machine-read.jsonl | 200 |
| 2026-12-05T23:02 | POST | storage: object upload | 11-06 backup: freeze-summary.json | 200 |

11-06 calls logged: 66 of 66
