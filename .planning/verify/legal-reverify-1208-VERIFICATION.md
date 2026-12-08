---
site: https://rag-leg.laoxiang.app (legal / Proof Law, multi-tenant, Italian-only)
deployed: legal-site-release 3727b56d03dda8ce6f96a7f1d69958a710254247 (Vercel dpl_G9R4KzbNSUa6oKsw4PTQ6rJrwiKZ, READY, checked via Vercel MCP)
base: main b99a2755 (contained in the deployed commit)
branch: verify/legal-reverify-1208
date: 2026-12-08
status: gaps_found (3 new defects; upload rows not verified: refused)
---

# Legal re-verification after deploy F (signed out + signed in)

## How it was run
- Preflight `supabase-proxy-check.sh qxtrsysycjypvnamozzt`: OK. Every command ran with
  `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`.
- Harness: `.claude/skills/verify-myrag` from verify/legal-signed-in@08774157 (one fix, see below), suites `live.cjs`,
  `live-signed-in.cjs`, `chat-composer.cjs`; scratch probes (outside the repo) for paid questions, the document
  dashboard and counts. Stubbed suites call no model. Test account only (VERIFY_EMAIL/VERIFY_PASSWORD, values never printed);
  session states kept outside the repo and deleted at the end.
- Devices: desktop Chromium 1280x800, Pixel 7, iPhone 15 profile (Chromium engine; WebKit not installed).
- Evidence: `.planning/verify/legal-reverify-1208/` (per-suite JSON; ids, counts, pass/fail; screenshots removed;
  `real-questions.jsonl` = paid questions as flags and counts, no answer text).
- Tenant facts (counts): test account owns 3 teams (Eval reference c9c1d6fe = 677 docs; Legal index fbde5603 = 0;
  Isolation check c637d20e = 0) and a personal "Default Workspace" (0 docs). Admin tab present (account still admin).

## Rows (P pass, F fail, NV not verified)

### Signed out (live.cjs, 18 checks x 3 devices)
| Row | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| `/` redirects to `/auth`; auth typing, paste, IME Enter | P | P | P |
| Sign-up, verify-email, pricing, pricing-stripe, source-unavailable pages | P | P | P |
| Unknown share link friendly; unknown URL HTTP 404 | P | P | P |
| No debug text ("NotificationSound: Ready" / "Debug Info") | P | P | P |
| Theme follows OS on first visit | P | P | P |
| Embed window readable; embed script 403 (embed off, n/a) | P | P | P |
| "Remember me" checkbox size | P (16x16) | P (16x16) | P (16x16) |
| No failed requests signed out | F (401 `/api/mcp/tools`, N1) | F (N1) | F (N1) |
| UI in Italian by default | F (`<html lang="en">`, English UI; `it` offered in Settings) | F | F |

### Signed in, stubbed (no model cost)
| Row | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| Wrong password error, stays on /auth | P | P | P |
| Sign in (4.5 s / 4.4 s / 4.0 s), session persists on reload | P | P | P |
| No 401s at sign-in / page load (10 loads) | P | P | P |
| History persists after reload; reopen and send (3 messages carried) | P | P | P |
| Rename (persists), rename Escape cancels, delete | P | P | P |
| Search chats | P | P | P |
| Share link opens read-only signed out | P | P | P |
| Folders create / move in-out / rename / delete | P | P | P |
| Incognito chat not saved | P | P | P |
| Settings: 19 UI languages (Italian included), tabs General/Admin/Workspace | P | P | P |
| Workspace switcher view + Escape closes | P (items have no menu roles) | P | P |
| Keyboard focus visible | P (11 stops) | P except 2 without ring (Upload document, composer) | same |
| Composer suite: send, Enter, Shift+Enter, IME, paste, 15k paste, stop, type while streaming, server error recovers, copy, model picker, long answer no overflow, tap target | P 21/21 | P 21/21 (touch Enter fixed) | P 21/21 (touch Enter fixed) |
| Sidebar never "No chats available" on fresh loads | P (6/6) | P (2/2) | P (2/2) |
| No raw `oneMinuteAgo` key | P | P | P |
| Sign out + protected routes (`/`->/auth, /pricing public, `/api/chats` 401) | P | P | P |
| Sign-out on one device keeps other devices signed in | F (H: desktop sign-out ended Pixel 7 and iPhone 15 sessions) | - | - |

### Chat, paid (15 questions; corpus team unless noted)
| Row | Result | Questions |
|---|---|---|
| Italian KB answer streamed with `ragTraceId` + `documentSources` (1-2), Italian | P desktop, P Pixel 7, P iPhone 15 | Q4, Q5, Q12, Q14 |
| Answer shows the "Fonte:" source line | P (4 answered chats reopened) | - |
| Citation markers `[n]` / sources panel | NA (citations switch off; panel only for web/tool sources) | - |
| Source links (`POST /api/documents/source-links`) | NA (404: switch off) | - |
| source_images | NV (legal text corpus; no image-bearing answer) | - |
| Strict refusal "Informazione non disponibile" in Italian for out-of-KB questions | P desktop, P Pixel 7, P iPhone 15 | Q6, Q13, Q15 |
| English question answered in English with sources | P | Q8 |
| zh question | F-finding (still refused, refusal in Italian; zh not a supported language) | Q7 |
| "KB temporarily unavailable" on a healthy KB | P (not seen in 15 questions) | all |
| Stop while streaming (real) | P (idle in 81 ms) | Q10 |
| Retry (same question again after Stop) | P (answered, long answer, overflow 0) | Q11 |
| Copy answer to clipboard | P (356 chars copied) | Q9 |
| Long answer renders, no horizontal overflow | P (all devices, overflow 0) | Q11, Q12, Q14 |
| Question naming a corpus decree by number/date answered | F (N2: refused, 3 tries) | Q1-Q3 |
| Data-subject rights question | refused (observation; content may not be in the corpus) | Q9 |
| Chat titles in the question's language | F partly (B: 10/11 Italian questions got Italian titles; 1 English) | all |
| History search over real chats | P via stubbed suite only | - |

### Documents and admin
| Row | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| Activate Admin Access (Settings -> Admin) | P (`/api/admin/login` 200) | P | P |
| Dashboard lists the workspace's documents after a workspace switch without reload | P (677) | P (677) | P (677) |
| Document names complete (not cut) | P | P (wrapped, not cut) | P (wrapped, not cut) |
| Document names readable on phones | P | F (N3: 60 px column, 7-10 lines a name) | F (N3: 54 px column) |
| Upload to a private space -> answer -> delete -> cleanup | NV (refused: the permission classifier denied the upload step; not worked around) | NV | NV |
| Personal "Default Workspace" "+" menu | offers only "Upload image" and "Upload temporary document" (knowledge-base upload is in the admin dashboard) | | |
| Temporary document attachment | NV (not exercised this run; old finding 503 `cloud_parsing_disabled` stands) | | |

## Re-check of earlier defects (on deployed 3727b56d)
| Id (source) | Defect | Now |
|---|---|---|
| D1 legal-site | Debug text "NotificationSound: Ready" / "Debug Info" | fixed |
| D2 legal-site | Checkbox 44x44 on phones | fixed (16x16 on all devices) |
| D3 legal-site | Document list stale until reload on phones | fixed for a workspace switch (677 listed without reload); the "added later" path not checkable (upload refused) |
| O4 / A4 status | Document names cut to ~8 chars on phones | fixed as truncation; replaced by N3 (very narrow wrapped column) |
| O5 / C legal-signed-in | 401 `/api/chats`, `/api/folders` signed out and at sign-in | fixed; one remaining signed-out 401 is `/api/mcp/tools` (N1) |
| touch Enter | Enter sends on touch keyboards | fixed (composer 21/21 on Pixel 7 and iPhone 15) |
| F | Phone row menu tap falls through to voice | fixed (iPhone reopen/rename/delete pass; no voice token request) |
| G | Team sidebar "No chats available" race | fixed (0 of 10 fresh loads) |
| D | Raw `oneMinuteAgo` key | fixed |
| B | Italian chats get other-language titles | still broken (1 of 11: English title for an Italian question; Q15 on iPhone) |
| H | Sign-out is global across devices | still broken (owner decision on `scope: 'local'`) |
| Admin rows (NV before) | Activate Admin Access | now verified (P) |
| O1 | No Italian UI | partly fixed: `it` UI is in the build and offered in Settings; the site still opens in English (`NEXT_PUBLIC_DEFAULT_LANGUAGE` not `it` on rag-leg; env change is the owner's) |
| zh refused in Italian | | unchanged (owner item) |
| Random workspace after sign-in | | not reproduced: each device opened its stored workspace (Isolation check, 0 docs) on every load; a new user still lands in an empty team (owner item stands) |
| Workspace switcher a11y (aria-haspopup / name) | | still open: the switcher has no aria-haspopup and its items carry no menu roles |
| KB temporarily unavailable (12-07 11:47Z) | | not reproduced (0 of 15) |
| Temporary attachment 503 silent | | not re-checked (not exercised) |
| OAuth buttons | | not checked (would sign in on prod) |
| 404 page shows sign-in form | | unchanged (owner: leave) |
| source_images, upload/ingest | | still NV (upload refused; no image answer) |

## New defects
| Id | Defect | Repro | Suspected file |
|---|---|---|---|
| N1 (low) | Signed-out `/auth` makes `GET /api/mcp/tools` -> 401 (console error) on all devices | open `/auth` signed out, watch the network | `src/components/ui/mcp-tools-button.tsx` (fetch without a session check; mounted with the composer), same pattern as the sidebar fix in ddf471574 |
| N2 (medium, retrieval) | A question naming a decree in the corpus by number and date ("decreto legislativo 30 giugno 2003, n. 196") gets the strict no-context refusal; a content-worded question about the same law is answered | desktop, team Eval reference, ask Q1 (in `real-questions.jsonl`); 3 tries, all refused | v2 retrieval for identifier-style queries (`RAG_EXACT_ID_LOOKUP` / `RAG_IDENTIFIER_INDEX` off; dense leg misses number/date wording); `src/lib/rag/` search stages |
| N3 (medium, phone UI) | Document dashboard on phones: name column 54 px (iPhone 15) / 60 px (Pixel 7) inside a 285 px table, so each name wraps to 7-10 lines (rows 140-200 px tall) | admin mode -> toolbar -> Documents -> Stored Documents on a 390 px phone | `src/components/ui/document-dashboard.tsx` (phone column widths; the name column needs most of the width or a stacked row layout) |
| B (re-open) | Italian question got an English title ("capital of Australia" question) | iPhone 15, ask Q15 | title language path (`c9e2d0b4d` fix covers most cases; short questions with a proper noun still miss) |

## Harness change
- `live-signed-in.cjs` `workspace-switcher-view`: the switcher icon class is `lucide-building2`; the check only looked for
  `lucide-building-2` / `lucide-building` and reported "no switcher" (harness drift, not an app defect).

## Questions and spend
- Paid questions: 15 of 25 (desktop 11, Pixel 7 2, iPhone 15 2). Model generations: 7 (Q4, Q5, Q8, Q10 stopped, Q11, Q12,
  Q14); 8 were refusals with no generation. Estimate about 0.25 USD (Claude Sonnet 4.5 RAG turns ~0.03 each plus title
  calls and query embeddings); actual bill not visible here. Cap 1 USD respected.

## Cleanup proof (app GET routes, test account's own rows)
| Workspace | chats before -> after | folders | documents |
|---|---|---|---|
| Isolation check c637d20e | 30 -> 0 | 0 -> 0 | 0 |
| Eval reference c9c1d6fe | 13 -> 0 | 0 -> 0 | 677 (unchanged) |
| Legal index fbde5603 | 0 -> 0 | 0 | 0 |
| Personal | 0 -> 0 | 0 | 0 (nothing uploaded) |
Share links lived on deleted chats. All three devices signed out at the end. Admin mode was activated only in
throwaway browser contexts. Local session states deleted.

## Owner items
1. H: decide local vs global sign-out (recommend `signOut({ scope: 'local' })`).
2. Set `NEXT_PUBLIC_DEFAULT_LANGUAGE=it` on rag-leg and redeploy (the Italian UI is already in the build).
3. Upload row: approve the upload step for the next verify session (the classifier refused it here), or run
   upload -> answer -> delete from the owner desk in the personal Default Workspace.
4. N2: consider turning on the identifier index / exact-id lookup for legal after an eval gate.
