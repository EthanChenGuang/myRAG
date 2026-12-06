---
phase: 08-python-retrieval-service
plan: 07
subsystem: retrieve-contract
tags: [python, token, contract, owner-decision]

requires:
  - phase: 08
    provides: "08-06 owner approval of stage 1"
provides:
  - "the owner's choice for the signed tenant token and the /v1/retrieve request contract: option body-hash"
affects: [08-08, 08-09]

actuals:
  tasks: 1
  commits: 1

key-decisions:
  - "Option body-hash (planned design): the token carries bh, the SHA-256 of the exact request payload string; Python hashes the string it received, compares, then parses it"
  - "No claim added or dropped"
---

# Phase 8 Plan 07: Token and request contract decision — Summary

The owner chose option **`body-hash`**: the signed tenant token is bound to the whole request body.

## Owner decision

- Date: 2026-12-02
- Owner's words (verbatim, typed in the orchestrator session and relayed by the orchestrator): 「令牌绑定整个请求体；修 gitignore」
- Selected option id: `body-hash`
- Claim changes: none. The claims are as planned: `v` (1), `aud` (`rag-retrieve`), `iat`, `exp` (60 s), `jti`, `tk`, `uid`, `oid`, `pf`, `am`, `ak`, `ash`, plus `bh`.

Because the answer is the planned design and changes no claim, plans 08-08 and 08-09 run as written; neither needs to be re-planned.

The second half of the answer (修 gitignore, "fix the gitignore") is a separate housekeeping item. The `.gitignore` rule now also covers per-run harness output under `eval/reports/**/harness/`, and is committed on its own.

## Properties that hold under every option (D-10, D-11)

- Python never receives a bare tenant key.
- The token is minted only by Next.js, from a `TenantScope`.
- It has its own audience `rag-retrieve`, its own secret of at least 32 characters, a 60-second lifetime, a version claim, and `iat`/`exp` with a 30-second clock-skew rule.
- Tenant key, access mode and access keys come from the token only; the request body can only narrow them.

## Deviations

None. This plan changes no file except this SUMMARY.

## Self-Check: PASSED
