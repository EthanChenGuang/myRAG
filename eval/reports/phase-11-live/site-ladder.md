# Phase 11 (Finance): site route tracer and query-side ladder on organisation R (plan 11-11)

Record of plan 11-11 (rules G6-1 to G6-18, V-1 to V-16). Counts, hashes, metric tables, spend and readings only: no chunk, question or answer text. Branch `exec/11-11`, started from `main` at 49a59238.

gate commit: 49a592382e7ec2b7402b93dc0f8621b65958e6ac
registered before run

Revision 6 (2026-12-15): branch `exec/11-11-r6`, started from `main` at 92d3745d (train 101), which holds `exec/11-11` at 33a19d30, Revision 6 of `11-GATES.md` (dcac9c89) and the helper of task 0 (bb58a590).

gate commit: bb58a5905aa0e38952364299acad0e6f964043c2
route: Preview deployment of rag-fin (Revision 6)

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

## Decisions (rule V-12)

decision 4 (site-ladder): approved [orchestrator rule of 2026-12-06 under the owner's standing authority relayed 2026-12-06T11:43Z; 11-CONTEXT A-21; the owner may overturn]

decision 17: approve [owner 2026-12-14, delegated in executor session session_01X342si8Yndsz18JBPukcam with the words "你的建议是什么？按照你的建议执行。"; the executor recommended `17 approve`; relayed to the orchestrator session 01X342shLsAZx6PYph2vA7hc]
decision 18: (b) [owner 2026-12-14T22:01Z, words "18选b, site-rerank的上限批准", relayed by the orchestrator session 01X342shLsAZx6PYph2vA7hc]
decision 4 (site-rerank): approved [owner 2026-12-14T22:01Z, words "18选b, site-rerank的上限批准", cap $5.00, relayed by the orchestrator session 01X342shLsAZx6PYph2vA7hc]
owner go for task 1 (Revision 6): 2026-12-15, words "开始任务 1", in executor session session_01X342si8Yndsz18JBPukcam

## Egress (rule V-11)

egress E-01: allowed
egress E-02: allowed
egress E-04: allowed

## Inputs (task 1, step 3)

Restored 2026-12-15T20:58Z from the private bucket `eval-artifacts` through five addresses the owner signed (R6-9), each call logged in `operations-11-11.md`. Archive hashes equal the recorded ones (`exp/11-07/results-11-07.tar.gz` 79e153f5…, `carry/corpus-carry.tar.gz` 12ba5ccd…, `SHA256SUMS` 7a2e6085…). Only the DEV half file and the corpus manifest were taken; the TEST half and the whole golden file were not fetched.

arm-0 ranks sha256: 80b900613dc4da35cedd73162bcc97fd89672b7d011d8e6d610a88cf55ef00bc

## State of R before any run (task 1, step 4; G6-15, G6-5)

Read 2026-12-15 with the registered queries `newer-migrations`, `index-state` and `tenant-documents` (Management API, read only); requests and answers saved unedited under `PRIV/site-ladder/state/`.

migration 1026: applied
migration 1027: applied
migration 1028: applied
migration 1029: applied
migration 1030: applied
migration 1031: applied
migration 1032: applied
migration 1033: applied
R before: 42994 chunks, lexical version 2, legacy vectors 42167, profile vectors 0, statistics none, active profile openai-3-small-1536
tenant documents of R: 212

## Vehicle (task 1, step 5; G6-R6, R6-1, R6-2, R6-4)

Free reads of Vercel project `rag-fin` (team `team_tHRDIP8AtALXIH4nKvMjUBwg`) through the Vercel connector, each logged; answers saved under `PRIV/site-ladder/vercel/` (names, types, targets and plain values; no Sensitive value was decrypted). Names hash form: SHA-256 of the sorted lines `<NAME>=<plain value or set>` over the entries whose target holds the environment.

stack commit: 07f25d57b91600b8c48e0cc7eab77fef0a1edb1e
supabase paths that differ from the schema commit: 12
production deployment: id=dpl_3bWSFCYJSxWzWpHMD6UbFgMCxj4o commit=c6ca5041e83a03bba279485684d1ca41e1570c9d
production values read: 30 names sha256 aeb6cdf789565fe06580007a20dd37fc423194b7b15d8da60aadcf37f36b68e9
preview deployments before: not reported by the connector's project read; the ten latest deployments are all Production
vercel protection: SSO on every deployment except custom domains; the project's only custom domain is the site's (rag-fin.laoxiang.app), so no exempt domain is free for the vehicle
preview names needed (R6-7): SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, OPENROUTER_API_KEY all set on Preview
transition check: clear (2026-12-15T21:01)
preview values recorded: 26 names sha256 3973aaa39d84438f17df857163266fa708babb40721642c650b6a779d4658d41
VOYAGE_API_KEY on Preview before: not set
RAG_EVAL_SECRET on Preview: not set (2026-12-15); set by the owner, Sensitive, Preview only, not branch-scoped (read by name 2026-12-16T18:24)
deployment lock: held for the wait (2026-12-15T21:01)

## Waits (rule V-8)

answered: decision 17 (2026-12-14, line above)
answered 2026-12-14T22:02Z (owner signed five download addresses, valid to 2026-12-15T22:02Z): OS-11-1 (private inputs not reachable: no signed bucket URL for golden/11-06, site/11-04, exp/11-07 in this session; the 11-17 signed URL expired, HTTP 400)
answered: OS-11-1 (local application process) by `route: Preview deployment of rag-fin (Revision 6)`
answered 2026-12-16 (owner relay "secret set", orchestrator session 01Jf64a4whAqBZZohmEdvkMm, ~17:50Z): OS-11-1 (RAG_EVAL_SECRET not set on Preview)
answered 2026-12-16 (owner relay "同意" for a non-production custom domain, orchestrator session 01Jf64a4whAqBZZohmEdvkMm, ~17:50Z): OS-11-1 (the Preview deployment is behind Vercel protection), reply read as `domain added`

## Resume 2026-12-16 (new executor session, same lock)

Private files of the earlier session were in its scratch and are gone; they were restored and re-read, each call logged.

inputs restored again 2026-12-16T18:21 from `eval-artifacts` through the proxy-injected finance storage credential named by the orchestrator (no signed address; the session holds no key value); the five objects' hashes equal the recorded ones, and `items`, `sha` (manifest, arm-0 ranks) pass
state re-read 2026-12-16T18:21 (read only): migrations 1026 to 1033 applied; R as `R before` above (42994 chunks, lexical version 2, legacy vectors 42167, statistics none, active profile openai-3-small-1536)
names re-read 2026-12-16T18:24: Production 30 names sha256 aeb6cdf789565fe06580007a20dd37fc423194b7b15d8da60aadcf37f36b68e9 and Preview 26 names sha256 3973aaa39d84438f17df857163266fa708babb40721642c650b6a779d4658d41, equal to the values recorded at the lock
vehicle domain: a non-production project domain bound to git branch owner-test/11-11 (added 2026-12-16T18:33; its name is in `$V`, removed at the restore)
restore limit: the Vercel connector offers no delete of an environment variable and no removal of a project domain; edited entries are put back by the session, created entries and the domain are removed by the owner at the restore (list in `PRIV/site-ladder/vercel/preview-writes.jsonl`)

## Tracer preparation (task 1, steps 6 and 7)

scripts: `eval-finance/arm.sh` and `eval-finance/site_score.py` on `ops/orchestrator-briefs`
tracer subset sha256: e92b765863c761e3ee9d139ec61aa1189dc3ea51bc08736779666927923efd05

## Vehicle, 2026-12-16 (task 1, step 5)

preview deployment: id=dpl_4sKk1RoKW8vzrxxjviwDto68h2NE commit=07f25d57b91600b8c48e0cc7eab77fef0a1edb1e
preview deployments before: enabled (the connector's project read does not report the flag; a preview of owner-test/11-11 was created and built, so previews are not disabled; nothing set)
state f2-v2-dense on Preview: 41 names sha256 e1d106a3371d7c7713884f5c3926951545c9d667acb1814c813e0edc57165826 (read back 2026-12-16; the state sheet passes `env-sh`)
deviation (decision under standing authority, owner may overturn): `RAG_INGEST_ASYNC` is `off` on the site and `on` in rule V-13; every trace records it and rules G6-2 (b) and `env-sh` require the V-13 value, so the Preview state carries `on` for the lock (no ingestion runs on the vehicle); Production keeps `off`
vehicle reachable: no (2026-12-16T19:52): the non-production project domain answers with Vercel Authentication (HTTP 401, not the application's JSON); the project's protection exempts production custom domains only
answered 2026-12-16 (owner relay ~20:52Z, orchestrator session 01Jf64a4whAqBZZohmEdvkMm, words "上面这些工作太繁琐了，你来帮我做。…剩下的工作你来做。"): OS-11-1 (the Preview deployment is behind Vercel protection): the session generated an automation bypass on rag-fin (note "11-11 (revoke after run)"), held only in a private mode-600 scratch file and sent by the harness for the vehicle's host only; deviation from R6-4 (the bypass was to be entered by the owner in the secure form), made on the owner's relayed words; revoked at the restore, together with the bypass the owner made by hand earlier that day
deployment lock: held for the wait (2026-12-16T19:52)
vehicle reachable: yes
vehicle reachable at: 2026-12-16T21:16 (the application's own 401 JSON with the bypass and without the secret header)
answered 2026-12-16 (owner reset the Preview `RAG_EVAL_SECRET` ~20:55Z and the proxy secret was saved; relayed by the orchestrator): OS-11-1 (eval secret not in the proxy for the vehicle's host)

## Tracer (task 1, steps 8 and 9; step OS-11-1)

owner relay used for the vehicle: redeploy after the owner reset `RAG_EVAL_SECRET` on Preview ("这个变量刚刚重新设置了，是给 preview 那个环境里的，它肯定要重新部署。", ~20:55Z)
eval secret in the proxy: yes (2026-12-16T21:27, the route answered 400 `Invalid request data` past its secret check)
start OS-11-1: 2026-12-16T21:28 (preflight `ok preflight` at 2026-12-16T19:44, head f190d3db)
no generation call (OS-11-1): the harness sends no include_answer in a --base-url run
run f2-v2-dense (tracer, as served): 20 traces, vehicle dpl_7Zw173WfVxLrZr16G2Dc5UeEEzQr
run f2-v2-dense-twin (tracer): 20 traces, vehicle dpl_5c4JNfhs5f2u4HS8s1jpjqn9Vvtz
refusal-stage switch: does not remove the refusal decision
twin kept depth: short
refusal floor as shipped: 0.65 on 9 of 9 refused traces (basis `similarity_floor`, report only)
earlier attempt (2026-12-16T21:50): f3-lexical (tracer): not run (no rank source)
actual OS-11-1: $0.00 (10324 query-byte tokens x $0.00000002 = $0.0002; usage file `usage-site-ladder.jsonl`, 2 lines)
earlier attempt (2026-12-16T21:50): G6-6: FAIL (no rank source)
earlier attempt (2026-12-16T21:50): plan 11-11 stopped: G6-6 (no rank source)

What the traces show (report only, for decision 16): in the twin run the refusal stage reads `disabled` on every trace, yet the same 9 of 20 items come back refused (`refusal.basis` `similarity_floor`, threshold 0.65, `status` `empty`, kept 0): the floor decision is taken outside the stage that `RAG_DISABLED_STAGES=refusal` switches off. The twin keeps 10 on the 11 answered items (the override `final_top_k` 10 is served), so the twin proof fails only on the refusal. The candidate proof fails because the answered traces of the served run carry 8 candidates (the kept depth), while the refused ones carry 75; rule G6-6 (c) needs at least 10 on every trace.
helper note: `K run` on these runs also fails on a helper defect (rule G7 request-option check counts the null-valued keys `domain_control_leg`, `embedding_bindings`, `embedding_profile` that the stack commit's harness writes into `run.json`); with nulls ignored both runs pass every check of G6-2 to G6-4 (scratch copy, not committed). Reported to the orchestrator.
decision 16 (11-11): (a) 2026-12-17T09:06 [owner 2026-12-17T09:06, typed in this executor session: "Which one do you recommend? I will follow your suggestion."; the executor recommended (a); same form as decision 17]
plan 11-11 resumed after: G6-6 (no rank source) (owner decision 16 (a))
revision: a gates/plan revision for a threshold-free rank source is being written on `plan/11-11-rev-d16`; the helper fix for null request options is Amendment 10 (orchestrator 2026-12-16T21:40Z)
deployment lock: held for the revision (2026-12-16T21:50); the vehicle keeps the state f2-v2-dense-twin; restore after the rerun
backup stop1: `site-ladder/11-11/priv-11-11-stop1.tar.gz` in `eval-artifacts`, 905471 bytes, sha256 d4370e10e2e197089408512a3bfb296900b2fc6697278bacb8cbe87335412623, uploaded create-only through the proxy-injected finance storage credential named by the orchestrator (no signed address) and read back equal

## Continuation under Amendment 3 of the gates (task 1, after decision 16 (a))

gate commit: 60f9893ad6731ed56d65b5100e3649b5260c66b5
K run on the saved tracer runs (Amendments 10 and 11): f2-v2-dense ok, f2-v2-dense-twin ok
rank source: twin-candidates
twin and served refusal decisions equal: 20 of 20
twin and served rank lists equal on the served depth: 20 of 20
run f3-lexical-twin (tracer, reading-run file under twin-candidates): 20 traces, vehicle dpl_Br797EoCqjf2ueUA4JqCsQ2sBZjd (state: f2-v2-dense-twin plus RAG_LEXICAL_SEARCH=true and RAG_LEXICAL_SCORING=ts_rank_cd; 43 names sha256 55c9733ff4995e265d27317572e11a7beedb0729384138d8d9fa610edd841a5b); run directory `runs/tracer/f3-lexical-twin` (the plan's `$T/f3-lexical`, named for its twin file so that `K run` matches it)
K run on the tracer directory (G6-2 to G6-4, with the scored rows): ok, 3 runs
tracer parity: 15 of 15
document-name join: broken (2 of 10)
no generation call (OS-11-1): the harness sends no include_answer in a --base-url run
actual OS-11-1: $0.00 (15486 query-byte tokens over the three tracer runs x $0.00000002 = $0.0003; usage file `usage-site-ladder.jsonl`, 3 lines)
G6-6: PASS
tracer complete

## Step OS-11-3 (owner-started): the word

owner word OS-11-3: start finance rerank arms [owner 2026-12-17 ~12:26Z, words "上面这几条都按你的建议来执行。" answering the orchestrator's list that included `start finance rerank arms`; relayed by the orchestrator session 01Jf64a4whAqBZZohmEdvkMm under the owner's relay rule of 12:27Z; the owner's conditions: VOYAGE_API_KEY set by the owner on Preview, the estimate sent first, $3 or more waits for the owner]
VOYAGE_API_KEY on Preview: not set (read by name 2026-12-17T12:32)
answered: OS-11-3 (VOYAGE_API_KEY not set on Preview): set by the owner on Preview, Sensitive (read by name 2026-12-17T17:58)

## Step OS-11-2: Reference A probe and the ladder runs (task 2, part A)

start OS-11-2: 2026-12-17T12:41 (preflight `ok preflight` at 2026-12-17T12:24)
no generation call (OS-11-2): the harness sends no include_answer in a --base-url run
Reference A probe: served
Reference A probe detail: 5 of 5 traces, each with 25 candidates of R (legacy pipeline, vehicle dpl_BKUM3R62uVKmvDqp3zv37Mg3au6t, state f0-default 42 names sha256 3cc841ace7f9f1c3bd540fedaa1d01842ecdb8bb6bd41f31ccb56c2ba7806ab5); 1 of 5 refused
deviation (decision under standing authority, owner may overturn): `arm.sh` does not run `env-sh` on Reference A's sheet, because `f0-default` carries `RAG_PIPELINE=legacy` and `RAG_INGEST_PIPELINE=legacy`, which the site constants of rule V-13 never allow; rule G6-7 reads only the probe's traces and log
run f2-v2-dense-twin (reference, reading run): 357 traces, vehicle dpl_4ZLmD9KsJFqnczfERGnMbCQA4Pex
run f2-v2-dense-twin.repeat (noise, G6-10): 357 traces, same vehicle
parity with arm 0 (full): 278 of 280
run f2-v2-dense.served (reference as served): 357 traces, vehicle dpl_9pgTnrtRHkxh8Q2M1FnbqACyrrm4
run f2r-legacy-rule: 357 traces, vehicle dpl_9wtTpJ45iwU8gDsPCfwWoWSLaFFa

## Rerun after the hand-over (2026-12-20; outputs of the first OS-11-2 runs lost with the earlier container)

hand-over: session session_01X342shu5uzxgjAuYtzPfMW took over the deployment lock 2026-12-17T22:15Z; the lines above stand
preview eval secret reset by the owner 2026-12-20T11:45Z; each state rebuilt as a new preview deployment (owner approval relayed by the orchestrator, ~11:45Z)
preflight OS-11-2 (rerun): ok at 612a8f67 (2026-12-20T11:49)
run f2-v2-dense-twin (reference, reading run; rerun after the hand-over; outputs of the first run lost): 357 traces, vehicle dpl_FDMPBzV3Rxsa24exVMhuiVYhXo9s
run f2-v2-dense-twin.repeat (noise, G6-10; rerun after the hand-over): 357 traces, same vehicle
vercel writes from 2026-12-20T13:36Z: applied by the orchestrator session 01X342shLsAZx6PYph2vA7hc on this session's batch lists (owner approval ~11:45Z)
run f2-v2-dense.served (reference as served; rerun after the hand-over): 357 traces, vehicle dpl_BRy7PVXw88isVfU4isLvZ7PevLY6
run f2r-legacy-rule (rerun after the hand-over): 357 traces, vehicle dpl_6v1xQBDf28gkQ5nSNqWK4FBnTSKf
run f3-lexical-twin (first recorded full run): 357 traces, vehicle dpl_Dxz45XL3HPeHntrVCsZx3ZnM1WUw
run f5l-local-rerank-twin: 357 traces, vehicle dpl_4uAifTbQPAC636mDSyjWrk2f7sUK
Reference A probe (rerun after the hand-over): served, 5 of 5 traces each with 25 candidates of R, 1 of 5 refused (vehicle dpl_FBDigGKEJfmQTr11DUBYJ4pabgdo, state f0-default; process.log read through the Vercel connector)
actual OS-11-2: $0.02 (925840 query-byte tokens x $0.00000002 = $0.0185 over 12 usage lines: the five lost first runs (probe 1280, four runs of 92328) and the seven runs of 2026-12-20 (probe, reference, repeat, served, f2r, f3, f5l); usage file `usage-site-ladder.jsonl`)
no generation call (OS-11-2) (rerun): the harness sends no include_answer in a --base-url run
owner started OS-11-3: 2026-12-17T12:26 [from the owner word line above; the session that heard it recorded only the word line; preflight of OS-11-3 taken 2026-12-20 after the estimate]
preflight OS-11-3: ok at 463be07e (2026-12-20T14:58)
run f5v-voyage-rerank-twin (hosted tracer, 20 items): 20 traces, vehicle dpl_82BG3PyvWEQEifTNd1Tenb8jcPuf; K run ok; 713400 rerank-3 tokens reported by Voyage
deviation (decision under standing authority, owner may overturn): each hosted arm runs its tracer and then its full run on the same build (3 builds, not 6); the revised estimate comes from the first tracer and bounds all three full runs
run f5v-voyage-rerank-twin (full): 357 traces, vehicle dpl_82BG3PyvWEQEifTNd1Tenb8jcPuf; K run ok; 13376242 rerank-3 tokens reported by Voyage; OS-11-3 so far $0.71
run f5vd-voyage-rerank-dense-twin (hosted tracer, 20 items): 20 traces, vehicle dpl_5JvdBwKho3eyHdeVptPniQKtsK3v; K run ok; 720912 rerank-3 tokens reported by Voyage
run f5vd-voyage-rerank-dense-twin (full): 357 traces, vehicle dpl_5JvdBwKho3eyHdeVptPniQKtsK3v; K run ok; 12603689 rerank-3 tokens reported by Voyage; OS-11-3 so far $1.37
run f5vf-voyage-lite-twin (hosted tracer, 20 items): 20 traces, vehicle dpl_33JRA7cpwKMRk755tRme7kr9Fygs; K run ok; 713412 rerank-3-lite tokens reported by Voyage
run f5vf-voyage-lite-twin (full): 357 traces, vehicle dpl_33JRA7cpwKMRk755tRme7kr9Fygs; K run ok; 13376098 rerank-3-lite tokens reported by Voyage
actual OS-11-3: $1.66 (usage file `usage-site-rerank.jsonl`, 12 lines: Voyage rerank-3 27414243 tokens and rerank-3-lite 14089510 tokens as reported in the responses, question embeddings 292470 query-byte tokens; at list price, the Voyage free allowance not counted)
no generation call (OS-11-3): the harness sends no include_answer in a --base-url run

## Readings (task 3, from the runs of 2026-12-20; `K readings --rules g6`, lines as printed)

not read (cell below 30): en->zh
not read (cell below 30): it->zh
not read (cell below 30): zh->en
not read (cell below 30): zh->it
not read (cell below 30): zh->zh
G6-9 f2-v2-dense: reference
G6-9 f3-lexical all: shown worse
G6-9 f3-lexical same: no difference shown
G6-9 f3-lexical cross: shown worse
G6-9 f3-lexical q:zh: shown worse
G6-9 f3-lexical q:en: shown worse
G6-9 f3-lexical q:it: no difference shown
G6-9 f4-bm25: not run (owner decision 18 (b))
G6-9 f5l-local-rerank all: shown worse
G6-9 f5l-local-rerank vs f3-lexical all: shown worse
G6-9 f5l-local-rerank same: no difference shown
G6-9 f5l-local-rerank vs f3-lexical same: no difference shown
G6-9 f5l-local-rerank cross: shown worse
G6-9 f5l-local-rerank vs f3-lexical cross: shown worse
G6-9 f5l-local-rerank q:zh: shown worse
G6-9 f5l-local-rerank vs f3-lexical q:zh: shown worse
G6-9 f5l-local-rerank q:en: shown worse
G6-9 f5l-local-rerank vs f3-lexical q:en: no difference shown
G6-9 f5l-local-rerank q:it: no difference shown
G6-9 f5l-local-rerank vs f3-lexical q:it: no difference shown
G6-9 f5v-voyage-rerank all: shown better
G6-9 f5v-voyage-rerank vs f3-lexical all: shown better
G6-9 f5v-voyage-rerank same: shown better
G6-9 f5v-voyage-rerank vs f3-lexical same: shown better
G6-9 f5v-voyage-rerank cross: shown better
G6-9 f5v-voyage-rerank vs f3-lexical cross: shown better
G6-9 f5v-voyage-rerank q:zh: shown better
G6-9 f5v-voyage-rerank vs f3-lexical q:zh: shown better
G6-9 f5v-voyage-rerank q:en: shown better
G6-9 f5v-voyage-rerank vs f3-lexical q:en: shown better
G6-9 f5v-voyage-rerank q:it: shown better
G6-9 f5v-voyage-rerank vs f3-lexical q:it: shown better
G6-9 f5vf-voyage-lite all: shown better
G6-9 f5vf-voyage-lite vs f3-lexical all: shown better
G6-9 f5vf-voyage-lite same: shown better
G6-9 f5vf-voyage-lite vs f3-lexical same: shown better
G6-9 f5vf-voyage-lite cross: shown better
G6-9 f5vf-voyage-lite vs f3-lexical cross: shown better
G6-9 f5vf-voyage-lite q:zh: shown better
G6-9 f5vf-voyage-lite vs f3-lexical q:zh: shown better
G6-9 f5vf-voyage-lite q:en: shown better
G6-9 f5vf-voyage-lite vs f3-lexical q:en: shown better
G6-9 f5vf-voyage-lite q:it: shown better
G6-9 f5vf-voyage-lite vs f3-lexical q:it: shown better
G6-9 f5vd-voyage-rerank-dense all: shown better
G6-9 f5vd-voyage-rerank-dense same: shown better
G6-9 f5vd-voyage-rerank-dense cross: shown better
G6-9 f5vd-voyage-rerank-dense q:zh: shown better
G6-9 f5vd-voyage-rerank-dense q:en: shown better
G6-9 f5vd-voyage-rerank-dense q:it: shown better
G6-9 f5vf-voyage-lite vs f5v-voyage-rerank all: no difference shown
G6-9 f5vf-voyage-lite vs f5v-voyage-rerank same: no difference shown
G6-9 f5vf-voyage-lite vs f5v-voyage-rerank cross: no difference shown
G6-9 f5vf-voyage-lite vs f5v-voyage-rerank q:zh: no difference shown
G6-9 f5vf-voyage-lite vs f5v-voyage-rerank q:en: no difference shown
G6-9 f5vf-voyage-lite vs f5v-voyage-rerank q:it: no difference shown
G6-9 f5v-voyage-rerank vs f5vd-voyage-rerank-dense all: no difference shown
G6-9 f5v-voyage-rerank vs f5vd-voyage-rerank-dense same: shown better
G6-9 f5v-voyage-rerank vs f5vd-voyage-rerank-dense cross: shown worse
G6-9 f5v-voyage-rerank vs f5vd-voyage-rerank-dense q:zh: no difference shown
G6-9 f5v-voyage-rerank vs f5vd-voyage-rerank-dense q:en: shown worse
G6-9 f5v-voyage-rerank vs f5vd-voyage-rerank-dense q:it: no difference shown
run-to-run difference (recall_at_10, all): 0.0000
run-to-run difference (mrr, all): 0.0000
items whose hit at 10 changed: 0 of 280
leader: f5vd-voyage-rerank-dense (rule G6-11 step c)
lexical rung: f3-lexical
rerank base: f3-lexical
base for embedding arms: f2-v2-dense and f5vd-voyage-rerank-dense
base for terminology arms: f5vd-voyage-rerank-dense
base for translation arms: f5vd-voyage-rerank-dense
reranker candidates: f5v-voyage-rerank, f5vf-voyage-lite, f5vd-voyage-rerank-dense
G6-13: reported only; no threshold proposed (D-32)
no activation: no profile, binding, chunking profile, default or site variable was changed (D-32)
G6-16: preview deployment, report only; no budget read
parity with arm 0 (full): 278 of 280
R after: 42994 chunks, lexical version 2, legacy vectors 42167, profile vectors 0, statistics none, active profile openai-3-small-1536
G6-5: PASS
backup sha256: 5af9ba189c286a78474143df75739c7b14fd407cd246485000f3e0eb5793e4ea
backup: `site-ladder/11-11/r6-20261220/backup-11-11.tar.gz.part00` and `.part01` in `eval-artifacts` (69889213 bytes in two parts, the bucket refuses one object of that size), uploaded create-only through the proxy-injected finance storage key and read back equal
ladder runs recorded

## Restore (R6-2, 2026-12-20)

restore applied by the orchestrator session 01X342shLsAZx6PYph2vA7hc on this session's list; no deployment of any environment redeployed
names re-read 2026-12-20T16:05 (not decrypted): Preview 26 names sha256 3973aaa39d84438f17df857163266fa708babb40721642c650b6a779d4658d41 (equal to `preview values recorded`, the two owner-made Sensitive entries below left out); Production 30 names sha256 aeb6cdf789565fe06580007a20dd37fc423194b7b15d8da60aadcf37f36b68e9 (equal to `production values read`)
preview restored: yes
eval route on Preview after the end: absent
production values unchanged: yes
pending the owner (dashboard; the connector has no delete, and a bypass revoke needs its value): delete the 26 entries parked in development with the comment "11-11 lock entry, parked in development at restore 2026-12-20" or "11-11 ... (lock); removed at restore"; delete Preview RAG_EVAL_SECRET (tsKwLHJ5tpc6xTcj) and Preview VOYAGE_API_KEY (7f6L3wk5aRksFFiW) if the owner agrees; remove the project domain rag-fin-eval.laoxiang.app; revoke the bypasses "11-11 r6 (revoke after run)" (created 2026-12-18T22:26Z) and "11-11 (revoke after run)" (created 2026-12-16T21:14Z), and decide on the bypass without a note (created 2026-12-16T21:05Z)
local processes after the end: none running
