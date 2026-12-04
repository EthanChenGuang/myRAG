---
phase: 08-python-retrieval-service
plan: 17
subsystem: hosting-preparation
tags: [owner-checkpoint, host-candidates, latency-probe, d-22, d-30, d-37]
status: partial

requires:
  - phase: 08-python-retrieval-service
    provides: "08-16 stage-3 gate PASS"
provides:
  - "08-HOST-CANDIDATES.md: measured regions, candidates and rejected platforms"
  - "scripts/rag/latency-probe.mjs (nearestRank, probe, CLI --target --n --reuse)"
  - "scripts/rag/latency-probe-server.mjs (GET /health, GET /probe; PROBE_SECRET, PROBE_TARGETS, PORT)"
affects: [08-18]

key-files:
  created:
    - .planning/phases/08-python-retrieval-service/08-HOST-CANDIDATES.md
    - scripts/rag/latency-probe.mjs
    - scripts/rag/latency-probe-server.mjs
    - scripts/tests/latency-probe.node-test.mjs
  modified: []

key-decisions:
  - "Stage 3 accepted by the owner (2026-12-04)"
  - "Region read through the session tools (owner: approved: tools)"

completed: 2026-12-04
---

# 08-17 Summary: go-ahead, region read, candidates, latency probe

## Task 1: owner checkpoint (done)
The stage-3 gate result and `08-STAGE-3-REPORT.md` were shown to the owner in the executor session before anything else, together with the 08-19 decisions. The orchestrator's relay was not taken as the go-ahead. The owner typed on 2026-12-04: 「验收；approved: tools；context-in-ts、stage-record-only、retrieve-only」. Stage 3 is accepted, and the read is done through the session's Supabase and Vercel tools. No live read happened before this answer.

## Task 2: regions and candidates (partial)
- Vercel `myrag` and `rag-med`: the latest deployments' `regions` are both dub1.
- PROD Supabase: eu-west-1.
- **Medical Supabase: not read.** The session's Supabase tool refused (`You do not have permission to perform this action`); the project is not in the account the tool can see. Following the boundary rule, nothing else was tried. The owner is asked to read Project Settings → General and type the region string. The candidate check does not depend on it, but the note on a single shared sidecar does.
- Vendor facts were read on the vendors' own pages on 2026-12-04, with a link per fact. Two candidates were dropped: App Runner is closed to new customers, and Heroku's Common Runtime `eu` is not confirmed as Ireland. Fly.io, Koyeb and Railway appear only in the rejected table.

## Task 3: latency probe (done, TDD)
- RED `b97d2f68` (10 tests, all failing on assertions against stubs). GREEN `c86685b8`.
- The client follows the nearest-rank rule of `rag_eval.report.nearest_rank`. It makes sequential requests (one connection with reuse on, one per request with reuse off). A 401 counts as a completed round trip; a refused connection counts as an error. It follows no redirect, accepts https only (loopback http only when a caller sets `allowLoopbackHttp`, which only the tests do) and sends no credential.
- The server answers 503 for a secret under 32 characters, 401 for a missing or wrong `x-probe-secret` (constant-time compare), and 400 for a target outside the start-time allow-list or a bad `n`/`reuse`. Its replies hold timings and status counts only.
- Imports: `node:` built-ins only.

## Gates
- `node --test scripts/tests/latency-probe.node-test.mjs`: 10 pass, 0 fail
- `node scripts/ci/check-rag-boundary.mjs`: ok, 3198 files, 0 violations
- `grep -c "eu-west-1\|Ireland\|Dublin" 08-HOST-CANDIDATES.md`: 11
- tsc/vitest not run: no TypeScript under `src/` changed.

## Open
- The medical Supabase region string, from the owner.

## Deviations
- The medical region could not be read with the session tools (permission refused). It is recorded as pending, not inferred by another route.
