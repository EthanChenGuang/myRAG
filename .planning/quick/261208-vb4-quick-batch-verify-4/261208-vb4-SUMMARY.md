---
quick_id: 261208-vb4
slug: quick-batch-verify-4
date: 2026-12-08
status: complete (medical, finance and legal re-verifications)
branch: exec/quick-batch-verify-4
base: b99a2755 (origin/main, checked)
evidence: verify/medical-reverify-1208 @ fd77b5e8, verify/finance-reverify-1208 @ ebad31bc, verify/legal-reverify-1208 @ 0b8558d1 (read only, not merged)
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

## Finance and legal additions (dispatcher, same batch)

| Item | Status | Commit | Fix | Tests |
|---|---|---|---|---|
| Finance old defect 4: phone drawer lists another workspace's chats | fixed | 63948ca6 | root cause: the drawer reads a sessionStorage chat cache when it opens; the cache had no workspace and `fetchChats` handed a superseded answer back to its caller, which cached it. Cache now records its workspace (`src/lib/chat/sidebar-chats-cache.ts`), read only for `getListWorkspace()`; a superseded fetch returns undefined | `tests/ui/sidebar-cache-workspace.test.ts` |
| Finance N3 / legal N1: signed-out GET /api/mcp/tools 401 | fixed | a411cba4 | `mcp-tools-button.tsx` and `useMcpProvider` fetch only with a signed-in user (same rule as the sidebar) | `tests/ui/mcp-tools-signed-out.test.ts` |
| Finance N4: attachment chip shows no file name | fixed | f2c6009a | chip shows the name (truncated, `title`, `translate="no"`); remove button "Remove attachment: <file>" | `tests/ui/composer-temp-doc-chip.test.ts` |
| Finance N5: document row icon buttons unnamed | fixed | 750eaf7f | localized aria-labels with the file name, icons aria-hidden, localized actions header | `tests/ui/document-dashboard-row-actions.test.ts` |
| Legal N3: phone name column 54-60 px | fixed | 750eaf7f | below sm: status shows only its dot (text sr-only), action buttons stack; widths from sm up unchanged; names whole | same file; `tests/ui/document-dashboard-phone.test.ts` anchor updated to the new cell class |
| Finance: /embed/window renders while the embed is off | fixed | 6fc1907a | server `layout.tsx` calls `notFound()` unless NEXT_PUBLIC_EMBED_ENABLED is true or demo mode is on | `tests/ui/embed-window-disabled.test.ts` |
| Legal: workspace switcher a11y | fixed | 4766e95a | aria-haspopup/expanded/controls; role=menu; menuitemradio + aria-checked; menuitem settings/create; focus on open, arrows/Home/End, Escape returns focus | `tests/ui/workspace-switcher-a11y.test.ts` |
| Legal B: Italian question, English title | fixed | 7fa8a455 | title detector counts la/le, accented single words and elisions for Italian | `tests/ui/title-language-short-italian.test.ts` |
| Finance N1: follow-up refused after condense timeout (601 ms vs 600) | not changed in code; reported | - | see below | - |
| Legal: global sign-out | covered by N4 (2bcd4c22) | | | |

### Finance N1 (condense timeout) findings

- The 600 ms chat budget (`QUERY_STANDARD.condense`, `src/lib/rag/config.ts:125`) covers the whole condense stage: the
  optional glossary and terminology reads (`glossaryProtectedFor`, `terminologyFor` in `run-layer.ts`, run only while
  RAG_TRANSLATION_GLOSSARY / RAG_TERMINOLOGY are on) and one structured-output call to the query model
  (`RAG_QUERY_LLM_MODEL`, default `openai/gpt-4.1-nano` through OpenRouter). The history window is bounded, so the time is
  the model round trip; it could not be measured here (no paid call, no trace access).
- The timeout already has a fallback: `RAG_QUERY_HISTORY_FALLBACK` (default true, D-22/D-23) searches
  "previous standalone query + newline + follow-up" next to the bare follow-up (the trace's 150 dense candidates are
  those two legs). The refusal is the similarity floor on the best candidate of both legs, so on that trace the combined
  text still scored below the floor.
- Making such a follow-up answered needs either a longer condense budget (owner/dispatcher decision, not changed;
  `eval/config/latency-budgets.json` untouched) or a retrieval change (for example also searching the previous standalone
  query alone), which changes the query plan for every v2 query-layer deployment, needs the same change in the Python
  transform group (`rag-sidecar/src/rag_sidecar/retrieval/transform/group.py`, parity rule) and an eval gate. Not done in
  this quick batch.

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
- /embed/window now answers 404 whenever the embed is off and demo mode is off, including the preview use of
  `/api/config/embed/live` (which forces embedEnabled for previews); no Config UI page loads /embed/window.
- Titles: `l'` also counts for Italian; a French question still wins on its own markers (tested).
- New strings (en, it, zh): removeAttachment, addDocumentUrl, editDocumentUrl, documentActions, workspaceSettingsFor.

## Gates

- npm ci: ok. `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: ok.
- check-rag-boundary, check-config, check-language-literals, check-zod-isolation: ok.
- Full vitest (batch 1 tree, c6d40cae): 1197 of 1207 files passed, 4 skipped; 12 failures in 6 files. 11 were the Python
  worker failing to download packages (`regex`, `click`; transient, all pass on re-run) and 1 was mine
  (`tests/eval-answer-sentinel.test.ts`: the chat route must not read RAG_CONTEXT_TAGGING), fixed in 4ad1f225.
  Re-run of the 6 files at the tip: 5 pass; `tests/rag/embeddings/finetune-probe-parity.test.ts` fails because the eval
  uv environment has no numpy (environment; this branch changes nothing under eval/, rag-sidecar/ or that test).
- Finance/legal shard at 4766e95a (tests/ui, translations, api, lib, chat, voice): 277 files, 4310 tests passed.
- Not run live: the /shared 404 status and the phone layouts were reasoned from code and source tests, not a browser.

## Design skills

- web-design-guidelines (`.claude/skills/web-design-guidelines/references/command.md`, no fetch) on the touched UI files
  `chat-input.tsx`, `chat-message.tsx`, `mobile-toolbar-fixed.tsx`, `language-provider.tsx`, `auth-provider.tsx`,
  `document-dashboard.tsx`, `organization-switcher.tsx`, `mcp-tools-button.tsx`: changed lines follow the rules (icon
  buttons named, decorative icons aria-hidden, focus-visible rings, no `transition: all` added, file names
  `translate="no"`, menu keyboard support). Pre-existing, left as is: the chip's remove button is 20 px (below the 44 px
  touch size) and the switcher's hover colours are set from JS. Language detection uses `navigator.languages` (Locale & i18n rule); the hidden trigger copies
  leave the accessibility tree. Pre-existing, not changed here: the language state is read from localStorage/navigator in
  the `useState` initializer (Hydration Safety), and Radix returns focus to the hidden trigger when a phone dialog closes.
- No new interface was built, so frontend-design, Impeccable and gsd-ui-review were not run (fixes only).
