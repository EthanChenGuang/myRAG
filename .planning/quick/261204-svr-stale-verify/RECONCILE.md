# Stale verify/* reports reconciled against main 20c6b1f8

Method: each report's open/high/gap item was checked on `origin/main` (git log grep/-S, current code). Per-report item tables: `reports/<branch>.md`. Clone was shallow, so some evidence cites files rather than introducing commits. Classes: FIXED / CODE_DEFECT / OWNER_LIVE. Counts are item rows (an item in both a VERIFICATION and a SECURITY report counts twice; "unverified" items are counted under CODE_DEFECT where the agent could not confirm, as noted).

Branches with 0 commits ahead of main (nothing to do): verify/04.4, verify/05.2.1, verify/06.2. `fix/uf1-direct-insert` (03.2 UF-1, 0991) is on main.

| branch | FIXED | CODE_DEFECT | OWNER_LIVE | report files copied into phase dir | keep |
|---|---|---|---|---|---|
| 03.1.1 | 10 | 1 | 7 | SECURITY, VERIFICATION | |
| 03.1.1-audits | 21 | 0 | 3 | none (names exist on main) | UI-REVIEW: main. VALIDATION: branch is `validated`, main is `draft` — branch better but update its EMB-10 row first; not copied (conflict), see `reports/03.1.1-audits.md` |
| 03.2 | 15 | 0 | 10 | SECURITY, VERIFICATION | |
| 03.2.1 | 9 | 1 | 10 | SECURITY, VERIFICATION | |
| 03.3 | 14 | 2 | 8 | SECURITY, VERIFICATION | |
| 04.1 | 18 | 0 | 6 | none | main (owner-signed, newer) |
| 04.1.1 | 9 | 1 | 6 | SECURITY, VERIFICATION | |
| 04.2 | 8 | 1 | 7 | SECURITY, VERIFICATION | |
| 04.3 | 21 | 8 | 4 | SECURITY, VERIFICATION | |
| 04.4-t42 | 10 | 2 | 16 | none | main (newer) |
| 05 | 1 | 0 | 8 | none | identical to main |
| 05.1 | 0 | 0 | 8 | none | identical to main |
| 05.1.1 | 14 | 1 | 3 | VERIFICATION only (SECURITY exists on main) | main SECURITY |
| 05.1.1-sec | 5 | 0 | 9 | none | identical to main SECURITY; better than 05.1.1 branch copy |
| 05.2 | 19 | 2 | 11 | SECURITY, VERIFICATION | |
| 05.2-audits | 11 | 0 | 8 | none | main (UI-REVIEW 21/24, VALIDATION compliant, UI-SPEC newer) |
| 05.3 | 19 | 8 | 14 | SECURITY, VERIFICATION | |
| 06 | 9 | 3 | 14 | none | identical to main (VERIFICATION content stale: gaps fixed later) |
| 06.1 | 12 | 0 | 12 | none | identical to main |
| 06.3 | 22 | 17 (13 unverified low deferrals) | 10 | none | identical to main |
| 07 | 10 | 1 | 20 | none | identical to main |
| ui-63-7-62 | 17 | 15 (5 unverified) | 3 | none | identical to main (scores stale) |
| **total** | **274** | **63** | **197** | 19 files | |

Copied files carry a stale-as-of banner; 05.1.1-VERIFICATION and the 05.2/05.3 ones are stale (re-verify on main rather than trust them).

## Still code defects (route)
See SUMMARY.md "Deferred" for the deduplicated list with routes.

## OWNER_LIVE (what the owner must do)
- 03.1.1: finish 03.1.1-15-LIVE (tasks 1, 3), re-run /gsd-secure-phase 03.1.1.
- 03.2: apply/record migrations 0991, 0937, 0821, 0822 live; 8 live items still not_done.
- 03.2.1: confirm BGE-M3 weights revision (or accept risk; T-04/T-11), push 0811 to production, live comparisons.
- 03.3: re-run gates on merged tree (local fixture run, no cost); `no_other_slice_drop` needs owner override or 03.3-26 real-item check.
- 04.1: live Cohere/Voyage probe, staging/voice/fresh-install/real-golden checks, decide the no-key rerank fallback (gate still fails).
- 04.1.1: apply 0980 on eval project; plan-15 and real colloquial-item gate.
- 04.2: live pool sweep, TTFT, apply 0851-0864 + grant probe (closes T-04.2-117); accept or replan the diversity gate failure (v2-diversity-mmr MRR 0.3344 < 0.3352); embed sources decision.
- 04.3: plan 54 live checks, operator setup before RAG_DOC_ACCESS_GROUPS=on, countersign 04.3 accepted risks.
- 04.4: live plan 04.4-15 (real-Postgres benchmark, real-set comparison, T-04.4-47..50); confirm spec amendment (T-04.4-41/44/57); `disable --all` stance; BM25-stats access-group side channel; scoring/DF flips; merge debug note from origin/debug/44-scanned.
- 05 / 05.1 / 05.1.1: live checks (Vectara, Langfuse, live RLS, nightly with Anthropic key; 05.1 staging; 05.1.1-23 and owner items O-1,O-2,O-3,O-6,O-7).
- 05.2: 05.2-40 live; owner decision: retire `isSpanishText` heuristic (route.ts:832,1612) or require languages configured.
- 05.3: owner steps H-1..H-10 (incl. branch protection, 403 for this integration).
- 06: 06-46 tasks, T-06-95/96/97.
- 06.1: 06.1-19 live checkpoints. 06.3: 06.3-25/26 live. 07: 07-32/33/50, test-split ledger count, null prices in price table, SECURITY sign-offs.
