---
phase: 11-finance-domain-site
plan: 11
status: in progress (task 1 at step 5, waiting for the owner under the deployment lock)
---

# Plan 11-11 — handoff note (2026-12-15)

## State

- Task 0 (helper Amendment 8 for Revision 6) is done. Commit `bb58a590` is merged into `main` through train 101 (PR #252, main `92d3745d`, which also holds Amendment 9 for Revision 7).
- Branch `exec/11-11-r6` has been fast-forwarded to `main` `92d3745d`. The helper self-test on that head: 457 tests, 0 failures (run in shards in the foreground).
- Task 1 has not started. No Vercel call, no Management API call and no bucket download has been made. The record `eval/reports/phase-11-live/site-ladder.md` is still the one of `exec/11-11` (`33a19d30`).

## Lock and spend

- Deployment lock on `rag-fin`: not taken. Preview and Production are untouched, so no restore is due.
- Spend so far: $0.00. No paid step has started.

## Owner decisions relayed (to be written by task 1, step 1, with this provenance)

- `decision 17`: approve. The owner delegated the choice in executor session `session_01X342si8Yndsz18JBPukcam` on 2026-12-14 with the words "你的建议是什么？按照你的建议执行。"; the executor recommended `17 approve`.
- `decision 18`: (b). Owner 2026-12-14T22:01Z, words "18选b, site-rerank的上限批准", relayed by the orchestrator session `01X342shLsAZx6PYph2vA7hc`. Under (b) task 1 writes `f4-bm25: not run (owner decision 18 (b))`, `write W-11-1: not made (owner decision 18 (b))` and `BM25 rung: carried to organisation L (plan 11-21)`, and OS-11-4 does not run.
- `decision 4 (site-rerank)`: approved, cap $5.00. Same words and relay as decision 18. This approves the cap only.
- `decision 4 (site-ladder)`: the line of 11-CONTEXT A-21.

## Private inputs

- The owner signed five download addresses (bucket `eval-artifacts`, project `muqcvcufvtfwhmrhqdjc`). They were issued 2026-12-14T22:02:34Z and expire 2026-12-15T22:02:34Z. They are held only in the executor session's private scratch file, never in git. The objects are `golden/11-06/dev/golden-v1.dev.jsonl`, `site/11-04/priv-11-04-20261204T230930Z.tar.gz`, `exp/11-07/results-11-07.tar.gz`, `finance-corpus/2026-12-05/carry/corpus-carry.tar.gz` and `finance-corpus/2026-12-05/SHA256SUMS`. If task 1 starts after the expiry, the owner signs them again.

## Next step

Task 1 of `11-11-PLAN.md`: registration lines, egress, inputs, state queries, then the Preview vehicle under the lock, then the 20-item tracer (OS-11-1, cap `site-ladder` $1.00). It starts only on the owner's own go in the executor session, or on the owner's words relayed verbatim.

## Owner items still open (exact wording)

1. The go for task 1 (the Vercel Preview writes on `rag-fin`). The executor asked: "现在开始 plan 11-11 的任务 1（改 rag-fin 的 Preview 并部署）吗？"
2. `RAG_EVAL_SECRET`: a value the owner sets as Sensitive, Preview only, 32 or more characters, on Vercel `rag-fin`, after `deployment lock: taken`. The owner then enters the same value in the secure form the session opens for the vehicle's host (header `x-rag-eval-secret`). No session reads it.
3. The step word `start finance rerank arms` for OS-11-3 (hosted rerank arms), and `VOYAGE_API_KEY` on Preview before it.
4. Only if the vehicle is behind Vercel protection: `domain added` or `bypass in the proxy`.
5. Re-signed download addresses if the five above expire before task 1 step 3.

---

## Update 2026-12-15T21:05Z (task 1 started on the owner's go "开始任务 1")

- Done in task 1:
  - Step 1: the gate commit line (bb58a590), the route line, and decisions 17, 18 (b) and 4 (site-rerank) with their provenance.
  - Step 2: egress (E-01, E-02, E-04 allowed).
  - Step 3: five inputs restored with the owner's signed addresses (all HTTP 200, archive hashes equal to the records). The DEV file, manifest and arm-0 ranks checks pass.
  - Step 4: migrations 1026 to 1033 applied; R before: 42994 chunks, lexical version 2, legacy vectors 42167, statistics none.
  - Step 5 reads: Production deployment `dpl_3bWSFCYJSxWzWpHMD6UbFgMCxj4o`, 30 names hashed; Preview 26 names hashed.
- **Lock: `deployment lock: taken` at 2026-12-15T21:01Z, held for the wait.** No Preview value has been written yet, and no preview deployment exists. If this plan is abandoned, the restore is only `deployment lock: released` (nothing to put back) plus `preview restored: yes (unchanged)`.
- Spend: $0.00. 12 calls logged (6 bucket downloads, 3 read-only database queries, 3 Vercel reads).
- Local: stack worktree of 07f25d57 at the executor's scratch folder, being installed with `npm ci --ignore-scripts` and `uv sync --locked`. It is not durable across sessions.

### Owner items now blocking task 1 (exact wording)

1. **RAG_EVAL_SECRET on Preview:** set `RAG_EVAL_SECRET` on Vercel `rag-fin`: Sensitive, Preview only, not branch-scoped, 32 or more random characters. Keep the value; you will enter the same value once more in the secure form the session opens for the vehicle's host (header `x-rag-eval-secret`). Then reply `secret set`.
2. **Protection (R6-4):** `rag-fin` has SSO protection on every deployment except custom domains, and its only custom domain is the site's own. Reply one of:
   - `domain added`: add a spare custom domain to `rag-fin` (for example a `laoxiang.app` subdomain whose DNS you control), without assigning it to Production; the session assigns it to the vehicle and removes it at the restore.
   - `bypass in the proxy`: create a Protection Bypass for Automation secret on `rag-fin` and add it as a network secret for the vehicle's host in this environment's settings (header `x-vercel-protection-bypass`); it is revoked at the restore.
3. **Upload addresses (R6-9):** signed upload addresses under `site-ladder/11-11/` in `eval-artifacts`, one per object, for the backup before a stop and at the end. The session names the objects when it asks.

---

## Completion 2026-12-20 (Revision 6; session session_01X342shu5uzxgjAuYtzPfMW, after the hand-over)

- **Hand-over:** the earlier container was lost, and with it every private output of OS-11-2. The inputs and stop1 were restored from `eval-artifacts`, and every hash matched. The 17 missing operations rows were rebuilt from Vercel's own records.
- **Secret reset:** the owner reset the Preview `RAG_EVAL_SECRET` on 2026-12-20. That made every earlier build unusable, so each state was rebuilt as a new Preview deployment: 9 builds, from 2026-12-20T13:36Z on through the orchestrator session, which held the Vercel writes. Production was never redeployed.
- **Runs (all `K run` ok):**
  - OS-11-2: the probe (served, 5 of 5), the reference twice, served, f2r, f3 and f5l.
  - OS-11-3: f5v, f5vd and f5vf, each a 20-item tracer and then 357 items.
  - f4-bm25: not run (owner decision 18 (b)).
- **Readings (`K readings --rules g6` ok):**
  - f3 and f5l: shown worse than the reference on all.
  - f5v, f5vf and f5vd: shown better on all and on every pooled set.
  - Leader: `f5vd-voyage-rerank-dense` (G6-11 step c). Reranker candidates: f5v, f5vf, f5vd.
  - Noise: 0 of 280. Parity with arm 0: 278 of 280.
  - R after equals R before (G6-5 PASS). No activation.
- **Spend:** OS-11-1 $0.0003, OS-11-2 $0.0185 (the lost first runs counted), OS-11-3 $1.66 at list price. Total about $1.68, under each cap.
- **Restore:** the Preview names equal the recorded 26 (sha256 3973aaa3…) and the Production names the recorded 30 (aeb6cdf7…). `preview restored: yes`, and the lock is released.
- **Pending the owner, in the dashboard:**
  - Delete the 26 entries parked in development.
  - Decide on Preview `RAG_EVAL_SECRET` and `VOYAGE_API_KEY`.
  - Remove the domain `rag-fin-eval.laoxiang.app`.
  - Revoke the bypasses "11-11 r6 (revoke after run)" and "11-11 (revoke after run)", and decide on the bypass without a note.
- **Deviations, made under standing authority (the owner may overturn them):**
  - Each hosted arm ran its tracer and its full run on one build.
  - The f3 tracer's OS-11-1 usage line was rebuilt by computation.
  - Four operations-row minutes written as "1x" were set to the nearest known minute.
  - `site_score.py report` was fixed on `ops/orchestrator-briefs` (cc50f3fc, 651e9bdc): it now writes `rules: g6` and the reference by arm name, as `K readings` requires.
- **Backup:** `site-ladder/11-11/r6-20261220/backup-11-11.tar.gz.part00` and `.part01`, sha256 5af9ba18…, read back equal.
- **Gates run:** `K target`, `items`, `sha`, `preflight` (OS-11-2, OS-11-3), `env-sh` (every state), `run` (every run), `run-usage`, `probe-a`, `readings --rules g6`, `index-state`, `ops-rows`, `count`. No product code changed, so the repository's typecheck and test gates do not apply.
