---
quick_id: 261207-cui
slug: customer-site-ui-findings
date: 2026-12-07
status: done
branch: exec/quick-batch-1207
---

# Quick 261207-cui: customer-site UI findings

## Commit
- ddf47157 fix + test `tests/ui/customer-site-ui-batch.test.ts` (8 tests)

## Items
1. Sidebar title-cased chat titles: `sanitizeTitlePure` (`src/lib/utils/sanitize-title.ts`) dropped its capitalisation
   pass; titles show as typed. Markdown stripping, generator-prefix cleanup, the `New Chat` fallback and the 70-char
   truncation are unchanged.
2. Document-dashboard trigger had no accessible name: both trigger variants carry `aria-label` (the tooltip text, or
   `uploadDocument` / `viewDocuments` by mode); the icon is `aria-hidden`.
3. Signed-out 401 console noise: the sidebar's two load effects (workspace change, drawer open) now skip `/api/chats`
   and `/api/folders` while auth is enabled and no user is signed in, and end the skeleton. The page's own fetch was
   already gated.
4. Documents list and delete on phones: row action buttons (URL, access, delete) grow from 28 px to 40 px on coarse
   pointers; the upload-date column is hidden below `sm` so the actions column fits; the non-admin table scrolls
   sideways instead of clipping (`overflow-x-auto`). Desktop is unchanged. Same approach as verify-chat-row-menu-touch.

## Gates
- tsc --noEmit: 0 errors; typecheck:new: clean; check-rag-boundary, check-zod-isolation, check-language-literals,
  check-settings-classification, check-config: pass.
- vitest: new test 8/8; touched-file tests (chat-row-menu-touch and others reading sidebar/dashboard) pass.
- eslint on touched files: 144 problems before and after (all pre-existing).
- Not run: a browser run on a phone profile (no app stack in this session).

## Design skills
- web-design-guidelines (touched files): accessible names on icon-only buttons, decorative icon hidden, touch target
  size on coarse pointers, no clipped content on narrow viewports. Remaining pre-existing finding left alone: the
  actions column header text "Actions" is a hard-coded English sr-only label.
- frontend-design / impeccable: not applicable (no new interface).
