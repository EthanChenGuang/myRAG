---
status: resolved
trigger: "Phase 10 plan 10-05 gate G2-5: probe_g25.py read `documentSources` from the chat stream; it was empty for every model except Claude Sonnet 4, so the source counts came from the app log"
created: 2026-12-05
updated: 2026-12-05
branch: fix/document-sources-all-models
base: main 496b390e0de7fbee0ee8c96591c726417c78a79d
---

# Debug: documentSources missing for models other than Claude Sonnet 4

## Symptom
On the live legal site, the finish `messageMetadata.documentSources` of a chat answer was empty unless the model was a
claude-sonnet-4 id. The G2-5 probe counts sources only from that field.

## Hypothesis (from the orchestrator)
`src/app/api/chat/route.ts` emits `documentSources` only on the `isClaudeSonnet4` path. **Confirmed.**

## Evidence
- `buildFinishMetadata()` set `metadata.documentSources` only under `isClaudeSonnet4 && usedDocuments.length > 0`
  (route.ts, previously line 5012).
- For every other model the sources were meant to travel as a synthetic `query_documents` tool result that
  `onStepFinish` pushes into `toolResults`. In AI SDK v6 `onStepFinish` is a callback on finished steps: pushing into
  its array does not write to the UI message stream, so that result never reaches the client.
- The other wire carrier, the custom `metadata` chunk with `usedDocuments`, is written only when the turn has
  `source_images` (`precomputedSourceImages.length > 0`).
- RED test: an `openai/gpt-4.1-mini` strict turn over a text-only document. The stream holds neither the document id
  nor its name anywhere (`body.includes('doc-text-1') === false`), and `documentSources` is undefined. A second
  RED test covers an image document on the same model.

## Root cause
The Sonnet-4 gate was put on the one wire carrier that works for every model. Other models were left relying on a
tool-result mutation that never leaves the server. So a text-only answer from a model with tools sent no document
sources to the client at all (unless the model itself called `useDocument`).

## Where the fix belongs
In the route, not the probe. `documentSources` is not Sonnet-only by design. The client reads it for any model
(`src/app/page.tsx` applies it on `finish` through `applyDocumentReferencesFromMetadata`), and so does the share
check (`src/lib/chat-share-access.ts`). The code comment on the `query_documents` push ("so it's reliably
delivered") shows that every model was meant to get its sources. This is a bug fix, not a product decision.

## Fix
`buildFinishMetadata()` sets `documentSources` whenever `usedDocuments` is non-empty, for every model.
- Claude Sonnet 4: the stream is byte-identical (same condition, same builder).
- Other models: the finish metadata only gains the `documentSources` field. A strict refusal or an empty retrieval
  has no used documents, so it gains nothing.
- Protected behaviours are unchanged: strict "information not available", webSearch with Exa, `source_images`
  chunks (written before the AI stream, untouched), and `{{context}}` (the prompt is untouched).
- Side effect, a tightening: the share check now also sees the cited ids of a non-Sonnet text-only answer while
  access groups are off.

## Tests
- `tests/chat-tool-parts.test.ts`: 2 new tests. Both fail on 496b390e on their assertions and pass after the fix.
- `tests/rag/__snapshots__/chat-cache-hit.test.ts.snap`: the "cache off … stream is today's" snapshot gains exactly
  the `documentSources` field in the finish metadata. This is the intended addition; nothing else in the stream moved.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `npx vitest run` on all 38 test files that import `@/app/api/chat/route`: 437 passed, after the one intended
  snapshot update
- `node --import tsx --test tests/rag-e2e/ttft-gate.test.mts tests/rag-e2e/defaults-equal-phase54.test.mts`: 22 pass, 0 fail
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: all exit 0

## Probe follow-up
`probe_g25.py` lives in a private scratch directory, not in the repo, so nothing in the repo changes for it. After this
fix is deployed, the probe's `documentSources` count is valid for every model. A probe run before the deploy
still needs the app-log counts.

## Deferred
- The synthetic `query_documents` and `metadata` pushes in `onStepFinish` are dead on the wire. Removing them, or
  emitting them as real stream parts, is a cleanup left for later.
- `buildDocumentSources` appends `...` to a `matched_chunk` that may already end in `...` (see the snapshot). This
  is cosmetic and was already there before this fix.
