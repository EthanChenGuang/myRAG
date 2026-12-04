# 11-04 checkpoint: stopped at GS-10 (smoke), waiting for owner decision 16

Branch `exec/11-04` (base 2fcbc29e + merge of exec/11-01 655370af). Record: `eval/reports/phase-11-live/site.md`; calls: `eval/reports/phase-11-live/operations.md`.

## Done and verified
- Task 1 (owner word `apply finance schema`, 18:17Z): schema commit 036062be6bbbf8c6f58f8753f9850c65e8b3e78c (origin/main); first pass 158/158 (200), re-apply 157/157 (201), 0 errors; registered `migrations` 158 rows, all `finance_*`. Task verify ok.
- Task 2: catalog 587 `rag_*` functions / 0 without empty search_path; 123 public tables / 0 without RLS; `vector` in public; 2 private buckets (`eval-artifacts` created private). 16 client-executable functions, 0 unexpected. Anon probes 6 of 6 refused (401/42501). Task verify ok.
- Task 3 (owner `keys set`, link and production branch, word `release finance` 18:29Z): 13 plain variables set, env-names ok (21 names); deploy commit = schema commit; `vercel.json` ignoreCommand = script keyed on SITE_RELEASE_BRANCH; release deployment dpl_GmbtW5quyQFqKeeo4ZBnUdPDziSE READY, production, finance-site-release@036062be, dub1. Task verify ok.
- Task 4 up to the smoke: address attached by the session at the owner's word and verified (200); W-04-1 Auth URLs after `go W-04-1` (auth-urls ok); owner signed up; W-04-2 after `go W-04-2` (operator account, 2 admin rows, organisations R, L, E, 6 memberships; operator-account and site-tenants ok; owner-go ok); preflight OS-04-2 ok.

## Where it stopped
The owner asked the session to run the smoke ("你来帮我做冒烟测试"). As the operator account, through `/api/chat`: en and out-of-domain answered the shipped English "Information Not Available"; zh and it answered the same strict refusal localized (Chinese "暂无相关信息", Italian "Informazione non disponibile"). No outage text, no general-knowledge answer. The plan (A-08) expected the English text for all languages, so by its rule: `GS-10: FAIL`, `plan 11-04 stopped: GS-10 FAIL`.

## Decision 16 (owner)
- (a) repair and run again: the repair is a plan/gate revision accepting the localized strict refusal for zh and it (the deployed behaviour, also seen on Legal), then the smoke lines are rewritten by the continuation rule; or
- (b) end the phase.

## Deviations
- O-8 address attached by the session (Vercel DNS, no record needed) at the owner's word.
- Release push was a zero-commit fast-forward (placeholder already = deploy commit); the build was started by `POST /v13/deployments` git source finance-site-release@036062be after the word and preflight.
- Orchestrator held only finance-site-release and main trains, not every push.
- Smoke run by the session at the owner's request (V-13), through the chat API because the headless browser could not load the site through the container proxy.

## Open owner items
- Decision 16 for GS-10.
- Service role key rotation (from 11-01), still open.
- The owner's address remains in older commits' history on exec/11-01 and exec/11-04 (current files clean).
