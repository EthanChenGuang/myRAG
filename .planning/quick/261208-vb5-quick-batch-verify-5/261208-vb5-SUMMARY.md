# 261208-vb5 quick batch verify 5 (prod-reverify-1208 D1, N1, N2, N3)

Base exec/quick-batch-verify-4 @ 126b2eb3. Source: verify/prod-reverify-1208 @ 3973cbb1 (read only).

| Item | Commit | Result |
| --- | --- | --- |
| D1 Stop on a follow-up | 2212ee89 | Root cause: the 29-char "partial" on prod was the "Searching the knowledge base…" placeholder (exactly 29 chars); no answer text had streamed, so `messagesAfterStop` dropped it and `handleStop` never saved (the list did not grow). Stop now leaves an empty stopped answer (`metadata.stopped`) that the existing save persists with the follow-up turn; it stays on screen with a localized "Response stopped." note (19 locales); blank assistant messages are not sent to the model. Partial text keeps the c29e6248/49c6de0d behaviour. |
| N1 "New Chat" titles | dd82e8d1 | Root cause: only the browser wrote the title, 1-3 s after the first save, so a tab or session closed right after the answer (every verify session closes after its row) kept "New Chat"; each follow-up save also wrote "New Chat" over a real title. `/api/title` now stores the title for the session user's chat (only over "New Chat", one retry while the row is inserted; AI failure stores the question's title); the client sends the chat id in a keepalive request with the first turns' text only (attachments by name); `updateChat` never stores the placeholder over a real title; an attachment-only turn is titled by its file name. Language rules unchanged (user turns only, attachment text excluded). |
| N2 signed-out /api/mcp/tools | none | Covered by a411cba4: the two mount-time fetchers (`useMcpProvider` in page.tsx, `McpToolsButton`) wait for `useAuth().user`, the same gate that fixed the sidebar's 401s on prod. Other callers (`mobile-mcp-tools-modal`, `useMCPToolsModal`) fetch only when opened; `mcp-tool-box.tsx` never fetches tools. |
| N3 attachment tile name | none | Covered by f2c6009a: the prod path (temporary .txt, `process-document` returns `name: file.name`) sets `tempDoc.name`, which the chip shows and the remove button names. |

Out of scope (reported only): test account still admin.

## Gates
- RED first: D1 4 failing, N1 4 failing (+1 attachment-name case); GREEN after.
- `npm ci` ok; `next typegen && tsc --noEmit` 0 errors; `typecheck:new` clean; check-rag-boundary ok; check-config ok (309); check-language-literals ok; check-zod-isolation ok.
- vitest: tests/chat 139, tests/api 619, tests/translations 12, tests/brand 41, tests/ui 3017 (3 shards), tests/lib 529 (2 shards), characterization (page/chat-message/title readers elsewhere) 99. All passed.
- Not verified live: no production, DB or paid calls in this run; D1 and N1 need the prod re-verify rows `kb-stop-followup-d1` and chat titles.

## Design skills
- web-design-guidelines on touched UI files (`src/components/ui/chat-message.tsx`, `src/app/page.tsx`): the stopped note is plain text (gray-500 on white 4.8:1, gray-400 on dark), no new interactive control, localized, no layout shift on existing answers. No findings.
