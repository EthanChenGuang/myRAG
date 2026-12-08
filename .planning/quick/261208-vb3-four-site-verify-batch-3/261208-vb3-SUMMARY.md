---
quick_id: 261208-vb3
slug: four-site-verify-batch-3
date: 2026-12-08
status: done
branch: exec/quick-batch-verify-3
key-files:
  modified:
    - src/lib/title-generator.ts
    - src/app/api/chat/route.ts
    - src/types/chat.ts
    - src/components/ui/chat-message.tsx
    - src/components/ui/chat-input.tsx
    - src/app/api/process-document/capabilities/route.ts
    - src/components/ui/unified-upload-button.tsx
    - src/lib/i18n/browser-language.ts
    - src/components/providers/language-provider.tsx
    - src/lib/rename-commit.ts
    - src/components/ui/sidebar.tsx
    - src/components/ui/mobile-toolbar-fixed.tsx
    - src/app/page.tsx
    - src/translations/*.ts
---

# Quick 261208-vb3: four-site verification, batch 3 (section C "Not fixed")

Base: origin/main d3c920bb. One commit per item; each test was run RED (failing on its assertions, or on the missing
module for items 5 and 6) before the fix, then GREEN. Source: handoff/VERIFY-STATUS-2026-12-08.md section C and the
verify reports it names (prod-signed-in, customer-site, finance-signed-in, medical-signed-in).

## Items
| # | Site | Commit | Test | Change |
|---|---|---|---|---|
| 1 | general | 33327873 | tests/ui/title-keeps-casing.test.ts | Titles built from the question no longer Title Case words or re-case identifiers ("mxd4" stays, "iPhone" stays). `formatTitleByLanguage` returns the title as written; `capitalizeWord` raises the first letter of a plain lower-case word only; `cleanMarkdown` and the title fixer use it. The AI prompt asks for natural casing ("never Title Case every word"); the en, es, lt and yo examples are sentence case. The AI title itself is still returned unchanged. |
| 2 | general | dfac6ea9 | tests/ui/source-signal-switch.test.ts | The route answered 404 because `RAG_SOURCE_OPEN_SIGNAL` is off and the browser posted anyway. The chat route now marks a RAG message `sourceSignal: true` (start and finish metadata) only while the switch is on; chat-message registers the trace for the signal only for such a message. `persistedMetadataOf` keeps the flag (only with a trace id) so a reloaded chat behaves the same. |
| 3 | general | f3062c9f | tests/ui/attachment-upload-toast.test.ts | Temporary documents already toast on failure on main (a17b626f). The remaining silent path, image attachments sent to `/api/upload` (`uploadImagesForPreview`), now shows a destructive toast on a failed or partly failed upload. New key `attachmentUploadFailed`, 18 languages. |
| 4 | finance | 3475422e | tests/api/process-document-capabilities.test.ts | New `GET /api/process-document/capabilities` (session required, `no-store`) answers `{ cloudParsing }` from `RAG_PARSER_ALLOW_CLOUD`. The upload menu fetches it the first time it opens; with cloud parsing off the temporary-document input accepts `.txt` only and the menu item says "Plain text (.txt) only" (`tempDocPlainTextHint`, 18 languages). Unknown or failed check keeps today's menu. |
| 5 | all | f2b7904c | tests/i18n/browser-language.test.ts | With no stored choice the UI language is the first `navigator.languages` entry the app has a translation for (region tag matches its language), then `NEXT_PUBLIC_DEFAULT_LANGUAGE`, then English. A stored choice still wins; the stored-value check now uses the translation table instead of a hand-written list (and is wrapped in try/catch). |
| 6 | medical | c7efe7da | tests/ui/rename-commit-on-blur.test.ts | Chat and folder rename fields share `renameInputHandlers` (`src/lib/rename-commit.ts`): Enter and blur commit once, Escape cancels, an empty name on blur cancels, IME Enter still ignored. `tests/ui/ime-enter.test.ts` now points its two sidebar anchors at the shared helper. |
| 7 | medical | 6a87b7e2 | tests/ui/sidebar-focus-and-hidden-triggers.test.ts | The focusable chat row has a `focus-visible` ring (brand orange, inset). The phone toolbar's off-screen trigger container (share, documents, WhatsApp) is `inert`. Checked in Chromium: a script `click()` still reaches the button, Tab skips it, and the CDP accessibility tree drops it. |
| 8 | finance | c16aa737 | tests/chat/new-chat-timeout-abort.test.ts | Stop already aborts on main. "New chat" and the 90 s safety timeout now stop through `handleStop` (latest ref): the request is aborted, the partial answer kept and saved to its own chat, the state reset. |

## Executor decisions authorized by the dispatcher (调度员授权的执行决定)
- 1: the model's title is still not post-processed; the fix is the prompt plus the built (fallback) titles. A plain first word is still sentence-cased ("about pricing" becomes "About pricing").
- 2: the server marks each message instead of exposing the switch to the browser in a new endpoint, so no extra request is made and a switch flip applies per answer.
- 3: the toast uses the app's mounted toast (`@/components/ui/use-toast`, Radix, `<Toaster />` in client-layout). Sonner is installed but not mounted anywhere, so it was not used.
- 4: disable-and-explain rather than hide: with cloud parsing off, plain-text attachments still work (a17b626f), so the item stays and accepts `.txt` only. The capability is fetched on first menu open so signed-out pages make no request.
- 5: the operator default `NEXT_PUBLIC_DEFAULT_LANGUAGE` stays ahead of English when the browser matches nothing. Detection runs in the browser (`navigator.languages`), not from `Accept-Language` on the server; the first client render can differ from the server render, the same pattern as the existing stored-language read.
- 7: `inert` on the whole off-screen container (all three triggers open portaled Radix dialogs), not `aria-hidden`, so the buttons also leave the tab order.

## Conflicts with the parallel branches
- `git merge-tree` of this branch with exec/quick-batch-verify-2 and with exec/quick-batch-verify-fixes: clean (no conflict). Shared files touched in different places: sidebar.tsx (verify-2 changes the folder count and the delete dialog), chat-input.tsx, translations (new keys added after `tempDocPlainTextOnly`, verify-2 adds `chatSingular` elsewhere).
- STATE.md was not updated, so it doesn't conflict with the other batch branches; the dispatcher records the batch.

## Gates
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npm run typecheck:new`: no Phase 1 type errors.
- check-rag-boundary, check-zod-isolation, check-language-literals, check-settings-classification, check-config: pass.
- vitest: tests/ui, tests/chat, tests/i18n, tests/api, tests/routes, tests/whatsapp, tests/rag/{generation,citations,access,feedback-loop,calc}, chat-cache-hit, voice-chat-route, chat-messages-roundtrip, legacy-cloud-guard: 377 files, 6387 tests passed.
- check-frontend-design-summary on this directory: PASS (see final report).
- Not run: a browser run on the four sites (not deployed), `npm run test-rag` (no retrieval change), eslint.

## Operator notes
- After deploy: opening sources on a site with `RAG_SOURCE_OPEN_SIGNAL=false` sends no signal request; on finance (cloud parsing off) the upload menu shows "Plain text (.txt) only"; a first visit to /auth with a browser set to a supported language shows that language.
- Older saved messages carry no `sourceSignal`, so they never send the signal; only new answers do while the switch is on.

## Design skills
| Skill | Outcome |
| --- | --- |
| frontend-design | n/a (no new interface; a hint line, a toast, a focus ring and attributes on existing screens) |
| Impeccable | n/a (no layout or visual redesign) |
| web-design-guidelines | pass: touched UI files reviewed. Focus ring on the focusable row (focus-visible, no outline removal), decorative icon `aria-hidden`, toasts announced by the Radix toast region, off-screen controls removed from the tab order and accessibility tree, language detected from `navigator.languages`, rename follows the common commit-on-blur pattern. All findings resolved. Pre-existing and left alone: the upload menu rows are clickable divs, not menu items; the mobile `input:focus-visible { outline: none }` rule in globals.css. |
