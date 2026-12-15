#!/usr/bin/env bash
# Lexical-leg scale bench (debug lexical-leg-unbounded-rank, migration 1035) on native PG16 + pgvector. Synthetic neutral tokens only.
# Subcommands (run from repo root; PGPORT/PGDB env, default 5544/bench):
#   init                      pool of generated words, 30 documents, results table
#   load <from> <to>          insert chunks g in (from, to] with 4 parallel loaders, GIN index dropped first
#   index                     build the GIN index, VACUUM ANALYZE
#   stats                     rebuild the tenant lexical statistics (needed by rag_bm25_search_chunks)
#   run <scale> <a|b|c|d|e|f|g> <ntok,...> [timeout_s] [qids]   warm median of REPS (default 5) per (query, size); a=1026 body (cap 0),
#                             b=1035 (default cap), c=rag_bm25_search_chunks pass 1 only (p_candidate_limit 1), d=rag_bm25_search_chunks full
#                             call, e=d with rag.bm25_first_pass_limit 1 (1036), f=b with rag.lexical_gather_limit GATHER (1043), g=e with it;
#                             env WORK_MEM (default 4MB), REPS (5), GATHER (50000); stores ids, scores and Sigma hits per cell
#   report                    markdown table of bench_results (median of the five queries per scale, work_mem, tokens)
#   overlap <variant> <reference> [scale] [work_mem]   per cell |ids of variant intersect ids of reference| out of 75
#   gate                      the pre-registered gate of plan 04-53 (lexical-scale-gate.py): one verdict line, exit 0 PASS, 1 FAIL, 2 VOID
#   dfdump <out.json>         plan 08.1-34: N and the df of every lexeme of the tenant's chunks corpus (synthetic tokens only)
#   cutoff <scale> <mix.json> [legs] [gathers] [sides]   plan 08.1-34: the cutoff mix (lexical-scale-cutoff-mix.mts) on each leg (TSR,
#                             BM25), gather limit (G0 unset, G50K 50000 with rag.bm25_first_pass_limit 1 on BM25) and side (off, 0.10,
#                             0.20, 0.30); one warm-up and REPS (5) timed calls per query into table bench_cutoff
#   cutoff-report <out.json>  plan 08.1-34: per label and side p50 and p95 over the per-query medians, Sigma hits and mean top-10 overlap
#                             against the off side, as JSON (the latest row of each cell)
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
  median_ms numeric, runs_ms numeric[], note text, work_mem text, reps int, gather int, hits bigint, ids uuid[], scores real[], seq bigserial);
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
SELECT '| scale | work_mem | tokens | (a) ms | (b) ms | (c) ms | (d) ms | (e) ms | (f) ms | (g) ms | matches (min-max) | Sigma hits (min-max) |' UNION ALL
SELECT '|---|---|---|---|---|---|---|---|---|---|---|---|' UNION ALL
SELECT * FROM (SELECT format('| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s-%s | %s-%s |', scale, coalesce(work_mem, '4MB'), ntok,
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'a')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'b')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'c')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'd')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'e')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'f')::numeric, 0)::text, 'n/m'),
  coalesce(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_ms) FILTER (WHERE variant = 'g')::numeric, 0)::text, 'n/m'),
  min(matches), max(matches), min(hits), max(hits))
FROM (SELECT DISTINCT ON (scale, variant, coalesce(work_mem, '4MB'), ntok, qid) * FROM bench_results
      ORDER BY scale, variant, coalesce(work_mem, '4MB'), ntok, qid, seq DESC NULLS LAST) r
GROUP BY scale, coalesce(work_mem, '4MB'), ntok ORDER BY scale, coalesce(work_mem, '4MB'), ntok) x;
SQL
  ;;
overlap)
  Q -tA -F'|' -v v="$2" -v r="$3" -v s="${4:-}" -v w="${5:-}" <<'SQL'
WITH last AS (SELECT DISTINCT ON (scale, variant, work_mem, ntok, qid) * FROM bench_results
              ORDER BY scale, variant, work_mem, ntok, qid, seq DESC NULLS LAST)
SELECT format('| %s | %s | %s | q%s | %s/%s | %s |', x.scale, x.work_mem, x.ntok, x.qid,
  (SELECT count(*) FROM unnest(x.ids) i WHERE i = ANY (y.ids)), coalesce(cardinality(y.ids), 0), x.hits)
FROM last x JOIN last y ON y.scale = x.scale AND y.work_mem = x.work_mem AND y.ntok = x.ntok AND y.qid = x.qid AND y.variant = :'r'
WHERE x.variant = :'v' AND (:'s' = '' OR x.scale::text = :'s') AND (:'w' = '' OR x.work_mem = :'w')
ORDER BY x.scale, x.work_mem, x.ntok, x.qid;
SQL
  ;;
gate)
  exec /usr/bin/python3.12 "$(dirname "$0")/lexical-scale-gate.py"
  ;;
dfdump)
  Q -tA -c "SELECT json_build_object('chunks', (SELECT sum(chunk_count) FROM public.rag_lexical_corpus WHERE tenant_key = '$TENANT' AND corpus = 'chunks'),
    'df', (SELECT json_object_agg(lexeme, df) FROM (SELECT lexeme, sum(df) AS df FROM public.rag_lexical_df WHERE tenant_key = '$TENANT' AND corpus = 'chunks' GROUP BY lexeme) d))" > "$2"
  ;;
cutoff)
  SCALE=$2; MIX=$3
  for leg in ${4:-TSR BM25}; do for g in ${5:-G0 G50K}; do for side in ${6:-off 0.20 0.10 0.30}; do
    /usr/bin/python3.12 "$(dirname "$0")/lexical-scale-run.py" cutoff "$SCALE" "$leg" "$g" "$side" "$MIX"
  done; done; done
  ;;
cutoff-report)
  Q -tA > "$2" <<'SQL'
WITH last AS (SELECT DISTINCT ON (scale, leg, gather, side, qid) * FROM bench_cutoff ORDER BY scale, leg, gather, side, qid, seq DESC),
off AS (SELECT * FROM last WHERE side = 'off'),
cell AS (
  SELECT l.scale, l.leg, l.gather, l.side,
    percentile_cont(0.5) WITHIN GROUP (ORDER BY l.median_ms) AS p50, percentile_cont(0.95) WITHIN GROUP (ORDER BY l.median_ms) AS p95,
    sum(l.hits) AS hits, count(*) AS queries, count(*) FILTER (WHERE l.median_ms IS NULL) AS failed,
    avg((SELECT count(*) FROM unnest(l.ids[1:10]) i WHERE i = ANY (o.ids[1:10]))::numeric / greatest(1, least(10, coalesce(cardinality(o.ids), 0)))) AS overlap10
  FROM last l JOIN off o USING (scale, leg, gather, qid)
  GROUP BY l.scale, l.leg, l.gather, l.side)
SELECT json_agg(json_build_object('label', 'B' || (scale / 1000)::int || '-' || leg || '-' || gather, 'side', side, 'p50', round(p50::numeric, 1),
  'p95', round(p95::numeric, 1), 'hits', hits, 'queries', queries, 'failed', failed, 'overlap10', round(overlap10, 3)) ORDER BY scale, leg DESC, gather, side)
FROM cell;
SQL
  ;;
*) sed -n 2,24p "$0"; exit 2;;
esac
