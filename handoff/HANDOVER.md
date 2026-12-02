# Orchestrator handover (living document)

Updated: 2026-12-03 00:05Z by orchestrator session_01X342shLsAZx6PYph2vA7hc.
Owner asked to keep this ready for a move to another Claude account (no hurry).

## FIRST THING if the old account stopped mid-run
Medical compute was set back to Micro at 2026-12-02 22:23Z (verified by the re-import session). Re-check only if a later run resized it.

## Owner instruction (2026-12-02 ~20:45Z)
When usage nears the limit, prepare the handover autonomously: after running work reaches checkpoints, merge green branches (merge commit), /gsd-pause-work, update this file, start no new paid work.

## How to resume
1. Read `handoff/standing-rules.md` (owner rules, verbatim) and `.claude/skills/gsd-orchestrator` on main.
2. Read `handoff/ledger/owner-queue.md` (PENDING lines) and the tail of `handoff/ledger/cloud-sessions.md`.
3. For each phase below, read its CONTEXT.md / latest SUMMARY.md / GATES on the listed branch, then `/gsd-resume-work`.
4. Re-create environment network secrets (OpenRouter, Voyage, Supabase access, RunPod if needed) via the secure credential form; never in chat.
5. Old-account cloud sessions cannot be messaged from a new account: any work still running there must finish or be re-dispatched from the branch state.

## Work in flight (branch · head · next step)
| Area | Branch | Head | State / next |
|---|---|---|---|
| 08.1 embedder screen (plans 21+23) | exec/08.1-embed-screen | 08f73686 | DONE: challenger none; $4.17 spent; merge with 08.1 train |
| 08.1 medical re-import 35 files | exec/medical-reimport-35 | 0f0049ed | DONE: 226/228 ready; Micro since 22:23Z; 2 lease_expired files + debug ticket (Ray MapWorker leak, $0 projection refused, orphan batch 73c513af) — offer owner a free debug session |
| Phase 8 Python retrieval | exec/08-python-retrieval | 99ed0044+ | owner approved 「阶段 2 通过；确认令牌租户规则；阶段 3：TS 保留、纯 httpx」; executor session_01X342sjYJZ1rWZbLiV659Ge doing 08-12+ ($0); stops at paid/live steps |
| 05.4 injection defense L2 | exec/05.4 | 684fb4224 | plan 34 waits owner 「run」 in session_01X342sjJwPmuZjBBLgHB2iX (~$0.05); then 35+ |
| 06 gap after 06-46 | exec/06-gap-46 | 78069b9d3 | 06-57/58/A-23/06-50 DONE; decompose stays_out (G2 fail, 06-54 rules over-correct); executor writing STATE/ROADMAP/HANDOFF; next: planner follow-up, 06-52 dub1 owner setup, 06-53/55/56 |
| 06-46 measurement | exec/06-46 | d6d7c467 | done, SUMMARY only, not merged |
| Medical golden review | plan/medical-golden-review | e1c27ce52 | re-plan 2 Anthropic + 1 other in session_01X342smtQ6TqwVKT8eeiFML (opus); then start executor for 25+26 ($0); paid steps need NEW Anthropic key (secure form) + owner start phrases |
| Citations readiness | ops/citations-readiness | (session_01X342shFvWtNY6Dog745piu) | $0 read-only check, medical first; awaiting report |
| Parent-child status | ops/parent-child-status | (session_01X342sjNwjiz74sSMnKjj1J) | $0 per-site table; awaiting report |
| Docling sidecar prod | plan/docling-sidecar-prod | (new) | planning session_01X342shFirg6m2sotUspwTY (opus); owner decides host/monthly budget/sites |
| Docling Q&A | — | session_01X342skJ556Dzour8845yfu | owner talks there directly |
| Migrations 0428/0927/1018 | — | session_01X342si6DPCrLn3LhoP7naW | STUCK on permission prompt since 12-02 09:56Z; nothing applied; owner approve or re-dispatch |
| Medical latency | ops/medical-latency | 237094c4 | closed |

main = 7417cc15 (train 62). Unmerged branches above need a merge train (CI green, merge commit) before STATE.md/ROADMAP.md on main are current; branches deliberately do not update STATE.md.

## Owner notes to carry forward
- Put "section titles on each chunk" (08.1-21 H3: recall@10 +0.113, shown better) into the next step for the medical site (owner, 2026-12-02).

- Next medical step (owner agreed 2026-12-02): test section titles, parent-child (1-2 presets) and both together; pre-registered, paired, on the reviewed golden set.
- Embedding model decision (2026-12-02): 「暂不换模型；先做章节标题；以后有审过的题库再复测」.

- Before the medical golden-review Claude judging run: ASK THE OWNER FOR THE NEW Anthropic API key (secure form in the executing session; never chat) — owner rule 2026-12-02.

## Model availability
Fable over limit until 2026-12-08 07:00Z; owner rule: use opus meanwhile, back to fable after. Weekly usage 84% at 23:58Z; all sessions told to commit GSD handoff files often.

## Owner checkpoints coming
Golden review: owner approve re-estimated plan 27 + caps + new key; 06-52 dub1 probe setup (throwaway repo, $1 key, Vercel project); 05.4-34 spend; Phase 8 08-11 stop; embedder final table → site-path confirmation plan (after Phase 9 req 5, 19); medical eval endpoint OFF after 08.1.
