-- Train 59 live SQL (ci/merge-train-59): verify/05.2.1, review/06.1, review/04.3, audit/uat-2026-12-01,
-- quick/finetune-concurrency, quick/05.5-gaps (app-only: original route Location, chat-message hooks, vitest TZ pin),
-- plus the train's STATE/ROADMAP progress sync.
-- N/A: the train adds no file under supabase/ (checked: `git diff --name-only origin/main ci/merge-train-59 -- supabase/`
-- is empty). The branches are planning reports and an eval-side finetune change (eval/src/rag_eval/finetune/*, the
-- FinetuneConfig contract with an optional max_concurrency, default 1). Nothing to apply on the database before or after
-- the merge, and nothing to deploy for the app beyond the normal build.
SELECT 'train 59: no migrations' AS note;
