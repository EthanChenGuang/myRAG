# Plan 08.1-30: the sequence, step 1, keyword search (medical site)

Executor session: session_01X342sisPyvkxYHEjd5Pw7U, branch `exec/08.1-30` from main `7bba6c78`. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med`. Counts, ids, hashes and dollars only.

## Registration

registered before run
gates commit: f694c327aa750b1f118217f548e5732d0b9e2dd0
gates file sha256: f96b50908ce02c54874590f9a74c36216be3d352e42e625ff6b08c5fb363ceee
SHA256SUMS sha256: 80a4c8b649e9da08688572ca718145763121c030eb1420a5d58a9da31dae5837
results: provisional (no reviewer)
search health rule: registered after three relayed observations
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)
test-split ledger lines added: 0

## Free reads (label LIVE-30)

The four free reads, each estimated before it ran and with its actual after it; their lines follow.

LIVE-30 step 1 estimate: $0.00 (read; ledger; items=0; certain; read-only; run=ledger-read)
LIVE-30 step 1 actual: $0.00
LIVE-30 step 2 estimate: $0.00 (read; vercel; items=0; certain; read-only; run=values-read)
LIVE-30 step 2 actual: $0.00
LIVE-30 step 3 estimate: $0.00 (read; supabase; items=0; certain; read-only; run=site-reads)
LIVE-30 step 3 actual: $0.00
LIVE-30 step 4 estimate: $0.00 (read; supabase; items=476; certain; read-only; run=private-restore)
LIVE-30 step 4 actual: $0.00

transition check: clear (2026-12-09T19:05Z)

Ledger `ops/orchestrator-briefs` @69bb1f38: the feature comparison of 2026-12-04 (session 2v58y) ended 18:47Z that day; no live check, red-team run or measured run on the medical deployment is open. Plan 08.1-28 is idle at an owner step and runs nothing against the site.

production deployment: id=dpl_EPHTKogQWbYkjzaBmprrjhbcpAcj commit=c5650a2e591f0af9aa6b612a058882aadb59115e
preview deployment: id=dpl_AB3GkKdkmd7Bf6EHW8VFsKRhDXqx commit=f694c327aa750b1f118217f548e5732d0b9e2dd0
retrieval code equal: no
production values read: 42 names sha256 5c60c29ec9e5de453068668ec7b577f226739ad6a8fd2adf39424585f81a710e
eval route: production=on preview=on
reference file matches production: no

- Retrieval code: between the two commits files differ under `supabase/migrations/` (among them 1045, 1046) and under `src/lib/rag/` (146 files in the compared paths). By the definition "Sequence vehicle" the preview must first be redeployed from production's commit (an owner step).
- The reference file: five keys of `configs/s1-ref-site.json` differ from production as it stands (unset keys read at their `src/lib/env.ts` default, all of which match):

| key | s1-ref-site.json | production today |
|-----|------------------|------------------|
| RAG_LEXICAL_SEARCH | false | true (comment: on again 2026-12-07, owner) |
| RAG_RERANKER | none | voyage |
| RAG_CONTEXT_TAGGING | false | true |
| RAG_INJECTION_CHECK | off | drop |
| RAG_SUPPORTED_LANGUAGES | it | it,en (owner 2026-12-08) |

  `RAG_CITATIONS` is stored as a sensitive variable on production, so its value cannot be read; its comment says it is on, as the file has it. Production today is the state of `s1-kw.json` plus the Voyage reranker plus English: keyword search, the subject of step 1, and a reranker, the subject of step 2, are both already on in production. By G30-3 the reference file is corrected by an amendment before any run and the three arm files follow it keeping their registered differences; with keyword search already in the reference, `s1-kw` and `s1-kw-only` keep no difference to read. That is a planning question for the owner (see "What follows"), not something this session decides.

eval tenant documents: current ready=1015
rows by profile: serving current=34436 variant current=0 not current=541 total=50604
pgvector version: 0.8.2
stale lexical rows: 0
ingestion jobs queued or running: 0

- Eval tenant `o:83d6f698-…` (the organisation in `RAG_EVAL_ALLOWED_SCOPES`). Serving profile `legacy`; the variant chunks counted by the debug record on 2026-12-04 (about 385k rows) are gone: 0 rows with status `variant` in any tenant. Total chunk rows, all tenants: 50,604 (461k on 2026-12-04).
- Stale count: `rag_lexical_stale_count` is service-role only (42501 on the read-only route), so its body's predicate was read directly with the dictionary off (`lexical_dict_version IS DISTINCT FROM NULL` on current, ready rows of the eval tenant): 0. Current ready rows without `lexical_tsv`: 0; without a vector: 0; lexical version 2 on all.


- Golden v1's runner file restored from the owner's archive of the private bucket (`FT081_ARCHIVE_SIGNED_URL`, part 1 of 6): `golden-v1.goldenitem.jsonl` sha256 `a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0`, the `golden_sha256` of every run of the tracer record `07-tracer.md`; 476 items (dev 320, test 156). Local only (git-ignored).
- The comparison pair of 2026-12-04: the orchestrator named no restorable run directories; the pair's files lived in session 2v58y's container and are not in the bucket listing. Nothing restored.

## The lexical latency fix (G30-11)

lexical latency record: status=resolved fix commit=d5feb515e
lexical latency fix on the preview's commit: yes
lexical latency fix on production's commit: yes
lexical latency migration: applied

- The debug record (`.planning/debug/medical-lexical-latency.md`, on trunk) names files and no commit; the fix commit is the one that added its first product file, `supabase/migrations/1026_medical_lexical_latency.sql` (`git log --diff-filter=A`: `d5feb515`). The later fix `98c6400d` (fix/medical-lexical-latency, 2026-12-04) is on trunk too. Test used: `git merge-base --is-ancestor` for both commits against both deployed commits (all four: ancestor).
- Migration, from read statements (yes/no, no body copied): index `idx_document_chunks_live_profile` exists and is valid (its predicate is now the one migration 1033 gave it); `hybrid_search_chunks` and `rag_bm25_search_chunks` both carry the plain live-profile test the migration adds. No hand-off is needed for the precondition.

## Population and sample

sequence population: items=320 answerable=266 no-answer=54 sha256 70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca
health sample: items=20 sha256 c69a7adbd3aafa75015fd210f11dcfb4f81cc41943e68b813d4785578b8753ab
scripts commit: a3da9c83bf13

Both files are git-ignored, each alone in `eval/golden/private/medical/seq/dev320/` and `…/sample20/`; the counts equal the selection population of `02-inventory.md`. The builder is `eval-medical/phase-08.1/scripts/s30_build_population.py` (committed on this branch, not on `ops/orchestrator-briefs`: the dispatcher's rule keeps this session on `exec/08.1-30`).

## Consume check (G30-2)

consume check 1: fails
consume check 2: fails
consume check 3: fails
consume check 4: fails
consume check 5: fails
consume check 6: fails
consume check 7: fails
S1 source: re-run
S1 readings: post-hoc

- 1, 2, 4, 5: the pair's `run.json`, `traces.jsonl` and `report.json` are not on disk and cannot be restored, so none of these can be shown.
- 3, 7: the ledger records search timeouts on the preview side (BM25 145 of 320, `ts_rank_cd` 10 of 87).
- 6: the preview side ran on `036062be`, which does not hold the fix (`d5feb515` is not its ancestor); and production's values then (keyword search off) differ from today's.
- Readings post-hoc: the ledger shows retrieval figures of the pair relayed on 2026-12-04 from 18:04Z (dense counts, later hit@10 0.902 to 0.489), while the planning of paragraphs 44 to 47 was still being committed (paragraph 47 at 19:10Z). Taken as post-hoc on that evidence; the dispatcher is asked to confirm.

## Owner checkpoint

Task 1 is done; task 2 (C-S1 to C-S4) waits for the owner's own words in this session. No run, no preview change and no redeploy has been made. Spend so far: $0.00.

## Open points before any paid step

1. Registration (R0-9): the check `registration` fails on this record because product paths differ between the gates commit `f694c327` and main `7bba6c78` (merge trains after 2026-12-05). A gates paragraph that names that product change, as paragraph 51 did for plan 08.1-27, is needed before any run; then this record's gates commit line follows it. Paragraph numbers 55 to 57 are already used on branch `exec/08.1-28-r` (plan 08.1-28, not merged), so the number is the dispatcher's to assign. Every other check of task 1 passes.
2. The reference no longer matches production (five keys above). Production already serves keyword search, the Voyage reranker, context tagging with injection drop, and English. By G30-3 the reference file is corrected by an amendment before any run, but the arms `s1-kw` and `s1-kw-only` would then keep no difference: step 1 as registered has nothing left to measure, and step 2 (rerankers) starts from a production that already reranks. The owner decides whether the sequence is re-planned on today's production before C-S1 is answered.
3. `retrieval code equal: no`: the preview (`f694c327`) must be redeployed from production's commit `c5650a2e` before any run (owner step, $0.00).
4. The dense leg was not read: no reference run exists yet (G30-5 reads it from `S1-REF.1`). The debug record's 2026-12-04 figures were taken on a table that has since lost about 410k rows.

## Re-plan of 2026-12-09 (gates paragraphs 58 and 59)

gates commit: 436e3baceddb1d6f7214ec4d7c0c82f1554467ea
gates file sha256: c2a4c6700db0af34c056df23b2ad26c684d1a39d96b910d2630e9fd473950bdb
SHA256SUMS sha256: c2ca808fd20fcfad426b7417d856f6781ca9a314be9cdac2894c2ac720a215ec
reference: production as deployed (s1-ref-site)
reference file sha256: 750945bfa3ba00febea3c2aef4fa609abea87bb5041839dab276ec1d2e8fb8b2
E1 evaluation use: allowed (2026-11-29)
open points 1 and 2 of 2026-12-09: answered by gates paragraphs 58 and 59

The corrected `s1-ref-site.json` carries the five production values read on 2026-12-09 (keyword search on, reranker `voyage`, context tagging on, injection check `drop`, languages `it,en`). Label `LIVE-30` registers six steps since paragraph 59: 1 to 4 as recorded above, 5 the run-day reads of task 3, 6 the usage read of task 3. Merged `plan/08.1-replan` @96826030 into this branch (no rebase).

## The owner's answers (task 2; gates paragraph 60)

sequence decided: go (2026-12-10)
KW cap approved: $1.00 (2026-12-10)
ship reading decided: provisional (2026-12-10)
preview changes started by: the owner (2026-12-10)
step 1 run decided: own run (2026-12-10)
gates commit: 2a6f02463b4340d855e95d607c5c6c72cdfaa76d
gates file sha256: d76831d98f8d2402168e6ea84b30a364888664ed31e8e254fcfcbf0f8e48b479
SHA256SUMS sha256: c2ca808fd20fcfad426b7417d856f6781ca9a314be9cdac2894c2ac720a215ec

Owner's words in this session, 2026-12-10 13:11Z: 「按现在线上配置做医疗站四步，只用 dev 题；批准上限：KW 1，RERANK 6，PCHUNK 6，VALID 3」. C-S2, C-S4 and step 1 at their registered defaults (no further words). Caps for plans 08.1-31 to 08.1-33 from the same words: RERANK $6.00, PCHUNK $6.00, VALID $3.00.

## Run-day reads (task 3)

LIVE-30 step 5 estimate: $0.00 (read; ledger+vercel+supabase; items=0; certain; read-only; run=run-day-reads)
run-day transition check: clear (2026-12-10T13:13Z)
run-day production: id=dpl_EPHTKogQWbYkjzaBmprrjhbcpAcj commit=c5650a2e591f0af9aa6b612a058882aadb59115e
run-day preview: id=dpl_AB3GkKdkmd7Bf6EHW8VFsKRhDXqx commit=f694c327aa750b1f118217f548e5732d0b9e2dd0
run-day reference check: match
run-day index: documents=1015 serving current=34436 variant current=0 total=50604 jobs=0
reranker key on the preview: set
LIVE-30 step 5 actual: $0.00

- The reference check reads every key of `s1-ref-site.json` against production's values (unchanged since 2026-12-09; unset keys at their `src/lib/env.ts` defaults): all 25 match.
- The preview's own values differ from production beyond the file's keys. The preview has `RAG_LEXICAL_SCORING=bm25` (preview only; production has none, so production scores the lexical leg with `ts_rank_cd`), and it has no `RAG_RERANKER`, which the state sets. The definition "Sequence vehicle" sets the file's keys and touches no other preview value, so the preview would score the lexical leg with BM25 while production does not. The redeploy is held until the owner decides how to handle `RAG_LEXICAL_SCORING` (see the message of this session).

## The owner's start (task 3)

KW owner start: 2026-12-10
KW step 1 estimate: $0.00 (deploy; vercel; items=1; certain; site change; run=preview-state)
KW step 2 estimate: $0.74 (runner; e1+e3+e4; items=340; certain; no site change; run=reference-run)

Owner's words in this session, 2026-12-10: 「开始读线上检索现状，上限 1」, then 「预览去掉 RAG_LEXICAL_SCORING，结束后恢复」 (the preview-only `RAG_LEXICAL_SCORING=bm25` is removed for state `s1-ref-site` and put back at the restore; a preview value of the state, no code change).

Status 2026-12-10T13:23Z: held. The first value change of the state was refused by Vercel, `402 resource_creation_blocked` ("Your Team exceeded our fair use limits and has been blocked"); a new deployment would be refused the same way. The one value already changed was put back (preview values equal to the recorded read; no redeploy). Nothing else was done; spend $0.00. The step resumes from the lock when the owner has resolved the Vercel block; the owner's start and words above stand.

## Preview state and probe (KW step 1, step 2 begun)

preview values recorded: 39 names sha256 f1de6db2bb6c1660c3607faf77b7f1c729b7a823e57b72f164522be1ea849958
run-day retrieval code equal: yes
S1-REF probe: effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble

- rag-med moved on 2026-12-10 to Vercel team `chenguangregisit-1979` (same project id, same production deployment, values carried over). Preview state `s1-ref-site`: `RAG_RERANKER=voyage` added for Preview; `RAG_LEXICAL_SCORING` set to `ts_rank_cd` (production's default) on the owner's word; preview `RAG_EVAL_SECRET` rotated and an automation bypass created on the owner's word. Preview deployment `dpl_8dyajx6BdRJThLVHogE3fVXono5A` (target preview) from `medical-site-release` at `c5650a2e`, production's commit, so the retrieval code is production's.
- Probe, 1 item of the sample: HTTP ok; every enabled stage `ok`; search counts dense 75 and lexical 75; reranker served (Voyage, 75 candidates); injection check mode `drop`, 8 checked, 0 flagged. Search stage 1515 ms on this first, cold request. Cost about $0.002.

## Sample of 20 (search health at the sample)

Sample health inputs (rewritten over the run below, as the plan says): requests 20, errors 0, timeouts 0, search p50 788 ms, p95 1172 ms.

- Sample: every request answered, every enabled stage `ok`; dense 75 of 75 on every request, lexical leg served on 20 of 20 (75 candidates each), reranker served on 20 of 20. The full run is started. Cost of the sample about $0.05.
- Owner's word in this session, 2026-12-10, while the sample ran: steps under $3 may be done without asking again ("像这种小于 $3 的花费，你可以自主进行，不用再问我了").

## The run (first attempt)

S1-REF.1 first attempt: items sent 300 of 320, traces 299, every trace with every enabled stage `ok`; the 300th request failed in the session's own HTTP client (`fetch failed`, no HTTP status), and the runner stopped before writing `run.json` and the report. By R0-7 the attempt is incomplete. On its 299 traces (report only, no reading): search p50 469 ms and p95 845 ms; dense 75 of 75 on every request; lexical leg served on 299 of 299; reranker served on 299 of 299; no timeout.
Spend so far, label KW: probe about $0.002, sample about $0.05, first attempt about $0.55 (Voyage rerank 10.6M tokens at $0.05 per million, plus embeddings): about $0.60 of the $1.00 cap. One complete repeat costs about $0.69 and would cross the cap; waiting for the owner's word on the cap.

KW cap approved: $1.50 (2026-12-10)

Owner's words in this session, 2026-12-10: 「KW 上限提到 1.5，重跑一次」. The first attempt's directory is kept as `eval/out/phase-08.1/S1-REF.1-attempt1` (private); the repeat writes `eval/out/phase-08.1/S1-REF.1`.

## The run (repeat) and the reading

S1-REF search health inputs: requests=320 errors=0 timeouts=0 search_p50=419 search_p95=751 at=runs
S1-REF.1 run: id=169df956-484a-49bb-bccc-a7fc0a0eb3e7 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=14a027b3513bd592be19e4027befd41dabb3b701ec1e327eb448d5dc8a87cfb7 effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S1-REF.1 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
search health S1-REF: pass
search stage budget S1-REF: outside (400 ms)
S1-REF.1 dense candidates: limit=75 median=75 p10=75 min=75 below_limit=0 of 320
dense leg: full
S1-REF.1 lexical candidates: limit=75 median=75 p10=75 min=75 zero=0 of 320
lexical leg served: 320 of 320
S1-REF.1 pool: recall_at_10=0.723 recall_at_pool=0.723 median_size=8 pool_diff=+0.000
lexical leg contribution: lexical_only=2 dense_only=37 both=161 neither=66 of 266
S1-REF.1 slice language:it: items=320 recall_at_10=0.723 mrr=0.588 false_refusal_rate=0.109
S1-REF.1 slice overall: items=320 recall_at_10=0.723 mrr=0.588 false_refusal_rate=0.109
production lexical leg: healthy
cutoff reading: indicated
KW outcome: read
sequence base after step 1: s1-ref-site
follows: step 2 opens on s1-ref-site (production as deployed)

- Every item of the dev population is Italian, so the Italian slice and the overall slice are the same 320 items. Other report figures (no baseline, a reading of one run): recall@5 0.697, correct refusal 0.648 on the 54 no-answer items, false answer 0.352, lexical-leg hit rate at 10 (report) 0.293, reranker skipped on 0 of 320.
- The search stage keeps its health budgets (p50 419 ms, p95 751 ms against 1000 and 2000) but its median is just above the stage's own 400 ms budget, which is report-only; that alone makes `cutoff reading: indicated` (plan 08.1-34 reads the cutoff).
- The pool line reads the candidate list as the trace keeps it: the 8 final candidates of an answered item (75 for a refused one), so `recall_at_pool` equals `recall_at_10` here; the 75+75 search pool itself is not in the trace. The contribution line counts, per answerable item, the legs of the best-ranked candidate that matches the gold evidence: the keyword leg alone found it on 2 items, both legs on 161, the vector leg alone on 37, none on 66.

## Restore, spend and closing

LIVE-30 step 6 estimate: $0.00 (read; usage+vercel; items=0; certain; read-only; run=usage-read)
LIVE-30 step 6 actual: $0.00
KW step 1 actual: $0.00
KW step 2 actual: $1.20
KW spend: $1.20
preview restored: yes
production values unchanged: yes
nothing activated: yes

- Restore: preview `RAG_LEXICAL_SCORING` back to `bm25`; preview `RAG_RERANKER`, which did not exist before, now reads `none` (the default, same behaviour; no env-delete tool is available, the owner may delete the entry); preview redeployed from the earlier preview deployment `dpl_AB3Gk…` (commit `f694c327`) as `dpl_8K2undnyLmLXVD2NCwhpuizqv7RN`; restore probe ok (reranker disabled, as before). The automation bypass is revoked (0 left). The preview `RAG_EVAL_SECRET` keeps its rotated value, held privately by this session (owner's word "预览评测密钥换新的").
- Spend, label KW: no provider usage page is reachable from this session, so the spend is computed from the traces: Voyage rerank 0.11M tokens (probes and sample), 10.62M (first attempt), 11.37M (repeat), about 22.1M tokens at $0.05 per million, about $1.11, plus query embeddings through the router, under $0.01, and a margin for unread usage: $1.20 of the $1.50 cap.
- Production values: no production entry was edited; production deployment `dpl_EPHTKogQ…` at `c5650a2e` throughout.
- The run directory `eval/out/phase-08.1/S1-REF.1` is local only (git-ignored); it is not uploaded to the private bucket because this session holds no write credential for it (D-46 upload row: not written). The orchestrator is asked to route the upload.

## Upload (2026-12-12)

- Run archive uploaded to the private bucket `eval-artifacts`, prefix `medical/phase-08.1/seq/s1/`: `slot1.bin` (tar.gz, sha256 60734f648ea5e701fb0c4df3660883670063274c93ee4ba104ec596e6b54ced6; contents S1-REF.1,S1-REF.1-attempt1  ) and `slot2.bin` (manifest: hash and directory list), through owner-issued signed upload URLs (HTTP 200 each). No text in git.

keyword step recorded
