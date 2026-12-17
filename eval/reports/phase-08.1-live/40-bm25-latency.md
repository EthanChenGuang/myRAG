# Phase 8.1 plan 08.1-40: the BM25 leg bounded back to the latency of ts_rank_cd (label BM25LAT, gates paragraph 68, section G40)

This record holds commit ids, hashes, counts, switch names, milliseconds and metrics only: no question, no answer, no corpus text, no lexeme, no tenant key, no prompt text and no secret value.

registered before run
gates commit: 6e430e78d5b80094d920f5eab462b444b6ed51c0
gates file sha256: 907ca8fd2a805f4d2c172034d145f621f976c694daf1419c68cf80193d0c1e7e
SHA256SUMS sha256: 1eb380e2612048521a562c4ec981460fbf3b0a484c47673fea6230d493b6444c
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018

baselines rebuilt: REBASE (amendment paragraph 64)
baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f

## Copied from the BM25ISO record (09-bm25iso.md), unchanged

V1b run: id=836aeb7f-1357-4e3c-95c2-422ea3091ad1 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=0c37548323514de826492d65aea5d9db345ed3b348d2d57270c408e79e658dba effective_config_hash=37eef1396b84c39876372eee0286fa6931c84ead1d073c32b3415f1594fa7c39 items=476 valid=yes
V1b vs REF-B recall_at_10: shown better
V1b reading: recall@10 0.757, correct refusal 0.648, false refusal 0.109, retrieval p50 / p95 1731 / 2923 ms, search stage p50 / p95 988 / 2082 ms
REF-B reading (3 runs): search stage p50 348 to 406 ms, p95 640 to 761 ms; retrieval p50 1105 to 1146 ms, p95 1568 to 1810 ms

## Registration (task 1)

Candidates in order (G40-1): A bm25_fp_cap, A2 bm25_fp_2000, B bm25_unset_cut020, A+B bm25_fp_cap_cut020. Numbers: configs/bm25lat/decision.json. Arms: configs/v1c-bm25-bounded.json (V1b but for its name), configs/v1c-bm25-cut020.json.
BM25LAT cap proposed: $1.00 (estimate $0.82; the approved cap line is written only from the owner's words)

read script local run: pass (S1 1 row, S3 24 rows, S4 and S5 one plan each, ROLLBACK, 0 errors; local bench, 35000 synthetic chunks; details and indicative timings in operations-08.1-40.md)
read script transaction: one, ended by ROLLBACK, no COMMIT; only write the temporary table of hybrid_search_chunks; read only from S3 on (G40-7)

test-split ledger lines added: 0

registration pushed: yes (origin/exec/08.1-40 at 741ad40806e4cd1e7e8665d55c58e19216a72f84, gates commit 6e430e78d5b80094d920f5eab462b444b6ed51c0, 2026-12-14)

## Owner-desk read (task 2)

The owner ran `configs/bm25lat/owner-desk-read.sql` once on project fsgaeysipkukqoocgzbx with psql through the session pooler on 2026-12-14; it completed and ended with ROLLBACK. Output relayed by the orchestrator; connection details removed. Numbers and marker names only.

### S1 state

| field | value |
|---|---|
| bm25 markers | bm25-first-pass-bounded, lexical-gather-bounded, live-profile-filter |
| hybrid markers | lexical-gather-bounded, live-profile-filter |
| rag_bm25_search_chunks proconfig | search_path only (no statement_timeout) |
| rag_runtime_settings table | absent |
| role settings rag.* | 0 |
| lexical indexes | idx_document_chunks_live_profile, idx_document_chunks_lexical_tsv |
| chunks heap / toast | 1081 MB / 5888 MB |
| shared_buffers / work_mem / effective_cache_size | 512MB / 5MB / 1536MB |
| jit / parallel per gather / server | off / 1 / 17.12 |

bodies present: 1036 yes, 1043 yes, 1044 no, 1046 no, 1045 index no
first pass today: unbounded

### S3 cells (median of five timed calls after one warm-up, ms; tenant chunks 34434)

| set | variant | tokens | matches | median | min | max | rows | same_as_bm25_unset | same_as_ts |
|---|---|---|---|---|---|---|---|---|---|
| M | 1_ts_rank_cd | 6 | 3845 | 43.9 | 43.3 | 45.1 | 75 | 0 | 75 |
| M | 2_bm25_unset | 6 | 3845 | 172.2 | 170.1 | 187.3 | 75 | 75 | 37 |
| M | 3_bm25_fp_cap | 6 | 3845 | 87.2 | 87.2 | 87.9 | 75 | 58 | 40 |
| M | 4_bm25_fp_2000 | 6 | 3845 | 140.5 | 140.0 | 142.5 | 75 | 75 | 37 |
| M | 5_bm25_fp_cap_cand100 | 6 | 3845 | 40.8 | 40.6 | 41.8 | 75 | 31 | 5 |
| M | 6_bm25_unset_cut020 | 6 | 3845 | 169.8 | 168.8 | 169.9 | 75 | 75 | 37 |
| M | 7_bm25_fp_cap_cut020 | 6 | 3845 | 87.2 | 86.9 | 93.5 | 75 | 58 | 40 |
| M | 8_ts_rank_cd_cut020 | 6 | 3845 | 43.0 | 42.6 | 43.5 | 75 | 37 | 75 |
| R | 1_ts_rank_cd | 6 | 140 | 12.9 | 12.6 | 13.2 | 75 | 0 | 75 |
| R | 2_bm25_unset | 6 | 140 | 28.4 | 28.1 | 28.6 | 75 | 75 | 55 |
| R | 3_bm25_fp_cap | 6 | 140 | 24.5 | 24.3 | 24.5 | 75 | 75 | 55 |
| R | 4_bm25_fp_2000 | 6 | 140 | 29.0 | 28.6 | 29.3 | 75 | 75 | 55 |
| R | 5_bm25_fp_cap_cand100 | 6 | 140 | 19.5 | 19.4 | 19.8 | 75 | 66 | 48 |
| R | 6_bm25_unset_cut020 | 6 | 140 | 28.1 | 28.1 | 28.3 | 75 | 75 | 55 |
| R | 7_bm25_fp_cap_cut020 | 6 | 140 | 24.3 | 24.2 | 24.6 | 75 | 75 | 55 |
| R | 8_ts_rank_cd_cut020 | 6 | 140 | 13.0 | 12.4 | 13.1 | 75 | 55 | 75 |
| W | 1_ts_rank_cd | 6 | 19226 | 151.0 | 149.3 | 154.8 | 75 | 0 | 75 |
| W | 2_bm25_unset | 6 | 19226 | 580.9 | 574.6 | 589.5 | 75 | 75 | 42 |
| W | 3_bm25_fp_cap | 6 | 19226 | 185.3 | 184.6 | 187.9 | 75 | 64 | 42 |
| W | 4_bm25_fp_2000 | 6 | 19226 | 246.5 | 244.8 | 250.0 | 75 | 75 | 42 |
| W | 5_bm25_fp_cap_cand100 | 6 | 19226 | 134.6 | 132.7 | 137.9 | 75 | 26 | 11 |
| W | 6_bm25_unset_cut020 | 5 | 19226 | 341.5 | 338.7 | 342.4 | 75 | 57 | 44 |
| W | 7_bm25_fp_cap_cut020 | 5 | 19226 | 136.3 | 135.7 | 139.2 | 75 | 56 | 35 |
| W | 8_ts_rank_cd_cut020 | 5 | 19226 | 92.9 | 91.9 | 93.4 | 75 | 37 | 46 |

### S4, S5 (set W, lexical work only)

S4 unbounded: shared hit=438974 shared read=0 execution=577.720 ms
S5 bounded: shared hit=66932 shared read=0 execution=183.093 ms

## Choice (G40-2, G40-3)

Limits: W at most 2.0 x 151.0 = 302.0 ms and at most 0.5 x 580.9 = 290.45 ms; M at most 2.0 x 43.9 = 87.8 ms.

| candidate | W / ts | W / bm25_unset | M / ts | qualifies |
|---|---|---|---|---|
| A (3_bm25_fp_cap) | 1.227 | 0.319 | 1.986 | yes |
| A2 (4_bm25_fp_2000) | 1.632 | 0.424 | 3.200 | no (M) |
| B (6_bm25_unset_cut020) | 2.262 | 0.588 | 3.868 | no (W, M) |
| A+B (7_bm25_fp_cap_cut020) | 0.903 | 0.235 | 1.986 | yes |

BM25LAT chosen: A (W/ts 1.227, W/unset 0.319, M/ts 1.986; first qualifying candidate in the order of G40-1; margin on M 0.6 ms)

Diagnosis 1 holds: no row and no role setting, the first pass is unbounded today. Causes read: the unbounded first pass is 395.6 ms of 580.9 on W (2_bm25_unset minus 3_bm25_fp_cap) and 85.0 ms of 172.2 on M; the scoring pass (3_bm25_fp_cap minus 5_bm25_fp_cap_cand100) is 50.7 ms on W, 27.4% of 3_bm25_fp_cap, below the 40% threshold of proposal E; the fixed cost (set R) is 11.6 to 16.1 ms above ts_rank_cd. Proposal C is not read by this script's numbers (no gather-only cell) and stays unproposed; D is never proposed by this read.

Reading against the live latency: every cell was a buffer hit (shared read 0), warmed by its own warm-up call, and ran alone. In-database time for W unbounded (581 ms) is far below V1b's live search stage (988 ms p50, 2082 ms p95). The rest is outside these cells: cache misses under traffic (TOAST 5888 MB against shared_buffers 512 MB; the unbounded pass touches 438974 buffers against 66932 bounded, 6.6 times as many), the dense call that runs at the same time, the PostgREST round trip, and real questions whose tokens and match counts differ from the frequency-picked sets. For the Preview run this means: the bound removes the largest in-database cost and most of the buffer traffic that competes for the cache, so its live saving can exceed the warm 396 ms, but the part of the live gap outside the lexical call is not touched by A. Whether the search stage meets G40-5 (e), p50 at most 528 ms and p95 at most 989 ms, is decided only by the paired run; these cells are no estimate of it.

## Owner-desk hand-off for candidate A (not done: every step is the owner's)

1. Migrations missing on medical, in order, files as on main: `supabase/migrations/1044_lexical_gather_default.sql`, then `supabase/migrations/1046_search_rpc_statement_timeout.sql` (1036 and 1043 are present). 1044 adds the table and the fallback lines and changes no result while no row exists. 1046 puts `statement_timeout = '15s'` on every search RPC, including the `hybrid_search_chunks` production serves: a production search running longer than 15 s is then cancelled and answered "knowledge base temporarily unavailable" rather than waited for.
2. The row: `INSERT INTO public.rag_runtime_settings (key, value) VALUES ('bm25_first_pass_limit', '1') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();`
3. Check: `SELECT key, value FROM public.rag_runtime_settings;` shows exactly that row.
4. Off switch: `DELETE FROM public.rag_runtime_settings WHERE key = 'bm25_first_pass_limit';` (the next call runs the unbounded text again). The migrations can stay.
5. Production serves `ts_rank_cd` and does not read the row; the row applies to every tenant of the database and to every deployment that sets `bm25` there (the Preview).

## Owner start (task 3)

The owner typed 「批准 08.1-40 BM25LAT，候选 A，上限 $1.00，2026-12-14 开始；接受 1046 的 15 秒超时；1044、1046 已执行，bm25_first_pass_limit=1 的行已写入」 in this executing session on 2026-12-14.

BM25LAT cap approved: $1.00 (2026-12-14)
BM25LAT owner start: 2026-12-14
owner applied: 1044, 1046, row bm25_first_pass_limit=1 (owner's words above; checked by the free reads below)
1046 statement timeout accepted by the owner: yes (15 s on every search RPC, production included)

## Free reads (label LIVE-40, 2026-12-14 22:13Z, read only, Management API)

LIVE-40 compute: ci_small (Small; the BM25ISO day read Small, 34-cutoff.md, 2026-12-14 11:10Z)
LIVE-40 row: bm25_first_pass_limit=1 (one row in rag_runtime_settings)
LIVE-40 bodies: rag_bm25_search_chunks rs-fallback:first-pass yes, rs-fallback:gather yes, statement_timeout 15s; hybrid_search_chunks rs-fallback:gather yes, statement_timeout 15s
LIVE-40 lexical statistics: ready, pending 0
LIVE-40 long queries (active over 60 s): 0

## Run (preview dpl_DAK3Bz5fquqcMpAx9jyLRwoUMCBD of f694c327, branch owner-test/08.1-09-rebase, branch-scoped values of configs/v1c-bm25-bounded.json, 2026-12-16)

Deviation, recorded: the preview `RAG_EVAL_SECRET` of this branch was rotated to a session-held value on the owner's approval typed in this session (2026-12-16); the run sent the header from that private value. The entry is listed for the owner's cleanup.

V1c probe: effective_config_hash=37eef1396b84c39876372eee0286fa6931c84ead1d073c32b3415f1594fa7c39 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
G40-4: probe hash equals V1b's: yes; compute ci_small, as on the BM25ISO day: yes; row bm25_first_pass_limit=1 read before the probe (LIVE-40) and after the run (2026-12-16): yes
V1c run: id=b1a83c79-8c3c-4fe4-bc88-86b642ea9643 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=ae4a7dfeddaede190bc0cceeffd697267330b862303df29558593338e7f4a4f7 effective_config_hash=37eef1396b84c39876372eee0286fa6931c84ead1d073c32b3415f1594fa7c39 items=476 valid=yes
V1c search detail: lexical_scoring_bm25 on 476 of 476 requests; lexical_bm25_failed 0; lexical_stats_unavailable 0; rerank Voyage on 476
V1c injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

V1c vs REF-B recall_at_10: shown better
V1c vs REF-A recall_at_10: shown better

## Reading (task 4)

Paired against the rebuilt baselines of paragraph 64, seed 20261123, 10000 resamples, `configs/noise.medical.json`; 266 answerable and 54 no-answer items.

| Arm | recall@5 | recall@10 | MRR | correct refusal | false refusal | retrieval p50 / p95 ms | search stage p50 / p95 ms | rerank stage p50 / p95 ms |
|---|---|---|---|---|---|---|---|---|
| Reference B, rebuilt (3 runs) | 0.697 | 0.723 | 0.588 | 0.648 | 0.109 | 1105 to 1146 / 1568 to 1810 | 348 to 406 / 640 to 761 | 331 to 338 / 727 to 732 |
| Arm V1b (BM25 only, unbounded first pass) | 0.724 | 0.757 | 0.609 | 0.648 | 0.109 | 1731 / 2923 | 988 / 2082 | 329 / 722 |
| Arm V1c (V1b with the row bm25_first_pass_limit=1) | 0.724 | 0.757 | 0.609 | 0.648 | 0.109 | 1122 / 1637 | 399 / 712 | 316 / 728 |

Paired differences of V1c against REF-B: recall@5 +0.027 [+0.008, +0.048], recall@10 +0.034 [+0.015, +0.055], MRR +0.022 [+0.005, +0.041], correct refusal +0.000, false refusal +0.000. Against REF-A: recall@10 +0.137 [+0.086, +0.188].

G40-5: (a) recall@10 vs REF-B shown better: pass; (b) recall@10 0.757 >= 0.747: pass; (c) paired against V1b: not at hand (V1b's run directory is not in this container; the aggregate metrics equal V1b's to three decimals); (d) correct refusal 0.648 and false refusal 0.109 equal V1b's: pass; (e) search stage p50 399 <= 528 and p95 712 <= 989: pass; (f) retrieval p95 1637 <= 2000: pass. Retrieval p50 1122 ms, inside REF-B's 1105 to 1146 (report only).

BM25LAT eligible: yes
follows: the bound removes the added BM25 latency (search stage p50 988 -> 399 ms, p95 2082 -> 712 ms, back inside REF-B's range) with V1b's recall gain unchanged; G40-6: nothing changes in production; turning BM25 with the row on for production is the owner's decision through the ship check.

## Restore and spend

Restore: the 5 branch-scoped entries are back at the general Preview values; the branch was redeployed (dpl_2YzSs44PDT8K49h9zBD1XacJW43H) and the restore probe served those values (reranker disabled). The BM25LAT bypass is revoked (none left). General Preview and Production entries were not changed by this label. The row bm25_first_pass_limit=1 stays on medical (production serves ts_rank_cd and does not read it) until the owner says otherwise. Left for the owner: the branch's RAG_EVAL_SECRET entry holds a session-held value (rotated on the owner's approval); delete or re-set it.

deployment restored: yes

BM25LAT spend: $0.81 (upper bound USD 0.8088: 478 embedded queries USD 0.0003, 477 Voyage-reranked queries USD 0.8085; cap $1.00)

## Off switch (task 4, step 3)

off switch exercised: yes (584.1 ms; 2026-12-17 owner desk, row deleted, `2_bm25_unset` W 584.5 ms, with no row and no session setting W 584.1 ms, 75 of 75 rows equal; record .planning/handoff/owner-desk-2026-12-17.md). The off switch is `DELETE FROM public.rag_runtime_settings WHERE key = 'bm25_first_pass_limit';`, then the cell `bm25_unset` of `configs/bm25lat/owner-desk-read.sql` again. It is a database write, so it is the owner's; this session wrote no database row. The record gets `off switch exercised: yes (<ms>)` when the owner runs it, or `off switch kept by owner decision`.
