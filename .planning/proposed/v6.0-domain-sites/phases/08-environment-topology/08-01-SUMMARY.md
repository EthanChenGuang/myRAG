---
phase: 08-environment-topology
plan: 01
id: v6-08-01
subsystem: docs
tags: [environments, topology, runbook, domain-map]
requires:
  - phase: 08-environment-topology
    provides: scripts/ops/environments.json (v6-08-03)
provides:
  - .planning/ENVIRONMENTS.md (seven sections; table generated from the registry)
  - corrected .planning/OWNER-LIVE-RUNBOOK.md (medical site, links to topology, go-live, costs)
  - handoffs/08-01-standing-rules-wording.md (for the orchestrator)
affects: [v6-08-04, v6-08-05, v6-08-06, v6-08-07]
actuals:
  tasks: 2
  commits: 3
requirements-completed: [ENV-01 (documents), ENV-07 (runbook), ENV-08 (record)]
completed: 2026-12-16
---

# v6-08-01 Summary

## Commits
- 8c033a4de Task 1: `.planning/ENVIRONMENTS.md` (Environments, Lifecycle of a domain, Domain map, How a release moves, Isolation rules, Transition, Related). Table rows generated from `scripts/ops/environments.json`; staging reads `reference pending (plan 08-06)` and domain `pending (plan 08-06)`.
- a2356effe Task 2: `.planning/OWNER-LIVE-RUNBOOK.md` and the hand-off note.

## Runbook changes
- The `**EVAL 部署**` line is replaced by the `**医疗站点**` line (topology section 7 wording, adjusted: `rag-med.laoxiang.app`, Vercel `rag-med`, database `myrag-medical`, pre-launch, v5.0 checks and 07-42 stay until `myrag-staging` exists), plus three link lines (ENVIRONMENTS, GO-LIVE-RUNBOOK, ENVIRONMENT-COSTS).
- `https://myrag-medical-eval.vercel.app` -> `https://rag-med.laoxiang.app` (3 places, incl. the Nango webhook address).
- Every standalone `EVAL` naming the medical project -> `医疗站点` (identifiers such as `RAG_EVAL_SECRET` untouched). No other line changed.

## Hand-off for the orchestrator
- Paste the block in `handoffs/08-01-standing-rules-wording.md` into `handoff/standing-rules.md`; E-2 (v6-08-06) may reword its first line.

## Deviations
- The domain map includes the general subdomain `myrag.laoxiang.app` (unchanged after go-live) next to the three domain subdomains, so every registry domain appears.
- `GO-LIVE-RUNBOOK.md` (v6-08-04) and `ENVIRONMENT-COSTS.md` (v6-08-05) are linked by path; 08-05 is not on this branch.

## Gates run
- Both task verifies (registry values in the document; section, links, no email; old address gone; no product-path change): pass.
- Documents only; no code gates needed.
