---
status: fixed
trigger: "verify-prod signed-in run 2026-12-07 (myrag.laoxiang.app, release 05ab1f7c): a temporary .txt attachment in chat fails; POST /api/process-document 500, nothing shown to the user"
created: 2026-12-07
updated: 2026-12-07
branch: fix/verify-prod-temp-doc-language
---

# Debug: temporary attachments fail with LlamaParse 422 while the supported languages are configured

## Symptom
Chat "+" > "Upload temporary document" with a small .txt: `POST /api/process-document` (isTemporary=true) answers 500
`Failed to upload document: Upload failed: 422 Unprocessable Entity` (enum error at `body.language[0]`, input `"en,ch_sim,it"`).
No chip, no error toast; the next question is answered as if nothing was attached (strict refusal). Seen on desktop, live site.

## Reproduction
`tests/routes/process-document-language-aware.test.ts`, two new tests (temporary upload through the route, and the legacy
`processDocument` upload): RED on 05ab1f7c with `expected [ 'en,ch_sim,it' ] to deeply equal [ 'en', 'ch_sim', 'it' ]`.

## Root cause
D-16 (Phase 3.2) sends the configured LlamaParse codes as one top-level form field, joined with commas
(`formData.append('language', llamaparseLanguages.join(','))`) in both legacy call sites: `uploadToLlamaCloud` in
`src/app/api/process-document/route.ts` (temporary attachments, legacy knowledge-base PDF path) and `src/lib/document-processor.ts`.
The LlamaParse upload API takes `language` as a list of enum values, so the joined string is one invalid element. With the
languages unset the field is not sent, which is why fixtures and unset deployments never saw it.

## Fix
`appendLlamaparseLanguages(form, codes)` in `src/lib/rag/ingest/routing/effective-settings.ts` (exported from `@/lib/rag`) appends
one `language` field per code, primary first; both call sites use it. Languages unset: unchanged (no field). The v2 parser
(`llamaparse-v2.ts`) sends codes as a JSON array in `processing_options` and is not affected.

## Gates
tsc (after next typegen) 0 errors; `npm run typecheck:new` ok; check-rag-boundary, check-language-literals, check-zod-isolation ok;
vitest: process-document-language-aware, write-path-process-document, enqueue-process-document, single-tenant-writes, llamaparse-v2:
108 passed.

## Main
origin/main has the same two joined calls (route.ts:239, document-processor.ts:220): same defect.

## Not fixed here
The chat UI swallows the failure (console only, empty toast); the user gets no message. Separate UI item.
