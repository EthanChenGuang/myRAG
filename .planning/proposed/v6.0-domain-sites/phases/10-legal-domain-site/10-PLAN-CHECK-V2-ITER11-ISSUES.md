# v2 plan check, targeted re-check after revision 10 (HEAD 2228ea3) — result
One Opus reader (`gsd-plan-checker`, read-only), scope plan 10-21 with the helper command `first-state`, rule G16-11 and the revision 10 note of `10-GATES.md`, and the OS-21 entries and Part 2 of `OWNER-STEPS.md`. Owner decision of 2026-11-29 (option 2): one revision for E10-1 only, then one reader on 10-21.

## Result: VERIFICATION PASSED — 0 blockers, 0 warnings, 0 info
- E10-1: closed. `deploy` and `restore` never touch a variable recorded as `unreadable` (10-21 lines 157 and 208); such a variable is recorded as `<NAME> unreadable <SHA-256 of its identity>` in both lists (lines 155 and 210) and `first-state --equals` compares the identities; of the names beginning with `RAG_` or `NEXT_PUBLIC_RAG_` only `RAG_SIDECAR_SECRET` may be `unreadable`, and the deployment mode may not; the task 3 verify runs the check again (line 218).
- The arm-by-arm statement was read in the code: the trace leaves out the `RAG_SIDECAR_` and `RAG_EVAL_` prefixes and secret-like names (`src/lib/rag-eval/trace.ts` lines 10 to 12); the sidecar clients need `RAG_SIDECAR_URL` (`ingest/wake.ts`, `ingest/invoice-client.ts`, `deps.ts`, `admin/provider-probes.ts`), which `deploy` removes; `ingest/callbacks/premium-continuation.ts` reads the secret alone and is a callback route, not the eval route.

## Paths walked (the helper run on the reader's own fixture records)
1. Unreadable `RAG_SIDECAR_SECRET`, same identity after the restore: passes.
2. Unreadable variable with another identity (removed, added again or edited): fails.
3. Unreadable variable missing after the restore: fails.
4. Readable in the first list, unreadable after the restore: fails (the case of E10-2, carried, loud).
5. Unreadable `RAG_RERANKER` under `--names`: fails; the plan stops before the first preflight with nothing deployed.
6. Unreadable `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE`: fails.
7. Bare `unreadable` without a hash: fails in both lists.
8. Unreadable variable outside the two prefixes with the same identity: passes, as it should (`deploy` never touches it).
9. Malformed line (a backtick inside, upper-case hex): fails.
10. A variable after the restore that the first recording does not hold: fails.
11. Ended by decision 46 (b) after an arm started: the task 3 verify still calls `owner-started OS-21-5` and `first-state --equals`; paths 2, 3 and 10 fail there too.
12. Decision 46 (a), the task run again: the recording is kept once an arm may have started; a second recording line or a later recording fails (revision 9, unchanged).
13. An unreadable variable changed after the recording: the verify fails on both answers to decision 46 and the session writes `plan 10-21 stopped: unreadable variable changed`. Loud; carried as row R10-3, described correctly.

## Regressions from revision 10: none found
No verify passes on a record it failed on before; the plan, the G16-11 sentence and the helper agree on the excluded names and the line form; every new stop line is in the artifact list of 10-21 and says what the session does next. No carried row was found wrongly described.

## Limit of this check
One reader, plan 10-21 only. The other 22 plan files are byte-identical to the state the last full read saw revised (full read: iteration 8 at 9539bf59; targeted reads after revisions 8 and 9).

## Totals: 0 blockers, 0 warnings, 0 info.
