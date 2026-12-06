#!/usr/bin/env bash
# Lexical-leg scale bench (debug lexical-leg-unbounded-rank, migration 1035) on native PG16 + pgvector. Synthetic neutral tokens only.
# Subcommands (run from repo root; PGPORT/PGDB env, default 5544/bench):
#   init                      pool of generated words, 30 documents, results table
#   load <from> <to>          insert chunks g in (from, to] with 4 parallel loaders, GIN index dropped first
#   index                     build the GIN index, VACUUM ANALYZE
#   stats                     rebuild the tenant lexical statistics (needed by rag_bm25_search_chunks)
#   run <scale> <a|b|c|d> <ntok,...> [timeout_s]   warm median of 5 per (query, size); a=1026 body (cap 0), b=1035 (default cap),
#                             c=rag_bm25_search_chunks pass 1 only (p_candidate_limit 1), d=rag_bm25_search_chunks full call
#   report                    markdown table of bench_results
set -euo pipefail
PGPORT=${PGPORT:-5544}; DB=${PGDB:-bench}
Q() { psql -X -q -v ON_ERROR_STOP=1 -p "$PGPORT" -U postgres -h /var/run/postgresql -d "$DB" "$@"; }
TENANT="s:default"; PROFILE="openai-3-small-1536"

case "${1:-}" in
init)
  Q <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DROP TABLE IF EXISTS bench_pool; CREATE TABLE bench_pool (id int PRIMARY KEY, txt text);
-- 40,000 paragraphs of 40 words from a 60,000-word vocabulary (deterministic)
INSERT INTO bench_pool SELECT p, (SELECT string_agg('wlb' || ((p * 7919::bigint + i * 104729 + (i * i) % 613) % 60000), ' ' ORDER BY i)
  FROM generate_series(1, 40) i) FROM generate_series(1, 40000) p;
DROP TABLE IF EXISTS bench_results; CREATE TABLE bench_results (scale bigint, variant text, ntok int, qid int, tokens text[], matches bigint,
  median_ms numeric, runs_ms numeric[], note text);
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-4000-8000-0000000000aa', 'fixture-user@example.invalid') ON CONFLICT DO NOTHING;
INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
  SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lbr-' || g || '.txt', 'neutral sample', '{}'::jsonb,
    '00000000-0000-4000-8000-0000000000aa'::uuid, 'general', 'en', 'chat_upload', 'ready', true, 1 FROM generate_series(1, 30) g
  ON CONFLICT DO NOTHING;
SQL
  ;;
load)
  FROM=$2; TO=$3
  Q -c "DROP INDEX IF EXISTS public.idx_document_chunks_lexical_tsv"
  STEP=$(( (TO - FROM + 3) / 4 ))
  for w in 0 1 2 3; do
    a=$(( FROM + w * STEP )); b=$(( a + STEP )); [ "$b" -gt "$TO" ] && b=$TO
    [ "$a" -ge "$TO" ] && continue
    echo "$a $b"
  done | xargs -P4 -L1 "$(dirname "$0")/lexical-scale-loadbatch.sh"
  Q -tAc "select count(*) from public.document_chunks"
  ;;
index)
  Q -c "SET maintenance_work_mem='${MWM:-3GB}'" -c "CREATE INDEX idx_document_chunks_lexical_tsv ON public.document_chunks USING gin (lexical_tsv)" -c "VACUUM ANALYZE public.document_chunks" -c "ANALYZE public.documents"
  Q -tAc "select count(*), pg_size_pretty(pg_relation_size('public.document_chunks')), pg_size_pretty(pg_total_relation_size('public.document_chunks')), pg_size_pretty(pg_relation_size('public.idx_document_chunks_lexical_tsv')) from public.document_chunks"
  ;;
stats)
  Q -c "SELECT public.rag_lexstats_disable('$TENANT')" >/dev/null 2>&1 || true
  Q -c "SELECT public.rag_lexstats_enable('$TENANT')" -c "SET statement_timeout=0" -c "SELECT public.rag_lexstats_rebuild('$TENANT')" -c "SELECT public.rag_lexstats_check('$TENANT')" | tail -4
  ;;
run)
  exec /usr/bin/python3.12 "$(dirname "$0")/lexical-scale-run.py" "$2" "$3" "$4" "${5:-300}" "${6:-0,1,2,3,4}"
  ;;
report)
  Q -tA -F'|' <<'SQL'
SELECT '| scale | tokens | (a) 1026 uncapped ms | (b) 1035 capped ms | (c) bm25 pass 1 ms | (d) bm25 full ms | matches (min-max) |' UNION ALL
SELECT '|---|---|---|---|---|---|---|' UNION ALL
SELECT format('| %s | %s | %s | %s | %s | %s | %s-%s |', scale, ntok,
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'a')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'b')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'c')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'd')::numeric, 0)::text, 'n/m'),
  min(matches), max(matches))
FROM bench_results GROUP BY scale, ntok ORDER BY 1 DESC;
SQL
  ;;
*) sed -n 2,13p "$0"; exit 2;;
esac
