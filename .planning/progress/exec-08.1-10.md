# Progress: plan 08.1-10 (and 08.1-11 to 08.1-13 after it), branch exec/08.1-10

Resumed 2026-12-17 by session_01X342skBZAe9wzR9jvSque7 (the earlier executor session is unreachable). HEAD at resume: 558597cd6958.
Orchestrator: session_01X342shLsAZx6PYph2vA7hc.

## State at resume
- Task 1 done (steps 1-3; rules dry run exit 2 invalid 0). Record: eval/reports/phase-08.1-live/10-structure-data.md.
- Task 2 and task 3 wait for the owner. No line of tasks 2-3 is on the record.

## Owner start sentences (each releases only its own step; typed in this session)
1. "STRUCT-DATA 执行 task 2 (test org ingest of 6 files, budget $0.50)"
2. "STRUCT-DATA 执行 task 3 part A (rules apply, rag-med attribute switches and redeploy, schema and header)"
3. "STRUCT-DATA 执行 task 3 part B (attribute import twice, A2, restore and redeploy, probe)"
Parts A and B include the rag-med redeploy named in the plan; the sentence is the owner's consent to that one deploy (rag-med only).
Received so far: none.

## Free preparation, 2026-12-17 (read-only; no record line, no write to any site)
- Medical database (Management API, read_only): rule sets 0, boilerplate rules 0, attribute definitions 0, header templates 0, staged attributes 0, documents with attributes 0 — nothing applied since task 1. Eval tenant: 1,015 current ready documents (621 / 394 by kind). No ingestion job in the last 3 days. Migrations 1057 and 1058 (lexstats paged runs) were applied at 14:03Z today by another session; they touch no table this plan uses.
- Storage: no tenant-data file in eval-artifacts or rag-originals.
- Vercel: rag-med reachable through the Vercel connector; myrag-medical-eval.vercel.app is a production alias of rag-med (verified in the project's domain list), so the x-rag-eval-secret this environment injects there reaches the same deployment as rag-med.laoxiang.app. A rag-med.laoxiang.app secret is not needed.
- Task 2 draw done privately: 6 files, seed 20261128, 3 of each kind (id-list sha256 prefix 83c26ac873bc8546). Run sheet drafted (git-ignored eval/out/phase-08.1/sheets/08.1-10-task2.md). No test organisation exists for this plan; part 1 step 0 creates one.

## Blockers found
1. Credential missing: fsgaeysipkukqoocgzbx.supabase.co, headers `apikey` and `Authorization: Bearer` (service credential injected by the proxy). Probe: REST answers 401 to a placeholder, so no injection here (the earlier environment had it; gates paragraph 71). Needed by task 2 (storage reads, backfill writes) and task 3 (rag:rules --apply, rag:attributes dry run and --apply). Not needed for step 4 or A3 (Management API).
2. Credential missing for the admin routes of part A: `/api/rag/admin/attribute-schema` and `/attribute-header` admit only a signed-in admin (`checkAdminOrOrgAdmin`), not x-rag-eval-secret. Needs header `Authorization: Bearer <owner's Supabase access token>` on myrag-medical-eval.vercel.app, or the owner makes the two calls from a signed-in browser.
3. Private tenant-data files lost: the rule file, schema, attribute file, header template, sample export and the generator script lived only in the earlier container (git-ignored; generator never pushed to ops/orchestrator-briefs). Task 2 does not need them; task 3 does. Recommendation: before part A, re-download the 7 sources (free; hashes must equal the step 1 lines), rebuild the four files with a new generator pushed to ops/orchestrator-briefs eval-medical/phase-08.1/, and compare hashes with the record. Equal: go on. Different: an amendment paragraph in 08.1-GATES.md registers the rebuilt hashes and a second rules dry run before part A (no threshold or cap changes).

## Next
Wait for the owner's sentence 1 and for blocker 1 to be fixed. Nothing more is started.
