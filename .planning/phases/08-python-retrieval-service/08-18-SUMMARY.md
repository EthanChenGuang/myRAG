---
phase: 08-python-retrieval-service
plan: 18
subsystem: hosting-decision
tags: [owner-checkpoint, latency-probe, d-22, d-25, d-29, d-30]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-17 host candidates and latency probe"
provides:
  - "08-HOST-PROBE.md: measured p50/p95 per candidate and direction, resources created and deleted, owner choice"
  - "D-22 decided: AWS Lambda on demand + Function URL, eu-west-1"
affects: [08-20, 08-21, 08-22, 08-23, 08-24, 08-25, stage-5]

key-files:
  created:
    - .planning/phases/08-python-retrieval-service/08-HOST-PROBE.md
    - .planning/phases/08-python-retrieval-service/probe/ (aws.sh, azure.sh, railway.sh, probe-core.cjs, lambda-index.cjs, aca-server.cjs)
  modified:
    - .planning/phases/08-python-retrieval-service/08-HOST-CANDIDATES.md
    - .planning/phases/08-python-retrieval-service/08-CONTEXT.md

key-decisions:
  - "Sidecar host: AWS Lambda on demand with a Function URL, eu-west-1 (owner, 2026-12-06)"
  - "Development prefers free options; production may move to Lightsail container Nano in eu-west-1"

completed: 2026-12-06
---

# 08-18 Summary: host probe and choice

## Task 1: approval
Owner's words, typed in the executor session: 「探测：azure、aws、vercel」 (2026-12-04), 「现在开发阶段，尽量使用免费的方案」 and 「同意。」 (2026-12-05, which narrowed the probe to free options), 「Azure跳过」, and 「可不可以 Railway 测一次真实的延迟，在阿姆斯特丹的数据中心？」 (2026-12-06). Every probe cost was stated before it ran, and every one was under $0.10.

## Task 2: measurements (n = 100 per row; full tables in 08-HOST-PROBE.md)

| | sidecar to Supabase eu-west-1 (TCP handshake to the pooler) p50 | Vercel dub1 to sidecar, reuse on p50/p95 | reuse off p50/p95 |
|---|---|---|---|
| AWS Lambda eu-west-1 | 1.8 ms | 13.8 / 17.7 ms | 18.6 / 22.6 ms |
| Railway EU West (Amsterdam) | 17.5 ms | 31.4 / 44.3 ms | 70.7 / 79.4 ms |
| Vercel dub1 (baseline: TS today) | 2.2 ms | n/a | n/a |

Findings:
- Research assumption A15 is false. The unauthenticated Supabase REST root answers 401 at the Cloudflare edge, so the first "to Supabase" rows measured the nearest POP. The probe now does a TCP handshake to the eu-west-1 pooler, sending no bytes and no credential.
- Railway silently ran in US East: `multiRegionConfig` needs the Pro plan. The owner set the single region to Amsterdam in the dashboard.
- A Lambda Function URL with auth NONE needs both `lambda:InvokeFunctionUrl` and `lambda:InvokeFunction` (`--invoked-via-function-url`, AWS CLI ≥ 2.43); older CLIs fail silently in `probe/aws.sh`.
- Cold starts were not measured separately; all Lambda rows are warm.

The desktop app refused the WSL folder ("Folders on network locations can't be added"), so the owner ran the AWS and Railway scripts in WSL and pasted the timing-only output. The Vercel probe ran through the session's Vercel tool. Azure was skipped by the owner (CLI not installed; cross-provider).

## Task 3: decision
「选 lambda-eu-west-1」 (2026-12-06). This is recorded in 08-CONTEXT.md and 08-HOST-PROBE.md.

## Teardown
Every probe resource was deleted (AWS by `aws.sh down`: `functions left: 0`, `role left: no`; Railway and Vercel through their dashboards, confirmed by the owner). Vercel `get_project` answers 404, and the old Railway domain answers 404. Actual cost: $0 on Vercel and Lambda; Railway usage of about 20 minutes, well under $0.05.

## Gates
- `grep -c p95 08-HOST-PROBE.md` > 0
- The probe scripts were smoke-tested locally (bundle `/health` and `/run`, TCP mode against a local server); `bash -n` on every script.
- No TypeScript or Python product code changed, so tsc, vitest and pytest were not rerun.

## Deviations
- The probe target changed from the REST root to a TCP handshake to the pooler (A15 false).
- The owner-run scripts and their CommonJS probe copy live under the phase directory (`probe/`). They are not in `scripts/rag/`, which keeps the tested probe (https only).
- Railway was added at the owner's request; it is not in the D-30 candidate list.

## For stage 4 and 5
- Deploy descriptor: Lambda on demand, eu-west-1. Fail loudly if the Function URL permissions are incomplete.
- Stage 5 latency reports cold and warm requests separately, or keeps the function warm.
