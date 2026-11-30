# Phase 8.1 plan 08.1-03: operations log

Purpose: restore golden v1 for the exposure count of plan 08.1-03 task 2. One free read, authorised by the orchestrator as a repeat of plan 08.1-02 step 2 (a deviation from this plan's no-call rule; see `08.1-03-SUMMARY.md`). Credentials from the session environment, checked for presence and length only and never printed; the project reference was checked against the target before the call. This log holds no value, no text and no credential.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T15:35:09Z | GET | storage, private eval bucket (service role, read) | download of the frozen eval archive holding golden v1 (one object) | 200 |
