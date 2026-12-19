# Code review: exec/10-14 (plan 10-14, legal organisation L)

- Head reviewed: `7fb50b75ed42316faccad5be14a7d6573d456a11`; merge base with main `2a31f3ac`; 9 files, +534 lines, records and arm configs only (no product code, no migration, no package).
- Review method: $0, no database, no live site, no deploy. Read the diff, the record, the operations and price files, the SUMMARY, `10-GATES.md` (V-14, V-15, G9-4, G9-7) and the task-3 verify of `10-14-PLAN.md`; ran the registered check helper locally on committed files only. Checker and gates not edited.

**Verdict: WARN.** BLOCK 0, WARN 3, INFO 6.

**Merges cleanly onto main `c5f54a3a`: yes** (`git merge --no-commit --no-ff` in a scratch worktree: no conflict, 9 files, then aborted).

## Checks that passed

- Secrets: no key, token, JWT, password value or connection string in the net diff or in any of the 40 branch commits after the merge of main (patterns: `eyJ…`, `sk-…`, `sk-or-`, `pa-…`, `sbp_…`, `-----BEGIN`, `password=`). The words "password reset" / "password grant" appear only as call descriptions ("value in memory only"). Arm processes carried the placeholder `proxy-injected`.
- No customer or legal corpus: no file under `eval/golden/private/` is tracked; the record carries counts, hashes and metrics only (no question, answer, chunk text, tenant key or document name). Run sheets, DEV file, probe items, tenant archive are named by private path and hash only. The project ref appears twice in the progress file; it is already in many files on main (`.claude/rules/supabase-access.md` and others).
- Tenant isolation: every write names organisation L only (W-14-2..W-14-8); read-backs show E 0/0/0/0 with no documents and R untouched (no identifiers on R, rows 64,244 before and after the ingest). G9-7 probes: from E 5 of 5 without a candidate or stage error, `iso-runs` and `sql-expect` ok.
- Records vs SUMMARY: OS-14-1 $1.30, OS-14-2 $0.73, OS-14-3 $1.47 (estimate $3.46, owner stop line $3.81); site arms 10-14 $2.20 of the $5.00 share (0.73 + 1.47); l6i 293/293 and the leader rerun 293/293; `identifier index: not kept`, `identifier filter: not run (index not kept)`; G9-2, G9-3, G9-7 PASS; 59,636 / 59,697 chunks with identifiers, 0 unindexed; DB 2,467 MB; "No activation was made" in the record and SUMMARY. All consistent.
- Arm files: `l6i` = leader env + `RAG_DOC_ATTRIBUTES=true`, `RAG_IDENTIFIER_INDEX=true`; `l6f` = l6i + `RAG_IDENTIFIER_FILTER=true`; same `overrides`. Both need `RAG_INGEST_PIPELINE=unified` and v2 per AGENTS.md, which they carry.
- `stop-answers --record site-l-index.md`: ok. `pushed`: fails only because the scratch worktree is detached (not a branch defect).

## Task-3 verify failures: format or real?

### `owner-go`: format only

`phase10_checks.py owner-go --all W-14 W-14-1` fails 16 times, every one "no line `<UTC time> report|write W-14-n`": the operations file writes these as table rows (`| 2026-… | report W-14-n | …`), not V-15's plain line form. To test the substance, I converted the 42 report/write rows mechanically into V-15 lines in a scratch copy (time cut to `YYYY-MM-DDTHH:MM`; an unknown minute `x` read as 9 for a report and 0 for a write, the unfavourable direction) and ran the unchanged checker against the committed record: **`ok owner-go`**. For W-14-1 through W-14-8, every report comes at or before its go, every go comes before its first write, and no write run is missing its go. The deviation was introduced by this plan (the table format dates from W-14-1), but it is a format defect only.

### `logged` and the "tenant data calls made by" line: real gap (evidence, not result)

See W2 and W3. These are not format problems. The registered evidence that the writing processes had the required switches (the `logged.sh` outputs `attributes-apply.txt` and `identifiers.txt`) does not exist. The writes were not made by the operator account through the admin routes or CLI.

## WARN

**W1. Decision 46 was recorded after the stopped plan had already continued (V-14 (D) order).** The three V-14 (D) stops were W-14-2 (2026-12-17T18:32, commit `3d7431e6`), W-14-6 (2026-12-18T10:41, `5101f0e7`) and W-14-7 (2026-12-18T13:58, `339de10f`). Each was followed by new write runs (W-14-3, W-14-4, W-14-5; W-14-7; W-14-8) under new owner gos. `decision 46 (10-14): (a) 2026-12-18T22:26` and the three `resumed after` lines were written only at 22:27 (`693ad058`, `5668f61b`), after OS-14-3's preflight refused to start. The lines are placed in the record at each stop's position, so a reader takes them to come before the continuations. No write was made without the owner's own go, so this is not an unauthorized write. Still, V-14 makes decision 46 the gate for continuing a stopped plan, and here it was given retroactively. All three answers are a single owner sentence adopting the session's recommendation ("你的建议是什么？按照你的建议执行。"), and the same sentence also allowed the placeholder service key. Suggest one record line stating that decision 46 (a) was given retroactively at 22:26 and covers W-14-3..W-14-8. The owner should confirm that reading.

**W2. `logged` evidence missing for the switch state of the writing processes.** The task-3 verify needs `logged.sh` captures that show `RAG_DOC_ATTRIBUTES=true`, `RAG_INGEST_PIPELINE=unified`, `RAG_IDENTIFIER_INDEX=true` and the multi-tenant mode. Instead, W-14-5..W-14-8 sent SQL run sheets built by the library in record mode, with those switches stated in prose. The W-14-5 sheet and the first sessions' private files are lost. The end state is supported independently: read-backs show 677/677 attribute values, 6 patterns, 0 unindexed chunks, and a 16-statement sample equal to the sheets. The switch proof itself cannot be recovered. This is a recorded deviation (SUMMARY deviation 6) that should be accepted by the owner explicitly, not passed as a format failure.

**W3. V-15 / G9-4 route deviation is substantive.** G9-4 says "only through the admin routes and report-first commands", and V-15 says writes are made with the operator account. From W-14-5 on, the writes went through the Management API as the database owner role. Only the patterns' `actor` is the operator account, the route's session and admin check was bypassed, and the record's "tenant data calls made by" line differs from the registered text. The owner accepted the route ("Use writer functions", relayed orchestrator acceptance). Tenant scoping rested on how the sheets were built (every statement names L's key) and on read-backs, not on `resolveAdminWorkspaceScope` at write time. Correctly disclosed. Note it in the phase verification as an accepted deviation, not a pass of G9-4 as written.

## INFO

- **I1.** The G9-3 table (task 2) reads overall n=203 (recall@10 L 0.9015). The arm table (OS-14-3, `phase_compare`) reads overall n=233 (off 0.8970) on the same 293-item DEV file. The record does not say why the answerable denominators differ (the 10-12 report basis versus `phase_compare`). One line of explanation would help later readers. The rerun-matches-task-2 claim (0.901 / 0.900 / 0.025) uses the n=203 basis.
- **I2.** G9-7 from L: "recall@10 0.875 on the 4 scored items" of 5 probes; one probe is unscored without a stated reason. G9-7 itself (E retrieves nothing, holds nothing) is unaffected.
- **I3.** Timestamp ordering. In `operations-10-14.md`, `report W-14-7 (revised)` at 10:4xZ is listed after the original at 10:5xZ, while the W-14-6 stop is at 10:38:57. The progress file says the W-14-6 stop was at 10:5xZ. These are cosmetic but make the order hard to audit.
- **I4.** W-14-6 statement 48 was resent with 49–52 after a 400 that was misread as a hang. This is a recorded V-15 deviation; the writer is idempotent and the read-back is clean.
- **I5.** The operator account's password was reset three times (values in memory only), so later write runs that need an operator sign-in (W-17-*, W-19-1) will need another owner-allowed reset. The cloud proxy also rewrites `Authorization` on the project host, so the admin routes cannot verify a user from these sessions (product/environment note already in the SUMMARY).
- **I6.** The product notes in the SUMMARY are valid trunk follow-ups. `rag_import_document_attributes` (60 s) and `rag_write_chunk_identifiers` (8 s role limit) time out on documents of about 3,300 chunks. `rag:identifiers` skips already-indexed documents after a pattern change, contrary to its AGENTS.md description ("also after identifier pattern changes").
