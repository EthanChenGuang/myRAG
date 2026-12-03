# Citations go-live readiness (Phase 5, chunk-alias) — medical first

Owner decision 2026-12-02: 「先查引用功能的上线准备（免费），医疗站优先」. $0, read-only. No env, deploy or DB write was made.

## 1. Code path (main @ 7417cc15)
- Strategy chooser `src/lib/rag/generation/citations/strategy.ts`: chunk-alias when `RAG_CITATIONS=true` and the client advertises `capabilities.citations` and the turn has >=1 aliased block and mode != bypass. Claude path only with `RAG_CLAUDE_CITATIONS=true` + `ANTHROPIC_API_KEY` + model `anthropicId`; MCP, multi-step, webSearch, attachments, calculation, unsupported reasoning fall back to chunk-alias (or uncited when `RAG_CITATIONS` is off).
- Who gets citations: only the web chat page (`src/app/page.tsx` sends `capabilities: { citations: true }`) and the eval run route (`/api/internal/rag/run`). Embed (`api/embed/chat`) renders none (markers stripped, `citationsActive:false`); voice-rag has no citation session. Shared chat page renders through `ChatMessage`, which is citation-aware from persisted metadata.
- Marker grammar `src/lib/citations/marker-grammar.ts` is language-neutral (`[S1]`, `【S1】`, `［S1］`); invalid aliases are counted and hidden. Context text is neutralized so documents cannot inject markers.
- Italian: `instructions.ts` has an `it` instruction; tests covering it: claude-notice, marker-parser-truncated, notice-instruction-sentinel, session.
- Strict refusal / KB-unavailable happen before generation and carry no citations; `{{context}}` untouched (instruction appended after substitution).
- Local run (free): `npx vitest run tests/rag/citations tests/rag/eval-route-citations.test.ts tests/rag/withdrawn-citation-contract.test.ts tests/rag/access/shared-chat-access.test.ts` → 20 files, 233 tests passed.

## 2. Sites (Vercel team chenguangregis-gmailcoms-projects)
| Site | Vercel project | Deployed prod commit | RAG_CITATIONS | CLAUDE_CIT | GROUNDEDNESS | ANSWER_FEEDBACK | RAG_PIPELINE | Langs | DB answer records |
|---|---|---|---|---|---|---|---|---|---|
| Medical rag-med.laoxiang.app | rag-med | ed1a6d7d (train 57; main is 309 commits ahead) | unset = false | unset | unset | unset | v2 | it / it | fsgaeysipkukqoocgzbx: table present (0501/0502 + 0940 checks/texts_source + access_sets), RLS on, policy select_own `user_id = auth.uid()`, authenticated SELECT only, anon none, service_role all; review_reasons check includes calc reasons (0950). 0 rows. |
| Main myrag.laoxiang.app | myrag | ed1a6d7d | **true (production)** | unset | unset | unset | v2 | en,zh,it / en | ppvywaxrycaxrtrrditl: NOT CHECKED (read query needs owner approval; was unanswered) |
| Legal | rag-leg | no env vars at all (pre-launch shell) | - | - | - | - | - | - | n/a |
| myrag-medical-eval | not visible in this Vercel team | - | - | - | - | - | - | - | same DB as medical |
- rag-med has no `RAG_BEHAVIOR_MODE` → default `strict`. Chat model is chosen in the UI; no model on the medical site carries an `anthropicId` requirement because the Claude path stays off.
- Side finding (not citation-related): rag-med `OPENAI_API_KEY` is type `encrypted` with comment "placeholder" and Vercel flags it `readable-secret`; owner may want it marked Sensitive or removed.

## 3. Evidence in repo
- `eval/reports/phase-05/comparison.md`: PASS. On runs (prechunked, ingest): retrieval_unchanged, no_slice_drop, citation_validity, strict_refusal all PASS; invalid_citation_rate 0.0000; coverage 0.974 / 0.985. Off runs: paired_all_zero PASS.
- Limit: fixture uses the deterministic fake citation generator, so it proves wiring, not that a real model on Italian medical text writes valid `[S<n>]` markers.

## 4. Gaps / risks for medical
1. No live evidence with a real generator in Italian (fixture only). Main site already runs RAG_CITATIONS=true; its rag_answer_records aggregates (counts only) would be real-model evidence once the owner approves the read.
2. Deployed commit is 309 commits behind main; citation-relevant deltas are small (05.2.1 WR-06 alias narrowing on refine fallback — inert while RAG_CONTEXT_OVERFLOW=truncate; 04.3 access fixes — inert while access groups off). Not blocking, but go-live should be on a fresh main deploy so the eval and prod are the same code.
3. `NEXT_PUBLIC_*` not involved; RAG_CITATIONS is server-side, but Vercel only applies env changes on a new deploy (redeploy needed).
4. Persistence: answer records are written only for signed-in web-chat users outside ghost chats; medical has login on, so rows will appear. Groundedness stays off.
5. Latency: chunk-alias adds no call; only the instruction tokens and the marker parser. `pre_generation.chat.p95_ms 2000` budget is unaffected by design; measure TTFT anyway.

## 5. Proposed pre-registered go-live plan (medical, chunk-alias only, groundedness off)
Pre-registered pass rules (fixed before any run):
- R1 retrieval unchanged: off vs on paired Recall@5/@10/MRR differences exactly 0 on the medical eval set.
- R2 invalid_citation_rate = 0 on the on-run (any invalid marker = fail).
- R3 strict refusal unchanged: every off-run refusal is a refusal on the on-run, with no citation.
- R4 latency: pre-generation p95 within `eval/config/latency-budgets.json` (chat 2000 ms); TTFT on-run p95 not worse than off-run p95 + 10%.
- R5 citation coverage reported (no threshold, report-only).
Steps:
- S0 ($0, done): fixture comparison PASS (repo) and local tests PASS.
- S1 ($0): owner approves one read-only aggregate query on production `rag_answer_records` (counts by strategy/language, invalid_citations sum) as real-model evidence.
- S2 (paid, small): medical eval route `/api/internal/rag/run` on a preview deploy of current main with RAG_CITATIONS=true (preview target only), golden set off vs on. Estimate: 2 runs x N questions x one generation; at ~50 Italian questions and a small model about $0.10–0.50 OpenRouter, plus embeddings < $0.01. Start phrase: 「开始医疗站引用评估（付费）」
- S3 (owner, $0): if S2 passes R1–R4, in Vercel → rag-med → Settings → Environment Variables add `RAG_CITATIONS` = `true`, target Production (leave RAG_CLAUDE_CITATIONS, RAG_GROUNDEDNESS, RAG_ANSWER_FEEDBACK unset), then redeploy production from current main. Rollback: delete the variable (or set false) and redeploy.
- S4 ($0): after 24 h, read-only count of medical rag_answer_records invalid_citations > 0 (expect 0).

## 6. S1 result — production rag_answer_records (read-only, owner approved 2026-12-03)
- Table on ppvywaxrycaxrtrrditl matches AGENTS.md: RLS on, policy select_own `user_id = auth.uid()`, authenticated SELECT only (no INSERT), anon none.
- 9 rows, 2026-11-27 → 2026-11-29, one user, 2 chats, model `anthropic/claude-sonnet-4.5`, strategy `chunk-alias`, mode strict, answer language zh.
- **Rows with at least one citation: 0 of 9.** invalid_citations sum 0 (the model wrote no markers at all, or none survived parsing). Citations arrays are empty (not null); no review reasons; checks empty.
- Reading: real-model evidence is thin (9 answers, Chinese only, no Italian) and points the wrong way: the strategy was chosen, so context blocks were attached, yet no valid marker was kept. Possible causes (unverified, no answer text read): the model ignored the instruction; the answers were "not in the documents" answers; markers were removed before parsing. Invalid rate 0 is therefore not evidence of correct citing.
- Consequence for the plan: S2 (paid eval) is now required, not optional, and must report citation coverage per question; add pass rule R6: coverage on answerable questions > 0 and reviewed. Before S2, a $0 step S1b: read the code path from model output to the marker parser on the strict chat path to rule out markers being stripped before parsing.
- S1b (free code read, 2026-12-03): on the strict chat path the instruction is appended to the final system prompt (route.ts:3188, after `{{context}}` substitution) and the marker parser sees raw text deltas through `experimental_transform` (route.ts:4474, transforms.ts pass-through). No place found where markers are stripped before parsing. Inconclusive: the static read does not explain 0/9; the paid eval (S2, with per-question coverage) is the way to find out. Not read: the 9 answers' text (privacy); a free follow-up is the owner opening those 2 chats on myrag.laoxiang.app and looking whether `[S1]`-style chips appear.

## 7. S3 post-go-live check (owner agreed 「同意」 2026-12-03, relayed by the orchestrator)
Owner sets `RAG_CITATIONS=true` (Production only) on rag-med and redeploys. Then:
1. Owner, signed in on https://rag-med.laoxiang.app, new chat (not ghost/incognito), asks:
   - `Quanto si lega l'ondansetron alle proteine plasmatiche?`
   - `Irbesartan viene rimosso con l'emodialisi?`
   - `Qual è la dose di Ceftazidima Biopharma nei bambini sotto i 40 kg?`
   A citation chip is a small round orange superscript number (1, 2, …) right after a sentence (`src/components/ui/citation-chip.tsx`); clicking it opens the sources panel on that document. No raw `[S1]` text should be visible.
2. Session, $0 read-only on fsgaeysipkukqoocgzbx (counts only, no text):
   `select citation_strategy, count(*) n, count(*) filter (where jsonb_array_length(citations)>0) with_cit, coalesce(sum(invalid_citations),0) invalid from public.rag_answer_records where created_at > now() - interval '2 hours' group by 1;`
   Pass: ≥ 2 of the 3 rows with citations, invalid 0.
3. Rollback (owner) if no chip appears or the check fails: Vercel → rag-med → Settings → Environment Variables → `RAG_CITATIONS` → ⋯ → Remove; Deployments → latest Production → ⋯ → Redeploy. Then the session investigates the web chat path (production main site showed the same symptom: 0/9 cited).

## 8. First S3 attempt (2026-12-03 ~21:53Z): refusal explained, not a citation problem
- Production deployment dpl_kXLuZhK8BVyDX3EraEuweyt3GGcP (ed1a6d7d) was created after `RAG_CITATIONS` was added (Production, type sensitive, value not readable; presence confirmed). RAG_PIPELINE v2, multi-tenant, text-embedding-3-small via OpenRouter — the same settings the eval route uses.
- Runtime log of request c8nhz-1796334810858-81edd3c2b8b7: request body `organizationId: null`, `capabilities.citations: true`; RAG trace `tenantKey u:e99adde7-…` (the owner's personal space), search dense 0 / lexical 0 → status empty / no_candidates → strict refusal before generation (correctly no citation, no answer record).
- DB (read-only): personal space u:e99adde7 has 0 documents / 0 chunks; the owner is member of "Medical Team 1" (org 83d6f698, where the eval ran) and owner of org "personal" (8ebe29e6). rag_answer_records last 2 h: 0.
- Root cause: the chat was sent from the personal workspace, not "Medical Team 1". Rollback not warranted. Retry the three questions after switching the workspace to "Medical Team 1".
- Side note: a signed-in medical user whose default workspace is personal gets "information not available" for every question; a product/UX question for later (default workspace on the medical site).

## 9. S3 retry in "Medical Team 1" (2026-12-03 ~21:58Z)
- Owner screenshot (relayed): Q1 (ondansetron) answered "70%–76%" with three orange chips 1 2 3.
- DB (read-only, since 21:55Z): 1 answer record — chunk-alias, strict, it, claude-sonnet-4.5; 1/1 with citations (3), invalid 0.
- Pre-registered pass for S3 is ≥ 2 of 3 cited with invalid 0: 1 of 3 so far; Q2 and Q3 pending, then re-run the count.
- Follow-up (UX, not blocking): on a narrow (mobile-Safari-like) width the chip group wrapped onto its own line, leaving a large gap mid-sentence ("range di" … "legame proteico…"). Component `src/components/ui/citation-chip.tsx` (inline `<sup>` + `inline-flex` button) and marker rendering in `src/lib/chat/citation-markers.ts` / `src/components/ui/chat-message.tsx`.

## 10. S3 PASSED — citations live on rag-med (2026-12-03 ~22:00Z)
- DB (read-only, since 21:55Z): 2 answer records, both chunk-alias / strict / it, 2/2 with citations (3 and 6), invalid 0. Models: claude-sonnet-4.5 (Q1), claude-opus-5.5 (Q2). Owner screenshots match. Pre-registered ≥ 2 of 3 met; Q3 optional.
- State: `RAG_CITATIONS=true` on rag-med Production only; RAG_CLAUDE_CITATIONS, RAG_GROUNDEDNESS, RAG_ANSWER_FEEDBACK unset. Rollback = remove the variable + redeploy.
- S4 (24 h, $0, read-only), run on or after 2026-12-04T22:00Z:
  `select model_id, answer_language, count(*) n, count(*) filter (where jsonb_array_length(citations)>0) with_cit, coalesce(sum(invalid_citations),0) invalid, count(*) filter (where invalid_citations>0) rows_invalid from public.rag_answer_records where created_at > '2026-12-03T21:55:00Z' group by 1,2;`
  plus Vercel runtime errors for rag-med /api/chat since go-live. Pass: invalid = 0 and no new citation-related errors; report the cited share (answers without citations are allowed, e.g. general replies). Fail on any invalid citation or a citation error → owner rolls back.
- Open follow-ups: chip line-wrap on narrow screens (§9, task card offered); default workspace on the medical site (§8); main site myrag 0/9 cited (S1) still unexplained — the eval and rag-med show the model and parser work, so look at those 2 chats (possibly turns without usable context).
