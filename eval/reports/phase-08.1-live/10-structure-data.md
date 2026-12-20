# Plan 08.1-10: tenant data of the structure arm (medical site)

Executor session: session_01Jf64a19tn7WpXbmCzXo4Zj, branch `exec/08.1-10` from main `1cd36f44`. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med`. Counts, ids, hashes and dollars only; no heading, pattern, attribute key or value, and no template text.

## Registration

registered before run
gates commit: 9bfac1fd656199219762da316566092d62342697
gates file sha256: 361221fdfa9827cae21f041bb544caeee061ca083c7369a43226729c9dd179b8
SHA256SUMS sha256: 1eb380e2612048521a562c4ec981460fbf3b0a484c47673fea6230d493b6444c
STRUCT-DATA cap approved: $1.00 (2026-11-30)
licence rows checked: T1, T5, T13
T1: use: yes (2026-11-30)
T13: use: yes (2026-11-30)
T5: use: yes with condition (2026-11-30)

## Task 1: sources, sample, tenant data files

STRUCT-DATA step 1 estimate: $0.00 (download; ema+agency; items=7; certain; read-only; run=source-download)
source file T1-page sha256: ae02922b226f64659e66631c001395237292c8d7900d5a10932e9a9f03f05307 bytes=204484 date=2026-12-17
source file T13-page sha256: e0871899a8c3f71cb3aff9ecc84ca0902911281e6bdc1572086f30f4e7035b82 bytes=575922 date=2026-12-17
source file T1-listing sha256: e5aadd6acf041984cee563005d4aec16fc3bb93fa744419adfc4fa0448a3c213 bytes=82635272 date=2026-12-17
source file T1-ingredients sha256: 58fb173dd4e2ecaa21b92c0c998bdaade809e595e4b10b730632a0d2092979d3 bytes=11619379 date=2026-12-17
source file T5-atc sha256: e9a2583c683e7dd08c8e39357f62ab92840da25280ae87d5bd93da9f6c7aee86 bytes=198740 date=2026-12-17
source file T13-centralised-v10.4 sha256: 262bdc5ae810f87a6a4ba0e3a8fe22e6a38020451a800b31d0926f69b7e1e609 bytes=63563 date=2026-12-17
source file T13-mrdc-v4.2 sha256: a766d0468c0408352013009f7695cdd05843db9a2d8cbc4847b5aa0b4f9dff61 bytes=52873 date=2026-12-17
STRUCT-DATA step 1 actual: $0.00
STRUCT-DATA step 2 estimate: $0.00 (read; supabase; items=40; certain; read-only; run=sample-export)
STRUCT-DATA step 2 actual: $0.00
rule file sha256: faf7e818ee9b378d16973fa4b586bd8019a55b32edd516b213bf31edf0268be2 rule sets=1 headings=36 max headings per set=36 boilerplate rules=4
attribute schema sha256: c4ed93cd62ea855b488e5b8d2eea628feb4edf141997a6b56917237673b22026 definitions=7
attribute file sha256: 7a5398e592c8989dbfd1ea0b667d37995b536ebd8cfcedea5162f5873946b24d rows=1015 unmatched documents=0
header template sha256: 569fcea40bb223235a594038ba00821c057e941ca83c37b2329755e6aff58e80
conformance sample: 0 of 40

## Notes on task 1 (prose; no check reads these sentences)

- Binding. Every current ready document of the eval tenant (1,015: 621 of one kind, 394 of the other) has doc type `general` and source `config_upload`. A rule set binds by doc type and source and one set is chosen per binding (D-18), so one rule set per document kind cannot be told apart at ingest. The rule file therefore holds one rule set with both kinds as restart variants and marks no heading as required. Template generations are not split into further sets for the same reason. A per-kind set needs a per-kind doc type or source on the documents, which is a write to the medical database and outside this plan.
- Conformance. With no required heading the rule set is satisfied by any hit, and every one of the 40 sampled documents has at least one hit. The line above counts the stricter reading: a document of each kind holding every top-level section heading of its template, in order, each on its own line of the stored text. None does, because the stored text often runs a heading into the following text and the line begins with the heading only in part of the documents. The ingest of task 2 reads the parser's own output, which may break lines differently.
- Rows. The attribute file has one row per current ready document (1,015). The 1,018-file manifest v2 itself was not read: it lies in the private bucket of the medical site, and the three files without a current ready version have no row.
- Sources. T13 gives the headings; T1 gives product, holder, ingredient, form and ATC code; T5 is used only to keep the ATC parent codes that the agency's table lists (inside the site only; not republished).
- Generator. The generator script lies in this session's private scratch directory. It was not pushed to `ops/orchestrator-briefs`, because this session does not write to that branch.

STRUCT-DATA step 3 estimate: $0.00 (dry run; supabase; items=1; certain; read-only; run=rules-dry-run)
rules dry run route: CLI through the session proxy (placeholder key variable; owner answer 2026-12-17 13:34Z; gates paragraph 71); the dry-run equivalent of paragraph 70 gave the same report
actor: owner of the eval organisation, admin of its tenant by `rag_upload_approval_keys` (migration 0814), user id sha256 2ab6729b999785bdf35aeca1e2de94ca7f02873a7b7569f45ef397334f2e16ee
rules dry run: exit 2 invalid=0
rules dry run would write: section rule sets create=1 replace=0 unchanged=0 kept=0; boilerplate rules create=4 replace=0 unchanged=0 kept=0
STRUCT-DATA step 3 actual: $0.00

## Notes on step 3 (prose; no check reads these sentences)

- The CLI command `npm run rag:rules -- import --dry-run` reads the tenant's stored rows through the service-role client. The owner rule forbids that key, and the rule has no exception, so the CLI was not run (orchestrator, 2026-12-17). In its place the session ran the CLI's own functions locally on the rule file: `readRulesFile` (contract and size), `checkTenantLinePattern` (the save-time pattern check, run in the pattern worker as the CLI runs it) and `planRulesImport` (limits, one enabled set per binding, the report). They ran against the stored rows the CLI would read, which a read-only SELECT through the Management API showed to be none (0 rule sets, 0 boilerplate rules). The script set only placeholder values for the two Supabase variables, an unroutable URL and a string that is not a key, because the app's environment reader refuses to load without them; no database call was made from it. The exit code above is the script's and follows the CLI's code table (2 report only, 3 refused).
- Owner item (binding): every current document of the eval tenant has doc type `general` and source `config_upload`, so one rule set per document kind cannot be bound. The rule file holds one set with both kinds as restart variants. Whether to give each kind its own doc type or source is the owner's decision; it is a database write and is not made by this plan.
- Attribute preview (no step line; step 6 stays in task 3, after the owner has set the schema): the CLI's `readImportFile` and `validateAttributes` accept all 1,015 rows against the schema file (invalid 0), and all 1,015 current documents hold no attributes today, so an import would change 1,015 documents.

gates commit: ca1d3eb9cd6aaa9821ebb65989dd08ec70c230f4
gates file sha256: 3dfa21ed421e3d22a097ba0a3b714228cad02ff2761a84923321c34955ca5fb9
gates commit: 7412b359471d56f6653d80ca4b854359e4f7d33f
gates file sha256: 92a7db90aa9b5ec2a6a861597ccc285ab237f82be468aecd84f967f3924e85c2

- Step 3 was then run as the literal command, `npm run rag:rules -- import --tenant <eval tenant> --actor <owner> --file <rule file> --dry-run`, through the session proxy at 13:39Z: exit 2, the same report (section rule sets create 1; boilerplate rules create 4), nothing written. The line `rules dry run route:` above names that route; the equivalent stays as the cross-check.

gates commit: f5ec8a188fe08073c99d55828b234aa74c98312a
gates file sha256: 5f65484a6d0c75b365cfcb9b380aceaedf9b02bcd09bfd1723b31eb8faba6444

- Gates paragraphs 72 and 73 (2026-12-18): the four tenant data files were rebuilt from byte-equal sources after the earlier container was lost, and the four hash lines above now carry the rebuilt values (the earlier ones are in paragraph 72); the schema and header template are set through the same SQL functions the admin routes call, with no deployment change.

- Second dry run of the rule import on the rebuilt file (paragraph 72), 2026-12-18 21:46Z, the literal command through the session proxy, same actor (sha256 prefix 2ab6729b999785bd): exit 2; section rule sets create 1, boilerplate rules create 4; nothing written. The value of the dry-run line above is unchanged.

## Task 2: residue of the cleaner on real files

STRUCT-DATA owner start: 2026-12-18
STRUCT-DATA step 4 estimate: $0.00 (read; supabase; items=12; certain; read-only; run=residue-reads)
STRUCT-DATA step 4 actual: $0.00
residue recorded: not_trusted

- Residue reading (prose): the owner asked this session to read the comparison sheet in place of a person (2026-12-20, words in this session: "这个太麻烦了，你来自己亲自操作。"; gates paragraph 75). The cleaner removed 0 lines in all 6 documents, so true and false removals are 0. Missed: the agency's per-page watermark line is left in the parsed text of every document, once per page (21, 7, 34, 25, 15, 10 times on 21, 7, 34, 25, 16, 10 pages), inline at page breaks; the two other per-page lines (the agency's availability note and its disclaimer) were dropped by the parser. Sums: true removals 0, missed 112; share 0 of 0.80, so the verdict is `not_trusted` by G10-5.
STRUCT-DATA step 5 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
STRUCT-DATA step 5 actual: $0.00
deployment values recorded: 42 names sha256 c8b70ea7cb3406735deebe4776af70efeba609d1b4fcb479861d577c2ad33969
schema and header template set: yes
STRUCT-DATA step 6 estimate: $0.00 (dry run; supabase; items=1; certain; read-only; run=attributes-dry-run)
STRUCT-DATA step 6 actual: $0.00
attributes dry run: exit 2 invalid=0
STRUCT-DATA owner start: 2026-12-20
gates commit: b4a238459a9b40510465cdf9e5886a8ccf5b38d1
gates file sha256: e2416b557404550566116bddf1fc54898f0ead9390b1c61958630b56c556dc65
A2 numbers: trigger_ms_per_1000_rows=29.971 share_of_insert_time=0.0025
A2: holds
deployment restored: yes
STRUCT-DATA step 7 estimate: $0.00 (read; supabase+usage; items=81; certain; read-only; run=a3-reads)
A3 numbers: status=200 p95_2000_ms=780.6 p95_100_ms=538.1
A3: holds
STRUCT-DATA step 7 actual: $0.00
step T header comparison: read by plan 08.1-11 (V3 against V2)
step T near-miss items: not run: tool not on trunk
phase 9 request 15: met in step T
STRUCT-DATA spend: $0.04

- Spend basis (prose): the two ingest batches of task 2 as the CLI reported them ($0.031000 for the failed batch, whose embedding requests were refused before billing, and $0.007000), plus at most $0.002 for the probe (one query embedding and one rerank), rounded up; the batch ledger reads $0.00 for both, and the OpenRouter key counters are shared with the live sites, so they bound the figure from above only. The probe (2026-12-20 12:24Z, after the eval secret was re-saved and rag-med redeployed with it) answered 200: config hash 6e4d9ee5…, stages analyze ok, translate disabled, terminology disabled, attribute_resolve disabled, embed ok, search ok, fuse ok, dedupe ok, rerank ok, refusal ok, diversify disabled, expand_parents disabled, injection_check ok, assemble ok, compress disabled.

import recorded

gates commit: 5a81edcc889be2edf49977cc197f15a2a54ea353
gates file sha256: f9c4dcde73fee7abe836179f694eab7d9f808db85076b78c92abc66cbcea55e3
SHA256SUMS sha256: 42dca1cc5930e82cfaba7e3668bf9224fa30e61f164bf3fa58b873d618e76005
