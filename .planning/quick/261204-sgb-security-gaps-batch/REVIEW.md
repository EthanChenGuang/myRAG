---
status: issues_found
depth: deep
reviewed: 2026-12-04T01:44:25Z
critical: 0
warning: 1
info: 7
total: 8
scopes:
  - diff: origin/main...origin/exec/quick-batch-security-gaps (head 494f209b, quick 261204-sgb)
  - diff: origin/main...origin/fix/review-access-sets-recompute (head 09975204, migration 0993)
files_reviewed_list:
  - supabase/migrations/1023_source_recheck_access_groups.sql
  - supabase/migrations/0410_security_definer_rpc_grants.sql
  - src/lib/rag/retrieval/source-recheck.ts
  - src/lib/rag/backend/factory.ts
  - src/lib/rag/tenant/access-startup.ts
  - src/lib/rag/backend/pgvector.ts
  - src/lib/rag/v2/stages/search.ts
  - src/lib/rag/monitor/deliver.ts
  - src/app/api/rag/admin/judge-calibration/export/route.ts
  - src/lib/rag/judge/calibration-export.ts
  - src/lib/rag/index.ts
  - src/lib/env.ts
  - scripts/init-env.js
  - scripts/config-server.js
  - scripts/rag/env-manifest.json
  - config/rag/settings-classification.json
  - eval/config/rag-eval-env.json
  - src/lib/nango/sharepoint/delta.ts
  - src/lib/nango/sharepoint/sync.ts
  - supabase/migrations/0993_review_items_relabel_access_sets.sql (branch fix/review-access-sets-recompute)
  - supabase/migrations/0410_security_definer_rpc_grants.sql (branch fix/review-access-sets-recompute)
---

# Quick 261204-sgb + debug fix 0993: Code Review Report

**Reviewed:** 2026-12-04T01:44:25Z
**Depth:** deep
**Files Reviewed:** 21
**Status:** issues_found (no critical; one warning, on 0993)

## Summary

Review only; no fixer was run. Two diffs:

1. `origin/main...origin/exec/quick-batch-security-gaps` (494f209b): the six sgb fixes.
2. `origin/main...origin/fix/review-access-sets-recompute` (09975204): migration 0993 (see the section at the end).

**sgb assessment: clean for security.** Findings below are Info only.

- **1023 `rag_source_recheck`.** It follows the 0930/0931 pattern exactly:
  - `access_scope_required` (42501) without keys while `rag_access_enforced()`.
  - `access_keys_empty` (22023) for an empty array or one holding NULL.
  - With keys, both `c.access_groups && keys` and `d.access_groups && keys`; `p_access_all` skips the check.
  - It stays SECURITY DEFINER with `SET search_path = ''`, schema-qualified names and `OPERATOR(pg_catalog.&&)`.
  - Grants: REVOKE from PUBLIC, anon and authenticated; GRANT to service_role. 0410 has a guarded entry for the new signature.
  - Every overload is dropped by catalog lookup, so exactly one exists after apply. Idempotent.
  - The tenant comes only from `p_tenant_key` (`rag_assert_tenant_key`, both `c.tenant_key` and `d.tenant_key`).
  - `accessRpcArgs` returns `{}` when access is off, so the RPC arguments are byte-identical to main.
  - The admin case sends `['all'], true`, so enforcement never sees NULL keys.
- **Access startup.** `effectiveBackendCapabilities` intersects the capabilities of pgvector and of each external backend selected under v2. An unbuildable backend counts as declaring nothing, so the check fails closed.
- **Monitor webhook.** It is never sent unsigned: with no secret or a short one, the channel is recorded `disabled` and one warning is logged, with no URL or secret in it. The secret check sits once per run.
- **Judge export ack.**
  - Multi-tenant export returns 403 after the admin guard and before any read.
  - Only the literal `true` counts. Single-tenant mode is unchanged.
  - The variable is mirrored in `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (all three templates), `scripts/rag/env-manifest.json` (from which the Config UI renders it), `config/rag/settings-classification.json` and `eval/config/rag-eval-env.json`. `.env.local` is not committed.
- **SharePoint delta tokens.** Clearing is scoped by the connection row id and the Graph delta feed. It runs only on a completely resolved drive list, and a failed clear logs a truncated message only.
- **BM25 DF outcome.** The change is a pure meta/trace fix with no retrieval change.
- **Logs.** The new lines carry counts, codes and truncated error messages only.

**Tests run (foreground, both tenancy modes where applicable):**

- sgb branch, DB (`node --import tsx --test`):
  - `source-recheck`, `source-recheck-external`, `access-catalog-sentinel`, `search-rpc-grants-pglite`, `definer-search-path-pglite`, `search-path-empty`: 84 tests, 82 pass, 2 skipped (conditional skips), 0 fail.
  - `schema-equality`, `purge-grants`, `hybrid-grants`: 81 tests, 80 pass, 1 skipped, 0 fail.
- sgb branch, vitest:
  - The 7 touched test files: 118/118 pass.
  - Every test file importing a changed module (45 files): 724 pass, 17 skipped, 0 fail.
- sgb branch, checks: `check-config` (296), `check-settings-classification` (244) and `check-rag-boundary` are ok.
- 0993 branch, DB (separate worktree):
  - `review-items-relabel-access-sets`, `review-chunks-live-access`, `access-migrations-apply`: 24/24 pass.
  - `review-items-hardening`, `definer-search-path-pglite`, `search-path-empty`: 56/56 pass.

## Info (sgb)

### IN-01: Re-running 0723 after 1023 leaves two overloads, and the access-off call becomes ambiguous

**File:** `supabase/migrations/1023_source_recheck_access_groups.sql:7`

**Issue:** 0723 drops only `(text, uuid[])`, so after a re-run both `(text, uuid[])` and `(text, uuid[], text[], boolean)` exist.

- With access off, `sourceRecheck` sends two named arguments, which PostgREST cannot resolve (PGRST203). The stage then errors and nothing leaks.
- With access on, the four-argument call still resolves, so the filtered body is used.
- The header documents the re-run order (1023, then 0410).

**Fix:** Optional. Make 0723 drop by catalog lookup as well, or add 1023 to the AGENTS.md 6.3 re-run list (see IN-04).

### IN-02: Access startup reports `not_ready` when a selected external backend cannot be built, although pgvector would answer filtered

**File:** `src/lib/rag/backend/factory.ts:332`

**Issue:** Take `RAG_DOC_ACCESS_GROUPS=on`, `RAG_PIPELINE=v2` and `RAG_RETRIEVAL_BACKEND=qdrant` with Qdrant settings missing.

- `getQdrantReadClient()` throws inside `buildExternal`.
- `backend_without_access_filter` is pushed, and all retrieval is blocked with "knowledge base temporarily unavailable".
- Before this change, the request fell back to pgvector, degraded.

This is fail-closed, so it is safe, but it is an availability change. The reason code also names a missing filter rather than a build failure. A failed build is not cached, so the 30 s recheck retries it.

**Fix:** Optional. Push a distinct reason (e.g. `backend_unavailable`) so operators can tell a misconfiguration from a missing filter.

### IN-03: An alert whose webhook was recorded `disabled` for a missing secret is never retried after the secret is set

**File:** `src/lib/rag/monitor/deliver.ts:163`

**Issue:** This matches the existing no-URL behaviour and is listed in the sgb SUMMARY under Deferred. Only alerts raised while the secret was missing are affected.

**Fix:** Optional. Record that state as `pending` (not attempted) instead of `disabled`, so the next run delivers once a valid secret is set.

### IN-04: AGENTS.md has no re-run notes for 1023 (and 0993)

**File:** `AGENTS.md` (Phase 6.3 and Phase 4.3 sections)

**Issue:** The operator re-run order for these migrations lives only in their SQL headers:

- after 0723, re-run 1023, then 0410;
- 0993 after 0990, then 0410.

**Fix:** Update AGENTS.md when the owner asks for documentation changes.

### IN-05: Vendor inventory `judge` row does not mention the new ack

**File:** `config/rag/vendor-data-flow.json`

**Issue:** The SUMMARY defers this on purpose: the row covers the whole eval harness.

**Fix:** Owner decision; regenerate `docs/vendor-data-flow.md` if it changes.

---

## 0993: review items follow a document relabel (`fix/review-access-sets-recompute`)

**Assessment: correct and fail-closed for new relabels. No path widens access.**

**SQL hygiene**

- SECURITY INVOKER with `SET search_path = ''`, schema-qualified names and `pg_catalog.` operators.
- REVOKE from PUBLIC, anon and authenticated; GRANT to service_role. There is a guarded 0410 entry.
- Idempotent: `CREATE OR REPLACE` plus `DROP TRIGGER IF EXISTS`, and the trigger is skipped with a NOTICE when `rag_review_items` or `rag_review_access_sets` is missing.
- No overloads are involved.

**Who fires it**

- `rag_documents_access_guard` (0923) lets only `service_role`, `postgres` and `supabase_admin` change `access_groups`. All three bypass RLS, so the INVOKER UPDATE on `rag_review_items` always sees every row of the tenant: no silent RLS skip.
- A client relabel raises in the BEFORE guard, so this AFTER trigger never runs.
- `rag_set_document_access_groups` (0927) and group deletion (0924) update every version of the lineage. The trigger fires per row, so items naming a superseded version id are narrowed too.

**Cannot widen**

- The new label is only appended, and `rag_caller_reads_access_sets` requires every set to be covered.
- A widening relabel such as `[g:A]` to `[all]` adds `["all"]`, which is ANDed with the old `["g:A"]`.

**NULL and empty values**

- A NULL or empty label goes through `coalesce(…, '{}')` and becomes `[[]]`. Non-strict normalisation then turns it into the unknown group key, which only tenant admins read: fail closed.
- `NEW.tenant_key IS NULL` returns early. `documents.tenant_key` is a generated column (`s:default`, `o:<org>` or `u:<user>`) and is never NULL in practice, so this is not a fail-open.
- Items with `access_sets IS NULL` stay NULL. Under 0990's policy they are readable only by tenant admins while access is enforced, and by everyone only while access is off (labels are not enforced then).
- An item with `[]` (vacuously readable) gets one real set appended, so it narrows.
- More than 200 sets after the append collapses to `[unknown]` in non-strict mode: admin-only, fail closed.

**Matching**

- The trigger matches `candidates[].document_id`, `snapshot.document_ids` and `snapshot.chunk_ids`, mirroring the 0984 backfill's matching.
- The tenant is constrained by `i.tenant_key = NEW.tenant_key`.

**Defaults off**

- Nothing changes until a label actually changes (`WHEN OLD.access_groups IS DISTINCT FROM NEW.access_groups`).
- Labels change only through the access-groups admin paths. With `RAG_DOC_ACCESS_GROUPS=off` no relabel route runs, so behaviour is byte-identical.

**Logs:** none added.

## Warnings (0993)

### WR-01: Items already stale before 0993 is applied stay readable by experts outside the narrowed label

**File:** `supabase/migrations/0993_review_items_relabel_access_sets.sql:33` (no backfill block)

**Issue:** The NF-3 leak this migration closes is already present in any database that narrowed a label before 0993 is applied. For example, a group-B expert still reads the masked query and candidates of items for a document now labelled `[g:A]`.

- The debug doc's operator note says these items are "not retro-fixed", and a same-key re-save does not fire the trigger.
- The 0984/0990 backfills only fill NULL sets.

The residual exposure is masked query text plus candidate ids, not chunk text, which stays behind the live `rag_chunks_visible` check.

**Fix:** Add an idempotent backfill to 0993 after the trigger. It is safe because appending a set never widens:

```sql
UPDATE public.rag_review_items AS i
SET access_sets = public.rag_review_access_sets(
      i.tenant_key,
      i.access_sets || (
        SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(coalesce(d.access_groups, '{}'::text[]))), '[]'::jsonb)
        FROM public.documents d
        WHERE d.tenant_key = i.tenant_key AND d.id::text IN (/* same three id sources as the trigger */)
      ),
      NULL, false)
WHERE i.access_sets IS NOT NULL AND pg_catalog.jsonb_typeof(i.access_sets) = 'array';
```

Add a DB test that writes an item, narrows the label with the trigger absent, applies 0993, and asserts that the outside expert loses access.

## Info (0993)

### IN-06: A concurrent writer can miss a relabel (READ COMMITTED race)

**File:** `supabase/migrations/0993_review_items_relabel_access_sets.sql:33`

**Issue:** This needs a writer (`rag_mine_failed_queries`, `rag_enqueue_review_item` or the 0988 writers) to run at the same moment as a relabel:

1. The writer computes `access_sets` from a document label read before the relabel commits.
2. The writer inserts after the trigger's UPDATE has run.
3. The new item keeps the old, wider label.

The window is small and the writers are batch jobs.

**Fix:** Optional. Lock the referenced document rows in the writers (`SELECT … FOR SHARE`), or re-run the WR-01 backfill from the weekly mining job.

### IN-07: Per-row trigger cost on bulk relabels

**File:** `supabase/migrations/0993_review_items_relabel_access_sets.sql:50`

**Issue:** Each changed document row scans every review item of its tenant and expands three jsonb arrays per item. The `ch.id::text = lower(...)` join also cannot use the chunk primary key.

A group delete (0924) or a connector permission sync that relabels many lineages costs O(documents × items).

**Fix:** Optional. Compare `ch.id = (e #>> '{}')::uuid` behind a uuid-shape check, or switch to a statement-level trigger with a transition table.

### IN-08: Sets accumulate on every distinct relabel

**File:** `supabase/migrations/0993_review_items_relabel_access_sets.sql:34`

**Issue:** Distinct labels are appended and never removed.

- After a narrow-then-widen sequence, the item stays at the intersection; tenant admins can still read it. This is a documented design choice.
- Past 200 distinct sets the item collapses to admin-only. That is fail-closed, but it can surprise an expert.

**Fix:** None required; worth a line in AGENTS.md (IN-04).

---

_Reviewed: 2026-12-04T01:44:25Z_
_Reviewer: Claude (gsd-code-reviewer, inline)_
_Depth: deep_
