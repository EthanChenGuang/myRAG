---
status: awaiting_human_verify
trigger: "Live verify on rag-med (release 1b1333d8): composer + -> Upload temporary document with a 70-byte .txt answers 503 '[Ingest] cloud parsing disabled' (RAG_PARSER_ALLOW_CLOUD=false); UI shows only a red border, send stays enabled and the turn goes out without the document."
created: 2026-12-07
updated: 2026-12-07
---

## Current Focus

bug_class: Bohrbug (deterministic: every temporary upload with RAG_PARSER_ALLOW_CLOUD=false)
hypothesis: confirmed (see Resolution)
next_action: owner verifies on the medical site after the next deploy of branch fix/verify-medical-temp-txt-attachment

reasoning_checkpoint:
  hypothesis: "Temporary .txt upload answers 503 because route.ts:1042 gates every temporary file on the cloud switch before any local read; the UI misleads because the failure path only sets docProcessingError (red border) and never surfaces text or removes the thumbnail, while tempDoc (the only thing the submit sends) stays null."
  confirming_evidence:
    - "route.ts:1041-1045: assertCloudAllowed('parse') -> 503 cloud_parsing_disabled, placed before the isTemporary branch (1118) and with no file-type check"
    - "unified-upload-button.tsx:101-103: !response.ok -> throw new Error('Failed to process document') (server code dropped); catch only calls onProcessingStateChange({error})"
    - "chat-input.tsx:4702-4703: error -> setDocProcessingError (red border classes 4502/4507); processingDoc stays, tempDoc null; submit (3038/3106) only sends tempDoc"
    - "chat-input X button (4518) calls handleClearFile when tempDoc is null, which does not clear processingDoc, so the failed thumbnail cannot even be removed"
  falsification_test: "a .txt temporary upload with RAG_PARSER_ALLOW_CLOUD=false returning 200 on the unchanged route would refute the server half (it returned 503: RED)"
  fix_rationale: "plain text needs no parser (the unified pipeline's F-11 text set txt/md/csv is parsed locally, and the legacy document-processor reads .md locally); decoding it before the gate removes the refusal at its cause while PDFs keep the gate. Client: carry the server code, toast a localized reason, and remove the thumbnail so nothing on screen claims an attachment that will not be sent."
  blind_spots: "non-UTF-8 text (Latin-1, UTF-16) still needs the cloud parser and is refused with cloud off; no browser run of the toast (node test env, no jsdom)"
  candidate_causes:
    - "code: cloud gate placed before any local read in the temporary branch"
    - "config: RAG_PARSER_ALLOW_CLOUD=false on the medical deployment (deliberate, not the defect)"
    - "code (client): failure path has no message and leaves a misleading thumbnail"
  and_gate: "yes: the user-visible symptom needs both the config (cloud off) and the code gate; the silent send needs the client failure path. Config is deliberate, so both code causes are fixed."

## Symptoms

expected: a .txt temporary document is attached (its text reaches the chat request) even with RAG_PARSER_ALLOW_CLOUD=false; a refused document shows a visible, localized error and is not sent as if attached
actual: POST /api/process-document (temporary) answers 503; server log "[Ingest] cloud parsing disabled"; UI shows only a red border on the thumbnail, send stays enabled, the message goes out without the file text
errors: 503 cloud_parsing_disabled; "[Ingest] cloud parsing disabled"
reproduction: rag-med.laoxiang.app, signed-in team member, composer + -> Upload temporary document, 70-byte .txt
started: release 1b1333d8 (medical-site-release); RAG_PARSER_ALLOW_CLOUD=false is deliberate on the medical site

## Eliminated

## Evidence

- timestamp: 2026-12-07
  checked: src/app/api/process-document/route.ts POST, legacy/temporary path
  found: after the 20 MB check, line 1042 refuses with 503 cloud_parsing_disabled whenever assertCloudAllowed('parse') fails; then every temporary file goes to LlamaCloud. No local read for text.
  implication: server half confirmed by reading; existing test tests/rag/legacy-cloud-guard.test.ts covers only a PDF temporary upload
- timestamp: 2026-12-07
  checked: src/lib/rag/ingest/parsers/plain-text.ts, src/lib/document-processor.ts
  found: unified pipeline treats txt/md/markdown/csv as text (isTextLike, F-11); legacy document-processor reads .md locally and skips requireCloudParsing for it
  implication: local decoding of plain text is an established pattern; reuse isTextLike for the type set
- timestamp: 2026-12-07
  checked: src/components/ui/unified-upload-button.tsx handleTempDocUpload, src/components/ui/chat-input.tsx onProcessingStateChange / thumbnail / submit
  found: non-OK response -> fixed Error('Failed to process document'); catch -> onProcessingStateChange({error}); chat-input sets docProcessingError (red border only), keeps processingDoc thumbnail, tempDoc null; submit sends only tempDoc; send button disabled only by isProcessingDoc (false after failure); X on a failed thumbnail calls handleClearFile, which does not clear processingDoc
  implication: client half confirmed; composer error surface elsewhere is a destructive toast (voiceUnavailable), Toaster mounted in client-layout
- timestamp: 2026-12-07
  checked: RED run, npx vitest run tests/rag/legacy-cloud-guard.test.ts tests/ui/temporary-document-upload.test.ts (unchanged source)
  found: 14 route tests failed ("expected 503 to be 200" for txt/md/csv/no-extension in both pipelines; cloud on: text came from LlamaCloud; whitespace-only: 503 not 422); client file failed (module missing); after adding only the helper, 4 client tests still RED (both translation keys, button wiring, composer thumbnail)
  implication: tests reproduce both halves
- timestamp: 2026-12-07
  checked: origin/main cc89e562
  found: same gate at route.ts:1042, same fixed Error at unified-upload-button.tsx:103, same setDocProcessingError at chat-input.tsx:4703; touched files identical to the release except two unrelated en.ts lines
  implication: main carries the same defect; the commit should cherry-pick cleanly

## Resolution

root_cause: "(1) src/app/api/process-document/route.ts: the temporary branch ran assertCloudAllowed('parse') and then LlamaCloud for every file type, so with RAG_PARSER_ALLOW_CLOUD=false even plain text that needs no parser answered 503 cloud_parsing_disabled; (2) src/components/ui/unified-upload-button.tsx + chat-input.tsx: the failure path dropped the server code, showed no text, and left the thumbnail (red border only) while tempDoc stayed null, so the turn was sent without the file and looked attached."
fix: "Server: new strictPlainText (src/lib/rag/ingest/parsers/plain-text.ts, exported from @/lib/rag) returns the text of a txt/md/markdown/csv file (isTextLike, the unified pipeline's set) only when it has no NUL byte and is valid UTF-8 (fatal decoder, BOM dropped); the temporary branch uses it after the 20 MB check and before the cloud gate: whitespace-only -> 422 empty_document, else 200 with the same DocumentContent shape (type via documentTypeOf, pages 1); log carries byte and char counts only. Every other temporary file and every knowledge-base upload keeps the gate. Client: postTemporaryDocument (src/components/ui/temporary-document-upload.ts) keeps the server error code; the button shows a destructive toast (title errorProcessingDocument, description tempDocPlainTextOnly for cloud_parsing_disabled, tempDocNotAttached otherwise; both keys in all 18 language files); chat-input removes the failed thumbnail and the now-unused red-border state."
oracle_type: specified (exact status, body text, LlamaCloud call count, stored rows; boundary neighbours: NUL byte, invalid UTF-8, BOM, whitespace-only, PDF declared text/plain, docx declared text/plain, permanent .txt, no extension)
verification: "GREEN: tests/rag/legacy-cloud-guard.test.ts 41/41, tests/ui/temporary-document-upload.test.ts 13/13; 44 related test files 723/723; mutants (drop NUL check, drop isTemporary guard) each killed by one test; npx next typegen && npx tsc --noEmit -p tsconfig.json 0 errors; eslint per-file finding counts unchanged against 1b1333d8 (new files clean); check-language-literals, check-rag-boundary, check-zod-isolation ok. Not run: a browser session (node test env)."
guardrail_verdict: accepted
files_changed:
  - src/app/api/process-document/route.ts
  - src/lib/rag/ingest/parsers/plain-text.ts
  - src/lib/rag/index.ts
  - src/components/ui/temporary-document-upload.ts
  - src/components/ui/unified-upload-button.tsx
  - src/components/ui/chat-input.tsx
  - src/translations/*.ts (18 files, two keys each)
  - tests/rag/legacy-cloud-guard.test.ts
  - tests/ui/temporary-document-upload.test.ts
  - tests/rag/single-tenant-writes.test.ts (mock gains strictPlainText)
  - tests/routes/process-document-language-aware.test.ts, tests/rag/ingest/write-path-process-document.test.ts (temporary parse-path fixtures now a PDF)
