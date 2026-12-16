---
status: resolved
slug: chat-title-new-chat
trigger: signed-in verify of myrag.laoxiang.app (verify/prod-signed-in @ a767c3a8) - KB chats keep "New Chat"; an English chat once got a Chinese title
related: fix/verify-legal-title-language @ 33d9a165 (Italian detection; not duplicated here)
---

## Root cause
1. `generateSmartTitle` returns the literal placeholder `'New Chat'` from its catch-all (no OpenRouter client, model error, three invalid titles). `/api/title` answers `{ title: 'New Chat' }` with 200, and `generateTitle`'s `settle()` accepted any non-empty string as final, so the placeholder was written as the chat's title for good. KB answers are long, so KB chats always take the AI path and hit this whenever the title model fails or its output fails `validateTitle`.
2. The title language was detected on the whole conversation context (user + assistant). A KB answer that quotes Chinese sources outweighs a short English question, so the prompt demanded a Chinese title.

## Fix (src/lib/title-generator.ts)
- `settle()` treats `'New Chat'` like no title and falls back to `generateBasicTitle` (title from the question).
- New `titleLanguageSource(messages)`: language detected from the first user turns only (context as fallback).

## Evidence
- RED: tests/ui/title-new-chat-sentinel.test.ts 2 failed; GREEN after fix.
- vitest title + chat-store importers: 13 files, 156 passed.
- next typegen + tsc 0 errors; typecheck:new clean; check-rag-boundary ok; check-zod-isolation exit 0.
