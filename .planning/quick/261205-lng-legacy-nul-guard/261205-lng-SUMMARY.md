---
quick_id: 261205-lng
slug: legacy-nul-guard
status: complete
date: 2026-12-05
branch: exec/quick-legacy-nul-guard
base: 496b390e
migration: none
source: .planning/debug/finance-ingest-22p05.md (deferred legacy writers)
---

# Quick 261205-lng: U+0000 guard for the legacy writers (22P05)

## Tasks and commits
1. **RED** (`af74fede`): `tests/rag/ingest/legacy-writer-nul-guard.test.ts` (new; fake admin client answering 22P05 on any U+0000 in
   an inserted row, the approach of `writer-nul-guard.test.ts`), one test added to `tests/rag/ingest/write-path-process-document.test.ts`
   (LlamaParse fake text made configurable, `state.llamaText`) and two to `tests/rag/ai-to-rag-route.test.ts`. Failed on assertions:
   storeDocument threw `Error storing document: unsupported Unicode escape sequence`; both routes inserted rows holding `\u0000`.
2. **GREEN** (`80e1ecf1`):
   - `src/lib/supabase.ts` `storeDocument` (legacy writer behind `document-processor.ts`: uploads, images, scrapers, legacy Nango sync):
     the document row and the chunk rows go through `stripNulDeep` after the access-label check and before insert
     (filename, content, metadata, chunk content, chunk metadata incl. `document_title`).
   - `src/app/api/process-document/route.ts` legacy `storeDocument`: filename, content and chunk strings are stripped at entry, so the
     embedding, the `Document: ... Content: ...` chunk text, the URL metadata and the document row are all computed from clean text.
   - `src/app/api/ai-to-rag/route.ts` `storeAIResponseAsDocument`: title (and so the filename), content, chunks and metadata
     (`messageId`, `chatId` come from the body unvalidated on the legacy path) are stripped at entry, before embedding.
   - Log: `console.warn('[Ingest] nul_removed', { writer, ... })` with counts only (removed characters, or changed rows), never text.
   - `src/lib/rag/index.ts` exports `countNul`, `stripNul`, `stripNulDeep` from `./ingest/nul-text` (routes must use the public index:
     `check-rag-boundary` deep-import rule). `src/lib/supabase.ts` imports `./rag/ingest/nul-text` relatively, because the index imports
     `supabase.ts` (via `deps.ts`) and would make a cycle; `nul-text.ts` has no imports (same pattern as `src/lib/rag-eval/trace.ts`).
   - `tests/rag/single-tenant-writes.test.ts`: its exhaustive `@/lib/rag` mock (no spread of the original) gains `countNul` and `stripNul`.

## Behaviour
- With no U+0000 in the input the rows are byte-identical to today's: `stripNul` / `stripNulDeep` return the same string or object
  when nothing changes, and the route paths skip all stripping when the count is 0 (no-NUL tests assert the exact rows and no log).
- With U+0000 the character is removed and the write succeeds instead of failing with 22P05 (storeDocument used to throw and
  process-document / ai-to-rag lost the batch).
- No switch: this is a bug fix on the legacy path only; the unified pipeline is unchanged.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npm run typecheck:new`: no Phase 1 type errors.
- `npx vitest run` on every test file importing `@/lib/supabase`, `process-document/route`, `ai-to-rag/route`, `document-processor`,
  `lib/rag/index` or `nul-text`, plus `tests/rag/ingest`: 274 files, 4496 passed, 9 skipped.
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`,
  `node scripts/ci/check-settings-classification.mjs`: exit 0.
- No SQL touched, no DB tests. `npm run test-rag` not run: the legacy writers are not on the eval fixture path (prechunked and ingest
  modes use the unified pipeline) and retrieval is unchanged.

## Deviations
- The barrel export (above) was not in the brief; a first attempt with deep imports failed `check-rag-boundary` (deep-import).

## Deferred
- `src/app/api/documents/[id]/route.ts` PATCH writes `metadata.external_url` from the body as given; a URL holding U+0000 would fail
  with 22P05 and answer 500 (fails closed, admin route, no document text). Strip or refuse control characters there.
- `src/lib/nango/sync-manager.ts` `markSourceSeen` writes the provider's `source_etag` (sliced, not stripped); a U+0000 there fails the
  update, which is logged and ignored.
- `document-processor.ts` embeds chunk text before `storeDocument` strips it, so a legacy upload holding U+0000 has an embedding of the
  unstripped text (the character carries no meaning; harmless, noted for completeness).
- `.planning/debug/finance-ingest-22p05.md` lines 31-32 still describe the legacy gap as open; this summary closes it.

## Operator actions
None (no SQL, no env change).
