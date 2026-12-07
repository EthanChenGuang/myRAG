-- one batch: chunks g in (:a, :b]; neutral generated tokens, 7 pool paragraphs (280 words) plus marker tokens wlbk0..wlbk19 with document
-- frequency about 0.6 * 0.72^k each, repeated 1-4 times
INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
  chunk_kind, status, is_current, provisional)
SELECT ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid, ('00000000-0000-4000-8000-' || lpad((1 + g % 30)::text, 12, '0'))::uuid,
  'neutral chunk ' || g, '{}'::jsonb, g, b.body || m.marks, 'en', 'general', 'legacy', 'text', 'ready', true, false
FROM generate_series((:a)::bigint + 1, (:b)::bigint) g
CROSS JOIN LATERAL (SELECT string_agg(p.txt, ' ') AS body FROM bench_pool p WHERE p.id IN (1 + (g * 7919) % 40000, 1 + (g * 104729 + 17) % 40000,
  1 + (g * 1299709 + 31) % 40000, 1 + (g * 15485863 + 5) % 40000, 1 + (g * 32452843 + 11) % 40000, 1 + (g * 49979687 + 3) % 40000,
  1 + (g * 86028121 + 29) % 40000)) b
CROSS JOIN LATERAL (SELECT coalesce(string_agg(repeat(' wlbk' || k::text, (1 + (g + k) % 4)::int), ''), '') AS marks FROM generate_series(0, 19) k
  WHERE ((g * 2654435761 + k * 40503) % 1000003)::float8 / 1000003 < 0.6 * power(0.72, k)) m;
