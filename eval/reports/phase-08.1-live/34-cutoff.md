# Plan 08.1-34: the common-term cutoff of the lexical leg (medical site)

Executor session: session_01X342smrJLLnDS3LbJnYe12, branch `exec/08.1-34` from `exec/08.1-31` at `337e29ce`. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med`. Counts, ids, hashes and dollars only.

## Registration

registered before run
gates commit: c13b47f069c0fac249c724da81883adbe4f084ff
gates file sha256: 0b55bbdbe4701030dc7e260db8adeedf7c0b62426bfbef5cdba61cde4df45706
SHA256SUMS sha256: 97b004591d5a66d7f926f1f297cf1babfc9baffbaa2aeaaffa8c7a36bd9cd821
registration pushed: yes
results: provisional (no reviewer)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)
sequence population: items=320 answerable=266 no-answer=54 sha256 70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca
health sample: items=20 sha256 c69a7adbd3aafa75015fd210f11dcfb4f81cc41943e68b813d4785578b8753ab

## Free reads (label LIVE-34)

The first free read was not made by the session of tasks 1 to 3 (no hosted access then); it was made on 2026-12-12 at 18:52Z, after the naming of the trunk commits, with read statements only through the Management API (D-02), counts computed in SQL (no lexeme left the database).

LIVE-34 step 1 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=first-read)
LIVE-34 step 1 actual: $0.00
first read: statistics state=ready corpus_chunks=34434 above_010=131 above_020=44 above_030=23
first read hand-off: not needed

## Trunk commits named (task 3)

trunk commits named: 8 merge=e8ffc5e4a13375559db4ae5669de9111c7c90f18
gates commit: 631a890b091b0a17f7237ae3f2f4afffdda18d0b
gates file sha256: 16a0ea700d6729d7d0c758aea70fec4111cc5ae9452baa9d9c5fd1fcdef642a0

## Free reads of task 3

LIVE-34 step 2 estimate: $0.00 (read; ledger; items=0; certain; read-only; run=ledger-read)
LIVE-34 step 2 actual: $0.00
LIVE-34 step 3 estimate: $0.00 (read; vercel; items=0; certain; read-only; run=values-read)
LIVE-34 step 3 actual: $0.00
LIVE-34 step 4 estimate: $0.00 (read; supabase; items=0; certain; read-only; run=site-reads)
LIVE-34 step 4 actual: $0.00

transition check: clear (2026-12-12T18:52Z)

Ledger `ops/orchestrator-briefs` @171c672d: no measured run, probe or deployment lock is open on the medical site. Plan 08.1-32 waits on owner-run chunking commands (create and a dry run); task 4 makes the check again before its first probe.

production deployment: id=dpl_EPHTKogQWbYkjzaBmprrjhbcpAcj commit=c5650a2e591f0af9aa6b612a058882aadb59115e
preview deployment: id=dpl_7UVAnw2B8oywJSNVqSCPoTkNo9H3 commit=f694c327aa750b1f118217f548e5732d0b9e2dd0
production values read: 42 names sha256 e2a2589318a0356650f2f321accacd66b916ea2e0e973b9740acb90425eb59a0
eval route: preview=on
run commit: 706f11062fef2b12a2a546bd9df6bef211d3a772 (redeploy)
cutoff code on the run commit: yes
cutoff code on production's commit: no
lexical latency record: status=resolved fix commit=d5feb515e8a72df48427653b7191fad40bfd35a6
lexical latency fix on the run commit: yes
lexical latency migration: applied

- Production values: the 42 names of plan 08.1-30's read, with the same non-secret values (secrets read as `set`; private list `eval/out/phase-08.1/34-reads/production-values.txt`, git-ignored). Production sets no `RAG_LEXICAL_DF_CUTOFF*` and no `RAG_LEXICAL_SCORING` (so `ts_rank_cd`); its lexical search is on.
- Preview: the sequence's preview is `dpl_7UVAnw2B` on branch `owner-test/08.1-07-r2` at `f694c327`, which holds neither the cutoff nor main's later commits; the newer READY previews of the project are ledger builds of `ops/orchestrator-briefs`. Preview values hold `RAG_LEXICAL_SCORING=bm25` (left from step 2) and `RAG_RERANKER=none`, so they are not state `cut-ref` today; task 4 sets them.
- The commit to run is the head of origin/main; it holds the cutoff (`4de96a1a3`) and both lexical latency fixes (`d5feb515`, `98c6400d`; `merge-base --is-ancestor` on an unshallowed clone). The project builds a preview only from a branch matching `SITE_PREVIEW_BRANCHES=owner-test/*`, so the owner pushes `706f1106` to an `owner-test/` branch and that build becomes the preview (the sheet's first owner step).
- Migration 1026, from read statements: index `idx_document_chunks_live_profile` valid; both search functions carry the live-profile test.

lexical statistics: ready
common terms: corpus_chunks=34434 above_010=131 above_020=44 above_030=23
rows by profile: serving current=34436 variant current=0 not current=541 total=50604
variant purge in force: yes
lexical gather limit: unset
bm25 first pass limit: unset
stale lexical rows: 0
ingestion jobs queued or running: 0

- Eval tenant `o:83d6f698-…` (the medical organisation of `RAG_EVAL_ALLOWED_SCOPES`). Statistics state `ready`, 0 pending rows; N 34,434 against 34,436 current ready chunks (two chunks with no lexeme). Of the 44 lexemes above share 0.20, 37 are letters only (the cutoff's candidates). `total` counts every tenant, as plan 08.1-30 read it.
- Role settings: `authenticator`, `authenticated`, `anon` and `service_role` carry no `rag.*` setting; table `rag_runtime_settings` (migration 1044) does not exist on this database, so neither bound has a stored default either.
- Ingestion jobs: none `queued` or `running` (failed 190, skipped_duplicate 1438, ready 1533).
- The stale count is 0 (dictionary off; the predicate read directly, as plan 08.1-30 did); current ready rows without `lexical_tsv`: 0; without a vector: 0.

answer subset: items=80 answerable=64 no-answer=16 sha256 2e96b97418379ac49139a09760815d160c4afddfc1e88759282f09d21215add9

- Built on 2026-12-13 from the dev-320 file, which was restored from part 1 of the owner's archive through a fresh signed link the owner gave in this session (golden v1 sha256 `a6548201…`, as plan 08.1-30 read it; the dev file sha256 `70c6ae4c…` and the sample of 20 sha256 `c69a7adb…` equal the copied lines). Each kind ordered by the SHA-256 of `20261208:<item id>`, the first 64 answerable and the first 16 no-answer, written in that order, alone in `eval/golden/private/medical/seq/answer80/` (git-ignored). Nothing of the archive beyond the golden file was extracted; the download was deleted.

## Fixture proof (G34-4)

CUTOFF fixture off identity: pass
CUTOFF fixture wiring: pass prechunked_dropped=34 ingest_dropped=38 unavailable=0
fixture readings: wiring proof only (no verdict)
CUTOFF fixture report: sha256 06ece8f0b4c45e2eab1638139ad5c233aff5f22bd9b4a59205f9b6352f42e620

- Run on 2026-12-12 after the naming paragraph, on main `706f1106` (product paths equal to this branch's gates commit), with `configs/cutoff/fixture-comparison.json` of this branch; private output `eval/out/phase-08.1/34-fixture/` (git-ignored). The same numbers as the trunk-side run before the merge.
- Report only, requests with a drop of all requests: prechunked 66, 34, 34 of 571 at shares 0.10, 0.20, 0.30; ingest 75, 38, 32 of 719.

## Bench (G34-5), report only

bench corpus: sizes=35000,63000 queries=200 seed=20261208
bench B35-TSR-G0: off_p50=99.0 off_p95=115.9 on_p50=17.8 on_p95=24.8 off_hits=7161736 on_hits=859285 overlap10=0.001
bench B35-TSR-G50K: off_p50=133.8 off_p95=155.3 on_p50=29.3 on_p95=35.4 off_hits=7161736 on_hits=859285 overlap10=0.001
bench B35-BM25-G0: off_p50=463.4 off_p95=494.3 on_p50=128.1 on_p95=150.6 off_hits=7161736 on_hits=859285 overlap10=0.810
bench B35-BM25-G50K: off_p50=182.6 off_p95=203.1 on_p50=89.7 on_p95=97.2 off_hits=7161736 on_hits=859285 overlap10=0.810
bench B63-TSR-G0: off_p50=161.3 off_p95=185.9 on_p50=23.5 on_p95=36.2 off_hits=12891750 on_hits=1547002 overlap10=0.001
bench B63-TSR-G50K: off_p50=204.8 off_p95=218.8 on_p50=34.6 on_p95=48.9 off_hits=12891750 on_hits=1547002 overlap10=0.001
bench B63-BM25-G0: off_p50=793.2 off_p95=845.9 on_p50=177.2 on_p95=217.6 off_hits=12891750 on_hits=1547002 overlap10=0.800
bench B63-BM25-G50K: off_p50=322.4 off_p95=334.2 on_p50=105.0 on_p95=118.7 off_hits=12891750 on_hits=1547002 overlap10=0.800
bench reading: report only
bench record: sha256 9074568b213efe7e0ef7c10ea7145200a730da3d6e2dd4273bf40afbd7feab26

- Made on 2026-12-12 before the naming paragraph, on trunk commit `9ac4250d` (the code of `selectCommonTermDrops` and of both search functions equals main `706f1106`); the orchestrator accepted the order and the corpus mapping (`LETTERS=1`, digits to letters one to one, df shares unchanged) under its standing authority. Setup and the grid 0.10 and 0.30: `handoffs/08.1-34-checkpoint.md` and the private record `eval/out/phase-08.1/34-bench/bench-record.json`.

## Owner start (task 4)

CUTOFF cap approved: $5.00 (2026-12-12)
CUTOFF owner start: 2026-12-12

- The owner's words, typed in this executing session (session_01X342smrJLLnDS3LbJnYe12) on 2026-12-12, read at about 21:26Z: 「开始常见词截断对比，上限 5」. The report-only arms were not asked for (no 「截断再测 0.10 和 0.30」).
- No step of label `CUTOFF` has started: every run of the sequence sends the private dev-320 file, which is restored from the owner's archive (`FT081_ARCHIVE_SIGNED_URL`, part 1), and the six signed links of that archive expired on 2026-12-09 at 22:07Z (read from their own expiry claim; part 1 answered HTTP 400 `InvalidJWT` on 2026-12-12). The preview was not changed and the deployment lock was not taken, so nothing is held while the plan waits.

## Preview state (CUTOFF step 1)

CUTOFF step 1 estimate: $0.00 (deploy; vercel; items=4; certain; site change; run=preview-states)
preview values recorded: 41 names sha256 8804b3bfd99d8c8fb1a768bb7b7790493bb96de5c7b54a71f2eb5c88737cb773

- Transition check again on 2026-12-13 at 21:01Z: clear. Ledger `ops/orchestrator-briefs` @c3a45d9f: plan 08.1-32 is done (its preview restored to `dpl_8JEgw2fJ`, its bypass revoked), the dispatcher released this plan; free reads of the medical database: statistics ready with the same chunk count, no pending statistics rows, no variant rows, no ingestion job, no long query. The orchestrator says the owner may move the medical database from Medium to Small compute during the runs; the readings say so if it happens.
- The preview's 41 values (names, plain values, `set` for secrets; nothing decrypted) are in the private file `eval/out/phase-08.1/34-reads/preview-values.txt`. Two differ from state `cut-ref`: `RAG_LEXICAL_SCORING` (`bm25` on the preview) and `RAG_RERANKER` (`none`); the cutoff keys are absent, which is `off`.
- Vercel deployments of the team in the 24 hours before 21:03Z: 84 (Hobby limit 100).
- Preview deployment `dpl_8DiQS6Q8uSiWvQfMxqsentBh6aja` (target preview, branch `owner-test/08.1-34`) READY at 21:17Z from `706f11062fef2b12a2a546bd9df6bef211d3a772`, state `cut-ref`; the eval route answers 401 without the secret (on).

## Reference runs (CUTOFF step 2)

CUTOFF step 2 estimate: $2.12 (runner; e3+e4; items=981; certain; no site change; run=reference-runs)
preview commit at the first probe: 706f11062fef2b12a2a546bd9df6bef211d3a772

- CUT-REF probe, 2026-12-13 21:17Z, 1 item of the sample: HTTP 500 from the eval route, trace status `error`, reason `embed_failed`; the embed stage got HTTP 401 from the embeddings host (OpenRouter, `RAG_OPENAI_EMBEDDINGS_VIA=openrouter`); no search, rerank or generation ran, cost $0.00. The preview's `OPENROUTER_API_KEY` (Preview target, last changed 2026-12-07) is refused; production's own entry was changed later (2026-12-08). Only the owner can replace a secret value; the step waits with the lock held and the preview in state `cut-ref`.
- The owner replaced the preview's `OPENROUTER_API_KEY` (Preview entry changed at 21:34Z; production's entry unchanged); the preview was rebuilt from the same deployment as `dpl_Hmj5cTELctAyHtyuV5dZPQABNpTY` (`706f1106`, state `cut-ref`), READY at 23:22Z.

CUT-REF probe: effective_config_hash=12de30e0075bc854b4eb8edfb1d130236b5cda2ca755db917b20094e9c018593 stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble

- Probe, 1 item of the sample, 2026-12-13 23:23Z: HTTP ok; every enabled stage `ok`; search counts dense 75 and lexical 75; reranker served (Voyage, 75 candidates); injection check mode `drop`, 8 checked, 0 flagged. Search stage 4413 ms on this first, cold request after the build. Cost about $0.002. The session stops here for the owner (run sheet) before the sample of 20.

## Sample of 20 (search health at the sample)

Sample health inputs (rewritten over the runs below, as the plan says): requests 20, errors 0, timeouts 0, search p50 900 ms, p95 1413 ms.

- Owner's words in this session, 2026-12-13: 「跑 20 条样本」.
- Sample, 2026-12-13 about 23:40Z: every request answered, every enabled stage `ok`; dense 75 of 75 on every request, lexical leg served on 20 of 20, reranker served on 20 of 20 (702,490 rerank tokens), injection check 0 flagged. Search p50 900 ms and p95 1413 ms, inside the sample limits (1000 and 2000 ms). Cost of the sample about $0.04.
- Compute: the medical database reads `Small` (Management API, add-on `ci_small`) at the sample; plans 08.1-30 and 08.1-32 measured on `Medium`. Every run of this plan is on the same compute as its own reference runs, as long as it does not change during the plan; a change is noted where it happens.
- The session stops here for the owner (run sheet) before `CUT-REF.1` to `CUT-REF.3`.

## The reference runs

- Owner's words in this session, 2026-12-13: 「放行 CUT-REF.1–3，上限 $2.5」 (a limit of USD 2.50 for the three runs, inside the label's cap of USD 5.00). The three runs go one after another; the session stops before a run whose cost, at the measured cost of the run before it, would take the spend past USD 2.50.

CUT-REF.1 run: id=6722e33d-52ea-48f0-8f25-02e3a3a78088 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=018c62fab21d841516deae0cc1d69762b97e217c6acabcfbca5a0901994fb363 effective_config_hash=12de30e0075bc854b4eb8edfb1d130236b5cda2ca755db917b20094e9c018593 items=320 valid=yes
CUT-REF.1 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
CUT-REF.1 cutoff: requests=320 dropped=0 kept=0 unavailable=0 small_corpus=0 tokens_dropped=0
CUT-REF.2 run: id=42bb3172-b12e-479a-afde-88a17ddf44fa golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=018c62fab21d841516deae0cc1d69762b97e217c6acabcfbca5a0901994fb363 effective_config_hash=12de30e0075bc854b4eb8edfb1d130236b5cda2ca755db917b20094e9c018593 items=320 valid=yes
CUT-REF.2 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
CUT-REF.3 run: id=54288f4e-5651-432e-bc02-1c40d2183791 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=018c62fab21d841516deae0cc1d69762b97e217c6acabcfbca5a0901994fb363 effective_config_hash=12de30e0075bc854b4eb8edfb1d130236b5cda2ca755db917b20094e9c018593 items=320 valid=yes
CUT-REF.3 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
CUT-REF search health inputs: requests=960 errors=0 timeouts=0 search_p50=385 search_p95=731 at=runs
search health CUT-REF: pass
search stage budget CUT-REF: inside (400 ms)
CUT-REF baseline: sha256 5ac7da0fbc0affbad18e4aac815e95646c1bb1245f879ee94d81dcbaeaf4460c
CUT-REF run-to-run: differs
CUT-REF spread: recall_at_5=0.000000 recall_at_10=0.000000 mrr=0.000181 correct_refusal_rate=0.000000 false_refusal_rate=0.000000
CUT-REF items differing between runs: 36 of 320
CUT-REF stability: stable
CUT-REF latency spread: p50=53 p95=17
CUT-REF latency mean: p50=1052 p95=1480

- Runs 2026-12-13 23:42Z to 2026-12-14 00:04Z on `dpl_Hmj5cTEL…` (state `cut-ref`, `706f1106`), database on `Small` compute; each 320 of 320 traces, every enabled stage `ok`, dense 75 of 75 and lexical leg served on every request, reranker served on 960 of 960, no cutoff detail on any trace (the switch is off). Overall, identical across the three runs but MRR: recall@5 0.697, recall@10 0.723, MRR 0.587-0.588, correct refusal 0.648 (54 no-answer items), false refusal 0.109 (266 answerable).
- The baseline needed `--allow-spread`: MRR on `category:general` differs by at most 0.0004 between the three runs, as in plans 08.1-07 and 08.1-31. Private file `eval/out/phase-08.1/34-runs/cut-ref-baseline.json`.
- Measured cost: about $0.57 a run from Voyage's reported rerank tokens; step 2 about $1.75 with the probe and the sample, inside the owner's USD 2.50 for these runs.
- The search stage's latency limits for the arm, by the sequence's latency condition: p50 at most 1105 ms and p95 at most 2000 ms on the retrieval total.

CUTOFF step 2 actual: $1.75

## The arm (CUTOFF step 3)

- Owner's words in this session, 2026-12-14: 「放行 CUT-020，上限 $1」 (a limit of USD 1.00 for the arm's probe, sample and run, inside the label's cap).

CUTOFF step 3 estimate: $0.62 (runner; e3+e4; items=341; certain; no site change; run=arm-runs)
- Preview state `cut-020`: the four cutoff values added for Preview (`RAG_LEXICAL_DF_CUTOFF=on`, share `0.20`, keep `2`, minimum `1000`); preview rebuilt from the same deployment as `dpl_G41chobwoga94fKpzfmrDfndocHB` (`706f1106`), READY on 2026-12-14.

CUT-020 probe: effective_config_hash=740404ea92c7e3cd3509c1c08b44e0debf91b7663ac80646f1dc4061911e69cc stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble

- Probe, 1 item of the sample: HTTP ok; every enabled stage `ok`; search counts dense 75 and lexical 75; the search stage carries the cutoff detail `lexical_common_terms_dropped` (18 lexical tokens seen, 3 dropped); reranker served; the trace's settings show the four cutoff values. Search stage 1397 ms on the first request after the build. Cost about $0.002. The session stops here for the owner (run sheet) before the sample of 20.
- Owner's words in this session, 2026-12-14: 「跑 20 条样本，健康就直接跑全量」 (the sample, then the full run without a stop when the sample's search health passes).

## Sample and run of CUT-020

- Sample, 2026-12-14 11:10Z: 20 of 20 answered, every enabled stage `ok`, search p50 556 ms and p95 830 ms, the cutoff served on 20 of 20 (13 dropped, 7 kept, none unavailable or small corpus), about $0.04. Health passed, so the run followed without a stop (owner's words above).

CUT-020 run: id=242a81d4-c0d9-463e-984b-abf131051382 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=29f249de2f39aa4305bca270864d78c5f87ce7852c8807288531f5f45c012855 effective_config_hash=740404ea92c7e3cd3509c1c08b44e0debf91b7663ac80646f1dc4061911e69cc items=320 valid=yes
CUT-020 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
CUT-020 cutoff: requests=320 dropped=237 kept=83 unavailable=0 small_corpus=0 tokens_dropped=459
CUT-020 search health inputs: requests=320 errors=0 timeouts=0 search_p50=385 search_p95=642 at=runs
search health CUT-020: pass
CUT-020 vs CUT-REF recall_at_5: no difference shown diff=+0.002 ci=[-0.009, +0.013]
CUT-020 vs CUT-REF recall_at_10: no difference shown diff=+0.006 ci=[-0.006, +0.019]
CUT-020 vs CUT-REF mrr: no difference shown diff=+0.000 ci=[-0.010, +0.010]
CUT-020 vs CUT-REF correct_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
CUT-020 vs CUT-REF false_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
gated slices: 19 reported only: 0 (minimum 30 items)
CUT-020 gate inputs: worst_slice=+0.000 shown_worse=0 p50=1054 p95=1432 limit_p50=1105 limit_p95=2000
CUT-020 search latency: ref_p50=384 ref_p95=719 arm_p50=385 arm_p95=642

- Run 2026-12-14 11:10Z to 11:18Z on `dpl_G41chobw…` (state `cut-020`, `706f1106`), database on `Small` compute: 320 of 320 traces, every enabled stage `ok`, reranker served on 320 of 320; the cutoff dropped terms on 237 requests (459 terms in all) and kept every term on 83. Paired with the tool's seed 20261123 and 10,000 resamples against the CUT-REF baseline and `configs/noise.medical.json` (sha256 f0c466ee…, as registered): no metric moves on any of the 19 gated slices beyond the noise; recall@10 +0.006 overall. The arm is non-inferior (worst slice +0.000, nothing shown worse, retrieval total inside its limits).
- Search stage latency (the reading's own measure, nearest-rank on the traces; the reference is the mean over its three runs): p50 384 to 385 ms, p95 719 to 642 ms (-10.7%). The plan's search-latency rule (arm p95 at most 90% of the reference p95) holds, narrowly: 642 against a bound of 647.
- No answer reading has been made yet; eligibility needs it (steps 4 to 6).
- Measured cost of step 3: about $0.61 (probe $0.002, sample $0.04, run $0.57), inside the owner's USD 1.00 for the arm.

CUTOFF step 3 actual: $0.61

CUT-010: not run (owner decision)
CUT-030: not run (owner decision)

- The two report-only arms were not asked for (no 「截断再测 0.10 和 0.30」).

## The answer reading (CUTOFF steps 4 to 6)

- Owner's words in this session, 2026-12-14: 「放行答案探测，上限 $0.3」 (a limit of USD 0.30 for the cost probe).

CUTOFF step 4 estimate: $0.20 (runner; e3+e4; items=20; uncertain; no site change; run=answer-probe)

answer cost probe: items=20 generator=$0.26 judge=$0.40 per item=$0.0330
answer projection: $5.28

- Probe, 2026-12-14, on state `cut-020`: the first 16 answerable and the first 4 no-answer items of the answer subset with `--citations` (private scratch directory `eval/out/phase-08.1/34-runs/answer-probe`); 20 of 20 traces, every enabled stage `ok`; 12 answered, 8 refused (4 of 4 no-answer refused, 4 of 16 answerable refused), 36 citations, 0 invalid. The site's generator is `anthropic/claude-sonnet-4.5`; the judge is `openai/gpt-5-mini` (`eval/config/judge.json`), another family, so no exit 5. The judge first refused to start with no key under `OPENAI_API_KEY`, then failed on HTTP 401 from its embedding client (default host api.openai.com); it ran with `RAG_EVAL_OPENAI_VIA=openrouter` (the repository's switch for this case), exit 0, 12 items judged; report-only means faithfulness 1.000 (DeepEval) and 0.758 (Ragas), answer relevance 0.988 and 0.872, context recall 1.000.
- Cost. Judge: $0.40, the change of the OpenRouter key's usage counter across the judge run (an upper bound: another session on the same key would add to it). Generator: $0.26, estimated (the site's own key is not readable here): 12 answers, the trace's context tokens plus about 2,500 prompt tokens each, the answer length at 3.5 characters a token, at USD 3 and 15 a million tokens. Retrieval of the 20 items about $0.04. Step 4 in all about $0.70.
- The owner's limit for the probe was USD 0.30; the probe went over it by about $0.40. The judge's cost per item was unknown before the call (the plan's USD 0.20 was an assumption, A4), and the session made the one judge call without a stop in between.
- The projection, $0.033 a judged-and-answered item times 160, is $5.28. With the spend so far (about $3.06) it is above the label's cap line of USD 5.00, so by the registered rule the answer reading does not fit the cap; the record waits for the owner (a higher cap line, or the answer reading not run for the cap).

CUTOFF step 4 actual: $0.70

## Decision on the answer reading and the outcome

- Owner's words in this session, 2026-12-14, after the session's recommendation: 「按你的建议，停止答案读数并收尾」. The cap line stays USD 5.00; the projection does not fit it.
- Free check behind the recommendation (local, from the traces): on the 80 items of the answer subset, the passages the generator reads differ between `CUT-020` and each reference run on 18 items and are identical on 62; no item changes between answered and refused; the three reference runs give identical passages to each other.

answer reading: not run (cap)
CUT-020.A: not run (cap)
CUT-REF.A: not run (cap)
CUTOFF eligible: not read (no answer reading)
follows: the cutoff stays off

- Reading in plain words: on the medical site, behind Voyage `rerank-3`, the cutoff at share 0.20 leaves retrieval quality as it was (no metric moves on any gated slice) and shortens the search stage's p95 by 10.7% (719 to 642 ms) while its median stays the same; the retrieval total does not move. The registered rule needs an answer reading for `yes`, which the owner chose not to buy, so eligibility is not read. The cutoff stays off; nothing is activated.

## Restore, spend and closing

- `rag-med` moved on 2026-12-14 into the owner's team `chenguangregis-gmailcoms-projects` (dispatcher's message; the owner's approval given there); same project id, the values carried over under new ids; the first restore attempt in the old team was refused (403) and changed nothing.
- Preview values put back on 2026-12-14 at 13:44Z: `RAG_LEXICAL_SCORING=bm25`, `RAG_RERANKER=none`, `RAG_LEXICAL_DF_CUTOFF=off` (no delete tool is available; `off` is the default and reads nothing, so the three other cutoff values are inert; the owner may delete the four entries). The preview eval secret keeps its rotated value, held privately by this session. The preview was redeployed from its deployment before this plan (`dpl_8JEgw2fJ`, `f694c327`) as `dpl_9qZ961ANCncLnMjNqdn4gWWsQ5KU`, READY at 13:50Z; restore probe (1 item): every enabled stage `ok`, dense 75 and lexical 75, reranker disabled, scoring `bm25`, cutoff `off`, as before the plan. The automation bypass is revoked (none left).

preview restored: yes
CUTOFF step 1 actual: $0.00
CUT-REF probe hash equals S1-KW probe hash: no

- The two probe hashes differ (`12de30e0…` against `6306c9ca…`): the run commit is `706f1106`, not production's `c5650a2e`, and the preview's languages read `it,en` since 2026-12-08; the comparison is not needed by any reading here (every CUTOFF reading is against CUT-REF on the same commit).

LIVE-34 step 5 estimate: $0.00 (read; usage+vercel; items=0; certain; read-only; run=usage-read)
LIVE-34 step 5 actual: $0.00
CUTOFF spend: $3.06
production values unchanged: yes

- Production: `dpl_EPHTKogQWbYkjzaBmprrjhbcpAcj` at `c5650a2e` is still the ready production deployment; no production value was changed after 2026-12-08 (every production entry's last change is on or before that date; ids changed with the team move only). The OpenRouter key's usage counter read 29.61 at 13:52Z; it is shared with other sessions, so it is not this plan's spend. The spend is the sum of the measured step lines: step 2 $1.75, step 3 $0.61, step 4 $0.70 (the answer probe went over the owner's USD 0.30 for it by about $0.40, see above).

common-term cutoff recorded
nothing activated: yes
test-split ledger lines added: 0
hand-off written: handoffs/08.1-34-owner-desk.md
