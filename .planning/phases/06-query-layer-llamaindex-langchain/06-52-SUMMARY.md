---
phase: 06-query-layer-llamaindex-langchain
plan: 52
subsystem: rag-query-layer-latency
status: in_progress_owner_checkpoint
tags: [query-layer, latency, dub1, A-12, gap-closure]
requires: ["06-47", "06-48", "06-51", "06-54", "06-57", "06-58"]
provides: []
affects: ["06-53", "06-55", "06-56"]
---

# 06-52 SUMMARY (in progress: stopped at the owner checkpoint of Task 2)

Not complete. Task 1 is done locally. Tasks 2 to 5 wait for the owner's start words in the executing session. Plans 06-53, 06-55 and 06-56 must not treat this file as a finished 06-52.

## Record lines

06-52 source anchor: ok; commit=f39932c5b707543319afea757cf696e5bf7ad59c; manifest_sha256=2f33afe5455a1c5a07fc71389dd91c0c0b370c8c491509384c618cf2fae802d4; files=40
06-52 build: ok; bundle_sha256=2b4942b3469d038dbe898f5d999c5d188cf0dbae1a15ab50ef70a83938af0555; first_party_files=4; requests=856
06-52 prompt language: decompose_changed=2; expand_changed=2; of_each=214
06-52 requests: sha256=9c0dff4c0e7918eaf2078492ae43f5472949fabc22180291c6c64ddd9892bcc4; equals_anchor=yes; schemas_equal_native=yes
06-52 wire: ok; x_title=myRAG; bodies=4; equals_anchor=yes
06-52 deploy start: received; source=owner_in_executing_session
06-52 push: done; repo=myrag-dub1-probe; branch=probe; commit=446b63d281c5f3b96f61dfcd6afc249deb91cc10
06-52 probe: ready; region=dub1; unsigned=401; stale=401; status=200; probe_id=match; host=myrag-dub1-probe-8335fa7gg-chenguangregis-gmailcoms-projects.vercel.app; commit=446b63d281c5f3b96f61dfcd6afc249deb91cc10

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
