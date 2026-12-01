-- Train 58 live SQL (ci/merge-train-58): Phase 05.5, clickable source links, plans 05.5-01 through 05.5-12.
-- N/A: Phase 05.5 adds no file under supabase/migrations/ (checked: `git diff --name-only origin/main ci/merge-train-58 -- supabase/`
-- is empty). Nothing to apply on the database before or after the merge.
-- Deploy is app-only. NEXT_PUBLIC_RAG_SOURCE_LINKS=false (default) reproduces pre-05.5 behaviour; the switch is inlined at build
-- time, so turning it on needs a rebuild. With it on, originals are read from the existing private `rag-originals` bucket
-- (created by the Phase 3 setup), so no storage change is needed either.
SELECT 'train 58: no migrations (Phase 05.5)' AS note;
