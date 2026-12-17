-- Lexical scale gate plan, section 2: one batch of chunks for slots s in (:a, :b]. kind live: :T tenants interleaved in runs of 25 slots
-- (one document's worth, a run per tenant in turn): slot s -> run r = (s-1)/25, tenant j = r % :T, chunk g = (r / :T) * 25 + (s-1) % 25 + 1.
-- The caller (j = 0) gets exactly the 04-53 text of chunk g; tenant j > 0 the same generator at g + j * 10,000,000 (same vocabulary,
-- other rows), with marker index k shifted to (k + 2j) % 20 when :rot = 1 (the T10 shape: whole-table marker frequencies differ from the
-- caller's). kind old: the caller's non-current generation, chunk g = s with the caller's text (a re-ingest of unchanged documents).
-- kind variant: 4 rows of chunking profile p5bench per caller chunk (s -> parent (s-1)/4 + 1), 2 pool paragraphs and markers each.
INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
  chunk_kind, status, is_current, provisional)
SELECT (lpad(x.j::text, 8, '0') || x.idmid || lpad(x.g::text, 12, '0'))::uuid,
  (lpad(x.j::text, 8, '0') || x.docmid || lpad((1 + x.pg % 30)::text, 12, '0'))::uuid,
  'neutral chunk ' || x.g, '{}'::jsonb, x.g, b.body || m.marks, 'en', 'general', x.profile, 'text', 'ready', x.cur, false
FROM (
  SELECT CASE WHEN :'kind' = 'live' THEN ((s - 1) / 25) % (:T) ELSE 0 END AS j,
    CASE :'kind' WHEN 'live' THEN ((s - 1) / 25 / (:T)) * 25 + (s - 1) % 25 + 1 ELSE s END AS g,
    CASE :'kind' WHEN 'live' THEN ((s - 1) / 25 / (:T)) * 25 + (s - 1) % 25 + 1 WHEN 'old' THEN s ELSE (s - 1) / 4 + 1 END AS pg,
    CASE :'kind' WHEN 'live' THEN '-0000-4000-9000-' WHEN 'old' THEN '-0000-4000-9100-' ELSE '-0000-4000-9200-' END AS idmid,
    CASE :'kind' WHEN 'old' THEN '-0000-4000-8100-' ELSE '-0000-4000-8000-' END AS docmid,
    CASE :'kind' WHEN 'variant' THEN 'p5bench' ELSE 'legacy' END AS profile,
    :'kind' <> 'old' AS cur, s
  FROM generate_series((:a)::bigint + 1, (:b)::bigint) s
) x
CROSS JOIN LATERAL (SELECT CASE :'kind' WHEN 'variant' THEN x.s + 50000000 ELSE x.g + x.j * 10000000 END AS gx,
  CASE WHEN :rot = 1 AND x.j > 0 THEN 2 * x.j ELSE 0 END AS rot, CASE :'kind' WHEN 'variant' THEN 2 ELSE 7 END AS npara) p
CROSS JOIN LATERAL (SELECT string_agg(pl.txt, ' ') AS body FROM bench_pool pl WHERE pl.id IN (
  SELECT 1 + (p.gx * m.mul + m.add) % 40000 FROM (VALUES (1, 7919::bigint, 0), (2, 104729, 17), (3, 1299709, 31), (4, 15485863, 5),
    (5, 32452843, 11), (6, 49979687, 3), (7, 86028121, 29)) m(n, mul, add) WHERE m.n <= p.npara)) b
CROSS JOIN LATERAL (SELECT coalesce(string_agg(repeat(' wlbk' || ((k + p.rot) % 20)::text, (1 + (p.gx + k) % 4)::int), ''), '') AS marks
  FROM generate_series(0, 19) k WHERE ((p.gx * 2654435761 + k * 40503) % 1000003)::float8 / 1000003 < 0.6 * power(0.72, k)) m;
