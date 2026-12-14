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
