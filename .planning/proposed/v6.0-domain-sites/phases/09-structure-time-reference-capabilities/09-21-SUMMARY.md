---
phase: 09-structure-time-reference-capabilities
plan: 21
status: complete
requirements: [CAP-04]
branch: exec/09-21
base: d3c920bb (main) + merge 989348d9 of exec/09-18 at 5c3ef6e7 (dispatcher-authorised dependency merge; no conflicts)
migration: none
---

# 09-21 SUMMARY: import validity on the upload routes (CAP-04, D-38)

## Dependencies

09-18 SUMMARY present on the branch through the merge, and with it 09-02, 09-03 and 09-17 (09-18's depends_on). Names used as 09-18's SUMMARY spells them: `checkUploadValidity({ scope, read, uploaderId, signal })`, `uploadValidityOutsideIngest(read)`, `validateImportValidity`, `ImportValidity`, `IngestInput.importValidity`. The merge of exec/09-18 had no conflicts.

## What changed

- `src/lib/rag/index.ts`: one export block after the effective-dates block: `checkUploadValidity`, `uploadValidityOutsideIngest`, `validateImportValidity`, type `ImportValidity`. No line reordered.
- `src/app/api/upload/route.ts`: in the unified branch, after the access-label check, `checkUploadValidity` with the verified `ingestScope` and the session user; a refusal answers `{ success: false, error }` with its status before any storage write; the value goes to `scheduleImageIngest`, which gains the last optional parameter `importValidity` and spreads it into every image's input. Outside the unified ingest (legacy pipeline, image upload without `process_rag`) the helper `validityOutsideIngest` answers the 400 `validity_not_enabled` beside the attribute refusal.
- `src/app/api/process-document/route.ts`: in `uploadThroughIngest`, after the access check, `checkUploadValidity` (log `[ProcessDocument] upload validity refused` with `{ reason }`), `importValidity` spread into the ingest input (inline and queued). In the legacy and temporary branch, the 400 `validity_not_enabled` beside the attribute refusal.
- `tests/rag/routes/upload-validity.test.ts` (new, 30 cases).

No migration, table, switch, command, CLI flag or UI control. No file under `src/components/` or `scripts/config-ui/` (guard `git diff --quiet origin/main -- src/components scripts/config-ui` exits 0).

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 barrel, /api/upload, the input handed to the pipeline | 267df1404 (one RED commit for both tasks) | b350e7c05 |
| 2 /api/process-document, refusals, off reads nothing | 267df1404 | d3e916b04, 16c5e1944 |

## Behaviour

- Switch off (`RAG_IMPORT_VALIDITY` unset or `false`, either pipeline): neither route reads `effective_from`, `effective_to` or `version_label` (FormData reads spied), no admin lookup, the answer (status and body, per-request values masked), the RPC list and the ingest input equal those of the same request without the fields (G9-OFF-3). A request without the fields is unchanged with the switch on or off (D-28).
- Switch effective: an admin of the scope's tenant (`rag_is_tenant_admin` with `p_user` = session user, `p_tenant_key` = verified scope: `s:default`, `o:<org>`, `u:<user>`) gets `importValidity` on every ingest input; the captured value handed to the real `ingest()` writes `rag_set_document_effective_dates` with `p_origin: 'import'` before the first chunk write. A non-admin 403 `validity_not_admin`; a failed lookup 503 `validity_unavailable` (database message in no body or log); bad values 400 `validity_window_invalid` / `validity_date_invalid` / `validity_label_invalid` before the lookup; all before any storage write or ingest call.
- `RAG_IMPORT_VALIDITY=true` with the legacy pipeline, a temporary process-document upload, or an image upload without `process_rag`, a field present: 400 `validity_not_enabled` before any storage (W-B1). The MARKER label is in no log line or refusal body.

## Decisions under standing authority (owner may overturn)

1. Log lines: `checkUploadValidity` and `uploadValidityOutsideIngest` already log `[Ingest] upload validity refused` with `{ reason }`, which is the upload route's planned line, so the upload route adds none (no duplicate); process-document adds its `[ProcessDocument] upload validity refused` line.
2. The outside-ingest refusal follows each route's existing rule that a switch that cannot be read counts as off: a throw from the switch read (or a test mock of `@/lib/rag` without the export) is caught and the request goes on as off. Found through `tests/rag/ingest/write-path-image-upload.test.ts` ("falls back to the legacy path when the ingest switch cannot be read"), `tests/api/upload-route.test.ts` and `tests/rag/single-tenant-writes.test.ts`, which answered 500 with the plain call (commit 16c5e1944). The unified-branch `checkUploadValidity` is not wrapped: it maps lookup failures to 503 itself.
3. `/api/upload` loads no pipeline module for a plain attachment (no `process_rag`) while `RAG_IMPORT_VALIDITY` is unset or empty, as the route's comment promises for the legacy path; with the variable set to any value the helper decides.
4. Task 1's real-pipeline case hands the captured `importValidity` (and a freshly minted single-tenant scope, since scopes are branded per module instance) to `ingest()` with a text body instead of the image bytes, which would need the captioning model; the route's scope key is asserted `s:default` by the admin-lookup case.
5. One RED commit for both tasks (the test file was written whole); every RED case failed on an assertion. The switch-off cases pass on the old code by design (off identity).

## Gates run

- `npx vitest run` on the plan's list and every test file importing either route, plus `tests/rag/ingest/import-validity.test.ts`: 17 files, 376 passed (tests/api/upload-route, rag/access/upload-access, rag/approval-gate-boundary, rag/ingest/enqueue-image-upload, enqueue-process-document, legacy-extracted-images, write-path-image-upload, write-path-process-document, rag/legacy-cloud-guard, legacy-llamaparse-language, rag/routes/upload-validity, rag/single-tenant-writes, rag/upload-attributes, rag/upload-scopes, routes/process-document-language-aware, rag/upload-approval-routes, rag/ingest/import-validity).
- `node --import tsx --test tests/rag-e2e/upload-approval-paths.test.mts tests/rag-e2e/ingest-latency.test.mts`: pass 23, fail 0; `tests/rag-e2e/defaults-equal-phase9.test.mts`: pass 17, fail 0.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: no errors.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: ok.
- Smoke tiers (G9-OFF-1): `npm run test-rag -- --out eval/out/09-21` and `--fixture-mode ingest --out eval/out/09-21-ingest`: both exit 0, `paired.all_zero == true`.
- Acceptance greps: barrel 1; upload route `checkUploadValidity` 2, `importValidity` 2, `uploadValidityOutsideIngest` 2, deep imports 0; process-document `checkUploadValidity` 2, `uploadValidityOutsideIngest` 3; `validity_not_admin` in the test 2. UI guard exit 0.
- Not run: SQL gates (no SQL touched); frontend gate (no UI file).
- Setup: `npm ci --ignore-scripts --onnxruntime-node-install-cuda=skip`, `uv sync --locked --extra chunking --extra preflight` in rag-sidecar, tiktoken cache filled. Every command prefixed with the `env -u ...` of the brief.

## Deferred / owner items

None. No paid step, no live database write, no operator action.
