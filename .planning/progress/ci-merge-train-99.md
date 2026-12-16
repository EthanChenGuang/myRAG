# Progress: ci/merge-train-99 (merge train 99)

- Task: merge-train builder for train 99 (orchestrator session_01Jf64a4whAqBZZohmEdvkMm). PR #229, base main.
- Base sha: main 789f50a2.

## Done
- 13 branches merged --no-ff in brief order at the given shas, no conflicts (plan/phase-09 8609f6dc, exec/09-02 942065c7, 09-03 e668b32f, 09-04 40ee4e1a, 09-05 ca14e0b3, 09-06 70f1a5c9, 09-07 c4c95f88, 09-08 b1b6959c, 09-17 06f698d5, exec/08-24 1bf0f357, exec/10-16 eb1a4be2, fix/embed-chatjs-403 535d4f26, exec/quick-batch-1207 6c45c838). Completion artifacts checked for each.
- cb1fdaba: `.planning/handoff/train99-live.sql` (1037, 1038, 1039 for prod/legal/finance/medical, verify queries, re-run rules).
- 0d305b2b: pr-smoke docker-build compares python-runtime-capabilities.json (fix for ts-checks / check-workflows red on cb1fdaba).

## Gates so far
- Local green: npm ci, next typegen + tsc, typecheck:new, check-config, check-rag-boundary, check-zod-isolation, language literals, settings classification, migration numbers, golden_set verify (fixture, ingest, cap), smoke / ingest smoke / legacy smoke tiers.
- PR CI on cb1fdaba: ts-checks red (fixed in 0d305b2b).
- defaults-equal-phase9 4/17 red locally (09-03 x 09-04 eval as_of body); fixed by quick 261207-p9ref (route keeps the pre-phase 400 body); 17/17 locally. CI on the new head: pending.
- ts-db 8/12 red on 2a5cc57e: phase54-migrations vs 1038 inventory; fixed by quick 261207-p54inv (652a655e). Other shards of 2a5cc57e were still running at push time.
- a6f5ba1d: ts-db 4, 6, 10, 11 red (re-run lists missing 1038/1039, chunking-purge handling map); fixed by quick 261207-rr1038.

## Next step
- Watch `gh api repos/EthanChenGuang/myRAG/commits/<head>/check-runs?per_page=100`. If red: root-cause, plain commit fix, push. When all green: `gh api -X PUT repos/EthanChenGuang/myRAG/pulls/229/merge -f merge_method=merge -f sha=<head>`, then send_message the orchestrator the merge sha and the live SQL path.

## Blockers / owner items / spend
- Owner desk: apply `.planning/handoff/train99-live.sql` on the four DBs (prod in person).
- No paid spend.
