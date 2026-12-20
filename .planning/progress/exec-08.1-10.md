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

## Orchestrator answer 2026-12-17 22:18Z and what followed
- Credential for fsgaeysipkukqoocgzbx.supabase.co: on the owner's to-do list; I probe by status code once told it is added.
- Admin routes: no owner token is injected. Checked: PUT attribute-schema calls only `rag_attribute_definition_upsert(p_actor, p_tenant_key, p_key, p_type, p_filterable, p_in_header, p_in_identifier_index, p_soft)` (1003) once per definition; PUT attribute-header calls `rag_attribute_header_template_set(p_actor, p_tenant_key, p_template)` (1006), then re-renders pending headers. Both functions check admin rights (not_admin 42501), type, limit and placeholders in SQL, so the Management API can make the same calls with the owner as actor once the part A sentence is typed. Not replaced: the app's in-process cache invalidation (rag-med serves no attributes; nothing is cached) and the header route's re-render, which covers documents whose header stamp is pending. At part A no document holds attributes yet, and the part B import renders headers for every document it changes (apply.ts), so the re-render is not lost. Reads to check: `rag_attribute_definitions_list` and `rag_attribute_header_template_get`. Deviation to go into the SUMMARY. With the routes not used, part A's deployment switches (RAG_DOC_ATTRIBUTES, RAG_ATTRIBUTE_HEADER) and their redeploy may no longer be needed; my recommendation is to skip that deploy and its restore deploy unless the orchestrator wants the plan's sequence kept.
- Rebuild check (free downloads, ops rows 19-26): the 5 data files (T1-listing, T1-ingredients, T5-atc, T13-centralised-v10.4, T13-mrdc-v4.2) are byte-equal to the step 1 hashes on the record. Only the two HTML pages differ (dynamic pages; used only to find links). The rebuild therefore starts from identical inputs. The generator goes to exec/08.1-10 (code only, no tenant data). If the rebuilt files' hashes differ from the record, a gates amendment registers them before a second rules dry run.
- Per the orchestrator: no generator build yet; waiting for the credential and the owner's sentences.

## Deploy decision (orchestrator 22:20Z: route substitute approved; skip deploys only if no serving step reads the two switches)
Checked who reads RAG_DOC_ATTRIBUTES and RAG_ATTRIBUTE_HEADER on the deployment during plan 08.1-10:
- Plan 08.1-10 sets them only so that the two admin routes answer (task 3: "the two admin routes answer 404 while their switch is off on the deployment"). With the routes replaced by the same SQL functions, nothing in this plan calls the deployment with them on.
- The CLI steps (rules apply, attribute dry run and both applies) take the switches from the command environment, not from the deployment; A2 is a SQL statement in a rolled-back transaction; A3 calls `hybrid_search_chunks` through the Management API. None reads the deployment.
- The part B probe checks that the deployment shows its recorded values (R0-6 restore). Without a change the recorded values stand, and the probe still runs as the label's last paid step.
- 08.1-GATES.md: G10-3 to G10-7 name no deployment value; G10-6 says "through their admin routes" (the route deviation already approved). The switches appear only in the arm files of plan 08.1-11 (ix-rules, ix-rules-header, ix-ctl, c-attr-filter, l4-attr-filter), which set their own values by R0-6 at each arm; plan 08.1-10 doesn't rely on them being on.
Decision: skip part A's switch deploy and part B's restore deploy. Kept: the step 5 values read, the deployment lock lines, the probe and `deployment restored: yes` (the values never changed). Reason for the SUMMARY: no step of this plan serves with these switches on once the routes are replaced. If anything turns out to read them, the plan's deploy order comes back before part B.

## Credential probe, 2026-12-18 21:16Z (read-only)
The orchestrator reported the medical credential saved at 21:15Z (fsgaeysipkukqoocgzbx.supabase.co, apikey). This session picked it up without a restart: with placeholder `apikey` (and placeholder `Authorization: Bearer`), GET storage/v1/bucket answers 200 (private buckets listed), GET rest/v1/organizations answers 200 with rows (so a service-level key, not anon), and POST storage/v1/object/list/rag-originals answers 200. Blocker 1 is cleared for reads; writes are made only after the owner's sentences.

## Next
Wait for the owner's sentence 1 and for blocker 1 to be fixed. Nothing more is started.

## Owner start, task 2 (2026-12-18, typed in this session)
Owner's words: "STRUCT-DATA 执行 task 2 (test org ingest of 6 files, budget $0.50)" (just before it the owner also clicked "Start task 2 ingest" in answer to my question). Part 1 runs now: test org, 6 originals, local Docling stack, sample dry run, then ingest with --budget 0.50.

## Task 2 part 1 done (2026-12-18 21:17Z–21:40Z)
- Test org `struct-data-08.1-10` = o:f1022132-1cf6-4ceb-9cc5-ba2e23f25f05 (owner = eval org owner).
- Local stack: sidecar (Docling, ingest worker) on 127.0.0.1:8001 and `next dev` on 127.0.0.1:3000, settings in the scratchpad (placeholders). Lessons: Node fetch needs `NODE_USE_ENV_PROXY=1`, the OpenAI client needs `--require global-agent/bootstrap` too; the Docling L2 layout model `docling-layout-heron` is not fetched by `model_prefetch`, so the sidecar runs with HF online (deferred finding: prefetch does not cover the preflight's layout model; the docling image would hit `pool_crashed` offline). `next dev` appends a block to AGENTS.md: reverted, never committed.
- Ingest: batch 27427add, 6/6 ready, Docling. An earlier batch 542b257c left 6 failed versions in the test org (embed 401); the retry function refused (`not_admin`). Both go with part 3's removal.
- Step 4 done: every cleaning report reads lines removed 0, tokens removed 0, share 0 (cleaner 1, rules 1). Comparison sheet built privately (eval/golden/private/medical/struct-task2/comparison-sheet.html).
- Part 2: no bucket upload; I send the sheet to the owner privately (the plan allows "another private route"). Counts needed per document: true removals, false removals (both 0 since nothing was removed), missed.

## Relay and rebuild (2026-12-18 21:42Z–21:47Z)
- Orchestrator relayed the owner's words of 21:17Z ("我有点忙，按照你的推荐来执行，自主进行，全速加速。") as approval of task 2 and task 3 parts A and B. Recorded here; task 2 was started by the owner's own sentence in this session. For task 3 a relayed message is not taken as the owner's start for writes to the medical site: part A waits for the owner's word in this session.
- Tenant data rebuilt (generator commit 65ad4e42b, private settings file), counts equal to task 1, hashes differ: gates paragraphs 72 (rebuilt hashes) and 73 (routes via SQL, no deploys) committed as f5ec8a188; the record's four hash lines rewritten; second rules dry run exit 2, same report.
- Waiting: the reader's counts for task 2 (sheet sent to the owner) and the owner's part A word.

## Task 3 part A done (owner's word typed here: "Run task 3 part A", 2026-12-18)
- Lock taken; step 5 values read (42 names, hash on the record); rules applied (5 writes); 7 definitions and the header template set through the SQL functions (paragraph 73) and checked against the private files; step 6 attribute dry run exit 2 invalid 0 (1,015 documents, 34,436 chunk rows would change).
- Waiting: the owner's part B word (attribute import twice, A2 rolled-back statement, probe), and the reader's counts for task 2.

## Part B prepared, not started (orchestrator 22:29Z: owner asleep, hold part B)
- Run sheet (git-ignored eval/out/phase-08.1/sheets/08.1-10-task3B.md): the attribute file split into 21 parts of ≤50 documents (max 2,359 chunk rows per call, total 34,436), no code change; second pass expected 0 changes; A2 as one DO block rolled back by RAISE; probe one POST to the eval route of the production alias.
- Locks checked: row locks only (FOR UPDATE + UPDATE), ROW EXCLUSIVE table mode, no LOCK TABLE or advisory lock in the function or any update trigger; retrieval reads are not blocked.
- Stop rule: first error or timeout ends part B; report.
- Task 2: reader counts still pending.

## Part B, sitting 2026-12-20 (owner word "Run task 3 part B" typed here) — stopped at B1 part 05
- Parts 00-04 applied (exit 0, 50 changed each). Part 05: exit 1 `unavailable`, no SQLSTATE; read-only check shows it committed in full (300 documents, 9,216 chunk rows = measured sum). The reply was lost in transit.
- Finding: header rendering in the CLI needs `RAG_ATTRIBUTE_HEADER=true` in the command environment (apply.ts: `attributeHeaderEnabled`); the plan's part B env and gates paragraph 73's sentence omit it. Headers rendered: 0 of 300.
- Waiting on the owner's choice; recommendation: (1) correct paragraph 73 by a new paragraph 74 before going on; (2) continue parts 06-20 with RAG_ATTRIBUTE_HEADER=true added; (3) render the 300 pending headers with the header route's own function (`renderPendingHeaders`, the code of POST /attribute-header action render) through the proxy, in ≤50-document batches; then B2, A2, probe.

## Part B continued 2026-12-20 11:42Z–11:51Z (owner go "Fix headers and continue" / "同意你的方案 (1)-(4)，继续 part B")
- B1 parts 06-20 exit 0 with the header switch; totals 1,015 documents, 34,436 chunk rows; header catch-up rendered 385 → 1,015/1,015 headers.
- B2: 21 runs, 0 changed in each.
- A2: holds (29.971 ms per 1,000 rows, share 0.0025); rolled back, nothing left.
- Probe: 401 from the eval route (secret mismatch between the proxy's injected value and rag-med's RAG_EVAL_SECRET). rag-med values unchanged (hash equal), so `deployment restored: yes` written; lock still held until the probe is done.
- Left: the probe (needs the right x-rag-eval-secret for myrag-medical-eval.vercel.app), lock release, step 7 (A3 reads and the usage read), `10-import.json`, the closing lines, task 2's verdict (reader counts), task 2 part 3 cleanup, SUMMARY.
- 11:53Z step 7 A3 reads done (A3 holds: 200, p95 780.6 ms at 2,000 ids vs 538.1 ms at 100). Holding: probe (orchestrator: owner re-saving the x-rag-eval-secret network secret), then the usage read, step 7 actual, spend line, 10-import.json, `import recorded`, lock release.

## 2026-12-20 plan 08.1-10 complete
- Owner asked the session to read the residue itself; verdict not_trusted (missed 112 watermark lines); paragraph 75 + hand-off; test org emptied (12 versions, 224 chunks, 155 objects). Probe 200 after the owner's secret re-save; spend $0.04; lock released. SUMMARY written. Next: plan 08.1-11 (needs its own owner start sentences).
