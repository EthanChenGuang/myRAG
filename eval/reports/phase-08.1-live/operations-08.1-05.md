# Phase 8.1 plan 08.1-05: operations log

Purpose: review set-up of the medical site (plan 08.1-05). Credentials from the session environment, never printed; the Supabase reference in the session environment was compared with the target before the first call. Vercel read through the session's Vercel connector, not decrypted. Uploads to the private eval bucket under the standing rule of 2026-11-30 15:36Z (D-46: prefix `medical/phase-08.1/`, no overwrite). The session starts free reads only (R0-11); the review switch, the redeploy and the trial import are on the owner's run sheet. This log holds no value, no text and no credential.

target ref8: e9539992

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T21:55:25Z | GET | storage, private eval bucket (service role, read) | golden v1 (`medical/phase-08.1/golden/golden-v1.jsonl`), pack source | 200 |
| 2026-11-30T21:55:26Z | GET | storage, private eval bucket (service role, read) | verdict document list of plan 08.1-03 | 200 |
| 2026-11-30T21:56:20Z | GET | vercel, project variables of `rag-med` (not decrypted) | step 1 values-read: names, and values of non-secret switches | 200 |

## Uploads to the private eval bucket (D-46, no overwrite)

| UTC time | Method | Object path | SHA-256 | HTTP status |
|---|---|---|---|---|
| 2026-11-30T21:56:05Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v1-review-pack.v1.csv | 0e8c361812ae887ab76e40043d74891f3de4518343158bd6df80892714167d67 | 200 |
| 2026-11-30T21:56:06Z | POST | eval-artifacts/medical/phase-08.1/review/writing-guide.v1.md | c8b9ba33b3f1adcc1b50878f5e05186ab20b6bf5e0806ab3fa627588d4674345 | 200 |
