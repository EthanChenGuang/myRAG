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
- Run commit: the head of origin/main, which holds the cutoff (`4de96a1a3`) and both lexical latency fixes (`d5feb515`, `98c6400d`; `merge-base --is-ancestor` on an unshallowed clone). The project builds a preview only from a branch matching `SITE_PREVIEW_BRANCHES=owner-test/*`, so the owner pushes `706f1106` to an `owner-test/` branch and that build becomes the preview (the sheet's first owner step).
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
- Stale lexical rows: 0 (dictionary off; the predicate read directly, as plan 08.1-30 did); current ready rows without `lexical_tsv`: 0; without a vector: 0.

Answer subset: blocked. The private dev-320 file comes from the owner's archive (`FT081_ARCHIVE_SIGNED_URL`, part 1, as plan 08.1-30 restored it); on 2026-12-12 at 18:54Z its signed URL answered HTTP 400 `InvalidJWT` (expired). Nothing was read; the error body was deleted.
