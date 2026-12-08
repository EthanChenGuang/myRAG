---
quick_id: 261208-vb4
slug: quick-batch-verify-4
date: 2026-12-08
status: complete (batch 1: medical re-verification)
branch: exec/quick-batch-verify-4
base: b99a2755 (origin/main, checked)
evidence: origin/verify/medical-reverify-1208 @ fd77b5e8, .planning/verify/medical-reverify-1208-VERIFICATION.md
---

# Quick batch 261208-vb4: fixes from the medical re-verification after deploy F

Each item: the test was written first and seen failing (RED) on the unfixed code, then the fix; test and fix are in one
commit per item. No database, deploy, paid call or secret value was used. Every command ran with
SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SUPABASE_URL, ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN and FT_ANTHROPIC_API_KEY unset.

| Item | Status | Commit | Fix | Tests |
|---|---|---|---|---|
| N1 source label language | fixed | 730a996b, 70714849 | `src/lib/rag-mode.ts` strict and balanced wrappers: "Write the source label in the same language as your answer, never in another language: **Source:** (English), **Fonte:** (Italian), **来源：** (Chinese), **Fuente:** (Spanish); other languages translate the word" | `tests/rag/rag-mode-source-label.test.ts` |
| N2 temporary document text never reached the model | fixed | dbdb4377 | `src/lib/rag/generation/temporary-documents.ts` + chat route: document parts that carry text go in front of the context (KB context kept after them; the "No relevant context found." sentinel replaced) | `tests/rag/temporary/*.test.ts` (route: attachment text reaches streamText, no strict refusal; attachment id not sent as a KB reference; KB mention kept; no attachment still refuses) |
| N4 sign-out ends every device | fixed | 2bcd4c22 | `auth-provider.tsx`: `signOut({ scope: 'local' })`; it was the only `auth.signOut` call in `src/` | `tests/ui/sign-out-scope.test.ts` (every app sign-out must be local) |
| N5 404 on GET /api/rag/answers/<id> after Stop | fixed | 49c6de0d | `messagesAfterStop` flags the kept answer `metadata.stopped: true` (persisted through `pickAnswerMetadata`); the record poll skips stopped answers, so no request is made | `tests/chat/stop-stream.test.ts`, `tests/lib/use-answer-records.test.ts` |
| N6 `<html lang>` stays en | fixed | bd09b055 | `LanguageProvider` writes the UI language to `document.documentElement.lang` | `tests/translations/browser-language.test.ts` |
| /auth ignores the browser language | fixed | bd09b055 | `resolveInitialLanguage(stored, deploymentDefault, navigator.languages)`: stored choice, then first supported browser language, then NEXT_PUBLIC_DEFAULT_LANGUAGE, then en | same file; without browser languages the order is unchanged |
| Voice offered while unconfigured, token 500 | fixed | 79b7b5cd | token route answers 503 `{error: voice_unavailable, reason: livekit_not_configured}`; new `GET /api/livekit/status` -> `{available}` (boolean only); chat input renders the voice entry and overlay only when it is true | `tests/voice/livekit-unconfigured.test.ts`; `tests/rag/livekit-token-route.test.ts` updated (it pinned the old 500) |
| /config-ui 500 in production | fixed | 814fb41a | production build answers 404; a build without the page answers 404; development unchanged | `tests/api/config-ui-route.test.ts` |
| Retrieval signal 404 on chip open | fixed | 2021e3f8 | finish metadata carries `sourceSignal: true` only when RAG_SOURCE_OPEN_SIGNAL is on and the turn's log row will exist; the chat message registers a trace for signals only then | `tests/lib/refusal-feedback-client.test.ts` |
| /shared/<missing> HTTP 200 | fixed (code reasoning, not run live) | cce9c477 | removed `src/app/shared/[shareId]/loading.tsx`: its Suspense boundary streamed the response with 200 before `notFound()` ran | `tests/api/shared-chat-route.test.ts` |
| Off-screen twins on phones | fixed | b8581426 | `mobile-toolbar-fixed.tsx` hidden trigger container: `aria-hidden="true"` and `visibility: hidden` (programmatic clicks and portalled dialogs unaffected) | `tests/ui/mobile-hidden-triggers.test.ts` |
| N3 / follow-up refusals | not touched | - | query-layer switches, owner decision | - |
| Cold-start budget | not touched | - | per brief | - |

## Decisions and deviations

- N1: the label rule stays in the prompt (no new registry key): adding a `labels.*` text would change every pack_version,
  the Pydantic contract and the generated texts. The strict and balanced wrapper text changes for every deployment, so the
  semantic-cache key (system prompt hash) changes once at deploy (one cold cache). Characterization fixtures
  (`tests/fixtures/characterization/*.json`) were updated by replacing only that one line; the pinned system-prompt hash in
  `tests/chat-websearch.test.ts` was re-pinned (70714849), verified to move only with the N1 line.
- N2: attachment text is capped at 24,000 characters per turn (about the default 6,000-token context budget); with
  RAG_PROMPT_BUDGET on, at most 3 characters per planned packing token. With RAG_CONTEXT_TAGGING on the attachment is a
  `<documents>` element with escaped content under the data-not-instructions notice. The retrieval-time injection check
  does not scan it (it is the user's own text in the same turn). A turn with an attachment skips the semantic cache and
  counts as "attachments" for the citation capabilities (no direct Claude citation path; the attachment is not in the
  citation blocks). Strict "information not available" is unchanged without an attachment; a KB outage
  ("temporarily unavailable") still answers before the attachment is used.
- Browser language now comes before NEXT_PUBLIC_DEFAULT_LANGUAGE on a first visit (no stored choice); a site that wants a
  fixed default regardless of the browser no longer gets it for visitors whose browser language has a UI translation.
- Voice: the entry appears after one GET /api/livekit/status per page load (hidden until confirmed).
- Retrieval signal: chips of answers loaded from history (metadata without `sourceSignal`) send no signal.

## Gates

See the message to the dispatcher for the final gate line (npm ci, typegen + tsc, typecheck:new, vitest, check-rag-boundary,
check-config, check-language-literals, check-zod-isolation).

## Design skills

- web-design-guidelines (`.claude/skills/web-design-guidelines/references/command.md`, no fetch) on the touched UI files
  `chat-input.tsx`, `chat-message.tsx`, `mobile-toolbar-fixed.tsx`, `language-provider.tsx`, `auth-provider.tsx`: no finding
  on the changed lines. Language detection uses `navigator.languages` (Locale & i18n rule); the hidden trigger copies
  leave the accessibility tree. Pre-existing, not changed here: the language state is read from localStorage/navigator in
  the `useState` initializer (Hydration Safety), and Radix returns focus to the hidden trigger when a phone dialog closes.
- No new interface was built, so frontend-design, Impeccable and gsd-ui-review were not run (fixes only).
