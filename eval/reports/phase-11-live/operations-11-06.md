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

11-06 calls logged: 7 of 7
