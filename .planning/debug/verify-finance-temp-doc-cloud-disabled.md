---
status: investigating
trigger: "verify-finance live check (rag-fin.laoxiang.app, release finance-site-release 90de6d37): with cloud parsing off, composer '+' > 'Upload temporary document' with a 1-line .txt sends POST /api/process-document, which answers 503 {error:'cloud_parsing_disabled'}; the composer shows a red-bordered file chip with no filename and no reason."
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

## Current Focus

hypothesis: (server) POST /api/process-document refuses every temporary attachment at the cloud switch (route.ts:1042) before looking at the type, and its only parser is LlamaCloud, so plain text can never be read on a no-cloud site; (client) unified-upload-button.tsx drops the response body on !response.ok and chat-input.tsx renders docProcessingError only as a red border/icon, never as text.
test: RED route test (temporary .txt/.md with RAG_PARSER_ALLOW_CLOUD=false expects 200 + text, no LlamaParse call) and RED UI tests (failure reason helper, visible name + reason, dismissable chip).
expecting: route answers 503 today; UI tests fail on missing helper / missing alert markup.
next_action: write tests/routes/process-document-temp-plain-text.test.ts and tests/ui/temp-doc-upload-error.test.ts, run them, commit RED.

## Symptoms

expected: a plain-text temporary document (.txt, .md) is read and attached on a site with RAG_PARSER_ALLOW_CLOUD=false; when processing fails the composer says which file failed and why.
actual: 503 cloud_parsing_disabled for a 1-line .txt; red-bordered 64x64 chip without filename or reason.
errors: HTTP 503 {"error":"cloud_parsing_disabled"} from /api/process-document
reproduction: finance site (cloud parsing off), signed in, composer '+' > Upload temporary document > pick a 1-line .txt.
started: since the cloud switch guard was added to process-document (legacy cloud guard); the temporary path has had no local parser at all.

## Eliminated

## Evidence

- timestamp: 2026-12-07T00:00:00Z
  checked: src/app/api/process-document/route.ts POST (release 90de6d37)
  found: after auth and the 20 MB check, `if (!assertCloudAllowed('parse').ok) return 503 cloud_parsing_disabled` runs for every file type and for isTemporary=true; the only parse path is uploadToLlamaCloud/waitForJobCompletion/processWithLlamaCloud. The temporary branch only formats the LlamaCloud text into DocumentContent {id,type,name,text,pages}.
  implication: no file type can ever be a temporary attachment while the switch is off.

- timestamp: 2026-12-07T00:00:00Z
  checked: src/lib/rag/ingest/parsers/plain-text.ts
  found: isTextLike(filename, mime) (txt, md, markdown, csv; mime fallback when no extension) and parsePlainText (UTF-8 decode without BOM, CSV as a Markdown table) already exist; the unified chain and the native callback use them with no cloud call. document-processor.ts reads .md locally when cloud is off. Neither helper is exported from @/lib/rag (deep imports are banned by check-rag-boundary deep-import).
  implication: the local reader exists; the route just never uses it.

- timestamp: 2026-12-07T00:00:00Z
  checked: src/components/ui/unified-upload-button.tsx handleTempDocUpload
  found: `if (!response.ok) throw new Error('Failed to process document')` (body never read); the catch passes `{isProcessing:false, error}` without the name.
  implication: the server's reason never reaches the composer.

- timestamp: 2026-12-07T00:00:00Z
  checked: src/components/ui/chat-input.tsx document preview chip
  found: docProcessingError only adds border-red-500/text-red-500 to a 64x64 icon chip; no text, no filename. The X button calls handleClearFile() unless tempDoc is set, and handleClearFile does not clear processingDoc/docProcessingError, so the errored chip cannot be dismissed either.
  implication: failure is silent and sticky.

- timestamp: 2026-12-07T00:00:00Z
  checked: origin/main cc89e562 (same files)
  found: route.ts lines 1044/1061 identical cloud refusal, no local text path; unified-upload-button.tsx line 103 same generic throw; chat-input.tsx same chip markup.
  implication: main has the same defect.

## Resolution

root_cause:
fix:
verification:
files_changed: []
