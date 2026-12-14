---
phase: 06-query-layer-llamaindex-langchain
plan: 52
subsystem: rag-query-layer-latency
status: complete
tags: [query-layer, latency, dub1, A-12, gap-closure]
requires: ["06-47", "06-48", "06-51", "06-54", "06-57", "06-58"]
provides:
  - "dub1 per-transform latency of the query LLM (numbers only) and the registered rule's proposal (fit false, owner decides in 06-55)"
affects: ["06-53", "06-55", "06-56"]
---

# 06-52 SUMMARY: dub1 query-LLM latency measured, proposal written

The latency of the four query transforms was measured once from Vercel region `dub1`, with 856 calls (855 ok, 1 condense timeout). The registered rule turned the numbers into a proposal: timeouts condense 2250, translate 1750, decompose 1950 and expand 2000 ms, with a group cap of 2000 ms.

`fit` is false and nothing is selected, so the choice between keep_2000, one_step and two_step is the owner's in plan 06-55. The record `eval/decisions/06-query-timeouts.md` reads `awaiting_decision` and its owner lines are empty. No decision file was written.

Measured p50/p95 in ms (n = 211 after the warm-up drop):
- condense 985/2016
- translate 1100/1579
- decompose 1004/1768
- expand 1111/1779

Today's limits are 600, 600, 800 and 700 ms. Only decompose had any calls within its limit (15.6%).

## Record lines

06-52 source anchor: ok; commit=f39932c5b707543319afea757cf696e5bf7ad59c; manifest_sha256=2f33afe5455a1c5a07fc71389dd91c0c0b370c8c491509384c618cf2fae802d4; files=40
06-52 build: ok; bundle_sha256=2b4942b3469d038dbe898f5d999c5d188cf0dbae1a15ab50ef70a83938af0555; first_party_files=4; requests=856
06-52 prompt language: decompose_changed=2; expand_changed=2; of_each=214
06-52 requests: sha256=9c0dff4c0e7918eaf2078492ae43f5472949fabc22180291c6c64ddd9892bcc4; equals_anchor=yes; schemas_equal_native=yes
06-52 wire: ok; x_title=myRAG; bodies=4; equals_anchor=yes
06-52 deploy start: received; source=owner_in_executing_session
06-52 push: done; repo=myrag-dub1-probe; branch=probe; commit=446b63d281c5f3b96f61dfcd6afc249deb91cc10
06-52 probe: ready; region=dub1; unsigned=401; stale=401; status=200; probe_id=match; host=myrag-dub1-probe-8335fa7gg-chenguangregis-gmailcoms-projects.vercel.app; commit=446b63d281c5f3b96f61dfcd6afc249deb91cc10
06-52 calls start: received; source=owner_in_executing_session
06-52 cleanup: probe_branch_deleted=no; key_file_deleted=yes; owner_asked=yes; probe_gone_check=plan_06-55_task_1

The builder passed the enabled languages of the placeholder environment (zh, en, it) to `rewriteReferenceLanguage` as its fourth argument and rendered every decompose and expand request as a turn condense did not rewrite. The two changed requests per transform are the items `xl-zh-en-01` and `xl-zh-it-02`, as at planning time.

## Task 1 notes

- The probe, its requests, the signing key (mode 600) and the three deploy files exist only under the git-ignored `eval/out/06-52-dub1/`. Nothing is pushed, and nothing of the probe is tracked.
- Bundle allow-list: exactly the four permitted files (`llm.ts`, `env.ts`, `logger.ts`, `contracts.generated.ts`).
- The bundle expires 48 h after the build. If the owner's deploy start words come later, Task 1 is repeated locally with a new key.
- Throwaway repository precondition: `myrag-dub1-probe` did not exist when Task 1 ran (`probe_source_unreachable`). The build ran anyway, on the dispatcher's instruction (free, local). `git ls-remote` on that repository is checked again before the Task 3 push.
- Probe-local type fixes: `app-name.ts` carries `export {}` so it type-checks as a module, and `bundle.mts` imports `tests/setup-env.ts` statically. Behaviour is unchanged.

## Gates run (Task 1)

- `node --import tsx --test eval/out/06-52-dub1/probe/probe.test.mts`: 7 of 7 passed. These cover the refusals, numbers only, the sample plan, the schemas, the request pin, the wire pin and loading the bundle with no node_modules.
- `npx tsc --noEmit -p eval/out/06-52-dub1/probe/tsconfig.json`: 0 errors.

## Tasks 2 and 3 notes

- The owner typed `START 06-52 DEPLOY PROBE` in this executing session. Before that, the owner gave this session full permissions for the setup ("我给你所有的权限").
- On that basis the executor used Vercel MCP tools, which the plan otherwise excludes. They were used for the throwaway project `myrag-dub1-probe` only:
  - turned Vercel Authentication off;
  - set `autoExposeSystemEnvs` to true;
  - read the environment variable names, without decrypting any value;
  - listed the project's deployments.
- No site project was touched.
- The owner created the repository, the key and the project import in the browser. The session's GitHub app cannot create repositories, and the Vercel API cannot link the repository because the account has no GitHub login connection.
- GitHub's deployments API refuses this session (403). Step (2) of Task 3 was therefore done from Vercel instead: exactly one Vercel project (`myrag-dub1-probe`) is connected to the throwaway repository.
- The probe commit's author is the owner's GitHub noreply address, so that Vercel builds it.

## Task 4 and 5 notes

- Before the owner typed `START 06-52 DUB1 CALLS`, the text shown named these points:
  - The prompt-language change of plan 06-57 is the planner's choice, with no owner decision behind it. The counts of the `06-52 prompt language:` line were shown: decompose 2 of 214, expand 2 of 214.
  - The registration was amended three times before any measurement. The third amendment was authorised by the orchestrator session, not the owner, and the text said what it registers.
  - The three corrections after the 06-57 code review were decided by the orchestrator session, not the owner, and change none of the 856 requests.
  - The source anchor of 2026-12-14, the changed default application name (the probe keeps `myRAG`), and the two translate requests.
- The registered rule tool requires `--calls` as well as `--stats` (the plan text omitted it). The untracked call record was passed with it. The rule tool is unchanged.
- **Clean-up:**
  - The signing key file, the probe sources, the deploy directory, `requests.json` and `probe-meta.json` are deleted. The call record, `bundle-report.json` and `requests-report.json` stay untracked under `eval/out/06-52-dub1/`.
  - The `probe` branch of the throwaway repository could not be deleted. This session's git proxy drops ref deletions ("remote end hung up", 5 tries) and its API answers 403. With the key gone, the probe answers no request.
  - The owner is asked to delete the Vercel project `myrag-dub1-probe`, the repository `myrag-dub1-probe` (which removes the branch) and the OpenRouter key `dub1-probe`. Plan 06-55 Task 1 checks that the probe is gone.
- Bundle expiry (`not_after`): 2026-12-16T11:55:35Z.

## Gates run (Tasks 3 to 5)

- The Task 3 automated verify exited 0, and so did the Task 5 automated verify.
- No product code, test or config file changed. Only the SUMMARY, the two numbers-only report files and the measurement record were committed, so the tsc, vitest and boundary gates were not rerun.

## Deviations

- At the owner's request ("我给你所有的权限"), Vercel MCP tools were used on the throwaway project only, as listed under Tasks 2 and 3.
- The throwaway `probe` branch is not deleted (proxy refusal). It goes away when the owner deletes the repository.
- The registered rule tool was called with `--calls`, which it requires.
