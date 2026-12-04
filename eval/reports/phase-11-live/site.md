# Phase 11 (Finance): site record (plan 11-04)

Finance project: `myrag-finance`, reference sha256 prefix `aac7c337` (plain reference in the orchestrator ledger only). Target check before every call: passed 2026-12-04T18:00Z (`target ok sha256 prefix aac7c337`).

`pushed` and `stop-answers --plan 11-04` before the first call: ok. Decisions read: 3 = `en`, 14 = (a).

## Task 1: schema

schema commit: 036062be6bbbf8c6f58f8753f9850c65e8b3e78c

(`origin/main` tip on 2026-12-04, "Merge pull request #198"; the same commit as the placeholder `finance-site-release` of plan 11-01. SQL files are read from a detached worktree of that commit outside the repository; nothing merged into this branch.)

Empty check (read query, 2026-12-04T18:01Z, before any write): schema `public` holds no table; `supabase_migrations` does not exist; schemas present: auth, extensions, graphql, graphql_public, public, realtime, storage, vault.

The list at the schema commit: `bash scripts/setup-database.sh --list-migrations multi-tenant` gives 237 files; the folded-migration pattern of `tests/rag-db/schema-equality.test.mts` equals the helper's `FOLDED`; 156 files are not folded. Planned calls: first pass 158 (setup file, 156 files, closing 0410), re-apply 157 (156 files, closing 0410). Script: `eval-finance/apply_schema.py` on `ops/orchestrator-briefs` (dry run gives 158 and 157 calls).

owner word schema apply: apply finance schema [owner 2026-12-04T18:17Z, typed in the executor session]
owner reply O-6: keys set [owner 2026-12-04T18:19Z, typed in the executor session; checked by the names-only read of task 3]
