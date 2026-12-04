# Phase 8.1 plan 08.1-03: operations log

Purpose: restore golden v1 for the exposure count of plan 08.1-03 task 2. One free read, authorised by the orchestrator as a repeat of plan 08.1-02 step 2 (a deviation from this plan's no-call rule; see `08.1-03-SUMMARY.md`). Credentials from the session environment, checked for presence and length only and never printed; the project reference was checked against the target before the call. This log holds no value, no text and no credential.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T15:35:09Z | GET | storage, private eval bucket (service role, read) | download of the frozen eval archive holding golden v1 (one object) | 200 |

## Uploads to the private eval bucket (standing rule of 2026-11-30 15:36Z, prefix `medical/phase-08.1/`, no overwrite)

| UTC time | Method | Object path | SHA-256 | HTTP status |
|---|---|---|---|---|
| 2026-11-30T15:41:06Z | POST | eval-artifacts/medical/phase-08.1/split-record.v1.json | 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | 200 |
| 2026-11-30T15:41:07Z | POST | eval-artifacts/medical/phase-08.1/train-documents.v1.txt | 11c327557e6dfbfe2d4ecfe9175dc4a9adaca9edf632996c5d2863825977096e | 200 |
| 2026-11-30T15:41:07Z | POST | eval-artifacts/medical/phase-08.1/select-documents.v1.txt | bebfdf347bf1adb5c50ffa6cd2a30269246dd8422993213bdb9dcd1c3df5e9eb | 200 |
| 2026-11-30T15:41:08Z | POST | eval-artifacts/medical/phase-08.1/verdict-documents.v1.txt | e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a | 200 |
| 2026-11-30T15:41:08Z | POST | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |
| 2026-11-30T15:41:49Z | POST | eval-artifacts/medical/phase-08.1/selection-clean-ids.v1.txt | 49205365806536f5d9a79171303ddc8a01ec0eed6e39d3fb9c32f9c260ddbb46 | 200 |
