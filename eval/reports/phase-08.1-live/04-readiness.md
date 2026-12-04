# Phase 8.1 plan 08.1-04: readiness of the medical database and deployment

This record holds counts, names, hashes and switch values only: no corpus text, no question, no answer, no prompt text and no secret value. Rules G04-1 to G04-7 of `08.1-GATES.md`; who starts a step follows R0-11 as amended (D-32). Every call is one line of `operations-08.1-04.md`.

READINESS cap approved: $2.00 (2026-11-30)

## Automatic steps the session started (free reads)

READINESS step 1 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=grants-query)
READINESS step 1 actual: $0.00

READINESS step 2 estimate: $0.00 (read; supabase+usage; items=5; certain; read-only; run=readiness-reads)

ready before the batch: 789 of 790

## Notes (prose; no check reads these sentences)

- Both reads ran before the owner started any sheet. The applied set is empty (the inventory lists no missing migration block), so the catalog state the grants query read is the state after the empty migration sheet. Results of task 1 are written below the owner start line once the owner has started the sheets.
- The grants file holds 17 objects: the two search functions (one signature each) and the 15 terminology functions whose names begin `rag_term_` followed by a letter. Seven internal helpers whose names begin `rag_term__` (double underscore) are refused to every role, service role included, by trunk design (migration 0472: `REVOKE ALL ... FROM PUBLIC, anon, authenticated, service_role`); they are reached only from inside the definer functions. They are stricter than G04-2 asks and are left out of the number file; the orchestrator may overrule this reading.
- All 24 functions read by the query carry an empty search path; no client role holds execute on any of them.
- The one manifest file without a current ready document has two deleted document rows and none current (reason kind: deleted). The share 789 of 790 is above 99%, so no completion batch is planned.
- The step 2 reads also included the download and listing of the private eval bucket (manifest and golden v1 source), the column names of the document table, and a status probe of the command route; they are in the operations log.

## Owner start and task 1

READINESS owner start: 2026-11-30

trunk commit: ed1a6d7d94b143ee6709f96ef1ca1895b7d4ea6f
migrations applied: none
re-apply: no error
G04-1: pass
G04-2: pass
grants coverage: objects=17 applied names=0 applied names missing=0
phase 9 request 15: met in G04-2

Owner word for sheets A, B and C (prose): "开始 04 的 A、B、C", written in the orchestrator session at about 21:15Z on 2026-11-30 and relayed by the orchestrator. Sheet A had nothing to apply. In sheet B the relex dry run reported 0 rows to update, so the relex write was skipped. Enabling the statistics was not run by this session: the session's permission guard refused the write, and it is handed back to the owner.

## Task 2

READINESS step 2 actual: $0.00
G04-3: pass (789 of 790 ready)
stale chunks: 0
lexstats check: exit 0
G04-4: pass

Task 2 prose: no completion batch ran (the share was already above 99%), so the provider usage of the batch is nil and nothing is carried to the spend line from this task. The relex dry run reported 0 rows, so no relex write ran. The owner allowed the statistics enable in this session (2026-11-30, about 21:24Z), and the session then ran it: state ready, clean, no pending rows. The failure of the remaining file is of reason kind deleted.

## Task 3

READINESS step 3 estimate: $0.00 (read; vercel+usage; items=2; certain; read-only; run=switch-read)
READINESS step 3 actual: $0.00
G04-5: pass
G04-6: pass (0 candidates in 5 items)
G04-7: pass
READINESS spend: $0.01
eval route ready

Task 3 prose: the eval route was set on rag-med by the orchestrator for the owner (enable switch and scope list at about 21:18Z) and the owner (the secret, saved at 21:32Z after a first edit that had not been saved), then redeployed from the same commit ed1a6d7d. The deployment that answered is dpl_8bnnCprGk3XpKZhrG1JwA2w3qLVs (ready, production, aliased to the site address); an earlier redeploy dpl_3MxNJsvsxykdU46PxJnv8rVy8EHw carried the unsaved secret and answered 401. The probe item went through the runner with the eval organisation's scope; its trace validates as a RagTrace and holds 8 candidates. The five isolation items under the empty organisation each hold 0 candidates and 0 kept chunks and refused with no relevant context. The twenty RAG variable names of the deployment are the inventory's names, and every retrieval switch value equals the inventory's; only the three eval-route values changed. The runner made no answer calls (no generation with a base address), so the only paid calls were six query embeddings; the provider key read showed USD 0.00016 for the day, rounded up to one cent.
