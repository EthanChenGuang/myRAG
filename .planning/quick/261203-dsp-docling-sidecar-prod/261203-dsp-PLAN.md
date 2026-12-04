---
quick_id: 261203-dsp
slug: docling-sidecar-prod
mode: quick
base: main
plans: ["261203-dsp-01", "261203-dsp-02"]
---

# Quick 261203-dsp: Docling sidecar in production (plan index)

Owner request (2026-12-02): 「想让线上也能解析 PDF，需要部署 Docling 侧车并配上 RAG_SIDECAR_URL、RAG_SIDECAR_SECRET。」

**Goal:** the medical site (Vercel rag-med) and then the production site (Vercel myrag) parse uploaded PDFs online through one shared, always-on Docling sidecar on Railway, each site with its own secret, so that no site can read another site's parse results and one site's secret can be rotated or revoked without touching the other. With the variables removed, every site behaves exactly as today.

This file is the index. Executors run the two plans below; this file has no tasks of its own.

## Plans and waves

| Wave | Plan | Autonomous | Depends on | Who | What |
|---|---|---|---|---|---|
| 1 | [261203-dsp-01-PLAN.md](261203-dsp-01-PLAN.md) | yes | - | one executor (Opus), branch `exec/261203-dsp-01` from `main` | Sidecar only (`rag-sidecar/`): per-site secrets `RAG_SIDECAR_SECRET_<SITE>` with parse jobs bound to their creator (404 for other sites, also for expired jobs), `/ready` reasons `sidecar_secret_invalid` and `shared_cache_not_isolated`, labels-only startup line, single-secret behaviour unchanged (existing tests unmodified, worker_env.py untouched); `Dockerfile.railway`, `railway.json` and an equality test; names-only `.env.example` lines; TDD with RED commits failing on assertions; SUMMARY with the sidecar env reference. |
| 2 | [261203-dsp-02-PLAN.md](261203-dsp-02-PLAN.md) | no | 261203-dsp-01 merged into main | owner (checkpoints) plus an agent for pre-flight and read-only checks | Railway host, medical site connect and proof uploads, legacy parity smoke, production connect, optional Docling-first on production, cost check, SUMMARY with rollback, rotation and add-a-site runbooks. |

Plan 02 has seven tasks, more than the usual three: five are owner checkpoints paced by the owner, and splitting them into more plans would add hand-offs without saving context. Plan 01 is merged through the normal merge train (its PR runs pr-smoke, including the sidecar suite and the legacy smokes) before plan 02 starts, because Railway builds from `main`.

## Decision record (orchestrator recommendations, not the owner's signature)

| ID | Recommendation | Adjusted by | Owner start phrase |
|---|---|---|---|
| D1 | Railway, EU West (Amsterdam), 4 GB / 2 vCPU, always-on, about 22-26 USD/month plus Hobby 5 USD; Fly.io as the alternative | A4 (Railway build files) | 「开始部署 Docling 侧车 Railway 每月上限 30 美元」 |
| D2 | Medical site first, production second after the medical proof | A5 (proof set, smoke) | 「先医疗站接侧车」, then 「正式站接侧车」 |
| D3 | One shared sidecar, each site with its own secret, jobs readable only by their creator | A1 (env design), A2 (no shared cache, 1 replica, no sleeping) | 「共用一个侧车」 |
| D4 | Production Docling first, existing chain as fallback, behind a switch | A3 (config-only `RAG_PARSER=docling`; connecting the sidecar on prod is already a behaviour change) | 「正式站改用 Docling 优先」 |

The owner can overturn any of these; each owner step in plan 02 starts only on its phrase.

Planner decision recorded in plan 01 (A2 guard): **refuse, not warn**. Site secrets plus `REDIS_URL` make `/ready` answer 503 `shared_cache_not_isolated` (Railway's deploy healthcheck then keeps the bad configuration from going live) and the `/v1/cache/*` routes answer 503 with the same code at request time. A startup warning was rejected because it leaves the cross-site cache path open.

## Owner actions, in order (all in plan 02)

1. 「开始部署 Docling 侧车 Railway 每月上限 30 美元」 + 「共用一个侧车」: Railway Hobby plan, usage alert 25 USD and hard limit 30 USD (https://railway.com/workspace/usage), project from the GitHub repo (https://railway.com/new), Root Directory `rag-sidecar`, config file `/rag-sidecar/railway.json`, 4 GB / 2 vCPU, sealed `RAG_SIDECAR_SECRET_MED` (generated locally with `openssl rand -hex 32`), `PORT` = `8000`, generated domain. Never set `RAG_SIDECAR_SECRET`, `REDIS_URL`, `RAG_INGEST_WORKER` or any Supabase variable on the host.
2. 「先医疗站接侧车」: on rag-med (https://vercel.com/chenguangregis-gmailcoms-projects/rag-med/settings/environment-variables) set `RAG_SIDECAR_URL` and `RAG_SIDECAR_SECRET` (the MED value, Sensitive) for Production and Preview, redeploy, run the admin provider test.
3. Proof uploads on the medical site: three public PDFs one at a time (small, medium, large with resume), one file above 5 MB to record the pre-existing 4.5 MB Vercel limit.
4. 「正式站接侧车」 (after the proof passed): sealed `RAG_SIDECAR_SECRET_PROD` on Railway (off-hours), then `RAG_SIDECAR_URL` and `RAG_SIDECAR_SECRET` (the PROD value) on myrag (https://vercel.com/chenguangregis-gmailcoms-projects/myrag/settings/environment-variables), redeploy, provider test on both sites, one upload.
5. 「正式站改用 Docling 优先」 (optional, separate): `RAG_PARSER` = `docling` on myrag, redeploy, one upload.
6. Report the Railway usage figures for the cost check.

Agents run no paid step and change no production configuration; they prepare files and verify read-only (public curl, Railway/Vercel/Supabase read tools, SELECT-only SQL). No secret value ever goes into chat, the repository or a SUMMARY.

## Gates

- Plan 01: sidecar pytest in the CI form (`uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q`), existing test files byte-identical, `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`, scope guard (only `rag-sidecar/` and this folder changed). Vitest not applicable (no TypeScript change).
- Plan 02: legacy parity smokes in the pr-smoke CI form on the deployed main SHA (`paired.all_zero` true, both modes); host probes; proof SQL; provider tests.

## Rollback (summary; full runbook in plan 02)

Remove `RAG_PARSER` (prod), `RAG_SIDECAR_URL` and `RAG_SIDECAR_SECRET` from the Vercel project and redeploy, then remove the Railway service. No data migration. Plan 01's code is inert while only `RAG_SIDECAR_SECRET` is set.

## Source coverage audit

| Source | ID | Item | Plan | Status |
|---|---|---|---|---|
| GOAL | - | Online PDF parsing through a deployed Docling sidecar with RAG_SIDECAR_URL / RAG_SIDECAR_SECRET | 01, 02 | COVERED |
| CONTEXT | D1 | Railway EU West host, 4 GB / 2 vCPU, always-on, cap | 01 Task 3, 02 Task 2 | COVERED |
| CONTEXT | D2 | Medical first, production after the proof | 02 Tasks 3-5 | COVERED |
| CONTEXT | D3 | Shared sidecar, own secret per site, creator-only job reads | 01 Tasks 1-2, 02 Tasks 2 and 5 | COVERED |
| CONTEXT | D4 | Docling first on production behind a switch | 02 Task 6 | COVERED |
| CONTEXT | A1 | `RAG_SIDECAR_SECRET_<SITE>`, validity rules, /ready reason, expired binding, worker single-secret, sidecar-only variables | 01 Tasks 1-2, 4 | COVERED |
| CONTEXT | A2 | REDIS_URL unset on the shared host, 1 replica, no sleeping | 01 Tasks 2-3, 02 Task 2 | COVERED |
| CONTEXT | A3 | Config-only RAG_PARSER; prod connect is a behaviour change; rollback removes URL, secret and RAG_PARSER | 02 Tasks 5-6, rollback runbook | COVERED |
| CONTEXT | A4 | Dockerfile.railway, railway.json, equality test | 01 Task 3 | COVERED |
| CONTEXT | A5 | Proof PDFs with sha256 pre-check, resume case, above-4.5 MB record, smoke in CI form | 02 Tasks 1 and 4 | COVERED |
| CONTEXT | A6 | No README edit; runbook in plan and SUMMARY | 01 Task 4, 02 Task 7 | COVERED |
| CONTEXT | implication | Worker stays off; legal and finance added by one variable; rollback without migration | 01 Tasks 1-2, 02 Task 2 and runbooks | COVERED |
| RESEARCH | Q1 | Constant-time compare without early exit, owner on expired records, labels-only log, per-route 404 parity | 01 Tasks 1-2 | COVERED |
| RESEARCH | Q4 | Resume loop, 4.5 MB Vercel limit (report only) | 02 Task 4 | COVERED |
| RESEARCH | Q5 | No build target and no bind mounts on Railway, PORT, config file absolute path, dockerfilePath fallback, sealed variables, usage limits | 01 Task 3, 02 Task 2 | COVERED |
| RESEARCH | Q6, Q7 | Duplicate pre-check SQL, read-only result SQL, legacy smokes in CI form | 02 Tasks 1 and 4 | COVERED |
| RESEARCH | R1-R8 | Build path, throughput and memory, restarts, queue starvation, internal routes exposure, shared cache, data on rented host, body limit | 01 threat model, 02 Tasks 2-4 and threat model | COVERED (R4 per-credential queue share deferred as research recommended) |
| RESEARCH | A8 | OMP_NUM_THREADS tuning (assumed) | 02 Task 4 note | COVERED (optional) |

Excluded by CONTEXT/RESEARCH: legal (rag-leg) and finance site setup, sidecar ingest worker and async ingestion, raising the Vercel 4.5 MB limit, README_RAG_PIPELINE.md and AGENTS.md edits (need the orchestrator's documentation OK).
