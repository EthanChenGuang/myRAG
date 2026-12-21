# Plan 08.1-12: dictionary arm (medical site)

Executor session: session_01X342skBZAe9wzR9jvSque7, branch `exec/08.1-12` from `exec/08.1-11` 387a140c6. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med`. Counts, ids, hashes and dollars only; no dictionary entry or product name.

## Registration

registered before run
gates commit: c2f0bd7b7327f928a1b457c1ddb8dc2591ca06d9
gates file sha256: 99f495920c3c1690ea02f55707d9a9ca597939de842db6e15873529faa4f5857
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f
TERMS cap approved: $1.50 (2026-11-30)
T1: use: yes (2026-11-30)
licence rows checked: T1

## Task 1
listing source (prose): the private copy of plan 08.1-06 is not in this session's private directory, so the listing is downloaded again (step 1).

TERMS step 1 estimate: $0.00 (download; agency; items=1; certain; read-only; run=listing-download)
listing source: download (2026-12-21) sha256 ba950ead9b792588b2e258819bf1990e591a78998ebd5f85d5e58fa58e93af79
TERMS step 1 actual: $0.00
dictionary build: entries=554 variants=3329 dropped ambiguous=195 dropped long=32 batches=1
dictionary csv sha256: e43cb6d6ef1e86b9617795545e2bf6cb9c36cd66cc9e0f7cb9d243bb7eb01b62

- Build (prose): `eval-medical/phase-08.1/scripts/build_terms_csv.py` over the downloaded listing (159,938 rows) and the 1015 current documents (282 classification codes); the batch stays under `eval/golden/private/medical/tenant-data/terms/`.

gates commit: 4fa2d72e54398aec76c889dbe82793854e87726d
gates file sha256: 55d7b246836887f0350603e345c9e3848fe5fb13c68e8c560f621de860bbd138
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808
