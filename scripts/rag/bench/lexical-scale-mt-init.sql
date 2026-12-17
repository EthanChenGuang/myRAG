-- Lexical scale gate plan (.planning/proposed/scale-rollout/LEXICAL-SCALE-GATE-PLAN.md, section 2), multi-tenant schema: word pool (the
-- 04-53 pool), one user, ten organizations (tenant j = o:0000000j-0000-4000-a000-000000000000; j = 0 is the caller), 30 current documents
-- per tenant (ids 0000000j-0000-4000-8000-...), 30 non-current documents of the caller (ids ...-8100-..., the N50 generation) and the
-- second chunking profile p5bench (not active: its rows are status variant and never served). Synthetic neutral tokens only.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DROP TABLE IF EXISTS bench_pool; CREATE TABLE bench_pool (id int PRIMARY KEY, txt text);
INSERT INTO bench_pool SELECT p, (SELECT string_agg('wlb' || ((p * 7919::bigint + i * 104729 + (i * i) % 613) % 60000), ' ' ORDER BY i)
  FROM generate_series(1, 40) i) FROM generate_series(1, 40000) p;
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-4000-8000-0000000000aa', 'fixture-user@example.invalid') ON CONFLICT DO NOTHING;
INSERT INTO public.organizations (id, name, slug, owner_id)
  SELECT (lpad(j::text, 8, '0') || '-0000-4000-a000-000000000000')::uuid, 'bench org ' || j, 'bench-org-' || j,
    '00000000-0000-4000-8000-0000000000aa'::uuid FROM generate_series(0, 9) j ON CONFLICT DO NOTHING;
INSERT INTO public.documents (id, filename, content, metadata, user_id, organization_id, doc_type, language, source, status, is_current, version)
  SELECT (lpad(j::text, 8, '0') || '-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lsg-' || j || '-' || g || '.txt', 'neutral sample',
    '{}'::jsonb, '00000000-0000-4000-8000-0000000000aa'::uuid, (lpad(j::text, 8, '0') || '-0000-4000-a000-000000000000')::uuid,
    'general', 'en', 'chat_upload', 'ready', true, 1
  FROM generate_series(0, 9) j, generate_series(1, 30) g ON CONFLICT DO NOTHING;
INSERT INTO public.documents (id, filename, content, metadata, user_id, organization_id, doc_type, language, source, status, is_current, version)
  SELECT ('00000000-0000-4000-8100-' || lpad(g::text, 12, '0'))::uuid, 'lsg-old-' || g || '.txt', 'neutral sample', '{}'::jsonb,
    '00000000-0000-4000-8000-0000000000aa'::uuid, '00000000-0000-4000-a000-000000000000'::uuid, 'general', 'en', 'chat_upload', 'ready', false, 1
  FROM generate_series(1, 30) g ON CONFLICT DO NOTHING;
INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
  VALUES ('p5bench', 'general', 128, 'none', NULL, 'ready', '128/512') ON CONFLICT DO NOTHING;
SELECT count(*) AS documents FROM public.documents;
