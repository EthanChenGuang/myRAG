# Orchestrator handover (living document)

Updated: 2026-12-02 20:35Z by orchestrator session_01X342shLsAZx6PYph2vA7hc.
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
| 08.1 embedder screen (plans 21+23) | exec/08.1-embed-screen | 08f73686 | DONE: challenger none; $4.17 spent; summary written; merge with 08.1 train |
| 08.1 medical re-import 35 files | exec/medical-reimport-35 | (session) | 1022 applied on medical; Large since 19:53Z, hard stop ~00:23Z back to Micro |
| Phase 8 Python retrieval | exec/08-python-retrieval | 99ed0044 | stages 1-2 done (gate PASS); waiting owner: stage-2 approve, WR-02 claim rules, 08-12 decisions |
| 05.4 injection defense L2 | exec/05.4 | 9be5df7b+ | plan 30 PASSED; 31 declined, 32 running; 33 adapter next; 34 needs spend approval |
| 06 gap after 06-46 | exec/06-gap-46 (+ plan/06-gap-46b) | f3ed3e0c / 281565a7 | 06-57 executing; planner adding G3 metric switch (A-19) + zh-digit resolver plan (A-20); then 06-50 start words |
| 06-46 measurement | exec/06-46 | d6d7c467 | done, SUMMARY only, not merged |
| Medical golden review | plan/medical-golden-review | e1c27ce52 | plans 08.1-24..29 written+checked (opus PASS); awaiting owner C-X1..C-X6 + 320-dev scope; new Anthropic key first |
| Citations readiness | ops/citations-readiness | (session) | $0 read-only check, medical first; proposes go-live plan |
| Docling sidecar prod | plan/docling-sidecar-prod | (new) | planning session_01X342shttkJh9WMhd4nYzuM: root cause, host+cost, per-site rollout; owner decides host/budget/sites |
| Medical latency | ops/medical-latency | 237094c4 | closed (report only, not GSD) |

main = 7417cc15 (train 62). Unmerged branches above need a merge train (CI green, merge commit) before STATE.md/ROADMAP.md on main are current; branches deliberately do not update STATE.md.

## Owner notes to carry forward
- Put "section titles on each chunk" (08.1-21 H3: recall@10 +0.113, shown better) into the next step for the medical site (owner, 2026-12-02).

- Next medical step (owner agreed 2026-12-02): test section titles, parent-child (1-2 presets) and both together; pre-registered, paired, on the reviewed golden set.
- Embedding model decision (2026-12-02): 「暂不换模型；先做章节标题；以后有审过的题库再复测」.

- Before the medical golden-review Claude judging run: ASK THE OWNER FOR THE NEW Anthropic API key (secure form in the executing session; never chat) — owner rule 2026-12-02.

## Owner checkpoints coming
06-50 start `START 06-50 DECOMPOSE LIVE RUN`; 06-52 dub1 probe setup (throwaway repo, $1 key, Vercel project); 05.4-34 spend; Phase 8 08-11 stop; embedder final table → site-path confirmation plan (after Phase 9 req 5, 19); medical eval endpoint OFF after 08.1.
