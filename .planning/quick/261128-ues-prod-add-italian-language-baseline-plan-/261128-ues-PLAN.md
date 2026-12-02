---
quick_id: 261128-ues
mode: quick
---
# Quick 261128-ues: PROD add Italian — baseline, plan, owner-desk steps

Owner decision 2026-11-28 ~22:15Z: add `it` to the general PROD site (primary stays `en`).

1. Record the Italian eval baseline with `npm run rag:languages -- baseline it` (fixture, prechunked; no base URL, never PROD). Commit the tool-written file (D-37: no hand edits).
2. Run `plan --languages en,zh,it`, `add it --dry-run` and `selection` against a local `.env.local` mirroring PROD's language settings (en,zh / en, v2, lexical on, voyage). Capture steps, warnings, selection method.
3. Write the OWNER-DESK steps (Vercel env, redeploy, selection/rebuild, config gate, Supabase, rollback) and the zh/en effect check in the SUMMARY. No code change.
