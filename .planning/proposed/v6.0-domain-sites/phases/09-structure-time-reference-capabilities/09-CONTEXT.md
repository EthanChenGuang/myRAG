# Phase 9: Structure, Time & Reference Capabilities - Context

**Status:** PROPOSED. This file holds the context of one plan only: plan 09-01, the chunking-profile retire and purge command (Phase 9 request 22 of `08.1-PHASE9-REQUESTS.md`). The phase's own detailed planning (CAP-01 to CAP-12, after plan 10-07) adds its decisions below these when it runs; nothing here decides them.
**Gathered:** 2026-12-04, by the planning session of branch `plan/chunking-cleanup` (base `plan/medical-chunking` at `0f0352fa`)
**Mode:** auto (no question asked). The decisions are the orchestrator's brief to this session (`session_01Jf64a4whAqBZZohmEdvkMm`, 2026-12-04), which relays the owner's acceptance of recommendation C-S7 (`08.1-OWNER-POINTS.md`, relayed answers table: "a domain-neutral cleanup command (Phase 9 request 22); the deletion itself stays an owner checkpoint"). They are recorded as relayed, not as the owner's direct words.

<domain>
## Phase Boundary

Plan 09-01 is product code on trunk: one operator command, its SQL functions in one new migration, and their tests. It is domain-neutral: no site, tenant, corpus or profile id of any deployment appears in `src/`, `scripts/`, `tests/`, `config/` or `supabase/`. It is planned ahead of the rest of Phase 9 because the owner accepted C-S7; it depends on no CAP requirement and no CAP requirement depends on it.

Why it exists (from `08.1-30-RESEARCH.md`, sections "Cleanup: what exists and what does not", "Runtime State Inventory", pitfalls 1 and 6): the product has no command or function that retires a chunking profile or deletes its rows. `retired` is a status value nothing writes. `chunking_profiles` is keyed `(id, doc_type)` and has no tenant column. On one deployment, by counts relayed on 2026-12-04 and not verified by this session, roughly six sevenths of the rows in the one `document_chunks` HNSW index are variant rows of six inactive profiles plus rows that are not current, and the dense leg, which filters after the index scan, likely comes back short. Those numbers size the problem; they are not a test input and never enter the repository as fixtures.

This planning session wrote plans only: no product code, no database access, no paid call, no pull request.
</domain>

<decisions>
## Decisions

### Request 22 (plan 09-01)

- **D-01: One plan, on trunk, domain-neutral.** One plan delivers a retire command for a chunking profile and a purge of rows that serve nobody. It is a Phase 9 capability (request 22); the phase and plan number follow the repository's conventions.
- **D-02: Command surface.** The command extends the existing chunking CLI, in the shape `npm run rag:chunking -- retire --profile <id> [--tenant <key>] [--dry-run | --apply]`, plus a purge of stale rows (rows of versions that are not current). The exact subcommand and flag names are the planner's, within the repository's CLI conventions.
- **D-03: Report first.** Every destructive path prints a report with counts before it changes anything and counts after it has run. Without `--apply` the command stops after the report, with the exit code the repository's report-first commands use. `--dry-run` only counts.
- **D-04: Tenant guard, service role, migration.** Every new SQL function is service_role only and checks the tenant key the way the repository's tenant guard does. The schema change is one idempotent migration in the next free number; `1026` is taken on trunk. The number is reserved after a scan of every origin branch and of the migration map.
- **D-05: Derived stores and external vector stores.** The purge reaches every store that holds rows derived from the deleted chunks, through the purge hooks or the store inventory, and the copies in Weaviate and Qdrant through the vector sync outbox.
- **D-06: Refusals.** The command refuses the active profile, and any profile that a running rollout or a comparison arm reads.
- **D-07: Tests in both tenancy modes.** The tests run against the single-tenant and the multi-tenant schema.
- **D-08: Index and storage guidance.** The plan gives the operator the REINDEX and VACUUM guidance that makes the deletion effective for the vector index, and says what each step locks.
- **D-09: Owner checkpoint for the live apply.** Applying the migration to a live database and running the purge with `--apply` on it are the owner's steps, behind a checkpoint that asks for a backup note first. A purge cannot be undone. No session starts either.

### Claude's discretion

- Whether retire and purge are one subcommand or two, the batch size and the batching mechanism, the report format, and the function names.
- Whether the command needs an environment switch at all: it does nothing unless an operator invokes it with `--apply`.
- The requirement id the plan carries (Phase 9 has no CAP id for request 22).
</decisions>

<deferred>
## Deferred

- A Config UI panel for retire and purge.
- Any automatic cleanup at publish, at activation or on a schedule.
- Per-tenant chunking profiles (a tenant column on `chunking_profiles`).
- The cleanup of a named deployment: it is the owner's run of this command, recorded by plan 08.1-32 under rule G32-9, and no part of plan 09-01.
</deferred>

<canonical_refs>
## References

- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-PHASE9-REQUESTS.md`, row 22
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-OWNER-POINTS.md`, section "D-58", checkpoint C-S7 and the relayed answers table
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-30-RESEARCH.md`, sections "Cleanup: what exists and what does not", "Runtime State Inventory", "Common Pitfalls" 1, 3 and 6
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-GATES.md`, rule G32-9 (what the owner's cleanup record reads) and G30-12
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-32-PLAN.md`, task 3 (the hand-off `handoffs/08.1-32-profile-retire-purge.md`, not written yet)
- `AGENTS.md`, section 6 (chunking profiles, purge hooks and store inventory, vector sync, rollouts, migration re-run rules)
</canonical_refs>
