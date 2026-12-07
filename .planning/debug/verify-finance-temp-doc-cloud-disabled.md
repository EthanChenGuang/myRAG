---
status: awaiting_human_verify
trigger: "verify-finance live check (rag-fin.laoxiang.app, release finance-site-release 90de6d37): with cloud parsing off, composer '+' > 'Upload temporary document' with a 1-line .txt sends POST /api/process-document, which answers 503 {error:'cloud_parsing_disabled'}; the composer shows a red-bordered file chip with no filename and no reason."
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

## Current Focus

hypothesis: confirmed (see Resolution).
bug_class: Bohrbug (deterministic: every temporary upload on a cloud-off site).
reasoning_checkpoint:
  hypothesis: "The 503 comes from the unconditional cloud refusal in POST /api/process-document, which runs for temporary plain text because the route has no local reader; the silent chip comes from unified-upload-button discarding the body and chat-input never rendering docProcessingError as text."
  confirming_evidence:
    - "RED: tests/routes/process-document-temp-plain-text.test.ts:106 expected 503 to be 200 for a 1-line note.txt with RAG_PARSER_ALLOW_CLOUD=false (both pipelines), llamaCalls 0."
    - "unified-upload-button.tsx:103 `throw new Error('Failed to process document')` before reading the body; chat-input.tsx chip markup has no text node for docProcessingError."
  falsification_test: "If the route still answered 503 for a temporary .txt after reading plain text before the cloud check, the refusal would come from elsewhere; it answers 200 with the text and no LlamaParse call."
  fix_rationale: "Plain text needs no parser, so the route reads it with the existing plain-text parser (isTextLike/parsePlainText, same as the unified chain) before the cloud check; every other type still reaches the unchanged 503. The client maps the answer to a translated reason and the composer shows name + reason."
  blind_spots: "No browser run against a deployed build (no prod access, sign-in needed); the UI is verified by source-level tests and the pure reason mapper."
  candidate_causes:
    - "code: route cloud guard placed before any type check, LlamaCloud only parser"
    - "config: RAG_PARSER_ALLOW_CLOUD=false on the finance site (intended; the rule must stay)"
  and_gate: "yes: the failure needs both the cloud-off config and the type-blind guard; the silent chip is a separate client cause (body dropped + no text)."
next_action: owner verifies on the finance site after the next release deploy.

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

- timestamp: 2026-12-07T00:00:00Z
  checked: RED run on 7ac2eb32 (tests/routes/process-document-temp-plain-text.test.ts, tests/ui/temp-doc-upload-error.test.ts)
  found: 15 failed / 4 passed. Route: `expected 503 to be 200` at tests/routes/process-document-temp-plain-text.test.ts:106 (pipeline legacy and unified), 422 case got 503, cloud-on .txt reached LlamaParse. UI: helper module missing, translations missing, fixed throw present, no alert markup, X does not clear the failed chip. The 4 passing tests are the guards that must not change (temporary PDF 503, knowledge-base .txt 503 on the legacy writer, cloud-on PDF to LlamaParse, no file name in logs).
  implication: reproduces the symptom deterministically.

- timestamp: 2026-12-07T00:00:00Z
  checked: existing tests after the fix
  found: 6 tests failed only because they used a temporary notes.txt to prove the LlamaParse path (process-document-language-aware x3, write-path-process-document isTemporary, single-tenant-writes x2 whose full @/lib/rag mock lacked the two new exports). Their intent (temporary attachments stay on the legacy parse call and persist nothing) is kept by sending a PDF, and the single-tenant mock gets the real isTextLike/parsePlainText.
  implication: behaviour change is the intended one; no other regression.

## Resolution

root_cause: (1) src/app/api/process-document/route.ts refused every temporary attachment at the cloud switch before looking at its type, and LlamaCloud was its only parser, so with RAG_PARSER_ALLOW_CLOUD=false no file (not even plain text) could be attached; (2) src/components/ui/unified-upload-button.tsx threw a fixed 'Failed to process document' without reading the answer, and src/components/ui/chat-input.tsx rendered docProcessingError only as a red border/icon (no filename, no text), with an X that did not clear the failed chip.
fix: Route: a temporary attachment that isTextLike (txt, md, markdown, csv; media type when there is no extension) is decoded with the existing parsePlainText (UTF-8 without BOM, CSV as a Markdown table), stripped of U+0000 and returned in the same DocumentContent shape {id, type, name, text, pages:1}, before the cloud check and with no cloud call whatever the switch says; whitespace-only text answers 422 {error:'empty_document'}. Every other type, and knowledge-base uploads, keep the 503 cloud_parsing_disabled. isTextLike/parsePlainText are exported from @/lib/rag (deep imports are banned). Client: new src/lib/temp-doc-upload.ts maps the answer to a translation key (503 cloud_parsing_disabled -> tempDocCloudParsingDisabled, anything else -> tempDocProcessingFailed; server text is never shown); the upload button reads the body, passes name + translated reason; the composer shows the file name and reason next to the chip (role="alert"), stops the pulse on failure, and X clears a failed chip. '.md' added to the picker. Translations: en, zh, es, pt, lt, hi, ar, ja, de, ru, fr, ko, sw, sr, sl, hr (am and yo fall back to English through t()).
verification: new tests 19/19 (route 12, UI 7); focused regression tests/ui + tests/routes + process-document/plain-text suites 184 files / 3269 tests pass; tsc --noEmit 0 errors; typecheck:new clean; check-rag-boundary ok; check-language-literals ok; eslint on changed files: only pre-existing findings.
files_changed:
- src/app/api/process-document/route.ts
- src/lib/rag/index.ts
- src/lib/temp-doc-upload.ts
- src/components/ui/unified-upload-button.tsx
- src/components/ui/chat-input.tsx
- src/translations/{en,zh,es,pt,lt,hi,ar,ja,de,ru,fr,ko,sw,sr,sl,hr}.ts
- tests/routes/process-document-temp-plain-text.test.ts (new)
- tests/ui/temp-doc-upload-error.test.ts (new)
- tests/routes/process-document-language-aware.test.ts, tests/rag/ingest/write-path-process-document.test.ts, tests/rag/single-tenant-writes.test.ts (temporary LlamaParse cases now send a PDF / mock gets the new exports)
origin_main: same defect on origin/main cc89e562 (identical route guard, upload-button throw and chip markup). chat-input.tsx differs between release and main only in unrelated Enter-key hunks, so the fix should cherry-pick cleanly.
