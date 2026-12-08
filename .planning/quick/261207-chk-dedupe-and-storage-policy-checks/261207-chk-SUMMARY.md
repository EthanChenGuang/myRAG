---
quick_id: 261207-chk
slug: dedupe-and-storage-policy-checks
date: 2026-12-07
status: done (no change needed)
branch: exec/quick-batch-1207
---

# Quick 261207-chk: 08.1-05 plan dedupe and single-tenant storage policy drops

- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-05-PLAN.md` was already deduped on main by
  3686710c ("dedupe plan to its 844fa8e4 text"). On 789f50a2 the file has 282 lines: one frontmatter block, three
  distinct tasks and one of each section. No conflict markers remain. Among lines longer than 40 characters, the only
  repeats are three `key_links` entries that share the same `from` path, which the plan intends. No edit.
- `supabase/single-tenant-setup.sql` has no `DROP POLICY ... ON storage;` lines on 789f50a2. They were removed by
  1c0024a4. Every remaining storage policy drop targets `storage.objects`. The same holds for every `supabase/*.sql` and
  `supabase/migrations/*.sql` (grep `DROP POLICY[^;]*ON storage;` returns nothing). No edit.
