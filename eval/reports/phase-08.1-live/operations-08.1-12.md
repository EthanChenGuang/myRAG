# Operations log, plan 08.1-12 (label TERMS)

Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`) and Vercel project `rag-med`; public download host of licence row T1 (`drive.aifa.gov.it`). Never `ppvywaxrycaxrtrrditl`, never the legal project.

target ref8: e9539992

| # | When (UTC) | Step | Call | Target | Result |
|---|---|---|---|---|---|
| 1 | 2026-12-21T13:12Z | TERMS step 1 | GET public file (T1-listing) | drive.aifa.gov.it | 200, 82483707 bytes, sha256 ba950ead9b79… |
| 2 | 2026-12-21T13:12Z | TERMS task 1 (free read) | Management API read-only: id and file name of the tenant's current ready documents (codes for the generator) | the medical site's database | 200; 1015 rows; kept privately |
| 3 | 2026-12-21T13:14Z | TERMS task 1 (dry run, gates ¶80) | local `importTerminology` dry run, actor the owner's id, layer = eval tenant key | the medical site's database (read only) | refused `not_admin`: the owner's id is not in `admin_users`; nothing written |
| 4 | 2026-12-21T14:38Z | TERMS task 1 (dry run, gates ¶80) | same, actor the owner's operator-admin account (955dcc1b…, identified by its address) | the medical site's database (read only) | refused `not_admin` (mapped from `not_admin_of_layer`): the actor must be in `admin_users` and owner or admin of the eval organisation; no account is both (955dcc1b… is not a member; c197d88c…, the eval account that owns it, is not in `admin_users`); nothing written |
