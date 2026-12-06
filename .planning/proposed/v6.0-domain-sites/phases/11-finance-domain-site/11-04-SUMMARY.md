---
phase: 11-finance-domain-site
plan: 04
status: complete
completed: 2026-12-04
---

# 11-04 SUMMARY: finance database, release, address, accounts, smoke

Branch `exec/11-04` (base 2fcbc29e; merges: exec/11-01 655370af, plan/phase-11-finance 1425ba3b for Amendment 1). Records: `eval/reports/phase-11-live/site.md`, `eval/reports/phase-11-live/operations.md`.

## Gates run
- Task 1 verify: ok. Schema commit 036062be6bbbf8c6f58f8753f9850c65e8b3e78c (origin/main). 237 listed, 156 not folded. first-apply calls 158 (all 200), re-apply calls 157 (all 201), re-apply errors 0; registered `migrations`: 158 applied, 158 `finance_*`. Owner word for the migration typed in this session: `apply finance schema` (18:17Z).
- Task 2 verify: ok. Catalog: rag_functions 587, rag_functions_without_empty_search_path 0, public_tables 123, public_tables_without_rls 0, vector_schema public, private_buckets 2 (`eval-artifacts` created private). client-executable functions 16, unexpected 0. Anon probes refused 6 of 6 (401/42501).
- Task 3 verify: ok. Variables set (13 plain, Production and Preview): NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE, NEXT_PUBLIC_SITE_URL, RAG_SUPPORTED_LANGUAGES, RAG_PRIMARY_LANGUAGE (en, decision 3), RAG_PIPELINE, RAG_INGEST_PIPELINE, RAG_INGEST_ASYNC, RAG_PARSER_ALLOW_CLOUD, RAG_BEHAVIOR_MODE, RAG_SEMANTIC_CACHE, RAG_OPENAI_EMBEDDINGS_VIA, OPENAI_BASE_URL, OPENAI_EMBEDDING_MODEL; owner keys OPENROUTER_API_KEY and OPENAI_API_KEY (Sensitive, step O-6 `keys set`); env-names 21 names ok, no `absent` name. deploy commit = schema commit. `vercel.json` ignoreCommand at the deploy commit: script keyed on SITE_RELEASE_BRANCH. OS-04-1: owner linked the repo and set the production branch, typed `release finance` (18:29Z); preflight ok; 0 deployments after the link. Deployment dpl_GmbtW5quyQFqKeeo4ZBnUdPDziSE: READY, production, finance-site-release@036062be, dub1, aliases rag-fin.vercel.app (+2 team aliases); the only deployment of rag-fin.
- Task 4 verify (final verify of the plan): ok. Address rag-fin.laoxiang.app verified (200). W-04-1 (go 18:37Z): Site URL https://rag-fin.laoxiang.app, redirect URLs rag-fin.laoxiang.app/** and rag-fin.vercel.app/**; auth URLs verified. Owner signed up (one match by prefix). W-04-2 (go 18:45Z): operator account, 2 admin rows, organisations R, L, E, 6 memberships; operator-account 1/1/0, site-tenants 3/3/1; owner-go W-04-1 W-04-2 ok. OS-04-2 under Amendment 1 (21:00Z): zh and it strict refusal in the question language, en and out of domain shipped English text; admin pages confirmed; owner `smoke done` (23:09Z); site smoke passed.
- Checkpoints: O-6 keys set; O-7 + OS-04-1 release finance; O-8 done by the session at the owner's word; O-9 go W-04-1; O-10 signed up; O-11 go W-04-2; O-12/OS-04-2 smoke run by the session at the owner's request, accepted with `smoke done`.

## Not run
- `npx tsc` and `npm run typecheck:new`: no code changed (records, plan files and ops scripts only).

## Scratch packages
None. Scripts (standard library / Node built-ins only): `eval-finance/apply_schema.py`, `eval-finance/anon_probes.py`, `eval-finance/bucket_copy.py` on `ops/orchestrator-briefs`; the W-04-2 and smoke scripts stayed in the session scratch directory (they hold no secret; keys and the operator password were held in process only).

## Deviations
1. Migration step gated on the owner's own word in this session (`apply finance schema`), per the executor brief; the plan itself needs none.
2. The release push was a zero-commit fast-forward (placeholder of 11-01 already = deploy commit) and started no build; the production build was started by `POST /v13/deployments` (git source finance-site-release@036062be) after the owner's word, preflight and linked read.
3. The orchestrator held only `finance-site-release` and main merge trains during the release, not every push (its reasoning: previews off and the ignore script).
4. O-8: the session attached the domain at the owner's word ("你来帮我做这件事儿，我给你所有授权"); laoxiang.app is on Vercel DNS, no record needed.
5. OS-04-2: the session ran the smoke as the operator account at the owner's request (V-13), through `POST /api/chat` (the headless browser could not load the site through the container proxy). First run interrupted by the owner (sign-in and admin checks only).
6. GS-10 stopped the plan (zh and it answered the strict refusal localized). Owner decision 16 (a) typed in this session; the gate was revised as Amendment 1 on the plan branch (1425ba3b, merged); this session's interim revision a9a2f13f is superseded. Smoke re-run after a new preflight.
7. The owner's address was removed from README.md and operations.md (commit 2b72bf94) at the orchestrator's request; it remains in older commits' history.

## Open owner items
- Rotation of the service role key (from 11-01).
- The owner's address in older commit history of exec/11-01 and exec/11-04 (no rewrite done).
- The operator account must be removed by the Phase 8 go-live checklist; rag-fin.laoxiang.app is re-pointed to the clean production deployment there.

## For plans 11-05 and 11-06
- Organisations by role: R reference index, L finance index (takes every rebuild and all tenant data in later waves), E isolation check (empty for good); all collaborative; the owner is owner member, the operator account admin member of each. Plain ids: `eval/golden/private/finance/site/organisations.json`, the bucket archive below, and the orchestrator ledger (sent 18:46Z). Hash prefixes are in site.md.
- Operator account: by role only; its password is kept nowhere (set a new one through the Auth admin API when needed).
- Strict refusal on this deployment is localized for zh and it (Amendment 1).

## Saved answers (SHA-256)
Last bucket archive: `site/11-04/priv-11-04-20261204T230930Z.tar.gz`, sha256 `5638743d42c1b93a51ba4b887c75d2ded41134f76d471033bec0436e04c6d95c`.

```
7ea6daea884a116d86fb58add16e453e015591d521e1cffc11d405c6101362e9  site/auth-config.after.response.json
96307ca2f522b4f935ee354c3f0d8fc459d59ec67432a1deec832e7cd4a579db  site/auth-config.before.response.json
bd6621835467257a4ee8a03093ad7a9758e2667d9af58054fdfb1ec1dc63585c  site/bucket-create.request.json
4db7c675396e14b060f708da60466db09e606cf4c431e192683683a66414b953  site/bucket-create.response.json
8a303b65aaa0a1af442349b31218b590c53ca2105d8a1a33d488fe75e1f5c257  site/buckets.before.request.json
bfdd88ab0efb88b130d9483cd62fe87e6d8f8858787664914c7787762798dbce  site/buckets.before.response.json
d05106579c664282f7533b86a2898682efcf7ff1e9d357afa343eecf6d2ba377  site/catalog.request.json
86c247657badc11d5a158b02eecd5cb7a60d43668227c198dda6c8cd906ac1ec  site/catalog.response.json
109c2d9f0c07da321d9a67683c2ce26ada43c93d3e82248d0f6f3f05c47db02f  site/client-executable.request.json
842732d1a6453071ec59b07e83c0bdb7a2f6348858399392e9d4fff8154c979c  site/client-executable.response.json
4c9d091efab6df170a4db8511c3b043295618f02a4fe8bf76a286a6683e34119  site/deployments.linked.json
4c9d091efab6df170a4db8511c3b043295618f02a4fe8bf76a286a6683e34119  site/deployments.pre-link.json
7cf25c69e076993ca287cdf75e18917661f7ae7ea14a695321c314cac171fb38  site/deployments.released.json
f12d9b0517496376ea20eccb8be03ca87e186ff2124d974450703bc80be3356e  site/domain-add.response.json
f7171adab4dee8e0ed55c590d62a146530e2440782e319694ae0ec2c431d4b3b  site/domain-config.response.json
ae03ed1114f97eae6ed77c91c6615c9533b554593718f6d4e1320c6b1e629ba5  site/empty-check.request.json
40057641b66db8014b53a8afcf991db5e9659e6acb5e3b95edba307be29081dc  site/empty-check.response.json
0ff42884370e4c7401688719f455d4a8acf3b8566277f982c744879c8d096127  site/env-names.json
5e1c03944e0444f69fc805494ff2371e703337b6bf89e723ae98c8964ebe5bdb  site/migrations.request.json
7b6c4dda72bef0378df4edb2bd9dd38b947f6180a0cb191e489a336a80665c69  site/migrations.response.json
d41d228cd69025b419ec1e48b103cd2558626914d35c939e6beefc01f623af2e  site/operator-account.request.json
86cacb4ccc679a26d8a03b02ab3489f00dd04e50b685ff0053d29d887ed71619  site/operator-account.response.json
6952e1c9f83262d8b9900d36127c489980c1b461622d07d50f0a28c4dec8cf0c  site/organisations.json
e65c452dcf5613f74165d3359122c5c82a158674a39609c5bc46ee2e8558da0c  site/owner-user.request.json
a184ea639d845fb835c80642988a9a96bb306a36ec0ba6496693a52248fefc8a  site/owner-user.response.json
9339ffb4153233c854f77645ef01e908091e1c3905dcc1c6316665364ce093d1  site/probe-args.request.json
0b2e55cb692e58c1300f04593e49ed9dd8ada0bc6bb06ddeb77f77fbef63cc49  site/probe-args.response.json
6d9ad9c04ff411227cb153efcf03e547192df39700e54c6f015f7f6830e0c202  site/probe-targets.request.json
e7f9ac98d647786ccfb01136eb335e9c9e2ce6e31275bed790bc24470b115df6  site/probe-targets.response.json
1685b28591de53cebb60004e00adc4f4f0cbe9c6e5e89dab5d1dd70499877f72  site/signup-check.request.json
9780b71884e7789d06dd990d7e6ef6521f2e90b76b820a3c8c792fe0804eeaba  site/signup-check.response.json
1ca2334c5b222645644d2286e0ecd88f0946177fc353bef5bad3b5d0a9d63f88  site/site-tenants.request.json
3d7806f60a58c1402fbc4f57335d864128699402daab1744c303379adbe9c9fb  site/site-tenants.response.json
df4c6c0dac8320416bcc1c8e491f183c508e9cd4cbc2c0df645cbf019772bd7c  site/vercel-project.linked.json
dcaed63552dd8a90bb3e15d66cab310f92614ed036371bfac53109851e13ccee  site/vercel-project.pre-link.json
39339cb9d628ef304581a6c1c0f671c00d5b3dbf3eb5bb28ee8d0ffd38f00bef  site/vercel-project.released.json
8768491d7f2fb8ecf2663948676175db5a9492d20dde58ffcc576840c4ac3084  site/w042-counts.request.json
777a89566277c9abb8ccc612d6b06e0d333a0c9a20beeff804b8d4d04b455d06  site/w042-counts.response.json
53eef6700f121fbad5c7bd68542807941bd9bfa3a309c13b9ad253d13512cd74  site/address.jsonl
1cd12f7e19b3fd2cc6a990d5de3f4a350db9d27978f8e511f0c1d63b72ad51bb  site/anon-extra.earlier.jsonl
5974c5ef3c2d9115a38334b7bac927dea622db377f5ca3dcc1b39dc1a92ddee4  site/anon-extra.jsonl
cdf669898fc23906ed9eee5e714dd508a5029487f94ecc78f67933f1b575c53f  site/anon-probes.earlier.jsonl
d1651bb231bcc551cda6c6b99b40d41fa03942962fe4a4ff06edc975363a19c6  site/anon-probes.jsonl
3b1c2813e25e55a5e7f607643230cefd3ab83557e2804c5487293a0fe39bd95e  site/apply-log.jsonl
bb28d4c12f73357e5fccdf7b464f1874ef8581c9ee31ef38a5ecbec6eed5cd27  site/smoke.earlier.jsonl
e1a4794d16cc6a82260dbff7a843585f411942924ea0482e6d2fd91742fea0be  site/smoke.earlier2.jsonl
7f28c731f6ca9510df9cf09d2bf4382bd4b827370d4a9fbd87989955bc727e62  site/smoke.earlier3.jsonl
d8f0f55939e95bac1901368d9b809adfe75ec1d4bcc30d613a726dced8f523f1  site/smoke.jsonl
bb3fa699d50c1fb31c807f5a294116a1d095b8ebff21b0fb340affe8978d68e8  preflight/preflight-OS-04-1.txt
2017edd0aefae902ae4701d7208b41073f2de1303ed9f10d933eaef655f91f24  preflight/preflight-OS-04-2.earlier.txt
16d7cc90f464e9242a54173d6b4d8ea9730c3d6d4d0eef40e29626091e252d4b  preflight/preflight-OS-04-2.earlier2.txt
b8bfb336b1d8bb9075990c8d1851032c2b87c861eef6fae106b58d856284d466  preflight/preflight-OS-04-2.txt
```
