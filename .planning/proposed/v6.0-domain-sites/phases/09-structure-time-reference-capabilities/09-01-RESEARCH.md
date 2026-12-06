# Phase 9, plan 09-01: chunking profile retire and purge command - Research

**Researched:** 2026-12-04
**Domain:** PostgreSQL data deletion behind a report-first operator CLI (chunking profile registry, derived stores, pgvector HNSW)
**Confidence:** HIGH for what exists in the repository (read this session, cited as `path:line`). MEDIUM for PostgreSQL and pgvector behaviour (documentation). LOW for anything about a live database (this session had no database access).
**Branch read:** `plan/chunking-cleanup` at `0f0352fa`. Trunk-only files were read with `git show origin/main:<path>` (`origin/main` at `842ea7b8f`). In product paths trunk differs from this branch by `supabase/migrations/1026_medical_lexical_latency.sql` and five files under `tests/rag-db/` (verified with `git diff --stat HEAD origin/main`).

<user_constraints>
## User Constraints (from 09-CONTEXT.md)

### Locked Decisions

- **D-01: One plan, on trunk, domain-neutral.** One plan delivers a retire command for a chunking profile and a purge of rows that serve nobody. It is a Phase 9 capability (request 22); the phase and plan number follow the repository's conventions.
- **D-02: Command surface.** The command extends the existing chunking CLI, in the shape `npm run rag:chunking -- retire --profile <id> [--tenant <key>] [--dry-run | --apply]`, plus a purge of stale rows (rows of versions that are not current). The exact subcommand and flag names are the planner's, within the repository's CLI conventions.
- **D-03: Report first.** Every destructive path prints a report with counts before it changes anything and counts after it has run. Without `--apply` the command stops after the report, with the exit code the repository's report-first commands use. `--dry-run` only counts.
- **D-04: Tenant guard, service role, migration.** Every new SQL function is service_role only and checks the tenant key the way the repository's tenant guard does. The schema change is one idempotent migration in the next free number; `1026` is taken on trunk. The number is reserved after a scan of every origin branch and of the migration map.
- **D-05: Derived stores and external vector stores.** The purge reaches every store that holds rows derived from the deleted chunks, through the purge hooks or the store inventory, and the copies in Weaviate and Qdrant through the vector sync outbox.
- **D-06: Refusals.** The command refuses the active profile, and any profile that a running rollout or a comparison arm reads.
- **D-07: Tests in both tenancy modes.** The tests run against the single-tenant and the multi-tenant schema.
- **D-08: Index and storage guidance.** The plan gives the operator the REINDEX and VACUUM guidance that makes the deletion effective for the vector index, and says what each step locks.
- **D-09: Owner checkpoint for the live apply.** Applying the migration to a live database and running the purge with `--apply` on it are the owner's steps, behind a checkpoint that asks for a backup note first. A purge cannot be undone. No session starts either.

### Claude's Discretion

- Whether retire and purge are one subcommand or two, the batch size and the batching mechanism, the report format, and the function names.
- Whether the command needs an environment switch at all: it does nothing unless an operator invokes it with `--apply`.
- The requirement id the plan carries (Phase 9 has no CAP id for request 22).

### Deferred Ideas (OUT OF SCOPE)

- A Config UI panel for retire and purge.
- Any automatic cleanup at publish, at activation or on a schedule.
- Per-tenant chunking profiles (a tenant column on `chunking_profiles`).
- The cleanup of a named deployment: it is the owner's run of this command, recorded by plan 08.1-32 under rule G32-9, and no part of plan 09-01.
</user_constraints>

<phase_requirements>
## Phase Requirements

No requirement id exists for request 22 (CAP-01 to CAP-12 and DOM-07 do not cover it). Suggested id for the plan frontmatter: `P9-R22` (Phase 9, request 22 of `08.1-PHASE9-REQUESTS.md` row 22).

| ID | Description | Research support |
|----|-------------|------------------|
| D-01 | One domain-neutral plan on trunk | Section "Files the plan will create or modify"; neutral fixtures (D-41 rule seen in `origin/main:tests/rag-db/live-profile-filter.test.mts:6-10`) |
| D-02 | Extend `rag:chunking` | Section A.4 (CLI), "Recommended design" |
| D-03 | Report first | Section A.4 (conventions of `rag:rules`, `rag:attributes`, `rag:vector-sync`), "Recommended design" |
| D-04 | Tenant guard, service role, one migration | Sections D and F.22 |
| D-05 | Derived stores, external stores | Section B |
| D-06 | Refusals | Section C |
| D-07 | Both tenancy modes | Section F.19, "Validation Architecture" |
| D-08 | REINDEX and VACUUM guidance | Section E.17 |
| D-09 | Owner checkpoint | "Recommended design", "What is left to the operator" |
</phase_requirements>

## Summary: the findings that change the plan

1. **`status = 'variant'` does not mean "inactive".** A trigger stores every non-legacy chunk row that would be `ready` as `variant`, also when its profile is the active one [VERIFIED: supabase/migrations/0404_document_parents.sql:51-67: `IF NEW.chunking_profile_id IS DISTINCT FROM 'legacy' AND NEW.status = 'ready' THEN NEW.status := 'variant'`]. The purge and its report must select by `chunking_profile_id` and the registry status, never by `status = 'variant'`.

2. **"Rows with `is_current = false`" is not one class, and several classes can come back.** A not-current version becomes current again through publish, upload approval, a released publish hold, a rebuild rollback, a rollout restore, and the undo of a confirmed supersession [VERIFIED: 0806_supersession.sql:604-608, 438-439, 320-321; 0809_rebuild_batches.sql:506-510; 0744_rag_rollouts.sql:279-283; 0803_publish_hold.sql:205]. Superseded versions are also read by history retrieval on the lexical leg [VERIFIED: origin/main:supabase/migrations/1026_medical_lexical_latency.sql:399-409]. A blanket delete of not-current rows would break those paths and the as-of goal of Phase 9 itself (ROADMAP.md Phase 9, success criterion 3). The stale purge must work on named classes of versions. See C.12 and open question 1.

3. **Only rows that carry a vector take space in the HNSW index, and a normal publish already nulls the vectors of the version it replaces.** [VERIFIED: 0806_supersession.sql:599-600: `UPDATE public.document_chunks c SET is_current = false, embedding = NULL WHERE c.document_id = previous.id; DELETE FROM public.chunk_embeddings ...`] [CITED: pgvector README, Troubleshooting: "`NULL` vectors are not indexed"]. Not-current rows that still carry vectors come from other paths: versions that were written and never published (processing, held, pending review, quarantined, failed), a version published into a retired lineage (0806:570-571 keeps the vectors), and a lineage retired by a confirmed supersession link (0806:324-325 keeps the vectors). Which of these holds the rows counted on one deployment (08.1-30-RESEARCH.md:504) cannot be told without a read of that database [ASSUMED].

4. **The purge hooks cannot be reused for a profile purge, with one exception.** Every `rag_purge_hook_*` is keyed by lineage or document and acts on the whole document: for example `rag_purge_hook_identifiers` nulls the identifiers of every chunk of the document and `rag_purge_hook_table_rows` deletes all of its table rows [VERIFIED: 0854_identifier_index.sql:55-78; 0864_purge_hooks.sql:27-57]. Calling them for a profile purge would damage the serving rows. `rag_purge_foreign_stores` must not be called at all: it also taints fine-tuned model versions and removes supersession and rebuild records [VERIFIED: 1021_injection_verdicts.sql:262-263, 272-290]. The exception is `rag_purge_hook_lexical_stats(p_tenant_key, NULL, '{}')`, which is tenant-wide, accepts a NULL lineage and an empty id list, and folds the staged deletes [VERIFIED: 0905_lexical_cluster_df.sql:1052-1092].

5. **A plain `DELETE FROM document_chunks` already does most of the derived-store work.** Six stores cascade by chunk id, and four statement triggers handle the vector sync outbox, duplicate clusters, lexical statistics and scope centroids (section B.5). The stores that need their own delete are `rag_table_rows` (it carries `chunking_profile_id`, no chunk foreign key), `document_parents`, `rag_rebuild_saved_vectors` (chunk id without a foreign key) and, by choice, `rag_injection_verdicts`.

6. **Delete children before parents.** `document_chunks.parent_id` references `document_parents (id) ON DELETE SET NULL` [VERIFIED: 0404_document_parents.sql:26]. Deleting parents first would run an UPDATE on every child and fire every UPDATE trigger of `document_chunks`.

7. **One foreign key has no index.** `rag_dup_clusters.representative_chunk_id REFERENCES document_chunks (id) ON DELETE SET NULL` has no index on that column [VERIFIED: 0853_dup_clusters.sql:36, 44-45; no other index on the table in any migration]. Each deleted chunk row runs one unindexed lookup in `rag_dup_clusters`. With the table empty it costs nothing. With many clusters it makes a large purge crawl. The migration should add a small partial index on that column (it does not touch `document_chunks`).

8. **External vector stores never held the rows this command deletes.** A point is written only for a servable row: current, of the active profile of its doc type (or the legacy fallback), of a current ready document [VERIFIED: 0704_rag_validate_chunks.sql:14-42]. The chunk delete trigger still enqueues one `document` outbox row per document and enabled target, and the drain re-syncs that document; with no enabled target the trigger returns at once [VERIFIED: 0702_vector_sync_triggers.sql:126-145, 13-56]. The purge enqueues nothing itself.

9. **Any chunk delete of a tenant clears that tenant's scope centroids.** [VERIFIED: 0983_scope_gate_functions.sql:399-409, 290-306.] After a purge the operator rebuilds them with `npm run rag:scope-centroids -- --tenant <key>` when `RAG_SCOPE_GATE` is in use.

10. **Retire then purge is the safe order, and `retired` is already honoured everywhere it matters.** Nothing writes `retired` today. The publish dual write, the profile writer, rechunk, decision recording, rollback, activation and the rollout map all already refuse or skip a retired profile (section A.1). So retire is one registry UPDATE, and a purge that requires `status = 'retired'` cannot race a writer except for one in-flight call (E.18).

11. **No durable record says "a comparison arm reads this profile".** A comparison arm is a per-request override on the eval route (`retrieval_overrides.chunking_profile_by_doc_type`) and leaves nothing in the database [VERIFIED: src/lib/rag/v2/overrides.ts:39-59; eval/src/rag_eval/sweep/chunking.py:393]. D-06 can be met honestly only with an explicit operator hold recorded in the registry, next to the automatic refusals for the active profile, a running rollout and an open rebuild run (C.11).

12. **The new migration can redefine nothing, so it needs no re-run rule, and no new index on `document_chunks`.** New functions plus four nullable columns on `chunking_profiles` and one index on `rag_dup_clusters` are enough. Existing indexes support the batches (E.16). `tests/rag-db/schema-equality.test.mts:272-296` then requires only that the file is idempotent and that it adds a function, column, constraint or trigger.

**Primary recommendation:** two new subcommands on `rag:chunking` (`retire`, deployment-wide registry change; `purge`, per tenant, in bounded document batches driven by the CLI) plus one read-only `usage` report, all through new SECURITY INVOKER, service-role-only functions in migration `1027`; the stale scope deletes only versions with status `failed` by default and reports every other class without touching it.

## Project Constraints (from CLAUDE.md and AGENTS.md)

- Match existing patterns; strict TypeScript; validate inputs; structured errors (AGENTS.md section 4).
- Keep comments minimal. Touch documentation only where the task needs it: a new command and migration need AGENTS.md section 6 and section 16 and README_RAG_PIPELINE.md.
- A new `.env.local` variable must be mirrored in `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` and the Config UI. This plan should add **no** variable (see "Recommended design").
- Never commit secrets, real phone numbers, customer data, tenant keys or corpus text. Fixtures use neutral generated tokens.
- Every new component is reversible by a switch, except that a purge cannot be undone: that is why D-03 and D-09 exist.
- Tenant isolation must not weaken; external vector stores always filter by tenant.
- Log lines carry a bracketed prefix (`[RAG Chunking]`) with ids, counts and codes only, never stored text or a key.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json` passes with zero errors; lint; `node scripts/ci/check-rag-boundary.mjs`; `node scripts/ci/check-zod-isolation.mjs`.
- All knowledge-base access stays inside `src/lib/rag/`.
- GSD workflow: product edits happen only through a GSD command; this file is planning output.

## A. The chunking-profile registry today

### A.1 `chunking_profiles`: columns, statuses, writers and readers of `retired`

Table, created once and never altered by a later migration (`grep "ALTER TABLE.*chunking_profiles"` over `supabase/migrations/` finds only `ENABLE ROW LEVEL SECURITY`) [VERIFIED: supabase/migrations/0406_chunking_profiles.sql:5-24]:

```sql
CREATE TABLE IF NOT EXISTS chunking_profiles (
  id text NOT NULL,
  doc_type text NOT NULL,
  child_tokens integer NOT NULL CONSTRAINT chunking_profiles_child_tokens_check CHECK (child_tokens > 0),
  parent_mode text NOT NULL CONSTRAINT chunking_profiles_parent_mode_check CHECK (parent_mode IN ('none', 'structure', 'fixed')),
  parent_tokens integer,
  status text NOT NULL CONSTRAINT chunking_profiles_status_check CHECK (status IN ('building', 'ready', 'active', 'retired')),
  preset text NOT NULL CONSTRAINT chunking_profiles_preset_check CHECK (preset IN ('128/512', '256/1024', '256/2048', 'custom')),
  previous_active_id text,
  eval_evidence jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  activated_by text,
  PRIMARY KEY (id, doc_type),
  ...
);
CREATE UNIQUE INDEX IF NOT EXISTS chunking_profiles_single_active ON chunking_profiles (doc_type) WHERE status = 'active';
```

- Key `(id, doc_type)`. No tenant column. A profile id is unique only per doc type (0413_chunking_activation.sql:10).
- One active profile per doc type, deployment-wide (0406:26).
- RLS on, no policy; `REVOKE ALL ... FROM PUBLIC, anon, authenticated; GRANT ALL ... TO service_role` (0406:38-40).
- `legacy` is seeded `active` for each of the six doc types (0406:28-36) and its id is reserved (0413:337-339).

Who writes each status:

| Status | Written by | Evidence |
|--------|-----------|----------|
| `building` | `rag_create_chunking_profile` | 0413_chunking_activation.sql:359-360 |
| `ready` | `rag_rechunk_finish_run` (building to ready when no current ready document of the type is missing children, in any tenant); activation (the previous active one); rollback (the rolled-back one) | 0425_search_path_empty.sql:2312-2315; 0413:509; 0413:552 |
| `active` | the 0406 seed for `legacy`; `rag_activate_chunking_profile`; `rag_rollback_chunking_profile` | 0406:28-36; 0413:510-512; 0413:553-555 |
| `retired` | **nothing** | searched `'retired'` in `supabase/migrations/`, `src/`, `scripts/`, `eval/`: only readers |

Readers that already refuse or skip `retired`:

| Reader | Behaviour | Evidence |
|--------|-----------|----------|
| Profile writer `rag_write_profile_chunks` | selects the profile with `cp.status <> 'retired'`; otherwise raises `chunking_profile_unsupported` | 0801_phase32_columns_checks.sql:552-555 (newest body) |
| Rechunk start | `rechunk_refused: profile_retired` (55000) | 0425_search_path_empty.sql:2455-2457; src/lib/rag/ingest/rechunk/run.ts:845 |
| Rechunk gap record | refuses a retired profile | 0425_search_path_empty.sql:2416 |
| Decision recording | `invalid_decision: the profile is retired` | 0413:401-403 |
| Activation | `chunking_activation_refused:not_ready (status retired)` | 0413:460-462 |
| Rollback | a retired previous profile is skipped and `legacy` is restored | 0413:546-550 |
| Publish dual write (`RAG_CHUNKING_PUBLISH_WRITE`) | `liveProfilesByDocType` drops `legacy` and `retired`; `live` writes the rest, `active` only the active one | src/lib/rag/ingest/profile-chunks.ts:57-67; src/lib/rag/ingest/stages/embed-write.ts:299-300; src/lib/rag/ingest/config.ts:104-108, 336; src/lib/env.ts:371 |
| Rollout candidate map | `rag_rollout_chunking_map` reads only `status IN ('ready', 'active')` | 0744_rag_rollouts.sql:109-123 |
| Contract and Config UI | `ChunkingProfileStatus = Literal["building", "ready", "active", "retired"]`; the panel has a `status.retired` label | rag-sidecar/src/rag_sidecar/contracts/retrieval.py:25; scripts/config-ui/rag-panels/chunking-profiles.js:58, 848 |

Readers that do **not** look at the status:

- The search override check accepts any profile row that exists, whatever its status [VERIFIED: origin/main:supabase/migrations/1026_medical_lexical_latency.sql:176-181: `IF NOT EXISTS (SELECT 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_key AND cp.id = v_val) THEN RAISE ...`]. After a purge, an eval arm that still names a retired profile silently gets the legacy fallback rows (pitfall 9).
- The effective-profile map uses the active pointer only (section C.9), so a retired profile is never the default.

### A.2 Functions around the registry (newest bodies)

| Function | Newest body | Security, search_path | Grants |
|----------|-------------|-----------------------|--------|
| `rag_list_chunking_profiles()` | 0425_search_path_empty.sql:1823-1845 (first: 0406:42-77) | `STABLE SECURITY DEFINER`, `search_path ''` | service_role (0406:79-80; 0410_security_definer_rpc_grants.sql:417-419) |
| `rag_create_chunking_profile(text, text, integer, text, integer, text)` | 0413:319-364 | SECURITY INVOKER, `search_path = ''` | service_role (0413:650, 656) |
| `rag_record_chunking_decision(text, jsonb)` | 0413:366-408 | SECURITY INVOKER, `''` | service_role |
| `rag_activate_chunking_profile(p_profile_id text, p_actor text, p_doc_type text DEFAULT NULL)` | 0413:410-516 | SECURITY INVOKER, `''`, `SET statement_timeout = '120s'` | service_role |
| `rag_rollback_chunking_profile(p_doc_type text, p_actor text)` | 0413:518-559 | same | service_role |
| `rag_chunking_coverage()` | 0413:561-601 | `STABLE`, SECURITY INVOKER, `''` | service_role |
| `rag_chunking_profile_state()` | 0413:605-632 | same | service_role |
| `rag_rechunk_start_run(text, text, text, boolean)`, `rag_rechunk_finish_run(uuid, text)`, `rag_rechunk_documents`, `rag_rechunk_advance`, `rag_rechunk_gaps`, `rag_rechunk_get_run`, `rag_rechunk_missing`, `rag_rechunk_record_gap` | 0425_search_path_empty.sql:2218-2470 (first: 0412_rechunk_functions.sql) | SECURITY DEFINER, `search_path ''` | service_role |
| `rag_write_profile_chunks(uuid, text, text, jsonb, jsonb, jsonb, boolean, integer)` | 0801_phase32_columns_checks.sql:507 (earlier: 0408:294, 0424:250) | SECURITY DEFINER, `''` | service_role |

Activation and rollback and the previous profile:

- Activation locks every profile row of the doc type (`PERFORM 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_doc_type ORDER BY cp.id FOR UPDATE`, 0413:448), sets the old active one to `ready` (0413:509) and the target to `active` with `previous_active_id = <old active id>` (0413:510-512). It never touches chunk rows (0413:15).
- Rollback sets the active one to `ready` and restores `previous_active_id`, or `legacy` when that is NULL or retired (0413:546-555).
- A retire function should take the same lock in the same order, so it cannot interleave with an activation.

Build runs [VERIFIED: 0408_profile_chunk_writer.sql:19-42]:

- `chunking_build_runs (id, profile_id, doc_type, tenant_key, cursor_document_id, docs_total, docs_done, status, started_at, updated_at)` with `status IN ('running', 'completed', 'incomplete', 'failed', 'cancelled')` and a foreign key `(profile_id, doc_type) REFERENCES chunking_profiles (id, doc_type)`. So a registry row with runs cannot be deleted; retire keeps the row, which is what we want.
- `chunking_build_gaps (run_id, document_id, reason, detail, recorded_at)`, cascade from runs and from documents.
- Nothing in the repository writes `cancelled` (the finish function accepts only `completed` and `failed`, 0425:2289-2291). A crashed CLI leaves a run `running`.

Evidence: `chunking_profiles.eval_evidence` holds one `ChunkingDecision` JSON (0413:405). `rag_chunking_profile_state` reports it as `none`, `passed` or `failed` (0413:625-629).

### A.3 How rows carry the profile

- `document_chunks.chunking_profile_id text NOT NULL DEFAULT 'legacy'` and `parent_id uuid REFERENCES document_parents (id) ON DELETE SET NULL` [VERIFIED: 0404_document_parents.sql:25-27].
- `document_chunks.status` values: `'processing', 'ready', 'variant', 'quarantined', 'failed', 'deleted', 'pending_review'` [VERIFIED: 0801_phase32_columns_checks.sql:50-51]. Document statuses: `'processing', 'ready', 'quarantined', 'failed', 'deleted', 'pending_review'` (0801:46-47).
- `document_parents (id, document_id REFERENCES documents ON DELETE CASCADE, tenant_key, organization_id, version, is_current, chunking_profile_id, section_path, content, token_count, parent_index)` [VERIFIED: 0404:5-17]. It has a profile column and no doc type column. Its `is_current` follows the document row through two triggers (0413:31-72).
- Row ids of a profile are derived from `sha256(document id : profile id : parent|child : index)` (0408:3-5), so a rewrite lands on the same rows.
- A new version of a document is a new `documents` row; chunks belong to one version through `document_id`.
- **Legacy rows** are the rows with `chunking_profile_id = 'legacy'`, written by `rag_write_chunks`. They are the serving rows of every doc type whose active profile is `legacy`, the fallback for any document that has no current row of the effective profile, and the only home of `chunk_kind` `image` and `invoice_header` rows [VERIFIED: origin/main:1026:262-270; 0413:23-26]. A retire or a profile purge must refuse the id `legacy` whatever its status: with another profile active, `legacy` reads `ready` and still serves.
- An inactive profile's row differs from a serving row only by its `chunking_profile_id` not being the effective profile of its `doc_type`. Both are `is_current = true` and (for non-legacy) `status = 'variant'`.

How versions lose vectors, and why some not-current rows keep them:

| Path | What it does to the rows | Evidence |
|------|--------------------------|----------|
| Publish replaces the previous version of the same source key | previous version: `is_current = false, embedding = NULL` on every chunk of every profile, `chunk_embeddings` and backfill gaps deleted | 0806_supersession.sql:592-602 |
| A version published into a lineage retired by a supersession link | stored `ready`, not current, **vectors kept** | 0806:566-578 |
| Confirmed supersession of a lineage | older document and chunks `is_current = false`, **vectors kept**; undo makes them current again | 0806:324-325, 438-439 |
| Version written, not yet published (processing, publish hold of a rebuild batch, `pending_review`, quarantined) | rows carry the document's currency (false) and their vectors | 0801:542-548; 0806:541-552 |
| Failed version | same rows, never publishable: publish raises `document_not_publishable`, the writers raise `document_not_writable` | 0806:553-555; 0801:546-548 |
| Rebuild rollback | the rebuilt version loses its vectors into `rag_rebuild_saved_vectors`; the replaced version gets them back | 0809_rebuild_batches.sql:502-513 |
| Soft delete | `status = 'deleted'`, `embedding = NULL`; "Rows are kept for citations" | 0357_soft_delete.sql:1, 75 |
| Re-embed | touches only `c.is_current AND c.status = 'ready'` rows, so it never refills a not-current row | 0442_reembed_scope.sql:99-100 |

The count on one deployment of about 100,000 not-current rows that carry vectors (08.1-30-RESEARCH.md:504) must come from the "vectors kept" and "never published" rows above. A write of all profiles that hit a time limit before publish (08.1-30-RESEARCH.md:522) is the likely source [ASSUMED: no database read].

### A.4 The CLI and the report-first conventions

`npm run rag:chunking` is `tsx src/lib/rag/chunking/cli.ts` [VERIFIED: package.json:25]. No new npm script is needed.

- Subcommands: `status`, `create`, `record-decision`, `activate`, `rollback` [VERIFIED: src/lib/rag/chunking/cli.ts:32-40].
- Parsing: `parseChunkingArgs(argv)` returns a tagged union (cli.ts:13-19, 61-144); `parseFlags(rest, allowed)` takes only `--flag value` pairs and rejects unknown or repeated flags (cli.ts:42-53). A boolean flag such as `--apply` needs a small extension of this helper.
- Ids are positional (`activate <id> [--doc-type <type>] [--actor <admin user uuid>]`), checked with `PROFILE_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/` and `DOC_TYPE = /^[a-z][a-z0-9_]{0,63}$/` (cli.ts:21-22).
- **It has no `--tenant` flag today.** Tenant key forms elsewhere: `s:default`, `u:<uuid>`, `o:<uuid>` (rechunk CLI; regex in 0425:2442-2443).
- Service-role client: `getRagDeps().adminClient()` inside `call()` (src/lib/rag/chunking/profile-ops.ts:92-105). The CLI refuses without `SUPABASE_SERVICE_ROLE_KEY` (cli.ts:164-167) and loads `.env.local` only when run as a script (cli.ts:277-288).
- Refusals: SQL raises `chunking_activation_refused:<reason>` with SQLSTATE 55000; `profile-ops.ts:74, 99-101` turns the prefix into `ChunkingActivationRefused`; the CLI prints `refused: <reason>` and exits 3 (cli.ts:259-263).
- Exit codes: `0 done, 1 database error or missing service key, 2 wrong arguments or invalid profile or decision, 3 refused by an activation gate` (cli.ts:39). SQLSTATE 22023 maps to exit 2 (cli.ts:269-272).
- Log prefix `[RAG Chunking]`; "Prints profile ids, doc types, statuses, counts and the gate's refusal words only: never a key and never stored text" (cli.ts:152-156).
- Tests: `tests/rag-db/chunking-cli.test.mts` (runs `main()` against a two-tenant PGlite database, 567 lines), `tests/rag-db/chunking-activation.test.mts` (SQL, both modes), `tests/rag/chunking/profile-validate.test.ts` (vitest).

Report-first commands to copy from:

| Command | Flags | Stop after the report | Evidence |
|---------|-------|-----------------------|----------|
| `rag:rules -- import` | `[--dry-run | --apply]`, mutually exclusive | "Without --apply, or with --dry-run, the command stops after the report (exit 2)"; exit codes `0 done, 1 failed, 2 report only, 3 file refused, 64 usage` | src/lib/rag/ingest/rules/cli.ts:13-20, 54 |
| `rag:attributes` | `[--dry-run | --apply]` | same sentence, exit 2 | src/lib/rag/ingest/attributes/cli.ts:15-19, 50 |
| `rag:vector-sync -- rebuild-lexical` | `[--confirm]` | prints the plan, "dry run, nothing written", `return 2`; the same CLI also uses 2 for wrong arguments | src/lib/rag/sync/cli.ts:230-237, 250-260 |
| `rag:translate`, `rag:injection-verdicts` | `[--dry-run] [--budget <USD>]` | exit 2 without `--budget` | src/lib/rag/ingest/translate/cli.ts:17-20; src/lib/rag/security/verdicts-cli.ts:23-26 |
| `rag:lexstats` | `--tenant <key> | --all` | not report-first; shows the per-tenant loop, the tenant listing and hashed keys ("Prints tenant-key hashes and counts only; a raw key only when --tenant named it") | src/lib/rag/lexical/stats-cli.ts:53, 312-357; src/lib/rag/lexical/stats-admin.ts:168-195 |
| `rag:rechunk` | `--profile <id> [--dry-run] [--tenant <key>] [--batch-size 20]` | dry run writes nothing and opens no run | 08.1-30-RESEARCH.md:296-313 (verified there against src/lib/rag/ingest/rechunk/cli.ts:24-28) |
| Lineage purge | `POST /api/rag/admin/documents/[id]/purge` (admin, reason required) | not report-first; whole lineages only | AGENTS.md section 6; supabase/migrations/1015_purge_hardening.sql:26 |

The chunking CLI already uses exit 2 for wrong arguments and 3 for a refusal. The `rag:vector-sync` precedent (2 for wrong arguments and for "report only") lets the new subcommands keep both meanings without a new number.

## B. What a delete of chunk rows touches

### B.5 Triggers and foreign keys

Triggers on `document_chunks` (every one found in `supabase/migrations/` and both setup files; a script enumerated them this session):

| Trigger | Timing and event | Level | Function, migration | On DELETE |
|---------|------------------|-------|---------------------|-----------|
| `rag_chunks_legacy_defaults` | BEFORE INSERT | row | 0305_legacy_compat_triggers.sql:84 | none |
| `rag_guard_direct_insert` | BEFORE INSERT | row | 0991_block_direct_document_insert.sql:37 | none |
| `rag_chunks_x_document_attributes` | BEFORE INSERT | row | 1005_attribute_writers.sql:438 | none |
| `rag_chunk_attribute_header_stamp_x_insert_guard` | BEFORE INSERT | row | 1011_attribute_header_stamp_insert_guard.sql:23 | none |
| `rag_guard_ingest_state`, `rag_guard_phase32_columns`, `rag_guard_phase33_columns` | BEFORE UPDATE | row | 0320_ingest_state_guard.sql:57; 0937_phase32_column_guard.sql:34; 1001_phase33_schema.sql:223 | none |
| `trg_document_chunks_lexical_tsv` | BEFORE INSERT OR UPDATE | row | 0401_lexical_index.sql:65 | none |
| `rag_chunks_profile_status` | BEFORE INSERT OR UPDATE OF status, chunking_profile_id | row | 0404_document_parents.sql:65 | none |
| `rag_chunk_lexical_dict_version`, `rag_chunk_attribute_header_stamp` | BEFORE INSERT OR UPDATE OF metadata | row | 0851_lexical_dict_version.sql:41; 1006_attribute_header.sql:330 | none |
| `document_chunks_access_groups_from_document` | BEFORE INSERT OR UPDATE OF access_groups | row | 0921_access_groups_columns.sql:88 | none |
| `rag_vector_sync_chunks_insert / _update / _delete` | AFTER, one per event | statement | 0702_vector_sync_triggers.sql:380-395 (update body: 0742) | **delete: enqueues one `document` outbox row per distinct (document, tenant) per enabled target; returns at once when no target is enabled** (0702:126-145) |
| `rag_dup_clusters_mark_dirty_delete / _update` | AFTER DELETE, AFTER UPDATE | statement | 0853_dup_clusters.sql:149-159 | **delete: marks the clusters of the deleted rows `dirty`** (0853:99-114) |
| `rag_lexstats_chunks_insert / _update / _delete` | AFTER, one per event | statement | 0901_lexical_stats_triggers.sql:128-143 (bodies: 0905_lexical_cluster_df.sql) | **delete: for a tenant with lexical statistics, stages one `-1` row in `rag_lexical_stats_pending` per deleted row that was `is_current` and `ready` or `variant` with a lexical vector; marks dirty clusters** (0905:256-296) |
| `rag_scope_centroids_chunks_insert / _update / _delete` | AFTER, one per event | statement | 0983_scope_gate_functions.sql:461-476 | **delete: deletes every scope centroid of the tenants of the deleted rows** (0983:399-409, 290-306) |

Triggers on `document_parents`: `rag_document_parents_currency` (BEFORE INSERT OR UPDATE OF is_current, 0413:63) and `document_parents_access_groups_from_document` (BEFORE INSERT OR UPDATE OF access_groups, 0923_access_labels_and_resolution.sql:47). **No DELETE trigger.**

There is no semantic cache trigger on chunks: the cache invalidation triggers are on `documents` (AGENTS.md, Phase 6 section).

Foreign keys that point at chunks or parents [VERIFIED: grep `REFERENCES (public.)?(document_chunks|document_parents)` over all migrations]:

| Referencing column | Action | Index behind it | Evidence |
|--------------------|--------|-----------------|----------|
| `chunk_embeddings.chunk_id` | CASCADE | primary key `(chunk_id, profile_id)` | 0308_chunk_embeddings.sql:11, 19 |
| `embedding_backfill_gaps.chunk_id` | CASCADE | `embedding_backfill_gaps_chunk_idx` | 0308:90, 97 |
| `chunk_translations.chunk_id` | CASCADE (and `chunk_translation_embeddings` cascades from it) | unique `(chunk_id, language)` | 0810_chunk_translations.sql:44, 55 |
| `rag_recaption_items.chunk_id` | CASCADE | `rag_recaption_items_chunk_idx` | 0813_caption_language_recaption.sql:85, 100 |
| `chunk_translation_gaps.chunk_id` | CASCADE | primary key `(chunk_id, language)` | 0820_chunk_translation_producer.sql:28, 37 |
| `rag_dup_chunk_bands.chunk_id` | CASCADE | primary key leads with `chunk_id` | 0857_dup_cluster_functions.sql:29, 35 |
| `rag_dup_clusters.representative_chunk_id` | SET NULL | **none** | 0853_dup_clusters.sql:36, 44-45 |
| `document_chunks.parent_id` to `document_parents` | SET NULL | `idx_document_chunks_parent_id` | 0404:26, 29 |

Per derived store: is a plain delete of chunk rows safe and complete?

| Store | Key | Handled by a plain chunk delete? | What the purge must add |
|-------|-----|----------------------------------|-------------------------|
| `chunk_embeddings`, `embedding_backfill_gaps` | chunk id | yes, cascade | count before the delete (the inventory does the same: "counted before the chunk delete", 1021:228) |
| `chunk_translations`, `chunk_translation_embeddings`, `chunk_translation_gaps` | chunk id | yes, cascade | nothing |
| `rag_recaption_items` | chunk id | yes, cascade | nothing |
| `rag_dup_chunk_bands` | chunk id | yes, cascade | nothing |
| `rag_dup_clusters` | cluster id; members through `document_chunks.dup_cluster_id` | yes: delete trigger marks the cluster dirty, the foreign key clears a deleted representative | `npm run rag:dup-clusters` afterwards only when `RAG_DUP_CLUSTERS` is in use; the missing index (pitfall 2) |
| Lexical statistics (`rag_lexical_stats_pending`, `rag_lexical_df`, `rag_lexical_corpus`, `rag_lexical_cluster_dirty`, `rag_lexical_cluster_units`) | tenant, corpus, chunking profile, language (no document id) | partly: the trigger stages the deltas | call `rag_purge_hook_lexical_stats(tenant, NULL, '{}')` (or `rag_lexstats_compact`) per tenant after its batches; it also marks cluster units whose chunk is gone (0905:1075-1083) |
| Scope centroids (`rag_scope_centroids`) | tenant, embedding profile | yes, but by clearing them | tell the operator to run `rag:scope-centroids` |
| Vector sync outbox | document entity | yes, trigger | nothing; report whether a target is enabled |
| Identifier index | columns `identifiers_norm`, `identifiers_raw` on the chunk row | yes, they go with the row | nothing |
| Access-group copies | column `access_groups` on chunk and parent rows | yes | nothing |
| `rag_table_rows` | `(document_id, chunking_profile_id, table_key, row_index)`, with `chunk_ids uuid[]`; cascade from **documents**, not chunks | **no** | `DELETE ... WHERE tenant_key = $1 AND document_id = ANY ($2) AND chunking_profile_id = $3` (0852_rag_table_rows.sql:24-45; index `rag_table_rows_tenant_document_idx`, 0852:48) |
| `document_parents` | `(document_id, chunking_profile_id)` | **no** | delete the parents of the profile that no remaining child references, after the children |
| `rag_rebuild_saved_vectors` | `(run_id, chunk_id)`, no foreign key; holds vector text | **no** | delete by `(tenant_key, document_id)` and chunk id before the chunk delete (0809_rebuild_batches.sql:68-76) |
| `rag_injection_verdicts` | `(tenant_key, text_sha256, detector, detector_version)`; no chunk or document id | **no** | optional, see below |
| `rag_golden_evidence_index`, `rag_judge_labels` | document id and quote hash | not affected by a profile purge (the document stays) | nothing |
| `rag_semantic_cache` | tenant, key hash, embedding profile; re-checked against the cited documents' current versions | not affected | nothing |
| `rag_answer_records` | each citation carries a text snapshot ("The citation snapshot lives in citations", 0501 header line 2; AGENTS.md Phase 5) | not affected | nothing |
| `rag_review_items` | `candidates[].chunk_id`, `snapshot.chunk_ids` | **no**: ids of deleted chunks stay | open question 3 |
| `rag_retrieval_log` | ids only; listed `exempt` in the inventory | ids stay | nothing |
| `chunking_build_runs`, `chunking_build_gaps` | profile and doc type; document id | not affected; the registry row stays, so the foreign key holds | retire closes `running` runs (recommended) |
| Fine-tune stores | tenant only | not affected; the export reads `is_current AND status = 'ready'` rows, never `variant` rows (1022_finetune_export_keyset.sql:9-11) | nothing; never call `rag_purge_hook_finetune` |

Injection verdicts: the existing hook deletes the verdicts whose hash equals the item text hash of **any** chunk of the purged documents, and accepts that "a verdict that an identical surviving chunk still needs is deleted too; that chunk reads not checked until it is judged again" [VERIFIED: 1021_injection_verdicts.sql:162-193]. For a profile purge the document survives and short documents can have the same text in several profiles, so copying that rule would unflag surviving chunks. Recommended rule: delete a verdict only when no remaining chunk of the tenant has the same item text; find candidates through `idx_document_chunks_tenant_content_hash (tenant_key, content_hash)` (0857:44) and compare the item text. The hash is "the SHA-256 hex of the UTF-8 bytes of content, plus a line break and metadata.image_context when that is a non-empty string" (1021:162-164, 183-187).

### B.6 The Phase 6.3 purge machinery

- `rag_purge_lineage(p_tenant_key text, p_lineage_id uuid, p_actor jsonb, p_reason jsonb)`, newest body 1015_purge_hardening.sql:26; SECURITY DEFINER; it calls `rag_purge_foreign_stores` (1015:172-173), deletes every chunk of every version of the lineage (1015:183), ingestion jobs, parse cache, sync records and the document rows (1015:193-221). It works on whole lineages.
- `rag_purge_foreign_stores(p_tenant_key, p_lineage_id, p_version_ids)`, newest body 1021:272; it requires a non-NULL lineage (1021:284-286) and calls every hook.
- `rag_purge_store_inventory()`, newest body 1021:201-262: one row per relation with `handling` `purge_step`, `cascade` or `exempt` and a reason.
- `rag_purge_verify`, newest body 1021:376, returns `(store, remaining, state)` per store for one lineage.
- `rag_purge_audit` is keyed by lineage with `lineage_id uuid NOT NULL` and `actor_id uuid NOT NULL` (0726_purge_audit.sql:10-30). `rag_admin_audit` needs a `document_id` (0316_quarantine_admin.sql:14-24). Neither fits a profile purge. Tombstones belong to admin lineage purges.
- Hooks, all `(p_tenant_key text, p_lineage_id uuid, p_document_ids uuid[])`: `rag_purge_hook_chunk_translations` (0810:670), `rag_purge_hook_chunk_translation_gaps` (0820), `rag_purge_hook_table_rows` (0864:27), `rag_purge_hook_dup_clusters` (0853:162), `rag_purge_hook_duplicate_clusters` (0864), `rag_purge_hook_identifiers` (0854:55), `rag_purge_hook_supersession` (0806:663), `rag_purge_hook_rebuild` (0809:586), `rag_purge_hook_recaption` (0813), `rag_purge_hook_golden_items` (0976:15), `rag_purge_hook_lexical_stats` (0905:1052), `rag_purge_hook_review_items` (0747:174), `rag_purge_hook_doc_attributes` (1009), `rag_purge_hook_finetune` (0992), `rag_purge_hook_injection_verdicts` (1021:166).

What `tests/rag-db/purge-store-coverage.test.mts` enforces:

- Every public table that references a document, chunk or parent by foreign key, or has a column named like `document_id`, `chunk_id`, `lineage_id` (singular or plural, any prefix), or `source_key`, must be listed in `rag_purge_store_inventory()` (lines 28-51, 78-83).
- Every `cascade` entry must have an ON DELETE CASCADE foreign key (lines 144-163).
- It checks **tables**, not functions. A new function that deletes chunk rows adds no obligation. A new table with such a column would force a new body of `rag_purge_store_inventory()` and a re-run rule. **So the plan should add no table.** A purge needs no cursor table: "delete the next n in scope" is restartable by itself.

Decision: a profile purge deletes by chunk and document id with its own per-store statements, reuses only `rag_purge_hook_lexical_stats`, and never calls `rag_purge_foreign_stores`. D-05's wording "through the purge hooks or the store inventory" is met by walking the inventory (the table above covers each of its `purge_step` and `cascade` relations) and by a test that fails when the inventory gains a relation the purge has no stated handling for (see "Validation Architecture").

### B.7 External vector stores

- A point exists only for a servable row: `rag_vector_sync_document_rows` reads `public.rag_servable_chunks` (0742_vector_sync_access_groups.sql:95-107), and that view admits only current `ready` or `variant` chunks of a current ready document whose profile is the doc type's active profile, plus the two legacy fallbacks [VERIFIED: 0704_rag_validate_chunks.sql:14-42]. Rows of inactive profiles and not-current rows are never synced.
- A chunk delete enqueues the document (0702:126-145). `rag_vector_sync_enqueue` skips an entity that already waits untried (0702:42-52), so repeated batches over one document add at most one pending row per target.
- The drain re-syncs the document: it upserts the servable rows and deletes every store id of the document that is not among them (`planDocumentSync`, src/lib/rag/sync/servable.ts:97-102). For this purge that is a no-op per document.
- Migration 0740 and `rag_vector_sync_purge_status` serve lineage purges (README_RAG_PIPELINE.md:366-373). A profile purge needs neither: no point of the deleted rows exists.
- With no enabled target (pgvector only) the trigger returns before reading a row (0702:136-138).
- A retire does not enqueue a profile row: the chunking trigger fires only when the old or the new status is `active` (0702:346).
- Cost to state in the report: with an external target enabled, a purge over N documents leaves up to N pending outbox rows per target, and the drain re-reads each document. The report should print whether any target is enabled and point to `npm run rag:vector-sync -- status`.

### B.8 Lexical statistics and the other per-profile stores

- Statistics are per tenant, corpus, chunking profile and language: `rag_lexical_df` key `(tenant_key, corpus, lexeme, chunking_profile_id, language)` and `rag_lexical_corpus` key `(tenant_key, corpus, chunking_profile_id, language)` (0900_lexical_stats_schema.sql:51-69).
- The delete trigger stages the removals. `rag_lexstats_compact_tenant` folds them and **deletes** the `df` rows that reach zero and the corpus rows whose chunk count reaches zero (1014_lexstats_compact_tenant_guard.sql:103-114). So after the purge and a compaction a retired profile has no statistics rows left for that tenant. No separate cleanup is needed.
- One staged row per deleted member chunk carries the whole lexeme array (0905:266-273). A large purge of a tenant with statistics enabled writes as many pending rows as it deletes chunks. The purge should fold them per tenant as it goes (the hook compacts up to 200 rounds of 5,000 rows, 0905:1084-1089), or the operator runs `npm run rag:lexstats -- compact --tenant <key>` and then `check`.
- Not-current rows are not members of the statistics (0905:271), so the stale scope stages nothing.
- `rag_lexical_rerank_stats` (0906) only reads these tables.
- Duplicate clusters, identifier index, table rows, translations, injection verdicts, build runs and gaps, coverage: see the table in B.5. `rag_chunking_coverage` keeps listing a retired profile, with zero covered documents after the purge (0413:590-600).

## C. Who reads a profile

### C.9 The active profile and the effective-profile map

- Active is per doc type and deployment-wide (0406:26). More than one profile can be read at a time only through a rollout (per tenant) or an eval override (per request).
- The effective profile of a request, per doc type, is: the override, else the active profile, else `legacy`. It is computed inside `hybrid_search_chunks` into a temp table [VERIFIED: origin/main:1026:242-250] and the same way inside `rag_bm25_search_chunks` (1026:636-645). The same expression without the override defines `rag_servable_chunks` (0704:19-22) and appears in the translation legs (0810:386, 576; 0820:92), the table lookup (0861:131) and the scope centroid rebuild (0987:40).
- App side: `getActiveChunkingProfiles()` reads `rag_list_chunking_profiles` with a 30 second cache (src/lib/rag/chunking/active.ts:7, 91-99); `requestChunkingOverride` picks the eval override for the eval profile and the rollout override otherwise (src/lib/rag/v2/overrides.ts:52-59).
- A row passes the profile test when its profile is the effective one, or it is a legacy `image` or `invoice_header` row, or it is a legacy row of a document that has no current row of the effective profile (1026:262-270).

### C.10 Rollouts

- Tables `rag_rollouts (id, kind, candidate_ref, incumbent_ref, mode, share_percent, salt, state, ...)` and `rag_rollout_tenants` [VERIFIED: 0744_rag_rollouts.sql:17-49]. `kind IN ('embedding_profile', 'chunking_profile', 'rebuild_run')`; `state IN ('active', 'promoted', 'rolled_back', 'cancelled')`; at most one `active` rollout per kind (0744:40). **Running means `state = 'active'`.**
- A chunking rollout names its candidates in `candidate_ref -> 'chunking_profile_ids'`, each entry `'<doc_type>:<profile_id>'` or a bare profile id (0744:107-123, 397-403). The incumbent is stored as `{"chunking_profile_ids": ["<doc_type>:<id>", ...]}` (0744:405-408).
- A tenant on the candidate arm gets the map `rag_rollout_chunking_map(candidate_ref)` as its search override (0744:566; src/lib/rag/rollout/resolve.ts:86-90, 165).
- Migration 0744 is not folded into the setup files; the table exists on any database with every trunk migration.

Exact predicate, "a running rollout reads profile `P` of doc type `D`":

```sql
EXISTS (
  SELECT 1
    FROM public.rag_rollouts r
   WHERE r.kind = 'chunking_profile'
     AND r.state = 'active'
     AND EXISTS (
       SELECT 1
         FROM pg_catalog.jsonb_array_elements_text(
                COALESCE(r.candidate_ref -> 'chunking_profile_ids', '[]'::jsonb)
                || COALESCE(r.incumbent_ref -> 'chunking_profile_ids', '[]'::jsonb)) AS e(entry)
        WHERE e.entry = P OR e.entry = D || ':' || P))
```

The database cannot see `RAG_ROLLOUTS`. A row in state `active` with the switch off reads nothing, but refusing it is the safe side; the operator ends the rollout first (`npm run rag:rollout -- rollback | promote`).

For the stale scope: an active `rebuild_run` rollout (`candidate_ref ->> 'rebuild_run_id'`, 0744:323) holds not-current versions that it can publish or restore.

### C.11 "Comparison arm": what exists and what does not

What can read a non-active profile for evaluation:

- The eval route accepts `retrieval_overrides.chunking_profile_by_doc_type` and maps it to the search override, for the `eval` profile only (src/lib/rag/v2/overrides.ts:39-46, 92-94).
- `python -m rag_eval.sweep chunking` sets that override per request and talks HTTP only (eval/src/rag_eval/sweep/chunking.py:393).
- `chunking_profiles.eval_evidence` records a decision after the fact.

**There is no durable, queryable record that an arm is reading a profile now.** No run table, lock or state exists for it. `rag_eval_run_requests` (0961) holds tenant nightly requests, not arms. Eval requests are never written to the retrieval log (AGENTS.md, Phase 5.1.1).

Durable signals that do exist, and the exact predicates:

| Code | Predicate | Why |
|------|-----------|-----|
| `legacy` | `p_profile_id = 'legacy'` | section A.3 |
| `active` | `cp.status = 'active'` | D-06 |
| `rollout_active` | the predicate of C.10 | D-06 |
| `rebuild_open` | `EXISTS (SELECT 1 FROM public.rag_rebuild_runs r WHERE r.mechanism = 'rechunk' AND r.state IN ('running', 'complete', 'incomplete') AND r.plan -> 'profiles' @> jsonb_build_array(jsonb_build_object('id', P, 'doc_type', D)))` | a rechunk rebuild creates and builds its profile and waits for activation; the run stores `plan.profiles[] = {id, doc_type}` (src/lib/rag/ingest/rebuild/run.ts:501-503; 0809:30, 39, 42) |
| `held` | the operator hold proposed below | D-06, comparison arm |

Smallest honest mechanism for the comparison arm, recommended: **an operator hold in the registry.**

- Columns `hold_reason text` and `held_at timestamptz` on `chunking_profiles` (nullable, added with `ADD COLUMN IF NOT EXISTS`).
- `npm run rag:chunking -- hold <id> [--doc-type <type>] --reason <text>` and `release <id> [--doc-type <type>]`.
- `retire` refuses a held profile with `held`. The reason is a short operator note; the CLI must cap its length and keep it out of logs beyond a fixed-length echo.
- Trade-offs: it is advisory and set by a person; an arm that nobody put on hold is not protected. It adds two columns and two subcommands. The alternative, a stamp written by the eval route on each override, would put a write on a product read path and is not recommended. A second alternative is no mechanism at all, with the retire report printing "comparison arms leave no record: confirm that no arm reads this profile"; that meets D-03 but not the letter of D-06.

Signals that should be shown in the report and not refuse:

- A build run in state `running` for the profile. It is a writer, not a reader, and after a retire it can never write or resume (A.1). Recommended: retire sets such runs to `cancelled` (the status value exists and nothing uses it, 0408:27-28) and reports how many.
- A recorded decision that passed (`eval_evidence.gate_passed = true`): print `decision=passed`.
- The profile is the `previous_active_id` of an active profile: print that a rollback of that doc type will restore `legacy` (0413:546-550). No function can clear `previous_active_id` except a rollback, so a refusal here would be a dead end.

### C.12 Other readers a retire or purge must consider

| Reader | Finding |
|--------|---------|
| Semantic cache | keyed by tenant, key hash and embedding profile; a hit is re-checked against the cited documents' current versions (0603). A purge of rows no request reads changes no answer. No action. |
| `rag_fetch_parents` | reads current parents of current ready documents by id (0930 body; first shape 0413:79-121). Parents of a retired profile are reachable only through its children, which are gone. No action beyond deleting them. |
| Answer-record citations | snapshot text is stored with the citation. A deleted chunk does not break a citation. No action. |
| Review items | hold chunk ids in `candidates` and `snapshot.chunk_ids`. Only a profile that once served real traffic (it was active, or a rollout candidate) can be named there; a profile read only by eval arms is never logged. The lineage purge strips such ids (0747:170-250, owner decision 12a) but its hook is document-keyed. Open question 3. |
| Retrieval log | ids only, retention 30 days by default, `exempt` in the inventory. No action. |
| Golden evidence index | keyed by document id and quote hash (0969:15-23). A profile purge keeps the document. No action. Never call `rag_purge_hook_golden_items`. |
| Fine-tune export | reads `is_current AND status = 'ready'` rows of a consenting tenant, so only legacy rows (1022:9-11). No action. |
| **History retrieval** | with `RAG_VERSION_SCOPE` effective and a scope of `all` or a date range, the lexical leg also returns chunks of superseded versions: "A superseded row is ready, not provisional, of a ready document of this tenant that is not current", restricted to the live profiles (1026:399-409). **The stale scope must not delete these rows by default.** |
| Rebuild rollback and rollout restore | `rag_rebuild_rollback` makes the replaced versions current again and puts back the vectors it saved by chunk id (0809:506-513); it is allowed while the run is `activated`. A deleted chunk of a replaced version cannot be restored. |
| Supersession undo | `rag_undo_supersession` makes the older document and all its chunks current again (0806:438-439). |
| Upload approval, quarantine release, publish hold | versions wait not current with all their rows (0806:541-552; 0803:205). |

## D. Tenant scope and security

### D.13 The tenant guard and what `--tenant` should mean

`public.rag_assert_tenant_key(p_tenant_key text) RETURNS void`, plpgsql, `search_path ''`, defined per mode [VERIFIED: 0425_search_path_empty.single-tenant.sql:227-239; 0425_search_path_empty.multi-tenant.sql:540-552]:

```sql
IF p_tenant_key IS NULL OR p_tenant_key !~ '^(s:default|[uo]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$' THEN
  RAISE EXCEPTION 'malformed tenant key' USING ERRCODE = '22023';
END IF;
-- single-tenant file:  IF p_tenant_key <> 's:default' THEN RAISE EXCEPTION 'tenant key not valid for this deployment mode' USING ERRCODE = '22023';
-- multi-tenant file:   IF p_tenant_key = 's:default'  THEN RAISE EXCEPTION 'tenant key not valid for this deployment mode' USING ERRCODE = '22023';
```

Other service-role functions call it as the first statement: `PERFORM public.rag_assert_tenant_key(p_tenant_key);` (0413:98; 0744:73; 1014:49). A common-file function that calls it needs no mode file.

Options for the tenant scope:

| Option | Consequences |
|--------|--------------|
| A. `retire` is deployment-wide and takes no tenant; `purge` takes `--tenant <key>` or an explicit all-tenants flag and walks tenants one by one | Matches the schema: the registry has no tenant column, and retire stops the dual write and the rollout map for every tenant. Each purge call is one tenant, so each SQL call asserts one key. **Recommended.** |
| B. `retire --profile <id> --tenant <key>` does both (the literal shape of D-02) | The status change would still hit every tenant while only one tenant's rows are deleted. The flag would promise a scope the registry cannot give. |
| C. `retire --tenant` only deletes that tenant's rows and leaves the status | Rows would be written again by the next publish (`live` writes every non-retired profile), and the activation gate would then count the tenant as incomplete (0413:465-474). |

With option A a purge of one tenant leaves the other tenants' rows of the retired profile in place until they are purged; that is harmless (nothing reads or writes a retired profile) and the `usage` report shows them.

A function that lists tenants takes no tenant key. Precedents: `rag_chunking_coverage()` and `rag_rebuild_candidates` are deployment-wide service-role reads (0413:561; 0809:92-93), and `rag:lexstats --all` lists tenants from `document_chunks` with the service-role client (src/lib/rag/lexical/stats-admin.ts:172-195). The CLI prints a hash of each key, the raw key only when `--tenant` named it (stats-cli.ts:316).

### D.14 Grants

- Convention for Phase 4 and later: `SECURITY INVOKER`, `SET search_path = ''`, schema-qualified names, then per signature `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated;` and `GRANT EXECUTE ON FUNCTION ... TO service_role;` in the same file (0413:16, 650-661; 0744:10-12; 1017_document_chunk_counts.sql:8).
- `0410_security_definer_rpc_grants.sql` is the re-runnable lock for SECURITY DEFINER functions (header lines 1-15). SECURITY INVOKER functions of 0413, 0744, 1017 and 1021 are not listed in it. `1024` revoked anon from seven base-schema invoker functions that never had their own REVOKE. **New invoker functions with their own REVOKE and GRANT need no 0410 entry.** If the executor makes a function SECURITY DEFINER, add it to section 1 of 0410 as 1023 did (0410:1159-1162).
- Tests: `tests/helpers/rag-client-grants.ts:9-25` (`assertNoClientCallableRagFunctions`: every `rag_*` function executable by anon or authenticated must be on the allow-list) is called by `tests/rag-db/schema-migrations.test.mts`, `tests/rag-db/schema-equality.test.mts`, `tests/rag-db/purge-grants.test.mts` and others; `tests/rag/search-rpc-grants.test.ts:92-213` replays every REVOKE and GRANT for SECURITY DEFINER functions; `tests/rag-db/chunking-activation.test.mts:41-78` is the per-function pattern to copy (privileges, `prosecdef = false`, `search_path=""`, 42501 for anon and authenticated).
- Name the functions `rag_*` so the generic assertion covers them.

### D.15 RLS

- `chunking_profiles`, `chunking_build_runs`, `chunking_build_gaps`, `rag_rollouts`, `rag_rebuild_*`, `rag_table_rows` and the lexical statistics tables have RLS on and no policy, with table grants for service_role only.
- The restrictive access-group policies on `documents`, `document_chunks` and `document_parents` (0926, 0927) apply to client roles. `service_role` has BYPASSRLS on hosted Supabase [ASSUMED: Supabase platform default] and in the test harness (`ALTER ROLE service_role BYPASSRLS`, eval/harness/pglite-supabase.mts:76). No migration uses FORCE ROW LEVEL SECURITY (grep found none). A service-role delete in a SECURITY INVOKER function is not filtered by RLS.
- The four DELETE trigger functions are SECURITY DEFINER because the deleting role cannot write their tables (0702:61-62; 0853:96-97; 0901). They work under service_role.

## E. Batching, locks and index effects

### E.16 Batching and indexes

How existing code batches:

- A bounded SQL function called in a loop by the CLI: `rag_relex_candidates(p_after, p_version, p_limit, ...)` with `p_limit` 1 to 1000 (0402_relex_batch.sql:7-49); `rag_lexstats_compact_tenant(p_tenant_key, p_max_rows)` clamped to 1 to 50,000 (1014:35); `rag_finetune_export_vectors` with a keyset cursor.
- Lessons recorded in `1022_finetune_export_keyset.sql:1-23`: PL/pgSQL switches to a generic plan after a few calls in a pooled PostgREST session; a cursor test written `(p_after IS NULL OR c.id > p_after)` cannot bound an index scan in a generic plan; pages then took up to 74 s on small compute and hit a 125 s gateway timeout. The fix was a strict `c.id > v_after` with the nil uuid as the start.
- A function-level `SET statement_timeout = '120s'` is used on the activation functions (0413:415, 523; 0309; 0441). Whether that setting lengthens the timer of the calling statement on hosted Supabase is not verified here [ASSUMED]. The safe design keeps every call far below the role's default limit; 08.1-30-RESEARCH.md:522 reports an 8 second limit hit by one large write on one deployment.
- A function that writes must be VOLATILE: PostgREST runs STABLE functions read-only (1020, AGENTS.md Phase 6.1).

Recommended mechanism: a bounded delete function, per tenant, that takes the next `p_limit` **documents** that still have rows in scope and deletes those rows; the CLI calls it until it reports nothing left. No cursor is stored: the scope predicate is the cursor. A second run sees only what is left.

Existing indexes that support it (no new index on `document_chunks`):

| Need | Index | Evidence |
|------|-------|----------|
| Documents that have rows of profile `P` | `idx_document_chunks_document_profile (document_id, chunking_profile_id) WHERE chunking_profile_id <> 'legacy'` | 0407_hybrid_search_chunks.sql:6 |
| Chunks of one document | `idx_document_chunks_document_id (document_id)`, `idx_document_chunks_document_chunk_index (document_id, chunk_index)` | single-tenant-setup.sql:54, multi-tenant-setup.sql:218; 0304:59 |
| Parents of one document and profile | `idx_document_parents_document_profile (document_id, chunking_profile_id)` | 0404:20 |
| Children of a parent (foreign key check) | `idx_document_chunks_parent_id (parent_id)` | 0404:29 |
| Table rows of a document | `rag_table_rows_tenant_document_idx (tenant_key, document_id)` | 0852:48 |
| Saved vectors of a document | `rag_rebuild_saved_vectors_document (tenant_key, document_id)` | 0809:78 |
| Current rows of a tenant and profile (trunk only) | `idx_document_chunks_live_profile (tenant_key, chunking_profile_id) WHERE is_current AND status IN ('ready', 'variant') AND lexical_tsv IS NOT NULL` | origin/main:1026:41-43 |
| Not-current versions of a tenant | the `documents` table is small; its primary key with a filter on `tenant_key`, `is_current` and `status` is enough | no index on `(tenant_key, is_current)` exists; `documents_lineage_identity_ux` covers only current rows (0303:26) |

Notes for the executor:

- Write the profile test with a constant so the planner can prove the partial index in a generic plan: `c.chunking_profile_id = p_profile_id AND c.chunking_profile_id <> 'legacy'` [ASSUMED: planner predicate proof needs the constant clause].
- Drive the batch from `documents` (small) joined to chunks through `(document_id, chunking_profile_id)`, with `d.id > v_after` when a cursor is used and the nil uuid as the start.
- Do not add an index on `document_chunks`. Both recent index additions needed a predicate trick to keep the search plans unchanged (1022:19-21; 1026:10-13), and a plain `CREATE INDEX` holds a write lock on the table while it builds (1022:14-17).
- Add `CREATE INDEX IF NOT EXISTS ... ON public.rag_dup_clusters (representative_chunk_id) WHERE representative_chunk_id IS NOT NULL` (finding 7). It is a small table and no search function reads that column.

Counting for the report has the same timeout problem as deleting. A count of several hundred thousand rows with a `embedding IS NOT NULL` test reads the heap. Recommended: the count function is paged the same way (the next `p_limit` documents, returning sums and the next cursor), with the same scope predicate as the delete, so the dry run counts exactly what `--apply` would delete.

### E.17 pgvector HNSW, VACUUM and REINDEX

Indexes in this schema:

| Index | Table, column | Definition | Evidence |
|-------|---------------|------------|----------|
| `idx_document_chunks_embedding` | `document_chunks.embedding vector(1536)` | `USING hnsw (embedding vector_cosine_ops) WITH (m = 64, ef_construction = 200)`, no partial predicate: every row with a vector, of every tenant, profile and currency | single-tenant-setup.sql:43, 63-64; multi-tenant-setup.sql:207, 221-223 |
| per-profile partial indexes on `chunk_embeddings` | `(embedding::halfvec(N)) halfvec_cosine_ops`, `m = 64, ef_construction = 200`, `WHERE profile_id = '<embedding profile>'` | one per halfvec embedding profile | 0308_chunk_embeddings.sql:24-35; 0440_embedding_bindings.sql:112-118; 0652_finetune_slots.sql:123-126; 0811_bge_m3_profile.sql:16 |

The dense leg asks the index for its nearest rows and filters afterwards: `hnsw.ef_search = least(greatest(p_dense_limit * 2, 100), 1000)`, iterative scan only when asked (origin/main:1026:363-370). [CITED: pgvector README, Filtering: "With approximate indexes, filtering is applied after the index is scanned."] That is why rows nobody reads still cost recall.

Facts for the operator guidance:

- A DELETE marks heap rows dead. Index entries, the HNSW graph included, stay until VACUUM. The index file does not shrink by itself. [CITED: postgresql docs, Routine Vacuuming]
- [CITED: pgvector README, Vacuuming] "Vacuuming can take a while for HNSW indexes. Speed it up by reindexing first", with the order `REINDEX INDEX CONCURRENTLY index_name;` then `VACUUM table_name;`. **So the order is purge, then REINDEX CONCURRENTLY, then VACUUM (ANALYZE), not VACUUM first.**
- `REINDEX INDEX CONCURRENTLY` builds a new index next to the old one from the live rows, then swaps. It takes a SHARE UPDATE EXCLUSIVE lock: reads and writes continue. It needs disk for the second copy and memory for the build. It cannot run inside a transaction block or a function. If it fails it leaves an invalid index with a `_ccnew` suffix that must be dropped. [CITED: postgresql docs, REINDEX]
- Plain `REINDEX INDEX` locks out writes to the table and reads that use the index for the whole build. [CITED: postgresql docs, REINDEX]
- `VACUUM` (plain, with or without ANALYZE) takes SHARE UPDATE EXCLUSIVE: reads and writes continue; it cannot run inside a transaction block or a function. It makes the space reusable inside the table and its TOAST table; it does not return it to the operating system, so the database byte count barely falls. [CITED: postgresql docs, VACUUM]
- `VACUUM FULL` rewrites the table under an ACCESS EXCLUSIVE lock (no reads, no writes) and needs free disk of about the size of the live data. It is the only built-in way to shrink the table file. [CITED: postgresql docs, VACUUM]
- [CITED: pgvector README, Index Build Time] "Indexes build significantly faster when the graph fits into `maintenance_work_mem`"; a notice says when it no longer fits. The build can use parallel workers (`max_parallel_maintenance_workers`).
- Because none of these can run in a function, they are operator SQL and no part of the command.

Guidance the plan should give (D-08):

1. No measured run and no bulk import in flight. Record the five counts with `rag:chunking -- usage`.
2. Raise the compute size if the instance is small (a hosted setting, billed by the hour).
3. `retire` each profile, then `purge` per tenant with `--apply`, then `purge --stale`.
4. `SET maintenance_work_mem` for the session, then `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding;` and the `chunk_embeddings` HNSW indexes whose embedding profile holds vectors. Check for a leftover `_ccnew` index.
5. `VACUUM (ANALYZE) public.document_chunks;` then `document_parents`, `chunk_embeddings`, `rag_table_rows`.
6. Read `pg_relation_size('public.idx_document_chunks_embedding')` and `pg_database_size(current_database())` again (`rag:chunking -- usage` prints both). Expect the index bytes to fall after step 4 and the database bytes to fall only after a `VACUUM FULL`, which is an owner decision of its own because of its lock.
7. Fold lexical statistics (`rag:lexstats -- compact`, then `check`), rebuild scope centroids where the scope gate is on, run `rag:dup-clusters` where duplicate clusters are on, and with an external target drain and check `rag:vector-sync -- status`.

Sizes on one deployment, as background only: 2.2 GB of HNSW index for about 461,000 rows (08.1-30-RESEARCH.md:383).

### E.18 Idempotence and resumability

- `RAG_CHUNKING_PUBLISH_WRITE=live` writes every profile of the doc type that is not `legacy` and not `retired`, so `building`, `ready` and `active` (profile-chunks.ts:57-67; embed-write.ts:299-300). `active` writes only the active one. A retired profile is in neither list.
- The SQL writer checks the status at write time (0801:552), without a row lock on the registry. A write that read the status just before the retire committed can still insert its rows. So: (1) the purge requires `status = 'retired'`; (2) the "after" counts are read after the last batch; (3) rows that remain are reported and a second run removes them. Exit non-zero when rows remain.
- A publish stage whose profile write is refused after a retire fails that stage; a retry lists the profiles again without the retired one [ASSUMED for the retry outcome; the SQL refusal is verified].
- A second `retire` of a retired profile changes nothing (return `changed = false`, like activation of the active profile, 0413:456-459).
- A second `purge` finds no document in scope and deletes nothing.
- An interrupted run leaves whole documents done and the rest untouched; within one call the function is one transaction.
- Deletion order inside a call matters only for `document_parents` (finding 6) and for the stores counted before the chunk delete.

## F. Tests and repository gates

### F.19 The database test harness

- Tests are `tests/rag-db/*.test.mts`, run with `node:test` through `tsx` against PGlite (`@electric-sql/pglite` 0.5.17 with the `vector` and `pg_trgm` extensions) [VERIFIED: package.json:158; eval/harness/pglite-supabase.mts:185].
- `createEmptyFixtureDatabase({ deploymentMode })` loads a role shim, then `supabase/single-tenant-setup.sql` or `supabase/multi-tenant-setup.sql`, then **every** migration file in order (`applyMigrations`), then adds the fixture user in multi-tenant mode [VERIFIED: eval/harness/pglite-supabase.mts:170-203, 63-78]. Migrations are ordered by their name without the mode suffix; a common file runs before its mode file [VERIFIED: eval/harness/migrations.mts:10-29]. A new migration is therefore applied in every database test with no registration.
- Files that run the same assertions in both modes, to copy from:
  - `tests/rag-db/chunking-activation.test.mts` with `tests/helpers/chunking-profile-fixture.mts`: `createFixture(mode)` gives one tenant in single-tenant and two in multi-tenant; `seed(tenant, name, docType, { publish, sourceKey })` writes a version with a legacy chunk through `rag_begin_document_version`, `rag_write_chunks`, `rag_publish_document_version`; `fill(documentId, tenant, profileId, name)` writes one parent and two children of a profile through `rag_write_profile_chunks`; `create`, `record`, `activate`, `rollback`, `profileRow` wrap the registry functions (helper lines 62-165).
  - `origin/main:tests/rag-db/live-profile-filter.test.mts`: bulk seed by direct INSERT of documents and chunks of several profiles, current and stale, "Neutral generated tokens only (D-41)" (lines 6-10, 25-56). The right pattern for a purge test that needs many rows.
  - `tests/rag-db/purge-store-coverage.test.mts` and `tests/helpers/purge-fixture.mts` (`MODES`, `asRole`, `rows`, `count`, `sqlState`, `seedLineage`).
- CLI against the database: `tests/rag-db/chunking-cli.test.mts:61-110` starts a fake edge (`startFakeEdge`) over a two-tenant PGlite database and calls `main()`.
- Run one file: `node --import tsx --test tests/rag-db/<name>.test.mts`. Whole tier: `node --import tsx --test tests/rag-db/*.test.mts`.
- Duration: `scripts/ci/test-durations.json` records 275 files and about 292 minutes in series (`schema-migrations.test.mts` 862 s, `schema-equality.test.mts` 314 s, `chunking-cli.test.mts` 165 s, `chunking-activation.test.mts` 10 s). CI splits the tier into 12 shards by glob (`.github/workflows/pr-smoke.yml:60-90`); a new file is picked up automatically and weighs the median until the durations file is refreshed (`scripts/ci/test-shards.mjs:6-7`). No job list to edit.

### F.20 CLI tests without a database

- vitest runs `tests/**/*.test.ts` (`vitest.config.ts`; `npm test`). Argument parsing is tested there for other CLIs: `tests/rag/ingest/rules-cli.test.ts`, `tests/rag/ingest/attributes-cli.test.ts`, `tests/rag/lexical-stats-cli.test.ts`, `tests/rag/sync/lexical-rebuild-cli.test.ts`, `tests/rag/security/verdicts-cli.test.ts`.
- Convention: export the parser (`parseChunkingArgs` is already exported, cli.ts:61) and a `main(argv, io, deps)` that returns the exit code and takes injected `io` and database deps (stats-cli.ts:318; sync/cli.ts:252). Tests assert the returned code and the captured lines; nothing calls `process.exit`.
- `tests/rag-db/chunking-cli.test.mts:420-560` also tests `profile-ops` with fake deps.

### F.21 Repository gates

| Gate | Touches this plan? |
|------|--------------------|
| `node scripts/ci/check-migration-numbers.mjs` | yes: one new number, name `NNNN_slug.sql` (scripts/ci/check-migration-numbers.mjs:11) |
| `tests/rag-db/schema-equality.test.mts` | yes: the file must be idempotent when every migration is applied twice (lines 272-281) and, as the new last migration, must change the dump in functions, columns, constraints or triggers (lines 283-295) |
| `tests/rag-db/schema-migrations.test.mts` and the `rag_*` grant assertion | yes: REVOKE and GRANT per signature in the file |
| `tests/rag-db/purge-store-coverage.test.mts` | only if a table is added; do not add one |
| `tests/rag/search-rpc-grants.test.ts` | only for SECURITY DEFINER functions |
| `node scripts/ci/check-rag-boundary.mjs` | the new code stays in `src/lib/rag/chunking/` |
| `node scripts/ci/check-settings-classification.mjs`, `node scripts/check-config.mjs` | no, if no variable is added |
| `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-identifier-domain-words.mjs` | fixtures and messages must stay neutral |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `npm run typecheck:new`, `npm run lint` | yes |
| `tests/rag/agents-guide.test.ts`, `tests/rag/rag-pipeline-doc.test.ts` | existing AGENTS.md fragments must stay; a new top-level section in README_RAG_PIPELINE.md must also be added to its contents list (test line 188) and sit outside the generated region |

Documentation to update:

- AGENTS.md section 6, "Hybrid retrieval (Phase 4)": the `Commands` line names `npm run rag:chunking` (status, activate, rollback); add retire, purge, usage and the migration line (number, not folded, redefines nothing).
- AGENTS.md section 16: the table has no row for `rag:chunking` today; add one.
- README_RAG_PIPELINE.md: it has no prose on `rag:chunking` (only the `RAG_CHUNKING_PUBLISH_WRITE` row of the generated switch table, line 79). Add a short hand-written section with the operator steps of E.17 and its contents entry.
- `package.json`: `rag:chunking` is already a script (line 25).

### F.22 Migration number and shape

- Candidate `1027` (the orchestrating session's scan: highest number anywhere is 1026 on trunk; 1019 stays reserved, AGENTS.md Phase 3.3). This branch's highest is 1025 [VERIFIED: `ls supabase/migrations`]; trunk has 1026 [VERIFIED: `git ls-tree origin/main supabase/migrations/`].
- Name pattern: `^(\d{4}_[a-z0-9_]+)(?:\.(single-tenant|multi-tenant))?\.sql$` (eval/harness/migrations.mts:10). Suggested: `1027_chunking_profile_retire_purge.sql`.
- **No mode files.** Nothing in it differs by tenancy mode: the tenant guard is called, not defined. The two schemas differ in one relevant detail the functions must tolerate: `document_chunks.document_id` is nullable and has no cascade in single-tenant, and is `NOT NULL ... ON DELETE CASCADE` in multi-tenant (single-tenant-setup.sql:41; multi-tenant-setup.sql:205).
- Content: `ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS` for `retired_at timestamptz`, `retired_by text` and, if the hold is accepted, `hold_reason text`, `held_at timestamptz`; one index on `rag_dup_clusters`; the new functions; REVOKE and GRANT; `NOTIFY pgrst, 'reload schema';`. The status CHECK already allows `retired`: no constraint change.
- A precheck block in the style of 1014:15-25 and 1026:23-38 that raises `'1027: apply ... first'` with SQLSTATE 55000 when a required object is missing (`rag_assert_tenant_key`, `chunking_profiles`, `rag_rollouts`, `rag_rebuild_runs`, `rag_table_rows`, `rag_rebuild_saved_vectors`, `rag_dup_clusters`, `rag_purge_hook_lexical_stats`, `rag_injection_verdicts`).
- **It redefines no existing function**, so its header can say what 0906 says: it needs no re-run after another file. Do not change `rag_list_chunking_profiles`: its return type is fixed and it has bodies in 0406 and 0425.
- Not folded into the setup files (nothing after 0707 is; schema-equality.test.mts:36).

## Recommended design

### Command surface

All on `npm run rag:chunking --`. Names are the planner's.

| Subcommand | Purpose | Writes |
|------------|---------|--------|
| `usage [--tenant <key>]` | The five counts of the cleanup record, for the deployment or one tenant: rows and parents per profile with its registry status, not-current rows per class with how many carry a vector, HNSW index bytes, database bytes | nothing |
| `retire <id> [--doc-type <type>] [--actor <admin user uuid>] [--dry-run \| --apply]` | Report (status, blockers, warnings, rows and tenants affected), then set `retired` | registry only, deployment-wide |
| `hold <id> [--doc-type <type>] --reason <text>` and `release <id> [--doc-type <type>]` | Operator hold for a comparison arm (if the owner accepts it) | registry only |
| `purge --profile <id> [--doc-type <type>] (--tenant <key> \| --all-tenants) [--batch-size <n>] [--dry-run \| --apply]` | Delete the rows of a retired profile | chunks, parents and derived stores of that profile |
| `purge --stale (--tenant <key> \| --all-tenants) [--include-superseded] [--batch-size <n>] [--dry-run \| --apply]` | Delete the chunk-level rows of dead versions | chunks of every profile (legacy included), parents and derived stores of those versions; the `documents` rows stay |

- `retire` rejects `--tenant` with a message that retire is deployment-wide.
- `--dry-run` and `--apply` exclude each other (rules/cli.ts:54). The report always runs first. Without `--apply`, or with `--dry-run`, the command stops after the report.
- No environment switch: the command does nothing unless an operator runs it with `--apply`. No `.env.local` variable, so no config mirroring and no settings classification entry.
- Exit codes: `0` done and nothing left in scope; `1` database error, missing service key, or rows remain after `--apply` (run again); `2` wrong arguments or report only; `3` refused. This keeps the existing meanings of cli.ts:39 and the "exit 2" of the report-first commands.
- Output: `[RAG Chunking]` lines with profile ids, doc types, statuses, counts, class names, refusal codes and tenant-key hashes. Never a raw tenant key unless `--tenant` named it, never text.

### SQL functions (all SECURITY INVOKER, `SET search_path = ''`, service_role only)

| Function | Returns | Notes |
|----------|---------|-------|
| `rag_chunking_retire_check(p_profile_id text, p_doc_type text DEFAULT NULL)` STABLE | one row: `profile_id, doc_type, status, blockers text[], warnings text[], running_build_runs integer, decision text` | resolves the doc type as activation does (unknown, ambiguous: 0413:433-446); read only |
| `rag_retire_chunking_profile(p_profile_id text, p_actor text, p_doc_type text DEFAULT NULL)` | `retired_profile, doc_type, changed boolean, build_runs_cancelled integer` | actor checked as in 0413:428-431; locks the doc type's rows as 0413:448; re-checks every blocker inside the lock; `UPDATE ... SET status = 'retired', retired_at = now(), retired_by = <actor or 'cli'>`; sets `running` build runs of the profile to `cancelled`; refusals raise `chunking_retire_refused:<code>` with SQLSTATE 55000 |
| `rag_chunking_set_hold(p_profile_id text, p_doc_type text, p_reason text)` | the row's hold state | `p_reason` NULL releases; length cap; refuses `legacy` and a retired profile |
| `rag_chunking_usage(p_tenant_key text DEFAULT NULL)` STABLE | rows `(scope, profile_id, doc_type, status, class, documents, chunks, chunks_with_vector, parents)` | when `p_tenant_key` is given, assert it first; may need paging like the count function if one call is too slow on a large table |
| `rag_chunking_storage()` STABLE | rows `(relation, kind, bytes)`: every HNSW index on `document_chunks` and `chunk_embeddings` found through `pg_index` and `pg_am`, the two tables with their TOAST, and the database | catalog only |
| `rag_chunking_purge_tenants(p_scope text, p_profile_id text, p_doc_type text)` STABLE | `tenant_key` | tenants that still have rows in scope; service role only |
| `rag_chunking_purge_count(p_tenant_key text, p_scope text, p_profile_id text, p_doc_type text, p_classes text[], p_after uuid, p_limit integer)` STABLE | `documents, chunks, chunks_with_vector, chunk_embeddings, parents, table_rows, saved_vectors, next_after uuid` | the same scope predicate as the delete; `p_limit` bounded |
| `rag_chunking_purge_batch(p_tenant_key text, p_scope text, p_profile_id text, p_doc_type text, p_classes text[], p_limit integer)` VOLATILE | the same counts as deleted, plus `remaining boolean` | one transaction per call |

Every function that takes `p_tenant_key` starts with `PERFORM public.rag_assert_tenant_key(p_tenant_key);`. Wrong input raises 22023.

Refusal rules for `retire`, checked in this order:

1. `unknown_profile`, `ambiguous_profile` (as 0413:433-446).
2. `legacy`: the id is `legacy`.
3. `active`: `status = 'active'`.
4. `rollout_active`: the predicate of C.10.
5. `rebuild_open`: the predicate of C.11.
6. `held`: `hold_reason IS NOT NULL`.

An already retired profile is not a refusal: `changed = false`.

Refusal rules for `purge` in profile scope: `unknown_profile`, `legacy`, `not_retired` (`status <> 'retired'`). Raised as `chunking_purge_refused:<code>`, 55000.

### Scope predicates

Profile scope, tenant `T`, profile `(P, D)`:

```sql
-- documents in scope
SELECT d.id FROM public.documents d
 WHERE d.tenant_key = T AND d.id > v_after
   AND EXISTS (SELECT 1 FROM public.document_chunks c
                WHERE c.document_id = d.id AND c.chunking_profile_id = P
                  AND c.chunking_profile_id <> 'legacy' AND c.doc_type = D)
 ORDER BY d.id LIMIT p_limit;
-- rows in scope, per document
c.tenant_key = T AND c.document_id = ANY (v_docs) AND c.chunking_profile_id = P AND c.chunking_profile_id <> 'legacy' AND c.doc_type = D
```

It includes current and not-current rows of the profile: once retired, none of them can be read or written.

Stale scope, tenant `T`: versions with `NOT d.is_current`, by class of the **document** row:

| Class | Predicate | Default | Why |
|-------|-----------|---------|-----|
| `failed` | `d.status = 'failed'` | **purged** | publish and both writers refuse a failed version (0806:553-555; 0801:546-548 for the profile writer; 0801:286-288 for the legacy writer) |
| `superseded` | `d.status = 'ready' AND d.superseded_by IS NOT NULL` | counted, purged only with `--include-superseded`, and then never a version that is the older side of a row in `rag_supersession_links`, or that appears as `document_id` or `new_document_id` in `rag_rebuild_items` of a run whose state is not `rolled_back`, or while a `rebuild_run` rollout is `active` | history retrieval, undo, rollback and restore read or revive them (C.12) |
| `in_flight` | `d.status = 'processing'` | counted only | may be publishing now |
| `held` | `d.status IN ('pending_review', 'quarantined') OR d.metadata ? 'publish_hold'` | counted only | waits for an admin or a rebuild activation |
| `deleted` | `d.status = 'deleted'` | counted only | soft delete keeps the rows on purpose (0357:1); the lineage purge is the tool |
| `other` | `d.status = 'ready' AND d.superseded_by IS NULL` | counted only | a ready, not current version without a successor is unexpected; show it, do not guess |

In the stale scope every chunk row of the version goes, legacy rows included: the whole version is dead. The `documents` row stays (ledgers and audits reference it; `(lineage_id, version)` is unique, 0301:51).

### What one batch call deletes, in order

1. Assert the tenant. Check the scope rules (profile retired, or the class list).
2. Pick the next `p_limit` documents in scope.
3. Count what is about to go (chunks, chunks with a vector, `chunk_embeddings` rows, parents, table rows, saved vectors).
4. `rag_rebuild_saved_vectors` rows of the chunks in scope (by `tenant_key`, `document_id`, `chunk_id`).
5. Optional: collect the item-text hashes of the chunks in scope for the verdict rule of B.5.
6. `rag_table_rows` of those documents (profile scope: only `chunking_profile_id = P`; stale scope: all).
7. `document_chunks` in scope. This cascades to the six chunk-keyed stores and fires the four DELETE triggers.
8. `document_parents` of those documents (profile scope: `chunking_profile_id = P`) that no remaining chunk references.
9. Optional: delete the verdict rows whose hash no remaining chunk of the tenant holds.
10. Return the counts and whether a document in scope remains.

After the last batch of a tenant, the CLI calls `rag_purge_hook_lexical_stats(tenant, NULL, '{}')` (through a thin op) until it returns 0, prints the folded count, and prints the follow-up lines (scope centroids, duplicate clusters, vector sync, REINDEX and VACUUM).

### Report fields

Before (dry run and apply) and after (apply):

- Per profile in scope: `profile <id> doc_type=<type> status=<status> tenants=<n> documents=<n> chunks=<n> with_vector=<n> parents=<n> table_rows=<n>`.
- Stale scope: one line per class with `documents`, `chunks`, `with_vector`, `parents`, and `purge=<yes|no>`.
- Totals that map to the cleanup record of 08.1-GATES.md:670 without naming a deployment: `inactive profile rows: profiles=<n> rows=<n>`, `not-current rows: <n> with vector=<n>`, `parents of inactive profiles: <n>`, `vector index bytes: <n>` per HNSW index, `database bytes: <n>`.
- `vector sync targets enabled: <n>`, `lexical statistics tenants: <n>`.
- Apply only: per tenant hash `deleted chunks=<n> parents=<n> ... batches=<n>`, then the after counts and `remaining: <n>`.

### Batching

- Unit: documents per call. Default `--batch-size 10`, range 1 to 200 (rechunk's default is 20 documents, range 1 to 1000). One document holds roughly 46 rows per profile on one deployment (385,000 rows over 6 profiles and 1,387 documents, 08.1-30-RESEARCH.md:504, 528) [ASSUMED as a planning figure].
- The CLI prints the wall time of each call so the operator can lower the batch size on small compute.
- The CLI honours SIGINT between calls (the abort signal already exists, cli.ts:279-281).

### What is left to the operator (D-09)

- Applying migration 1027 to a live database.
- Every `--apply` run on a live database, after a backup note (point-in-time recovery available, or a dump hash, or "none, accepted").
- Raising and lowering compute; REINDEX CONCURRENTLY; VACUUM; any VACUUM FULL.
- `rag:lexstats`, `rag:scope-centroids`, `rag:dup-clusters`, `rag:vector-sync` follow-ups.
- Setting `RAG_CHUNKING_PUBLISH_WRITE=active` on a deployment is a separate owner decision (08.1-GATES.md:670, decision a).

## Runtime State Inventory

| Category | Items found | Action required |
|----------|-------------|-----------------|
| Stored data | Chunk and parent rows of retired profiles; chunk-level rows of dead versions; per-tenant lexical statistics that count them; scope centroids; duplicate cluster markers; saved rebuild vectors; table rows; verdict rows | Deleted or folded by the command; scope centroids and duplicate clusters rebuilt by their own commands |
| Live service config | Weaviate and Qdrant collections hold no point of the deleted rows (B.7). `RAG_CHUNKING_PUBLISH_WRITE` is a deployment value | None for the stores; a drain when a target is enabled |
| OS-registered state | None: the plan registers no scheduler, service or task (automatic cleanup is deferred) | None |
| Secrets and env vars | The CLI needs `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SUPABASE_URL` (cli.ts:164-167). No new variable | None |
| Build artifacts | None | None |

## Risks and pitfalls

### Pitfall 1: selecting by `status = 'variant'` or by `is_current = false` alone
**What goes wrong:** rows of the active profile, or versions that can come back, are deleted.
**How to avoid:** profile scope selects by profile id and registry status; stale scope selects by document class. Tests seed an active non-legacy profile and every class and assert that they survive.

### Pitfall 2: the unindexed foreign key from `rag_dup_clusters`
**What goes wrong:** every deleted chunk scans `rag_dup_clusters`; a large purge stalls on a deployment with many clusters.
**How to avoid:** the partial index in 1027; the report prints the cluster count.

### Pitfall 3: parents before children
**What goes wrong:** the SET NULL action updates every child and fires the UPDATE triggers (vector sync, lexical statistics, duplicate clusters, scope centroids, the column guards).
**How to avoid:** children first; delete only parents no chunk references.

### Pitfall 4: calling `rag_purge_foreign_stores` or a document-keyed hook
**What goes wrong:** identifiers, duplicate cluster links, table rows and verdicts of the serving rows are removed; fine-tuned models are tainted; supersession and rebuild records are deleted.
**How to avoid:** only `rag_purge_hook_lexical_stats` with a NULL lineage and an empty id list.

### Pitfall 5: statement timeouts on small compute
**What goes wrong:** a count or a delete over a whole tenant is cut off; a generic plan ignores an `OR ... IS NULL` cursor.
**How to avoid:** bounded document batches, paged counts, strict cursor tests with the nil uuid (1022:6-8), constant partial-index clauses.
**Warning signs:** a call time that grows with each page.

### Pitfall 6: expecting the index to shrink after the purge
**What goes wrong:** the dense leg stays short and the index keeps its size until a reindex.
**How to avoid:** the E.17 order, REINDEX CONCURRENTLY before VACUUM, stated in the README section and printed by the CLI after `--apply`.

### Pitfall 7: the lexical statistics backlog
**What goes wrong:** one pending row per deleted member chunk piles up; BM25 keeps serving stale counts until compaction.
**How to avoid:** fold per tenant after its batches; then `rag:lexstats -- check`.

### Pitfall 8: the scope gate loses its centroids
**What goes wrong:** with `RAG_SCOPE_GATE` on, the tenant's centroids are gone after the first deleted chunk.
**How to avoid:** print the rebuild command; the owner checkpoint lists it.

### Pitfall 9: an eval arm that still names a retired profile
**What goes wrong:** the override check accepts the id (the registry row exists) and the search returns legacy fallback rows, so the arm reads as a result for the wrong profile.
**How to avoid:** state it in the docs; `rag:chunking status` shows `status=retired`. Changing the search functions for this is out of scope: their newest bodies are in 1026 and carry re-run rules.

### Pitfall 10: an in-flight writer at retire time
**What goes wrong:** one write that read the status just before the retire lands rows afterwards.
**How to avoid:** purge after retire, read the after counts last, exit non-zero when rows remain, run again.

### Pitfall 11: a second apply of all migrations
**What goes wrong:** `schema-equality.test.mts` applies every file twice; a non-idempotent statement fails or changes the dump.
**How to avoid:** `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION` with fixed signatures, no data change in the file.

### Pitfall 12: domain words in fixtures
**What goes wrong:** the neutral-word gates fail, or a deployment's ids leak into the repository.
**How to avoid:** generated tokens and profile ids such as `p-rp-a`; doc types `general` and `product_technical`; no text from any corpus.

## Open questions for the owner

1. **Which not-current rows may the stale purge delete?**
   - Known: versions with status `failed` can never be read or published. Superseded versions are read by history retrieval and can be revived by undo, rollback and restore. Held, pending, quarantined and soft-deleted versions are kept on purpose.
   - Recommended default: delete `failed` only; count every other class in the report; `--include-superseded` exists as an explicit second step with the exclusions of the class table. The plan can be written on this default.
2. **Is an operator hold the accepted way to protect a comparison arm?**
   - Known: no record of a running arm exists.
   - Recommended default: yes, two columns and two subcommands, next to the automatic refusals. If the owner prefers no new state, drop `hold` and `release` and print a fixed confirmation line in the retire report.
3. **Should review items keep the ids of purged chunks?**
   - Known: only a profile that served real traffic can be named there; the lineage purge strips ids for a different reason (a purged document).
   - Recommended default: leave them; state it in the docs. A chunk-id variant of the review hook can follow if the owner asks.
4. **Retire is deployment-wide and takes no tenant; purge needs `--tenant <key>` or an explicit `--all-tenants`.**
   - Recommended default: as stated. D-02 allows the planner to choose the names.
5. **No way back from `retired`.**
   - Recommended default: none is built. Before the purge, an owner-run SQL update could set the status back to `building`, followed by a rechunk repair; after the purge the profile id is spent and a new id is created.
6. **Verdict rows of purged chunks.**
   - Recommended default: delete a verdict only when no remaining chunk of the tenant has the same text (B.5). The simpler alternative is to leave them: a verdict row holds a hash, a label and no text.

Technical questions for the executor, not the owner:

- Does a function-level `SET statement_timeout` lengthen the limit of the calling statement on the target platform? Design so that it does not matter.
- Do `pg_relation_size`, `pg_database_size` and the `pg_am` lookup work in PGlite 0.5.17? Check first; if one does not, the storage test asserts shape only.
- Can a chunk row's `doc_type` differ from its document's? The predicate above uses the chunk column, which is what search reads.
- Is there an app path outside SQL that sets a `failed` document back to `processing`? A grep of `supabase/migrations/` found none; check `src/` before the stale scope is written.

## Files the plan will create or modify

| Path | New or modified | Purpose |
|------|-----------------|---------|
| `supabase/migrations/1027_chunking_profile_retire_purge.sql` | new | columns, one index on `rag_dup_clusters`, the functions, grants |
| `src/lib/rag/chunking/cli.ts` | modified | subcommands, boolean flags, usage text, exit codes |
| `src/lib/rag/chunking/profile-ops.ts` | modified | retire, hold, refusal class for `chunking_retire_refused` and `chunking_purge_refused` |
| `src/lib/rag/chunking/purge-ops.ts` | new | tenant listing, paged count, batch loop, lexical statistics fold |
| `src/lib/rag/chunking/report.ts` | modified | report lines (file exists, 38 lines) |
| `tests/rag-db/chunking-retire.test.mts` | new | SQL, both modes |
| `tests/rag-db/chunking-purge.test.mts` | new | SQL, both modes, derived stores |
| `tests/rag-db/chunking-stale-purge.test.mts` | new | SQL, both modes, classes |
| `tests/rag-db/chunking-retire-cli.test.mts` (or additions to `chunking-cli.test.mts`) | new | CLI against PGlite: report first, exit codes, no key or text in output |
| `tests/rag/chunking/cli-args.test.ts` | new | vitest, parser only |
| `tests/helpers/chunking-profile-fixture.mts` | modified | seed helpers for versions of each class, table rows, saved vectors |
| `AGENTS.md` | modified | section 6 lines, section 16 row |
| `README_RAG_PIPELINE.md` | modified | new section and contents entry |
| `tests/rag/agents-guide.test.ts`, `tests/rag/rag-pipeline-doc.test.ts` | modified, optional | fragments for the new lines |

Not modified: `package.json`, `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, the Config UI, `supabase/migrations/0410_security_definer_rpc_grants.sql`, both setup files, any search function.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | CLI and tests | yes | v22.23.5 (`node --version`) | none needed |
| `node_modules` (`tsx`, `@electric-sql/pglite`, `vitest`) | every test | **not installed in this checkout** | declared: tsx 4.23.15, pglite 0.5.17, vitest 5.1.1 (package.json:158, 181, 185) | `npm ci --ignore-scripts` as CI does (pr-smoke.yml:78) |
| A live PostgreSQL | none: tests use PGlite | not used | n/a | n/a |
| `uv` | not needed by this plan | yes | n/a | n/a |

No step of the plan's automated work needs a live database, a paid call or a network service.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` through `tsx` with PGlite for `tests/rag-db/*.test.mts`; vitest 5.1.1 for `tests/**/*.test.ts` |
| Config file | `vitest.config.ts`; none for `node:test` |
| Quick run command | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts tests/rag-db/chunking-stale-purge.test.mts` |
| Full suite command | `node --import tsx --test tests/rag-db/*.test.mts` and `npx vitest run` (CI: `pr-smoke`, 12 shards) |

### Requirement to test map

| ID | Behaviour | Type | Command | File exists? |
|----|-----------|------|---------|--------------|
| D-01 | No deployment id, tenant key or corpus text in new files; neutral fixtures | static | `node scripts/ci/check-identifier-domain-words.mjs && node scripts/ci/check-language-literals.mjs` | gates exist |
| D-02 | `retire`, `purge`, `usage` parse; unknown and conflicting flags exit 2 with the usage text | unit | `npx vitest run tests/rag/chunking/cli-args.test.ts` | Wave 0 |
| D-03 | Without `--apply` and with `--dry-run`: report printed, exit 2, row counts of every touched table unchanged. With `--apply`: before and after counts printed; dry-run counts equal the deleted counts | integration | `node --import tsx --test tests/rag-db/chunking-retire-cli.test.mts` | Wave 0 |
| D-04 | Each new function: exists, invoker, `search_path=""`, anon and authenticated get 42501, service_role executes; a malformed key and a key of the other mode raise 22023 and delete nothing; the migration applies twice with an equal dump | integration | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts tests/rag-db/schema-equality.test.mts` | Wave 0 (first two); third exists |
| D-05 | After a profile purge: no chunk, parent, `chunk_embeddings`, translation, band, table row or saved vector of the profile remains for the tenant; legacy rows, the active profile's rows, another doc type's rows of the same id and another tenant's rows are byte-equal to before; `rag_lexstats_check` is clean after the fold; with a target enabled one outbox row per document exists, with none enabled no outbox row; every `purge_step` and `cascade` relation of `rag_purge_store_inventory()` is in the test's handled list | integration | `node --import tsx --test tests/rag-db/chunking-purge.test.mts tests/rag-db/purge-store-coverage.test.mts` | Wave 0 (first); second exists |
| D-06 | `retire` refuses `legacy`, `active`, `rollout_active`, `rebuild_open`, `held`, in order, with exit 3 on the CLI; after ending the rollout or releasing the hold it succeeds; `purge` refuses a profile that is not retired | integration | `node --import tsx --test tests/rag-db/chunking-retire.test.mts` | Wave 0 |
| D-06 | After retire: the dual-write list drops the profile, `rag_write_profile_chunks` raises, rechunk refuses, `rag_rollout_chunking_map` omits it, rollback of a doc type whose previous profile is retired restores legacy | integration | same file plus `tests/rag-db/rechunk.test.mts` | Wave 0 and existing |
| D-07 | Every SQL test above runs in a `for (const mode of MODES)` loop over `single-tenant` and `multi-tenant` | integration | the three new SQL files | Wave 0 |
| D-02, stale | Class `failed` is purged; `superseded`, `in_flight`, `held`, `deleted`, `other` and every current version are untouched by default; a history search with version scope `all` returns the same ids before and after; with `--include-superseded` the excluded versions (link, rebuild item, rebuild rollout) stay | integration | `node --import tsx --test tests/rag-db/chunking-stale-purge.test.mts` | Wave 0 |
| Retrieval unchanged | `hybrid_search_chunks` and `rag_bm25_search_chunks` return the same ids and order for the tenant before and after a purge of an inactive profile | integration | `tests/rag-db/chunking-purge.test.mts` | Wave 0 |
| Resumable | `p_limit = 1` then a second run finish the work; a third run deletes nothing and exits 0 | integration | `tests/rag-db/chunking-purge.test.mts` | Wave 0 |
| D-08 | README section names the order REINDEX CONCURRENTLY then VACUUM and the lock of each step | doc test | `npx vitest run tests/rag/rag-pipeline-doc.test.ts` | exists; add a fragment |
| D-09 | No test: owner checkpoint | manual | the plan's checkpoint task | n/a |

### Sampling Rate

- **Per task commit:** the quick run command for the file the task touched, plus `npx vitest run tests/rag/chunking`.
- **Per wave merge:** the three new SQL files, the CLI file, `tests/rag-db/chunking-activation.test.mts`, `tests/rag-db/chunking-cli.test.mts`, `tests/rag-db/rechunk.test.mts`, `tests/rag-db/schema-equality.test.mts`, `tests/rag-db/purge-store-coverage.test.mts`, `tests/rag-db/lexical-stats-triggers.test.mts`, `tests/rag-db/vector-sync-triggers.test.mts`; on trunk also `tests/rag-db/live-profile-filter.test.mts`; then `node scripts/ci/check-migration-numbers.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `npm run typecheck:new`.
- **Phase gate:** `pr-smoke` green (all 12 database shards, `ts-checks`, `next-build`) before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `npm ci --ignore-scripts` (this checkout has no `node_modules`).
- [ ] `tests/rag-db/chunking-retire.test.mts`: D-04, D-06.
- [ ] `tests/rag-db/chunking-purge.test.mts`: D-03, D-04, D-05, resumability, retrieval unchanged.
- [ ] `tests/rag-db/chunking-stale-purge.test.mts`: the class rules.
- [ ] `tests/rag-db/chunking-retire-cli.test.mts`: D-03 on the CLI, exit codes, output hygiene.
- [ ] `tests/rag/chunking/cli-args.test.ts`: D-02.
- [ ] Helper additions in `tests/helpers/chunking-profile-fixture.mts`: seed a failed version, a superseded version, a held version, table rows, saved vectors, an enabled sync target, lexical statistics for a tenant.
- [ ] A first probe that PGlite supports the size functions and the HNSW catalog lookup.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no | the CLI authenticates with the service-role key only; no new route |
| V3 Session Management | no | none |
| V4 Access Control | yes | functions executable by service_role only; `rag_assert_tenant_key` first; RLS untouched |
| V5 Input Validation | yes | CLI regexes for profile id, doc type, tenant key, actor uuid, batch size; SQL re-checks and raises 22023 |
| V6 Cryptography | no | none |
| V7 Error Handling and Logging | yes | refusal codes and counts only; tenant keys hashed; no text, no key |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Deleting another tenant's rows through a wrong key | Tampering | every delete is filtered by `tenant_key = p_tenant_key` after the guard; a test asserts the other tenant's rows are byte-equal |
| A client role calling a destructive function | Elevation of privilege | REVOKE from PUBLIC, anon, authenticated in the migration; grant tests; the generic `rag_*` assertion |
| Search path capture in a new function | Elevation of privilege | `SET search_path = ''` and schema-qualified names; no dynamic SQL built from input |
| Destroying serving data by mistake | Tampering, Denial of service | report first, exit 2 without `--apply`; refusals; profile scope needs `retired`; stale scope is an allow-list of classes; owner checkpoint with a backup note |
| A long delete locking out the application | Denial of service | bounded batches; no table lock taken by the command; REINDEX CONCURRENTLY and plain VACUUM in the guidance |
| Leaking tenant keys, hold reasons or document text in logs | Information disclosure | counts, ids, codes and key hashes only; the hold reason is capped and not logged in full |
| Repudiation of a destructive run | Repudiation | `retired_at` and `retired_by` on the registry row; the CLI report is the record the owner copies into the destructive-actions ledger |

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | The not-current rows with vectors on one deployment come from versions that were written and never published, or from supersession paths that keep vectors | Summary 3, A.3 | The default stale class (`failed`) removes fewer rows than the owner expects; the `usage` report shows the real split before any delete |
| A2 | `service_role` has BYPASSRLS on hosted Supabase | D.15 | A SECURITY INVOKER delete would be filtered by the restrictive policies while the access flag is set; the functions would need SECURITY DEFINER and 0410 entries |
| A3 | A function-level `SET statement_timeout` may not lengthen the calling statement's limit | E.16 | None if batches stay small; otherwise a call could be cut off |
| A4 | The planner proves the partial index only with a constant `<> 'legacy'` clause | E.16 | Slower document selection; correctness is unaffected |
| A5 | About 46 rows per document and profile | Recommended design | Only the default batch size |
| A6 | A publish stage retried after a refused profile write succeeds without the retired profile | E.18 | One failed ingest job needs a manual retry |
| A7 | No app path outside SQL returns a `failed` version to `processing` | Stale classes | The `failed` class could delete rows of a version that is retried in place; the executor checks `src/` first |
| A8 | A chunk row's `doc_type` equals its document's | Scope predicates | A row could be missed or kept; the parent rule (delete only unreferenced parents) keeps the result consistent |
| A9 | PGlite supports `pg_relation_size`, `pg_database_size` and the `pg_am` lookup | Validation | The storage test is reduced to shape checks |
| A10 | An 8 second statement limit applies to the service role on one deployment | E.16 | Only the urgency of small batches |
| A11 | PostgreSQL lock levels and VACUUM, REINDEX behaviour as stated from the documentation | E.17 | The operator guidance would name a wrong lock; verify against the server version before the owner checkpoint |

## Sources

### Primary (HIGH confidence): read in the repository this session

- `supabase/migrations/`: 0301, 0303, 0304, 0308, 0316, 0357, 0402, 0404, 0406, 0407, 0408, 0410, 0412, 0413, 0425 (common and both mode files), 0442, 0702, 0704, 0726, 0742, 0744, 0747, 0801, 0803, 0806, 0809, 0810, 0813, 0820, 0852, 0853, 0854, 0857, 0864, 0900, 0901, 0905, 0969, 0983, 0987, 1014, 1015, 1017, 1021, 1022, 1023, 1025; `origin/main:supabase/migrations/1026_medical_lexical_latency.sql`
- `supabase/single-tenant-setup.sql`, `supabase/multi-tenant-setup.sql` (chunk table, HNSW index)
- `src/lib/rag/chunking/{cli,profile-ops,active}.ts`, `src/lib/rag/ingest/{profile-chunks,config,writer}.ts`, `src/lib/rag/ingest/stages/embed-write.ts`, `src/lib/rag/ingest/rebuild/{plan,run}.ts`, `src/lib/rag/v2/overrides.ts`, `src/lib/rag/rollout/resolve.ts`, `src/lib/rag/sync/{servable,cli}.ts`, `src/lib/rag/lexical/{stats-cli,stats-admin}.ts`, `src/lib/rag/ingest/rules/cli.ts`, `src/lib/rag/ingest/attributes/cli.ts`
- `eval/harness/{pglite-supabase,migrations}.mts`, `eval/src/rag_eval/sweep/chunking.py`
- `tests/rag-db/{chunking-activation,chunking-cli,purge-store-coverage,schema-equality,search-rpc-grants-pglite,base-invoker-grants}.test.mts`, `origin/main:tests/rag-db/live-profile-filter.test.mts`, `tests/helpers/{chunking-profile-fixture,purge-fixture}.mts`, `tests/helpers/{rag-client-grants,security-definer-allow-list}.ts`, `tests/rag/agents-guide.test.ts`
- `scripts/ci/{check-migration-numbers,check-rag-boundary,test-shards}.mjs`, `scripts/ci/test-durations.json`, `.github/workflows/pr-smoke.yml`, `package.json`, `vitest.config.ts`
- `AGENTS.md`, `README_RAG_PIPELINE.md`, `09-CONTEXT.md`, `08.1-30-RESEARCH.md` (the named sections), `08.1-GATES.md:670`, `ROADMAP.md` Phase 9, `08.1-PHASE9-REQUESTS.md` row 22

### Secondary (MEDIUM confidence)

- pgvector README (github.com/pgvector/pgvector), sections Vacuuming, Filtering, Iterative Index Scans, Index Build Time, Troubleshooting: fetched once this session through a summarising fetch; quotes as returned
- PostgreSQL documentation on VACUUM, REINDEX and routine vacuuming: stated from knowledge, not fetched

### Tertiary (LOW confidence)

- Row counts and sizes of one deployment, relayed in `08.1-30-RESEARCH.md`; not verified by this session

## Metadata

**Confidence breakdown:**
- Registry, triggers, foreign keys, hooks, CLI and test harness: HIGH (read in source, cited)
- Recommended design: MEDIUM (it follows verified conventions; names, batch size and the hold are choices)
- Stale-row classes: MEDIUM (every revival path found by grep is listed; an app path outside SQL is assumption A7)
- Index and storage guidance: MEDIUM (documentation, no measurement)
- Anything about a live database: LOW

**Research date:** 2026-12-04
**Valid until:** 30 days for the repository facts, or until trunk gains a migration above 1026 or a new trigger or foreign key on `document_chunks` or `document_parents`; re-check the migration number on the day the plan is executed.
