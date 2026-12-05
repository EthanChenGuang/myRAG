# Apply record: migration 1032 on the legal (qxtrsysycjypvnamozzt) and finance (muqcvcufvtfwhmrhqdjc) projects

- Code: main @ cbe81ee7. File applied verbatim: `supabase/migrations/1032_whole_version_writer_timeouts.sql`
  sha256 ec5628220eed3e4203cf5145a10bc6e80cebcb7173685c4f77a49fe0181c9289. Section (1) of
  `.planning/debug/whole-version-writer-timeouts/train83-live.sql` was diffed against it: identical.
- Owner confirmation typed in the desk session: 「法律库和财务库 1032 开始」.
- Projects: legal, then finance. Medical and prod not touched. No service-role key read or used. No app deploy.
- Calls: Management API `POST /v1/projects/<ref>/database/query` (write), one call per project with the whole file; checks through
  `/database/query/read-only`. Not recorded in `supabase_migrations.schema_migrations` (same as the 1028-1031 applies).

## Preflight (read-only, 2026-12-05 ~15:25Z; step (0) repeated right before each apply)

| Check | Legal | Finance |
| --- | --- | --- |
| has_1031 / has_0744 / has_0809 / has_1032 | true / true / true / false | true / true / true / false |
| 1029 guard in rag_set_document_fields | true | true |
| 20 signatures of the 1032 guard block | 20/20 | 20/20 |
| functions with statement_timeout=60s | 14 (1031) | 14 (1031) |
| roles | authenticator statement_timeout 8s, lock_timeout 8s; service_role null | same |
| Postgres | 17.12 | 17.12 |
| rebuild runs / rollouts | 0 / 0 | 0 / 0 |
| ingestion at 15:25Z | batch d806d681: 1 chunking/images (live lease), 3 queued; none at publish | batch 5166dbc9: 1 preflight (live lease), 34 queued; none at publish |

At apply time (19:02Z) neither project had an active job: d806d681 ended 11 ready, 1 failed (last update 15:42Z);
5166dbc9 ended 222 ready (last update 18:39Z).

## Apply

| Project | Start | End | HTTP | Result |
| --- | --- | --- | --- | --- |
| legal | 19:02:05Z | 19:02:06Z | 201 | `[]` |
| finance | 19:02:23Z | 19:02:24Z | 201 | `[]` |

## Checks after apply (read-only; train83-live.sql steps (0) and (2), plus extras)

| Check | Expected | Legal | Finance |
| --- | --- | --- | --- |
| has_1032 | true | true | true |
| timeouts | 21 | 21 | 21 |
| page_functions | 4 | 4 | 4 |
| anon_can_execute | 0 | 0 | 0 |
| uncovered_publish_callers | 0 | 0 | 0 |
| functions with statement_timeout=60s (all of public) | 14 + 21 = 35 | 35 | 35 |
| service_role EXECUTE on rag_rollout_rebuild_sync_page | true | true | true |
| role configs | unchanged | unchanged | unchanged |

## Next

- Deploy the app of the same merge (train 83) after this SQL, with no rebuild activation, rebuild rollback or rebuild_run rollout
  action in between (train83-live.sql header). Not done here.
- Medical: not a target; needs 1028-1031 first.
