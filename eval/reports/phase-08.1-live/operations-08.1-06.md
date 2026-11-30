# Phase 8.1 plan 08.1-06: operations log

Purpose: the public benchmark of row B1 (plan 08.1-06). Credentials from the session environment, checked for presence only and never printed; the project reference of the storage URL was checked against the target before the first call. The session starts free downloads and free reads only (R0-11 as amended, D-32); every step that changes the medical site is on a run sheet the owner starts. One line per call: UTC time, method, endpoint kind, purpose, HTTP status. This log holds no value, no item text and no credential.

target ref8: e9539992

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T21:57:44Z | GET | storage, private eval bucket (service role, read) | restore of plan 08.1-03's split record (sha256 matches the record) | 200 |
| 2026-11-30T21:57:45Z | GET | storage, private eval bucket (service role, read) | restore of plan 08.1-03's train document list (sha256 matches) | 200 |
| 2026-11-30T21:57:45Z | GET | storage, private eval bucket (service role, read) | restore of plan 08.1-03's select document list (sha256 matches) | 200 |
| 2026-11-30T21:57:46Z | GET | storage, private eval bucket (service role, read) | restore of plan 08.1-03's verdict document list (sha256 matches) | 200 |
| 2026-11-30T21:57:46Z | GET | storage, private eval bucket (service role, read) | restore of plan 08.1-03's selection-clean id list (sha256 matches) | 200 |
| 2026-11-30T21:58:15Z | POST | storage, private eval bucket (service role, read) | object listing of the phase prefix and its two sub-prefixes (names and sizes only; three calls) | 200 |
| 2026-11-30T21:58:46Z | GET | public dataset host, file listing API (no login) | step 1 bench-download: file listing of the row B1 dataset card (three files) | 200 |
| 2026-11-30T21:58:50Z | GET | public dataset host, file download (no login) | step 1 bench-download: dataset card file of row B1 | 200 |
| 2026-11-30T21:58:50Z | GET | public dataset host, file download (no login) | step 1 bench-download: the one data file of row B1 (its only split) | 200 |
| 2026-11-30T21:58:51Z | GET | agency open-data download host (no login) | step 1 bench-download: public pack listing of row T1 | 200 |
