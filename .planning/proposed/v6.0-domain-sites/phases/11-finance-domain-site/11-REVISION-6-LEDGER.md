# Phase 11, Revision 6 of the gates: plan 11-11 runs through the Preview deployment of `rag-fin`

Status: **registered on branch `plan/11-11-preview`, proposed to the owner.** Written 2026-12-14 on base `exec/11-11` at `33a19d30` (built on `main` at `49a59238`). Planning only: no helper code, no call to a project, a vendor or Vercel, nothing spent. Gates commit of this revision: `dcac9c8955dd82504d0c2d87a6b3addb160c8b32`.

## 1. Reason

Plan 11-11 ran every arm in a local application process (rule G6-1, the stack of plan 11-05). That process needs the finance `SUPABASE_SERVICE_ROLE_KEY`. The owner's rule of 2026-12-07 (`.claude/rules/supabase-access.md`) lets no session read or use that key, so the executing session stopped before the stack and wrote the wait `OS-11-1 (local application process needs the finance service-role key, which this session may not use)` (`eval/reports/phase-11-live/site-ladder.md` on `exec/11-11`).

## 2. Decision

The orchestrator decided on 2026-12-14, under the standing authority the owner relayed at 2026-12-06T11:43Z: every run of plan 11-11 goes through the Preview deployment of `rag-fin` (eval route `/api/internal/rag/run`, header `x-rag-eval-secret`, `RAG_EVAL_ENDPOINT_ENABLED=true` on Preview only), as the medical phase runs its arms (definition "Sequence vehicle" and the arm procedure of phase 8.1). The owner may overturn it. Owner decision 17 is still unanswered; asked after this revision, its `approve` covers the route.

## 3. Before any run

On `exec/11-11` at `33a19d30`: the registration block, the line of the cap `site-ladder`, three egress lines, three waits, and one logged call (a download with an expired signed address, HTTP 400). No preflight of OS-11-1 to OS-11-4, no arm run, no state query, no spend, no result of group G6. This is a revision in the sense of "How a rule changes" of `11-GATES.md`.

## 4. What changed

| Id | What | Where |
|---|---|---|
| R6-01 | The paragraph "Revision 6", one sentence under the heading of G6, and the new section "G6-R6" (rules R6-1 to R6-10). No cell of the G6 table, of section LW or of the V rules was edited | `11-GATES.md` |
| R6-02 | The vehicle: one Preview deployment of `rag-fin` (team `team_tHRDIP8AtALXIH4nKvMjUBwg`, project `prj_RGcXefUT6cybdAjoeWvzSAsJZys2`), built from the stack commit on `owner-test/11-11`; same project and database; Production read twice and never set or called | R6-1 |
| R6-03 | Deployment lock, the Preview names recorded and hashed, restore on every path, `preview restored: yes`, `eval route on Preview after the end: absent` | R6-2, R6-10; final verify of the plan |
| R6-04 | One Preview state per registered arm or twin file, then one redeploy; `env.sh` of a run directory becomes the state sheet (same check, never executed) | R6-3 |
| R6-05 | The registered harness command with the base address alone changed; the eval secret set by the owner on Preview and added by the session's proxy (`request_credential`), never held by a session; the protection check and its two replies | R6-4 |
| R6-06 | `process.log` is the saved runtime log of the deployment | R6-5 |
| R6-07 | Every `rag:lexstats` command (the report, the write of W-11-1, the two checks around the BM25 run) is run at the owner desk; the order report, go, write stands | R6-6 |
| R6-08 | The deployment calls the vendors with the keys of the Preview environment; caps, price lines, usage lines and their recount are unchanged; `VOYAGE_API_KEY` on Preview only for step OS-11-3 | R6-7 |
| R6-09 | The fixed line of rule G6-16 reads `preview deployment, report only; no budget read` | R6-8; helper constant (task 0) |
| R6-10 | Private files through owner-signed addresses of the bucket `eval-artifacts` | R6-9 |
| R6-11 | Plan 11-11: new task 0 (the helper's "Amendment 8", tests first), tasks 1 to 3 on the Preview route, four more verify lines in task 1, the restore in the final verify, threat rows T-11-100, T-11-105, T-11-106 restated and T-11-107 added | `11-11-PLAN.md` |
| R6-12 | Owner step O-17a added; O-17, O-18 and the keys table carry a Revision 6 sentence | `11-OWNER-STEPS.md` |
| R6-13 | One paragraph for the reader | `11-PLAN-INDEX.md` |

## 5. What did not change

Every arm, twin and file under `configs/` (`site-variables.json` included: it registers the rest state the restore returns to); the item file, the tracer subset, the rank-source rule, the parity floors, the metric, the seed, the readings, the leader and candidate rules; steps OS-11-1 to OS-11-4 with their kinds, estimates and usage lines; the caps `site-ladder` $1.00 and `site-rerank` $5.00; the word `start finance rerank arms`; decisions 17, 18, 4 and 11; write run W-11-1 with its report, `go W-11-1` and `skip W-11-1`; the read queries; every registered wait form, stop and not-run reading. No new wait form: the new reasons use the registered form `OS-11-<n> (<reason>)`. No SHA256SUMS file exists in phase 11; the table "Registered now" of `configs/README.md` is untouched because no file under `configs/` changed.

## 6. Not done by this revision, and why

- **The helper (`checks/phase11_checks.py`, its self-test and README) is not edited here.** The route needs two changes: the Revision 6 entries of `GATE_AMENDMENTS` (they name this revision's gates commits by hash, so they can only follow them) and the fixed line of G6-16. Both are task 0 of the plan, tests first, as plan 11-21 task 1 did for Revision 4. Until task 0 is on a branch, the self-test class `RevisionFourEntry` fails on a branch that holds this revision (it reports any gates commit after `a2252a33` it does not know), and such a branch must not be merged into one on which a later-wave step has started and not closed.
- **Plans 11-12 to 11-14, 11-16, 11-18 and 11-21** use the same local stack and meet the same rule. They are not revised here; each needs its own revision before it starts.
- **Not verified by this planning session** (no Vercel call was allowed): whether `rag-fin` still has its git link after the move to the Pro team (on `rag-med` branch-scoped Preview entries were refused for that reason; R6-3 therefore uses unscoped Preview values under one lock); whether a preview can be built while `previewDeploymentsDisabled` is true (R6-1 switches it for the time of the lock); whether the preview's address is behind Vercel protection (R6-4 has the check and two replies); whether the runtime log keeps the BM25 startup line (R6-5 falls to the registered reading `f4-bm25: not proven (BM25 serving)`).

## 7. What the owner must still supply (checklist)

1. **Decision 17:** one reply `17 approve` (or `change` / `reject`). It now also allows the Preview changes of `rag-fin`. With it, if wanted: `18 a` or `18 b`, and `site-rerank approved` or `not approved`.
2. **Signed download addresses** from the bucket `eval-artifacts` of the finance project, one per object the session names under `golden/11-06/` (the DEV half file), `site/11-04/` (the id of organisation R) and `exp/11-07/` (the arm-0 rank archive), plus the corpus manifest. Later: signed upload addresses under `site-ladder/11-11/`, when the session asks.
3. **Preview variable `RAG_EVAL_SECRET`:** a random value of 32 characters or more, Sensitive, Preview only, on Vercel `rag-fin`. Then the same value in the secure form the session opens for the preview's host. Never in the chat.
4. **Preview keys already expected, to confirm by name only if the session reports one missing:** `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, the anon key, `OPENROUTER_API_KEY` (plans 11-01 and 11-04 set them for Production and Preview).
5. **Only for the hosted rerank arms (step OS-11-3):** `VOYAGE_API_KEY`, Sensitive, Preview only, before the word `start finance rerank arms`.
6. **Only under decision 18 (a):** after `go W-11-1`, three `rag:lexstats` lines run at the owner desk (`enable`, `check`, `check` again after the BM25 run), outputs sent back. Decision 18 (b) or `skip W-11-1` needs none.
7. **Only if the session reports the preview behind Vercel protection:** the reply `domain added` or `bypass in the proxy`.
