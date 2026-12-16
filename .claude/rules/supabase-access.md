# Supabase access for the four sites (owner decision, 2026-12-07)

Two Supabase accounts hold the four sites' databases. Use both; do not report a site unreachable before trying each.

| Site | Project | Reach it through |
| --- | --- | --- |
| general (myrag.laoxiang.app) | `myRAG` (`ppvywaxrycaxrtrrditl`) | Supabase connector: `mcp__Supabase__execute_sql` |
| medical (rag-med) | `myrag-medical` (`fsgaeysipkukqoocgzbx`) | Management API token |
| legal (rag-leg) | `myrag-legal` (`qxtrsysycjypvnamozzt`) | Management API token |
| finance (rag-fin) | `myrag-finance` (`muqcvcufvtfwhmrhqdjc`) | Management API token |

- Connector account: `list_projects` and `execute_sql` from the Supabase MCP connector.
- Token account: the session proxy injects the token for `api.supabase.com`, so send any placeholder bearer value. List projects with `GET https://api.supabase.com/v1/projects`; run SQL with `POST https://api.supabase.com/v1/projects/<ref>/database/query` and body `{"query": "...", "read_only": true}` (drop `read_only` for writes).
- Supabase SQL is not pre-approved: every write needs the owner's approval in the executing session (owner decision, 2026-12-07; the execute_sql allow rule was not merged). Never read or use `SUPABASE_SERVICE_ROLE_KEY`, and keep SQL idempotent where it writes.
