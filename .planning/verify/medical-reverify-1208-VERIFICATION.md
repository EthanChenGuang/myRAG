---
site: https://rag-med.laoxiang.app (medical / Proof Health)
deployed: d1bff5235ce6d6ef6d606f7f161777b3db9f48af (medical-site-release, dpl_3mDWyUq8r3yyh27sFM5ss7iCHneg; main b99a2755 merged)
branch: verify/medical-reverify-1208
status: issues_found
date: 2026-12-08
questions: 17 of 25
spend: about 0.45 USD (estimate; cap 1 USD)
---

# Medical site re-verification after deploy F (signed out + signed in)

## How it was run
- Harness: `.claude/skills/verify-myrag` from verify/medical-signed-in@26930fbf, extended here with `live-ask.cjs` (one real
  question, records counts and flags only), `live-docs.cjs` (dashboard upload/delete, private workspace only),
  `live-free.cjs`, `live-lang.cjs`, `live-auth.cjs`, `live-cleanup.cjs` (deletes run chats through the sidebar's own
  Delete, guarded by the baseline snapshot) and `live-snapshot.cjs`.
- Preflight `supabase-proxy-check.sh fsgaeysipkukqoocgzbx`: OK. Every command ran with the five variables unset.
- Account: the VERIFY_* test account (values never printed). Workspaces: Default Workspace (private, no organization),
  "personal" project, Medical Team 1 (KB, 1017 documents). Admin: still granted (Activate Admin Access -> 200, isAdmin
  true on all three devices); admin session ended at the end (isAdmin false).
- Devices: desktop Chromium 1280x800, Pixel 7 profile, iPhone 15 profile (Chromium engine; WebKit not installed).
- Pre-work code check: the deployed commit contains train 99, 100a, 100b and the debug-badge fix; the checkbox
  (`input:not([type=checkbox])`), doc-list refresh and doc-name fixes are in its code under other hashes.
- Evidence: `.planning/verify/medical-reverify-1208/<device>/*.json` (ids, counts, flags; titles stripped; no answer
  text, no document names). Screenshots were taken only into the session scratchpad and are not committed.

## Rows (P pass, F fail, NV not verified + reason)

| Row | Desktop | Pixel 7 | iPhone 15 | Evidence / note |
|---|---|---|---|---|
| Signed-out suite (redirect, auth page, paste, IME, sign-up, verify-email, pricing x2, source-unavailable, embed pages, shared-unknown, no-debug-text, 404, theme, embed checks) | P 18/18 | P 18/18 | P 18/18 | `live.json` |
| Signed-out requests | P | P | P | /api/chats and /api/folders no longer fetched; `/api/mcp/tools` 401 remains (console noise) |
| `/config-ui` | F | - | - | still HTTP 500 (`/config-ui/` 308; `/config` serves the 404 page with 200) |
| `/shared/<missing>` | F (nit) | - | - | friendly page, but HTTP 200 |
| Sign in, lands on chat, no failed request after landing | P | P | P | `live-auth`; old 401s on /api/chats, /api/folders gone |
| Wrong password: error shown, stays on /auth, token 400 | P | NV (one attempt only) | NV (same) | |
| Session persists on reload | P | P | P | |
| Sign out -> /auth, reload stays out, `/` -> /auth, /api/chats 401 | P | P | P | |
| Sign out ends only this device | F | F | - | Pixel and iPhone sign-out each invalidated the saved desktop session; menu label is "Log out" |
| Composer suite with stubbed chat (send, Enter/Shift+Enter, IME, paste, long paste, whitespace, stop, type while streaming, error recovery, copy, model picker, long unbroken answer, scroll, keyboard, tap size) | P 21/21 | P 21/21 | P 21/21 | `chat-composer.json`; send tap 36 px desktop, 44 px phones |
| KB answer, Italian question, citations + source line | P (6-9 chips, "Fonte:") | P (5 chips) | P (15 chips) | `ask-d-kb-it`, `ask-p-kb-it`, `ask-i-kb-it` |
| Strict refusal, Italian (registry text, no citations) | P | - | P | `ask-d-refuse-it`, `ask-i-refuse-it` |
| Strict refusal, English | P | P | - | `ask-d-kb-en`, `ask-p-kb-en` |
| English question answered in English | P | - | P | `ask-d-kb-en2`, `ask-i-kb-en` (9-10 chips) |
| English answer source label | F | - | F | "Fuente:" (desktop), "Fonte:" (iPhone): new defect N1 |
| English questions reach the Italian KB | F | F | - | 2 of 4 English KB questions answered; the drug name must match the Italian spelling: new finding N3 |
| Sources panel (file, page, snippet), fits screen | P | P (398/412 px) | - | `ask-p-kb-it.sourcesPanel` |
| Source links to originals | NV | NV | NV | no link rendered anywhere (feature off on this build) |
| source_images | NV | NV | NV | no image source surfaced by 17 questions (text-only drug labels) |
| Real Stop | P (send back in 25 ms) | P (stub) | P (stub) | `ask-d-stop`; then `404 GET /api/rag/answers/<id>` (N5) |
| Retry / regenerate | NV | NV | NV | no such control in the product (code has none for chat messages); error recovery P in the composer suite |
| Copy answer | P (clipboard = answer) | P (stub) | P (stub) | `ask-d-kb-en.copyMatches` |
| Long answer, no overflow | P (2.6k chars) | P (stub) | P (1.6k chars, overflow 0) | |
| Follow-up in the same chat | F | NV | NV | "E nei bambini?" after an adult-dose answer -> strict refusal (old item, query layer off) |
| History: titles generated in the question's language | P | P | P | Italian questions -> Italian titles, English -> English; none stayed "New Chat" when the page stayed open |
| History search in the sidebar | P | NV | NV | `free.json`: filter keeps 12 matches, hides the rest, "no results" for nonsense |
| Share dialog opens; Escape closes | P | NV | NV | fixed (was F); dialog still has no close button |
| Settings dialog Escape; dashboard Escape | P | P | P | |
| Admin activation | P | P | P | |
| Admin document button accessible name | P ("Upload document") | - | - | fixed (was nameless) |
| Phone Documents entry (toolbar "Documents") | - | P | P | |
| Upload to PRIVATE workspace (.txt) -> ready | - | P (200, ready in 6.7 s) | - | `docs-upload.json` |
| Document list refreshes without reload | - | P (row appeared) | P (row gone after delete) | fixed (was F) |
| Document names on phones | - | P (44/44 chars shown, wrapped in a ~60 px column) | P (54 px column) | fixed (was cut to ~8 chars); the narrow column is a cosmetic nit |
| Checkbox size on phones | - | NV | NV | no checkbox renders in this dashboard; deployed CSS excludes checkboxes from the 44 px rule |
| Answer from the uploaded document | P (1 chip, source line, correct value) | - | - | `ask-d-upload-ask` |
| Delete the document (confirm, 200) and cleanup | - | - | P | `docs-delete.json`: private docs 1 -> 0; same question then refused (`ask-d-after-delete`) |
| Temporary .txt attachment | F | NV | NV | upload 200 and chip shown (old 503 fixed), but the text never reaches the model: new defect N2 |
| Voice | F | - | - | "Use voice mode" offered; GET /api/livekit/token 500 "LiveKit API key or secret is missing on server" |
| Italian UI | P | - | - | Italiano switch works (placeholder, labels) and back to English; `<html lang>` stays "en" (N6) |
| /auth with an Italian browser locale | F | - | - | still English |
| Workspace switcher | P | P | P | Default Workspace / personal / Medical Team 1 |
| Cold-start search budget | NV | NV | NV | no trace access; no "KB temporarily unavailable" in 17 turns; first answer 10.3 s end to end |

## Re-check of previous defects (deployed build d1bff523)

| Previous defect | Result |
|---|---|
| Debug badge / "Debug Info" on every page | fixed (`no-debug-text` P on 3 devices) |
| Escape cannot close dialogs (Share) | fixed (Share, Settings, dashboard close on Escape) |
| Temporary .txt refused (503) and silent | partly fixed: upload 200, chip shown; text still unused (N2) |
| KB search timeouts / cold start near 15 s | not checkable (no traces); 0 KB-unavailable in 17 turns |
| English answered in Italian | fixed: English answers are English (but see N1, N3) |
| Follow-up questions refused | still broken (query layer / condense off; owner item) |
| No Italian UI | fixed: `it` UI exists; default UI still English, /auth ignores browser language |
| Voice offered, token 500 | still broken |
| /config-ui 500 | still broken |
| Admin document button has no accessible name | fixed |
| 401 /api/chats, /api/folders after sign-in and signed out | fixed (/api/mcp/tools 401 signed out remains) |
| 404 POST /api/rag/retrieval/<id>/signal on chip open | still present |
| 403 invites in Settings > Workspace for a member | not checkable (account is admin) |
| Checkbox 44x44 on phones | not checkable live (no checkbox rendered); fix present in deployed CSS |
| Document list stale until reload on phones | fixed |
| Document names cut to ~8 chars on phones | fixed |
| Chat title language (French/Spanish title on Italian chat) | fixed for new chats; older chats keep their Spanish titles |
| "New Chat" title kept | fixed (no new chat kept the placeholder when the page stayed open) |
| Logout global across devices | still broken |
| /shared/<missing> HTTP 200 | still present |
| Off-screen twins in the a11y tree on phones | still present (Share, Upload document twins at -9999 px) |
| "1 chats", delete-folder confirm role, focus ring, rename on blur | not verified (no folders created in this run) |
| Embed disabled (403) | unchanged (owner decision) |
| Branding | fixed ("Proof Health") |

## New defects

**N1. English answers carry a Spanish or Italian source label** (2 of 2 English answers: "Fuente:" desktop, "Fonte:"
iPhone). Repro: Medical Team 1, ask "What are the contraindications of paracetamol?"; the answer is English, the
source line reads "Fuente:" or "Fonte:". Suspected: `src/lib/rag-mode.ts:51` and `:90` tell the model "use **Fuente:**
for Spanish, **Source:** for English" only (no Italian, Spanish first); the label should come from the answer language
(registry text) instead of the prompt.

**N2. A temporary document's text never reaches the model** (strict mode then refuses). Repro: Default Workspace,
+ -> "Upload temporary document" -> a two-line .txt with a keyword; chip shows, `/api/process-document` 200; ask for
the keyword -> "Informazione non disponibile" in 1.3 s. With `/api/chat` stubbed the request body does carry the
text (messages[0].content document part). Suspected: `src/app/api/chat/route.ts:2034-2041` collapses the user message
to its text and keeps only document id/name; no code in the chat route or `src/lib/rag` reads `document.text`, and the
strict no-context block (`route.ts:3002`) then refuses.

**N3. English questions find Italian KB content only when the term is spelled the same.** Repro: "What are the
contraindications of paracetamol?" answered; "...of ibuprofen?", "...recommended dose of amoxicillin for adults?" and
"What are the side effects of paracetamol?" refused, while the Italian forms are answered. With `en` now a supported
language this looks like the query-translation gap (query layer off). Suspected: configuration (`RAG_QUERY_LAYER`,
`RAG_QUERY_TRANSLATE`); owner decision through the eval gate.

**N4 (still open, re-confirmed). Sign-out on one device signs out every device.** Repro: sign in on desktop and on
Pixel; "Log out" on Pixel; the desktop session must sign in again. Suspected: `src/components/providers/auth-provider.tsx:125` calls
`supabase.auth.signOut()` with the default global scope; `{ scope: 'local' }` ends only this device.

**N5 (nit). After Stop the client requests `GET /api/rag/answers/<id>` and gets 404** (no answer record for a
stopped turn; console error). Suspected: `src/lib/chat/use-answer-records.ts` fetches the record for aborted turns too.

**N6 (nit). With the Italian UI selected `<html lang>` stays "en"** (screen readers read Italian text with English
rules). Suspected: `src/app/client-layout.tsx:79` renders `<html lang="en">` and nothing updates
`document.documentElement.lang` when the UI language changes.

## Questions used (17 of 25)
1 d-kb-it, 2 d-kb-en (refused), 3 d-kb-en2, 4 d-refuse-it, 5 d-stop (stopped), 6 d-followup (new chat, answered),
7-8 d-followup2 (answer + follow-up refused), 9 i-kb-it, 10 i-refuse-it, 11 p-kb-en (refused), 12 p-kb-en2 (refused),
13 p-kb-it, 14 d-upload-ask, 15 d-after-delete (refused), 16 d-temp-txt (refused), 17 i-kb-en. Full generations: 8 plus
one stopped; 8 turns ended at the fixed refusal text. Estimated cost about 0.45 USD (Sonnet 4.5 generations ~0.04-0.05
each, titles, embeddings); no billing view was available to confirm.

## Cleanup proof
- Baseline before any write (`live-snapshot.cjs before`): Default Workspace 2 chats / 0 docs, Medical Team 1 4 chats /
  1017 docs, personal project 0 / 0, folders 0.
- Created: 1 private document (deleted through the dashboard, 200), run chats in Default Workspace and Medical Team 1
  (composer suite stubs and real questions), shares opened on one chat (deleted with it).
- `live-cleanup.cjs` deleted every chat not in the baseline through the sidebar Delete; after: same chat ids in every
  workspace, docs 0 / 1017 / 0, folders 0. The same question about the uploaded file is refused after deletion.
- Restored: workspace Medical Team 1, UI language English, admin session ended, all devices signed out.
- Not deletable by the user: server-side answer records, retrieval logs, traces and the storage original of the
  deleted upload (not checkable without service role; not attempted).

## Not done
- No DB write outside the product UI, no deploy, no env change, no Supabase ticket. No classifier refusal occurred.
