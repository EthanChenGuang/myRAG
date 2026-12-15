-- Undo candidate A: remove the row (migrations 1044/1046 can stay).
DELETE FROM public.rag_runtime_settings WHERE key = 'bm25_first_pass_limit';
SELECT key, value FROM public.rag_runtime_settings;
